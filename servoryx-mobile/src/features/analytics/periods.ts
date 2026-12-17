import type { DateRange } from './api';

export const dayMs = 86_400_000;

export const periods = [
  { value: 7, label: 'Last 7 days' },
  { value: 30, label: 'Last 30 days' },
  { value: 90, label: 'Last 90 days' },
] as const;

export type Period = (typeof periods)[number]['value'];

const utcDate = (ms: number) => new Date(ms).toISOString().slice(0, 10);

export function datesFor(days: Period, today: number): DateRange {
  return {
    from: utcDate(today - (days - 1) * dayMs),
    to: utcDate(today + dayMs),
  };
}

const rangeFormat = new Intl.DateTimeFormat(undefined, {
  timeZone: 'UTC',
  year: 'numeric',
  month: 'short',
  day: 'numeric',
});
const shortStart = new Intl.DateTimeFormat(undefined, {
  timeZone: 'UTC',
  month: 'short',
  day: 'numeric',
});

export function rangeLabel({ from, to }: DateRange) {
  const first = new Date(from);
  const last = new Date(Date.parse(to) - dayMs);
  if (first.getTime() === last.getTime()) return rangeFormat.format(last);
  const start =
    first.getUTCFullYear() === last.getUTCFullYear() ? shortStart : rangeFormat;
  return `${start.format(first)} – ${rangeFormat.format(last)}`;
}
