import type { FinanceSettings, Idea, Project, Task, Transaction, WaitingItem } from '../types';
import type { BalanceCheckpoint, ExpectedIncome, FinanceV2Settings, Preorder } from '../domain/finance-v2/types';

type BackupRow = Record<string, unknown>;

function isObject(value: unknown): value is BackupRow {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((entry: unknown) => typeof entry === 'string');
}

const allowedEnums: Record<string, Record<string, readonly string[]>> = {
  'проекты': {
    status: ['idea', 'planned', 'active', 'paused', 'waiting', 'completed', 'archived'],
    priority: ['low', 'normal', 'high', 'critical'],
    progressMode: ['automatic', 'manual'],
  },
  'задачи': {
    status: ['todo', 'inProgress', 'waiting', 'deferred', 'done'],
    priority: ['low', 'normal', 'high', 'critical'],
  },
  'идеи': {
    status: ['new', 'review', 'promising', 'converted', 'rejected'],
  },
  'ожидания': {
    status: ['waiting', 'replied', 'remind', 'overdue', 'done', 'cancelled'],
  },
};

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
    for (const field of ['title', 'description', 'category', 'content', 'responsible', 'notes', 'comment', 'date', 'status', 'type', 'currency', 'createdAt', 'updatedAt', 'projectId', 'startDate', 'dueDate', 'lastContactAt', 'expectedAt', 'nextCheckAt', 'priority', 'progressMode', 'completedAt', 'cover', 'description', 'photo', 'link', 'contact']) {
      if (item[field] !== undefined && typeof item[field] !== 'string') {
        throw new Error(`Поле «${field}» в разделе «${name}» имеет неверный формат.`);
      }
    }
    for (const [field, allowed] of Object.entries(allowedEnums[name] ?? {})) {
      if (item[field] !== undefined && !allowed.includes(String(item[field]))) {
        throw new Error(`Поле «${field}» в разделе «${name}» содержит неизвестное значение.`);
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
      if (item[field] !== undefined && !isStringArray(item[field])) {
        throw new Error(`Список «${field}» в разделе «${name}» имеет неверный формат.`);
      }
    }
    if (item.references !== undefined) {
      if (!Array.isArray(item.references) || item.references.length > 100) throw new Error(`Список ссылок в разделе «${name}» имеет неверный формат или слишком велик.`);
      const referenceIds = new Set<string>();
      for (const reference of item.references) {
        if (!isObject(reference) || typeof reference.id !== 'string' || !reference.id.trim() || typeof reference.label !== 'string' || typeof reference.url !== 'string' || !reference.url.trim() || reference.url.length > 2048 || reference.label.length > 160 || referenceIds.has(reference.id)) throw new Error(`Ссылка в разделе «${name}» имеет неверный формат.`);
        referenceIds.add(reference.id); let parsed: URL; try { parsed = new URL(reference.url); } catch { throw new Error(`Адрес ссылки в разделе «${name}» имеет неверный формат.`); }
        if (!['https:','http:','mailto:','tel:'].includes(parsed.protocol)) throw new Error(`Тип ссылки в разделе «${name}» не поддерживается.`);
      }
    }
    if (item.photos !== undefined && (!isStringArray(item.photos) || item.photos.length > 100)) throw new Error(`Список «photos» в разделе «${name}» имеет неверный формат или слишком велик.`);
    if (item.showcaseImages !== undefined) {
      if (!Array.isArray(item.showcaseImages) || item.showcaseImages.length > 24) {
        throw new Error(`Витрина проекта в записи ${index + 1} имеет неверный формат или превышает лимит изображений.`);
      }
      let totalImageChars = 0;
      for (const image of item.showcaseImages) {
        if (!isObject(image) || typeof image.id !== 'string' || !image.id.trim() || typeof image.src !== 'string' || !image.src || typeof image.name !== 'string' || image.src.length > 12_000_000) {
          throw new Error(`Изображение витрины проекта в записи ${index + 1} имеет неверный формат.`);
        }
        totalImageChars += image.src.length;
      }
      if (totalImageChars > 48_000_000) {
        throw new Error(`Витрина проекта в записи ${index + 1} превышает допустимый объём.`);
      }
    }
    return item;
  });
}

export interface AppSettingBackupRow { id: string; value: string }

function validateAppSettings(value: unknown): AppSettingBackupRow[] {
  if (value === undefined) return [];
  if (!Array.isArray(value)) throw new Error('Раздел «настройки приложения» в резервной копии повреждён.');
  const ids = new Set<string>();
  return value.map((item, index) => {
    if (!isObject(item) || typeof item.id !== 'string' || !item.id.trim() || item.id.length > 128 || typeof item.value !== 'string' || item.value.length > 64_000_000) {
      throw new Error(`Настройка приложения ${index + 1} имеет неверный формат.`);
    }
    if (ids.has(item.id)) throw new Error(`Идентификатор настройки «${item.id}» повторяется в резервной копии.`);
    ids.add(item.id);
    try { JSON.parse(item.value) as unknown; } catch { throw new Error(`Значение настройки «${item.id}» содержит повреждённый JSON.`); }
    return { id: item.id, value: item.value };
  });
}

export interface ValidatedBackup {
  projects: Project[];
  tasks: Task[];
  ideas: Idea[];
  waiting: WaitingItem[];
  transactions: Transaction[];
  financeSettings: FinanceSettings[];
  appSettings: AppSettingBackupRow[];
  balanceCheckpoints: BalanceCheckpoint[];
  expectedIncome: ExpectedIncome[];
  preorders: Preorder[];
  financeV2Settings: FinanceV2Settings[];
}


function validateBalanceCheckpoints(value: unknown): BalanceCheckpoint[] {
  const rows = validateBackupRows('контрольные точки', value, ['scope', 'date']) as unknown as Record<string, unknown>[];
  const dates = new Set<string>();
  for (const [index, row] of rows.entries()) {
    if (row.scope !== 'life' && row.scope !== 'collection') throw new Error(`Контур контрольной точки ${index + 1} неизвестен.`);
    const date = String(row.date);
    const parsed = /^\d{4}-\d{2}-\d{2}$/.test(date) ? new Date(date + 'T00:00:00.000Z') : null;
    if (!parsed || Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date) throw new Error(`Дата контрольной точки ${index + 1} некорректна.`);
    for (const field of ['actualBalance', 'previousCalculatedBalance']) {
      if (typeof row[field] !== 'number' || !Number.isFinite(row[field])) throw new Error(`Поле «${field}» контрольной точки ${index + 1} имеет неверный формат.`);
    }
    if (row.comment !== undefined && typeof row.comment !== 'string') throw new Error('Комментарий контрольной точки имеет неверный формат.');
    const key = row.scope + ':' + date;
    if (dates.has(key)) throw new Error('Для одного контура нельзя задавать две контрольные точки на одну дату.');
    dates.add(key);
  }
  return rows as unknown as BalanceCheckpoint[];
}

function validateExpectedIncome(value: unknown): ExpectedIncome[] {
  const rows = validateBackupRows('ожидаемые поступления', value, ['title', 'confidence', 'status']) as unknown as Record<string, unknown>[];
  for (const [index, row] of rows.entries()) {
    if (typeof row.amount !== 'number' || !Number.isFinite(row.amount) || row.amount < 0) throw new Error(`Сумма ожидаемого поступления ${index + 1} некорректна.`);
    if (row.receivedAmount !== undefined && (typeof row.receivedAmount !== 'number' || !Number.isFinite(row.receivedAmount) || row.receivedAmount < 0)) throw new Error(`Сумма «receivedAmount» ожидаемого поступления ${index + 1} некорректна.`);
    if (row.confidence !== 'certain' && row.confidence !== 'uncertain') throw new Error(`Уверенность поступления ${index + 1} неизвестна.`);
    if (!['expected', 'received', 'cancelled'].includes(String(row.status))) throw new Error(`Статус поступления ${index + 1} неизвестен.`);
    if (row.expectedDate !== undefined && typeof row.expectedDate !== 'string') throw new Error('Дата ожидаемого поступления имеет неверный формат.');
  }
  return rows as unknown as ExpectedIncome[];
}

function validatePreorders(value: unknown): Preorder[] {
  const rows = validateBackupRows('предзаказы', value, ['title', 'layer', 'status']) as unknown as Record<string, unknown>[];
  for (const [index, row] of rows.entries()) {
    for (const field of ['totalAmount', 'paidAmount']) {
      if (typeof row[field] !== 'number' || !Number.isFinite(row[field]) || row[field] < 0) throw new Error(`Сумма «${field}» предзаказа ${index + 1} некорректна.`);
    }
    if ((row.paidAmount as number) > (row.totalAmount as number)) throw new Error(`Оплата предзаказа ${index + 1} превышает его полную стоимость.`);
    if (row.status === 'completed' && (row.paidAmount as number) < (row.totalAmount as number)) throw new Error(`Предзаказ ${index + 1} отмечен оплаченным до полной оплаты.`);
    if (!['future', 'available', 'active'].includes(String(row.layer))) throw new Error(`Слой предзаказа ${index + 1} неизвестен.`);
    if (!['open', 'completed', 'cancelled'].includes(String(row.status))) throw new Error(`Статус предзаказа ${index + 1} неизвестен.`);
    if (row.advanceAmount !== undefined && (typeof row.advanceAmount !== 'number' || !Number.isFinite(row.advanceAmount) || row.advanceAmount < 0 || row.advanceAmount > (row.totalAmount as number))) throw new Error(`Аванс предзаказа ${index + 1} имеет неверный формат.`);
    if (row.topUpDate !== undefined && !validateDate(row.topUpDate)) throw new Error(`Дата доплаты предзаказа ${index + 1} некорректна.`);
    if (row.expectedPaymentMonth !== undefined && (typeof row.expectedPaymentMonth !== 'string' || !/^\d{4}-(0[1-9]|1[0-2])$/.test(row.expectedPaymentMonth))) throw new Error(`Месяц доплаты предзаказа ${index + 1} некорректен.`);
    const validateDate = (value: unknown) => {
      if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
      const parsed = new Date(value + 'T00:00:00.000Z');
      return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
    };
    if (row.plannedDate !== undefined && !validateDate(row.plannedDate)) throw new Error(`Дата предзаказа ${index + 1} некорректна.`);
    if (row.scheduledPayments !== undefined) {
      if (!Array.isArray(row.scheduledPayments) || row.scheduledPayments.length > 100) throw new Error(`График доплат предзаказа ${index + 1} имеет неверный формат или слишком велик.`);
      const paymentIds = new Set<string>();
      for (const [paymentIndex, payment] of row.scheduledPayments.entries()) {
        if (!isObject(payment) || typeof payment.id !== 'string' || !payment.id.trim() || paymentIds.has(payment.id) || !validateDate(payment.date)) throw new Error(`Запись графика доплат ${paymentIndex + 1} предзаказа ${index + 1} имеет неверный формат.`);
        paymentIds.add(payment.id);
        if (typeof payment.amount !== 'number' || !Number.isFinite(payment.amount) || payment.amount <= 0) throw new Error(`Сумма доплаты ${paymentIndex + 1} предзаказа ${index + 1} некорректна.`);
        if (payment.paidAmount !== undefined && (typeof payment.paidAmount !== 'number' || !Number.isFinite(payment.paidAmount) || payment.paidAmount < 0 || payment.paidAmount > payment.amount)) throw new Error(`Оплаченная часть доплаты ${paymentIndex + 1} предзаказа ${index + 1} некорректна.`);
      }
    }
    if (row.description !== undefined && (typeof row.description !== 'string' || row.description.length > 4000)) throw new Error(`Описание предзаказа ${index + 1} слишком длинное или имеет неверный формат.`);
    if (row.contact !== undefined && (typeof row.contact !== 'string' || row.contact.length > 300)) throw new Error(`Контакт предзаказа ${index + 1} имеет неверный формат.`);
    if (row.photo !== undefined && (typeof row.photo !== 'string' || !row.photo.startsWith('data:image/') || row.photo.length > 12_000_000)) throw new Error(`Фото предзаказа ${index + 1} имеет неверный формат или слишком велико.`);
    if (row.link !== undefined) {
      if (typeof row.link !== 'string' || row.link.length > 2048) throw new Error(`Ссылка предзаказа ${index + 1} имеет неверный формат.`);
      let parsed: URL; try { parsed = new URL(row.link); } catch { throw new Error(`Ссылка предзаказа ${index + 1} имеет неверный формат.`); }
      if (!['https:', 'http:'].includes(parsed.protocol)) throw new Error(`Ссылка предзаказа ${index + 1} должна использовать HTTP(S).`);
    }
  }
  return rows as unknown as Preorder[];
}

function validateFinanceV2Settings(value: unknown): FinanceV2Settings[] {
  const rows = validateBackupRows('настройки Finance v2', value) as unknown as Record<string, unknown>[];
  for (const [index, row] of rows.entries()) {
    if (row.id !== 'main') throw new Error(`Настройки Finance v2 ${index + 1} имеют неизвестный идентификатор.`);
    if (!isObject(row.openingBalances) ||
        typeof row.openingBalances.life !== 'number' || !Number.isFinite(row.openingBalances.life) ||
        typeof row.openingBalances.collection !== 'number' || !Number.isFinite(row.openingBalances.collection)) {
      throw new Error('Начальные балансы Finance v2 имеют неверный формат.');
    }
    if (typeof row.reserveTarget !== 'number' || !Number.isFinite(row.reserveTarget) || row.reserveTarget < 0) throw new Error('Цель подушки Finance v2 имеет неверный формат.');
    if (row.reserveBalance !== undefined && (typeof row.reserveBalance !== 'number' || !Number.isFinite(row.reserveBalance) || row.reserveBalance < 0)) throw new Error('Фактическая сумма подушки Finance v2 имеет неверный формат.');
  }
  return rows as unknown as FinanceV2Settings[];
}

/** Parse and validate the complete backup before any IndexedDB write begins. */
export function parseBackup(json: string): ValidatedBackup {
  let root: unknown;
  try {
    root = JSON.parse(json) as unknown;
  } catch {
    throw new Error('Не удалось прочитать JSON-файл резервной копии.');
  }
  if (!isObject(root) || root.format !== 'project-hq-backup' || (root.version !== 1 && root.version !== 2 && root.version !== 3 && root.version !== 4) || !isObject(root.data)) {
    throw new Error('Файл не похож на резервную копию Project HQ.');
  }

  const data = root.data;
  if ((root.version === 3 || root.version === 4) && !Array.isArray(data.appSettings)) {
    throw new Error('В резервной копии v3 отсутствует раздел «настройки приложения».');
  }
  const projects = validateBackupRows('проекты', data.projects, ['title', 'status']);
  const tasks = validateBackupRows('задачи', data.tasks, ['title', 'status']);
  const ideas = validateBackupRows('идеи', data.ideas, ['title', 'status']);
  const waiting = validateBackupRows('ожидания', data.waiting, ['title', 'status']);
  const transactions = validateBackupRows('финансы', data.transactions, ['title', 'date', 'type', 'status']);

  for (const [index, transaction] of transactions.entries()) {
    if (transaction.currency !== undefined && transaction.currency !== 'RUB') {
      throw new Error(`Валюту операции ${index + 1} нельзя импортировать: Project HQ поддерживает только RUB.`);
    }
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
  const appSettings = validateAppSettings(data.appSettings);
  if (root.version === 4) {
    for (const field of ['balanceCheckpoints', 'expectedIncome', 'preorders', 'financeV2Settings']) {
      if (!Array.isArray(data[field])) throw new Error(`В резервной копии v4 отсутствует раздел «${field}».`);
    }
  }
  const balanceCheckpoints = root.version === 4 ? validateBalanceCheckpoints(data.balanceCheckpoints) : [];
  const expectedIncome = root.version === 4 ? validateExpectedIncome(data.expectedIncome) : [];
  const preorders = root.version === 4 ? validatePreorders(data.preorders) : [];
  const financeV2Settings = root.version === 4 ? validateFinanceV2Settings(data.financeV2Settings) : [];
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
    for (const field of ['monthlyLimit', 'collectionLimit', 'financialCushion']) {
      const value = settings[field];
      if (typeof value === 'number' && value < 0) {
        throw new Error(`Поле «${field}» в финансовых настройках ${index + 1} не может быть отрицательным.`);
      }
    }
  }

  return {
    projects: projects as unknown as Project[],
    tasks: tasks as unknown as Task[],
    ideas: ideas as unknown as Idea[],
    waiting: waiting as unknown as WaitingItem[],
    transactions: transactions as unknown as Transaction[],
    financeSettings: financeSettings as unknown as FinanceSettings[],
    appSettings,
    balanceCheckpoints,
    expectedIncome,
    preorders,
    financeV2Settings,
  };
}
