import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateHorizon,
  createExpectedIncomeReceiptOperation,
  createPreorderPaymentOperation,
  preorderRemainingAmount,
  prepareFinanceSnapshotV2,
  type ExpectedIncome,
  type Preorder,
} from '../src/domain/finance-v2/index.ts';

const expected: ExpectedIncome = {
  id: 'job-1', title: 'Commission', amount: 5000, receivedAmount: 0,
  expectedDate: '2026-02-01', confidence: 'certain', status: 'expected',
};
const active: Preorder = {
  id: 'figure-1', title: 'Figure', totalAmount: 12000, paidAmount: 0,
  expectedPaymentMonth: '2026-03', layer: 'active', status: 'open',
};

test('expected income and its date changes do not alter actual balances', () => {
  const baseInput = {
    actual: { openingBalances: { life: 1000, collection: 500 }, operations: [], monthlyLimit: 300, reserveTarget: 100 },
    horizon: { expectedIncome: [expected], preorders: [] },
  };
  const first = prepareFinanceSnapshotV2(baseInput);
  const changed = prepareFinanceSnapshotV2({
    ...baseInput,
    horizon: { expectedIncome: [{ ...expected, expectedDate: '2026-09-01' }], preorders: [] },
  });
  const cancelled = prepareFinanceSnapshotV2({
    ...baseInput,
    horizon: { expectedIncome: [{ ...expected, status: 'cancelled' }], preorders: [] },
  });
  assert.deepEqual(first.actual, changed.actual);
  assert.deepEqual(first.actual, cancelled.actual);
  assert.equal(first.horizon.expectedIncome.total, 5000);
  assert.equal(cancelled.horizon.expectedIncome.total, 0);
});

test('partial expected-income receipts create factual income events without double counting', () => {
  const firstReceipt = createExpectedIncomeReceiptOperation({
    expectedIncomeId: 'job-1', receiptId: 'receipt-1', date: '2026-01-03', amount: 3000,
  });
  const secondReceipt = createExpectedIncomeReceiptOperation({
    expectedIncomeId: 'job-1', receiptId: 'receipt-2', date: '2026-01-04', amount: 2000,
  });
  const baseActual = {
    openingBalances: { life: 1000, collection: 500 },
    monthlyLimit: 300,
    reserveTarget: 100,
  };
  const first = prepareFinanceSnapshotV2({
    actual: { ...baseActual, operations: [firstReceipt] },
    horizon: { expectedIncome: [{ ...expected, receivedAmount: 3000 }], preorders: [] },
  });
  const complete = prepareFinanceSnapshotV2({
    actual: { ...baseActual, operations: [firstReceipt, secondReceipt] },
    horizon: { expectedIncome: [{ ...expected, receivedAmount: 5000, status: 'received' }], preorders: [] },
  });
  const repeated = prepareFinanceSnapshotV2({
    actual: { ...baseActual, operations: [firstReceipt, firstReceipt] },
    horizon: { expectedIncome: [{ ...expected, receivedAmount: 3000 }], preorders: [] },
  });
  assert.equal(first.actual.life.balance, 4000);
  assert.equal(first.horizon.expectedIncome.total, 2000);
  assert.equal(complete.actual.life.balance, 6000);
  assert.equal(complete.horizon.expectedIncome.total, 0);
  assert.equal(repeated.actual.life.balance, 4000);
});

test('future and available preorders do not affect actual or projected collection balance', () => {
  const future = { ...active, layer: 'future' as const };
  const available = { ...active, id: 'available', layer: 'available' as const };
  const empty = calculateHorizon({ expectedIncome: [], preorders: [] }, 500);
  const withFuture = calculateHorizon({ expectedIncome: [], preorders: [future, available] }, 500);
  assert.equal(withFuture.collection.remainingPayments, 0);
  assert.equal(withFuture.collection.projectedBalance, empty.collection.projectedBalance);
});

test('activating a preorder with zero paid adds an obligation but does not itself spend money', () => {
  const actualInput = { openingBalances: { life: 1000, collection: 500 }, operations: [], monthlyLimit: 300, reserveTarget: 100 };
  const before = prepareFinanceSnapshotV2({ actual: actualInput, horizon: { expectedIncome: [], preorders: [] } });
  const after = prepareFinanceSnapshotV2({ actual: actualInput, horizon: { expectedIncome: [], preorders: [active] } });
  assert.deepEqual(after.actual, before.actual);
  assert.equal(after.horizon.collection.remainingPayments, 12000);
  assert.equal(after.horizon.collection.projectedBalance, -11500);
});

test('partial payments, total changes and full payment recalculate remaining amount', () => {
  assert.equal(preorderRemainingAmount(active), 12000);
  assert.equal(preorderRemainingAmount({ ...active, paidAmount: 3000 }), 9000);
  assert.equal(preorderRemainingAmount({ ...active, totalAmount: 14000, paidAmount: 3000 }), 11000);
  assert.equal(preorderRemainingAmount({ ...active, paidAmount: 12000 }), 0);

  const payment1 = createPreorderPaymentOperation({ preorderId: active.id, paymentId: 'part-1', date: '2026-01-02', amount: 3000 });
  const payment2 = createPreorderPaymentOperation({ preorderId: active.id, paymentId: 'part-2', date: '2026-01-03', amount: 2000 });
  const paid = prepareFinanceSnapshotV2({
    actual: { openingBalances: { life: 1000, collection: 15000 }, operations: [payment1, payment2], monthlyLimit: 300, reserveTarget: 100 },
    horizon: { expectedIncome: [], preorders: [{ ...active, paidAmount: 5000 }] },
  });
  assert.equal(paid.actual.collection.balance, 10000);
  assert.equal(paid.horizon.collection.remainingPayments, 7000);
  assert.equal(paid.horizon.collection.projectedBalance, 3000);
});

test('completed and cancelled preorders do not remain in payment obligations', () => {
  const horizon = calculateHorizon({
    expectedIncome: [],
    preorders: [
      active,
      { ...active, id: 'cancelled', status: 'cancelled', paidAmount: 1000 },
      { ...active, id: 'completed', status: 'completed', paidAmount: 12000 },
    ],
  }, 5000);
  assert.equal(horizon.collection.remainingPayments, 12000);
  assert.equal(horizon.collection.projectedBalance, -7000);
  assert.equal(horizon.collection.preorders[1].remainingAmount, 11000);
});

test('a returned preorder payment increases the fund only by the actual refund event', () => {
  const refund = {
    id: 'preorder:p1:refund:r1', date: '2026-01-05', amount: 400,
    kind: 'refund' as const, scope: 'collection' as const,
  };
  const snapshot = prepareFinanceSnapshotV2({
    actual: {
      openingBalances: { life: 1000, collection: 100 },
      operations: [refund],
      monthlyLimit: 300,
      reserveTarget: 100,
    },
    horizon: { expectedIncome: [], preorders: [{ ...active, status: 'cancelled', paidAmount: 2000 }] },
  });
  assert.equal(snapshot.actual.collection.balance, 500);
  assert.equal(snapshot.horizon.collection.remainingPayments, 0);
});

test('horizon data cannot change actual; changing actual collection only changes projectedBalance', () => {
  const input = { expectedIncome: [expected], preorders: [active] };
  const a = calculateHorizon(input, 500);
  const b = calculateHorizon(input, 900);
  assert.equal(a.collection.remainingPayments, b.collection.remainingPayments);
  assert.equal(a.expectedIncome.total, b.expectedIncome.total);
  assert.equal(a.collection.projectedBalance, 500 - 12000);
  assert.equal(b.collection.projectedBalance, 900 - 12000);
});
