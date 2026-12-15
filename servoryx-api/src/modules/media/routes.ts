import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import multer from 'multer';
import type { Logger } from 'pino';
import { z } from 'zod';
import { success } from '../../shared/contracts';
import { AppError } from '../../shared/errors';
import type { Actor } from './access';
import {
  assetParams,
  documentLimit,
  parseStagedQuery,
  uploadInput,
} from './contracts';
import type { createMediaService } from './service';

const empty = z.strictObject({});
const tooLarge = () =>
  new AppError(
    413,
    'PAYLOAD_TOO_LARGE',
    'Upload exceeds the allowed size or part count.',
  );
const invalidUpload = () =>
  new AppError(
    400,
    'VALIDATION_ERROR',
    'Send one file and the required upload fields.',
  );

const parseFile = multer({
  storage: multer.memoryStorage(),
  limits: {
    // Busboy fires its limit event at equality. The validator accepts exactly 10 MiB.
    fileSize: documentLimit + 1,
    files: 1,
    fields: 5,
    parts: 7,
    fieldSize: 128,
    fieldNameSize: 32,
  },
}).single('file');

export function mediaRoutes(
  service: ReturnType<typeof createMediaService>,
  authenticate: (header: string | undefined) => Promise<Actor>,
  logger: Logger,
) {
  const router = Router();
  let uploads = 0;
  const throttle = rateLimit({
    limit: 12,
    windowMs: 60000,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (_req, _res, next) =>
      next(
        new AppError(
          429,
          'RATE_LIMITED',
          'Too many uploads. Try again shortly.',
        ),
      ),
    logger: {
      warn: () => logger.warn({ event: 'media_rate_limit_configuration' }),
      error: () => logger.error({ event: 'media_rate_limit_configuration' }),
    },
  });

  router.post('/media', throttle, async (req, res) => {
    const actor = await authenticate(req.get('authorization'));
    if (res.destroyed) return;
    empty.parse(req.query);
    if (
      !req.is('multipart/form-data') ||
      (req.get('content-encoding') ?? 'identity').toLowerCase() !== 'identity'
    )
      throw new AppError(
        415,
        'UNSUPPORTED_MEDIA_TYPE',
        'Upload must use multipart/form-data with identity encoding.',
      );
    if (Number(req.get('content-length')) > documentLimit + 16 * 1024)
      throw tooLarge();
    if (uploads >= 4)
      throw new AppError(
        503,
        'MEDIA_UNAVAILABLE',
        'Media storage is busy. Try again shortly.',
      );
    uploads++;
    try {
      await new Promise<void>((resolve, reject) => {
        const onClose = () =>
          reject(
            new AppError(400, 'REQUEST_ABORTED', 'Upload did not finish.'),
          );
        res.once('close', onClose);
        parseFile(req, res, (error: unknown) => {
          res.off('close', onClose);
          if (!error) resolve();
          else if (
            error instanceof multer.MulterError &&
            [
              'LIMIT_FILE_SIZE',
              'LIMIT_FILE_COUNT',
              'LIMIT_FIELD_COUNT',
              'LIMIT_PART_COUNT',
              'LIMIT_FIELD_VALUE',
            ].includes(error.code)
          )
            reject(tooLarge());
          else reject(invalidUpload());
        });
      });
      if (!req.file?.size) throw invalidUpload();
      const result = await service.upload(
        actor,
        uploadInput.parse(req.body),
        req.file,
      );
      res.status(result.created ? 201 : 200).json(success(req, result.data));
    } finally {
      uploads--;
    }
  });
  router.get('/media', async (req, res) => {
    const actor = await authenticate(req.get('authorization'));
    if (req.body !== undefined) empty.parse(req.body);
    res.json(
      success(req, await service.staged(actor, parseStagedQuery(req.query))),
    );
  });
  router.post('/media/:assetId/access', async (req, res) => {
    empty.parse(req.query);
    if (req.body !== undefined) empty.parse(req.body);
    const authorization = req.get('authorization');
    const actor =
      authorization === undefined ? null : await authenticate(authorization);
    res.json(
      success(
        req,
        await service.link(actor, assetParams.parse(req.params).assetId),
      ),
    );
  });
  router.get('/media/:assetId/demo-image', async (req, res) => {
    empty.parse(req.query);
    if (req.body !== undefined) empty.parse(req.body);
    const content = await service.demoImage(assetParams.parse(req.params).assetId);
    res.type('image/webp').send(content);
  });
  router.delete('/media/:assetId', async (req, res) => {
    const actor = await authenticate(req.get('authorization'));
    empty.parse(req.query);
    if (req.body !== undefined) empty.parse(req.body);
    await service.discard(actor, assetParams.parse(req.params).assetId);
    res.status(204).end();
  });
  return router;
}
