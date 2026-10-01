// SKETCH·A·GAME accounts + saves API — Cloudflare Worker + D1
// Deploy: npm i -g wrangler && wrangler deploy (see backend/README.md)
// Bindings required: DB (D1), SECRET (env var), RESEND_KEY (env var, for magic links)

const CORS_ORIGINS = [
  'https://sketchagame.com', 'https://www.sketchagame.com',
  'https://sketcharcade.com', 'https://www.sketcharcade.com',
  'https://milan470.github.io'
];

function cors(req) {
  const origin = req.headers.get('Origin') || '';
  const ok = CORS_ORIGINS.some(o => origin === o);
  return {
    'Access-Control-Allow-Origin': ok ? origin : CORS_ORIGINS[0],
    'Access-Control-Allow-Methods': 'GET,POST,PUT,DELETE,OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type,Authorization',
    'Content-Type': 'application/json'
  };
}

async function hmac(secret, msg) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(msg));
  return btoa(String.fromCharCode(...new Uint8Array(sig))).replace(/=+$/, '');
}

// token = base64(payload).sig  where payload = {aid, exp} (account) or {aid, mid, exp} (maker device)
async function makeToken(env, payload) {
  const body = btoa(JSON.stringify(payload));
  return body + '.' + await hmac(env.SECRET, body);
}
async function readToken(env, req) {
  const h = (req.headers.get('Authorization') || '').replace('Bearer ', '');
  const [body, sig] = h.split('.');
  if (!body || !sig) return null;
  if (await hmac(env.SECRET, body) !== sig) return null;
  const p = JSON.parse(atob(body));
  if (p.exp && p.exp < Date.now() / 1000) return null;
  return p;
}

async function sendMagicLink(env, email, link) {
  // Resend (resend.com) — swap for any provider
  await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { 'Authorization': `Bearer ${env.RESEND_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: 'Sketch·A·Game <hello@sketchagame.com>',
      to: [email],
      subject: 'Your sign-in link',
      text: `Tap to open the Grown-Up Desk:\n\n${link}\n\nThe link works once and lasts 15 minutes. If you didn't ask for it, ignore this email.`
    })
  });
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    const path = url.pathname;
    const C = cors(req);
    if (req.method === 'OPTIONS') return new Response(null, { headers: C });
    const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: C });

    try {
      // ---- auth ----
      if (path === '/auth/start' && req.method === 'POST') {
        const { email } = await req.json();
        if (!email || !email.includes('@')) return json({ error: 'bad email' }, 400);
        await env.DB.prepare('INSERT INTO accounts (email) VALUES (?) ON CONFLICT(email) DO NOTHING').bind(email).run();
        const acc = await env.DB.prepare('SELECT id FROM accounts WHERE email = ?').bind(email).first();
        const token = await makeToken(env, { aid: acc.id, exp: Math.floor(Date.now() / 1000) + 900, once: true });
        await sendMagicLink(env, email, `https://sketchagame.com/family/#t=${encodeURIComponent(token)}`);
        return json({ ok: true });
      }
      if (path === '/auth/exchange' && req.method === 'POST') {
        const p = await readToken(env, req);
        if (!p) return json({ error: 'invalid' }, 401);
        const session = await makeToken(env, { aid: p.aid, exp: Math.floor(Date.now() / 1000) + 60 * 60 * 24 * 90 });
        return json({ session });
      }

      // everything below needs a valid token
      const auth = await readToken(env, req);
      if (!auth) return json({ error: 'unauthorised' }, 401);

      // ---- makers ----
      if (path === '/makers' && req.method === 'GET') {
        const r = await env.DB.prepare('SELECT id, name, age, avatar, created_at FROM makers WHERE account_id = ?').bind(auth.aid).all();
        return json(r.results);
      }
      if (path === '/makers' && req.method === 'POST') {
        const { name, age, avatar } = await req.json();
        if (!name || !age) return json({ error: 'name and age required' }, 400);
        const r = await env.DB.prepare('INSERT INTO makers (account_id, name, age, avatar) VALUES (?,?,?,?) RETURNING id')
          .bind(auth.aid, String(name).slice(0, 20), Number(age), avatar || 'jerry').first();
        return json({ id: r.id });
      }
      if (path.startsWith('/makers/') && path.endsWith('/device-code') && req.method === 'POST') {
        // parent generates a short-lived device pin; kid device exchanges it for a maker token
        const mid = Number(path.split('/')[2]);
        const code = String(Math.floor(100000 + Math.random() * 900000));
        await env.DB.prepare('INSERT INTO device_codes (code, maker_id, account_id, expires_at) VALUES (?,?,?,?)')
          .bind(code, mid, auth.aid, Math.floor(Date.now() / 1000) + 600).run();
        return json({ code });
      }
      if (path === '/device/claim' && req.method === 'POST') {
        const { code } = await req.json();
        const row = await env.DB.prepare('SELECT maker_id, account_id FROM device_codes WHERE code = ? AND expires_at > ?')
          .bind(String(code), Math.floor(Date.now() / 1000)).first();
        if (!row) return json({ error: 'bad code' }, 401);
        await env.DB.prepare('DELETE FROM device_codes WHERE code = ?').bind(String(code)).run();
        const t = await makeToken(env, { aid: row.account_id, mid: row.maker_id, exp: Math.floor(Date.now() / 1000) + 60 * 60 * 24 * 365 });
        return json({ maker_token: t });
      }

      // ---- saves (device-first: client merges, server stores) ----
      if (path === '/saves' && req.method === 'GET') {
        const game = url.searchParams.get('game');
        const mid = auth.mid || Number(url.searchParams.get('maker'));
        const r = await env.DB.prepare('SELECT data, updated_at FROM saves WHERE maker_id = ? AND game_id = ?').bind(mid, game).first();
        return json(r || { data: null });
      }
      if (path === '/saves' && req.method === 'PUT') {
        const { game, data } = await req.json();
        const mid = auth.mid;
        if (!mid || !game) return json({ error: 'maker token and game required' }, 400);
        if (JSON.stringify(data).length > 200000) return json({ error: 'save too large' }, 413);
        await env.DB.prepare(`INSERT INTO saves (maker_id, game_id, data, updated_at) VALUES (?,?,?,?)
          ON CONFLICT(maker_id, game_id) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at`)
          .bind(mid, game, JSON.stringify(data), Math.floor(Date.now() / 1000)).run();
        return json({ ok: true });
      }

      // ---- publish toggle ----
      if (path.startsWith('/games/') && path.endsWith('/publish') && req.method === 'PUT') {
        const gid = path.split('/')[2];
        const { public: pub } = await req.json();
        await env.DB.prepare('UPDATE games SET is_public = ? WHERE id = ? AND account_id = ?')
          .bind(pub ? 1 : 0, gid, auth.aid).run();
        return json({ ok: true });
      }

      return json({ error: 'not found' }, 404);
    } catch (e) {
      return json({ error: 'server error' }, 500);
    }
  }
};
