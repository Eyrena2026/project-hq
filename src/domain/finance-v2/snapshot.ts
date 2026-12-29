import { calculateActual } from './engine/actual.ts';
import { calculateHorizon } from './engine/horizon.ts';
import type { FinanceSnapshotV2, FinanceV2SnapshotInput } from './types';

/** Compose independently calculated actual and horizon results; no balancing or repair is performed here. */
export function prepareFinanceSnapshotV2(input: FinanceV2SnapshotInput): FinanceSnapshotV2 {
  const actual = calculateActual(input.actual);
  const horizon = calculateHorizon(input.horizon, actual.collection.balance, actual.life.balance, actual.life.available);
  return { actual, horizon };
}
