import { db } from '../db/database.ts';
import { parseBackup } from './backup-validation.ts';
import type { EntityTable } from 'dexie';
import type { BaseRecord, EntityKind, EntityMap, FinanceSettings, Transaction } from '../types';
import type { BalanceCheckpoint, ExpectedIncome, FinanceV2Settings, Preorder } from '../domain/finance-v2/types';
import { normalizeBalanceCheckpoints, isValidCheckpointDate } from '../domain/finance-v2/engine/checkpoint.ts';
import { adaptLegacyTransactions } from '../domain/finance-v2/adapters/legacy-finance-adapter.ts';
import { calculateActual } from '../domain/finance-v2/engine/actual.ts';
import { createExpectedIncomeReceiptOperation } from '../domain/finance-v2/engine/expected-income.ts';
import { calculatePreorderActivationAmounts, createPreorderPaymentOperation, createPreorderRefundOperation, preorderRemainingAmount } from '../domain/finance-v2/engine/preorder.ts';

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
  return db.transaction('r', [db.projects, db.tasks, db.ideas, db.waiting, db.transactions, db.financeSettings, db.appSettings, db.balanceCheckpoints, db.expectedIncome, db.preorders, db.financeV2Settings], async () => {
    const [projects, tasks, ideas, waiting, transactions, financeSettings, appSettings, balanceCheckpoints, expectedIncome, preorders, financeV2Settings] = await Promise.all([
      db.projects.toArray(), db.tasks.toArray(), db.ideas.toArray(), db.waiting.toArray(),
      db.transactions.toArray(), db.financeSettings.toArray(), db.appSettings.toArray(),
      db.balanceCheckpoints.toArray(), db.expectedIncome.toArray(), db.preorders.toArray(), db.financeV2Settings.toArray(),
    ]);
    return JSON.stringify({ format: 'project-hq-backup', version: 4, exportedAt: now(), data: { projects, tasks, ideas, waiting, transactions, financeSettings, appSettings, balanceCheckpoints, expectedIncome, preorders, financeV2Settings } }, null, 2);
  });
}

export async function importBackup(json: string): Promise<FinanceSettings | undefined> {
  const { projects, tasks, ideas, waiting, transactions, financeSettings, appSettings, balanceCheckpoints, expectedIncome, preorders, financeV2Settings } = parseBackup(json);
  await db.transaction('rw', [db.projects, db.tasks, db.ideas, db.waiting, db.transactions, db.financeSettings, db.appSettings, db.balanceCheckpoints, db.expectedIncome, db.preorders, db.financeV2Settings], async () => {
    await Promise.all([
      db.projects.bulkPut(projects), db.tasks.bulkPut(tasks), db.ideas.bulkPut(ideas),
      db.waiting.bulkPut(waiting), db.transactions.bulkPut(transactions),
      db.financeSettings.bulkPut(financeSettings), db.appSettings.bulkPut(appSettings),
      db.balanceCheckpoints.bulkPut(balanceCheckpoints), db.expectedIncome.bulkPut(expectedIncome),
      db.preorders.bulkPut(preorders), db.financeV2Settings.bulkPut(financeV2Settings),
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


export interface FinanceV2StoredData {
  balanceCheckpoints: BalanceCheckpoint[];
  expectedIncome: ExpectedIncome[];
  preorders: Preorder[];
  settings?: FinanceV2Settings;
}

export async function getFinanceV2Data(): Promise<FinanceV2StoredData> {
  const [checkpointRows, expectedIncome, preorders, settings] = await Promise.all([
    db.balanceCheckpoints.toArray(),
    db.expectedIncome.toArray(),
    db.preorders.toArray(),
    db.financeV2Settings.get('main'),
  ]);
  return {
    balanceCheckpoints: normalizeBalanceCheckpoints(checkpointRows),
    expectedIncome,
    preorders,
    settings,
  };
}

export async function saveBalanceCheckpoint(value: BalanceCheckpoint): Promise<void> {
  const [checkpoint] = normalizeBalanceCheckpoints([value]);
  if (!checkpoint) throw new Error('Не удалось сохранить сверку: проверь контур, дату и числовые значения.');

  await db.transaction('rw', db.balanceCheckpoints, async () => {
    const sameScope = await db.balanceCheckpoints.where('scope').equals(checkpoint.scope).toArray();
    const existing = sameScope.find(row => row.date === checkpoint.date);
    await db.balanceCheckpoints.put({
      ...checkpoint,
      // One checkpoint per contour/day. Re-saving that day updates rather than poisoning reads.
      id: existing?.id ?? checkpoint.id,
    });
  });
}

export async function saveExpectedIncome(value: ExpectedIncome): Promise<void> {
  await db.expectedIncome.put(value);
}

export async function deleteExpectedIncome(id: string): Promise<void> {
  await db.expectedIncome.delete(id);
}

export async function recordScheduledPreorderPayment(input: { preorderId: string; paymentId: string; receiptId: string; date: string; amount: number }): Promise<{ created: boolean }> {
  if (!input.preorderId.trim() || !input.paymentId.trim() || !input.receiptId.trim() || !isValidCheckpointDate(input.date) || !Number.isFinite(input.amount) || input.amount <= 0) throw new Error('Проверь сумму и данные подтверждения доплаты.');
  const operationId = 'preorder:' + input.preorderId + ':scheduled-payment:' + input.paymentId + ':' + input.receiptId;
  return db.transaction('rw', [db.preorders, db.transactions, db.balanceCheckpoints, db.financeV2Settings], async () => {
    if (await db.transactions.get(operationId)) return { created: false };
    const item = await db.preorders.get(input.preorderId);
    if (!item || item.status !== 'open' || item.layer !== 'active') throw new Error('Активный предзаказ для доплаты не найден.');
    const payments = [...(item.scheduledPayments ?? [])];
    const index = payments.findIndex(payment => payment.id === input.paymentId);
    if (index < 0) throw new Error('Эта доплата больше не найдена в графике.');
    const payment = payments[index];
    const due = Math.max(0, payment.amount - (payment.paidAmount ?? 0));
    if (input.amount > due + 0.001) throw new Error('Сумма оплаты превышает остаток назначенной доплаты.');
    const [transactions, checkpoints, settings] = await Promise.all([db.transactions.toArray(), db.balanceCheckpoints.toArray(), db.financeV2Settings.get('main')]);
    const actual = calculateActual({ openingBalances: settings?.openingBalances ?? { life: 0, collection: 0 }, operations: adaptLegacyTransactions(transactions.filter(row => !row.deletedAt)), checkpoints: normalizeBalanceCheckpoints(checkpoints), monthlyLimit: 0, reserveTarget: settings?.reserveTarget ?? 0, reserveBalance: settings?.reserveBalance ?? 0 });
    if (input.amount > actual.collection.balance + 0.001) throw new Error('В фонде коллекции недостаточно фактических средств для этой доплаты.');
    const timestamp = now();
    const transaction: Transaction = { id: operationId, createdAt: timestamp, updatedAt: timestamp, deletedAt: null, title: 'Доплата · ' + item.title, amount: input.amount, currency: 'RUB', type: 'expense', status: 'paid', category: 'Коллекция', date: input.date, comment: 'Оплата по графику ' + payment.id + ' · предзаказ ' + item.id, account: 'collection' };
    payments[index] = { ...payment, paidAmount: (payment.paidAmount ?? 0) + input.amount };
    const paidAmount = item.paidAmount + input.amount;
    await db.transactions.add(transaction);
    await db.preorders.put({ ...item, paidAmount, scheduledPayments: payments, status: paidAmount >= item.totalAmount ? 'completed' : 'open' });
    return { created: true };
  });
}

export async function savePreorder(value: Preorder): Promise<void> {
  await db.preorders.put(value);
}

export async function saveFinanceV2Settings(value: FinanceV2Settings): Promise<void> {
  await db.financeV2Settings.put(value);
}

export async function recordExpectedIncomeReceipt(input: {
  expectedIncomeId: string; receiptId: string; date: string; amount: number;
}): Promise<{ created: boolean }> {
  const operation = createExpectedIncomeReceiptOperation(input);
  return db.transaction('rw', [db.expectedIncome, db.transactions], async () => {
    if (await db.transactions.get(operation.id)) return { created: false };
    const item = await db.expectedIncome.get(input.expectedIncomeId);
    if (!item || item.status !== 'expected') throw new Error('Ожидаемое поступление больше недоступно.');
    const remaining = Math.max(0, item.amount - (item.receivedAmount ?? 0));
    if (input.amount > remaining) throw new Error('Сумма получения превышает остаток ожидания.');
    const timestamp = now();
    const transaction: Transaction = {
      id: operation.id, createdAt: timestamp, updatedAt: timestamp, deletedAt: null,
      title: 'Получено · ' + item.title, amount: input.amount, currency: 'RUB',
      type: 'income', status: 'paid', category: 'Ожидаемое поступление',
      date: input.date, comment: 'Частичное получение ожидания ' + item.id, account: 'free',
    };
    const receivedAmount = (item.receivedAmount ?? 0) + input.amount;
    await db.transactions.add(transaction);
    await db.expectedIncome.put({
      ...item, receivedAmount,
      status: receivedAmount >= item.amount ? 'received' : 'expected',
    });
    return { created: true };
  });
}

export async function recordPreorderPayment(input: {
  preorderId: string; paymentId: string; date: string; amount: number;
}): Promise<{ created: boolean }> {
  const operation = createPreorderPaymentOperation(input);
  return db.transaction('rw', [db.preorders, db.transactions], async () => {
    if (await db.transactions.get(operation.id)) return { created: false };
    const item = await db.preorders.get(input.preorderId);
    if (!item || item.status !== 'open' || (item.layer !== 'active' && item.layer !== 'available')) throw new Error('Предзаказ для оплаты не найден.');
    const remaining = preorderRemainingAmount(item);
    if (input.amount > remaining) throw new Error('Сумма оплаты превышает остаток предзаказа.');
    const timestamp = now();
    const transaction: Transaction = {
      id: operation.id, createdAt: timestamp, updatedAt: timestamp, deletedAt: null,
      title: 'Оплата · ' + item.title, amount: input.amount, currency: 'RUB',
      type: 'expense', status: 'paid', category: 'Коллекция',
      date: input.date, comment: 'Оплата предзаказа ' + item.id, account: 'collection',
    };
    await db.transactions.add(transaction);
    const paidAmount = item.paidAmount + input.amount;
    let remainingPayment = input.amount;
    const scheduledPayments = [...(item.scheduledPayments ?? [])]
      .sort((a, b) => a.date.localeCompare(b.date))
      .map(payment => {
        const due = Math.max(0, payment.amount - (payment.paidAmount ?? 0));
        const applied = Math.min(due, remainingPayment);
        remainingPayment -= applied;
        return applied > 0 ? { ...payment, paidAmount: (payment.paidAmount ?? 0) + applied } : payment;
      });
    await db.preorders.put({
      ...item,
      layer: 'active',
      paidAmount,
      scheduledPayments,
      status: paidAmount >= item.totalAmount ? 'completed' : 'open',
    });
    return { created: true };
  });
}

export async function recordPreorderActivation(input: { preorderId: string; activationId: string; date: string; advanceAmount: number; topUpDate: string }): Promise<{ created: boolean }> {
  if (!input.preorderId.trim() || !input.activationId.trim() || !isValidCheckpointDate(input.date) || (input.topUpDate && !isValidCheckpointDate(input.topUpDate))) throw new Error('Проверь даты и идентификаторы активации предзаказа.');
  if (!Number.isFinite(input.advanceAmount) || input.advanceAmount < 0) throw new Error('Аванс должен быть неотрицательной суммой.');
  const operationId = 'preorder:' + input.preorderId + ':activation:' + input.activationId;
  return db.transaction('rw', [db.preorders, db.transactions, db.balanceCheckpoints, db.financeV2Settings], async () => {
    if (await db.transactions.get(operationId)) return { created: false };
    const item = await db.preorders.get(input.preorderId);
    if (!item || item.status !== 'open') throw new Error('Предзаказ для активации не найден.');
    if (item.layer !== 'available') return { created: false };
    const remaining = preorderRemainingAmount(item);
    const activationAmounts = calculatePreorderActivationAmounts({ totalAmount: item.totalAmount, quantity: item.quantity ?? 1, advanceAmount: input.advanceAmount, advanceMode: item.advanceMode ?? 'total' });
    if (activationAmounts.advanceTotal > remaining + 0.001) throw new Error('Аванс превышает остаток предзаказа.');
    const scheduled = (item.scheduledPayments ?? []).reduce((sum, payment) => sum + Math.max(0, payment.amount - (payment.paidAmount ?? 0)), 0);
    const dueAmount = activationAmounts.remainder;
    if (scheduled > dueAmount + 0.001) throw new Error('Существующий график доплат превышает остаток после аванса.');
    const newDueAmount = Math.max(0, dueAmount - scheduled);
    if (newDueAmount > 0 && (!input.topUpDate || input.topUpDate <= input.date)) throw new Error('Укажи дату доплаты позже даты активации.');
    const [transactions, checkpoints, settings] = await Promise.all([db.transactions.toArray(), db.balanceCheckpoints.toArray(), db.financeV2Settings.get('main')]);
    const actual = calculateActual({ openingBalances: settings?.openingBalances ?? { life: 0, collection: 0 }, operations: adaptLegacyTransactions(transactions.filter(row => !row.deletedAt)), checkpoints: normalizeBalanceCheckpoints(checkpoints), monthlyLimit: 0, reserveTarget: settings?.reserveTarget ?? 0, reserveBalance: settings?.reserveBalance ?? 0 });
    if (activationAmounts.advanceTotal > actual.collection.balance + 0.001) throw new Error('В фонде коллекции недостаточно средств для аванса.');
    const timestamp = now();
    if (activationAmounts.advanceTotal > 0) await db.transactions.add({ id: operationId, createdAt: timestamp, updatedAt: timestamp, deletedAt: null, title: 'Аванс · ' + item.title, amount: activationAmounts.advanceTotal, currency: 'RUB', type: 'expense', status: 'paid', category: 'Коллекция', date: input.date, comment: 'Активация предзаказа ' + item.id, account: 'collection' });
    const scheduledPayments = [...(item.scheduledPayments ?? [])];
    if (newDueAmount > 0) scheduledPayments.push({ id: input.activationId + ':due', date: input.topUpDate, amount: newDueAmount });
    const paidAmount = item.paidAmount + activationAmounts.advanceTotal;
    await db.preorders.put({ ...item, layer: 'active', paidAmount, advanceAmount: activationAmounts.advanceTotal, advanceMode: 'total', topUpDate: input.topUpDate || undefined, expectedPaymentMonth: input.topUpDate ? input.topUpDate.slice(0, 7) : item.expectedPaymentMonth, scheduledPayments, status: paidAmount >= item.totalAmount ? 'completed' : 'open' });
    return { created: true };
  });
}

export async function recordPreorderRefund(input: {
  preorderId: string; refundId: string; date: string; amount: number;
}): Promise<{ created: boolean }> {
  const operation = createPreorderRefundOperation(input);
  return db.transaction('rw', [db.preorders, db.transactions], async () => {
    if (await db.transactions.get(operation.id)) return { created: false };
    const item = await db.preorders.get(input.preorderId);
    if (!item) throw new Error('Предзаказ не найден.');
    if (input.amount > item.paidAmount) throw new Error('Сумма возврата превышает фактически оплаченную сумму.');
    const timestamp = now();
    const transaction: Transaction = {
      id: operation.id, createdAt: timestamp, updatedAt: timestamp, deletedAt: null,
      title: 'Возврат · ' + item.title, amount: input.amount, currency: 'RUB',
      type: 'refund', status: 'paid', category: 'Коллекция',
      date: input.date, comment: 'Возврат по предзаказу ' + item.id, account: 'collection',
    };
    await db.transactions.add(transaction);
    const paidAmount = item.paidAmount - input.amount;
    let refundToAllocate = input.amount;
    const scheduledPayments = [...(item.scheduledPayments ?? [])]
      .sort((a, b) => b.date.localeCompare(a.date))
      .map(payment => {
        const scheduledPaid = payment.paidAmount ?? 0;
        const reversed = Math.min(scheduledPaid, refundToAllocate);
        refundToAllocate -= reversed;
        return reversed > 0 ? { ...payment, paidAmount: scheduledPaid - reversed } : payment;
      });
    await db.preorders.put({ ...item, paidAmount, scheduledPayments, status: paidAmount < item.totalAmount ? 'open' : item.status });
    return { created: true };
  });
}
