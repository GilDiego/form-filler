import type { Kind, Scope } from './classify';
import type { PageLanguage } from './country';

/** What the page tells the popup about each field. Never includes what is typed in it. */
export interface FieldReport {
  id: number;
  /** How the page calls it, to name the fields that are left alone. */
  label: string;
  /** Its name and id in the code of the page, only for the report. */
  internal: string[];
  autocomplete: string;
  kind: Kind | null;
  scope: Scope;
  hint: string;
  options: Array<{ text: string; value: string }> | null;
  /** A list drawn by the page: its options are only known once it is open. */
  list: boolean;
  /** Fields of the same form share a number. */
  form: number;
  /** Only for a 'preset' field: the option it shows. */
  current: { text: string; value: string } | null;
  maxLength: number;
  inputType: string;
  /** 'filled': by this extension, since the page was opened. 'busy': it already has something, or the page does not let it be filled. 'preset': a country that may be only the default of the page. */
  status: 'empty' | 'busy' | 'filled' | 'preset';
}

export interface ScanReport {
  /** Of the page: decides between "México" and "Mexico". */
  language: PageLanguage;
  fields: FieldReport[];
  hidden: number;
  /** Frames from another site, which the extension is not allowed to read. */
  blockedFrames: number;
}

/** Only the values of the fields to fill travel to the page, never the profile. */
export type FillValue = ({ id: number; text: string } | { id: number; option: number } | ListValue) & {
  /** The field has a default of the page, to be changed. */
  replace?: true;
};
/** `list` is what will be looked for in a list drawn by the page, as it is shown before opening it. */
export type ListValue = { id: number; list: string };

export type PageRequest =
  | { type: 'scan' }
  /** Carries the values too, to show them over the fields before writing anything. */
  | { type: 'mark'; values: FillValue[] }
  | { type: 'fill'; values: FillValue[] }
  /** Opens a list drawn by the page and answers with its options. */
  | { type: 'open'; id: number; replace: boolean }
  /** Picks one of the options just read, or closes the list with -1. */
  | { type: 'choose'; option: number }
  | { type: 'settle' }
  /** Empties again what was filled since the popup opened. */
  | { type: 'undo' }
  | { type: 'clear' };

/** What the page answers to each request. */
export interface PageReplies {
  scan: ScanReport;
  mark: true;
  fill: FillReport;
  open: ListReport;
  choose: FillReport;
  settle: true;
  undo: true;
  clear: true;
}

/** A failure is answered too: without an answer, the popup would wait forever. */
export type PageAnswer<T extends PageRequest['type']> = { ok: true; value: PageReplies[T] } | { ok: false; message: string };

export interface ListReport {
  options: Array<{ text: string; value: string }>;
}

export interface FillReport {
  filled: number[];
}
