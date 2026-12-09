import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { getStore } from '../services/store.js';
import { asyncHandler, sendError } from '../utils/http.js';

export function createNotificationsRouter(): Router {
  const router = Router();

  router.get(
    '/',
    requireAuth,
    asyncHandler(async (req, res) => {
      const items = await getStore().listNotifications(req.user!.uid, false);
      res.json({ success: true, data: items });
    })
  );

  router.post(
    '/read-all',
    requireAuth,
    asyncHandler(async (req, res) => {
      const updatedCount = await getStore().markAllNotificationsRead(req.user!.uid);
      res.json({ success: true, data: { updatedCount } });
    })
  );

  router.post(
    '/:id/read',
    requireAuth,
    asyncHandler(async (req, res) => {
      const updated = await getStore().markNotificationRead(String(req.params.id), req.user!.uid);
      if (!updated) return sendError(res, 404, 'Notification not found.');
      return res.json({ success: true, data: updated });
    })
  );

  return router;
}
