// Turns the GeoNames postal codes of Mexico into one small file per state.
// 1. Download and unzip https://download.geonames.org/export/zip/MX.zip
// 2. node scripts/build-places.mjs <path to MX.txt>
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';

const NAMES = {
  'Distrito Federal': 'Ciudad de México',
  México: 'Estado de México',
  'Coahuila de Zaragoza': 'Coahuila',
  'Michoacán de Ocampo': 'Michoacán',
  'Veracruz de Ignacio de la Llave': 'Veracruz',
};
const out = new URL('../src/data/mexico/', import.meta.url);
const states = new Map();
for (const line of (await readFile(process.argv[2], 'utf8')).split('\n')) {
  const [, code, neighborhood, stateName, stateId, city] = line.split('\t');
  if (!city) continue;
  if (!states.has(stateId)) states.set(stateId, { name: NAMES[stateName] ?? stateName, prefixes: new Set(), cities: {} });
  const state = states.get(stateId);
  state.prefixes.add(code.slice(0, 2));
  ((state.cities[city] ??= {})[code] ??= new Set()).add(neighborhood.trim());
}

const order = new Intl.Collator('es').compare;
const sorted = (object, change) => Object.fromEntries(Object.keys(object).sort(order).map((key) => [key, change(object[key])]));
await rm(out, { recursive: true, force: true });
await mkdir(out, { recursive: true });
const index = [];
for (const [id, { name, prefixes, cities }] of states) {
  index.push({ id, name, prefixes: [...prefixes].sort() });
  const places = sorted(cities, (codes) => sorted(codes, (names) => [...names].sort(order)));
  await writeFile(new URL(`${id}.json`, out), JSON.stringify(places));
}
index.sort((a, b) => order(a.name, b.name));
await writeFile(new URL('index.json', out), `${JSON.stringify(index, null, 1)}\n`);
console.log(`${index.length} states`);
