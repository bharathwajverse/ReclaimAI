import crypto from 'node:crypto';
import type { MatchRecord, MatchScoreBreakdown, Report } from '../../shared/types.js';
import { getStore } from '../services/store.js';
import { recordAgentEvent } from './logger.js';

const BASE_WEIGHTS = {
  visual: 0.4,
  semantic: 0.3,
  location: 0.2,
  timestamp: 0.1,
};

const MATCH_THRESHOLD = 42;

const SYNONYM_MAP: Record<string, string> = {
  earbuds: 'headphones',
  earphones: 'headphones',
  airpods: 'headphones',
  headset: 'headphones',
  rucksack: 'backpack',
  bag: 'backpack',
  knapsack: 'backpack',
  flask: 'bottle',
  tumbler: 'bottle',
  hydroflask: 'bottle',
  navy: 'blue',
  cobalt: 'blue',
  grey: 'gray',
  charcoal: 'black',
  cardholder: 'wallet',
  purse: 'wallet',
  notebook: 'book',
  textbook: 'book',
  badge: 'id',
  lanyard: 'id',
  spectacles: 'glasses',
  eyeglasses: 'glasses',
};

function tokenize(text: string): Set<string> {
  const tokens = text
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length >= 2)
    .map((t) => SYNONYM_MAP[t] || t);
  return new Set(tokens);
}

function jaccardSimilarity(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let intersection = 0;
  for (const token of a) {
    if (b.has(token)) intersection++;
  }
  const union = a.size + b.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

function normalizeColor(c: string): string {
  const tokens = c
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .map((w) => SYNONYM_MAP[w] || w);
  return tokens.join(' ');
}

export function computeMatchBreakdown(lost: Report, found: Report): MatchScoreBreakdown {
  const matchedFactors: string[] = [];
  const contradictions: string[] = [];
  const uncertaintyNotes: string[] = [];

  // 1. Visual evidence (40% base)
  const lostHasVisual = Boolean(lost.hasImage || lost.color || lost.perception?.primaryColor);
  const foundHasVisual = Boolean(found.hasImage || found.color || found.perception?.primaryColor);
  let visualScore = 0;
  let visualAvailable = false;

  if (lostHasVisual && foundHasVisual) {
    visualAvailable = true;
    const lostColor = normalizeColor(lost.perception?.primaryColor || lost.color || '');
    const foundColor = normalizeColor(found.perception?.primaryColor || found.color || '');
    const lostVisualTokens = tokenize(
      [
        lostColor,
        lost.perception?.material || '',
        ...(lost.perception?.visualAttributes || []),
        ...(lost.perception?.distinctiveCharacteristics || []),
        ...(lost.perception?.accessories || []),
      ].join(' ')
    );
    const foundVisualTokens = tokenize(
      [
        foundColor,
        found.perception?.material || '',
        ...(found.perception?.visualAttributes || []),
        ...(found.perception?.distinctiveCharacteristics || []),
        ...(found.perception?.accessories || []),
      ].join(' ')
    );

    const tokenSim = jaccardSimilarity(lostVisualTokens, foundVisualTokens);
    let colorBonus = 0;
    if (lostColor && foundColor && lostColor !== 'unspecified' && foundColor !== 'unspecified') {
      const lostBase = lostColor.split(' ').pop() || lostColor;
      const foundBase = foundColor.split(' ').pop() || foundColor;
      if (
        lostColor === foundColor ||
        lostColor.includes(foundColor) ||
        foundColor.includes(lostColor) ||
        lostBase === foundBase
      ) {
        colorBonus = 0.45;
        matchedFactors.push(`Matching primary color (${found.perception?.primaryColor || found.color})`);
      } else {
        contradictions.push(`Color mismatch: lost "${lostColor}" vs found "${foundColor}"`);
      }
    }
    visualScore = Math.min(100, Math.round((tokenSim * 0.55 + colorBonus) * 100));
    if (!lost.hasImage) {
      uncertaintyNotes.push('Lost report has no photograph; visual score relies on color and AI fingerprint attributes.');
    }
  } else {
    uncertaintyNotes.push('Visual evidence unavailable on one or both reports; remaining weights normalized.');
  }

  // 2. Semantic description (30% base)
  const lostSem = tokenize(
    [
      lost.itemName,
      lost.category,
      lost.brand,
      lost.description,
      lost.distinguishingAttributes,
      ...(lost.perception?.visibleText || []),
      ...(lost.perception?.accessories || []),
    ].join(' ')
  );
  const foundSem = tokenize(
    [
      found.itemName,
      found.category,
      found.brand,
      found.description,
      found.distinguishingAttributes,
      ...(found.perception?.visibleText || []),
      ...(found.perception?.accessories || []),
    ].join(' ')
  );
  const semSim = jaccardSimilarity(lostSem, foundSem);
  const categoryMatch = lost.category === found.category ? 0.35 : 0;
  if (categoryMatch > 0) matchedFactors.push(`Same category (${lost.category})`);

  const semanticScore = Math.min(100, Math.round((semSim * 0.65 + categoryMatch) * 100));

  // Brand contradiction check
  const lostBrand = lost.brand.trim().toLowerCase();
  const foundBrand = found.brand.trim().toLowerCase();
  if (lostBrand && foundBrand && lostBrand !== 'unknown' && foundBrand !== 'unknown') {
    if (lostBrand === foundBrand) {
      matchedFactors.push(`Matching brand (${found.brand})`);
    } else {
      contradictions.push(`Brand mismatch: "${lost.brand}" vs "${found.brand}"`);
    }
  }

  // 3. Location compatibility (20% base)
  const lostLoc = tokenize(lost.campusLocation);
  const foundLoc = tokenize(found.campusLocation);
  let locationScore = 0;
  if (lostLoc.size > 0 && foundLoc.size > 0) {
    const locSim = jaccardSimilarity(lostLoc, foundLoc);
    locationScore = Math.min(100, Math.round((locSim > 0 ? 0.35 + locSim * 0.65 : 0.12) * 100));
    if (locSim >= 0.35) {
      matchedFactors.push(`Compatible campus location (${found.campusLocation})`);
    } else if (locSim === 0) {
      uncertaintyNotes.push(
        `Different campus locations reported ("${lost.campusLocation}" vs "${found.campusLocation}").`
      );
    }
  } else {
    uncertaintyNotes.push('Location details incomplete.');
  }

  // 4. Timestamp compatibility (10% base)
  let timestampScore = 50;
  const lostTs = Date.parse(lost.eventTime);
  const foundTs = Date.parse(found.eventTime);
  if (!Number.isNaN(lostTs) && !Number.isNaN(foundTs)) {
    const diffHours = (foundTs - lostTs) / (1000 * 60 * 60);
    if (diffHours < -48) {
      timestampScore = 5;
      contradictions.push('Found timestamp is more than 48h earlier than reported lost time.');
    } else if (diffHours >= -6 && diffHours <= 72) {
      timestampScore = 92;
      matchedFactors.push('Timeline consistent (found within 72h window)');
    } else if (diffHours > 72 && diffHours <= 336) {
      timestampScore = 65;
    } else {
      timestampScore = 25;
    }
  } else {
    uncertaintyNotes.push('Timestamp could not be parsed cleanly.');
  }

  // Normalize weights dynamically when visual evidence is missing so available signals sum to 1.0
  const rawWeights = {
    visual: visualAvailable ? BASE_WEIGHTS.visual : 0,
    semantic: BASE_WEIGHTS.semantic,
    location: BASE_WEIGHTS.location,
    timestamp: BASE_WEIGHTS.timestamp,
  };
  const weightSum = rawWeights.visual + rawWeights.semantic + rawWeights.location + rawWeights.timestamp;
  const weightsUsed = {
    visual: Number((rawWeights.visual / weightSum).toFixed(3)),
    semantic: Number((rawWeights.semantic / weightSum).toFixed(3)),
    location: Number((rawWeights.location / weightSum).toFixed(3)),
    timestamp: Number((rawWeights.timestamp / weightSum).toFixed(3)),
  };

  const contradictionPenalty = Math.min(40, contradictions.length * 16);
  const weightedSum =
    visualScore * weightsUsed.visual +
    semanticScore * weightsUsed.semantic +
    locationScore * weightsUsed.location +
    timestampScore * weightsUsed.timestamp;

  const overallScore = Math.max(0, Math.min(100, Math.round(weightedSum - contradictionPenalty)));

  const explanation =
    `Match score ${overallScore}% combines Visual (${visualScore}%), Semantic (${semanticScore}%), ` +
    `Location (${locationScore}%), and Timeline (${timestampScore}%)` +
    (contradictionPenalty > 0 ? ` minus ${contradictionPenalty}% contradiction penalty.` : '.') +
    ' Match score indicates heuristic similarity, not proof of ownership.';

  return {
    visualScore,
    semanticScore,
    locationScore,
    timestampScore,
    contradictionPenalty,
    overallScore,
    weightsUsed,
    matchedFactors,
    contradictions,
    uncertaintyNotes,
    explanation,
  };
}

export async function runMatchingAgent(
  sourceReport: Report,
  trigger = 'report_submitted'
): Promise<MatchRecord[]> {
  const start = Date.now();
  const store = getStore();
  const targetType = sourceReport.type === 'lost' ? 'found' : 'lost';

  try {
    const candidates = await store.listReports({
      type: targetType,
      isDemo: sourceReport.isDemo,
    });

    // Pre-filter: exclude recovered/closed/self reports and incompatible categories
    const compatible = candidates.filter(
      (c) =>
        c.status !== 'recovered' &&
        c.status !== 'closed' &&
        c.ownerId !== sourceReport.ownerId &&
        (c.category === sourceReport.category ||
          c.category === 'Other' ||
          sourceReport.category === 'Other')
    );

    const createdOrUpdated: MatchRecord[] = [];

    for (const candidate of compatible) {
      const lost = sourceReport.type === 'lost' ? sourceReport : candidate;
      const found = sourceReport.type === 'found' ? sourceReport : candidate;

      const breakdown = computeMatchBreakdown(lost, found);
      if (breakdown.overallScore < MATCH_THRESHOLD) continue;

      const existing = await store.findMatchByReportPair(lost.id, found.id);
      const now = new Date().toISOString();

      if (existing) {
        if (existing.status === 'rejected' || existing.status === 'recovered') {
          continue;
        }
        const updated = await store.updateMatch(existing.id, { breakdown });
        if (updated) createdOrUpdated.push(updated);
      } else {
        const match: MatchRecord = {
          id: `mtc_${crypto.randomUUID().slice(0, 12)}`,
          lostReportId: lost.id,
          foundReportId: found.id,
          lostOwnerId: lost.ownerId,
          foundOwnerId: found.ownerId,
          breakdown,
          status: 'candidate',
          isDemo: sourceReport.isDemo,
          createdAt: now,
          updatedAt: now,
        };
        await store.upsertMatch(match);
        await store.updateReport(lost.id, { status: 'matched' });
        await store.updateReport(found.id, { status: 'matched' });
        createdOrUpdated.push(match);
      }
    }

    await recordAgentEvent({
      agentName: 'Matching Agent',
      trigger,
      entityId: sourceReport.id,
      status: 'completed',
      resultSummary: `Evaluated ${compatible.length} compatible ${targetType} candidates; produced ${createdOrUpdated.length} match(es) above ${MATCH_THRESHOLD}%.`,
      durationMs: Date.now() - start,
      isDemo: sourceReport.isDemo,
    });

    return createdOrUpdated;
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Matching failed';
    await recordAgentEvent({
      agentName: 'Matching Agent',
      trigger,
      entityId: sourceReport.id,
      status: 'failed',
      resultSummary: 'Matching Agent encountered an error.',
      error: message,
      durationMs: Date.now() - start,
      isDemo: sourceReport.isDemo,
    });
    throw err;
  }
}

export async function dismissMatch(
  matchId: string,
  actorId: string,
  actorRole: 'student' | 'staff' | 'admin'
): Promise<MatchRecord> {
  const start = Date.now();
  const store = getStore();
  const match = await store.getMatch(matchId);
  if (!match) throw new Error('Match not found.');

  const isAuthorized =
    match.lostOwnerId === actorId ||
    match.foundOwnerId === actorId ||
    actorRole === 'staff' ||
    actorRole === 'admin';
  if (!isAuthorized) {
    throw new Error('Forbidden: only involved parties or staff can dismiss a match.');
  }
  if (match.status === 'recovered') {
    throw new Error('Cannot dismiss an already recovered match.');
  }

  const updated = await store.updateMatch(matchId, { status: 'rejected' });
  if (!updated) throw new Error('Failed to dismiss match.');

  await recordAgentEvent({
    agentName: 'Matching Agent',
    trigger: 'match_dismissed',
    entityId: matchId,
    status: 'completed',
    resultSummary: 'Match marked as not matching by authorized user.',
    durationMs: Date.now() - start,
    isDemo: match.isDemo,
  });

  return updated;
}
