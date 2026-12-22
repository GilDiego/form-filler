import { expect, test } from 'vitest';
import { isPaternalSurname } from '../src/lib/paternal-surname';

test.each(['apellido paterno', 'primer apellido', 'paterno', 'tu apellido paterno'])('"%s" is paternal', (text) => {
  expect(isPaternalSurname(text)).toBe(true);
});

test.each(['apellido materno', 'segundo apellido', 'apellidos', 'apellido paterno y materno', 'nombre', ''])(
  '"%s" is not',
  (text) => {
    expect(isPaternalSurname(text)).toBe(false);
  },
);
