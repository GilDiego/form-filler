const MIN_SIZE = 5;
const MIN_OPACITY = 0.1;

function parentOf(element: Element): Element | null {
  if (element.assignedSlot) return element.assignedSlot;
  if (element.parentElement) return element.parentElement;
  const root = element.getRootNode();
  return root instanceof ShadowRoot ? root.host : null;
}

function ancestors(element: Element): Element[] {
  const list: Element[] = [];
  for (let node: Element | null = element; node; node = parentOf(node)) list.push(node);
  return list;
}

function clippedAway(style: CSSStyleDeclaration): boolean {
  if (style.position === 'absolute' || style.position === 'fixed') {
    const sides = style.clip.match(/-?[\d.]+(?=px)/g)?.map(Number);
    if (sides?.length === 4) {
      const [top, right, bottom, left] = sides as [number, number, number, number];
      if (right - left < MIN_SIZE || bottom - top < MIN_SIZE) return true;
    }
  }
  const inset = /^inset\((\d+(?:\.\d+)?)%/.exec(style.clipPath);
  return (inset !== null && Number(inset[1]) >= 50) || /^circle\(0/.test(style.clipPath);
}

function isOpaque(element: Element): boolean {
  if (/^(IMG|CANVAS|VIDEO|IFRAME)$/.test(element.tagName)) return true;
  const style = getComputedStyle(element);
  if (Number(style.opacity) < 0.5) return false;
  if (style.backgroundImage !== 'none') return true;
  const alpha = /^rgba\(.*,\s*([\d.]+)\)$/.exec(style.backgroundColor)?.[1];
  return alpha === undefined ? style.backgroundColor !== 'transparent' : Number(alpha) > 0.5;
}

/** What is painted at the middle of an element. 'unseen': scrolled out of the window or of its own scroller. */
function lookAt(element: Element): 'clear' | 'covered' | 'unseen' {
  const rect = element.getBoundingClientRect();
  const root = element.getRootNode() as Document | ShadowRoot;
  const y = rect.top + rect.height / 2;
  const points = [0.1, 0.5, 0.9].map((part) => rect.left + rect.width * part);
  let checked = 0;
  let covered = 0;
  for (const x of points) {
    if (x < 0 || y < 0 || x >= innerWidth || y >= innerHeight) continue;
    const stack = root.elementsFromPoint(x, y);
    const position = stack.indexOf(element);
    if (position === -1) continue;
    checked += 1;
    if (stack.slice(0, position).some((above) => !element.contains(above) && above.tagName !== 'LABEL' && isOpaque(above))) {
      covered += 1;
    }
  }
  if (checked === 0) return 'unseen';
  return covered === checked ? 'covered' : 'clear';
}

const coveredHere = (element: Element) => lookAt(element) === 'covered';

/** Is it on screen right now, with nothing solid over it? */
export const isOnTop = (element: Element) => lookAt(element) === 'clear';

/**
 * Same check for a field further down the page: scroll to it, look, and put every
 * scroll position back before the browser paints, so nothing moves on screen.
 */
function isCovered(element: Element): boolean {
  const rect = element.getBoundingClientRect();
  if (rect.top >= 0 && rect.bottom <= innerHeight && rect.left >= 0 && rect.right <= innerWidth) return coveredHere(element);
  const positions = ancestors(element).map((node) => [node, node.scrollLeft, node.scrollTop] as const);
  const [pageX, pageY] = [scrollX, scrollY];
  element.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' });
  const covered = coveredHere(element);
  for (const [node, left, top] of positions) node.scrollTo({ left, top, behavior: 'instant' });
  window.scrollTo({ left: pageX, top: pageY, behavior: 'instant' });
  return covered;
}

/** Can the person really see this element? Catches the usual ways of hiding a field. */
export function isVisible(element: Element): boolean {
  if (!element.checkVisibility({ visibilityProperty: true, contentVisibilityAuto: false })) return false;
  const rect = element.getBoundingClientRect();
  if (rect.width < MIN_SIZE || rect.height < MIN_SIZE) return false;
  // Above or left of the page: no scrolling reaches it.
  if (rect.right + scrollX <= 0 || rect.bottom + scrollY <= 0) return false;

  let opacity = 1;
  let box = { left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom };
  for (const node of ancestors(element)) {
    const style = getComputedStyle(node);
    opacity *= Number(style.opacity);
    if (opacity < MIN_OPACITY || clippedAway(style)) return false;
    if (node === element || node === document.body || node === document.documentElement) continue;
    const frame = node.getBoundingClientRect();
    const cutsX = style.overflowX === 'hidden' || style.overflowX === 'clip';
    const cutsY = style.overflowY === 'hidden' || style.overflowY === 'clip';
    if (cutsX) box = { ...box, left: Math.max(box.left, frame.left), right: Math.min(box.right, frame.right) };
    if (cutsY) box = { ...box, top: Math.max(box.top, frame.top), bottom: Math.min(box.bottom, frame.bottom) };
    if (box.right - box.left < MIN_SIZE || box.bottom - box.top < MIN_SIZE) return false;
    // Inside a scroller the field can be brought into view, so use the scroller's own box from here on.
    if (/auto|scroll/.test(style.overflowX + style.overflowY)) {
      box = { left: frame.left, right: frame.right, top: frame.top, bottom: frame.bottom };
    }
  }
  return !isCovered(element);
}
