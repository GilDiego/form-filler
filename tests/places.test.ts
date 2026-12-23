import { expect, test } from 'vitest';
import { commonCountries, countryId, matchCountry } from '../src/lib/country';
import { afterChange, loadPlaces, neighborhoods, postalCodes, stateName, stateNames, stateOfCode, writtenCode, type Places } from '../src/lib/places';

const places: Places = {
  Norte: { '10000': ['Centro', 'Luz'], '10001': ['Única'], '10002': ['Compartida'] },
  Sur: { '10002': ['Otra'] },
};

test('every state has places', async () => {
  for (const [country, total] of [['MX', 32], ['US', 51], ['CA', 13]] as const) {
    const names = stateNames(country);
    expect(names).toHaveLength(total);
    const all = await Promise.all(names.map((name) => loadPlaces(country, name)));
    expect(all.every((state) => Object.keys(state).length > 0)).toBe(true);
  }
  expect(postalCodes(await loadPlaces('MX', 'Yucatán'), 'Mérida')).toContain('97000');
  expect(postalCodes(await loadPlaces('US', 'California'), 'Beverly Hills')).toContain('90210');
  expect(await loadPlaces('MX', 'Nowhere')).toEqual({});
  expect(await loadPlaces('FR', 'California')).toEqual({});
  expect(stateNames('FR')).toEqual([]);
});

test('a postal code gives its state, also with its long form', async () => {
  expect(await stateOfCode('MX', '97000')).toBe('Yucatán');
  expect(await stateOfCode('US', '90210-1234')).toBe('California');
  // Same first three digits, different states.
  expect(await stateOfCode('US', '06390')).toBe('New York');
  expect(await stateOfCode('US', '06320')).toBe('Connecticut');
  expect(await stateOfCode('CA', 'm5v 3l9')).toBe('Ontario');
  expect(await stateOfCode('CA', 'X0A 0H0')).toBe('Nunavut');
  // Ottawa and Gatineau share the first half: the whole code decides, or the state already chosen.
  const gatineau = Object.keys((await loadPlaces('CA', 'Quebec')).Gatineau ?? {}).find((code) => code.startsWith('K1A '))!;
  expect(await stateOfCode('CA', gatineau)).toBe('Quebec');
  expect(await stateOfCode('CA', 'K1A 9Z9')).toBe('Ontario');
  expect(await stateOfCode('CA', 'K1A 9Z9', 'Quebec')).toBe('Quebec');
  expect(await stateOfCode('US', '00000')).toBeUndefined();
});

test('a whole Canadian code gives the city, even where many share its first half', async () => {
  const alberta = await loadPlaces('CA', 'Alberta');
  const address = { country: 'CA', state: 'Alberta' };
  expect(afterChange({ ...address, postalCode: 'T0A 0A1' }, 'postalCode', alberta).city).toBe('Saddle Lake');
  expect(afterChange({ ...address, postalCode: 't2p1j9' }, 'postalCode', alberta).city).toBe('Calgary');
  // A code newer than the data: the city is left to choose.
  expect(afterChange({ ...address, postalCode: 'T0A 9Z9' }, 'postalCode', alberta).city).toBeUndefined();
});

test('codes and states are written as each country does', async () => {
  expect(writtenCode('CA', 'k1a0b6')).toBe('K1A 0B6');
  expect(writtenCode('US', '90210')).toBe('90210');
  expect(stateName('US', 'tx')).toBe('Texas');
  expect(stateName('CA', 'Québec')).toBe('Quebec');
  expect(stateName('MX', '31')).toBeUndefined();
  const address = { country: 'US', state: 'California', postalCode: '90210-1234', neighborhood: 'Mine' };
  expect(afterChange(address, 'postalCode', await loadPlaces('US', 'California'))).toEqual({ ...address, city: 'Beverly Hills' });
});

test('the postal code fills what has one answer and narrows the rest', () => {
  expect(afterChange({ postalCode: '10001' }, 'postalCode', places)).toMatchObject({ city: 'Norte', neighborhood: 'Única' });
  expect(afterChange({ postalCode: '10000' }, 'postalCode', places)).toEqual({ postalCode: '10000', city: 'Norte', neighborhood: undefined });
  expect(afterChange({ postalCode: '10002' }, 'postalCode', places).city).toBeUndefined();
  expect(neighborhoods(places, { city: 'Norte', postalCode: '10000' }).map(({ name }) => name)).toEqual(['Centro', 'Luz']);
  expect(neighborhoods(places, { city: 'Norte' })).toHaveLength(4);
});

test('changing a part clears what no longer fits, and an unknown code clears nothing', () => {
  const full = { state: 'X', city: 'Sur', postalCode: '10000', neighborhood: 'Centro', street: 'Calle 1' };
  expect(afterChange(full, 'state', places)).toEqual({ state: 'X', street: 'Calle 1' });
  expect(afterChange(full, 'city', places)).toEqual({ state: 'X', city: 'Sur', street: 'Calle 1' });
  expect(afterChange({ ...full, postalCode: '99999' }, 'postalCode', places)).toEqual({ ...full, postalCode: '99999' });
});

test('countries are read and matched without mixing similar names', () => {
  expect(countryId('México')).toBe('MX');
  expect(countryId('United States')).toBe('US');
  expect(countryId('Narnia')).toBe('Narnia');
  const list = ['Nigeria', 'Niger', 'Mexico'].map((text) => ({ text, value: text }));
  expect(matchCountry(list, 'NE')).toBe(1);
  expect(matchCountry(list, 'MX')).toBe(2);
  const codes = ['Guinea Bissau +245', 'Guinea +224'].map((text) => ({ text, value: text }));
  expect(matchCountry(codes, 'GN', '+224')).toBe(1);
});

test('the country of the browser goes first, never twice', () => {
  expect(commonCountries(['en-US', 'es-MX'])).toEqual(['US', 'MX', 'CA', 'AR', 'CL', 'CO']);
  expect(commonCountries(['es', 'es-PE'])[0]).toBe('PE');
  expect(commonCountries(['es'])).toEqual(['MX', 'US', 'CA', 'AR', 'CL', 'CO']);
});
