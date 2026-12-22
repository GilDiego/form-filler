import { browser } from 'wxt/browser';
import type { Kind } from './classify';

type MessageName = Parameters<typeof browser.i18n.getMessage>[0];

export const t = (name: MessageName, ...parts: Array<string | number>): string =>
  browser.i18n.getMessage(name, parts.map(String));

export const kindLabel = (kind: Kind): string => t(`k_${kind}`);

/** Fills every element that has data-t="messageName". */
export function translatePage() {
  document.documentElement.lang = browser.i18n.getUILanguage();
  for (const element of document.querySelectorAll<HTMLElement>('[data-t]')) {
    element.textContent = t(element.dataset.t as MessageName);
  }
}

export function byId<T extends HTMLElement>(id: string, type: new () => T): T {
  const element = document.getElementById(id);
  if (!(element instanceof type)) throw new Error(`Missing #${id}`);
  return element;
}
