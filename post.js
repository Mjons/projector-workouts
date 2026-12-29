// The post box. What a coach and a client send each other (a join request, the coach's answer, plans, workouts, weights, notes, terms,
// and back from the client: notes, weigh-ins and form answers) used to wait only on the public message relays, and a relay does not
// reliably keep a message for someone whose app is shut: a client could join and the coach never see it. So each message is also left
// on burntout.app's server (/api/post/, worker/api.js), locked exactly as it is on the relays. The server holds text it can't read,
// and it is deleted once the other side has picked it up, or after 60 days. The relays still carry everything live; the server is
// where a message waits.
// Meal photos are the one thing left out: they are too big for it, and wait on the relays and on the phone as before.
//
// Loaded by the coach board and the workout pages, which do the locking and decide what is sent (CoachJoin and Meals on the phone,
// pubAll and postMeals on the board).
// At an address with no server behind it (a copy opened from a folder or a plain file server) it switches itself off, and the
// relays alone carry everything, as before.
(() => {
  'use strict';
  const API = () => (window.__API || '/api/') + 'post/';
  const enc = new TextEncoder();
  const b64u = u8 => { let s = ''; for(let i = 0; i < u8.length; i++) s += String.fromCharCode(u8[i]); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
  let off = !/^https?:$/.test(location.protocol) || !window.crypto || !crypto.subtle || typeof fetch !== 'function';

  // 'ok' with the answer; 'no' when the server refused it (trying again won't help); 'later' when it couldn't be reached
  async function call(path, body){
    if(off) return ['no', null];
    let r; try{ r = await fetch(API() + path, {method: 'POST', headers: {'x-bt': '1', 'content-type': 'application/json'}, body: JSON.stringify(body), cache: 'no-store'}); }
    catch(e){ return ['later', null]; }
    let j = null; try{ j = await r.json(); }catch(e){}
    if(!j || typeof j !== 'object'){ if(r.status === 404 || r.status === 405 || r.status === 501) off = true; return [off ? 'no' : 'later', null]; }   // our server always answers in JSON
    if(r.ok) return ['ok', j];
    return [r.status === 429 || r.status >= 500 || r.status === 404 ? 'later' : 'no', j];   // 404 with words: the server is older than this page for a moment
  }

  // a key both ends can work out and nobody else: a hash of what they share (it always includes the phone's own key)
  const keys = new Map();
  function key(){
    const s = Array.prototype.join.call(arguments, '|');
    if(!keys.has(s)){ if(keys.size > 400) keys.clear(); keys.set(s, crypto.subtle.digest('SHA-256', enc.encode('pw-post|' + s)).then(h => b64u(new Uint8Array(h)))); }
    return keys.get(s);
  }
  // the board proves it owns the key in its invite link: its private key signs the request (the same key pair, used to sign)
  async function sign(prof, msg){
    const p = prof.priv, k = await crypto.subtle.importKey('jwk', {kty: p.kty, crv: p.crv, x: p.x, y: p.y, d: p.d}, {name: 'ECDSA', namedCurve: 'P-256'}, false, ['sign']);
    return b64u(new Uint8Array(await crypto.subtle.sign({name: 'ECDSA', hash: 'SHA-256'}, k, enc.encode(msg))));
  }

  window.BTPost = {
    get on(){ return !off; },
    key,
    // a keyed box: leave a message under a name, or clear names
    put: async (key, k, data) => (await call('put', {key, k, data}))[0],
    clear: async (key, ks) => ks.length ? (await call('put', {key, ks, data: ''}))[0] : 'ok',
    // what waits in keyed boxes: [{key, since}] in, [{i, k, data, at}] out (i: which box), or null when the server couldn't be asked
    // .more on the answer: it came in parts, so ask again with the newest time now held. At most 45 boxes in one ask.
    async list(boxes){ const [s, j] = await call('list', {keys: boxes}); if(s !== 'ok' || !Array.isArray(j.items)) return null;
      const l = j.items.filter(x => x && typeof x.k === 'string' && typeof x.data === 'string'); if(j.more) l.more = true; return l; },
    // a join request (or a goodbye) for a board, under this phone's write key; data '' takes it back
    note: async (to, wk, k, data) => (await call('put', {to: {id: to.id, pub: to.pub}, wk, k, data}))[0],
    // the board: its waiting join requests, clearing the ones in drop. null when the server couldn't be asked
    async notes(prof, drop){
      if(off) return null;
      const ts = Date.now(); let sig; try{ sig = await sign(prof, 'bt-post|' + prof.id + '|' + ts); }catch(e){ return null; }
      const [s, j] = await call('list', {id: prof.id, pub: prof.pub, ts, sig, drop: drop || []});
      return s === 'ok' && Array.isArray(j.items) ? j.items.filter(x => x && typeof x.k === 'string' && typeof x.data === 'string') : null;
    }
  };
})();
