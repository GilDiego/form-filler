import type { Kind, Scope } from './classify';

/** What the page tells the popup about each field. Never includes what is typed in it. */
export interface FieldReport {
  id: number;
  kind: Kind | null;
  scope: Scope;
  hint: string;
  options: Array<{ text: string; value: string }> | null;
  maxLength: number;
  inputType: string;
  /** 'busy': it already has something, or the page does not let anyone edit it. */
  status: 'empty' | 'busy';
}

export interface ScanReport {
  fields: FieldReport[];
  hidden: number;
  /** Frames from another site, which the extension is not allowed to read. */
  blockedFrames: number;
}

/** Only the values of the fields to fill travel to the page, never the profile. */
export type FillValue = { id: number; text: string } | { id: number; option: number };

export type PageRequest =
  | { type: 'scan' }
  | { type: 'mark'; ready: number[] }
  | { type: 'fill'; values: FillValue[] }
  | { type: 'clear' };

export interface FillReport {
  filled: number[];
}
