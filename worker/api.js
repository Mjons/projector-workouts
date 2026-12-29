// burntout.app's server: accounts, sign-in, the coach board's locked copy, and the one-time move from the old github.io address.
//
// What the server keeps is locked on the person's own device first. Every account has a "vault key" that never comes here unlocked:
// it reaches a new device locked with a passkey's PRF secret, a stretched password, the recovery code, or another signed-in device.
// A device that holds the vault key also works out a "vault proof" from it; the server keeps only a hash of that proof and asks for it
// before anything that changes the account's locked data, so someone who only got into the email can't spoil the board.
//
// /api/draft is the one route that isn't about accounts: a signed-in coach describes a workout and Claude drafts it (worker/draft.js).
// /api/post/ is the post box (post.js): locked messages between a coach's board and a client's phone, kept until the other side
// has picked them up. It needs no account, and the server can't open what it holds.
//
// All routes are under /api/. Every call must carry the header "x-bt: 1" (a cross-site form can't), except /api/move, which the old
// github.io pages post to across sites.

import {
  generateRegistrationOptions, verifyRegistrationResponse,
  generateAuthenticationOptions, verifyAuthenticationResponse
} from '@simplewebauthn/server';
import {draft, cleanMoves, cleanClient, DraftError, MAX as DRAFT_MAX} from './draft.js';

const YEAR = 365 * 864e5, MIN = 60e3;
const enc = new TextEncoder();
const now = () => Date.now();

/* ---------- small helpers ---------- */
const b64u = u8 => { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const unb64u = s => Uint8Array.from(atob(String(s).replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((String(s).length + 3) % 4)), c => c.charCodeAt(0));
const rnd = n => b64u(crypto.getRandomValues(new Uint8Array(n)));
const AL = 'abcdefghijkmnpqrstuvwxyz23456789';
const rid = n => Array.from(crypto.getRandomValues(new Uint8Array(n)), b => AL[b % 32]).join('');
const digits6 = () => String(crypto.getRandomValues(new Uint32Array(1))[0] % 900000 + 100000);
async function sha(s) { const d = await crypto.subtle.digest('SHA-256', typeof s === 'string' ? enc.encode(s) : s); return Array.from(new Uint8Array(d), b => b.toString(16).padStart(2, '0')).join(''); }
async function hmac(key, s) {
  const k = await crypto.subtle.importKey('raw', enc.encode(key), {name: 'HMAC', hash: 'SHA-256'}, false, ['sign']);
  return new Uint8Array(await crypto.subtle.sign('HMAC', k, enc.encode(s)));
}
function same(a, b) { a = String(a); b = String(b); if (a.length !== b.length) return false; let r = 0; for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i); return r === 0; }
const json = (o, status = 200, headers = {}) => new Response(JSON.stringify(o), {status, headers: Object.assign({'content-type': 'application/json', 'cache-control': 'no-store'}, headers)});
const fail = (status, error, extra) => json(Object.assign({error}, extra || {}), status);
const str = (v, max) => typeof v === 'string' && v.length <= max ? v : null;
const B64 = /^[A-Za-z0-9_-]+$/;
const blob = (v, max) => typeof v === 'string' && v.length > 0 && v.length <= max && B64.test(v) ? v : null;
const wrapOk = v => { try { const o = JSON.parse(v); return v.length < 600 && blob(o.iv, 32) && blob(o.ct, 200) ? v : null; } catch (e) { return null; } };
const cleanEmail = v => { const e = typeof v === 'string' ? v.trim().toLowerCase() : ''; return e.length <= 120 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e) ? e : null; };
const cleanLabel = v => (typeof v === 'string' ? v : '').replace(/[\u0000-\u001f]/g, '').slice(0, 60) || 'A device';
const roomOk = v => typeof v === 'string' && /^[a-z0-9-]{4,24}$/.test(v) ? v : null;   // a pairing code, as the workout pages make and clean them
const ipOf = req => req.headers.get('cf-connecting-ip') || 'local';

function cookie(req, name) {
  const c = req.headers.get('cookie') || '';
  const m = new RegExp('(?:^|;\\s*)' + name + '=([^;]+)').exec(c);
  return m ? m[1] : '';
}
const setCookie = tok => 'bt=' + tok + '; Path=/api; HttpOnly; Secure; SameSite=Lax; Max-Age=' + Math.floor(YEAR / 1000);
const clearCookie = 'bt=; Path=/api; HttpOnly; Secure; SameSite=Lax; Max-Age=0';

// the passkey "relying party": burntout.app, or localhost while testing
function rpOf(url, env) {
  // the local test server (wrangler dev rewrites every address to burntout.app, so it can't be read from the request)
  if (env.DEV) return {id: 'localhost', origin: env.DEV_ORIGIN || 'http://localhost:8799'};
  if (url.hostname === 'burntout.app') return {id: 'burntout.app', origin: 'https://burntout.app'};
  return null;
}

/* ---------- limits on tries ---------- */
async function limit(env, k, max, secs) {
  const t = now(), r = await env.DB.prepare('SELECT n, reset FROM rl WHERE k = ?').bind(k).first();
  if (!r || r.reset < t) { await env.DB.prepare('INSERT OR REPLACE INTO rl (k, n, reset) VALUES (?, 1, ?)').bind(k, t + secs * 1000).run(); return true; }
  if (r.n >= max) return false;
  await env.DB.prepare('UPDATE rl SET n = n + 1 WHERE k = ?').bind(k).run();
  return true;
}
const slow = () => fail(429, 'Too many tries. Wait a few minutes and try again.');

/* ---------- email ---------- */
async function sendMail(env, to, subject, text, replyTo) {
  if (env.DEV || !env.RESEND_API_KEY) {   // testing: keep it in the outbox table instead
    await env.DB.prepare('INSERT INTO outbox (email, subject, body, at) VALUES (?, ?, ?, ?)').bind(to, subject, text, now()).run();
    return true;
  }
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {authorization: 'Bearer ' + env.RESEND_API_KEY, 'content-type': 'application/json'},
    body: JSON.stringify(Object.assign({from: 'burntout.app <noreply@burntout.app>', to: [to], subject, text}, replyTo ? {reply_to: replyTo} : {}))
  });
  return r.ok;
}

/* ---------- feedback from the menus: kept, then emailed to the owner (the secret FEEDBACK_TO) ---------- */
const FB_KINDS = {problem: 'Problem', idea: 'Idea', other: 'Other'};
async function mailFeedback(env, f) {
  if (!env.FEEDBACK_TO) return false;
  const info = (() => { try { return JSON.parse(f.info || '{}'); } catch (e) { return {}; } })();
  const lines = Object.entries(info).map(([k, v]) => k + ': ' + (typeof v === 'string' ? v : JSON.stringify(v)));
  const first = f.msg.replace(/\s+/g, ' ').trim();
  const subject = 'Feedback (' + (FB_KINDS[f.kind] || 'Other') + '): ' + (first.length > 60 ? first.slice(0, 57) + '…' : first);
  const text = f.msg + '\n\n---\n' +
    'From: ' + (f.contact || 'no contact given') + (f.who ? ' (signed in as ' + f.who + ')' : '') + '\n' +
    'Page: ' + (f.page || '?') + '\n' +
    'Sent: ' + new Date(f.at).toUTCString() + '\n' +
    (lines.length ? '\nDevice details:\n' + lines.join('\n') + '\n' : '\nNo device details (they chose not to send them).\n') +
    '\nFeedback #' + f.id;
  const replyTo = cleanEmail(f.contact);
  try { return await sendMail(env, env.FEEDBACK_TO, subject, text, replyTo || undefined); } catch (e) { return false; }
}

/* ---------- a new coach account: the owner (the secret FEEDBACK_TO) gets an email ----------
   A marker goes into settings ("newcoach:" + the account) before the email and comes out once it has gone, so one that didn't go
   (Resend down, the Worker cut short) is sent by the nightly job instead. Replying to the email writes to the coach. */
const COACH_MARK = 'newcoach:';
async function mailCoach(env, id) {
  const done = () => env.DB.prepare('DELETE FROM settings WHERE k = ?').bind(COACH_MARK + id).run();
  const a = await env.DB.prepare("SELECT name, email, pw_hash, created FROM accounts WHERE id = ? AND kind = 'coach' AND deleted IS NULL").bind(id).first();
  if (!a) { await done(); return false; }   // gone again before the email went
  const to = emailsOf(env.FEEDBACK_TO);
  if (!to.length) return false;
  const n = (await env.DB.prepare("SELECT COUNT(*) AS n FROM accounts WHERE kind = 'coach' AND deleted IS NULL").first()).n;
  const text = (a.name || 'Someone') + ' just made a coach account on burntout.app.\n\n' +
    'Name: ' + (a.name || 'none given') + '\n' +
    'Email: ' + (a.email || 'none') + '\n' +
    'Signs in with: ' + (a.pw_hash ? 'a password' : 'their device’s lock (a passkey)') + '\n' +
    'When: ' + new Date(a.created).toUTCString() + '\n\n' +
    'That makes ' + n + (n === 1 ? ' coach account' : ' coach accounts') + '.\n' +
    'See them all on your board: Menu > Usage (https://burntout.app/Coach.html)\n\n' +
    'Replying to this email writes to ' + (a.name || 'the coach') + '.';
  let ok = true;
  for (const e of to) { try { ok = await sendMail(env, e, 'New coach on burntout.app: ' + (a.name || a.email || 'no name'), text, a.email || undefined) && ok; } catch (err) { ok = false; } }
  if (ok) await done();
  return ok;
}
async function human(env, token, ip) {
  if (!env.TURNSTILE_SECRET_KEY) return true;
  const f = new FormData(); f.append('secret', env.TURNSTILE_SECRET_KEY); f.append('response', String(token || '')); f.append('remoteip', ip);
  try {
    const r = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {method: 'POST', body: f});
    const j = await r.json(); return !!j.success;
  } catch (e) { return false; }
}

/* ---------- sessions ---------- */
async function who(req, env) {
  const tok = cookie(req, 'bt'); if (!tok || tok.length > 80) return null;
  const id = await sha(tok);
  const s = await env.DB.prepare('SELECT s.id, s.account, s.label, s.last, s.exp, a.kind, a.name, a.email, a.deleted FROM sessions s JOIN accounts a ON a.id = s.account WHERE s.id = ?').bind(id).first();
  if (!s || s.exp < now() || s.deleted) return null;
  if (now() - s.last > 3600e3) await env.DB.prepare('UPDATE sessions SET last = ?, exp = ? WHERE id = ?').bind(now(), now() + YEAR, id).run();
  return s;
}
async function newSession(env, account, label) {
  const tok = rnd(32), t = now();
  await env.DB.prepare('INSERT INTO sessions (id, account, label, created, last, exp) VALUES (?, ?, ?, ?, ?, ?)').bind(await sha(tok), account, cleanLabel(label), t, t, t + YEAR).run();
  return tok;
}
async function vaultOk(req, env, account) {
  const vp = req.headers.get('x-vp') || '';
  if (!blob(vp, 64)) return false;
  const a = await env.DB.prepare('SELECT vp_hash FROM accounts WHERE id = ?').bind(account).first();
  return !!a && same(await sha(vp), a.vp_hash);
}
async function me(env, account, sid) {
  const a = await env.DB.prepare('SELECT id, kind, name, email, pw_hash, rc_wrap, created, starter FROM accounts WHERE id = ?').bind(account).first();
  if (!a) return null;
  const pk = (await env.DB.prepare('SELECT id, label, created, last, prf_wrap FROM passkeys WHERE account = ? ORDER BY created').bind(account).all()).results;
  const ss = (await env.DB.prepare('SELECT id, label, created, last FROM sessions WHERE account = ? AND exp > ? ORDER BY last DESC').bind(account, now()).all()).results;
  const b = await env.DB.prepare('SELECT ver, at FROM boards WHERE account = ?').bind(account).first();
  return {
    id: a.id, kind: a.kind, name: a.name, email: a.email, created: a.created, hasPw: !!a.pw_hash, hasRc: !!a.rc_wrap, starter: a.starter ? 1 : 0,
    passkeys: pk.map(p => ({id: p.id, label: p.label, created: p.created, last: p.last, prf: !!p.prf_wrap})),
    devices: ss.map(s => ({id: s.id.slice(0, 16), label: s.label, created: s.created, last: s.last, here: s.id === sid})),
    board: b ? {ver: b.ver, at: b.at} : null
  };
}
async function signedIn(env, account, label, extra, notify, ctx) {
  const tok = await newSession(env, account, label);
  const m = await me(env, account, await sha(tok));
  if (notify && m.email) {
    const when = new Date().toUTCString();
    const p = sendMail(env, m.email, 'New sign-in to your burntout.app account',
      'Your burntout.app account was just signed in on: ' + cleanLabel(label) + '\n' + when + '\n\n' +
      'If this was you, there is nothing to do.\nIf it wasn\'t, open your board, go to Menu > Your account, remove that device, and change your password if you use one.');
    if (ctx) ctx.waitUntil(p.catch(() => {})); else await p.catch(() => {});
  }
  return json(Object.assign({me: m}, extra || {}), 200, {'set-cookie': setCookie(tok)});
}

// for the owner's list: each email, and whether a coach account has it yet (a client account can't draft)
async function draftWho(env) {
  const l = await draftList(env), fixed = draftFixed(env);
  const kinds = new Map();
  for (let i = 0; i < l.length; i += 50) {
    const part = l.slice(i, i + 50);
    const r = (await env.DB.prepare('SELECT email, kind FROM accounts WHERE deleted IS NULL AND email IN (' + part.map(() => '?').join(',') + ')').bind(...part).all()).results;
    r.forEach(a => kinds.set(a.email, a.kind));
  }
  return {list: l.map(e => ({email: e, acct: kinds.get(e) || ''})), fixed: fixed.filter(e => e !== '*'), all: fixed.includes('*'), max: DRAFT_LIST_MAX};
}

/* ---------- pending items (passkey challenges, email tickets) ---------- */
async function putPending(env, data, mins) { const id = rnd(18); await env.DB.prepare('INSERT INTO pending (id, data, exp) VALUES (?, ?, ?)').bind(id, JSON.stringify(data), now() + mins * MIN).run(); return id; }
async function getPending(env, id, kind) {
  if (!blob(id, 40)) return null;
  const r = await env.DB.prepare('SELECT data, exp FROM pending WHERE id = ?').bind(id).first();
  if (!r || r.exp < now()) return null;
  const d = JSON.parse(r.data); return d.t === kind ? d : null;
}
const dropPending = (env, id) => env.DB.prepare('DELETE FROM pending WHERE id = ?').bind(id).run();
const ticketOf = (env, id) => getPending(env, id, 'ticket');

/* ---------- drafting workouts with Claude: who may, and how often ----------
   The API key is ours and every ask costs a few cents, so it is for coaches we have let in. Two lists let them in:
   - the secret DRAFT_EMAILS: account emails (commas or spaces between them; * lets every coach account in), fixed on the server;
   - the list the owner keeps on the board (Menu → Workouts → Who can draft), in the settings table.
   The owner is whoever the secret OWNER_EMAILS names, or when it isn't set, whoever DRAFT_EMAILS names.
   A coach gets 50 asks a day, and all coaches together 300, so a mistake or a stolen sign-in can't run up a bill.
   Set a monthly limit in the Claude Console as well. */
const DRAFT_DAY = 50, DRAFT_ALL = 300, DRAFT_LIST_MAX = 200;
const emailsOf = v => String(v || '').toLowerCase().split(/[\s,;]+/).filter(Boolean);
const draftFixed = env => emailsOf(env.DRAFT_EMAILS || (env.DEV ? '*' : ''));
const draftOwners = env => { const o = emailsOf(env.OWNER_EMAILS); return (o.length ? o : draftFixed(env)).filter(e => e !== '*'); };
const isOwner = (env, s) => s.kind === 'coach' && !!s.email && draftOwners(env).includes(String(s.email).toLowerCase());
// the feedback inbox on the coach board: only the account whose (proven) email is the one feedback is sent to
const fbOwner = (env, s) => !!s && !!s.email && emailsOf(env.FEEDBACK_TO).includes(String(s.email).toLowerCase());
const fbId = v => Number.isInteger(v) && v > 0 ? v : null;
async function draftList(env) {   // the owner's list; empty if the settings table isn't there yet
  try {
    const r = await env.DB.prepare("SELECT v FROM settings WHERE k = 'draft_emails'").first();
    const l = r ? JSON.parse(r.v) : [];
    return Array.isArray(l) ? l.filter(e => cleanEmail(e) === e) : [];
  } catch (e) { return []; }
}
async function draftWhy(env, s) {
  if (s.kind !== 'coach') return 'Drafting is for coach accounts.';
  if (!env.ANTHROPIC_API_KEY && !env.DEV) return 'Drafting isn’t set up on the server yet.';
  const ok = draftFixed(env), em = String(s.email || '').toLowerCase();
  if (ok.includes('*') || isOwner(env, s) || (em && ok.includes(em))) return '';
  return em && (await draftList(env)).includes(em) ? '' : 'Drafting with Claude isn’t switched on for your account yet.';
}

/* ---------- usage counts (track.js): what gets used, never what it holds ----------
   Every value that comes in is checked against a short list of shapes, so no free text (a name, a note) can ride along.
   Households are anonymous: a made-up id per pairing code, worked out on the device. Only the coach board's counts carry an account.
   A coach's board also says which of those ids are its clients (the roster table), so the owner can see a coach's clients as rows
   with no names: when each joined, and what that household's own counts say. A household that switched counts off shows as a blank row. */
const EV_APPS = ['workout', 'cardio', 'coach'], EV_ROLES = ['', 'remote', 'screen', 'board'];
const EV_NAME = /^[a-z][a-z0-9_]{1,19}$/, EV_DEV = /^[a-z0-9]{12,24}$/, EV_HOUSE = /^[a-f0-9]{16}$/, EV_KEY = /^[a-z][a-z0-9_]{0,11}$/;
const EV_TEXT = /^[\p{L}\p{N} .,:+&·'’()\/-]{0,40}$/u;
const EV_MAX = 40, EV_DAY = 15000, EV_KEEP = 400 * 864e5, ROSTER_MAX = 60;
function evProps(p) {
  const o = {};
  if (!p || typeof p !== 'object' || Array.isArray(p)) return o;
  for (const [k, v] of Object.entries(p).slice(0, 10)) {
    if (!EV_KEY.test(k)) continue;
    if (typeof v === 'number' && Number.isFinite(v)) o[k] = Math.round(v * 100) / 100;
    else if (typeof v === 'boolean') o[k] = v ? 1 : 0;
    else if (typeof v === 'string' && EV_TEXT.test(v)) o[k] = v;
  }
  return o;
}
async function budget(env, k, n, max, secs) {   // like limit(), counting n at a time
  const t = now(), r = await env.DB.prepare('SELECT n, reset FROM rl WHERE k = ?').bind(k).first();
  if (!r || r.reset < t) { await env.DB.prepare('INSERT OR REPLACE INTO rl (k, n, reset) VALUES (?, ?, ?)').bind(k, n, t + secs * 1000).run(); return true; }
  if (r.n + n > max) return false;
  await env.DB.prepare('UPDATE rl SET n = n + ? WHERE k = ?').bind(n, k).run();
  return true;
}
const num = v => Number(v) || 0;
const BOX_ID = /^[A-Za-z0-9_-]{12}$/, BOX_WK = /^[A-Za-z0-9_-]{24}$/, BOX_MAX = 48000, BOX_DAYS = 14, BOX_LONG = 60;   // buddy rides (cardio/buddy.js)

/* ---------- the post box (post.js): a coach's and a client's messages to each other, waiting for an app that is shut ----------
   Every message is locked on the device that sends it; the server keeps the locked text and never a key that opens it.
   A keyed box belongs to whoever holds its key (43 characters, worked out on both ends from the phone's own key): they may read it,
   add to it and clear it. A board's box of join requests is written to by anyone holding the invite link, each note under a write
   key of its own, and read and cleared only by the board, which signs the request with the private half of the key in its link. */
const POST_KEY = /^[A-Za-z0-9_-]{43}$/, POST_K = /^[A-Za-z0-9_-]{1,40}(\/[A-Za-z0-9_-]{1,40})?$/, POST_ID = /^[a-z0-9]{8,16}$/, POST_PUB = /^[A-Za-z0-9_-]{87}$/;
const POST_MAX = 200000, POST_DAYS = 60, POST_BOX = 120, POST_OUT = 1500000, POST_ASK = 45, POST_ROWS = 400;   // POST_ASK: boxes in one ask (two values each, and the database takes 100)
// the shape every locked message has (see lockFor in Coach.html and lock in the workout pages): nothing else is kept
function lockedOk(s) {
  try {
    const o = JSON.parse(s);
    if (!o || typeof o !== 'object' || Array.isArray(o) || Object.keys(o).some(k => !['v', 'e', 'iv', 'ct'].includes(k))) return false;
    return o.v === 1 && !!blob(o.iv, 32) && !!blob(o.ct, POST_MAX) && (o.e === undefined || !!blob(o.e, 100));
  } catch (e) { return false; }
}
async function signedOk(pub, msg, sig) {   // P-256, as the board's key pair is
  try {
    const k = await crypto.subtle.importKey('raw', unb64u(pub), {name: 'ECDSA', namedCurve: 'P-256'}, false, ['verify']);
    return await crypto.subtle.verify({name: 'ECDSA', hash: 'SHA-256'}, k, unb64u(sig), enc.encode(msg));
  } catch (e) { return false; }
}
const postIn = (id, pub) => sha('post-in|' + id + '|' + pub), postKey = key => sha('post-key|' + key);
const inList = (n, from) => Array.from({length: n}, (_, i) => '?' + (i + from)).join(', ');

/* ---------- the routes ---------- */
export async function api(req, env, ctx) {
  const url = new URL(req.url), p = url.pathname.slice(5), M = req.method;
  if (p === 'move' || p.startsWith('move/')) return move(req, env, url, p);
  if (req.headers.get('x-bt') !== '1') return fail(403, 'Not allowed.');
  if (M !== 'GET' && M !== 'POST') return fail(405, 'Not allowed.');
  let body = {};
  if (M === 'POST') {
    const len = Number(req.headers.get('content-length') || 0);
    if (len > 25e6) return fail(413, 'Too big.');
    try { body = await req.json(); } catch (e) { return fail(400, 'Bad request.'); }
    if (!body || typeof body !== 'object') return fail(400, 'Bad request.');
  }
  const ip = ipOf(req);
  try {
    const h = ROUTES[M + ' ' + p];
    if (!h) return fail(404, 'Not found.');
    return await h({req, env, ctx, url, body, ip});
  } catch (e) {
    console.log('api error', p, e && e.stack || e);
    return fail(500, 'Something went wrong on the server. Try again.');
  }
}

const ROUTES = {
  'GET config': ({env}) => json({turnstile: env.TURNSTILE_SITEKEY || '', dev: !!env.DEV}),

  'GET me': async ({req, env}) => {
    const s = await who(req, env); if (!s) return fail(401, 'Not signed in.');
    return json({me: await me(env, s.account, s.id)});
  },

  /* email: a 6-digit code proves the address, and gives a ticket for the next step */
  'POST email/send': async ({env, body, ip}) => {
    const email = cleanEmail(body.email); if (!email) return fail(400, 'That email address doesn’t look right.');
    if (!await limit(env, 'em:' + email, 5, 3600) || !await limit(env, 'emip:' + ip, 20, 3600)) return slow();
    if (!await human(env, body.ts, ip)) return fail(400, 'The robot check didn’t pass. Try again.');
    const code = digits6();
    await env.DB.prepare('INSERT OR REPLACE INTO codes (email, hash, exp, tries, sent) VALUES (?, ?, ?, 0, ?)').bind(email, await sha(email + ':' + code), now() + 10 * MIN, now()).run();
    const ok = await sendMail(env, email, 'Your burntout.app code: ' + code,
      'Your code is ' + code + '\n\nType it on the page that asked for it. It works for 10 minutes.\nIf you didn\'t ask for a code, you can ignore this email.');
    return ok ? json({ok: true}) : fail(502, 'The email couldn’t be sent. Try again in a minute.');
  },
  'POST email/check': async ({env, body}) => {
    const email = cleanEmail(body.email), code = String(body.code || '').replace(/\D/g, '');
    if (!email || code.length !== 6) return fail(400, 'Type the 6 digits from the email.');
    const r = await env.DB.prepare('SELECT hash, exp, tries FROM codes WHERE email = ?').bind(email).first();
    if (!r || r.exp < now()) return fail(400, 'That code has run out. Ask for a new one.');
    if (r.tries >= 5) return fail(429, 'Too many wrong codes. Ask for a new one.');
    if (!same(await sha(email + ':' + code), r.hash)) { await env.DB.prepare('UPDATE codes SET tries = tries + 1 WHERE email = ?').bind(email).run(); return fail(400, 'That code isn’t right. Check the email and try again.'); }
    await env.DB.prepare('DELETE FROM codes WHERE email = ?').bind(email).run();
    const ticket = await putPending(env, {t: 'ticket', email}, 30);
    const a = await env.DB.prepare('SELECT id, kind, pw_hash, rc_wrap FROM accounts WHERE email = ? AND deleted IS NULL').bind(email).first();
    return json({ticket, exists: !!a, kind: a ? a.kind : null, hasPw: !!(a && a.pw_hash), hasRc: !!(a && a.rc_wrap)});
  },
  // signed in by email: the vault still needs the recovery code, or another device's OK
  'POST signin/email': async ({env, body, ctx}) => {
    const t = await ticketOf(env, body.ticket); if (!t) return fail(400, 'That step ran out. Start again.');
    const a = await env.DB.prepare('SELECT id, rc_salt, rc_wrap FROM accounts WHERE email = ? AND deleted IS NULL').bind(t.email).first();
    if (!a) return fail(404, 'No account with that email.');
    await dropPending(env, body.ticket);
    return signedIn(env, a.id, body.label, {rc_salt: a.rc_salt, rc_wrap: a.rc_wrap}, false, ctx);
  },

  'POST email/set': async ({req, env, body}) => {
    const s = await who(req, env); if (!s) return fail(401, 'Not signed in.');
    const t = await ticketOf(env, body.ticket); if (!t) return fail(400, 'That step ran out. Start again.');
    const other = await env.DB.prepare('SELECT id FROM accounts WHERE email = ?').bind(t.email).first();
    if (other && other.id !== s.account) return fail(409, 'That email is already used by another account.');
    await env.DB.prepare('UPDATE accounts SET email = ? WHERE id = ?').bind(t.email, s.account).run();
    await dropPending(env, body.ticket);
    return json({me: await me(env, s.account, s.id)});
  },

  /* passkeys */
  'POST pk/reg': async ({req, env, url, body, ip}) => {
    const rp = rpOf(url, env); if (!rp) return fail(400, 'Passkeys only work on burntout.app.');
    let acct, email, name, existing = [];
    const s = await who(req, env);
    if (s) { acct = s.account; email = s.email || ''; name = s.name;
      existing = (await env.DB.prepare('SELECT id, transports FROM passkeys WHERE account = ?').bind(acct).all()).results; }
    else if (body.kind === 'client' && !body.ticket) {   // a client: the phone's lock alone, no email (one can be added later)
      if (!await limit(env, 'pkip:' + ip, 10, 3600)) return slow();
      if (!await human(env, body.ts, ip)) return fail(400, 'The robot check didn’t pass. Try again.');
      acct = rid(16); email = ''; name = (str(body.name, 40) || '').trim() || 'burntout.app';
    } else {
      const t = await ticketOf(env, body.ticket); if (!t) return fail(400, 'That step ran out. Start again.');
      if (await env.DB.prepare('SELECT id FROM accounts WHERE email = ?').bind(t.email).first()) return fail(409, 'There’s already an account with that email. Sign in instead.');
      acct = rid(16); email = t.email; name = str(body.name, 40) || email;
    }
    const opts = await generateRegistrationOptions({
      rpName: 'burntout.app', rpID: rp.id, userID: enc.encode(acct), userName: email || name, userDisplayName: name || email,
      attestationType: 'none', authenticatorSelection: {residentKey: 'required', userVerification: 'required'},
      excludeCredentials: existing.map(c => ({id: c.id, transports: c.transports ? JSON.parse(c.transports) : undefined})),
      timeout: 120000
    });
    const rid1 = await putPending(env, {t: 'reg', acct, email, challenge: opts.challenge, add: !!s, client: !s && !email}, 10);
    return json({rid: rid1, options: opts});
  },
  'POST pk/auth': async ({req, env, url, ip}) => {
    const rp = rpOf(url, env); if (!rp) return fail(400, 'Passkeys only work on burntout.app.');
    if (!await limit(env, 'pkip:' + ip, 40, 600)) return slow();
    const opts = await generateAuthenticationOptions({rpID: rp.id, userVerification: 'required', allowCredentials: [], timeout: 120000});
    return json({rid: await putPending(env, {t: 'auth', challenge: opts.challenge}, 10), options: opts});
  },
  'POST pk/verify': async ({req, env, url, body, ctx}) => {
    const rp = rpOf(url, env); if (!rp) return fail(400, 'Passkeys only work on burntout.app.');
    const pd = await getPending(env, body.rid, 'auth'); if (!pd) return fail(400, 'That took too long. Try again.');
    const resp = body.resp; if (!resp || typeof resp.id !== 'string') return fail(400, 'Bad request.');
    const c = await env.DB.prepare('SELECT p.*, a.deleted FROM passkeys p JOIN accounts a ON a.id = p.account WHERE p.id = ?').bind(resp.id).first();
    if (!c || c.deleted) return fail(404, 'That passkey isn’t on any account here. It may have been removed.');
    let v;
    try {
      v = await verifyAuthenticationResponse({response: resp, expectedChallenge: pd.challenge, expectedOrigin: rp.origin, expectedRPID: rp.id, requireUserVerification: true,
        credential: {id: c.id, publicKey: unb64u(c.pub), counter: c.counter, transports: c.transports ? JSON.parse(c.transports) : undefined}});
    } catch (e) { return fail(400, 'That passkey didn’t check out. Try again.'); }
    if (!v.verified) return fail(400, 'That passkey didn’t check out. Try again.');
    await dropPending(env, body.rid);
    await env.DB.prepare('UPDATE passkeys SET counter = ?, last = ? WHERE id = ?').bind(v.authenticationInfo.newCounter, now(), c.id).run();
    const a = await env.DB.prepare('SELECT rc_salt, rc_wrap FROM accounts WHERE id = ?').bind(c.account).first();
    return signedIn(env, c.account, body.label, {prf_wrap: c.prf_wrap, cred: c.id, rc_salt: a && a.rc_salt, rc_wrap: a && a.rc_wrap}, true, ctx);
  },
  // a passkey added to a signed-in account (the vault key goes with it when the device gives a PRF secret)
  'POST pk/add': async ({req, env, url, body}) => {
    const rp = rpOf(url, env); if (!rp) return fail(400, 'Passkeys only work on burntout.app.');
    const s = await who(req, env); if (!s) return fail(401, 'Not signed in.');
    if (!await vaultOk(req, env, s.account)) return fail(403, 'This device can’t open your data yet.');
    const pd = await getPending(env, body.rid, 'reg'); if (!pd || pd.acct !== s.account) return fail(400, 'That took too long. Try again.');
    const r = await regCheck(rp, pd, body.reg); if (!r) return fail(400, 'That passkey didn’t check out. Try again.');
    await dropPending(env, body.rid);
    await env.DB.prepare('INSERT INTO passkeys (id, account, pub, counter, transports, prf_wrap, label, created, last) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .bind(r.id, s.account, r.pub, r.counter, r.transports, body.prf_wrap ? wrapOk(body.prf_wrap) : null, cleanLabel(body.label), now(), now()).run();
    return json({me: await me(env, s.account, s.id), cred: r.id});
  },
  // the vault key locked with a passkey's PRF secret, added after the passkey was made (some phones only give the secret when it's used)
  'POST pk/wrap': async ({req, env, body}) => {
    const s = await who(req, env); if (!s) return fail(401, 'Not signed in.');
    if (!await vaultOk(req, env, s.account)) return fail(403, 'This device can’t open your data yet.');
    const w = wrapOk(String(body.prf_wrap || '')); if (!w || !str(body.id, 1400)) return fail(400, 'Bad request.');
    await env.DB.prepare('UPDATE passkeys SET prf_wrap = ? WHERE id = ? AND account = ?').bind(w, body.id, s.account).run();
    return json({ok: true});
  },
  'POST pk/remove': async ({req, env, body}) => {
    const s = await who(req, env); if (!s) return fail(401, 'Not signed in.');
    if (!await vaultOk(req, env, s.account)) return fail(403, 'This device can’t open your data yet.');
    const a = await env.DB.prepare('SELECT pw_hash FROM accounts WHERE id = ?').bind(s.account).first();
    const n = (await env.DB.prepare('SELECT COUNT(*) AS n FROM passkeys WHERE account = ?').bind(s.account).first()).n;
    if (n <= 1 && !a.pw_hash) return fail(400, 'This is your only way to sign in. Add a password or another passkey first.');
    await env.DB.prepare('DELETE FROM passkeys WHERE id = ? AND account = ?').bind(String(body.id || ''), s.account).run();
    return json({me: await me(env, s.account, s.id)});
  },

  /* a new account: email proven, then a passkey or a password, the recovery code's locked copy and the vault proof */
  'POST signup': async ({req, env, url, body, ctx}) => {
    const kind = body.kind === 'client' ? 'client' : 'coach';
    const t = body.ticket || kind !== 'client' || body.method !== 'passkey' ? await ticketOf(env, body.ticket) : {email: null};   // a client with the phone's lock alone has no email
    if (!t) return fail(400, 'That step ran out. Start again.');
    if (t.email && await env.DB.prepare('SELECT id FROM accounts WHERE email = ?').bind(t.email).first()) return fail(409, 'There’s already an account with that email. Sign in instead.');
    const name = (str(body.name, 40) || '').trim(); if (!name) return fail(400, 'Type your name.');
    const vp = blob(body.vp, 64), rcSalt = body.rc_salt ? blob(body.rc_salt, 40) : null, rcWrap = body.rc_wrap ? wrapOk(String(body.rc_wrap)) : null;
    if (!vp || (kind === 'coach' || body.rc_salt || body.rc_wrap) && (!rcSalt || !rcWrap)) return fail(400, 'Bad request.');
    let acct, pk = null, pw = null;
    if (body.method === 'passkey') {
      const rp = rpOf(url, env); if (!rp) return fail(400, 'Passkeys only work on burntout.app.');
      const pd = await getPending(env, body.rid, 'reg'); if (!pd || pd.add || (t.email ? pd.email !== t.email : !pd.client)) return fail(400, 'That took too long. Start again.');
      pk = await regCheck(rp, pd, body.reg); if (!pk) return fail(400, 'That passkey didn’t check out. Try again.');
      acct = pd.acct; await dropPending(env, body.rid);
    } else if (body.method === 'password') {
      const salt = blob(body.pw_salt, 40), auth = blob(body.pw_auth, 64), wrap = wrapOk(String(body.pw_wrap || ''));
      if (!salt || !auth || !wrap) return fail(400, 'Bad request.');
      pw = {salt, hash: await sha(auth), wrap}; acct = rid(16);
    } else return fail(400, 'Bad request.');
    const tm = now();
    await env.DB.prepare('INSERT INTO accounts (id, kind, name, email, pw_salt, pw_hash, pw_wrap, rc_salt, rc_wrap, vp_hash, created) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .bind(acct, kind, name, t.email, pw ? pw.salt : null, pw ? pw.hash : null, pw ? pw.wrap : null, rcSalt, rcWrap, await sha(vp), tm).run();
    if (pk) await env.DB.prepare('INSERT INTO passkeys (id, account, pub, counter, transports, prf_wrap, label, created, last) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .bind(pk.id, acct, pk.pub, pk.counter, pk.transports, body.prf_wrap ? wrapOk(body.prf_wrap) : null, cleanLabel(body.label), tm, tm).run();
    if (body.ticket) await dropPending(env, body.ticket);
    if (kind === 'coach') {   // tell the owner; a hitch here must never stop the sign-up
      try {
        await env.DB.prepare("INSERT OR REPLACE INTO settings (k, v, at) VALUES (?, '1', ?)").bind(COACH_MARK + acct, tm).run();
        ctx.waitUntil(mailCoach(env, acct).catch(() => {}));
      } catch (e) {}
    }
    return signedIn(env, acct, body.label, pk ? {cred: pk.id} : {}, false, ctx);
  },

  /* passwords: the phone stretches the password with the account's salt; half is sent (as "auth"), the other half unlocks the vault */
  'POST pw/salt': async ({env, body, ip}) => {
    const email = cleanEmail(body.email); if (!email) return fail(400, 'That email address doesn’t look right.');
    if (!await limit(env, 'pwsip:' + ip, 40, 600)) return slow();
    const a = await env.DB.prepare('SELECT pw_salt FROM accounts WHERE email = ? AND deleted IS NULL').bind(email).first();
    // an address with no password gets a made-up salt that never changes, so this can't be used to find out who has an account
    const salt = a && a.pw_salt ? a.pw_salt : b64u(await hmac(env.SERVER_KEY || 'dev', 'salt:' + email)).slice(0, 22);
    return json({salt});
  },
  'POST pw/signin': async ({env, body, ip, ctx}) => {
    const email = cleanEmail(body.email), auth = blob(body.auth, 64);
    if (!email || !auth) return fail(400, 'Type your email and password.');
    if (!await limit(env, 'pwa:' + email, 8, 900) || !await limit(env, 'pwip:' + ip, 30, 900)) return slow();
    const a = await env.DB.prepare('SELECT id, pw_hash, pw_wrap FROM accounts WHERE email = ? AND deleted IS NULL').bind(email).first();
    if (!a || !a.pw_hash || !same(await sha(auth), a.pw_hash)) return fail(401, 'That email and password don’t match.');
    return signedIn(env, a.id, body.label, {pw_wrap: a.pw_wrap}, true, ctx);
  },
  'POST pw/set': async ({req, env, body}) => {
    const s = await who(req, env); if (!s) return fail(401, 'Not signed in.');
    if (!await vaultOk(req, env, s.account)) return fail(403, 'This device can’t open your data yet.');
    const salt = blob(body.pw_salt, 40), auth = blob(body.pw_auth, 64), wrap = wrapOk(String(body.pw_wrap || ''));
    if (!salt || !auth || !wrap) return fail(400, 'Bad request.');
    await env.DB.prepare('UPDATE accounts SET pw_salt = ?, pw_hash = ?, pw_wrap = ? WHERE id = ?').bind(salt, await sha(auth), wrap, s.account).run();
    return json({me: await me(env, s.account, s.id)});
  },
  'POST pw/remove': async ({req, env}) => {
    const s = await who(req, env); if (!s) return fail(401, 'Not signed in.');
    if (!await vaultOk(req, env, s.account)) return fail(403, 'This device can’t open your data yet.');
    const n = (await env.DB.prepare('SELECT COUNT(*) AS n FROM passkeys WHERE account = ?').bind(s.account).first()).n;
    if (!n) return fail(400, 'Your password is your only way to sign in. Add a passkey first.');
    await env.DB.prepare('UPDATE accounts SET pw_salt = NULL, pw_hash = NULL, pw_wrap = NULL WHERE id = ?').bind(s.account).run();
    return json({me: await me(env, s.account, s.id)});
  },
  'POST rc/set': async ({req, env, body}) => {
    const s = await who(req, env); if (!s) return fail(401, 'Not signed in.');
    if (!await vaultOk(req, env, s.account)) return fail(403, 'This device can’t open your data yet.');
    const salt = blob(body.rc_salt, 40), wrap = wrapOk(String(body.rc_wrap || ''));
    if (!salt || !wrap) return fail(400, 'Bad request.');
    await env.DB.prepare('UPDATE accounts SET rc_salt = ?, rc_wrap = ? WHERE id = ?').bind(salt, wrap, s.account).run();
    return json({me: await me(env, s.account, s.id)});
  },
  'POST name': async ({req, env, body}) => {
    const s = await who(req, env); if (!s) return fail(401, 'Not signed in.');
    const name = (str(body.name, 40) || '').trim(); if (!name) return fail(400, 'Type your name.');
    await env.DB.prepare('UPDATE accounts SET name = ? WHERE id = ?').bind(name, s.account).run();
    return json({ok: true});
  },

  /* devices */
  'POST signout': async ({req, env}) => {
    const s = await who(req, env); if (s) await env.DB.prepare('DELETE FROM sessions WHERE id = ?').bind(s.id).run();
    return json({ok: true}, 200, {'set-cookie': clearCookie});
  },
  'POST device/remove': async ({req, env, body}) => {
    const s = await who(req, env); if (!s) return fail(401, 'Not signed in.');
    const id = String(body.id || ''); if (!/^[0-9a-f]{16}$/.test(id)) return fail(400, 'Bad request.');
    await env.DB.prepare('DELETE FROM sessions WHERE account = ? AND substr(id, 1, 16) = ? AND id <> ?').bind(s.account, id, s.id).run();
    return json({me: await me(env, s.account, s.id)});
  },
  'POST account/delete': async ({req, env}) => {
    const s = await who(req, env); if (!s) return fail(401, 'Not signed in.');
    if (!await vaultOk(req, env, s.account)) return fail(403, 'This device can’t open your data yet.');
    await env.DB.prepare('UPDATE accounts SET deleted = ?, email = NULL WHERE id = ?').bind(now(), s.account).run();
    await env.DB.prepare('DELETE FROM sessions WHERE account = ?').bind(s.account).run();
    await env.DB.prepare('DELETE FROM passkeys WHERE account = ?').bind(s.account).run();
    try { await env.DB.prepare('DELETE FROM roster WHERE account = ?').bind(s.account).run(); } catch (e) {}
    return json({ok: true}, 200, {'set-cookie': clearCookie});
  },

  /* the coach board: one locked copy, with a version number so two devices never overwrite each other unseen */
  'GET board': async ({req, env, url}) => {
    const s = await who(req, env); if (!s) return fail(401, 'Not signed in.');
    const b = await env.DB.prepare('SELECT ver, at FROM boards WHERE account = ?').bind(s.account).first();
    if (!b) return json({ver: 0});
    if (url.searchParams.get('head')) return json({ver: b.ver, at: b.at});   // just the version: is there anything new?
    const o = await env.PRIV.get('b/' + s.account + '/' + pad(b.ver));
    return json({ver: b.ver, at: b.at, env: o ? JSON.parse(await o.text()) : null});
  },
  'POST board': async ({req, env, body}) => {
    const s = await who(req, env); if (!s) return fail(401, 'Not signed in.');
    if (!await vaultOk(req, env, s.account)) return fail(403, 'This device can’t open your data yet.');
    const e = body.env, base = Number(body.base) || 0;
    if (!e || typeof e !== 'object' || !blob(e.iv, 32) || !blob(e.ct, 24e6)) return fail(400, 'Bad request.');
    const cur = await env.DB.prepare('SELECT ver FROM boards WHERE account = ?').bind(s.account).first();
    const have = cur ? cur.ver : 0;
    if (have !== base) {   // someone else saved first: send theirs back to merge
      const o = have ? await env.PRIV.get('b/' + s.account + '/' + pad(have)) : null;
      return json({conflict: true, ver: have, env: o ? JSON.parse(await o.text()) : null}, 409);
    }
    const ver = have + 1, text = JSON.stringify({v: e.v || 1, z: e.z ? 1 : 0, iv: e.iv, ct: e.ct});
    await env.PRIV.put('b/' + s.account + '/' + pad(ver), text);
    const r = have
      ? await env.DB.prepare('UPDATE boards SET ver = ?, at = ?, size = ? WHERE account = ? AND ver = ?').bind(ver, now(), text.length, s.account, have).run()
      : await env.DB.prepare('INSERT OR IGNORE INTO boards (account, ver, at, size) VALUES (?, ?, ?, ?)').bind(s.account, ver, now(), text.length).run();
    if (!r.meta || !r.meta.changes) {   // lost a race in the last moment
      await env.PRIV.delete('b/' + s.account + '/' + pad(ver));
      const c2 = await env.DB.prepare('SELECT ver FROM boards WHERE account = ?').bind(s.account).first();
      const o = c2 ? await env.PRIV.get('b/' + s.account + '/' + pad(c2.ver)) : null;
      return json({conflict: true, ver: c2 ? c2.ver : 0, env: o ? JSON.parse(await o.text()) : null}, 409);
    }
    return json({ver});
  },

  /* approve a new device from one that's signed in */
  'POST ap/start': async ({env, body, ip}) => {
    if (!await limit(env, 'apip:' + ip, 12, 600)) return slow();
    const pub = blob(body.pub, 100); if (!pub) return fail(400, 'Bad request.');
    let code = '';
    for (let i = 0; i < 6 && !code; i++) { const c = digits6(); if (!await env.DB.prepare('SELECT id FROM approvals WHERE code = ? AND exp > ?').bind(c, now()).first()) code = c; }
    if (!code) return fail(503, 'Try again.');
    const id = rid(16), secret = rnd(24);
    await env.DB.prepare('INSERT INTO approvals (id, code, secret, pub, label, exp) VALUES (?, ?, ?, ?, ?, ?)').bind(id, code, await sha(secret), pub, cleanLabel(body.label), now() + 10 * MIN).run();
    return json({id, code, secret});
  },
  'POST ap/poll': async ({req, env, body}) => {
    const r = await env.DB.prepare('SELECT * FROM approvals WHERE id = ?').bind(String(body.id || '')).first();
    if (!r || !same(await sha(String(body.secret || '')), r.secret)) return fail(404, 'Not found.');
    if (r.exp < now() && !r.token) return fail(410, 'That ran out. Start again.');
    if (r.account === 'no') { await env.DB.prepare('DELETE FROM approvals WHERE id = ?').bind(r.id).run(); return fail(403, 'The other device said no.'); }
    if (!r.token) return json({wait: true});
    await env.DB.prepare('DELETE FROM approvals WHERE id = ?').bind(r.id).run();
    // already signed in here (a passkey that couldn't open the data): the new sign-in replaces the old, so the device is listed once
    const old = await who(req, env);
    if (old && old.account === r.account) await env.DB.prepare('DELETE FROM sessions WHERE id = ?').bind(old.id).run();
    const m = await me(env, r.account, await sha(r.token));
    return json({me: m, epub: r.epub, wrap: r.wrap}, 200, {'set-cookie': setCookie(r.token)});
  },
  'POST ap/find': async ({req, env, body}) => {
    const s = await who(req, env); if (!s) return fail(401, 'Not signed in.');
    if (!await limit(env, 'apf:' + s.account, 10, 600)) return slow();
    const code = String(body.code || '').replace(/\D/g, '');
    const r = await env.DB.prepare('SELECT id, pub, label FROM approvals WHERE code = ? AND exp > ? AND account IS NULL').bind(code, now()).first();
    if (!r) return fail(404, 'No device is waiting with that code. Check the code on the new device.');
    return json({id: r.id, pub: r.pub, label: r.label});
  },
  'POST ap/ok': async ({req, env, body, ctx}) => {
    const s = await who(req, env); if (!s) return fail(401, 'Not signed in.');
    if (!await vaultOk(req, env, s.account)) return fail(403, 'This device can’t open your data yet.');
    const epub = blob(body.epub, 100), wrap = wrapOk(String(body.wrap || ''));
    if (!epub || !wrap) return fail(400, 'Bad request.');
    const r = await env.DB.prepare('SELECT id, label FROM approvals WHERE id = ? AND exp > ? AND account IS NULL').bind(String(body.id || ''), now()).first();
    if (!r) return fail(410, 'That device stopped waiting. Start again on it.');
    const tok = await newSession(env, s.account, r.label);
    await env.DB.prepare('UPDATE approvals SET account = ?, epub = ?, wrap = ?, token = ?, exp = ? WHERE id = ?').bind(s.account, epub, wrap, tok, now() + 10 * MIN, r.id).run();
    if (s.email) ctx.waitUntil(sendMail(env, s.email, 'New sign-in to your burntout.app account',
      'You approved a new device on your burntout.app account: ' + (r.label || 'a device') + '\n' + new Date().toUTCString() + '\n\nIf this wasn\'t you, open Menu > Your account and remove it.').catch(() => {}));
    return json({ok: true});
  },
  'POST ap/no': async ({req, env, body}) => {
    const s = await who(req, env); if (!s) return fail(401, 'Not signed in.');
    await env.DB.prepare('UPDATE approvals SET account = ? WHERE id = ? AND account IS NULL').bind('no', String(body.id || '')).run();
    return json({ok: true});
  },

  /* a workout drafted by Claude from the coach's own words */
  'GET draft': async ({req, env}) => {
    const s = await who(req, env); if (!s) return fail(401, 'Not signed in.');
    const why = await draftWhy(env, s);
    return json({on: !why, why, max: DRAFT_MAX.brief, owner: isOwner(env, s)});
  },
  /* the owner's list of who can draft: see it, add an email, take one off */
  'GET draft/who': async ({req, env}) => {
    const s = await who(req, env); if (!s) return fail(401, 'Not signed in.');
    if (!isOwner(env, s)) return fail(403, 'Only the owner can change who drafts.');
    return json(await draftWho(env));
  },
  'POST draft/who': async ({req, env, body}) => {
    const s = await who(req, env); if (!s) return fail(401, 'Not signed in.');
    if (!isOwner(env, s)) return fail(403, 'Only the owner can change who drafts.');
    const add = body.add != null ? cleanEmail(body.add) : null, drop = body.drop != null ? cleanEmail(body.drop) : null;
    if (!add && !drop) return fail(400, body.add != null ? 'That doesn’t look like an email address.' : 'Bad request.');
    let l = await draftList(env);
    if (add && !l.includes(add)) { if (l.length >= DRAFT_LIST_MAX) return fail(400, 'The list is full (' + DRAFT_LIST_MAX + ').'); l = l.concat([add]).sort(); }
    if (drop) l = l.filter(e => e !== drop);
    await env.DB.prepare("INSERT OR REPLACE INTO settings (k, v, at) VALUES ('draft_emails', ?, ?)").bind(JSON.stringify(l), now()).run();
    return json(await draftWho(env));
  },
  'POST draft': async ({req, env, body}) => {
    const s = await who(req, env); if (!s) return fail(401, 'Sign in to your account first.');
    const why = await draftWhy(env, s); if (why) return fail(403, why);
    const brief = typeof body.brief === 'string' ? body.brief.replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, ' ').trim() : '';
    if (brief.length < 3) return fail(400, 'Say what you want in the workout first.');
    if (brief.length > DRAFT_MAX.brief) return fail(400, 'That’s too long. Keep it under ' + DRAFT_MAX.brief + ' characters.');
    if (JSON.stringify(body.moves || null).length > 80000) return fail(413, 'Too big.');
    const moves = cleanMoves(body.moves);
    if (moves.length < 10) return fail(400, 'The move library didn’t come through. Close Workouts, open it again and try once more.');
    if (!await limit(env, 'dr:' + s.account, DRAFT_DAY, 86400)) return fail(429, 'That’s ' + DRAFT_DAY + ' drafts today, which is the most. It opens again tomorrow.');
    if (!await limit(env, 'dr:all', DRAFT_ALL, 86400)) return fail(429, 'Drafting is resting for today. Try again tomorrow.');
    try { return json(await draft(env, {brief, moves, client: cleanClient(body.client)})); }
    catch (e) { if (e instanceof DraftError) return fail(e.status, e.message); throw e; }
  },

  /* linking a phone to a big screen: the screen shows 6 digits that stand for its pairing code for 10 minutes, and a phone that types
     them gets the code. No account needed. The digits only hand the pairing code over; the pairing code still guards the household.
     A code lives in pending (id "pair-" + digits), which the nightly copy leaves out.
     An empty big screen that isn't signed in also hands over the code of its waiting sign-in request (ap, from ap/start), so a signed-in
     phone that types or scans its code can sign it in too, with the phone's OK. The digits are seen in the room, the same as a QR code. */
  'POST pair/new': async ({env, body, ip}) => {
    const room = roomOk(body.room); if (!room) return fail(400, 'Bad request.');
    if (!await limit(env, 'pairn:' + ip, 120, 3600)) return slow();
    const exp = now() + 10 * MIN, had = String(body.code || '').replace(/\D/g, ''), ap = /^\d{6}$/.test(String(body.ap || '')) ? String(body.ap) : '';
    const data = JSON.stringify(ap ? {t: 'pair', room, ap} : {t: 'pair', room});
    if (had.length === 6) {   // the same screen asking again: its code lives on
      const r = await env.DB.prepare('SELECT data, exp FROM pending WHERE id = ?').bind('pair-' + had).first();
      if (r && r.exp > now() && JSON.parse(r.data).room === room) {
        await env.DB.prepare('UPDATE pending SET exp = ?, data = ? WHERE id = ?').bind(exp, data, 'pair-' + had).run();
        return json({code: had, exp});
      }
    }
    for (let i = 0; i < 6; i++) {
      const code = digits6(), id = 'pair-' + code;
      await env.DB.prepare('DELETE FROM pending WHERE id = ? AND exp < ?').bind(id, now()).run();
      const r = await env.DB.prepare('INSERT OR IGNORE INTO pending (id, data, exp) VALUES (?, ?, ?)').bind(id, data, exp).run();
      if (r.meta && r.meta.changes) return json({code, exp});
    }
    return fail(503, 'Couldn’t make a code. Try again.');
  },
  'POST pair/find': async ({env, body, ip}) => {
    const code = String(body.code || '').replace(/\D/g, '');
    if (code.length !== 6) return fail(400, 'Type the 6 digits the big screen shows.');
    if (!await limit(env, 'pairf:' + ip, 10, 600)) return slow();
    const r = await env.DB.prepare('SELECT data, exp FROM pending WHERE id = ?').bind('pair-' + code).first();
    if (!r || r.exp < now()) return fail(404, 'That code isn’t right, or it has run out. Check the big screen and try again.');
    const d = JSON.parse(r.data);
    return json(d.ap ? {room: d.room, ap: d.ap} : {room: d.room});
  },

  'POST feedback': async ({req, env, ctx, body, ip}) => {
    const kind = FB_KINDS[body.kind] ? body.kind : 'other';
    const msg = typeof body.msg === 'string' ? body.msg.replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000b-\u001f]/g, '').trim() : '';
    if (!msg) return fail(400, 'Write something first.');
    if (msg.length > 4000) return fail(400, 'That’s too long. Keep it under 4,000 letters.');
    const contact = (typeof body.contact === 'string' ? body.contact : '').replace(/[\u0000-\u001f]/g, '').trim().slice(0, 120);
    const page = (typeof body.page === 'string' ? body.page : '').replace(/[\u0000-\u001f]/g, '').slice(0, 60);
    let info = '';
    if (body.info && typeof body.info === 'object' && !Array.isArray(body.info)) {
      const o = {};
      for (const [k, v] of Object.entries(body.info).slice(0, 30)) if (/^[\w .-]{1,40}$/.test(k) && ['string', 'number', 'boolean'].includes(typeof v)) o[k] = typeof v === 'string' ? v.replace(/[\u0000-\u001f]/g, ' ').slice(0, 300) : v;
      info = JSON.stringify(o);
    }
    if (!await limit(env, 'fbip:' + ip, 8, 3600) || !await limit(env, 'fb:all', 300, 86400)) return fail(429, 'That’s a lot of feedback at once. Wait a while and try again.');
    const s = await who(req, env);
    const at = now();
    const r = await env.DB.prepare('INSERT INTO feedback (at, kind, msg, contact, page, info, account) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .bind(at, kind, msg, contact, page, info, s ? s.account : null).run();
    const id = r.meta && r.meta.last_row_id;
    const f = {id, at, kind, msg, contact, page, info, who: s ? (s.name || s.email || s.kind + ' account') : ''};
    ctx.waitUntil(mailFeedback(env, f).then(ok => ok && env.DB.prepare('UPDATE feedback SET mailed = 1 WHERE id = ?').bind(id).run()).catch(() => {}));
    return json({ok: true, id});
  },

  'GET feedback/inbox': async ({req, env, url}) => {
    const s = await who(req, env); if (!s) return fail(401, 'Not signed in.');
    if (!fbOwner(env, s)) return fail(403, 'Only the app’s owner can read feedback.');
    const done = url.searchParams.get('show') === 'done' ? 1 : 0;
    const items = (await env.DB.prepare('SELECT f.id, f.at, f.kind, f.msg, f.contact, f.page, f.info, f.mailed, f.done, a.name AS who FROM feedback f LEFT JOIN accounts a ON a.id = f.account WHERE f.done = ? ORDER BY f.at DESC LIMIT 200').bind(done).all()).results;
    const n = await env.DB.prepare('SELECT COUNT(*) AS n FROM feedback WHERE done = 0').first();
    return json({items, open: n ? n.n : 0});
  },
  'POST feedback/mark': async ({req, env, body}) => {
    const s = await who(req, env); if (!s) return fail(401, 'Not signed in.');
    if (!fbOwner(env, s)) return fail(403, 'Only the app’s owner can read feedback.');
    const id = fbId(body.id); if (!id) return fail(400, 'Bad request.');
    await env.DB.prepare('UPDATE feedback SET done = ? WHERE id = ?').bind(body.done ? 1 : 0, id).run();
    return json({ok: true});
  },
  'POST feedback/delete': async ({req, env, body}) => {
    const s = await who(req, env); if (!s) return fail(401, 'Not signed in.');
    if (!fbOwner(env, s)) return fail(403, 'Only the app’s owner can read feedback.');
    const id = fbId(body.id); if (!id) return fail(400, 'Bad request.');
    await env.DB.prepare('DELETE FROM feedback WHERE id = ?').bind(id).run();
    return json({ok: true});
  },

  /* buddy rides: a guest's ride cards, locked on the big screen with the key in the invite link (never sent here). Anyone with the
     link's id may read the locked copy; only the big screen holding the write key may change it.
     A standing link (a friend as Player 2) keeps its box 60 days after the last write, not 14. The writer is told when the friend's app
     last picked it up, and whether that app said stop (box/stop, with the reader's key, which only the two linked apps can work out). */
  'POST box': async ({env, body, ip}) => {
    const id = String(body.id || ''), wk = String(body.wk || ''), data = String(body.data || '');
    if (!BOX_ID.test(id) || !BOX_WK.test(wk) || !data || data.length > BOX_MAX || !/^[A-Za-z0-9_-]+$/.test(data)) return fail(400, 'Bad request.');
    if (!await limit(env, 'bxip:' + ip, 120, 3600)) return slow();
    const h = await sha('box:' + wk), r = await env.DB.prepare('SELECT wk, seen, stop FROM boxes WHERE id = ?').bind(id).first();
    if (r && !same(r.wk, h)) return fail(403, 'Not allowed.');
    if (!r && !await limit(env, 'bxn:' + ip, 30, 86400)) return slow();
    const days = body.days === BOX_LONG ? BOX_LONG : BOX_DAYS, rk = BOX_WK.test(String(body.rk || '')) ? await sha('boxr:' + body.rk) : null;
    await env.DB.prepare('INSERT INTO boxes (id, wk, data, exp, rk) VALUES (?1, ?2, ?3, ?4, ?5) ON CONFLICT(id) DO UPDATE SET data = ?3, exp = ?4, rk = COALESCE(boxes.rk, ?5)')
      .bind(id, h, data, now() + days * 864e5, rk).run();
    return json({ok: true, seen: r && r.seen || 0, stop: r && r.stop ? 1 : 0});
  },
  'GET box': async ({env, url, ip}) => {
    const id = String(url.searchParams.get('id') || ''); if (!BOX_ID.test(id)) return fail(400, 'Bad request.');
    if (!await limit(env, 'bxg:' + ip, 240, 3600)) return slow();
    const r = await env.DB.prepare('SELECT data, exp, seen, stop FROM boxes WHERE id = ?').bind(id).first();
    if (!r || r.exp < now()) return fail(404, 'Not found.');
    if (url.searchParams.get('s') === '1') return json({seen: r.seen || 0, stop: r.stop ? 1 : 0});   // the writer asking how the box is doing: not a pick-up
    if (!r.seen || r.seen < now() - 3600e3) await env.DB.prepare('UPDATE boxes SET seen = ? WHERE id = ?').bind(now(), id).run();
    return json({data: r.data, stop: r.stop ? 1 : 0});
  },
  'POST box/stop': async ({env, body, ip}) => {
    const id = String(body.id || ''), rk = String(body.rk || '');
    if (!BOX_ID.test(id) || !BOX_WK.test(rk)) return fail(400, 'Bad request.');
    if (!await limit(env, 'bxip:' + ip, 120, 3600)) return slow();
    const r = await env.DB.prepare('SELECT rk FROM boxes WHERE id = ?').bind(id).first();
    if (!r) return fail(404, 'Not found.');
    if (!r.rk || !same(r.rk, await sha('boxr:' + rk))) return fail(403, 'Not allowed.');
    await env.DB.prepare('UPDATE boxes SET stop = 1 WHERE id = ?').bind(id).run();
    return json({ok: true});
  },

  /* the post box: leave a locked message, or take one back (data ''). ks: several names to clear at once. */
  'POST post/put': async ({env, body, ip}) => {
    const data = typeof body.data === 'string' ? body.data : null;
    const ks = data === '' && Array.isArray(body.ks) ? body.ks.slice(0, 60) : [body.k];
    if (data == null || data.length > POST_MAX || !ks.length || ks.some(k => typeof k !== 'string' || !POST_K.test(k)) || (data && !lockedOk(data))) return fail(400, 'Bad request.');
    let box, kh = '';
    if (body.to) {   // a join request for a board: under this phone's own write key
      const id = String(body.to.id || ''), pub = String(body.to.pub || ''), wk = String(body.wk || '');
      if (!POST_ID.test(id) || !POST_PUB.test(pub) || !POST_KEY.test(wk)) return fail(400, 'Bad request.');
      box = await postIn(id, pub); kh = await sha('post-wk|' + wk);
    } else {
      const key = String(body.key || ''); if (!POST_KEY.test(key)) return fail(400, 'Bad request.');
      box = await postKey(key);
    }
    if (!await limit(env, 'pop:' + ip, 1500, 3600)) return slow();
    if (!data) {
      await env.DB.prepare('DELETE FROM post WHERE box = ?1 AND kh = ?2 AND k IN (' + inList(ks.length, 3) + ')').bind(box, kh, ...ks).run();
      return json({ok: true});
    }
    const k = ks[0], t = now();
    const have = await env.DB.prepare('SELECT 1 AS x FROM post WHERE box = ? AND k = ? AND kh = ?').bind(box, k, kh).first();
    if (!have) {   // a full box makes room by letting its oldest go
      const n = (await env.DB.prepare('SELECT COUNT(*) AS n FROM post WHERE box = ?').bind(box).first()).n;
      if (n >= POST_BOX) await env.DB.prepare('DELETE FROM post WHERE rowid IN (SELECT rowid FROM post WHERE box = ?1 ORDER BY at LIMIT ?2)').bind(box, n - POST_BOX + 1).run();
    }
    // sent again unchanged (a waiting phone does, each time it opens): it keeps its place in the line and only lives longer
    await env.DB.prepare('INSERT INTO post (box, k, kh, data, at, exp) VALUES (?1, ?2, ?3, ?4, ?5, ?6) ON CONFLICT(box, k, kh) DO UPDATE SET at = CASE WHEN post.data = ?4 THEN post.at ELSE ?5 END, data = ?4, exp = ?6')
      .bind(box, k, kh, data, t, t + POST_DAYS * 864e5).run();
    return json({ok: true});
  },
  /* the post box: read what is waiting. keys: keyed boxes, each with the time of the newest message already held (since).
     With id, pub, ts and sig instead: a board reading its join requests, and clearing the ones it has dealt with (drop). */
  'POST post/list': async ({env, body, ip}) => {
    const t = now();
    if (body.id !== undefined) {
      const id = String(body.id || ''), pub = String(body.pub || ''), ts = Number(body.ts), sig = String(body.sig || '');
      if (!POST_ID.test(id) || !POST_PUB.test(pub) || !Number.isFinite(ts) || !blob(sig, 100)) return fail(400, 'Bad request.');
      if (!await limit(env, 'pol:' + ip, 900, 3600)) return slow();
      if (Math.abs(t - ts) > 864e5) return fail(400, 'This device’s clock looks wrong. Set the date and time, then try again.');
      if (!await signedOk(pub, 'bt-post|' + id + '|' + ts, sig)) return fail(403, 'Not allowed.');
      const box = await postIn(id, pub);
      const drop = (Array.isArray(body.drop) ? body.drop : []).filter(k => typeof k === 'string' && POST_K.test(k)).slice(0, 60);
      if (drop.length) await env.DB.prepare('DELETE FROM post WHERE box = ?1 AND k IN (' + inList(drop.length, 2) + ')').bind(box, ...drop).run();
      const rows = (await env.DB.prepare('SELECT k, data, at FROM post WHERE box = ? AND exp > ? ORDER BY at LIMIT ?').bind(box, t, POST_BOX).all()).results;
      return json({items: rows});
    }
    const keys = Array.isArray(body.keys) ? body.keys : [];
    if (!keys.length || keys.length > POST_ASK || keys.some(q => !q || typeof q !== 'object' || !POST_KEY.test(String(q.key || '')))) return fail(400, 'Bad request.');
    if (!await limit(env, 'pol:' + ip, 900, 3600)) return slow();
    const boxes = await Promise.all(keys.map(q => postKey(q.key))), idx = new Map(boxes.map((b, i) => [b, i]));
    const since = keys.map(q => Math.max(0, Math.round(Number(q.since) || 0)));
    const rows = (await env.DB.prepare('SELECT box, k, data, at FROM post WHERE exp > ?1 AND (' + boxes.map((_, i) => '(box = ?' + (2 * i + 2) + ' AND at > ?' + (2 * i + 3) + ')').join(' OR ') + ') ORDER BY at LIMIT ' + (POST_ROWS + 1))
      .bind(t, ...boxes.flatMap((b, i) => [b, since[i]])).all()).results;
    // a long or heavy answer comes in parts: the asker asks again with the newest time it now holds. The cut never falls between two
    // messages of the same moment, or the second would be passed over.
    let n = 0, size = 0;
    while (n < rows.length && n < POST_ROWS && (n === 0 || size + rows[n].data.length <= POST_OUT)) size += rows[n++].data.length;
    const more = n < rows.length;
    if (more) { let m = n; while (m > 0 && rows[m - 1].at === rows[n].at) m--; if (m > 0) n = m; }
    const items = rows.slice(0, n).map(r => ({i: idx.get(r.box), k: r.k, data: r.data, at: r.at}));
    return json(more ? {items, more: true} : {items});
  },

  /* usage counts: a batch from track.js */
  'POST ev': async ({req, env, body, ip}) => {
    const dev = typeof body.dev === 'string' && EV_DEV.test(body.dev) ? body.dev : null;
    if (!dev || !Array.isArray(body.evs) || !body.evs.length || body.evs.length > EV_MAX) return fail(400, 'Bad request.');
    const t = now(), rows = [];
    for (const e of body.evs) {
      if (!e || typeof e !== 'object' || typeof e.n !== 'string' || !EV_NAME.test(e.n) || !EV_APPS.includes(e.a)) continue;
      const coach = e.a === 'coach';
      rows.push({
        at: Number.isFinite(e.t) && e.t > t - 7 * 864e5 && e.t < t + 5 * MIN ? Math.round(e.t) : t,
        house: coach ? '' : typeof e.h === 'string' && EV_HOUSE.test(e.h) ? e.h : 'd-' + dev,
        app: e.a, role: EV_ROLES.includes(e.r) ? e.r : '', name: e.n, props: evProps(e.p)
      });
    }
    if (!rows.length) return fail(400, 'Bad request.');
    if (!await limit(env, 'evip:' + ip, 120, 3600) || !await budget(env, 'ev:all', rows.length, EV_DAY, 86400)) return fail(429, 'slow');
    const s = rows.some(r => r.app === 'coach') ? await who(req, env) : null, account = s && s.kind === 'coach' ? s.account : null;
    const houses = new Map();
    for (const r of rows) {
      if (!r.house) continue;
      const h = houses.get(r.house) || {first: r.at, last: r.at, n0: null};
      h.first = Math.min(h.first, r.at); h.last = Math.max(h.last, r.at);
      if (r.name === 'open' && typeof r.props.n === 'number' && h.n0 == null) h.n0 = Math.max(0, Math.round(r.props.n));
      houses.set(r.house, h);
    }
    await env.DB.batch(rows.map(r => env.DB.prepare('INSERT INTO events (at, dev, house, account, app, role, name, props) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
      .bind(r.at, dev, r.house, r.app === 'coach' ? account : null, r.app, r.role, r.name, JSON.stringify(r.props)))
      .concat(Array.from(houses, ([h, v]) => env.DB.prepare('INSERT INTO houses (house, first, last, n0) VALUES (?1, ?2, ?3, ?4) ON CONFLICT(house) DO UPDATE SET first = MIN(first, ?2), last = MAX(last, ?3), n0 = COALESCE(n0, ?4)')
        .bind(h, v.first, v.last, v.n0))));
    return json({ok: true, n: rows.length});
  },
  /* a coach's board says which households are its clients: their made-up ids (never a name or a pairing code) and when each joined.
     The list replaces the one before, so a client taken off the board leaves the roster too. */
  'POST ev/roster': async ({req, env, body}) => {
    const s = await who(req, env); if (!s) return fail(401, 'Not signed in.');
    if (s.kind !== 'coach') return fail(403, 'Not allowed.');
    if (!Array.isArray(body.list) || body.list.length > ROSTER_MAX) return fail(400, 'Bad request.');
    const t = now(), list = new Map();
    for (const c of body.list) {
      if (!c || typeof c.h !== 'string' || !EV_HOUSE.test(c.h)) return fail(400, 'Bad request.');
      list.set(c.h, Number.isFinite(c.at) && c.at > 15e11 && c.at < t + 5 * MIN ? Math.round(c.at) : null);
    }
    if (!await limit(env, 'ros:' + s.account, 60, 3600)) return fail(429, 'slow');
    const hs = Array.from(list.keys());
    await env.DB.batch([hs.length
      ? env.DB.prepare('DELETE FROM roster WHERE account = ?1 AND house NOT IN (' + hs.map((_, i) => '?' + (i + 2)).join(', ') + ')').bind(s.account, ...hs)
      : env.DB.prepare('DELETE FROM roster WHERE account = ?1').bind(s.account)
    ].concat(Array.from(list, ([h, at]) => env.DB.prepare('INSERT INTO roster (account, house, joined, first) VALUES (?1, ?2, ?3, ?4) ON CONFLICT(account, house) DO UPDATE SET joined = COALESCE(?3, joined)')
      .bind(s.account, h, at, t))));
    return json({ok: true, n: hs.length});
  },
  /* the owner's Usage page on the coach board: totals only. tz = the owner's clock (minutes behind UTC), so weeks start on their Monday */
  'GET ev/report': async ({req, env, url}) => {
    const s = await who(req, env); if (!s) return fail(401, 'Not signed in.');
    if (!fbOwner(env, s)) return fail(403, 'Only the app’s owner can see usage.');
    const DAY = 864e5, WEEK = 7 * DAY, WEEKS = 8, t = now();
    const tz = Math.max(-840, Math.min(840, Math.round(Number(url.searchParams.get('tz')) || 0))) * MIN;
    const local = t - tz, day0 = Math.floor(local / DAY) * DAY, dow = (new Date(day0).getUTCDay() + 6) % 7;
    const base = day0 - dow * DAY + tz - (WEEKS - 1) * WEEK, t7 = t - 7 * DAY, t30 = t - 30 * DAY;
    const ok = "json_extract(props, '$.ok') = 1", cnt = "json_extract(props, '$.cnt') = 1";
    const q = (sql, ...b) => env.DB.prepare(sql).bind(...b);
    const [wk, wkNew, wkCoach, tot, fun, top, coaches, cev, cgauge, loose, kinds] = (await env.DB.batch([
      q(`SELECT CAST((at - ?1) / ${WEEK} AS INTEGER) AS w, COUNT(DISTINCT house) AS active, COUNT(DISTINCT CASE WHEN name = 'end' AND ${cnt} THEN house END) AS moved,
          SUM(name = 'start') AS starts, SUM(name = 'end' AND ${cnt}) AS counted, SUM(name = 'end' AND ${ok}) AS done
         FROM events WHERE app != 'coach' AND at >= ?1 GROUP BY w`, base),
      q(`SELECT CAST((first - ?1) / ${WEEK} AS INTEGER) AS w, COUNT(*) AS n FROM houses WHERE first >= ?1 AND COALESCE(n0, 0) = 0 GROUP BY w`, base),
      q(`SELECT CAST((at - ?1) / ${WEEK} AS INTEGER) AS w, COUNT(DISTINCT COALESCE(account, dev)) AS n FROM events WHERE app = 'coach' AND at >= ?1 GROUP BY w`, base),
      q('SELECT COUNT(*) AS total, SUM(last >= ?1) AS d7, SUM(last >= ?2) AS d30 FROM houses', t7, t30),
      q(`SELECT COUNT(*) AS n,
          SUM(EXISTS(SELECT 1 FROM events e WHERE e.house = h.house AND e.name = 'linked')) AS linked,
          SUM(EXISTS(SELECT 1 FROM events e WHERE e.house = h.house AND e.name = 'start')) AS started,
          SUM(EXISTS(SELECT 1 FROM events e WHERE e.house = h.house AND e.name = 'end' AND json_extract(e.props, '$.ok') = 1)) AS finished,
          SUM(EXISTS(SELECT 1 FROM events e WHERE e.house = h.house AND e.at >= h.first + ${DAY})) AS back
         FROM houses h WHERE h.first >= ?1 AND COALESCE(h.n0, 0) = 0`, t30),
      q(`SELECT app, json_extract(props, '$.k') AS k, SUM(name = 'start') AS starts, SUM(name = 'end' AND ${ok}) AS done, COUNT(DISTINCT house) AS houses
         FROM events WHERE app != 'coach' AND name IN ('start', 'end') AND at >= ?1 GROUP BY app, k ORDER BY starts DESC, done DESC LIMIT 15`, t30),
      q(`SELECT a.id, a.name, a.email, a.created, (SELECT MAX(x.last) FROM sessions x WHERE x.account = a.id) AS seen, b.at AS saved
         FROM accounts a LEFT JOIN boards b ON b.account = a.id WHERE a.kind = 'coach' AND a.deleted IS NULL ORDER BY a.created DESC LIMIT 200`),
      q("SELECT account, name, COUNT(*) AS n FROM events WHERE app = 'coach' AND account IS NOT NULL AND at >= ?1 GROUP BY account, name", t30),
      q("SELECT account, props, MAX(at) AS at FROM events WHERE app = 'coach' AND name = 'open' AND account IS NOT NULL GROUP BY account"),
      q("SELECT COUNT(DISTINCT dev) AS n FROM events WHERE app = 'coach' AND account IS NULL AND at >= ?1", t30),
      q('SELECT kind, COUNT(*) AS n FROM accounts WHERE deleted IS NULL GROUP BY kind')
    ])).map(r => r.results || []);
    // each coach's clients, with no names: what the board said (joined), and what that household's own counts say (the table may not be there yet)
    let ros = [];
    try {
      const done = n => `(SELECT ${n} FROM events e WHERE e.house = r.house AND e.name = 'end' AND json_extract(e.props, '$.cnt') = 1`;
      ros = (await q(`SELECT r.account, r.house, r.joined, r.first, h.last AS seen, ${done('MAX(e.at)')}) AS lastw, ${done('COUNT(*)')} AND e.at >= ?1) AS w7, ${done('COUNT(*)')} AND e.at >= ?2) AS w30
        FROM roster r JOIN accounts a ON a.id = r.account AND a.deleted IS NULL LEFT JOIN houses h ON h.house = r.house
        ORDER BY r.account, COALESCE(r.joined, r.first), r.first, r.house LIMIT 2000`, t7, t30).all()).results || [];
    } catch (e) {}
    const by = (rows, w) => rows.find(r => r.w === w) || {};
    const weeks = Array.from({length: WEEKS}, (_, w) => { const a = by(wk, w); return {t0: base + w * WEEK, active: num(a.active), moved: num(a.moved), starts: num(a.starts), counted: num(a.counted), done: num(a.done), fresh: num(by(wkNew, w).n), coaches: num(by(wkCoach, w).n)}; });
    const gauge = new Map(cgauge.map(g => { let p = {}; try { p = JSON.parse(g.props || '{}'); } catch (e) {} return [g.account, {at: g.at, clients: num(p.clients), act7: num(p.act7), wk: num(p.wk)}]; }));
    const f = fun[0] || {}, T = tot[0] || {};
    return json({
      at: t, weeks,
      houses: {total: num(T.total), d7: num(T.d7), d30: num(T.d30), coached: new Set(ros.map(r => r.house)).size},
      funnel: {n: num(f.n), linked: num(f.linked), started: num(f.started), finished: num(f.finished), back: num(f.back)},
      top: top.filter(r => r.k).map(r => ({app: r.app, k: String(r.k), starts: num(r.starts), done: num(r.done), houses: num(r.houses)})),
      coaches: coaches.map(c => { const g = gauge.get(c.id) || null, n = name => num((cev.find(e => e.account === c.id && e.name === name) || {}).n);
        return {name: c.name || 'No name yet', email: c.email || '', rows: ros.filter(r => r.account === c.id).map(r => ({joined: num(r.joined), first: num(r.first), seen: num(r.seen), lastw: num(r.lastw), w7: num(r.w7), w30: num(r.w30)})),
          created: c.created, seen: Math.max(num(c.seen), g ? g.at : 0), saved: num(c.saved), clients: g ? g.clients : null, act7: g ? g.act7 : null, wk: g ? g.wk : null, added30: n('client'), sent30: n('send')}; }),
      loose: num((loose[0] || {}).n),
      accounts: {coach: num((kinds.find(k => k.kind === 'coach') || {}).n), client: num((kinds.find(k => k.kind === 'client') || {}).n)}
    });
  },

  /* testing only */
  'GET dev/outbox': async ({env, url}) => {
    if (!env.DEV) return fail(404, 'Not found.');
    const r = await env.DB.prepare('SELECT email, subject, body, at FROM outbox WHERE email = ? ORDER BY id DESC LIMIT 1').bind(String(url.searchParams.get('email') || '').toLowerCase()).first();
    return json(r || {});
  }
};

async function regCheck(rp, pd, reg) {
  if (!reg || typeof reg.id !== 'string') return null;
  try {
    const v = await verifyRegistrationResponse({response: reg, expectedChallenge: pd.challenge, expectedOrigin: rp.origin, expectedRPID: rp.id, requireUserVerification: true});
    if (!v.verified || !v.registrationInfo) return null;
    const c = v.registrationInfo.credential;
    return {id: c.id, pub: b64u(c.publicKey), counter: c.counter || 0, transports: JSON.stringify(c.transports || reg.response && reg.response.transports || [])};
  } catch (e) { return null; }
}
const pad = n => String(n).padStart(10, '0');

/* ---------- the move from mjons.github.io: the old page posts its data locked with a key that stays in the address (after #) ---------- */
async function move(req, env, url, p) {
  const origin = req.headers.get('origin') || '';
  const from = ['https://mjons.github.io'].concat(env.DEV && env.MOVE_FROM ? String(env.MOVE_FROM).split(',') : []);
  const cors = from.includes(origin) ? {'access-control-allow-origin': origin, vary: 'origin'} : {};
  if (req.method === 'OPTIONS') return new Response(null, {status: 204, headers: Object.assign({'access-control-allow-methods': 'POST', 'access-control-allow-headers': 'content-type', 'access-control-max-age': '600'}, cors)});
  if (p === 'move' && req.method === 'POST') {
    if (!cors['access-control-allow-origin']) return fail(403, 'Not allowed.');
    if (!await limit(env, 'mvip:' + ipOf(req), 30, 3600)) return json({error: 'slow'}, 429, cors);
    const len = Number(req.headers.get('content-length') || 0);
    if (!(len > 0) || len > 95e6) return json({error: 'size'}, 413, cors);
    const id = rid(20);
    await env.PRIV.put('m/' + id, req.body, {customMetadata: {at: String(now())}});
    return json({id}, 200, cors);
  }
  const m = /^move\/([a-z0-9]{20})$/.exec(p);
  if (m && req.method === 'GET') {
    const o = await env.PRIV.get('m/' + m[1]);
    if (!o) return fail(404, 'Not found.');
    const buf = await o.arrayBuffer();
    await env.PRIV.delete('m/' + m[1]);
    return new Response(buf, {headers: {'content-type': 'application/octet-stream', 'cache-control': 'no-store'}});
  }
  return fail(404, 'Not found.');
}

/* ---------- every night: a copy of the database kept 30 days, old board copies and moves cleared, deleted accounts purged ---------- */
export async function nightly(env) {
  const t = now(), cut = t - 30 * 864e5, day = new Date(t).toISOString().slice(0, 10);
  const out = {at: t};
  for (const tb of ['accounts', 'passkeys', 'sessions', 'boards', 'settings', 'feedback']) out[tb] = (await env.DB.prepare('SELECT * FROM ' + tb).all()).results;
  await env.PRIV.put('backup/db-' + day + '.json', JSON.stringify(out));
  const each = async (prefix, fn) => { let cur; do { const l = await env.PRIV.list({prefix, cursor: cur, limit: 1000}); for (const o of l.objects) await fn(o); cur = l.truncated ? l.cursor : null; } while (cur); };
  await each('backup/', async o => { if (o.uploaded.getTime() < cut) await env.PRIV.delete(o.key); });
  await each('m/', async o => { if (o.uploaded.getTime() < t - 864e5) await env.PRIV.delete(o.key); });
  const latest = new Map((await env.DB.prepare('SELECT account, ver FROM boards').all()).results.map(b => [b.account, pad(b.ver)]));
  await each('b/', async o => { const [, acct, ver] = o.key.split('/'); if (latest.get(acct) !== ver && o.uploaded.getTime() < cut) await env.PRIV.delete(o.key); });
  // feedback whose email didn't go out (Resend down, FEEDBACK_TO not set yet): try again, a few at a time
  for (const f of (await env.DB.prepare('SELECT * FROM feedback WHERE mailed = 0 ORDER BY at LIMIT 20').all()).results) {
    if (await mailFeedback(env, f)) await env.DB.prepare('UPDATE feedback SET mailed = 1 WHERE id = ?').bind(f.id).run();
  }
  // new-coach emails that didn't go out: the same. A marker a month old is dropped (the coach is on the Usage page either way)
  try {
    for (const m of (await env.DB.prepare("SELECT k FROM settings WHERE k LIKE 'newcoach:%' ORDER BY at LIMIT 20").all()).results) await mailCoach(env, m.k.slice(COACH_MARK.length)).catch(() => {});
    await env.DB.prepare("DELETE FROM settings WHERE k LIKE 'newcoach:%' AND at < ?").bind(cut).run();
  } catch (e) {}
  const gone = (await env.DB.prepare('SELECT id FROM accounts WHERE deleted IS NOT NULL AND deleted < ?').bind(cut).all()).results;
  for (const a of gone) {
    await each('b/' + a.id + '/', async o => { await env.PRIV.delete(o.key); });
    await env.DB.batch([
      env.DB.prepare('DELETE FROM boards WHERE account = ?').bind(a.id),
      env.DB.prepare('DELETE FROM accounts WHERE id = ?').bind(a.id)
    ]);
    try { await env.DB.prepare('DELETE FROM roster WHERE account = ?').bind(a.id).run(); } catch (e) {}   // its list of clients' made-up ids
  }
  await env.DB.batch([
    env.DB.prepare('DELETE FROM sessions WHERE exp < ?').bind(t),
    env.DB.prepare('DELETE FROM codes WHERE exp < ?').bind(t),
    env.DB.prepare('DELETE FROM pending WHERE exp < ?').bind(t),
    env.DB.prepare('DELETE FROM approvals WHERE exp < ?').bind(t - 864e5),
    env.DB.prepare('DELETE FROM rl WHERE reset < ?').bind(t),
    env.DB.prepare('DELETE FROM outbox WHERE at < ?').bind(t - 7 * 864e5)
  ]);
  // usage counts older than 400 days, and households not seen in that long (the table may not be there before its migration has run)
  try { await env.DB.batch([env.DB.prepare('DELETE FROM events WHERE at < ?').bind(t - EV_KEEP), env.DB.prepare('DELETE FROM houses WHERE last < ?').bind(t - EV_KEEP)]); } catch (e) {}
  try { await env.DB.prepare('DELETE FROM boxes WHERE exp < ?').bind(t).run(); } catch (e) {}   // buddy rides' locked cards, 14 days after the last write
  try { await env.DB.prepare('DELETE FROM post WHERE exp < ?').bind(t).run(); } catch (e) {}   // the post box: messages nobody picked up in 60 days
}
