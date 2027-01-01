import { describe, expect, test } from 'vitest';
import { addressScope, classifyForm, type FieldText, type Kind } from '../src/lib/classify';

const field = (visible: string, more: Partial<FieldText> = {}): FieldText => ({
  visible: visible ? [visible] : [],
  internal: [],
  autocomplete: '',
  inputType: 'text',
  ...more,
});
const kinds = (...labels: string[]) => classifyForm(labels.map((label) => field(label)));

describe('one field at a time', () => {
  test.each<[string, Kind | null]>([
    ['Nombre(s) *', 'givenName'],
    ['Nombre completo', 'fullName'],
    ['Apellido Paterno *', 'paternalSurname'],
    ['Primer apellido', 'paternalSurname'],
    ['Apellido materno', 'maternalSurname'],
    ['Segundo apellido', 'maternalSurname'],
    ['Apellidos', 'surnames'],
    ['Apellido paterno y materno', 'surnames'],
    ['Primer nombre', 'firstGivenName'],
    ['Segundo nombre', 'middleName'],
    ['Correo electrónico', 'email'],
    ['Your email (we never share it with partners)', 'email'],
    ['Your email (never shared with partners)', 'email'],
    ['Your email (we never sell or share it with partners)', 'email'],
    ['Tu correo (no se comparte con amigos)', 'email'],
    ['Tu correo (no lo compartimos con amigos)', 'email'],
    ['Tu correo (no compartimos tus datos con socios ni amigos)', 'email'],
    ['Tu correo (no compartimos tu información personal con amigos)', 'email'],
    ['Your email (we never share your data with partners or friends)', 'email'],
    ['Your email (we do not share your email address with friends)', 'email'],
    ['Your email (we don’t share your data with partners or friends)', 'email'],
    ['Your email (your friends will not see this)', 'email'],
    ['We don’t share it with partners. Email', 'email'],
    ['Tu correo (nunca compartimos tus datos con amigos)', 'email'],
    ['Tu correo (no compartiremos tu correo electrónico con socios ni amigos)', 'email'],
    ['Phone (your manager will call you)', 'phone'],
    ['Guest phone number', 'phone'],
    ['Colonia Hermanos Serdán', 'neighborhood'],
    ['Delivery instructions (e.g. leave with a neighbor)', 'references'],
    ['Indicaciones de entrega (ej. dejar con el vecino)', 'references'],
    ['Referencias de entrega (ejemplo: frente a la casa del vecino)', 'references'],
    ['Dirección de correo electrónico', 'email'],
    ['Teléfono celular', 'phone'],
    ['CURP', 'curp'],
    ['RFC con homoclave', 'rfc'],
    ['Nombre o razón social', 'legalName'],
    ['Régimen fiscal', 'taxRegime'],
    ['Uso de CFDI', 'cfdiUse'],
    ['Fecha de nacimiento', 'birthDate'],
    ['C.P.', 'postalCode'],
    ['Colonia', 'neighborhood'],
    ['Número exterior', 'exterior'],
    ['No. int.', 'interior'],
    ['Municipio / Alcaldía', 'city'],
    ['Estado', 'state'],
    ['First name', 'firstGivenName'],
    ['Middle name', 'middleName'],
    ['Género', 'gender'],
    ['Sexo', 'gender'],
    ['Last name', 'surnames'],
    ['Zip code', 'postalCode'],
    ['Dirección fiscal', 'streetLine'],
    ['Referencias del domicilio', 'references'],
    ['Indicaciones para la entrega', 'references'],
  ])('%s → %s', (label, kind) => expect(kinds(label)).toEqual([kind]));

  test.each([
    'Nombre en la tarjeta',
    'Número de tarjeta',
    'CVV',
    'Contraseña',
    'Código de verificación',
    'Código promocional: cupón',
    'Buscar por nombre',
    'Nombre de usuario',
    'Nombre de la madre',
    "Friend's email",
    'Your friend’s phone number',
    'Correo de tu amiga',
    'Teléfono del compañero de trabajo',
    'Correo electrónico de otra persona',
    'Correo de la hija',
    'Email of another person',
    'Parent email',
    'Guardian phone',
    'Colleague email',
    'Sibling email',
    'CURP del hijo',
    'Child’s CURP',
    'RFC de tu pareja',
    'Apellido paterno del hijo',
    'Sexo del hijo',
    'Child’s DOB',
    'Partner’s nationality',
    'Friend 1 email',
    'Friend’s personal email',
    'Refer a friend (email)',
    'Recomienda a un amigo: correo',
    'Email a friend',
    'Correo electrónico de tu mejor amigo',
    'Correos de tus amigos',
    'Mom’s email',
    'Correo de tu papá',
    'Correo de alguien más',
    'Email (friend)',
    'We never share your data with partners. Friend’s email',
    'Nombre de la empresa',
    'Teléfono de emergencia',
    'Estado civil',
    'Entidad federativa de nacimiento',
    'Comentarios',
    'Referencia',
    'Referencias personales',
    'Nombre de la referencia',
    'Referencia de pago',
  ])('%s is left alone', (label) => expect(kinds(label)).toEqual([null]));
});

test.each([
  'Correo de tus padres', 'Email de tus madres', 'Roommate email', 'Correo de mi vecino',
  'Please provide, for example, a friend’s email',
  'Correo de otra persona', 'Correo de un amigo', 'Friend’s email', 'Mail de tu amiga',
])('skips a third-party email even with autocomplete: %s', (label) => {
  expect(classifyForm([field(label, { autocomplete: 'email' })])).toEqual([null]);
});

test.each(['Nombre de otro participante', 'Nombre del hermano', 'Partner name', 'Nombre de tu pareja'])(
  'leaves a third-party name empty even with autocomplete: %s',
  (label) => expect(classifyForm([field(label, { autocomplete: 'name' })])).toEqual([null]),
);

test('another person takes precedence over email hints without changing the user’s own fields', () => {
  const email = { autocomplete: 'email', inputType: 'email' };
  expect(classifyForm([
    field('Your email', email),
    field('', { ...email, visible: ['Your email', 'We never share it with partners'] }),
    field('', { ...email, visible: ['Email', 'We never share your friend’s email'] }),
    field('', { ...email, visible: ['Email', 'We do not share your colleague’s email with anyone'] }),
    field('', { ...email, visible: ['Email', 'No compartimos el correo de tu amigo'] }),
    field("Friend's email", email),
    field('', { ...email, internal: ['friendEmail'] }),
    field('Tu correo electrónico', email),
    field('Correo de tu compañero', email),
    field('Family name', { autocomplete: 'family-name' }),
  ])).toEqual(['email', 'email', null, null, null, null, null, 'email', null, 'surnames']);
});

describe('the neighbours decide', () => {
  test('"Nombre" alone is the full name', () => expect(kinds('Nombre', 'Correo')).toEqual(['fullName', 'email']));
  test('"Nombre" next to surnames is the given name', () => {
    expect(kinds('Nombre', 'Apellidos')).toEqual(['givenName', 'surnames']);
  });
  test('names next to a middle name are only the first one', () => {
    expect(kinds('Nombre', 'Segundo nombre', 'Apellidos')).toEqual(['firstGivenName', 'middleName', 'surnames']);
    expect(kinds('Nombre(s)', 'Middle name')).toEqual(['firstGivenName', 'middleName']);
  });
  test('"Apellido" next to the maternal one is the paternal one', () => {
    expect(kinds('Nombre', 'Apellido', 'Apellido materno')).toEqual(['givenName', 'paternalSurname', 'maternalSurname']);
  });
  test('"Calle" next to "Número" is only the street', () => expect(kinds('Calle', 'Número')).toEqual(['street', 'exterior']));
  test('"Referencias" is about the address only next to a street', () => {
    expect(kinds('Calle', 'Referencias')).toEqual(['streetLine', 'references']);
    expect(classifyForm([field('Calle'), field('', { visible: ['Referencias', 'Frente a la escuela'] })])[1]).toBe('references');
  });
  test('"Número" with no street is unknown', () => expect(kinds('Número')).toEqual([null]));
});

describe('an address in two lines', () => {
  test.each([
    ['Línea de dirección 1', 'Línea de dirección 2 - opcional'],
    ['Address line 1', 'Address line 2 (optional)'],
    ['Dirección', 'Dirección 2'],
    ['Street address', 'Address 2'],
    ['Calle', 'Línea 2'],
  ])('%s and %s', (first, second) => expect(kinds(first, second)).toEqual(['addressLine1', 'addressLine2']));
  test('the second line leaves out what has its own field', () => {
    expect(kinds('Address line 1', 'Address line 2', 'Colonia')).toEqual(['addressLine1', 'interiorLine', 'neighborhood']);
    expect(kinds('Calle', 'Número exterior', 'Número interior', 'Dirección 2')).toEqual(['street', 'exterior', 'interior', 'neighborhood']);
  });
  test('ids and autocomplete say it too', () => {
    expect(classifyForm([field('', { internal: ['address.addressLine1'] }), field('', { internal: ['address.addressLine2'] })])).toEqual(['addressLine1', 'addressLine2']);
    expect(classifyForm([field('Depto, piso', { autocomplete: 'address-line2' })])).toEqual(['interior']);
  });
});

describe('which text to believe', () => {
  test('a readable label beats the id', () => {
    expect(classifyForm([field('Comentarios', { internal: ['curp'] })])).toEqual([null]);
  });
  test('the id works when nothing is readable', () => {
    expect(classifyForm([field('', { internal: ['txtCodigoPostal'] })])).toEqual(['postalCode']);
  });
  test('autocomplete makes a vague label precise', () => {
    expect(classifyForm([field('Nombre', { autocomplete: 'given-name' })])).toEqual(['givenName']);
  });
  test('a card field is never filled, whatever its label says', () => {
    expect(classifyForm([field('Nombre completo', { autocomplete: 'cc-name' })])).toEqual([null]);
  });
  test('"Nombre" wants every given name even when its id is "firstname"', () => {
    const paternal = field('Apellido', { internal: ['middlename'] });
    const kindsFound = classifyForm([field('Nombre', { internal: ['firstname'] }), paternal, field('Apellido materno', { internal: ['lastname'] })]);
    expect(kindsFound[0]).toBe('givenName');
    expect(kindsFound[2]).toBe('maternalSurname');
  });
  test('ids like user[name] do not block a readable label', () => {
    expect(classifyForm([field('Nombre completo', { internal: ['user[name]'] })])).toEqual(['fullName']);
  });
});

describe('home or tax address', () => {
  test('the nearest heading wins', () => {
    expect(addressScope(['Calle'], ['Domicilio fiscal', 'Datos de envío'], true)).toBe('fiscal');
    expect(addressScope(['Calle'], ['Datos de envío', 'Facturación'], true)).toBe('home');
  });
  test('no clue in a form with tax fields: ask', () => expect(addressScope(['Calle'], [], true)).toBe('unclear'));
  test('no clue and no tax fields: home', () => expect(addressScope(['Calle'], [], false)).toBe('home'));
});
