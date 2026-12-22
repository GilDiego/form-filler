import { browser } from 'wxt/browser';
import type { Store } from './profile';

const EMPTY: Store = { profiles: [], defaultId: null };

export async function loadStore(): Promise<Store> {
  const saved = await browser.storage.local.get('store');
  return (saved.store as Store | undefined) ?? structuredClone(EMPTY);
}

export async function saveStore(store: Store): Promise<void> {
  await browser.storage.local.set({ store });
}
