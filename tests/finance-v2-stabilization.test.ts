import 'fake-indexeddb/auto';
import test,{beforeEach,after} from 'node:test';import assert from 'node:assert/strict';import{db}from'../src/db/database.ts';import{calculateActual}from'../src/domain/finance-v2/engine/actual.ts';import{activePreorderPaidTotal,calculateHorizon}from'../src/domain/finance-v2/engine/horizon.ts';import{validateFinanceOperation}from'../src/domain/finance/validate-operation.ts';import{recordPreorderActivation,getFinanceV2Data,listActive,savePreorder,saveFinanceV2Settings}from'../src/lib/repository.ts';import{calculatePreorderActivationAmounts}from'../src/domain/finance-v2/engine/preorder.ts';import type{Transaction}from'../src/types/index.ts';
beforeEach(async()=>{await db.delete();await db.open()});after(async()=>{await db.delete()});
test('reserve is a separate envelope and does not change reconciled actual balance',()=>{const a=calculateActual({openingBalances:{life:1000,collection:0},operations:[],monthlyLimit:0,reserveTarget:500,reserveBalance:200});assert.equal(a.life.balance,1000);assert.equal(a.life.reserveBalance,200);assert.equal(a.life.available,800);assert.equal(a.life.reserveDeficit,300)});
test('Life horizon adds expected income to free funds, keeping reserve separate',()=>{const h=calculateHorizon({expectedIncome:[{id:'i',title:'Income',amount:500,receivedAmount:100,confidence:'certain',status:'expected'}],preorders:[]},0,1000,800);assert.equal(h.life.projectedBalance,1200);assert.equal(h.expectedIncome.total,400)});
function tx(o:Partial<Transaction>):Transaction{return{id:'tx',createdAt:'2026-12-01T00:00:00.000Z',updatedAt:'2026-12-01T00:00:00.000Z',title:'Transfer',amount:0,currency:'RUB',type:'transfer',status:'paid',category:'',date:'2026-12-01',comment:'',account:'free',targetAccount:'collection',...o}};
test('transfer validation uses Finance v2 Life balance and rejects monthly legacy account',()=>{const a=validateFinanceOperation({transactions:[],operation:tx({amount:80}),monthlyLimit:0,createdAt:'2026-12-01T00:00:00.000Z',lifeBalance:100});assert.deepEqual(a,{valid:true});const b=validateFinanceOperation({transactions:[],operation:tx({amount:80,account:'monthly'}),monthlyLimit:0,createdAt:'2026-12-01T00:00:00.000Z'});assert.equal(b.valid,false)});
test('preorder activation preview safely clamps negative remainder when advance exceeds total for multiple units',()=>{
 const amounts=calculatePreorderActivationAmounts({totalAmount:4000,quantity:2,advanceAmount:10000,advanceMode:'per-unit'});
 assert.deepEqual(amounts,{total:4000,advanceTotal:20000,remainder:0});
 assert.ok(Number.isFinite(amounts.advanceTotal));
 assert.ok(Number.isFinite(amounts.remainder));
 const percent=calculatePreorderActivationAmounts({totalAmount:4000,quantity:2,advanceAmount:150,advanceMode:'percent'});
 assert.deepEqual(percent,{total:4000,advanceTotal:6000,remainder:0});
 assert.ok(Number.isFinite(percent.advanceTotal));
 assert.ok(Number.isFinite(percent.remainder));
});
test('quantity-based preorder activation applies per-unit advance to all units and syncs the calendar remainder',async()=>{await saveFinanceV2Settings({id:'main',openingBalances:{life:0,collection:5000},reserveTarget:0,reserveBalance:0});const amounts=calculatePreorderActivationAmounts({totalAmount:3000,quantity:3,advanceAmount:150,advanceMode:'per-unit'});assert.deepEqual(amounts,{total:3000,advanceTotal:450,remainder:2550});await savePreorder({id:'qty-activation',title:'Three prints',totalAmount:3000,unitPrice:1000,quantity:3,paidAmount:0,advanceAmount:150,advanceMode:'per-unit',topUpDate:'2027-01-15',layer:'available',status:'open'});await recordPreorderActivation({preorderId:'qty-activation',activationId:'qty-activation-1',date:'2026-12-29',advanceAmount:150,topUpDate:'2027-01-15'});const item=(await getFinanceV2Data()).preorders.find(x=>x.id==='qty-activation')!;assert.equal(item.totalAmount,3000);assert.equal(item.paidAmount,450);assert.equal(item.advanceAmount,450);assert.equal(item.advanceMode,'total');assert.deepEqual(item.scheduledPayments?.map(x=>({date:x.date,amount:x.amount})),[{date:'2027-01-15',amount:2550}]);const transactions=await listActive('transaction');assert.equal(transactions.find(x=>x.title==='Аванс · Three prints')?.amount,450);assert.equal(item.scheduledPayments?.reduce((sum,p)=>sum+p.amount,0),amounts.remainder)});

test('available preorder activation debits advance once and schedules remaining balance',async()=>{await saveFinanceV2Settings({id:'main',openingBalances:{life:0,collection:1000},reserveTarget:0,reserveBalance:0});await savePreorder({id:'p',title:'Artbook',totalAmount:1000,paidAmount:0,advanceAmount:200,topUpDate:'2027-01-15',layer:'available',status:'open'});const input={preorderId:'p',activationId:'activation-1',date:'2026-12-29',advanceAmount:200,topUpDate:'2027-01-15'};assert.deepEqual(await recordPreorderActivation(input),{created:true});assert.deepEqual(await recordPreorderActivation(input),{created:false});const p=(await getFinanceV2Data()).preorders[0];assert.equal(p.layer,'active');assert.equal(p.paidAmount,200);assert.deepEqual(p.scheduledPayments?.map(x=>({date:x.date,amount:x.amount})),[{date:'2027-01-15',amount:800}]);const rows=await listActive('transaction');assert.equal(rows.filter(x=>x.title==='Аванс · Artbook').length,1);assert.equal(rows[0].amount,200)});


test('collection paid preorder counter excludes completed, cancelled and non-active orders',()=>{const rows=[{id:'active',title:'Active',totalAmount:1000,paidAmount:250,layer:'active' as const,status:'open' as const},{id:'done',title:'Done',totalAmount:1000,paidAmount:1000,layer:'active' as const,status:'completed' as const},{id:'cancelled',title:'Cancelled',totalAmount:1000,paidAmount:300,layer:'active' as const,status:'cancelled' as const},{id:'future',title:'Future',totalAmount:1000,paidAmount:100,layer:'future' as const,status:'open' as const}];assert.equal(activePreorderPaidTotal(rows),250)});


test('preorder quantity persists unit price and recalculated total',async()=>{await savePreorder({id:'qty-preorder',title:'Print',totalAmount:600,unitPrice:200,quantity:3,paidAmount:0,layer:'available',status:'open'});const item=(await getFinanceV2Data()).preorders[0];assert.equal(item.quantity,3);assert.equal(item.unitPrice,200);assert.equal(item.totalAmount,item.unitPrice! * item.quantity!)});


test('side income increases both Life fact and the current month salary budget',()=>{
 const a=calculateActual({openingBalances:{life:1000,collection:0},operations:[{id:'side-1',date:'2026-12-12',amount:350,kind:'sideIncome',scope:'life'}],monthlyLimit:2000,budgetMonth:'2026-12',reserveTarget:0});
 assert.equal(a.life.balance,1350);
 assert.equal(a.life.monthlyLimit,2000);
 assert.equal(a.life.budget,2350);
});
test('Life reconciliation changes fact only and does not replace salary plus side-income budget',()=>{
 const a=calculateActual({openingBalances:{life:1000,collection:0},operations:[{id:'side-2',date:'2026-12-05',amount:400,kind:'sideIncome',scope:'life'}],checkpoints:[{id:'check',scope:'life',date:'2026-12-20',actualBalance:1250,previousCalculatedBalance:1400}],monthlyLimit:2000,budgetMonth:'2026-12',reserveTarget:0});
 assert.equal(a.life.balance,1250);
 assert.equal(a.life.budget,2400);
});
