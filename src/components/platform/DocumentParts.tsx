/** Small display pieces for live document files; kept free of app state so they can be tested on their own. */
import { LockKeyhole } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import type { ApiStorage, ApiUpgrade } from '@/lib/api/foresiteApi';
import { formatStorage, hiddenVersionsLine, storageAllowanceLine } from '@/lib/services/documentFiles';

/** Participant Pro details with the not-yet-available Subscribe button. */
export function UpgradeCard({ upgrade, heading }: { upgrade: ApiUpgrade | null | undefined; heading?: string }) {
  return <div role="note" data-testid="upgrade-card" className="space-y-2 rounded-md border border-azure/30 bg-azure/5 p-3 text-sm">
    {heading && <p className="flex items-center gap-2 font-semibold text-foreground"><LockKeyhole aria-hidden="true" className="h-4 w-4 shrink-0 text-muted-foreground" />{heading}</p>}
    {upgrade?.label && <p className={heading ? 'text-foreground' : 'font-semibold text-foreground'}>{upgrade.label}</p>}
    {upgrade?.description && <p className="text-secondary-foreground">{upgrade.description}</p>}
    {!heading && upgrade?.message && <p className="text-muted-foreground">{upgrade.message}</p>}
    <Button type="button" variant="outline" size="sm" disabled>Subscribe (coming soon)</Button>
  </div>;
}
/** The locked row under the version list; nothing when no versions are hidden. */
export function LockedVersions({ hidden, upgrade }: { hidden: number | null | undefined; upgrade: ApiUpgrade | null | undefined }) {
  if (!hidden || hidden <= 0) return null;
  return <UpgradeCard upgrade={upgrade} heading={hiddenVersionsLine(hidden)} />;
}
export function StorageSummary({ storage }: { storage: ApiStorage }) {
  const percent = storage.percent_used == null ? 0 : Math.max(0, Math.min(100, storage.percent_used));
  return <div className="space-y-3">
    <p className="text-sm"><span className="text-2xl font-semibold text-foreground">{formatStorage(storage.used_bytes)}</span> <span className="text-muted-foreground">{storage.allowance_bytes == null ? 'used' : `used ${storageAllowanceLine(storage)}`}</span></p>
    {storage.allowance_bytes == null ? <p className="text-sm text-muted-foreground">{storageAllowanceLine(storage)}</p> : <Progress value={percent} aria-label="Storage used" />}
  </div>;
}
