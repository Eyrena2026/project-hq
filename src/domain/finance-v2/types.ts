export type FinanceV2Scope = 'life' | 'collection';
export type PreorderLayer = 'future' | 'available' | 'active';
export type ExpectedIncomeConfidence = 'certain' | 'uncertain';
export type ExpectedIncomeStatus = 'expected' | 'received' | 'cancelled';
export type PreorderStatus = 'open' | 'completed' | 'cancelled';

export interface FinanceV2OpeningBalances {
  life: number;
  collection: number;
}

export interface BalanceCheckpoint {
  id: string;
  scope: FinanceV2Scope;
  date: string;
  actualBalance: number;
  previousCalculatedBalance: number;
  comment?: string;
}

interface ActualOperationBase {
  id: string;
  date: string;
  amount: number;
}

export type ActualOperation =
  | (ActualOperationBase & {
      kind: 'income' | 'sideIncome' | 'expense' | 'refund';
      scope: FinanceV2Scope;
    })
  | (ActualOperationBase & {
      kind: 'transfer';
      from: FinanceV2Scope;
      to: FinanceV2Scope;
    });

export interface ExpectedIncome {
  id: string;
  title: string;
  amount: number;
  receivedAmount?: number;
  expectedDate?: string;
  confidence: ExpectedIncomeConfidence;
  status: ExpectedIncomeStatus;
}

export interface PreorderScheduledPayment {
  id: string;
  date: string;
  amount: number;
  paidAmount?: number;
}

export type PreorderAdvanceMode = 'total' | 'per-unit' | 'percent';

export interface Preorder {
  id: string;
  title: string;
  totalAmount: number;
  /** Quantity; legacy records default to one. */
  quantity?: number;
  /** RUB unit price; legacy records derive it from totalAmount / quantity. */
  unitPrice?: number;
  paidAmount: number;
  /** Raw advance input; legacy records without a mode are treated as total amounts. */
  advanceAmount?: number;
  advanceMode?: PreorderAdvanceMode;
  topUpDate?: string;
  expectedPaymentMonth?: string;
  plannedDate?: string;
  scheduledPayments?: PreorderScheduledPayment[];
  description?: string;
  photo?: string;
  /** Shared crop settings used by preorder and scheduled-payment cards. */
  photoScale?: number;
  photoPositionX?: number;
  photoPositionY?: number;
  link?: string;
  contact?: string;
  layer: PreorderLayer;
  status: PreorderStatus;
}

export interface PreorderWithRemainingAmount extends Preorder {
  remainingAmount: number;
}

export interface FinanceV2ActualInput {
  openingBalances: FinanceV2OpeningBalances;
  operations: readonly ActualOperation[];
  checkpoints?: readonly BalanceCheckpoint[];
  monthlyLimit: number;
  /** Month key used to add side-income receipts to this month's salary budget. */
  budgetMonth?: string;
  reserveTarget: number;
  reserveBalance?: number;
}

export interface FinanceV2Actual {
  life: {
    balance: number;
    monthlyLimit: number;
    /** Base salary plus paid side-income receipts in budgetMonth. */
    budget: number;
    reserveTarget: number;
    reserveBalance: number;
    available: number;
    reserveDeficit: number;
    lastCheckpointDate?: string;
  };
  collection: {
    balance: number;
    lastCheckpointDate?: string;
  };
  totalBalance: number;
}

export interface FinanceV2HorizonInput {
  expectedIncome: readonly ExpectedIncome[];
  preorders: readonly Preorder[];
}

export interface FinanceV2Horizon {
  life: { projectedBalance: number };
  expectedIncome: {
    items: ExpectedIncome[];
    total: number;
    count: number;
  };
  collection: {
    preorders: PreorderWithRemainingAmount[];
    remainingPayments: number;
    projectedBalance: number;
  };
}

export interface FinanceSnapshotV2 {
  actual: FinanceV2Actual;
  horizon: FinanceV2Horizon;
}

export interface FinanceV2SnapshotInput {
  actual: FinanceV2ActualInput;
  horizon: FinanceV2HorizonInput;
}


/** Persisted user-controlled opening balances and the protected reserve target. */
export interface FinanceV2Settings {
  id: 'main';
  openingBalances: FinanceV2OpeningBalances;
  reserveTarget: number;
  reserveBalance?: number;
}
