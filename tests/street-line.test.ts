import { expect, test } from 'vitest';
import { buildStreetLine } from '../src/lib/street-line';

test('street, exterior and interior', () => {
  expect(buildStreetLine({ street: 'Calle 60', exterior: '123', interior: '4' })).toBe('Calle 60 123 Int. 4');
});
test('no interior', () => expect(buildStreetLine({ street: 'Calle 60', exterior: '123' })).toBe('Calle 60 123'));
test('only the street', () => expect(buildStreetLine({ street: 'Calle 60' })).toBe('Calle 60'));
test('no street, no line', () => expect(buildStreetLine({ exterior: '123' })).toBe(''));
