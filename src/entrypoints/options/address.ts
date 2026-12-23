import { commonCountries, countryList } from '../../lib/country';
import { byId, kindLabel, t } from '../../lib/i18n';
import {
  afterChange,
  isCompleteCode,
  loadPlaces,
  neighborhoods,
  postalCodes,
  sameName,
  stateName,
  stateNames,
  stateOfCode,
  writtenCode,
  type Places,
} from '../../lib/places';
import type { Address, AddressPart } from '../../lib/profile';
import { ListInput, simple, type Choice, type Input } from './inputs';

const same = (name: string): Choice => [name, name];

/**
 * The fields of one address. In Mexico, the United States and Canada the lists narrow each other
 * down; elsewhere they are plain boxes. `address` is always up to date, even while the lists of a state are loading.
 */
export class AddressForm {
  private address: Address = {};
  private places: Places = {};
  private readonly inputs = new Map<AddressPart, Input>();
  private readonly codes = document.createElement('datalist');
  private readonly country = new ListInput(
    kindLabel('country'),
    countryList(browser.i18n.getUILanguage()).map(({ id, name }) => [id, name]),
    commonCountries(navigator.languages),
  );
  private readonly state = new ListInput(kindLabel('state'));
  private readonly city = new ListInput(kindLabel('city'));
  private readonly neighborhood = new ListInput(kindLabel('neighborhood'));
  private readonly postalCode = document.createElement('input');

  constructor(container: string, parts: readonly AddressPart[]) {
    this.codes.id = `${container}-codes`;
    this.postalCode.setAttribute('list', this.codes.id);
    byId(container, HTMLDivElement).append(this.codes);
    for (const part of parts) this.add(container, part);
  }

  get value(): Address {
    return { ...this.address };
  }

  set value(address: Address) {
    this.address = { ...address };
    void this.refresh();
  }

  private create(part: AddressPart): Input {
    switch (part) {
      case 'country':
        return this.country;
      case 'state':
        return this.state;
      case 'city':
        return this.city;
      case 'neighborhood':
        return this.neighborhood;
      case 'postalCode':
        return simple(this.postalCode);
      case 'references': {
        const input = document.createElement('textarea');
        input.rows = 2;
        input.placeholder = t('referencesExample');
        return simple(input);
      }
      default:
        return simple(document.createElement('input'));
    }
  }

  private add(container: string, part: AddressPart) {
    const input = this.create(part);
    this.inputs.set(part, input);
    const label = document.createElement('label');
    label.className = 'field';
    const text = document.createElement('span');
    text.textContent = kindLabel(part);
    label.append(text, ...input.elements);
    byId(container, HTMLDivElement).append(label);
    for (const element of input.elements) {
      // Lists answer to "change"; boxes keep the address up to date on every key.
      element.addEventListener(element instanceof HTMLSelectElement ? 'change' : 'input', () => {
        void this.changed(part, element instanceof HTMLSelectElement);
      });
    }
  }

  private async changed(part: AddressPart, picked: boolean) {
    const previous = this.address[part] ?? '';
    let value = this.inputs.get(part)?.value ?? '';
    // A neighborhood comes with its postal code: "97000|Centro".
    if (part === 'neighborhood' && picked && value.includes('|')) {
      const [code, name] = value.split('|') as [string, string];
      this.address.postalCode = code;
      value = name;
    }
    this.address[part] = value || undefined;
    if (part === 'street' || part === 'exterior' || part === 'interior' || part === 'references') return;

    if (part === 'postalCode') {
      const { country } = this.address;
      if (!isCompleteCode(country, value)) return;
      const state = await stateOfCode(country, value, this.address.state);
      const places = await loadPlaces(country, state);
      // Something else was typed while the list was loading, or nobody knows this code.
      if (this.address.postalCode !== value || this.address.country !== country || !state) return;
      this.address = afterChange({ ...this.address, state, postalCode: writtenCode(country, value) }, part, places);
    } else if (picked) {
      // Choosing the country for the first time keeps what was typed before.
      if (part === 'country' && previous) delete this.address.state;
      if (part !== 'neighborhood' && (part !== 'country' || previous)) this.address = afterChange(this.address, part, this.places);
    } else {
      return;
    }
    // "Other" was picked: leave its empty box open instead of going back to the list.
    const waiting = picked && !value ? part : undefined;
    await this.refresh(waiting);
  }

  private async refresh(waiting?: AddressPart) {
    const shown = this.address;
    const { country } = shown;
    shown.state = stateName(country, shown.state) ?? shown.state;
    const places = await loadPlaces(country, shown.state);
    if (this.address !== shown) return;
    this.places = places;
    const cityNames = Object.keys(places);
    shown.city = sameName(cityNames, shown.city) ?? shown.city;

    const options = neighborhoods(places, shown);
    const known = sameName(options.map(({ name }) => name), shown.neighborhood);
    const pickedOption = options.find(({ name, postalCode }) => name === known && (!shown.postalCode || postalCode === shown.postalCode));
    const oneCode = new Set(options.map(({ postalCode }) => postalCode)).size === 1;

    // Most of Canada's lists only have the first half of each code, so there is nothing whole to suggest.
    const codes = country === 'CA' ? [] : postalCodes(places, shown.city);
    this.codes.replaceChildren(...codes.map((code) => new Option(code, code)));
    for (const [part, input] of this.inputs) {
      if (part === waiting) continue;
      const value = shown[part] ?? '';
      if (part === 'state') this.state.show(stateNames(country).map(same), value);
      else if (part === 'city') this.city.show(cityNames.map(same), value);
      else if (part === 'neighborhood') {
        const choices = options.map(({ name, postalCode }): Choice => [`${postalCode}|${name}`, oneCode ? name : `${name} (${postalCode})`]);
        this.neighborhood.show(choices, pickedOption ? `${pickedOption.postalCode}|${pickedOption.name}` : value);
      } else if (input.value !== value) input.value = value;
    }
  }
}
