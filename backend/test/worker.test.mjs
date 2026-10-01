// Run with:  npm test      (node --test backend/test/*.test.mjs)
// Covers the account-isolation rules, which are the ones that matter most:
// a family must never be able to reach another family's child.
import { test, describe, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { makeDB } from './d1-shim.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const SCHEMA = join(here, '..', 'schema.sql');

let worker, env, sentEmails;

before(async () => {
  worker = (await import('../worker.js')).default;
});

beforeEach(() => {
  sentEmails = [];
  env = { DB: makeDB(SCHEMA), SECRET: 'test-secret-not-a-real-one', RESEND_KEY: 'x', SITE_URL: 'https://example.test' };
  globalThis.fetch = async (url, opts) => {
    sentEmails.push(JSON.parse(opts.body));
    return { ok: true, status: 200 };
  };
});

const ORIGIN = 'https://sketchagame.com';

function req(path, { method = 'GET', body, token, ip = '1.2.3.4' } = {}) {
  const h = { Origin: ORIGIN, 'CF-Connecting-IP': ip };
  if (body !== undefined) h['Content-Type'] = 'application/json';
  if (token) h.Authorization = 'Bearer ' + token;
  return new Request('https://api.test' + path, {
    method, headers: h, body: body === undefined ? undefined : JSON.stringify(body)
  });
}
const call = (path, opts) => worker.fetch(req(path, opts), env);
async function jsonOf(res) { return [res.status, await res.json()]; }

/** Sign in end to end and hand back a parent session token. */
async function signIn(email) {
  await call('/auth/start', { method: 'POST', body: { email }, ip: email });
  const link = sentEmails.at(-1).text.match(/#t=([^\s]+)/)[1];
  const res = await call('/auth/exchange', { method: 'POST', token: decodeURIComponent(link) });
  const [, out] = await jsonOf(res);
  return out.session;
}

describe('sign-in links', () => {
  test('a link works exactly once', async () => {
    await call('/auth/start', { method: 'POST', body: { email: 'a@example.com' } });
    const magic = decodeURIComponent(sentEmails[0].text.match(/#t=([^\s]+)/)[1]);

    const [firstStatus, first] = await jsonOf(await call('/auth/exchange', { method: 'POST', token: magic }));
    assert.equal(firstStatus, 200);
    assert.ok(first.session);

    const [replayStatus] = await jsonOf(await call('/auth/exchange', { method: 'POST', token: magic }));
    assert.equal(replayStatus, 401, 'replaying a spent sign-in link must fail');
  });

  test('a sign-in link is not itself a session', async () => {
    await call('/auth/start', { method: 'POST', body: { email: 'b@example.com' } });
    const magic = decodeURIComponent(sentEmails[0].text.match(/#t=([^\s]+)/)[1]);
    const [status] = await jsonOf(await call('/makers', { token: magic }));
    assert.equal(status, 401, 'a 15-minute magic token must not act as a session');
  });

  test('a tampered token is rejected', async () => {
    const session = await signIn('c@example.com');
    const [body, sig] = session.split('.');
    const forged = body + '.' + sig.slice(0, -1) + (sig.at(-1) === 'a' ? 'b' : 'a');
    const [status] = await jsonOf(await call('/makers', { token: forged }));
    assert.equal(status, 401);
  });

  test('sign-in emails are throttled per address', async () => {
    for (let i = 0; i < 5; i++) {
      const r = await call('/auth/start', { method: 'POST', body: { email: 'flood@example.com' }, ip: 'ip' + i });
      assert.equal(r.status, 200);
    }
    const blocked = await call('/auth/start', { method: 'POST', body: { email: 'flood@example.com' }, ip: 'ip-last' });
    assert.equal(blocked.status, 429, 'the 6th link request in an hour must be refused');
    assert.equal(sentEmails.length, 5);
  });
});

describe('one family cannot reach another', () => {
  let alice, bob, bobsChild;

  beforeEach(async () => {
    alice = await signIn('alice@example.com');
    bob = await signIn('bob@example.com');
    const [, made] = await jsonOf(await call('/makers', {
      method: 'POST', token: bob, body: { name: 'Sam', age: 8 }
    }));
    bobsChild = made.id;
  });

  test('a parent cannot mint a device code for someone else’s child', async () => {
    const [status] = await jsonOf(await call(`/makers/${bobsChild}/device-code`, { method: 'POST', token: alice }));
    assert.equal(status, 404, 'Alice must not get a code scoped to Bob’s child');
  });

  test('a parent can mint a device code for their own child', async () => {
    const [status, out] = await jsonOf(await call(`/makers/${bobsChild}/device-code`, { method: 'POST', token: bob }));
    assert.equal(status, 200);
    assert.match(out.code, /^\d{6}$/);
  });

  test('a parent cannot read another child’s saves', async () => {
    // Bob's child saves some progress from their own device.
    const [, code] = await jsonOf(await call(`/makers/${bobsChild}/device-code`, { method: 'POST', token: bob }));
    const [, claimed] = await jsonOf(await call('/device/claim', { method: 'POST', body: { code: code.code } }));
    await call('/saves', { method: 'PUT', token: claimed.maker_token, body: { game: 'n-run', data: { level: 4 } } });

    const [mine] = await jsonOf(await call('/saves?game=n-run', { token: claimed.maker_token }));
    assert.equal(mine, 200);

    const [status] = await jsonOf(await call(`/saves?game=n-run&maker=${bobsChild}`, { token: alice }));
    assert.equal(status, 404, 'Alice must not read Bob’s child’s save data');
  });

  test('a parent only sees their own makers', async () => {
    const [, aliceMakers] = await jsonOf(await call('/makers', { token: alice }));
    assert.deepEqual(aliceMakers, []);
    const [, bobMakers] = await jsonOf(await call('/makers', { token: bob }));
    assert.equal(bobMakers.length, 1);
  });

  test('publishing someone else’s game does nothing', async () => {
    env.DB._raw.exec(`INSERT INTO games (id, account_id, maker_id, title, tier) VALUES ('bobs-world', 2, ${bobsChild}, 'Bob world', 'rule')`);
    const [status] = await jsonOf(await call('/games/bobs-world/publish', { method: 'PUT', token: alice, body: { public: true } }));
    assert.equal(status, 404);
    const row = env.DB._raw.prepare('SELECT is_public FROM games WHERE id = ?').get('bobs-world');
    assert.equal(row.is_public, 0, 'the game must still be private');
  });

  test('a device token cannot act as a parent', async () => {
    const [, code] = await jsonOf(await call(`/makers/${bobsChild}/device-code`, { method: 'POST', token: bob }));
    const [, claimed] = await jsonOf(await call('/device/claim', { method: 'POST', body: { code: code.code } }));
    const [status] = await jsonOf(await call('/makers', { method: 'POST', token: claimed.maker_token, body: { name: 'Nope', age: 9 } }));
    assert.equal(status, 403, 'a kid’s device must not be able to add makers or change the account');
  });
});

describe('validation and shape', () => {
  test('makers keep first names only and a sane age', async () => {
    const token = await signIn('val@example.com');
    const [bad] = await jsonOf(await call('/makers', { method: 'POST', token, body: { name: 'X', age: 40 } }));
    assert.equal(bad, 400);
    const [, made] = await jsonOf(await call('/makers', {
      method: 'POST', token, body: { name: 'Averyveryverylongnameindeedyes', age: 8 }
    }));
    const row = env.DB._raw.prepare('SELECT name FROM makers WHERE id = ?').get(made.id);
    assert.equal(row.name.length, 20, 'a long name is trimmed, not stored whole');
  });

  test('notification switches only touch known columns', async () => {
    const token = await signIn('notif@example.com');
    const [status] = await jsonOf(await call('/account/notifications', {
      method: 'PUT', token, body: { notify_decree: 0, 'email = "hacked@evil.com" --': 1 }
    }));
    assert.equal(status, 200);
    const row = env.DB._raw.prepare('SELECT email, notify_decree FROM accounts WHERE id = ?').get(1);
    assert.equal(row.email, 'notif@example.com', 'an unknown key must not become part of the UPDATE');
    assert.equal(row.notify_decree, 0);
  });

  test('the order form writes an order and rejects a bad age', async () => {
    const good = await call('/orders', {
      method: 'POST', body: { pname: 'A Parent', pemail: 'p@example.com', cname: 'Kid', cage: 8, plan: 'rule', startnow: true }
    });
    assert.equal(good.status, 200);
    const row = env.DB._raw.prepare('SELECT * FROM orders').get();
    assert.equal(row.child_name, 'Kid');
    assert.equal(row.start_now, 1);
    assert.equal(row.status, 'new');

    const bad = await call('/orders', { method: 'POST', body: { pemail: 'p@example.com', cage: 44 }, ip: '9.9.9.9' });
    assert.equal(bad.status, 400);
  });

  test('the arcade endpoint is public and lists only published, live games', async () => {
    env.DB._raw.exec(`INSERT INTO accounts (email) VALUES ('x@example.com')`);
    env.DB._raw.exec(`INSERT INTO makers (account_id, name, age) VALUES (1, 'Naiyan', 8)`);
    env.DB._raw.exec(`INSERT INTO games (id, account_id, maker_id, title, is_public, status) VALUES ('n-run', 1, 1, 'N-RUN!', 1, 'live')`);
    env.DB._raw.exec(`INSERT INTO games (id, account_id, maker_id, title, is_public, status) VALUES ('secret', 1, 1, 'Private', 0, 'live')`);
    env.DB._raw.exec(`INSERT INTO events (account_id, game_id, kind, value) VALUES (1, 'n-run', 'external_play', 7)`);

    const [status, rows] = await jsonOf(await call('/arcade'));
    assert.equal(status, 200);
    assert.equal(rows.length, 1, 'a private world must never appear on the public board');
    assert.equal(rows[0].id, 'n-run');
    assert.equal(rows[0].plays, 7);
    assert.equal(rows[0].maker_name, 'Naiyan');
  });

  test('CORS names only origins we trust', async () => {
    const evil = new Request('https://api.test/arcade', { headers: { Origin: 'https://evil.example' } });
    const res = await worker.fetch(evil, env);
    assert.equal(res.headers.get('Access-Control-Allow-Origin'), null, 'an unknown origin must not be allowed');

    const ok = await call('/arcade');
    assert.equal(ok.headers.get('Access-Control-Allow-Origin'), ORIGIN);
  });

  test('an oversized save is refused', async () => {
    const token = await signIn('big@example.com');
    const [, made] = await jsonOf(await call('/makers', { method: 'POST', token, body: { name: 'Kid', age: 9 } }));
    const [, code] = await jsonOf(await call(`/makers/${made.id}/device-code`, { method: 'POST', token }));
    const [, claimed] = await jsonOf(await call('/device/claim', { method: 'POST', body: { code: code.code } }));
    const [status] = await jsonOf(await call('/saves', {
      method: 'PUT', token: claimed.maker_token, body: { game: 'n-run', data: { blob: 'x'.repeat(210 * 1024) } }
    }));
    assert.equal(status, 413);
  });
});
