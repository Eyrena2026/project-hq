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

test('backup validation rejects unknown project, task, idea and waiting statuses and enum values', () => {
  const invalidCases = [
    { projects: [{ id: 'p-1', title: 'Project', status: 'mystery' }] },
    { projects: [{ id: 'p-1', title: 'Project', status: 'active', priority: 'urgent' }] },
    { projects: [{ id: 'p-1', title: 'Project', status: 'active', progressMode: 'automatic-ish' }] },
    { tasks: [{ id: 't-1', title: 'Task', status: 'started' }] },
    { ideas: [{ id: 'i-1', title: 'Idea', status: 'maybe' }] },
    { waiting: [{ id: 'w-1', title: 'Waiting', status: 'unknown' }] },
  ];

  for (const data of invalidCases) {
    assert.throws(
      () => parseBackup(backup(2, data)),
      /неизвестное значение/,
    );
  }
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
test('backup validation preserves archived projects, entity links and soft-deleted records', () => {
  const deletedAt = '2026-12-24T12:00:00.000Z';
  const parsed = parseBackup(backup(2, {
    projects: [{ id: 'project-1', title: 'Archived project', status: 'archived', deletedAt }],
    tasks: [{ id: 'task-1', title: 'Linked task', status: 'todo', projectId: 'project-1' }],
    ideas: [{ id: 'idea-1', title: 'Linked idea', status: 'new', projectId: 'project-1' }],
    waiting: [{ id: 'waiting-1', title: 'Linked expectation', status: 'waiting', projectId: 'project-1' }],
    transactions: [{
      id: 'tx-linked', title: 'Linked expense', amount: 50, date: '2026-12-24',
      type: 'expense', status: 'paid', account: 'monthly', currency: 'RUB',
      projectId: 'project-1', deletedAt,
    }],
  }));

  assert.equal(parsed.projects[0].status, 'archived');
  assert.equal(parsed.projects[0].deletedAt, deletedAt);
  assert.equal(parsed.tasks[0].projectId, 'project-1');
  assert.equal(parsed.ideas[0].projectId, 'project-1');
  assert.equal(parsed.waiting[0].projectId, 'project-1');
  assert.equal(parsed.transactions[0].projectId, 'project-1');
  assert.equal(parsed.transactions[0].deletedAt, deletedAt);
});


test('backup validation preserves references and waiting photos', () => {
  const references = [
    { id: 'site', label: 'Сайт', url: 'https://example.com/item' },
    { id: 'telegram', label: 'Telegram', url: 'https://t.me/example' },
    { id: 'email', label: 'Почта', url: 'mailto:hello@example.com' },
    { id: 'phone', label: 'Телефон', url: 'tel:+79990000000' },
  ];
  const parsed = parseBackup(backup(2, {
    projects: [{ id: 'p1', title: 'Проект', status: 'active', references }],
    tasks: [{ id: 't1', title: 'Задача', status: 'todo', references }],
    ideas: [{ id: 'i1', title: 'Идея', status: 'new', references, links: ['https://legacy.example'] }],
    waiting: [{ id: 'w1', title: 'Заказ', status: 'waiting', references, photos: ['data:image/jpeg;base64,AAAA'] }],
  }));
  assert.deepEqual(parsed.projects[0].references, references);
  assert.deepEqual(parsed.tasks[0].references, references);
  assert.deepEqual(parsed.ideas[0].references, references);
  assert.deepEqual(parsed.ideas[0].links, ['https://legacy.example']);
  assert.deepEqual(parsed.waiting[0].references, references);
  assert.deepEqual(parsed.waiting[0].photos, ['data:image/jpeg;base64,AAAA']);
});

test('backup validation rejects unsafe record references', () => {
  for (const url of ['javascript:alert(1)', '', 'file:///etc/passwd']) {
    assert.throws(() => parseBackup(backup(2, {
      waiting: [{ id: 'w1', title: 'Заказ', status: 'waiting', references: [{ id: 'x', label: 'Bad', url }] }],
    })));
  }
});


test('backup v3 preserves RUB transactions, finance settings and app settings', () => {
  const appSettings = [
    { id: 'header-config', value: JSON.stringify({ x: 50, y: 50 }) },
    { id: 'showcase-images', value: JSON.stringify([]) },
    { id: 'performers', value: JSON.stringify([{
      id: 'performer-1', name: 'Artist', role: 'Illustrator', url: 'https://example.com',
      photo: 'data:image/png;base64,AAAA', photoX: 23.5, photoY: 71, photoZoom: 2.25,
    }]) },
  ];
  const parsed = parseBackup(backup(3, {
    transactions: [{ ...validTransaction, currency: 'RUB' }],
    financeSettings: [validFinanceSettings],
    appSettings,
  }));

  assert.equal(parsed.transactions[0].currency, 'RUB');
  assert.deepEqual(parsed.financeSettings[0], validFinanceSettings);
  assert.deepEqual(parsed.appSettings, appSettings);
  const importedPerformers = JSON.parse(parsed.appSettings.find((setting) => setting.id === 'performers')!.value);
  assert.deepEqual(importedPerformers[0], {
    id: 'performer-1', name: 'Artist', role: 'Illustrator', url: 'https://example.com',
    photo: 'data:image/png;base64,AAAA', photoX: 23.5, photoY: 71, photoZoom: 2.25,
  });
});

test('backup v3 requires appSettings and rejects non-RUB ledger entries', () => {
  assert.throws(() => parseBackup(backup(3, { transactions: [validTransaction] })), /отсутствует раздел/);
  assert.throws(() => parseBackup(backup(3, {
    appSettings: [],
    transactions: [{ ...validTransaction, currency: 'USD' }],
  })), /только RUB/);
});


test('backup v3 remains readable without synthesizing or mutating Finance v2 records', () => {
  const legacy = { ...validTransaction, id: 'legacy-untouched' };
  const parsed = parseBackup(backup(3, { transactions: [legacy], appSettings: [] }));
  assert.deepEqual(parsed.transactions[0], legacy);
  assert.deepEqual(parsed.balanceCheckpoints, []);
  assert.deepEqual(parsed.expectedIncome, []);
  assert.deepEqual(parsed.preorders, []);
  assert.deepEqual(parsed.financeV2Settings, []);
});

test('backup v4 preserves checkpoints, expected income, preorders and settings', () => {
  const balanceCheckpoints = [{
    id: 'cp-life-1', scope: 'life', date: '2026-12-20',
    actualBalance: 4200, previousCalculatedBalance: 4000, comment: 'Сверка',
  }];
  const expectedIncome = [{
    id: 'income-1', title: 'Халтура', amount: 5000, receivedAmount: 1200,
    expectedDate: '2027-01-15', confidence: 'uncertain', status: 'expected',
  }];
  const preorders = [{
    id: 'preorder-1', title: 'Фигурка', totalAmount: 12000, paidAmount: 1000,
    expectedPaymentMonth: '2027-02', layer: 'active', status: 'open',
  }];
  const financeV2Settings = [{
    id: 'main', openingBalances: { life: 0, collection: 0 }, reserveTarget: 3000,
  }];
  const parsed = parseBackup(backup(4, {
    transactions: [validTransaction], appSettings: [], balanceCheckpoints,
    expectedIncome, preorders, financeV2Settings,
  }));
  assert.deepEqual(parsed.balanceCheckpoints, balanceCheckpoints);
  assert.deepEqual(parsed.expectedIncome, expectedIncome);
  assert.deepEqual(parsed.preorders, preorders);
  assert.deepEqual(parsed.financeV2Settings, financeV2Settings);
});

test('backup v4 rejects duplicate checkpoint dates, malformed layers and missing sections', () => {
  const checkpoint = { id: 'cp-1', scope: 'life', date: '2026-12-20', actualBalance: 1, previousCalculatedBalance: 1 };
  const baseData = { appSettings: [], balanceCheckpoints: [], expectedIncome: [], preorders: [], financeV2Settings: [] };
  assert.throws(() => parseBackup(backup(4, { ...baseData, balanceCheckpoints: [checkpoint, { ...checkpoint, id: 'cp-2' }] })), /две контрольные точки/);
  assert.throws(() => parseBackup(backup(4, { ...baseData, preorders: [{ id: 'p', title: 'X', totalAmount: 10, paidAmount: 0, layer: 'unknown', status: 'open' }] })), /Слой предзаказа/);
  assert.throws(() => parseBackup(backup(4, { appSettings: [] })), /отсутствует раздел/);
});

test('backup v4 preserves optional preorder card details', () => {
  const preorder = {
    id: 'preorder-1', title: 'Artbook', totalAmount: 12000, paidAmount: 1500,
    layer: 'active', status: 'open', expectedPaymentMonth: '2027-02',
    description: 'Limited edition artbook', photo: 'data:image/jpeg;base64,AAAA',
    link: 'https://example.com/preorder', contact: '@artist',
  };
  const parsed = parseBackup(backup(4, {
    appSettings: [], balanceCheckpoints: [], expectedIncome: [], preorders: [preorder],
    financeV2Settings: [{ id: 'main', openingBalances: { life: 0, collection: 0 }, reserveTarget: 5000 }],
  }));
  assert.deepEqual(parsed.preorders[0], preorder);
});

test('backup v4 rejects completed preorders that are not fully paid', () => {
  assert.throws(() => parseBackup(backup(4, {
    appSettings: [], balanceCheckpoints: [], expectedIncome: [], preorders: [{ id: 'p1', title: 'Artbook', totalAmount: 12000, paidAmount: 5000, layer: 'active', status: 'completed' }],
    financeV2Settings: [{ id: 'main', openingBalances: { life: 0, collection: 0 }, reserveTarget: 0 }],
  })), /отмечен оплаченным/);
});

test('backup v4 rejects unsafe preorder links and oversized or malformed photos', () => {
  const base = { id: 'preorder-1', title: 'Artbook', totalAmount: 12000, paidAmount: 0, layer: 'future', status: 'open' };
  for (const override of [
    { link: 'javascript:alert(1)' },
    { link: 'file:///etc/passwd' },
    { link: 'x'.repeat(2049) },
    { photo: 'https://example.com/image.jpg' },
    { photo: 'data:image/png;base64,' + 'x'.repeat(12_000_001) },
    { description: 'x'.repeat(4001) },
    { contact: 'x'.repeat(301) },
  ]) {
    assert.throws(() => parseBackup(backup(4, {
      appSettings: [], balanceCheckpoints: [], expectedIncome: [], preorders: [{ ...base, ...override }],
      financeV2Settings: [{ id: 'main', openingBalances: { life: 0, collection: 0 }, reserveTarget: 0 }],
    })));
  }
});


test('backup v4 preserves dated preorder cards and scheduled installment metadata', () => {
  const scheduledPayments = [
    { id: 'part-1', date: '2027-03-10', amount: 2500, paidAmount: 500 },
    { id: 'part-2', date: '2027-04-10', amount: 1500 },
  ];
  const preorder = {
    id: 'preorder-calendar', title: 'Limited artbook', totalAmount: 8000, paidAmount: 1000,
    expectedPaymentMonth: '2027-03', plannedDate: '2027-03-05',
    scheduledPayments, description: 'Limited edition', photo: 'data:image/png;base64,AAAA',
    link: 'https://example.com/preorder', contact: '@shop', layer: 'active', status: 'open',
  };
  const parsed = parseBackup(backup(4, {
    appSettings: [], balanceCheckpoints: [], expectedIncome: [], preorders: [preorder], financeV2Settings: [],
  }));
  assert.deepEqual(parsed.preorders[0], preorder);
});

test('backup v4 rejects malformed preorder calendar dates and installment amounts', () => {
  const base = { id: 'preorder-calendar', title: 'Item', totalAmount: 5000, paidAmount: 0, layer: 'active', status: 'open' };
  const data = { appSettings: [], balanceCheckpoints: [], expectedIncome: [], financeV2Settings: [] };
  assert.throws(() => parseBackup(backup(4, { ...data, preorders: [{ ...base, plannedDate: '2027-02-30' }] })), /Дата предзаказа/);
  assert.throws(() => parseBackup(backup(4, { ...data, preorders: [{ ...base, scheduledPayments: [{ id: 'p1', date: '2027-03-10', amount: -1 }] }] })), /Сумма доплаты/);
  assert.throws(() => parseBackup(backup(4, { ...data, preorders: [{ ...base, scheduledPayments: [{ id: 'p1', date: '2027-03-10', amount: 100, paidAmount: 101 }] }] })), /Оплаченная часть доплаты/);
});
