/* burntout.app accounts, on the device: sign-up and sign-in, the vault key, and keeping a board the same on every device.

   The vault key (32 random bytes) locks everything the server keeps for this account. It never goes to the server unlocked. It reaches a
   device in one of four ways, each a locked copy kept on the server:
     - a passkey: the device's lock gives a secret (WebAuthn "PRF") that unlocks one copy, so a synced passkey brings the key with it;
     - a password: stretched on the device; half is sent to sign in, the other half unlocks a copy and is never sent;
     - the recovery code: 24 characters shown once at sign-up;
     - another signed-in device: it locks a copy for the new device only (a one-time key pair, matched by a 6-digit code).
   From the vault key a device works out the key that locks the board, and a "vault proof" the server checks before any change to locked data.

   Used by Coach.html (the board, kept the same on every device), the workout phone (kind 'client': the household's workouts, backed up
   and brought back on a new phone) and the big screen (the same client account, hooks.lite: it signs in only, by a phone's OK or its own
   lock or password, and backs up just the home's keys): BTAccount.mount(sectionElement, hooks). Nothing here runs unless the page asks. */
(() => {
  'use strict';
  const HERE = location.hostname === 'burntout.app' || location.hostname === 'localhost';
  const te = new TextEncoder(), td = new TextDecoder();
  const b64u = u8 => { let s = ''; for(let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
  const unb64u = s => Uint8Array.from(atob(String(s).replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((String(s).length + 3) % 4)), c => c.charCodeAt(0));
  const rand = n => crypto.getRandomValues(new Uint8Array(n));
  const LSget = (k, d) => { try{ const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); }catch(e){ return d; } };
  const LSset = (k, v) => { try{ if(v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); }catch(e){} };

  /* ---------- crypto ---------- */
  const PRF_SALT = (async () => new Uint8Array(await crypto.subtle.digest('SHA-256', te.encode('burntout vault prf v1'))))();
  async function hkdf(bytes, info, usage){
    const k = await crypto.subtle.importKey('raw', bytes, 'HKDF', false, ['deriveKey', 'deriveBits']);
    if(usage === 'bits') return new Uint8Array(await crypto.subtle.deriveBits({name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(0), info: te.encode(info)}, k, 256));
    return crypto.subtle.deriveKey({name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(0), info: te.encode(info)}, k, {name: 'AES-GCM', length: 256}, false, ['encrypt', 'decrypt']);
  }
  // lock / unlock the 32-byte vault key with some other secret (a PRF output, half a password, the recovery code, a shared ECDH secret)
  async function wrap(vk, material){
    const key = await hkdf(material, 'bt wrap v1'), iv = rand(12);
    return JSON.stringify({iv: b64u(iv), ct: b64u(new Uint8Array(await crypto.subtle.encrypt({name: 'AES-GCM', iv}, key, vk)))});
  }
  async function unwrap(w, material){
    const o = typeof w === 'string' ? JSON.parse(w) : w, key = await hkdf(material, 'bt wrap v1');
    const vk = new Uint8Array(await crypto.subtle.decrypt({name: 'AES-GCM', iv: unb64u(o.iv)}, key, unb64u(o.ct)));
    if(vk.length !== 32) throw new Error('bad key');
    return vk;
  }
  const vaultProof = async vk => b64u(await hkdf(vk, 'bt vault proof v1', 'bits'));
  const boardKey = vk => hkdf(vk, 'bt board v1');
  async function stretch(password, saltB64, iterations, bits){
    const base = await crypto.subtle.importKey('raw', te.encode(password.normalize('NFC')), 'PBKDF2', false, ['deriveBits']);
    return new Uint8Array(await crypto.subtle.deriveBits({name: 'PBKDF2', hash: 'SHA-256', salt: unb64u(saltB64), iterations}, base, bits));
  }
  const PW_IT = 600000, RC_IT = 100000;
  async function pwParts(password, salt){ const b = await stretch(password, salt, PW_IT, 512); return {auth: b64u(b.slice(0, 32)), mat: b.slice(32)}; }
  const RC_AL = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  const newRecovery = () => Array.from(rand(24), b => RC_AL[b % 31]).join('').replace(/(.{4})(?!$)/g, '$1-');
  const rcNorm = s => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1');
  const rcMat = (code, salt) => stretch(rcNorm(code), salt, RC_IT, 256);
  async function seal(obj, key){
    let u = te.encode(JSON.stringify(obj)), z = 0;
    if(typeof CompressionStream !== 'undefined'){ try{ u = new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer()); z = 1; }catch(e){} }
    const iv = rand(12);
    return {v: 1, z, iv: b64u(iv), ct: b64u(new Uint8Array(await crypto.subtle.encrypt({name: 'AES-GCM', iv}, key, u)))};
  }
  async function unseal(env, key){
    let u = new Uint8Array(await crypto.subtle.decrypt({name: 'AES-GCM', iv: unb64u(env.iv)}, key, unb64u(env.ct)));
    if(env.z) u = new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
    return JSON.parse(td.decode(u));
  }
  // a password seen in a data leak (Have I Been Pwned; only the first 5 characters of its SHA-1 leave the device)
  async function leaked(pw){
    try{
      const h = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-1', te.encode(pw))), b => b.toString(16).padStart(2, '0')).join('').toUpperCase();
      const r = await fetch('https://api.pwnedpasswords.com/range/' + h.slice(0, 5), {headers: {'Add-Padding': 'true'}});
      if(!r.ok) return false;
      return (await r.text()).split('\n').some(l => { const [s, n] = l.trim().split(':'); return s === h.slice(5) && Number(n) > 0; });
    }catch(e){ return false; }   // offline: don't block
  }

  /* ---------- the server ---------- */
  async function api(path, body, vp){
    const h = {'x-bt': '1'}; if(body) h['content-type'] = 'application/json'; if(vp) h['x-vp'] = vp;
    let r;
    try{ r = await fetch('/api/' + path, {method: body ? 'POST' : 'GET', headers: h, body: body ? JSON.stringify(body) : undefined, credentials: 'same-origin', cache: 'no-store'}); }
    catch(e){ const x = new Error('No connection. Check the internet and try again.'); x.status = 0; throw x; }
    let j = {}; try{ j = await r.json(); }catch(e){}
    if(!r.ok){ const x = new Error(j.error || 'Something went wrong (' + r.status + ').'); x.status = r.status; x.data = j; throw x; }
    return j;
  }
  let cfgP = null;
  const config = () => cfgP || (cfgP = api('config').catch(e => { cfgP = null; throw e; }));

  /* ---------- this device: who it is, and the vault key when it has it ---------- */
  const deviceLabel = () => {
    const u = navigator.userAgent || '';
    const os = /iPhone/.test(u) ? 'iPhone' : /iPad|Macintosh.*Mobile/.test(u) || (/Macintosh/.test(u) && navigator.maxTouchPoints > 1) ? 'iPad' : /Android/.test(u) ? 'Android' : /Windows/.test(u) ? 'Windows' : /Mac OS X|Macintosh/.test(u) ? 'Mac' : /CrOS/.test(u) ? 'Chromebook' : /Linux/.test(u) ? 'Linux' : 'Device';
    const br = /Edg\//.test(u) ? 'Edge' : /SamsungBrowser/.test(u) ? 'Samsung Internet' : /Firefox|FxiOS/.test(u) ? 'Firefox' : /CriOS|Chrome\//.test(u) ? 'Chrome' : /Safari/.test(u) ? 'Safari' : 'browser';
    const home = (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone ? ', home screen' : '';
    return os + ' · ' + br + home;
  };
  const VKEY = 'bt.vault', SKEY = 'bt.sync';
  // what the account holds, in the words of the page it's on
  const WORDS = {
    coach: {save0: 'Save your board to an account, so it’s on every phone, tablet or computer you sign in on, and safe if you lose this phone.',
      out: 'Not signed in: this board is on this device only', away: 'Open the board there to save it to an account.', saved: 'All set. Your board is saved to your account.',
      inLine: 'Sign in to bring your board to this device.', coming: 'Your board is coming in.', other: 'On your other device, open the coach board, then Menu → Your account → Approve a new device, and type this code:',
      opening: 'Done. The new device is opening your board.', del: 'Delete your account? Your board stays on this device, but it’s removed from the server and from every other device’s sign-in. This can’t be undone after 30 days.',
      delDone: 'Account deleted. The board is still on this device.', outDone: 'Signed out. The board stays on this device until you clear it.', ok: 'Saved to your account'},
    client: {save0: 'Save your workouts to an account. If you lose or change phone, sign in on the new one and it all comes back: your history, plan, weights and your coach.',
      out: 'Not signed in: your workouts are on this phone only', away: 'Open the app there to save your workouts to an account.', saved: 'All set. Your workouts are saved to your account.',
      inLine: 'Sign in to bring your workouts to this phone.', coming: 'Your workouts are coming in.', other: 'On your other phone, open the app, then Menu → Your account → Approve a new device, and type this code:',
      opening: 'Done. The new phone is bringing your workouts in.', del: 'Delete your account? Your workouts stay on this phone, but the copy on the server goes, and every other phone is signed out. This can’t be undone after 30 days.',
      delDone: 'Account deleted. Your workouts are still on this phone.', outDone: 'Signed out. Your workouts stay on this phone.', ok: 'Backed up to your account'},
    screen: {out: 'Not signed in', away: 'Open the app there to sign this big screen in.', saved: 'Signed in. This big screen’s workouts are backed up.',
      inLine: 'Sign this big screen in to your account.', coming: 'Your workouts are coming in.', other: 'On your phone, open the app, then Menu → Your account → Approve a new device, and type this code:',
      opening: '', del: '', delDone: '', outDone: 'Signed out. The workouts stay on this big screen.', ok: 'Backed up to your account'}
  };
  let KIND = 'coach', W = WORDS.coach, LITE = false;
  let meNow = null;        // what the server says about the account, when signed in
  let vk = null, vp = '', bkey = null;   // the vault key, its proof, the board's key: only while this device holds the key
  let vkAcct = '';
  async function holdVault(key, acct){
    vk = key; vkAcct = acct; vp = await vaultProof(key); bkey = await boardKey(key);
    LSset(VKEY, {a: acct, k: b64u(key)});
  }
  function dropVault(){ vk = null; vp = ''; bkey = null; vkAcct = ''; LSset(VKEY, null); LSset(SKEY, null); }
  async function loadVault(){
    const v = LSget(VKEY, null);
    if(v && typeof v.a === 'string' && typeof v.k === 'string'){ try{ await holdVault(unb64u(v.k), v.a); }catch(e){ dropVault(); } }
  }

  /* ---------- passkeys ---------- */
  const pkOk = () => !!(window.PublicKeyCredential && navigator.credentials && navigator.credentials.create);
  const toCreate = o => Object.assign({}, o, {challenge: unb64u(o.challenge), user: Object.assign({}, o.user, {id: unb64u(o.user.id)}),
    excludeCredentials: (o.excludeCredentials || []).map(c => Object.assign({}, c, {id: unb64u(c.id)}))});
  const toGet = o => Object.assign({}, o, {challenge: unb64u(o.challenge), allowCredentials: (o.allowCredentials || []).map(c => Object.assign({}, c, {id: unb64u(c.id)}))});
  // only what the server needs: never the PRF secret
  const regJSON = c => ({id: c.id, rawId: b64u(new Uint8Array(c.rawId)), type: c.type, authenticatorAttachment: c.authenticatorAttachment || undefined, clientExtensionResults: {},
    response: {clientDataJSON: b64u(new Uint8Array(c.response.clientDataJSON)), attestationObject: b64u(new Uint8Array(c.response.attestationObject)),
      transports: c.response.getTransports ? c.response.getTransports() : []}});
  const authJSON = c => ({id: c.id, rawId: b64u(new Uint8Array(c.rawId)), type: c.type, authenticatorAttachment: c.authenticatorAttachment || undefined, clientExtensionResults: {},
    response: {clientDataJSON: b64u(new Uint8Array(c.response.clientDataJSON)), authenticatorData: b64u(new Uint8Array(c.response.authenticatorData)),
      signature: b64u(new Uint8Array(c.response.signature)), userHandle: c.response.userHandle ? b64u(new Uint8Array(c.response.userHandle)) : undefined}});
  const prfOut = c => { try{ const r = c.getClientExtensionResults().prf; return r && r.results && r.results.first ? new Uint8Array(r.results.first) : null; }catch(e){ return null; } };
  const pkErr = e => e && (e.name === 'NotAllowedError' || e.name === 'AbortError') ? new Error('Cancelled. Tap the button to try again.')
    : e && e.name === 'InvalidStateError' ? new Error('This device already has a passkey for this account.') : e;
  async function pkCreate(options){
    const pub = toCreate(options); pub.extensions = Object.assign({}, pub.extensions, {prf: {eval: {first: await PRF_SALT}}});
    let c; try{ c = await navigator.credentials.create({publicKey: pub}); }catch(e){ throw pkErr(e); }
    let ex = {}; try{ ex = c.getClientExtensionResults() || {}; }catch(e){}
    return {c, json: regJSON(c), prf: prfOut(c), prfOn: !!(ex.prf && (ex.prf.enabled || ex.prf.results))};
  }
  // ask an existing passkey for its PRF secret only (no server: the challenge is local and nothing is sent)
  async function pkPrf(credId){
    try{
      const c = await navigator.credentials.get({publicKey: {challenge: rand(32), allowCredentials: [{type: 'public-key', id: unb64u(credId)}], userVerification: 'required', timeout: 120000,
        extensions: {prf: {eval: {first: await PRF_SALT}}}}});
      return prfOut(c);
    }catch(e){ return null; }
  }

  /* ---------- account actions ---------- */
  let pendingPrf = null;   // signed in with a passkey whose PRF secret had no locked copy yet: add one once the vault is open {cred, prf}
  async function afterUnlock(){
    if(pendingPrf && vk){ const p = pendingPrf; pendingPrf = null; try{ await api('pk/wrap', {id: p.cred, prf_wrap: await wrap(vk, p.prf)}, vp); }catch(e){} }
    try{ meNow = (await api('me')).me; }catch(e){}
    Sync.kick(true);
  }
  let prfHere = false;   // the last passkey made here carries the vault key (so a lost phone isn't a lost account)
  async function signUp(o){   // o: {ticket, name, method: 'passkey'|'password', password, ts}; no ticket: a client with the phone's lock alone
    const key = rand(32), proof = await vaultProof(key), rc = newRecovery(), rcSalt = b64u(rand(16));
    const body = {ticket: o.ticket || undefined, kind: KIND, name: o.name, label: deviceLabel(), vp: proof, rc_salt: rcSalt, rc_wrap: await wrap(key, await rcMat(rc, rcSalt))};
    let r, cred = '', needPrf = false; prfHere = false;
    if(o.method === 'passkey'){
      const reg = await api('pk/reg', o.ticket ? {ticket: o.ticket, name: o.name} : {kind: 'client', name: o.name, ts: o.ts});
      const pk = await pkCreate(reg.options);
      body.method = 'passkey'; body.rid = reg.rid; body.reg = pk.json;
      if(pk.prf){ body.prf_wrap = await wrap(key, pk.prf); prfHere = true; } else needPrf = true;
      r = await api('signup', body); cred = r.cred || pk.json.id;
    } else {
      const salt = b64u(rand(16)), parts = await pwParts(o.password, salt);
      Object.assign(body, {method: 'password', pw_salt: salt, pw_auth: parts.auth, pw_wrap: await wrap(key, parts.mat)});
      r = await api('signup', body);
    }
    meNow = r.me; await holdVault(key, r.me.id);
    if(needPrf){ const prf = await pkPrf(cred); if(prf){ try{ await api('pk/wrap', {id: cred, prf_wrap: await wrap(key, prf)}, vp); prfHere = true; }catch(e){} } }
    try{ meNow = (await api('me')).me; }catch(e){}
    Sync.kick(true);
    return rc;
  }
  async function signInPasskey(){
    const a = await api('pk/auth', {});
    const pub = toGet(a.options); pub.extensions = {prf: {eval: {first: await PRF_SALT}}};
    let c; try{ c = await navigator.credentials.get({publicKey: pub}); }catch(e){ throw pkErr(e); }
    const r = await api('pk/verify', {rid: a.rid, resp: authJSON(c), label: deviceLabel()});
    meNow = r.me; if(vkAcct && vkAcct !== r.me.id) dropVault();
    rcLocked = r.rc_wrap ? {salt: r.rc_salt, wrap: r.rc_wrap} : null;
    const prf = prfOut(c);
    if(r.prf_wrap && prf){ try{ await holdVault(await unwrap(r.prf_wrap, prf), r.me.id); await afterUnlock(); return true; }catch(e){} }
    if(prf && !r.prf_wrap) pendingPrf = {cred: r.cred || c.id, prf};
    return !!vk;   // false: signed in, but this device still needs the recovery code or another device's OK
  }
  async function signInPassword(email, password){
    const {salt} = await api('pw/salt', {email});
    const parts = await pwParts(password, salt);
    const r = await api('pw/signin', {email, auth: parts.auth, label: deviceLabel()});
    meNow = r.me; if(vkAcct && vkAcct !== r.me.id) dropVault();
    await holdVault(await unwrap(r.pw_wrap, parts.mat), r.me.id); await afterUnlock();
    return true;
  }
  let rcLocked = null;   // after an email sign-in: the recovery code's locked copy
  async function signInEmail(ticket){
    const r = await api('signin/email', {ticket, label: deviceLabel()});
    meNow = r.me; if(vkAcct && vkAcct !== r.me.id) dropVault();
    rcLocked = r.rc_wrap ? {salt: r.rc_salt, wrap: r.rc_wrap} : null;
    return !!vk;
  }
  async function unlockRecovery(code){
    if(!rcLocked) throw new Error('Sign in again first.');
    let key; try{ key = await unwrap(rcLocked.wrap, await rcMat(code, rcLocked.salt)); }catch(e){ throw new Error('That recovery code doesn’t match. Check it and try again.'); }
    await holdVault(key, meNow.id); rcLocked = null; await afterUnlock();
  }
  // approval, on the new device: a one-time key pair; the code shown is how the other device finds it
  const EC = {name: 'ECDH', namedCurve: 'P-256'};
  const fp = async pubB64 => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', unb64u(pubB64))).slice(0, 3), b => b.toString(16).padStart(2, '0')).join('').toUpperCase().replace(/(.{3})/, '$1 ');
  async function shared(priv, pubB64){
    const pub = await crypto.subtle.importKey('raw', unb64u(pubB64), EC, false, []);
    return new Uint8Array(await crypto.subtle.deriveBits({name: 'ECDH', public: pub}, priv, 256));
  }
  let ask = null;
  async function askStart(){
    askStop();
    const kp = await crypto.subtle.generateKey(EC, false, ['deriveBits']);
    const pub = b64u(new Uint8Array(await crypto.subtle.exportKey('raw', kp.publicKey)));
    const r = await api('ap/start', {pub, label: deviceLabel()});
    ask = {id: r.id, secret: r.secret, code: r.code, priv: kp.privateKey, fp: await fp(pub), until: Date.now() + 10 * 60e3};
    return ask;
  }
  function askStop(){ if(ask && ask.t) clearTimeout(ask.t); ask = null; }
  // waits for the other device's OK, whether or not the page shows it (the big screen keeps a request open while its Connect code shows)
  function askWatch(){
    const a = ask; if(!a || a.t) return;
    const back = () => meNow ? 'unlock' : LITE ? 'home' : 'in';
    const tick = async () => {
      if(ask !== a) return;
      try{ if(await askPoll()){ go('home'); say((LITE ? 'Signed in. ' : 'Approved. ') + W.coming); if(H.onApproved) try{ H.onApproved(); }catch(e){} return; } }
      catch(e){ if(e.status === 403 || e.status === 410 || e.status === 404){ askStop(); if(ui.step === 'ask' || (LITE && ui.step === 'home')) go(back(), {err: e.message}); return; } }
      if(ask === a){ if(Date.now() > a.until){ askStop(); if(ui.step === 'ask') go(back(), {err: 'That ran out. Start again.'}); else if(LITE && ui.step === 'home') render(); return; } a.t = setTimeout(tick, 2500); }
    };
    a.t = setTimeout(tick, 2500);
  }
  async function askPoll(){   // resolves true once approved; false while waiting
    if(!ask) throw new Error('Start again.');
    const r = await api('ap/poll', {id: ask.id, secret: ask.secret});
    if(r.wait) return false;
    const key = await unwrap(r.wrap, await shared(ask.priv, r.epub));
    meNow = r.me; await holdVault(key, r.me.id); askStop(); await afterUnlock();
    return true;
  }
  // approval, on the signed-in device
  async function approveFind(code){ const r = await api('ap/find', {code}); r.fp = await fp(r.pub); return r; }
  async function approveOk(req){
    if(!vk) throw new Error('This device can’t open your data.');
    const kp = await crypto.subtle.generateKey(EC, true, ['deriveBits']);
    const epub = b64u(new Uint8Array(await crypto.subtle.exportKey('raw', kp.publicKey)));
    await api('ap/ok', {id: req.id, epub, wrap: await wrap(vk, await shared(kp.privateKey, req.pub))}, vp);
  }
  async function addPasskey(){
    const reg = await api('pk/reg', {});
    const pk = await pkCreate(reg.options);
    const body = {rid: reg.rid, reg: pk.json, label: deviceLabel()};
    if(pk.prf) body.prf_wrap = await wrap(vk, pk.prf);
    const r = await api('pk/add', body, vp); meNow = r.me;
    if(!pk.prf){ const prf = await pkPrf(r.cred || pk.json.id); if(prf){ try{ await api('pk/wrap', {id: r.cred || pk.json.id, prf_wrap: await wrap(vk, prf)}, vp); meNow = (await api('me')).me; }catch(e){} } }
  }
  async function setPassword(password){
    const salt = b64u(rand(16)), parts = await pwParts(password, salt);
    meNow = (await api('pw/set', {pw_salt: salt, pw_auth: parts.auth, pw_wrap: await wrap(vk, parts.mat)}, vp)).me;
  }
  async function newRecoveryCode(){
    const rc = newRecovery(), salt = b64u(rand(16));
    meNow = (await api('rc/set', {rc_salt: salt, rc_wrap: await wrap(vk, await rcMat(rc, salt))}, vp)).me;
    return rc;
  }
  async function addEmail(ticket){ meNow = (await api('email/set', {ticket})).me; }
  async function signOut(){ try{ await api('signout', {}); }catch(e){} meNow = null; dropVault(); Sync.reset(); }

  /* ---------- keeping a board the same everywhere ----------
     The board is some localStorage keys (hooks.keys). After each sync this device remembers a short hash of every value it last agreed
     with the server, so when both sides changed it can tell who changed what: a whole value, or an item in a list (clients by room,
     workouts by id). Sessions in a history list are joined. When the same thing changed on both sides, this device's copy wins.
     A device signing in for the first time has no such memory: then the account's copy wins, and what is only on the device is added. */
  const hash = s => { if(s == null) return '-'; let a = 0x811c9dc5, b = 0x9747b28c; for(let i = 0; i < s.length; i++){ const c = s.charCodeAt(i); a = Math.imul(a ^ c, 16777619); b = Math.imul(b ^ c, 2246822507) ^ (b >>> 13); } return (a >>> 0).toString(16) + (b >>> 0).toString(16); };
  const parse = (s, d) => { try{ const v = JSON.parse(s); return v == null ? d : v; }catch(e){ return d; } };
  function baseOf(vals, spec){
    const w = {}, l = {};
    Object.keys(vals).forEach(k => { w[k] = hash(vals[k]);
      if(spec[k] && spec[k].list){ const m = {}; (Array.isArray(parse(vals[k], [])) ? parse(vals[k], []) : []).forEach(x => { if(x && x[spec[k].list] != null) m[x[spec[k].list]] = hash(JSON.stringify(x)); }); l[k] = m; } });
    return {w, l};
  }
  function merge(L, R, B, keys, spec){
    const out = {};
    keys.forEach(k => {
      const sp = spec[k] || {}, l = L[k], r = R[k];
      if(l === r){ out[k] = l; return; }
      if(sp.list){
        const id = sp.list, la = parse(l, []), ra = parse(r, []), base = (B && B.l && B.l[k]) || null;
        const lm = new Map((Array.isArray(la) ? la : []).filter(x => x && x[id] != null).map(x => [x[id], x])), rm = new Map((Array.isArray(ra) ? ra : []).filter(x => x && x[id] != null).map(x => [x[id], x]));
        // the server's order first, then what is only here: two devices then come out with the same list, not each its own order
        const res = [];
        rm.forEach((y, i) => {
          const bh = base && base[i];
          if(lm.has(i)){ const x = lm.get(i); res.push(!base && sp.at ? ((x[sp.at] || 0) > (y[sp.at] || 0) ? x : y) : !base || hash(JSON.stringify(x)) === bh ? y : x); }   // changed here (or both): this device's copy. A device that never synced (no base): the account's copy, or the newer of the two where items carry a time (spec.at)
          else if(!(bh && hash(JSON.stringify(y)) === bh)) res.push(y);   // removed here and not changed there since: drop
        });
        lm.forEach((x, i) => { if(rm.has(i)) return; const bh = base && base[i]; if(!(bh && hash(JSON.stringify(x)) === bh)) res.push(x); });   // new here, or changed here after the other side removed it: keep
        out[k] = l == null && r == null ? undefined : JSON.stringify(res);
        return;
      }
      if(sp.arr){   // entries by time (a log): joined, newest first; this device's copy of the same entry wins
        const at = sp.arr, by = new Map();
        [r, l].forEach(v => { const a = parse(v, []); (Array.isArray(a) ? a : []).forEach(x => { if(x && x[at] != null) by.set(x[at], x); }); });
        out[k] = l == null && r == null ? undefined : JSON.stringify(Array.from(by.values()).sort((a, b) => (b[at] || 0) - (a[at] || 0)).slice(0, sp.max || 200));
        return;
      }
      if(sp.hist){
        const at = sp.hist, lo = parse(l, {}), ro = parse(r, {}), res = {};
        new Set(Object.keys(ro || {}).concat(Object.keys(lo || {}))).forEach(room => {
          const by = new Map(); (Array.isArray(ro[room]) ? ro[room] : []).forEach(x => x && by.set(x[at], x)); (Array.isArray(lo[room]) ? lo[room] : []).forEach(x => x && by.set(x[at], x));
          res[room] = Array.from(by.values()).sort((a, b) => (b[at] || 0) - (a[at] || 0)).slice(0, sp.max || 240);
        });
        out[k] = l == null && r == null ? undefined : JSON.stringify(res);
        return;
      }
      const bh = B && B.w ? B.w[k] : undefined;
      // unchanged here: theirs. Unchanged there: ours. Both changed: ours. A device that never synced with this account: the account's copy, if it has one
      out[k] = !(B && B.w) ? (r != null ? r : l) : hash(l) === bh ? r : hash(r) === bh ? l : (l != null ? l : r);
    });
    return out;
  }
  // a backup's merge: what is on the server joined with what is here; nothing is taken away, and this device's copy of anything wins
  function union(L, R, keys, spec){
    const out = {};
    keys.forEach(k => {
      const sp = spec[k] || {}, l = L[k], r = R[k];
      if(l === r || r == null){ out[k] = l; return; }
      if(l == null){ out[k] = r; return; }
      if(sp.list){
        const id = sp.list, la = parse(l, []), ra = parse(r, []), lm = new Map((Array.isArray(la) ? la : []).filter(x => x && x[id] != null).map(x => [x[id], x]));
        // items that carry a time (spec.at, a phone's ratings): the newer of the two, so two phones on one account settle on the same answer
        const res = (Array.isArray(ra) ? ra : []).filter(y => y && y[id] != null).map(y => { if(!lm.has(y[id])) return y; const x = lm.get(y[id]); return sp.at && (y[sp.at] || 0) > (x[sp.at] || 0) ? y : x; });
        lm.forEach((x, i) => { if(!res.some(y => y[id] === i)) res.push(x); });
        out[k] = JSON.stringify(res); return;
      }
      if(sp.arr || sp.hist){ out[k] = merge({[k]: l}, {[k]: r}, null, [k], spec)[k]; return; }
      out[k] = l;
    });
    return out;
  }
  const Sync = (() => {
    let hooks = null, st = LSget(SKEY, null), busy = false, last = {}, quietAt = 0, timer = 0, headAt = 0, state = 'idle', stAt = 0, waitMerge = null, savedAt = 0;
    // a backup made by a device that holds only some of the keys (the big screen): the rest of what the account holds goes back untouched
    let foreign = {};
    const keepForeign = b => { foreign = {}; if(b && b.keys) Object.keys(b.keys).forEach(n => { if(!hooks.keys.includes(n) && typeof b.keys[n] === 'string') foreign[n] = b.keys[n]; }); };
    const tell = (s) => { state = s; stAt = Date.now(); if(hooks && hooks.status) try{ hooks.status(s); }catch(e){} paintStatus(); };
    const read = () => { const o = {}; hooks.keys.forEach(k => { let v = null; try{ v = localStorage.getItem(k); }catch(e){} o[k] = v == null ? undefined : v; }); return o; };
    const save = s => { st = s; LSset(SKEY, s); };
    function write(vals){
      const changed = [];
      hooks.keys.forEach(k => { let cur = null; try{ cur = localStorage.getItem(k); }catch(e){} const v = vals[k] == null ? null : vals[k];
        if(cur !== v){ changed.push(k); try{ if(v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); }catch(e){} } });
      if(changed.length && hooks.refresh) try{ hooks.refresh(changed); }catch(e){ console.warn(e); }
      return changed;
    }
    const pack = vals => { const k = hooks.mode === 'backup' ? Object.assign({}, foreign) : {}; hooks.keys.forEach(n => { if(vals[n] != null) k[n] = vals[n]; }); return {v: 1, t: 'board', at: Date.now(), keys: k}; };
    const unpack = b => { const o = {}; hooks.keys.forEach(n => { o[n] = b && b.keys && typeof b.keys[n] === 'string' ? b.keys[n] : undefined; }); return o; };
    async function push(vals, base){
      for(let i = 0; i < 4; i++){
        try{
          const r = await api('board', {base, env: await seal(pack(vals), bkey)}, vp);
          save({a: vkAcct, ver: r.ver, h: baseOf(vals, hooks.spec || {})}); last = vals; return true;
        }catch(e){
          if(e.status !== 409) throw e;
          const remote = e.data && e.data.env ? unpack(await unseal(e.data.env, bkey)) : {};
          vals = merge(vals, remote, st && st.a === vkAcct ? st.h : null, hooks.keys, hooks.spec || {});
          write(vals); vals = read(); base = e.data.ver;
        }
      }
      return false;
    }
    // Backup (a client's phone): each device sends its own copy, joined with what's there, and never takes another device's changes,
    // except once: the first time it opens the account, it brings the account's copy in (a new phone gets everything back).
    async function pushB(local, base){
      let vals = local;
      if(hooks.partial){   // read what's there first, so the keys this device doesn't hold go back as they were
        const r = await api('board'), dec = r.env ? await unseal(r.env, bkey) : null;
        keepForeign(dec);
        if((r.ver || 0) !== base){ vals = union(local, unpack(dec), hooks.keys, hooks.spec || {}); base = r.ver || 0; }
      }
      for(let i = 0; i < 4; i++){
        try{
          const r = await api('board', {base, env: await seal(pack(vals), bkey)}, vp);
          save({a: vkAcct, ver: r.ver, h: baseOf(local, hooks.spec || {})}); last = local; savedAt = Date.now(); return true;
        }catch(e){
          if(e.status !== 409) throw e;
          const dec = e.data && e.data.env ? await unseal(e.data.env, bkey) : null, remote = unpack(dec);
          keepForeign(dec);
          vals = union(local, remote, hooks.keys, hooks.spec || {}); base = e.data.ver;
        }
      }
      return false;
    }
    async function runB(local, force, now){
      let remoteVer = null;
      if(force || now - headAt > 30000 || !st.ver){ headAt = now; remoteVer = (await api('board?head=1')).ver || 0; }
      if(!st.ver && remoteVer > 0){
        tell('syncing');
        const r = await api('board');
        const dec = r.env ? await unseal(r.env, bkey) : null, remote = dec ? unpack(dec) : {};
        keepForeign(dec);
        const mine = hooks.hasData ? !!hooks.hasData() : false;   // this phone has its own workouts: keep them, and add the account's
        const merged = mine ? union(local, remote, hooks.keys, hooks.spec || {}) : merge(local, remote, null, hooks.keys, hooks.spec || {});
        const after0 = {}; hooks.keys.forEach(k => { after0[k] = merged[k]; });
        save({a: vkAcct, ver: r.ver, h: baseOf(after0, hooks.spec || {})});
        savedAt = r.at || Date.now();
        write(merged); const after = read(); last = after;
        if(!hooks.keys.every(k => after[k] === remote[k])) await pushB(after, r.ver);
        tell('saved'); return;
      }
      const base = st.h ? st.h.w : null;
      const differs = !base || hooks.keys.some(k => hash(local[k]) !== base[k]);
      const hasAny = hooks.keys.some(k => local[k] != null);
      if(differs && hasAny && (force || now - quietAt > 2500)){ tell('saving'); await pushB(local, st.ver); tell('saved'); }
      else if(state !== 'saved' && state !== 'saving' && !differs) tell('saved');
    }
    async function run(force){
      if(busy || !hooks || !vk || !meNow) return;
      if(hooks.busy && hooks.busy()){ return; }
      busy = true;
      try{
        if(!st || st.a !== vkAcct) save({a: vkAcct, ver: 0, h: null});
        if(hooks.mode === 'backup'){
          const local = read(); if(hooks.keys.some(k => local[k] !== last[k])){ last = local; quietAt = Date.now(); }
          await runB(local, force, Date.now()); return;
        }
        const local = read(), changed = hooks.keys.some(k => local[k] !== last[k]);
        if(changed){ last = local; quietAt = Date.now(); }
        const now = Date.now();
        let remoteVer = null;
        if(force || now - headAt > 30000){ headAt = now; remoteVer = (await api('board?head=1')).ver || 0; }
        if(remoteVer != null && remoteVer > st.ver){
          tell('syncing');
          const r = await api('board');
          const remote = r.env ? unpack(await unseal(r.env, bkey)) : {};
          const merged = merge(local, remote, st.ver ? st.h : null, hooks.keys, hooks.spec || {});
          write(merged); const after = read();
          save({a: vkAcct, ver: r.ver, h: baseOf(remote, hooks.spec || {})}); last = after;
          const same = hooks.keys.every(k => after[k] === remote[k]);
          if(!same) await push(after, r.ver);
          tell('saved');
        } else {
          const base = st.h ? st.h.w : null;
          const differs = !base || hooks.keys.some(k => hash(local[k]) !== base[k]);
          const hasAny = hooks.keys.some(k => local[k] != null);
          if(differs && (hasAny || st.ver) && (force || now - quietAt > 2500)){ tell('saving'); await push(local, st.ver); tell('saved'); }
          else if(state !== 'saved' && state !== 'saving' && !differs) tell('saved');
        }
      }catch(e){
        if(e.status === 401){ meNow = null; tell('out'); }
        else if(e.status === 403){ dropVault(); tell('locked'); }
        else tell(e.status === 0 ? 'offline' : 'error');
      }finally{ busy = false; }
    }
    function loop(){ clearTimeout(timer); timer = setTimeout(() => { if(!document.hidden) run(false).finally(loop); else loop(); }, 3000); }
    document.addEventListener('visibilitychange', () => { if(!document.hidden){ headAt = 0; run(true); } });
    addEventListener('online', () => { headAt = 0; run(true); });
    return {
      attach(h){ hooks = h; last = {}; loop(); },
      kick(force){ headAt = 0; return run(!!force); },
      reset(){ st = null; last = {}; foreign = {}; savedAt = 0; LSset(SKEY, null); tell('idle'); },
      get state(){ return state; }, get at(){ return stAt; }, get ver(){ return st ? st.ver : 0; }, get savedAt(){ return savedAt; }
    };
  })();

  /* ---------- the "Your account" page ---------- */
  let root = null, H = {}, ui = {step: 'home'}, tsId = null, tsTok = '', started = false;
  const el = (t, a, ...kids) => { const e = document.createElement(t); if(a) Object.keys(a).forEach(k => { if(k === 'on') Object.keys(a.on).forEach(ev => e.addEventListener(ev, a.on[ev])); else if(k === 'text') e.textContent = a.text; else if(a[k] != null && a[k] !== false) e.setAttribute(k, a[k] === true ? '' : a[k]); }); kids.flat().forEach(c => { if(c != null && c !== false) e.append(c.nodeType ? c : String(c)); }); return e; };
  const btn = (text, on, pri, id) => el('button', {type: 'button', class: pri ? 'pri' : null, id, on: {click: on}}, text);
  const say = (m) => { if(H.toast) H.toast(m); };
  const go = (step, extra) => { ui = Object.assign({}, extra || {}, {step}); render(); };
  const ago = t => { if(!t) return ''; const m = Math.round((Date.now() - t) / 60000); return m < 2 ? 'just now' : m < 60 ? m + ' minutes ago' : m < 1440 ? Math.round(m / 60) + ' hours ago' : new Date(t).toLocaleDateString([], {day: 'numeric', month: 'short', year: 'numeric'}); };
  function statusText(){
    if(!HERE) return 'Accounts work on burntout.app';
    if(!meNow) return W.out;
    if(!vk) return 'Signed in, but this device can’t open your data yet';
    const s = Sync.state;
    if(LITE && !(s === 'saving' || s === 'syncing' || s === 'offline' || s === 'error')){ const t = Sync.savedAt || (meNow.board && meNow.board.at) || 0; return W.ok + (t ? ' · saved ' + ago(t) : ''); }
    return s === 'saving' || s === 'syncing' ? 'Saving…' : s === 'offline' ? 'Offline: saves when you’re back online' : s === 'error' ? 'Couldn’t save just now; trying again' : W.ok + (meNow.email ? ' · ' + meNow.email : '');
  }
  function paintStatus(){ const s = statusText(); document.querySelectorAll('[data-acct-status]').forEach(n => { if(n.textContent !== s) n.textContent = s; }); if(H.onStatus) try{ H.onStatus(!!meNow, !!vk); }catch(e){} }
  async function busyRun(btnEl, fn){
    const was = btnEl ? btnEl.textContent : ''; if(btnEl){ btnEl.disabled = true; btnEl.textContent = 'One moment…'; }
    try{ await fn(); }catch(e){ ui.err = e && e.message || String(e); render(); }
    finally{ if(btnEl && btnEl.isConnected){ btnEl.disabled = false; btnEl.textContent = was; } }
  }
  async function turnstile(box){
    const c = await config().catch(() => ({}));
    if(!c.turnstile){ tsTok = 'none'; return; }
    await new Promise((res) => {
      if(window.turnstile) return res();
      const s = document.createElement('script'); s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'; s.async = true; s.onload = res; s.onerror = res; document.head.appendChild(s);
    });
    if(!window.turnstile){ tsTok = ''; return; }
    tsTok = '';
    try{ tsId = window.turnstile.render(box, {sitekey: c.turnstile, appearance: 'interaction-only', callback: t => { tsTok = t; }, 'expired-callback': () => { tsTok = ''; }}); }catch(e){}
  }
  const tsWait = async () => { for(let i = 0; i < 60 && !tsTok; i++) await new Promise(r => setTimeout(r, 250)); return tsTok; };
  const tsReset = () => { tsTok = ''; try{ if(window.turnstile && tsId != null) window.turnstile.reset(tsId); }catch(e){} };

  function field(id, label, attrs){ return el('label', {class: 'ac-f', for: id}, el('span', null, label), el('input', Object.assign({id}, attrs))); }
  const val = id => { const e = document.getElementById(id); return e ? e.value : ''; };
  const errBox = () => ui.err ? el('p', {class: 'ac-err', role: 'alert'}, ui.err) : null;
  const linkPrivacy = () => el('p', {class: 'ac-fine'}, 'How your data is kept: ', el('a', {href: 'privacy.html', target: '_blank', rel: 'noopener'}, 'privacy'), '.');

  function render(){
    if(!root) return;
    const err = ui.err; ui.err = '';
    const out = [];
    const S = ui.step;
    if(!HERE){
      out.push(el('p', null, 'Accounts work on burntout.app. ' + W.away));
    } else if(LITE && S === 'home' && !meNow){
      // the big screen, not signed in: a signed-in phone lets it in (the QR or the code), or it signs in itself. Accounts are made on a phone.
      const a = ask && Date.now() < ask.until ? ask : null;
      out.push(el('p', null, 'Sign this big screen in to your home’s account. It then backs up the workouts it holds, and a new big screen gets them back.'),
        el('h3', null, 'With your phone'),
        el('div', {class: 'ac-scan'}, a ? el('div', {class: 'ac-qr', id: 'ac-qr'}) : null,
          el('div', null,
            el('p', null, a ? 'On a phone that’s signed in, point its camera at the code, or open Menu → Your account → Approve a new device and type:' : 'Your phone lets this big screen in. It needs to be signed in to your account.'),
            a ? el('p', {class: 'ac-code', id: 'ac-askcode'}, a.code.slice(0, 3) + ' ' + a.code.slice(3)) : null,
            a ? el('p', {class: 'ac-fine'}, 'The phone shows this screen as “' + deviceLabel() + '” with the check letters ' + a.fp + '. Waiting…')
              : el('div', {class: 'row'}, btn('Show the code', e => busyRun(e.target, async () => { await askStart(); askWatch(); render(); }), true, 'ac-scan-go')))),
        el('h3', null, 'Or on this screen'),
        el('div', {class: 'row'}, btn('Use this screen’s lock or a password', () => go('in'), false, 'ac-in')),
        el('p', {class: 'ac-fine'}, 'No account yet? Make one on your phone: Menu → Your account. Accounts are made on a phone.'));
      if(a) askWatch();
    } else if(LITE && S === 'home' && meNow && vk){
      // the big screen, signed in: who, when it last saved, and Sign out. The rest of the account is looked after on a phone.
      out.push(el('p', {class: 'ac-who'}, el('b', null, meNow.name || 'Your account')),
        el('p', {class: 'ac-st', 'data-acct-status': ''}, statusText()),
        el('p', {class: 'ac-fine'}, 'This big screen backs up its workouts, plan and settings to the account. Approving phones, recovery codes and passwords are on your phone: Menu → Your account.'),
        el('div', {class: 'row'}, btn('Sign out', e => busyRun(e.target, async () => { await signOut(); go('home'); say(W.outDone); }), false, 'ac-out')));
    } else if((S === 'home' || S === 'join') && !meNow && KIND === 'client'){
      // a client: the phone's lock alone (no email, nothing to type), or a password with an email
      if(S === 'join') out.push(el('p', null, el('b', null, 'One more step, if you like: keep your workouts safe.')));
      out.push(el('p', null, W.save0),
        el('div', {id: 'ac-ts', class: 'ac-ts'}),
        pkOk() ? el('div', {class: 'ac-opt'}, btn('Use my phone’s lock', e => busyRun(e.target, async () => {
          const ts = await tsWait();
          if(!ts) throw new Error(document.querySelector('#ac-ts iframe') ? 'Tick the “Verify you are human” box above, then tap the button again.' : 'The robot check didn’t load. Check the connection and try again.');
          const name = (H.name ? H.name() : '') || 'Me';
          let rc; try{ rc = await signUp({name, method: 'passkey', ts}); }finally{ tsReset(); }
          go('rc', {rc, fresh: true, skip: prfHere});
        }), true, 'ac-cpk'), el('p', {class: 'ac-fine'}, 'Face, fingerprint, or the PIN you unlock your phone with. No email, nothing to remember. Your face never leaves the phone.')) : null,
        el('div', {class: 'ac-opt'}, btn('Use a password instead', () => go('new-email', {pw: 1}), !pkOk(), 'ac-cpw'), el('p', {class: 'ac-fine'}, 'With your email, so you can get back in if you lose this phone.')),
        el('div', {class: 'row'}, btn('I already have an account: sign in', () => go('in'), false, 'ac-in'), S === 'join' ? btn('Not now', () => { go('home'); if(H.later) H.later(); }, false, 'ac-later') : null),
        el('p', {class: 'ac-fine'}, 'Everything is locked on your phone before it’s saved. Not even burntout.app can read it.'), linkPrivacy());
      setTimeout(() => { const b = document.getElementById('ac-ts'); if(b) turnstile(b); }, 0);
    } else if(S === 'home' && !meNow){
      out.push(el('p', null, 'Save your board to an account, so it’s on every phone, tablet or computer you sign in on, and safe if you lose this phone.'),
        el('p', {class: 'ac-fine'}, 'Everything is locked on your device before it’s saved. Not even burntout.app can read it.'),
        el('div', {class: 'row'}, btn('Create an account', () => go('new-email'), true, 'ac-new'), btn('Sign in', () => go('in'), false, 'ac-in')),
        linkPrivacy());
    } else if(S === 'new-email' || S === 'in-email'){
      const isNew = S === 'new-email';
      out.push(el('p', null, isNew ? 'Your name, and an email address to sign in and recover your account. We send a 6-digit code to check it.' : 'We’ll email you a 6-digit code.'),
        isNew ? field('ac-name', 'Your name', {maxlength: 40, autocomplete: 'name', value: ui.name || (H.name ? H.name() : '')}) : null,
        field('ac-email', 'Email', {type: 'email', inputmode: 'email', autocomplete: 'email', autocapitalize: 'none', spellcheck: 'false', maxlength: 120, value: ui.email || ''}),
        el('div', {id: 'ac-ts', class: 'ac-ts'}),
        el('div', {class: 'row'}, btn('Send code', e => busyRun(e.target, async () => {
          const email = val('ac-email').trim(), name = isNew ? val('ac-name').trim() : '';
          if(isNew && !name){ throw new Error('Type your name.'); }
          if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('That email address doesn’t look right.');
          const ts = await tsWait();
          if(!ts) throw new Error(document.querySelector('#ac-ts iframe') ? 'Tick the “Verify you are human” box above, then tap Send code again.' : 'The robot check didn’t load. Check the connection, or turn off any ad blocker for this page, and try again.');
          try{ await api('email/send', {email, ts}); }catch(e){ tsReset(); throw e; }
          tsReset();
          go(isNew ? 'new-code' : 'in-code', {email, name, pw: ui.pw});
        }), true, 'ac-send'), btn('Back', () => go(isNew ? 'home' : 'in'))));
      setTimeout(() => { const b = document.getElementById('ac-ts'); if(b) turnstile(b); }, 0);
    } else if(S === 'new-code' || S === 'in-code'){
      const isNew = S === 'new-code';
      out.push(el('p', null, 'We sent a code to ', el('b', null, ui.email), '. Type it here. (Check spam if it isn’t there in a minute.)'),
        field('ac-code', '6-digit code', {inputmode: 'numeric', autocomplete: 'one-time-code', maxlength: 6, placeholder: '000000'}),
        el('div', {class: 'row'}, btn('Check', e => busyRun(e.target, async () => {
          const r = await api('email/check', {email: ui.email, code: val('ac-code')});
          if(isNew && r.exists){ go('exists', {email: ui.email, ticket: r.ticket}); return; }
          if(isNew) { go(ui.pw ? 'new-pw' : 'new-how', {email: ui.email, name: ui.name, ticket: r.ticket}); return; }
          if(!r.exists){ go('none', {email: ui.email}); return; }
          const ok = await signInEmail(r.ticket);
          if(ok){ await afterUnlock(); go('home'); } else go('unlock');
        }), true, 'ac-check'), btn('Back', () => go(isNew ? 'new-email' : 'in-email', {email: ui.email, name: ui.name, pw: ui.pw}))));
    } else if(S === 'exists'){
      out.push(el('p', null, 'There’s already an account with ', el('b', null, ui.email), '. Sign in to it instead?'),
        el('div', {class: 'row'}, btn('Sign in', e => busyRun(e.target, async () => { const ok = await signInEmail(ui.ticket); if(ok){ await afterUnlock(); go('home'); } else go('unlock'); }), true), btn('Back', () => go('home'))));
    } else if(S === 'none'){
      out.push(el('p', null, 'There’s no account with ', el('b', null, ui.email), ' yet.'),
        el('div', {class: 'row'}, btn('Create one', () => go('new-email', {email: ui.email}), true), btn('Back', () => go('in'))));
    } else if(S === 'new-how'){
      out.push(el('p', null, 'How do you want to sign in?'),
        pkOk() ? el('div', {class: 'ac-opt'}, btn('Use this device’s lock', e => busyRun(e.target, async () => {
          const rc = await signUp({ticket: ui.ticket, name: ui.name, method: 'passkey'}); go('rc', {rc, fresh: true});
        }), true, 'ac-pk'), el('p', {class: 'ac-fine'}, 'Face, fingerprint, or the PIN you unlock it with. Nothing to remember, and nobody can trick it out of you. Your face never leaves the device.')) : null,
        el('div', {class: 'ac-opt'}, btn('Use a password instead', () => go('new-pw', ui), !pkOk(), 'ac-pwopt')),
        el('div', {class: 'row'}, btn('Back', () => go('home'))));
    } else if(S === 'new-pw' || S === 'set-pw'){
      const isNew = S === 'new-pw';
      out.push(el('p', null, isNew ? 'Pick a password: at least 10 characters. A few random words work well.' : 'Your new password: at least 10 characters.'),
        field('ac-pw1', 'Password', {type: 'password', autocomplete: 'new-password', minlength: 10, maxlength: 200}),
        field('ac-pw2', 'Same again', {type: 'password', autocomplete: 'new-password', minlength: 10, maxlength: 200}),
        el('div', {class: 'row'}, btn(isNew ? 'Create account' : 'Save password', e => busyRun(e.target, async () => {
          const a = val('ac-pw1'), b = val('ac-pw2');
          if(a.length < 10) throw new Error('Use at least 10 characters.');
          if(a !== b) throw new Error('The two passwords aren’t the same.');
          if(await leaked(a)) throw new Error('That password has shown up in a data leak somewhere, so it isn’t safe. Pick another.');
          if(isNew){ const rc = await signUp({ticket: ui.ticket, name: ui.name, method: 'password', password: a}); go('rc', {rc, fresh: true}); }
          else { await setPassword(a); say('Password saved.'); go('home'); }
        }), true, 'ac-pwgo'), btn('Back', () => go(isNew ? (KIND === 'client' ? 'home' : 'new-how') : 'home', ui))));
    } else if(S === 'rc'){
      out.push(el('p', null, ui.fresh ? 'You’re in. One last thing: your recovery code.' : 'Your new recovery code. The old one no longer works.'),
        el('p', {class: 'ac-rc', id: 'ac-rc'}, ui.rc),
        el('p', null, 'You need it only if you lose every device at the same time. Without it, nobody can open your data, not even us. Save it in your password manager, or write it down and keep it somewhere safe.'),
        el('div', {class: 'row'}, btn('Copy', async () => { try{ await navigator.clipboard.writeText(ui.rc); say('Copied. Paste it into your password manager.'); }catch(e){ say('Couldn’t copy. Write it down instead.'); } }),
          btn('Save as a file', () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['burntout.app recovery code for ' + (meNow && meNow.email || 'your account') + '\n\n' + ui.rc + '\n\nKeep this safe. You need it only if you lose every device you sign in on.\n'], {type: 'text/plain'})); a.download = 'burntout-recovery-code.txt'; document.body.appendChild(a); a.click(); a.remove(); })),
        field('ac-rc4', 'To check you saved it, type its last 4 characters', {maxlength: 4, autocapitalize: 'characters', autocomplete: 'off', spellcheck: 'false'}),
        el('div', {class: 'row'}, btn('Done', () => { if(rcNorm(val('ac-rc4')) !== rcNorm(ui.rc).slice(-4)){ ui.err = 'That isn’t the end of the code. Check what you saved.'; render(); return; } go('home'); say(W.saved); }, true, 'ac-rcdone'),
          KIND === 'client' && ui.skip ? btn('Skip', () => { go('home'); say(W.saved); }, false, 'ac-rcskip') : null),
        KIND === 'client' && ui.skip ? el('p', {class: 'ac-fine'}, 'You can skip it: your phone’s lock brings your workouts back on a new phone. The code is for when that lock is gone too. You can make a new one later in Your account.') : null);
    } else if(S === 'in'){
      out.push(el('p', null, W.inLine),
        pkOk() ? el('div', {class: 'ac-opt'}, btn('Use this device’s lock', e => busyRun(e.target, async () => { const ok = await signInPasskey(); if(ok) go('home'); else go('unlock'); }), true, 'ac-inpk'),
          el('p', {class: 'ac-fine'}, 'Face, fingerprint or PIN. On a computer you can use your phone: pick “a phone or tablet” and scan the code.')) : null,
        el('div', {class: 'ac-opt'}, btn('Use my password', () => go('in-pw'), !pkOk(), 'ac-inpw')),
        el('div', {class: 'ac-opt'}, btn('Approve from my other device', e => busyRun(e.target, async () => { await askStart(); go('ask'); }), false, 'ac-inask'),
          el('p', {class: 'ac-fine'}, 'Your phone (or wherever you’re signed in) okays this device.')),
        el('div', {class: 'ac-opt'}, btn('Email me a code', () => go('in-email'), false, 'ac-inem'), el('p', {class: 'ac-fine'}, 'Then your recovery code opens your data.')),
        el('div', {class: 'row'}, btn('Back', () => go('home'))));
    } else if(S === 'in-pw'){
      out.push(field('ac-iemail', 'Email', {type: 'email', inputmode: 'email', autocomplete: 'username', autocapitalize: 'none', spellcheck: 'false', maxlength: 120}),
        field('ac-ipw', 'Password', {type: 'password', autocomplete: 'current-password', maxlength: 200}),
        el('div', {class: 'row'}, btn('Sign in', e => busyRun(e.target, async () => { await signInPassword(val('ac-iemail').trim(), val('ac-ipw')); go('home'); say('Signed in.'); }), true, 'ac-ipwgo'), btn('Back', () => go('in'))),
        el('p', {class: 'ac-fine'}, 'Forgot it? Go back and pick Email me a code, then use your recovery code.'));
    } else if(S === 'ask'){
      const a = ask;
      out.push(el('p', null, W.other),
        el('p', {class: 'ac-code', id: 'ac-askcode'}, a ? a.code.slice(0, 3) + ' ' + a.code.slice(3) : '…'),
        el('p', {class: 'ac-fine'}, a ? 'It will show this device as “' + deviceLabel() + '” with the check letters ' + a.fp + '. Waiting…' : ''),
        el('div', {class: 'row'}, btn('Cancel', () => { askStop(); go(meNow ? 'unlock' : 'in'); })));
      if(LITE && a) out.splice(1, 0, el('div', {class: 'ac-qr', id: 'ac-qr'}));
      askWatch();
    } else if(S === 'unlock'){
      out.push(el('p', null, 'You’re signed in' + (meNow && meNow.email && !LITE ? ' as ' + meNow.email : '') + ', but this device can’t open your data yet. Use one of these:'),
        rcLocked ? el('div', {class: 'ac-opt'}, field('ac-rcin', 'Your recovery code', {autocapitalize: 'characters', autocomplete: 'off', spellcheck: 'false', maxlength: 40, placeholder: 'XXXX-XXXX-XXXX-XXXX-XXXX-XXXX'}),
          btn('Open my data', e => busyRun(e.target, async () => { await unlockRecovery(val('ac-rcin')); go('home'); say('Unlocked. ' + W.coming); }), true, 'ac-rcgo')) : null,
        el('div', {class: 'ac-opt'}, btn('Approve from my other device', e => busyRun(e.target, async () => { await askStart(); go('ask'); }), !rcLocked, 'ac-unask')),
        !rcLocked && meNow && meNow.email ? el('div', {class: 'ac-opt'}, btn('Use my recovery code', () => go('in-email'), false), el('p', {class: 'ac-fine'}, 'We email you a code first.')) : null,
        el('div', {class: 'row'}, btn('Sign out', e => busyRun(e.target, async () => { await signOut(); go('home'); }), false, 'ac-unout')));
    } else if(S === 'approve'){
      out.push(el('p', null, 'Type the code the new device shows.'),
        field('ac-apcode', 'Code', {inputmode: 'numeric', autocomplete: 'off', maxlength: 7, placeholder: '000 000'}),
        el('div', {class: 'row'}, btn('Find it', e => busyRun(e.target, async () => { const r = await approveFind(val('ac-apcode').replace(/\D/g, '')); go('approve2', {req: r}); }), true, 'ac-apfind'), btn('Back', () => go('home'))));
    } else if(S === 'approve2'){
      const r = ui.req;
      out.push(el('p', null, 'Let ', el('b', null, r.label || 'this device'), ' into your account?'),
        el('p', null, 'Check the new device shows the same letters: ', el('b', {class: 'ac-fp'}, r.fp)),
        el('p', {class: 'ac-fine'}, 'Only say yes if you just asked for it yourself, on a device in front of you.'),
        el('div', {class: 'row'}, btn('Yes, let it in', e => busyRun(e.target, async () => { await approveOk(r); say(W.opening); meNow = (await api('me')).me; go('home'); }), true, 'ac-apok'),
          btn('No', async () => { try{ await api('ap/no', {id: r.id}); }catch(e){} go('home'); })));
    } else if(S === 'add-email'){
      out.push(el('p', null, 'Add an email so you can sign in with a code if you ever lose your phone. We send a 6-digit code to check it. We use it only for sign-in and to tell you when a new phone signs in.'),
        field('ac-email', 'Email', {type: 'email', inputmode: 'email', autocomplete: 'email', autocapitalize: 'none', spellcheck: 'false', maxlength: 120}),
        el('div', {id: 'ac-ts', class: 'ac-ts'}),
        el('div', {class: 'row'}, btn('Send code', e => busyRun(e.target, async () => {
          const email = val('ac-email').trim();
          if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('That email address doesn’t look right.');
          const ts = await tsWait();
          if(!ts) throw new Error(document.querySelector('#ac-ts iframe') ? 'Tick the “Verify you are human” box above, then tap Send code again.' : 'The robot check didn’t load. Check the connection and try again.');
          try{ await api('email/send', {email, ts}); }finally{ tsReset(); }
          go('add-code', {email});
        }), true, 'ac-send'), btn('Back', () => go('home'))));
      setTimeout(() => { const b = document.getElementById('ac-ts'); if(b) turnstile(b); }, 0);
    } else if(S === 'add-code'){
      out.push(el('p', null, 'We sent a code to ', el('b', null, ui.email), '. Type it here.'),
        field('ac-code', '6-digit code', {inputmode: 'numeric', autocomplete: 'one-time-code', maxlength: 6, placeholder: '000000'}),
        el('div', {class: 'row'}, btn('Check', e => busyRun(e.target, async () => {
          const r = await api('email/check', {email: ui.email, code: val('ac-code')});
          await addEmail(r.ticket); go('home'); say('Email added.');
        }), true, 'ac-check'), btn('Back', () => go('add-email'))));
    } else if(S === 'delete'){
      out.push(el('p', null, W.del),
        el('div', {class: 'row'}, btn('Delete my account', e => busyRun(e.target, async () => { await api('account/delete', {}, vp); meNow = null; dropVault(); Sync.reset(); go('home'); say(W.delDone); }), false, 'ac-delgo'), btn('Keep it', () => go('home'), true)));
    } else if(meNow && !vk){
      go('unlock'); return;
    } else if(meNow){   // signed in, home
      const m = meNow, pks = m.passkeys || [], dev = m.devices || [];
      out.push(el('p', {class: 'ac-who'}, el('b', null, m.name || 'Your account'), m.email ? ' · ' + m.email : ''),
        el('p', {class: 'ac-st', 'data-acct-status': ''}, statusText()),
        !m.email ? el('div', {class: 'ac-opt'}, el('p', {class: 'ac-fine'}, 'No email on this account. Add one so a lost phone can’t lock you out.'), btn('Add an email', () => go('add-email'), false, 'ac-addem')) : null,
        el('h3', null, 'Ways to sign in'),
        el('ul', {class: 'ac-list'}, pks.map(p => el('li', null, el('span', null, 'Passkey: ' + (p.label || 'a device') + (p.prf ? '' : ' (signs in; opens your data only with another device’s OK)')),
            btn('Remove', e => busyRun(e.target, async () => { meNow = (await api('pk/remove', {id: p.id}, vp)).me; render(); })))),
          m.hasPw ? el('li', null, el('span', null, 'Password'), btn('Change', () => go('set-pw')), pks.length ? btn('Remove', e => busyRun(e.target, async () => { meNow = (await api('pw/remove', {}, vp)).me; render(); })) : null) : null),
        el('div', {class: 'row'}, pkOk() ? btn('Add this device’s lock', e => busyRun(e.target, async () => { await addPasskey(); say('Added. This device signs in with its lock now.'); render(); }), false, 'ac-addpk') : null,
          !m.hasPw && m.email ? btn('Add a password', () => go('set-pw')) : null),   // a password signs in with the email, so not before there is one
        el('h3', null, 'Signed-in devices'),
        el('ul', {class: 'ac-list'}, dev.map(d => el('li', null, el('span', null, (d.label || 'A device') + (d.here ? ' (this one)' : '') + ' · ' + ago(d.last)),
          d.here ? null : btn('Remove', e => busyRun(e.target, async () => { meNow = (await api('device/remove', {id: d.id})).me; render(); }))))),
        el('div', {class: 'row'}, btn('Approve a new device', () => go('approve'), true, 'ac-approve')),
        el('h3', null, 'Recovery code'),
        el('p', {class: 'ac-fine'}, 'Lost it? Make a new one. The old one stops working.'),
        el('div', {class: 'row'}, btn('Make a new recovery code', e => busyRun(e.target, async () => { const rc = await newRecoveryCode(); go('rc', {rc}); }), false, 'ac-newrc')),
        el('h3', null, 'This device'),
        el('div', {class: 'row'}, btn('Sign out', e => busyRun(e.target, async () => { await signOut(); go('home'); say(W.outDone); }), false, 'ac-out'),
          btn('Delete account…', () => go('delete'), false, 'ac-del')),
        linkPrivacy());
    }
    const e2 = err ? el('p', {class: 'ac-err', role: 'alert'}, err) : null;
    root.replaceChildren(...[e2].concat(out).filter(Boolean));
    { const q = root.querySelector('#ac-qr'); if(q && ask && H.qr && H.apLink){ if(!H.qr(q, H.apLink(ask.code))) q.remove(); } else if(q) q.remove(); }
    const f = root.querySelector('input:not([type=hidden])'); if(f && ui.focus !== false && document.activeElement === document.body) setTimeout(() => { try{ f.focus({preventScroll: true}); }catch(x){} }, 30);
    paintStatus();
  }

  const css = '#acct .ac-f{display:grid;gap:4px;margin:8px 0} #acct .ac-f span{font-size:.9rem;color:var(--muted,#9ba8c0)} #acct .ac-f input{width:100%;box-sizing:border-box}'
    + ' #acct .ac-err{color:#ff8a7a;font-weight:600} #acct .ac-fine{font-size:.88rem;color:var(--muted,#9ba8c0);margin:4px 0 0} #acct .ac-opt{margin:10px 0}'
    + ' #acct .ac-rc,#acct .ac-code{font:700 1.35rem/1.4 ui-monospace,Menlo,Consolas,monospace;letter-spacing:.06em;word-break:break-all;padding:12px;border-radius:12px;background:rgba(255,255,255,.06);user-select:all}'
    + ' #acct .ac-code{font-size:2rem;text-align:center} #acct h3{font-size:1rem;margin:18px 0 6px} #acct .ac-list{list-style:none;padding:0;margin:0;display:grid;gap:6px}'
    + ' #acct .ac-list li{display:flex;gap:8px;align-items:center;justify-content:space-between;flex-wrap:wrap;padding:8px 10px;border-radius:10px;background:rgba(255,255,255,.04)}'
    + ' #acct .ac-st{font-weight:600} #acct .ac-ts{min-height:0} #acct .row{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px} #acct a{color:inherit;text-decoration:underline}'
    + ' #acct .ac-scan{display:grid;grid-template-columns:minmax(0,1fr);gap:14px;align-items:center} #acct .ac-qr{width:min(240px,60vw);aspect-ratio:1;padding:10px;border-radius:14px;background:#fff;justify-self:center}'
    + ' #acct .ac-qr svg{display:block;width:100%;height:100%} #acct .ac-qr path{fill:#0b1220}'
    + ' @media(min-width:700px){#acct .ac-scan{grid-template-columns:auto minmax(0,1fr)} #acct .ac-qr{width:clamp(160px,30vh,280px)}}';

  async function start(){
    if(!HERE){ started = true; return; }
    await loadVault();
    try{ meNow = (await api('me')).me; }catch(e){ meNow = null; }
    if(meNow && vkAcct && vkAcct !== meNow.id) dropVault();
    if(!meNow && vk){ /* signed out elsewhere (removed device): keep nothing */ dropVault(); }
    started = true;
    render(); paintStatus();
    if(H.ready) try{ H.ready(); }catch(e){}
    if(meNow && vk) Sync.kick(true);
  }

  window.BTAccount = {
    // hooks: {keys, spec, refresh(changedKeys), busy(), name(), toast(msg), onStatus(signedIn, unlocked)}
    mount(section, hooks){
      root = section; H = hooks || {}; KIND = H.kind === 'client' ? 'client' : 'coach'; LITE = KIND === 'client' && !!H.lite; W = LITE ? WORDS.screen : WORDS[KIND];
      if(!document.getElementById('bt-acct-css')){ const s = document.createElement('style'); s.id = 'bt-acct-css'; s.textContent = css; document.head.appendChild(s); }
      if(HERE) Sync.attach({keys: H.keys, spec: H.spec, refresh: H.refresh, busy: H.busy, mode: H.mode, partial: !!H.partial, hasData: H.hasData, status: () => {}});
      start();
    },
    open(step, extra){
      if(LITE && HERE && !meNow && (step || 'home') === 'home' && !(ask && Date.now() < ask.until - 120e3)){ askStart().then(() => { askWatch(); if(ui.step === 'home') render(); }, e => { if(ui.step === 'home'){ ui.err = e.message; render(); } }); }
      go(step || 'home', extra);
      if((step || 'home') === 'home' && meNow) api('me').then(r => { if(r.me && ui.step === 'home'){ const was = JSON.stringify(meNow); meNow = r.me; if(JSON.stringify(r.me) !== was) render(); } }, () => {});   // fresh devices list (drawn again only if it changed)
    },
    get starter(){ return !!(meNow && meNow.starter); },   // the owner put this account on the starter set (the app switches Home once)
    get signedIn(){ return !!meNow; }, get unlocked(){ return !!vk; }, get here(){ return HERE; },
    get name(){ return meNow ? meNow.name || '' : ''; }, get ready(){ return started; },
    status: statusText,
    sync: () => Sync.kick(true),
    // the big screen: a sign-in request that a phone okays (its 6 digits go in the Connect code and the QR code)
    ask: {
      async start(){ if(!(ask && Date.now() < ask.until - 120e3)){ await askStart(); askWatch(); if(LITE && ui.step === 'home') render(); } return {code: ask.code, fp: ask.fp, until: ask.until}; },
      stop(){ askStop(); if(LITE && ui.step === 'home') render(); },
      get now(){ return ask && Date.now() < ask.until ? {code: ask.code, fp: ask.fp, until: ask.until} : null; }
    },
    // a signed-in phone: find the device waiting behind a code, then let it in (after a save, so it gets this phone's latest)
    find: approveFind,
    async allow(req){ try{ await Sync.kick(true); }catch(e){} await approveOk(req); try{ meNow = (await api('me')).me; }catch(e){} },
    // for tests
    _t: {merge, baseOf, hash, wrap, unwrap, rcNorm, get me(){ return meNow; }, get ver(){ return Sync.ver; }, get state(){ return Sync.state; },
      async server(){ const r = await api('board'); return {ver: r.ver || 0, keys: r.env && bkey ? Object.keys((await unseal(r.env, bkey)).keys || {}) : []}; }}
  };
})();
