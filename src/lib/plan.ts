import type { Kind } from './classify';
import { countryName, matchCountry, type PageLanguage } from './country';
import type { FieldReport, FillValue } from './messages';
import { stateAbbreviation } from './places';
import type { Profile } from './profile';
import { matchOption, valueFor, writtenDate } from './values';

export interface PlannedField {
  kind: Kind;
  value: FillValue;
}

export interface Plan {
  ready: PlannedField[];
  /** Empty address fields that could be either address: the person has to choose. */
  unclear: number;
}

/** Decides what goes in each field. Runs in the popup, so the page never sees the profile. */
export function planFill(
  fields: FieldReport[],
  profile: Profile,
  unclearAs: 'home' | 'fiscal' | null,
  language: PageLanguage = 'es',
): Plan {
  const plan: Plan = { ready: [], unclear: 0 };
  for (const field of fields) {
    if (field.kind === null || (field.status !== 'empty' && field.status !== 'preset')) continue;
    if (field.status === 'preset' && !canReplace(field, field.kind, fields, profile, unclearAs)) continue;
    let scope = field.scope;
    if (scope === 'unclear') {
      plan.unclear += 1;
      if (unclearAs === null) continue;
      scope = unclearAs;
    }
    const value = fieldValue(field, field.kind, valueFor(field.kind, profile, scope), profile, language);
    if (value) plan.ready.push({ kind: field.kind, value: field.status === 'preset' ? { ...value, replace: true } : value });
  }
  return plan;
}

const TYPED_ADDRESS: ReadonlySet<Kind> = new Set<Kind>(['street', 'streetLine', 'addressLine1', 'postalCode', 'city']);

/**
 * Pages often start with their own country chosen. It is changed only along with the data it
 * belongs to: never over an address or a phone that someone typed, nor in a menu of the site.
 */
function canReplace(field: FieldReport, kind: Kind, fields: FieldReport[], profile: Profile, unclearAs: 'home' | 'fiscal' | null): boolean {
  const scopeOf = ({ scope }: FieldReport) => (scope === 'unclear' ? unclearAs : scope);
  const scope = scopeOf(field);
  if (scope === null) return false;
  const together = fields.filter(
    (other) => other.kind !== null && other.form === field.form && (kind === 'phoneCode' ? other.kind === 'phone' : TYPED_ADDRESS.has(other.kind) && scopeOf(other) === scope),
  );
  if (together.some(({ status }) => status === 'busy')) return false;
  if (!together.some((other) => valueFor(other.kind!, profile, scope))) return false;
  const wanted = valueFor(kind, profile, scope);
  return wanted !== '' && field.current !== null && pickOption([field.current], kind, wanted, profile) === -1;
}

/** Index of the option for a value of the profile, or -1. */
export function pickOption(options: Array<{ text: string; value: string }>, kind: Kind, text: string, profile: Profile): number {
  // The country goes first, because "+1" alone could be the United States or Canada.
  let option = -1;
  if (kind === 'phoneCode') option = matchCountry(options, profile.data.phoneCountry ?? '', text);
  if (kind === 'country') option = matchCountry(options, text);
  return option === -1 ? matchOption(options, kind === 'country' ? countryName(text, 'es') : text, kind) : option;
}

/** What a list drawn by the page is expected to show, before knowing its options. */
function listText(kind: Kind, text: string, language: PageLanguage): string {
  if (kind === 'country') return countryName(text, language);
  if (kind === 'gender') return { es: { male: 'Hombre', female: 'Mujer' }, en: { male: 'Male', female: 'Female' } }[language][text as 'male' | 'female'];
  return text;
}

function fieldValue(field: FieldReport, kind: Kind, text: string, profile: Profile, language: PageLanguage): FillValue | null {
  if (!text) return null;
  const { id } = field;
  if (field.options) {
    const option = pickOption(field.options, kind, text, profile);
    return option === -1 ? null : { id, option };
  }
  if (field.list) return { id, list: listText(kind, text, language) };
  // Without a list there is no way to know the word, or the language, the page expects.
  if (kind === 'gender') return null;
  let written = text;
  if (kind === 'birthDate' && field.inputType !== 'date') written = writtenDate(text, field.hint);
  if (kind === 'country') written = countryName(text, language);
  if (field.maxLength > 0 && written.length > field.maxLength) {
    // Short boxes want "TX" for Texas, and "90210" or "K1A0B6" for a postal code.
    if (kind === 'state') written = stateAbbreviation(text) ?? written;
    if (kind === 'postalCode') written = text.replace(/^(\d{5})-\d{4}$/, '$1').replace(' ', '');
  }
  // A cut value would be a wrong one.
  if (!written || (field.maxLength > 0 && written.length > field.maxLength)) return null;
  return { id, text: written };
}
