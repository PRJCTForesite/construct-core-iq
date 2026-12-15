<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

## Application architecture
- Keep permission constants and types in a dependency-free module consumed by demo permission services and record seeds; this prevents SSR import cycles without changing permission rules.
- Keep onboarding validation and sample fixtures browser-safe and separate from views; store no passwords or payment credentials, and keep beta bypass and invitations explicitly mock-only until verified backend contracts exist.
- Load optional onboarding samples through a guarded provider action before any real record exists; initialise a fresh per-app mock store with sample IDs so real exports and module-by-module sample replacement remain correct.
- Keep software plans and optional service prices in one public pricing module shared by marketing and subscription previews; previews must never activate billing or change permissions.
- Keep the combined Users centre backed by the shared app-level UsersProvider with stable context identity; profiles, access panels and audit history must read the same session edits without implying real enforcement.
- Keep Administration under the existing app layout and redirect the legacy permissions URL to Users; this preserves bookmarks without duplicating people management.
- Keep expansion sample records in the shared platform content module and session edits in PlatformProvider; this lets prototype modules share changes without implying durable storage or enforced access.
- Keep the platform context identity in a non-component module; hot updates must not disconnect mounted providers from shared controls.
- Use project-ID page URLs for assistant conversations and browser-only history isolated by that ID; this preserves project-specific history while keeping the prototype independent of a live AI service.
- Keep unified access screens beneath the /login layout with scoped theme tokens; informational experience selections never mutate demo permissions and existing app URLs remain unchanged.

- Keep Client Portal templates and project-specific session state in PortalProvider beneath the existing app layout; use dedicated client-safe projections and explicit document sharing so portal widgets never read internal financial or note fields.
- Share document layout controls and health indicators across portals; keep client detail projections free of internal notes and trade defect actions limited to readiness or inspection.
- Derive session project progress from task weights when tasks change; task weight edits update the shared state immediately while keeping details open.
- Keep records behind per-app mock service instances and sign-in behind authService; only confirmed FastAPI resources (currently Projects and Tasks) go through src/lib/api's central client and serializers, replacing just their samples, with the address solely from VITE_API_URL and loopback addresses opt-in per device on published builds — avoids guessed contracts and local-network prompts for visitors.
- Keep role-based simulation in permissionsService and account memberships as organisation-scoped role arrays — allows future multi-workspace integration without implying enforced security.
- Keep homepage operational previews in isolated presentational components with explicitly labelled illustrative records; marketing changes must not mutate application state or imply live customer usage.
- Keep stakeholder showcase content keyed by view and section in a public-only content module, with one atomic selection state; tab changes must immediately select distinct content without touching private app records.
- Keep communication app choices and safe draft links in a browser-safe catalogue; personal inbox integration stays setup-needed until verified auth and server-side per-user credential storage exist, preventing shared-account exposure.
- Use the shared transparent logo assets across public and application surfaces and derive the favicon from the same mark; this keeps exterior backgrounds consistent without CSS masking.
- Maintain the router-derived sitemap through required staticData.sitemap decisions, excluding private subtrees and omitting unauthoritative lastmod dates; this keeps public discovery aligned with routes.
- Keep beta application validation and contact constants in a browser-safe shared module; submission must report success only after the chosen delivery service accepts it, preventing silently lost leads.
- Keep dashboard layouts and guide completion in versioned account-scoped browser preferences, separate from mock business records; no backend contracts exist for durable user settings yet.
- Use full-widget dnd-kit drag surfaces with mouse, delayed touch and keyboard sensors; translate only the active tile and keep neighbours in their slots until drop to avoid mixed-size scaling. Inert content prevents accidental record actions.
- Pack dashboard widgets on a fixed-height row unit (small 1 row, medium 2, large 3) with dense placement so rows end level; persist validated size and brand-tone presets with existing account layouts, keeping widget content scrollable at compact sizes. Widgets receive their size and render purpose-built small (abbreviated headline), medium and large (extra detail) views rather than cropping one layout.
- Anchor program walkthroughs to rendered page actions and record inputs, with account-scoped shown steps and explicit Yes/No replay; key page tips and target sets by pathname and scope replay requests to that page to prevent cross-tab reuse. Mount form tips inside their dialog to preserve focus and scrolling.
- Consume each explicit help request once across field rescans and key form guides by record identity; give standalone selectors their own help wrapper so conditional fields cannot replay old prompts or overlap other help controls.
- Page walkthroughs persist terminal completion only on Skip or Done; navigation cancels immediately and interrupted pages restart from step one. Collect targets when route content mounts rather than after a fixed delay; field guides retain per-field shown tracking.
- Field question marks open item-only popovers with extra context, not walkthrough replays; opening one ends the active form guide to prevent overlapping help, while the page-header guide remains separate.
- Share contextual app catalogues; gate personal connections on verified external auth and encrypted per-user storage, never demo IDs or shared credentials — prevents account exposure.
- Keep appearance preference in a browser-safe theme module with a pre-paint root script; components only toggle the root dark class so semantic tokens stay the single colour source.
- Gate one-click beta entry behind server functions comparing a secret passcode and issuing a signed, expiring device token; the public login never renders the shortcut and the workspace stays demo-only.
- Prefer container-query card layouts over horizontal scroll wrappers for wide data views; pages scroll vertically only and overflow scrolls inside widgets.
- App sidebar always rests as icons and opens as an overlay only while the cursor is over a nav item; no pinned state — keeps maximum room without extra clicks.
- Frosted depth lives in styles.css utilities (app-canvas, glass-sidebar, icon-patch, nav-active) over semantic tokens: translucent shadowless cards, no patches behind content icons, and the selected nav icon is solid with no shadow, top-level cards and dashboard widget frames carry layered slate shadows that lift on hover — avoids dulling the page.
- Lovable editor previews (classified in src/lib/preview-host.ts) auto-start the mock demo session on /app, and the /login key icon is a hidden demo entry only on previews or verified team devices; published domains keep requiring sign-in.
- Count-up edits only the text node; off for reduced motion.
- Open pop-overs blur the page via one :has() rule in styles.css.
- Widget content ≤30% taller than its tile shrinks to fit (FitToWidget); larger overflow scrolls.
- Dashboard groups (title, accent, importance, members) persist in the account layout and presets come from src/lib/dashboard-presets.ts; tiles span via packRows so rows fill and end level; apex never folds — no gaps.
- Live organisation choice lives in the live session (liveAuth.ts) and reaches the API only via the central client's X-Organisation-Id; trade/client memberships make Projects, Tasks and Documents view-only through PlatformProvider.can — one source for header, chooser and permissions.
