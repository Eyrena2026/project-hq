import test from 'node:test';
import assert from 'node:assert/strict';
import {clampPhotoCropPosition,movePhotoCropPosition,scalePhotoCrop,photoCropImageLayout,photoCropOverflow} from '../src/domain/finance-v2/photo-crop.ts';

test('photo crop drag is measured against the real image overflow and clamps cleanly',()=>{
 assert.equal(movePhotoCropPosition(50,15,30),0);
 assert.equal(movePhotoCropPosition(50,-15,30),100);
 assert.equal(movePhotoCropPosition(0,-3,30),10,'reversing at a clamped edge must move immediately');
 assert.equal(movePhotoCropPosition(72,20,0),72);
 assert.ok(Math.abs(movePhotoCropPosition(50,5,30)-33.33333333333333)<1e-9);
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
test('crop image gets horizontal and vertical overflow at the base zoom for every aspect ratio',()=>{
 const portrait=photoCropImageLayout(2/3);
 const landscape=photoCropImageLayout(16/9);
 assert.ok(portrait.widthPercent>100);
 assert.ok(portrait.heightPercent>100);
 assert.ok(landscape.widthPercent>100);
 assert.ok(landscape.heightPercent>100);
 const right=photoCropImageLayout(4/5,1,100,50);
 assert.ok(right.leftPercent<0,'right edge aligns the oversized image to the crop frame');
});
test('crop drag extent is based on rendered image overflow, not the full frame',()=>{
 const overflow=photoCropOverflow(200,250,2/3);
 assert.ok(overflow.x>0);
 assert.ok(overflow.y>0);
 assert.ok(Math.abs(photoCropOverflow(200,250,4/5).x-30)<1e-9);
});
