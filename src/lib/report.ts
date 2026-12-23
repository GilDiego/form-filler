import type { FieldReport } from './messages';
import type { Profile } from './profile';
import { valueFor } from './values';

export interface ReportPage {
  /** Only the site: the rest of an address can carry personal data. */
  site: string;
  version: string;
  fields: FieldReport[];
  hidden: number;
  blockedFrames: number;
  /** The ones that Fill will write in. */
  ready: ReadonlySet<FieldReport>;
}

const quoted = (text: string) => `"${text}"`;

function outcome(field: FieldReport, ready: ReadonlySet<FieldReport>, profile: Profile | undefined): string {
  const { kind, scope, status, options, maxLength } = field;
  if (status === 'filled') return `filled as ${kind}`;
  if (ready.has(field)) return `will fill as ${kind}`;
  if (kind === null) return 'not recognized';
  if (status === 'preset') return `${kind}: left as the page has it`;
  if (status === 'busy') return `${kind}: has something already, is locked or refused the value`;
  if (scope === 'unclear') return `${kind}: home or tax address not chosen`;
  if (!profile || !valueFor(kind, profile, scope)) return `${kind}: not in the profile`;
  if (field.list) return `${kind}: its list was not opened`;
  if (options) return `${kind}: no option matches (${options.length} options)`;
  return `${kind}: the value does not fit${maxLength > 0 ? ` (maxlength ${maxLength})` : ''}`;
}

/** What happened with each field, to say what failed. Has the page's names, never a value of the profile. */
export function buildReport(page: ReportPage, profile: Profile | undefined): string {
  const lines = page.fields.map((field) => {
    const names = [quoted(field.label), ...field.internal.map(quoted), field.inputType, field.autocomplete && `autocomplete=${field.autocomplete}`];
    return `- ${names.filter(Boolean).join(' · ')} → ${outcome(field, page.ready, profile)}`;
  });
  return [
    `Form Filler ${page.version} · ${page.site}`,
    `Visible: ${page.fields.length} · hidden: ${page.hidden} · frames not checked: ${page.blockedFrames}`,
    '',
    ...lines,
  ].join('\n');
}
