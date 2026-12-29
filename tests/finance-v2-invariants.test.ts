import test from 'node:test';
import assert from 'node:assert/strict';
import {
  assertFinanceV2Invariants,
  financeV2InvariantViolations,
  prepareFinanceSnapshotV2,
} from '../src/domain/finance-v2/index.ts';

test('snapshot satisfies total, reserve and projected-balance invariants', () => {
  const snapshot = prepareFinanceSnapshotV2({
    actual: {
      openingBalances: { life: 700, collection: 300 },
      operations: [{ id: 'transfer', date: '2026-01-02', kind: 'transfer', from: 'life', to: 'collection', amount: 100 }],
      monthlyLimit: 500,
      reserveTarget: 800,
      reserveBalance: 600,
    },
    horizon: {
      expectedIncome: [],
      preorders: [{ id: 'p1', title: 'Preorder', totalAmount: 400, paidAmount: 100, layer: 'active', status: 'open' }],
    },
  });
  assertFinanceV2Invariants(snapshot);
  assert.deepEqual(financeV2InvariantViolations(snapshot), []);
  assert.equal(snapshot.actual.totalBalance, 1000);
  assert.equal(snapshot.actual.life.available, 0);
  assert.equal(snapshot.actual.life.reserveDeficit, 200);
  assert.equal(snapshot.horizon.collection.remainingPayments, 300);
  assert.equal(snapshot.horizon.collection.projectedBalance, 100);
});

test('invariant helpers report violations without mutating or repairing the snapshot', () => {
  const snapshot = prepareFinanceSnapshotV2({
    actual: {
      openingBalances: { life: 100, collection: 50 },
      operations: [],
      monthlyLimit: 10,
      reserveTarget: 20,
    },
    horizon: { expectedIncome: [], preorders: [] },
  });
  const invalid = {
    ...snapshot,
    actual: { ...snapshot.actual, totalBalance: 999 },
  };
  const before = structuredClone(invalid);
  assert.match(financeV2InvariantViolations(invalid).join(' '), /totalBalance/);
  assert.deepEqual(invalid, before);
  assert.throws(() => assertFinanceV2Invariants(invalid), /Нарушены инварианты/);
});

test('checkpoint reconciliation is not categorized as an expense or income', () => {
  const snapshot = prepareFinanceSnapshotV2({
    actual: {
      openingBalances: { life: 1000, collection: 500 },
      operations: [],
      checkpoints: [{ id: 'life-check', scope: 'life', date: '2026-02-01', actualBalance: 900, previousCalculatedBalance: 1000 }],
      monthlyLimit: 200,
      reserveTarget: 100,
    },
    horizon: { expectedIncome: [], preorders: [] },
  });
  assert.equal(snapshot.actual.life.balance, 900);
  assert.equal(snapshot.actual.collection.balance, 500);
  assert.equal(snapshot.actual.totalBalance, 1400);
});
