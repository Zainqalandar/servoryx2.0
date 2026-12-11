import { test } from 'node:test';
import assert from 'node:assert/strict';
import SwaggerParser from '@apidevtools/swagger-parser';
import request from 'supertest';
import { openApiDocument } from '../src/configs/openapi';
import { fixture } from './helpers';
import { moneySchema, utcDateSchema } from '../src/shared/contracts';

test('OpenAPI validates and operation examples agree with the actual HTTP contracts', async () => {
  const copy = JSON.parse(JSON.stringify(openApiDocument));
  const document = await SwaggerParser.validate(copy);
  assert.ok('openapi' in document && document.openapi === '3.0.3');
  const { app } = fixture();
  for (const path of [
    '/api/test',
    '/api/v1/health',
    '/api/v1/ready',
  ] as const) {
    const result = await request(app).get(path).expect(200);
    const example =
      openApiDocument.paths[path].get.responses['200'].content[
        'application/json'
      ].example;
    assert.ok(example);
    if (result.body.meta) {
      assert.equal(
        utcDateSchema.safeParse(result.body.meta.timestamp).success,
        true,
      );
      result.body.meta = 'meta' in example ? example.meta : undefined;
    }
    assert.deepEqual(result.body, example);
  }
  assert.equal(
    moneySchema.safeParse({
      amount:
        openApiDocument.components.schemas.Money.properties.amount.example,
      currencyCode: 'PKR',
    }).success,
    true,
  );
});
