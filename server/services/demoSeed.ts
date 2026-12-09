import type {
  AgentLogRecord,
  ClaimRecord,
  MatchRecord,
  NotificationRecord,
  PrivateEvidence,
  Report,
} from '../../shared/types.js';
import { getStore } from './store.js';
import { computeMatchBreakdown } from '../agents/matchingAgent.js';

let seeded = false;

export async function ensureDemoScenarioSeeded() {
  if (seeded) return;
  const store = getStore();
  const existing = await store.listReports({ isDemo: true });
  if (existing.length > 0) {
    seeded = true;
    return;
  }

  const now = new Date();
  const hoursAgo = (h: number) => new Date(now.getTime() - h * 3600 * 1000).toISOString();

  const demoLost: Report = {
    id: 'demo_lost_1',
    type: 'lost',
    ownerId: 'demo-student-ananya',
    ownerName: 'Ananya Sharma (Demo)',
    itemName: 'Matte Black Sony WH-1000XM5 Headphones',
    category: 'Electronics',
    description: 'Over-ear wireless noise-cancelling headphones left in a hard grey carrying case after the afternoon lecture.',
    color: 'Black',
    brand: 'Sony',
    campusLocation: 'Central Library 2nd Floor Quiet Zone',
    eventTime: hoursAgo(6),
    distinguishingAttributes: 'Tiny silver scratch near left hinge, teal braided USB-C cable inside case',
    hasImage: false,
    imageStorageKey: null,
    imageMimeType: null,
    perception: {
      itemType: 'Over-ear wireless headphones',
      primaryColor: 'Black',
      secondaryColors: ['Grey', 'Teal'],
      brand: 'Sony',
      shape: 'Over-ear headband with oval carrying case',
      material: 'Matte polycarbonate and memory foam',
      visibleText: ['SONY'],
      accessories: ['Hard carrying case', 'Teal USB-C cable'],
      distinctiveCharacteristics: ['Silver scratch near left hinge', 'Teal braided USB-C cable'],
      visualAttributes: ['Matte black finish', 'Grey hard case'],
      uncertainOrMissing: ['No photograph uploaded on lost report'],
      confidence: 0.84,
      modelUsed: 'demo-synthetic-cache',
      cachedAt: hoursAgo(5.9),
    },
    status: 'verification_pending',
    isDemo: true,
    createdAt: hoursAgo(5.9),
    updatedAt: hoursAgo(4),
  };

  const demoFound: Report = {
    id: 'demo_found_1',
    type: 'found',
    ownerId: 'demo-finder-rohan',
    ownerName: 'Rohan Verma (Demo)',
    itemName: 'Black Sony Noise-Cancelling Headphones in Case',
    category: 'Electronics',
    description: 'Found on a study desk near the window in the Central Library quiet reading room.',
    color: 'Matte Black',
    brand: 'Sony',
    campusLocation: 'Central Library Quiet Reading Room (2F)',
    eventTime: hoursAgo(4.5),
    distinguishingAttributes: 'Grey zip case with cable inside',
    hasImage: false,
    imageStorageKey: null,
    imageMimeType: null,
    perception: {
      itemType: 'Wireless headphones in carrying case',
      primaryColor: 'Matte Black',
      secondaryColors: ['Grey'],
      brand: 'Sony',
      shape: 'Rounded hard-shell case with over-ear headphones',
      material: 'Fabric-wrapped EVA case and matte plastic',
      visibleText: ['SONY'],
      accessories: ['Grey carrying case', 'USB-C cable'],
      distinctiveCharacteristics: ['USB-C cable in mesh pocket', 'Minor scuff on left earcup hinge'],
      visualAttributes: ['Matte black', 'Grey fabric case'],
      uncertainOrMissing: [],
      confidence: 0.91,
      modelUsed: 'demo-synthetic-cache',
      cachedAt: hoursAgo(4.4),
    },
    status: 'verification_pending',
    isDemo: true,
    createdAt: hoursAgo(4.4),
    updatedAt: hoursAgo(4),
  };

  const demoEvidence: PrivateEvidence = {
    reportId: 'demo_found_1',
    ownerId: 'demo-finder-rohan',
    confidentialDetails: 'Inside the mesh pouch there is a teal braided USB-C cable and a folded Aurora University Library seat slip #204.',
    hiddenMarkings: 'Small silver scratch on the left hinge and initials A.S. written on a tiny sticker inside the case.',
    serialOrIdHint: 'Last 4 digits on inner headband label: 7492',
    createdAt: hoursAgo(4.4),
    updatedAt: hoursAgo(4.4),
  };

  const demoLost2: Report = {
    id: 'demo_lost_2',
    type: 'lost',
    ownerId: 'demo-student-ananya',
    ownerName: 'Ananya Sharma (Demo)',
    itemName: 'Aurora University Student ID Card',
    category: 'ID Card',
    description: 'Blue lanyard with Aurora University student ID card and NFC library pass.',
    color: 'Blue',
    brand: 'Aurora University',
    campusLocation: 'Engineering Block Cafeteria',
    eventTime: hoursAgo(12),
    distinguishingAttributes: 'Blue lanyard with metal lobster clasp and robotics club sticker on back',
    hasImage: false,
    imageStorageKey: null,
    imageMimeType: null,
    perception: null,
    status: 'open',
    isDemo: true,
    createdAt: hoursAgo(11.8),
    updatedAt: hoursAgo(11.8),
  };

  await store.createReport(demoLost);
  await store.createReport(demoFound, demoEvidence);
  await store.createReport(demoLost2);

  const breakdown = computeMatchBreakdown(demoLost, demoFound);
  const demoMatch: MatchRecord = {
    id: 'demo_match_1',
    lostReportId: demoLost.id,
    foundReportId: demoFound.id,
    lostOwnerId: demoLost.ownerId,
    foundOwnerId: demoFound.ownerId,
    breakdown,
    status: 'verifying',
    isDemo: true,
    createdAt: hoursAgo(4.3),
    updatedAt: hoursAgo(4.1),
  };
  await store.upsertMatch(demoMatch);

  const demoClaim: ClaimRecord = {
    id: 'demo_claim_1',
    matchId: demoMatch.id,
    lostReportId: demoLost.id,
    foundReportId: demoFound.id,
    claimantId: demoLost.ownerId,
    finderId: demoFound.ownerId,
    questions: [
      {
        id: 'q_markings',
        prompt: 'Describe any unique markings, scratches, stickers, or engravings on the item that are not visible in public listings.',
        category: 'marking',
      },
      {
        id: 'q_identifier',
        prompt: 'Provide any identifying number, partial serial, or unique label/tag associated with this item.',
        category: 'identifier',
      },
      {
        id: 'q_contents',
        prompt: 'What specific contents, accessories, or non-public details were inside or attached to the item?',
        category: 'contents',
      },
    ],
    answers: [
      { questionId: 'q_markings', answer: 'Small silver scratch on the left hinge and A.S. sticker inside.' },
      { questionId: 'q_identifier', answer: 'Label ends in 7492' },
      { questionId: 'q_contents', answer: 'Teal braided USB-C cable inside the mesh pocket.' },
    ],
    aiAssessment: {
      score: 92,
      verdict: 'likely_owner',
      reasoning: 'Claimant accurately identified the hidden marking, partial identifier, and specific accessory stored inside the case.',
      matchedSignals: ['Hidden hinge scratch & sticker initials', 'Partial headband identifier', 'Specific cable color & weave'],
      discrepancies: [],
      modelUsed: 'demo-synthetic-cache',
    },
    attempts: 1,
    maxAttempts: 3,
    status: 'under_review',
    reviewerNote: null,
    isDemo: true,
    createdAt: hoursAgo(4.1),
    updatedAt: hoursAgo(4.0),
  };
  await store.createClaim(demoClaim);

  const demoNotif: NotificationRecord = {
    id: 'demo_notif_1',
    userId: 'demo-student-ananya',
    type: 'match_found',
    title: `Potential match found (${breakdown.overallScore}%)`,
    message: 'ReclaimAI matched your lost Sony WH-1000XM5 Headphones with a found report at Central Library.',
    deepLink: '/matches',
    dedupeKey: 'demo_match_1_lost',
    read: false,
    isDemo: true,
    createdAt: hoursAgo(4.3),
  };
  await store.createNotificationIfNotExists(demoNotif);

  const demoLogs: AgentLogRecord[] = [
    {
      id: 'demo_alog_1',
      agentName: 'Perception Agent',
      trigger: 'demo_report_submitted',
      entityId: demoFound.id,
      status: 'completed',
      resultSummary: 'Extracted 2 distinctive traits via multimodal perception.',
      error: null,
      durationMs: 420,
      isDemo: true,
      createdAt: hoursAgo(4.4),
    },
    {
      id: 'demo_alog_2',
      agentName: 'Matching Agent',
      trigger: 'demo_report_submitted',
      entityId: demoFound.id,
      status: 'completed',
      resultSummary: `Produced 1 candidate match (${breakdown.overallScore}% overall confidence).`,
      error: null,
      durationMs: 38,
      isDemo: true,
      createdAt: hoursAgo(4.3),
    },
    {
      id: 'demo_alog_3',
      agentName: 'Ownership Verification Agent',
      trigger: 'demo_answers_submitted',
      entityId: demoClaim.id,
      status: 'completed',
      resultSummary: 'Evaluated attempt 1/3: verdict=likely_owner, score=92%.',
      error: null,
      durationMs: 510,
      isDemo: true,
      createdAt: hoursAgo(4.0),
    },
  ];
  for (const log of demoLogs) {
    await store.addAgentLog(log);
  }

  seeded = true;
}
