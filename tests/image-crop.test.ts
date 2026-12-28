import test from 'node:test';
import assert from 'node:assert/strict';
import {getCropImageLayout,moveCropPosition} from '../src/lib/image-crop.ts';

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
  assert.ok(Math.abs(layout.widthPercent-400/3)<1e-9);
  assert.equal(layout.heightPercent,300);
  assert.ok(Math.abs(layout.leftPercent+47/6)<1e-9);
  assert.equal(layout.topPercent,-142);
});
