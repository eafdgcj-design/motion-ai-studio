import type { AudioMood, SoundKind, VideoSpec } from '../types/video';

/**
 * Small Web Audio engine.
 * Every sound is synthesised here (no files to 404), and the same generators can
 * render offline into an AudioBuffer for the MP4 export in phase 3.
 */

type AnyAudioContext = AudioContext;

interface MoodProfile {
  whooshCenter: number;
  brightness: number;
  decay: number;
  subFreq: number;
  ambientLevel: number;
}

const MOODS: Record<AudioMood, MoodProfile> = {
  'space-cinematic': { whooshCenter: 900, brightness: 0.85, decay: 1.5, subFreq: 42, ambientLevel: 0.5 },
  'deep-calm': { whooshCenter: 650, brightness: 0.9, decay: 1.25, subFreq: 48, ambientLevel: 0.45 },
  'corporate-modern': { whooshCenter: 1500, brightness: 1.1, decay: 0.9, subFreq: 55, ambientLevel: 0.2 },
  'upbeat-ad': { whooshCenter: 2200, brightness: 1.3, decay: 0.7, subFreq: 60, ambientLevel: 0.12 },
  'spiritual-ambient': { whooshCenter: 700, brightness: 0.75, decay: 1.9, subFreq: 40, ambientLevel: 0.55 },
};

export interface MusicTrackDef {
  id: string;
  name: string;
  note: string;
  bpm: number;
  root: number;
  scale: number[];
  style: 'ad' | 'tech' | 'calm' | 'doc';
}

/** Four built-in beds, generated on the fly (no licensing, no downloads). */
export const BUILT_IN_TRACKS: MusicTrackDef[] = [
  { id: 'builtin-ad', name: 'إعلاني حماسي', note: 'إيقاع سريع وطاقة', bpm: 118, root: 261.63, scale: [0, 2, 4, 7, 9], style: 'ad' },
  { id: 'builtin-tech', name: 'تقني عصري', note: 'نبض واضح وهادئ', bpm: 100, root: 220, scale: [0, 2, 3, 7, 10], style: 'tech' },
  { id: 'builtin-calm', name: 'هادئ / ديني', note: 'أجواء ناعمة', bpm: 72, root: 174.61, scale: [0, 3, 5, 7, 10], style: 'calm' },
  { id: 'builtin-doc', name: 'وثائقي / علمي', note: 'فضاء وتوتر خفيف', bpm: 84, root: 196, scale: [0, 2, 5, 7, 9], style: 'doc' },
];

function noiseBuffer(ctx: BaseAudioContext, seconds = 1): AudioBuffer {
  const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * seconds), ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < data.length; i += 1) {
    const white = Math.random() * 2 - 1;
    last = 0.98 * last + 0.02 * white;
    data[i] = white * 0.7 + last * 0.6;
  }
  return buffer;
}

function env(ctx: BaseAudioContext, when: number, attack: number, decay: number, peak: number): GainNode {
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, when);
  gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), when + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, when + attack + decay);
  return gain;
}

/** One sound effect into a destination node. Returns the sources so callers can stop them. */
export function scheduleSound(
  ctx: BaseAudioContext,
  destination: AudioNode,
  kind: SoundKind,
  when: number,
  mood: AudioMood,
  level: number,
  duration = 1.4,
): AudioScheduledSourceNode[] {
  const profile = MOODS[mood];
  const sources: AudioScheduledSourceNode[] = [];
  const gain = level * profile.brightness;

  if (kind === 'whoosh') {
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer(ctx);
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 1.1;
    filter.frequency.setValueAtTime(profile.whooshCenter * 0.5, when);
    filter.frequency.exponentialRampToValueAtTime(profile.whooshCenter * 2.2, when + 0.32);
    const amp = env(ctx, when, 0.06, 0.34 * profile.decay, 0.5 * gain);
    src.connect(filter).connect(amp).connect(destination);
    src.start(when);
    src.stop(when + 0.5 + 0.2 * profile.decay);
    sources.push(src);
    return sources;
  }

  if (kind === 'pop') {
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(420 * profile.brightness, when);
    osc.frequency.exponentialRampToValueAtTime(160, when + 0.12);
    const amp = env(ctx, when, 0.008, 0.13, 0.55 * gain);
    osc.connect(amp).connect(destination);
    osc.start(when);
    osc.stop(when + 0.2);
    sources.push(osc);
    return sources;
  }

  if (kind === 'ding') {
    [1, 1.5, 2.02].forEach((ratio, index) => {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = 880 * profile.brightness * ratio;
      const amp = env(ctx, when, 0.006, (0.85 - index * 0.2) * profile.decay, (0.32 - index * 0.09) * gain);
      osc.connect(amp).connect(destination);
      osc.start(when);
      osc.stop(when + 1.2 * profile.decay);
      sources.push(osc);
    });
    return sources;
  }

  if (kind === 'click') {
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer(ctx, 0.2);
    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 1900;
    const amp = env(ctx, when, 0.003, 0.05, 0.7 * gain);
    src.connect(filter).connect(amp).connect(destination);
    src.start(when);
    src.stop(when + 0.12);
    sources.push(src);
    return sources;
  }

  if (kind === 'impact') {
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(profile.subFreq * 1.6, when);
    osc.frequency.exponentialRampToValueAtTime(profile.subFreq, when + 0.5);
    const amp = env(ctx, when, 0.012, 0.6 * profile.decay, 0.9 * gain);
    osc.connect(amp).connect(destination);
    osc.start(when);
    osc.stop(when + 0.9 * profile.decay);
    sources.push(osc);

    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer(ctx, 0.4);
    const low = ctx.createBiquadFilter();
    low.type = 'lowpass';
    low.frequency.value = 900;
    const noiseAmp = env(ctx, when, 0.005, 0.22, 0.35 * gain);
    src.connect(low).connect(noiseAmp).connect(destination);
    src.start(when);
    src.stop(when + 0.3);
    sources.push(src);
    return sources;
  }

  // ambient bed for one scene
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer(ctx, 2);
  src.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 700 + profile.ambientLevel * 500;
  const amp = ctx.createGain();
  amp.gain.setValueAtTime(0.0001, when);
  amp.gain.exponentialRampToValueAtTime(0.16 * gain * profile.ambientLevel * 2, when + 0.8);
  amp.gain.exponentialRampToValueAtTime(0.0001, when + duration);
  src.connect(filter).connect(amp).connect(destination);
  src.start(when);
  src.stop(when + duration + 0.1);
  sources.push(src);
  return sources;
}

/** Offline render of a single effect: the building block for phase 3 export. */
export async function renderSoundOffline(
  kind: SoundKind,
  mood: AudioMood,
  level = 0.7,
  duration = 1.6,
): Promise<AudioBuffer> {
  const ctx = new OfflineAudioContext(1, Math.ceil(44100 * duration), 44100);
  const master = ctx.createGain();
  master.gain.value = 1;
  master.connect(ctx.destination);
  scheduleSound(ctx, master, kind, 0, mood, level, duration);
  return await ctx.startRendering();
}

/** Renders a built-in music loop into a buffer. */
export async function renderTrack(track: MusicTrackDef): Promise<AudioBuffer> {
  const beat = 60 / track.bpm;
  const bars = 4;
  const seconds = beat * 4 * bars;
  const ctx = new OfflineAudioContext(2, Math.ceil(44100 * seconds), 44100);
  const master = ctx.createGain();
  master.gain.value = 0.9;
  const lowpass = ctx.createBiquadFilter();
  lowpass.type = 'lowpass';
  lowpass.frequency.value = track.style === 'ad' ? 5200 : 3400;
  master.connect(lowpass).connect(ctx.destination);

  const note = (semitone: number) => track.root * 2 ** (semitone / 12);
  const chord = [0, 7, 12];

  // pad
  chord.forEach((semi, index) => {
    const osc = ctx.createOscillator();
    osc.type = track.style === 'calm' || track.style === 'doc' ? 'sine' : 'sawtooth';
    osc.frequency.value = note(semi) * (index === 2 ? 2 : 1);
    osc.detune.value = index * 4 - 4;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, 0);
    gain.gain.exponentialRampToValueAtTime(0.08, seconds * 0.25);
    gain.gain.exponentialRampToValueAtTime(0.05, seconds * 0.8);
    gain.gain.exponentialRampToValueAtTime(0.0001, seconds);
    osc.connect(gain).connect(master);
    osc.start(0);
    osc.stop(seconds);
  });

  // arpeggio
  const step = beat / 2;
  const steps = Math.floor(seconds / step);
  for (let i = 0; i < steps; i += 1) {
    if (track.style === 'calm' && i % 2 === 1) continue;
    const semi = track.scale[(i * 2) % track.scale.length] + 12;
    const when = i * step;
    const osc = ctx.createOscillator();
    osc.type = track.style === 'ad' ? 'square' : 'triangle';
    osc.frequency.value = note(semi);
    const gain = ctx.createGain();
    const peak = track.style === 'doc' ? 0.05 : 0.07;
    gain.gain.setValueAtTime(0.0001, when);
    gain.gain.exponentialRampToValueAtTime(peak, when + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + step * 1.6);
    osc.connect(gain).connect(master);
    osc.start(when);
    osc.stop(Math.min(seconds, when + step * 1.8));
  }

  // pulse for the rhythmic styles
  if (track.style === 'ad' || track.style === 'tech') {
    for (let b = 0; b < Math.floor(seconds / beat); b += 1) {
      const when = b * beat;
      if (b % 2 === 0) {
        const kick = ctx.createOscillator();
        kick.type = 'sine';
        kick.frequency.setValueAtTime(120, when);
        kick.frequency.exponentialRampToValueAtTime(45, when + 0.18);
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.0001, when);
        gain.gain.exponentialRampToValueAtTime(0.22, when + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.0001, when + 0.24);
        kick.connect(gain).connect(master);
        kick.start(when);
        kick.stop(when + 0.3);
      }
      const hat = ctx.createBufferSource();
      hat.buffer = noiseBuffer(ctx, 0.1);
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 7000;
      const hatGain = ctx.createGain();
      const hatAt = when + beat / 2;
      hatGain.gain.setValueAtTime(0.0001, hatAt);
      hatGain.gain.exponentialRampToValueAtTime(0.05, hatAt + 0.005);
      hatGain.gain.exponentialRampToValueAtTime(0.0001, hatAt + 0.07);
      hat.connect(hp).connect(hatGain).connect(master);
      hat.start(hatAt);
      hat.stop(hatAt + 0.1);
    }
  }

  return await ctx.startRendering();
}

export interface PlaybackOptions {
  spec: VideoSpec;
  fromFrame: number;
  sfxVolume: number;
  musicVolume: number;
  music: AudioBuffer | null;
}

export class PreviewAudio {
  private ctx: AnyAudioContext | null = null;
  private sfxBus: GainNode | null = null;
  private musicBus: GainNode | null = null;
  private musicSource: AudioBufferSourceNode | null = null;
  private live: AudioScheduledSourceNode[] = [];
  private sfxVolume = 0.6;
  private musicVolume = 0.2;

  private ensure(): AnyAudioContext {
    if (!this.ctx) {
      const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new Ctor();
      this.sfxBus = this.ctx.createGain();
      this.sfxBus.gain.value = this.sfxVolume;
      this.sfxBus.connect(this.ctx.destination);
      this.musicBus = this.ctx.createGain();
      this.musicBus.gain.value = this.musicVolume;
      this.musicBus.connect(this.ctx.destination);
    }
    return this.ctx;
  }

  /** Must be called from a user gesture the first time (mobile autoplay rules). */
  async unlock(): Promise<void> {
    const ctx = this.ensure();
    if (ctx.state === 'suspended') {
      try {
        await ctx.resume();
      } catch {
        /* the next gesture will try again */
      }
    }
  }

  /** Decodes an uploaded file so it can be scheduled like a built-in track. */
  async decode(data: ArrayBuffer): Promise<AudioBuffer> {
    const ctx = this.ensure();
    return await ctx.decodeAudioData(data);
  }

  setSfxVolume(value: number): void {
    this.sfxVolume = value;
    if (this.sfxBus && this.ctx) this.sfxBus.gain.setTargetAtTime(value, this.ctx.currentTime, 0.05);
  }

  setMusicVolume(value: number): void {
    this.musicVolume = value;
    if (this.musicBus && this.ctx) this.musicBus.gain.setTargetAtTime(value, this.ctx.currentTime, 0.05);
  }

  stop(): void {
    this.live.forEach((source) => {
      try {
        source.stop();
      } catch {
        /* already stopped */
      }
    });
    this.live = [];
    if (this.musicSource) {
      try {
        this.musicSource.stop();
      } catch {
        /* already stopped */
      }
      this.musicSource = null;
    }
  }

  /** Schedules music + every sound event from `fromFrame` to the end of the video. */
  async start(options: PlaybackOptions): Promise<void> {
    const { spec, fromFrame, sfxVolume, musicVolume, music } = options;
    this.stop();
    const ctx = this.ensure();
    await this.unlock();
    this.setSfxVolume(sfxVolume);
    this.setMusicVolume(musicVolume);

    const now = ctx.currentTime + 0.08;
    const fps = spec.fps;
    const fromTime = fromFrame / fps;
    const mood = spec.direction.audioMood;

    if (music && this.musicBus) {
      const source = ctx.createBufferSource();
      source.buffer = music;
      source.loop = true;
      source.connect(this.musicBus);
      source.start(now, fromTime % music.duration);
      this.musicSource = source;
    }

    let sceneStart = 0;
    for (const scene of spec.direction.scenes) {
      const sceneEnd = sceneStart + scene.seconds;
      for (const event of scene.soundEvents ?? []) {
        const at = sceneStart + Math.min(0.98, Math.max(0, event.at)) * scene.seconds;
        if (at < fromTime - 0.05) continue;
        const when = now + Math.max(0, at - fromTime);
        const duration = event.kind === 'ambient' ? Math.max(1, sceneEnd - at) : 1.6;
        const sources = scheduleSound(ctx, this.sfxBus!, event.kind, when, mood, event.gain, duration);
        this.live.push(...sources);
      }
      sceneStart = sceneEnd;
    }
  }

  async renderSfxBuffer(kind: SoundKind, mood: AudioMood, level: number): Promise<AudioBuffer> {
    return await renderSoundOffline(kind, mood, level);
  }
}

/**
 * Offline mix of one video: music (with a 2s fade-out) + every scheduled SFX,
 * at the volumes the user set in the preview. Used by the exporter.
 */
export async function renderMix(options: {
  spec: VideoSpec;
  music: AudioBuffer | null;
  musicVolume: number;
  sfxVolume: number;
  sampleRate?: number;
}): Promise<AudioBuffer> {
  const { spec, music, musicVolume, sfxVolume } = options;
  const sampleRate = options.sampleRate ?? 44100;
  const duration = spec.direction.scenes.reduce((total, scene) => total + scene.seconds, 0);
  const ctx = new OfflineAudioContext(2, Math.max(1, Math.ceil(duration * sampleRate)), sampleRate);

  const sfxBus = ctx.createGain();
  sfxBus.gain.value = sfxVolume;
  sfxBus.connect(ctx.destination);

  if (music) {
    const musicBus = ctx.createGain();
    musicBus.connect(ctx.destination);
    const fadeStart = Math.max(0, duration - 2);
    musicBus.gain.setValueAtTime(musicVolume, 0);
    musicBus.gain.setValueAtTime(musicVolume, fadeStart);
    musicBus.gain.linearRampToValueAtTime(0.0001, duration);

    const source = ctx.createBufferSource();
    source.buffer = music;
    source.loop = true;
    source.connect(musicBus);
    source.start(0);
    source.stop(duration);
  }

  let sceneStart = 0;
  for (const scene of spec.direction.scenes) {
    for (const event of scene.soundEvents ?? []) {
      const at = sceneStart + Math.min(0.98, Math.max(0, event.at)) * scene.seconds;
      const length = event.kind === 'ambient' ? Math.max(1, scene.seconds - (at - sceneStart)) : 1.6;
      scheduleSound(ctx, sfxBus, event.kind, at, spec.direction.audioMood, event.gain, length);
    }
    sceneStart += scene.seconds;
  }

  return await ctx.startRendering();
}

/** 16-bit PCM WAV, so Remotion's <Audio> can decode the mix during export. */
export function audioBufferToWav(buffer: AudioBuffer): Blob {
  const channels = Math.min(2, buffer.numberOfChannels);
  const length = buffer.length;
  const bytesPerSample = 2;
  const blockAlign = channels * bytesPerSample;
  const dataSize = length * blockAlign;
  const arrayBuffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(arrayBuffer);

  const writeText = (offset: number, text: string) => {
    for (let i = 0; i < text.length; i += 1) view.setUint8(offset + i, text.charCodeAt(i));
  };

  writeText(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeText(8, 'WAVE');
  writeText(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, channels, true);
  view.setUint32(24, buffer.sampleRate, true);
  view.setUint32(28, buffer.sampleRate * blockAlign, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, 16, true);
  writeText(36, 'data');
  view.setUint32(40, dataSize, true);

  const channelData: Float32Array[] = [];
  for (let c = 0; c < channels; c += 1) channelData.push(buffer.getChannelData(c));

  let offset = 44;
  for (let i = 0; i < length; i += 1) {
    for (let c = 0; c < channels; c += 1) {
      const sample = Math.max(-1, Math.min(1, channelData[c][i]));
      view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
      offset += 2;
    }
  }

  return new Blob([arrayBuffer], { type: 'audio/wav' });
}
