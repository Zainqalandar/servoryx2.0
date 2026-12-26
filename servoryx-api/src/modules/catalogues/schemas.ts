import { Schema } from 'mongoose';
import { z } from 'zod';
import { discoveryIndexes, exploreOfferIndex } from '../discovery/indexes';
import { defineRecord } from '../../shared/persistence/definition';
import {
  objectId,
  text,
  workingHours,
  timezone,
  moneyValue,
  publicImage,
  currencies,
  businessTypes,
  normalizedKey,
  idField,
  optionalId,
  stringField,
  enumField,
  boolField,
  mediaSchema,
  moneyMongoSchema,
} from '../../shared/persistence/values';

const periodSchema = new Schema(
  {
    open: stringField(5),
    close: stringField(5),
    overnight: { type: Boolean, required: true },
  },
  { _id: false, strict: 'throw', versionKey: false },
);
const daySchema = new Schema(
  {
    weekday: {
      type: Number,
      required: true,
      min: 0,
      max: 6,
      validate: Number.isInteger,
    },
    intervals: { type: [periodSchema], required: true, default: undefined },
  },
  { _id: false, strict: 'throw', versionKey: false },
);
export const branch = defineRecord(
  z.strictObject({
    companyId: objectId,
    businessId: objectId,
    name: text(160),
    address: text(500),
    contactPhone: text(40),
    countryCode: z.string().regex(/^[A-Z]{2}$/),
    city: text(120),
    cityKey: text(120),
    serviceAreas: z.array(text(120)).min(1).max(50),
    serviceAreaKeys: z.array(text(120)).min(1).max(50),
    location: z.strictObject({
      latitude: z.number().min(-90).max(90),
      longitude: z.number().min(-180).max(180),
    }),
    timezone,
    priceCurrencyCode: z.enum(currencies),
    workingHours,
    active: z.boolean(),
  }),
  {
    companyId: idField('companies'),
    businessId: idField('businesses'),
    name: stringField(160),
    address: stringField(500),
    contactPhone: stringField(40),
    countryCode: stringField(2),
    city: stringField(120),
    cityKey: stringField(120),
    serviceAreas: { type: [String], required: true, default: undefined },
    serviceAreaKeys: { type: [String], required: true, default: undefined },
    location: {
      type: new Schema(
        {
          latitude: { type: Number, required: true, min: -90, max: 90 },
          longitude: { type: Number, required: true, min: -180, max: 180 },
        },
        { _id: false, strict: 'throw', versionKey: false },
      ),
      required: true,
    },
    timezone: stringField(100),
    priceCurrencyCode: enumField(currencies),
    workingHours: { type: [daySchema], required: true, default: undefined },
    active: boolField,
  },
  [
    ...discoveryIndexes,
    [{ countryCode: 1, cityKey: 1, active: 1, businessId: 1 }],
    [{ countryCode: 1, serviceAreaKeys: 1, active: 1 }],
    [{ businessId: 1, active: 1, _id: 1 }],
    [{ companyId: 1, businessId: 1, createdAt: -1, _id: -1 }],
  ],
);
export const service = defineRecord(
  z.strictObject({
    companyId: objectId,
    businessId: objectId,
    categoryId: objectId.optional(),
    name: text(160),
    description: text(4000),
    image: publicImage,
    basePrice: moneyValue,
    active: z.boolean(),
  }),
  {
    companyId: idField('companies'),
    businessId: idField('businesses'),
    categoryId: optionalId('serviceCategories'),
    name: stringField(160),
    description: stringField(4000),
    image: { type: mediaSchema, required: true },
    basePrice: { type: moneyMongoSchema, required: true },
    active: boolField,
  },
  [
    [{ companyId: 1, businessId: 1, active: 1, _id: 1 }],
    [{ companyId: 1, businessId: 1, createdAt: -1, _id: -1 }],
    [{ categoryId: 1 }, { sparse: true }],
  ],
);
export const branchService = defineRecord(
  z.strictObject({
    companyId: objectId,
    businessId: objectId,
    branchId: objectId,
    serviceId: objectId,
    enabled: z.boolean(),
    overridePrice: moneyValue.optional(),
  }),
  {
    companyId: idField('companies'),
    businessId: idField('businesses'),
    branchId: idField('branches'),
    serviceId: idField('services'),
    enabled: boolField,
    overridePrice: moneyMongoSchema,
  },
  [
    [
      { branchId: 1, serviceId: 1 },
      { unique: true, name: 'branch_service_unique' },
    ],
    [{ branchId: 1, enabled: 1 }],
    [{ branchId: 1, enabled: 1, createdAt: -1, _id: -1 }],
    [{ branchId: 1, createdAt: -1, _id: -1 }],
    [{ serviceId: 1, enabled: 1 }],
    exploreOfferIndex,
  ],
);
export const category = defineRecord(
  z
    .strictObject({
      name: text(120),
      normalizedName: text(120),
      businessType: z.enum(businessTypes),
      active: z.boolean(),
      assignmentRevision: z.number().int().nonnegative().optional(),
    })
    .refine(value => value.normalizedName === normalizedKey(value.name)),
  {
    name: stringField(120),
    normalizedName: stringField(120),
    businessType: enumField(businessTypes),
    active: boolField,
    assignmentRevision: Number,
  },
  [
    [{ businessType: 1, active: 1, createdAt: -1, _id: -1 }],
    [
      { businessType: 1, normalizedName: 1 },
      { unique: true, name: 'category_name_unique' },
    ],
  ],
);
