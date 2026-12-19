import {
  ASPECTS,
  AUDIO_MOODS,
  SOUND_KINDS,
  BACKGROUNDS,
  FONTS,
  MOTIONS,
  PHOTO_FRAMES,
  SCENE_KINDS,
  SVG_PLACEMENTS,
  type Aspect,
  type AudioMood,
  type BackgroundStyle,
  type Camera,
  type Direction,
  type FontId,
  type MotionPreset,
  type Palette,
  type PhotoFrame,
  type Scene,
  type SceneKind,
  type SceneSvg,
  type SoundEvent,
  type SoundKind,
  type SvgPlacement,
  type VideoSpec,
} from '../types/video';
import { sanitizeSvg } from './svg';

export class VideoPlanError extends Error {}

const HEADLINE_WORDS = 6;
const SUBLINE_WORDS = 16;
const ITEM_WORDS = 6;
const MAX_ITEMS = 4;

function asString(value: unknown, maxLen = 160): string {
  if (typeof value !== 'string') return '';
  return value.replace(/\s+/g, ' ').trim().slice(0, maxLen);
}

function limitWords(text: string, max: number): string {
  const words = text.split(' ').filter(Boolean);
  if (words.length <= max) return text;
  return words.slice(0, max).join(' ');
}

function num(value: unknown, fallback: number): number {
  const n = typeof value === 'number' ? value : Number.parseFloat(String(value ?? ''));
  return Number.isFinite(n) ? n : fallback;
}

function pick<T extends string>(value: unknown, allowed: readonly T[], fallback: T): T {
  const v = typeof value === 'string' ? value.trim() : '';
  return (allowed as readonly string[]).includes(v) ? (v as T) : fallback;
}

function hex(value: unknown, fallback: string): string {
  const v = typeof value === 'string' ? value.trim() : '';
  if (/^#[0-9a-f]{6}$/i.test(v)) return v.toLowerCase();
  if (/^#[0-9a-f]{3}$/i.test(v)) {
    return `#${v[1]}${v[1]}${v[2]}${v[2]}${v[3]}${v[3]}`.toLowerCase();
  }
  return fallback;
}

function luminance(hexColor: string): number {
  const h = hexColor.replace('#', '');
  const channels = [0, 2, 4].map((i) => {
    const c = parseInt(h.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}

export function contrastRatio(a: string, b: string): number {
  const la = luminance(a);
  const lb = luminance(b);
  const light = Math.max(la, lb);
  const dark = Math.min(la, lb);
  return (light + 0.05) / (dark + 0.05);
}

/** Keeps the text legible even when the model picks a weak pairing. */
function readableInk(ink: string, bg: string, bg2: string): string {
  const worst = Math.min(contrastRatio(ink, bg), contrastRatio(ink, bg2));
  if (worst >= 4.5) return ink;
  const light = '#f7f4ec';
  const dark = '#111a22';
  const lightScore = Math.min(contrastRatio(light, bg), contrastRatio(light, bg2));
  const darkScore = Math.min(contrastRatio(dark, bg), contrastRatio(dark, bg2));
  return lightScore >= darkScore ? light : dark;
}

function normalizePalette(raw: unknown): Palette {
  const p = (raw ?? {}) as Record<string, unknown>;
  const bg = hex(p.bg, '#101820');
  const bg2 = hex(p.bg2, bg);
  const accent = hex(p.accent, '#e9b96e');
  const accent2 = hex(p.accent2, accent);
  const ink = readableInk(hex(p.ink, '#f7f4ec'), bg, bg2);
  return { bg, bg2, ink, accent, accent2 };
}

function normalizeCamera(raw: unknown): Camera {
  const c = (raw ?? {}) as Record<string, unknown>;
  const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));
  return {
    scaleFrom: clamp(num(c.scaleFrom, 1), 0.9, 1.3),
    scaleTo: clamp(num(c.scaleTo, 1.06), 0.9, 1.35),
    xFrom: clamp(num(c.xFrom, 0), -10, 10),
    yFrom: clamp(num(c.yFrom, 0), -10, 10),
    xTo: clamp(num(c.xTo, 0), -10, 10),
    yTo: clamp(num(c.yTo, 0), -10, 10),
    rotate: clamp(num(c.rotate, 0), -4, 4),
  };
}

function normalizeSvgArt(raw: unknown): SceneSvg | null {
  if (!raw || typeof raw !== 'object') return null;
  const art = raw as Record<string, unknown>;
  const clean = sanitizeSvg(art.svg);
  if (!clean.svg) return null;
  return {
    svg: clean.svg,
    placement: pick<SvgPlacement>(art.placement, SVG_PLACEMENTS, 'corner'),
    opacity: Math.min(1, Math.max(0.08, num(art.opacity, 0.5))),
  };
}

const DEFAULT_SFX: Record<string, SoundEvent[]> = {
  hook: [{ kind: 'impact', at: 0.02, gain: 0.9 }],
  statement: [{ kind: 'whoosh', at: 0.02, gain: 0.6 }],
  feature: [
    { kind: 'whoosh', at: 0.02, gain: 0.5 },
    { kind: 'pop', at: 0.22, gain: 0.55 },
  ],
  list: [
    { kind: 'whoosh', at: 0.02, gain: 0.45 },
    { kind: 'ding', at: 0.35, gain: 0.4 },
  ],
  quote: [{ kind: 'pop', at: 0.12, gain: 0.45 }],
  photo: [{ kind: 'whoosh', at: 0.02, gain: 0.5 }],
  cta: [
    { kind: 'pop', at: 0.12, gain: 0.5 },
    { kind: 'click', at: 0.55, gain: 0.7 },
  ],
};

function normalizeSoundEvents(raw: unknown, kind: SceneKind): SoundEvent[] {
  const list = Array.isArray(raw) ? raw : [];
  const cleaned = list
    .map((item) => {
      const event = (item ?? {}) as Record<string, unknown>;
      const eventKind = pick<SoundKind>(event.kind, SOUND_KINDS, 'pop');
      return {
        kind: eventKind,
        at: Math.min(0.98, Math.max(0, num(event.at, 0.1))),
        gain: Math.min(1, Math.max(0.1, num(event.gain, 0.6))),
      };
    })
    .slice(0, 4);
  if (cleaned.length) return cleaned;
  return DEFAULT_SFX[kind] ?? [{ kind: 'pop', at: 0.1, gain: 0.5 }];
}

function normalizeScene(raw: unknown, photoCount: number, index: number): Scene {
  const s = (raw ?? {}) as Record<string, unknown>;
  const headline = limitWords(asString(s.headline, 140), HEADLINE_WORDS);
  if (!headline) {
    throw new VideoPlanError(`المشهد رقم ${index + 1} وصل من غير عنوان. جرّب توليد تاني.`);
  }
  const kind = pick<SceneKind>(s.kind, SCENE_KINDS, 'statement');
  const subline = limitWords(asString(s.subline, 220), SUBLINE_WORDS);
  const kicker = limitWords(asString(s.kicker, 40), 4);
  const items = Array.isArray(s.items)
    ? s.items
        .map((item) => limitWords(asString(item, 60), ITEM_WORDS))
        .filter(Boolean)
        .slice(0, MAX_ITEMS)
    : [];

  const photoRaw = s.photoIndex;
  let photoIndex: number | null = null;
  if (photoRaw !== null && photoRaw !== undefined && photoCount > 0) {
    const parsed = Math.round(num(photoRaw, -1));
    if (parsed >= 0 && parsed < photoCount) photoIndex = parsed;
  }

  const frame: PhotoFrame = pick<PhotoFrame>(s.photoFrame, PHOTO_FRAMES, 'clean');
  const emphasis = asString(s.emphasis, 40);

  return {
    kind,
    seconds: Math.min(12, Math.max(1.6, num(s.seconds, 4))),
    kicker: kicker || undefined,
    headline,
    subline: subline || undefined,
    items: items.length ? items : undefined,
    photoIndex,
    photoFrame: photoIndex !== null ? frame : undefined,
    motion: pick<MotionPreset>(s.motion, MOTIONS, 'rise'),
    camera: normalizeCamera(s.camera),
    svgArt: normalizeSvgArt(s.svgArt),
    emphasis: emphasis && headline.includes(emphasis) ? emphasis : undefined,
    soundEvents: normalizeSoundEvents(s.soundEvents, kind),
  };
}

function normalizeDirection(raw: unknown, photoCount: number): Direction {
  const d = (raw ?? {}) as Record<string, unknown>;
  const scenesRaw = Array.isArray(d.scenes) ? d.scenes : [];
  if (scenesRaw.length < 2) {
    throw new VideoPlanError('المخرج رجّع أقل من مشهدين. جرّب توليد تاني.');
  }
  const scenes = scenesRaw.slice(0, 10).map((scene, i) => normalizeScene(scene, photoCount, i));

  return {
    title: asString(d.title, 80) || 'فيديو',
    concept: asString(d.concept, 300),
    palette: normalizePalette(d.palette),
    headingFont: pick<FontId>(d.headingFont, FONTS, 'Tajawal'),
    bodyFont: pick<FontId>(d.bodyFont, FONTS, 'IBM Plex Sans Arabic'),
    background: pick<BackgroundStyle>(d.background, BACKGROUNDS, 'mesh'),
    grain: Math.min(1, Math.max(0, num(d.grain, 0.18))),
    audioMood: pick<AudioMood>(d.audioMood, AUDIO_MOODS, 'corporate-modern'),
    scenes,
  };
}

/** Fits the scene durations to the requested total, keeping the authored rhythm. */
function fitDuration(scenes: Scene[], durationSec: number): Scene[] {
  const sum = scenes.reduce((acc, s) => acc + s.seconds, 0);
  if (sum <= 0) {
    const each = durationSec / scenes.length;
    return scenes.map((s) => ({ ...s, seconds: each }));
  }
  const factor = durationSec / sum;
  return scenes.map((s) => ({ ...s, seconds: s.seconds * factor }));
}

export interface NormalizeInput {
  raw: unknown;
  idea: string;
  aspect: Aspect;
  durationSec: number;
  photoCount: number;
  fps: number;
}

export function normalizeSpec({ raw, idea, aspect, durationSec, photoCount, fps }: NormalizeInput): VideoSpec {
  const payload = (raw ?? {}) as Record<string, unknown>;
  const directionRaw = (payload.direction ?? payload) as Record<string, unknown>;
  const direction = normalizeDirection(directionRaw, photoCount);
  const scenes = fitDuration(direction.scenes, durationSec);
  const size = ASPECTS.find((a) => a.id === aspect) ?? ASPECTS[0];

  return {
    version: 1,
    idea,
    aspect,
    durationSec,
    fps,
    width: size.width,
    height: size.height,
    direction: { ...direction, scenes },
  };
}
