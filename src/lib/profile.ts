import { countryId } from './country';
import { countryFromCode, phoneDigits } from './phone';

export const ADDRESS_PARTS = [
  'country',
  'postalCode',
  'state',
  'city',
  'neighborhood',
  'street',
  'exterior',
  'interior',
  'references',
] as const;
export type AddressPart = (typeof ADDRESS_PARTS)[number];
export type Address = Partial<Record<AddressPart, string>>;

export const PERSON_KEYS = [
  'givenName',
  'middleName',
  'paternalSurname',
  'maternalSurname',
  'email',
  'phoneCountry',
  'phone',
  'birthDate',
  'gender',
  'nationality',
] as const;
export type PersonKey = (typeof PERSON_KEYS)[number];

export const MEXICO_KEYS = ['curp', 'rfc', 'legalName', 'taxRegime', 'cfdiUse'] as const;
export type MexicoKey = (typeof MEXICO_KEYS)[number];

export type DataKey = PersonKey | MexicoKey;

export interface Profile {
  id: string;
  name: string;
  data: Partial<Record<DataKey, string>>;
  home: Address;
  fiscal: Address;
}

export interface Store {
  profiles: Profile[];
  /** Each Chrome profile has its own storage, so each one keeps its own default. */
  defaultId: string | null;
}

export function newProfile(name: string): Profile {
  return { id: crypto.randomUUID(), name, data: {}, home: {}, fiscal: {} };
}

export function defaultProfile(store: Store): Profile | undefined {
  return store.profiles.find((profile) => profile.id === store.defaultId) ?? store.profiles[0];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Keeps only the known keys that hold text. */
function pickText<K extends string>(value: unknown, keys: readonly K[]): Partial<Record<K, string>> {
  const picked: Partial<Record<K, string>> = {};
  if (!isRecord(value)) return picked;
  for (const key of keys) {
    const text = value[key];
    if (typeof text === 'string' && text.trim()) picked[key] = text.trim();
  }
  return picked;
}

function readAddress(value: unknown): Address {
  const address = pickText(value, ADDRESS_PARTS);
  if (address.country) address.country = countryId(address.country);
  return address;
}

/** Reads saved or imported data, including what the first version saved. Null when it is not a profile. */
export function readProfile(item: unknown): Profile | null {
  if (!isRecord(item) || typeof item.id !== 'string' || !item.id || typeof item.name !== 'string') return null;
  const data: Profile['data'] = pickText(item.data, [...PERSON_KEYS, ...MEXICO_KEYS]);
  const old = pickText(item.data, ['phoneCode', 'sex']);
  if (!data.phoneCountry && old.phoneCode) data.phoneCountry = countryFromCode(old.phoneCode);
  if (!data.gender && old.sex) data.gender = old.sex === 'Femenino' ? 'female' : 'male';
  if (data.phone) data.phone = phoneDigits(data.phone);
  return { id: item.id, name: item.name, data, home: readAddress(item.home), fiscal: readAddress(item.fiscal) };
}

/** Reads what the browser has saved. Whatever is not a profile is left out; with nothing readable, the store is empty. */
export function readStore(saved: unknown): Store {
  const { profiles, defaultId } = isRecord(saved) ? saved : {};
  return {
    profiles: Array.isArray(profiles) ? profiles.map(readProfile).filter((profile) => profile !== null) : [],
    defaultId: typeof defaultId === 'string' ? defaultId : null,
  };
}

const EXPORT_FORMAT = 'form-filler-profiles';

export function exportProfiles(profiles: Profile[]): string {
  return JSON.stringify({ format: EXPORT_FORMAT, version: 1, profiles }, null, 2);
}

/** Reads an exported file. Returns null when it is not one of ours. */
export function parseProfiles(json: string): Profile[] | null {
  let file: unknown;
  try {
    file = JSON.parse(json);
  } catch {
    return null;
  }
  if (!isRecord(file) || file.format !== EXPORT_FORMAT || file.version !== 1) return null;
  if (!Array.isArray(file.profiles)) return null;

  const profiles: Profile[] = [];
  for (const item of file.profiles as unknown[]) {
    const profile = readProfile(item);
    if (!profile) return null;
    profiles.push(profile);
  }
  return profiles;
}

/** Imported profiles replace the ones with the same id; the rest stay. */
export function mergeProfiles(current: Profile[], imported: Profile[]): Profile[] {
  const byId = new Map(current.map((profile) => [profile.id, profile]));
  for (const profile of imported) byId.set(profile.id, profile);
  return [...byId.values()];
}
