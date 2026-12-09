export type ReportType = 'lost' | 'found';

export type ItemCategory =
  | 'ID Card'
  | 'Electronics'
  | 'Wallet & Keys'
  | 'Books & Notes'
  | 'Accessories'
  | 'Bags & Apparel'
  | 'Other';

export type ReportStatus =
  | 'open'
  | 'matched'
  | 'verification_pending'
  | 'approved_for_recovery'
  | 'recovered'
  | 'closed';

export type AgentName =
  | 'Perception Agent'
  | 'Matching Agent'
  | 'Notification Agent'
  | 'Ownership Verification Agent'
  | 'Recovery Agent';

export interface PerceptionAttributes {
  itemType: string;
  primaryColor: string;
  secondaryColors: string[];
  brand: string | null;
  shape: string;
  material: string | null;
  visibleText: string[];
  accessories: string[];
  distinctiveCharacteristics: string[];
  visualAttributes: string[];
  uncertainOrMissing: string[];
  confidence: number;
  contentHash?: string;
  modelUsed: string;
  cachedAt: string;
}

export interface Report {
  id: string;
  type: ReportType;
  ownerId: string;
  ownerName: string;
  itemName: string;
  category: ItemCategory;
  description: string;
  color: string;
  brand: string;
  campusLocation: string;
  eventTime: string;
  distinguishingAttributes: string;
  hasImage: boolean;
  imageStorageKey: string | null;
  imageMimeType: string | null;
  perception: PerceptionAttributes | null;
  status: ReportStatus;
  isDemo: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface PrivateEvidence {
  reportId: string;
  ownerId: string;
  confidentialDetails: string;
  hiddenMarkings: string;
  serialOrIdHint: string;
  createdAt: string;
  updatedAt: string;
}

export interface MatchScoreBreakdown {
  visualScore: number;
  semanticScore: number;
  locationScore: number;
  timestampScore: number;
  contradictionPenalty: number;
  overallScore: number;
  weightsUsed: {
    visual: number;
    semantic: number;
    location: number;
    timestamp: number;
  };
  matchedFactors: string[];
  contradictions: string[];
  uncertaintyNotes: string[];
  explanation: string;
}

export type MatchStatus = 'candidate' | 'verifying' | 'approved' | 'rejected' | 'recovered';

export interface MatchRecord {
  id: string;
  lostReportId: string;
  foundReportId: string;
  lostOwnerId: string;
  foundOwnerId: string;
  breakdown: MatchScoreBreakdown;
  status: MatchStatus;
  isDemo: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface VerificationQuestion {
  id: string;
  prompt: string;
  category: 'marking' | 'contents' | 'accessory' | 'identifier' | 'context';
}

export interface VerificationAnswer {
  questionId: string;
  answer: string;
}

export interface VerificationAssessment {
  score: number;
  verdict: 'likely_owner' | 'insufficient_evidence' | 'mismatch';
  reasoning: string;
  matchedSignals: string[];
  discrepancies: string[];
  modelUsed: string;
}

export type ClaimStatus = 'pending_answers' | 'under_review' | 'approved' | 'rejected';

export interface ClaimRecord {
  id: string;
  matchId: string;
  lostReportId: string;
  foundReportId: string;
  claimantId: string;
  finderId: string;
  questions: VerificationQuestion[];
  answers: VerificationAnswer[];
  aiAssessment: VerificationAssessment | null;
  attempts: number;
  maxAttempts: number;
  status: ClaimStatus;
  reviewerNote: string | null;
  isDemo: boolean;
  createdAt: string;
  updatedAt: string;
}

export type RecoveryStatus = 'scheduled' | 'code_issued' | 'recovered' | 'expired' | 'cancelled';

export interface RecoveryRecord {
  id: string;
  claimId: string;
  matchId: string;
  lostReportId: string;
  foundReportId: string;
  claimantId: string;
  finderId: string;
  pickupLocation: string;
  status: RecoveryStatus;
  codeExpiresAt: string | null;
  codeIssuedAt: string | null;
  redeemedAt: string | null;
  redeemedBy: string | null;
  redeemAttempts?: number;
  isDemo: boolean;
  createdAt: string;
  updatedAt: string;
}

export type NotificationType =
  | 'match_found'
  | 'verification_requested'
  | 'claim_decision'
  | 'recovery_update';

export interface NotificationRecord {
  id: string;
  userId: string;
  type: NotificationType;
  title: string;
  message: string;
  deepLink: string;
  dedupeKey: string;
  read: boolean;
  isDemo: boolean;
  createdAt: string;
}

export type AgentLogStatus = 'started' | 'completed' | 'failed' | 'skipped';

export interface AgentLogRecord {
  id: string;
  agentName: AgentName;
  trigger: string;
  entityId: string;
  status: AgentLogStatus;
  resultSummary: string;
  error: string | null;
  durationMs: number;
  isDemo: boolean;
  createdAt: string;
}

export interface DashboardStats {
  totalReports: number;
  lostReports: number;
  foundReports: number;
  activeMatches: number;
  pendingVerifications: number;
  recoveredItems: number;
  agentRuns: number;
}
