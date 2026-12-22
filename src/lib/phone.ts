import { AsYouType, getCountries, getCountryCallingCode, isSupportedCountry, type CountryCode } from 'libphonenumber-js/min';

export interface PhoneCountry {
  id: CountryCode;
  /** "México (+52)" */
  label: string;
}

export function phoneCountries(language: string): PhoneCountry[] {
  const names = new Intl.DisplayNames(language, { type: 'region' });
  return getCountries()
    .map((id) => ({ id, label: `${names.of(id) ?? id} (${callingCode(id)})` }))
    .sort((a, b) => a.label.localeCompare(b.label, language));
}

/** "MX" → "+52". Empty when the country is missing or unknown. */
export function callingCode(country: string | undefined): string {
  return country && isSupportedCountry(country) ? `+${getCountryCallingCode(country)}` : '';
}

export function phoneDigits(text: string): string {
  return text.replace(/\D/g, '');
}

/** Spaces a national number the way its country writes it. The country decides, not the language. */
export function formatPhone(text: string, country: string): string {
  const digits = phoneDigits(text);
  return isSupportedCountry(country) ? new AsYouType(country).input(digits) : digits;
}

/** The first version saved "+52" as text. "+1" becomes the United States. */
export function countryFromCode(code: string): CountryCode | undefined {
  const digits = phoneDigits(code);
  if (digits === '1') return 'US';
  return getCountries().find((id) => getCountryCallingCode(id) === digits);
}
