import { initializeApp, getApps, applicationDefault } from 'firebase-admin/app';
import { getFirestore, type Firestore } from 'firebase-admin/firestore';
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

  addAgentLog(log: AgentLogRecord): Promise<void>;
  listAgentLogs(limit?: number, isDemo?: boolean): Promise<AgentLogRecord[]>;
}

function getFirebaseAdminApp() {
  const config = loadConfig();
  if (getApps().length === 0) {
    initializeApp({
      credential: applicationDefault(),
      projectId: config.gcpProjectId || undefined,
    });
  }
  return getApps()[0];
}

class MemoryDataStore implements DataStore {
  private users = new Map<string, UserRecord>();
  private reports = new Map<string, Report>();
  private privateEvidence = new Map<string, PrivateEvidence>();
  private matches = new Map<string, MatchRecord>();
  private claims = new Map<string, ClaimRecord>();
  private recoveries = new Map<string, StoredRecoveryRecord>();
  private notifications = new Map<string, NotificationRecord>();
  private agentLogs: AgentLogRecord[] = [];

  isFirestoreBacked() {
    return false;
  }

  async upsertUser(user: UserRecord) {
    this.users.set(user.uid, { ...user });
  }

  async getUser(uid: string) {
    return this.users.get(uid) || null;
  }

  async createReport(report: Report, evidence?: PrivateEvidence | null) {
    this.reports.set(report.id, { ...report });
    if (evidence) {
      this.privateEvidence.set(report.id, { ...evidence });
    }
  }

  async getReport(id: string) {
    return this.reports.get(id) || null;
  }

  async updateReport(id: string, patch: Partial<Report>) {
    const existing = this.reports.get(id);
    if (!existing) return null;
    const updated = { ...existing, ...patch, updatedAt: new Date().toISOString() };
    this.reports.set(id, updated);
    return updated;
  }

  async listReports(filter?: { type?: 'lost' | 'found'; ownerId?: string; isDemo?: boolean }) {
    return Array.from(this.reports.values())
      .filter((r) => {
        if (filter?.type && r.type !== filter.type) return false;
        if (filter?.ownerId && r.ownerId !== filter.ownerId) return false;
        if (filter?.isDemo !== undefined && r.isDemo !== filter.isDemo) return false;
        return true;
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async getPrivateEvidence(reportId: string) {
    return this.privateEvidence.get(reportId) || null;
  }

  async upsertMatch(match: MatchRecord) {
    this.matches.set(match.id, { ...match });
  }

  async getMatch(id: string) {
    return this.matches.get(id) || null;
  }

  async updateMatch(id: string, patch: Partial<MatchRecord>) {
    const existing = this.matches.get(id);
    if (!existing) return null;
    const updated = { ...existing, ...patch, updatedAt: new Date().toISOString() };
    this.matches.set(id, updated);
    return updated;
  }

  async listMatches(filter?: { userId?: string; isDemo?: boolean }) {
    return Array.from(this.matches.values())
      .filter((m) => {
        if (filter?.userId && m.lostOwnerId !== filter.userId && m.foundOwnerId !== filter.userId) {
          return false;
        }
        if (filter?.isDemo !== undefined && m.isDemo !== filter.isDemo) return false;
        return true;
      })
      .sort((a, b) => b.breakdown.overallScore - a.breakdown.overallScore);
  }

  async findMatchByReportPair(lostReportId: string, foundReportId: string) {
    for (const m of this.matches.values()) {
      if (m.lostReportId === lostReportId && m.foundReportId === foundReportId) return m;
    }
    return null;
  }

  async createClaim(claim: ClaimRecord) {
    this.claims.set(claim.id, { ...claim });
  }

  async getClaim(id: string) {
    return this.claims.get(id) || null;
  }

  async updateClaim(id: string, patch: Partial<ClaimRecord>) {
    const existing = this.claims.get(id);
    if (!existing) return null;
    const updated = { ...existing, ...patch, updatedAt: new Date().toISOString() };
    this.claims.set(id, updated);
    return updated;
  }

  async listClaims(filter?: { userId?: string; isDemo?: boolean }) {
    return Array.from(this.claims.values())
      .filter((c) => {
        if (filter?.userId && c.claimantId !== filter.userId && c.finderId !== filter.userId) {
          return false;
        }
        if (filter?.isDemo !== undefined && c.isDemo !== filter.isDemo) return false;
        return true;
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async findClaimByMatch(matchId: string) {
    for (const c of this.claims.values()) {
      if (c.matchId === matchId) return c;
    }
    return null;
  }

  async createRecovery(recovery: StoredRecoveryRecord) {
    this.recoveries.set(recovery.id, { ...recovery });
  }

  async getRecovery(id: string) {
    return this.recoveries.get(id) || null;
  }

  async updateRecovery(id: string, patch: Partial<StoredRecoveryRecord>) {
    const existing = this.recoveries.get(id);
    if (!existing) return null;
    const updated = { ...existing, ...patch, updatedAt: new Date().toISOString() };
    this.recoveries.set(id, updated);
    return updated;
  }

  async listRecoveries(filter?: { userId?: string; isDemo?: boolean }) {
    return Array.from(this.recoveries.values())
      .filter((r) => {
        if (filter?.userId && r.claimantId !== filter.userId && r.finderId !== filter.userId) {
          return false;
        }
        if (filter?.isDemo !== undefined && r.isDemo !== filter.isDemo) return false;
        return true;
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async redeemRecoveryTransactional(
    recoveryId: string,
    redeemedBy: string,
    nowIso: string,
    verifyCodeHash: (record: StoredRecoveryRecord) => boolean
  ): Promise<{ ok: true; recovery: StoredRecoveryRecord } | { ok: false; reason: string }> {
    const rec = this.recoveries.get(recoveryId);
    if (!rec) return { ok: false, reason: 'Recovery record not found.' };
    if (rec.status === 'recovered') return { ok: false, reason: 'Handover code has already been redeemed.' };
    if (rec.status !== 'code_issued') return { ok: false, reason: 'No active handover code issued for this recovery.' };
    if (rec.codeExpiresAt && rec.codeExpiresAt < nowIso) {
      this.recoveries.set(recoveryId, { ...rec, status: 'expired', updatedAt: nowIso });
      return { ok: false, reason: 'Handover code has expired.' };
    }
    if (!verifyCodeHash(rec)) {
      return { ok: false, reason: 'Invalid handover code.' };
    }

    const updated: StoredRecoveryRecord = {
      ...rec,
      status: 'recovered',
      redeemedAt: nowIso,
      redeemedBy,
      codeHash: null,
      updatedAt: nowIso,
    };
    this.recoveries.set(recoveryId, updated);
    await this.updateReport(rec.lostReportId, { status: 'recovered' });
    await this.updateReport(rec.foundReportId, { status: 'recovered' });
    await this.updateMatch(rec.matchId, { status: 'recovered' });
    return { ok: true, recovery: updated };
  }

  async createNotificationIfNotExists(notification: NotificationRecord) {
    for (const existing of this.notifications.values()) {
      if (existing.userId === notification.userId && existing.dedupeKey === notification.dedupeKey) {
        return false;
      }
    }
    this.notifications.set(notification.id, { ...notification });
    return true;
  }

  async listNotifications(userId: string, isDemo?: boolean) {
    return Array.from(this.notifications.values())
      .filter((n) => {
        if (n.userId !== userId) return false;
        if (isDemo !== undefined && n.isDemo !== isDemo) return false;
        return true;
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async markNotificationRead(id: string, userId: string) {
    const n = this.notifications.get(id);
    if (!n || n.userId !== userId) return null;
    const updated = { ...n, read: true };
    this.notifications.set(id, updated);
    return updated;
  }

  async addAgentLog(log: AgentLogRecord) {
    this.agentLogs.unshift({ ...log });
    if (this.agentLogs.length > 500) {
      this.agentLogs.length = 500;
    }
  }

  async listAgentLogs(limit = 50, isDemo?: boolean) {
    return this.agentLogs
      .filter((l) => (isDemo !== undefined ? l.isDemo === isDemo : true))
      .slice(0, limit);
  }
}

class FirestoreDataStore implements DataStore {
  private db: Firestore;

  constructor() {
    const app = getFirebaseAdminApp();
    this.db = getFirestore(app);
    this.db.settings({ ignoreUndefinedProperties: true });
  }

  isFirestoreBacked() {
    return true;
  }

  async upsertUser(user: UserRecord) {
    await this.db.collection('users').doc(user.uid).set(user, { merge: true });
  }

  async getUser(uid: string) {
    const snap = await this.db.collection('users').doc(uid).get();
    return snap.exists ? (snap.data() as UserRecord) : null;
  }

  async createReport(report: Report, evidence?: PrivateEvidence | null) {
    const batch = this.db.batch();
    batch.set(this.db.collection('reports').doc(report.id), report);
    if (evidence) {
      batch.set(this.db.collection('privateEvidence').doc(report.id), evidence);
    }
    await batch.commit();
  }

  async getReport(id: string) {
    const snap = await this.db.collection('reports').doc(id).get();
    return snap.exists ? (snap.data() as Report) : null;
  }

  async updateReport(id: string, patch: Partial<Report>) {
    const ref = this.db.collection('reports').doc(id);
    const snap = await ref.get();
    if (!snap.exists) return null;
    const updated = { ...(snap.data() as Report), ...patch, updatedAt: new Date().toISOString() };
    await ref.set(updated, { merge: true });
    return updated;
  }

  async listReports(filter?: { type?: 'lost' | 'found'; ownerId?: string; isDemo?: boolean }) {
    const snap = await this.db.collection('reports').get();
    return snap.docs
      .map((d) => d.data() as Report)
      .filter((r) => {
        if (filter?.type && r.type !== filter.type) return false;
        if (filter?.ownerId && r.ownerId !== filter.ownerId) return false;
        if (filter?.isDemo !== undefined && r.isDemo !== filter.isDemo) return false;
        return true;
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async getPrivateEvidence(reportId: string) {
    const snap = await this.db.collection('privateEvidence').doc(reportId).get();
    return snap.exists ? (snap.data() as PrivateEvidence) : null;
  }

  async upsertMatch(match: MatchRecord) {
    await this.db.collection('matches').doc(match.id).set(match, { merge: true });
  }

  async getMatch(id: string) {
    const snap = await this.db.collection('matches').doc(id).get();
    return snap.exists ? (snap.data() as MatchRecord) : null;
  }

  async updateMatch(id: string, patch: Partial<MatchRecord>) {
    const ref = this.db.collection('matches').doc(id);
    const snap = await ref.get();
    if (!snap.exists) return null;
    const updated = { ...(snap.data() as MatchRecord), ...patch, updatedAt: new Date().toISOString() };
    await ref.set(updated, { merge: true });
    return updated;
  }

  async listMatches(filter?: { userId?: string; isDemo?: boolean }) {
    const snap = await this.db.collection('matches').get();
    return snap.docs
      .map((d) => d.data() as MatchRecord)
      .filter((m) => {
        if (filter?.userId && m.lostOwnerId !== filter.userId && m.foundOwnerId !== filter.userId) {
          return false;
        }
        if (filter?.isDemo !== undefined && m.isDemo !== filter.isDemo) return false;
        return true;
      })
      .sort((a, b) => b.breakdown.overallScore - a.breakdown.overallScore);
  }

  async findMatchByReportPair(lostReportId: string, foundReportId: string) {
    const snap = await this.db
      .collection('matches')
      .where('lostReportId', '==', lostReportId)
      .where('foundReportId', '==', foundReportId)
      .limit(1)
      .get();
    return snap.empty ? null : (snap.docs[0].data() as MatchRecord);
  }

  async createClaim(claim: ClaimRecord) {
    await this.db.collection('claims').doc(claim.id).set(claim);
  }

  async getClaim(id: string) {
    const snap = await this.db.collection('claims').doc(id).get();
    return snap.exists ? (snap.data() as ClaimRecord) : null;
  }

  async updateClaim(id: string, patch: Partial<ClaimRecord>) {
    const ref = this.db.collection('claims').doc(id);
    const snap = await ref.get();
    if (!snap.exists) return null;
    const updated = { ...(snap.data() as ClaimRecord), ...patch, updatedAt: new Date().toISOString() };
    await ref.set(updated, { merge: true });
    return updated;
  }

  async listClaims(filter?: { userId?: string; isDemo?: boolean }) {
    const snap = await this.db.collection('claims').get();
    return snap.docs
      .map((d) => d.data() as ClaimRecord)
      .filter((c) => {
        if (filter?.userId && c.claimantId !== filter.userId && c.finderId !== filter.userId) {
          return false;
        }
        if (filter?.isDemo !== undefined && c.isDemo !== filter.isDemo) return false;
        return true;
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async findClaimByMatch(matchId: string) {
    const snap = await this.db.collection('claims').where('matchId', '==', matchId).limit(1).get();
    return snap.empty ? null : (snap.docs[0].data() as ClaimRecord);
  }

  async createRecovery(recovery: StoredRecoveryRecord) {
    await this.db.collection('recoveries').doc(recovery.id).set(recovery);
  }

  async getRecovery(id: string) {
    const snap = await this.db.collection('recoveries').doc(id).get();
    return snap.exists ? (snap.data() as StoredRecoveryRecord) : null;
  }

  async updateRecovery(id: string, patch: Partial<StoredRecoveryRecord>) {
    const ref = this.db.collection('recoveries').doc(id);
    const snap = await ref.get();
    if (!snap.exists) return null;
    const updated = { ...(snap.data() as StoredRecoveryRecord), ...patch, updatedAt: new Date().toISOString() };
    await ref.set(updated, { merge: true });
    return updated;
  }

  async listRecoveries(filter?: { userId?: string; isDemo?: boolean }) {
    const snap = await this.db.collection('recoveries').get();
    return snap.docs
      .map((d) => d.data() as StoredRecoveryRecord)
      .filter((r) => {
        if (filter?.userId && r.claimantId !== filter.userId && r.finderId !== filter.userId) {
          return false;
        }
        if (filter?.isDemo !== undefined && r.isDemo !== filter.isDemo) return false;
        return true;
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async redeemRecoveryTransactional(
    recoveryId: string,
    redeemedBy: string,
    nowIso: string,
    verifyCodeHash: (record: StoredRecoveryRecord) => boolean
  ): Promise<{ ok: true; recovery: StoredRecoveryRecord } | { ok: false; reason: string }> {
    const recRef = this.db.collection('recoveries').doc(recoveryId);
    return this.db.runTransaction(async (tx) => {
      const snap = await tx.get(recRef);
      if (!snap.exists) return { ok: false, reason: 'Recovery record not found.' };
      const rec = snap.data() as StoredRecoveryRecord;
      if (rec.status === 'recovered') {
        return { ok: false, reason: 'Handover code has already been redeemed.' };
      }
      if (rec.status !== 'code_issued') {
        return { ok: false, reason: 'No active handover code issued for this recovery.' };
      }
      if (rec.codeExpiresAt && rec.codeExpiresAt < nowIso) {
        tx.update(recRef, { status: 'expired', updatedAt: nowIso });
        return { ok: false, reason: 'Handover code has expired.' };
      }
      if (!verifyCodeHash(rec)) {
        return { ok: false, reason: 'Invalid handover code.' };
      }

      const updated: StoredRecoveryRecord = {
        ...rec,
        status: 'recovered',
        redeemedAt: nowIso,
        redeemedBy,
        codeHash: null,
        updatedAt: nowIso,
      };
      tx.set(recRef, updated);
      tx.update(this.db.collection('reports').doc(rec.lostReportId), {
        status: 'recovered',
        updatedAt: nowIso,
      });
      tx.update(this.db.collection('reports').doc(rec.foundReportId), {
        status: 'recovered',
        updatedAt: nowIso,
      });
      tx.update(this.db.collection('matches').doc(rec.matchId), {
        status: 'recovered',
        updatedAt: nowIso,
      });
      return { ok: true, recovery: updated };
    });
  }

  async createNotificationIfNotExists(notification: NotificationRecord) {
    const existing = await this.db
      .collection('notifications')
      .where('userId', '==', notification.userId)
      .where('dedupeKey', '==', notification.dedupeKey)
      .limit(1)
      .get();
    if (!existing.empty) return false;
    await this.db.collection('notifications').doc(notification.id).set(notification);
    return true;
  }

  async listNotifications(userId: string, isDemo?: boolean) {
    const snap = await this.db
      .collection('notifications')
      .where('userId', '==', userId)
      .get();
    return snap.docs
      .map((d) => d.data() as NotificationRecord)
      .filter((n) => (isDemo !== undefined ? n.isDemo === isDemo : true))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async markNotificationRead(id: string, userId: string) {
    const ref = this.db.collection('notifications').doc(id);
    const snap = await ref.get();
    if (!snap.exists) return null;
    const n = snap.data() as NotificationRecord;
    if (n.userId !== userId) return null;
    const updated = { ...n, read: true };
    await ref.set(updated, { merge: true });
    return updated;
  }

  async addAgentLog(log: AgentLogRecord) {
    await this.db.collection('agentLogs').doc(log.id).set(log);
  }

  async listAgentLogs(limit = 50, isDemo?: boolean) {
    const snap = await this.db
      .collection('agentLogs')
      .orderBy('createdAt', 'desc')
      .limit(limit * 2)
      .get();
    return snap.docs
      .map((d) => d.data() as AgentLogRecord)
      .filter((l) => (isDemo !== undefined ? l.isDemo === isDemo : true))
      .slice(0, limit);
  }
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
