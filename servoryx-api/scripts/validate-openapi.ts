import SwaggerParser from '@apidevtools/swagger-parser';
import { openApiDocument } from '../src/configs/openapi';

void SwaggerParser.validate(JSON.parse(JSON.stringify(openApiDocument)))
  .then(() => {
    console.log(
      `OpenAPI ${openApiDocument.openapi} valid: ${
        Object.keys(openApiDocument.paths).length
      } documented paths.`,
    );
  })
  .catch(() => {
    console.error(
      'OpenAPI validation failed. Run the OpenAPI contract test for details.',
    );
    process.exitCode = 1;
  });
