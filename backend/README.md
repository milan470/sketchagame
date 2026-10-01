# Sketch·A·Game backend (Cloudflare Worker + D1)

Deployable the day Milan creates a free Cloudflare account. Nothing here is live yet.

Steps:
1. `npm i -g wrangler` then `wrangler login`
2. `wrangler d1 create sketchagame` and put the returned database id in wrangler.toml
3. `wrangler d1 execute sketchagame --file=schema.sql`
4. `wrangler secret put SECRET` (any long random string) and `wrangler secret put RESEND_KEY` (from resend.com, for magic-link emails)
5. `wrangler deploy`

What it serves:
- POST /auth/start (email magic link) and /auth/exchange
- GET/POST /makers, POST /makers/:id/device-code, POST /device/claim (kid device joins with a 6-digit code)
- GET/PUT /saves (device-first: games keep localStorage and sync when a maker token is present)
- PUT /games/:id/publish (the Arcade toggle)

The dashboard at /family/ is currently a preview with example data. Point it at this API once deployed.
