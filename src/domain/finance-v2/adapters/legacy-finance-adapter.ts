import type { Transaction } from '../../../types';
import type { ActualOperation, FinanceV2OpeningBalances, FinanceV2Scope } from '../types';

type LegacyAccount = NonNullable<Transaction['account']>;

function legacyScope(account: LegacyAccount | undefined, category: string): FinanceV2Scope {
  if (account === 'collection') return 'collection';
  if (account === 'free' || account === 'monthly') return 'life';
  return (category || '').trim().toLocaleLowerCase('ru-RU') === 'коллекция' ? 'collection' : 'life';
}

function legacyTransferScope(account: LegacyAccount | undefined, fallback: LegacyAccount): FinanceV2Scope {
  return account === 'collection' || fallback === 'collection' ? 'collection' : 'life';
}

/** Read-only adapter. It mirrors legacy account inference without changing the source transactions. */
export function adaptLegacyTransactions(transactions: readonly Transaction[]): ActualOperation[] {
  const operations: ActualOperation[] = [];

  for (const transaction of transactions) {
    if (transaction.status !== 'paid') continue;
    const amount = Math.max(0, Number(transaction.amount) || 0);

    if (transaction.type === 'income' || transaction.type === 'sideIncome') {
      operations.push({
        id: 'legacy:' + transaction.id,
        date: transaction.date,
        amount,
        kind: transaction.type === 'sideIncome' ? 'sideIncome' : 'income',
        scope: transaction.type === 'sideIncome' ? 'life' : legacyScope(transaction.account, transaction.category),
      });
    } else if (transaction.type === 'expense' || transaction.type === 'plannedExpense') {
      operations.push({
        id: 'legacy:' + transaction.id,
        date: transaction.date,
        amount,
        kind: 'expense',
        scope: legacyScope(transaction.account, transaction.category),
      });
    } else if (transaction.type === 'refund') {
      operations.push({
        id: 'legacy:' + transaction.id,
        date: transaction.date,
        amount,
        kind: 'refund',
        scope: transaction.account === 'collection' ? 'collection' : 'life',
      });
    } else if (transaction.type === 'transfer') {
      const from = legacyTransferScope(transaction.account, 'free');
      const to = legacyTransferScope(transaction.targetAccount, 'monthly');
      if (from === to) continue;
      operations.push({
        id: 'legacy:' + transaction.id,
        date: transaction.date,
        amount,
        kind: 'transfer',
        from,
        to,
      });
    }
    // Legacy reserve rows were ignored by financeTotals; preserve that behavior in the adapter.
  }

  return operations;
}

export function createLegacyOpeningBalances(life = 0, collection = 0): FinanceV2OpeningBalances {
  if (!Number.isFinite(life) || !Number.isFinite(collection)) {
    throw new Error('Начальные балансы должны быть конечными числами.');
  }
  return { life, collection };
}
