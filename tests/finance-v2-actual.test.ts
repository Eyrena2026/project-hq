import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateActual,
  checkpointDelta,
  createPreorderPaymentOperation,
  createPreorderRefundOperation,
  type ActualOperation,
  type BalanceCheckpoint,
} from '../src/domain/finance-v2/index.ts';

const base = {
  openingBalances: { life: 1000, collection: 500 },
  monthlyLimit: 300,
  reserveTarget: 200,
  reserveBalance: 200,
};

test('actual balances are independent of monthly limit changes', () => {
  const operations: ActualOperation[] = [{ id: 'expense', date: '2026-01-02', kind: 'expense', scope: 'life', amount: 100 }];
  const first = calculateActual({ ...base, operations });
  const changedLimit = calculateActual({ ...base, monthlyLimit: 9000, operations });
  assert.equal(first.life.balance, 900);
  assert.equal(changedLimit.life.balance, 900);
  assert.equal(changedLimit.life.monthlyLimit, 9000);
});

test('reserve target within Life balance produces available funds without adding money', () => {
  const actual = calculateActual({ ...base, operations: [] });
  assert.equal(actual.life.available, 800);
  assert.equal(actual.life.reserveDeficit, 0);
  assert.equal(actual.totalBalance, 1500);
});

test('reserve target above Life balance produces zero available and reserve deficit', () => {
  const actual = calculateActual({
    ...base,
    reserveTarget: 1500,
    reserveBalance: 900,
    operations: [{ id: 'spend', date: '2026-01-02', kind: 'expense', scope: 'life', amount: 100 }],
  });
  assert.equal(actual.life.balance, 900);
  assert.equal(actual.life.available, 0);
  assert.equal(actual.life.reserveDeficit, 600);
  assert.equal(actual.totalBalance, 1400);
});

test('positive and negative checkpoints adjust only their own contour', () => {
  const checkpoints: BalanceCheckpoint[] = [
    { id: 'life-check', scope: 'life', date: '2026-01-05', actualBalance: 1200, previousCalculatedBalance: 1000 },
    { id: 'collection-check', scope: 'collection', date: '2026-01-05', actualBalance: 400, previousCalculatedBalance: 500 },
  ];
  const actual = calculateActual({
    ...base,
    operations: [{ id: 'after', date: '2026-01-06', kind: 'expense', scope: 'life', amount: 50 }],
    checkpoints,
  });
  assert.equal(checkpointDelta(checkpoints[0]), 200);
  assert.equal(checkpointDelta(checkpoints[1]), -100);
  assert.equal(actual.life.balance, 1150);
  assert.equal(actual.collection.balance, 400);
  assert.equal(actual.life.lastCheckpointDate, '2026-01-05');
  assert.equal(actual.collection.lastCheckpointDate, '2026-01-05');
});

test('a checkpoint is the opening balance for its date and later operations apply on top', () => {
  const actual = calculateActual({
    ...base,
    operations: [
      { id: 'before', date: '2026-01-04', kind: 'income', scope: 'life', amount: 500 },
      { id: 'same-day', date: '2026-01-05', kind: 'expense', scope: 'life', amount: 100 },
      { id: 'after', date: '2026-01-06', kind: 'income', scope: 'life', amount: 50 },
    ],
    checkpoints: [{ id: 'cp', scope: 'life', date: '2026-01-05', actualBalance: 800, previousCalculatedBalance: 1500 }],
  });
  assert.equal(actual.life.balance, 750);
});

test('collection preorder payment and refund events affect only the Collection fund', () => {
  const payment = createPreorderPaymentOperation({ preorderId: 'p1', paymentId: 'pay1', date: '2026-01-02', amount: 250 });
  const refund = createPreorderRefundOperation({ preorderId: 'p1', refundId: 'refund1', date: '2026-01-03', amount: 75 });
  const actual = calculateActual({ ...base, operations: [payment, refund] });
  assert.equal(actual.collection.balance, 325);
  assert.equal(actual.life.balance, 1000);
});

test('replaying an identical operation id is idempotent; conflicting duplicate ids are rejected', () => {
  const operation: ActualOperation = { id: 'income-1', date: '2026-01-02', kind: 'income', scope: 'life', amount: 50 };
  const actual = calculateActual({ ...base, operations: [operation, operation] });
  assert.equal(actual.life.balance, 1050);
  assert.throws(() => calculateActual({
    ...base,
    operations: [operation, { ...operation, amount: 70 }],
  }), /одинаковым id/);
});

test('transfers between contours conserve the combined actual balance', () => {
  const before = calculateActual({ ...base, operations: [] });
  const after = calculateActual({
    ...base,
    operations: [{ id: 'move', date: '2026-01-02', kind: 'transfer', from: 'life', to: 'collection', amount: 300 }],
  });
  assert.equal(after.life.balance, 700);
  assert.equal(after.collection.balance, 800);
  assert.equal(after.totalBalance, before.totalBalance);
});
