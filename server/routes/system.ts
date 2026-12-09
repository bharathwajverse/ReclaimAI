import { Router } from 'express';
import type { DashboardStats } from '../../shared/types.js';
import { loadConfig } from '../config/env.js';
import { requireAuth } from '../middleware/auth.js';
import { ensureDemoScenarioSeeded } from '../services/demoSeed.js';
import { getStore } from '../services/store.js';
import { SAFE_PICKUP_LOCATIONS } from '../agents/recoveryAgent.js';
import { asyncHandler } from '../utils/http.js';

export function createSystemRouter(): Router {
  const router = Router();
  const config = loadConfig();

  router.get('/config', (_req, res) => {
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

  router.get('/health', (_req, res) => {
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

  router.get(
    '/demo',
    asyncHandler(async (_req, res) => {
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
    })
  );

  router.get(
    '/dashboard',
    requireAuth,
    asyncHandler(async (req, res) => {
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
        pendingVerifications: claims.filter(
          (c) => c.status === 'pending_answers' || c.status === 'under_review'
        ).length,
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
    })
  );

  router.get(
    '/agent-logs',
    requireAuth,
    asyncHandler(async (req, res) => {
      const limitParam = Number(req.query.limit || 60);
      const limit = Number.isFinite(limitParam) ? Math.min(100, Math.max(1, limitParam)) : 60;
      const logs = await getStore().listAgentLogs(limit, false);
      res.json({ success: true, data: logs });
    })
  );

  return router;
}
