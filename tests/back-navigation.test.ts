import test from 'node:test';
import assert from 'node:assert/strict';
import {runBackHandlers} from '../src/app/back-navigation.ts';

test('back handling stops at the first active modal handler', () => {
 const calls:string[]=[];
 const handled=runBackHandlers([
  ()=>{calls.push('record-dialog');return false},
  ()=>{calls.push('finance-sheet');return true},
  ()=>{calls.push('project-folder');return true},
  ()=>{calls.push('page-history');return true},
 ]);
 assert.equal(handled,true);
 assert.deepEqual(calls,['record-dialog','finance-sheet']);
});

test('back handling falls through to page history when no modal is open', () => {
 const calls:string[]=[];
 const handled=runBackHandlers([
  ()=>{calls.push('modal');return false},
  ()=>{calls.push('folder');return false},
  ()=>{calls.push('history');return true},
 ]);
 assert.equal(handled,true);
 assert.deepEqual(calls,['modal','folder','history']);
});

test('back handling reports unhandled at the app root', () => {
 assert.equal(runBackHandlers([()=>false,()=>false,()=>false]),false);
});
