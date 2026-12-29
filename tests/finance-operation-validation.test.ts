import test from 'node:test';
import assert from 'node:assert/strict';
import { validateFinanceOperation } from '../src/domain/finance/validate-operation.ts';
import { financeTotals } from '../src/lib/finance.ts';
import type { Transaction } from '../src/types/index.ts';

function transaction(overrides: Partial<Transaction>): Transaction {
  return {
    id: 'tx',
    createdAt: '2026-12-01T09:00:00.000Z',
    updatedAt: '2026-12-01T09:00:00.000Z',
    title: 'Test operation',
    amount: 0,
    currency: 'RUB',
    type: 'income',
    status: 'paid',
    category: '',
    date: '2026-12-01',
    comment: '',
    ...overrides,
  };
}

const validate = (transactions: Transaction[], operation: Transaction, createdAt = operation.createdAt) =>
  validateFinanceOperation({ transactions, operation, monthlyLimit: 0, createdAt });

test('uses the operation date and excludes later calendar dates', () => {
  const income = transaction({ id: 'income', amount: 500, date: '2026-12-12' });
  const expense = transaction({ id: 'expense', amount: 200, type: 'expense', account: 'free', date: '2026-12-10' });
  const result = validate([income], expense);
  assert.deepEqual(result, {
    valid: false,
    error: 'Недостаточно средств в контуре Жизни. Сначала пополни его переводом.',
  });
});

test('uses createdAt to exclude later operations on the same date', () => {
  const laterIncome = transaction({ id: 'income', amount: 500, createdAt: '2026-12-10T12:00:00.000Z' });
  const expense = transaction({ id: 'expense', amount: 200, type: 'expense', account: 'free', createdAt: '2026-12-10T11:00:00.000Z' });
  assert.equal(validate([laterIncome], expense).valid, false);
});

test('editing replaces the original operation instead of counting it twice', () => {
  const income = transaction({ id: 'income', amount: 1000 });
  const original = transaction({ id: 'edit-me', amount: 700, type: 'expense', account: 'free' });
  const edited = { ...original, amount: 900 };
  assert.equal(validate([income, original], edited).valid, true);
  assert.equal(validate([income, original], { ...edited, amount: 1001 }).valid, false);
});

test('checks the selected account after prior transfers', () => {
  const income = transaction({ id: 'income', amount: 500 });
  const move = transaction({ id: 'move', amount: 300, type: 'transfer', account: 'free', targetAccount: 'collection', createdAt: '2026-12-01T10:00:00.000Z' });
  const legacyMonthlyExpense = transaction({ id: 'monthly-expense', amount: 250, type: 'expense', account: 'monthly', createdAt: '2026-12-01T11:00:00.000Z' });
  const collectionExpense = transaction({ id: 'collection-expense', amount: 350, type: 'expense', account: 'collection', createdAt: '2026-12-01T11:00:00.000Z' });
  assert.equal(validate([income, move], legacyMonthlyExpense).valid, false);
  assert.equal(validate([income, move], collectionExpense).valid, false);
});

test('a transfer requires sufficient source funds and does not count its destination as extra funds', () => {
  const income = transaction({ id: 'income', amount: 500 });
  const transfer = transaction({ id: 'transfer', amount: 400, type: 'transfer', account: 'free', targetAccount: 'collection', createdAt: '2026-12-01T10:00:00.000Z' });
  assert.equal(validate([income], transfer).valid, true);
  assert.equal(validate([income], { ...transfer, amount: 501 }).valid, false);

  const after = financeTotals([income, transfer], '2026-12');
  assert.equal(after.total, 500);
  assert.equal(after.free + after.monthly + after.collection, after.total);
});

test('rejects transfers to the same account and missing account selections', () => {
  const sameAccount = transaction({ amount: 100, type: 'transfer', account: 'free', targetAccount: 'free' });
  const missingTarget = transaction({ amount: 100, type: 'transfer', account: 'free', targetAccount: undefined });
  const missingSource = transaction({ amount: 100, type: 'expense', account: undefined });
  assert.equal(validate([], sameAccount).valid, false);
  assert.equal(validate([], missingTarget).valid, false);
  assert.equal(validate([], missingSource).valid, false);
});

test('planned or cancelled operations do not require available balance', () => {
  const planned = transaction({ amount: 1000, type: 'expense', status: 'planned', account: 'free' });
  const cancelled = { ...planned, status: 'cancelled' as const };
  assert.equal(validate([], planned).valid, true);
  assert.equal(validate([], cancelled).valid, true);
});

test('validates the operation date format before calculating balances', () => {
  const invalidDate = transaction({ amount: 10, type: 'expense', account: 'free', date: '2026/12/01' });
  assert.equal(validate([], invalidDate).valid, false);
});
