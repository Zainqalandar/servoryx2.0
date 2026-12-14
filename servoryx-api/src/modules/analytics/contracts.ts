import { z } from 'zod';
import { recordId } from '../../shared/contracts';
import { AppError } from '../../shared/errors';
import { paginationSchema } from '../../shared/pagination';

export const analyticsScopes = ['COMPANY', 'BUSINESS', 'BRANCH'] as const;
export type AnalyticsScope = (typeof analyticsScopes)[number];
export const analyticsParams = z.strictObject({
  scope: z.enum(analyticsScopes),
  id: recordId,
});
export const scopesQuery = paginationSchema.extend({
  level: z.enum(analyticsScopes),
});

const dayMs = 86_400_000;
const dates = z.strictObject({ from: z.iso.date(), to: z.iso.date() });

export function analyticsPeriod(input: unknown) {
  const { from, to } = dates.parse(input);
  const start = new Date(from);
  const end = new Date(to);
  const days = (end.getTime() - start.getTime()) / dayMs;
  if (
    days < 1 ||
    days > 90 ||
    end.getTime() > Math.floor(Date.now() / dayMs) * dayMs + dayMs
  )
    throw new AppError(
      400,
      'VALIDATION_ERROR',
      'Choose 1 to 90 UTC days ending by the next UTC midnight.',
      [{ path: 'to', code: 'invalid_analytics_period' }],
    );
  return { from, to, start, end, days };
}

export type AnalyticsPeriod = ReturnType<typeof analyticsPeriod>;
export type ScopeOption = {
  scope: AnalyticsScope;
  id: string;
  name: string;
  companyName: string;
  businessName: string | null;
};
export function utcDay(start: Date, offset: number) {
  return new Date(start.getTime() + dayMs * offset).toISOString().slice(0, 10);
}
