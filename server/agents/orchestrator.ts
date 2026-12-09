import type { MatchRecord, Report } from '../../shared/types.js';
import { runPerceptionAgent } from './perceptionAgent.js';
import { runMatchingAgent } from './matchingAgent.js';
import { runNotificationAgent } from './notificationAgent.js';
import { getStore } from '../services/store.js';

/**
 * End-to-end collaborative agent pipeline triggered on report creation or material update:
 * Report submitted -> Perception Agent -> Matching Agent -> Notification Agent
 */
export async function orchestrateReportPipeline(
  report: Report,
  trigger = 'report_submitted'
): Promise<{ matches: MatchRecord[] }> {
  await runPerceptionAgent(report, trigger);

  // Reload report with cached perception attributes
  const refreshed = (await getStore().getReport(report.id)) || report;
  const matches = await runMatchingAgent(refreshed, trigger);

  for (const match of matches) {
    const score = match.breakdown.overallScore;
    await runNotificationAgent({
      userId: match.lostOwnerId,
      type: 'match_found',
      title: `Potential match found (${score}%)`,
      message: `ReclaimAI found a ${score}% candidate match for your lost item report.`,
      deepLink: `/matches?matchId=${match.id}`,
      dedupeKey: `match_${match.id}_lost`,
      entityId: match.id,
      trigger: 'matching_completed',
      isDemo: match.isDemo,
    });

    await runNotificationAgent({
      userId: match.foundOwnerId,
      type: 'match_found',
      title: `Potential owner match (${score}%)`,
      message: `A lost item report matches your found item at ${score}% confidence.`,
      deepLink: `/matches?matchId=${match.id}`,
      dedupeKey: `match_${match.id}_found`,
      entityId: match.id,
      trigger: 'matching_completed',
      isDemo: match.isDemo,
    });
  }

  return { matches };
}
