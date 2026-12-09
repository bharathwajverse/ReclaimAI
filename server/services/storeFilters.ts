import type {
  AgentLogRecord,
  ClaimRecord,
  MatchRecord,
  NotificationRecord,
  RecoveryRecord,
  Report,
} from '../../shared/types.js';

export function filterReports(
  items: Report[],
  filter?: { type?: 'lost' | 'found'; ownerId?: string; isDemo?: boolean }
): Report[] {
  return items
    .filter((r) => {
      if (filter?.type && r.type !== filter.type) return false;
      if (filter?.ownerId && r.ownerId !== filter.ownerId) return false;
      if (filter?.isDemo !== undefined && r.isDemo !== filter.isDemo) return false;
      return true;
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function filterMatches(
  items: MatchRecord[],
  filter?: { userId?: string; isDemo?: boolean }
): MatchRecord[] {
  return items
    .filter((m) => {
      if (filter?.userId && m.lostOwnerId !== filter.userId && m.foundOwnerId !== filter.userId) {
        return false;
      }
      if (filter?.isDemo !== undefined && m.isDemo !== filter.isDemo) return false;
      return true;
    })
    .sort((a, b) => b.breakdown.overallScore - a.breakdown.overallScore);
}

export function filterClaims(
  items: ClaimRecord[],
  filter?: { userId?: string; isDemo?: boolean }
): ClaimRecord[] {
  return items
    .filter((c) => {
      if (filter?.userId && c.claimantId !== filter.userId && c.finderId !== filter.userId) {
        return false;
      }
      if (filter?.isDemo !== undefined && c.isDemo !== filter.isDemo) return false;
      return true;
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function filterRecoveries<T extends RecoveryRecord>(
  items: T[],
  filter?: { userId?: string; isDemo?: boolean }
): T[] {
  return items
    .filter((r) => {
      if (filter?.userId && r.claimantId !== filter.userId && r.finderId !== filter.userId) {
        return false;
      }
      if (filter?.isDemo !== undefined && r.isDemo !== filter.isDemo) return false;
      return true;
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function filterNotifications(
  items: NotificationRecord[],
  userId: string,
  isDemo?: boolean
): NotificationRecord[] {
  return items
    .filter((n) => {
      if (n.userId !== userId) return false;
      if (isDemo !== undefined && n.isDemo !== isDemo) return false;
      return true;
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function filterAgentLogs(
  items: AgentLogRecord[],
  limit = 50,
  isDemo?: boolean
): AgentLogRecord[] {
  return items
    .filter((l) => (isDemo !== undefined ? l.isDemo === isDemo : true))
    .slice(0, limit);
}
