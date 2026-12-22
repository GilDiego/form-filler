import states from '../data/mexico/index.json';
import type { Address, AddressPart } from './profile';
import { normalize } from './text';

/** Municipality → postal code → neighborhoods. */
export type Places = Record<string, Record<string, string[]>>;

export interface Neighborhood {
  name: string;
  postalCode: string;
}

export const STATE_NAMES: readonly string[] = states.map(({ name }) => name);

const files = import.meta.glob<Places>('../data/mexico/[0-9]*.json', { import: 'default' });

/** The places of one state. Empty for a state that is not in the list. */
export async function loadPlaces(state: string | undefined): Promise<Places> {
  const id = states.find(({ name }) => name === state)?.id;
  return (await files[`../data/mexico/${id}.json`]?.()) ?? {};
}

export function stateOfCode(postalCode: string): string | undefined {
  return states.find(({ prefixes }) => prefixes.includes(postalCode.slice(0, 2)))?.name;
}

export function postalCodes(places: Places, city: string | undefined): string[] {
  const cities = city && places[city] ? [places[city]] : Object.values(places);
  return [...new Set(cities.flatMap((codes) => Object.keys(codes)))].sort();
}

/** Neighborhoods of a municipality, only those of the postal code when it is a known one. */
export function neighborhoods(places: Places, { city, postalCode }: Address): Neighborhood[] {
  const codes = (city && places[city]) || {};
  const only = postalCode && codes[postalCode] ? [postalCode] : Object.keys(codes);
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
  const code = next.postalCode ?? '';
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
    if (!names.includes(next.neighborhood ?? '')) next.neighborhood = names.length === 1 ? names[0] : undefined;
  }
  return next;
}
