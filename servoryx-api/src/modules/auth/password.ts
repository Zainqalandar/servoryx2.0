import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { AppError } from '../../shared/errors';

const options = { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 };
const derive = promisify(
  (
    password: string,
    salt: Buffer,
    callback: (error: Error | null, key: Buffer) => void,
  ) => scrypt(password, salt, 64, options, callback),
);
const format = 'scrypt-v1';
let pending = 0;

async function deriveBounded(password: string, salt: Buffer) {
  if (pending >= 4)
    throw new AppError(
      429,
      'RATE_LIMITED',
      'Sign-in is busy. Try again shortly.',
    );
  pending++;
  try {
    return await derive(password, salt);
  } finally {
    pending--;
  }
}

export async function hashPassword(password: string) {
  const salt = randomBytes(16);
  const key = await deriveBounded(password, salt);
  return [format, salt.toString('hex'), key.toString('hex')].join('$');
}

export async function verifyPassword(password: string, encoded?: string) {
  const [version, salt = '', key = ''] = (encoded ?? '').split('$');
  const valid =
    version === format &&
    /^[0-9a-f]{32}$/.test(salt) &&
    /^[0-9a-f]{128}$/.test(key);
  const actual = await deriveBounded(
    password,
    valid ? Buffer.from(salt, 'hex') : Buffer.alloc(16),
  );
  const matches = timingSafeEqual(
    actual,
    valid ? Buffer.from(key, 'hex') : Buffer.alloc(64),
  );
  return valid && matches;
}
