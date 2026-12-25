import { z } from 'zod';
import { moneySchema, phoneNumber, recordId } from '../../shared/contracts';
import {
  assetIdentifier,
  businessTypes,
  currencies,
  text,
  timezone,
  workingHours,
} from '../../shared/persistence/values';

export const businessParams = z.strictObject({ businessId: recordId });
export const branchParams = businessParams.extend({ branchId: recordId });
export const serviceParams = businessParams.extend({ serviceId: recordId });
export const offeringParams = branchParams.extend({ serviceId: recordId });

const businessFields = z.strictObject({
  name: text(160),
  description: text(4000),
});
export const businessInput = businessFields.extend({
  type: z.enum(businessTypes),
});
export const businessPatch = businessFields
  .partial()
  .refine(value => Object.keys(value).length > 0);

const branchFields = z.strictObject({
  name: text(160),
  address: text(500),
  contactPhone: phoneNumber,
  countryCode: z
    .string()
    .trim()
    .toUpperCase()
    .pipe(z.string().regex(/^[A-Z]{2}$/)),
  city: text(120),
  serviceAreas: z.array(text(120)).min(1).max(50),
  location: z.strictObject({
    latitude: z.number().min(-90).max(90),
    longitude: z.number().min(-180).max(180),
  }),
  timezone: timezone
    .refine(
      value =>
        value.toUpperCase() === 'UTC' ||
        /^[A-Za-z][A-Za-z0-9_+-]*(\/[A-Za-z0-9_+-]+)+$/.test(value),
    )
    .transform(
      value =>
        new Intl.DateTimeFormat('en', { timeZone: value }).resolvedOptions()
          .timeZone,
    ),
  priceCurrencyCode: z.enum(currencies),
  workingHours: workingHours.transform(days =>
    [...days].sort((a, b) => a.weekday - b.weekday),
  ),
});
export const branchInput = branchFields.extend({
  countryCode: branchFields.shape.countryCode.default('PK'),
  priceCurrencyCode: branchFields.shape.priceCurrencyCode.default('PKR'),
});
export const branchPatch = branchFields
  .partial()
  .refine(value => Object.keys(value).length > 0);

export const serviceInput = z.strictObject({
  name: text(160),
  description: text(4000),
  categoryId: recordId.nullable().optional(),
  imageAssetId: assetIdentifier,
  basePrice: moneySchema,
});
export const servicePatch = serviceInput
  .partial()
  .refine(value => Object.keys(value).length > 0);

export const offeringInput = z.strictObject({
  enabled: z.boolean(),
  overridePrice: moneySchema.nullable().optional(),
});
