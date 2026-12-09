import type {
  AgentLogRecord,
  ClaimRecord,
  MatchRecord,
  NotificationRecord,
  PrivateEvidence,
  Report,
} from '../../shared/types.js';
import type { DataStore, StoredRecoveryRecord, UserRecord } from './store.js';
import {
  filterAgentLogs,
  filterClaims,
  filterMatches,
  filterNotifications,
  filterRecoveries,
  filterReports,
} from './storeFilters.js';

/**
 * In-memory DataStore used in tests and local non-Firestore sessions.
 */
export class MemoryDataStore implements DataStore {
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
    return filterReports(Array.from(this.reports.values()), filter);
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
    return filterMatches(Array.from(this.matches.values()), filter);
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
    return filterClaims(Array.from(this.claims.values()), filter);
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
    return filterRecoveries(Array.from(this.recoveries.values()), filter);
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
    return filterNotifications(Array.from(this.notifications.values()), userId, isDemo);
  }

  async markNotificationRead(id: string, userId: string) {
    const n = this.notifications.get(id);
    if (!n || n.userId !== userId) return null;
    const updated = { ...n, read: true };
    this.notifications.set(id, updated);
    return updated;
  }

  async markAllNotificationsRead(userId: string) {
    let count = 0;
    for (const [id, n] of this.notifications.entries()) {
      if (n.userId === userId && !n.read) {
        this.notifications.set(id, { ...n, read: true });
        count++;
      }
    }
    return count;
  }

  async addAgentLog(log: AgentLogRecord) {
    this.agentLogs.unshift({ ...log });
    if (this.agentLogs.length > 500) {
      this.agentLogs.length = 500;
    }
  }

  async listAgentLogs(limit = 50, isDemo?: boolean) {
    return filterAgentLogs(this.agentLogs, limit, isDemo);
  }
}
