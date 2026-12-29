import { adaptLegacyTransactions } from './adapters/legacy-finance-adapter.ts';
import { prepareFinanceSnapshotV2 } from './snapshot.ts';
import type { BalanceCheckpoint, ExpectedIncome, FinanceV2Settings, Preorder } from './types';
import type { Transaction } from '../../types';

export interface CollectionValidationData {
  balanceCheckpoints: BalanceCheckpoint[];
  expectedIncome: ExpectedIncome[];
  preorders: Preorder[];
  settings?: FinanceV2Settings;
}

/**
 * Resolve the collection account from the same Finance v2 factual snapshot
 * shown by the Finance and Dashboard screens. Legacy totals are deliberately
 * not used as a fallback: checkpoints/opening balances may exist without a
 * corresponding legacy transaction.
 */
export function getLifeBalanceForValidation({
  transactions, financeV2, monthlyLimit, excludeTransactionId,
}: { transactions: Transaction[]; financeV2: CollectionValidationData; monthlyLimit: number; excludeTransactionId?: string }): number {
  const settings = financeV2.settings;
  const snapshot = prepareFinanceSnapshotV2({ actual: {
    openingBalances: settings?.openingBalances ?? { life: 0, collection: 0 },
    operations: adaptLegacyTransactions(transactions.filter(item => !excludeTransactionId || item.id !== excludeTransactionId)),
    checkpoints: financeV2.balanceCheckpoints, monthlyLimit,
    reserveTarget: settings?.reserveTarget ?? 0, reserveBalance: settings?.reserveBalance ?? 0,
  }, horizon: { expectedIncome: financeV2.expectedIncome, preorders: financeV2.preorders } });
  return snapshot.actual.life.available;
}

export function getCollectionBalanceForValidation({
  transactions,
  financeV2,
  monthlyLimit,
  excludeTransactionId,
}: {
  transactions: Transaction[];
  financeV2: CollectionValidationData;
  monthlyLimit: number;
  excludeTransactionId?: string;
}): number {
  const settings = financeV2.settings;
  const snapshot = prepareFinanceSnapshotV2({
    actual: {
      openingBalances: settings?.openingBalances ?? { life: 0, collection: 0 },
      operations: adaptLegacyTransactions(
        transactions.filter(item => !excludeTransactionId || item.id !== excludeTransactionId),
      ),
      checkpoints: financeV2.balanceCheckpoints,
      monthlyLimit,
      reserveTarget: settings?.reserveTarget ?? 0,
      reserveBalance: settings?.reserveBalance ?? 0,
    },
    horizon: {
      expectedIncome: financeV2.expectedIncome,
      preorders: financeV2.preorders,
    },
  });
  return snapshot.actual.collection.balance;
}
