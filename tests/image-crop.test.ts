import test from 'node:test';
import assert from 'node:assert/strict';
import {getCropImageLayout,getPinchZoom,moveCropPosition} from '../src/lib/image-crop.ts';

test('portrait crop preserves source ratio and exposes vertical overflow',()=>{
  const layout=getCropImageLayout(0.5,1,50,50);
  assert.deepEqual(layout,{widthPercent:100,heightPercent:200,leftPercent:0,topPercent:-50});
});

test('landscape crop preserves source ratio and exposes horizontal overflow',()=>{
  const layout=getCropImageLayout(2,1,25,75);
  assert.deepEqual(layout,{widthPercent:200,heightPercent:100,leftPercent:-25,topPercent:0});
});

test('zoom increases real image overflow and crop offset',()=>{
  const layout=getCropImageLayout(0.5,2,50,25);
  assert.deepEqual(layout,{widthPercent:200,heightPercent:400,leftPercent:-50,topPercent:-75});
});

test('drag follows the finger using actual image overflow',()=>{
  assert.equal(moveCropPosition(50,26,104),25);
  assert.equal(moveCropPosition(50,-26,104),75);
});

test('drag is clamped to image edges and ignored without overflow',()=>{
  assert.equal(moveCropPosition(5,100,104),0);
  assert.equal(moveCropPosition(95,-100,104),100);
  assert.equal(moveCropPosition(50,20,0),50);
});

test('invalid crop measurements fall back to a centered square',()=>{
  assert.deepEqual(getCropImageLayout(Number.NaN,Number.NaN,Number.NaN,Number.NaN),{
    widthPercent:100,heightPercent:100,leftPercent:0,topPercent:0
  });
});

test('shared crop layout respects a portrait viewport aspect ratio',()=>{
  const layout=getCropImageLayout(2/(3/4),1,50,50);
  assert.ok(Math.abs(layout.widthPercent-800/3)<1e-9);
  assert.equal(layout.heightPercent,100);
  assert.ok(Math.abs(layout.leftPercent+250/3)<1e-9);
  assert.equal(layout.topPercent,0);
});

test('shared crop layout keeps the viewport aspect ratio independent from saved crop coordinates and zoom',()=>{
  const layout=getCropImageLayout(0.5/(3/4),2,23.5,71);
  assert.equal(layout.widthPercent,200);
  assert.equal(layout.heightPercent,300);
  assert.equal(layout.leftPercent,-23.5);
  assert.equal(layout.topPercent,-142);
});
test('header horizontal crop position moves the image across the live viewport',()=>{
  // A 4.7:1 source inside a 2.35:1 header has 2x horizontal image overflow.
  const left=getCropImageLayout(4.7/2.35,1,0,50);
  const right=getCropImageLayout(4.7/2.35,1,100,50);
  assert.equal(left.widthPercent,200);
  assert.equal(left.heightPercent,100);
  assert.equal(Math.abs(left.leftPercent),0);
  assert.equal(right.leftPercent,-100);
  assert.equal(Math.abs(left.topPercent),0);
  assert.equal(Math.abs(right.topPercent),0);
});

test('pinch zoom scales relative to the gesture start and clamps to the editor range',()=>{
  assert.equal(getPinchZoom(1.5,100,150,1,2.5),2.25);
  assert.equal(getPinchZoom(2,100,200,1,2.5),2.5);
  assert.equal(getPinchZoom(1.2,100,20,1,2.5),1);
  assert.equal(getPinchZoom(1.8,0,120,1,2.5),1.8);
});
