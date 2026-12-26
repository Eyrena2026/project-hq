import 'fake-indexeddb/auto';
import test, { beforeEach, after } from 'node:test';
import assert from 'node:assert/strict';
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
