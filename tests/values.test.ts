import { describe, expect, test } from 'vitest';
import type { FieldReport } from '../src/lib/messages';
import { planFill } from '../src/lib/plan';
import { exportProfiles, mergeProfiles, parseProfiles, readStore, type Profile } from '../src/lib/profile';
import { formatPhone, phoneCountries } from '../src/lib/phone';
import { dateOrder, matchOption, valueFor } from '../src/lib/values';

const ana: Profile = {
  id: '1',
  name: 'Personal',
  data: { givenName: 'Ana', middleName: 'María', paternalSurname: 'López', maternalSurname: 'Ruiz', gender: 'female', phoneCountry: 'MX', phone: '9990000000' },
  home: { street: 'Calle 1', state: 'Yucatán', postalCode: '97000' },
  fiscal: { street: 'Calle 2', state: 'Ciudad de México', postalCode: '06000' },
};
const options = (...texts: string[]) => texts.map((text, index) => ({ text, value: String(index) }));
const report = (more: Partial<FieldReport>): FieldReport => ({
  id: 0, label: '', internal: [], autocomplete: '', kind: 'postalCode', scope: 'home', hint: '', options: null, list: false, form: 0, current: null, maxLength: -1, inputType: 'text', status: 'empty', ...more,
});

test('names are built from their parts', () => {
  expect(valueFor('fullName', ana, 'home')).toBe('Ana María López Ruiz');
  expect(valueFor('surnames', ana, 'home')).toBe('López Ruiz');
  expect(valueFor('firstGivenName', ana, 'home')).toBe('Ana');
  expect(valueFor('middleName', ana, 'home')).toBe('María');
  expect(valueFor('givenName', ana, 'home')).toBe('Ana María');
  expect(valueFor('phoneCode', ana, 'home')).toBe('+52');
});

test('lists match by meaning, never by guessing', () => {
  expect(matchOption(options('Selecciona', 'CDMX', 'Yucatán'), 'Ciudad de México', 'state')).toBe(1);
  expect(matchOption(options('Selecciona', 'Hombre', 'Mujer'), 'female', 'gender')).toBe(2);
  expect(matchOption(options('M', 'F'), 'male', 'gender')).toBe(-1);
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
  expect(dateOrder('Fecha de nacimiento dd\\/MM\\/y')).toBe('dmy');
  expect(dateOrder('Date of birth M\\/d\\/y')).toBe('mdy');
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

test('typed birth dates and one-line addresses are filled', () => {
  const born = { ...ana, data: { ...ana.data, birthDate: '1990-04-15' }, home: { street: 'Calle 1', exterior: '10', interior: '4' } };
  const fields = [report({ kind: 'birthDate', hint: 'MM/DD/YYYY' }), report({ id: 1, kind: 'streetLine' })];
  expect(planFill(fields, born, null).ready.map(({ value }) => value)).toEqual([{ id: 0, text: '04/15/1990' }, { id: 1, text: 'Calle 1 10 Int. 4' }]);
});

test('an address in two lines repeats nothing', () => {
  const home = { street: 'Calle 1', exterior: '10', interior: '4', neighborhood: 'Centro' };
  const line = (kind: 'addressLine1' | 'addressLine2' | 'interiorLine', more = {}) => valueFor(kind, { ...ana, home: { ...home, ...more } }, 'home');
  expect(line('addressLine1')).toBe('Calle 1 10');
  expect(line('addressLine2')).toBe('Int. 4, Centro');
  expect(line('addressLine2', { interior: undefined })).toBe('Centro');
  expect(line('interiorLine')).toBe('Int. 4');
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

test('what the first version saved is still understood', () => {
  const old = { ...ana, data: { givenName: 'Ana', phoneCode: '+52', phone: '999 000 0000', sex: 'Femenino' } } as unknown as Profile;
  expect(parseProfiles(exportProfiles([old]))?.[0]?.data).toEqual({
    givenName: 'Ana', phoneCountry: 'MX', phone: '9990000000', gender: 'female',
  });
});

test('the country decides how a phone is spaced', () => {
  expect(formatPhone('9991234567', 'MX')).toBe('999 123 4567');
  expect(formatPhone('5512345678', 'MX')).toBe('55 1234 5678');
  expect(formatPhone('2125550100', 'US')).toBe('(212) 555-0100');
  expect(phoneCountries('es').find(({ id }) => id === 'MX')?.label).toBe('México (+52)');
});

test('a shared country code picks the right country', () => {
  const canada = { ...ana, data: { ...ana.data, phoneCountry: 'CA' } };
  const fields = [report({ kind: 'phoneCode', options: options('United States +1', 'Canada +1', 'Mexico +52') })];
  expect(planFill(fields, canada, null).ready[0]?.value).toEqual({ id: 0, option: 1 });
  expect(planFill(fields, ana, null).ready[0]?.value).toEqual({ id: 0, option: 2 });
});

describe('a country the page already has chosen', () => {
  const mexican = { ...ana, home: { ...ana.home, country: 'MX' } };
  const chosen = (kind: 'country' | 'phoneCode', text: string, more: Partial<FieldReport> = {}) =>
    report({ id: 0, kind, status: 'preset', list: true, current: { text, value: '' }, ...more });
  const plan = (...fields: FieldReport[]) => planFill(fields, mexican, null).ready.map(({ value }) => value);

  test('changes along with the address or phone it belongs to', () => {
    expect(plan(chosen('country', 'Estados Unidos'), report({ id: 1 }))[0]).toEqual({ id: 0, list: 'México', replace: true });
    expect(plan(chosen('phoneCode', '+1'), report({ id: 1, kind: 'phone' }))[0]).toEqual({ id: 0, list: '+52', replace: true });
  });
  test('stays when it is already right', () => {
    expect(plan(chosen('country', 'Mexico'), report({ id: 1 }))).toHaveLength(1);
    expect(plan(chosen('phoneCode', '+52'), report({ id: 1, kind: 'phone' }))).toHaveLength(1);
  });
  test('stays over data someone typed, in another form or alone', () => {
    expect(plan(chosen('country', 'Estados Unidos'), report({ id: 1 }), report({ id: 2, kind: 'city', status: 'busy' }))).toHaveLength(1);
    expect(plan(chosen('country', 'Estados Unidos'), report({ id: 1, form: 1 }))).toHaveLength(1);
    expect(plan(chosen('country', 'Estados Unidos'))).toEqual([]);
  });
});

test('an unspecified gender, or one asked as free text, is not filled', () => {
  const unspecified = { ...ana, data: { ...ana.data, gender: 'unspecified' } };
  const list = options('Hombre', 'Mujer', 'Prefiero no decirlo');
  expect(planFill([report({ kind: 'gender', options: list })], unspecified, null).ready).toEqual([]);
  expect(planFill([report({ kind: 'gender' })], ana, null).ready).toEqual([]);
});

test.each([
  ['Mexicana', 'Mexicano'],
  ['Mexicana', 'Mexicano/a'],
  ['Mexicana', 'Mexican'],
  ['Mexicana', 'México'],
  ['México', 'Mexicana'],
  ['American', 'United States'],
  ['American', 'Estadounidense'],
  ['Estadounidense', 'EE. UU.'],
  ['United States', 'American'],
])('nationality %s picks %s', (saved, shown) => {
  expect(matchOption(options('Selecciona', 'Canadá', 'American Samoa', shown), saved, 'nationality')).toBe(3);
});

test('Mexico and the United States are never mixed up', () => {
  expect(matchOption(options('Estados Unidos', 'Estados Unidos Mexicanos'), 'Mexicana', 'nationality')).toBe(1);
  expect(matchOption(options('Estados Unidos Mexicanos', 'Estados Unidos'), 'American', 'nationality')).toBe(1);
});

test('states of the United States and Canada match by name or abbreviation', () => {
  expect(matchOption(options('CA', 'TX'), 'Texas', 'state')).toBe(1);
  expect(matchOption(options('California', 'Texas'), 'Texas', 'state')).toBe(1);
  expect(matchOption(options('Ontario', 'Québec'), 'Quebec', 'state')).toBe(1);
  // "CO" is Colorado only when it is a state.
  expect(matchOption(options('CO'), 'Colorado', 'city')).toBe(-1);
});

test('short boxes get the short form of a state or postal code', () => {
  const write = (home: Profile['home'], more: Partial<FieldReport>) => planFill([report(more)], { ...ana, home }, null).ready[0]?.value;
  expect(write({ state: 'Texas' }, { kind: 'state', maxLength: 2 })).toEqual({ id: 0, text: 'TX' });
  expect(write({ state: 'Texas' }, { kind: 'state' })).toEqual({ id: 0, text: 'Texas' });
  expect(write({ state: 'Yucatán' }, { kind: 'state', maxLength: 2 })).toBeUndefined();
  expect(write({ postalCode: '90210-1234' }, { maxLength: 5 })).toEqual({ id: 0, text: '90210' });
  expect(write({ postalCode: 'K1A 0B6' }, { maxLength: 6 })).toEqual({ id: 0, text: 'K1A0B6' });
  expect(write({ postalCode: 'K1A 0B6' }, { maxLength: 5 })).toBeUndefined();
});

test.each([
  ['nothing saved yet', undefined, { profiles: [], defaultId: null }],
  ['a store without a list', { profiles: 'x', defaultId: 7 }, { profiles: [], defaultId: null }],
  ['a broken profile next to a good one', { profiles: [null, ana], defaultId: '1' }, { profiles: [ana], defaultId: '1' }],
])('saved data is read without trusting it: %s', (_name, saved, expected) => {
  expect(readStore(saved)).toEqual(expected);
});
