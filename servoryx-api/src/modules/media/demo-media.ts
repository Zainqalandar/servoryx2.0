import { constants } from 'node:fs';
import { open } from 'node:fs/promises';
import { resolve } from 'node:path';
import type { Environment } from '../../configs/environment';
import { imageLimit } from './contracts';

const marketplaceRoot = resolve(__dirname, '../../../demo-media/marketplace');

export function meridianProductImagePath(assetId: string) {
  const key = /^demo_meridian_product_([a-z]+)$/.exec(assetId)?.[1];
  return key ? resolve(__dirname, '../../../demo-media/meridian-products', `${key}.webp`) : undefined;
}

export function marketplaceImagePath(assetId: string) {
  const artwork = /^demo_marketplace_v2_(logo_[a-z]+|service_[a-z]+_(?:plumbing|electrical)_[1-4])$/.exec(assetId)?.[1];
  if (artwork)
    return resolve(marketplaceRoot, 'artwork-v2', `${artwork.replaceAll('_', '-')}.webp`);
  const logo = /^demo_marketplace_logo_([a-z]+)$/.exec(assetId)?.[1];
  if (logo) return resolve(marketplaceRoot, `logo-${logo}.webp`);
  const photo = /^demo_marketplace_service_([a-z]+)_[a-z]+_(?:plumbing|electrical)_\d+$/.exec(assetId)?.[1];
  return photo ? resolve(marketplaceRoot, `service-${photo}.webp`) : undefined;
}

export function createDemoMediaReader(config: Environment, databaseName: string) {
  const directory = config.DEMO_MEDIA_DIRECTORY;
  if (
    config.NODE_ENV !== 'development' ||
    databaseName !== 'servoryx_demo' ||
    !/^mongodb:\/\/(?:127\.0\.0\.1|localhost):27018\/servoryx_demo(?:\?|$)/.test(config.MONGODB_URI)
  ) return undefined;

  return async (assetId: string, bytes: number) => {
    if (bytes < 12 || bytes > imageLimit) return null;
    const key = /^demo_meridian_([a-z0-9]+(?:_[a-z0-9]+)*)$/.exec(assetId)?.[1];
    const path = meridianProductImagePath(assetId) ?? (key && directory
      ? resolve(directory, `${key.replaceAll('_', '-')}.webp`)
      : marketplaceImagePath(assetId));
    if (!path) return null;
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
