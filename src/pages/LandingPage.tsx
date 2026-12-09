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

          <nav
            aria-label="Public navigation"
            className="hidden items-center gap-7 text-sm font-medium text-[#526259] md:flex"
          >
            <a href="#how-it-works" className="transition-colors duration-150 hover:text-[#153F35]">
              How it works
            </a>
            <Link to="/report-lost" className="transition-colors duration-150 hover:text-[#153F35]">
              Find an item
            </Link>
            <a href="#technology" className="transition-colors duration-150 hover:text-[#153F35]">
              Our technology
            </a>
          </nav>

          <div className="hidden items-center gap-3 md:flex">
            <Link
              to="/auth"
              className="rounded-lg px-3.5 py-2 text-sm font-semibold text-[#17251F] transition-colors duration-150 hover:bg-[#F0F2EB]"
            >
              Sign in
            </Link>
            <Link
              to="/auth"
              className="inline-flex h-10 items-center gap-1.5 rounded-[10px] bg-[#153F35] px-4 text-sm font-semibold text-white transition-colors duration-150 hover:bg-[#0F3028]"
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
        {/* Editorial Studio Hero */}
        <section className="mx-auto max-w-[1280px] px-4 py-10 sm:px-6 lg:px-8 lg:py-16">
          <div className="grid items-center gap-8 lg:grid-cols-12 lg:gap-12">
            <div className="lg:col-span-5">
              <span className="inline-flex items-center gap-2 rounded-full border border-[#DDE2D8] bg-[#F0F2EB] px-3 py-1 text-xs font-semibold text-[#153F35]">
                Campus Recovery Studio
              </span>
              <h1 className="mt-5 font-display text-4xl font-extrabold leading-[1.06] tracking-tight text-[#17251F] sm:text-5xl lg:text-[60px]">
                Lost doesn&apos;t
                <br />
                mean gone.
              </h1>
              <p className="mt-5 max-w-md text-base leading-relaxed text-[#526259] sm:text-lg">
                Find what matters with an intelligent recovery system that connects belongings to their owners.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Link
                  to="/report-lost"
                  className="inline-flex h-12 items-center gap-2 rounded-[10px] bg-[#153F35] px-5 text-sm font-semibold text-white transition-colors duration-150 hover:bg-[#0F3028]"
                >
                  <span>Report a lost item</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <Link
                  to="/report-found"
                  className="inline-flex h-12 items-center rounded-[10px] border border-[#DDE2D8] bg-white px-5 text-sm font-semibold text-[#17251F] transition-colors duration-150 hover:bg-[#F0F2EB]"
                >
                  Report a found item
                </Link>
              </div>

              <div className="mt-5">
                <button
                  type="button"
                  onClick={() => setShowDemo((v) => !v)}
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#153F35] underline decoration-[#D5EBAC] decoration-2 underline-offset-4 transition-colors duration-150 hover:text-[#0F3028]"
                >
                  {showDemo ? 'Hide interactive demo' : 'Explore an interactive demo'}
                </button>
              </div>
            </div>

            {/* Studio Still-Life + Anchored Legible Evidence Preview */}
            <div className="lg:col-span-7">
              <div className="relative overflow-hidden rounded-2xl border border-[#DDE2D8] bg-[#F0F2EB] shadow-[0_24px_60px_-18px_rgba(21,63,53,0.16)]">
                <img
                  src="/hero-studio.webp"
                  alt="Canvas backpack, matte black wireless headphones, sage clothbound notebook, and brass keys with a forest-green leather tag arranged on warm travertine stone"
                  width={1200}
                  height={900}
                  fetchPriority="high"
                  className="aspect-[4/3] w-full object-cover"
                />

                {/* Layered Evidence Card positioned in the clean left negative space on desktop, stacked below on mobile */}
                <div className="border-t border-[#DDE2D8] bg-white/95 p-4 backdrop-blur-sm lg:absolute lg:bottom-5 lg:left-5 lg:w-[300px] lg:rounded-xl lg:border lg:shadow-[0_12px_32px_-8px_rgba(23,37,31,0.18)]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center rounded-full bg-[#D5EBAC] px-2.5 py-0.5 text-[11px] font-semibold text-[#153F35]">
                      Synthetic Demo
                    </span>
                    <span className="font-mono text-[11px] tabular-nums text-[#526259]">
                      #RCL-DEMO-01
                    </span>
                  </div>

                  <div className="mt-2.5 flex items-baseline justify-between gap-3">
                    <div className="min-w-0">
                      <div className="truncate text-sm font-bold text-[#17251F]">
                        Sony WH-1000XM5
                      </div>
                      <div className="truncate text-xs text-[#526259]">
                        Central Library • Matte Black
                      </div>
                    </div>
                    <div className="shrink-0 text-right">
                      <div className="font-display text-2xl font-extrabold tabular-nums text-[#153F35]">
                        {demoMatch ? `${demoMatch.breakdown.overallScore}%` : '63%'}
                      </div>
                    </div>
                  </div>

                  <div className="mt-2.5 border-t border-[#DDE2D8] pt-2.5 text-[11px] text-[#526259]">
                    <div className="font-medium text-[#17251F]">
                      Match score — not proof of ownership
                    </div>
                    <div className="mt-1 flex items-center gap-1.5 font-semibold text-[#236344]">
                      <Lock className="h-3 w-3 shrink-0" aria-hidden="true" />
                      <span>Private markings verified before handover</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Expandable Interactive Demo Details */}
        {showDemo && demo && (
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
                    Full Investigation Walkthrough
                  </h2>
                </div>
                <Link
                  to="/auth"
                  className="rounded-lg bg-[#153F35] px-4 py-2 text-xs font-semibold text-white transition-colors duration-150 hover:bg-[#0F3028]"
                >
                  Open live workspace
                </Link>
              </div>

              <div className="mt-5 grid gap-4 md:grid-cols-3">
                {demo.reports.slice(0, 2).map((r) => (
                  <div key={r.id} className="rounded-xl border border-[#DDE2D8] bg-[#F7F7F2] p-4">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold uppercase tracking-wide text-[#153F35]">
                        {r.type} report
                      </span>
                      <StatusBadge status={r.status} />
                    </div>
                    <h3 className="mt-2 text-sm font-bold text-[#17251F]">{r.itemName}</h3>
                    <p className="mt-1 text-xs text-[#526259]">{r.description}</p>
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
        )}

        {/* How It Works */}
        <section id="how-it-works" className="border-t border-[#DDE2D8] bg-white py-16">
          <div className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl">
              <h2 className="font-display text-3xl font-bold tracking-tight text-[#17251F] sm:text-4xl">
                How recovery works
              </h2>
              <p className="mt-2 text-sm text-[#526259] sm:text-base">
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
                  <p className="mt-2 text-sm leading-relaxed text-[#526259]">{step.body}</p>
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
            <p className="mt-2 text-sm text-[#526259] sm:text-base">
              Built on Google Gemini multimodal perception, Cloud Firestore, and transactional custody controls.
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
                className="rounded-xl border border-[#DDE2D8] bg-white p-5 transition-colors duration-150 hover:border-[#153F35]/40"
              >
                <div className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-[#F0F2EB] text-[#153F35]">
                  <item.icon className="h-[18px] w-[18px]" aria-hidden="true" />
                </div>
                <h3 className="mt-3 text-base font-bold text-[#17251F]">{item.name}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-[#526259]">{item.desc}</p>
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
                  <p className="mt-1 text-xs leading-relaxed text-[#526259]">{t.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-[#DDE2D8] bg-[#F7F7F2] py-8">
        <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-4 px-4 text-xs text-[#526259] sm:px-6 lg:px-8">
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
