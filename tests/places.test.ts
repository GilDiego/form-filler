import { expect, test } from 'vitest';
import { commonCountries, countryId, matchCountry } from '../src/lib/country';
import { STATE_NAMES, afterChange, loadPlaces, neighborhoods, postalCodes, stateOfCode, type Places } from '../src/lib/mexico';

const places: Places = {
  Norte: { '10000': ['Centro', 'Luz'], '10001': ['Única'], '10002': ['Compartida'] },
  Sur: { '10002': ['Otra'] },
};

test('every state has places', async () => {
  expect(STATE_NAMES).toHaveLength(32);
  const all = await Promise.all(STATE_NAMES.map(loadPlaces));
  expect(all.every((state) => Object.keys(state).length > 0)).toBe(true);
  expect(stateOfCode('97000')).toBe('Yucatán');
  expect(postalCodes(await loadPlaces('Yucatán'), 'Mérida')).toContain('97000');
  expect(await loadPlaces('Nowhere')).toEqual({});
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
  expect(commonCountries(['en-US', 'es-MX'])).toEqual(['US', 'MX', 'AR', 'CL', 'CO']);
  expect(commonCountries(['es', 'es-PE'])[0]).toBe('PE');
  expect(commonCountries(['es'])).toEqual(['MX', 'US', 'AR', 'CL', 'CO']);
});
