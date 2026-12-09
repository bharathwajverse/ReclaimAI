import crypto from 'node:crypto';
import type { ClaimRecord, RecoveryRecord } from '../../shared/types.js';
import { getStore, type StoredRecoveryRecord } from '../services/store.js';
import { recordAgentEvent } from './logger.js';
import { runNotificationAgent } from './notificationAgent.js';

export const SAFE_PICKUP_LOCATIONS = [
  'Main Campus Security Desk (Block A Lobby)',
  'Central Library Front Reception Desk',
  'Student Affairs & Welfare Office (Admin Block)',
  'Engineering Block Ground Floor Helpdesk',
];

const MAX_REDEEM_ATTEMPTS = 5;

function hashHandoverCode(code: string, recoveryId: string): string {
  return crypto.createHash('sha256').update(`${recoveryId}:${code.trim().toUpperCase()}`).digest('hex');
}

function generateOneTimeCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = crypto.randomBytes(6);
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += alphabet[bytes[i] % alphabet.length];
  }
  return `RCL-${code}`;
}

export function sanitizeRecoveryForClient(rec: StoredRecoveryRecord): RecoveryRecord {
  const { codeHash: _omitted, ...publicRec } = rec;
  return publicRec;
}

export async function createOrIssueRecovery(params: {
  claim: ClaimRecord;
  pickupLocation: string;
  ttlMinutes?: number;
}): Promise<{ recovery: RecoveryRecord; oneTimeCode: string }> {
  const start = Date.now();
  const store = getStore();

  if (params.claim.status !== 'approved') {
    throw new Error('Recovery can only be scheduled for an approved claim.');
  }

  const existingList = await store.listRecoveries({ isDemo: params.claim.isDemo });
  const existing = existingList.find((r) => r.claimId === params.claim.id);

  if (existing && existing.status === 'recovered') {
    throw new Error('Item has already been recovered.');
  }

  const id = existing?.id || `rec_${crypto.randomUUID().slice(0, 12)}`;
  const oneTimeCode = generateOneTimeCode();
  const codeHash = hashHandoverCode(oneTimeCode, id);
  const now = new Date();
  const ttlMs = (params.ttlMinutes ?? 24 * 60) * 60 * 1000;
  const expiresAt = new Date(now.getTime() + ttlMs).toISOString();

  const record: StoredRecoveryRecord = {
    id,
    claimId: params.claim.id,
    matchId: params.claim.matchId,
    lostReportId: params.claim.lostReportId,
    foundReportId: params.claim.foundReportId,
    claimantId: params.claim.claimantId,
    finderId: params.claim.finderId,
    pickupLocation: params.pickupLocation || SAFE_PICKUP_LOCATIONS[0],
    status: 'code_issued',
    codeHash,
    codeIssuedAt: now.toISOString(),
    codeExpiresAt: expiresAt,
    redeemedAt: null,
    redeemedBy: null,
    redeemAttempts: 0,
    isDemo: params.claim.isDemo,
    createdAt: existing?.createdAt || now.toISOString(),
    updatedAt: now.toISOString(),
  };

  if (existing) {
    await store.updateRecovery(id, record);
  } else {
    await store.createRecovery(record);
  }

  await runNotificationAgent({
    userId: params.claim.claimantId,
    type: 'recovery_update',
    title: 'Handover code issued',
    message: `Pickup scheduled at ${record.pickupLocation}. Present your one-time handover code to the finder/staff at pickup.`,
    deepLink: '/recovery',
    dedupeKey: `recovery_code_${id}_${record.codeIssuedAt}`,
    entityId: id,
    trigger: 'handover_code_issued',
    isDemo: params.claim.isDemo,
  });

  await recordAgentEvent({
    agentName: 'Recovery Agent',
    trigger: 'handover_code_issued',
    entityId: id,
    status: 'completed',
    resultSummary: `Issued hashed one-time handover code for pickup at ${record.pickupLocation}.`,
    durationMs: Date.now() - start,
    isDemo: params.claim.isDemo,
  });

  return {
    recovery: sanitizeRecoveryForClient(record),
    oneTimeCode,
  };
}

export async function redeemHandoverCode(params: {
  recoveryId: string;
  code: string;
  actorId: string;
  actorRole: 'student' | 'staff' | 'admin';
}): Promise<RecoveryRecord> {
  const start = Date.now();
  const store = getStore();
  const existing = await store.getRecovery(params.recoveryId);
  if (!existing) throw new Error('Recovery record not found.');

  const isAuthorized =
    existing.finderId === params.actorId ||
    params.actorRole === 'staff' ||
    params.actorRole === 'admin';

  if (!isAuthorized) {
    throw new Error('Forbidden: only the finder or authorized campus staff can confirm handover.');
  }

  if ((existing.redeemAttempts || 0) >= MAX_REDEEM_ATTEMPTS) {
    throw new Error('Maximum handover code attempts exceeded. Request a new code.');
  }

  const nowIso = new Date().toISOString();
  const result = await store.redeemRecoveryTransactional(
    params.recoveryId,
    params.actorId,
    nowIso,
    (rec) => {
      if (!rec.codeHash) return false;
      const candidateHash = hashHandoverCode(params.code, rec.id);
      return crypto.timingSafeEqual(Buffer.from(rec.codeHash), Buffer.from(candidateHash));
    }
  );

  if (!result.ok) {
    if (result.reason === 'Invalid handover code.') {
      const nextAttempts = (existing.redeemAttempts || 0) + 1;
      await store.updateRecovery(params.recoveryId, {
        redeemAttempts: nextAttempts,
        status: nextAttempts >= MAX_REDEEM_ATTEMPTS ? 'cancelled' : existing.status,
      });
    }
    await recordAgentEvent({
      agentName: 'Recovery Agent',
      trigger: 'handover_redeem',
      entityId: params.recoveryId,
      status: 'failed',
      resultSummary: 'Handover code redemption rejected.',
      error: result.reason,
      durationMs: Date.now() - start,
      isDemo: existing.isDemo,
    });
    throw new Error(result.reason);
  }

  await runNotificationAgent({
    userId: result.recovery.claimantId,
    type: 'recovery_update',
    title: 'Item successfully recovered!',
    message: `Your item handover at ${result.recovery.pickupLocation} is complete.`,
    deepLink: '/recovery',
    dedupeKey: `recovered_${result.recovery.id}`,
    entityId: result.recovery.id,
    trigger: 'handover_redeemed',
    isDemo: result.recovery.isDemo,
  });

  await recordAgentEvent({
    agentName: 'Recovery Agent',
    trigger: 'handover_redeemed',
    entityId: result.recovery.id,
    status: 'completed',
    resultSummary: `Transactional handover completed at ${result.recovery.pickupLocation}.`,
    durationMs: Date.now() - start,
    isDemo: result.recovery.isDemo,
  });

  return sanitizeRecoveryForClient(result.recovery);
}
