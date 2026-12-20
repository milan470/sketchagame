# Sketch a Game — showcase studio prototype

## North star
**Imagine it. Draw it. Play it.** A child or family designs a game on printable paper; one grown-up photographs labelled sheets; an asynchronous AI builder understands and preserves the drawings, assembles a playable game, tests it, and reports real milestones. The creators play immediately; a grown-up alone approves a revocable share link or optional public arcade listing. Website and installable app share one backend; website QR points to the app/install route.

## Baseline audit (20 December 2026)
Base: `d38c8d69920afddf1765961b72a6cb764a742946`, existing completion branch. Preserve the original N-RUN and drawings as founder story. Original backend: **16/16 tests pass** (magic-link replay, family isolation, auth, input validation, CORS, publish access). Existing public homepage, printable kit, arcade, family desk and Cloudflare D1 account/save/order endpoints are useful foundations. Missing or not deployed: API base, D1 database ID, email verification, upload flow, job engine, hosting/domain, payment links and verified payment. Order flow promises an upload link but does not send one; payment confirmation query is not proof. Public arcade previously included first names/ages; replace with parent-selected non-identifying aliases or no attribution. Existing rate counter and device code claim need atomicity/revocation hardening. Do not launch payments or collect children's information on old pages until fixed.

## This branch
- Mobile-first standalone web app, manifest, service worker, icons, install help. Static preview safely supports original examples without API.
- Solo and 2–5 creator group pack; dynamically printable A4 pages: shared idea, one sheet per character, shared world/levels and rules. No personal names.
- Worksheet photo capture, per-sheet preview, client JPEG re-encode (removes source metadata), size caps and grown-up confirmation. Actual uploads only when local server explicitly configured.
- Data-only game schema v1, two original 2D game archetypes (runner and treasure maze), selectable original 8×8 sprites for all creators, colour palettes, labels, world themes, obstacles and collectables. Separate game runtime, no model-authored code or network access from game data. Simulator validates runner and traversability of maze; this is not full gameplay or safety review.
- Optional local-only, one-build-at-a-time OpenAI Responses API provider with image input, strict structured output, model configurable (default GPT-6.3 Astra). No live provider call in test; mock API schema and error paths tested.
- Sample build animation and stage-based progress; two playable sample arcade games, user-initiated native sharing or clipboard.
- Group pack asks for powers and multiple levels; v1 represents one course/map and selectable looks, not custom powers or multiple levels. Reject unsupported ideas instead of claiming faithful reproduction. Live generation is explicitly disabled on hosted static preview. No public upload, durable private publishing, native wrapper or production account integration.
- No real photos, personal data, secrets or paid API calls in repo.

## Run
From repository root:
```sh
node --test studio/test.mjs
node studio/server.mjs
```
Open http://127.0.0.1:8080/studio/. Local only; do not expose. For an expressly enabled supervised provider trial, use a project-specific secret and `SKETCH_ENABLE_LIVE=1`. Do not put a key in source or the browser. Set `SKETCH_MODEL` to a supported vision/structured output model. The mock tests do not verify production credentials or model fidelity.

## Production milestones/acceptance gates
1. **Safe hosting:** verify GoDaddy ownership, preserve MX/TXT, choose canonical HTTPS app host; deploy owner-only preview first. Point DNS only after host binds domain and TLS validation. QR targets canonical app; test Android Chrome and iOS Safari install, print and photo capture.
2. **Parent-controlled intake:** integrate existing family identity; create project, role-labelled sheet slots, separate pseudonymous creator IDs. Server-side decode/re-encode, malware/type/size checks, object-store private access, short retention/deletion, consent and safety review; no public source photos. Auth sessions revocable, atomic quotas, no open upload endpoints.
3. **Game factory:** durable D1 build jobs with idempotency keys, queue, private object storage, retries/repair and provider model routing/budget. Persist real stage events and recover safely on refresh. Independently moderate input and output before generation/publication. Extract structured drawing interpretation and approve uncertain parts; preserve artwork by cropping or recreating the actual original designs, rather than generic sprites. Broaden mechanics incrementally (character abilities, multiple levels, platformer, exploration, puzzles). Test reachability, automated input simulation, collisions, reset, frame budget, mobile and keyboard. Sample original sketches with parent consent; benchmark first-build success, minutes and cost. Aim for 5–15 minutes for validated builds, not guaranteed until measured.
4. **Distribution:** private authenticated games, optional parent-issued revocable unlisted link, separate parent opt-in for public arcade, moderation/reports/deletion and share metadata without child identity. Explicit publication state; public endpoints must never expose a private draft or raw photo. Use isolated game runtime origin and CSP; no generated network, chat or arbitrary script.
5. **Phone app:** PWA first, then native Android/iOS wrapper with camera, share, notifications and tested installation once the web workflow works. App stores require appropriate developer accounts, store review and child privacy controls.
6. **Launch:** validate compliance with UK children's privacy expectations with appropriate specialist review, independent security and accessibility checks, verified billing/webhooks, terms/trader details, backups, erasure, incident response, observability. Launch only when all gates pass.
