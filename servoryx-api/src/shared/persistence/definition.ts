import {
  Schema,
  type SchemaDefinition,
  type IndexDefinition,
  type IndexOptions,
} from 'mongoose';
import type { z } from 'zod';

export type IndexSpec = readonly [IndexDefinition, IndexOptions?];
export interface RecordDefinition<T extends z.ZodType> {
  validation: T;
  schema: Schema<z.output<T>>;
}
export function defineRecord<T extends z.ZodType>(
  validation: T,
  fields: SchemaDefinition,
  indexes: readonly IndexSpec[] = [],
): RecordDefinition<T> {
  const schema = new Schema<z.output<T>>(
    fields as SchemaDefinition<z.output<T>>,
    {
      strict: 'throw',
      strictQuery: 'throw',
      timestamps: true,
      optimisticConcurrency: true,
      autoCreate: false,
      autoIndex: false,
      minimize: false,
      toJSON: {
        transform(_document, result) {
          for (const key of ['credentialHash', 'tokenHash', 'pushToken'])
            delete (result as Record<string, unknown>)[key];
          return result;
        },
      },
    },
  );
  for (const [keys, options] of indexes) schema.index(keys, options);
  return { validation, schema };
}
