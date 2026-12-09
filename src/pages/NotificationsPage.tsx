import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, Check, CheckCheck } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { EmptyState, ErrorAlert, LoadingState, PageHeader } from '../components/PageState';
import type { NotificationRecord } from '../../shared/types';

export function NotificationsPage() {
  const [items, setItems] = useState<NotificationRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiFetch<NotificationRecord[]>('/api/notifications')
      .then(setItems)
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load notifications'))
      .finally(() => setLoading(false));
  }, []);

  const unreadCount = items.filter((n) => !n.read).length;

  async function markRead(id: string) {
    try {
      const updated = await apiFetch<NotificationRecord>(`/api/notifications/${id}/read`, {
        method: 'POST',
      });
      setItems((prev) => prev.map((n) => (n.id === id ? updated : n)));
    } catch {
      // ignore transient error
    }
  }

  async function markAllRead() {
    try {
      await apiFetch<{ updatedCount: number }>('/api/notifications/read-all', {
        method: 'POST',
      });
      setItems((prev) => prev.map((n) => ({ ...n, read: true })));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not mark notifications read');
    }
  }

  if (loading) {
    return <LoadingState message="Loading notifications..." />;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Notifications"
        subtitle="Chronological investigation inbox dispatched by the Notification Agent."
        actions={
          unreadCount > 0 ? (
            <button
              type="button"
              onClick={markAllRead}
              className="inline-flex h-10 items-center gap-1.5 rounded-[10px] border border-[#DDE2D8] bg-white px-3.5 text-xs font-semibold text-[#153F35] hover:bg-[#F0F2EB]"
            >
              <CheckCheck className="h-4 w-4" aria-hidden="true" />
              Mark all read ({unreadCount})
            </button>
          ) : undefined
        }
      />

      <ErrorAlert message={error} />

      {items.length === 0 ? (
        <EmptyState
          title="You're all caught up."
          description="New matches, verification requests, and recovery updates will appear here."
        />
      ) : (
        <div className="space-y-3">
          {items.map((n) => (
            <div
              key={n.id}
              className={`flex flex-wrap items-center justify-between gap-4 rounded-2xl border p-4 ${
                n.read ? 'border-[#DDE2D8] bg-white' : 'border-[#BDD88E] bg-[#F0F2EB]'
              }`}
            >
              <div className="flex items-start gap-3">
                <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#153F35] text-[#D5EBAC]">
                  <Bell className="h-4 w-4" aria-hidden="true" />
                </div>
                <div>
                  <h2 className="text-sm font-bold text-[#17251F]">{n.title}</h2>
                  <p className="mt-0.5 text-xs text-[#526259]">{n.message}</p>
                  <div className="mt-2 flex flex-wrap items-center gap-3 text-xs">
                    <Link to={n.deepLink} className="font-semibold text-[#153F35] hover:underline">
                      Open investigation →
                    </Link>
                    <span className="tabular-nums text-[#526259]">
                      {new Date(n.createdAt).toLocaleString()}
                    </span>
                  </div>
                </div>
              </div>
              {!n.read && (
                <button
                  type="button"
                  onClick={() => markRead(n.id)}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#DDE2D8] bg-white px-3 text-xs font-semibold text-[#17251F] hover:bg-[#F7F7F2]"
                >
                  <Check className="h-3.5 w-3.5 text-[#153F35]" aria-hidden="true" />
                  Mark read
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
