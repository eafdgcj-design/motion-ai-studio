/**
 * BYOK: the Gemini key lives in this browser's localStorage only.
 * It is never bundled, never sent anywhere except Google's API, never logged.
 */
const KEY_STORAGE = 'motion-ai-studio.gemini-key';
const MODEL_STORAGE = 'motion-ai-studio.gemini-model';

export function readApiKey(): string {
  try {
    return (localStorage.getItem(KEY_STORAGE) ?? '').trim();
  } catch {
    return '';
  }
}

export function saveApiKey(key: string): void {
  const clean = key.trim();
  if (!clean) {
    localStorage.removeItem(KEY_STORAGE);
    return;
  }
  localStorage.setItem(KEY_STORAGE, clean);
}

export function clearApiKey(): void {
  try {
    localStorage.removeItem(KEY_STORAGE);
    localStorage.removeItem(MODEL_STORAGE);
  } catch {
    /* ignore */
  }
}

export function readPreferredModel(): string {
  try {
    return (localStorage.getItem(MODEL_STORAGE) ?? '').trim();
  } catch {
    return '';
  }
}

export function savePreferredModel(model: string): void {
  try {
    if (model) localStorage.setItem(MODEL_STORAGE, model);
    else localStorage.removeItem(MODEL_STORAGE);
  } catch {
    /* ignore */
  }
}

export function maskKey(key: string): string {
  if (!key) return '';
  if (key.length <= 10) return '••••••';
  return `${key.slice(0, 4)}••••••${key.slice(-4)}`;
}
