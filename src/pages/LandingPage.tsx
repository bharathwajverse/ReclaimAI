import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  Eye,
  Lock,
  Menu,
  PackageCheck,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { apiFetch } from '../lib/api';
import { BrandMark } from '../components/BrandMark';
import { StatusBadge } from '../components/StatusBadge';
import type { AgentLogRecord, DashboardStats, MatchRecord, Report } from '../../shared/types';

interface DemoPayload {
  isDemo: true;
  stats: DashboardStats;
  reports: Report[];
  matches: MatchRecord[];
  agentLogs: AgentLogRecord[];
}

function SyntheticHeadphonesIllustration({ variant }: { variant: 'lost' | 'found' }) {
  return (
    <svg
      viewBox="0 0 180 120"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label={
        variant === 'lost'
          ? 'Illustration of matte black Sony headphones'
          : 'Illustration of headphones inside grey hard case'
      }
      className="h-28 w-full rounded-lg bg-[#F7F7F2]"
    >
      <rect width="180" height="120" rx="8" fill={variant === 'lost' ? '#F7F7F2' : '#EFEFE8'} />
      {variant === 'found' && (
        <rect x="34" y="24" width="112" height="72" rx="22" fill="#D8DDD3" stroke="#9AA495" strokeWidth="2" />
      )}
      <path
        d="M58 72V56C58 38.3269 72.3269 24 90 24C107.673 24 122 38.3269 122 56V72"
        stroke="#17251F"
        strokeWidth="6"
        strokeLinecap="round"
      />
      <rect x="48" y="64" width="18" height="30" rx="8" fill="#153F35" />
      <rect x="114" y="64" width="18" height="30" rx="8" fill="#153F35" />
      {variant === 'found' && (
        <path d="M72 82C80 88 100 88 108 82" stroke="#153F35" strokeWidth="2.5" strokeLinecap="round" />
      )}
    </svg>
  );
}

export function LandingPage() {
  const [demo, setDemo] = useState<DemoPayload | null>(null);
  const [showDemo, setShowDemo] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    apiFetch<DemoPayload>('/api/demo')
      .then(setDemo)
      .catch(() => {});
  }, []);

  const demoMatch = demo?.matches?.[0];

  return (
    <div className="min-h-screen bg-[#F7F7F2] text-[#17251F]">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-[#DDE2D8] bg-[#F7F7F2]/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-[1280px] items-center justify-between px-4 py-3.5 sm:px-6 lg:px-8">
          <Link to="/" aria-label="reclaim. home">
            <BrandMark />
          </Link>

          <nav aria-label="Public navigation" className="hidden items-center gap-7 text-sm font-medium text-[#617168] md:flex">
            <a href="#how-it-works" className="transition-colors hover:text-[#153F35]">
              How it works
            </a>
            <Link to="/report-lost" className="transition-colors hover:text-[#153F35]">
              Find an item
            </Link>
            <a href="#technology" className="transition-colors hover:text-[#153F35]">
              Our technology
            </a>
          </nav>

          <div className="hidden items-center gap-3 md:flex">
            <Link
              to="/auth"
              className="rounded-lg px-3.5 py-2 text-sm font-semibold text-[#17251F] transition-colors hover:bg-[#F0F2EB]"
            >
              Sign in
            </Link>
            <Link
              to="/auth"
              className="inline-flex h-10 items-center gap-1.5 rounded-[10px] bg-[#153F35] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#0F3028]"
            >
              Get started
            </Link>
          </div>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="rounded-lg border border-[#DDE2D8] bg-white p-2 text-[#17251F] md:hidden"
            aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {mobileMenuOpen && (
          <div className="border-t border-[#DDE2D8] bg-white px-4 py-4 md:hidden">
            <div className="flex flex-col space-y-3 text-sm font-medium text-[#17251F]">
              <a href="#how-it-works" onClick={() => setMobileMenuOpen(false)}>
                How it works
              </a>
              <Link to="/report-lost" onClick={() => setMobileMenuOpen(false)}>
                Find an item
              </Link>
              <a href="#technology" onClick={() => setMobileMenuOpen(false)}>
                Our technology
              </a>
              <div className="flex gap-2 pt-2">
                <Link
                  to="/auth"
                  className="flex-1 rounded-lg border border-[#DDE2D8] py-2 text-center text-sm font-semibold"
                >
                  Sign in
                </Link>
                <Link
                  to="/auth"
                  className="flex-1 rounded-lg bg-[#153F35] py-2 text-center text-sm font-semibold text-white"
                >
                  Get started
                </Link>
              </div>
            </div>
          </div>
        )}
      </header>

      <main>
        {/* Hero */}
        <section className="mx-auto max-w-[1280px] px-4 py-12 sm:px-6 lg:px-8 lg:py-20">
          <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-12">
            <div className="lg:col-span-6">
              <span className="inline-flex items-center gap-2 rounded-full border border-[#DDE2D8] bg-[#F0F2EB] px-3 py-1 text-xs font-semibold text-[#153F35]">
                Intelligent item recovery
              </span>
              <h1 className="mt-5 font-display text-4xl font-extrabold leading-[1.08] tracking-tight text-[#17251F] sm:text-5xl lg:text-[62px]">
                Lost doesn&apos;t mean gone.
              </h1>
              <p className="mt-5 max-w-xl text-base leading-relaxed text-[#617168] sm:text-lg">
                Find what matters with an intelligent recovery system that connects belongings to their owners.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3.5">
                <Link
                  to="/report-lost"
                  className="inline-flex h-12 items-center gap-2 rounded-[10px] bg-[#153F35] px-6 text-sm font-semibold text-white transition-colors hover:bg-[#0F3028]"
                >
                  <span>Report a lost item</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <Link
                  to="/report-found"
                  className="inline-flex h-12 items-center rounded-[10px] border border-[#DDE2D8] bg-white px-6 text-sm font-semibold text-[#17251F] transition-colors hover:bg-[#F0F2EB]"
                >
                  I found something
                </Link>
              </div>

              <div className="mt-5">
                <button
                  type="button"
                  onClick={() => setShowDemo((v) => !v)}
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#153F35] underline decoration-[#D5EBAC] decoration-2 underline-offset-4 hover:text-[#0F3028]"
                >
                  {showDemo ? 'Hide interactive demo' : 'Explore an interactive demo'}
                </button>
              </div>
            </div>

            {/* Right Product Preview */}
            <div className="lg:col-span-6">
              <div className="rounded-2xl border border-[#DDE2D8] bg-[#F0F2EB] p-5 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-4">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#D5EBAC] px-3 py-1 text-xs font-semibold text-[#153F35]">
                    Synthetic Demo Case
                  </span>
                  <span className="font-mono text-xs tabular-nums text-[#617168]">
                    Case #RCL-DEMO-01
                  </span>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="rounded-xl border border-[#DDE2D8] bg-white p-3.5">
                    <div className="mb-2 flex items-center justify-between">
                      <span className="text-xs font-semibold text-[#617168]">Lost report</span>
                      <StatusBadge status="matched" />
                    </div>
                    <SyntheticHeadphonesIllustration variant="lost" />
                    <div className="mt-2.5 text-sm font-bold text-[#17251F]">
                      Sony WH-1000XM5
                    </div>
                    <div className="mt-0.5 text-xs text-[#617168]">
                      Central Library 2F • Matte Black
                    </div>
                  </div>

                  <div className="rounded-xl border border-[#DDE2D8] bg-white p-3.5">
                    <div className="mb-2 flex items-center justify-between">
                      <span className="text-xs font-semibold text-[#153F35]">Found report</span>
                      <StatusBadge status="verification_pending" />
                    </div>
                    <SyntheticHeadphonesIllustration variant="found" />
                    <div className="mt-2.5 text-sm font-bold text-[#17251F]">
                      Headphones in Case
                    </div>
                    <div className="mt-0.5 text-xs text-[#617168]">
                      Quiet Reading Room • Sony
                    </div>
                  </div>
                </div>

                <div className="mt-4 rounded-xl border border-[#DDE2D8] bg-white p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-xs font-semibold text-[#617168]">
                        Match score — not proof of ownership
                      </div>
                      <div className="mt-0.5 text-sm font-bold text-[#17251F]">
                        Visual, semantic, location &amp; timeline fusion
                      </div>
                    </div>
                    <div className="font-display text-2xl font-extrabold tabular-nums text-[#153F35]">
                      {demoMatch ? `${demoMatch.breakdown.overallScore}%` : '62%'}
                    </div>
                  </div>
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#DDE2D8] pt-3 text-xs">
                    <span className="inline-flex items-center gap-1.5 font-medium text-[#236344]">
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Confidential question verified before handover
                    </span>
                    <span className="inline-flex items-center gap-1 font-semibold text-[#153F35]">
                      <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                      Private evidence hidden
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Expandable Interactive Demo Details */}
        {showDemo && demo && (
          <section aria-label="Interactive synthetic demo details" className="mx-auto max-w-[1280px] px-4 pb-14 sm:px-6 lg:px-8">
            <div className="rounded-2xl border border-[#DDE2D8] bg-white p-6">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#DDE2D8] pb-4">
                <div>
                  <span className="rounded-full bg-[#FFF1D6] px-2.5 py-0.5 text-xs font-semibold text-[#805716]">
                    Isolated Synthetic Demo — Separate from live user data
                  </span>
                  <h2 className="mt-2 font-display text-xl font-bold text-[#17251F]">
                    Full Investigation Walkthrough
                  </h2>
                </div>
                <Link
                  to="/auth"
                  className="rounded-lg bg-[#153F35] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0F3028]"
                >
                  Open live workspace
                </Link>
              </div>

              <div className="mt-5 grid gap-4 md:grid-cols-3">
                {demo.reports.slice(0, 2).map((r) => (
                  <div key={r.id} className="rounded-xl border border-[#DDE2D8] bg-[#F7F7F2] p-4">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold uppercase tracking-wide text-[#153F35]">
                        {r.type} report
                      </span>
                      <StatusBadge status={r.status} />
                    </div>
                    <h3 className="mt-2 text-sm font-bold text-[#17251F]">{r.itemName}</h3>
                    <p className="mt-1 text-xs text-[#617168]">{r.description}</p>
                  </div>
                ))}

                {demoMatch && (
                  <div className="rounded-xl border border-[#DDE2D8] bg-[#F0F2EB] p-4">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-[#153F35]">Explainable ranking</span>
                      <span className="font-display text-lg font-extrabold tabular-nums text-[#153F35]">
                        {demoMatch.breakdown.overallScore}%
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs text-[#17251F]">{demoMatch.breakdown.explanation}</p>
                  </div>
                )}
              </div>

              <div className="mt-5 space-y-2">
                <div className="text-xs font-semibold uppercase tracking-wider text-[#617168]">
                  Seeded Agent Execution Trail
                </div>
                {demo.agentLogs.map((log) => (
                  <div
                    key={log.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#DDE2D8] bg-[#F7F7F2] px-3.5 py-2 text-xs"
                  >
                    <span className="font-semibold text-[#17251F]">{log.agentName}</span>
                    <span className="text-[#617168]">{log.resultSummary}</span>
                    <StatusBadge status={log.status} />
                  </div>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* How It Works */}
        <section id="how-it-works" className="border-t border-[#DDE2D8] bg-white py-16">
          <div className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl">
              <h2 className="font-display text-3xl font-bold tracking-tight text-[#17251F] sm:text-4xl">
                How recovery works
              </h2>
              <p className="mt-2 text-sm text-[#617168] sm:text-base">
                Three calm, accountable steps from report to safe campus handover.
              </p>
            </div>

            <div className="mt-10 grid gap-8 md:grid-cols-3">
              {[
                {
                  num: '01',
                  title: 'Report it.',
                  body: 'Share a photograph and a few details. Finders record confidential ownership clues that stay private.',
                },
                {
                  num: '02',
                  title: 'We investigate.',
                  body: 'Our AI system connects relevant lost and found reports across visual, semantic, location, and time signals.',
                },
                {
                  num: '03',
                  title: 'Recover it.',
                  body: 'Verify ownership with non-leaking questions and coordinate a secure handover with a one-time code.',
                },
              ].map((step) => (
                <div key={step.num} className="border-t-2 border-[#153F35] pt-5">
                  <div className="font-display text-xs font-bold tabular-nums text-[#153F35]">
                    {step.num}
                  </div>
                  <h3 className="mt-2 font-display text-xl font-bold text-[#17251F]">{step.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#617168]">{step.body}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Technology: 5 Collaborative Agents */}
        <section id="technology" className="mx-auto max-w-[1280px] px-4 py-16 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <h2 className="font-display text-3xl font-bold tracking-tight text-[#17251F] sm:text-4xl">
              Five specialized agents working together
            </h2>
            <p className="mt-2 text-sm text-[#617168] sm:text-base">
              Built on Google Gemini multimodal perception, Firestore, and transactional custody controls.
            </p>
          </div>

          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {[
              {
                icon: Eye,
                name: 'Perception Agent',
                desc: 'Builds an AI item fingerprint from photos and text without inventing missing details.',
              },
              {
                icon: Sparkles,
                name: 'Matching Agent',
                desc: 'Scores bidirectional candidates using 40/30/20/10 weighted fusion and contradiction penalties.',
              },
              {
                icon: CheckCircle2,
                name: 'Notification Agent',
                desc: 'Delivers deduplicated, persistent alerts with direct investigation links.',
              },
              {
                icon: ShieldCheck,
                name: 'Verification Agent',
                desc: 'Challenges claimants with private-evidence questions while keeping secrets hidden.',
              },
              {
                icon: PackageCheck,
                name: 'Recovery Agent',
                desc: 'Issues SHA-256 hashed, expiring one-time handover codes for safe pickup desks.',
              },
            ].map((item) => (
              <div
                key={item.name}
                className="rounded-xl border border-[#DDE2D8] bg-white p-5"
              >
                <div className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-[#F0F2EB] text-[#153F35]">
                  <item.icon className="h-[18px] w-[18px]" aria-hidden="true" />
                </div>
                <h3 className="mt-3 text-base font-bold text-[#17251F]">{item.name}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-[#617168]">{item.desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Trust Section */}
        <section className="border-t border-[#DDE2D8] bg-[#F0F2EB] py-14">
          <div className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8">
            <h2 className="font-display text-2xl font-bold text-[#17251F]">Built for campus trust</h2>
            <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {[
                {
                  title: 'Private ownership evidence',
                  desc: 'Confidential markings and serial hints are stored separately and never returned to claimants.',
                },
                {
                  title: 'Secure verification',
                  desc: 'Rate-limited verification attempts and mandatory finder or staff approval before pickup.',
                },
                {
                  title: 'Controlled item handover',
                  desc: 'Expiring, hashed single-use handover codes prevent replay and conflicting claims.',
                },
                {
                  title: 'Transparent matching factors',
                  desc: 'Every candidate match shows exact factor breakdowns and explicitly notes uncertainty.',
                },
              ].map((t) => (
                <div key={t.title} className="rounded-xl border border-[#DDE2D8] bg-white p-4">
                  <h3 className="text-sm font-bold text-[#17251F]">{t.title}</h3>
                  <p className="mt-1 text-xs leading-relaxed text-[#617168]">{t.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-[#DDE2D8] bg-[#F7F7F2] py-8">
        <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-4 px-4 text-xs text-[#617168] sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <BrandMark showWordmark />
            <span>•</span>
            <span>ReclaimAI for PromptWars × NIAT Aurora</span>
          </div>
          <div className="flex items-center gap-5">
            <a
              href="https://github.com/bharathwajverse/ReclaimAI"
              target="_blank"
              rel="noreferrer"
              className="hover:text-[#153F35]"
            >
              GitHub
            </a>
            <Link to="/auth" className="hover:text-[#153F35]">
              Workspace
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
