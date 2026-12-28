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


export interface FinancePreferenceStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

/** Read legacy browser preferences; Dexie financeSettings remains the canonical store. */
export function readFinancePreferences(storage: Pick<FinancePreferenceStorage, 'getItem'>): {
  budgetLimits: BudgetLimits;
  financialCushion: number;
} {
  let rawLimits: unknown = null;
  let rawCushion: unknown = null;
  try {
    const savedLimits = storage.getItem('project-hq-budget-limits');
    rawLimits = savedLimits ? JSON.parse(savedLimits) as unknown : null;
  } catch {
    rawLimits = null;
  }
  try {
    const savedCushion = storage.getItem('project-hq-financial-cushion');
    rawCushion = savedCushion === null ? 0 : Number(savedCushion);
  } catch {
    rawCushion = 0;
  }
  return {
    budgetLimits: normalizeBudgetLimits(rawLimits),
    financialCushion: normalizeFinancialCushion(rawCushion),
  };
}

/** Mirror preferences only after the Dexie finance settings have loaded/saved successfully. */
export function writeFinancePreferences(
  storage: Pick<FinancePreferenceStorage, 'setItem'>,
  budgetLimits: BudgetLimits,
  financialCushion: number,
): void {
  storage.setItem('project-hq-budget-limits', JSON.stringify(normalizeBudgetLimits(budgetLimits)));
  storage.setItem('project-hq-financial-cushion', String(normalizeFinancialCushion(financialCushion)));
}
