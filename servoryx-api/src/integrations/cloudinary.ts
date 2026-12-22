import { v2 as cloudinary } from 'cloudinary';
import type { Environment } from '../configs/environment';
import { AppError } from '../shared/errors';

export type StoredObject = {
  publicId: string;
  resourceType: 'image' | 'raw';
  format: 'webp' | 'pdf' | 'wav';
};

export interface MediaProvider {
  upload(object: StoredObject, buffer: Buffer): Promise<{ assetId: string }>;
  destroy(object: StoredObject): Promise<void>;
  signedDownload(object: StoredObject, expiresAt: Date): string;
}

export function providerUnavailable() {
  return new AppError(
    503,
    'MEDIA_UNAVAILABLE',
    'Media storage is temporarily unavailable.',
  );
}

export function createCloudinaryProvider(
  config: Environment,
): MediaProvider | null {
  const { CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET } =
    config;
  if (!CLOUDINARY_CLOUD_NAME || !CLOUDINARY_API_KEY || !CLOUDINARY_API_SECRET)
    return null;
  const credentials = {
    cloud_name: CLOUDINARY_CLOUD_NAME,
    api_key: CLOUDINARY_API_KEY,
    api_secret: CLOUDINARY_API_SECRET,
    secure: true,
    signature_algorithm: 'sha256',
  };
  const options = (object: StoredObject) => ({
    ...credentials,
    resource_type: object.resourceType,
    type: 'authenticated' as const,
    timeout: 25000,
  });
  return {
    async upload(object, buffer) {
      return new Promise((resolve, reject) => {
        const stream = cloudinary.uploader.upload_stream(
          {
            ...options(object),
            public_id: object.publicId,
            overwrite: false,
            use_filename: false,
          },
          (error, result) => {
            if (
              error ||
              !result ||
              result.public_id !== object.publicId ||
              result.type !== 'authenticated' ||
              result.resource_type !== object.resourceType ||
              typeof result.asset_id !== 'string' ||
              !/^[a-zA-Z0-9_-]{1,200}$/.test(result.asset_id)
            ) {
              reject(providerUnavailable());
            } else resolve({ assetId: result.asset_id });
          },
        );
        stream.once('error', () => reject(providerUnavailable()));
        stream.end(buffer);
      });
    },
    async destroy(object) {
      try {
        const result = await cloudinary.uploader.destroy(object.publicId, {
          ...options(object),
          invalidate: true,
        });
        if (!['ok', 'not found'].includes(result.result))
          throw providerUnavailable();
      } catch {
        throw providerUnavailable();
      }
    },
    signedDownload(object, expiresAt) {
      const url = new URL(
        cloudinary.utils.private_download_url(
          object.publicId,
          object.resourceType === 'raw' ? '' : object.format,
          {
            ...options(object),
            expires_at: Math.floor(expiresAt.getTime() / 1000),
            attachment: object.resourceType === 'raw',
          },
        ),
      );
      if (
        url.origin !== 'https://api.cloudinary.com' ||
        !url.searchParams.has('expires_at')
      )
        throw providerUnavailable();
      return url.href;
    },
  };
}
