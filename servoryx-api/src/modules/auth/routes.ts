import { Router, type RequestHandler } from 'express';
import { rateLimit } from 'express-rate-limit';
import type { Logger } from 'pino';
import { z } from 'zod';
import { success } from '../../shared/contracts';
import { AppError } from '../../shared/errors';
import {
  loginInput,
  registerInput,
  refreshInput,
  profileInput,
  accountPhotoInput,
  changePasswordInput,
} from './contracts';
import { accountDto, type createAuthService } from './service';

export function authRoutes(
  service: ReturnType<typeof createAuthService>,
  logger: Logger,
) {
  const router = Router();
  const empty = z.strictObject({});
  const noQuery: RequestHandler = (req, _res, next) => {
    empty.parse(req.query);
    next();
  };
  const throttle = (limit: number) =>
    rateLimit({
      windowMs: 60000,
      limit,
      standardHeaders: 'draft-8',
      legacyHeaders: false,
      logger: {
        warn: () => logger.warn('Auth limiter configuration warning'),
        error: () => logger.error('Auth limiter configuration error'),
      },
      handler: (_req, _res, next) =>
        next(
          new AppError(
            429,
            'RATE_LIMITED',
            'Too many attempts. Try again shortly.',
          ),
        ),
    });
  const credentials = throttle(10);
  const rotation = throttle(40);
  const passwordChanges = throttle(5);
  router.post('/auth/register', credentials, noQuery, async (req, res) => {
    res
      .status(201)
      .json(
        success(req, await service.register(registerInput.parse(req.body))),
      );
  });
  router.post('/auth/login', credentials, noQuery, async (req, res) => {
    res.json(success(req, await service.login(loginInput.parse(req.body))));
  });
  router.post('/auth/refresh', rotation, noQuery, async (req, res) => {
    res.json(success(req, await service.refresh(refreshInput.parse(req.body))));
  });
  router.post('/auth/logout', rotation, noQuery, async (req, res) => {
    await service.logout(refreshInput.parse(req.body));
    res.status(204).end();
  });
  router.get('/me', noQuery, async (req, res) => {
    if (req.body !== undefined) empty.parse(req.body);
    res.json(
      success(
        req,
        accountDto(await service.authenticate(req.get('authorization'))),
      ),
    );
  });
  router.patch('/me', noQuery, async (req, res) => {
    res.json(
      success(
        req,
        await service.patchProfile(
          req.get('authorization'),
          profileInput.parse(req.body).name,
        ),
      ),
    );
  });
  router.put('/me/photo', noQuery, async (req, res) => {
    const profile = await service.setPhoto(
      req.get('authorization'),
      accountPhotoInput.parse(req.body).assetId,
    );
    res.json(success(req, profile));
  });
  router.put('/me/password', passwordChanges, noQuery, async (req, res) => {
    await service.changePassword(
      req.get('authorization'),
      changePasswordInput.parse(req.body),
    );
    res.status(204).end();
  });
  return router;
}
