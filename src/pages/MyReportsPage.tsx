import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Eye, Plus } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { AuthorizedImage } from '../components/AuthorizedImage';
import { StatusBadge } from '../components/StatusBadge';
import type { Report } from '../../shared/types';

export function MyReportsPage() {
  const [reports, setReports] = useState<Report[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiFetch<Report[]>('/api/reports?mine=true')
      .then(setReports)
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load reports'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return <div className="py-12 text-center text-sm text-[#617168]">Loading your reports...</div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#17251F] sm:text-3xl">My reports</h1>
          <p className="mt-1 text-sm text-[#617168]">
            Track your lost and found submissions along with AI Item Fingerprints.
          </p>
        </div>
        <Link
          to="/report-lost"
          className="inline-flex h-11 items-center gap-2 rounded-[10px] bg-[#153F35] px-4 text-sm font-semibold text-white hover:bg-[#0F3028]"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          New report
        </Link>
      </div>

      {error && (
        <div role="alert" className="rounded-xl border border-[#F3C5C0] bg-[#FCE8E6] p-4 text-sm text-[#A83232]">
          {error}
        </div>
      )}

      {reports.length === 0 ? (
        <div className="rounded-2xl border border-[#DDE2D8] bg-white p-10 text-center text-sm text-[#617168]">
          You have not submitted any reports yet.
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {reports.map((r) => (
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
              <p className="mt-1 text-xs leading-relaxed text-[#617168]">{r.description}</p>
              <div className="mt-3 text-xs text-[#617168]">
                Location: <span className="font-medium text-[#17251F]">{r.campusLocation}</span> • Color:{' '}
                <span className="font-medium text-[#17251F]">{r.color}</span>
              </div>

              {r.perception && (
                <div className="mt-4 rounded-xl border border-[#DDE2D8] bg-[#F7F7F2] p-3">
                  <div className="flex items-center justify-between text-xs font-semibold text-[#153F35]">
                    <span className="inline-flex items-center gap-1.5">
                      <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                      AI Item Fingerprint ({r.perception.modelUsed})
                    </span>
                    <span className="tabular-nums">
                      {Math.round(r.perception.confidence * 100)}%
                    </span>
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
                      <span className="rounded-md border border-[#DDE2D8] bg-white px-2 py-0.5 text-[11px] text-[#617168]">
                        Material: {r.perception.material}
                      </span>
                    )}
                  </div>
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
