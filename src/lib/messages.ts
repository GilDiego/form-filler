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
  maxLength: number;
  inputType: string;
  /** 'filled': by this extension, since the page was opened. 'busy': it already has something, or the page does not let it be filled. */
  status: 'empty' | 'busy' | 'filled';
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
export type FillValue = { id: number; text: string } | { id: number; option: number };

export type PageRequest =
  | { type: 'scan' }
  /** Carries the values too, to show them over the fields before writing anything. */
  | { type: 'mark'; values: FillValue[] }
  | { type: 'fill'; values: FillValue[] }
  /** Empties again what was filled since the popup opened. */
  | { type: 'undo' }
  | { type: 'clear' };

export interface FillReport {
  filled: number[];
}
