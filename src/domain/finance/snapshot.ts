import type { Transaction } from '../../types';
import { financeTotals } from '../../lib/finance.ts';

export interface FinanceSnapshotInput {
  transactions: Transaction[];
  budgetLimits: { monthly: number; collection: number };
  financialCushion: number;
  /** Injectable local date keeps month selection deterministic in tests. */
  now?: Date;
}

export function currentFinanceMonth(now: Date = new Date()): string {
  return now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0');
}

/**
 * Shared, read-only finance view model for Dashboard and FinancePage.
 * Account totals remain calculated by financeTotals so rollover, transfers,
 * refunds, and historical month handling have one source of truth.
 */
export function prepareFinanceSnapshot({
  transactions,
  budgetLimits,
  financialCushion,
  now = new Date(),
}: FinanceSnapshotInput) {
  const monthKey = currentFinanceMonth(now);
  const totals = financeTotals(transactions, monthKey, budgetLimits.monthly);
  const planned = transactions
    .filter(t => t.type === 'plannedExpense' && t.status === 'planned')
    .reduce((sum, t) => sum + t.amount, 0);

  return {
    monthKey,
    totals,
    planned,
    budgetLimits: {
      monthly: budgetLimits.monthly,
      collection: budgetLimits.collection,
    },
    financialCushion,
  };
}
