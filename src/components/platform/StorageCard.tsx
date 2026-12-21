import { PanelSkeleton } from '@/components/app/PageSkeleton';
import { useEffect, useState } from 'react';
import { createDocumentsApi, type ApiStorage } from '@/lib/api/foresiteApi';
import { liveClient } from '@/lib/services/liveClient';
import { isCompanyAdmin, ORGANISATION_CHANGE_EVENT, readLiveSession } from '@/lib/services/liveAuth';
import { StorageSummary } from './DocumentParts';

/** Document storage used by the organisation. Owners and Administrators only; nobody else asks the server for it. */
export function StorageCard() {
  const [admin, setAdmin] = useState(false);
  const [storage, setStorage] = useState<ApiStorage | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    const load = () => {
      const allowed = isCompanyAdmin(readLiveSession());
      setAdmin(allowed);
      if (!allowed) return;
      createDocumentsApi(liveClient()).storage().then(reply => { setStorage(reply); setError(null); }, cause => setError(cause instanceof Error ? cause.message : 'Storage could not be loaded.'));
    };
    load();
    window.addEventListener(ORGANISATION_CHANGE_EVENT, load);
    return () => window.removeEventListener(ORGANISATION_CHANGE_EVENT, load);
  }, []);
  if (!admin) return null;
  return <section aria-label="Storage" className="space-y-3 rounded-lg border border-border bg-card p-4">
    <h3 className="font-semibold">Storage</h3>
    {error ? <p role="alert" className="text-sm text-muted-foreground">{error}</p> : storage ? <StorageSummary storage={storage} /> : <PanelSkeleton lines={3} label="Loading storage" />}
  </section>;
}
