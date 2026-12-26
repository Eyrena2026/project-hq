import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeBudgetLimits, normalizeFinancialCushion } from '../src/lib/finance-settings.ts';

test('budget settings keep monthly and collection limits and ignore legacy overall limit', () => {
  assert.deepEqual(
    normalizeBudgetLimits({ monthly: 12000, collection: 5000, overall: 90000 }),
    { monthly: 12000, collection: 5000 },
  );
});

test('invalid, negative and non-finite budget values safely fall back to zero', () => {
  assert.deepEqual(
    normalizeBudgetLimits({ monthly: -1, collection: Number.NaN }),
    { monthly: 0, collection: 0 },
  );
  assert.deepEqual(
    normalizeBudgetLimits({ monthly: '12000', collection: Infinity }),
    { monthly: 0, collection: 0 },
  );
  assert.deepEqual(normalizeBudgetLimits(null), { monthly: 0, collection: 0 });
  assert.deepEqual(normalizeBudgetLimits([]), { monthly: 0, collection: 0 });
});

test('financial cushion accepts only finite non-negative numbers', () => {
  assert.equal(normalizeFinancialCushion(2500), 2500);
  assert.equal(normalizeFinancialCushion(-1), 0);
  assert.equal(normalizeFinancialCushion(Number.NaN), 0);
  assert.equal(normalizeFinancialCushion('2500'), 0);
});
