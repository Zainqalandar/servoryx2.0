import { z } from 'zod';
import { businessType, currency } from './contracts';

const text = (maximum: number) =>
  z.string().trim().min(1, 'Required.').max(maximum);
const phone = text(40).refine(
  value =>
    /^\+?[0-9() .-]+$/.test(value) &&
    /^\+?\d{7,15}$/.test(value.replace(/[() .-]/g, '')),
  'Enter a phone number with 7 to 15 digits.',
);

export const companyForm = z.object({
  name: text(160),
  description: text(4000),
  address: text(500),
  contactPhone: phone,
  contactEmail: text(254).pipe(z.email('Enter a valid email address.')),
  employeeCount: z
    .string()
    .trim()
    .regex(/^\d{1,7}$/, 'Enter a whole number from 0 to 1,000,000.')
    .refine(
      value => Number(value) <= 1000000,
      'Enter a whole number from 0 to 1,000,000.',
    ),
});
export const businessForm = z.object({
  name: text(160),
  description: text(4000),
  type: businessType,
});

export const amountInput = z
  .string()
  .trim()
  .regex(
    /^(0|[1-9]\d{0,11})(\.\d{1,2})?$/,
    'Enter a non-negative price with up to two decimal places.',
  );
export function decimalAmount(value: string) {
  const [whole, fraction = ''] = value.trim().split('.');
  return whole + '.' + fraction.padEnd(2, '0');
}

export const serviceForm = z.object({
  name: text(160),
  description: text(4000),
  categoryId: z.string(),
  currencyCode: currency,
  amount: amountInput,
});

export const weekdayNames = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
] as const;
export function splitAreas(value: string) {
  return value
    .split(/[,\n]/)
    .map(area => area.trim())
    .filter(Boolean);
}
const areaKey = (value: string) =>
  value.normalize('NFKC').replace(/\s+/g, ' ').trim().toLowerCase();
function coordinate(max: number, label: string) {
  return z
    .string()
    .trim()
    .refine(
      value =>
        /^-?(?:\d+(?:\.\d*)?|\.\d+)$/.test(value) &&
        Math.abs(Number(value)) <= max,
      'Enter ' + label.toLowerCase() + ' from −' + max + ' to ' + max + '.',
    );
}
const timezone = text(100).refine(value => {
  if (!/^UTC$|^[A-Za-z][A-Za-z0-9_+-]*(\/[A-Za-z0-9_+-]+)+$/i.test(value))
    return false;
  try {
    Intl.DateTimeFormat('en', { timeZone: value });
    return true;
  } catch {
    return false;
  }
}, 'Enter a timezone such as Asia/Karachi or UTC.');
const clock = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Use 24-hour HH:mm.');
const period = z
  .object({ open: clock, close: clock, overnight: z.boolean() })
  .refine(
    value =>
      value.overnight ? value.close < value.open : value.close > value.open,
    {
      path: ['close'],
      message: 'Check the closing time and overnight setting.',
    },
  );
const minute = (time: string) =>
  Number(time.slice(0, 2)) * 60 + Number(time.slice(3));
const week = 7 * 1440;
const workingHours = z
  .array(
    z.object({
      weekday: z.number().int().min(0).max(6),
      intervals: z.array(period).max(3),
    }),
  )
  .length(7)
  .superRefine((days, context) => {
    const ranges = days.flatMap((day, dayIndex) =>
      day.intervals.map((value, intervalIndex) => ({
        start: day.weekday * 1440 + minute(value.open),
        end:
          (day.weekday + Number(value.overnight)) * 1440 + minute(value.close),
        dayIndex,
        intervalIndex,
      })),
    );
    const expanded = [
      ...ranges,
      ...ranges.map(row => ({
        ...row,
        start: row.start + week,
        end: row.end + week,
      })),
    ].sort((left, right) => left.start - right.start);
    const overlapIndex = expanded.findIndex(
      (row, index) => index > 0 && row.start < expanded[index - 1]!.end,
    );
    if (overlapIndex > 0) {
      const overlap = expanded[overlapIndex]!;
      const preceding = expanded[overlapIndex - 1]!;
      const opening =
        days[overlap.dayIndex]!.intervals[overlap.intervalIndex]!.open;
      const closing =
        days[preceding.dayIndex]!.intervals[preceding.intervalIndex]!.close;
      context.addIssue({
        code: 'custom',
        path: [overlap.dayIndex, 'intervals', overlap.intervalIndex, 'open'],
        message: `Overlaps another interval: opens at ${opening}, before the preceding interval ends at ${closing}.`,
      });
    }
  });

export const branchForm = z.object({
  name: text(160),
  address: text(500),
  contactPhone: phone,
  countryCode: z
    .string()
    .trim()
    .regex(/^[A-Za-z]{2}$/, 'Enter a two-letter country code.'),
  city: text(120),
  serviceAreas: text(6200).superRefine((value, context) => {
    const areas = splitAreas(value);
    if (
      !areas.length ||
      areas.length > 50 ||
      areas.some(area => area.length > 120)
    )
      context.addIssue({
        code: 'custom',
        message: 'Enter 1 to 50 areas, each up to 120 characters.',
      });
    if (new Set(areas.map(areaKey)).size !== areas.length)
      context.addIssue({
        code: 'custom',
        message: 'List each coverage area once.',
      });
  }),
  latitude: coordinate(90, 'Latitude'),
  longitude: coordinate(180, 'Longitude'),
  timezone,
  priceCurrencyCode: currency,
  workingHours,
});
