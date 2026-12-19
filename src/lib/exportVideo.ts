import {
  AudioBufferSource,
  BufferTarget,
  CanvasSource,
  Mp4OutputFormat,
  Output,
  canEncodeAudio,
  canEncodeVideo,
} from 'mediabunny';
import { registerAacEncoder } from '@mediabunny/aac-encoder';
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

/** Canvas at the export resolution, plus the numbers every path needs. */
function createSurface(spec: VideoSpec, quality: ExportQuality) {
  const scale = scaleFor(spec, quality);
  const width = Math.round((spec.width * scale) / 2) * 2;
  const height = Math.round((spec.height * scale) / 2) * 2;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) throw new Error('الرسم على الكانفس مش متاح.');
  const duration = spec.direction.scenes.reduce((total, scene) => total + scene.seconds, 0);
  return { canvas, ctx, scale, width, height, duration };
}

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

function pickWebmMime(): string {
  const candidates = ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
  for (const candidate of candidates) {
    if (typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(candidate)) return candidate;
  }
  return '';
}

let aacRegistered = false;

async function supportsWebCodecs(width: number, height: number): Promise<boolean> {
  if (typeof VideoEncoder === 'undefined') return false;
  if (!aacRegistered) {
    try {
      registerAacEncoder();
    } catch {
      /* older browsers */
    }
    aacRegistered = true;
  }
  try {
    const video = await canEncodeVideo('avc', { width, height, frameRate: 30 });
    const audio = await canEncodeAudio('aac', { numberOfChannels: 2, sampleRate: 48000 });
    return video && audio;
  } catch {
    return false;
  }
}

/** Frame-by-frame WebCodecs encode into a real H.264 + AAC MP4. */
async function exportMp4(
  request: ExportRequest,
  mixed: AudioBuffer,
  assets: Awaited<ReturnType<typeof loadAssets>>,
  surface: ReturnType<typeof createSurface>,
): Promise<ExportResult> {
  const { spec, quality, signal, onProgress } = request;
  const { canvas, ctx, scale, duration } = surface;
  const fps = 30;

  const output = new Output({
    format: new Mp4OutputFormat({ fastStart: 'in-memory' }),
    target: new BufferTarget(),
  });
  const videoSource = new CanvasSource(canvas, {
    codec: 'avc',
    bitrate: quality === '1080p' ? 8_000_000 : 4_000_000,
    keyFrameInterval: 2,
  });
  const audioSource = new AudioBufferSource({ codec: 'aac', bitrate: 128_000 });
  output.addVideoTrack(videoSource, { frameRate: fps });
  output.addAudioTrack(audioSource);

  await output.start();

  onProgress(6, 'بنجهّز الصوت (AAC)…');
  await audioSource.add(mixed);
  audioSource.close();

  const total = Math.max(1, Math.round(duration * fps));
  for (let index = 0; index < total; index += 1) {
    if (signal.aborted) {
      videoSource.close();
      await output.cancel().catch(() => undefined);
      throw new DOMException('cancelled', 'AbortError');
    }
    const time = Math.min(duration, index / fps);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    drawFrame(ctx, spec, assets, time, scale);
    await videoSource.add(index / fps, 1 / fps);
    const percent = Math.min(94, 8 + Math.round((index / total) * 86));
    onProgress(percent, 'بنرمّز الفيديو (H.264) فريم فريم…');
  }

  videoSource.close();
  onProgress(96, 'بنكتب ملف MP4…');
  await output.finalize();

  const buffer = output.target.buffer;
  if (!buffer || !buffer.byteLength) throw new Error('الملف طلع فاضي. جرّب تاني.');
  const blob = new Blob([buffer], { type: 'video/mp4' });
  return { blob, format: 'mp4', mime: 'video/mp4', bytes: blob.size };
}

/** Fallback for browsers without WebCodecs H.264/AAC: real-time MediaRecorder WebM. */
async function exportWebm(
  request: ExportRequest,
  mixed: AudioBuffer,
  assets: Awaited<ReturnType<typeof loadAssets>>,
  surface: ReturnType<typeof createSurface>,
): Promise<ExportResult> {
  const { spec, quality, signal, onProgress } = request;
  const { canvas, ctx, scale, duration } = surface;

  if (typeof MediaRecorder === 'undefined') throw new Error('المتصفح ده مش بيدعم التصدير.');
  const mime = pickWebmMime();
  if (!mime) throw new Error('المتصفح ده مش بيدعم تسجيل الفيديو.');

  const AudioCtor = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const audioCtx = new AudioCtor();
  const destination = audioCtx.createMediaStreamDestination();
  const source = audioCtx.createBufferSource();
  source.buffer = mixed;
  source.connect(destination);

  const stream = canvas.captureStream(30);
  destination.stream.getAudioTracks().forEach((track) => stream.addTrack(track));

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
  const blob = new Blob(chunks, { type: 'video/webm' });
  if (!blob.size) throw new Error('الملف طلع فاضي. جرّب تاني.');
  return { blob, format: 'webm', mime, bytes: blob.size };
}

export async function exportVideo(request: ExportRequest): Promise<ExportResult> {
  const { spec, photos, music, musicVolume, sfxVolume, quality, signal, onProgress } = request;

  onProgress(2, 'بنجهّز الخطوط والصوت…');
  await ensureFonts(spec);
  const mixed = await renderMix({ spec, music, musicVolume, sfxVolume });
  const assets = await loadAssets(spec, photos);
  const surface = createSurface(spec, quality);

  if (signal.aborted) throw new DOMException('cancelled', 'AbortError');

  const useWebCodecs = await supportsWebCodecs(surface.width, surface.height);
  if (useWebCodecs) return exportMp4(request, mixed, assets, surface);
  return exportWebm(request, mixed, assets, surface);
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
