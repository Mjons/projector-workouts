/* Buddy rides: a friend from another home rides one of your machines, on your big screen, and their own effort goes to their own app.
   Shared by the big screen (Cardio-Test.html), the guest's page (ride.html) and the workout app (which picks up rides waiting for it).

   An invite is {id, key, wk}. The link is ride.html#<id>.<key>: it never carries the home's pairing code, so it can't join the home.
   - id (12 characters) names the ride channel on the message relays (pwr1/<id>/s from the screen, pwr1/<id>/g from the guest) and the box.
   - key (16 random bytes) locks every message and the box with AES-GCM. It stays after the # in the link, so it never reaches a server.
   - wk (18 random bytes) stays on the big screen: only it may write the box. The server keeps a hash of it.
   A standing link (a friend as someone's Player 2, for every workout) starts as an invite whose link ends in ".p". The two apps then
   agree a lasting id and key between themselves (pair, agree), so the lasting key never travels in the link. Its box is kept 60 days.
   window.BTBuddy = {make, parse, link, seal, open, channel, put, get, stat, stop, pair, agree, cardLine}. */
(() => {
  const b64 = u8 => { let s = ''; for(const b of u8) s += String.fromCharCode(b); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
  const unb64 = s => { s = String(s).replace(/-/g, '+').replace(/_/g, '/'); while(s.length % 4) s += '='; return Uint8Array.from(atob(s), c => c.charCodeAt(0)); };
  const rnd = n => crypto.getRandomValues(new Uint8Array(n));
  const ID = /^[A-Za-z0-9_-]{12}$/, KEY = /^[A-Za-z0-9_-]{22}$/;
  const make = () => ({id: b64(rnd(9)), key: b64(rnd(16)), wk: b64(rnd(18)), at: Date.now()});
  const parse = h => { const m = /^#?([A-Za-z0-9_-]{12})\.([A-Za-z0-9_-]{22})(\.p)?$/.exec(String(h || '').trim()); return m ? {id: m[1], key: m[2], p: m[3] ? 1 : 0} : null; };
  const link = (inv, base, p) => new URL('ride.html', base || location.href).href.replace(/[?#].*$/, '') + '#' + inv.id + '.' + inv.key + (p ? '.p' : '');
  const keys = new Map();
  const ck = k => { if(!keys.has(k)) keys.set(k, crypto.subtle.importKey('raw', unb64(k), 'AES-GCM', false, ['encrypt', 'decrypt'])); return keys.get(k); };
  async function seal(k, o){
    const iv = rnd(12), ct = new Uint8Array(await crypto.subtle.encrypt({name: 'AES-GCM', iv}, await ck(k), new TextEncoder().encode(JSON.stringify(o))));
    const a = new Uint8Array(12 + ct.length); a.set(iv); a.set(ct, 12); return b64(a);
  }
  async function open(k, s){ try{ const a = unb64(s); if(a.length < 29) return null; return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name: 'AES-GCM', iv: a.slice(0, 12)}, await ck(k), a.slice(12)))); }catch(e){ return null; } }

  /* the ride channel: side 's' is the big screen, 'g' the guest. Every message is locked; the two relays deliver it twice, so a
     message older than the last one from the same sender is dropped. */
  function channel(inv, side, on){
    if(!inv || !ID.test(inv.id) || !KEY.test(inv.key)) return null;
    const urls = window.__BROKERS || ['wss://broker.hivemq.com:8884/mqtt', 'wss://broker.emqx.io:8084/mqtt'], SID = b64(rnd(6)), T = 'pwr1/' + inv.id + '/', other = side === 's' ? 'g' : 's';
    let q = 0, cs = [], closed = false; const seen = new Map();
    const go = tries => { if(closed) return; if(typeof mqtt === 'undefined' || !mqtt.connect){ if(tries < 60) setTimeout(() => go(tries + 1), 500); return; }
      cs = urls.map(u => { try{
        const c = mqtt.connect(u, {clientId: 'pwb' + SID + b64(rnd(3)), keepalive: 25, reconnectPeriod: 3000, connectTimeout: 9000, clean: true});
        c.on('connect', () => c.subscribe(T + other, {qos: 0}));
        c.on('message', async (t, p) => { const m = await open(inv.key, String(p)); if(!m || typeof m !== 'object' || typeof m.sid !== 'string' || typeof m.q !== 'number' || typeof m.t !== 'string') return;
          const last = seen.get(m.sid) || 0; if(m.q <= last) return; seen.set(m.sid, m.q); try{ on(m); }catch(e){} });
        c.on('error', () => {}); return c; }catch(e){ return null; } }).filter(Boolean); };
    go(0);
    return {
      async send(o){ if(closed) return; const s = await seal(inv.key, Object.assign({}, o, {sid: SID, q: ++q})); cs.forEach(c => { if(c.connected){ try{ c.publish(T + side, s, {qos: 0}); }catch(e){} } }); },
      close(){ closed = true; cs.forEach(c => { try{ c.end(true); }catch(e){} }); cs = []; },
      get online(){ return cs.some(c => c.connected); }
    };
  }

  // the box on burntout.app: the guest's cards, locked, for a phone that was asleep at the end or a link opened later
  const api = (p, o) => fetch('/api/' + p, Object.assign({headers: {'x-bt': '1', 'content-type': 'application/json'}, cache: 'no-store'}, o || {})).then(r => r.ok ? r.json() : null).catch(() => null);
  // last: the page may be closing, so the request is sent with keepalive
  // inv.long: a standing link's box, kept 60 days, with the reader's key so the friend's app can say stop. Answers {ok, seen, stop}.
  async function put(inv, obj, last){ if(!inv || !inv.wk) return null; const b = {id: inv.id, wk: inv.wk, data: await seal(inv.key, obj)}; if(inv.long){ b.days = 60; b.rk = await rkOf(inv.key); }
    return api('box', {method: 'POST', keepalive: !!last, body: JSON.stringify(b)}); }
  async function get(inv){ const r = await api('box?id=' + encodeURIComponent(inv.id)); return r && typeof r.data === 'string' ? open(inv.key, r.data) : null; }
  const stat = inv => api('box?s=1&id=' + encodeURIComponent(inv.id));   // {seen, stop}, without counting as a pick-up
  // the friend's app says stop. {ok} when the box took it, {gone} when there is no box left to tell, null when the server can't be reached
  async function stop(inv){ try{ const r = await fetch('/api/box/stop', {method: 'POST', headers: {'x-bt': '1', 'content-type': 'application/json'}, cache: 'no-store', body: JSON.stringify({id: inv.id, rk: await rkOf(inv.key)})});
    return r.ok ? {ok: 1} : r.status === 404 ? {gone: 1} : null; }catch(e){ return null; } }

  /* a standing link: each side makes a key pair and sends its public half over the invite's channel; both work out the same lasting id
     and key from the other's half and their own secret half. Someone who only saw the link can't. */
  const EC = {name: 'ECDH', namedCurve: 'P-256'};
  const rkOf = async key => b64(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('rk:' + key)))).slice(0, 24);
  async function pair(){ const k = await crypto.subtle.generateKey(EC, false, ['deriveBits']); return {priv: k.privateKey, pub: b64(new Uint8Array(await crypto.subtle.exportKey('raw', k.publicKey)))}; }
  async function agree(priv, pub){ try{
    const o = await crypto.subtle.importKey('raw', unb64(pub), EC, false, []), bits = await crypto.subtle.deriveBits({name: 'ECDH', public: o}, priv, 256);
    const h = new Uint8Array(await crypto.subtle.digest('SHA-256', bits)); return {id: b64(h.slice(16, 25)), key: b64(h.slice(0, 16))}; }catch(e){ return null; } }

  // one line about a ride card, from the rider's side: "Prism Duo with Alex · 24 min · 8.2 km · 142 W"
  function cardLine(c){
    if(!c) return ''; const me = (Array.isArray(c.rd) ? c.rd : []).find(x => x && x.me) || {}, km = m => m >= 1000 ? (m / 1000).toFixed(1) + ' km' : Math.round(m || 0) + ' m';
    return [String(c.ti || 'Ride') + (c.w ? ' with ' + c.w : ''), (c.min || 0) + ' min', me.d ? km(me.d) : '', me.w ? me.w + ' W' : ''].filter(Boolean).join(' · ');
  }
  window.BTBuddy = {make, parse, link, seal, open, channel, put, get, stat, stop, pair, agree, cardLine};
})();
