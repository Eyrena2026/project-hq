import test from 'node:test';
import assert from 'node:assert/strict';
import { financeTotals } from '../src/lib/finance.ts';
import type { Transaction } from '../src/types/index.ts';

function transaction(overrides: Partial<Transaction>): Transaction {
  return {
    id: 'tx',
    createdAt: '2026-01-01T09:00:00.000Z',
    updatedAt: '2026-01-01T09:00:00.000Z',
    title: 'Test operation',
    amount: 0,
    currency: 'RUB',
    type: 'income',
    status: 'paid',
    category: '',
    date: '2026-01-01',
    comment: '',
    ...overrides,
  };
}

test('income and paid expenses affect the net total and selected account', () => {
  const result = financeTotals([
    transaction({ id: 'income', amount: 1000, type: 'income' }),
    transaction({ id: 'expense', amount: 200, type: 'expense', account: 'free' }),
  ], '2026-01');

  assert.deepEqual(result, { total: 800, free: 800, monthly: 0, collection: 0 });
});

test('transfers move money between accounts without changing total', () => {
  const result = financeTotals([
    transaction({ amount: 300, type: 'transfer', account: 'free', targetAccount: 'collection' }),
  ], '2026-01');

  assert.deepEqual(result, { total: 0, free: -300, monthly: 0, collection: 300 });
});

test('a paid planned expense is included in actual spending', () => {
  const result = financeTotals([
    transaction({ amount: 125, type: 'plannedExpense', account: 'monthly' }),
  ], '2026-01');

  assert.deepEqual(result, { total: -125, free: 0, monthly: -125, collection: 0 });
});

test('operations from future months do not affect the selected month', () => {
  const result = financeTotals([
    transaction({ amount: 500, date: '2026-02-01', type: 'income' }),
  ], '2026-01');

  assert.deepEqual(result, { total: 0, free: 0, monthly: 0, collection: 0 });
});

test('monthly rollover returns the remainder and allocates the next limit', () => {
  const result = financeTotals([
    transaction({ amount: 1000, type: 'income' }),
  ], '2026-02', 300);

  assert.deepEqual(result, { total: 1000, free: 700, monthly: 300, collection: 0 });
});

test('through timestamp excludes later operations on the same date', () => {
  const result = financeTotals([
    transaction({ id: 'income', amount: 400, type: 'income', createdAt: '2026-01-01T10:00:00.000Z' }),
    transaction({ id: 'expense', amount: 150, type: 'expense', account: 'free', createdAt: '2026-01-01T11:00:00.000Z' }),
  ], '2026-01', 0, { date: '2026-01-01', createdAt: '2026-01-01T10:30:00.000Z' });

  assert.deepEqual(result, { total: 400, free: 400, monthly: 0, collection: 0 });
});

test('monthly rollover preserves the total when legacy data contains a monthly deficit', () => {
  const result = financeTotals([
    transaction({ id: 'income', amount: 1000, type: 'income', createdAt: '2026-01-01T09:00:00.000Z' }),
    transaction({ id: 'transfer', amount: 500, type: 'transfer', account: 'free', targetAccount: 'monthly', createdAt: '2026-01-01T10:00:00.000Z' }),
    transaction({ id: 'expense', amount: 700, type: 'expense', account: 'monthly', createdAt: '2026-01-01T11:00:00.000Z' }),
  ], '2026-02', 300);

  assert.deepEqual(result, { total: 300, free: 0, monthly: 300, collection: 0 });
  assert.equal(result.free + result.monthly + result.collection, result.total);
});

test('planned and cancelled operations do not change actual account balances', () => {
  const result = financeTotals([
    transaction({ id: 'planned', amount: 900, type: 'plannedExpense', status: 'planned', account: 'free' }),
    transaction({ id: 'cancelled', amount: 400, type: 'expense', status: 'cancelled', account: 'free' }),
    transaction({ id: 'income', amount: 250, type: 'income', status: 'paid' }),
  ], '2026-01');

  assert.deepEqual(result, { total: 250, free: 250, monthly: 0, collection: 0 });
});

test('refunds return money to the selected account without changing transfers total', () => {
  const result = financeTotals([
    transaction({ id: 'income', amount: 800, type: 'income' }),
    transaction({ id: 'move', amount: 300, type: 'transfer', account: 'free', targetAccount: 'collection' }),
    transaction({ id: 'refund', amount: 75, type: 'refund', account: 'collection' }),
  ], '2026-01');

  assert.deepEqual(result, { total: 875, free: 500, monthly: 0, collection: 375 });
});

test('finance totals safely ignore malformed legacy dates', () => {
  const result = financeTotals([
    transaction({ id: 'empty-date', amount: 100, date: '' }),
    transaction({ id: 'invalid-date', amount: 200, date: '2026-02-30' }),
    transaction({ id: 'valid-date', amount: 50, date: '2026-01-10', type: 'income' }),
  ], '2026-01');

  assert.deepEqual(result, { total: 50, free: 50, monthly: 0, collection: 0 });
});
