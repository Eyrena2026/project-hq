import type { Transaction } from '../../types';

export type FinanceAccount = 'free' | 'monthly' | 'collection';

export interface FinanceOperationValidationInput {
  transactions: Transaction[];
  operation: Transaction;
  monthlyLimit: number;
  /** Stable creation timestamp; preserved when editing an existing operation. */
  createdAt: string;
}

export type FinanceOperationValidation =
  | { valid: true }
  | { valid: false; error: string };

const accountNames: Record<FinanceAccount, string> = {
  free: 'свободных средствах',
  monthly: 'месячном бюджете',
  collection: 'бюджете коллекции',
};

/**
 * Validates paid outflows against the selected account at the operation's
 * chronological position. The edited row is replaced, never counted twice.
 * Transfers debit only their source for validation; financeTotals keeps their
 * overall balance neutral by crediting the destination in the same operation.
 */
export function validateFinanceOperation({
  transactions,
  operation,
  monthlyLimit,
  createdAt,
}: FinanceOperationValidationInput): FinanceOperationValidation {
  if (!(Number.isFinite(operation.amount) && operation.amount > 0)) {
    return { valid: false, error: 'Укажи сумму больше нуля.' };
  }

  if (operation.status !== 'paid' ||
      (operation.type !== 'expense' && operation.type !== 'plannedExpense' && operation.type !== 'transfer')) {
    return { valid: true };
  }

  const source = operation.account;
  if (source !== 'free' && source !== 'monthly' && source !== 'collection') {
    return { valid: false, error: 'Выбери бюджет, из которого списать средства.' };
  }

  if (operation.type === 'transfer') {
    const destination = operation.targetAccount;
    if (destination !== 'free' && destination !== 'monthly' && destination !== 'collection') {
      return { valid: false, error: 'Выбери бюджет, в который перевести средства.' };
    }
    if (destination === source) {
      return { valid: false, error: 'Выбери другой бюджет для перевода.' };
    }
  }

  if (!/^\d{4}-\d{2}-\d{2}$/.test(operation.date)) {
    return { valid: false, error: 'Укажи корректную дату операции.' };
  }

  const existing = transactions.filter(item => !operation.id || item.id !== operation.id);
  const monthKey = operation.date.slice(0, 7);
  const { financeTotals } = requireFinanceTotals();
  const before = financeTotals(existing, monthKey, monthlyLimit, {
    date: operation.date,
    createdAt,
  });
  const available = before[source];

  if (available + 0.001 < operation.amount) {
    return {
      valid: false,
      error: `Недостаточно средств в ${accountNames[source]}. Сначала пополни его переводом.`,
    };
  }

  return { valid: true };
}

function requireFinanceTotals(): typeof import('../../lib/finance') {
  // Kept as a small indirection so the finance-domain boundary owns validation.
  return financeModule;
}

import * as financeModule from '../../lib/finance';
