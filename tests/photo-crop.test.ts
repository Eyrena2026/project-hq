import test from 'node:test';
import assert from 'node:assert/strict';
import {clampPhotoCropPosition,movePhotoCropPosition,scalePhotoCrop} from '../src/domain/finance-v2/photo-crop.ts';

test('photo crop drag is measured from the gesture origin and clamped',()=>{
 assert.equal(movePhotoCropPosition(50,25,200),37.5);
 assert.equal(movePhotoCropPosition(50,-400,200),100);
 assert.equal(movePhotoCropPosition(50,400,200),0);
 assert.equal(movePhotoCropPosition(72,20,0),72);
});
test('photo crop position sanitizes invalid values',()=>{
 assert.equal(clampPhotoCropPosition(-5),0);
 assert.equal(clampPhotoCropPosition(105),100);
 assert.equal(clampPhotoCropPosition(Number.NaN),50);
});
test('pinch zoom is clamped to the supported range',()=>{
 assert.equal(scalePhotoCrop(1,200,100),2);
 assert.equal(scalePhotoCrop(2,200,100),3);
 assert.equal(scalePhotoCrop(2,25,100),1);
});
