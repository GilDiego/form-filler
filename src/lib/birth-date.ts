export type DateOrder = 'dmy' | 'mdy' | 'ymd';

/** Writes a saved date ("1990-04-15") in the order the page asks for, or '' if a part is missing. */
export function formatBirthDate(isoDate: string, order: DateOrder): string {
  const [year, month, day] = isoDate.split('-');
  if (!year || !month || !day) return '';
  if (order === 'ymd') return `${year}-${month}-${day}`;
  return order === 'mdy' ? `${month}/${day}/${year}` : `${day}/${month}/${year}`;
}
