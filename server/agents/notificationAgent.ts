import crypto from 'node:crypto';
import type { NotificationRecord, NotificationType } from '../../shared/types.js';
import { getStore } from '../services/store.js';
import { recordAgentEvent } from './logger.js';

export async function runNotificationAgent(params: {
  userId: string;
  type: NotificationType;
  title: string;
  message: string;
  deepLink: string;
  dedupeKey: string;
  entityId: string;
  trigger: string;
  isDemo?: boolean;
}): Promise<boolean> {
  const start = Date.now();
  const store = getStore();

  const notification: NotificationRecord = {
    id: `ntf_${crypto.randomUUID().slice(0, 12)}`,
    userId: params.userId,
    type: params.type,
    title: params.title,
    message: params.message,
    deepLink: params.deepLink,
    dedupeKey: params.dedupeKey,
    read: false,
    isDemo: Boolean(params.isDemo),
    createdAt: new Date().toISOString(),
  };

  const created = await store.createNotificationIfNotExists(notification);

  await recordAgentEvent({
    agentName: 'Notification Agent',
    trigger: params.trigger,
    entityId: params.entityId,
    status: created ? 'completed' : 'skipped',
    resultSummary: created
      ? `Created "${params.type}" notification for user.`
      : `Deduplicated notification (${params.dedupeKey}).`,
    durationMs: Date.now() - start,
    isDemo: params.isDemo,
  });

  return created;
}
