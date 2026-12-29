import { latestCheckpoint, normalizeBalanceCheckpoints } from './checkpoint.ts';
import type {
  ActualOperation,
  BalanceCheckpoint,
  FinanceV2Actual,
  FinanceV2ActualInput,
  FinanceV2Scope,
} from '../types';

function assertFiniteNumber(value: number, label: string): void {
  if (!Number.isFinite(value)) throw new Error(label + ' должен быть конечным числом.');
}

function assertNonNegative(value: number, label: string): void {
  assertFiniteNumber(value, label);
  if (value < 0) throw new Error(label + ' не может быть отрицательным.');
}

function assertDate(value: string, label: string): void {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new Error(label + ' должен иметь формат YYYY-MM-DD.');
  const parsed = new Date(value + 'T00:00:00.000Z');
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value) {
    throw new Error(label + ' содержит некорректную дату.');
  }
}

function uniqueOperations(operations: readonly ActualOperation[]): ActualOperation[] {
  const byId = new Map<string, ActualOperation>();
  for (const operation of operations) {
    if (!operation.id.trim()) throw new Error('Фактическая операция должна иметь id.');
    assertDate(operation.date, 'Дата фактической операции');
    assertNonNegative(operation.amount, 'Сумма фактической операции');
    const existing = byId.get(operation.id);
    if (existing) {
      if (JSON.stringify(existing) !== JSON.stringify(operation)) {
        throw new Error('Операции с одинаковым id содержат разные данные: ' + operation.id);
      }
      continue;
    }
    byId.set(operation.id, operation);
  }
  return [...byId.values()].sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
}

function operationAffectsScope(operation: ActualOperation, scope: FinanceV2Scope): boolean {
  if (operation.kind === 'transfer') return operation.from === scope || operation.to === scope;
  return operation.scope === scope;
}

function applyOperation(balance: number, operation: ActualOperation, scope: FinanceV2Scope): number {
  if (operation.kind === 'transfer') {
    if (operation.from === scope) return balance - operation.amount;
    if (operation.to === scope) return balance + operation.amount;
    return balance;
  }
  if (operation.scope !== scope) return balance;
  if (operation.kind === 'income' || operation.kind === 'sideIncome' || operation.kind === 'refund') return balance + operation.amount;
  return balance - operation.amount;
}

function calculateScopeBalance(
  scope: FinanceV2Scope,
  openingBalance: number,
  operations: readonly ActualOperation[],
  checkpoints: readonly BalanceCheckpoint[],
): { balance: number; lastCheckpointDate?: string } {
  const checkpoint = latestCheckpoint(checkpoints, scope);
  let balance = checkpoint ? checkpoint.actualBalance : openingBalance;

  for (const operation of operations) {
    if (!operationAffectsScope(operation, scope)) continue;
    // A checkpoint is the opening balance for its date; same-day operations follow it.
    if (checkpoint && operation.date < checkpoint.date) continue;
    balance = applyOperation(balance, operation, scope);
  }

  return {
    balance,
    ...(checkpoint ? { lastCheckpointDate: checkpoint.date } : {}),
  };
}

/** Pure factual ledger calculation. It intentionally has no dependency on horizon types or data. */
export function calculateActual(input: FinanceV2ActualInput): FinanceV2Actual {
  assertFiniteNumber(input.openingBalances.life, 'Начальный баланс Жизни');
  assertFiniteNumber(input.openingBalances.collection, 'Начальный баланс Коллекции');
  assertNonNegative(input.monthlyLimit, 'Месячный ориентир');
  assertNonNegative(input.reserveTarget, 'Цель подушки');
  const reserveBalance = input.reserveBalance ?? 0;
  assertNonNegative(reserveBalance, 'Фактическая сумма подушки');

  // Persisted checkpoints are normalized before calculation; malformed legacy rows are ignored.
  const checkpoints = normalizeBalanceCheckpoints(input.checkpoints ?? []);
  const operations = uniqueOperations(input.operations);

  const life = calculateScopeBalance('life', input.openingBalances.life, operations, checkpoints);
  const collection = calculateScopeBalance('collection', input.openingBalances.collection, operations, checkpoints);
  const budgetMonth = input.budgetMonth ?? new Date().toISOString().slice(0, 7);
  if (!/^\d{4}-\d{2}$/.test(budgetMonth)) throw new Error('Месяц бюджета должен иметь формат YYYY-MM.');
  const sideIncomeTotal = operations.reduce((sum, operation) => sum + (operation.kind === 'sideIncome' && operation.scope === 'life' && operation.date.slice(0, 7) === budgetMonth ? operation.amount : 0), 0);
  const lifeBudget = input.monthlyLimit + sideIncomeTotal;
  const available = Math.max(0, life.balance - reserveBalance);
  const reserveDeficit = Math.max(0, input.reserveTarget - reserveBalance);

  return {
    life: {
      balance: life.balance,
      monthlyLimit: input.monthlyLimit,
      budget: lifeBudget,
      reserveTarget: input.reserveTarget,
      reserveBalance,
      available,
      reserveDeficit,
      ...(life.lastCheckpointDate ? { lastCheckpointDate: life.lastCheckpointDate } : {}),
    },
    collection: {
      balance: collection.balance,
      ...(collection.lastCheckpointDate ? { lastCheckpointDate: collection.lastCheckpointDate } : {}),
    },
    totalBalance: life.balance + collection.balance,
  };
}
