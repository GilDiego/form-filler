import { t } from '../../lib/i18n';

/** One piece of data in the form, whatever controls it needs. */
export interface Input {
  elements: HTMLElement[];
  value: string;
}

export type Choice = readonly [value: string, text: string];

/** `common` are values to repeat in a group at the top. */
export function createSelect(choices: readonly Choice[], common: readonly string[] = []): HTMLSelectElement {
  const select = document.createElement('select');
  setChoices(select, choices, common);
  return select;
}

function setChoices(select: HTMLSelectElement, choices: readonly Choice[], common: readonly string[]) {
  const options = (list: readonly Choice[]) => list.map(([value, text]) => new Option(text, value));
  if (common.length === 0) {
    select.replaceChildren(new Option('', ''), ...options(choices));
    return;
  }
  const top = common.flatMap((wanted) => choices.filter(([value]) => value === wanted));
  select.replaceChildren(new Option('', ''), group(t('commonCountries'), options(top)), group(t('allCountries'), options(choices)));
}

function group(label: string, options: HTMLOptionElement[]): HTMLOptGroupElement {
  const element = document.createElement('optgroup');
  element.label = label;
  element.append(...options);
  return element;
}

export function simple(element: HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement): Input {
  return {
    elements: [element],
    get value() {
      return element.value.trim();
    },
    set value(text) {
      element.value = text;
    },
  };
}

const OTHER = '__other';

/** A list plus a box for what is not in it. Without choices it is only the box. */
export class ListInput implements Input {
  readonly list = document.createElement('select');
  readonly box = document.createElement('input');
  readonly elements = [this.list, this.box];
  private choices: readonly Choice[] = [];

  constructor(
    label: string,
    choices: readonly Choice[] = [],
    private readonly common: readonly string[] = [],
  ) {
    this.box.setAttribute('aria-label', label);
    this.list.addEventListener('change', () => {
      this.box.hidden = this.list.value !== OTHER;
      this.box.value = '';
      if (!this.box.hidden) this.box.focus();
    });
    this.show(choices, '');
  }

  show(choices: readonly Choice[], value: string) {
    if (choices !== this.choices) {
      this.choices = choices;
      setChoices(this.list, choices.length ? [...choices, [OTHER, t('other')]] : [], this.common);
    }
    this.value = value;
  }

  get value() {
    return this.choices.length === 0 || this.list.value === OTHER ? this.box.value.trim() : this.list.value;
  }

  set value(value) {
    const inList = this.choices.length > 0 && (!value || this.choices.some(([known]) => known === value));
    this.list.hidden = this.choices.length === 0;
    this.box.hidden = inList;
    this.list.value = inList ? value : OTHER;
    this.box.value = inList ? '' : value;
  }
}
