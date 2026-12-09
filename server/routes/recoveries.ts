import { Router } from 'express';
import { z } from 'zod';
import {
  createOrIssueRecovery,
  redeemHandoverCode,
  SAFE_PICKUP_LOCATIONS,
  sanitizeRecoveryForClient,
} from '../agents/recoveryAgent.js';
import { requireAuth } from '../middleware/auth.js';
import { getStore } from '../services/store.js';
import { asyncHandler, resolveErrorStatus, sendError } from '../utils/http.js';

const CreateRecoverySchema = z.object({
  claimId: z.string().min(1).max(80),
  pickupLocation: z.string().trim().min(3).max(160),
  ttlMinutes: z.number().int().min(1).max(10080).optional(),
});

const RedeemRecoverySchema = z.object({
  code: z.string().trim().min(4).max(32),
});

export function createRecoveriesRouter(): Router {
  const router = Router();

  router.get(
    '/',
    requireAuth,
    asyncHandler(async (req, res) => {
      const list = await getStore().listRecoveries({
        userId: req.user!.role === 'staff' ? undefined : req.user!.uid,
        isDemo: false,
      });
      res.json({
        success: true,
        data: list.map(sanitizeRecoveryForClient),
        pickupLocations: SAFE_PICKUP_LOCATIONS,
      });
    })
  );

  router.post(
    '/',
    requireAuth,
    asyncHandler(async (req, res) => {
      const parsed = CreateRecoverySchema.safeParse(req.body);
      if (!parsed.success) return sendError(res, 400, 'Invalid recovery request.');

      const claim = await getStore().getClaim(parsed.data.claimId);
      if (!claim) return sendError(res, 404, 'Claim not found.');

      if (
        claim.claimantId !== req.user!.uid &&
        claim.finderId !== req.user!.uid &&
        req.user!.role !== 'staff'
      ) {
        return sendError(res, 403, 'Forbidden.');
      }

      try {
        const result = await createOrIssueRecovery({
          claim,
          pickupLocation: parsed.data.pickupLocation,
          ttlMinutes: parsed.data.ttlMinutes,
        });
        const canSeeCode = claim.claimantId === req.user!.uid || req.user!.role === 'staff';
        return res.status(201).json({
          success: true,
          data: {
            recovery: result.recovery,
            oneTimeCode: canSeeCode ? result.oneTimeCode : null,
          },
        });
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to issue handover code.';
        return sendError(res, resolveErrorStatus(msg), msg);
      }
    })
  );

  router.post(
    '/:id/redeem',
    requireAuth,
    asyncHandler(async (req, res) => {
      const parsed = RedeemRecoverySchema.safeParse(req.body);
      if (!parsed.success) return sendError(res, 400, 'Invalid handover code format.');

      try {
        const recovery = await redeemHandoverCode({
          recoveryId: String(req.params.id),
          code: parsed.data.code,
          actorId: req.user!.uid,
          actorRole: req.user!.role,
        });
        return res.json({ success: true, data: recovery });
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to redeem handover code.';
        return sendError(res, resolveErrorStatus(msg), msg);
      }
    })
  );

  return router;
}
