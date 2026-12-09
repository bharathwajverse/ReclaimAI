import { useEffect, useState } from 'react';
import { Activity, ArrowRight } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { EmptyState, ErrorAlert, LoadingState, PageHeader } from '../components/PageState';
import { StatusBadge } from '../components/StatusBadge';
import type { AgentLogRecord } from '../../shared/types';

const PIPELINE_AGENTS = [
  { name: 'Perception Agent', role: 'AI Item Fingerprint' },
  { name: 'Matching Agent', role: '40/30/20/10 Fusion' },
  { name: 'Notification Agent', role: 'Deduplicated Alerts' },
  { name: 'Ownership Verification Agent', role: 'Private Challenge' },
  { name: 'Recovery Agent', role: 'Hashed Custody Code' },
];

export function AgentActivityPage() {
  const [logs, setLogs] = useState<AgentLogRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiFetch<AgentLogRecord[]>('/api/agent-logs')
      .then(setLogs)
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load agent logs'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return <LoadingState message="Loading agent activity..." />;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Agent activity center"
        subtitle="Genuine observable outcomes across ReclaimAI's five coordinated agents."
      />

      {/* Connected Pipeline Overview */}
      <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-[#DDE2D8] bg-white p-4">
        {PIPELINE_AGENTS.map((agent, idx) => (
          <div key={agent.name} className="flex items-center gap-2">
            <div className="rounded-xl border border-[#DDE2D8] bg-[#F0F2EB] px-3 py-2">
              <div className="text-xs font-bold text-[#153F35]">{agent.name}</div>
              <div className="text-[11px] text-[#617168]">{agent.role}</div>
            </div>
            {idx < PIPELINE_AGENTS.length - 1 && (
              <ArrowRight className="h-4 w-4 shrink-0 text-[#617168]" aria-hidden="true" />
            )}
          </div>
        ))}
      </div>

      <ErrorAlert message={error} />

      {logs.length === 0 ? (
        <EmptyState
          title="No agent executions recorded yet"
          description="Submit a lost or found report to observe the five-agent investigation pipeline."
        />
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-[#DDE2D8] bg-white">
          <table className="w-full divide-y divide-[#DDE2D8] text-left text-xs">
            <thead className="bg-[#F0F2EB] text-[#526259]">
              <tr>
                <th scope="col" className="px-3 py-3 font-semibold">Agent</th>
                <th scope="col" className="px-3 py-3 font-semibold">Case</th>
                <th scope="col" className="hidden px-3 py-3 font-semibold md:table-cell">Trigger</th>
                <th scope="col" className="px-3 py-3 font-semibold">Outcome</th>
                <th scope="col" className="px-3 py-3 font-semibold">Status</th>
                <th scope="col" className="hidden px-3 py-3 font-semibold sm:table-cell">Duration</th>
                <th scope="col" className="px-3 py-3 font-semibold text-right">Time</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DDE2D8]">
              {logs.map((log) => (
                <tr key={log.id} className="hover:bg-[#F7F7F2]">
                  <td className="whitespace-nowrap px-3 py-3 font-semibold text-[#17251F]">
                    <span className="inline-flex items-center gap-1.5">
                      <Activity className="h-3.5 w-3.5 text-[#153F35]" aria-hidden="true" />
                      {log.agentName}
                    </span>
                  </td>
                  <td className="whitespace-nowrap px-3 py-3 font-mono tabular-nums text-[#526259]">
                    {log.entityId}
                  </td>
                  <td className="hidden whitespace-nowrap px-3 py-3 text-[#526259] md:table-cell">
                    {log.trigger}
                  </td>
                  <td className="px-3 py-3 text-[#17251F]">
                    {log.resultSummary}
                    {log.error && <div className="mt-0.5 text-[#A83232]">Error: {log.error}</div>}
                  </td>
                  <td className="whitespace-nowrap px-3 py-3">
                    <StatusBadge status={log.status} />
                  </td>
                  <td className="hidden whitespace-nowrap px-3 py-3 tabular-nums text-[#526259] sm:table-cell">
                    {log.durationMs} ms
                  </td>
                  <td className="whitespace-nowrap px-3 py-3 text-right tabular-nums text-[#526259]">
                    {new Date(log.createdAt).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
