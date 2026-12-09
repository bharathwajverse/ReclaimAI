import { Router } from 'express';
import { z } from 'zod';
import { decideClaim, submitVerificationAnswers } from '../agents/verificationAgent.js';
import { requireAuth } from '../middleware/auth.js';
import { createVerificationRateLimiter } from '../middleware/security.js';
import { getStore } from '../services/store.js';
import { asyncHandler, resolveErrorStatus, sendError } from '../utils/http.js';

const SubmitAnswersSchema = z.object({
  answers: z
    .array(
      z.object({
        questionId: z.string().min(1).max(60),
        answer: z.string().trim().min(1).max(500),
      })
    )
    .min(1),
});

const DecideClaimSchema = z.object({
  decision: z.enum(['approved', 'rejected']),
  note: z.string().trim().max(400).optional(),
});

export function createClaimsRouter(): Router {
  const router = Router();

  router.get(
    '/',
    requireAuth,
    asyncHandler(async (req, res) => {
      const claims = await getStore().listClaims({
        userId: req.user!.role === 'staff' ? undefined : req.user!.uid,
        isDemo: false,
      });
      res.json({ success: true, data: claims });
    })
  );

  router.post(
    '/:id/answers',
    requireAuth,
    createVerificationRateLimiter(15),
    asyncHandler(async (req, res) => {
      const parsed = SubmitAnswersSchema.safeParse(req.body);
      if (!parsed.success) return sendError(res, 400, 'Invalid answers payload.');

      try {
        const updated = await submitVerificationAnswers(
          String(req.params.id),
          req.user!.uid,
          parsed.data.answers
        );
        return res.json({ success: true, data: updated });
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to evaluate answers.';
        return sendError(res, resolveErrorStatus(msg), msg);
      }
    })
  );

  router.post(
    '/:id/decide',
    requireAuth,
    asyncHandler(async (req, res) => {
      const parsed = DecideClaimSchema.safeParse(req.body);
      if (!parsed.success) return sendError(res, 400, 'Invalid decision payload.');

      try {
        const updated = await decideClaim({
          claimId: String(req.params.id),
          actorId: req.user!.uid,
          actorRole: req.user!.role,
          decision: parsed.data.decision,
          note: parsed.data.note,
        });
        return res.json({ success: true, data: updated });
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to decide claim.';
        return sendError(res, resolveErrorStatus(msg), msg);
      }
    })
  );

  return router;
}
