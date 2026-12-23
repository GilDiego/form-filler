import { getCountries, isSupportedCountry } from 'libphonenumber-js/min';
import { normalize } from './text';

const names = { es: new Intl.DisplayNames('es', { type: 'region' }), en: new Intl.DisplayNames('en', { type: 'region' }) };

export type PageLanguage = keyof typeof names;

export function countryList(language: string): Array<{ id: string; name: string }> {
  const local = new Intl.DisplayNames(language, { type: 'region' });
  return getCountries()
    .map((id) => ({ id, name: local.of(id) ?? id }))
    .sort((a, b) => a.name.localeCompare(b.name, language));
}

const COMMON = ['MX', 'US', 'CA', 'AR', 'CL', 'CO'];

/** Countries to show first: the one of the browser, then the usual ones. */
export function commonCountries(languages: readonly string[]): string[] {
  const own = languages.map((language) => new Intl.Locale(language).region).find((region) => region && isSupportedCountry(region));
  return [...new Set([...(own ? [own] : []), ...COMMON])];
}

/** "MX" → "México" or "Mexico". A country typed by hand stays as it is. */
export function countryName(country: string, language: PageLanguage): string {
  return isSupportedCountry(country) ? (names[language].of(country) ?? country) : country;
}

/** "México", "mexico" or "MX" → "MX". Other texts stay as they are. */
export function countryId(text: string): string {
  const wanted = normalize(text);
  return (
    getCountries().find((id) => [id, names.es.of(id) ?? id, names.en.of(id) ?? id].some((name) => normalize(name) === wanted)) ?? text
  );
}

/**
 * Index of the option for a country, or -1. With a `code` ("+52") the options are phone codes,
 * which often read "Mexico (+52)".
 */
export function matchCountry(options: Array<{ text: string; value: string }>, country: string, code?: string): number {
  if (!isSupportedCountry(country)) return -1;
  const wanted = [names.es.of(country), names.en.of(country)].map((name) => normalize(name ?? country));
  const digits = code?.replace(/\D/g, '');
  return options.findIndex(({ text, value }) => {
    if (value.toUpperCase() === country) return true;
    const shown = normalize(text);
    if (wanted.includes(shown)) return true;
    return digits !== undefined && wanted.some((name) => shown.startsWith(`${name} `)) && shown.split(' ').includes(digits);
  });
}
