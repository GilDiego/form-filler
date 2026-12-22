import { expect, test } from 'vitest';
import { formatBirthDate } from '../src/lib/birth-date';

test('day first', () => expect(formatBirthDate('1990-04-15', 'dmy')).toBe('15/04/1990'));
test('month first', () => expect(formatBirthDate('1990-04-15', 'mdy')).toBe('04/15/1990'));
test('year first', () => expect(formatBirthDate('1990-04-15', 'ymd')).toBe('1990-04-15'));
test('an incomplete date gives nothing', () => expect(formatBirthDate('1990-04', 'dmy')).toBe(''));
