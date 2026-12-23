import { expect, test } from 'vitest';
import type { FieldReport } from '../src/lib/messages';
import type { Profile } from '../src/lib/profile';
import { buildReport } from '../src/lib/report';

const profile: Profile = { id: '1', name: 'Personal', data: { givenName: 'Ana', phone: '9990000000' }, home: { state: 'Yucatán' }, fiscal: {} };
const field = (more: Partial<FieldReport>): FieldReport => ({
  id: 0, label: 'Name', internal: ['fname'], autocomplete: '', kind: 'givenName', scope: 'home', hint: '', options: null, list: false, form: 0, current: null, maxLength: -1, inputType: 'text', status: 'empty', ...more,
});

test('the report says what happened with each field, without the data', () => {
  const ready = field({});
  const report = buildReport(
    {
      site: 'shop.test', version: '1.0', hidden: 2, blockedFrames: 1, ready: new Set([ready]),
      fields: [
        ready,
        field({ status: 'filled' }),
        field({ label: 'Loyalty', internal: [], kind: null }),
        field({ kind: 'curp' }),
        field({ kind: 'state', options: [{ text: 'Texas', value: '1' }] }),
        field({ kind: 'phone', maxLength: 5, autocomplete: 'tel' }),
        field({ kind: 'email', status: 'busy' }),
        field({ kind: 'city', scope: 'unclear' }),
      ],
    },
    profile,
  );
  expect(report.split('\n')).toEqual([
    'Form Filler 1.0 · shop.test',
    'Visible: 8 · hidden: 2 · frames not checked: 1',
    '',
    '- "Name" · "fname" · text → will fill as givenName',
    '- "Name" · "fname" · text → filled as givenName',
    '- "Loyalty" · text → not recognized',
    '- "Name" · "fname" · text → curp: not in the profile',
    '- "Name" · "fname" · text → state: no option matches (1 options)',
    '- "Name" · "fname" · text · autocomplete=tel → phone: the value does not fit (maxlength 5)',
    '- "Name" · "fname" · text → email: has something already, is locked or refused the value',
    '- "Name" · "fname" · text → city: home or tax address not chosen',
  ]);
  for (const value of ['Ana', '9990000000', 'Yucatán', 'Texas']) expect(report).not.toContain(value);
});
