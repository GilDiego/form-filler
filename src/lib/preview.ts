import { isOnTop } from './visibility';

/** One text to show over a field, before anything is written in it. */
export interface Preview {
  /** The field, or the label of the radio button that will be picked. */
  target: HTMLElement;
  /** null only paints the target, as with a radio button that already has its text. */
  text: string | null;
  /** Becomes false when the field changes. */
  stillEmpty: () => boolean;
}

const COPIED = [
  'font-family', 'font-size', 'font-weight', 'font-style', 'letter-spacing', 'text-align', 'text-transform', 'direction',
  'padding-top', 'padding-right', 'padding-bottom', 'padding-left',
];
/** Room for the arrow of a list or the calendar of a date. */
function iconWidth(target: HTMLElement): number {
  // The arrow of a restyled list is drawn in its right padding.
  if (target instanceof HTMLSelectElement) return Math.max(18, parseFloat(getComputedStyle(target).paddingRight) || 0);
  // Lists drawn by the page have their arrow at the end.
  if (!(target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement)) return 32;
  return target instanceof HTMLInputElement && target.type === 'date' ? 28 : 0;
}

let host: HTMLElement | null = null;
let frame = 0;

function paint(element: HTMLElement, look: Record<string, string>) {
  // Set one by one from code: a page's security policy can block style tags and attributes.
  for (const [name, value] of Object.entries(look)) element.style.setProperty(name, value, 'important');
}

/** The colour seen behind an element: its own, or the nearest one around it. */
function backgroundOf(element: Element): string {
  for (let node: Element | null = element; node; ) {
    const { backgroundColor } = getComputedStyle(node);
    if (backgroundColor !== 'transparent' && !/^rgba\(.*,\s*0(\.[0-4]\d*)?\)$/.test(backgroundColor)) return backgroundColor;
    const root = node.getRootNode();
    node = node.parentElement ?? (root instanceof ShadowRoot ? root.host : null);
  }
  return 'white';
}

function draw({ target, text }: Preview, tint: string): HTMLElement {
  const box = document.createElement('div');
  const style = getComputedStyle(target);
  paint(box, { position: 'fixed', display: 'none', 'box-sizing': 'border-box', overflow: 'hidden', 'border-radius': style.borderRadius });
  if (text === null) {
    paint(box, { background: tint, outline: '2px solid #16a34a' });
    return box;
  }
  const back = backgroundOf(target);
  paint(box, {
    // Solid, so a placeholder does not show through the text.
    background: `linear-gradient(${tint}, ${tint}), ${back}`,
    color: `color-mix(in srgb, ${style.color} 75%, ${back})`,
    ...Object.fromEntries(COPIED.map((name) => [name, style.getPropertyValue(name)])),
  });
  const line = document.createElement('div');
  line.textContent = text;
  if (target instanceof HTMLTextAreaElement) {
    paint(line, { 'white-space': 'pre-wrap', 'line-height': style.lineHeight });
  } else {
    paint(box, { 'align-items': 'center' });
    paint(line, { flex: '1', 'min-width': '0', overflow: 'hidden', 'white-space': 'pre', 'text-overflow': 'ellipsis', 'line-height': 'normal' });
  }
  box.append(line);
  return box;
}

function place({ target, text, stillEmpty }: Preview, box: HTMLElement) {
  if (!target.isConnected || !stillEmpty() || !isOnTop(target)) return paint(box, { display: 'none' });
  const rect = target.getBoundingClientRect();
  // Not clientLeft: in a text box Chrome adds the left padding to it.
  const style = getComputedStyle(target);
  const border = (side: string) => (text === null ? 0 : parseFloat(style.getPropertyValue(`border-${side}-width`)) || 0);
  const [top, right, bottom, left] = ['top', 'right', 'bottom', 'left'].map(border) as [number, number, number, number];
  paint(box, {
    display: 'flex',
    left: `${rect.left + left}px`,
    top: `${rect.top + top}px`,
    width: `${rect.width - left - right - (text === null ? 0 : iconWidth(target))}px`,
    height: `${rect.height - top - bottom}px`,
  });
}

/**
 * Shows what each field will get without writing it. The texts live in a closed shadow root made
 * by the extension, so the scripts of the page cannot read them.
 */
export function showPreviews(previews: Preview[], tint: string) {
  hidePreviews();
  if (previews.length === 0) return;
  host = document.createElement('div');
  host.setAttribute('aria-hidden', 'true');
  host.popover = 'manual';
  paint(host, { all: 'initial', position: 'fixed', inset: '0', 'pointer-events': 'none', 'user-select': 'none' });
  const boxes = previews.map((preview) => [preview, draw(preview, tint)] as const);
  host.attachShadow({ mode: 'closed' }).append(...boxes.map(([, box]) => box));
  document.documentElement.append(host);
  // The top layer: above any dialog the page has open.
  host.showPopover();
  const follow = () => {
    for (const [preview, box] of boxes) place(preview, box);
    frame = requestAnimationFrame(follow);
  };
  follow();
}

export function hidePreviews() {
  cancelAnimationFrame(frame);
  host?.remove();
  host = null;
}
