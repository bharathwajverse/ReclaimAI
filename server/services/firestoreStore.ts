import { getFirestore, type Firestore } from 'firebase-admin/firestore';
import type {
  AgentLogRecord,
  ClaimRecord,
  MatchRecord,
  NotificationRecord,
  PrivateEvidence,
  Report,
} from '../../shared/types.js';
import { getFirebaseAdminApp } from './firebaseAdmin.js';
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
 * Production DataStore backed by Google Cloud Firestore with atomic handover transactions.
 */
export class FirestoreDataStore implements DataStore {
  private db: Firestore;

  constructor(firestoreInstance?: Firestore) {
    this.db = firestoreInstance || getFirestore(getFirebaseAdminApp());
    if (!firestoreInstance) {
      this.db.settings({ ignoreUndefinedProperties: true });
    }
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
    return filterReports(snap.docs.map((d) => d.data() as Report), filter);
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
    return filterMatches(snap.docs.map((d) => d.data() as MatchRecord), filter);
  }

  async findMatchByReportPair(lostReportId: string, foundReportId: string) {
    const snap = await this.db
      .collection('matches')
      .where('lostReportId', '==', lostReportId)
      .get();
    const found = snap.docs
      .map((d) => d.data() as MatchRecord)
      .find((m) => m.foundReportId === foundReportId);
    return found || null;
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
    return filterClaims(snap.docs.map((d) => d.data() as ClaimRecord), filter);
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
    return filterRecoveries(snap.docs.map((d) => d.data() as StoredRecoveryRecord), filter);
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
    const snap = await this.db
      .collection('notifications')
      .where('userId', '==', notification.userId)
      .get();
    const alreadyExists = snap.docs.some(
      (d) => (d.data() as NotificationRecord).dedupeKey === notification.dedupeKey
    );
    if (alreadyExists) return false;
    await this.db.collection('notifications').doc(notification.id).set(notification);
    return true;
  }

  async listNotifications(userId: string, isDemo?: boolean) {
    const snap = await this.db.collection('notifications').where('userId', '==', userId).get();
    return filterNotifications(snap.docs.map((d) => d.data() as NotificationRecord), userId, isDemo);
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

  async markAllNotificationsRead(userId: string) {
    const snap = await this.db.collection('notifications').where('userId', '==', userId).get();
    const unread = snap.docs.filter((d) => !(d.data() as NotificationRecord).read);
    if (unread.length === 0) return 0;
    const batch = this.db.batch();
    for (const d of unread) {
      batch.update(d.ref, { read: true });
    }
    await batch.commit();
    return unread.length;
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
    return filterAgentLogs(snap.docs.map((d) => d.data() as AgentLogRecord), limit, isDemo);
  }
}
