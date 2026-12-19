import { Player, type PlayerRef } from '@remotion/player';
import { useCallback, useEffect, useRef, useState } from 'react';
import { BUILT_IN_TRACKS, PreviewAudio, renderTrack, type MusicTrackDef } from '../lib/audioEngine';
import { downloadBlob, exportVideo, type ExportQuality, type ExportResult } from '../lib/exportVideo';
import { listUploads, saveUpload, type StoredTrack } from '../lib/musicLibrary';
import type { VideoSpec } from '../types/video';
import { MotionVideo } from '../video/MotionVideo';

interface Props {
  spec: VideoSpec;
  photos: string[];
  onNew: () => void;
}

function clock(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  return `00:${String(s).padStart(2, '0')}`;
}

export const ScreenPreview: React.FC<Props> = ({ spec, photos, onNew }) => {
  const playerRef = useRef<PlayerRef>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const audioRef = useRef<PreviewAudio | null>(null);
  const frameRef = useRef(0);
  const bufferCache = useRef<Map<string, AudioBuffer>>(new Map());
  const auditionTimer = useRef<number | null>(null);
  const uploadInput = useRef<HTMLInputElement>(null);

  const frames = spec.direction.scenes.reduce(
    (acc, scene) => acc + Math.max(1, Math.round(scene.seconds * spec.fps)),
    0,
  );
  const startFrame = Math.min(Math.max(0, frames - 1), Math.round(spec.fps * 0.7));

  const [playing, setPlaying] = useState(false);
  const [frame, setFrame] = useState(startFrame);
  const [stage, setStage] = useState({ width: 0, height: 0 });

  const [musicChoice, setMusicChoice] = useState<string>('none');
  const [musicBuffer, setMusicBuffer] = useState<AudioBuffer | null>(null);
  const [musicVolume, setMusicVolume] = useState(0.2);
  const [sfxVolume, setSfxVolume] = useState(0.6);
  const [uploads, setUploads] = useState<StoredTrack[]>([]);
  const [auditioning, setAuditioning] = useState<string | null>(null);
  const [musicBusy, setMusicBusy] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const [quality, setQuality] = useState<ExportQuality>('720p');
  const [exportState, setExportState] = useState<
    | { status: 'idle' }
    | { status: 'running'; percent: number; stage: string }
    | ({ status: 'done' } & ExportResult)
    | { status: 'error'; message: string }
  >({ status: 'idle' });
  const abortRef = useRef<AbortController | null>(null);

  const engine = useCallback((): PreviewAudio => {
    if (!audioRef.current) audioRef.current = new PreviewAudio();
    return audioRef.current;
  }, []);

  useEffect(() => {
    void listUploads().then(setUploads);
  }, []);

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const measure = () => setStage({ width: el.clientWidth, height: el.clientHeight });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // player events -> play state + frame
  useEffect(() => {
    const player = playerRef.current;
    if (!player) return;
    const onTime = (event: { detail: { frame: number } }) => {
      frameRef.current = event.detail.frame;
      setFrame(event.detail.frame);
    };
    const onPlay = () => setPlaying(true);
    const onPause = () => setPlaying(false);
    player.addEventListener('timeupdate', onTime);
    player.addEventListener('play', onPlay);
    player.addEventListener('pause', onPause);
    player.addEventListener('ended', onPause);
    const start = setTimeout(() => player.play(), 160);
    return () => {
      clearTimeout(start);
      player.removeEventListener('timeupdate', onTime);
      player.removeEventListener('play', onPlay);
      player.removeEventListener('pause', onPause);
      player.removeEventListener('ended', onPause);
    };
  }, [spec]);

  const loadBuffer = useCallback(
    async (choice: string): Promise<AudioBuffer | null> => {
      if (choice === 'none') return null;
      const cached = bufferCache.current.get(choice);
      if (cached) return cached;
      if (choice.startsWith('builtin-')) {
        const track = BUILT_IN_TRACKS.find((item) => item.id === choice);
        if (!track) return null;
        const buffer = await renderTrack(track);
        bufferCache.current.set(choice, buffer);
        return buffer;
      }
      const upload = uploads.find((item) => item.id === choice);
      if (!upload) return null;
      try {
        const buffer = await engine().decode(await upload.blob.arrayBuffer());
        bufferCache.current.set(choice, buffer);
        return buffer;
      } catch {
        setUploadError('الملف ده مش مقروء كصوت. جرّب MP3 أو WAV.');
        return null;
      }
    },
    [engine, uploads],
  );

  useEffect(() => {
    let cancelled = false;
    setMusicBusy(true);
    void loadBuffer(musicChoice).then((buffer) => {
      if (cancelled) return;
      setMusicBuffer(buffer);
      setMusicBusy(false);
    });
    return () => {
      cancelled = true;
    };
  }, [loadBuffer, musicChoice]);

  const stopAudio = useCallback(() => {
    engine().stop();
    setAuditioning(null);
  }, [engine]);

  const startAudio = useCallback(
    (fromFrame: number) => {
      engine()
        .start({
          spec,
          fromFrame,
          sfxVolume,
          musicVolume,
          music: musicBuffer,
        })
        .catch(() => undefined);
    },
    [engine, musicBuffer, musicVolume, sfxVolume, spec],
  );

  // keep audio glued to the player state
  useEffect(() => {
    if (playing) startAudio(frameRef.current);
    else engine().stop();
  }, [engine, playing, startAudio]);

  useEffect(() => {
    engine().setSfxVolume(sfxVolume);
  }, [engine, sfxVolume]);

  useEffect(() => {
    engine().setMusicVolume(musicVolume);
  }, [engine, musicVolume]);

  useEffect(() => () => {
    if (auditionTimer.current) window.clearTimeout(auditionTimer.current);
    audioRef.current?.stop();
  }, []);

  const audition = async (choice: string) => {
    const buffer = await loadBuffer(choice);
    if (!buffer) return;
    playerRef.current?.pause();
    stopAudio();
    setAuditioning(choice);
    await engine().start({
      spec,
      fromFrame: 0,
      sfxVolume: 0,
      musicVolume: Math.max(0.25, musicVolume),
      music: buffer,
    });
    auditionTimer.current = window.setTimeout(() => {
      engine().stop();
      setAuditioning(null);
    }, 6000);
  };

  const handleSeek = (value: number) => {
    frameRef.current = value;
    setFrame(value);
    playerRef.current?.seekTo(value);
    if (playing) startAudio(value);
  };

  const togglePlay = async () => {
    await engine().unlock();
    playerRef.current?.toggle();
  };

  const handleUpload = async (files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;
    setUploadError(null);
    const saved = await saveUpload(file);
    if (!saved) {
      setUploadError('مش قادر أقرأ الملف. استخدم MP3 أو WAV.');
      return;
    }
    setUploads((current) => [saved, ...current]);
    setMusicChoice(saved.id);
  };

  const startExport = async () => {
    const controller = new AbortController();
    abortRef.current = controller;
    playerRef.current?.pause();
    engine().stop();
    setExportState({ status: 'running', percent: 2, stage: 'بنجهّز الصوت…' });
    try {
      const result = await exportVideo({
        spec,
        photos,
        music: musicBuffer,
        musicVolume,
        sfxVolume,
        quality,
        signal: controller.signal,
        onProgress: (percent, stage) => setExportState({ status: 'running', percent, stage }),
      });
      setExportState({ status: 'done', ...result });
      downloadBlob(result.blob, `motion-ai-studio-${Date.now()}.${result.format}`);
    } catch (error) {
      if (controller.signal.aborted) {
        setExportState({ status: 'idle' });
        return;
      }
      const message = error instanceof Error ? error.message : 'التصدير فشل.';
      setExportState({
        status: 'error',
        message: /webcodecs|not supported|unsupported/i.test(message)
          ? 'المتصفح ده مش بيدعم التصدير. جرّب Chrome على أندرويد أو Safari حديث.'
          : message,
      });
    } finally {
      abortRef.current = null;
    }
  };

  const ratio = spec.width / spec.height;
  const maxHeight = Math.min(stage.height || 420, 620);
  const width = Math.min(stage.width || 320, maxHeight * ratio);
  const height = width / ratio;

  const chip = (active: boolean) =>
    `shrink-0 rounded-xl border px-3 py-2 text-right transition ${
      active ? 'border-ink bg-ink text-ivory' : 'border-ink/12 bg-white/70 text-ink/75 hover:border-teal'
    }`;

  return (
    <div className="flex flex-col gap-4 pt-2">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="truncate font-display text-lg font-extrabold text-ink">{spec.direction.title}</h2>
          <p className="mt-0.5 line-clamp-2 text-[11px] leading-relaxed text-ink/50">{spec.direction.concept}</p>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <span className="rounded-lg bg-ink/8 px-2 py-1 text-[10px] font-semibold text-ink/60">{spec.aspect}</span>
          <span className="rounded-lg bg-ink/8 px-2 py-1 text-[10px] font-semibold text-ink/60">{spec.durationSec} ث</span>
        </div>
      </div>

      <div className="card overflow-hidden p-2.5">
        <div ref={stageRef} className="flex w-full items-center justify-center" style={{ height: 'min(58vh, 620px)' }}>
          {width > 0 ? (
            <div dir="ltr" className="relative overflow-hidden rounded-xl bg-black shadow-soft" style={{ width, height, direction: 'ltr' }}>
              <Player
                ref={playerRef}
                component={MotionVideo}
                inputProps={{ spec, photos }}
                durationInFrames={frames}
                fps={spec.fps}
                compositionWidth={spec.width}
                compositionHeight={spec.height}
                controls={false}
                loop={false}
                initialFrame={startFrame}
                clickToPlay
                doubleClickToFullscreen={false}
                acknowledgeRemotionLicense
                style={{ width: '100%', height: '100%' }}
              />
              {!playing ? (
                <button
                  type="button"
                  onClick={togglePlay}
                  aria-label="تشغيل المعاينة"
                  className="absolute inset-0 grid place-items-center bg-ink/15 transition hover:bg-ink/20"
                >
                  <span className="grid h-14 w-14 place-items-center rounded-full bg-ivory/95 text-ink shadow-soft">
                    <svg width="18" height="18" viewBox="0 0 14 14" fill="currentColor" aria-hidden="true">
                      <path d="M3 1.9v10.2c0 .8.9 1.3 1.6.9l8-5.1a1 1 0 0 0 0-1.7l-8-5.1A1 1 0 0 0 3 1.9Z" />
                    </svg>
                  </span>
                </button>
              ) : null}
            </div>
          ) : null}
        </div>

        <div className="mt-2.5 flex items-center gap-3 px-1 pb-1">
          <button
            type="button"
            onClick={togglePlay}
            aria-label={playing ? 'إيقاف' : 'تشغيل'}
            className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-ink text-ivory transition hover:bg-ink-deep"
          >
            {playing ? (
              <svg width="14" height="14" viewBox="0 0 14 14" fill="currentColor" aria-hidden="true">
                <rect x="2" y="1.5" width="3.4" height="11" rx="1.1" />
                <rect x="8.6" y="1.5" width="3.4" height="11" rx="1.1" />
              </svg>
            ) : (
              <svg width="14" height="14" viewBox="0 0 14 14" fill="currentColor" aria-hidden="true">
                <path d="M3 1.9v10.2c0 .8.9 1.3 1.6.9l8-5.1a1 1 0 0 0 0-1.7l-8-5.1A1 1 0 0 0 3 1.9Z" />
              </svg>
            )}
          </button>
          <input
            type="range"
            min={0}
            max={Math.max(0, frames - 1)}
            value={frame}
            onChange={(event) => handleSeek(Number(event.target.value))}
            className="h-1.5 flex-1 cursor-pointer appearance-none rounded-full bg-ink/15 accent-teal"
            aria-label="شريط التقدم"
          />
          <span dir="ltr" className="shrink-0 text-[11px] font-medium tabular-nums text-ink/55">
            {clock(frame / spec.fps)} / {clock(spec.durationSec)}
          </span>
        </div>
      </div>

      <div className="card p-3.5">
        <div className="flex items-center justify-between gap-2">
          <div>
            <p className="text-[13px] font-semibold text-ink">الموسيقى الخلفية</p>
            <p className="mt-0.5 text-[11px] text-ink/50">مقطوعات مدمجة، أو ارفع ملفك — بيتحفظ على جهازك.</p>
          </div>
          <button type="button" className="btn-ghost shrink-0 py-1.5 text-[11px]" onClick={() => uploadInput.current?.click()}>
            ارفع موسيقى
          </button>
          <input
            ref={uploadInput}
            type="file"
            accept="audio/*,.mp3,.wav,.m4a,.ogg"
            className="hidden"
            onChange={(event) => {
              void handleUpload(event.target.files);
              event.target.value = '';
            }}
          />
        </div>

        <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
          <button type="button" onClick={() => setMusicChoice('none')} className={chip(musicChoice === 'none')}>
            <span className="block text-[12px] font-semibold">بدون موسيقى</span>
            <span className="block text-[10px] opacity-60">مؤثرات بس</span>
          </button>

          {BUILT_IN_TRACKS.map((track: MusicTrackDef) => (
            <div key={track.id} className={`${chip(musicChoice === track.id)} flex items-center gap-2`}>
              <button
                type="button"
                onClick={() => void audition(track.id)}
                aria-label={`استمع إلى ${track.name}`}
                className={`grid h-7 w-7 place-items-center rounded-full ${
                  musicChoice === track.id ? 'bg-ivory/20 text-ivory' : 'bg-ink/8 text-ink/70'
                }`}
              >
                {auditioning === track.id ? '■' : '▶'}
              </button>
              <button type="button" onClick={() => setMusicChoice(track.id)} className="text-right">
                <span className="block text-[12px] font-semibold">{track.name}</span>
                <span className="block text-[10px] opacity-60">{track.note}</span>
              </button>
            </div>
          ))}

          {uploads.map((track) => (
            <div key={track.id} className={`${chip(musicChoice === track.id)} flex items-center gap-2`}>
              <button
                type="button"
                onClick={() => void audition(track.id)}
                aria-label={`استمع إلى ${track.name}`}
                className={`grid h-7 w-7 place-items-center rounded-full ${
                  musicChoice === track.id ? 'bg-ivory/20 text-ivory' : 'bg-ink/8 text-ink/70'
                }`}
              >
                {auditioning === track.id ? '■' : '▶'}
              </button>
              <button type="button" onClick={() => setMusicChoice(track.id)} className="text-right">
                <span className="block max-w-[110px] truncate text-[12px] font-semibold">{track.name}</span>
                <span className="block text-[10px] opacity-60">من جهازك</span>
              </button>
            </div>
          ))}
        </div>

        {uploadError ? <p className="mt-2 text-[11px] text-red-600">{uploadError}</p> : null}

        <div className="mt-3 flex items-center gap-3">
          <span className="w-24 shrink-0 text-[11px] font-medium text-ink/60">صوت الموسيقى</span>
          <input
            type="range"
            min={0}
            max={100}
            value={Math.round(musicVolume * 100)}
            onChange={(event) => setMusicVolume(Number(event.target.value) / 100)}
            className="h-1.5 flex-1 cursor-pointer appearance-none rounded-full bg-ink/15 accent-teal"
            aria-label="مستوى صوت الموسيقى"
          />
          <span dir="ltr" className="w-9 shrink-0 text-[11px] tabular-nums text-ink/55">
            {musicBusy ? '…' : `${Math.round(musicVolume * 100)}%`}
          </span>
        </div>
      </div>

      <div className="card p-3.5">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-[13px] font-semibold text-ink">المؤثرات الصوتية</p>
            <p className="mt-0.5 text-[11px] leading-relaxed text-ink/50">
              مربوطة بحركة كل مشهد تلقائياً ({spec.direction.audioMood === 'upbeat-ad' ? 'طاقة عالية' : 'مزاج الفيديو'}). مستوى الصوت بس.
            </p>
          </div>
          <span className="shrink-0 rounded-lg bg-teal/15 px-2 py-1 text-[10px] font-bold text-teal">تلقائي</span>
        </div>
        <div className="mt-3 flex items-center gap-3">
          <span className="w-24 shrink-0 text-[11px] font-medium text-ink/60">صوت المؤثرات</span>
          <input
            type="range"
            min={0}
            max={100}
            value={Math.round(sfxVolume * 100)}
            onChange={(event) => setSfxVolume(Number(event.target.value) / 100)}
            className="h-1.5 flex-1 cursor-pointer appearance-none rounded-full bg-ink/15 accent-teal"
            aria-label="مستوى المؤثرات الصوتية"
          />
          <span dir="ltr" className="w-9 shrink-0 text-[11px] tabular-nums text-ink/55">
            {Math.round(sfxVolume * 100)}%
          </span>
        </div>
      </div>

      <div className="card p-3.5">
        <div className="flex items-center justify-between gap-2">
          <p className="text-[13px] font-semibold text-ink">الجودة</p>
          <div className="flex gap-1.5">
            {(['720p', '1080p'] as ExportQuality[]).map((option) => (
              <button
                key={option}
                type="button"
                disabled={exportState.status === 'running'}
                onClick={() => setQuality(option)}
                className={`rounded-xl border px-3 py-1.5 text-[11px] font-semibold transition ${
                  quality === option ? 'border-ink bg-ink text-ivory' : 'border-ink/12 bg-white/70 text-ink/70'
                }`}
              >
                {option === '720p' ? '720p أسرع' : '1080p أعلى دقة'}
              </button>
            ))}
          </div>
        </div>

        {exportState.status === 'running' ? (
          <div className="mt-3">
            <div className="h-2 w-full overflow-hidden rounded-full bg-ink/12">
              <div className="h-full rounded-full bg-teal transition-all" style={{ width: `${exportState.percent}%` }} />
            </div>
            <div className="mt-2 flex items-center justify-between">
              <span className="text-[11px] text-ink/60">{exportState.stage}</span>
              <span dir="ltr" className="text-[11px] font-semibold tabular-nums text-ink/70">
                {exportState.percent}%
              </span>
            </div>
            <button
              type="button"
              onClick={() => abortRef.current?.abort()}
              className="mt-2 w-full rounded-xl border border-ink/15 py-2 text-[12px] font-semibold text-ink/70"
            >
              إلغاء التصدير
            </button>
          </div>
        ) : (
          <button type="button" className="btn-primary mt-3" onClick={() => void startExport()}>
            تحميل الفيديو
          </button>
        )}

        {exportState.status === 'done' ? (
          <div className="mt-3 rounded-xl bg-teal/10 p-3">
            <p className="text-[12px] font-semibold text-teal">
              اتنزل ملف {exportState.format.toUpperCase()} ({Math.round(exportState.bytes / 1024)} كيلوبايت)
            </p>
            <button
              type="button"
              onClick={() => downloadBlob(exportState.blob, `motion-ai-studio.${exportState.format}`)}
              className="mt-2 text-[12px] font-semibold text-ink underline underline-offset-2"
            >
              تحميل مرة أخرى
            </button>
          </div>
        ) : null}

        {exportState.status === 'error' ? (
          <p className="mt-3 rounded-xl bg-red-50 p-3 text-[11px] leading-relaxed text-red-700">{exportState.message}</p>
        ) : null}

        <p className="mt-2 text-center text-[10px] text-ink/40">
          التصدير بيحصل جوه المتصفح. لو الجهاز مش بيدعم MP4 بيطلع WebM وبيتعرض اسم الصيغة الحقيقي.
        </p>
      </div>

      <button type="button" onClick={onNew} className="btn-ghost mx-auto">
        فيديو جديد
      </button>
    </div>
  );
};

export default ScreenPreview;
