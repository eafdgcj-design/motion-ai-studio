import { useCallback, useState } from 'react';
import { generateVideoSpec, GeminiError } from './lib/gemini';
import { readApiKey, readPreferredModel } from './lib/storage';
import { MAX_PHOTOS, type Aspect, type DurationSec, type PhotoAsset, type VideoSpec } from './types/video';
import Logo from './ui/Logo';
import ScreenIdea from './ui/ScreenIdea';
import ScreenPreview from './ui/ScreenPreview';
import SettingsModal from './ui/SettingsModal';

type Phase =
  | { kind: 'idea' }
  | { kind: 'working' }
  | { kind: 'error'; message: string; hint?: string }
  | { kind: 'preview'; spec: VideoSpec };

export default function App() {
  const [idea, setIdea] = useState('');
  const [aspect, setAspect] = useState<Aspect>('9:16');
  const [duration, setDuration] = useState<DurationSec>(30);
  const [photos, setPhotos] = useState<PhotoAsset[]>([]);
  const [phase, setPhase] = useState<Phase>({ kind: 'idea' });
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [hasKey, setHasKey] = useState(() => !!readApiKey());

  const addPhotos = useCallback((files: FileList | null) => {
    if (!files || !files.length) return;
    const incoming = Array.from(files).filter((file) => file.type.startsWith('image/'));
    setPhotos((current) => {
      const room = MAX_PHOTOS - current.length;
      const next = incoming.slice(0, Math.max(0, room)).map((file) => ({
        id: `${file.name}-${file.size}-${Math.random().toString(36).slice(2, 8)}`,
        name: file.name,
        url: URL.createObjectURL(file),
      }));
      return [...current, ...next];
    });
  }, []);

  const removePhoto = useCallback((id: string) => {
    setPhotos((current) => {
      const target = current.find((photo) => photo.id === id);
      if (target) URL.revokeObjectURL(target.url);
      return current.filter((photo) => photo.id !== id);
    });
  }, []);

  const generate = useCallback(async () => {
    const text = idea.trim();
    if (text.length < 3) {
      setPhase({ kind: 'error', message: 'اكتب فكرتك الأول (٣ حروف على الأقل).' });
      return;
    }
    const apiKey = readApiKey();
    if (!apiKey) {
      setSettingsOpen(true);
      setPhase({
        kind: 'error',
        message: 'محتاج مفتاح Gemini.',
        hint: 'افتح الإعدادات من فوق والصق مفتاحك من Google AI Studio، وبيتخزن على جهازك بس.',
      });
      return;
    }

    setPhase({ kind: 'working' });
    try {
      const spec = await generateVideoSpec({
        apiKey,
        idea: text,
        aspect,
        durationSec: duration,
        photoCount: photos.length,
        preferredModel: readPreferredModel(),
      });
      // wait for the Arabic fonts so the first frame is not measured with fallbacks
      if (typeof document !== 'undefined' && document.fonts) {
        await document.fonts.ready.catch(() => undefined);
      }
      setPhase({ kind: 'preview', spec });
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (error) {
      const err = error as GeminiError;
      setPhase({
        kind: 'error',
        message: err?.message || 'حصل خطأ غير متوقع أثناء التوليد.',
        hint: err?.hint,
      });
    }
  }, [aspect, duration, idea, photos.length]);

  const startNew = useCallback(() => {
    setPhase({ kind: 'idea' });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const showingPreview = phase.kind === 'preview';

  return (
    <div className="flex min-h-full flex-col">
      <header className="sticky top-0 z-30 border-b border-ink/8 bg-ivory/85 backdrop-blur-md">
        <div className="mx-auto flex w-full max-w-3xl items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-2.5">
            <Logo />
            <div className="leading-tight">
              <p className="font-display text-[15px] font-extrabold text-ink">استوديو الموشن</p>
              <p className="text-[10px] font-medium tracking-wide text-ink/45">Motion AI Studio</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            aria-label="الإعدادات"
            className="grid h-9 w-9 place-items-center rounded-full border border-ink/12 bg-white/70 text-ink/60 transition hover:text-ink"
          >
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth="1.8" />
              <path
                d="M19.4 15a1.7 1.7 0 0 0 .34 1.87l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.7 1.7 0 0 0-1.87-.34 1.7 1.7 0 0 0-1 1.55V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.55 1.7 1.7 0 0 0-1.87.34l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.7 1.7 0 0 0 4.6 15a1.7 1.7 0 0 0-1.55-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.55-1.1 1.7 1.7 0 0 0-.34-1.87l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.7 1.7 0 0 0 9 4.6a1.7 1.7 0 0 0 1-1.55V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.55 1.7 1.7 0 0 0 1.87-.34l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.7 1.7 0 0 0 19.4 9v.1a1.7 1.7 0 0 0 1.55 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
              />
            </svg>
          </button>
        </div>
      </header>

      <main className="mx-auto w-full max-w-3xl flex-1 px-4 pb-12">
        {showingPreview ? (
          <ScreenPreview
            spec={(phase as { kind: 'preview'; spec: VideoSpec }).spec}
            photos={photos.map((photo) => photo.url)}
            onNew={startNew}
          />
        ) : (
          <ScreenIdea
            idea={idea}
            onIdeaChange={setIdea}
            aspect={aspect}
            onAspectChange={setAspect}
            duration={duration}
            onDurationChange={setDuration}
            photos={photos}
            onAddPhotos={addPhotos}
            onRemovePhoto={removePhoto}
            onGenerate={generate}
            busy={phase.kind === 'working'}
            error={phase.kind === 'error' ? { message: phase.message, hint: phase.hint } : null}
            hasKey={hasKey}
            onOpenSettings={() => setSettingsOpen(true)}
          />
        )}
      </main>

      <footer className="border-t border-ink/8 py-4 text-center text-[10px] text-ink/35">
        المفتاح بيتخزن على جهازك بس. المحرك: Remotion + Gemini.
      </footer>

      {settingsOpen ? (
        <SettingsModal onClose={() => setSettingsOpen(false)} onKeyChange={setHasKey} />
      ) : null}
    </div>
  );
}
