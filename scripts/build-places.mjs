// Turns the GeoNames postal codes of a country into one small file per state.
// 1. Download and unzip from https://download.geonames.org/export/zip/: MX.zip, US.zip or CA_full.csv.zip
// 2. node scripts/build-places.mjs <MX, US or CA> <path to the .txt file>
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';

const COUNTRIES = {
  MX: {
    folder: 'mexico',
    language: 'es',
    prefix: 2,
    names: {
      'Distrito Federal': 'Ciudad de México',
      México: 'Estado de México',
      'Coahuila de Zaragoza': 'Coahuila',
      'Michoacán de Ocampo': 'Michoacán',
      'Veracruz de Ignacio de la Llave': 'Veracruz',
    },
  },
  // The Marshall Islands have US postal codes but are another country.
  US: { folder: 'united-states', language: 'en', prefix: 3, names: {}, skip: ['MH'] },
  // Grouped by the first half of each code. The second halves are kept only where several cities share the first.
  CA: {
    folder: 'canada',
    language: 'en',
    prefix: 1,
    names: { 'Northwest Territory': 'Northwest Territories', 'Nunavut Territory': 'Nunavut' },
    halves: true,
  },
};
const [, , country, file] = process.argv;
const { folder, language, prefix, names: stateNames, skip = [], halves } = COUNTRIES[country];
const hasNeighborhoods = country === 'MX';
const out = new URL(`../src/data/${folder}/`, import.meta.url);
const states = new Map();
for (const line of (await readFile(file, 'utf8')).split('\n')) {
  const [, fullCode, place, stateName, stateId, municipality] = line.split('\t');
  const city = hasNeighborhoods ? municipality : place?.trim();
  if (!city || !stateId || skip.includes(stateId)) continue;
  const [code, half] = halves ? fullCode.split(' ') : [fullCode];
  if (!states.has(stateId)) states.set(stateId, { name: stateNames[stateName] ?? stateName, prefixes: new Set(), cities: {} });
  const state = states.get(stateId);
  state.prefixes.add(code.slice(0, prefix));
  ((state.cities[city] ??= {})[code] ??= new Set()).add(half ?? place.trim());
}

const citiesOf = new Map();
for (const { cities } of states.values()) {
  for (const codes of Object.values(cities)) for (const code of Object.keys(codes)) citiesOf.set(code, (citiesOf.get(code) ?? 0) + 1);
}

const order = new Intl.Collator(language).compare;
const sorted = (object, change) => Object.fromEntries(Object.keys(object).sort(order).map((key) => [key, change(object[key])]));
await rm(out, { recursive: true, force: true });
await mkdir(out, { recursive: true });
const index = [];
for (const [id, { name, prefixes, cities }] of states) {
  index.push({ id, name, prefixes: [...prefixes].sort() });
  const places = sorted(cities, (codes) => {
    if (hasNeighborhoods) return sorted(codes, (names) => [...names].sort(order));
    if (!halves) return Object.keys(codes).sort();
    // {"T0A": "0A10A2"}: every three letters are the second half of a code.
    return Object.fromEntries(Object.keys(codes).sort().map((code) => [code, citiesOf.get(code) > 1 ? [...codes[code]].sort().join('') : '']));
  });
  await writeFile(new URL(`${id}.json`, out), JSON.stringify(places));
}
index.sort((a, b) => order(a.name, b.name));
await writeFile(new URL('index.json', out), `${JSON.stringify(index, null, 1)}\n`);
console.log(`${index.length} states`);
