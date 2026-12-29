import test from 'node:test';
import assert from 'node:assert/strict';
import { financeTotals } from '../src/lib/finance.ts';
import { validateFinanceOperation } from '../src/domain/finance/validate-operation.ts';
import { getCollectionBalanceForValidation } from '../src/domain/finance-v2/collection-validation.ts';
import type { Transaction } from '../src/types/index.ts';

function transaction(overrides: Partial<Transaction>): Transaction {
  return { id:'tx',createdAt:'2026-01-01T09:00:00.000Z',updatedAt:'2026-01-01T09:00:00.000Z',title:'Test',amount:0,currency:'RUB',type:'income',status:'paid',category:'',date:'2026-01-01',comment:'',...overrides };
}

test('Collection expense validates against a checkpoint balance even when legacy totals are zero', () => {
  const transactions: Transaction[] = [];
  const financeV2 = {
    balanceCheckpoints: [{
      id:'collection-checkpoint',
      scope:'collection' as const,
      date:'2026-01-02',
      actualBalance:15000,
      previousCalculatedBalance:0,
    }],
    expectedIncome:[],
    preorders:[],
    settings:{id:'main' as const,openingBalances:{life:0,collection:0},reserveTarget:0},
  };
  const collectionBalance = getCollectionBalanceForValidation({transactions,financeV2,monthlyLimit:0});
  assert.equal(collectionBalance,15000);
  assert.equal(financeTotals(transactions,'2026-01',0,{date:'2026-01-03',createdAt:'2026-01-03T10:00:00.000Z'}).collection,0);

  const result = validateFinanceOperation({
    transactions,
    operation:transaction({id:'collection-expense',type:'expense',amount:1200,account:'collection',date:'2026-01-03',title:'Collection purchase'}),
    monthlyLimit:0,
    createdAt:'2026-01-03T10:00:00.000Z',
    collectionBalance,
  });
  assert.deepEqual(result,{valid:true});
});

test('Collection expense validates after a collection top-up', () => {
  const transactions=[transaction({id:'top-up',type:'income',amount:15000,account:'collection'})];
  const financeV2={balanceCheckpoints:[],expectedIncome:[],preorders:[],settings:{id:'main' as const,openingBalances:{life:0,collection:0},reserveTarget:0}};
  const collectionBalance=getCollectionBalanceForValidation({transactions,financeV2,monthlyLimit:0});
  assert.equal(collectionBalance,15000);
  const result=validateFinanceOperation({
    transactions,
    operation:transaction({id:'collection-expense',type:'expense',amount:1200,account:'collection',date:'2026-01-03'}),
    monthlyLimit:0,
    createdAt:'2026-01-03T10:00:00.000Z',
    collectionBalance,
  });
  assert.deepEqual(result,{valid:true});
});

test('Collection expense still blocks when Finance v2 factual balance is insufficient', () => {
  const result = validateFinanceOperation({transactions:[],operation:transaction({id:'expense',type:'expense',amount:100,account:'collection',date:'2026-01-03'}),monthlyLimit:0,createdAt:'2026-01-03T10:00:00.000Z',collectionBalance:50});
  assert.equal(result.valid,false);
});
