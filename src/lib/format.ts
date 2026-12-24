export const money = (value: number, currency = 'RUB') => new Intl.NumberFormat('ru-RU', {
  style: 'currency', currency, maximumFractionDigits: 0,
}).format(value);

export const dateLabel = (value?: string) => value
  ? new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'short' }).format(new Date(`${value.slice(0, 10)}T00:00:00`))
  : 'Без даты';

export const isPast = (value?: string) => Boolean(value && new Date(`${value.slice(0, 10)}T23:59:59`) < new Date());
