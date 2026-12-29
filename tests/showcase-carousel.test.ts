import test from 'node:test';
import assert from 'node:assert/strict';
import {getNextShowcaseIndex,getShowcaseSwipeDirection} from '../src/lib/showcase-carousel.ts';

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
