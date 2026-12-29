import type { FinanceSnapshotV2 } from './types';

export function financeV2InvariantViolations(snapshot: FinanceSnapshotV2): string[] {
  const violations: string[] = [];
  const { actual, horizon } = snapshot;
  const expectedTotal = actual.life.balance + actual.collection.balance;

  if (actual.totalBalance !== expectedTotal) {
    violations.push('totalBalance должен равняться сумме Жизни и Коллекции.');
  }
  if (actual.life.available !== Math.max(0, actual.life.balance - actual.life.reserveBalance)) {
    violations.push('available не соответствует балансу Жизни и фактическому конверту подушки.');
  }
  if (actual.life.reserveDeficit !== Math.max(0, actual.life.reserveTarget - actual.life.reserveBalance)) {
    violations.push('reserveDeficit не соответствует разнице цели и фактического конверта подушки.');
  }

  const expectedRemaining = horizon.collection.preorders
    .filter(item => item.layer === 'active' && item.status === 'open')
    .reduce((sum, item) => sum + Math.max(0, item.totalAmount - item.paidAmount), 0);
  if (horizon.collection.remainingPayments !== expectedRemaining) {
    violations.push('remainingPayments должен включать только остатки active/open предзаказов.');
  }
  if (horizon.collection.projectedBalance !== actual.collection.balance - horizon.collection.remainingPayments) {
    violations.push('projectedBalance должен равняться фактическому фонду минус оставшиеся доплаты.');
  }
  return violations;
}

export function assertFinanceV2Invariants(snapshot: FinanceSnapshotV2): void {
  const violations = financeV2InvariantViolations(snapshot);
  if (violations.length) throw new Error('Нарушены инварианты Finance v2: ' + violations.join(' '));
}
