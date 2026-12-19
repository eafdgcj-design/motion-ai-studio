import { useEffect, useState } from 'react';
import { testConnection, GeminiError } from '../lib/gemini';
import { clearApiKey, maskKey, readApiKey, readPreferredModel, saveApiKey, savePreferredModel } from '../lib/storage';

interface Props {
  onClose: () => void;
  onKeyChange: (hasKey: boolean) => void;
}

type Status = { kind: 'idle' } | { kind: 'testing' } | { kind: 'ok'; text: string } | { kind: 'error'; text: string };

export const SettingsModal: React.FC<Props> = ({ onClose, onKeyChange }) => {
  const [key, setKey] = useState(() => readApiKey());
  const [model, setModel] = useState(() => readPreferredModel());
  const [status, setStatus] = useState<Status>({ kind: 'idle' });

  useEffect(() => {
    const onEsc = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onEsc);
    return () => window.removeEventListener('keydown', onEsc);
  }, [onClose]);

  const handleSave = () => {
    saveApiKey(key);
    savePreferredModel(model.trim());
    onKeyChange(!!key.trim());
    setStatus({ kind: 'ok', text: key.trim() ? 'اتحفظ على الجهاز.' : 'اتمسح.' });
  };

  const handleTest = async () => {
    const value = key.trim();
    if (!value) {
      setStatus({ kind: 'error', text: 'الصق المفتاح الأول.' });
      return;
    }
    setStatus({ kind: 'testing' });
    try {
      const result = await testConnection(value);
      saveApiKey(value);
      onKeyChange(true);
      setStatus({
        kind: 'ok',
        text: `الاتصال شغال — الموديل: ${result.model} (${result.modelCount} موديل متاح).`,
      });
    } catch (error) {
      const err = error as GeminiError;
      setStatus({ kind: 'error', text: [err.message, err.hint].filter(Boolean).join(' ') });
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-ink/35 p-3 backdrop-blur-sm sm:items-center"
      onClick={onClose}
      role="presentation"
    >
      <div
        className="card w-full max-w-md p-5"
        onClick={(event) => event.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="settings-title"
      >
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            <h2 id="settings-title" className="text-lg font-bold">
              إعدادات المفتاح
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-ink/55">
              المفتاح بيتخزن في المتصفح ده بس (localStorage)، ومش بيتبعت لأي مكان غير جوجل.
            </p>
          </div>
          <button className="rounded-full p-2 text-ink/50 hover:bg-ink/5" onClick={onClose} aria-label="إغلاق">
            ✕
          </button>
        </div>

        <label className="label" htmlFor="api-key">
          Gemini API key
        </label>
        <input
          id="api-key"
          type="password"
          dir="ltr"
          autoComplete="off"
          spellCheck={false}
          value={key}
          onChange={(event) => setKey(event.target.value)}
          placeholder="AIza..."
          className="w-full rounded-xl border border-ink/15 bg-white px-3 py-2.5 text-sm tracking-wide outline-none focus:border-teal focus:ring-2 focus:ring-teal/25"
        />
        <p className="mt-2 text-[11px] text-ink/45">
          {key ? `المحفوظ حالياً: ${maskKey(key)}` : 'مفيش مفتاح محفوظ.'}{' '}
          <a
            href="https://aistudio.google.com/apikey"
            target="_blank"
            rel="noreferrer noopener"
            className="text-teal underline decoration-teal/40 underline-offset-2"
          >
            هات مفتاح من Google AI Studio
          </a>
        </p>

        <details className="mt-4 rounded-xl border border-ink/10 bg-ivory/60 p-3">
          <summary className="cursor-pointer text-xs font-semibold text-ink/60">متقدم: اختيار الموديل</summary>
          <input
            type="text"
            dir="ltr"
            value={model}
            onChange={(event) => setModel(event.target.value)}
            placeholder="gemini-2.5-flash"
            className="mt-2 w-full rounded-lg border border-ink/15 bg-white px-3 py-2 text-xs outline-none focus:border-teal"
          />
          <p className="mt-1.5 text-[11px] text-ink/45">سيبه فاضي وبيختار أنسب موديل متاح تلقائياً.</p>
        </details>

        {status.kind !== 'idle' ? (
          <div
            className={`mt-4 rounded-xl px-3 py-2 text-xs leading-relaxed ${
              status.kind === 'error'
                ? 'bg-red-50 text-red-700'
                : status.kind === 'ok'
                  ? 'bg-teal/12 text-teal'
                  : 'bg-ink/5 text-ink/60'
            }`}
          >
            {status.kind === 'testing' ? 'بختبر الاتصال…' : status.text}
          </div>
        ) : null}

        <div className="mt-5 flex flex-wrap gap-2">
          <button className="btn-primary flex-1 py-3 text-sm" onClick={handleSave}>
            حفظ
          </button>
          <button className="btn-ghost flex-1" onClick={handleTest} disabled={status.kind === 'testing'}>
            اختبار الاتصال
          </button>
          <button
            className="btn-ghost"
            onClick={() => {
              clearApiKey();
              setKey('');
              setModel('');
              onKeyChange(false);
              setStatus({ kind: 'ok', text: 'المفتاح اتمسح من الجهاز.' });
            }}
          >
            مسح
          </button>
        </div>
      </div>
    </div>
  );
};

export default SettingsModal;
