import test from 'node:test';
import assert from 'node:assert/strict';
import {getNextShowcaseIndex,getShowcaseSwipeDirection,isShowcaseTap} from '../src/lib/showcase-carousel.ts';

test('showcase navigation wraps in both directions',()=>{
 assert.equal(getNextShowcaseIndex(0,-1,9),8);
 assert.equal(getNextShowcaseIndex(8,1,9),0);
 assert.equal(getNextShowcaseIndex(4,1,9),5);
});
test('showcase navigation safely handles empty galleries',()=>{
 assert.equal(getNextShowcaseIndex(0,1,0),0);
});
test('showcase swipe direction respects threshold and direction',()=>{
 assert.equal(getShowcaseSwipeDirection(-60),1);
 assert.equal(getShowcaseSwipeDirection(60),-1);
 assert.equal(getShowcaseSwipeDirection(44),null);
 assert.equal(getShowcaseSwipeDirection(Number.NaN),null);
});

test('a short tap opens the viewer but a horizontal or vertical drag does not',()=>{
 assert.equal(isShowcaseTap(0,0),true);
 assert.equal(isShowcaseTap(6,7),true);
 assert.equal(isShowcaseTap(44,0),false);
 assert.equal(isShowcaseTap(0,24),false);
 assert.equal(isShowcaseTap(Number.NaN,0),false);
});
