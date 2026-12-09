import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Eye, Plus, Search } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { AuthorizedImage } from '../components/AuthorizedImage';
import { EmptyState, ErrorAlert, LoadingState, PageHeader } from '../components/PageState';
import { StatusBadge } from '../components/StatusBadge';
import type { MatchRecord, Report } from '../../shared/types';

export function MyReportsPage() {
  const [reports, setReports] = useState<Report[]>([]);
  const [typeFilter, setTypeFilter] = useState<'all' | 'lost' | 'found'>('all');
  const [query, setQuery] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editLocation, setEditLocation] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [statusNote, setStatusNote] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiFetch<Report[]>('/api/reports?mine=true')
      .then(setReports)
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load reports'))
      .finally(() => setLoading(false));
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return reports.filter((r) => {
      if (typeFilter !== 'all' && r.type !== typeFilter) return false;
      if (!q) return true;
      return (
        r.itemName.toLowerCase().includes(q) ||
        r.campusLocation.toLowerCase().includes(q) ||
        r.description.toLowerCase().includes(q) ||
        r.category.toLowerCase().includes(q)
      );
    });
  }, [reports, typeFilter, query]);

  async function handleWithdraw(reportId: string) {
    setBusyId(reportId);
    setError(null);
    setStatusNote(null);
    try {
      const closed = await apiFetch<Report>(`/api/reports/${reportId}`, { method: 'DELETE' });
      setReports((prev) => prev.map((r) => (r.id === reportId ? closed : r)));
      setStatusNote('Report withdrawn cleanly.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not withdraw report.');
    } finally {
      setBusyId(null);
    }
  }

  async function handleSaveEdit(reportId: string) {
    setBusyId(reportId);
    setError(null);
    setStatusNote(null);
    try {
      const res = await apiFetch<{ report: Report; matches: MatchRecord[] }>(
        `/api/reports/${reportId}`,
        {
          method: 'PATCH',
          body: JSON.stringify({
            campusLocation: editLocation,
            description: editDescription,
          }),
        }
      );
      setReports((prev) => prev.map((r) => (r.id === reportId ? res.report : r)));
      setEditingId(null);
      setStatusNote(
        `Report updated and re-evaluated (${res.matches.length} candidate match(es) checked).`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update report.');
    } finally {
      setBusyId(null);
    }
  }

  if (loading) {
    return <LoadingState message="Loading your reports..." />;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="My reports"
        subtitle="Track your lost and found submissions along with AI Item Fingerprints."
        actions={
          <Link
            to="/report-lost"
            className="inline-flex h-11 items-center gap-2 rounded-[10px] bg-[#153F35] px-4 text-sm font-semibold text-white hover:bg-[#0F3028]"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            New report
          </Link>
        }
      />

      <ErrorAlert message={error} />

      {statusNote && (
        <div
          role="status"
          aria-live="polite"
          className="rounded-xl border border-[#C5DEC1] bg-[#E5F0E3] px-4 py-3 text-xs font-semibold text-[#236344]"
        >
          {statusNote}
        </div>
      )}

      {/* Search and filter toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-[10px] border border-[#DDE2D8] bg-[#F0F2EB] p-1">
          {(['all', 'lost', 'found'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setTypeFilter(tab)}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold capitalize transition-colors ${
                typeFilter === tab ? 'bg-white text-[#153F35]' : 'text-[#526259] hover:text-[#17251F]'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>

        <div className="relative min-w-[220px] flex-1 sm:max-w-xs">
          <label htmlFor="report-search" className="sr-only">
            Search your reports
          </label>
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#526259]"
            aria-hidden="true"
          />
          <input
            id="report-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter by item or location..."
            className="h-10 w-full rounded-[8px] border border-[#DDE2D8] bg-white pl-9 pr-3 text-xs text-[#17251F]"
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="No matching reports"
          description={
            reports.length === 0
              ? 'You have not submitted any lost or found reports yet.'
              : 'Adjust your search filter or create a new report.'
          }
          action={
            <Link
              to="/report-lost"
              className="inline-flex h-10 items-center rounded-[10px] bg-[#153F35] px-4 text-xs font-semibold text-white hover:bg-[#0F3028]"
            >
              Submit a report
            </Link>
          }
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {filtered.map((r) => {
            const canModify = r.status !== 'recovered' && r.status !== 'closed';
            const isEditing = editingId === r.id;

            return (
              <article key={r.id} className="rounded-2xl border border-[#DDE2D8] bg-white p-5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold uppercase tracking-wide text-[#153F35]">
                    {r.type} • {r.category}
                  </span>
                  <StatusBadge status={r.status} />
                </div>
                <h2 className="mt-2 font-display text-base font-bold text-[#17251F]">{r.itemName}</h2>
                {r.hasImage && (
                  <AuthorizedImage
                    reportId={r.id}
                    alt={`Uploaded photo of ${r.itemName}`}
                    className="mt-2 h-40 w-full rounded-xl border border-[#DDE2D8] bg-[#F7F7F2] object-cover"
                  />
                )}

                {isEditing ? (
                  <div className="mt-3 space-y-3 rounded-xl border border-[#DDE2D8] bg-[#F7F7F2] p-3">
                    <div>
                      <label htmlFor={`loc_${r.id}`} className="block text-[11px] font-semibold text-[#17251F]">
                        Location
                      </label>
                      <input
                        id={`loc_${r.id}`}
                        type="text"
                        value={editLocation}
                        onChange={(e) => setEditLocation(e.target.value)}
                        className="mt-1 h-9 w-full rounded-lg border border-[#DDE2D8] bg-white px-2.5 text-xs"
                      />
                    </div>
                    <div>
                      <label htmlFor={`desc_${r.id}`} className="block text-[11px] font-semibold text-[#17251F]">
                        Description
                      </label>
                      <textarea
                        id={`desc_${r.id}`}
                        rows={2}
                        value={editDescription}
                        onChange={(e) => setEditDescription(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-[#DDE2D8] bg-white px-2.5 py-1.5 text-xs"
                      />
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        disabled={busyId === r.id}
                        onClick={() => handleSaveEdit(r.id)}
                        className="h-8 rounded-lg bg-[#153F35] px-3 text-xs font-semibold text-white hover:bg-[#0F3028] disabled:opacity-60"
                      >
                        Save &amp; re-match
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="h-8 rounded-lg border border-[#DDE2D8] bg-white px-3 text-xs font-semibold text-[#526259]"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <p className="mt-1 text-xs leading-relaxed text-[#526259]">{r.description}</p>
                    <div className="mt-3 text-xs text-[#526259]">
                      Location: <span className="font-medium text-[#17251F]">{r.campusLocation}</span> • Color:{' '}
                      <span className="font-medium text-[#17251F]">{r.color}</span>
                    </div>
                  </>
                )}

                {r.perception && (
                  <div className="mt-4 rounded-xl border border-[#DDE2D8] bg-[#F7F7F2] p-3">
                    <div className="flex items-center justify-between text-xs font-semibold text-[#153F35]">
                      <span className="inline-flex items-center gap-1.5">
                        <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                        AI Item Fingerprint ({r.perception.modelUsed})
                      </span>
                      <span className="tabular-nums">{Math.round(r.perception.confidence * 100)}%</span>
                    </div>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {r.perception.distinctiveCharacteristics.map((trait) => (
                        <span
                          key={trait}
                          className="rounded-md border border-[#DDE2D8] bg-white px-2 py-0.5 text-[11px] text-[#17251F]"
                        >
                          {trait}
                        </span>
                      ))}
                      {r.perception.material && (
                        <span className="rounded-md border border-[#DDE2D8] bg-white px-2 py-0.5 text-[11px] text-[#526259]">
                          Material: {r.perception.material}
                        </span>
                      )}
                    </div>
                  </div>
                )}

                {canModify && !isEditing && (
                  <div className="mt-4 flex flex-wrap justify-end gap-2 border-t border-[#DDE2D8] pt-3">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingId(r.id);
                        setEditLocation(r.campusLocation);
                        setEditDescription(r.description);
                      }}
                      className="h-8 rounded-lg border border-[#DDE2D8] bg-white px-3 text-xs font-semibold text-[#17251F] hover:bg-[#F0F2EB]"
                    >
                      Edit details
                    </button>
                    <button
                      type="button"
                      disabled={busyId === r.id}
                      onClick={() => handleWithdraw(r.id)}
                      className="h-8 rounded-lg border border-[#F3C5C0] bg-[#FCE8E6] px-3 text-xs font-semibold text-[#A83232] disabled:opacity-60"
                    >
                      Withdraw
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
