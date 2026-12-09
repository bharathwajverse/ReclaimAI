import express from 'express';
import cors from 'cors';
import multer from 'multer';
import crypto from 'node:crypto';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';
import type { DashboardStats, PrivateEvidence, Report } from '../shared/types.js';
import { loadConfig } from './config/env.js';
import {
  createApiRateLimiter,
  createSecurityHeaders,
  createVerificationRateLimiter,
} from './middleware/security.js';
import { requireAuth } from './middleware/auth.js';
import { getStore } from './services/store.js';
import { ImageValidationError, storageService } from './services/storage.js';
import { ensureDemoScenarioSeeded } from './services/demoSeed.js';
import { orchestrateReportPipeline } from './agents/orchestrator.js';
import { dismissMatch } from './agents/matchingAgent.js';
import {
  decideClaim,
  initiateVerificationClaim,
  submitVerificationAnswers,
} from './agents/verificationAgent.js';
import {
  createOrIssueRecovery,
  redeemHandoverCode,
  SAFE_PICKUP_LOCATIONS,
  sanitizeRecoveryForClient,
} from './agents/recoveryAgent.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 4 * 1024 * 1024 },
});

const CreateReportSchema = z.object({
  type: z.enum(['lost', 'found']),
  itemName: z.string().trim().min(2).max(120),
  category: z.enum([
    'ID Card',
    'Electronics',
    'Wallet & Keys',
    'Books & Notes',
    'Accessories',
    'Bags & Apparel',
    'Other',
  ]),
  description: z.string().trim().min(5).max(1000),
  color: z.string().trim().min(2).max(60),
  brand: z.string().trim().max(60).optional().default(''),
  campusLocation: z.string().trim().min(2).max(160),
  eventTime: z
    .string()
    .trim()
    .min(4)
    .max(60)
    .refine((val) => !Number.isNaN(Date.parse(val)), {
      message: 'eventTime must be a valid ISO date/time string.',
    }),
  distinguishingAttributes: z.string().trim().max(500).optional().default(''),
  confidentialDetails: z.string().trim().max(500).optional().default(''),
  hiddenMarkings: z.string().trim().max(300).optional().default(''),
  serialOrIdHint: z.string().trim().max(120).optional().default(''),
});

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

const CreateRecoverySchema = z.object({
  claimId: z.string().min(1).max(80),
  pickupLocation: z.string().trim().min(3).max(160),
  ttlMinutes: z.number().int().min(1).max(10080).optional(),
});

const RedeemRecoverySchema = z.object({
  code: z.string().trim().min(4).max(32),
});

export function createApp() {
  const app = express();
  const config = loadConfig();

  app.set('trust proxy', 1);
  app.use(createSecurityHeaders());
  app.use(
    cors({
      origin: config.nodeEnv === 'production' ? true : [config.appOrigin, 'http://localhost:5173'],
      credentials: true,
    })
  );
  app.use(express.json({ limit: '1mb' }));
  app.use('/api', createApiRateLimiter(150));

  // Public non-secret runtime Firebase configuration for Cloud Run deployments
  app.get('/api/config', (_req, res) => {
    res.json({
      success: true,
      data: {
        firebase: {
          apiKey: process.env.VITE_FIREBASE_API_KEY || '',
          authDomain: process.env.VITE_FIREBASE_AUTH_DOMAIN || '',
          projectId: process.env.VITE_FIREBASE_PROJECT_ID || config.gcpProjectId || '',
          storageBucket: process.env.VITE_FIREBASE_STORAGE_BUCKET || '',
          messagingSenderId: process.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '',
          appId: process.env.VITE_FIREBASE_APP_ID || '',
        },
      },
    });
  });

  // Public health check
  app.get('/api/health', (_req, res) => {
    const store = getStore();
    res.json({
      success: true,
      data: {
        status: 'ok',
        firestore: store.isFirestoreBacked(),
        gcs: config.useGcs,
        geminiConfigured: Boolean(config.geminiApiKey),
        model: config.geminiModel,
        timestamp: new Date().toISOString(),
      },
    });
  });

  // Public isolated synthetic demo scenario (never mixed with genuine user data)
  app.get('/api/demo', async (_req, res) => {
    await ensureDemoScenarioSeeded();
    const store = getStore();
    const [reports, matches, claims, notifications, agentLogs] = await Promise.all([
      store.listReports({ isDemo: true }),
      store.listMatches({ isDemo: true }),
      store.listClaims({ isDemo: true }),
      store.listNotifications('demo-student-ananya', true),
      store.listAgentLogs(25, true),
    ]);

    const stats: DashboardStats = {
      totalReports: reports.length,
      lostReports: reports.filter((r) => r.type === 'lost').length,
      foundReports: reports.filter((r) => r.type === 'found').length,
      activeMatches: matches.length,
      pendingVerifications: claims.filter((c) => c.status !== 'approved' && c.status !== 'rejected').length,
      recoveredItems: reports.filter((r) => r.status === 'recovered').length,
      agentRuns: agentLogs.length,
    };

    res.json({
      success: true,
      data: {
        isDemo: true,
        stats,
        reports,
        matches,
        claims,
        notifications,
        agentLogs,
        pickupLocations: SAFE_PICKUP_LOCATIONS,
      },
    });
  });

  // Authenticated Dashboard
  app.get('/api/dashboard', requireAuth, async (req, res) => {
    const store = getStore();
    const uid = req.user!.uid;
    const [reports, matches, claims, notifications, agentLogs] = await Promise.all([
      store.listReports({ isDemo: false }),
      store.listMatches({ isDemo: false }),
      store.listClaims({ userId: uid, isDemo: false }),
      store.listNotifications(uid, false),
      store.listAgentLogs(20, false),
    ]);

    const stats: DashboardStats = {
      totalReports: reports.length,
      lostReports: reports.filter((r) => r.type === 'lost').length,
      foundReports: reports.filter((r) => r.type === 'found').length,
      activeMatches: matches.filter((m) => m.status !== 'rejected' && m.status !== 'recovered').length,
      pendingVerifications: claims.filter((c) => c.status === 'pending_answers' || c.status === 'under_review').length,
      recoveredItems: reports.filter((r) => r.status === 'recovered').length,
      agentRuns: agentLogs.length,
    };

    res.json({
      success: true,
      data: {
        user: req.user,
        stats,
        recentReports: reports.slice(0, 6),
        recentMatches: matches.slice(0, 5),
        unreadNotifications: notifications.filter((n) => !n.read).length,
        recentAgentLogs: agentLogs.slice(0, 8),
        pickupLocations: SAFE_PICKUP_LOCATIONS,
      },
    });
  });

  // Reports
  app.get('/api/reports', requireAuth, async (req, res) => {
    const store = getStore();
    const typeFilter = req.query.type === 'lost' || req.query.type === 'found' ? req.query.type : undefined;
    const mine = req.query.mine === 'true';
    const reports = await store.listReports({
      type: typeFilter,
      ownerId: mine ? req.user!.uid : undefined,
      isDemo: false,
    });
    res.json({ success: true, data: reports });
  });

  app.post('/api/reports', requireAuth, upload.single('image'), async (req, res) => {
    try {
      const parsed = CreateReportSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({
          success: false,
          error: 'Invalid report data.',
          details: parsed.error.flatten().fieldErrors,
        });
      }

      const data = parsed.data;
      if (
        data.type === 'found' &&
        !data.confidentialDetails &&
        !data.hiddenMarkings &&
        !data.serialOrIdHint
      ) {
        return res.status(400).json({
          success: false,
          error: 'Found item reports must include private identifying evidence for ownership verification.',
        });
      }

      const reportId = `rpt_${crypto.randomUUID().slice(0, 12)}`;
      const now = new Date().toISOString();

      let imageStorageKey: string | null = null;
      let imageMimeType: string | null = null;
      if (req.file) {
        const processed = await storageService.processAndUpload(
          req.file.buffer,
          req.file.mimetype,
          reportId
        );
        imageStorageKey = processed.storageKey;
        imageMimeType = processed.mimeType;
      }

      const report: Report = {
        id: reportId,
        type: data.type,
        ownerId: req.user!.uid,
        ownerName: req.user!.displayName,
        itemName: data.itemName,
        category: data.category,
        description: data.description,
        color: data.color,
        brand: data.brand || '',
        campusLocation: data.campusLocation,
        eventTime: data.eventTime,
        distinguishingAttributes: data.distinguishingAttributes || '',
        hasImage: Boolean(imageStorageKey),
        imageStorageKey,
        imageMimeType,
        perception: null,
        status: 'open',
        isDemo: false,
        createdAt: now,
        updatedAt: now,
      };

      const privateEvidence: PrivateEvidence | null =
        data.type === 'found'
          ? {
              reportId,
              ownerId: req.user!.uid,
              confidentialDetails: data.confidentialDetails || '',
              hiddenMarkings: data.hiddenMarkings || '',
              serialOrIdHint: data.serialOrIdHint || '',
              createdAt: now,
              updatedAt: now,
            }
          : null;

      const store = getStore();
      await store.createReport(report, privateEvidence);

      // Run Perception -> Matching -> Notification pipeline before completing request
      const { matches } = await orchestrateReportPipeline(report, 'report_submitted');
      const finalReport = (await store.getReport(reportId)) || report;

      return res.status(201).json({
        success: true,
        data: {
          report: finalReport,
          matches,
        },
      });
    } catch (err) {
      if (err instanceof ImageValidationError) {
        return res.status(400).json({ success: false, error: err.message });
      }
      return res.status(500).json({
        success: false,
        error: 'Failed to create report. Please try again.',
      });
    }
  });

  app.get('/api/reports/:id', requireAuth, async (req, res) => {
    const store = getStore();
    const report = await store.getReport(String(req.params.id));
    if (!report) {
      return res.status(404).json({ success: false, error: 'Report not found.' });
    }

    const canViewPrivate =
      report.ownerId === req.user!.uid || req.user!.role === 'staff' || req.user!.role === 'admin';
    const privateEvidence = canViewPrivate ? await store.getPrivateEvidence(report.id) : null;

    return res.json({
      success: true,
      data: {
        report,
        privateEvidence,
      },
    });
  });

  app.get('/api/reports/:id/image', requireAuth, async (req, res) => {
    const store = getStore();
    const report = await store.getReport(String(req.params.id));
    if (!report || !report.hasImage || !report.imageStorageKey) {
      return res.status(404).json({ success: false, error: 'Image not found.' });
    }

    // Protect found-item photographs from unauthorized browsing
    if (report.type === 'found') {
      const isOwnerOrStaff =
        report.ownerId === req.user!.uid || req.user!.role === 'staff' || req.user!.role === 'admin';
      if (!isOwnerOrStaff) {
        const matches = await store.listMatches({ userId: req.user!.uid, isDemo: report.isDemo });
        const hasMatch = matches.some((m) => m.foundReportId === report.id);
        if (!hasMatch) {
          return res.status(403).json({
            success: false,
            error: 'Forbidden: found-item images are restricted to the finder, staff, or matched claimants.',
          });
        }
      }
    }

    const img = await storageService.getImageBuffer(report.imageStorageKey);
    if (!img) {
      return res.status(404).json({ success: false, error: 'Image data unavailable.' });
    }

    res.setHeader('Content-Type', img.mimeType);
    res.setHeader('Cache-Control', 'private, max-age=300');
    return res.send(img.buffer);
  });

  // Matches
  app.get('/api/matches', requireAuth, async (req, res) => {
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
  });

  app.post('/api/matches/:id/claim', requireAuth, async (req, res) => {
    try {
      const store = getStore();
      const match = await store.getMatch(String(req.params.id));
      if (!match) {
        return res.status(404).json({ success: false, error: 'Match not found.' });
      }
      if (match.lostOwnerId !== req.user!.uid && req.user!.role !== 'staff') {
        return res.status(403).json({
          success: false,
          error: 'Forbidden: only the lost-item owner can initiate a claim for this match.',
        });
      }

      const claim = await initiateVerificationClaim(match, req.user!.uid);
      return res.status(201).json({ success: true, data: claim });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to initiate claim.';
      return res.status(400).json({ success: false, error: message });
    }
  });

  app.post('/api/matches/:id/dismiss', requireAuth, async (req, res) => {
    try {
      const updated = await dismissMatch(
        String(req.params.id),
        req.user!.uid,
        req.user!.role
      );
      return res.json({ success: true, data: updated });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to dismiss match.';
      const status = message.startsWith('Forbidden') ? 403 : message.includes('not found') ? 404 : 400;
      return res.status(status).json({ success: false, error: message });
    }
  });

  // Claims & Ownership Verification
  app.get('/api/claims', requireAuth, async (req, res) => {
    const store = getStore();
    const claims = await store.listClaims({
      userId: req.user!.role === 'staff' ? undefined : req.user!.uid,
      isDemo: false,
    });
    res.json({ success: true, data: claims });
  });

  app.post(
    '/api/claims/:id/answers',
    requireAuth,
    createVerificationRateLimiter(15),
    async (req, res) => {
      const parsed = SubmitAnswersSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ success: false, error: 'Invalid answers payload.' });
      }

      try {
        const updated = await submitVerificationAnswers(
          String(req.params.id),
          req.user!.uid,
          parsed.data.answers
        );
        return res.json({ success: true, data: updated });
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Failed to evaluate answers.';
        const status = message.startsWith('Forbidden') ? 403 : 400;
        return res.status(status).json({ success: false, error: message });
      }
    }
  );

  app.post('/api/claims/:id/decide', requireAuth, async (req, res) => {
    const parsed = DecideClaimSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ success: false, error: 'Invalid decision payload.' });
    }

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
      const message = err instanceof Error ? err.message : 'Failed to decide claim.';
      const status = message.startsWith('Forbidden') ? 403 : 400;
      return res.status(status).json({ success: false, error: message });
    }
  });

  // Recoveries
  app.get('/api/recoveries', requireAuth, async (req, res) => {
    const store = getStore();
    const list = await store.listRecoveries({
      userId: req.user!.role === 'staff' ? undefined : req.user!.uid,
      isDemo: false,
    });
    res.json({
      success: true,
      data: list.map(sanitizeRecoveryForClient),
      pickupLocations: SAFE_PICKUP_LOCATIONS,
    });
  });

  app.post('/api/recoveries', requireAuth, async (req, res) => {
    const parsed = CreateRecoverySchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ success: false, error: 'Invalid recovery request.' });
    }

    const store = getStore();
    const claim = await store.getClaim(parsed.data.claimId);
    if (!claim) {
      return res.status(404).json({ success: false, error: 'Claim not found.' });
    }
    if (
      claim.claimantId !== req.user!.uid &&
      claim.finderId !== req.user!.uid &&
      req.user!.role !== 'staff'
    ) {
      return res.status(403).json({ success: false, error: 'Forbidden.' });
    }

    try {
      const result = await createOrIssueRecovery({
        claim,
        pickupLocation: parsed.data.pickupLocation,
        ttlMinutes: parsed.data.ttlMinutes,
      });
      // Only return the plaintext one-time code to the claimant (or staff) on issuance
      const canSeeCode = claim.claimantId === req.user!.uid || req.user!.role === 'staff';
      return res.status(201).json({
        success: true,
        data: {
          recovery: result.recovery,
          oneTimeCode: canSeeCode ? result.oneTimeCode : null,
        },
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to issue handover code.';
      return res.status(400).json({ success: false, error: message });
    }
  });

  app.post('/api/recoveries/:id/redeem', requireAuth, async (req, res) => {
    const parsed = RedeemRecoverySchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ success: false, error: 'Invalid handover code format.' });
    }

    try {
      const recovery = await redeemHandoverCode({
        recoveryId: String(req.params.id),
        code: parsed.data.code,
        actorId: req.user!.uid,
        actorRole: req.user!.role,
      });
      return res.json({ success: true, data: recovery });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to redeem handover code.';
      const status = message.startsWith('Forbidden') ? 403 : 400;
      return res.status(status).json({ success: false, error: message });
    }
  });

  // Notifications
  app.get('/api/notifications', requireAuth, async (req, res) => {
    const store = getStore();
    const items = await store.listNotifications(req.user!.uid, false);
    res.json({ success: true, data: items });
  });

  app.post('/api/notifications/:id/read', requireAuth, async (req, res) => {
    const store = getStore();
    const updated = await store.markNotificationRead(String(req.params.id), req.user!.uid);
    if (!updated) {
      return res.status(404).json({ success: false, error: 'Notification not found.' });
    }
    return res.json({ success: true, data: updated });
  });

  // Agent Activity
  app.get('/api/agent-logs', requireAuth, async (_req, res) => {
    const store = getStore();
    const logs = await store.listAgentLogs(60, false);
    res.json({ success: true, data: logs });
  });

  // Serve built React frontend when dist/client exists (production & local built server)
  const clientDir = path.resolve(process.cwd(), 'dist/client');
  const clientIndex = path.join(clientDir, 'index.html');
  if (!config.isTest && fs.existsSync(clientIndex)) {
    app.use(express.static(clientDir));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api')) return next();
      return res.sendFile(clientIndex);
    });
  }

  // Centralized error handler so Multer size/MIME errors and unexpected exceptions return sanitized JSON
  app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    if (err instanceof multer.MulterError) {
      return res.status(400).json({
        success: false,
        error: err.code === 'LIMIT_FILE_SIZE' ? 'Uploaded image exceeds the 4 MB limit.' : 'Invalid file upload.',
      });
    }
    return res.status(500).json({
      success: false,
      error: 'Internal server error.',
    });
  });

  return app;
}
