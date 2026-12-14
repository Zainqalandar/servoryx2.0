import { z } from 'zod';
import { defineRecord } from '../../shared/persistence/definition';
import {
  countField,
  date,
  enumField,
  idField,
  integer,
  objectId,
} from '../../shared/persistence/values';

export const pushDelivery = defineRecord(
  z
    .strictObject({
      notificationId: objectId,
      deviceId: objectId,
      status: z.enum(['PENDING', 'PROCESSING', 'PROCESSED', 'FAILED']),
      outcome: z.enum(['SENT', 'SKIPPED']).optional(),
      attempts: integer(),
      availableAt: date,
      lockedUntil: date.optional(),
      lockedBy: z.uuid().optional(),
      lastErrorCode: z
        .string()
        .regex(/^[A-Z_]{1,80}$/)
        .optional(),
      processedAt: date.optional(),
    })
    .refine(
      row =>
        (row.status === 'PROCESSING'
          ? !!row.lockedUntil && !!row.lockedBy
          : !row.lockedUntil && !row.lockedBy) &&
        (row.status === 'PROCESSED'
          ? !!row.processedAt && !!row.outcome
          : !row.processedAt && !row.outcome),
    ),
  {
    notificationId: idField('notifications'),
    deviceId: idField('deviceRegistrations'),
    status: enumField(
      ['PENDING', 'PROCESSING', 'PROCESSED', 'FAILED'],
      'PENDING',
    ),
    outcome: { type: String, enum: ['SENT', 'SKIPPED'] },
    attempts: countField,
    availableAt: { type: Date, required: true, default: Date.now },
    lockedUntil: Date,
    lockedBy: String,
    lastErrorCode: String,
    processedAt: Date,
  },
  [
    [
      { notificationId: 1, deviceId: 1 },
      { unique: true, name: 'push_notification_device_unique' },
    ],
    [{ status: 1, availableAt: 1 }],
    [{ status: 1, lockedUntil: 1 }],
  ],
);
