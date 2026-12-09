import { Router } from 'express';
import { dismissMatch } from '../agents/matchingAgent.js';
import { initiateVerificationClaim } from '../agents/verificationAgent.js';
import { requireAuth } from '../middleware/auth.js';
import { getStore } from '../services/store.js';
import { asyncHandler, resolveErrorStatus, sendError } from '../utils/http.js';

export function createMatchesRouter(): Router {
  const router = Router();

  router.get(
    '/',
    requireAuth,
    asyncHandler(async (req, res) => {
      const store = getStore();
      const matches = await store.listMatches({
        userId: req.user!.role === 'staff' ? undefined : req.user!.uid,
        isDemo: false,
      });
      const reports = await store.listReports({ isDemo: false });
      const reportMap = new Map(reports.map((r) => [r.id, r]));

      const enriched = matches.map((m) => ({
        ...m,
        lostReport: reportMap.get(m.lostReportId) || null,
        foundReport: reportMap.get(m.foundReportId) || null,
      }));

      res.json({ success: true, data: enriched });
    })
  );

  router.post(
    '/:id/claim',
    requireAuth,
    asyncHandler(async (req, res) => {
      const store = getStore();
      const match = await store.getMatch(String(req.params.id));
      if (!match) return sendError(res, 404, 'Match not found.');
      if (match.lostOwnerId !== req.user!.uid && req.user!.role !== 'staff') {
        return sendError(res, 403, 'Forbidden: only the lost-item owner can initiate a claim for this match.');
      }

      try {
        const claim = await initiateVerificationClaim(match, req.user!.uid);
        return res.status(201).json({ success: true, data: claim });
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to initiate claim.';
        return sendError(res, resolveErrorStatus(msg), msg);
      }
    })
  );

  router.post(
    '/:id/dismiss',
    requireAuth,
    asyncHandler(async (req, res) => {
      try {
        const updated = await dismissMatch(String(req.params.id), req.user!.uid, req.user!.role);
        return res.json({ success: true, data: updated });
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to dismiss match.';
        return sendError(res, resolveErrorStatus(msg), msg);
      }
    })
  );

  return router;
}
