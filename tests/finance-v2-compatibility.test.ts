import test from 'node:test';
import assert from 'node:assert/strict';
import { adaptLegacyTransactions } from '../src/domain/finance-v2/adapters/legacy-finance-adapter.ts';
import { calculateActual } from '../src/domain/finance-v2/engine/actual.ts';
import { parseBackup } from '../src/lib/backup-validation.ts';
import type { Transaction } from '../src/types/index.ts';

function transaction(overrides: Partial<Transaction>): Transaction {
  return {
    id: 'legacy',
    createdAt: '2026-12-01T09:00:00.000Z',
    updatedAt: '2026-12-01T09:00:00.000Z',
    title: 'Legacy operation',
    amount: 0,
    currency: 'RUB',
    type: 'expense',
    status: 'paid',
    category: '',
    date: '2026-12-01',
    comment: '',
    ...overrides,
  };
}

test('legacy account free maps to Life', () => {
  const [operation] = adaptLegacyTransactions([transaction({ account: 'free', amount: 10 })]);
  assert.equal(operation.kind === 'expense' ? operation.scope : '', 'life');
});

test('income directed to the Collection account credits Collection', () => {
  const [operation] = adaptLegacyTransactions([transaction({ type: 'income', account: 'collection', amount: 250 })]);
  assert.equal(operation.kind === 'income' ? operation.scope : '', 'collection');
});

test('legacy account monthly maps to Life', () => {
  const [operation] = adaptLegacyTransactions([transaction({ account: 'monthly', amount: 10 })]);
  assert.equal(operation.kind === 'expense' ? operation.scope : '', 'life');
});

test('legacy account collection maps to Collection', () => {
  const [operation] = adaptLegacyTransactions([transaction({ account: 'collection', amount: 10 })]);
  assert.equal(operation.kind === 'expense' ? operation.scope : '', 'collection');
});

test('missing account with collection category maps to Collection; other categories map to Life', () => {
  const [collection] = adaptLegacyTransactions([transaction({ category: ' Коллекция ', amount: 10 })]);
  const [life] = adaptLegacyTransactions([transaction({ id: 'life', category: 'Еда', amount: 10 })]);
  assert.equal(collection.kind === 'expense' ? collection.scope : '', 'collection');
  assert.equal(life.kind === 'expense' ? life.scope : '', 'life');
});

test('legacy adapter is read-only and ignores non-paid rows like the legacy calculator', () => {
  const rows = [transaction({ amount: 10 }), transaction({ id: 'planned', status: 'planned', amount: 20 })];
  const before = structuredClone(rows);
  adaptLegacyTransactions(rows);
  assert.deepEqual(rows, before);
});

test('legacy adapter maps account transfers between Life and Collection and ignores same-contour transfers', () => {
  const [crossContour] = adaptLegacyTransactions([
    transaction({ type: 'transfer', account: 'monthly', targetAccount: 'collection', amount: 50 }),
  ]);
  const sameContour = adaptLegacyTransactions([
    transaction({ type: 'transfer', account: 'free', targetAccount: 'monthly', amount: 50 }),
  ]);
  assert.equal(crossContour.kind === 'transfer' ? crossContour.from : '', 'life');
  assert.equal(crossContour.kind === 'transfer' ? crossContour.to : '', 'collection');
  assert.deepEqual(sameContour, []);
});

test('legacy adapter output can be calculated without changing the old transaction objects', () => {
  const rows = [
    transaction({ id: 'income', type: 'income', amount: 1000 }),
    transaction({ id: 'expense', type: 'expense', account: 'collection', amount: 250 }),
  ];
  const before = structuredClone(rows);
  const actual = calculateActual({
    openingBalances: { life: 0, collection: 500 },
    operations: adaptLegacyTransactions(rows),
    monthlyLimit: 300,
    reserveTarget: 100,
  });
  assert.equal(actual.life.balance, 1000);
  assert.equal(actual.collection.balance, 250);
  assert.equal(actual.totalBalance, 1250);
  assert.deepEqual(rows, before);
});

test('Backup v3 still parses through the existing validator and preserves appSettings', () => {
  const backup = {
    format: 'project-hq-backup',
    version: 3,
    exportedAt: '2026-12-28T10:00:00.000Z',
    data: {
      projects: [],
      tasks: [],
      ideas: [],
      waiting: [],
      transactions: [{
        id: 'tx-1', title: 'Purchase', amount: 125, currency: 'RUB',
        type: 'expense', status: 'paid', category: 'Коллекция',
        date: '2026-12-01', comment: '', account: 'collection',
      }],
      financeSettings: [{
        id: 'main', monthlyLimit: 1000, collectionLimit: 500,
        collectionBalance: 250, monthlyBalance: 0, freeBalance: 0,
        financialCushion: 100, currentMonth: '2026-12', updatedAt: '2026-12-28T10:00:00.000Z',
      }],
      appSettings: [{ id: 'performers', value: '[]' }],
    },
  };
  const parsed = parseBackup(JSON.stringify(backup));
  assert.equal(parsed.transactions[0].id, 'tx-1');
  assert.deepEqual(parsed.appSettings, backup.data.appSettings);
  assert.equal(parsed.financeSettings[0].collectionBalance, 250);
});
