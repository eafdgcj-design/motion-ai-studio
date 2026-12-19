import { FPS, type Aspect, type VideoSpec } from '../types/video';
import { buildUserPrompt, RESPONSE_SCHEMA, SYSTEM_PROMPT } from './prompt';
import { normalizeSpec, VideoPlanError } from './validate';

const API_ROOT = 'https://generativelanguage.googleapis.com/v1beta';
const PREFERRED_MODELS = ['gemini-2.5-flash', 'gemini-2.0-flash', 'gemini-flash-latest'];
const REQUEST_TIMEOUT_MS = 120_000;

export type GeminiErrorKind =
  | 'missing-key'
  | 'auth'
  | 'quota'
  | 'model'
  | 'network'
  | 'blocked'
  | 'format'
  | 'unknown';

export class GeminiError extends Error {
  kind: GeminiErrorKind;
  hint?: string;
  status?: number;

  constructor(kind: GeminiErrorKind, message: string, opts: { hint?: string; status?: number } = {}) {
    super(message);
    this.name = 'GeminiError';
    this.kind = kind;
    this.hint = opts.hint;
    this.status = opts.status;
  }
}

function mapHttpError(status: number, body: string): GeminiError {
  let apiMessage = '';
  try {
    const parsed = JSON.parse(body) as { error?: { message?: string; status?: string } };
    apiMessage = parsed.error?.message ?? '';
  } catch {
    apiMessage = body.slice(0, 240);
  }
  const short = apiMessage ? ` (${apiMessage.slice(0, 180)})` : '';
  if (status === 400 && /api key not valid/i.test(apiMessage)) {
    return new GeminiError('auth', 'مفتاح Gemini مش مقبول من جوجل.', {
      status,
      hint: 'اتأكد إنك نسخت المفتاح كامل من Google AI Studio وإنه من نفس المشروع.',
    });
  }
  if (status === 401 || status === 403) {
    return new GeminiError('auth', 'المفتاح مرفوض أو مش عنده صلاحية استخدام الموديل.', {
      status,
      hint: 'اعمل مفتاح جديد من aistudio.google.com/apikey وجرّب تاني.',
    });
  }
  if (status === 429) {
    return new GeminiError('quota', 'تجاوزت حد الاستخدام المجاني مؤقتاً.', {
      status,
      hint: 'استنى دقيقة وجرّب تاني، أو جرّب موديل تاني من الإعدادات.',
    });
  }
  if (status === 404) {
    return new GeminiError('model', 'الموديل المطلوب مش متاح على المفتاح ده.', { status });
  }
  if (status >= 500) {
    return new GeminiError('network', 'خدمة Gemini مش مستقرة دلوقتي. جرّب تاني بعد شوية.', { status });
  }
  return new GeminiError('unknown', `Gemini رجّع خطأ ${status}${short}`, { status });
}

async function callApi(apiKey: string, path: string, init: RequestInit = {}): Promise<Response> {
  if (!apiKey.trim()) {
    throw new GeminiError('missing-key', 'مفيش مفتاح Gemini محفوظ.', {
      hint: 'افتح الإعدادات من فوق والصق مفتاحك من Google AI Studio.',
    });
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    return await fetch(`${API_ROOT}${path}`, {
      ...init,
      signal: controller.signal,
      headers: {
        'content-type': 'application/json',
        // key travels in a header, never in the URL
        'x-goog-api-key': apiKey.trim(),
        ...(init.headers ?? {}),
      },
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw new GeminiError('network', 'الطلب أخد وقت أطول من المسموح واتلغى.', {
        hint: 'جرّب تاني، أو قلل مدة الفيديو.',
      });
    }
    throw new GeminiError('network', 'مش قادر أوصل لخدمة Gemini. اتأكد من الإنترنت.', {
      hint: 'لو النت شغال، ممكن الشبكة أو مانع الإعلانات يمنع الاتصال بـ generativelanguage.googleapis.com.',
    });
  } finally {
    clearTimeout(timer);
  }
}

export interface ModelInfo {
  name: string;
  displayName?: string;
}

export async function listModels(apiKey: string): Promise<ModelInfo[]> {
  const res = await callApi(apiKey, '/models?pageSize=100', { method: 'GET' });
  const body = await res.text();
  if (!res.ok) throw mapHttpError(res.status, body);
  const data = JSON.parse(body) as {
    models?: { name?: string; displayName?: string; supportedGenerationMethods?: string[] }[];
  };
  return (data.models ?? [])
    .filter((m) => (m.supportedGenerationMethods ?? []).includes('generateContent'))
    .map((m) => ({ name: (m.name ?? '').replace(/^models\//, ''), displayName: m.displayName }))
    .filter((m) => !!m.name);
}

function chooseModel(available: string[], preferred?: string): string {
  if (preferred && available.includes(preferred)) return preferred;
  for (const candidate of PREFERRED_MODELS) {
    if (available.includes(candidate)) return candidate;
  }
  const flash = available.find((m) => /flash/.test(m) && !/thinking|image|tts|embedding/i.test(m));
  if (flash) return flash;
  const any = available.find((m) => !/embedding|aqa|imagen|veo/i.test(m));
  if (any) return any;
  throw new GeminiError('model', 'مفيش موديل متاح للمفتاح ده.', {
    hint: 'افتح Google AI Studio واتأكد إن المفتاح من مشروع فيه Gemini API مفعّل.',
  });
}

export interface ConnectionResult {
  model: string;
  modelCount: number;
}

export async function testConnection(apiKey: string): Promise<ConnectionResult> {
  const models = await listModels(apiKey);
  if (!models.length) {
    throw new GeminiError('model', 'المفتاح شغال لكن مفيش موديلات متاحة له.', {
      hint: 'جرّب تعمل مفتاح جديد من مشروع تاني في Google AI Studio.',
    });
  }
  return { model: chooseModel(models.map((m) => m.name)), modelCount: models.length };
}

function extractText(payload: unknown): string {
  const data = payload as {
    candidates?: { content?: { parts?: { text?: string }[] }; finishReason?: string }[];
    promptFeedback?: { blockReason?: string };
  };
  if (data.promptFeedback?.blockReason) {
    throw new GeminiError('blocked', 'الطلب اترفض من فلتر المحتوى في Gemini.', {
      hint: 'جرّب تصيغ الفكرة بشكل تاني وأبسط.',
    });
  }
  const text = (data.candidates?.[0]?.content?.parts ?? [])
    .map((part) => part.text ?? '')
    .join('')
    .trim();
  if (!text) {
    const reason = data.candidates?.[0]?.finishReason;
    if (reason === 'MAX_TOKENS') {
      throw new GeminiError('format', 'رد Gemini اتقطع قبل ما يكمل الخطة.', {
        hint: 'جرّب مدة أقصر أو فكرة أبسط، أو جرّب موديل تاني من الإعدادات.',
      });
    }
    throw new GeminiError('format', `Gemini رجّع رد فاضي${reason ? ` (${reason})` : ''}.`, {
      hint: 'جرّب توليد تاني، أو اختصر الفكرة شوية.',
    });
  }
  return text;
}

function parseJson(text: string): unknown {
  const cleaned = text
    .replace(/^\s*```(?:json)?/i, '')
    .replace(/```\s*$/i, '')
    .trim();
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  const candidate = start >= 0 && end > start ? cleaned.slice(start, end + 1) : cleaned;
  try {
    return JSON.parse(candidate);
  } catch {
    throw new VideoPlanError('رد Gemini مش JSON صالح.');
  }
}

interface GenerateInput {
  apiKey: string;
  idea: string;
  aspect: Aspect;
  durationSec: number;
  photoCount: number;
  preferredModel?: string;
}

async function requestDirection(
  apiKey: string,
  model: string,
  contents: unknown[],
): Promise<string> {
  const res = await callApi(apiKey, `/models/${model}:generateContent`, {
    method: 'POST',
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
      contents,
      generationConfig: {
        temperature: 1,
        topP: 0.95,
        maxOutputTokens: 16384,
        responseMimeType: 'application/json',
        responseSchema: RESPONSE_SCHEMA,
      },
    }),
  });
  const body = await res.text();
  if (!res.ok) throw mapHttpError(res.status, body);
  let parsed: unknown;
  try {
    parsed = JSON.parse(body);
  } catch {
    throw new GeminiError('format', 'رد غير مفهوم من Gemini.');
  }
  return extractText(parsed);
}

/**
 * One full generation: the art director authors the visual world, then the plan
 * is validated, sanitised and fitted to the requested duration.
 * If the JSON comes back unusable, one repair round is attempted before failing loudly.
 */
export async function generateVideoSpec(input: GenerateInput): Promise<VideoSpec> {
  const { apiKey, idea, aspect, durationSec, photoCount, preferredModel } = input;

  let model: string;
  try {
    const models = await listModels(apiKey);
    model = chooseModel(
      models.map((m) => m.name),
      preferredModel,
    );
  } catch (error) {
    // a 404 on /models would be odd; surface the real error
    throw error;
  }

  const userPrompt = buildUserPrompt({ idea, aspect, durationSec, photoCount });
  const firstText = await requestDirection(apiKey, model, [{ role: 'user', parts: [{ text: userPrompt }] }]);

  try {
    const raw = parseJson(firstText);
    return normalizeSpec({ raw, idea, aspect, durationSec, photoCount, fps: FPS });
  } catch (firstError) {
    const reason = firstError instanceof Error ? firstError.message : 'خطأ غير معروف';
    const repairPrompt = `الـ JSON اللي رجّعته مش مطابق للمطلوب: ${reason}
صلّح نفس الـ JSON والتزم بالمخطط والقواعد (عناوين قصيرة، ألوان hex صحيحة، svg بأشكال مسموحة فقط، camera بأرقام).
ارجع JSON كامل فقط من غير أي كلام.`;

    const repairText = await requestDirection(apiKey, model, [
      { role: 'user', parts: [{ text: userPrompt }] },
      { role: 'model', parts: [{ text: firstText.slice(0, 12000) }] },
      { role: 'user', parts: [{ text: repairPrompt }] },
    ]);

    try {
      const raw = parseJson(repairText);
      return normalizeSpec({ raw, idea, aspect, durationSec, photoCount, fps: FPS });
    } catch (secondError) {
      const detail = secondError instanceof Error ? secondError.message : reason;
      throw new GeminiError('format', 'المخرج رجّع خطة مش صالحة مرتين ورا بعض.', {
        hint: `${detail} — جرّب تعيد التوليد، ولو تكرر غيّر صياغة الفكرة أو استخدم موديل تاني من الإعدادات.`,
      });
    }
  }
}

export { chooseModel };
