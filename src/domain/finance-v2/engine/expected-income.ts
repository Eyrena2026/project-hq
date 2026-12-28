import type { ActualOperation, ExpectedIncome } from '../types';

function remainingExpectedAmount(item: ExpectedIncome): number {
  const received = item.receivedAmount ?? 0;
  if (!Number.isFinite(item.amount) || item.amount < 0 || !Number.isFinite(received) || received < 0) {
    throw new Error('Суммы ожидаемого поступления должны быть конечными и неотрицательными.');
  }
  if (item.status !== 'expected') return 0;
  return Math.max(0, item.amount - received);
}

/** Create one stable factual income event per receipt; reusing receiptId is idempotent in calculateActual. */
export function createExpectedIncomeReceiptOperation(input: {
  expectedIncomeId: string;
  receiptId: string;
  date: string;
  amount: number;
}): ActualOperation {
  if (!input.expectedIncomeId.trim() || !input.receiptId.trim()) {
    throw new Error('Получение ожидаемого дохода должно иметь идентификаторы ожидания и платежа.');
  }
  if (!Number.isFinite(input.amount) || input.amount <= 0) {
    throw new Error('Сумма получения должна быть положительным конечным числом.');
  }
  return {
    id: 'expected-income:' + input.expectedIncomeId + ':receipt:' + input.receiptId,
    date: input.date,
    amount: input.amount,
    kind: 'income',
    scope: 'life',
  };
}

export function expectedIncomeRemaining(item: ExpectedIncome): number {
  return remainingExpectedAmount(item);
}
