import { expect, test } from 'vitest';
import type { FieldReport } from '../src/lib/messages';
import { planFill } from '../src/lib/plan';
import { exportProfiles, mergeProfiles, parseProfiles, type Profile } from '../src/lib/profile';
import { dateOrder, matchOption, valueFor } from '../src/lib/values';

const ana: Profile = {
  id: '1',
  name: 'Personal',
  data: { givenName: 'Ana María', paternalSurname: 'López', maternalSurname: 'Ruiz', sex: 'Femenino', phoneCode: '+52', phone: '9990000000' },
  home: { street: 'Calle 1', state: 'Yucatán', postalCode: '97000' },
  fiscal: { street: 'Calle 2', state: 'Ciudad de México', postalCode: '06000' },
};
const options = (...texts: string[]) => texts.map((text, index) => ({ text, value: String(index) }));
const report = (more: Partial<FieldReport>): FieldReport => ({
  id: 0, kind: 'postalCode', scope: 'home', hint: '', options: null, maxLength: -1, inputType: 'text', status: 'empty', ...more,
});

test('names are built from their parts', () => {
  expect(valueFor('fullName', ana, 'home')).toBe('Ana María López Ruiz');
  expect(valueFor('surnames', ana, 'home')).toBe('López Ruiz');
  expect(valueFor('firstGivenName', ana, 'home')).toBe('Ana');
  expect(valueFor('otherGivenNames', ana, 'home')).toBe('María');
  expect(valueFor('phoneFull', ana, 'home')).toBe('+529990000000');
});

test('lists match by meaning, never by guessing', () => {
  expect(matchOption(options('Selecciona', 'CDMX', 'Yucatán'), 'Ciudad de México', 'state')).toBe(1);
  expect(matchOption(options('Selecciona', 'Hombre', 'Mujer'), 'Femenino', 'sex')).toBe(2);
  expect(matchOption(options('M', 'F'), 'Masculino', 'sex')).toBe(-1);
  expect(matchOption(options('601 - General', '612 - Personas físicas'), '612', 'taxRegime')).toBe(1);
  expect(matchOption(options('Mes', 'Enero', 'Febrero'), '02', 'birthMonth')).toBe(2);
  expect(matchOption(options('Selecciona', 'Jalisco'), 'Yucatán', 'state')).toBe(-1);
});

test('México the state and Mexico City are not confused', () => {
  expect(matchOption(options('Ciudad de México', 'México'), 'Estado de México', 'state')).toBe(1);
  expect(matchOption(options('México', 'Ciudad de México'), 'Ciudad de México', 'state')).toBe(1);
});

test('date hints', () => {
  expect(dateOrder('dd/mm/aaaa')).toBe('dmy');
  expect(dateOrder('MM/DD/YYYY')).toBe('mdy');
  expect(dateOrder('aaaa-mm-dd')).toBe('ymd');
  expect(dateOrder('')).toBe('dmy');
});

test('an unclear address waits for an answer', () => {
  const fields = [report({ scope: 'unclear' })];
  expect(planFill(fields, ana, null)).toEqual({ ready: [], unclear: 1 });
  expect(planFill(fields, ana, 'fiscal').ready[0]?.value).toEqual({ id: 0, text: '06000' });
});

test('busy, unknown or too short fields are skipped', () => {
  const fields = [report({ status: 'busy' }), report({ kind: null }), report({ maxLength: 3 })];
  expect(planFill(fields, ana, null).ready).toEqual([]);
});

test('an export comes back the same', () => expect(parseProfiles(exportProfiles([ana]))).toEqual([ana]));

test('other files are rejected and unknown keys dropped', () => {
  expect(parseProfiles('nope')).toBeNull();
  expect(parseProfiles('{"profiles":[]}')).toBeNull();
  const extra = { ...ana, data: { ...ana.data, card: '4111', email: 5 } } as unknown as Profile;
  expect(parseProfiles(exportProfiles([extra]))).toEqual([ana]);
});

test('importing updates the same profile and keeps the others', () => {
  const work = { ...ana, id: '2', name: 'Work' };
  const renamed = { ...ana, name: 'Me' };
  expect(mergeProfiles([ana, work], [renamed]).map(({ name }) => name)).toEqual(['Me', 'Work']);
});
