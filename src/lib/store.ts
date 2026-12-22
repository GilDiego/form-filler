import { browser } from 'wxt/browser';
import { readProfile, type Store } from './profile';

const EMPTY: Store = { profiles: [], defaultId: null };

export async function loadStore(): Promise<Store> {
  const saved = await browser.storage.local.get('store');
  const store = (saved.store as Store | undefined) ?? EMPTY;
  return { ...store, profiles: store.profiles.map(readProfile).filter((profile) => profile !== null) };
}

export async function saveStore(store: Store): Promise<void> {
  await browser.storage.local.set({ store });
}
