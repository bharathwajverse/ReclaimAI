import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, CheckCircle2, Eye, KeyRound, ShieldCheck, Sparkles, XCircle } from 'lucide-react';
import { StatusBadge } from './StatusBadge';
import type { AgentLogRecord, DashboardStats, MatchRecord, Report } from '../../shared/types';

export interface DemoPayload {
  isDemo: true;
  stats: DashboardStats;
  reports: Report[];
  matches: MatchRecord[];
  agentLogs: AgentLogRecord[];
}

const STAGES = [
  { id: 'perception', label: '1. Fingerprint', icon: Eye },
  { id: 'matching', label: '2. 63% Fusion', icon: Sparkles },
  { id: 'notify', label: '3. Alerting', icon: Bell },
  { id: 'verify', label: '4. Claim Check', icon: ShieldCheck },
  { id: 'recovery', label: '5. Handover', icon: KeyRound },
] as const;

type StageId = (typeof STAGES)[number]['id'];

export function DemoWalkthrough({ demo }: { demo: DemoPayload }) {
  const [activeStage, setActiveStage] = useState<StageId>('perception');
  const [claimView, setClaimView] = useState<'valid' | 'false'>('valid');
  const demoMatch = demo.matches?.[0];

  return (
    <section
      aria-label="Interactive synthetic demo details"
      className="mx-auto max-w-[1280px] px-4 pb-14 sm:px-6 lg:px-8"
    >
      <div className="rounded-2xl border border-[#DDE2D8] bg-white p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#DDE2D8] pb-4">
          <div>
            <span className="inline-block rounded-full bg-[#FFF1D6] px-2.5 py-0.5 text-xs font-semibold text-[#805716]">
              Isolated Synthetic Demo
            </span>
            <h2 className="mt-2 font-display text-xl font-bold text-[#17251F]">
              5-Agent Investigation Walkthrough
            </h2>
          </div>
          <Link
            to="/auth"
            className="rounded-lg bg-[#153F35] px-4 py-2 text-xs font-semibold text-white transition-colors duration-150 hover:bg-[#0F3028]"
          >
            Open live workspace
          </Link>
        </div>

        {/* 5-Stage Stepper */}
        <div
          role="tablist"
          aria-label="Five-agent investigation stages"
          className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-5"
        >
          {STAGES.map((stage) => {
            const Icon = stage.icon;
            const selected = activeStage === stage.id;
            return (
              <button
                key={stage.id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => setActiveStage(stage.id)}
                className={`flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2.5 text-xs font-semibold transition-colors ${
                  selected
                    ? 'border-[#153F35] bg-[#153F35] text-white'
                    : 'border-[#DDE2D8] bg-[#F7F7F2] text-[#17251F] hover:bg-[#F0F2EB]'
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{stage.label}</span>
              </button>
            );
          })}
        </div>

        {/* Active Stage Panel */}
        <div className="mt-5 rounded-xl border border-[#DDE2D8] bg-[#F7F7F2] p-4 sm:p-5">
          {activeStage === 'perception' && (
            <div className="grid gap-4 md:grid-cols-2">
              {demo.reports.slice(0, 2).map((r) => (
                <div key={r.id} className="rounded-xl border border-[#DDE2D8] bg-white p-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold uppercase tracking-wide text-[#153F35]">
                      {r.type} report
                    </span>
                    <StatusBadge status={r.status} />
                  </div>
                  <h3 className="mt-2 text-sm font-bold text-[#17251F]">{r.itemName}</h3>
                  <p className="mt-1 text-xs text-[#526259]">{r.description}</p>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    <span className="rounded-md bg-[#F0F2EB] px-2 py-0.5 text-[11px] font-medium text-[#153F35]">
                      Color: {r.color}
                    </span>
                    <span className="rounded-md bg-[#F0F2EB] px-2 py-0.5 text-[11px] font-medium text-[#153F35]">
                      Location: {r.campusLocation}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}

          {activeStage === 'matching' && demoMatch && (
            <div className="grid gap-5 md:grid-cols-2">
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-[#153F35]">
                    Explainable Multimodal Fusion
                  </span>
                  <span className="font-display text-2xl font-extrabold tabular-nums text-[#153F35]">
                    {demoMatch.breakdown.overallScore}%
                  </span>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-[#17251F]">
                  {demoMatch.breakdown.explanation}
                </p>
                <p className="mt-2 text-[11px] font-semibold text-[#805716]">
                  Ranking score triggers private verification — never automatic handover.
                </p>
              </div>
              <div className="space-y-2.5">
                {[
                  { label: 'Visual evidence (40%)', score: demoMatch.breakdown.visualScore },
                  { label: 'Semantic description (30%)', score: demoMatch.breakdown.semanticScore },
                  { label: 'Location compatibility (20%)', score: demoMatch.breakdown.locationScore },
                  { label: 'Timestamp compatibility (10%)', score: demoMatch.breakdown.timestampScore },
                ].map((f) => (
                  <div key={f.label}>
                    <div className="flex justify-between text-xs font-medium text-[#17251F]">
                      <span>{f.label}</span>
                      <span className="font-semibold tabular-nums">{f.score}%</span>
                    </div>
                    <div className="mt-1 h-2 overflow-hidden rounded-full bg-[#DDE2D8]">
                      <div className="h-full rounded-full bg-[#153F35]" style={{ width: `${f.score}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeStage === 'notify' && (
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="max-w-xl">
                <div className="text-xs font-bold uppercase tracking-wider text-[#153F35]">
                  Deduplicated Match Alert
                </div>
                <p className="mt-1.5 text-sm font-semibold text-[#17251F]">
                  Potential match ({demoMatch?.breakdown.overallScore ?? 63}%) for Navy Laptop Backpack
                </p>
                <p className="mt-1 text-xs text-[#526259]">
                  Notification Agent alerts the lost-item reporter with a direct deep link to `/matches` while deduplicating repeat updates using match-scoped keys.
                </p>
              </div>
              <StatusBadge status="candidate" />
            </div>
          )}

          {activeStage === 'verify' && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-bold uppercase tracking-wider text-[#153F35]">
                  Confidential Ownership Check (Zero Leak Policy)
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setClaimView('valid')}
                    className={`rounded-lg px-3 py-1 text-xs font-semibold ${
                      claimView === 'valid' ? 'bg-[#153F35] text-white' : 'border border-[#DDE2D8] bg-white text-[#17251F]'
                    }`}
                  >
                    Genuine owner answer
                  </button>
                  <button
                    type="button"
                    onClick={() => setClaimView('false')}
                    className={`rounded-lg px-3 py-1 text-xs font-semibold ${
                      claimView === 'false' ? 'bg-[#A83232] text-white' : 'border border-[#DDE2D8] bg-white text-[#17251F]'
                    }`}
                  >
                    Guessing / false claim
                  </button>
                </div>
              </div>
              {claimView === 'valid' ? (
                <div className="flex items-start gap-2.5 rounded-xl border border-[#C5DEC1] bg-[#E5F0E3] p-4 text-xs text-[#236344]">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <div>
                    <strong>Likely Owner (92% confidence):</strong> Accurately named the teal braided USB-C cable, library seat slip #204, and inner tag initials A.S. Escalated to finder for approval.
                  </div>
                </div>
              ) : (
                <div className="flex items-start gap-2.5 rounded-xl border border-[#F3C5C0] bg-[#FCE8E6] p-4 text-xs text-[#A83232]">
                  <XCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <div>
                    <strong>Rejected / Insufficient Evidence (18%):</strong> Claimant guessed &ldquo;black charger and notebooks&rdquo;. Verification Agent withheld confidential finder clues and logged an attempt (max 3).
                  </div>
                </div>
              )}
            </div>
          )}

          {activeStage === 'recovery' && (
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-[#153F35]">
                  Atomic Single-Use Campus Handover
                </div>
                <p className="mt-1 text-xs text-[#526259]">
                  Once approved, a 24-hour SHA-256 hashed pickup code (`RCL-XXXXXX`) is issued for Main Campus Security Desk. Redeeming updates recovery, claim, match, and both reports inside a single transaction.
                </p>
              </div>
              <span className="rounded-lg border border-[#C5DEC1] bg-[#E5F0E3] px-3 py-1.5 font-mono text-xs font-bold tabular-nums text-[#236344]">
                RCL-•••••• (Hashed SHA-256)
              </span>
            </div>
          )}
        </div>

        <div className="mt-5 space-y-2">
          <div className="text-xs font-semibold uppercase tracking-wider text-[#526259]">
            Seeded Agent Execution Trail
          </div>
          {demo.agentLogs.map((log) => (
            <div
              key={log.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#DDE2D8] bg-[#F7F7F2] px-3.5 py-2 text-xs"
            >
              <span className="font-semibold text-[#17251F]">{log.agentName}</span>
              <span className="text-[#526259]">{log.resultSummary}</span>
              <StatusBadge status={log.status} />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
