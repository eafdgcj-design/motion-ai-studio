/**
 * The video "plan" produced by the free art director (Gemini).
 * There are no built-in styles or templates: every field here is authored per video.
 */

export type Aspect = '9:16' | '1:1' | '16:9';
export type DurationSec = 15 | 30 | 45 | 60 | 90;

export type BackgroundStyle = 'mesh' | 'waves' | 'rays' | 'aurora' | 'grain' | 'grid';
export type SceneKind = 'hook' | 'statement' | 'feature' | 'list' | 'quote' | 'photo' | 'cta';
export type PhotoFrame = 'phone' | 'glass' | 'clean' | 'circle' | 'full';
export type MotionPreset = 'rise' | 'mask' | 'slide' | 'pop' | 'drift' | 'reveal';
export type SvgPlacement = 'backdrop' | 'corner' | 'side' | 'badge';
export type AudioMood = 'space-cinematic' | 'deep-calm' | 'corporate-modern' | 'upbeat-ad' | 'spiritual-ambient';
export type SoundKind = 'whoosh' | 'pop' | 'ding' | 'click' | 'impact' | 'ambient';

export const AUDIO_MOODS: AudioMood[] = [
  'space-cinematic',
  'deep-calm',
  'corporate-modern',
  'upbeat-ad',
  'spiritual-ambient',
];
export const SOUND_KINDS: SoundKind[] = ['whoosh', 'pop', 'ding', 'click', 'impact', 'ambient'];

export interface SoundEvent {
  kind: SoundKind;
  /** where inside the scene, 0 = first frame, 1 = last frame */
  at: number;
  gain: number;
}

export type FontId = 'IBM Plex Sans Arabic' | 'Cairo' | 'Tajawal' | 'Amiri';

export const FONTS: FontId[] = ['IBM Plex Sans Arabic', 'Cairo', 'Tajawal', 'Amiri'];
export const BACKGROUNDS: BackgroundStyle[] = ['mesh', 'waves', 'rays', 'aurora', 'grain', 'grid'];
export const SCENE_KINDS: SceneKind[] = ['hook', 'statement', 'feature', 'list', 'quote', 'photo', 'cta'];
export const PHOTO_FRAMES: PhotoFrame[] = ['phone', 'glass', 'clean', 'circle', 'full'];
export const MOTIONS: MotionPreset[] = ['rise', 'mask', 'slide', 'pop', 'drift', 'reveal'];
export const SVG_PLACEMENTS: SvgPlacement[] = ['backdrop', 'corner', 'side', 'badge'];

export const ASPECTS: { id: Aspect; label: string; width: number; height: number }[] = [
  { id: '9:16', label: 'ريلز 9:16', width: 1080, height: 1920 },
  { id: '1:1', label: 'مربع 1:1', width: 1080, height: 1080 },
  { id: '16:9', label: 'عرضي 16:9', width: 1920, height: 1080 },
];

export const DURATIONS: DurationSec[] = [15, 30, 45, 60, 90];
export const MAX_PHOTOS = 5;
export const FPS = 30;

export interface Palette {
  /** background base */
  bg: string;
  /** second background tone */
  bg2: string;
  /** text colour, must read clearly on bg */
  ink: string;
  /** primary accent */
  accent: string;
  /** secondary accent */
  accent2: string;
}

export interface Camera {
  scaleFrom: number;
  scaleTo: number;
  xFrom: number;
  yFrom: number;
  xTo: number;
  yTo: number;
  rotate: number;
}

export interface SceneSvg {
  /** raw svg markup authored by the art director; sanitised before it reaches the DOM */
  svg: string;
  placement: SvgPlacement;
  opacity: number;
}

export interface Scene {
  kind: SceneKind;
  seconds: number;
  kicker?: string;
  headline: string;
  subline?: string;
  items?: string[];
  photoIndex?: number | null;
  photoFrame?: PhotoFrame;
  motion: MotionPreset;
  camera: Camera;
  svgArt?: SceneSvg | null;
  /** a word inside the headline that should carry the accent colour */
  emphasis?: string;
  soundEvents?: SoundEvent[];
}

export interface Direction {
  title: string;
  /** one sentence describing the visual world */
  concept: string;
  palette: Palette;
  headingFont: FontId;
  bodyFont: FontId;
  background: BackgroundStyle;
  /** 0 = clean, 1 = heavy film grain */
  grain: number;
  audioMood: AudioMood;
  scenes: Scene[];
}

export interface VideoSpec {
  version: 1;
  idea: string;
  aspect: Aspect;
  durationSec: number;
  fps: number;
  width: number;
  height: number;
  direction: Direction;
}

export interface PhotoAsset {
  id: string;
  name: string;
  url: string;
}

export function aspectSize(aspect: Aspect): { width: number; height: number } {
  const found = ASPECTS.find((a) => a.id === aspect) ?? ASPECTS[0];
  return { width: found.width, height: found.height };
}

export function totalFrames(spec: VideoSpec): number {
  return Math.max(1, Math.round(spec.durationSec * spec.fps));
}
