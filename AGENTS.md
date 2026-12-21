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
- Keep onboarding validation and sample fixtures browser-safe and separate from views; store no passwords or payment credentials; beta bypass and invitations stay mock-only until verified backend contracts exist.
- Load onboarding samples through a guarded provider action before any real record exists; start a fresh per-app mock store with sample IDs so exports and module-by-module sample replacement stay correct.
- Keep software plans and optional service prices in one public pricing module shared by marketing and subscription previews; previews must never activate billing or change permissions.
- Keep the combined Users centre backed by the shared app-level UsersProvider with stable context identity; profiles, access panels and audit history must read the same session edits without implying real enforcement.
- Keep Administration under the existing app layout and redirect the legacy permissions URL to Users; this preserves bookmarks without duplicating people management.
- Keep expansion sample records in the shared platform content module and session edits in PlatformProvider; this lets prototype modules share changes without implying durable storage or enforced access.
- Keep the platform context identity in a non-component module; hot updates must not disconnect mounted providers from shared controls.
- Use project-ID page URLs for assistant conversations and browser-only history isolated by that ID; this preserves project-specific history while keeping the prototype independent of a live AI service.
- Keep unified access screens beneath the /login layout with scoped theme tokens; informational experience selections never mutate demo permissions and existing app URLs remain unchanged.

- Keep Client Portal templates and per-project session state in PortalProvider beneath the app layout; use client-safe projections and explicit document sharing so portal widgets never read internal financial or note fields.
- Share document layout controls and health indicators across portals; keep client detail projections free of internal notes and trade defect actions limited to readiness or inspection.
- Derive session project progress from task weights when tasks change; task weight edits update the shared state immediately while keeping details open.
- Records stay behind per-app mock services; only confirmed FastAPI resources (Projects, Tasks, Dashboard, sign-in steps, billing, project team, document files) use src/lib/api via liveClient; files go straight to the upload slot with no auth header and download links are fetched per click, never stored, address only from VITE_API_URL — no guessed contracts.
- pending_token lives in memory and request bodies only; cards only on Stripe's pages — nothing sensitive stored.
- Keep role-based simulation in permissionsService and account memberships as organisation-scoped role arrays — allows future multi-workspace integration without implying enforced security.
- Keep homepage operational previews in isolated presentational components with explicitly labelled illustrative records; marketing changes must not mutate application state or imply live customer usage.
- Keep stakeholder showcase content keyed by view and section in a public-only module with one atomic selection state; tab changes select distinct content without touching private records.
- Keep communication app choices and safe draft links in a browser-safe catalogue; personal inbox integration stays setup-needed until verified auth and server-side per-user credential storage exist.
- Use the shared transparent logo assets across public and application surfaces and derive the favicon from the same mark; this keeps exterior backgrounds consistent without CSS masking.
- Maintain the router-derived sitemap through required staticData.sitemap decisions, excluding private subtrees and omitting unauthoritative lastmod dates; this keeps public discovery aligned with routes.
- Keep beta application validation and contact constants in a browser-safe shared module; submission must report success only after the chosen delivery service accepts it, preventing silently lost leads.
- Guide completion and sample-mode dashboard layout stay in account-scoped browser preferences; live sessions save layout to /me/dashboard (browser copy as fallback) and read /dashboard/overview, never samples.
- Dashboard drag uses full-widget dnd-kit surfaces (mouse, delayed touch, keyboard); only the active tile moves until drop, and content is inert — avoids mixed-size scaling and accidental actions.
- Pack dashboard widgets on a fixed row unit (small 1, medium 2, large 3) with dense placement; persist size and tone with account layouts; each size has a purpose-built view, not a crop.
- Anchor walkthroughs to rendered page actions and inputs with account-scoped shown steps; key tips and replays by pathname to prevent cross-tab reuse; mount form tips inside their dialog.
- Consume each help request once and key form guides by record identity; standalone selectors get their own help wrapper so conditional fields cannot replay or overlap prompts.
- Page walkthroughs persist completion only on Skip or Done; navigation cancels and interrupted pages restart at step one; collect targets on route mount, not a fixed delay; field guides track shown per field.
- Field question marks open item-only popovers with extra context, not walkthrough replays; opening one ends the active form guide to prevent overlapping help, while the page-header guide remains separate.
- Share contextual app catalogues; gate personal connections on verified external auth and encrypted per-user storage, never demo IDs or shared credentials — prevents account exposure.
- Keep appearance preference in a browser-safe theme module with a pre-paint root script; components only toggle the root dark class so semantic tokens stay the single colour source.
- Gate one-click beta entry behind server functions comparing a secret passcode and issuing a signed, expiring device token; the public login never renders the shortcut and the workspace stays demo-only.
- Prefer container-query card layouts over horizontal scroll wrappers for wide data views; pages scroll vertically only and overflow scrolls inside widgets.
- App sidebar always rests as icons and opens as an overlay only while the cursor is over a nav item; no pinned state — keeps maximum room without extra clicks.
- Frosted depth lives in styles.css utilities (app-canvas, glass-sidebar, icon-patch, nav-active); top-level cards and widget frames carry layered shadows that lift on hover.
- Lovable editor previews (src/lib/preview-host.ts) auto-start the mock demo session on /app; the /login key icon is a demo entry only on previews or verified team devices; published domains require sign-in.
- Count-up edits only the text node (off for reduced motion); open pop-overs blur the page via one :has() rule in styles.css.
- Widget content ≤30% taller than its tile shrinks to fit (FitToWidget); larger overflow scrolls.
- Dashboard groups (title, accent, importance, members) persist in the account layout and presets come from src/lib/dashboard-presets.ts; tiles span via packRows so rows fill and end level; apex never folds — no gaps.
- Chosen organisation lives in the live session and goes out only as X-Organisation-Id; Trade/Client memberships make Projects/Tasks/Documents view-only via PlatformProvider.can.
- Foresite brand: follow the attached Deep Teal brand booklets. Main colour Deep Teal #0B2A30, action colour Lagoon #0F8B8D, small text and links Lagoon Deep #0B6E74, body text Teal Slate #344A4F, captions Muted Teal #5F7579, surface Mist #F5FAFA, border #DDE7E8, orange #F97315 for small highlights only (never as a full background, never as text on white; use #C2410C for orange text). Status colours are only for status. Use the semantic tokens in src/styles.css, never hard-coded colours. Use the supplied logo files; never recolour, redraw, stretch or retype the logo. Inter for all text. Where an older note or the original navy guidelines disagree, the Deep Teal booklets win.
