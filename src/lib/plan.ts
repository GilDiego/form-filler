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
    if (field.kind === null || field.status !== 'empty') continue;
    let scope = field.scope;
    if (scope === 'unclear') {
      plan.unclear += 1;
      if (unclearAs === null) continue;
      scope = unclearAs;
    }
    const value = fieldValue(field, field.kind, valueFor(field.kind, profile, scope), profile, language);
    if (value) plan.ready.push({ kind: field.kind, value });
  }
  return plan;
}

function fieldValue(field: FieldReport, kind: Kind, text: string, profile: Profile, language: PageLanguage): FillValue | null {
  if (!text) return null;
  const { id } = field;
  if (field.options) {
    // The country goes first, because "+1" alone could be the United States or Canada.
    let option = -1;
    if (kind === 'phoneCode') option = matchCountry(field.options, profile.data.phoneCountry ?? '', text);
    if (kind === 'country') option = matchCountry(field.options, text);
    if (option === -1) option = matchOption(field.options, kind === 'country' ? countryName(text, 'es') : text, kind);
    return option === -1 ? null : { id, option };
  }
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
