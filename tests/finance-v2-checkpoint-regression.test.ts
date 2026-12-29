import 'fake-indexeddb/auto';
import test, { beforeEach, after } from 'node:test';
import assert from 'node:assert/strict';
import { db } from '../src/db/database.ts';
import { getFinanceV2Data, saveBalanceCheckpoint } from '../src/lib/repository.ts';
import { parseCheckpointBalance } from '../src/domain/finance-v2/engine/checkpoint.ts';
import { prepareFinanceSnapshotV2 } from '../src/domain/finance-v2/snapshot.ts';

beforeEach(async () => {
  await db.delete();
  await db.open();
});

after(async () => {
  await db.delete();
});

test('saved fractional and zero checkpoints survive IndexedDB read and rebuild FinanceSnapshotV2', async () => {
  for (const [id, value, expected] of [['fractional', '1250.75', 1250.75], ['zero', '0', 0]] as const) {
    await db.balanceCheckpoints.clear();
    await saveBalanceCheckpoint({
      id,
      scope: 'life',
      date: '2026-12-29',
      actualBalance: parseCheckpointBalance(value),
      previousCalculatedBalance: 1000,
    });

    const stored = await getFinanceV2Data();
    const snapshot = prepareFinanceSnapshotV2({
      actual: {
        openingBalances: { life: 0, collection: 500 },
        operations: [],
        checkpoints: stored.balanceCheckpoints,
        monthlyLimit: 300,
        reserveTarget: 0,
      },
      horizon: { expectedIncome: [], preorders: [] },
    });

    assert.equal(snapshot.actual.life.balance, expected);
    assert.equal(snapshot.actual.collection.balance, 500);
    assert.equal(snapshot.actual.totalBalance, expected + 500);
  }
});

test('empty checkpoint input is rejected while explicit zero and decimal values are valid', () => {
  assert.throws(() => parseCheckpointBalance(''), /Укажи фактический остаток/);
  assert.throws(() => parseCheckpointBalance('   '), /Укажи фактический остаток/);
  assert.equal(parseCheckpointBalance('0'), 0);
  assert.equal(parseCheckpointBalance('0.125'), 0.125);
});

test('malformed and duplicate legacy checkpoints are filtered before snapshot calculation', async () => {
  await db.balanceCheckpoints.bulkPut([
    { id: 'valid-old', scope: 'life', date: '2026-12-28', actualBalance: 700, previousCalculatedBalance: 600 },
    { id: 'valid-latest', scope: 'life', date: '2026-12-29', actualBalance: 800, previousCalculatedBalance: 700 },
    { id: 'valid-latest-z', scope: 'life', date: '2026-12-29', actualBalance: 900, previousCalculatedBalance: 800 },
    { id: 'invalid-date', scope: 'life', date: 'not-a-date', actualBalance: 999, previousCalculatedBalance: 900 },
    { id: 'invalid-number', scope: 'life', date: '2026-12-30', actualBalance: Number.NaN, previousCalculatedBalance: 900 },
    { id: 'invalid-null', scope: 'life', date: '2026-12-30', actualBalance: 900, previousCalculatedBalance: null },
    { id: 'invalid-scope', scope: 'wallet', date: '2026-12-31', actualBalance: 1000, previousCalculatedBalance: 900 },
  ] as never[]);

  const stored = await getFinanceV2Data();
  assert.deepEqual(stored.balanceCheckpoints.map(item => item.id), ['valid-old', 'valid-latest-z']);
  assert.doesNotThrow(() => prepareFinanceSnapshotV2({
    actual: {
      openingBalances: { life: 0, collection: 500 },
      operations: [],
      checkpoints: stored.balanceCheckpoints,
      monthlyLimit: 300,
      reserveTarget: 0,
    },
    horizon: { expectedIncome: [], preorders: [] },
  }));
});

test('re-saving a checkpoint for the same contour and date updates the existing row', async () => {
  await saveBalanceCheckpoint({ id: 'first', scope: 'life', date: '2026-12-29', actualBalance: 100, previousCalculatedBalance: 0 });
  await saveBalanceCheckpoint({ id: 'second', scope: 'life', date: '2026-12-29', actualBalance: 250, previousCalculatedBalance: 100 });
  const stored = await getFinanceV2Data();
  assert.equal(stored.balanceCheckpoints.length, 1);
  assert.equal(stored.balanceCheckpoints[0].id, 'first');
  assert.equal(stored.balanceCheckpoints[0].actualBalance, 250);
});
