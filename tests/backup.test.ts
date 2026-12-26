import test from 'node:test';
import assert from 'node:assert/strict';
import { parseBackup } from '../src/lib/backup-validation.ts';

const validTransaction = {
  id: 'tx-1',
  title: 'Покупка',
  amount: 150,
  date: '2026-12-25',
  type: 'expense',
  status: 'paid',
  account: 'monthly',
};

const validFinanceSettings = {
  id: 'main',
  monthlyLimit: 1000,
  collectionLimit: 500,
  collectionBalance: 0,
  monthlyBalance: 850,
  freeBalance: 0,
  financialCushion: 200,
  currentMonth: '2026-12',
  updatedAt: '2026-12-25T10:00:00.000Z',
};

function backup(version = 2, data: Record<string, unknown> = {}) {
  return JSON.stringify({ format: 'project-hq-backup', version, exportedAt: '2026-12-25T10:00:00.000Z', data });
}

test('backup validation accepts legacy v1 files and optional sections', () => {
  const parsed = parseBackup(backup(1, { projects: [], tasks: [] }));
  assert.deepEqual(parsed.projects, []);
  assert.deepEqual(parsed.tasks, []);
  assert.deepEqual(parsed.financeSettings, []);
});

test('backup validation accepts v2 transactions and finance settings', () => {
  const parsed = parseBackup(backup(2, {
    transactions: [validTransaction],
    financeSettings: [validFinanceSettings],
  }));
  assert.equal(parsed.transactions[0].amount, 150);
  assert.equal(parsed.financeSettings[0].id, 'main');
  assert.equal(parsed.financeSettings[0].monthlyLimit, 1000);
  assert.equal(parsed.financeSettings[0].collectionLimit, 500);
  assert.equal(parsed.financeSettings[0].financialCushion, 200);
});

test('backup validation rejects invalid JSON and non-object roots cleanly', () => {
  assert.throws(() => parseBackup('{broken'), /Не удалось прочитать JSON/);
  assert.throws(() => parseBackup('null'), /Файл не похож на резервную копию/);
  assert.throws(() => parseBackup('[]'), /Файл не похож на резервную копию/);
});

test('backup validation rejects malformed sections and duplicate record IDs', () => {
  assert.throws(() => parseBackup(backup(2, { tasks: {} })), /раздел.*повреждён/i);
  assert.throws(() => parseBackup(backup(2, {
    tasks: [{ id: 'same', title: 'A', status: 'todo' }, { id: 'same', title: 'B', status: 'todo' }],
  })), /повторяется/);
});

test('backup validation rejects invalid financial amounts, dates, types, statuses and accounts', () => {
  for (const override of [
    { amount: 0 },
    { amount: -1 },
    { amount: Number.NaN },
    { date: '2026-02-30' },
    { type: 'unknown' },
    { status: 'pending' },
    { account: 'unknown' },
    { targetAccount: 'unknown' },
    { currency: 'USD' },
  ]) {
    assert.throws(
      () => parseBackup(backup(2, { transactions: [{ ...validTransaction, ...override }] })),
      /Валюту операции|Сумма операции|Числовое поле|Дата операции|Тип операции|Статус операции|Счёт/,
    );
  }
});

test('backup validation rejects invalid financial settings before import', () => {
  assert.throws(() => parseBackup(backup(2, {
    financeSettings: [{ ...validFinanceSettings, monthlyLimit: '1000' }],
  })), /monthlyLimit/);
  assert.throws(() => parseBackup(backup(2, {
    financeSettings: [{ ...validFinanceSettings, id: 'other' }],
  })), /неизвестный идентификатор/);
  assert.throws(() => parseBackup(backup(2, {
    financeSettings: [{ ...validFinanceSettings, financialCushion: -1 }],
  })), /не может быть отрицательным/);
  assert.throws(() => parseBackup(backup(2, {
    financeSettings: [{ ...validFinanceSettings, monthlyLimit: -1 }],
  })), /не может быть отрицательным/);
  assert.throws(() => parseBackup(backup('2' as unknown as number)), /Файл не похож/);
});

test('backup validation preserves valid project showcase images', () => {
  const images = [{ id: 'image-1', src: 'data:image/png;base64,AAAA', name: 'cover.png' }];
  const parsed = parseBackup(backup(2, {
    projects: [{ id: 'project-1', title: 'Project', status: 'active', showcaseImages: images }],
  }));
  assert.deepEqual(parsed.projects[0].showcaseImages, images);
});

test('backup validation rejects malformed or oversized project showcase images', () => {
  for (const showcaseImages of [
    'not-an-array',
    [{ id: '', src: 'data:image/png;base64,AAAA', name: 'cover.png' }],
    [{ id: 'image-1', src: 123, name: 'cover.png' }],
    [{ id: 'image-1', src: 'data:image/png;base64,AAAA', name: 123 }],
    Array.from({ length: 25 }, (_, index) => ({ id: 'image-' + index, src: 'x', name: 'image.png' })),
  ]) {
    assert.throws(
      () => parseBackup(backup(2, {
        projects: [{ id: 'project-1', title: 'Project', status: 'active', showcaseImages }],
      })),
      /Витрина проекта|Изображение витрины проекта/,
    );
  }
});


test('backup validation accepts labelled web, Telegram, email and phone references', () => {
  const references = [
    { id: 'site', label: 'Сайт', url: 'https://example.com/item' },
    { id: 'telegram', label: 'Telegram', url: 'https://t.me/example' },
    { id: 'email', label: 'Почта', url: 'mailto:hello@example.com' },
    { id: 'phone', label: 'Телефон', url: 'tel:+79990000000' },
  ];
  const parsed = parseBackup(backup(2, {
    ideas: [{ id: 'idea-1', title: 'Идея', status: 'new', references }],
    waiting: [{ id: 'waiting-1', title: 'Заказ', status: 'waiting', references, photos: ['data:image/jpeg;base64,AAAA'] }],
  }));
  assert.deepEqual(parsed.ideas[0].references, references);
  assert.deepEqual(parsed.waiting[0].references, references);
  assert.deepEqual(parsed.waiting[0].photos, ['data:image/jpeg;base64,AAAA']);
});

test('backup validation rejects unsafe or malformed record references', () => {
  for (const references of [
    'not-an-array',
    [{ id: 'x', label: 'Bad', url: 'javascript:alert(1)' }],
    [{ id: 'x', label: 'Missing URL', url: '' }],
    [{ id: 'x', label: 'A', url: 'https://example.com' }, { id: 'x', label: 'B', url: 'https://example.org' }],
    [{ id: 'x', label: 'Long URL', url: 'https://' + 'a'.repeat(2048) }],
  ]) {
    assert.throws(() => parseBackup(backup(2, {
      waiting: [{ id: 'waiting-1', title: 'Заказ', status: 'waiting', references }],
    })), /Список ссылок|Ссылка|Адрес ссылки|Тип ссылки/);
  }
});
