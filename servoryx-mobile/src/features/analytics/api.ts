import { z } from 'zod';
import { authorized } from '../../services/session';
import { pageSchema, recordId } from '../owner/contracts';
import { rating } from '../discovery/discoveryApi';

const level = z.enum(['COMPANY', 'BUSINESS', 'BRANCH']);
export type AnalyticsLevel = z.infer<typeof level>;
export type AnalyticsTarget = { scope: AnalyticsLevel; id: string };

const count = z.number().int().nonnegative();
const scope = z.object({
  scope: level,
  id: recordId,
  name: z.string(),
  companyName: z.string(),
  businessName: z.string().nullable(),
});
const dateRange = z.object({ from: z.iso.date(), to: z.iso.date() });
export type DateRange = z.infer<typeof dateRange>;

const daily = z.object({
  date: z.iso.date(),
  views: count,
  inquiries: count,
  reviews: count,
});
const data = z.object({
  scope,
  period: dateRange.extend({ timezone: z.literal('UTC') }),
  inquiries: count,
  enabledServices: count,
  rating,
  views: z.object({
    total: count,
    company: count,
    business: count,
    branch: count,
    service: count,
    product: count,
    portfolio: count,
  }),
  trend: z.array(daily).min(1).max(90),
});
export type DailyActivity = z.infer<typeof daily>;
export type AnalyticsData = z.infer<typeof data>;

const base = '/company/analytics';
export const analyticsApi = {
  scopes: (
    selected: AnalyticsLevel,
    cursor: string | null,
    signal: AbortSignal,
  ) =>
    authorized(pageSchema(scope), {
      url: base + '/scopes',
      params: { level: level.parse(selected), cursor },
      signal,
    }),
  dashboard: (target: AnalyticsTarget, dates: DateRange, signal: AbortSignal) =>
    authorized(data, {
      url: `${base}/${level.parse(target.scope)}/${recordId.parse(target.id)}`,
      params: dateRange.parse(dates),
      signal,
    }),
};
