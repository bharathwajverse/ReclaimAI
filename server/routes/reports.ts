import crypto from 'node:crypto';
import { Router } from 'express';
import multer from 'multer';
import { z } from 'zod';
import type { PrivateEvidence, Report } from '../../shared/types.js';
import { orchestrateReportPipeline } from '../agents/orchestrator.js';
import { requireAuth } from '../middleware/auth.js';
import { ImageValidationError, storageService } from '../services/storage.js';
import { getStore } from '../services/store.js';
import { asyncHandler, sendError } from '../utils/http.js';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 4 * 1024 * 1024 },
});

const ValidIsoDate = z
  .string()
  .trim()
  .min(4)
  .max(60)
  .refine((val) => !Number.isNaN(Date.parse(val)), {
    message: 'eventTime must be a valid ISO date/time string.',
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
  eventTime: ValidIsoDate,
  distinguishingAttributes: z.string().trim().max(500).optional().default(''),
  confidentialDetails: z.string().trim().max(500).optional().default(''),
  hiddenMarkings: z.string().trim().max(300).optional().default(''),
  serialOrIdHint: z.string().trim().max(120).optional().default(''),
});

const UpdateReportSchema = z.object({
  itemName: z.string().trim().min(2).max(120).optional(),
  description: z.string().trim().min(5).max(1000).optional(),
  color: z.string().trim().min(2).max(60).optional(),
  brand: z.string().trim().max(60).optional(),
  campusLocation: z.string().trim().min(2).max(160).optional(),
  eventTime: ValidIsoDate.optional(),
  distinguishingAttributes: z.string().trim().max(500).optional(),
});

export function createReportsRouter(): Router {
  const router = Router();

  router.get(
    '/',
    requireAuth,
    asyncHandler(async (req, res) => {
      const typeFilter = req.query.type === 'lost' || req.query.type === 'found' ? req.query.type : undefined;
      const mine = req.query.mine === 'true';
      const reports = await getStore().listReports({
        type: typeFilter,
        ownerId: mine ? req.user!.uid : undefined,
        isDemo: false,
      });
      res.json({ success: true, data: reports });
    })
  );

  router.post(
    '/',
    requireAuth,
    upload.single('image'),
    asyncHandler(async (req, res) => {
      const parsed = CreateReportSchema.safeParse(req.body);
      if (!parsed.success) {
        return sendError(res, 400, 'Invalid report data.', parsed.error.flatten().fieldErrors);
      }

      const data = parsed.data;
      if (data.type === 'found' && !data.confidentialDetails && !data.hiddenMarkings && !data.serialOrIdHint) {
        return sendError(
          res,
          400,
          'Found item reports must include private identifying evidence for ownership verification.'
        );
      }

      const reportId = `rpt_${crypto.randomUUID().slice(0, 12)}`;
      const now = new Date().toISOString();

      let imageStorageKey: string | null = null;
      let imageMimeType: string | null = null;
      if (req.file) {
        try {
          const processed = await storageService.processAndUpload(req.file.buffer, req.file.mimetype, reportId);
          imageStorageKey = processed.storageKey;
          imageMimeType = processed.mimeType;
        } catch (err) {
          if (err instanceof ImageValidationError) {
            return sendError(res, 400, err.message);
          }
          throw err;
        }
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

      const { matches } = await orchestrateReportPipeline(report, 'report_submitted');
      const finalReport = (await store.getReport(reportId)) || report;

      return res.status(201).json({
        success: true,
        data: { report: finalReport, matches },
      });
    })
  );

  router.patch(
    '/:id',
    requireAuth,
    asyncHandler(async (req, res) => {
      const parsed = UpdateReportSchema.safeParse(req.body);
      if (!parsed.success) {
        return sendError(res, 400, 'Invalid report update data.', parsed.error.flatten().fieldErrors);
      }

      const store = getStore();
      const existing = await store.getReport(String(req.params.id));
      if (!existing) return sendError(res, 404, 'Report not found.');
      if (existing.ownerId !== req.user!.uid && req.user!.role !== 'staff') {
        return sendError(res, 403, 'Forbidden: only the report owner can update this report.');
      }
      if (existing.status === 'recovered' || existing.status === 'closed') {
        return sendError(res, 400, `Cannot modify a report with status "${existing.status}".`);
      }

      const updated = await store.updateReport(existing.id, parsed.data);
      if (!updated) return sendError(res, 404, 'Report not found.');

      const { matches } = await orchestrateReportPipeline(updated, 'report_updated');
      const finalReport = (await store.getReport(existing.id)) || updated;
      return res.json({ success: true, data: { report: finalReport, matches } });
    })
  );

  router.delete(
    '/:id',
    requireAuth,
    asyncHandler(async (req, res) => {
      const store = getStore();
      const existing = await store.getReport(String(req.params.id));
      if (!existing) return sendError(res, 404, 'Report not found.');
      if (existing.ownerId !== req.user!.uid && req.user!.role !== 'staff') {
        return sendError(res, 403, 'Forbidden: only the report owner can withdraw this report.');
      }
      if (existing.status === 'recovered') {
        return sendError(res, 400, 'Recovered reports cannot be withdrawn.');
      }
      const closed = await store.updateReport(existing.id, { status: 'closed' });
      return res.json({ success: true, data: closed });
    })
  );

  router.get(
    '/:id',
    requireAuth,
    asyncHandler(async (req, res) => {
      const store = getStore();
      const report = await store.getReport(String(req.params.id));
      if (!report) return sendError(res, 404, 'Report not found.');

      const canViewPrivate =
        report.ownerId === req.user!.uid || req.user!.role === 'staff' || req.user!.role === 'admin';
      const privateEvidence = canViewPrivate ? await store.getPrivateEvidence(report.id) : null;

      return res.json({ success: true, data: { report, privateEvidence } });
    })
  );

  router.get(
    '/:id/image',
    requireAuth,
    asyncHandler(async (req, res) => {
      const store = getStore();
      const report = await store.getReport(String(req.params.id));
      if (!report || !report.hasImage || !report.imageStorageKey) {
        return sendError(res, 404, 'Image not found.');
      }

      if (report.type === 'found') {
        const isOwnerOrStaff =
          report.ownerId === req.user!.uid || req.user!.role === 'staff' || req.user!.role === 'admin';
        if (!isOwnerOrStaff) {
          const matches = await store.listMatches({ userId: req.user!.uid, isDemo: report.isDemo });
          const hasMatch = matches.some((m) => m.foundReportId === report.id);
          if (!hasMatch) {
            return sendError(
              res,
              403,
              'Forbidden: found-item images are restricted to the finder, staff, or matched claimants.'
            );
          }
        }
      }

      const img = await storageService.getImageBuffer(report.imageStorageKey);
      if (!img) return sendError(res, 404, 'Image data unavailable.');

      res.setHeader('Content-Type', img.mimeType);
      res.setHeader('Cache-Control', 'private, max-age=300');
      return res.send(img.buffer);
    })
  );

  return router;
}
