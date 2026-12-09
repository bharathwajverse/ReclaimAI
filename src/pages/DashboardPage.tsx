import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  ArrowRight,
  Bell,
  FolderSearch,
  PackageCheck,
  Plus,
  Sparkles,
} from 'lucide-react';
import { apiFetch } from '../lib/api';
import { StatusBadge } from '../components/StatusBadge';
import type { AgentLogRecord, DashboardStats, MatchRecord, Report } from '../../shared/types';

interface DashboardData {
  stats: DashboardStats;
  recentReports: Report[];
  recentMatches: MatchRecord[];
  unreadNotifications: number;
  recentAgentLogs: AgentLogRecord[];
}

export function DashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiFetch<DashboardData>('/api/dashboard')
      .then(setData)
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load workspace'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return <div className="py-12 text-center text-sm text-[#617168]">Loading your recovery workspace...</div>;
  }

  if (error || !data) {
    return (
      <div role="alert" className="rounded-xl border border-[#F3C5C0] bg-[#FCE8E6] p-4 text-sm text-[#A83232]">
        {error || 'Unable to load workspace.'}
      </div>
    );
  }

  const summaryItems = [
    { label: 'Active reports', value: data.stats.totalReports, icon: FolderSearch },
    { label: 'Potential matches', value: data.stats.activeMatches, icon: Sparkles },
    { label: 'Recovered items', value: data.stats.recoveredItems, icon: PackageCheck },
  ];

  const attentionMatches = data.recentMatches.filter(
    (m) => m.status === 'candidate' || m.status === 'verifying' || m.status === 'approved'
  );

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#17251F] sm:text-3xl">
            Your recovery workspace
          </h1>
          <p className="mt-1 text-sm text-[#617168]">
            Track your belongings and take the next step toward recovery.
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <Link
            to="/report-lost"
            className="inline-flex h-11 items-center gap-2 rounded-[10px] bg-[#153F35] px-4 text-sm font-semibold text-white hover:bg-[#0F3028]"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Report lost item
          </Link>
          <Link
            to="/report-found"
            className="inline-flex h-11 items-center rounded-[10px] border border-[#DDE2D8] bg-white px-4 text-sm font-semibold text-[#17251F] hover:bg-[#F0F2EB]"
          >
            I found something
          </Link>
        </div>
      </div>

      {/* Top-level Summary */}
      <div className="grid gap-4 sm:grid-cols-3">
        {summaryItems.map((item) => (
          <div key={item.label} className="rounded-xl border border-[#DDE2D8] bg-white p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#617168]">{item.label}</span>
              <item.icon className="h-[18px] w-[18px] text-[#153F35]" aria-hidden="true" />
            </div>
            <div className="mt-2 font-display text-3xl font-extrabold tabular-nums text-[#17251F]">
              {item.value}
            </div>
          </div>
        ))}
      </div>

      {/* Needs Your Attention */}
      <section className="rounded-2xl border border-[#DDE2D8] bg-white p-6">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-display text-lg font-bold text-[#17251F]">Needs your attention</h2>
          {data.unreadNotifications > 0 && (
            <Link
              to="/notifications"
              className="inline-flex items-center gap-1.5 rounded-full bg-[#D5EBAC] px-3 py-1 text-xs font-semibold text-[#153F35]"
            >
              <Bell className="h-3.5 w-3.5" aria-hidden="true" />
              {data.unreadNotifications} unread alert(s)
            </Link>
          )}
        </div>

        {attentionMatches.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[#DDE2D8] bg-[#F7F7F2] p-8 text-center">
            <p className="text-sm font-medium text-[#17251F]">No items awaiting immediate action</p>
            <p className="mt-1 text-xs text-[#617168]">
              Submit a lost or found report to run autonomous matching across campus submissions.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {attentionMatches.map((m) => (
              <div
                key={m.id}
                className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#DDE2D8] bg-[#F7F7F2] p-4"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="font-mono text-xs font-semibold tabular-nums text-[#617168]">
                      {m.id}
                    </span>
                    <StatusBadge status={m.status} />
                  </div>
                  <p className="text-sm font-bold text-[#17251F]">
                    Potential match ({m.breakdown.overallScore}% similarity score)
                  </p>
                  <p className="text-xs text-[#617168]">{m.breakdown.explanation}</p>
                </div>
                <Link
                  to={m.status === 'candidate' ? '/matches' : m.status === 'approved' ? '/recovery' : '/verification'}
                  className="inline-flex h-10 items-center gap-1.5 rounded-[10px] bg-[#153F35] px-4 text-xs font-semibold text-white hover:bg-[#0F3028]"
                >
                  <span>
                    {m.status === 'candidate'
                      ? 'Review match'
                      : m.status === 'approved'
                        ? 'Coordinate pickup'
                        : 'Continue verification'}
                  </span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>
            ))}
          </div>
        )}
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Recent Reports */}
        <section className="rounded-2xl border border-[#DDE2D8] bg-white p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-display text-base font-bold text-[#17251F]">Recent reports</h2>
            <Link to="/my-reports" className="text-xs font-semibold text-[#153F35] hover:underline">
              View all
            </Link>
          </div>
          {data.recentReports.length === 0 ? (
            <p className="py-6 text-center text-xs text-[#617168]">No reports submitted yet.</p>
          ) : (
            <div className="space-y-2.5">
              {data.recentReports.slice(0, 4).map((r) => (
                <div
                  key={r.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-[#DDE2D8] bg-[#F7F7F2] px-3.5 py-2.5"
                >
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold text-[#17251F]">{r.itemName}</div>
                    <div className="truncate text-xs text-[#617168]">
                      {r.type.toUpperCase()} • {r.campusLocation}
                    </div>
                  </div>
                  <StatusBadge status={r.status} />
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Recent Agent Activity */}
        <section className="rounded-2xl border border-[#DDE2D8] bg-white p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="flex items-center gap-2 font-display text-base font-bold text-[#17251F]">
              <Activity className="h-4 w-4 text-[#153F35]" aria-hidden="true" />
              Recent agent activity
            </h2>
            <Link to="/agents" className="text-xs font-semibold text-[#153F35] hover:underline">
              Full ledger
            </Link>
          </div>
          {data.recentAgentLogs.length === 0 ? (
            <p className="py-6 text-center text-xs text-[#617168]">No agent executions recorded yet.</p>
          ) : (
            <div className="space-y-2.5">
              {data.recentAgentLogs.slice(0, 4).map((log) => (
                <div
                  key={log.id}
                  className="flex items-start justify-between gap-3 rounded-xl border border-[#DDE2D8] bg-[#F7F7F2] px-3.5 py-2.5"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-[#17251F]">{log.agentName}</div>
                    <div className="truncate text-xs text-[#617168]">{log.resultSummary}</div>
                  </div>
                  <StatusBadge status={log.status} />
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
