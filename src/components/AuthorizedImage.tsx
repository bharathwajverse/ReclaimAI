import { useEffect, useState } from 'react';
import { getAuthToken } from '../lib/api';

export function AuthorizedImage({
  reportId,
  alt,
  className = '',
}: {
  reportId: string;
  alt: string;
  className?: string;
}) {
  const [src, setSrc] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    let objectUrl: string | null = null;

    (async () => {
      try {
        const token = await getAuthToken();
        const headers: Record<string, string> = {};
        if (token) headers.Authorization = `Bearer ${token}`;
        const res = await fetch(`/api/reports/${reportId}/image`, { headers });
        if (!res.ok) throw new Error('Image unavailable');
        const blob = await res.blob();
        objectUrl = URL.createObjectURL(blob);
        if (active) setSrc(objectUrl);
      } catch {
        if (active) setFailed(true);
      }
    })();

    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [reportId]);

  if (failed || !src) return null;

  return <img src={src} alt={alt} className={className} loading="lazy" />;
}
