import type { VideoSpec } from '../src/types/video';

const photoSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2b4a63"/><stop offset="1" stop-color="#0d1b26"/></linearGradient></defs><rect width="800" height="600" fill="url(#g)"/><rect x="90" y="120" width="280" height="360" rx="18" fill="#f0e6d2"/><rect x="410" y="200" width="300" height="280" rx="18" fill="#7fb8ab"/><circle cx="640" cy="110" r="46" fill="#e9b96e"/></svg>`;

export const PHOTO_URL = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(photoSvg)}`;

const buildingSvg = `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg"><g fill="none" stroke="#e9b96e" stroke-width="3"><rect x="14" y="30" width="28" height="58" rx="3"/><rect x="46" y="16" width="34" height="72" rx="3"/></g><g fill="#55a99a" opacity="0.85"><rect x="20" y="38" width="7" height="7"/><rect x="30" y="38" width="7" height="7"/><rect x="20" y="52" width="7" height="7"/><rect x="30" y="52" width="7" height="7"/><rect x="53" y="26" width="8" height="8"/><rect x="65" y="26" width="8" height="8"/><rect x="53" y="42" width="8" height="8"/><rect x="65" y="42" width="8" height="8"/><rect x="53" y="58" width="8" height="8"/></g></svg>`;

const keySvg = `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg"><circle cx="34" cy="40" r="16" fill="none" stroke="#e9b96e" stroke-width="4"/><path d="M45 51 L72 78" stroke="#e9b96e" stroke-width="4" stroke-linecap="round"/><path d="M60 66 L68 58" stroke="#55a99a" stroke-width="4" stroke-linecap="round"/></svg>`;

export const fixtureSpec: VideoSpec = {
  version: 1,
  idea: 'سكن طلابي جنب جامعة دمنهور',
  aspect: '9:16',
  durationSec: 30,
  fps: 30,
  width: 1080,
  height: 1920,
  direction: {
    title: 'سكنك جنب الجامعة',
    concept: 'عمارة دافئة بألوان الغروب، نوافذ مضيئة وخطوط معمارية هادية',
    palette: { bg: '#0e1a24', bg2: '#1b3346', ink: '#f4efe4', accent: '#e9b96e', accent2: '#55a99a' },
    headingFont: 'Tajawal',
    bodyFont: 'IBM Plex Sans Arabic',
    background: 'mesh',
    grain: 0.22,
    scenes: [
      {
        kind: 'hook',
        seconds: 4,
        kicker: 'سكني ٢٠٢٦',
        headline: 'سكنك جنب الجامعة',
        subline: 'غرفة هادية على بعد خمس دقايق مشي',
        motion: 'rise',
        camera: { scaleFrom: 1, scaleTo: 1.08, xFrom: 0, yFrom: 0, xTo: 0, yTo: -2, rotate: 0 },
        svgArt: { svg: buildingSvg, placement: 'backdrop', opacity: 0.35 },
        emphasis: 'الجامعة',
      },
      {
        kind: 'statement',
        seconds: 4,
        headline: 'مش محتاج مواصلات',
        subline: 'من الباب للبوابة في أقل من عشر دقايق',
        motion: 'slide',
        camera: { scaleFrom: 1.06, scaleTo: 1, xFrom: 2, yFrom: 0, xTo: -1, yTo: 0, rotate: 1 },
      },
      {
        kind: 'feature',
        seconds: 5,
        kicker: 'جوه الغرفة',
        headline: 'غرفة مجهزة بالكامل',
        subline: 'سرير ومكتب ودولاب وواي فاي سريع',
        photoIndex: 0,
        photoFrame: 'phone',
        motion: 'pop',
        camera: { scaleFrom: 1, scaleTo: 1.05, xFrom: 0, yFrom: 1, xTo: 0, yTo: -1, rotate: 0 },
      },
      {
        kind: 'list',
        seconds: 6,
        kicker: 'المميزات',
        headline: 'كل حاجة تحتاجها',
        items: ['واي فاي سريع', 'مطبخ مشترك', 'أمن ٢٤ ساعة', 'غسيل ملابس'],
        motion: 'rise',
        camera: { scaleFrom: 1.02, scaleTo: 1.08, xFrom: 0, yFrom: 0, xTo: 1, yTo: 0, rotate: 0 },
      },
      {
        kind: 'quote',
        seconds: 5,
        headline: 'أول مرة أحس إني في بيت',
        subline: 'محمود — طالب هندسة',
        motion: 'mask',
        camera: { scaleFrom: 1.05, scaleTo: 1, xFrom: 0, yFrom: 0, xTo: 0, yTo: 1, rotate: -1 },
        svgArt: { svg: keySvg, placement: 'corner', opacity: 0.3 },
      },
      {
        kind: 'cta',
        seconds: 6,
        kicker: 'احجز من هنا',
        headline: 'احجز غرفتك النهاردة',
        subline: 'الأماكن محدودة للفصل الدراسي الجديد',
        motion: 'reveal',
        camera: { scaleFrom: 1.08, scaleTo: 1, xFrom: 0, yFrom: -1, xTo: 0, yTo: 0, rotate: 0 },
      },
    ],
  },
};
