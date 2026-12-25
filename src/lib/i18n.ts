import { browser } from 'wxt/browser';
import type { Kind } from './classify';

type MessageName = Parameters<typeof browser.i18n.getMessage>[0];

export const t = (name: MessageName, ...parts: Array<string | number>): string =>
  browser.i18n.getMessage(name, parts.map(String));

export const kindLabel = (kind: Kind): string => t(`k_${kind}`);

/**
 * Fills data-t="messageName" as text, data-t-title as tooltip and data-t-label as the name of an icon button.
 * The names come from our own HTML; tests/locales.test.ts checks that each one exists.
 */
export function translatePage() {
  document.documentElement.lang = browser.i18n.getUILanguage();
  for (const element of document.querySelectorAll<HTMLElement>('[data-t]')) {
    element.textContent = t(element.dataset.t as MessageName);
  }
  for (const element of document.querySelectorAll<HTMLElement>('[data-t-title]')) {
    element.title = t(element.dataset.tTitle as MessageName);
  }
  for (const element of document.querySelectorAll<HTMLElement>('[data-t-label]')) {
    const name = t(element.dataset.tLabel as MessageName);
    element.setAttribute('aria-label', name);
    // Buttons with a tooltip of their own do not need the browser's.
    if (!element.hasAttribute('aria-describedby')) element.title = name;
  }
}

export function byId<T extends HTMLElement>(id: string, type: new () => T): T {
  const element = document.getElementById(id);
  if (!(element instanceof type)) throw new Error(`Missing #${id}`);
  return element;
}
