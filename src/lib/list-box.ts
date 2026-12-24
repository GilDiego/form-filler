/**
 * Lists that a page draws by itself instead of using <select>: a button, and a list of options
 * that only exists while it is open. They are driven as a person would, with clicks.
 */

/** Text boxes with suggestions are not here: they are filled as text. */
export const LIST_BUTTON = '[role="combobox"]:not(input, select, textarea), button[aria-haspopup="listbox"], button[aria-haspopup="dialog"]';

/** What a list shows while nothing is chosen: "Select…", "--" or nothing. */
export const INVITATION = /^\W*(selecciona|seleccione|elige|elija|escoge|select|choose|pick)\b|^\W*$/i;

export interface ListOption {
  text: string;
  value: string;
  selected: boolean;
}

const OPEN_WAIT = 2500;
const REACTION = 120;
/** Pages of a list that only draws the options in sight. */
const MAX_PAGES = 80;

const wait = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));
const shown = (element: Element) => element.checkVisibility({ visibilityProperty: true });

async function waitFor<T>(look: () => T | null | undefined | false, limit: number): Promise<T | null> {
  for (const end = Date.now() + limit; ; await wait(25)) {
    const found = look();
    if (found) return found;
    if (Date.now() > end) return null;
  }
}

/** Text with a space between its pieces: "Mexico" and "+52" are often two elements side by side. */
function spacedText(element: Element): string {
  const pieces: string[] = [];
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    if (!walker.currentNode.parentElement?.closest('svg, style, script')) pieces.push(walker.currentNode.textContent ?? '');
  }
  return pieces.join(' ').replace(/\s+/g, ' ').trim();
}

/** What the button of a list shows as chosen, or '' while it only shows an invitation to choose. */
export function chosenText(button: Element): string {
  if (button.querySelector('[class*="placeholder" i]') || button.matches('[data-placeholder]')) return '';
  const text = spacedText(button);
  return INVITATION.test(text) ? '' : text;
}

function press(element: Element, ...types: string[]) {
  for (const type of types) {
    const init = { bubbles: true, cancelable: true, composed: true, button: 0 };
    element.dispatchEvent(type.startsWith('pointer') ? new PointerEvent(type, { ...init, pointerType: 'mouse', isPrimary: true }) : new MouseEvent(type, init));
  }
}

function roots(button: Element): Array<Document | ShadowRoot> {
  const root = button.getRootNode() as Document | ShadowRoot;
  return root === document ? [document] : [root, document];
}

const visibleLists = (button: Element) => roots(button).flatMap((root) => [...root.querySelectorAll('[role="listbox"]')].filter(shown));

/** The open list of a button: the one it points to, or else the one that was not there before. */
function listOf(button: Element, before: Element[]): Element | null {
  const ids = [button.getAttribute('aria-controls'), button.getAttribute('aria-owns')].join(' ').split(/\s+/).filter(Boolean);
  for (const root of roots(button)) {
    for (const id of ids) {
      const target = root.getElementById(id);
      const list = target?.matches('[role="listbox"]') ? target : target?.querySelector('[role="listbox"]');
      if (list && shown(list)) return list;
    }
  }
  return visibleLists(button).find((list) => !before.includes(list)) ?? null;
}

const optionsIn = (list: Element) => [...list.querySelectorAll('[role="option"]')].filter((option) => option.getAttribute('aria-disabled') !== 'true');

function read(option: Element): ListOption {
  const value = option.getAttribute('data-value') ?? option.querySelector('[data-value]')?.getAttribute('data-value') ?? '';
  return { text: spacedText(option), value, selected: option.getAttribute('aria-selected') === 'true' };
}

function scrollerOf(list: Element): Element | null {
  for (let node: Element | null = list; node && node !== document.body; node = node.parentElement) {
    if (node.scrollHeight > node.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(node).overflowY)) return node;
  }
  return null;
}

/** Goes through the options, scrolling in case only the ones in sight exist, until `visit` says stop. */
async function walk(list: Element, visit: (option: Element) => boolean) {
  const scroller = scrollerOf(list);
  if (scroller && scroller.scrollTop > 0) {
    scroller.scrollTop = 0;
    await wait(40);
  }
  let last = '';
  for (let page = 0; page < MAX_PAGES; page += 1) {
    const options = optionsIn(list);
    if (options.some(visit)) return;
    const now = options.map(spacedText).join('\n');
    // The same options after scrolling: all of them were there already.
    if (!scroller || now === last || scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 1) return;
    last = now;
    scroller.scrollTop += scroller.clientHeight * 0.8;
    await wait(40);
  }
}

export class OpenList {
  private constructor(
    private readonly button: HTMLElement,
    private readonly list: Element,
    readonly options: ListOption[],
  ) {}

  /** null when it does not open or has nothing to choose. */
  static async open(button: HTMLElement): Promise<OpenList | null> {
    const before = visibleLists(button);
    const look = () => listOf(button, before);
    // Some lists open when the button goes down and others with the whole click, which would close the first ones.
    press(button, 'pointerdown', 'mousedown');
    const early = await waitFor(() => look() ?? button.getAttribute('aria-expanded') === 'true', REACTION);
    press(button, 'pointerup', 'mouseup');
    if (!early) press(button, 'click');
    const list = await waitFor(() => {
      const found = look();
      return found && optionsIn(found).length > 0 ? found : null;
    }, OPEN_WAIT);
    if (!list) {
      await close(button, look);
      return null;
    }
    const options = new Map<string, ListOption>();
    await walk(list, (option) => {
      const item = read(option);
      options.set(`${item.text}\n${item.value}`, item);
      return false;
    });
    return new OpenList(button, list, [...options.values()]);
  }

  async choose({ text, value }: ListOption): Promise<boolean> {
    const before = chosenText(this.button);
    let target: Element | undefined;
    await walk(this.list, (option) => {
      const item = read(option);
      if (item.text !== text || item.value !== value) return false;
      target = option;
      return true;
    });
    if (target) {
      press(target, 'pointermove', 'mousemove', 'pointerdown', 'mousedown', 'pointerup', 'mouseup');
      // Gone already when the button going up was enough.
      if (target.isConnected && shown(target)) press(target, 'click');
    }
    const changed = target && (await waitFor(() => !this.button.isConnected || (chosenText(this.button) !== before && chosenText(this.button) !== ''), 1000));
    await this.close();
    return Boolean(changed);
  }

  close(): Promise<void> {
    return close(this.button, () => (this.list.isConnected && shown(this.list) ? this.list : null));
  }
}

async function close(button: HTMLElement, look: () => Element | null) {
  const isOpen = () => button.isConnected && (button.getAttribute('aria-expanded') === 'true' || look() !== null);
  const closed = () => waitFor(() => !isOpen(), REACTION);
  if (await closed()) return;
  press(button, 'pointerdown', 'mousedown', 'pointerup', 'mouseup');
  if (await closed()) return;
  press(button, 'click');
  if (await closed()) return;
  // Last, because Escape can also close a dialog around the list.
  (look() ?? button).dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true, cancelable: true, composed: true }));
  await closed();
}

/** Waits until the page stops changing, as when a new country brings another list of states. */
export async function settle(quiet = 300, limit = 3000): Promise<void> {
  let last = Date.now();
  const observer = new MutationObserver(() => (last = Date.now()));
  observer.observe(document, { childList: true, subtree: true, attributes: true, characterData: true });
  await waitFor(() => Date.now() - last >= quiet, limit);
  observer.disconnect();
}
