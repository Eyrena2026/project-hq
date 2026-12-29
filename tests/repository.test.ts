import 'fake-indexeddb/auto';
import test, { beforeEach, after } from 'node:test';
import assert from 'node:assert/strict';
import Dexie from 'dexie';
import { db } from '../src/db/database.ts';
import {
  exportBackup,
  getAppSetting,
  getFinanceSettings,
  importBackup,
  listActive,
  listDeleted,
  restoreRecord,
  saveAppSetting,
  saveFinanceSettings,
  getFinanceV2Data,
  saveBalanceCheckpoint,
  saveExpectedIncome,
  savePreorder,
  saveFinanceV2Settings,
  recordExpectedIncomeReceipt,
  recordPreorderPayment,
  recordPreorderRefund,
  saveRecord,
  softDelete,
} from '../src/lib/repository.ts';

const project = (title: string) => ({
  title,
  description: '',
  category: '',
  status: 'active' as const,
  priority: 'normal' as const,
  progressMode: 'automatic' as const,
  manualProgress: 0,
});

beforeEach(async () => {
  await db.delete();
  await db.open();
});

after(async () => {
  await db.delete();
});

test('repository saves records and soft-delete/restore moves them between active and deleted lists', async () => {
  const saved = await saveRecord('project', project('Repository test'));
  assert.ok(saved.id);
  assert.equal((await listActive('project')).length, 1);
  assert.equal((await listDeleted('project')).length, 0);

  await softDelete('project', saved.id);
  assert.equal((await listActive('project')).length, 0);
  assert.equal((await listDeleted('project'))[0].id, saved.id);

  await restoreRecord('project', saved.id);
  assert.equal((await listActive('project'))[0].id, saved.id);
  assert.equal((await listDeleted('project')).length, 0);
});

test('repository backup export and import round-trip preserves entities and their links', async () => {
  const savedProject = await saveRecord('project', project('Linked project'));
  const savedTask = await saveRecord('task', {
    title: 'Linked task',
    description: '',
    status: 'todo',
    priority: 'normal',
    tags: [],
    projectId: savedProject.id,
  });

  const backup = await exportBackup();
  await db.delete();
  await db.open();
  await importBackup(backup);

  assert.equal((await listActive('project'))[0].title, 'Linked project');
  const restoredTask = (await listActive('task'))[0];
  assert.equal(restoredTask.title, 'Linked task');
  assert.equal(restoredTask.projectId, savedProject.id);
  assert.equal(restoredTask.id, savedTask.id);
});

test('repository import transaction rolls back earlier table writes when a later write fails', async () => {
  await saveRecord('project', project('Backup source'));
  const backup = await exportBackup();

  await db.delete();
  await db.open();
  await saveRecord('project', project('Existing local record'));

  const originalBulkPut = db.tasks.bulkPut;
  db.tasks.bulkPut = (async () => {
    throw new Error('forced repository write failure');
  }) as typeof db.tasks.bulkPut;

  try {
    await assert.rejects(importBackup(backup), /forced repository write failure/);
  } finally {
    db.tasks.bulkPut = originalBulkPut;
  }

  const projects = await listActive('project');
  assert.deepEqual(projects.map(item => item.title), ['Existing local record']);
});
test('repository persists finance and app settings and ignores malformed app-setting JSON', async () => {
  await saveFinanceSettings({
    id: 'main',
    monthlyLimit: 12000,
    collectionLimit: 4000,
    collectionBalance: 1500,
    monthlyBalance: 8000,
    freeBalance: 500,
    financialCushion: 3000,
    currentMonth: '2026-12',
    updatedAt: '2026-12-01T00:00:00.000Z',
  });
  const finance = await getFinanceSettings();
  assert.equal(finance?.id, 'main');
  assert.equal(finance?.monthlyLimit, 12000);
  assert.equal(finance?.collectionBalance, 1500);
  assert.notEqual(finance?.updatedAt, '2026-12-01T00:00:00.000Z');

  const header = { image: 'data:image/png;base64,AAAA', zoom: 1.5, x: 40, y: 60 };
  await saveAppSetting('header-config', header);
  assert.deepEqual(await getAppSetting('header-config'), header);

  await db.appSettings.put({ id: 'broken-setting', value: '{invalid-json' });
  assert.equal(await getAppSetting('broken-setting'), undefined);
});
test('database schema upgrades legacy v1 data through current stores without losing records', async () => {
  await db.delete();
  const legacy = new Dexie('ProjectHQ');
  legacy.version(1).stores({
    projects: 'id, status, priority, updatedAt, deletedAt',
    tasks: 'id, projectId, status, priority, dueDate, updatedAt, deletedAt',
    ideas: 'id, projectId, category, status, updatedAt, deletedAt',
    waiting: 'id, projectId, status, nextCheckAt, expectedAt, updatedAt, deletedAt',
    transactions: 'id, projectId, type, status, date, updatedAt, deletedAt',
  });
  await legacy.open();
  await legacy.table('projects').put({
    id: 'legacy-project',
    title: 'Legacy project',
    description: '',
    category: '',
    status: 'active',
    priority: 'normal',
    progressMode: 'automatic',
    manualProgress: 0,
    createdAt: '2025-01-01T00:00:00.000Z',
    updatedAt: '2025-01-01T00:00:00.000Z',
  });
  await legacy.table('tasks').put({
    id: 'legacy-task',
    projectId: 'legacy-project',
    title: 'Legacy task',
    description: '',
    status: 'todo',
    priority: 'normal',
    tags: [],
    createdAt: '2025-01-01T00:00:00.000Z',
    updatedAt: '2025-01-01T00:00:00.000Z',
  });
  await legacy.close();

  await db.open();
  assert.equal((await listActive('project'))[0].id, 'legacy-project');
  assert.equal((await listActive('task'))[0].projectId, 'legacy-project');
  assert.equal(await db.financeSettings.count(), 0);
  await db.appSettings.put({ id: 'migration-check', value: 'ok' });
  assert.equal((await db.appSettings.get('migration-check'))?.value, 'ok');
});


test('repository exports and imports v4 with legacy and Finance v2 records in one Dexie round-trip', async () => {
  await saveRecord('transaction', {
    title: 'RUB purchase', amount: 1250, currency: 'RUB', type: 'expense',
    status: 'paid', category: 'Collection', date: '2026-12-20', comment: '', account: 'collection',
  });
  await saveFinanceSettings({
    id: 'main', monthlyLimit: 9000, collectionLimit: 5000, collectionBalance: 3750,
    monthlyBalance: 7000, freeBalance: 1000, financialCushion: 650,
    currentMonth: '2026-12', updatedAt: '2026-12-20T12:00:00.000Z',
  });
  await saveAppSetting('finance-export-check', { preserved: true });
  await saveBalanceCheckpoint({ id: 'cp-1', scope: 'life', date: '2026-12-20', actualBalance: 8000, previousCalculatedBalance: 7800 });
  await saveExpectedIncome({ id: 'income-1', title: 'Халтура', amount: 2000, receivedAmount: 500, confidence: 'certain', status: 'expected' });
  await savePreorder({ id: 'preorder-1', title: 'Фигурка', totalAmount: 12000, paidAmount: 1000, expectedPaymentMonth: '2027-02', plannedDate: '2027-02-12', scheduledPayments: [{ id: 'schedule-1', date: '2027-02-20', amount: 3000, paidAmount: 500 }], layer: 'active', status: 'open' });
  await saveFinanceV2Settings({ id: 'main', openingBalances: { life: 0, collection: 0 }, reserveTarget: 3000 });

  const exported = JSON.parse(await exportBackup()) as {
    version: number;
    data: { transactions: Array<{ currency: string }>; financeSettings: Array<{ monthlyLimit: number }>; appSettings: Array<{ id: string }>; balanceCheckpoints: unknown[]; expectedIncome: unknown[]; preorders: unknown[]; financeV2Settings: unknown[] };
  };
  assert.equal(exported.version, 4);
  assert.equal(exported.data.transactions[0].currency, 'RUB');
  assert.equal(exported.data.financeSettings[0].monthlyLimit, 9000);
  assert.ok(exported.data.appSettings.some(setting => setting.id === 'finance-export-check'));
  assert.equal(exported.data.balanceCheckpoints.length, 1);
  assert.equal(exported.data.expectedIncome.length, 1);
  assert.equal(exported.data.preorders.length, 1);
  assert.equal(exported.data.financeV2Settings.length, 1);

  await db.delete();
  await db.open();
  await importBackup(JSON.stringify(exported));
  assert.equal((await getFinanceSettings())?.monthlyLimit, 9000);
  assert.equal((await listActive('transaction'))[0].currency, 'RUB');
  assert.deepEqual(await getAppSetting('finance-export-check'), { preserved: true });
  const financeV2 = await getFinanceV2Data();
  assert.equal(financeV2.balanceCheckpoints[0].actualBalance, 8000);
  assert.equal(financeV2.expectedIncome[0].receivedAmount, 500);
  assert.equal(financeV2.preorders[0].expectedPaymentMonth, '2027-02');
  assert.equal(financeV2.preorders[0].plannedDate, '2027-02-12');
  assert.deepEqual(financeV2.preorders[0].scheduledPayments, [{ id: 'schedule-1', date: '2027-02-20', amount: 3000, paidAmount: 500 }]);
  assert.equal(financeV2.settings?.reserveTarget, 3000);
});

test('repository imports v3 without changing legacy transaction fields or clearing Finance v2 data', async () => {
  await saveExpectedIncome({ id: 'local-income', title: 'Keep me', amount: 100, confidence: 'uncertain', status: 'expected' });
  const legacyTransaction = {
    id: 'legacy-v3-tx', title: 'Legacy row', amount: 10, currency: 'RUB', type: 'expense',
    status: 'paid', category: '', date: '2026-12-20', comment: '',
  };
  const legacy = JSON.stringify({ format: 'project-hq-backup', version: 3, exportedAt: '2026-12-20T00:00:00.000Z', data: {
    projects: [], tasks: [], ideas: [], waiting: [], transactions: [legacyTransaction], financeSettings: [], appSettings: [],
  }});
  await importBackup(legacy);
  const imported = (await listActive('transaction')).find(row => row.id === legacyTransaction.id);
  assert.deepEqual(imported && Object.fromEntries(Object.entries(imported).filter(([key]) => key !== 'createdAt' && key !== 'updatedAt' && key !== 'deletedAt')), legacyTransaction);
  assert.equal((await getFinanceV2Data()).expectedIncome[0].id, 'local-income');
});

test('partial expected-income receipts and preorder payments/refunds are atomic and idempotent', async () => {
  await saveExpectedIncome({ id: 'income-partial', title: 'Commission', amount: 1000, receivedAmount: 0, confidence: 'certain', status: 'expected' });
  const receipt = { expectedIncomeId: 'income-partial', receiptId: 'receipt-1', date: '2026-12-20', amount: 250 };
  assert.deepEqual(await recordExpectedIncomeReceipt(receipt), { created: true });
  assert.deepEqual(await recordExpectedIncomeReceipt(receipt), { created: false });
  assert.equal((await getFinanceV2Data()).expectedIncome[0].receivedAmount, 250);
  assert.equal((await listActive('transaction')).filter(row => row.id.includes('receipt-1')).length, 1);

  await savePreorder({ id: 'preorder-atomic', title: 'Artbook', totalAmount: 1000, paidAmount: 0, plannedDate: '2026-12-22', scheduledPayments: [{ id: 'scheduled-1', date: '2026-12-22', amount: 400 }], layer: 'active', status: 'open' });
  const payment = { preorderId: 'preorder-atomic', paymentId: 'payment-1', date: '2026-12-20', amount: 400 };
  assert.deepEqual(await recordPreorderPayment(payment), { created: true });
  assert.deepEqual(await recordPreorderPayment(payment), { created: false });
  assert.equal((await getFinanceV2Data()).preorders.find(row => row.id === 'preorder-atomic')?.paidAmount, 400);
  assert.equal((await getFinanceV2Data()).preorders.find(row => row.id === 'preorder-atomic')?.scheduledPayments?.[0].paidAmount, 400);
  const refund = { preorderId: 'preorder-atomic', refundId: 'refund-1', date: '2026-12-21', amount: 100 };
  assert.deepEqual(await recordPreorderRefund(refund), { created: true });
  assert.deepEqual(await recordPreorderRefund(refund), { created: false });
  assert.equal((await getFinanceV2Data()).preorders.find(row => row.id === 'preorder-atomic')?.paidAmount, 300);
  assert.equal((await getFinanceV2Data()).preorders.find(row => row.id === 'preorder-atomic')?.scheduledPayments?.[0].paidAmount, 300);
  assert.equal((await listActive('transaction')).filter(row => row.id.includes('payment-1')).length, 1);
  assert.equal((await listActive('transaction')).filter(row => row.id.includes('refund-1')).length, 1);
  await assert.rejects(recordPreorderPayment({ ...payment, paymentId: 'overpay', amount: 900 }), /превышает остаток/);
  await savePreorder({ id: 'preorder-available', title: 'Limited figure', totalAmount: 2000, paidAmount: 0, layer: 'available', status: 'open' });
  const firstPayment = { preorderId: 'preorder-available', paymentId: 'available-payment', date: '2026-12-22', amount: 350 };
  assert.deepEqual(await recordPreorderPayment(firstPayment), { created: true });
  const promoted = (await getFinanceV2Data()).preorders.find(row => row.id === 'preorder-available');
  assert.equal(promoted?.layer, 'active');
  assert.equal(promoted?.paidAmount, 350);
  assert.equal(promoted?.totalAmount === undefined ? undefined : promoted.totalAmount - (promoted.paidAmount || 0), 1650);
});
