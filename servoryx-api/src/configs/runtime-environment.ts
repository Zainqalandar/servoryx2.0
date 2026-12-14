import { readFileSync } from 'node:fs';
import { ConfigurationError, parseEnvironment } from './environment';

const secretFields = [
  'MONGODB_URI',
  'AUTH_JWT_SECRET',
  'CLOUDINARY_CLOUD_NAME',
  'CLOUDINARY_API_KEY',
  'CLOUDINARY_API_SECRET',
] as const;

/** Mounted secrets stay out of image layers and the container environment. */
export function runtimeEnvironment(input: NodeJS.ProcessEnv) {
  const values = { ...input };
  for (const field of secretFields) {
    const fromFile = input[field + '_FILE'];
    if (!fromFile) continue;
    if (input[field] !== undefined)
      throw new ConfigurationError([field, field + '_FILE']);
    try {
      values[field] = readFileSync(fromFile, 'utf8').replace(/\r?\n$/, '');
      if (!values[field] || values[field]!.length > 4096)
        throw new Error('Secret file has an invalid length.');
    } catch {
      throw new ConfigurationError([field + '_FILE']);
    }
  }
  return parseEnvironment(values);
}
