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
- Keep samples in platform content and session edits in PlatformProvider. Shared ItemActions opens real record destinations; screen-rules derives display filters without new API contracts.
- Keep the platform context identity in a non-component module; hot updates must not disconnect mounted providers from shared controls.
- Use project-ID page URLs for assistant conversations and browser-only history isolated by that ID; this preserves project-specific history while keeping the prototype independent of a live AI service.
- Keep unified access screens beneath the /login layout with scoped theme tokens; informational experience selections never mutate demo permissions and existing app URLs remain unchanged.

- Keep Client Portal templates and per-project session state in PortalProvider beneath the app layout; use client-safe projections and explicit document sharing so portal widgets never read internal financial or note fields.
- Share document layout controls and health indicators across portals; keep client detail projections free of internal notes and trade defect actions limited to readiness or inspection.
- Derive session project progress from task weights when tasks change; task weight edits update the shared state immediately while keeping details open.
- Records stay behind per-app mock services; only confirmed FastAPI resources (Projects, Tasks, Dashboard, sign-in steps, billing, project team, document files, Defects) use src/lib/api via liveClient; files post to the upload slot without auth; download links are never stored, address only from VITE_API_URL — no guessed contracts.
- pending_token lives in memory and request bodies only; cards only on Stripe's pages — nothing sensitive stored.
- Keep role-based simulation in permissionsService and account memberships as organisation-scoped role arrays — allows future multi-workspace integration without implying enforced security.
- Keep homepage operational previews under WebsitePreviewProvider with explicitly labelled illustrative records; its sample-only context never connects to the API or mutates application state, so shared dashboard tiles remain safe outside the signed-in layout.
- Keep stakeholder showcase content keyed by view and section in a public-only module with one atomic selection state; tab changes select distinct content without touching private records.
- Keep communication app choices and safe draft links in a browser-safe catalogue; personal inbox integration stays setup-needed until verified auth and server-side per-user credential storage exist.
- Use the shared transparent logo assets across public and application surfaces and derive the favicon from the same mark; this keeps exterior backgrounds consistent without CSS masking.
- Maintain the router-derived sitemap through required staticData.sitemap decisions, excluding private subtrees and omitting unauthoritative lastmod dates; this keeps public discovery aligned with routes.
- Keep beta application validation and contact constants in a browser-safe shared module; submission must report success only after the chosen delivery service accepts it, preventing silently lost leads.
- Guide completion and sample-mode dashboard layout stay in account-scoped browser preferences; live sessions save layout to /me/dashboard (browser copy as fallback) and read /dashboard/overview, never samples.
- Dashboard drag uses full-widget dnd-kit surfaces (mouse, delayed touch, keyboard); only the active tile moves until drop, and content is inert — avoids mixed-size scaling and accidental actions.
- Pack dashboard widgets in half-row units; compact small to-do/quality tiles stay separate from taller rows. Persist sizes and colours with layouts; views never crop.
- Anchor walkthroughs to rendered page actions and inputs with account-scoped shown steps; key tips and replays by pathname to prevent cross-tab reuse; mount form tips inside their dialog.
- Consume each help request once and key form guides by record identity; standalone selectors get their own help wrapper so conditional fields cannot replay or overlap prompts.
- Page walkthroughs persist completion only on Skip or Done; navigation cancels and interrupted pages restart at step one; collect targets on route mount, not a fixed delay; field guides track shown per field.
- Create/edit forms use forms/FormKit (phone sheet, wide dialog) and send unchanged fields; unstored values are sample-only; field "?" is tooltip or touch info line and ends the form guide.
- Share contextual app catalogues; gate personal connections on verified external auth and encrypted per-user storage, never demo IDs or shared credentials — prevents account exposure.
- Keep appearance preference in a browser-safe theme module with a pre-paint root script; components only toggle the root dark class so semantic tokens stay the single colour source.
- Gate one-click beta entry behind server functions comparing a secret passcode and issuing a signed, expiring device token; the public login never renders the shortcut and the workspace stays demo-only.
- Prefer container-query card layouts over horizontal scroll for wide data; pages scroll vertically only.
- App sidebar rests as icons and overlays only while the cursor is on a nav item; no pinned state.
- Frosted depth lives in styles.css utilities (app-canvas, glass-sidebar, icon-patch, nav-active); top-level cards and widget frames carry layered shadows that lift on hover.
- Lovable editor previews (src/lib/preview-host.ts) auto-start the mock demo session on /app; /login has no demo entry icon; published domains require sign-in.
- Count-up skips the server-drawn first page; pop-over blur is mouse-only; workspace glow is a fixed layer, never background-attachment: fixed — avoids phone jitter.
- Widget content ≤30% over its tile shrinks (FitToWidget); more scrolls.
- Dashboard groups (title, accent, importance, members) persist in the account layout and presets come from src/lib/dashboard-presets.ts; tiles span via packRows so rows fill and end level; apex never folds — no gaps.
- Chosen organisation lives in the live session and goes out only as X-Organisation-Id; Trade/Client memberships make Projects/Tasks/Documents view-only via PlatformProvider.can.
- Foresite brand: follow the attached Deep Teal brand booklets. Main colour Deep Teal #0B2A30, action colour Lagoon #0F8B8D, small text and links Lagoon Deep #0B6E74, body text Teal Slate #344A4F, captions Muted Teal #5F7579, surface Mist #F5FAFA, border #DDE7E8, orange #F97315 for small highlights only (never as a full background, never as text on white; use #C2410C for orange text). Status colours are only for status. Use the semantic tokens in src/styles.css, never hard-coded colours. Use the supplied logo files; never recolour, redraw, stretch or retype the logo. Inter for all text. Where an older note or the original navy guidelines disagree, the Deep Teal booklets win.
- Live defect buttons follow each defect's `actions`; role gates only Create and Assign — the server owns permissions.
