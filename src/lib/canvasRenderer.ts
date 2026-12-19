import type { Scene, VideoSpec } from '../types/video';

/** Everything the canvas renderer needs, loaded once before recording. */
export interface RenderAssets {
  photos: HTMLImageElement[];
  svgs: (HTMLImageElement | null)[];
}

export async function loadAssets(spec: VideoSpec, photos: string[]): Promise<RenderAssets> {
  const load = (src: string) =>
    new Promise<HTMLImageElement | null>((resolve) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = src;
    });

  const photoImages = await Promise.all(photos.map(load));
  const svgImages = await Promise.all(
    spec.direction.scenes.map(async (scene) => {
      if (!scene.svgArt?.svg) return null;
      const url = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(scene.svgArt.svg)}`;
      return await load(url);
    }),
  );

  return {
    photos: photoImages.filter((img): img is HTMLImageElement => !!img),
    svgs: svgImages,
  };
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, maxLines = 4): string[] {
  const words = text.split(' ');
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width > maxWidth && current) {
      lines.push(current);
      current = word;
      if (lines.length === maxLines - 1) break;
    } else {
      current = candidate;
    }
  }
  if (current) lines.push(current);
  return lines.slice(0, maxLines);
}

function drawTextBlock(
  ctx: CanvasRenderingContext2D,
  text: string,
  options: {
    x: number;
    y: number;
    maxWidth: number;
    size: number;
    lineHeight: number;
    font: string;
    weight: number;
    color: string;
    align: 'right' | 'center';
    alpha: number;
    accentWord?: string;
    accentColor?: string;
    maxLines?: number;
  },
): number {
  const { x, y, maxWidth, size, lineHeight, font, weight, color, align, alpha, maxLines } = options;
  ctx.save();
  // Text lives outside the camera transform: measureText ignores transforms,
  // so drawing text inside a zoomed/scaled context overflows the safe margins.
  ctx.setTransform(baseScale, 0, 0, baseScale, 0, 0);
  ctx.globalAlpha = alpha;
  ctx.font = `${weight} ${size}px "${font}", "IBM Plex Sans Arabic", sans-serif`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';

  const lines = wrapLines(ctx, text, maxWidth, maxLines ?? 4);
  let cursor = y;
  for (const line of lines) {
    const lineWidth = ctx.measureText(line).width;
    const left = align === 'center' ? x - lineWidth / 2 : x - lineWidth;

    ctx.fillStyle = color;
    ctx.fillText(line, left, cursor);

    const word = options.accentWord;
    if (word && line.includes(word)) {
      const before = line.slice(0, line.indexOf(word));
      const beforeWidth = ctx.measureText(before).width;
      const wordWidth = ctx.measureText(word).width;
      ctx.fillStyle = options.accentColor ?? color;
      ctx.fillText(word, left + lineWidth - beforeWidth - wordWidth, cursor);
    }

    cursor += lineHeight;
  }
  ctx.restore();
  return cursor - y;
}

function drawPhoto(
  ctx: CanvasRenderingContext2D,
  image: HTMLImageElement,
  variant: string,
  box: { x: number; y: number; w: number; h: number },
  unit: number,
  accent: string,
) {
  const { x, y, w, h } = box;
  ctx.save();
  if (variant === 'circle') {
    const size = Math.min(w, h);
    ctx.beginPath();
    ctx.arc(x + w / 2, y + h / 2, size / 2, 0, Math.PI * 2);
    ctx.clip();
    ctx.drawImage(image, x + (w - size) / 2, y + (h - size) / 2, size, size);
    ctx.restore();
    return;
  }
  const radius = unit * (variant === 'phone' ? 0.05 : variant === 'glass' ? 0.04 : 0.03);
  roundRect(ctx, x, y, w, h, radius);
  ctx.save();
  ctx.clip();
  // cover fit
  const ratio = Math.max(w / image.width, h / image.height);
  const dw = image.width * ratio;
  const dh = image.height * ratio;
  ctx.drawImage(image, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
  ctx.restore();

  if (variant === 'phone') {
    ctx.strokeStyle = 'rgba(11,17,22,0.9)';
    ctx.lineWidth = unit * 0.014;
    roundRect(ctx, x, y, w, h, radius);
    ctx.stroke();
  } else if (variant === 'glass') {
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = Math.max(1, unit * 0.004);
    roundRect(ctx, x, y, w, h, radius);
    ctx.stroke();
  } else {
    ctx.strokeStyle = accent + '55';
    ctx.lineWidth = Math.max(1, unit * 0.003);
    roundRect(ctx, x, y, w, h, radius);
    ctx.stroke();
  }
  ctx.restore();
}

/** Device-pixel scale of the export canvas; text resets to this transform. */
let baseScale = 1;

/** Draws one frame of the video at `timeSec`. */
export function drawFrame(
  ctx: CanvasRenderingContext2D,
  spec: VideoSpec,
  assets: RenderAssets,
  timeSec: number,
  exportScale = 1,
): void {
  baseScale = exportScale;
  const W = spec.width;
  const H = spec.height;
  const unit = Math.min(W, H);
  const pad = unit * 0.08;
  const { palette, headingFont, bodyFont } = spec.direction;

  let scene: Scene = spec.direction.scenes[0];
  let sceneIndex = 0;
  let local = 0;
  let acc = 0;
  for (let i = 0; i < spec.direction.scenes.length; i += 1) {
    const candidate = spec.direction.scenes[i];
    if (timeSec < acc + candidate.seconds) {
      scene = candidate;
      sceneIndex = i;
      local = timeSec - acc;
      break;
    }
    acc += candidate.seconds;
    scene = candidate;
    sceneIndex = i;
    local = candidate.seconds;
  }
  const progress = Math.min(1, Math.max(0, local / Math.max(0.001, scene.seconds)));
  const fade = sceneIndex === 0 ? Math.min(1, local / 0.18) : Math.min(1, local / 0.18);

  // background
  const gradient = ctx.createLinearGradient(0, 0, W, H);
  gradient.addColorStop(0, palette.bg);
  gradient.addColorStop(1, palette.bg2);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, W, H);

  const blobs = [
    { color: palette.accent, x: 0.24, y: 0.28, speed: 0.32, alpha: 0.5 },
    { color: palette.accent2, x: 0.76, y: 0.66, speed: 0.24, alpha: 0.42 },
    { color: palette.bg2, x: 0.56, y: 0.14, speed: 0.4, alpha: 0.5 },
  ];
  for (const blob of blobs) {
    const bx = (blob.x + Math.sin(timeSec * blob.speed) * 0.08) * W;
    const by = (blob.y + Math.cos(timeSec * blob.speed * 0.8) * 0.06) * H;
    const radius = unit * 0.6;
    const radial = ctx.createRadialGradient(bx, by, 0, bx, by, radius);
    radial.addColorStop(0, blob.color);
    radial.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = blob.alpha;
    ctx.fillStyle = radial;
    ctx.fillRect(bx - radius, by - radius, radius * 2, radius * 2);
    ctx.globalAlpha = 1;
  }

  // camera
  const cam = scene.camera;
  const scale = lerp(cam.scaleFrom, cam.scaleTo, progress);
  const moveX = (lerp(cam.xFrom, cam.xTo, progress) / 100) * W;
  const moveY = (lerp(cam.yFrom, cam.yTo, progress) / 100) * H;
  const rotate = (lerp(-cam.rotate, cam.rotate, progress) * Math.PI) / 180;

  ctx.save();
  ctx.globalAlpha = fade;
  ctx.translate(W / 2 + moveX, H / 2 + moveY);
  ctx.rotate(rotate);
  ctx.scale(scale, scale);
  ctx.translate(-W / 2, -H / 2);

  const photo = scene.photoIndex !== null && scene.photoIndex !== undefined ? assets.photos[scene.photoIndex] : undefined;
  const isFullPhoto = scene.kind === 'photo' && !!photo && (scene.photoFrame ?? 'clean') === 'full';

  if (isFullPhoto && photo) {
    const ratio = Math.max(W / photo.width, H / photo.height);
    ctx.drawImage(photo, (W - photo.width * ratio) / 2, (H - photo.height * ratio) / 2, photo.width * ratio, photo.height * ratio);
    const shade = ctx.createLinearGradient(0, H * 0.45, 0, H);
    shade.addColorStop(0, 'rgba(0,0,0,0.05)');
    shade.addColorStop(1, 'rgba(0,0,0,0.72)');
    ctx.fillStyle = shade;
    ctx.fillRect(0, H * 0.45, W, H * 0.55);
  }

  const svg = assets.svgs[sceneIndex];
  if (svg && scene.svgArt) {
    const size = scene.svgArt.placement === 'backdrop' ? unit * 0.9 : unit * 0.5;
    const x = scene.svgArt.placement === 'backdrop' ? (W - size) / 2 : W - size - pad * 0.4;
    const y = scene.svgArt.placement === 'backdrop' ? (H - size) / 2 : H - size - pad * 0.4;
    ctx.globalAlpha = fade * scene.svgArt.opacity;
    ctx.drawImage(svg, x, y, size, size);
    ctx.globalAlpha = fade;
  }

  const contentTop = pad;
  const maxTextWidth = W - pad * 2;
  const textAlpha = Math.min(1, Math.max(0, (local - 0.05) / 0.45));
  const headlineSize = scene.kind === 'hook' ? unit * 0.088 : scene.kind === 'quote' ? unit * 0.058 : unit * 0.072;

  if (scene.kind === 'hook' || scene.kind === 'cta' || scene.kind === 'quote') {
    let y = contentTop + (H - pad * 2) * (scene.kind === 'quote' ? 0.3 : 0.32);
    if (scene.kicker) {
      ctx.save();
      ctx.setTransform(baseScale, 0, 0, baseScale, 0, 0);
      ctx.globalAlpha = fade;
      ctx.font = `600 ${unit * 0.022}px "${bodyFont}", sans-serif`;
      ctx.fillStyle = palette.accent;
      ctx.textAlign = 'center';
          ctx.fillText(scene.kicker, W / 2, y);
      ctx.restore();
      y += unit * 0.05;
    }
    y += drawTextBlock(ctx, scene.headline, {
      x: W / 2,
      y,
      maxWidth: maxTextWidth,
      size: headlineSize,
      lineHeight: headlineSize * 1.24,
      font: headingFont,
      weight: 800,
      color: palette.ink,
      align: 'center',
      alpha: textAlpha,
      accentWord: scene.emphasis,
      accentColor: palette.accent,
      maxLines: 3,
    });
    if (scene.subline) {
      y += unit * 0.03;
      drawTextBlock(ctx, scene.subline, {
        x: W / 2,
        y,
        maxWidth: maxTextWidth * 0.9,
        size: unit * 0.03,
        lineHeight: unit * 0.045,
        font: bodyFont,
        weight: 400,
        color: palette.ink,
        align: 'center',
        alpha: textAlpha * 0.85,
        maxLines: 3,
      });
    }
  } else if (scene.kind === 'list') {
    let y = contentTop + (H - pad * 2) * 0.22;
    y += drawTextBlock(ctx, scene.headline, {
      x: W - pad,
      y,
      maxWidth: maxTextWidth,
      size: headlineSize,
      lineHeight: headlineSize * 1.24,
      font: headingFont,
      weight: 800,
      color: palette.ink,
      align: 'right',
      alpha: textAlpha,
      accentWord: scene.emphasis,
      accentColor: palette.accent,
      maxLines: 2,
    });
    y += unit * 0.05;
    (scene.items ?? []).forEach((item, index) => {
      ctx.save();
      ctx.setTransform(baseScale, 0, 0, baseScale, 0, 0);
      ctx.globalAlpha = textAlpha;
      ctx.beginPath();
      ctx.arc(W - pad - unit * 0.024, y + unit * 0.024, unit * 0.024, 0, Math.PI * 2);
      ctx.fillStyle = index % 2 === 0 ? palette.accent : palette.accent2;
      ctx.fill();
      ctx.fillStyle = palette.bg;
      ctx.font = `700 ${unit * 0.022}px "${bodyFont}", sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText(String(index + 1), W - pad - unit * 0.024, y + unit * 0.032);
      ctx.fillStyle = palette.ink;
      ctx.font = `400 ${unit * 0.032}px "${bodyFont}", sans-serif`;
      ctx.textAlign = 'right';
          ctx.fillText(item, W - pad - unit * 0.07, y + unit * 0.006);
      ctx.restore();
      y += unit * 0.058;
    });
  } else {
    // statement / feature / photo
    let y = contentTop + (H - pad * 2) * 0.18;
    if (scene.kicker) {
      ctx.save();
      ctx.setTransform(baseScale, 0, 0, baseScale, 0, 0);
      ctx.globalAlpha = fade;
      ctx.font = `600 ${unit * 0.022}px "${bodyFont}", sans-serif`;
      ctx.fillStyle = palette.accent;
      ctx.textAlign = 'right';
          ctx.fillText(scene.kicker, W - pad, y);
      ctx.restore();
      y += unit * 0.05;
    }
    y += drawTextBlock(ctx, scene.headline, {
      x: W - pad,
      y,
      maxWidth: maxTextWidth,
      size: headlineSize,
      lineHeight: headlineSize * 1.24,
      font: headingFont,
      weight: 800,
      color: palette.ink,
      align: 'right',
      alpha: textAlpha,
      accentWord: scene.emphasis,
      accentColor: palette.accent,
      maxLines: 3,
    });

    if (photo && !isFullPhoto) {
      const boxH = Math.min((H - pad * 2) * 0.42, (W - pad * 2) * 0.75);
      const boxW = Math.min(W - pad * 2, boxH * 1.35);
      drawPhoto(ctx, photo, scene.photoFrame ?? 'clean', { x: (W - boxW) / 2, y: y + unit * 0.05, w: boxW, h: boxH }, unit, palette.accent);
      y += boxH + unit * 0.06;
    }

    if (scene.subline) {
      drawTextBlock(ctx, scene.subline, {
        x: W - pad,
        y: Math.min(y + unit * 0.04, H - pad - unit * 0.1),
        maxWidth: maxTextWidth * 0.95,
        size: unit * 0.03,
        lineHeight: unit * 0.045,
        font: bodyFont,
        weight: 400,
        color: palette.ink,
        align: 'right',
        alpha: textAlpha * 0.85,
        maxLines: 3,
      });
    }
  }

  ctx.restore();
}

export function sceneAt(spec: VideoSpec, timeSec: number): { scene: Scene; index: number; local: number } {
  let acc = 0;
  for (let i = 0; i < spec.direction.scenes.length; i += 1) {
    const scene = spec.direction.scenes[i];
    if (timeSec < acc + scene.seconds) return { scene, index: i, local: timeSec - acc };
    acc += scene.seconds;
  }
  const last = spec.direction.scenes.length - 1;
  return { scene: spec.direction.scenes[last], index: last, local: spec.direction.scenes[last].seconds };
}
