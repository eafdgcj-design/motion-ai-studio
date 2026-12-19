// Supabase Edge Function: studio-generate
// Holds the Gemini key server-side (GEMINI_API_KEY secret) so the browser never sees one.
// Deploy: Supabase Dashboard -> Edge Functions -> studio-generate (verify JWT off), or
//   supabase functions deploy studio-generate --no-verify-jwt --project-ref <ref>


const FONTS = ['IBM Plex Sans Arabic', 'Cairo', 'Tajawal', 'Amiri'];
const BACKGROUNDS = ['mesh', 'waves', 'rays', 'aurora', 'grain', 'grid'];
const SCENE_KINDS = ['hook', 'statement', 'feature', 'list', 'quote', 'photo', 'cta'];
const PHOTO_FRAMES = ['phone', 'glass', 'clean', 'circle', 'full'];
const MOTIONS = ['rise', 'mask', 'slide', 'pop', 'drift', 'reveal'];
const SVG_PLACEMENTS = ['backdrop', 'corner', 'side', 'badge'];
const AUDIO_MOODS = ['space-cinematic', 'deep-calm', 'corporate-modern', 'upbeat-ad', 'spiritual-ambient'];
const SOUND_KINDS = ['whoosh', 'pop', 'ding', 'click', 'impact', 'ambient'];
type Aspect = string;

/**
 * The art director's brief. No styles, no templates, no presets: the model
 * invents the whole visual world for this one idea, inside hard design rules.
 */
const SYSTEM_PROMPT = `أنت "المخرج الفني الحر" في استوديو موشن جرافيك عربي احترافي.
مهمتك: تقرأ فكرة المستخدم وتصمم لها عالماً بصرياً كاملاً وفريداً من الصفر، ثم تسلّمه كخطة مشاهد بصيغة JSON.

## المبدأ الجوهري
لا توجد قوالب ولا أنماط جاهزة. ممنوع تماماً إعادة استخدام تخطيط أو لوحة ألوان "قياسية".
كل فكرة لازم تطلع منها لغة بصرية خاصة بها: الأشكال، الإيقاع، الخلفية، وحركة الكاميرا كلها مستمدة من موضوع الفكرة نفسها
(مثال: الإنترنت = خطوط بيانات متدفقة؛ سكن طلابي = هندسة معمارية ونوافذ؛ قهوة = بخار وحبيبات؛ تعليم = طبقات ورق ومساطر).

## قواعد صارمة لا تُكسر
1. التباين: لون النص (ink) لازم يبان بوضوح على الخلفية (bg و bg2) بنسبة تباين 4.5:1 على الأقل. ممنوع نص باهت على خلفية قريبة منه.
2. هوامش الأمان: كل العناصر جوه 92% من الكادر (هامش 8% من كل ناحية). ممنوع أي عنصر يلمس الحدود.
3. عدد الكلمات: العنوان الرئيسي (headline) 5 كلمات كحد أقصى، والسطر المساعد (subline) 12 كلمة، وكل عنصر في القائمة 4 كلمات، وkicker 3 كلمات.
   فكرة واحدة فقط في كل مشهد. لو محتاج تفصيلة زيادة، اعمل مشهد جديد.
4. الإيقاع: من 4 إلى 8 مشاهد. مجموع seconds لازم يساوي تقريباً المدة المطلوبة. المشهد الأول خطّاف (hook) يوقف التمرير، والأخير دعوة لاتخاذ إجراء (cta).
5. الكاميرا: حركة مستمرة هادئة في كل مشهد. scaleFrom بين 1.0 و 1.12 و scaleTo أكبر أو أصغر قليلاً (فرق 0.04 إلى 0.12)،
   وإزاحة x/y بين -3 و 3 (نسبة مئوية)، و rotate لا يزيد عن 2 درجة. ممنوع كاميرا ثابتة، وممنوع زووم سريع.
6. فيزياء النصوص: ناعمة وواثقة. ممنوع ارتداد أو مطاطية. كل مشهد يحمل حركة (motion) مختلفة عن اللي قبله.
7. الخطوط: اختر headingFont و bodyFont من [${FONTS.join(' | ')}].
   Amiri للطابع التراثي/الاقتباس فقط، وممنوع مع المواضيع التقنية أو الشبابية. Cairo و Tajawal للعناوين القوية، IBM Plex Sans Arabic للنصوص.
8. الرسوم (svgArt): رسم متجهي بسيط ومعبّر عن الموضوع، بحد أقصى رسم واحد لكل مشهد.
   - لازم يبدأ بـ <svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
   - العناصر المسموحة فقط: g, path, circle, ellipse, rect, line, polyline, polygon, defs, linearGradient, radialGradient, stop
   - الخصائص المسموحة فقط: d, points, cx, cy, r, rx, ry, x, y, x1, y1, x2, y2, width, height, fill, stroke, stroke-width,
     stroke-linecap, stroke-linejoin, opacity, fill-opacity, stroke-opacity, transform, offset, stop-color, stop-opacity,
     gradientUnits, id, fill-rule
   - ممنوع: text, image, use, script, style, class, foreignObject, أي رابط خارجي، وأي خاصية تبدأ بـ on
   - من 3 إلى 12 شكل. استخدم ألوان اللوحة. سمك الخط 2 إلى 4.
9. الصور: لو المستخدم رفع صور، وزّعها على المشاهد المناسبة فقط باستخدام photoIndex (رقم الصورة من 0)، وكل صورة تُستخدم مرة واحدة على الأكثر.
   لو مفيش صور، اسيب photoIndex و photoFrame من غير ما تكتبهم. اختَر photoFrame حسب طبيعة الصورة:
   phone (لقطة موبايل/تطبيق)، glass (كارت زجاجي شفاف)، clean (إطار نظيف)، circle (صورة شخصية)، full (صورة تملأ الكادر).
10. اللغة: بنفس لغة فكرة المستخدم، وبالعربية الفصحى المبسطة أو المصرية الطبيعية حسب نبرة الفكرة. ممنوع إيموجي وممنوع علامات تعجب متكررة.
11. emphasis: كلمة واحدة من العنوان تستحق لون الأكسنت (لازم تكون موجودة حرفياً في headline)، أو سيبها فاضية.
12. الصوت: اختر audioMood واحد يناسب موضوع الفيديو:
   space-cinematic (فضاء/تقنية/مستقبل)، deep-calm (سكن/راحة/صحة)، corporate-modern (أعمال/خدمات/تعليم)،
   upbeat-ad (إعلان حماسي/عرض/خصم)، spiritual-ambient (ديني/روحاني/تأمل).
13. لكل مشهد soundEvents من 1 إلى 3 أحداث كحد أقصى:
   - whoosh عند الانتقال أو دخول مشهد جديد
   - impact للمشهد الافتتاحي القوي فقط
   - pop عند ظهور نص أو كارت أو صورة
   - ding عند ظهور رقم أو إحصائية أو معلومة
   - click عند الدعوة لاتخاذ إجراء (cta)
   - ambient طبقة أجواء واحدة في مشهد هادئ فقط (وتكون أول حدث في المشهد)
   كل حدث له at (من 0 إلى 1 داخل المشهد) و gain (من 0.3 إلى 1). ممنوع تكرار نفس المؤثر في كل المشاهد بنفس التوقيت.
14. الإخراج: JSON فقط مطابق للمخطط. ممنوع أي شرح خارج الـ JSON.

## أنواع المشاهد
- hook: جملة كبيرة في وسط الكادر، قوية، أول 2 ثانية.
- statement: جملة واحدة مؤثرة مع خط/شكل أكسنت.
- feature: عنوان + سطر مساعد + عنصر بصري أو صورة.
- list: عنوان + 2 إلى 4 عناصر قصيرة بأرقام.
- quote: اقتباس كبير، والـ subline هو صاحب الاقتباس.
- photo: صورة تقود المشهد، والـ subline تعليق قصير.
- cta: دعوة لاتخاذ إجراء، والـ kicker هو اسم العلامة أو الحساب.`;

const RESPONSE_SCHEMA = {
  type: 'object',
  properties: {
    title: { type: 'string', description: 'اسم قصير للفيديو' },
    concept: { type: 'string', description: 'جملة واحدة تصف العالم البصري' },
    palette: {
      type: 'object',
      properties: {
        bg: { type: 'string', description: 'hex مثل #0f1b24' },
        bg2: { type: 'string' },
        ink: { type: 'string' },
        accent: { type: 'string' },
        accent2: { type: 'string' },
      },
      required: ['bg', 'bg2', 'ink', 'accent', 'accent2'],
      propertyOrdering: ['bg', 'bg2', 'ink', 'accent', 'accent2'],
    },
    headingFont: { type: 'string', enum: FONTS },
    bodyFont: { type: 'string', enum: FONTS },
    background: { type: 'string', enum: BACKGROUNDS },
    grain: { type: 'number' },
    audioMood: { type: 'string', enum: AUDIO_MOODS },
    scenes: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          kind: { type: 'string', enum: SCENE_KINDS },
          seconds: { type: 'number' },
          kicker: { type: 'string' },
          headline: { type: 'string' },
          subline: { type: 'string' },
          items: { type: 'array', items: { type: 'string' } },
          photoIndex: { type: 'integer' },
          photoFrame: { type: 'string', enum: PHOTO_FRAMES },
          motion: { type: 'string', enum: MOTIONS },
          emphasis: { type: 'string' },
          soundEvents: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                kind: { type: 'string', enum: SOUND_KINDS },
                at: { type: 'number' },
                gain: { type: 'number' },
              },
              required: ['kind', 'at', 'gain'],
              propertyOrdering: ['kind', 'at', 'gain'],
            },
          },
          camera: {
            type: 'object',
            properties: {
              scaleFrom: { type: 'number' },
              scaleTo: { type: 'number' },
              xFrom: { type: 'number' },
              yFrom: { type: 'number' },
              xTo: { type: 'number' },
              yTo: { type: 'number' },
              rotate: { type: 'number' },
            },
            required: ['scaleFrom', 'scaleTo', 'xFrom', 'yFrom', 'xTo', 'yTo', 'rotate'],
            propertyOrdering: ['scaleFrom', 'scaleTo', 'xFrom', 'yFrom', 'xTo', 'yTo', 'rotate'],
          },
          svgArt: {
            type: 'object',
            properties: {
              svg: { type: 'string' },
              placement: { type: 'string', enum: SVG_PLACEMENTS },
              opacity: { type: 'number' },
            },
            required: ['svg', 'placement', 'opacity'],
            propertyOrdering: ['svg', 'placement', 'opacity'],
          },
        },
        required: ['kind', 'seconds', 'headline', 'motion', 'camera', 'soundEvents'],
        propertyOrdering: ['kind', 'seconds', 'kicker', 'headline', 'subline', 'items', 'photoIndex', 'photoFrame', 'motion', 'emphasis', 'camera', 'svgArt', 'soundEvents'],
      },
    },
  },
  required: ['title', 'concept', 'palette', 'headingFont', 'bodyFont', 'background', 'grain', 'audioMood', 'scenes'],
  propertyOrdering: ['title', 'concept', 'palette', 'headingFont', 'bodyFont', 'background', 'grain', 'audioMood', 'scenes'],
} as const;

interface UserPromptInput {
  idea: string;
  aspect: Aspect;
  durationSec: number;
  photoCount: number;
}

function buildUserPrompt({ idea, aspect, durationSec, photoCount }: UserPromptInput): string {
  const sceneHint =
    durationSec <= 15 ? '3 إلى 5 مشاهد' : durationSec <= 30 ? '4 إلى 6 مشاهد' : durationSec <= 60 ? '6 إلى 8 مشاهد' : '8 مشاهد';
  const photoLine =
    photoCount > 0
      ? `المستخدم رفع ${photoCount} صورة (الفهارس من 0 إلى ${photoCount - 1}). وزّعها على المشاهد اللي تستفيد منها فعلاً، وكل صورة مرة واحدة.`
      : 'مفيش صور مرفوعة. اعتمد على الرسوم المتجهية والطباعة بس.';

  return `الفكرة: """${idea}"""

المقاس: ${aspect}
المدة: ${durationSec} ثانية
عدد المشاهد المطلوب: ${sceneHint} ومجموع seconds ≈ ${durationSec}
${photoLine}

صمّم العالم البصري الكامل لهذه الفكرة، والتزم بكل القواعد، وارجع JSON فقط.`;
}


const PAGES_ORIGIN = 'https://eafdgcj-design.github.io';

/** CORS headers echo the caller only when the caller is allowed. */
function corsHeaders(origin: string | null) {
  return {
    'Access-Control-Allow-Origin': origin ?? PAGES_ORIGIN,
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    Vary: 'Origin',
  };
}

/**
 * Only the published site and local dev may call this function.
 * Verify JWT is off, so this keeps a shared link from being an open API.
 * Origin/Referer are browser-enforced headers: this stops other websites and
 * casual link sharing, not a scripted client that sets its own headers.
 */
function callerOrigin(req: Request): { allowed: boolean; origin: string | null } {
  const origin = req.headers.get('origin');
  let candidate = origin;
  if (!candidate) {
    const referer = req.headers.get('referer');
    if (referer) {
      try {
        candidate = new URL(referer).origin;
      } catch {
        candidate = null;
      }
    }
  }
  if (!candidate) return { allowed: false, origin: null };
  if (candidate === PAGES_ORIGIN) return { allowed: true, origin: candidate };
  if (/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(candidate)) return { allowed: true, origin: candidate };
  return { allowed: false, origin: candidate };
}

const API_ROOT = 'https://generativelanguage.googleapis.com/v1beta';


function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

async function gemini(path: string, key: string, init: RequestInit = {}): Promise<Response> {
  return await fetch(`${API_ROOT}${path}`, {
    ...init,
    headers: { 'content-type': 'application/json', 'x-goog-api-key': key, ...(init.headers ?? {}) },
  });
}

function modelScore(name: string): number {
  const match = name.match(/gemini-(\d+)(?:\.(\d+))?-flash/);
  if (!match) return -1;
  return Number(match[1]) * 100 + Number(match[2] ?? 0);
}

const MODEL_FALLBACKS = [
  'gemini-3.5-flash',
  'gemini-3-flash',
  'gemini-2.5-flash',
  'gemini-2.0-flash',
  'gemini-flash-latest',
];

/** Picks the newest flash model the key can actually use (Google retires old ones). */
async function pickModel(key: string): Promise<string> {
  const res = await gemini('/models?pageSize=100', key);
  if (!res.ok) throw new Error(`models ${res.status}: ${(await res.text()).slice(0, 200)}`);
  const data = await res.json();
  const available: string[] = (data.models ?? [])
    .filter((m: { supportedGenerationMethods?: string[] }) =>
      (m.supportedGenerationMethods ?? []).includes('generateContent'),
    )
    .map((m: { name?: string }) => String(m.name ?? '').replace(/^models\//, ''));
  const flashModels = available
    .filter((m) => /flash/.test(m) && !/thinking|image|tts|embedding|live|vision/i.test(m))
    .sort((a, b) => modelScore(b) - modelScore(a));
  if (flashModels[0]) return flashModels[0];
  if (available[0]) return available[0];
  throw new Error('no model available for this key');
}

function extractText(payload: any): string {
  if (payload?.promptFeedback?.blockReason) {
    throw new Error('blocked by safety filter');
  }
  const text = (payload?.candidates?.[0]?.content?.parts ?? [])
    .map((part: { text?: string }) => part.text ?? '')
    .join('')
    .trim();
  if (!text) {
    const reason = payload?.candidates?.[0]?.finishReason ?? 'EMPTY';
    throw new Error(`empty response (${reason})`);
  }
  return text;
}

function parseJson(text: string): unknown {
  const cleaned = text.replace(/^\s*```(?:json)?/i, '').replace(/```\s*$/i, '').trim();
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  return JSON.parse(start >= 0 && end > start ? cleaned.slice(start, end + 1) : cleaned);
}

async function askGemini(key: string, model: string, contents: unknown[]): Promise<string> {
  const res = await gemini(`/models/${model}:generateContent`, key, {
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
  if (!res.ok) {
    const body = (await res.text()).slice(0, 300);
    if (res.status === 429) throw new Error('quota 429');
    throw new Error(`gemini ${res.status}: ${body}`);
  }
  return extractText(await res.json());
}

Deno.serve(async (req: Request) => {
  const caller = callerOrigin(req);
  const cors = corsHeaders(caller.allowed ? caller.origin : null);

  const json = (payload: unknown, status = 200): Response =>
    new Response(JSON.stringify(payload), {
      status,
      headers: { ...cors, 'content-type': 'application/json; charset=utf-8' },
    });
  const fail = (message: string, hint: string | undefined, status = 400): Response =>
    json({ error: { message, hint } }, status);

  if (req.method === 'OPTIONS') {
    if (!caller.allowed) return new Response('forbidden origin', { status: 403, headers: cors });
    return new Response('ok', { headers: cors });
  }
  if (!caller.allowed) {
    return fail('الطلب ده مش مسموح من المصدر اللي جاي منه.', 'الاستخدام متاح من الموقع الرسمي بس.', 403);
  }
  if (req.method !== 'POST') return fail('الطريقة غير مدعومة.', undefined, 405);

  const key = Deno.env.get('GEMINI_API_KEY');
  if (!key) return fail('مفتاح Gemini مش متظبط على السيرفر.', 'GEMINI_API_KEY secret is missing', 500);

  let body: any;
  try {
    body = await req.json();
  } catch {
    return fail('الطلب مش صالح.', undefined, 400);
  }

  const idea = String(body?.idea ?? '').replace(/\s+/g, ' ').trim().slice(0, 700);
  if (idea.length < 3) return fail('اكتب فكرتك الأول (٣ حروف على الأقل).', undefined, 400);

  const aspect = ['9:16', '1:1', '16:9'].includes(body?.aspect) ? String(body.aspect) : '9:16';
  const durationSec = clamp(Math.round(Number(body?.durationSec) || 30), 15, 90);
  const photoCount = clamp(Math.round(Number(body?.photoCount) || 0), 0, 5);

  try {
    const listed = await pickModel(key);
    const candidates = [listed, ...MODEL_FALLBACKS].filter((m, i, all) => m && all.indexOf(m) === i);
    const userPrompt = buildUserPrompt({ idea, aspect, durationSec, photoCount });

    let model = candidates[0];
    let first = '';
    let lastError = '';
    for (const candidate of candidates) {
      try {
        first = await askGemini(key, candidate, [{ role: 'user', parts: [{ text: userPrompt }] }]);
        model = candidate;
        lastError = '';
        break;
      } catch (error) {
        lastError = error instanceof Error ? error.message : 'unknown';
        if (!/404|not found|no longer available|unsupported|503|high demand|overloaded|429/i.test(lastError)) throw error;
      }
    }
    if (!first) throw new Error(lastError || 'no model answered');

    try {
      return json({ ok: true, model, direction: parseJson(first) });
    } catch (error) {
      const reason = error instanceof Error ? error.message : 'invalid json';
      const repair = await askGemini(key, model, [
        { role: 'user', parts: [{ text: userPrompt }] },
        { role: 'model', parts: [{ text: first.slice(0, 12000) }] },
        {
          role: 'user',
          parts: [
            {
              text: `الـ JSON اللي رجّعته مش مطابق: ${reason}
صلّحه والتزم بالمخطط والقواعد (عناوين قصيرة، ألوان hex، svg بأشكال مسموحة، camera بأرقام).
ارجع JSON كامل فقط.`,
            },
          ],
        },
      ]);
      return json({ ok: true, model, direction: parseJson(repair) });
    }
  } catch (error) {
    const detail = error instanceof Error ? error.message : 'unknown';
    if (detail === 'quota 429') {
      return fail('تجاوزنا حد الاستخدام المجاني مؤقتاً.', 'استنى دقيقة وجرّب تاني.', 429);
    }
    if (detail === 'blocked by safety filter') {
      return fail('الطلب اترفض من فلتر المحتوى.', 'جرّب صياغة تانية للفكرة.', 400);
    }
    return fail('المخرج الفني مش قادر يرد دلوقتي.', detail.slice(0, 180), 502);
  }
});
