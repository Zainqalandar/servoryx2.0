import { z } from 'zod';
import { send } from '../../services/http';
import { authorized } from '../../services/session';
import { publicConfig } from '../../config/publicConfig';

export type MediaScope =
  | {
      purpose:
        | 'COMPANY_LOGO'
        | 'COMPANY_COVER'
        | 'VERIFICATION_DOCUMENT'
        | 'ACCOUNT_PHOTO';
    }
  | {
      purpose: 'SERVICE_IMAGE' | 'PRODUCT_IMAGE';
      businessId: string;
    }
  | { purpose: 'CHAT_VOICE'; inquiryId: string }
  | ({ purpose: 'CHAT_IMAGE' } & (
      | { inquiryId: string; branchServiceId?: never }
      | { inquiryId?: never; branchServiceId: string }
    ));

export type SelectedFile = {
  uri: string;
  name: string;
  type: string;
  size?: number;
};

export function isSupportedPhoto(file: SelectedFile) {
  return (
    (file.size ?? 0) <= 5 * 1024 * 1024 &&
    ['image/jpeg', 'image/png', 'image/webp'].includes(file.type)
  );
}

const mime = z.enum(['image/webp', 'application/pdf', 'audio/wav']);
export const mediaReferenceSchema = z.object({
  assetId: z.string().regex(/^[A-Za-z0-9_-]{1,200}$/),
  resourceType: z.enum(['image', 'raw']),
  visibility: z.enum(['PUBLIC', 'RESTRICTED']),
});
const uploaded = z.object({
  ref: mediaReferenceSchema,
  purpose: z.enum([
    'COMPANY_LOGO',
    'COMPANY_COVER',
    'VERIFICATION_DOCUMENT',
    'SERVICE_IMAGE',
    'PRODUCT_IMAGE',
    'CHAT_IMAGE',
    'CHAT_VOICE',
    'ACCOUNT_PHOTO',
  ]),
  mimeType: mime,
  bytes: z
    .number()
    .int()
    .positive()
    .max(10 * 1024 * 1024),
  status: z.enum(['UPLOADED', 'ATTACHED']),
});
export const mediaTicketSchema = z.object({
  url: z
    .string()
    .regex(
      /^https:\/\/api\.cloudinary\.com\/v1_1\/[a-zA-Z0-9_-]+\/(image|raw)\/download\?[^\s#]+$/,
    ),
  expiresAt: z.iso.datetime({ precision: 3 }),
  mimeType: mime,
});

export type UploadedMedia = z.infer<typeof uploaded>;
export type MediaRef = z.infer<typeof mediaReferenceSchema>;
export type MediaTicket = z.infer<typeof mediaTicketSchema>;

export function uploadMedia(
  scope: MediaScope,
  file: SelectedFile,
  requestKey: string,
  signal: AbortSignal,
  onProgress: (percent: number) => void,
) {
  const body = new FormData();
  for (const [key, value] of Object.entries(scope)) {
    if (typeof value === 'string') body.append(key, value);
  }
  body.append('requestKey', requestKey);
  // RN FormData accepts a native URI part. No base64 conversion or device path logging.
  body.append('file', { uri: file.uri, type: file.type, name: file.name });
  return authorized(uploaded, {
    method: 'POST',
    url: '/media',
    data: body,
    signal,
    timeout: 55000,
    onUploadProgress: ({ loaded, total }) => {
      if (total && total > 0)
        onProgress(Math.min(99, Math.round((loaded / total) * 100)));
    },
  });
}

export function fetchMediaTicket(
  ref: MediaRef,
  signal: AbortSignal,
  anonymous = false,
) {
  const demoPath = `/api/v1/media/${ref.assetId}/demo-image`;
  const schema =
    __DEV__ &&
    ref.visibility === 'PUBLIC' &&
    ref.resourceType === 'image' &&
    /^demo_(meridian|marketplace)_[a-z0-9_]+$/.test(ref.assetId)
      ? mediaTicketSchema.or(
          z.object({
            url: z
              .literal(demoPath)
              .transform(path => publicConfig.apiOrigin + path),
            expiresAt: z.iso.datetime({ precision: 3 }),
            mimeType: z.literal('image/webp'),
          }),
        )
      : mediaTicketSchema;
  const config = {
    method: 'POST',
    url: '/media/' + encodeURIComponent(ref.assetId) + '/access',
    signal,
  };
  return anonymous && ref.visibility === 'PUBLIC'
    ? send(schema, config)
    : authorized(schema, config);
}

export function discardMedia(ref: MediaRef, signal?: AbortSignal) {
  return authorized(z.undefined(), {
    method: 'DELETE',
    url: '/media/' + encodeURIComponent(ref.assetId),
    signal,
  });
}

const stagedPage = z.object({
  items: z
    .array(
      uploaded.extend({
        status: z.literal('UPLOADED'),
        createdAt: z.iso.datetime({ precision: 3 }),
      }),
    )
    .max(100),
  page: z.object({ nextCursor: z.string().max(256).nullable() }),
});

export function listStagedMedia(
  scope: MediaScope,
  cursor: string | null,
  signal: AbortSignal,
) {
  return authorized(stagedPage, {
    url: '/media',
    params: { ...scope, limit: 10, ...(cursor ? { cursor } : {}) },
    signal,
  });
}
