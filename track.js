// Usage counts: which pages get used and when a workout starts and ends, so the app can be improved. Counts only, never content:
// no names, weights, health answers or notes. A page says what happened with BTTrack.ev('start', {k: 'Full Body A'}); this file queues
// it on the device (localStorage pw.tkq) and posts small batches to /api/ev.
//
// Who it says it is: a random id for this browser (pw.tid), and a household id worked out from the pairing code by a slow one-way sum
// (PBKDF2), so the phone and the big screen count as one home without the pairing code ever leaving the device.
// The switch in Settings (pw.tkOff) stops it on this device and empties the queue.
// A coach's board with an account also says which households are its clients, as those same made-up ids (houses(), sent by Coach.html
// to /api/ev/roster), so the owner's Usage page can list a coach's clients without a name or a pairing code reaching the server.
// It only sends from burntout.app (or where a test sets window.__TRACK): copies of the pages opened elsewhere stay silent.
window.BTTrack = (() => {
  'use strict';
  const Q = 'pw.tkq', ID = 'pw.tid', OFF = 'pw.tkOff', DAY = 'pw.tkDay', HID = 'pw.tkh', HIDS = 'pw.tkhs', MAXQ = 60, BATCH = 40;
  const API = () => (window.__API || '/api/') + 'ev';
  const ls = {get(k, d){ try{ const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; }catch(e){ return d; } }, set(k, v){ try{ localStorage.setItem(k, JSON.stringify(v)); }catch(e){} }, del(k){ try{ localStorage.removeItem(k); }catch(e){} }};
  let ctx = null, house = null, ready = null, timer = 0, busy = false, dead = false, waitTill = 0, leaving = false;

  const here = () => { try{ return location.hostname === 'burntout.app' || !!window.__TRACK; }catch(e){ return false; } };
  const isOff = () => ls.get(OFF, 0) === 1;
  const live = () => !!ctx && !dead && here() && !isOff();
  function dev(){
    let d = ls.get(ID, ''); if(typeof d === 'string' && /^[a-z0-9]{16}$/.test(d)) return d;
    const A = 'abcdefghijkmnpqrstuvwxyz23456789', r = new Uint8Array(16);
    try{ crypto.getRandomValues(r); }catch(e){ for(let i = 0; i < r.length; i++) r[i] = Math.floor(Math.random() * 256); }
    d = Array.from(r, b => A[b % 32]).join(''); ls.set(ID, d); return d;
  }
  // the household's id: 8 bytes of PBKDF2 over the pairing code, kept so the sum runs once per pairing code
  async function sum(room){
    try{
      const te = new TextEncoder(), key = await crypto.subtle.importKey('raw', te.encode(room), 'PBKDF2', false, ['deriveBits']);
      const bits = await crypto.subtle.deriveBits({name: 'PBKDF2', hash: 'SHA-256', salt: te.encode('burntout.app household v1'), iterations: 200000}, key, 64);
      return Array.from(new Uint8Array(bits), b => b.toString(16).padStart(2, '0')).join('');
    }catch(e){ return ''; }
  }
  async function houseOf(room){
    room = String(room || ''); if(room.length < 4) return '';
    const had = ls.get(HID, null); if(had && had.r === room && /^[a-f0-9]{16}$/.test(had.h)) return had.h;
    const h = await sum(room); if(h) ls.set(HID, {r: room, h}); return h;
  }
  // a coach's board: the household ids of its clients' pairing codes, by the same sum, kept (pw.tkhs) so each runs once.
  // Gives {pairing code: id}; the codes stay on this device.
  async function housesOf(rooms){
    const had = ls.get(HIDS, null), memo = had && typeof had === 'object' && !Array.isArray(had) ? had : {}, out = {};
    for(const r of (Array.isArray(rooms) ? rooms : []).map(String).filter(r => r.length >= 4).slice(0, 60)){
      const h = /^[a-f0-9]{16}$/.test(memo[r] || '') ? memo[r] : await sum(r);
      if(h) out[r] = h;
    }
    ls.set(HIDS, out); return out;
  }

  function push(name, props){
    if(!live()) return;
    const q = ls.get(Q, []), a = Array.isArray(q) ? q : [];
    a.push({n: name, t: Date.now(), a: ctx.app, r: ctx.role || '', h: house || '', p: props || {}});
    ls.set(Q, a.slice(-MAXQ));
    if(leaving){ flush(true); return; }   // said as the page closes: no time to wait for a batch
    clearTimeout(timer); timer = setTimeout(flush, 2500);
  }
  // what happened. Numbers and short labels only: the server drops anything else.
  function ev(name, props){
    if(!live()) return;
    if(house !== null) push(name, props); else if(ready) ready.then(() => push(name, props));
  }
  // at most once a day on this device (its own day, not the server's)
  function once(name, props){
    if(!live()) return;
    const d = new Date(), day = d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(), key = ctx.app + '/' + (ctx.role || '') + '/' + name;
    let s = ls.get(DAY, null); if(!s || s.d !== day || !Array.isArray(s.s)) s = {d: day, s: []};
    if(s.s.includes(key)) return;
    s.s.push(key); ls.set(DAY, s); ev(name, props);
  }
  async function flush(last){
    clearTimeout(timer);
    if(busy || dead || !here() || isOff() || Date.now() < waitTill) return;
    const q = ls.get(Q, []); if(!Array.isArray(q) || !q.length) return;
    const part = q.slice(0, BATCH);
    busy = true;
    let r = null;
    try{ r = await fetch(API(), {method: 'POST', headers: {'x-bt': '1', 'content-type': 'application/json'}, body: JSON.stringify({dev: dev(), evs: part}), cache: 'no-store', credentials: 'same-origin', keepalive: !!last}); }catch(e){}
    busy = false;
    if(!r){ waitTill = Date.now() + 60000; return; }                              // no connection: they wait on this device
    if(r.status === 429 || r.status >= 500){ waitTill = Date.now() + 300000; return; }   // the server is busy: later
    if(r.status === 404 || r.status === 405){ dead = true; ls.del(Q); return; }           // no server here
    // sent, or refused as they are: either way they leave the queue (anything added meanwhile stays)
    const now = ls.get(Q, []), sent = new Set(part.map(e => e.t + e.n));
    const left = (Array.isArray(now) ? now : []).filter(e => !sent.has(e.t + e.n)); ls.set(Q, left);
    if(left.length && !last) timer = setTimeout(flush, 2500);
  }

  // a page calls this once: {app: 'workout' | 'cardio' | 'coach', role: 'remote' | 'screen' | 'board', room: the pairing code, if it has one}
  function start(o){
    if(ctx || !o || !o.app) return;
    ctx = {app: String(o.app), role: String(o.role || '')};
    if(o.room){ ready = houseOf(o.room).then(h => { house = h; }); } else { house = ''; ready = Promise.resolve(); }
    ready.then(() => { if(live()) timer = setTimeout(flush, 4000); });
  }
  function setOff(off){
    if(off){ ls.set(OFF, 1); ls.del(Q); clearTimeout(timer); } else ls.del(OFF);
  }
  addEventListener('pagehide', () => { leaving = true; flush(true); });
  addEventListener('pageshow', () => { leaving = false; });
  document.addEventListener('visibilitychange', () => { if(document.visibilityState === 'hidden') flush(true); });
  addEventListener('online', () => { waitTill = 0; flush(); });
  return {start, ev, once, flush, setOff, houses: housesOf, get off(){ return isOff(); }, get on(){ return live(); }};
})();
