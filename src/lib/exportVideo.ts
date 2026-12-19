import { canRenderMediaOnWeb, renderMediaOnWeb, type RenderMediaOnWebOptions } from '@remotion/web-renderer';
import type { VideoSpec } from '../types/video';
import { MotionVideo, type MotionVideoProps } from '../video/MotionVideo';
import { audioBufferToWav, renderMix } from './audioEngine';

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

export async function checkExportSupport(spec: VideoSpec): Promise<boolean> {
  try {
    const result = await canRenderMediaOnWeb({
      container: 'mp4',
      videoCodec: 'h264',
      audioCodec: 'aac',
      width: spec.width,
      height: spec.height,
    });
    return result.canRender;
  } catch {
    return false;
  }
}

/**
 * Renders the real composition frame by frame in the browser, mixes the audio
 * offline, and muxes MP4 (H.264 + AAC). Falls back to WebM (VP9 + Opus) when the
 * browser cannot do H.264/AAC in WebCodecs, and reports the real format.
 */
export async function exportVideo(request: ExportRequest): Promise<ExportResult> {
  const { spec, photos, music, musicVolume, sfxVolume, quality, signal, onProgress } = request;

  onProgress(4, 'بنجهّز الصوت…');
  const mixed = await renderMix({ spec, music, musicVolume, sfxVolume });
  const wav = audioBufferToWav(mixed);
  const audioSrc = URL.createObjectURL(wav);

  const durationInFrames = frameCount(spec);
  const scale = scaleFor(spec, quality);

  const inputProps: MotionVideoProps = { spec, photos, audioSrc };
  const composition = {
    component: MotionVideo,
    id: 'motion-ai-studio',
    width: spec.width,
    height: spec.height,
    fps: spec.fps,
    durationInFrames,
    defaultProps: inputProps,
  };

  const run = async (container: ExportFormat, videoCodec: 'h264' | 'vp9', audioCodec: 'aac' | 'opus') => {
    const options: RenderMediaOnWebOptions<any, MotionVideoProps> = {
      composition,
      inputProps,
      container,
      videoCodec,
      audioCodec,
      videoBitrate: quality === '1080p' ? 'high' : 'medium',
      scale,
      signal,
      muted: false,
      // Remotion free licence: this is an individual project
      licenseKey: 'free-license',
      onProgress: (progress) => {
        const percent = Math.min(96, 8 + Math.round(progress.progress * 88));
        onProgress(percent, 'بنرسم المشاهد ونضغط الفيديو…');
      },
    };
    return await renderMediaOnWeb(options);
  };

  try {
    let format: ExportFormat = 'mp4';
    let result;
    try {
      result = await run('mp4', 'h264', 'aac');
    } catch (error) {
      if (signal.aborted) throw error;
      onProgress(10, 'المتصفح مش بيدعم MP4 — بنصدّر WebM…');
      format = 'webm';
      result = await run('webm', 'vp9', 'opus');
    }

    onProgress(97, 'بنكتب الملف…');
    const blob = await result.getBlob();
    const mime = blob.type || (format === 'mp4' ? 'video/mp4' : 'video/webm');
    return { blob, format, mime, bytes: blob.size };
  } finally {
    URL.revokeObjectURL(audioSrc);
  }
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
