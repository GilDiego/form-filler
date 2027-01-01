import { isPaternalSurname } from './paternal-surname';
import type { AddressPart, DataKey } from './profile';
import { normalize } from './text';

/** What a field asks for. Some kinds are built from several saved values. */
export type PersonKind =
  | DataKey
  | 'fullName'
  | 'firstGivenName'
  | 'surnames'
  | 'phoneCode'
  | 'birthDay'
  | 'birthMonth'
  | 'birthYear';
/** One line for the whole address, or two when the form splits it. `interiorLine` is a second line without the neighborhood. */
export type AddressKind = AddressPart | 'streetLine' | 'addressLine1' | 'addressLine2' | 'interiorLine';
export type Kind = PersonKind | AddressKind;

/** "Nombre", "Apellido" or "Referencia" alone: the other fields of the form decide what they mean. */
type LooseKind = Kind | 'someName' | 'someSurname' | 'someNumber' | 'someReference';

const ADDRESS_KINDS: ReadonlySet<string> = new Set<AddressKind>([
  'street',
  'exterior',
  'interior',
  'neighborhood',
  'postalCode',
  'city',
  'state',
  'country',
  'references',
  'streetLine',
  'addressLine1',
  'addressLine2',
  'interiorLine',
]);

export function isAddressKind(kind: Kind): kind is AddressKind {
  return ADDRESS_KINDS.has(kind);
}

export interface FieldText {
  /** What the person reads next to the field: label, aria-label, placeholder. */
  visible: string[];
  /** What only the code sees: name and id. */
  internal: string[];
  autocomplete: string;
  inputType: string;
}

/** Cards, passwords, codes and searches are never filled. */
const NEVER =
  /\b(tarjeta|card|cc|cvv|cvc|cvv2|clabe|iban|nip|pin|password|passwd|contrasena|clave|otp|codigo de (verificacion|seguridad|confirmacion)|verification code|security code|one time|captcha|cupon|coupon|promo\w*|descuento|discount|search|buscar|busqueda)\b/;

/** What a list drawn by the page can ask for. The rest is typed. */
export const LIST_KINDS: ReadonlySet<Kind> = new Set<Kind>([
  'phoneCode', 'country', 'state', 'city', 'neighborhood', 'gender', 'nationality', 'birthDay', 'birthMonth', 'birthYear', 'taxRegime', 'cfdiUse',
]);

const PERSON =
  '(?:friends?|amig[oa]s?|padres|madres|moms?|mamas?|dads?|papas?|vecin[oa]s?|neighbou?rs?|roommates?|housemates?|companer[oa]s?|colegas?|colleagues?|co ?workers?|partners?|parejas?|relatives?|parientes?|familiar(?:es)?|herman[oa]s?|siblings?|brothers?|sisters?|hij[oa]s?|children|child|sons?|daughters?|parents?|guardians?|tutora|abuel[oa]s?|grandparents?|niet[oa]s?|prim[oa]s?|cousins?|novi[oa]s?|boyfriend|girlfriend|husband|wife|boss|manager|beneficiaries|otra persona|otr[oa] (?:participante|contacto|usuario|destinatari[oa])|alguien mas|someone else|another (?:person|participant|contact|user)|other person)';
const THEIR_DATA =
  '(?:e ?mail|mail|correo|(?:tele|cell ?)?phone|mobile|telefono|celular|numero|number|nombre|apellidos?|name|surname|address|direccion|domicilio|birthday|birth ?date|date of birth|fecha de nacimiento)';

const ANY_PERSON = new RegExp(`\\b${PERSON}\\b`);
/** "Friend's email", "correo de tu amiga". */
const PERSON_WITH_DATA = new RegExp(
  `\\b${PERSON}(?: s)? ${THEIR_DATA}\\b|\\b${THEIR_DATA}(?: electronico)? (?:de|del|of)(?: (?:el|la|un|una|mi|tu|su|a|my|your|otr[oa]))? ${PERSON}\\b`,
);
/** A sentence or a place that only mentions someone: "we never share it with partners", "Colonia Hermanos Serdán". */
const MENTION =
  /\b(shar(e|es|ed|ing)|sells?|sold|compart\w+|vend(e|emos|eremos)|see|ven|vera|veran|calls?|contact you|llamara?n?|leave|dejar|deja|dejalo)\b|^(calle|colonia|avenida|street)\b/;

/** Whether the field asks for data of another person, and not only mentions one. In doubt, it does. */
const isAboutAnother = (text: string) => ANY_PERSON.test(text) && (!MENTION.test(text) || PERSON_WITH_DATA.test(text));

/** The parts of a text, so that the end of one sentence and the start of the next are not read together. */
const partsOf = (text: string) => text.split(/[.;:()[\]\n\u2013\u2014]+/).map(normalize).filter(Boolean);

/** Data about someone or something else. */
const SOMEONE_ELSE =
  /\b(padre|madre|father|mother|tutor|conyuge|esposo|esposa|spouse|beneficiari[oa]|beneficiary|referencia|reference|emergencia|emergency|mascota|pet|empresa|company|compania|escuela|school|usuario|username|user name|user id|login|banco|bank|producto|product|archivo|file|destinatario|recipient|jefe|supervisor)\b/;

/** How to find the house ("blue gate, by the park"), not a person who recommends you. */
const ADDRESS_REFERENCES =
  /\breferencias? (de |del |de la |para )?(domicilio|direccion|ubicacion|entrega|envio|llegar)\b|\bpunto de referencia\b|\b(indicaciones|instrucciones) (de|para)( la)? entrega\b|\b(delivery (instructions|notes)|address references?|landmark)\b/;
const SOME_REFERENCE = /^referencias?( s)?$/;

const AUTOCOMPLETE: Record<string, LooseKind> = {
  name: 'someName',
  'given-name': 'givenName',
  'additional-name': 'middleName',
  'family-name': 'someSurname',
  email: 'email',
  tel: 'phone',
  'tel-national': 'phone',
  'tel-country-code': 'phoneCode',
  bday: 'birthDate',
  'bday-day': 'birthDay',
  'bday-month': 'birthMonth',
  'bday-year': 'birthYear',
  sex: 'gender',
  'street-address': 'streetLine',
  'address-line1': 'streetLine',
  'address-line2': 'addressLine2',
  'address-level1': 'state',
  'address-level2': 'city',
  'address-level3': 'neighborhood',
  'postal-code': 'postalCode',
  country: 'country',
  'country-name': 'country',
};

/** First match wins, so specific rules go before general ones. */
const RULES: ReadonlyArray<readonly [RegExp, LooseKind]> = [
  [ADDRESS_REFERENCES, 'references'],
  [SOME_REFERENCE, 'someReference'],
  [/\bcurp\b/, 'curp'],
  [/\b(razon social|legal name|business name|denominacion social)\b/, 'legalName'],
  [/\bregimen( fiscal)?\b|\btax regime\b/, 'taxRegime'],
  [/\buso( del?)? cfdi\b|\bcfdi use\b/, 'cfdiUse'],
  [/\brfc\b/, 'rfc'],
  [/\b(correo|e ?mail|mail)\b/, 'email'],
  [/\b(codigo de pais|country code|lada|phone code|dial code)\b/, 'phoneCode'],
  [/\b(telefono|celular|movil|phone|mobile|whatsapp|tel|cel)\b/, 'phone'],

  [/\b(dia|day)\b.*\b(nacimiento|birth)\b|\b(nacimiento|birth) (dia|day)\b/, 'birthDay'],
  [/\b(mes|month)\b.*\b(nacimiento|birth)\b|\b(nacimiento|birth) (mes|month)\b/, 'birthMonth'],
  [/\b(ano|year)\b.*\b(nacimiento|birth)\b|\b(nacimiento|birth) (ano|year)\b/, 'birthYear'],
  [/\b(fecha( de)? nacimiento|fec nac|birth ?date|birth ?day|date of birth|dob)\b/, 'birthDate'],
  [/\b(sexo|sex|genero|gender)\b/, 'gender'],
  [/\b(nacionalidad|nationality|citizenship)\b/, 'nationality'],

  [/\b(nombre completo|full ?name|nombres? y apellidos?|apellidos? y nombres?|first and last name)\b/, 'fullName'],
  [/\bpaterno\b.*\bmaterno\b/, 'surnames'],
  [/\b(apellido materno|segundo apellido|materno|maternal|second last ?name|mother s maiden name)\b/, 'maternalSurname'],
  [/\b(ambos apellidos|apellidos)\b/, 'surnames'],
  [/^(apellido|last ?name|surname|family name)$/, 'someSurname'],
  [/\b(segundo nombre|middle ?name|otros nombres)\b/, 'middleName'],
  [/\b(primer nombre|first ?name)\b/, 'firstGivenName'],
  [/\b(nombre s|nombres|given ?names?)\b/, 'givenName'],
  [/^(tu |your |su )?(nombre|name)$/, 'someName'],

  [/\b(codigo postal|cod postal|c p|cp|zip|zip ?code|postal ?code|post ?code)\b/, 'postalCode'],
  [/\b(colonia|fraccionamiento|asentamiento|neighborhood|neighbourhood|suburb)\b/, 'neighborhood'],
  [/\b(numero|num|no|nro) (ext|exterior)\b|\bexterior\b|\bexternal number\b/, 'exterior'],
  [/\b(numero|num|no|nro) (int|interior)\b|\binterior\b|\b(apartment|apt|suite|unit|departamento|depto)\b/, 'interior'],
  [/\b(municipio|alcaldia|delegacion|ciudad|city|town|localidad)\b/, 'city'],
  [/\b(estado|state|entidad federativa|province|provincia)\b/, 'state'],
  [/\b(pais|country)\b/, 'country'],
  [/\b(direccion|domicilio|address)( line| linea)? ?2\b|\blinea( de)?( direccion)? 2\b/, 'addressLine2'],
  [/\b(direccion|domicilio|address( line)? 1|street address|address)\b/, 'streetLine'],
  [/\b(calle|street)\b/, 'street'],
  [/^(numero|number|num|no)$/, 'someNumber'],
];

/** Texts about an address field that are not the address itself. */
const NOT_ADDRESS = /\b(estado civil|marital|direccion ip|ip address|entre calles?|cross street|(lugar|estado|entidad|pais|ciudad|state|country|city|place)( federativa)? (de|of) (nacimiento|birth))\b/;

function matchText(raw: string): LooseKind | null {
  const text = normalize(raw);
  if (!text || text.length > 80) return null;
  if (NOT_ADDRESS.test(text)) return null;
  if (isPaternalSurname(text)) return 'paternalSurname';
  for (const [pattern, kind] of RULES) if (pattern.test(text)) return kind;
  return null;
}

function firstMatch(texts: string[]): LooseKind | null {
  for (const text of texts) {
    const kind = matchText(text);
    if (kind) return kind;
  }
  return null;
}

const isLoose = (kind: LooseKind) => kind === 'someName' || kind === 'someSurname' || kind === 'someNumber' || kind === 'someReference';

/** A vague label can only be made more precise, not contradicted: "Apellido" is never a middle name. */
function canMean(shown: LooseKind | null, precise: LooseKind): boolean {
  if (shown === 'someName') return precise === 'givenName' || precise === 'fullName';
  if (shown === 'someSurname') return precise === 'paternalSurname' || precise === 'maternalSurname' || precise === 'surnames';
  return true;
}

function classifyLoose(field: FieldText): LooseKind | null {
  const tokens = field.autocomplete.toLowerCase().split(/\s+/);
  const everything = [...field.visible, ...field.internal].map(normalize);
  if (field.inputType === 'password' || field.inputType === 'search') return null;
  if (tokens.some((token) => token.startsWith('cc-') || token.includes('password') || token === 'one-time-code')) return null;
  if (everything.some((text) => NEVER.test(text))) return null;
  // An id like "user[name]" says little when the person can read "Nombre".
  const hasVisibleText = field.visible.some((text) => normalize(text));
  const meaningful = hasVisibleText ? field.visible : field.internal;
  // "Referencias" often comes with an example like "in front of the school".
  const aboutTheAddress = meaningful.map(normalize).some((text) => ADDRESS_REFERENCES.test(text) || SOME_REFERENCE.test(text));
  if (!aboutTheAddress && meaningful.flatMap(partsOf).some(isAboutAnother)) return null;
  if (!aboutTheAddress && meaningful.some((text) => SOMEONE_ELSE.test(normalize(text)))) return null;

  const auto = tokens.map((token) => AUTOCOMPLETE[token]).find(Boolean) ?? null;
  const shown = firstMatch(field.visible);
  // What the person reads wins: a field that says "Comments" must not get a CURP because of its id.
  if (shown && !isLoose(shown)) return shown;
  if (auto && !isLoose(auto) && canMean(shown, auto)) return auto;
  const internal = hasVisibleText && !shown ? null : firstMatch(field.internal);
  // Sites in Spanish keep ids like "firstname" for a "Nombre" that wants every given name.
  if (shown === 'someName' && internal === 'firstGivenName') return 'givenName';
  if (internal && !isLoose(internal) && canMean(shown, internal)) return internal;
  if (shown ?? auto ?? internal) return shown ?? auto ?? internal;
  if (field.inputType === 'email' && !hasVisibleText) return 'email';
  if (field.inputType === 'tel' && !hasVisibleText) return 'phone';
  return null;
}

/** Classifies the fields of one form together, because "Nombre" depends on its neighbours. */
export function classifyForm(fields: FieldText[]): Array<Kind | null> {
  const loose = fields.map(classifyLoose);
  const has = (...kinds: LooseKind[]) => loose.some((kind) => kind !== null && kinds.includes(kind));
  const surnameElsewhere = has('someSurname', 'surnames', 'paternalSurname', 'maternalSurname');
  const maternalElsewhere = has('maternalSurname');
  const middleElsewhere = has('middleName');
  const separateNumber = has('exterior', 'someNumber');
  const oneLine = has('addressLine2') ? 'addressLine1' : 'streetLine';

  return loose.map((kind): Kind | null => {
    switch (kind) {
      case 'someName':
        if (middleElsewhere) return 'firstGivenName';
        return surnameElsewhere ? 'givenName' : 'fullName';
      case 'givenName':
        return middleElsewhere ? 'firstGivenName' : 'givenName';
      case 'someSurname':
        return maternalElsewhere ? 'paternalSurname' : 'surnames';
      case 'someNumber':
        return has('street', 'streetLine') ? 'exterior' : null;
      case 'someReference':
        return has('street', 'streetLine') ? 'references' : null;
      case 'streetLine':
      case 'street':
        return separateNumber ? 'street' : oneLine;
      case 'addressLine2':
        // It only gets what no other field asks for.
        if (has('interior')) return has('neighborhood') ? null : 'neighborhood';
        return has('neighborhood') ? 'interiorLine' : 'addressLine2';
      default:
        return kind;
    }
  });
}

export type Scope = 'home' | 'fiscal' | 'unclear';

const FISCAL = /\b(fiscal|fiscales|facturacion|factura|tax|invoice)\b/;
const HOME = /\b(envio|entrega|shipping|delivery|particular|personal|casa|home|residencia)\b/;

/**
 * Is this address field about the home or the tax address?
 * `ownText` is the field itself, `sections` its headings from the nearest one outwards.
 */
export function addressScope(ownText: string[], sections: string[], formHasTaxFields: boolean): Scope {
  for (const text of [ownText.join(' '), ...sections].map(normalize)) {
    const fiscal = FISCAL.test(text);
    const home = HOME.test(text);
    if (fiscal && home) return 'unclear';
    if (fiscal) return 'fiscal';
    if (home) return 'home';
  }
  return formHasTaxFields ? 'unclear' : 'home';
}
