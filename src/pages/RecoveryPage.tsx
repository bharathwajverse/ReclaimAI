import React, { useEffect, useState } from 'react';
import { CheckCircle2, KeyRound, MapPin, PackageCheck } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { EmptyState, ErrorAlert, LoadingState, PageHeader } from '../components/PageState';
import { StatusBadge } from '../components/StatusBadge';
import type { ClaimRecord, RecoveryRecord } from '../../shared/types';

const PICKUP_LOCATIONS = [
  'Main Campus Security Desk (Block A Lobby)',
  'Central Library Front Reception Desk',
  'Student Affairs & Welfare Office (Admin Block)',
  'Engineering Block Ground Floor Helpdesk',
];

const CUSTODY_STEPS = [
  'Match identified',
  'Ownership checked',
  'Approval received',
  'Ready for pickup',
  'Recovered',
];

export function RecoveryPage() {
  const { user } = useAuth();
  const [recoveries, setRecoveries] = useState<RecoveryRecord[]>([]);
  const [approvedClaims, setApprovedClaims] = useState<ClaimRecord[]>([]);
  const [selectedLocation, setSelectedLocation] = useState(PICKUP_LOCATIONS[0]);
  const [issuedCode, setIssuedCode] = useState<{ recoveryId: string; code: string } | null>(null);
  const [redeemInputs, setRedeemInputs] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  async function loadAll() {
    const [recRes, claims] = await Promise.all([
      apiFetch<RecoveryRecord[]>('/api/recoveries'),
      apiFetch<ClaimRecord[]>('/api/claims'),
    ]);
    setRecoveries(recRes);
    setApprovedClaims(claims.filter((c) => c.status === 'approved'));
  }

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      apiFetch<RecoveryRecord[]>('/api/recoveries'),
      apiFetch<ClaimRecord[]>('/api/claims'),
    ])
      .then(([recRes, claims]) => {
        if (cancelled) return;
        setRecoveries(recRes);
        setApprovedClaims(claims.filter((c) => c.status === 'approved'));
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Failed to load recovery center');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  async function handleIssueCode(claimId: string) {
    setError(null);
    try {
      const res = await apiFetch<{ recovery: RecoveryRecord; oneTimeCode: string | null }>(
        '/api/recoveries',
        {
          method: 'POST',
          body: JSON.stringify({ claimId, pickupLocation: selectedLocation }),
        }
      );
      if (res.oneTimeCode) {
        setIssuedCode({ recoveryId: res.recovery.id, code: res.oneTimeCode });
        setStatusMessage(`One-time handover code issued for ${selectedLocation}.`);
      }
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not issue handover code');
    }
  }

  async function handleRedeem(e: React.FormEvent, recoveryId: string) {
    e.preventDefault();
    setError(null);
    try {
      await apiFetch(`/api/recoveries/${recoveryId}/redeem`, {
        method: 'POST',
        body: JSON.stringify({ code: redeemInputs[recoveryId] || '' }),
      });
      setStatusMessage(`Recovery ${recoveryId} verified and completed.`);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Handover code rejected');
    }
  }

  if (loading) {
    return <LoadingState message="Loading recovery center..." />;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Recovery center"
        subtitle="Secure campus handover tracking with SHA-256 hashed, expiring single-use recovery codes."
      />

      <ErrorAlert message={error} />
      {statusMessage && (
        <div role="status" aria-live="polite" className="rounded-xl border border-[#C5DEC1] bg-[#E5F0E3] p-4 text-sm text-[#236344]">
          {statusMessage}
        </div>
      )}

      {issuedCode && (
        <div className="rounded-2xl border-2 border-[#153F35] bg-[#F0F2EB] p-6">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#153F35]">
            <KeyRound className="h-4 w-4" aria-hidden="true" />
            One-time handover code (shown once — save before closing)
          </div>
          <div className="mt-2 font-mono text-3xl font-extrabold tabular-nums tracking-widest text-[#17251F]">
            {issuedCode.code}
          </div>
          <p className="mt-2 text-xs text-[#617168]">
            Present this code to the finder or campus staff at pickup. Stored hashed on the server and valid for 24 hours.
          </p>
        </div>
      )}

      {approvedClaims.length > 0 && (
        <section className="rounded-2xl border border-[#DDE2D8] bg-white p-6">
          <h2 className="font-display text-base font-bold text-[#17251F]">
            Schedule pickup for approved claims
          </h2>
          <div className="mt-4 space-y-4">
            {approvedClaims.map((c) => (
              <div
                key={c.id}
                className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#DDE2D8] bg-[#F7F7F2] p-4"
              >
                <div>
                  <div className="font-mono text-xs font-bold tabular-nums text-[#17251F]">
                    Claim {c.id}
                  </div>
                  <div className="mt-2 flex items-center gap-2">
                    <MapPin className="h-4 w-4 text-[#153F35]" aria-hidden="true" />
                    <select
                      aria-label="Select safe campus pickup location"
                      value={selectedLocation}
                      onChange={(e) => setSelectedLocation(e.target.value)}
                      className="h-10 rounded-lg border border-[#DDE2D8] bg-white px-3 text-xs text-[#17251F]"
                    >
                      {PICKUP_LOCATIONS.map((loc) => (
                        <option key={loc} value={loc}>
                          {loc}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleIssueCode(c.id)}
                  className="h-10 rounded-[10px] bg-[#153F35] px-4 text-xs font-semibold text-white hover:bg-[#0F3028]"
                >
                  Issue handover code
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="space-y-4">
        <h2 className="font-display text-base font-bold text-[#17251F]">
          Active &amp; completed recoveries
        </h2>
        {recoveries.length === 0 ? (
          <EmptyState
            title="No recovery handovers scheduled yet"
            description="Approved claims appear above so you can pick a safe campus desk and generate a single-use code."
          />
        ) : (
          recoveries.map((rec) => {
            const canRedeem =
              (user?.uid === rec.finderId || user?.uid.includes('staff')) &&
              rec.status === 'code_issued';
            const completedStep =
              rec.status === 'recovered' ? 5 : rec.status === 'code_issued' ? 4 : 3;

            return (
              <article key={rec.id} className="rounded-2xl border border-[#DDE2D8] bg-white p-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#F0F2EB] text-[#153F35]">
                      <PackageCheck className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-[#17251F]">{rec.pickupLocation}</h3>
                      <p className="font-mono text-xs tabular-nums text-[#617168]">
                        Recovery {rec.id}
                        {rec.codeExpiresAt && rec.status === 'code_issued'
                          ? ` • Expires ${new Date(rec.codeExpiresAt).toLocaleString()}`
                          : ''}
                      </p>
                    </div>
                  </div>
                  <StatusBadge status={rec.status} />
                </div>

                {/* Chain of custody timeline */}
                <ol className="mt-5 grid gap-2 sm:grid-cols-5" aria-label="Recovery chain of custody">
                  {CUSTODY_STEPS.map((step, idx) => {
                    const done = idx < completedStep;
                    return (
                      <li
                        key={step}
                        className={`flex items-center gap-2 rounded-lg border px-2.5 py-2 text-xs font-medium ${
                          done
                            ? 'border-[#C5DEC1] bg-[#E5F0E3] text-[#236344]'
                            : 'border-[#DDE2D8] bg-[#F7F7F2] text-[#617168]'
                        }`}
                      >
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>{step}</span>
                      </li>
                    );
                  })}
                </ol>

                {canRedeem && (
                  <form onSubmit={(e) => handleRedeem(e, rec.id)} className="mt-5 flex flex-wrap gap-2">
                    <label htmlFor={`redeem_${rec.id}`} className="sr-only">
                      Handover code
                    </label>
                    <input
                      id={`redeem_${rec.id}`}
                      type="text"
                      required
                      value={redeemInputs[rec.id] || ''}
                      onChange={(e) =>
                        setRedeemInputs((prev) => ({ ...prev, [rec.id]: e.target.value }))
                      }
                      placeholder="Enter claimant handover code (e.g. RCL-XXXXXX)"
                      className="h-11 min-w-[220px] flex-1 rounded-[8px] border border-[#DDE2D8] px-3 font-mono text-sm uppercase tabular-nums"
                    />
                    <button
                      type="submit"
                      className="h-11 rounded-[10px] bg-[#153F35] px-5 text-xs font-semibold text-white hover:bg-[#0F3028]"
                    >
                      Verify &amp; complete handover
                    </button>
                  </form>
                )}

                {rec.status === 'recovered' && rec.redeemedAt && (
                  <p className="mt-4 text-xs font-semibold tabular-nums text-[#236344]">
                    Handover confirmed and item marked recovered at{' '}
                    {new Date(rec.redeemedAt).toLocaleString()}.
                  </p>
                )}
              </article>
            );
          })
        )}
      </section>
    </div>
  );
}
