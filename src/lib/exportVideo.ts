import type { VideoSpec } from '../types/video';
import { renderMix } from './audioEngine';
import { drawFrame, loadAssets } from './canvasRenderer';

export type ExportQuality = '720p' | '1080p';
export type ExportFormat = 'mp4' | 'webm';

export interface ExportRequest {
  spec: VideoSpec;
  photos: string[];
  music: AudioBuffer | null;
  musicVolume: number;
  sfxVolume: number;
  quality: ExportQuality;
  signal: AbortSignal;
  onProgress: (percent: number, stage: string) => void;
}

export interface ExportResult {
  blob: Blob;
  format: ExportFormat;
  mime: string;
  bytes: number;
}

export function frameCount(spec: VideoSpec): number {
  return spec.direction.scenes.reduce(
    (total, scene) => total + Math.max(1, Math.round(scene.seconds * spec.fps)),
    0,
  );
}

function scaleFor(spec: VideoSpec, quality: ExportQuality): number {
  const longEdge = quality === '1080p' ? 1920 : 1280;
  return longEdge / Math.max(spec.width, spec.height);
}

function pickMime(): string {
  // MP4 first (it carries a proper duration header), then WebM for browsers
  // that cannot record MP4 at all. The real format is shown to the user.
  const candidates = [
    'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
    'video/mp4',
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm',
  ];
  for (const candidate of candidates) {
    if (typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(candidate)) return candidate;
  }
  return 'video/webm';
}

/**
 * Renders every frame with Canvas 2D at a computed time (frame / fps), records it
 * with MediaRecorder, and records the offline audio mix on the same clock.
 * MediaRecorder captures in real time, so the export takes about as long as the video.
 */
/** Canvas measures text with whatever font is ready: force the real webfonts first. */
async function ensureFonts(spec: VideoSpec): Promise<void> {
  if (typeof document === 'undefined' || !document.fonts) return;
  const unit = Math.min(spec.width, spec.height);
  const sizes = [0.022, 0.03, 0.058, 0.072, 0.088].map((factor) => Math.round(unit * factor));
  const jobs: Promise<unknown>[] = [];
  for (const family of [spec.direction.headingFont, spec.direction.bodyFont]) {
    for (const size of sizes) {
      jobs.push(document.fonts.load(`800 ${size}px "${family}"`, 'ابجد').catch(() => undefined));
      jobs.push(document.fonts.load(`400 ${size}px "${family}"`, 'ابجد').catch(() => undefined));
    }
  }
  await Promise.all(jobs);
  await document.fonts.ready.catch(() => undefined);
}

export async function exportVideo(request: ExportRequest): Promise<ExportResult> {
  const { spec, photos, music, musicVolume, sfxVolume, quality, signal, onProgress } = request;

  if (typeof MediaRecorder === 'undefined') {
    throw new Error('المتصفح ده مش بيدعم التسجيل.');
  }

  onProgress(2, 'بنجهّز الخطوط والصوت…');
  await ensureFonts(spec);
  const mixed = await renderMix({ spec, music, musicVolume, sfxVolume });
  const assets = await loadAssets(spec, photos);

  const scale = scaleFor(spec, quality);
  const width = Math.round((spec.width * scale) / 2) * 2;
  const height = Math.round((spec.height * scale) / 2) * 2;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) throw new Error('الرسم على الكانفس مش متاح.');

  const duration = spec.direction.scenes.reduce((total, scene) => total + scene.seconds, 0);

  const AudioCtor = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const audioCtx = new AudioCtor();
  const destination = audioCtx.createMediaStreamDestination();
  const source = audioCtx.createBufferSource();
  source.buffer = mixed;
  source.connect(destination);

  const stream = canvas.captureStream(30);
  destination.stream.getAudioTracks().forEach((track) => stream.addTrack(track));

  const mime = pickMime();
  const recorder = new MediaRecorder(stream, {
    mimeType: mime,
    videoBitsPerSecond: quality === '1080p' ? 8_000_000 : 4_000_000,
    audioBitsPerSecond: 128_000,
  });
  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (event) => {
    if (event.data.size > 0) chunks.push(event.data);
  };
  const stopped = new Promise<void>((resolve) => {
    recorder.onstop = () => resolve();
  });

  // first frame before the recorder starts so the file never opens on black
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  drawFrame(ctx, spec, assets, 0, scale);
  recorder.start(250);
  await audioCtx.resume();
  source.start();

  const startedAt = performance.now();
  let aborted = false;

  await new Promise<void>((resolve) => {
    const tick = () => {
      if (signal.aborted) {
        aborted = true;
        resolve();
        return;
      }
      const elapsed = (performance.now() - startedAt) / 1000;
      const time = Math.min(duration, elapsed);
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      drawFrame(ctx, spec, assets, time, scale);
      const percent = Math.min(95, 5 + Math.round((time / duration) * 90));
      onProgress(percent, 'بنرسم ونسجّل الفيديو في الوقت الحقيقي…');
      if (elapsed >= duration) {
        resolve();
        return;
      }
      window.setTimeout(tick, 1000 / 30);
    };
    window.setTimeout(tick, 1000 / 30);
  });

  try {
    source.stop();
  } catch {
    /* already stopped */
  }
  if (recorder.state !== 'inactive') recorder.stop();
  await stopped;
  stream.getTracks().forEach((track) => track.stop());
  await audioCtx.close().catch(() => undefined);

  if (aborted) throw new DOMException('cancelled', 'AbortError');

  onProgress(98, 'بنكتب الملف…');
  const format: ExportFormat = mime.includes('mp4') ? 'mp4' : 'webm';
  const blob = new Blob(chunks, { type: format === 'mp4' ? 'video/mp4' : 'video/webm' });
  if (!blob.size) throw new Error('الملف طلع فاضي. جرّب تاني.');
  return { blob, format, mime, bytes: blob.size };
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
