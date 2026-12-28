import type { BalanceCheckpoint, FinanceV2Scope } from '../types';

export function checkpointDelta(checkpoint: Pick<BalanceCheckpoint, 'actualBalance' | 'previousCalculatedBalance'>): number {
  return checkpoint.actualBalance - checkpoint.previousCalculatedBalance;
}

export function latestCheckpoint(
  checkpoints: readonly BalanceCheckpoint[],
  scope: FinanceV2Scope,
): BalanceCheckpoint | undefined {
  const matching = checkpoints.filter(checkpoint => checkpoint.scope === scope);
  const seenDates = new Set<string>();

  for (const checkpoint of matching) {
    if (seenDates.has(checkpoint.date)) {
      throw new Error('Для одного контура нельзя задавать две контрольные точки на одну дату.');
    }
    seenDates.add(checkpoint.date);
  }

  return matching.reduce<BalanceCheckpoint | undefined>((latest, checkpoint) => {
    if (!latest || checkpoint.date > latest.date) return checkpoint;
    return latest;
  }, undefined);
}
