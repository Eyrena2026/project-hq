import type { ActualOperation, Preorder, PreorderWithRemainingAmount } from '../types';

export function calculatePreorderActivationAmounts(input: {
  totalAmount: number; quantity?: number; advanceAmount: number; advanceMode?: Preorder['advanceMode'];
}): { total: number; advanceTotal: number; remainder: number } {
  const quantity = input.quantity ?? 1;
  if (!Number.isFinite(input.totalAmount) || input.totalAmount < 0) throw new Error('Полная стоимость заказа должна быть конечной и неотрицательной.');
  if (!Number.isInteger(quantity) || quantity < 1) throw new Error('Количество товара должно быть целым числом не меньше 1.');
  if (!Number.isFinite(input.advanceAmount) || input.advanceAmount < 0) throw new Error('Аванс должен быть неотрицательной конечной суммой.');
  const mode = input.advanceMode ?? 'total';
  const requestedAdvanceTotal = mode === 'per-unit' ? input.advanceAmount * quantity : mode === 'percent' ? input.totalAmount * input.advanceAmount / 100 : input.advanceAmount;
  // Live form previews must remain render-safe even while the user temporarily enters
  // an advance larger than the order total (or a percentage above 100%).
  const advanceTotal = Number.isFinite(requestedAdvanceTotal) ? Math.max(0, requestedAdvanceTotal) : Number.MAX_SAFE_INTEGER;
  return { total: input.totalAmount, advanceTotal, remainder: Math.max(0, input.totalAmount - advanceTotal) };
}

export function preorderRemainingAmount(preorder: Pick<Preorder, 'totalAmount' | 'paidAmount'>): number {
  if (!Number.isFinite(preorder.totalAmount) || preorder.totalAmount < 0) {
    throw new Error('Полная стоимость предзаказа должна быть конечной и неотрицательной.');
  }
  if (!Number.isFinite(preorder.paidAmount) || preorder.paidAmount < 0) {
    throw new Error('Оплаченная сумма предзаказа должна быть конечной и неотрицательной.');
  }
  return Math.max(0, preorder.totalAmount - preorder.paidAmount);
}

export function withPreorderRemainingAmount(preorder: Preorder): PreorderWithRemainingAmount {
  return { ...preorder, remainingAmount: preorderRemainingAmount(preorder) };
}

export function createPreorderPaymentOperation(input: {
  preorderId: string;
  paymentId: string;
  date: string;
  amount: number;
}): ActualOperation {
  if (!input.preorderId.trim() || !input.paymentId.trim()) {
    throw new Error('Оплата предзаказа должна иметь идентификаторы предзаказа и платежа.');
  }
  if (!Number.isFinite(input.amount) || input.amount <= 0) {
    throw new Error('Сумма оплаты должна быть положительным конечным числом.');
  }
  return {
    id: 'preorder:' + input.preorderId + ':payment:' + input.paymentId,
    date: input.date,
    amount: input.amount,
    kind: 'expense',
    scope: 'collection',
  };
}

export function createPreorderRefundOperation(input: {
  preorderId: string;
  refundId: string;
  date: string;
  amount: number;
}): ActualOperation {
  if (!input.preorderId.trim() || !input.refundId.trim()) {
    throw new Error('Возврат предзаказа должен иметь идентификаторы предзаказа и возврата.');
  }
  if (!Number.isFinite(input.amount) || input.amount <= 0) {
    throw new Error('Сумма возврата должна быть положительным конечным числом.');
  }
  return {
    id: 'preorder:' + input.preorderId + ':refund:' + input.refundId,
    date: input.date,
    amount: input.amount,
    kind: 'refund',
    scope: 'collection',
  };
}
