/**
 * Turns a self-made Creature drawing into colouring-page line art (PRD C4): the backdrop and
 * ground go, every shape gets a white fill and a black outline, and only the eye stays black.
 * Creature drawings are 640×360 SVGs whose first two shapes are the backdrop and the ground
 * (sky and sea for flyers). Neither has an outline, which is how they are told apart.
 */

/** The parts of the DOM this needs, so it runs with jsdom in a script or a test. */
export interface DomTools {
  parse: (text: string) => Document;
  serialise: (node: Node) => string;
}

const NOT_SHAPES = new Set(['title', 'desc', 'defs', 'style', 'metadata']);
const PADDING = 12;

/** Outline widths: the main body lines are thicker so small hands can stay inside them. */
const BODY_STROKE = 4;
const DETAIL_STROKE = 2.5;
const ADDED_STROKE = 1.75;

/** Relative luminance (0 black to 1 white) of a #rgb or #rrggbb colour, or null. */
export function luminance(colour: string): number | null {
  const hex = colour.trim().toLowerCase();
  const match = /^#([0-9a-f]{3}|[0-9a-f]{6})$/.exec(hex);
  if (!match) return null;
  const digits =
    match[1]!.length === 3
      ? match[1]!.split('').map((d) => d + d)
      : (match[1]!.match(/../g) as string[]);
  const [r, g, b] = digits.map((d) => {
    const c = parseInt(d, 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** The nearest value of an attribute on the element or its ancestors inside the svg. */
function inherited(element: Element, name: string): string | null {
  for (let node: Element | null = element; node; node = node.parentElement) {
    const value = node.getAttribute(name);
    if (value !== null) return value;
    if (node.localName === 'svg') break;
  }
  return null;
}

const isShape = (element: Element) =>
  ['path', 'rect', 'circle', 'ellipse', 'polygon', 'polyline', 'line'].includes(element.localName);

/** Is this root-level shape the drawing's backdrop or ground (filled, with no outline)? */
const isScenery = (element: Element) => isShape(element) && !element.hasAttribute('stroke');

/** The colouring-page SVG text for a Creature drawing. */
export function colouringSvg(svgText: string, name: string, dom: DomTools): string {
  const doc = dom.parse(svgText);
  const root = doc.documentElement;
  if (root.localName !== 'svg' || doc.getElementsByTagName('parsererror').length > 0) {
    throw new Error('Not an SVG drawing');
  }

  // 1. Drop the backdrop and ground (or sky and sea): up to two leading unoutlined shapes.
  const leading = Array.from(root.children).filter((el) => !NOT_SHAPES.has(el.localName));
  for (const element of leading.slice(0, 2)) {
    if (isScenery(element)) element.remove();
    else break;
  }

  // 2. Comments are only notes for people editing the drawing.
  const walker = doc.createTreeWalker(root, 128 /* NodeFilter.SHOW_COMMENT */);
  const comments: Node[] = [];
  while (walker.nextNode()) comments.push(walker.currentNode);
  comments.forEach((comment) => comment.parentNode?.removeChild(comment));

  // 3. Thicker outlines, all black, and no see-through parts.
  const all = [root, ...Array.from(root.querySelectorAll('*'))];
  for (const element of all) {
    element.removeAttribute('opacity');
    const width = element.getAttribute('stroke-width');
    if (width !== null) {
      element.setAttribute(
        'stroke-width',
        String(Number(width) >= 3 ? BODY_STROKE : DETAIL_STROKE),
      );
    }
    const stroke = element.getAttribute('stroke');
    if (stroke !== null && stroke !== 'none') {
      element.setAttribute('stroke', '#000000');
      element.setAttribute('stroke-linejoin', 'round');
      element.setAttribute('stroke-linecap', 'round');
    }
  }

  // 4. White fills. Dark shapes with no outline (eyes) stay solid black; white dots with no
  // outline (eye highlights) stay as they are; other shapes with no outline get a thin one.
  for (const shape of all.filter(isShape)) {
    const fill = inherited(shape, 'fill') ?? '#000000';
    const stroke = inherited(shape, 'stroke');
    const hasStroke = stroke !== null && stroke !== 'none';
    const fillLum = fill === 'none' ? null : luminance(fill);
    if (!hasStroke && fillLum !== null && fillLum < 0.1) {
      shape.setAttribute('fill', '#000000');
      continue;
    }
    if (!hasStroke && fill.toLowerCase() === '#ffffff') continue;
    if (!hasStroke) {
      shape.setAttribute('stroke', '#000000');
      shape.setAttribute('stroke-width', String(ADDED_STROKE));
      shape.setAttribute('stroke-linejoin', 'round');
    }
  }
  for (const element of all) {
    const fill = element.getAttribute('fill');
    if (
      fill !== null &&
      fill !== 'none' &&
      fill !== '#000000' &&
      fill.toLowerCase() !== '#ffffff'
    ) {
      element.setAttribute('fill', '#ffffff');
    }
  }

  // 5. A little room round the edge so outlines are never cut off, and a fresh title.
  const [x, y, w, h] = (root.getAttribute('viewBox') ?? '0 0 640 360').split(/\s+/).map(Number) as [
    number,
    number,
    number,
    number,
  ];
  root.setAttribute(
    'viewBox',
    `${x - PADDING} ${y - PADDING} ${w + PADDING * 2} ${h + PADDING * 2}`,
  );
  Array.from(root.children)
    .filter((el) => el.localName === 'title' || el.localName === 'desc')
    .forEach((el) => el.remove());
  root.removeAttribute('aria-labelledby');
  root.setAttribute('role', 'img');
  root.setAttribute('aria-label', `${name} colouring page`);
  const title = doc.createElementNS('http://www.w3.org/2000/svg', 'title');
  title.textContent = `${name} colouring page`;
  root.insertBefore(title, root.firstChild);

  return `${dom
    .serialise(root)
    .replace(/\n\s*\n/g, '\n')
    .replace(/>\s+</g, '>\n  <')
    .replace(/\n {2}<\/svg>$/, '\n</svg>')}\n`;
}
