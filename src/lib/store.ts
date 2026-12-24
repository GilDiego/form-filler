import { browser } from 'wxt/browser';
import { readStore, type Store } from './profile';

export async function loadStore(): Promise<Store> {
  const { store } = await browser.storage.local.get('store');
  return readStore(store);
}

export async function saveStore(store: Store): Promise<void> {
  await browser.storage.local.set({ store });
}
