import test from 'node:test';
import assert from 'node:assert/strict';
import {
  defaultHeaderConfig,
  defaultLogoConfig,
  normalizeHeaderConfig,
  normalizeLogoConfig,
} from '../src/features/personalization/model.ts';

test('personalization settings normalize valid persisted image configuration', () => {
  assert.deepEqual(normalizeHeaderConfig({ image: 'data:image/png;base64,AAAA', zoom: 2, x: 25, y: 75 }), {
    image: 'data:image/png;base64,AAAA', zoom: 2, x: 25, y: 75,
  });
  assert.deepEqual(normalizeLogoConfig({ image: 'logo', zoom: 1.5, x: 0, y: 100 }), {
    image: 'logo', zoom: 1.5, x: 0, y: 100,
  });
});

test('personalization settings safely fall back for malformed or out-of-range values', () => {
  assert.deepEqual(normalizeHeaderConfig(null), defaultHeaderConfig);
  assert.deepEqual(normalizeLogoConfig('invalid'), defaultLogoConfig);
  assert.deepEqual(normalizeHeaderConfig({ image: 123, zoom: Number.NaN, x: -10, y: 150 }), {
    image: '', zoom: 1, x: 0, y: 100,
  });
  assert.deepEqual(normalizeLogoConfig({ image: 'logo', zoom: 99, x: Infinity, y: -5 }), {
    image: 'logo', zoom: 2.5, x: 50, y: 0,
  });
});

test('personalization settings reject oversized persisted images', () => {
  const oversized = 'x'.repeat(12_000_001);
  assert.equal(normalizeHeaderConfig({ image: oversized, zoom: 1, x: 50, y: 50 }).image, '');
});
