// SKETCH·A·GAME accounts + saves API — Cloudflare Worker + D1
// Deploy: npm i -g wrangler && wrangler deploy (see backend/README.md)
// Bindings required: DB (D1), SECRET (secret), RESEND_KEY (secret), SITE_URL (var)

const CORS_ORIGINS = [
  'https://sketchagame.com', 'https://www.sketchagame.com',
  'https://sketcharcade.com', 'https://www.sketcharcade.com',
  'https://milan470.github.io'
];

// Anything bigger than this is not a legitimate request from our own pages.
const MAX_BODY = 256 * 1024;
const MAX_SAVE = 200 * 1024;

function cors(req) {
  const origin = req.headers.get('Origin') || '';
  const h = {
    'Access-Control-Allow-Methods': 'GET,POST,PUT,OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type,Authorization',
    'Vary': 'Origin',
    'Content-Type': 'application/json'
  };
  // Only ever name an origin we actually trust. Reflecting an unknown origin,
  // or falling back to a default one, hands a stranger's page our responses.
  if (CORS_ORIGINS.includes(origin)) h['Access-Control-Allow-Origin'] = origin;
  return h;
}

/* ---------- tokens ---------- */

const b64url = {
  encode: (s) => btoa(unescape(encodeURIComponent(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''),
  decode: (s) => decodeURIComponent(escape(atob(s.replace(/-/g, '+').replace(/_/g, '/'))))
};

async function hmac(secret, msg) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(msg));
  return btoa(String.fromCharCode(...new Uint8Array(sig)))
    .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

// Compare without leaking where two strings first differ.
function safeEqual(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

// payload kinds:  k:'magic' (one sign-in link)  k:'session' (parent, 90d)  k:'device' (kid device, 1y)
async function makeToken(env, payload) {
  const body = b64url.encode(JSON.stringify(payload));
  return body + '.' + await hmac(env.SECRET, body);
}

async function readToken(env, req) {
  const raw = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '').trim();
  const dot = raw.lastIndexOf('.');
  if (dot < 1) return null;
  const body = raw.slice(0, dot), sig = raw.slice(dot + 1);
  if (!safeEqual(await hmac(env.SECRET, body), sig)) return null;
  let p;
  try { p = JSON.parse(b64url.decode(body)); } catch { return null; }
  if (!p || typeof p !== 'object') return null;
  if (!p.exp || p.exp < Math.floor(Date.now() / 1000)) return null;
  return p;
}

/* ---------- helpers ---------- */

const now = () => Math.floor(Date.now() / 1000);

async function readJson(req) {
  const len = Number(req.headers.get('Content-Length') || 0);
  if (len > MAX_BODY) throw new Error('too large');
  const text = await req.text();
  if (text.length > MAX_BODY) throw new Error('too large');
  return JSON.parse(text);
}

// Fixed-window counter. Returns false when the caller has had enough.
async function allow(env, bucket, limit, windowSecs) {
  const t = now();
  const row = await env.DB.prepare('SELECT count, window_start FROM rate_limits WHERE bucket = ?')
    .bind(bucket).first();
  if (!row || t - row.window_start >= windowSecs) {
    await env.DB.prepare(`INSERT INTO rate_limits (bucket, count, window_start) VALUES (?,1,?)
      ON CONFLICT(bucket) DO UPDATE SET count = 1, window_start = excluded.window_start`)
      .bind(bucket, t).run();
    return true;
  }
  if (row.count >= limit) return false;
  await env.DB.prepare('UPDATE rate_limits SET count = count + 1 WHERE bucket = ?').bind(bucket).run();
  return true;
}

// Every maker lookup goes through this. It is the reason one family cannot
// reach another family's child: ownership is proved from the token, not the URL.
async function ownedMaker(env, accountId, makerId) {
  if (!Number.isInteger(makerId)) return null;
  return env.DB.prepare('SELECT id, name, age, avatar FROM makers WHERE id = ? AND account_id = ?')
    .bind(makerId, accountId).first();
}

async function sendMagicLink(env, email, link) {
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { 'Authorization': `Bearer ${env.RESEND_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: 'Sketch·A·Game <hello@sketchagame.com>',
      to: [email],
      subject: 'Your sign-in link',
      text: `Tap to open the Grown-Up Desk:\n\n${link}\n\nThe link works once and lasts 15 minutes. If you didn't ask for it, ignore this email and nothing happens.`
    })
  });
  if (!res.ok) throw new Error('email provider returned ' + res.status);
}

/* ---------- worker ---------- */

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    const path = url.pathname.replace(/\/+$/, '') || '/';
    const C = cors(req);
    if (req.method === 'OPTIONS') return new Response(null, { headers: C });
    const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: C });
    const ip = req.headers.get('CF-Connecting-IP') || 'unknown';

    try {
      /* ---- public: the Arcade board ---- */
      if (path === '/arcade' && req.method === 'GET') {
        const r = await env.DB.prepare(`
          SELECT g.id, g.title, g.url, m.name AS maker_name, m.age AS maker_age,
                 COALESCE((SELECT SUM(value) FROM events e
                           WHERE e.game_id = g.id AND e.kind IN ('play_minutes','external_play')), 0) AS plays
          FROM games g LEFT JOIN makers m ON m.id = g.maker_id
          WHERE g.is_public = 1 AND g.status = 'live'
          ORDER BY plays DESC LIMIT 50`).all();
        return json(r.results);
      }

      /* ---- public: order intake from /start/ ---- */
      if (path === '/orders' && req.method === 'POST') {
        if (!await allow(env, 'order:' + ip, 5, 3600)) return json({ error: 'too many' }, 429);
        const b = await readJson(req);
        const email = String(b.pemail || '').trim();
        if (!email.includes('@') || email.length > 200) return json({ error: 'bad email' }, 400);
        const age = Number(b.cage);
        if (!Number.isInteger(age) || age < 3 || age > 17) return json({ error: 'bad age' }, 400);
        await env.DB.prepare(`INSERT INTO orders
          (parent_name, parent_email, child_name, child_age, plan, idea, start_now)
          VALUES (?,?,?,?,?,?,?)`)
          .bind(
            String(b.pname || '').slice(0, 100), email,
            String(b.cname || '').slice(0, 20), age,
            ['free', 'rule', 'epic'].includes(b.plan) ? b.plan : 'free',
            String(b.idea || '').slice(0, 2000),
            b.startnow ? 1 : 0
          ).run();
        return json({ ok: true });
      }

      /* ---- auth ---- */
      if (path === '/auth/start' && req.method === 'POST') {
        const { email } = await readJson(req);
        const addr = String(email || '').trim().toLowerCase();
        if (!addr.includes('@') || addr.length > 200) return json({ error: 'bad email' }, 400);
        // Throttled per address and per IP, so this cannot be used to mail a stranger.
        if (!await allow(env, 'auth:' + addr, 5, 3600) || !await allow(env, 'authip:' + ip, 20, 3600)) {
          return json({ error: 'too many sign-in requests, try again later' }, 429);
        }
        await env.DB.prepare('INSERT INTO accounts (email) VALUES (?) ON CONFLICT(email) DO NOTHING').bind(addr).run();
        const acc = await env.DB.prepare('SELECT id FROM accounts WHERE email = ?').bind(addr).first();
        const jti = crypto.randomUUID();
        const exp = now() + 900;
        await env.DB.prepare('INSERT INTO magic_links (jti, account_id, expires_at) VALUES (?,?,?)')
          .bind(jti, acc.id, exp).run();
        const token = await makeToken(env, { k: 'magic', aid: acc.id, jti, exp });
        const base = (env.SITE_URL || 'https://sketchagame.com').replace(/\/$/, '');
        await sendMagicLink(env, addr, `${base}/family/#t=${encodeURIComponent(token)}`);
        return json({ ok: true });
      }

      if (path === '/auth/exchange' && req.method === 'POST') {
        const p = await readToken(env, req);
        if (!p || p.k !== 'magic' || !p.jti) return json({ error: 'invalid' }, 401);
        // Spending the row is what makes the link single use. If it is already
        // gone, the link has been used (or expired) and this is a replay.
        const spent = await env.DB.prepare('DELETE FROM magic_links WHERE jti = ? AND expires_at > ?')
          .bind(p.jti, now()).run();
        if (!spent.meta || spent.meta.changes !== 1) return json({ error: 'link already used' }, 401);
        const session = await makeToken(env, { k: 'session', aid: p.aid, exp: now() + 60 * 60 * 24 * 90 });
        return json({ session });
      }

      /* ---- device claim: public, but only works with a code a parent made ---- */
      if (path === '/device/claim' && req.method === 'POST') {
        if (!await allow(env, 'claim:' + ip, 20, 3600)) return json({ error: 'too many' }, 429);
        const { code } = await readJson(req);
        const row = await env.DB.prepare('SELECT maker_id, account_id FROM device_codes WHERE code = ? AND expires_at > ?')
          .bind(String(code || ''), now()).first();
        if (!row) return json({ error: 'bad code' }, 401);
        await env.DB.prepare('DELETE FROM device_codes WHERE code = ?').bind(String(code)).run();
        const t = await makeToken(env, {
          k: 'device', aid: row.account_id, mid: row.maker_id, exp: now() + 60 * 60 * 24 * 365
        });
        return json({ maker_token: t });
      }

      /* ---- everything below needs a real session or device token ---- */
      const auth = await readToken(env, req);
      // A sign-in link is not a session. It buys exactly one thing: a session.
      if (!auth || (auth.k !== 'session' && auth.k !== 'device')) return json({ error: 'unauthorised' }, 401);
      const isParent = auth.k === 'session';

      /* ---- account ---- */
      if (path === '/account' && req.method === 'GET') {
        if (!isParent) return json({ error: 'parent token required' }, 403);
        const acc = await env.DB.prepare(`SELECT id, email, notify_delivered, notify_decree,
          notify_milestone, notify_expiry FROM accounts WHERE id = ?`).bind(auth.aid).first();
        if (!acc) return json({ error: 'not found' }, 404);
        const since = now() - 7 * 24 * 3600;
        const agg = await env.DB.prepare(`SELECT kind, SUM(value) AS total FROM events
          WHERE account_id = ? AND at >= ? GROUP BY kind`).bind(auth.aid, since).all();
        const by = {};
        for (const row of agg.results) by[row.kind] = row.total;
        acc.week = {
          play_minutes: by.play_minutes || 0,
          build_minutes: by.build_minutes || 0,
          external_plays: by.external_play || 0,
          decrees: by.decree_live || 0
        };
        return json(acc);
      }

      if (path === '/account/notifications' && req.method === 'PUT') {
        if (!isParent) return json({ error: 'parent token required' }, 403);
        const b = await readJson(req);
        const allowed = ['notify_delivered', 'notify_decree', 'notify_milestone', 'notify_expiry'];
        const sets = allowed.filter((k) => k in b);
        if (!sets.length) return json({ error: 'nothing to set' }, 400);
        // Column names come from the allow-list above, never from the body.
        await env.DB.prepare(`UPDATE accounts SET ${sets.map((k) => `${k} = ?`).join(', ')} WHERE id = ?`)
          .bind(...sets.map((k) => (b[k] ? 1 : 0)), auth.aid).run();
        return json({ ok: true });
      }

      /* ---- makers ---- */
      if (path === '/makers' && req.method === 'GET') {
        if (!isParent) return json({ error: 'parent token required' }, 403);
        const r = await env.DB.prepare('SELECT id, name, age, avatar, created_at FROM makers WHERE account_id = ?')
          .bind(auth.aid).all();
        return json(r.results);
      }

      if (path === '/makers' && req.method === 'POST') {
        if (!isParent) return json({ error: 'parent token required' }, 403);
        const { name, age, avatar } = await readJson(req);
        const n = String(name || '').trim().slice(0, 20);
        const a = Number(age);
        if (!n) return json({ error: 'first name required' }, 400);
        if (!Number.isInteger(a) || a < 3 || a > 17) return json({ error: 'age must be between 3 and 17' }, 400);
        const r = await env.DB.prepare('INSERT INTO makers (account_id, name, age, avatar) VALUES (?,?,?,?) RETURNING id')
          .bind(auth.aid, n, a, ['jerry', 'runner', 'bow', 'ninja'].includes(avatar) ? avatar : 'jerry').first();
        return json({ id: r.id });
      }

      const deviceCode = path.match(/^\/makers\/(\d+)\/device-code$/);
      if (deviceCode && req.method === 'POST') {
        if (!isParent) return json({ error: 'parent token required' }, 403);
        // The maker must belong to the caller. Without this check any signed-in
        // parent could mint a device token scoped to another family's child.
        const maker = await ownedMaker(env, auth.aid, Number(deviceCode[1]));
        if (!maker) return json({ error: 'not found' }, 404);
        if (!await allow(env, 'devicecode:' + auth.aid, 10, 3600)) return json({ error: 'too many' }, 429);
        const bytes = crypto.getRandomValues(new Uint32Array(1))[0];
        const code = String(100000 + (bytes % 900000));
        await env.DB.prepare('INSERT INTO device_codes (code, maker_id, account_id, expires_at) VALUES (?,?,?,?)')
          .bind(code, maker.id, auth.aid, now() + 600).run();
        return json({ code, expires_in: 600 });
      }

      /* ---- games ---- */
      if (path === '/games' && req.method === 'GET') {
        if (!isParent) return json({ error: 'parent token required' }, 403);
        const r = await env.DB.prepare(`SELECT id, maker_id, title, tier, status, is_public, url, created_at
          FROM games WHERE account_id = ? ORDER BY created_at`).bind(auth.aid).all();
        return json(r.results);
      }

      const publish = path.match(/^\/games\/([A-Za-z0-9_-]+)\/publish$/);
      if (publish && req.method === 'PUT') {
        if (!isParent) return json({ error: 'parent token required' }, 403);
        const { public: pub } = await readJson(req);
        const r = await env.DB.prepare('UPDATE games SET is_public = ? WHERE id = ? AND account_id = ?')
          .bind(pub ? 1 : 0, publish[1], auth.aid).run();
        if (!r.meta || r.meta.changes !== 1) return json({ error: 'not found' }, 404);
        return json({ ok: true, is_public: pub ? 1 : 0 });
      }

      /* ---- saves (device-first: client merges, server stores) ---- */
      if (path === '/saves' && req.method === 'GET') {
        const game = url.searchParams.get('game');
        if (!game) return json({ error: 'game required' }, 400);
        // A device token is already scoped to one maker. A parent must name a
        // maker, and it is checked against their account before we read a thing.
        let mid = auth.mid;
        if (!mid) {
          const maker = await ownedMaker(env, auth.aid, Number(url.searchParams.get('maker')));
          if (!maker) return json({ error: 'not found' }, 404);
          mid = maker.id;
        }
        const r = await env.DB.prepare('SELECT data, updated_at FROM saves WHERE maker_id = ? AND game_id = ?')
          .bind(mid, game).first();
        return json(r || { data: null });
      }

      if (path === '/saves' && req.method === 'PUT') {
        const { game, data } = await readJson(req);
        if (!auth.mid || !game) return json({ error: 'maker token and game required' }, 400);
        const blob = JSON.stringify(data);
        if (blob.length > MAX_SAVE) return json({ error: 'save too large' }, 413);
        await env.DB.prepare(`INSERT INTO saves (maker_id, game_id, data, updated_at) VALUES (?,?,?,?)
          ON CONFLICT(maker_id, game_id) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at`)
          .bind(auth.mid, game, blob, now()).run();
        return json({ ok: true });
      }

      /* ---- play telemetry: counts and minutes, never behaviour ---- */
      if (path === '/events' && req.method === 'POST') {
        const { game, kind, value } = await readJson(req);
        const kinds = ['play_minutes', 'build_minutes', 'external_play', 'decree_live'];
        if (!kinds.includes(kind)) return json({ error: 'bad kind' }, 400);
        const v = Math.max(0, Math.min(600, Number(value) || 1));
        await env.DB.prepare('INSERT INTO events (account_id, maker_id, game_id, kind, value) VALUES (?,?,?,?,?)')
          .bind(auth.aid, auth.mid || null, String(game || '').slice(0, 64), kind, v).run();
        return json({ ok: true });
      }

      return json({ error: 'not found' }, 404);
    } catch (e) {
      if (String(e.message) === 'too large') return json({ error: 'request too large' }, 413);
      if (e instanceof SyntaxError) return json({ error: 'bad json' }, 400);
      console.error('worker error', path, e && e.stack);
      return json({ error: 'server error' }, 500);
    }
  }
};
