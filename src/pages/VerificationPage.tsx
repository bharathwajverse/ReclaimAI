import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCircle, Lock, ShieldCheck, XCircle } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { EmptyState, ErrorAlert, LoadingState, PageHeader } from '../components/PageState';
import { StatusBadge } from '../components/StatusBadge';
import type { ClaimRecord } from '../../shared/types';

export function VerificationPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [claims, setClaims] = useState<ClaimRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [answerDrafts, setAnswerDrafts] = useState<Record<string, Record<string, string>>>({});
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    apiFetch<ClaimRecord[]>('/api/claims')
      .then((data) => {
        if (!cancelled) setClaims(data);
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Failed to load ownership claims');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  async function handleSubmitAnswers(e: React.FormEvent, claim: ClaimRecord) {
    e.preventDefault();
    setBusyId(claim.id);
    setError(null);
    try {
      const drafts = answerDrafts[claim.id] || {};
      const answers = claim.questions.map((q) => ({
        questionId: q.id,
        answer: drafts[q.id] || '',
      }));
      const updated = await apiFetch<ClaimRecord>(`/api/claims/${claim.id}/answers`, {
        method: 'POST',
        body: JSON.stringify({ answers }),
      });
      setClaims((prev) => prev.map((c) => (c.id === claim.id ? updated : c)));
      setStatusMessage(`Answers evaluated for claim ${claim.id}. Status: ${updated.status.replace(/_/g, ' ')}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit answers');
    } finally {
      setBusyId(null);
    }
  }

  async function handleDecision(claimId: string, decision: 'approved' | 'rejected') {
    setBusyId(claimId);
    setError(null);
    try {
      const updated = await apiFetch<ClaimRecord>(`/api/claims/${claimId}/decide`, {
        method: 'POST',
        body: JSON.stringify({ decision }),
      });
      setClaims((prev) => prev.map((c) => (c.id === claimId ? updated : c)));
      setStatusMessage(`Claim ${claimId} marked as ${decision}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to decide claim');
    } finally {
      setBusyId(null);
    }
  }

  if (loading) {
    return <LoadingState message="Loading ownership claims..." />;
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <PageHeader
        title="Ownership verification"
        subtitle="Private questions help confirm the rightful owner without exposing confidential finder details. Final approval is granted by the finder or campus staff."
      />

      <ErrorAlert message={error} />
      {statusMessage && (
        <div role="status" aria-live="polite" className="rounded-xl border border-[#C5DEC1] bg-[#E5F0E3] p-4 text-sm text-[#236344]">
          {statusMessage}
        </div>
      )}

      {claims.length === 0 ? (
        <EmptyState
          title="No active ownership claims"
          description="Start ownership verification from an AI match candidate first."
        />
      ) : (
        <div className="space-y-5">
          {claims.map((claim) => {
            const isClaimant = user?.uid === claim.claimantId;
            const isReviewer = user?.uid === claim.finderId || user?.uid.includes('staff');

            return (
              <article key={claim.id} className="rounded-2xl border border-[#DDE2D8] bg-white p-6">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#DDE2D8] pb-4">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#F0F2EB] text-[#153F35]">
                      <ShieldCheck className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <div>
                      <h2 className="font-display text-base font-bold tabular-nums text-[#17251F]">
                        Claim {claim.id}
                      </h2>
                      <p className="text-xs tabular-nums text-[#617168]">
                        Verification attempts: {claim.attempts} of {claim.maxAttempts}
                      </p>
                    </div>
                  </div>
                  <StatusBadge status={claim.status} />
                </div>

                <div
                  id={`hint_${claim.id}`}
                  className="mt-4 flex items-center gap-2 rounded-xl border border-[#DDE2D8] bg-[#F7F7F2] px-3.5 py-2.5 text-xs text-[#617168]"
                >
                  <Lock className="h-3.5 w-3.5 shrink-0 text-[#153F35]" aria-hidden="true" />
                  <span>
                    Confidential finder evidence is never shared. These questions check details only the owner would know.
                  </span>
                </div>

                {isClaimant &&
                  claim.status !== 'approved' &&
                  claim.status !== 'rejected' &&
                  claim.attempts < claim.maxAttempts && (
                    <form onSubmit={(e) => handleSubmitAnswers(e, claim)} className="mt-5 space-y-4">
                      {claim.questions.map((q) => (
                        <div key={q.id}>
                          <label
                            htmlFor={`${claim.id}_${q.id}`}
                            className="block text-xs font-semibold text-[#17251F]"
                          >
                            {q.prompt}
                          </label>
                          <input
                            id={`${claim.id}_${q.id}`}
                            type="text"
                            required
                            aria-describedby={`hint_${claim.id}`}
                            value={answerDrafts[claim.id]?.[q.id] || ''}
                            onChange={(e) =>
                              setAnswerDrafts((prev) => ({
                                ...prev,
                                [claim.id]: {
                                  ...(prev[claim.id] || {}),
                                  [q.id]: e.target.value,
                                },
                              }))
                            }
                            placeholder="Describe what only the owner would know..."
                            className="mt-1.5 h-11 w-full rounded-[8px] border border-[#DDE2D8] px-3 text-sm"
                          />
                        </div>
                      ))}
                      <button
                        type="submit"
                        disabled={busyId === claim.id}
                        className="h-11 rounded-[10px] bg-[#153F35] px-5 text-sm font-semibold text-white hover:bg-[#0F3028] disabled:opacity-60"
                      >
                        {busyId === claim.id ? 'Evaluating response...' : 'Submit answers'}
                      </button>
                    </form>
                  )}

                {claim.aiAssessment && (
                  <div className="mt-5 rounded-xl border border-[#DDE2D8] bg-[#F0F2EB] p-4">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-[#153F35]">
                        Verification assessment ({claim.aiAssessment.verdict.replace(/_/g, ' ')})
                      </span>
                      <span className="font-display text-sm font-extrabold tabular-nums text-[#153F35]">
                        {claim.aiAssessment.score}%
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#17251F]">
                      {claim.aiAssessment.reasoning}
                    </p>
                  </div>
                )}

                {isReviewer && claim.status === 'under_review' && (
                  <div className="mt-5 flex flex-wrap gap-3 border-t border-[#DDE2D8] pt-4">
                    <button
                      type="button"
                      disabled={busyId === claim.id}
                      onClick={() => handleDecision(claim.id, 'approved')}
                      className="inline-flex h-10 items-center gap-1.5 rounded-[10px] bg-[#153F35] px-4 text-xs font-semibold text-white hover:bg-[#0F3028]"
                    >
                      <CheckCircle className="h-4 w-4" aria-hidden="true" />
                      Approve ownership
                    </button>
                    <button
                      type="button"
                      disabled={busyId === claim.id}
                      onClick={() => handleDecision(claim.id, 'rejected')}
                      className="inline-flex h-10 items-center gap-1.5 rounded-[10px] border border-[#F3C5C0] bg-[#FCE8E6] px-4 text-xs font-semibold text-[#A83232]"
                    >
                      <XCircle className="h-4 w-4" aria-hidden="true" />
                      Reject claim
                    </button>
                  </div>
                )}

                {claim.status === 'approved' && (
                  <div className="mt-5 flex justify-end border-t border-[#DDE2D8] pt-4">
                    <button
                      type="button"
                      onClick={() => navigate('/recovery')}
                      className="h-10 rounded-[10px] bg-[#153F35] px-4 text-xs font-semibold text-white hover:bg-[#0F3028]"
                    >
                      Proceed to recovery center →
                    </button>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
