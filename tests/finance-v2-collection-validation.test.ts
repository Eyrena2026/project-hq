import test from 'node:test';
import assert from 'node:assert/strict';
import { validateFinanceOperation } from '../src/domain/finance/validate-operation.ts';
import { adaptLegacyTransactions } from '../src/domain/finance-v2/adapters/legacy-finance-adapter.ts';
import { prepareFinanceSnapshotV2 } from '../src/domain/finance-v2/snapshot.ts';
import type { Transaction } from '../src/types/index.ts';
function transaction(overrides: Partial<Transaction>): Transaction {
  return { id:'tx',createdAt:'2026-01-01T09:00:00.000Z',updatedAt:'2026-01-01T09:00:00.000Z',title:'Test',amount:0,currency:'RUB',type:'income',status:'paid',category:'',date:'2026-01-01',comment:'',...overrides };
}
test('Collection expense validates against Finance v2 balance after top-up and checkpoint', () => {
  const transactions=[transaction({id:'top-up',type:'income',amount:15000,account:'collection'})];
  const checkpoint={id:'collection-checkpoint',scope:'collection' as const,date:'2026-01-02',actualBalance:15000,previousCalculatedBalance:15000};
  const snapshot=prepareFinanceSnapshotV2({actual:{openingBalances:{life:0,collection:0},operations:adaptLegacyTransactions(transactions),checkpoints:[checkpoint],monthlyLimit:0,reserveTarget:0},horizon:{expectedIncome:[],preorders:[]}});
  assert.equal(snapshot.actual.collection.balance,15000);
  const result=validateFinanceOperation({transactions,operation:transaction({id:'collection-expense',type:'expense',amount:1200,account:'collection',date:'2026-01-03',title:'Collection purchase'}),monthlyLimit:0,createdAt:'2026-01-03T10:00:00.000Z',collectionBalance:snapshot.actual.collection.balance});
  assert.deepEqual(result,{valid:true});
});
test('Collection expense still blocks when Finance v2 factual balance is insufficient', () => {
  const result=validateFinanceOperation({transactions:[],operation:transaction({id:'expense',type:'expense',amount:100,account:'collection',date:'2026-01-03'}),monthlyLimit:0,createdAt:'2026-01-03T10:00:00.000Z',collectionBalance:50});
  assert.equal(result.valid,false);
});
