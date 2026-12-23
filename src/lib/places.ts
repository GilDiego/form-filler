import canada from '../data/canada/index.json';
import mexico from '../data/mexico/index.json';
import unitedStates from '../data/united-states/index.json';
import type { Address, AddressPart } from './profile';
import { normalize } from './text';

/** City or municipality → postal code → neighborhoods, which only Mexico has. */
export type Places = Record<string, Record<string, string[]>>;

export interface Neighborhood {
  name: string;
  postalCode: string;
}

interface State {
  id: string;
  name: string;
  /** How its postal codes start. Two states can share one. */
  prefixes: string[];
}

interface Country {
  folder: string;
  states: State[];
  /** A complete postal code. */
  code: RegExp;
}

const COUNTRIES: Partial<Record<string, Country>> = {
  MX: { folder: 'mexico', states: mexico, code: /^\d{5}$/ },
  US: { folder: 'united-states', states: unitedStates, code: /^\d{5}(-\d{4})?$/ },
  CA: { folder: 'canada', states: canada, code: /^[a-z]\d[a-z] ?\d[a-z]\d$/i },
};

const files = import.meta.glob<Places | Record<string, string[]>>(['../data/*/*.json', '!../data/*/index.json'], { import: 'default' });

/** Empty for a country without lists. */
export function stateNames(country: string | undefined): string[] {
  return COUNTRIES[country ?? '']?.states.map(({ name }) => name) ?? [];
}

/** Uses the name of the list: "yucatan" becomes "Yucatán", and "TX", "Texas". */
export function stateName(country: string | undefined, text: string | undefined): string | undefined {
  const known = sameName(stateNames(country), text);
  // The ids of Mexico are numbers of GeoNames, not abbreviations.
  if (known || !text || country === 'MX') return known;
  return COUNTRIES[country ?? '']?.states.find(({ id }) => id === text.trim().toUpperCase())?.name;
}

/** "Texas" → "TX". Only for the United States and Canada. */
export function stateAbbreviation(state: string): string | undefined {
  return [...unitedStates, ...canada].find(({ name }) => normalize(name) === normalize(state))?.id;
}

/** The places of one state. Empty for a state that is not in the list. */
export async function loadPlaces(country: string | undefined, state: string | undefined): Promise<Places> {
  const known = COUNTRIES[country ?? ''];
  const id = known?.states.find(({ name }) => name === state)?.id;
  const places = (await files[`../data/${known?.folder}/${id}.json`]?.()) ?? {};
  return Object.fromEntries(
    Object.entries(places).map(([city, codes]) => [city, Array.isArray(codes) ? Object.fromEntries(codes.map((code) => [code, []])) : codes]),
  );
}

export const isCompleteCode = (country: string | undefined, postalCode: string): boolean =>
  COUNTRIES[country ?? '']?.code.test(postalCode) ?? false;

/** "k1a0b6" → "K1A 0B6", as Canada writes it. */
export const writtenCode = (country: string | undefined, postalCode: string): string =>
  country === 'CA' && isCompleteCode(country, postalCode) ? postalCode.toUpperCase().replace(/^(...) ?/, '$1 ') : postalCode;

/** The part of a postal code that is in the lists: "90210-1234" → "90210", "K1A 0B6" → "K1A". */
function listedCode(country: string | undefined, postalCode: string): string {
  if (country === 'US') return postalCode.slice(0, 5);
  return country === 'CA' ? postalCode.slice(0, 3).toUpperCase() : postalCode;
}

/** The state that has a postal code. When two share it, `current` stays if it is one of them. */
export async function stateOfCode(country: string | undefined, postalCode: string, current?: string): Promise<string | undefined> {
  const code = listedCode(country, postalCode);
  const states = COUNTRIES[country ?? '']?.states.filter(({ prefixes }) => prefixes.some((prefix) => code.startsWith(prefix))) ?? [];
  const found: string[] = [];
  for (const { name } of states) {
    if (Object.values(await loadPlaces(country, name)).some((codes) => codes[code])) found.push(name);
  }
  return found.find((name) => name === current) ?? found[0];
}

export function postalCodes(places: Places, city: string | undefined): string[] {
  const cities = city && places[city] ? [places[city]] : Object.values(places);
  return [...new Set(cities.flatMap((codes) => Object.keys(codes)))].sort();
}

/** Neighborhoods of a municipality, only those of the postal code when it is a known one. */
export function neighborhoods(places: Places, { city, postalCode, country }: Address): Neighborhood[] {
  const codes = (city && places[city]) || {};
  const code = listedCode(country, postalCode ?? '');
  const only = codes[code] ? [code] : Object.keys(codes);
  return only
    .flatMap((code) => (codes[code] ?? []).map((name) => ({ name, postalCode: code })))
    .sort((a, b) => a.name.localeCompare(b.name, 'es'));
}

/** Uses the spelling of the list: "merida" becomes "Mérida". */
export function sameName(names: readonly string[], text: string | undefined): string | undefined {
  return text && names.find((name) => normalize(name) === normalize(text));
}

/**
 * What the rest of the address becomes after one part changes: parts that no longer fit are
 * cleared, and the ones with a single possible answer are filled.
 * `places` are those of the state the address ends up in.
 */
export function afterChange(address: Address, changed: AddressPart, places: Places): Address {
  const next = { ...address };
  const code = listedCode(next.country, next.postalCode ?? '');
  const citiesOfCode = Object.keys(places).filter((city) => places[city]?.[code]);

  if (changed === 'country' || changed === 'state') {
    delete next.city;
    delete next.neighborhood;
    delete next.postalCode;
  } else if (changed === 'city') {
    delete next.neighborhood;
    if (!citiesOfCode.includes(next.city ?? '')) delete next.postalCode;
  } else if (changed === 'postalCode' && citiesOfCode.length > 0) {
    if (!citiesOfCode.includes(next.city ?? '')) next.city = citiesOfCode.length === 1 ? citiesOfCode[0] : undefined;
    const names = neighborhoods(places, next).map(({ name }) => name);
    if (names.length > 0 && !names.includes(next.neighborhood ?? '')) next.neighborhood = names.length === 1 ? names[0] : undefined;
  }
  return next;
}
