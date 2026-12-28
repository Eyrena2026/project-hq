import { db } from '../db/database.ts';
import { parseBackup } from './backup-validation.ts';
import type { EntityTable } from 'dexie';
import type { BaseRecord, EntityKind, EntityMap, FinanceSettings } from '../types';

type EntityTables = { [K in EntityKind]: EntityTable<EntityMap[K], 'id'> };
const tables: EntityTables = {
  project: db.projects,
  task: db.tasks,
  idea: db.ideas,
  waiting: db.waiting,
  transaction: db.transactions,
};
const tableFor = <K extends EntityKind>(kind: K): EntityTables[K] => tables[kind];

export const uid = () => crypto.randomUUID();
export const now = () => new Date().toISOString();

export async function listActive<K extends EntityKind>(kind: K): Promise<EntityMap[K][]> {
  const rows = await tableFor(kind).toArray();
  return rows.filter((row) => !row.deletedAt);
}

export async function listDeleted<K extends EntityKind>(kind: K): Promise<EntityMap[K][]> {
  const rows = await tableFor(kind).toArray();
  return rows.filter((row) => Boolean(row.deletedAt));
}

export async function saveRecord<K extends EntityKind>(kind: K, data: Omit<EntityMap[K], keyof BaseRecord> & Partial<BaseRecord>): Promise<EntityMap[K]> {
  const timestamp = now();
  const record = {
    ...data,
    id: data.id || uid(),
    createdAt: data.createdAt || timestamp,
    updatedAt: timestamp,
    deletedAt: data.deletedAt ?? null,
  } as EntityMap[K];
  await tableFor(kind).put(record);
  return record;
}

export async function softDelete<K extends EntityKind>(kind: K, id: string): Promise<void> {
  const table = tableFor(kind);
  const row = await table.where('id').equals(id).first();
  if (!row) return;
  const timestamp = now();
  await table.put({ ...row, deletedAt: timestamp, updatedAt: timestamp });
}

export async function restoreRecord<K extends EntityKind>(kind: K, id: string): Promise<void> {
  const table = tableFor(kind);
  const row = await table.where('id').equals(id).first();
  if (!row) return;
  await table.put({ ...row, deletedAt: null, updatedAt: now() });
}

export async function exportBackup(): Promise<string> {
  return db.transaction('r', [db.projects, db.tasks, db.ideas, db.waiting, db.transactions, db.financeSettings, db.appSettings], async () => {
    const [projects, tasks, ideas, waiting, transactions, financeSettings, appSettings] = await Promise.all([
      db.projects.toArray(), db.tasks.toArray(), db.ideas.toArray(), db.waiting.toArray(),
      db.transactions.toArray(), db.financeSettings.toArray(), db.appSettings.toArray(),
    ]);
    return JSON.stringify({ format: 'project-hq-backup', version: 3, exportedAt: now(), data: { projects, tasks, ideas, waiting, transactions, financeSettings, appSettings } }, null, 2);
  });
}

export async function importBackup(json: string): Promise<FinanceSettings | undefined> {
  const { projects, tasks, ideas, waiting, transactions, financeSettings, appSettings } = parseBackup(json);
  await db.transaction('rw', [db.projects, db.tasks, db.ideas, db.waiting, db.transactions, db.financeSettings, db.appSettings], async () => {
    await Promise.all([
      db.projects.bulkPut(projects), db.tasks.bulkPut(tasks), db.ideas.bulkPut(ideas),
      db.waiting.bulkPut(waiting), db.transactions.bulkPut(transactions),
      db.financeSettings.bulkPut(financeSettings), db.appSettings.bulkPut(appSettings),
    ]);
  });
  return financeSettings[0];
}

export async function getFinanceSettings(): Promise<FinanceSettings | undefined> {
  return db.financeSettings.get('main');
}

export async function saveFinanceSettings(settings: FinanceSettings): Promise<void> {
  await db.financeSettings.put({ ...settings, updatedAt: now() });
}

export async function getAppSetting(id: string): Promise<unknown | undefined> {
  const setting = await db.appSettings.get(id);
  if (!setting) return undefined;
  try {
    return JSON.parse(setting.value) as unknown;
  } catch {
    return undefined;
  }
}

export async function saveAppSetting(id: string, value: unknown): Promise<void> {
  await db.appSettings.put({ id, value: JSON.stringify(value) });
}
