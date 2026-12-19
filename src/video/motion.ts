import { Easing, interpolate, spring } from 'remotion';
import type { MotionPreset } from '../types/video';

export interface EnterStyle {
  opacity: number;
  transform: string;
  clipPath?: string;
  filter?: string;
}

/** Soft, confident text physics: no bounce, no overshoot. */
export function enterStyle(
  frame: number,
  fps: number,
  preset: MotionPreset,
  delayFrames = 0,
  unit = 1080,
): EnterStyle {
  const f = Math.max(0, frame - delayFrames);
  const span = Math.max(1, Math.round(fps * 0.55));
  const t = interpolate(f, [0, span], [0, 1], {
    extrapolateRight: 'clamp',
    easing: Easing.out(Easing.cubic),
  });
  const soft = spring({ frame: f, fps, config: { damping: 200, mass: 0.7, stiffness: 90 } });
  const distance = unit * 0.045;

  switch (preset) {
    case 'mask':
      return {
        opacity: 1,
        transform: 'none',
        clipPath: `inset(${(1 - t) * 100}% 0% 0% 0%)`,
      };
    case 'slide':
      return { opacity: Math.min(1, t * 1.4), transform: `translateX(${(1 - t) * distance}px)` };
    case 'pop':
      return {
        opacity: Math.min(1, soft * 1.6),
        transform: `scale(${0.94 + soft * 0.06})`,
      };
    case 'drift':
      return {
        opacity: t,
        transform: `translateY(${(1 - t) * distance * 0.5}px)`,
        filter: `blur(${(1 - t) * 7}px)`,
      };
    case 'reveal':
      return {
        opacity: 1,
        transform: 'none',
        clipPath: `inset(0% 0% 0% ${(1 - t) * 100}%)`,
      };
    case 'rise':
    default:
      return { opacity: t, transform: `translateY(${(1 - t) * distance}px)` };
  }
}

/** Scene-level fade so cuts never feel abrupt. */
export function sceneFade(frame: number, durationInFrames: number, fps: number, skipFadeIn = false): number {
  const inFrames = Math.min(Math.round(fps * 0.2), Math.round(durationInFrames / 4));
  const outFrames = Math.min(Math.round(fps * 0.2), Math.round(durationInFrames / 4));
  const fadeIn = skipFadeIn
    ? 1
    : interpolate(frame, [0, Math.max(1, inFrames)], [0, 1], { extrapolateRight: 'clamp' });
  const fadeOut = interpolate(
    frame,
    [Math.max(1, durationInFrames - outFrames), Math.max(2, durationInFrames - 1)],
    [1, 0],
    { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' },
  );
  return Math.min(fadeIn, fadeOut);
}
