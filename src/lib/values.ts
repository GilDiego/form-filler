import { formatBirthDate, type DateOrder } from './birth-date';
import { buildStreetLine } from './street-line';
import { isAddressKind, type Kind } from './classify';
import { callingCode } from './phone';
import { stateAbbreviation } from './places';
import type { Profile } from './profile';
import { normalize } from './text';

const join = (...parts: Array<string | undefined>) => parts.filter(Boolean).join(' ');

/** The text for a field, or '' when the profile does not have it. */
export function valueFor(kind: Kind, profile: Profile, scope: 'home' | 'fiscal'): string {
  if (isAddressKind(kind)) {
    const address = profile[scope];
    const interior = address.interior ? `Int. ${address.interior}` : '';
    switch (kind) {
      case 'streetLine':
        return buildStreetLine(address);
      case 'addressLine1':
        return buildStreetLine({ ...address, interior: undefined });
      case 'addressLine2':
        return [interior, address.neighborhood].filter(Boolean).join(', ');
      case 'interiorLine':
        return interior;
      default:
        return address[kind] ?? '';
    }
  }
  const { data } = profile;
  const surnames = join(data.paternalSurname, data.maternalSurname);
  const givenNames = join(data.givenName, data.middleName);
  const [year, month, day] = data.birthDate?.split('-') ?? [];
  switch (kind) {
    case 'fullName':
      return join(givenNames, surnames);
    case 'givenName':
      return givenNames;
    case 'surnames':
      return surnames;
    case 'firstGivenName':
      return data.givenName ?? '';
    case 'phoneCode':
      return callingCode(data.phoneCountry);
    case 'gender':
      return data.gender === 'male' || data.gender === 'female' ? data.gender : '';
    case 'legalName':
      return data.legalName ?? join(givenNames, surnames);
    case 'birthDay':
      return day ?? '';
    case 'birthMonth':
      return month ?? '';
    case 'birthYear':
      return year ?? '';
    default:
      return data[kind] ?? '';
  }
}

/** Reads the order from a hint like "MM/DD/YYYY" or "dd/mm/aaaa". Day first when there is none. */
export function dateOrder(hint: string): DateOrder {
  if (/m{1,2}\W+d{1,2}\W+[ya]{1,4}/i.test(hint)) return 'mdy';
  if (/\b[ya]{1,4}\W+m{1,2}\W+d{1,2}/i.test(hint)) return 'ymd';
  return 'dmy';
}

export function writtenDate(isoDate: string, hint: string): string {
  return formatBirthDate(isoDate, dateOrder(hint));
}

const MEXICO = ['mexico', 'mx', 'mex', 'estados unidos mexicanos'];
const UNITED_STATES = [
  'united states', 'united states of america', 'usa', 'us', 'u s', 'u s a',
  'estados unidos', 'estados unidos de america', 'eua', 'ee uu', 'eeuu',
];
/** Lists of nationalities may show the nationality or the country. */
const NATIONALITIES: ReadonlyArray<readonly string[]> = [
  ['mexicana', 'mexicano', 'mexicano a', 'mexicana o', 'mexican', ...MEXICO],
  ['american', 'americana', 'americano', 'americano a', 'americana o', 'estadounidense', 'norteamericana', 'norteamericano', ...UNITED_STATES],
];

const SAME: ReadonlyArray<readonly string[]> = [
  ['ciudad de mexico', 'cdmx', 'distrito federal', 'd f', 'df'],
  ['estado de mexico', 'edomex', 'edo de mexico', 'edo mex'],
  ['male', 'masculino', 'hombre', 'man'],
  ['female', 'femenino', 'mujer', 'woman'],
  MEXICO,
  UNITED_STATES,
  ['coahuila', 'coahuila de zaragoza'],
  ['michoacan', 'michoacan de ocampo'],
  ['veracruz', 'veracruz de ignacio de la llave'],
];
const MONTHS: ReadonlyArray<readonly string[]> = [
  ['enero', 'january', 'ene', 'jan'],
  ['febrero', 'february', 'feb'],
  ['marzo', 'march', 'mar'],
  ['abril', 'april', 'abr', 'apr'],
  ['mayo', 'may'],
  ['junio', 'june', 'jun'],
  ['julio', 'july', 'jul'],
  ['agosto', 'august', 'ago', 'aug'],
  ['septiembre', 'september', 'sep', 'sept'],
  ['octubre', 'october', 'oct'],
  ['noviembre', 'november', 'nov'],
  ['diciembre', 'december', 'dic', 'dec'],
];

export interface Option {
  text: string;
  value: string;
}

/** Index of the option that means the same as `wanted`, or -1. Never guesses. */
export function matchOption(options: Option[], wanted: string, kind: Kind): number {
  const target = normalize(wanted);
  if (!target) return -1;
  const texts = options.map((option) => normalize(option.text));
  const values = options.map((option) => normalize(option.value));

  const groups = kind === 'nationality' ? NATIONALITIES : SAME;
  const accepted = new Set([target, ...(groups.find((group) => group.includes(target)) ?? [])]);
  // The State of Mexico is often listed as just "México".
  if (kind === 'state' && target === 'estado de mexico') accepted.add('mexico');
  const abbreviation = kind === 'state' ? stateAbbreviation(wanted) : undefined;
  if (abbreviation) accepted.add(normalize(abbreviation));
  if (kind === 'birthMonth') for (const name of MONTHS[Number(target) - 1] ?? []) accepted.add(name);

  const sameNumber = (text: string) => /^\d+$/.test(text) && /^\d+$/.test(target) && Number(text) === Number(target);
  // SAT codes come first: "612 - Personas físicas…", "G03 Gastos en general".
  const code = kind === 'taxRegime' || kind === 'cfdiUse' || kind === 'phoneCode' ? target.split(' ')[0] : undefined;
  const matches = (text: string) =>
    accepted.has(text) || sameNumber(text) || (code !== undefined && text.split(' ').includes(code));

  const byText = texts.findIndex(matches);
  if (byText !== -1) return byText;
  // "M" can be "Masculino" or "Mujer": a gender is only matched by its readable text.
  if (kind === 'gender') return -1;
  // Month values may start at 0, so only their names or visible numbers count.
  if (kind === 'birthMonth') return -1;
  return values.findIndex(matches);
}
