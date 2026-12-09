import crypto from 'node:crypto';
import type {
  ClaimRecord,
  MatchRecord,
  PrivateEvidence,
  Report,
  VerificationAnswer,
  VerificationQuestion,
} from '../../shared/types.js';
import { getGeminiGateway } from '../services/gemini.js';
import { getStore } from '../services/store.js';
import { recordAgentEvent } from './logger.js';
import { runNotificationAgent } from './notificationAgent.js';

const MAX_VERIFICATION_ATTEMPTS = 3;

export function containsPrivateEvidenceLeak(prompt: string, evidence: PrivateEvidence | null): boolean {
  if (!evidence) return false;
  const rawEvidence = [
    evidence.confidentialDetails,
    evidence.hiddenMarkings,
    evidence.serialOrIdHint,
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();

  // Common English stopwords that should not count as leaks
  const safeWords = new Set(['with', 'from', 'inside', 'there', 'that', 'this', 'near', 'left', 'right', 'label', 'sticker', 'serial', 'number', 'ends', 'pocket', 'case']);
  const tokens = rawEvidence
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length >= 4 && !safeWords.has(t));

  const normalizedPrompt = prompt.toLowerCase();
  return tokens.some((token) => normalizedPrompt.includes(token));
}

async function buildQuestionsFromEvidence(
  foundReport: Report,
  evidence: PrivateEvidence | null
): Promise<VerificationQuestion[]> {
  if (evidence) {
    const gateway = getGeminiGateway();
    if (gateway.generateVerificationQuestions) {
      const evidenceText = [
        evidence.confidentialDetails,
        evidence.hiddenMarkings,
        evidence.serialOrIdHint,
      ]
        .filter(Boolean)
        .join(' | ');
      const aiQuestions = await gateway.generateVerificationQuestions({
        itemName: foundReport.itemName,
        category: foundReport.category,
        confidentialEvidence: evidenceText,
      });
      const safeAiQuestions = aiQuestions.filter(
        (q) => !containsPrivateEvidenceLeak(q.prompt, evidence)
      );
      if (safeAiQuestions.length > 0) {
        return safeAiQuestions;
      }
    }
  }

  const questions: VerificationQuestion[] = [];

  if (evidence?.hiddenMarkings) {
    questions.push({
      id: 'q_markings',
      prompt: 'Describe any unique markings, scratches, stickers, or engravings on the item that are not visible in public listings.',
      category: 'marking',
    });
  }

  if (evidence?.serialOrIdHint) {
    questions.push({
      id: 'q_identifier',
      prompt: 'Provide any identifying number, partial serial, or unique label/tag associated with this item.',
      category: 'identifier',
    });
  }

  if (evidence?.confidentialDetails) {
    questions.push({
      id: 'q_contents',
      prompt: 'What specific contents, accessories, or non-public details were inside or attached to the item?',
      category: 'contents',
    });
  }

  if (questions.length === 0) {
    questions.push({
      id: 'q_context',
      prompt: `Describe a specific distinguishing detail about your ${foundReport.itemName} and roughly where on ${foundReport.campusLocation} you believe you lost it.`,
      category: 'context',
    });
  }

  return questions;
}

export async function initiateVerificationClaim(
  match: MatchRecord,
  claimantId: string
): Promise<ClaimRecord> {
  const start = Date.now();
  const store = getStore();

  const existing = await store.findClaimByMatch(match.id);
  if (existing) return existing;

  const foundReport = await store.getReport(match.foundReportId);
  if (!foundReport) throw new Error('Found report not found.');

  const evidence = await store.getPrivateEvidence(foundReport.id);
  const questions = await buildQuestionsFromEvidence(foundReport, evidence);
  const now = new Date().toISOString();

  const claim: ClaimRecord = {
    id: `clm_${crypto.randomUUID().slice(0, 12)}`,
    matchId: match.id,
    lostReportId: match.lostReportId,
    foundReportId: match.foundReportId,
    claimantId,
    finderId: match.foundOwnerId,
    questions,
    answers: [],
    aiAssessment: null,
    attempts: 0,
    maxAttempts: MAX_VERIFICATION_ATTEMPTS,
    status: 'pending_answers',
    reviewerNote: null,
    isDemo: match.isDemo,
    createdAt: now,
    updatedAt: now,
  };

  await store.createClaim(claim);
  await store.updateMatch(match.id, { status: 'verifying' });
  await store.updateReport(match.lostReportId, { status: 'verification_pending' });
  await store.updateReport(match.foundReportId, { status: 'verification_pending' });

  await runNotificationAgent({
    userId: claimantId,
    type: 'verification_requested',
    title: 'Ownership verification ready',
    message: `Answer ${questions.length} verification question(s) to prove ownership of ${foundReport.itemName}.`,
    deepLink: `/verification?claimId=${claim.id}`,
    dedupeKey: `verify_init_${claim.id}`,
    entityId: claim.id,
    trigger: 'claim_initiated',
    isDemo: match.isDemo,
  });

  await recordAgentEvent({
    agentName: 'Ownership Verification Agent',
    trigger: 'claim_initiated',
    entityId: claim.id,
    status: 'completed',
    resultSummary: `Generated ${questions.length} non-leaking verification question(s) for match ${match.id}.`,
    durationMs: Date.now() - start,
    isDemo: match.isDemo,
  });

  return claim;
}

export async function submitVerificationAnswers(
  claimId: string,
  claimantId: string,
  answers: VerificationAnswer[]
): Promise<ClaimRecord> {
  const start = Date.now();
  const store = getStore();
  const claim = await store.getClaim(claimId);
  if (!claim) throw new Error('Claim not found.');
  if (claim.claimantId !== claimantId) throw new Error('Forbidden: only the claimant can submit answers.');
  if (claim.status === 'approved' || claim.status === 'rejected') {
    throw new Error(`Claim is already ${claim.status}.`);
  }
  if (claim.attempts >= claim.maxAttempts) {
    throw new Error('Maximum verification attempts exceeded.');
  }

  const foundReport = await store.getReport(claim.foundReportId);
  if (!foundReport) throw new Error('Found report not found.');

  const evidence = await store.getPrivateEvidence(claim.foundReportId);
  const confidentialText = evidence
    ? [evidence.confidentialDetails, evidence.hiddenMarkings, evidence.serialOrIdHint]
        .filter(Boolean)
        .join(' | ')
    : foundReport.distinguishingAttributes || foundReport.description;

  const assessment = await getGeminiGateway().assessOwnershipAnswers({
    itemSummary: `${foundReport.itemName} (${foundReport.category}, ${foundReport.color})`,
    confidentialEvidence: confidentialText,
    questions: claim.questions,
    answers,
  });

  const nextAttempts = claim.attempts + 1;
  const nextStatus =
    assessment.verdict === 'mismatch' && nextAttempts >= claim.maxAttempts
      ? 'rejected'
      : 'under_review';

  const updated = await store.updateClaim(claimId, {
    answers,
    aiAssessment: assessment,
    attempts: nextAttempts,
    status: nextStatus,
  });

  if (!updated) throw new Error('Failed to update claim.');

  await runNotificationAgent({
    userId: claim.finderId,
    type: 'verification_requested',
    title: 'Ownership answers submitted for review',
    message: `A claimant submitted verification answers for ${foundReport.itemName} (AI verdict: ${assessment.verdict.replace('_', ' ')}).`,
    deepLink: `/verification?claimId=${claim.id}`,
    dedupeKey: `verify_submit_${claim.id}_att_${nextAttempts}`,
    entityId: claim.id,
    trigger: 'answers_submitted',
    isDemo: claim.isDemo,
  });

  await recordAgentEvent({
    agentName: 'Ownership Verification Agent',
    trigger: 'answers_submitted',
    entityId: claim.id,
    status: 'completed',
    resultSummary: `Evaluated attempt ${nextAttempts}/${claim.maxAttempts}: verdict=${assessment.verdict}, score=${assessment.score}%.`,
    durationMs: Date.now() - start,
    isDemo: claim.isDemo,
  });

  return updated;
}

export async function decideClaim(params: {
  claimId: string;
  actorId: string;
  actorRole: 'student' | 'staff' | 'admin';
  decision: 'approved' | 'rejected';
  note?: string;
}): Promise<ClaimRecord> {
  const start = Date.now();
  const store = getStore();
  const claim = await store.getClaim(params.claimId);
  if (!claim) throw new Error('Claim not found.');

  const isAuthorized =
    claim.finderId === params.actorId || params.actorRole === 'staff' || params.actorRole === 'admin';
  if (!isAuthorized) {
    throw new Error('Forbidden: only the finder or authorized campus staff can approve or reject claims.');
  }

  // Prevent conflicting approved claims for the same found item
  if (params.decision === 'approved') {
    const allClaims = await store.listClaims({ isDemo: claim.isDemo });
    const conflicting = allClaims.find(
      (c) =>
        c.id !== claim.id &&
        c.foundReportId === claim.foundReportId &&
        c.status === 'approved'
    );
    if (conflicting) {
      throw new Error('Another claim has already been approved for this found item.');
    }
  }

  const updated = await store.updateClaim(claim.id, {
    status: params.decision,
    reviewerNote: params.note || null,
  });
  if (!updated) throw new Error('Failed to update claim.');

  await store.updateMatch(claim.matchId, {
    status: params.decision === 'approved' ? 'approved' : 'rejected',
  });

  if (params.decision === 'approved') {
    await store.updateReport(claim.lostReportId, { status: 'approved_for_recovery' });
    await store.updateReport(claim.foundReportId, { status: 'approved_for_recovery' });
  }

  await runNotificationAgent({
    userId: claim.claimantId,
    type: 'claim_decision',
    title: params.decision === 'approved' ? 'Ownership claim approved!' : 'Ownership claim rejected',
    message:
      params.decision === 'approved'
        ? 'Your ownership claim was approved. Proceed to Recovery Center to coordinate handover.'
        : `Your ownership claim was rejected.${params.note ? ` Note: ${params.note}` : ''}`,
    deepLink: params.decision === 'approved' ? `/recovery` : `/verification?claimId=${claim.id}`,
    dedupeKey: `claim_decision_${claim.id}_${params.decision}`,
    entityId: claim.id,
    trigger: 'finder_decision',
    isDemo: claim.isDemo,
  });

  await recordAgentEvent({
    agentName: 'Ownership Verification Agent',
    trigger: 'finder_decision',
    entityId: claim.id,
    status: 'completed',
    resultSummary: `Claim ${params.decision} by ${params.actorRole === 'staff' ? 'staff' : 'finder'}.`,
    durationMs: Date.now() - start,
    isDemo: claim.isDemo,
  });

  return updated;
}
