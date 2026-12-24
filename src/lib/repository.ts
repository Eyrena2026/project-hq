import { db } from '../db/database';
import type { BaseRecord, EntityKind, FinanceSettings } from '../types';

const tableFor = (kind: EntityKind) => {
  switch (kind) {
    case 'project': return db.projects;
    case 'task': return db.tasks;
    case 'idea': return db.ideas;
    case 'waiting': return db.waiting;
    case 'transaction': return db.transactions;
  }
};

export const uid = () => crypto.randomUUID();
export const now = () => new Date().toISOString();

export async function listActive<T extends BaseRecord>(kind: EntityKind): Promise<T[]> {
  const rows = await tableFor(kind).toArray();
  return rows.filter((row) => !row.deletedAt) as unknown as T[];
}

export async function listDeleted<T extends BaseRecord>(kind: EntityKind): Promise<T[]> {
  const rows = await tableFor(kind).toArray();
  return rows.filter((row) => Boolean(row.deletedAt)) as unknown as T[];
}

export async function saveRecord<T extends BaseRecord>(kind: EntityKind, data: Omit<T, keyof BaseRecord> & Partial<BaseRecord>): Promise<T> {
  const timestamp = now();
  const record = {
    ...data,
    id: data.id || uid(),
    createdAt: data.createdAt || timestamp,
    updatedAt: timestamp,
    deletedAt: data.deletedAt ?? null,
  } as T;
  await tableFor(kind).put(record as never);
  return record;
}

export async function softDelete(kind: EntityKind, id: string): Promise<void> {
  const table = tableFor(kind);
  const row = await table.get(id);
  if (!row) return;
  await table.put({ ...row, deletedAt: now(), updatedAt: now() } as never);
}

export async function restoreRecord(kind: EntityKind, id: string): Promise<void> {
  const table = tableFor(kind);
  const row = await table.get(id);
  if (!row) return;
  await table.put({ ...row, deletedAt: null, updatedAt: now() } as never);
}

export async function exportBackup(): Promise<string> {
  const [projects, tasks, ideas, waiting, transactions] = await Promise.all([
    db.projects.toArray(), db.tasks.toArray(), db.ideas.toArray(), db.waiting.toArray(), db.transactions.toArray(),
  ]);
  const financeSettings = await db.financeSettings.toArray();
  return JSON.stringify({ format: 'project-hq-backup', version: 2, exportedAt: now(), data: { projects, tasks, ideas, waiting, transactions, financeSettings } }, null, 2);
}

export async function importBackup(json: string): Promise<void> {
  const parsed = JSON.parse(json) as { format?: string; version?: number; data?: Record<string, unknown[]> };
  if (parsed.format !== 'project-hq-backup' || ![1, 2].includes(parsed.version || 0) || !parsed.data) {
    throw new Error('Файл не похож на резервную копию Project HQ.');
  }
  const { projects = [], tasks = [], ideas = [], waiting = [], transactions = [], financeSettings = [] } = parsed.data;
  await db.transaction('rw', [db.projects, db.tasks, db.ideas, db.waiting, db.transactions, db.financeSettings], async () => {
    await Promise.all([
      db.projects.bulkPut(projects as never[]), db.tasks.bulkPut(tasks as never[]), db.ideas.bulkPut(ideas as never[]),
      db.waiting.bulkPut(waiting as never[]), db.transactions.bulkPut(transactions as never[]),
      db.financeSettings.bulkPut(financeSettings as never[]),
    ]);
  });
}

export async function getFinanceSettings(): Promise<FinanceSettings | undefined> {
  return db.financeSettings.get('main');
}

export async function saveFinanceSettings(settings: FinanceSettings): Promise<void> {
  await db.financeSettings.put({ ...settings, updatedAt: now() });
}
