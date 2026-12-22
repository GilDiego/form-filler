import type { Kind } from './classify';
import type { FieldReport, FillValue } from './messages';
import { countryNames } from './phone';
import type { Profile } from './profile';
import { normalize } from './text';
import { matchOption, valueFor, writtenDate, type Option } from './values';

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
export function planFill(fields: FieldReport[], profile: Profile, unclearAs: 'home' | 'fiscal' | null): Plan {
  const plan: Plan = { ready: [], unclear: 0 };
  for (const field of fields) {
    if (field.kind === null || field.status !== 'empty') continue;
    let scope = field.scope;
    if (scope === 'unclear') {
      plan.unclear += 1;
      if (unclearAs === null) continue;
      scope = unclearAs;
    }
    const value = fieldValue(field, field.kind, valueFor(field.kind, profile, scope), profile);
    if (value) plan.ready.push({ kind: field.kind, value });
  }
  return plan;
}

function fieldValue(field: FieldReport, kind: Kind, text: string, profile: Profile): FillValue | null {
  if (!text) return null;
  const { id } = field;
  if (field.options) {
    const option = kind === 'phoneCode' ? matchPhoneCode(field.options, text, profile) : matchOption(field.options, text, kind);
    return option === -1 ? null : { id, option };
  }
  // Without a list there is no way to know the word, or the language, the page expects.
  if (kind === 'gender') return null;
  const written = kind === 'birthDate' && field.inputType !== 'date' ? writtenDate(text, field.hint) : text;
  // A cut value would be a wrong one.
  if (!written || (field.maxLength > 0 && written.length > field.maxLength)) return null;
  return { id, text: written };
}

/** The country goes first, because "+1" alone could be the United States or Canada. */
function matchPhoneCode(options: Option[], code: string, { data }: Profile): number {
  const country = data.phoneCountry ?? '';
  const names = countryNames(country).map(normalize);
  const byCountry = options.findIndex(
    ({ text, value }) => value.toUpperCase() === country || names.some((name) => normalize(text).startsWith(name)),
  );
  return byCountry === -1 ? matchOption(options, code, 'phoneCode') : byCountry;
}
