import type { Address } from './profile';

/** An address in one line: "Calle 60 123 Int. 4". Without a street there is no line. */
export function buildStreetLine({ street, exterior, interior }: Address): string {
  if (!street) return '';
  return [street, exterior, interior && `Int. ${interior}`].filter(Boolean).join(' ');
}
