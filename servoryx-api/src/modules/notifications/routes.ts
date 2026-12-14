import { Router } from 'express';
import { z } from 'zod';
import { recordId, success } from '../../shared/contracts';
import { paginationSchema, parsePagination } from '../../shared/pagination';
import { audience } from '../auth/contracts';
import type { createAuthService } from '../auth/service';
import type { createNotificationService } from './service';

const params = z.strictObject({ id: recordId });
const empty = z.strictObject({});
const query = paginationSchema.extend({
  unread: z.enum(['true', 'false']).optional(),
});
const device = z.strictObject({
  audience,
  platform: z.enum(['ANDROID', 'IOS']),
  pushToken: z
    .string()
    .min(10)
    .max(4096)
    .regex(/^[\w:.-]+$/),
});

export function notificationRoutes(
  service: ReturnType<typeof createNotificationService>,
  authenticate: ReturnType<typeof createAuthService>['authenticateSession'],
) {
  const router = Router();
  router.get('/notifications', async (req, res) => {
    if (req.body !== undefined) empty.parse(req.body);
    const { account } = await authenticate(req.get('authorization'));
    const { unread, ...paging } = query.parse(req.query);
    const data = await service.list(
      account._id,
      parsePagination({
        ...paging,
        limit: String(paging.limit),
      }),
      unread === 'true',
    );
    res.json(success(req, data));
  });
  router.get('/notifications/:id', async (req, res) => {
    if (req.body !== undefined) empty.parse(req.body);
    empty.parse(req.query);
    const { account } = await authenticate(req.get('authorization'));
    res.json(
      success(
        req,
        await service.view(account._id, params.parse(req.params).id, false),
      ),
    );
  });
  router.patch('/notifications/:id/read', async (req, res) => {
    if (req.body !== undefined) empty.parse(req.body);
    empty.parse(req.query);
    const { account } = await authenticate(req.get('authorization'));
    res.json(
      success(
        req,
        await service.view(account._id, params.parse(req.params).id, true),
      ),
    );
  });
  router.put('/notification-devices/current', async (req, res) => {
    empty.parse(req.query);
    const session = await authenticate(req.get('authorization'));
    await service.bind(session, device.parse(req.body));
    res.status(204).end();
  });
  router.delete('/notification-devices/current', async (req, res) => {
    if (req.body !== undefined) empty.parse(req.body);
    empty.parse(req.query);
    const session = await authenticate(req.get('authorization'));
    await service.bind(session, null);
    res.status(204).end();
  });
  return router;
}
