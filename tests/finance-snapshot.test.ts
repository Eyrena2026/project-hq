import test from 'node:test';
import assert from 'node:assert/strict';
import { prepareFinanceSnapshot } from '../src/domain/finance/snapshot.ts';
import type { Transaction } from '../src/types/index.ts';

function transaction(overrides: Partial<Transaction>): Transaction {
  return {
    id: 'tx',
    createdAt: '2026-01-01T09:00:00.000Z',
    updatedAt: '2026-01-01T09:00:00.000Z',
    title: 'Finance snapshot test',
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

const month = new Date(2026, 1, 15, 12);

test('Dashboard and FinancePage inputs produce the exact same shared snapshot', () => {
  const transactions = [
    transaction({ id: 'income', amount: 1500, type: 'income' }),
    transaction({ id: 'monthly-expense', amount: 250, type: 'expense', account: 'monthly' }),
    transaction({ id: 'collection-transfer', amount: 400, type: 'transfer', account: 'free', targetAccount: 'collection' }),
    transaction({ id: 'planned', amount: 90, type: 'plannedExpense', status: 'planned' }),
  ];
  const budgetLimits = { monthly: 300, collection: 700 };
  const financialCushion = 125;

  // Dashboard supplies data.transactions; FinancePage supplies records.
  const dashboardSnapshot = prepareFinanceSnapshot({
    transactions,
    budgetLimits,
    financialCushion,
    now: month,
  });
  const financePageSnapshot = prepareFinanceSnapshot({
    transactions: [...transactions],
    budgetLimits: { ...budgetLimits },
    financialCushion,
    now: month,
  });

  assert.deepEqual(dashboardSnapshot, financePageSnapshot);
  assert.equal(dashboardSnapshot.monthKey, '2026-02');
  assert.equal(dashboardSnapshot.planned, 90);
  assert.equal(dashboardSnapshot.financialCushion, 125);
  assert.deepEqual(dashboardSnapshot.budgetLimits, { monthly: 300, collection: 700 });
  assert.deepEqual(dashboardSnapshot.totals, {
    total: 1250,
    free: 450,
    monthly: 300,
    collection: 400,
  });
});

test('snapshot preserves monthly rollover and collection account independently', () => {
  const snapshot = prepareFinanceSnapshot({
    transactions: [
      transaction({ id: 'income', amount: 1000, type: 'income', date: '2026-01-01' }),
      transaction({ id: 'monthly-spend', amount: 100, type: 'expense', account: 'monthly', date: '2026-01-10' }),
      transaction({ id: 'collection-transfer', amount: 250, type: 'transfer', account: 'free', targetAccount: 'collection', date: '2026-01-11' }),
    ],
    budgetLimits: { monthly: 300, collection: 600 },
    financialCushion: 80,
    now: month,
  });

  assert.deepEqual(snapshot.totals, {
    total: 900,
    free: 350,
    monthly: 300,
    collection: 250,
  });
  assert.equal(snapshot.financialCushion, 80);
  assert.equal(snapshot.totals.free + snapshot.totals.monthly + snapshot.totals.collection, snapshot.totals.total);
});

test('snapshot month follows the supplied current local month, not the latest transaction', () => {
  const snapshot = prepareFinanceSnapshot({
    transactions: [
      transaction({ id: 'future', amount: 999, type: 'income', date: '2026-03-01' }),
      transaction({ id: 'current', amount: 100, type: 'income', date: '2026-02-01' }),
    ],
    budgetLimits: { monthly: 40, collection: 200 },
    financialCushion: 500,
    now: month,
  });

  assert.equal(snapshot.monthKey, '2026-02');
  assert.equal(snapshot.totals.total, 100);
  assert.equal(snapshot.totals.monthly, 40);
  assert.equal(snapshot.financialCushion, 500);
});
