import { useCallback, useState } from 'react';
import { generateVideoSpec, StudioError } from './lib/studio';
import { MAX_PHOTOS, type Aspect, type DurationSec, type PhotoAsset, type VideoSpec } from './types/video';
import Logo from './ui/Logo';
import ScreenIdea from './ui/ScreenIdea';
import ScreenPreview from './ui/ScreenPreview';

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
    setPhase({ kind: 'working' });
    try {
      const spec = await generateVideoSpec({
        idea: text,
        aspect,
        durationSec: duration,
        photoCount: photos.length,
      });
      // wait for the Arabic fonts so the first frame is not measured with fallbacks
      if (typeof document !== 'undefined' && document.fonts) {
        await document.fonts.ready.catch(() => undefined);
      }
      setPhase({ kind: 'preview', spec });
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (error) {
      const err = error as StudioError;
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
          />
        )}
      </main>

      <footer className="border-t border-ink/8 py-4 text-center text-[10px] text-ink/35">
        المحرك: Remotion + Gemini، والمفتاح على السيرفر.
      </footer>
    </div>
  );
}
