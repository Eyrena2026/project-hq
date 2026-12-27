import test from 'node:test';
import assert from 'node:assert/strict';
import { pluralRu, sortByDueDate } from '../src/domain/records.ts';
import { monthKeyForDate } from '../src/lib/finance.ts';

test('sortByDueDate puts unfinished dated records first and completed records last', () => {
  const records = [
    { id: 'done-near', dueDate: '2026-12-27', status: 'done' },
    { id: 'no-date', status: 'active' },
    { id: 'later', dueDate: '2027-01-10', status: 'active' },
    { id: 'near', dueDate: '2026-12-28', status: 'active' },
    { id: 'completed', dueDate: '2026-12-20', status: 'completed' },
  ];

  assert.deepEqual(sortByDueDate(records).map(record => record.id), [
    'near', 'later', 'no-date', 'completed', 'done-near',
  ]);
});

test('sortByDueDate does not mutate the original array', () => {
  const records = [{ dueDate: '2026-12-30' }, { dueDate: '2026-12-27' }];
  const original = [...records];
  sortByDueDate(records);
  assert.deepEqual(records, original);
});

test('pluralRu handles Russian singular, few, many and 11–14 exceptions', () => {
  assert.equal(pluralRu(1, 'запись', 'записи', 'записей'), 'запись');
  assert.equal(pluralRu(2, 'запись', 'записи', 'записей'), 'записи');
  assert.equal(pluralRu(5, 'запись', 'записи', 'записей'), 'записей');
  assert.equal(pluralRu(11, 'запись', 'записи', 'записей'), 'записей');
  assert.equal(pluralRu(21, 'запись', 'записи', 'записей'), 'запись');
});

test('monthKeyForDate uses the operation month and safely falls back for invalid dates', () => {
  const fallback = new Date(2026, 11, 27);
  assert.equal(monthKeyForDate('2025-03-09', fallback), '2025-03');
  assert.equal(monthKeyForDate('2024-02-29', fallback), '2024-02');
  assert.equal(monthKeyForDate('2025-02-29', fallback), '2026-12');
  assert.equal(monthKeyForDate('not-a-date', fallback), '2026-12');
});
