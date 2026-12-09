import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, Check } from 'lucide-react';
import { apiFetch } from '../lib/api';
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

  async function markRead(id: string) {
    try {
      const updated = await apiFetch<NotificationRecord>(`/api/notifications/${id}/read`, {
        method: 'POST',
      });
      setItems((prev) => prev.map((n) => (n.id === id ? updated : n)));
    } catch {
      // ignore
    }
  }

  if (loading) {
    return <div className="py-12 text-center text-sm text-[#617168]">Loading notifications...</div>;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#17251F] sm:text-3xl">Notifications</h1>
        <p className="mt-1 text-sm text-[#617168]">
          Chronological investigation inbox dispatched by the Notification Agent.
        </p>
      </div>

      {error && (
        <div role="alert" className="rounded-xl border border-[#F3C5C0] bg-[#FCE8E6] p-4 text-sm text-[#A83232]">
          {error}
        </div>
      )}

      {items.length === 0 ? (
        <div className="rounded-2xl border border-[#DDE2D8] bg-white p-10 text-center">
          <p className="font-display text-base font-bold text-[#17251F]">You&apos;re all caught up.</p>
          <p className="mt-1 text-xs text-[#617168]">
            New matches, verification requests, and recovery updates will appear here.
          </p>
        </div>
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
                  <p className="mt-0.5 text-xs text-[#617168]">{n.message}</p>
                  <div className="mt-2 flex flex-wrap items-center gap-3 text-xs">
                    <Link to={n.deepLink} className="font-semibold text-[#153F35] hover:underline">
                      Open investigation →
                    </Link>
                    <span className="tabular-nums text-[#617168]">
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
