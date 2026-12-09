import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, Info, ShieldCheck, X } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { AuthorizedImage } from '../components/AuthorizedImage';
import { EmptyState, ErrorAlert, LoadingState, PageHeader } from '../components/PageState';
import { StatusBadge } from '../components/StatusBadge';
import type { MatchRecord, Report } from '../../shared/types';

interface EnrichedMatch extends MatchRecord {
  lostReport: Report | null;
  foundReport: Report | null;
}

export function MatchesPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [matches, setMatches] = useState<EnrichedMatch[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    apiFetch<EnrichedMatch[]>('/api/matches')
      .then(setMatches)
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load matches'))
      .finally(() => setLoading(false));
  }, []);

  async function handleInitiateClaim(matchId: string) {
    setBusyId(matchId);
    setError(null);
    try {
      await apiFetch(`/api/matches/${matchId}/claim`, { method: 'POST' });
      navigate('/verification');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not initiate verification');
    } finally {
      setBusyId(null);
    }
  }

  async function handleDismissMatch(matchId: string) {
    setBusyId(matchId);
    setError(null);
    try {
      const updated = await apiFetch<MatchRecord>(`/api/matches/${matchId}/dismiss`, {
        method: 'POST',
      });
      setMatches((prev) => prev.map((m) => (m.id === matchId ? { ...m, status: updated.status } : m)));
      setStatusMessage(`Match ${matchId} marked as not a match.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not dismiss match');
    } finally {
      setBusyId(null);
    }
  }

  if (loading) {
    return <LoadingState message="Loading AI matches..." />;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="AI matches & evidence comparison"
        subtitle="Side-by-side investigation view. Match scores reflect similarity ranking and do not establish ownership."
      />

      <ErrorAlert message={error} />
      {statusMessage && (
        <div role="status" aria-live="polite" className="rounded-xl border border-[#C5DEC1] bg-[#E5F0E3] p-4 text-sm text-[#236344]">
          {statusMessage}
        </div>
      )}

      {matches.length === 0 ? (
        <EmptyState
          title="No candidate matches yet"
          description="Submit a lost or found report to run bidirectional Gemini matching."
        />
      ) : (
        <div className="space-y-6">
          {matches.map((m) => (
            <article key={m.id} className="rounded-2xl border border-[#DDE2D8] bg-white p-6">
              {/* Top case bar */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#DDE2D8] pb-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="font-mono text-xs font-semibold tabular-nums text-[#617168]">
                      Case {m.id}
                    </span>
                    <StatusBadge status={m.status} />
                  </div>
                  <h2 className="mt-1 font-display text-lg font-bold text-[#17251F]">
                    {m.lostReport?.itemName || 'Lost Item'} ↔ {m.foundReport?.itemName || 'Found Item'}
                  </h2>
                  <p className="mt-0.5 text-xs text-[#617168]">
                    Ownership has not yet been established until confidential verification is completed.
                  </p>
                </div>

                <div className="rounded-xl bg-[#F0F2EB] px-4 py-2 text-right">
                  <div className="text-[11px] font-semibold text-[#617168]">
                    Match score — not proof of ownership
                  </div>
                  <div className="font-display text-2xl font-extrabold tabular-nums text-[#153F35]">
                    {m.breakdown.overallScore}%
                  </div>
                </div>
              </div>

              {/* 3-Column Investigation Comparison */}
              <div className="mt-5 grid gap-4 lg:grid-cols-3">
                {/* Left: Lost report */}
                <div className="rounded-xl border border-[#DDE2D8] bg-[#F7F7F2] p-4">
                  <div className="text-xs font-bold uppercase tracking-wide text-[#617168]">
                    Lost report
                  </div>
                  <div className="mt-2 text-sm font-bold text-[#17251F]">
                    {m.lostReport?.itemName}
                  </div>
                  {m.lostReport?.hasImage && (
                    <AuthorizedImage
                      reportId={m.lostReport.id}
                      alt={`Lost item ${m.lostReport.itemName}`}
                      className="mt-2 h-36 w-full rounded-lg border border-[#DDE2D8] bg-white object-cover"
                    />
                  )}
                  <div className="mt-0.5 text-xs text-[#617168]">{m.lostReport?.category}</div>
                  <p className="mt-2 text-xs leading-relaxed text-[#17251F]">
                    {m.lostReport?.description}
                  </p>
                  <dl className="mt-3 space-y-1 border-t border-[#DDE2D8] pt-3 text-xs text-[#617168]">
                    <div>
                      <dt className="inline font-semibold text-[#17251F]">Location: </dt>
                      <dd className="inline">{m.lostReport?.campusLocation}</dd>
                    </div>
                    <div>
                      <dt className="inline font-semibold text-[#17251F]">Color: </dt>
                      <dd className="inline">{m.lostReport?.color}</dd>
                    </div>
                    {m.lostReport?.eventTime && (
                      <div>
                        <dt className="inline font-semibold text-[#17251F]">Time: </dt>
                        <dd className="inline tabular-nums">
                          {new Date(m.lostReport.eventTime).toLocaleString()}
                        </dd>
                      </div>
                    )}
                    {m.lostReport?.distinguishingAttributes && (
                      <div>
                        <dt className="inline font-semibold text-[#17251F]">Attributes: </dt>
                        <dd className="inline">{m.lostReport.distinguishingAttributes}</dd>
                      </div>
                    )}
                  </dl>
                </div>

                {/* Middle: Found report */}
                <div className="rounded-xl border border-[#DDE2D8] bg-[#F7F7F2] p-4">
                  <div className="text-xs font-bold uppercase tracking-wide text-[#153F35]">
                    Found report
                  </div>
                  <div className="mt-2 text-sm font-bold text-[#17251F]">
                    {m.foundReport?.itemName}
                  </div>
                  {m.foundReport?.hasImage && (
                    <AuthorizedImage
                      reportId={m.foundReport.id}
                      alt={`Found item ${m.foundReport.itemName}`}
                      className="mt-2 h-36 w-full rounded-lg border border-[#DDE2D8] bg-white object-cover"
                    />
                  )}
                  <div className="mt-0.5 text-xs text-[#617168]">{m.foundReport?.category}</div>
                  <p className="mt-2 text-xs leading-relaxed text-[#17251F]">
                    {m.foundReport?.description}
                  </p>
                  <dl className="mt-3 space-y-1 border-t border-[#DDE2D8] pt-3 text-xs text-[#617168]">
                    <div>
                      <dt className="inline font-semibold text-[#17251F]">Location: </dt>
                      <dd className="inline">{m.foundReport?.campusLocation}</dd>
                    </div>
                    <div>
                      <dt className="inline font-semibold text-[#17251F]">Color: </dt>
                      <dd className="inline">{m.foundReport?.color}</dd>
                    </div>
                    {m.foundReport?.eventTime && (
                      <div>
                        <dt className="inline font-semibold text-[#17251F]">Time: </dt>
                        <dd className="inline tabular-nums">
                          {new Date(m.foundReport.eventTime).toLocaleString()}
                        </dd>
                      </div>
                    )}
                    {m.foundReport?.distinguishingAttributes && (
                      <div>
                        <dt className="inline font-semibold text-[#17251F]">Public clues: </dt>
                        <dd className="inline">{m.foundReport.distinguishingAttributes}</dd>
                      </div>
                    )}
                  </dl>
                </div>

                {/* Right: Match evidence */}
                <div className="rounded-xl border border-[#DDE2D8] bg-[#F0F2EB] p-4">
                  <div className="text-xs font-bold uppercase tracking-wide text-[#153F35]">
                    Match evidence
                  </div>
                  <div className="mt-3 space-y-2.5">
                    {[
                      {
                        label: 'Visual attributes',
                        score: m.breakdown.visualScore,
                        weight: m.breakdown.weightsUsed.visual,
                      },
                      {
                        label: 'Description similarity',
                        score: m.breakdown.semanticScore,
                        weight: m.breakdown.weightsUsed.semantic,
                      },
                      {
                        label: 'Location compatibility',
                        score: m.breakdown.locationScore,
                        weight: m.breakdown.weightsUsed.location,
                      },
                      {
                        label: 'Time compatibility',
                        score: m.breakdown.timestampScore,
                        weight: m.breakdown.weightsUsed.timestamp,
                      },
                    ].map((factor) => (
                      <div key={factor.label}>
                        <div className="flex justify-between text-xs font-medium text-[#17251F]">
                          <span>
                            {factor.label} ({Math.round(factor.weight * 100)}%)
                          </span>
                          <span className="font-semibold tabular-nums">{factor.score}%</span>
                        </div>
                        <div className="mt-1 h-2 overflow-hidden rounded-full bg-[#DDE2D8]">
                          <div
                            className="h-full rounded-full bg-[#153F35]"
                            style={{ width: `${factor.score}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>

                  {m.breakdown.matchedFactors.length > 0 && (
                    <ul className="mt-3 space-y-1 border-t border-[#DDE2D8] pt-3 text-xs text-[#236344]">
                      {m.breakdown.matchedFactors.map((f) => (
                        <li key={f} className="flex items-start gap-1.5">
                          <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <span>{f}</span>
                        </li>
                      ))}
                    </ul>
                  )}

                  {m.breakdown.contradictions.length > 0 && (
                    <ul className="mt-2 space-y-1 text-xs text-[#A83232]">
                      {m.breakdown.contradictions.map((c) => (
                        <li key={c} className="flex items-start gap-1.5">
                          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <span>{c}</span>
                        </li>
                      ))}
                    </ul>
                  )}

                  {m.breakdown.uncertaintyNotes.length > 0 && (
                    <ul className="mt-2 space-y-1 text-xs text-[#805716]">
                      {m.breakdown.uncertaintyNotes.map((u) => (
                        <li key={u} className="flex items-start gap-1.5">
                          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <span>{u}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>

              {/* Actions */}
              <div className="mt-5 flex flex-wrap items-center justify-end gap-3 border-t border-[#DDE2D8] pt-4">
                {m.status === 'candidate' && (
                  <button
                    type="button"
                    disabled={busyId === m.id}
                    onClick={() => handleDismissMatch(m.id)}
                    className="inline-flex h-10 items-center gap-1.5 rounded-[10px] border border-[#DDE2D8] bg-white px-4 text-xs font-semibold text-[#617168] hover:bg-[#F7F7F2] hover:text-[#17251F] disabled:opacity-60"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                    Not a match
                  </button>
                )}

                {user?.uid === m.lostOwnerId && m.status === 'candidate' && (
                  <button
                    type="button"
                    disabled={busyId === m.id}
                    onClick={() => handleInitiateClaim(m.id)}
                    className="inline-flex h-10 items-center gap-2 rounded-[10px] bg-[#153F35] px-5 text-xs font-semibold text-white hover:bg-[#0F3028] disabled:opacity-60"
                  >
                    <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                    {busyId === m.id ? 'Starting verification...' : 'Verify ownership'}
                  </button>
                )}

                {m.status !== 'candidate' && m.status !== 'rejected' && (
                  <button
                    type="button"
                    onClick={() => navigate('/verification')}
                    className="inline-flex h-10 items-center rounded-[10px] bg-[#153F35] px-4 text-xs font-semibold text-white hover:bg-[#0F3028]"
                  >
                    Open ownership claim
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
