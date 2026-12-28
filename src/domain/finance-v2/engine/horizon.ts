import { expectedIncomeRemaining } from './expected-income.ts';
import { withPreorderRemainingAmount } from './preorder.ts';
import type { FinanceV2Horizon, FinanceV2HorizonInput } from '../types';

/** Calculates forecast data only; the collection balance is supplied as a read-only projection base. */
export function calculateHorizon(
  input: FinanceV2HorizonInput,
  actualCollectionBalance: number,
): FinanceV2Horizon {
  if (!Number.isFinite(actualCollectionBalance)) {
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
