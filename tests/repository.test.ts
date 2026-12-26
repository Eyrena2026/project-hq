import 'fake-indexeddb/auto';
import test, { beforeEach, after } from 'node:test';
import assert from 'node:assert/strict';
import { db } from '../src/db/database.ts';
import {
  exportBackup,
  importBackup,
  listActive,
  listDeleted,
  restoreRecord,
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
