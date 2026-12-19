/**
 * Sanitiser for SVG markup authored by the model.
 *
 * Nothing from the model is trusted: the string is parsed, walked, and rebuilt
 * against an allow-list of shape elements and geometric/paint attributes.
 * Everything else is dropped. The cleaned result is served as an <img> data URL,
 * so even a surviving oddity cannot run script, load a remote URL or touch the page.
 */

const ALLOWED_TAGS = new Set([
  'svg',
  'g',
  'defs',
  'title',
  'desc',
  'path',
  'circle',
  'ellipse',
  'rect',
  'line',
  'polyline',
  'polygon',
  'lineargradient',
  'radialgradient',
  'stop',
]);

const ALLOWED_ATTRS = new Set([
  'viewbox',
  'preserveaspectratio',
  'xmlns',
  'width',
  'height',
  'x',
  'y',
  'x1',
  'y1',
  'x2',
  'y2',
  'cx',
  'cy',
  'r',
  'rx',
  'ry',
  'd',
  'points',
  'transform',
  'fill',
  'fill-opacity',
  'fill-rule',
  'stroke',
  'stroke-width',
  'stroke-opacity',
  'stroke-linecap',
  'stroke-linejoin',
  'stroke-dasharray',
  'opacity',
  'offset',
  'stop-color',
  'stop-opacity',
  'gradientunits',
  'gradienttransform',
  'id',
  'clip-rule',
]);

const MAX_LENGTH = 24000;
const MAX_ELEMENTS = 400;

export interface SanitizedSvg {
  svg: string | null;
  reason?: string;
}

function isSafeValue(value: string): boolean {
  const v = value.trim().toLowerCase();
  if (!v) return true;
  if (v.includes('<') || v.includes('>')) return false;
  if (v.includes('javascript:') || v.includes('vbscript:')) return false;
  if (v.includes('data:')) return false;
  if (v.includes('http:') || v.includes('https:') || v.includes('//')) return false;
  if (v.includes('expression(') || v.includes('@import')) return false;
  if (v.includes('&#')) return false;
  // url() is only acceptable as an internal paint reference: url(#gradientId)
  const urlCalls = v.match(/url\([^)]*\)/g) ?? [];
  for (const call of urlCalls) {
    if (!/^url\(\s*#[a-z0-9_-]{1,40}\s*\)$/.test(call)) return false;
  }
  if (v.includes('url(') && urlCalls.length === 0) return false;
  return true;
}

function cleanElement(el: Element, budget: { count: number }): void {
  const children = Array.from(el.children);
  for (const child of children) {
    const tag = child.tagName.toLowerCase();
    if (!ALLOWED_TAGS.has(tag)) {
      child.remove();
      continue;
    }
    budget.count += 1;
    if (budget.count > MAX_ELEMENTS) {
      child.remove();
      continue;
    }
    for (const attr of Array.from(child.attributes)) {
      const name = attr.name.toLowerCase();
      if (name.startsWith('on') || name === 'style' || name === 'class' || name.includes(':')) {
        child.removeAttribute(attr.name);
        continue;
      }
      if (!ALLOWED_ATTRS.has(name) || !isSafeValue(attr.value)) {
        child.removeAttribute(attr.name);
      }
    }
    cleanElement(child, budget);
  }
}

export function sanitizeSvg(raw: unknown): SanitizedSvg {
  if (typeof raw !== 'string') return { svg: null, reason: 'empty' };
  const trimmed = raw.trim();
  if (!trimmed) return { svg: null, reason: 'empty' };
  if (trimmed.length > MAX_LENGTH) return { svg: null, reason: 'too-large' };
  if (!trimmed.startsWith('<svg') && !trimmed.startsWith('<?xml')) {
    return { svg: null, reason: 'not-svg' };
  }

  let doc: Document;
  try {
    doc = new DOMParser().parseFromString(trimmed, 'image/svg+xml');
  } catch {
    return { svg: null, reason: 'unparsable' };
  }
  const parserError = doc.querySelector('parsererror');
  const root = doc.documentElement;
  if (parserError || !root || root.tagName.toLowerCase() !== 'svg') {
    return { svg: null, reason: 'unparsable' };
  }

  // strip anything that is not a shape/gradient subtree
  for (const attr of Array.from(root.attributes)) {
    const name = attr.name.toLowerCase();
    if (name.startsWith('on') || name === 'style' || name === 'class' || name.includes(':')) {
      root.removeAttribute(attr.name);
    } else if (!ALLOWED_ATTRS.has(name) || !isSafeValue(attr.value)) {
      root.removeAttribute(attr.name);
    }
  }
  cleanElement(root, { count: 0 });

  if (!root.getAttribute('viewBox')) {
    root.setAttribute('viewBox', '0 0 100 100');
  }
  root.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  root.setAttribute('preserveAspectRatio', 'xMidYMid meet');
  root.removeAttribute('width');
  root.removeAttribute('height');

  if (!root.children.length) return { svg: null, reason: 'empty-art' };

  const svg = new XMLSerializer().serializeToString(root);
  if (!svg.startsWith('<svg')) return { svg: null, reason: 'unparsable' };
  return { svg };
}

/** Safe rendering path: the cleaned SVG is encoded into an <img> source. */
export function svgToDataUrl(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}
