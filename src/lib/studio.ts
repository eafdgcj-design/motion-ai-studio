import { FPS, type Aspect, type VideoSpec } from '../types/video';
import { normalizeSpec, VideoPlanError } from './validate';

/**
 * The Gemini key never reaches the browser: the art director runs in a Supabase
 * Edge Function (studio-generate) that holds it as a server-side secret.
 */
const FUNCTION_URL = 'https://wdphdezkayebdmmujivb.supabase.co/functions/v1/studio-generate';

export class StudioError extends Error {
  hint?: string;

  constructor(message: string, hint?: string) {
    super(message);
    this.name = 'StudioError';
    this.hint = hint;
  }
}

export interface GenerateInput {
  idea: string;
  aspect: Aspect;
  durationSec: number;
  photoCount: number;
}

export async function generateVideoSpec(input: GenerateInput): Promise<VideoSpec> {
  let response: Response;
  try {
    response = await fetch(FUNCTION_URL, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        idea: input.idea,
        aspect: input.aspect,
        durationSec: input.durationSec,
        photoCount: input.photoCount,
      }),
    });
  } catch {
    throw new StudioError('مش قادر أوصل للسيرفر.', 'اتأكد من الإنترنت وجرّب تاني.');
  }

  const raw = await response.text();
  let payload: { ok?: boolean; direction?: unknown; error?: { message?: string; hint?: string } } | null = null;
  try {
    payload = raw ? JSON.parse(raw) : null;
  } catch {
    payload = null;
  }

  if (!response.ok || !payload?.ok) {
    const message =
      payload?.error?.message ??
      (response.status === 429
        ? 'الضغط عالي على الخدمة دلوقتي. جرّب بعد دقيقة.'
        : `السيرفر رجّع خطأ (${response.status}).`);
    throw new StudioError(message, payload?.error?.hint);
  }

  try {
    return normalizeSpec({
      raw: payload.direction,
      idea: input.idea,
      aspect: input.aspect,
      durationSec: input.durationSec,
      photoCount: input.photoCount,
      fps: FPS,
    });
  } catch (error) {
    throw new StudioError(
      error instanceof VideoPlanError ? error.message : 'الخطة اللي رجعت من المخرج مش صالحة.',
      'جرّب توليد تاني.',
    );
  }
}
