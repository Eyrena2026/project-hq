import type { Transaction } from '../types';

type BudgetAccount = 'free' | 'monthly' | 'collection';

export function isValidIsoDate(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const parsed = new Date(0);
  parsed.setUTCHours(0, 0, 0, 0);
  parsed.setUTCFullYear(year, month - 1, day);
  return parsed.toISOString().slice(0, 10) === value;
}

export function financeTotals(
  records: Transaction[],
  monthKey: string,
  monthlyLimit = 0,
  through?: { date: string; createdAt: string },
) {
  const paid = records
    .filter(t =>
      t.status === 'paid' &&
      isValidIsoDate(t.date) &&
      t.date.slice(0, 7) <= monthKey &&
      (!through ||
        t.date < through.date ||
        (t.date === through.date && (t.createdAt || '') <= through.createdAt)),
    )
    .sort((a, b) =>
      a.date.localeCompare(b.date) ||
      (a.createdAt || '').localeCompare(b.createdAt || ''),
    );

  const firstMonth = paid.length ? paid[0].date.slice(0, 7) : monthKey;
  let free = 0;
  let monthly = 0;
  let collection = 0;
  let total = 0;
  let activeMonth = firstMonth;

  const moveToMonth = (nextMonth: string) => {
    while (activeMonth < nextMonth) {
      // Carry the complete monthly remainder (including any legacy deficit) forward.
      // Clamping here would silently create money when a negative monthly balance rolls over.
      free += monthly;
      monthly = 0;
      const [year, month] = activeMonth.split('-').map(Number);
      const nextYear = month === 12 ? year + 1 : year;
      const nextMonthNumber = month === 12 ? 1 : month + 1;
      activeMonth = nextYear + '-' + String(nextMonthNumber).padStart(2, '0');
      const allocation = Math.min(Math.max(0, monthlyLimit), Math.max(0, free));
      free -= allocation;
      monthly = allocation;
    }
  };

  for (const t of paid) {
    const transactionMonth = t.date.slice(0, 7);
    if (transactionMonth > activeMonth) moveToMonth(transactionMonth);
    const amount = Math.max(0, Number(t.amount) || 0);
    const legacyAccount: BudgetAccount =
      (t.category || '').trim().toLocaleLowerCase('ru-RU') === 'коллекция'
        ? 'collection'
        : 'monthly';
    const account = (t.account || legacyAccount) as BudgetAccount;

    if (t.type === 'income') {
      free += amount;
      total += amount;
    } else if (t.type === 'refund') {
      const destination = (t.account || 'free') as BudgetAccount;
      if (destination === 'free') free += amount;
      else if (destination === 'monthly') monthly += amount;
      else collection += amount;
      total += amount;
    } else if (t.type === 'expense' || t.type === 'plannedExpense') {
      if (account === 'free') free -= amount;
      else if (account === 'monthly') monthly -= amount;
      else collection -= amount;
      total -= amount;
    } else if (t.type === 'transfer') {
      const source = (t.account || 'free') as BudgetAccount;
      const destination = (t.targetAccount || 'monthly') as BudgetAccount;
      if (source === 'free') free -= amount;
      else if (source === 'monthly') monthly -= amount;
      else collection -= amount;
      if (destination === 'free') free += amount;
      else if (destination === 'monthly') monthly += amount;
      else collection += amount;
    }
  }

  if (activeMonth < monthKey) moveToMonth(monthKey);
  return { total, free, monthly, collection };
}


export function monthKeyForDate(date: string, fallback = new Date()): string {
  if (isValidIsoDate(date)) return date.slice(0, 7);
  return fallback.getFullYear() + '-' + String(fallback.getMonth() + 1).padStart(2, '0');
}
