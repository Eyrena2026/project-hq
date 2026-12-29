import test from 'node:test';
import assert from 'node:assert/strict';
import { buildCalendarGrid, calendarMonthLabel, isCalendarDate, shiftCalendarMonth } from '../src/domain/finance-v2/calendar.ts';

test('calendar grid starts weeks on Monday and includes every date once', () => {
  const february = buildCalendarGrid('2027-02');
  assert.equal(february[0], '2027-02-01');
  assert.equal(february.length, 28);
  assert.equal(february[27], '2027-02-28');
  const may = buildCalendarGrid('2026-05');
  assert.equal(may[0], null);
  assert.equal(may[4], '2026-05-01');
  assert.equal(may.filter(Boolean).length, 31);
});

test('month navigation crosses year boundaries', () => {
  assert.equal(shiftCalendarMonth('2026-12', 1), '2027-01');
  assert.equal(shiftCalendarMonth('2027-01', -1), '2026-12');
  assert.equal(calendarMonthLabel('2027-01').toLocaleLowerCase('ru-RU'), 'январь 2027 г.');
});

test('calendar date validation rejects impossible dates', () => {
  assert.equal(isCalendarDate('2026-02-28'), true);
  assert.equal(isCalendarDate('2026-02-29'), false);
  assert.equal(isCalendarDate('2026-13-01'), false);
});
