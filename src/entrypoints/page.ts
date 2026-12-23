import { addressScope, classifyForm, isAddressKind, type FieldText } from '../lib/classify';
import type { FieldReport, FillReport, FillValue, PageRequest, ScanReport } from '../lib/messages';
import { hidePreviews, showPreviews, type Preview } from '../lib/preview';
import { isVisible } from '../lib/visibility';

type Control = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

/** One thing to answer. A group of radio buttons counts as one field. */
interface Field {
  control: Control;
  radios: HTMLInputElement[] | null;
}

const NOT_FIELDS = new Set(['hidden', 'submit', 'button', 'reset', 'image', 'file', 'checkbox', 'range', 'color']);
/** Search boxes are not part of any form to fill, so they are not even counted. */
const SEARCH = '[type="search"], [role="searchbox"], [name="q"], [role="search"] *, search *, form[action*="search"] *';
/** "I'm not a robot" boxes: there is nothing to fill in them. */
const CAPTCHA = /recaptcha|hcaptcha|challenges\.cloudflare/;
const GREEN = '#16a34a';
const YELLOW = '#eab308';
const GREEN_TINT = 'rgb(22 163 74 / 0.16)';
const GREY_TINT = 'rgb(110 110 110 / 0.35)';

const clean = (text: string | null | undefined) => (text ?? '').replace(/\s+/g, ' ').trim();

function findControls(root: Document | ShadowRoot): Control[] {
  const found: Control[] = [];
  for (const element of root.querySelectorAll('*')) {
    if (element instanceof HTMLInputElement ? !NOT_FIELDS.has(element.type) : element instanceof HTMLSelectElement || element instanceof HTMLTextAreaElement) {
      if (!element.matches(SEARCH)) found.push(element as Control);
    }
    if (element.shadowRoot) found.push(...findControls(element.shadowRoot));
  }
  return found;
}

function findFields(): Field[] {
  const fields: Field[] = [];
  const groups = new Map<string, HTMLInputElement[]>();
  const formIds = new Map<HTMLFormElement | null, number>();
  for (const control of findControls(document)) {
    if (!(control instanceof HTMLInputElement) || control.type !== 'radio' || !control.name) {
      fields.push({ control, radios: control.type === 'radio' ? [control as HTMLInputElement] : null });
      continue;
    }
    if (!formIds.has(control.form)) formIds.set(control.form, formIds.size);
    const key = `${formIds.get(control.form)}:${control.name}`;
    const group = groups.get(key);
    if (group) {
      group.push(control);
    } else {
      const radios = [control];
      groups.set(key, radios);
      fields.push({ control, radios });
    }
  }
  return fields;
}

/** Text of an element without the options or values of the controls inside it. */
function ownText(element: Element): string {
  const copy = element.cloneNode(true) as Element;
  for (const inner of copy.querySelectorAll('select, textarea, input, button, script, style')) inner.remove();
  return clean(copy.textContent);
}

function labelTexts(control: Control): string[] {
  const root = control.getRootNode() as Document | ShadowRoot;
  const byId = (control.getAttribute('aria-labelledby') ?? '').split(/\s+/).filter(Boolean);
  return [
    ...[...(control.labels ?? [])].map(ownText),
    ...byId.map((id) => root.getElementById(id)).flatMap((element) => (element ? [ownText(element)] : [])),
    clean(control.getAttribute('aria-label')),
  ].filter(Boolean);
}

/** The text right before a field that has no label, as in tables and old forms. */
function textBefore(control: Control): string {
  let node: Element | null = control;
  for (let level = 0; level < 3 && node; level += 1) {
    for (let sibling = node.previousSibling; sibling; sibling = sibling.previousSibling) {
      if (sibling instanceof Element) {
        if (sibling.matches('input, select, textarea') || sibling.querySelector('input, select, textarea')) return '';
        const text = ownText(sibling);
        if (text) return text;
      } else if (clean(sibling.textContent)) {
        return clean(sibling.textContent);
      }
    }
    node = node.parentElement;
    if (node instanceof HTMLFormElement) return '';
  }
  return '';
}

function describe({ control, radios }: Field): FieldText {
  let visible: string[];
  if (radios) {
    const group = control.closest('fieldset, [role="radiogroup"]');
    const legend = group?.querySelector('legend');
    visible = [clean(group?.getAttribute('aria-label')), legend ? ownText(legend) : ''].filter(Boolean);
  } else {
    visible = labelTexts(control);
    const placeholder = clean(control.getAttribute('placeholder'));
    if (placeholder) visible.push(placeholder);
    if (visible.length === 0) visible = [textBefore(control)].filter(Boolean);
  }
  return {
    visible,
    internal: [control.name, control.id].filter(Boolean),
    autocomplete: control.getAttribute('autocomplete') ?? '',
    inputType: control.type,
  };
}

/** Magento shops write the date order only for their own scripts: {"dateFormat":"dd\/MM\/y"}. */
function scriptedDateFormat(control: Control): string {
  return /"dateFormat":"([^"]+)"/.exec(control.getAttribute('data-validate') ?? '')?.[1] ?? '';
}

/** Headings of the sections around a field, nearest first. */
function sectionTexts(control: Control): string[] {
  const texts: string[] = [];
  for (let node = control.parentElement; node && node !== document.body; node = node.parentElement) {
    const headings = [...node.querySelectorAll('legend, h1, h2, h3, h4, h5, h6')].filter(
      (heading) => heading.compareDocumentPosition(control) & Node.DOCUMENT_POSITION_FOLLOWING,
    );
    const nearest = headings.at(-1);
    if (nearest) texts.push(clean(nearest.textContent));
    const label = clean(node.getAttribute('aria-label'));
    if (label) texts.push(label);
    if (node instanceof HTMLFormElement) break;
  }
  return texts;
}

function fieldIsVisible({ control, radios }: Field): boolean {
  // Styled radio buttons hide the real one and show its label.
  if (radios) return radios.some((radio) => isVisible(radio) || [...(radio.labels ?? [])].some(isVisible));
  return isVisible(control);
}

/** A select counts as empty while it shows its first, valueless option. */
function isEmpty({ control, radios }: Field): boolean {
  if (radios) return !radios.some((radio) => radio.checked);
  if (control instanceof HTMLSelectElement) {
    const option = control.selectedOptions[0];
    if (!option || !option.value || option.disabled) return true;
    return control.selectedIndex === 0 && /^\W*(selecciona|seleccione|elige|elija|escoge|select|choose|pick)\b|^\W*$/i.test(option.text);
  }
  return control.value.trim() === '';
}

function isLocked({ control }: Field): boolean {
  return control.matches(':disabled') || (!(control instanceof HTMLSelectElement) && control.readOnly);
}

function optionsOf({ control, radios }: Field): FieldReport['options'] {
  if (radios) return radios.map((radio) => ({ text: labelTexts(radio)[0] ?? clean(radio.nextSibling?.textContent), value: radio.value }));
  if (control instanceof HTMLSelectElement) return [...control.options].map(({ text, value }) => ({ text, value }));
  return null;
}

let fields: Field[] = [];
/** Fields this extension wrote in, so they are not shown as left alone afterwards. */
const written = new WeakSet<Control>();
/** Fields that stayed empty after writing in them: the page does not accept the value. */
let refused = new WeakSet<Control>();
/** How to empty again each field filled since the popup opened, oldest first. */
let undoSteps: Array<() => void> = [];
const marked = new Map<HTMLElement, Array<{ name: string; value: string; priority: string }>>();

function mark(field: Field, willFill: boolean) {
  const target = field.radios ? (field.control.closest<HTMLElement>('fieldset, [role="radiogroup"]') ?? field.control) : field.control;
  const look: Record<string, string> = {
    outline: `3px solid ${willFill ? GREEN : YELLOW}`,
    'outline-offset': '1px',
    // An inner shadow this big paints the whole field without touching its background.
    'box-shadow': `inset 0 0 0 100vmax ${willFill ? GREEN_TINT : GREY_TINT}`,
  };
  unmark(target);
  const before = Object.keys(look).map((name) => ({
    name,
    value: target.style.getPropertyValue(name),
    priority: target.style.getPropertyPriority(name),
  }));
  marked.set(target, before);
  for (const [name, value] of Object.entries(look)) target.style.setProperty(name, value, 'important');
}

function unmark(element: HTMLElement) {
  for (const { name, value, priority } of marked.get(element) ?? []) element.style.setProperty(name, value, priority);
  if (marked.delete(element) && !element.getAttribute('style')) element.removeAttribute('style');
}

/** How a value will look once written: the text of an option, or a date as the browser writes it. */
function previewOf(value: FillValue): Preview | null {
  const field = fields[value.id];
  if (!field) return null;
  const { control, radios } = field;
  const stillEmpty = () => isEmpty(field);
  if ('option' in value) {
    const radio = radios?.[value.option];
    if (radio) return { target: [...(radio.labels ?? [])].find(isVisible) ?? radio, text: null, stillEmpty };
    return control instanceof HTMLSelectElement ? { target: control, text: control.options[value.option]?.text ?? '', stillEmpty } : null;
  }
  const isDate = control.type === 'date' && /^\d{4}-\d{2}-\d{2}$/.test(value.text);
  const text = isDate
    ? new Date(`${value.text}T00:00`).toLocaleDateString(undefined, { day: '2-digit', month: '2-digit', year: 'numeric' })
    : value.text;
  return { target: control, text, stillEmpty };
}

function clear() {
  hidePreviews();
  for (const element of [...marked.keys()]) unmark(element);
}

function statusOf(field: Field): FieldReport['status'] {
  if (isEmpty(field)) return isLocked(field) || refused.has(field.control) ? 'busy' : 'empty';
  return written.has(field.control) ? 'filled' : 'busy';
}

function scan(): ScanReport {
  clear();
  const all = findFields();
  fields = all.filter(fieldIsVisible);

  const texts = new Map(fields.map((field) => [field, describe(field)]));
  const forms = Map.groupBy(fields, (field) => field.control.form);
  const reports = new Map<Field, Pick<FieldReport, 'kind' | 'scope'>>();
  for (const group of forms.values()) {
    const kinds = classifyForm(group.map((field) => texts.get(field)!));
    const hasTaxFields = kinds.some((kind) => kind === 'rfc' || kind === 'legalName' || kind === 'taxRegime' || kind === 'cfdiUse');
    group.forEach((field, index) => {
      const kind = kinds[index] ?? null;
      const { visible, internal } = texts.get(field)!;
      const scope = kind && isAddressKind(kind) ? addressScope([...visible, ...internal], sectionTexts(field.control), hasTaxFields) : 'home';
      reports.set(field, { kind, scope });
    });
  }

  return {
    language: document.documentElement.lang.toLowerCase().startsWith('en') ? 'en' : 'es',
    fields: fields.map((field, id) => ({
      id,
      label: (texts.get(field)!.visible[0] ?? '').replace(/[\s*:]+$/, '').slice(0, 40),
      internal: [...new Set(texts.get(field)!.internal)],
      autocomplete: texts.get(field)!.autocomplete,
      ...reports.get(field)!,
      hint: [field.control.getAttribute('placeholder') ?? '', ...labelTexts(field.control), scriptedDateFormat(field.control)].join(' '),
      options: optionsOf(field),
      maxLength: field.control instanceof HTMLSelectElement ? -1 : field.control.maxLength,
      inputType: field.control.type,
      status: statusOf(field),
    })),
    hidden: all.length - fields.length,
    blockedFrames: [...document.querySelectorAll('iframe')].filter((frame) => !frame.contentDocument && !CAPTCHA.test(frame.src) && isVisible(frame)).length,
  };
}

function write(field: Field, value: FillValue): boolean {
  const { control, radios } = field;
  if ('option' in value) {
    if (radios) {
      radios[value.option]?.click();
      return radios[value.option]?.checked ?? false;
    }
    if (!(control instanceof HTMLSelectElement)) return false;
    control.selectedIndex = value.option;
  } else {
    control.value = value.text;
  }
  announce(control);
  return control.value !== '';
}

/** Tells the page that a field changed, as if someone had typed in it. */
function announce(control: Control) {
  control.dispatchEvent(new Event('input', { bubbles: true, composed: true }));
  control.dispatchEvent(new Event('change', { bubbles: true }));
  control.dispatchEvent(new FocusEvent('blur'));
}

/** Remembers an empty field as it is now, to leave it the same way later. */
function undoStep({ control, radios }: Field): () => void {
  const { value } = control;
  const index = control instanceof HTMLSelectElement ? control.selectedIndex : -1;
  return () => {
    const changed = radios?.find((radio) => radio.checked) ?? control;
    if (radios) for (const radio of radios) radio.checked = false;
    else if (control instanceof HTMLSelectElement) control.selectedIndex = index;
    else control.value = value;
    written.delete(control);
    announce(changed);
  };
}

function undo() {
  // Backwards: a list that depends on another one was filled after it.
  for (const step of undoSteps.reverse()) step();
  undoSteps = [];
  refused = new WeakSet();
}

function fill(values: FillValue[]): FillReport {
  const filled: number[] = [];
  for (const value of values) {
    const field = fields[value.id];
    // The page may have changed since the scan, or because of the previous field: look again.
    if (!field?.control.isConnected || !isEmpty(field) || isLocked(field) || !fieldIsVisible(field)) continue;
    const step = undoStep(field);
    if (!write(field, value)) {
      refused.add(field.control);
      continue;
    }
    written.add(field.control);
    undoSteps.push(step);
    filled.push(value.id);
  }
  return { filled };
}

function answer(request: PageRequest): ScanReport | FillReport | true {
  switch (request.type) {
    case 'scan':
      return scan();
    case 'mark': {
      const ready = new Set(request.values.map(({ id }) => id));
      const previews = request.values.map(previewOf).filter((preview) => preview !== null);
      fields.forEach((field, id) => mark(field, ready.has(id) || statusOf(field) === 'filled'));
      showPreviews(previews, GREEN_TINT);
      return true;
    }
    case 'fill':
      return fill(request.values);
    case 'undo':
      undo();
      return true;
    case 'clear':
      clear();
      return true;
  }
}

declare global {
  var formFillerReady: boolean | undefined;
}

export default defineUnlistedScript(() => {
  // The popup injects this file every time it opens; listen only once.
  if (globalThis.formFillerReady) return;
  globalThis.formFillerReady = true;
  browser.runtime.onMessage.addListener((request: PageRequest, _sender, reply) => {
    reply(answer(request));
  });
  // Closing the popup cuts this connection: the marks go away, and there is nothing left to undo.
  browser.runtime.onConnect.addListener((port) =>
    port.onDisconnect.addListener(() => {
      clear();
      undoSteps = [];
      refused = new WeakSet();
    }),
  );
});
