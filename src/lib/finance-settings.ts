export interface BudgetLimits {
  monthly: number;
  collection: number;
}

function nonNegativeFiniteNumber(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : 0;
}

/** Keep only the two user-configurable limits; the general budget is the sum of accounts. */
export function normalizeBudgetLimits(value: unknown): BudgetLimits {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return { monthly: 0, collection: 0 };
  }

  const settings = value as Record<string, unknown>;
  return {
    monthly: nonNegativeFiniteNumber(settings.monthly),
    collection: nonNegativeFiniteNumber(settings.collection),
  };
}

export function normalizeFinancialCushion(value: unknown): number {
  return nonNegativeFiniteNumber(value);
}
