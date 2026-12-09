import crypto from 'node:crypto';
import type { AgentLogRecord, AgentLogStatus, AgentName } from '../../shared/types.js';
import { getStore } from '../services/store.js';

export async function recordAgentEvent(params: {
  agentName: AgentName;
  trigger: string;
  entityId: string;
  status: AgentLogStatus;
  resultSummary: string;
  error?: string | null;
  durationMs: number;
  isDemo?: boolean;
}) {
  const log: AgentLogRecord = {
    id: `alog_${crypto.randomUUID().slice(0, 12)}`,
    agentName: params.agentName,
    trigger: params.trigger,
    entityId: params.entityId,
    status: params.status,
    resultSummary: params.resultSummary,
    error: params.error ? params.error.slice(0, 240) : null,
    durationMs: Math.max(0, Math.round(params.durationMs)),
    isDemo: Boolean(params.isDemo),
    createdAt: new Date().toISOString(),
  };
  await getStore().addAgentLog(log);
  return log;
}
