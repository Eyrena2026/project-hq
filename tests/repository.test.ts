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


test('repository exports and imports v3 with RUB ledger and finance settings in one Dexie round-trip', async () => {
  await saveRecord('transaction', {
    title: 'RUB purchase',
    amount: 1250,
    currency: 'RUB',
    type: 'expense',
    status: 'paid',
    category: 'Collection',
    date: '2026-12-20',
    comment: '',
    account: 'collection',
  });
  await saveFinanceSettings({
    id: 'main',
    monthlyLimit: 9000,
    collectionLimit: 5000,
    collectionBalance: 3750,
    monthlyBalance: 7000,
    freeBalance: 1000,
    financialCushion: 650,
    currentMonth: '2026-12',
    updatedAt: '2026-12-20T12:00:00.000Z',
  });
  await saveAppSetting('finance-export-check', { preserved: true });

  const exported = JSON.parse(await exportBackup()) as {
    version: number;
    data: { transactions: Array<{ currency: string }>; financeSettings: Array<{ monthlyLimit: number }>; appSettings: Array<{ id: string }> };
  };
  assert.equal(exported.version, 3);
  assert.equal(exported.data.transactions[0].currency, 'RUB');
  assert.equal(exported.data.financeSettings[0].monthlyLimit, 9000);
  assert.ok(exported.data.appSettings.some((setting) => setting.id === 'finance-export-check'));
  assert.equal(exported.data.balanceCheckpoints.length, 1);
  assert.equal(exported.data.expectedIncome.length, 1);
  assert.equal(exported.data.preorders.length, 1);
  assert.equal(exported.data.financeV2Settings.length, 1);

  await db.delete();
  await db.open();
  await importBackup(JSON.stringify(exported));

  const restoredFinance = await getFinanceSettings();
  assert.equal(restoredFinance?.monthlyLimit, 9000);
  assert.equal(restoredFinance?.collectionLimit, 5000);
  assert.equal(restoredFinance?.financialCushion, 650);
  assert.equal((await listActive('transaction'))[0].currency, 'RUB');
  assert.deepEqual(await getAppSetting('finance-export-check'), { preserved: true });
  const financeV2 = await getFinanceV2Data();
  assert.equal(financeV2.balanceCheckpoints[0].actualBalance, 8000);
  assert.equal(financeV2.expectedIncome[0].receivedAmount, 500);
  assert.equal(financeV2.preorders[0].expectedPaymentMonth, '2027-02');
  assert.equal(financeV2.settings?.reserveTarget, 3000);
});
