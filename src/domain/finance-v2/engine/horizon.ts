import { expectedIncomeRemaining } from './expected-income.ts';
import { withPreorderRemainingAmount } from './preorder.ts';
import type { FinanceV2Horizon, FinanceV2HorizonInput, Preorder } from '../types';

/** Sum payments only for open active preorders; completed/cancelled orders are closed history. */
export function activePreorderPaidTotal(preorders: readonly Preorder[]): number {
  return preorders
    .filter(item => item.layer === 'active' && item.status === 'open')
    .reduce((sum, item) => sum + Math.max(0, item.paidAmount), 0);
}

/** Calculates forecast data only; the collection balance is supplied as a read-only projection base. */
export function calculateHorizon(
  input: FinanceV2HorizonInput,
  actualCollectionBalance: number,
  actualLifeBalance = 0,
  actualLifeAvailable = actualLifeBalance,
): FinanceV2Horizon {
  if (!Number.isFinite(actualCollectionBalance) || !Number.isFinite(actualLifeBalance) || !Number.isFinite(actualLifeAvailable)) {
    throw new Error('Фактический баланс Коллекции для прогноза должен быть конечным числом.');
  }

  const expectedIncome = input.expectedIncome.map(item => ({ ...item }));
  const preorders = input.preorders.map(withPreorderRemainingAmount);
  const expectedIncomeTotal = expectedIncome.reduce((sum, item) => sum + expectedIncomeRemaining(item), 0);
  const expectedIncomeCount = expectedIncome.filter(item => expectedIncomeRemaining(item) > 0).length;
  const remainingPayments = preorders
    .filter(item => item.layer === 'active' && item.status === 'open')
    .reduce((sum, item) => sum + item.remainingAmount, 0);

  return {
    life: { projectedBalance: actualLifeAvailable + expectedIncomeTotal },
    expectedIncome: {
      items: expectedIncome,
      total: expectedIncomeTotal,
      count: expectedIncomeCount,
    },
    collection: {
      preorders,
      remainingPayments,
      projectedBalance: actualCollectionBalance - remainingPayments,
    },
  };
}
