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
  return db.transaction('r', [db.projects, db.tasks, db.ideas, db.waiting, db.transactions, db.financeSettings], async () => {
    const [projects, tasks, ideas, waiting, transactions, financeSettings] = await Promise.all([
      db.projects.toArray(), db.tasks.toArray(), db.ideas.toArray(), db.waiting.toArray(), db.transactions.toArray(),
      db.financeSettings.toArray(),
    ]);
    return JSON.stringify({ format: 'project-hq-backup', version: 2, exportedAt: now(), data: { projects, tasks, ideas, waiting, transactions, financeSettings } }, null, 2);
  });
}

type BackupRow = Record<string, unknown>;

function isObject(value: unknown): value is BackupRow {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function validateBackupRows(name: string, value: unknown, required: string[] = []): BackupRow[] {
  if (value === undefined) return [];
  if (!Array.isArray(value)) throw new Error(`Раздел «${name}» в резервной копии повреждён.`);
  const ids = new Set<string>();
  return value.map((item, index) => {
    if (!isObject(item)) throw new Error(`Запись ${index + 1} в разделе «${name}» имеет неверный формат.`);
    for (const field of required) {
      if (typeof item[field] !== 'string' || !item[field].trim()) {
        throw new Error(`В записи ${index + 1} раздела «${name}» отсутствует обязательное поле «${field}».`);
      }
    }
    if (typeof item.id !== 'string' || !item.id.trim()) {
      throw new Error(`В записи ${index + 1} раздела «${name}» отсутствует идентификатор.`);
    }
    if (ids.has(item.id)) {
      throw new Error(`Идентификатор «${item.id}» повторяется в разделе «${name}» резервной копии.`);
    }
    ids.add(item.id);
    for (const field of ['title', 'description', 'category', 'content', 'responsible', 'notes', 'comment', 'date', 'status', 'type', 'currency', 'createdAt', 'updatedAt', 'projectId', 'startDate', 'dueDate', 'lastContactAt', 'expectedAt', 'nextCheckAt', 'priority', 'progressMode', 'completedAt', 'cover']) {
      if (item[field] !== undefined && typeof item[field] !== 'string') {
        throw new Error(`Поле «${field}» в разделе «${name}» имеет неверный формат.`);
      }
    }
    if (item.deletedAt !== undefined && item.deletedAt !== null && typeof item.deletedAt !== 'string') {
      throw new Error(`Поле «deletedAt» в разделе «${name}» имеет неверный формат.`);
    }
    for (const field of ['amount', 'manualProgress', 'estimatedBudget']) {
      if (item[field] !== undefined && (typeof item[field] !== 'number' || !Number.isFinite(item[field]))) {
        throw new Error(`Числовое поле «${field}» в разделе «${name}» имеет неверный формат.`);
      }
    }
    for (const field of ['photos', 'tags', 'links']) {
      if (item[field] !== undefined && (!Array.isArray(item[field]) || !(item[field] as unknown[]).every(entry => typeof entry === 'string'))) {
        throw new Error(`Список «${field}» в разделе «${name}» имеет неверный формат.`);
      }
    }
    return item;
  });
}

export async function importBackup(json: string): Promise<void> {
  let parsed: { format?: string; version?: number; data?: unknown };
  try {
    parsed = JSON.parse(json) as typeof parsed;
  } catch {
    throw new Error('Не удалось прочитать JSON-файл резервной копии.');
  }
  if (parsed.format !== 'project-hq-backup' || ![1, 2].includes(parsed.version || 0) || !isObject(parsed.data)) {
    throw new Error('Файл не похож на резервную копию Project HQ.');
  }

  const data = parsed.data;
  const projects = validateBackupRows('проекты', data.projects, ['title', 'status']);
  const tasks = validateBackupRows('задачи', data.tasks, ['title', 'status']);
  const ideas = validateBackupRows('идеи', data.ideas, ['title', 'status']);
  const waiting = validateBackupRows('ожидания', data.waiting, ['title', 'status']);
  const transactions = validateBackupRows('финансы', data.transactions, ['title', 'date', 'type', 'status']);
  for (const [index, transaction] of transactions.entries()) {
    if (typeof transaction.amount !== 'number' || !Number.isFinite(transaction.amount) || transaction.amount <= 0) {
      throw new Error(`Сумма операции ${index + 1} в разделе «финансы» имеет неверный формат.`);
    }
    if (!['plannedExpense', 'expense', 'income', 'reserve', 'refund', 'transfer'].includes(String(transaction.type))) {
      throw new Error(`Тип операции ${index + 1} в разделе «финансы» неизвестен.`);
    }
    if (!['planned', 'paid', 'cancelled'].includes(String(transaction.status))) {
      throw new Error(`Статус операции ${index + 1} в разделе «финансы» неизвестен.`);
    }
    const date = typeof transaction.date === 'string' ? transaction.date : '';
    const parsedDate = /^\d{4}-\d{2}-\d{2}$/.test(date) ? new Date(`${date}T00:00:00.000Z`) : null;
    if (!parsedDate || Number.isNaN(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== date) {
      throw new Error(`Дата операции ${index + 1} в разделе «финансы» имеет неверный формат.`);
    }
    for (const field of ['account', 'targetAccount']) {
      if (transaction[field] !== undefined && !['free', 'monthly', 'collection'].includes(String(transaction[field]))) {
        throw new Error(`Счёт «${field}» операции ${index + 1} в разделе «финансы» неизвестен.`);
      }
    }
  }
  const financeSettings = validateBackupRows('настройки финансов', data.financeSettings);
  for (const [index, settings] of financeSettings.entries()) {
    if (settings.id !== 'main') {
      throw new Error(`Финансовые настройки ${index + 1} имеют неизвестный идентификатор.`);
    }
    for (const field of ['monthlyLimit', 'collectionLimit', 'collectionBalance', 'monthlyBalance', 'freeBalance', 'financialCushion']) {
      if (typeof settings[field] !== 'number' || !Number.isFinite(settings[field])) {
        throw new Error(`Поле «${field}» в финансовых настройках ${index + 1} имеет неверный формат.`);
      }
    }
    for (const field of ['currentMonth', 'updatedAt']) {
      if (typeof settings[field] !== 'string' || !settings[field].trim()) {
        throw new Error(`Поле «${field}» в финансовых настройках ${index + 1} отсутствует или имеет неверный формат.`);
      }
    }
  }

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
