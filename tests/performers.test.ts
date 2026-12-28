import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizePerformers } from '../src/lib/performers.ts';

test('normalization preserves saved crop coordinates and zoom', () => {
  const result = normalizePerformers([{
    id: 'performer-1',
    name: ' Художник ',
    role: ' Иллюстратор ',
    url: 'https://example.com/profile',
    photo: 'data:image/png;base64,AAAA',
    photoX: 23.5,
    photoY: 71,
    photoZoom: 2.25,
  }]);

  assert.deepEqual(result, [{
    id: 'performer-1',
    name: 'Художник',
    role: 'Иллюстратор',
    url: 'https://example.com/profile',
    photo: 'data:image/png;base64,AAAA',
    photoX: 23.5,
    photoY: 71,
    photoZoom: 2.25,
  }]);
});

test('normalization supplies safe crop defaults for legacy or invalid values', () => {
  const result = normalizePerformers([
    { id: 'legacy', name: 'Legacy', role: '', url: '' },
    { id: 'invalid', name: 'Invalid', role: '', url: '', photoX: '20', photoY: Number.NaN, photoZoom: 0 },
  ]);

  assert.equal(result[0].photoX, 50);
  assert.equal(result[0].photoY, 50);
  assert.equal(result[0].photoZoom, 1);
  assert.equal(result[1].photoX, 50);
  assert.equal(result[1].photoY, 50);
  assert.equal(result[1].photoZoom, 1);
});

test('normalization clamps crop values to supported ranges', () => {
  const [result] = normalizePerformers([{
    id: 'bounds', name: 'Bounds', role: '', url: '',
    photoX: -10, photoY: 150, photoZoom: 4,
  }]);

  assert.equal(result.photoX, 0);
  assert.equal(result.photoY, 100);
  assert.equal(result.photoZoom, 3);
});

test('normalization continues to reject malformed contacts and enforce limits', () => {
  const result = normalizePerformers([
    null,
    { id: '', name: 'No ID', role: '', url: '' },
    { id: 'bad-url', name: 'Bad URL', role: '', url: 'javascript:alert(1)' },
    { id: 'valid', name: 'Valid', role: '', url: '' },
  ]);

  assert.equal(result.length, 1);
  assert.equal(result[0].id, 'valid');
});
