import { constants } from 'node:fs';
import { open } from 'node:fs/promises';
import { resolve } from 'node:path';
import type { Environment } from '../../configs/environment';
import { imageLimit } from './contracts';

export function createDemoMediaReader(config: Environment, databaseName: string) {
  const directory = config.DEMO_MEDIA_DIRECTORY;
  if (
    !directory ||
    config.NODE_ENV !== 'development' ||
    databaseName !== 'servoryx_demo' ||
    !/^mongodb:\/\/(?:127\.0\.0\.1|localhost):27018\/servoryx_demo(?:\?|$)/.test(config.MONGODB_URI)
  ) return undefined;

  const root = resolve(directory);
  return async (assetId: string, bytes: number) => {
    const key = /^demo_meridian_([a-z0-9]+(?:_[a-z0-9]+)*)$/.exec(assetId)?.[1];
    if (!key || bytes < 12 || bytes > imageLimit) return null;
    const path = resolve(root, `${key.replaceAll('_', '-')}.webp`);
    try {
      const file = await open(path, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
      try {
        const info = await file.stat();
        if (!info.isFile() || info.size !== bytes) return null;
        const content = Buffer.alloc(bytes);
        const result = await file.read(content, 0, bytes, 0);
        return result.bytesRead === bytes &&
          content.toString('ascii', 0, 4) === 'RIFF' &&
          content.toString('ascii', 8, 12) === 'WEBP'
          ? content : null;
      } finally {
        await file.close();
      }
    } catch {
      return null;
    }
  };
}
