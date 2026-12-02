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
