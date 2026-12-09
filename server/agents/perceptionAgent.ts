import crypto from 'node:crypto';
import type { PerceptionAttributes, Report } from '../../shared/types.js';
import { getGeminiGateway } from '../services/gemini.js';
import { storageService } from '../services/storage.js';
import { getStore } from '../services/store.js';
import { recordAgentEvent } from './logger.js';

export function computeReportContentHash(report: Report): string {
  const payload = [
    report.itemName,
    report.category,
    report.description,
    report.color,
    report.brand,
    report.distinguishingAttributes,
    report.imageStorageKey || '',
  ].join('|');
  return crypto.createHash('sha256').update(payload).digest('hex').slice(0, 16);
}

export async function runPerceptionAgent(
  report: Report,
  trigger = 'report_submitted'
): Promise<PerceptionAttributes> {
  const start = Date.now();
  const store = getStore();
  const contentHash = computeReportContentHash(report);

  // Cache hit: avoid redundant Gemini calls unless report details or image changed
  if (
    report.perception &&
    report.perception.cachedAt &&
    (!report.perception.contentHash || report.perception.contentHash === contentHash)
  ) {
    await recordAgentEvent({
      agentName: 'Perception Agent',
      trigger,
      entityId: report.id,
      status: 'skipped',
      resultSummary: `Used cached AI fingerprint (${report.perception.modelUsed}).`,
      durationMs: Date.now() - start,
      isDemo: report.isDemo,
    });
    return report.perception;
  }

  try {
    let imageBuffer: Buffer | undefined;
    let imageMimeType: string | undefined;

    if (report.hasImage && report.imageStorageKey) {
      const img = await storageService.getImageBuffer(report.imageStorageKey);
      if (img) {
        imageBuffer = img.buffer;
        imageMimeType = img.mimeType;
      }
    }

    const rawAttributes = await getGeminiGateway().analyzeItem({
      itemName: report.itemName,
      category: report.category,
      description: report.description,
      color: report.color,
      brand: report.brand,
      distinguishingAttributes: report.distinguishingAttributes,
      imageBuffer,
      imageMimeType,
    });

    const attributes: PerceptionAttributes = {
      ...rawAttributes,
      contentHash,
    };

    await store.updateReport(report.id, { perception: attributes });

    await recordAgentEvent({
      agentName: 'Perception Agent',
      trigger,
      entityId: report.id,
      status: 'completed',
      resultSummary: `Extracted AI fingerprint (${attributes.distinctiveCharacteristics.length} traits) via ${attributes.modelUsed} (confidence ${Math.round(attributes.confidence * 100)}%).`,
      durationMs: Date.now() - start,
      isDemo: report.isDemo,
    });

    return attributes;
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Perception analysis failed';
    await recordAgentEvent({
      agentName: 'Perception Agent',
      trigger,
      entityId: report.id,
      status: 'failed',
      resultSummary: 'Perception Agent encountered an error.',
      error: message,
      durationMs: Date.now() - start,
      isDemo: report.isDemo,
    });
    throw err;
  }
}
