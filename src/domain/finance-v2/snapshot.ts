import { calculateActual } from './engine/actual';
import { calculateHorizon } from './engine/horizon';
import type { FinanceSnapshotV2, FinanceV2SnapshotInput } from './types';

/** Compose independently calculated actual and horizon results; no balancing or repair is performed here. */
export function prepareFinanceSnapshotV2(input: FinanceV2SnapshotInput): FinanceSnapshotV2 {
  const actual = calculateActual(input.actual);
  const horizon = calculateHorizon(input.horizon, actual.collection.balance);
  return { actual, horizon };
}
