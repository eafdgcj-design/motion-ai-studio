import { BACKGROUNDS, FONTS, MOTIONS, PHOTO_FRAMES, SCENE_KINDS, SVG_PLACEMENTS, type Aspect } from '../types/video';

/**
 * The art director's brief. No styles, no templates, no presets: the model
 * invents the whole visual world for this one idea, inside hard design rules.
 */
export const SYSTEM_PROMPT = `أنت "المخرج الفني الحر" في استوديو موشن جرافيك عربي احترافي.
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
12. الإخراج: JSON فقط مطابق للمخطط. ممنوع أي شرح خارج الـ JSON.

## أنواع المشاهد
- hook: جملة كبيرة في وسط الكادر، قوية، أول 2 ثانية.
- statement: جملة واحدة مؤثرة مع خط/شكل أكسنت.
- feature: عنوان + سطر مساعد + عنصر بصري أو صورة.
- list: عنوان + 2 إلى 4 عناصر قصيرة بأرقام.
- quote: اقتباس كبير، والـ subline هو صاحب الاقتباس.
- photo: صورة تقود المشهد، والـ subline تعليق قصير.
- cta: دعوة لاتخاذ إجراء، والـ kicker هو اسم العلامة أو الحساب.`;

export const RESPONSE_SCHEMA = {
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
        required: ['kind', 'seconds', 'headline', 'motion', 'camera'],
        propertyOrdering: ['kind', 'seconds', 'kicker', 'headline', 'subline', 'items', 'photoIndex', 'photoFrame', 'motion', 'emphasis', 'camera', 'svgArt'],
      },
    },
  },
  required: ['title', 'concept', 'palette', 'headingFont', 'bodyFont', 'background', 'grain', 'scenes'],
  propertyOrdering: ['title', 'concept', 'palette', 'headingFont', 'bodyFont', 'background', 'grain', 'scenes'],
} as const;

export interface UserPromptInput {
  idea: string;
  aspect: Aspect;
  durationSec: number;
  photoCount: number;
}

export function buildUserPrompt({ idea, aspect, durationSec, photoCount }: UserPromptInput): string {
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
