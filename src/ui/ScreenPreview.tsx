import { Player, type PlayerRef } from '@remotion/player';
import { useEffect, useRef, useState } from 'react';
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
  const frames = spec.direction.scenes.reduce(
    (acc, scene) => acc + Math.max(1, Math.round(scene.seconds * spec.fps)),
    0,
  );
  // start a beat into the hook so the paused preview already shows a composed frame
  const startFrame = Math.min(Math.max(0, frames - 1), Math.round(spec.fps * 0.7));

  const [playing, setPlaying] = useState(false);
  const [frame, setFrame] = useState(startFrame);
  const [stage, setStage] = useState({ width: 0, height: 0 });
  const ratio = spec.width / spec.height;

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const measure = () => setStage({ width: el.clientWidth, height: el.clientHeight });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const player = playerRef.current;
    if (!player) return;
    const onTime = (event: { detail: { frame: number } }) => setFrame(event.detail.frame);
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

  const maxHeight = Math.min(stage.height || 420, 620);
  const width = Math.min(stage.width || 320, maxHeight * ratio);
  const height = width / ratio;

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
            <div
              dir="ltr"
              className="relative overflow-hidden rounded-xl bg-black shadow-soft"
              style={{ width, height, direction: 'ltr' }}
            >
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
                  onClick={() => playerRef.current?.play()}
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
            onClick={() => playerRef.current?.toggle()}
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
            onChange={(event) => playerRef.current?.seekTo(Number(event.target.value))}
            className="h-1.5 flex-1 cursor-pointer appearance-none rounded-full bg-ink/15 accent-teal"
            aria-label="شريط التقدم"
          />
          <span dir="ltr" className="shrink-0 text-[11px] font-medium tabular-nums text-ink/55">
            {clock(frame / spec.fps)} / {clock(spec.durationSec)}
          </span>
        </div>
      </div>

      <div className="card flex items-center justify-between gap-3 p-3.5 opacity-70">
        <div>
          <p className="text-[13px] font-semibold text-ink">الموسيقى الخلفية</p>
          <p className="mt-0.5 text-[11px] text-ink/50">مكتبة مدمجة + رفع ملف من جهازك + مستوى الصوت</p>
        </div>
        <span className="shrink-0 rounded-lg bg-gold/25 px-2 py-1 text-[10px] font-bold text-ink/70">المرحلة ٢</span>
      </div>

      <div className="card flex items-center justify-between gap-3 p-3.5 opacity-70">
        <div>
          <p className="text-[13px] font-semibold text-ink">المؤثرات الصوتية</p>
          <p className="mt-0.5 text-[11px] text-ink/50">متزامنة مع الحركة، ومستوى صوت فقط</p>
        </div>
        <span className="shrink-0 rounded-lg bg-gold/25 px-2 py-1 text-[10px] font-bold text-ink/70">المرحلة ٢</span>
      </div>

      <div>
        <button type="button" className="btn-primary" disabled>
          تحميل الفيديو
        </button>
        <p className="mt-2 text-center text-[11px] text-ink/40">تصدير MP4 بيتفعّل في المرحلة ٣، بعد الموسيقى والمؤثرات.</p>
      </div>

      <button type="button" onClick={onNew} className="btn-ghost mx-auto">
        فيديو جديد
      </button>
    </div>
  );
};

export default ScreenPreview;
