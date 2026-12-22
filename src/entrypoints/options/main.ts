import { byId, kindLabel, t, translatePage } from '../../lib/i18n';
import {
  ADDRESS_PARTS,
  MEXICO_KEYS,
  PERSON_KEYS,
  defaultProfile,
  exportProfiles,
  mergeProfiles,
  newProfile,
  parseProfiles,
  type AddressPart,
  type DataKey,
  type Profile,
  type Store,
} from '../../lib/profile';
import { loadStore, saveStore } from '../../lib/store';

type Input = HTMLInputElement | HTMLSelectElement;

const select = byId('profile', HTMLSelectElement);
const isDefault = byId('default', HTMLInputElement);
const nameInput = byId('name', HTMLInputElement);
const form = byId('form', HTMLFormElement);
const status = byId('status', HTMLSpanElement);
const transferStatus = byId('transfer-status', HTMLSpanElement);
const file = byId('file', HTMLInputElement);

let store: Store;
let current: Profile;

function createInput(key: DataKey | AddressPart): Input {
  if (key === 'sex') {
    const input = document.createElement('select');
    input.append(new Option('', ''), new Option(t('male'), 'Masculino'), new Option(t('female'), 'Femenino'));
    return input;
  }
  const input = document.createElement('input');
  input.type = key === 'birthDate' ? 'date' : key === 'email' ? 'email' : key === 'phone' ? 'tel' : 'text';
  if (key === 'phoneCode') input.placeholder = '+52';
  if (key === 'taxRegime') input.placeholder = '612';
  if (key === 'cfdiUse') input.placeholder = 'G03';
  return input;
}

function addInputs<K extends DataKey | AddressPart>(container: string, keys: readonly K[]): Map<K, Input> {
  const inputs = new Map<K, Input>();
  for (const key of keys) {
    const label = document.createElement('label');
    label.className = 'field';
    const text = document.createElement('span');
    text.textContent = kindLabel(key);
    const input = createInput(key);
    label.append(text, input);
    byId(container, HTMLDivElement).append(label);
    inputs.set(key, input);
  }
  return inputs;
}

translatePage();
const dataInputs = new Map<DataKey, Input>([...addInputs('person', PERSON_KEYS), ...addInputs('mexico', MEXICO_KEYS)]);
const homeInputs = addInputs('home', ADDRESS_PARTS);
const fiscalInputs = addInputs('fiscal', ADDRESS_PARTS);

function read<K extends string>(inputs: Map<K, Input>): Partial<Record<K, string>> {
  const values: Partial<Record<K, string>> = {};
  for (const [key, input] of inputs) if (input.value.trim()) values[key] = input.value.trim();
  return values;
}

function write<K extends string>(inputs: Map<K, Input>, values: Partial<Record<K, string>>) {
  for (const [key, input] of inputs) input.value = values[key] ?? '';
}

function show(profile: Profile) {
  current = profile;
  select.replaceChildren(...store.profiles.map(({ id, name }) => new Option(name, id, false, id === profile.id)));
  isDefault.checked = defaultProfile(store)?.id === profile.id;
  nameInput.value = profile.name;
  write(dataInputs, profile.data);
  write(homeInputs, profile.home);
  write(fiscalInputs, profile.fiscal);
  status.textContent = '';
}

async function saveForm() {
  current.name = nameInput.value.trim() || current.name;
  current.data = read(dataInputs);
  current.home = read(homeInputs);
  current.fiscal = read(fiscalInputs);
  await saveStore(store);
}

function download(profiles: Profile[]) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([exportProfiles(profiles)], { type: 'application/json' }));
  link.download = 'form-filler-profiles.json';
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

async function start() {
  store = await loadStore();
  if (store.profiles.length === 0) {
    const first = newProfile(t('firstProfileName'));
    store = { profiles: [first], defaultId: first.id };
  }
  show(defaultProfile(store)!);

  form.addEventListener('input', () => (status.textContent = t('unsaved')));
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    await saveForm();
    show(current);
    status.textContent = t('saved');
  });
  // Every other action saves first, so switching profiles never loses what was typed.
  select.addEventListener('change', async () => {
    const id = select.value;
    await saveForm();
    show(store.profiles.find((profile) => profile.id === id) ?? current);
  });
  byId('new', HTMLButtonElement).addEventListener('click', async () => {
    await saveForm();
    const profile = newProfile(t('newProfile'));
    store.profiles.push(profile);
    await saveStore(store);
    show(profile);
    nameInput.select();
  });
  isDefault.addEventListener('change', async () => {
    store.defaultId = current.id;
    await saveStore(store);
  });
  byId('delete', HTMLButtonElement).addEventListener('click', async () => {
    if (!confirm(t('confirmDelete', current.name))) return;
    store.profiles = store.profiles.filter((profile) => profile !== current);
    if (store.profiles.length === 0) store.profiles.push(newProfile(t('firstProfileName')));
    store.defaultId = defaultProfile(store)!.id;
    await saveStore(store);
    show(defaultProfile(store)!);
  });
  byId('copy', HTMLButtonElement).addEventListener('click', () => {
    write(fiscalInputs, read(homeInputs));
    status.textContent = t('unsaved');
  });
  byId('export', HTMLButtonElement).addEventListener('click', async () => {
    await saveForm();
    download([current]);
  });
  byId('export-all', HTMLButtonElement).addEventListener('click', async () => {
    await saveForm();
    download(store.profiles);
  });
  byId('import', HTMLButtonElement).addEventListener('click', () => file.click());
  file.addEventListener('change', async () => {
    const chosen = file.files?.[0];
    file.value = '';
    const imported = chosen ? parseProfiles(await chosen.text()) : null;
    if (!imported?.length) {
      transferStatus.textContent = t('importFailed');
      return;
    }
    await saveForm();
    // The untouched profile created on the first visit is only in the way.
    const kept = store.profiles.filter((profile) => Object.keys({ ...profile.data, ...profile.home, ...profile.fiscal }).length > 0);
    store.profiles = mergeProfiles(kept, imported);
    store.defaultId = defaultProfile(store)!.id;
    await saveStore(store);
    show(store.profiles.find(({ id }) => id === current.id) ?? store.profiles[0]!);
    transferStatus.textContent = t('imported', imported.map(({ name }) => name).join(', '));
  });
}

void start();
