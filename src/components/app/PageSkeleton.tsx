import { Skeleton } from "@/components/ui/skeleton";

/** Placeholder frame shown inside the app shell while a tab's code or data arrives. */
export function PageSkeleton() {
  return (
    <div data-testid="page-skeleton" aria-busy="true" aria-label="Loading" className="space-y-6">
      <div className="space-y-2"><Skeleton className="h-7 w-56" /><Skeleton className="h-4 w-80 max-w-full" /></div>
      <div className="grid grid-cols-2 gap-3 md:gap-4 xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="rounded-2xl border border-border/60 bg-card/60 p-4"><Skeleton className="h-3 w-1/2" /><Skeleton className="mt-3 h-6 w-2/3" /></div>
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-3 rounded-2xl border border-border/60 bg-card/60 p-4 lg:col-span-2">{Array.from({ length: 5 }, (_, i) => <Skeleton key={i} className="h-10 w-full" />)}</div>
        <div className="space-y-3 rounded-2xl border border-border/60 bg-card/60 p-4"><Skeleton className="h-32 w-full" /><Skeleton className="h-4 w-2/3" /></div>
      </div>
    </div>
  );
}

/** Rows shaped like a list of records, so the list does not jump when the real rows arrive. */
export function ListSkeleton({ rows = 4, label = "Loading" }: { rows?: number; label?: string }) {
  return <div role="status" aria-busy="true" aria-label={label} className="divide-y divide-border">{Array.from({ length: rows }, (_, i) => (
    <div key={i} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 px-4 py-3.5"><Skeleton className="h-9 w-9 rounded-lg" /><span className="space-y-2"><Skeleton className="h-4 w-2/3" /><Skeleton className="h-3 w-2/5" /></span><Skeleton className="h-8 w-20 rounded-md" /></div>
  ))}</div>;
}
/** Cards shaped like the record cards on Projects and Tasks. */
export function CardGridSkeleton({ cards = 3, label = "Loading", className = "grid gap-4 md:grid-cols-2 xl:grid-cols-3" }: { cards?: number; label?: string; className?: string }) {
  return <div role="status" aria-busy="true" aria-label={label} className={className}>{Array.from({ length: cards }, (_, i) => (
    <div key={i} className="rounded-xl border border-border/60 bg-card/60 p-4 sm:p-5"><div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3"><Skeleton className="h-10 w-10 rounded-full" /><span className="space-y-2"><Skeleton className="h-4 w-3/4" /><Skeleton className="h-3 w-1/2" /></span><Skeleton className="h-6 w-16 rounded-full" /></div><Skeleton className="mt-6 h-1.5 w-full" /><Skeleton className="mt-5 h-4 w-24" /></div>
  ))}</div>;
}
/** A block of lines the height of a settings or summary panel. */
export function PanelSkeleton({ lines = 4, label = "Loading" }: { lines?: number; label?: string }) {
  return <div role="status" aria-busy="true" aria-label={label} className="space-y-3">{Array.from({ length: lines }, (_, i) => <Skeleton key={i} className={`h-4 ${["w-2/3", "w-1/2", "w-3/5", "w-2/5"][i % 4]}`} />)}<Skeleton className="h-10 w-40 rounded-md" /></div>;
}
