# Sketch·A·Game backend (Cloudflare Worker + D1)

Accounts, saves, the order book and the Arcade board. Free tier on Cloudflare
covers this comfortably at launch volumes.

## Deploying

```sh
npm i -g wrangler
wrangler login

wrangler d1 create sketchagame          # paste the database_id into wrangler.toml
wrangler d1 execute sketchagame --remote --file=schema.sql

wrangler secret put SECRET              # any long random string; `openssl rand -base64 32`
wrangler secret put RESEND_KEY          # from resend.com, for the sign-in emails

wrangler deploy
```

Then put the deployed URL into `apiBase` in `/config.js` at the repo root. Until
you do, the site runs in its pre-launch state: the Grown-Up Desk says accounts
are not open yet, and the Arcade shows a dash instead of a play count. Nothing
anywhere invents a number.

The sending domain must be verified in Resend (SPF and DKIM) before any sign-in
email will reach an inbox rather than a spam folder.

## Tests

```sh
node --test backend/test/*.test.mjs
```

Sixteen tests, no dependencies and no network: `test/d1-shim.mjs` runs the real
Worker against an in-memory SQLite built from `schema.sql`. Most of them are
about account isolation, because that is the thing that must not break.

## Endpoints

Public:

| Method | Path | What it does |
|---|---|---|
| `GET` | `/arcade` | Published, live worlds with play counts. The leaderboard. |
| `POST` | `/orders` | Intake from the `/start/` form. Rate limited per IP. |
| `POST` | `/auth/start` | Emails a single-use sign-in link. Throttled per address and per IP. |
| `POST` | `/auth/exchange` | Spends a sign-in link, returns a 90-day session. |
| `POST` | `/device/claim` | A child's device swaps a parent-issued 6-digit code for a device token. |

Parent session required:

| Method | Path | What it does |
|---|---|---|
| `GET` | `/account` | Account, notification switches, and this week's totals. |
| `PUT` | `/account/notifications` | Flip the "tell me when" switches. |
| `GET` `POST` | `/makers` | List or add makers. First name and age only. |
| `POST` | `/makers/:id/device-code` | A 6-digit code to join a family device. |
| `GET` | `/games` | The family's worlds. |
| `PUT` | `/games/:id/publish` | The Arcade toggle. |

Either token:

| Method | Path | What it does |
|---|---|---|
| `GET` `PUT` | `/saves` | Game progress. A device token is scoped to one maker. |
| `POST` | `/events` | Play and build minutes. Counts only, never behaviour. |

## The rules this code exists to enforce

- **A token proves ownership; a URL does not.** Every maker, game and save is
  looked up with the account id from the token in the `WHERE` clause. That is
  what stops one family reaching another family's child, and it is what
  `test/worker.test.mjs` spends most of its time checking.
- **A sign-in link is not a session.** It carries `k:'magic'`, works once, and
  buys exactly one thing: a session. Every other endpoint refuses it.
- **A child's device cannot act as a parent.** Device tokens are refused by
  anything that changes the account, adds a maker, or publishes a world.
- **We never widen CORS.** An unrecognised origin gets no
  `Access-Control-Allow-Origin` header at all, rather than a default one.
- **Column names never come from a request body.** The notification switches
  are filtered through a fixed allow-list before they reach the `UPDATE`.
