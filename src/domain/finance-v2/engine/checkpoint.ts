import type { BalanceCheckpoint, FinanceV2Scope } from '../types';

export function isValidCheckpointDate(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\\d{4}-\\d{2}-\\d{2}$/.test(value)) return false;
  const parsed = new Date(value + 'T00:00:00.000Z');
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

/** Empty input is not zero; an explicit "0" remains a valid balance. */
export function parseCheckpointBalance(raw: string): number {
  if (typeof raw !== 'string' || raw.trim() === '') {
    throw new Error('Укажи фактический остаток.');
  }
  const value = Number(raw.trim());
  if (!Number.isFinite(value)) throw new Error('Фактический остаток должен быть конечным числом.');
  return value;
}

/**
 * IndexedDB and imported backups are runtime data, not trusted TypeScript values.
 * Drop malformed rows and collapse same-scope/same-day duplicates deterministically
 * so a single stale checkpoint can never break a whole screen render.
 */
export function normalizeBalanceCheckpoints(value: unknown): BalanceCheckpoint[] {
  if (!Array.isArray(value)) return [];
  const byScopeAndDate = new Map<string, BalanceCheckpoint>();

  for (const candidate of value) {
    if (!candidate || typeof candidate !== 'object') continue;
    const row = candidate as Record<string, unknown>;
    if (typeof row.id !== 'string' || row.id.trim() === '') continue;
    if (row.scope !== 'life' && row.scope !== 'collection') continue;
    if (!isValidCheckpointDate(row.date)) continue;
    if (typeof row.actualBalance !== 'number' || !Number.isFinite(row.actualBalance)) continue;
    if (typeof row.previousCalculatedBalance !== 'number' || !Number.isFinite(row.previousCalculatedBalance)) continue;

    const checkpoint: BalanceCheckpoint = {
      id: row.id,
      scope: row.scope,
      date: row.date,
      actualBalance: row.actualBalance,
      previousCalculatedBalance: row.previousCalculatedBalance,
      ...(typeof row.comment === 'string' ? { comment: row.comment } : {}),
    };
    byScopeAndDate.set(checkpoint.scope + ':' + checkpoint.date, checkpoint);
  }

  return [...byScopeAndDate.values()].sort(
    (a, b) => a.date.localeCompare(b.date) || a.scope.localeCompare(b.scope) || a.id.localeCompare(b.id),
  );
}

export function checkpointDelta(checkpoint: Pick<BalanceCheckpoint, 'actualBalance' | 'previousCalculatedBalance'>): number {
  const actual = checkpoint?.actualBalance;
  const previous = checkpoint?.previousCalculatedBalance;
  return typeof actual === 'number' && Number.isFinite(actual)
    && typeof previous === 'number' && Number.isFinite(previous)
    ? actual - previous
    : 0;
}

export function latestCheckpoint(
  checkpoints: readonly BalanceCheckpoint[],
  scope: FinanceV2Scope,
): BalanceCheckpoint | undefined {
  const matching = normalizeBalanceCheckpoints(checkpoints).filter(checkpoint => checkpoint.scope === scope);
  return matching[matching.length - 1];
}
