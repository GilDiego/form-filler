import { expect, test } from 'vitest';
import en from '../public/_locales/en/messages.json';
import es from '../public/_locales/es/messages.json';

const pages = import.meta.glob<string>('../src/entrypoints/*/index.html', { query: '?raw', import: 'default', eager: true });

/** Each text with the values it expects: { willFill: ['$1', '$2'] }. */
const shape = (texts: Record<string, { message: string }>) =>
  Object.fromEntries(Object.entries(texts).map(([name, { message }]) => [name, message.trim() ? [...new Set(message.match(/\$\d/g))].sort() : 'empty']));

test('every text exists in both languages, and every one the pages name exists', () => {
  expect(shape(es)).toEqual(shape(en));
  expect(Object.values(shape(en))).not.toContain('empty');
  const named = Object.values(pages).flatMap((html) => [...html.matchAll(/data-t(?:-title|-label)?="([^"]*)"/g)].map(([, name]) => name));
  expect(named.length).toBeGreaterThan(0);
  expect(named.filter((name) => !name || !(name in en))).toEqual([]);
});
