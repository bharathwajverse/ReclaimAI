import type {
  AgentLogRecord,
  ClaimRecord,
  MatchRecord,
  NotificationRecord,
  PrivateEvidence,
  RecoveryRecord,
  Report,
} from '../../shared/types.js';
import { loadConfig } from '../config/env.js';
import { FirestoreDataStore } from './firestoreStore.js';
import { MemoryDataStore } from './memoryStore.js';

export interface StoredRecoveryRecord extends RecoveryRecord {
  codeHash: string | null;
}

export interface UserRecord {
  uid: string;
  email: string;
  displayName: string;
  role: 'student' | 'staff' | 'admin';
  createdAt: string;
}

export interface DataStore {
  isFirestoreBacked(): boolean;
  upsertUser(user: UserRecord): Promise<void>;
  getUser(uid: string): Promise<UserRecord | null>;

  createReport(report: Report, privateEvidence?: PrivateEvidence | null): Promise<void>;
  getReport(id: string): Promise<Report | null>;
  updateReport(id: string, patch: Partial<Report>): Promise<Report | null>;
  listReports(filter?: { type?: 'lost' | 'found'; ownerId?: string; isDemo?: boolean }): Promise<Report[]>;

  getPrivateEvidence(reportId: string): Promise<PrivateEvidence | null>;

  upsertMatch(match: MatchRecord): Promise<void>;
  getMatch(id: string): Promise<MatchRecord | null>;
  updateMatch(id: string, patch: Partial<MatchRecord>): Promise<MatchRecord | null>;
  listMatches(filter?: { userId?: string; isDemo?: boolean }): Promise<MatchRecord[]>;
  findMatchByReportPair(lostReportId: string, foundReportId: string): Promise<MatchRecord | null>;

  createClaim(claim: ClaimRecord): Promise<void>;
  getClaim(id: string): Promise<ClaimRecord | null>;
  updateClaim(id: string, patch: Partial<ClaimRecord>): Promise<ClaimRecord | null>;
  listClaims(filter?: { userId?: string; isDemo?: boolean }): Promise<ClaimRecord[]>;
  findClaimByMatch(matchId: string): Promise<ClaimRecord | null>;

  createRecovery(recovery: StoredRecoveryRecord): Promise<void>;
  getRecovery(id: string): Promise<StoredRecoveryRecord | null>;
  updateRecovery(id: string, patch: Partial<StoredRecoveryRecord>): Promise<StoredRecoveryRecord | null>;
  listRecoveries(filter?: { userId?: string; isDemo?: boolean }): Promise<StoredRecoveryRecord[]>;
  redeemRecoveryTransactional(
    recoveryId: string,
    redeemedBy: string,
    nowIso: string,
    verifyCodeHash: (record: StoredRecoveryRecord) => boolean
  ): Promise<{ ok: true; recovery: StoredRecoveryRecord } | { ok: false; reason: string }>;

  createNotificationIfNotExists(notification: NotificationRecord): Promise<boolean>;
  listNotifications(userId: string, isDemo?: boolean): Promise<NotificationRecord[]>;
  markNotificationRead(id: string, userId: string): Promise<NotificationRecord | null>;
  markAllNotificationsRead(userId: string): Promise<number>;

  addAgentLog(log: AgentLogRecord): Promise<void>;
  listAgentLogs(limit?: number, isDemo?: boolean): Promise<AgentLogRecord[]>;
}

let cachedStore: DataStore | null = null;

export function getStore(): DataStore {
  if (!cachedStore) {
    const config = loadConfig();
    cachedStore = config.useFirestore ? new FirestoreDataStore() : new MemoryDataStore();
  }
  return cachedStore;
}

export function resetMemoryStoreForTests(): DataStore {
  cachedStore = new MemoryDataStore();
  return cachedStore;
}
