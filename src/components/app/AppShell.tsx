import { ApiStatus } from "@/components/app/ApiStatus";
import { whenHydrated } from "@/lib/hydration";
import { highlightRecord, RECORD_CREATED_EVENT, RECORD_VIEW_EVENT, type RecordSignal } from "@/lib/record-highlight";
import { RECORD_HOME } from "@/lib/form-kit";
import { Link, Outlet, useNavigate, useRouterState } from "@tanstack/react-router";
import { Bell, ChevronsUpDown, Menu, Plus, Search, Sparkles, LogOut } from "lucide-react";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";

import {
  GlobalSearch,
  QuickAdd,
  Notifications,
} from "@/components/platform/GlobalControls";
import { usePlatform } from "@/components/platform/PlatformProvider";
import mark from "@/assets/foresite-mark-transparent.png";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
import { BillingBanners } from "@/components/billing/BillingBanners";
import { LiveNotices } from "@/components/billing/LiveNotices";
import { AppIcon } from "./AppIcon";
import { Avatar } from "./primitives";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { APP_NAV, DEMO_USER } from "@/content/app";
import { hasSession, endDemoSession } from "@/lib/session";
import { cn } from "@/lib/utils";
import { previewPortal } from '@/lib/services/permissionsService';
import { WorkflowGuide } from './WorkflowGuide';
import { inPreview } from '@/lib/preview-host';
import { BETA_PREVIEW_KEY } from '@/content/onboarding';
import { TEAM_ACCOUNT_EMAIL } from '@/lib/team-access';
import { startDemoSession } from '@/lib/session';
import { OrganisationSwitcher, useLiveIdentity } from '@/components/access/OrganisationSwitcher';
import { useReviewCount } from '@/components/platform/Compliance';

/** Sidebar always rests as icons and opens as an overlay while the cursor is over a nav item. */
function useSidebarMode() {
  const [hover, setHover] = useState(false);
  const dismissed = useRef(false);

  const enter = useCallback(() => {
    if (dismissed.current) return;
    setHover(true);
  }, []);

  const leave = useCallback(() => {
    dismissed.current = false;
    setHover(false);
  }, []);

  /** Selecting a page shuts the open sidebar and keeps it shut until the cursor leaves and returns. */
  const dismiss = useCallback(() => {
    dismissed.current = true;
    setHover(false);
  }, []);

  return { collapsible: true, compact: !hover, pinned: false, enter, leave, dismiss };
}

function NavList({ onNavigate, compact = false }: { onNavigate?: (() => void) | undefined; compact?: boolean }) {
  const { role } = usePlatform();
  const live = useLiveIdentity() !== null;
  const toReview = useReviewCount();
  // Live mode shows real counts only: the sample badges are hidden and Compliance shows documents waiting for review.
  const badgeOf = (item: (typeof APP_NAV)[number]) => (item.to === '/app/compliance' ? (toReview > 0 ? String(toReview) : undefined) : live ? undefined : item.badge);
  return (
    <nav className="flex flex-col gap-0.5 px-2" aria-label="Application">
      {APP_NAV.filter((item) => !previewPortal(role) || item.to === previewPortal(role)).map(
        (item) => (
          <Link
            key={item.to}
            to={item.to}
            activeOptions={{ exact: item.to === "/app" }}
            onClick={onNavigate}
            title={compact ? item.label : undefined}
            className="group grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-xl px-2 py-1.5 text-sm font-medium text-sidebar-foreground/70 transition-colors hover:bg-sidebar-accent hover:text-sidebar-foreground"
            activeProps={{ className: "nav-active text-sidebar-foreground" }}
          >
            <span className="icon-patch isolate grid h-8 w-8 shrink-0 place-items-center rounded-lg">
              <AppIcon name={item.icon} className="h-[1.05rem] w-[1.05rem]" />
            </span>
            <span className={cn("truncate", compact && "sr-only")}>{item.label}</span>
            {badgeOf(item) && !compact && (
              <span
                className={cn(
                  "shrink-0 rounded-full px-1.5 py-0.5 text-[0.625rem] font-semibold",
                  item.label === "Defects"
                    ? "bg-destructive/20 text-destructive"
                    : "bg-azure/20 text-azure",
                )}
              >
                {badgeOf(item)}
              </span>
            )}
          </Link>
        ),
      )}
    </nav>
  );
}

function SidebarBody({ onNavigate, compact = false }: { onNavigate?: (() => void) | undefined; compact?: boolean }) {
  return (
    <div className="glass-sidebar flex h-full flex-col text-sidebar-foreground">
      <div className="flex h-16 items-center gap-2.5 px-3">
        <span className="icon-patch grid h-10 w-10 shrink-0 place-items-center rounded-xl">
          <img src={mark} alt="" width={28} height={28} className="h-7 w-7 rounded-md" />
        </span>
        <span className={cn("truncate text-[0.9375rem] font-semibold tracking-tight", compact && "sr-only")}>Foresite OS</span>
      </div>
      <div className="flex-1 overflow-y-auto overflow-x-hidden pb-4">
        <NavList onNavigate={onNavigate} compact={compact} />
      </div>
      <UserCard compact={compact} />
    </div>
  );
}

function UserCard({ compact = false }: { compact?: boolean }) {
  const { role } = usePlatform();
  const signedIn = useLiveIdentity();
  const identity = signedIn ? signedIn :
    role === "Client"
      ? {
          name: "Sarah Mitchell",
          initials: "SM",
          company: "Smith Residence",
          email: "sarah@example.com",
        }
      : DEMO_USER;
  const navigate = useNavigate();

  function signOut() {
    if (typeof window !== "undefined") endDemoSession();
    navigate({ to: "/login", replace: true });
  }

  return (
    <div className="border-t border-sidebar-border p-3">
      <DropdownMenu>
        <DropdownMenuTrigger className="grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2.5 rounded-lg px-2 py-2 text-left transition-colors hover:bg-sidebar-accent">
          <Avatar
            initials={identity.initials}
            className="bg-sidebar-primary/25 text-sidebar-foreground"
          />
          <span className={cn("min-w-0", compact && "sr-only")}>
            <span className="block truncate text-sm font-medium">{identity.name}</span>
            <span className="block truncate text-xs text-sidebar-foreground/60">
              {identity.company}
            </span>
          </span>
          {!compact && <ChevronsUpDown className="h-4 w-4 shrink-0 text-sidebar-foreground/50" />}
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-56">
          <DropdownMenuLabel className="text-xs font-normal text-muted-foreground">
            {identity.email}
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuItem asChild>
            <Link to="/app/settings">Settings</Link>
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={signOut}>
            <LogOut className="mr-2 h-4 w-4" /> Sign out
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}

/** Briefly counts headline figures up from zero when a page opens; text-only, so records are untouched. */
function useCountUp(pathname: string) {
  const firstPage = useRef(pathname);
  const moved = useRef(false);
  useEffect(() => {
    // The page the server drew is left alone: rewriting its figures while React is still taking over
    // made React throw the section away and redraw it, which showed as a jump on load.
    if (pathname !== firstPage.current) moved.current = true;
    if (!moved.current) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let frame = 0;
    let observer: MutationObserver | undefined;
    let cancelWait = () => {};
    const find = () => Array.from(document.querySelectorAll<HTMLElement>("main .text-2xl, main .text-3xl"));
    // Figures are only touched once React owns them; counting server-drawn text made the page redraw on load.
    const timer = window.setTimeout(() => { cancelWait = whenHydrated(find, () => {
      const items = find()
        .filter(el => el.childNodes.length === 1 && el.firstChild?.nodeType === 3 && /^[^\d]{0,2}\d[\d,]*(\.\d+)?[^\d]{0,4}$/.test(el.textContent?.trim() ?? ""))
        .map(el => { const text = el.textContent!.trim(); const m = text.match(/\d[\d,]*(\.\d+)?/)!; return { el, text, m: m[0], value: parseFloat(m[0].replace(/,/g, "")), dec: (m[1] ?? "").length - (m[1] ? 1 : 0) }; });
      const changed = new Set<Node>();
      observer = new MutationObserver(records => { for (const r of records) changed.add(r.target.nodeType === 3 ? r.target.parentNode ?? r.target : r.target); });
      for (const i of items) observer.observe(i.el, { characterData: true, childList: true, subtree: true });
      const start = performance.now();
      const step = (now: number) => {
        const t = Math.min(1, (now - start) / 700), e = 1 - Math.pow(1 - t, 3);
        for (const i of items) {
          const node = i.el.firstChild; if (!i.el.isConnected || !node || node.nodeType !== 3) continue;
          // A figure the app re-rendered mid-count (for example live data arriving) is left as the app set it.
          if (changed.has(i.el)) continue;
          const n = (i.value * e).toLocaleString("en-AU", { minimumFractionDigits: i.dec, maximumFractionDigits: i.dec });
          node.nodeValue = t === 1 ? i.text : i.text.replace(i.m, n);
        }
        observer?.takeRecords(); // our own writes are not app changes
        if (t < 1) frame = requestAnimationFrame(step); else observer?.disconnect();
      };
      frame = requestAnimationFrame(step);
    }); }, 60);
    return () => { clearTimeout(timer); cancelWait(); cancelAnimationFrame(frame); observer?.disconnect(); };
  }, [pathname]);
}

function TopBar({
  crumb,
  searchPlaceholder,
  actions,
}: {
  crumb: ReactNode;
  searchPlaceholder: string;
  actions?: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const { role } = usePlatform();
  const signedIn = useLiveIdentity();
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 4);
    onScroll(); window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  useCountUp(pathname);
  const clientSurface = pathname === "/app/client-portal" || role === "Client";

  return (
    <header data-scrolled={scrolled ? "true" : "false"} className="app-topbar sticky top-0 z-40 box-content grid h-16 pt-safe grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-b-2xl border-b border-border bg-background/90 px-3 backdrop-blur-md sm:gap-3 sm:px-4 lg:rounded-none lg:grid-cols-[minmax(0,18rem)_minmax(0,1fr)_auto] lg:px-6">
      <div className="flex min-w-0 items-center gap-2">
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger asChild className="lg:hidden">
            <Button variant="outline" size="icon" aria-label="Open navigation">
              <Menu className="h-5 w-5" />
            </Button>
          </SheetTrigger>
          <SheetContent side="left" className="w-[17rem] overflow-hidden border-sidebar-border bg-sidebar p-0 data-[state=closed]:duration-150 [&>button]:text-sidebar-foreground">
            <SheetTitle className="sr-only">Navigation</SheetTitle>
            <SidebarBody onNavigate={() => setOpen(false)} />
          </SheetContent>
        </Sheet>
        <div className="min-w-0 truncate text-sm text-muted-foreground">{crumb}</div>
      </div>

      <div className="hidden min-w-0 lg:block">{!clientSurface && <GlobalSearch />}</div>

      <div className="flex shrink-0 items-center gap-2">
        <OrganisationSwitcher />
        <ThemeToggle />
        <WorkflowGuide />
        {!clientSurface && (
          <>
            <div className="lg:hidden">
              <GlobalSearch />
            </div>
            <Notifications />
            {actions ?? <QuickAdd />}
            <Button variant="outline" size="sm" asChild className="hidden sm:inline-flex">
              <Link to="/app/ai-insights">
                <Sparkles className="h-4 w-4 text-azure" /> AI
              </Link>
            </Button>
          </>
        )}
        <Avatar initials={signedIn?.initials ?? (role === "Client" ? "SM" : DEMO_USER.initials)} className="hidden sm:grid" />
      </div>
    </header>
  );
}

/** Chrome for the signed-in application. Presentational only. */
export function AppShell({ children }: { children?: ReactNode }) {
  const navigate = useNavigate();
  // A new item is outlined on its main page; "View" on the toast goes there first.
  useEffect(() => {
    let cancel = () => {};
    const created = (event: Event) => { cancel(); cancel = highlightRecord((event as CustomEvent<RecordSignal>).detail.title); };
    const view = (event: Event) => { const { kind, title } = (event as CustomEvent<RecordSignal>).detail; cancel(); void navigate({ to: RECORD_HOME[kind] }).then(() => { cancel = highlightRecord(title); }); };
    window.addEventListener(RECORD_CREATED_EVENT, created); window.addEventListener(RECORD_VIEW_EVENT, view);
    return () => { cancel(); window.removeEventListener(RECORD_CREATED_EVENT, created); window.removeEventListener(RECORD_VIEW_EVENT, view); };
  }, [navigate]);
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const { role } = usePlatform();
  const signedIn = useLiveIdentity();
  const sidebar = useSidebarMode();
  useEffect(() => {
    const portal = previewPortal(role);
    if (portal && pathname !== portal) void navigate({ to: portal });
  }, [role, pathname, navigate]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!hasSession()) {
      // Lovable editor previews open straight into the mock workspace; the published site still requires sign-in.
      if (inPreview()) {
        window.sessionStorage.setItem(BETA_PREVIEW_KEY, "true");
        startDemoSession(TEAM_ACCOUNT_EMAIL, false);
        window.location.reload();
        return;
      }
      navigate({ to: "/login", replace: true });
    }
  }, [navigate, pathname]);

  const active = APP_NAV.find((item) =>
    item.to === "/app" ? pathname === "/app" : pathname.startsWith(item.to),
  );

  const searchPlaceholder =
    active?.label === "Financials"
      ? "Show overdue invoices · Search by client or project"
      : active?.label === "Defects"
        ? "Open defects · Search by trade, location"
        : active?.label === "Communications"
          ? "Find waterproofing emails · Show overdue invoices"
          : "Search everything… projects, invoices, people, defects";

  return (
    <div className="app-canvas app-canvas-page flex min-h-dvh px-safe">
      <aside className={cn("hidden shrink-0 transition-[width] duration-[120ms] ease-out lg:block", sidebar.collapsible ? "w-[4.25rem]" : "w-[17rem]")}>
        <div
          data-testid="app-sidebar"
          data-compact={sidebar.compact ? "true" : "false"}
          data-pinned={sidebar.pinned ? "true" : "false"}
          className={cn("fixed inset-y-0 left-0 z-50 transition-[width] duration-[120ms] ease-out", sidebar.compact ? "w-[4.25rem]" : "w-[17rem]", sidebar.collapsible && !sidebar.compact && "shadow-2xl")}
          onMouseOver={(event) => { if ((event.target as HTMLElement).closest("a,button")) sidebar.enter(); }}
          onMouseLeave={sidebar.leave}
        >
          <SidebarBody compact={sidebar.compact} onNavigate={sidebar.dismiss} />
        </div>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar
          crumb={
            <span className="flex items-center gap-2">
              <span className="font-medium text-foreground">{active?.label ?? "Dashboard"}</span>
              {active?.to === "/app" && <span className="hidden sm:inline">/ Command Center</span>}
            </span>
          }
          searchPlaceholder={searchPlaceholder}
        />
        <main className="flex-1 px-4 py-6 lg:px-6 lg:py-8">
          <BillingBanners enabled={Boolean(signedIn)} />
          <LiveNotices />
          {!signedIn && <p className="mb-3 text-xs text-foreground">Prototype · Sample records · No access enforcement</p>}
          {role === "Client" && pathname !== "/app/client-portal" ? null : <div key={pathname} className="page-reveal">{children ?? <Outlet />}</div>}
        </main>
        <footer className="flex justify-end px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] lg:px-6"><ApiStatus /></footer>
      </div>
    </div>
  );
}
