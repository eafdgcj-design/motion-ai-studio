import { useEffect, useRef, useState } from 'react';
import { ASPECTS, DURATIONS, MAX_PHOTOS, type Aspect, type DurationSec, type PhotoAsset } from '../types/video';

interface Props {
  idea: string;
  onIdeaChange: (value: string) => void;
  aspect: Aspect;
  onAspectChange: (value: Aspect) => void;
  duration: DurationSec;
  onDurationChange: (value: DurationSec) => void;
  photos: PhotoAsset[];
  onAddPhotos: (files: FileList | null) => void;
  onRemovePhoto: (id: string) => void;
  onGenerate: () => void;
  busy: boolean;
  error: { message: string; hint?: string } | null;
  hasKey: boolean;
  onOpenSettings: () => void;
}

const BUSY_MESSAGES = [
  'المخرج الفني بيقرأ الفكرة…',
  'بيختار لوحة الألوان والخطوط…',
  'بيرسم العناصر والرسوم…',
  'بيوزّع المشاهد والصور…',
  'آخر لمسة في حركة الكاميرا…',
];

export const ScreenIdea: React.FC<Props> = ({
  idea,
  onIdeaChange,
  aspect,
  onAspectChange,
  duration,
  onDurationChange,
  photos,
  onAddPhotos,
  onRemovePhoto,
  onGenerate,
  busy,
  error,
  hasKey,
  onOpenSettings,
}) => {
  const fileRef = useRef<HTMLInputElement>(null);
  const [busyIndex, setBusyIndex] = useState(0);

  useEffect(() => {
    if (!busy) {
      setBusyIndex(0);
      return;
    }
    const timer = setInterval(() => setBusyIndex((i) => Math.min(BUSY_MESSAGES.length - 1, i + 1)), 3200);
    return () => clearInterval(timer);
  }, [busy]);

  const canGenerate = idea.trim().length >= 3 && !busy;

  return (
    <div className="flex flex-col gap-4">
      <div className="pt-2 text-center sm:pt-6">
        <span className="inline-flex items-center gap-2 rounded-full border border-ink/10 bg-white/70 px-3 py-1 text-[11px] font-semibold text-ink/60">
          <span className="h-1.5 w-1.5 rounded-full bg-teal" />
          مخرج فني حر — من غير قوالب ولا أنماط جاهزة
        </span>
        <h1 className="mt-3 font-display text-[26px] font-extrabold leading-tight text-ink sm:text-3xl">
          اكتب فكرتك… وهو يصمّم الفيديو
        </h1>
        <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-ink/55">
          كل فيديو بيطلع بعالم بصري خاص بيه: ألوان، خط عربي، خلفية متحركة، ورسوم مرسومة للموضوع.
        </p>
      </div>

      <div className="card p-4 sm:p-5">
        <label className="label" htmlFor="idea">
          الفكرة
        </label>
        <textarea
          id="idea"
          value={idea}
          onChange={(event) => onIdeaChange(event.target.value.slice(0, 700))}
          disabled={busy}
          rows={5}
          placeholder="اكتب فكرتك هنا..."
          className="w-full resize-none rounded-xl border border-ink/12 bg-white/90 p-3.5 text-[15px] leading-relaxed text-ink outline-none transition focus:border-teal focus:ring-2 focus:ring-teal/20 disabled:opacity-60"
        />

        <div className="mt-4 grid grid-cols-2 gap-3">
          <div className="col-span-2">
            <span className="label">المقاس</span>
            <div className="grid grid-cols-3 gap-2">
              {ASPECTS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onAspectChange(item.id)}
                  disabled={busy}
                  className={`chip ${aspect === item.id ? 'chip-active' : ''} flex-col gap-0.5 py-2.5`}
                >
                  <span className="text-[13px] font-semibold">{item.label.split(' ')[0]}</span>
                  <span className="text-[10px] opacity-60">{item.id}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="col-span-2">
            <span className="label">المدة</span>
            <div className="grid grid-cols-5 gap-2">
              {DURATIONS.map((value) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => onDurationChange(value)}
                  disabled={busy}
                  className={`chip ${duration === value ? 'chip-active' : ''} px-0 py-2 text-[13px]`}
                >
                  {value}ث
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-4">
          <div className="flex items-center justify-between">
            <span className="label mb-0">صور من الجهاز (اختياري)</span>
            <span className="text-[11px] text-ink/45">
              {photos.length}/{MAX_PHOTOS}
            </span>
          </div>

          <div className="mt-2 flex flex-wrap items-center gap-2">
            {photos.map((photo) => (
              <div key={photo.id} className="relative h-16 w-16 overflow-hidden rounded-xl border border-ink/10">
                <img src={photo.url} alt={photo.name} className="h-full w-full object-cover" />
                <button
                  type="button"
                  onClick={() => onRemovePhoto(photo.id)}
                  disabled={busy}
                  aria-label={`حذف ${photo.name}`}
                  className="absolute left-0.5 top-0.5 grid h-5 w-5 place-items-center rounded-full bg-ink/70 text-[10px] text-ivory"
                >
                  ✕
                </button>
              </div>
            ))}
            {photos.length < MAX_PHOTOS ? (
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                disabled={busy}
                className="grid h-16 w-16 place-items-center rounded-xl border border-dashed border-ink/25 bg-white/50 text-lg text-ink/45 transition hover:border-teal hover:text-teal"
                aria-label="إضافة صور"
              >
                +
              </button>
            ) : null}
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              onChange={(event) => {
                onAddPhotos(event.target.files);
                event.target.value = '';
              }}
            />
          </div>
          <p className="mt-1.5 text-[11px] text-ink/40">المحرك بيوزّعها لوحده على المشاهد المناسبة بإطارات مصممة.</p>
        </div>

        <div className="mt-5">
          <button type="button" className="btn-primary" onClick={onGenerate} disabled={!canGenerate}>
            {busy ? (
              <>
                <span className="spinner" />
                {BUSY_MESSAGES[busyIndex]}
              </>
            ) : (
              <>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <path
                    d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                  />
                  <circle cx="12" cy="12" r="3.4" stroke="currentColor" strokeWidth="1.8" />
                </svg>
                توليد
              </>
            )}
          </button>
        </div>

        {!hasKey ? (
          <p className="mt-2.5 text-center text-[11px] text-ink/50">
            محتاج مفتاح Gemini الأول.{' '}
            <button type="button" className="font-semibold text-teal underline underline-offset-2" onClick={onOpenSettings}>
              افتح الإعدادات
            </button>
          </p>
        ) : null}

        {error ? (
          <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-red-800">
            <p className="text-[13px] font-semibold">التوليد ماكملش</p>
            <p className="mt-1 text-xs leading-relaxed">{error.message}</p>
            {error.hint ? <p className="mt-1 text-[11px] leading-relaxed text-red-700/80">{error.hint}</p> : null}
            <button
              type="button"
              onClick={onGenerate}
              disabled={!canGenerate}
              className="mt-2.5 inline-flex items-center gap-1.5 rounded-lg bg-red-700 px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50"
            >
              إعادة المحاولة
            </button>
          </div>
        ) : null}
      </div>

      <p className="text-center text-[11px] text-ink/35">
        المرحلة ١: معاينة حية داخل المتصفح. تصدير MP4 والموسيقى والمؤثرات في المرحلتين الجايتين.
      </p>
    </div>
  );
};

export default ScreenIdea;
