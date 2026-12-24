/* Player 2 is a friend, on the cardio screen. The workout app (workout-p2.js) keeps the links in pw.p2l on this same device: up to six
   friends, which of them is Player 2 today, and the home's own Player 2 name and outfit. The cardio screen is a page of its own, so
   this reads and writes that same list:
   - who is Player 2 today, switched from the cardio remote with one tap and no scan,
   - a finished ride: the friend's own card into their box on the server, locked (cardio/buddy.js), for their app to pick up,
   - "Sam wasn't here": the card comes back out,
   - a buddy from a ride, kept as a linked friend (BUD in Cardio-Test.html does the talking; add() stores the result).
   A box that couldn't be written stays marked, and the workout app sends it again.

   window.P2Ride(app) -> {snap, cmd, now, card, add, has, full}
   app: {recast(), pub(), log(t), p2()}   recast: the names and outfits changed; p2: Player 2's name on the screen now */
window.P2Ride = app => {
  const BB = window.BTBuddy; if(!app || !BB || !window.crypto || !crypto.subtle) return null;
  const K = 'pw.p2l', MAXF = 6, MAXC = 24, TEN = 600e3;
  const ID = /^[A-Za-z0-9_-]{12}$/, KEY = /^[A-Za-z0-9_-]{22}$/, WK = /^[A-Za-z0-9_-]{24}$/, GID = /^[A-Za-z0-9_-]{6,16}$/;
  const rd = (k, d) => { try{ const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; }catch(e){ return d; } };
  const wr = (k, v) => { try{ localStorage.setItem(k, JSON.stringify(v)); }catch(e){} };
  const nm = v => typeof v === 'string' ? v.replace(/[^\p{L}\p{N} .'-]/gu, '').trim().slice(0, 14) : '';
  const rnd = n => { let s = ''; for(const b of crypto.getRandomValues(new Uint8Array(n))) s += 'abcdefghijklmnopqrstuvwxyz0123456789'[b % 36]; return s; };
  function load(){
    const o = rd(K, null), S = {list: [], on: '', own: null, last: null, msg: ''}; if(!o || typeof o !== 'object') return S;
    S.list = (Array.isArray(o.list) ? o.list : []).filter(f => f && ID.test(f.id) && KEY.test(f.key) && WK.test(f.wk) && typeof f.a === 'string' && GID.test(f.gid) && nm(f.n)).slice(0, MAXF);
    S.list.forEach(f => { if(!Array.isArray(f.box)) f.box = []; });
    S.on = S.list.some(f => f.a === o.on) ? o.on : ''; S.own = o.own && typeof o.own === 'object' ? o.own : null;
    S.last = o.last && typeof o.last === 'object' ? o.last : null; S.msg = typeof o.msg === 'string' ? o.msg.slice(0, 120) : '';
    return S;
  }
  let S = load(); addEventListener('storage', e => { if(e.key === K){ S = load(); app.pub(); } });
  const save = () => wr(K, S);
  const put = (f, last) => { f.dirty = 1; f.tried = Date.now(); save();
    BB.put({id: f.id, key: f.key, wk: f.wk, long: 1}, {cards: f.box}, !!last).then(r => { if(!r || !r.ok) return; f.dirty = 0; if(r.seen) f.seen = r.seen; save(); }, () => {}); };
  const cur = () => S.list.find(x => x.a === S.on) || null;

  // the friend who is Player 2 today, or null
  const now = () => { const f = cur(); return f ? {a: f.a, n: f.n, gid: f.gid} : null; };
  // what the cardio remote is told: names only, never a key
  function snap(){
    if(!S.list.length) return null; const l = S.last && S.last.c && Date.now() - S.last.at < TEN ? S.last : null;
    const o = {fr: S.list.map(f => ({a: f.a, n: f.n})), on: S.on, own: S.own ? nm(S.own.n) : nm(app.p2())};
    if(l) o.last = {rid: l.rid, n: l.n, ti: l.ti}; return o;
  }
  // who is Player 2: a linked friend (their name and outfit on the screen, their ride sent to them) or the home's own
  function pick(who){
    const f = S.list.find(x => x.a === who), c = rd('pw.cfg', {}) || {};
    if(f){ if(!S.own) S.own = {n: c.p2 || '', k: c.k2 || '', l: c.l2 || ''}; S.on = f.a; c.pl = '2'; c.p2 = f.n; if(f.k) c.k2 = f.k; }
    else if(who === 'own'){ const o = S.own; S.on = ''; S.own = null; if(o){ c.p2 = o.n; if(o.k) c.k2 = o.k; c.l2 = o.l || ''; } }
    else return;
    save(); wr('pw.cfg', c); wr('pw.dataT', Date.now());   // newest wins: the workout app passes it on to its remote
    app.recast(); app.log('Player 2: ' + (f ? f.n + ' (a friend)' : nm(c.p2) || 'Player 2')); app.pub();
  }
  // a finished ride: the friend's card, into their box. Answers their name, for the home's own line.
  function card(c, last){
    const f = cur(); if(!f || !c || typeof c.rid !== 'string') return '';
    c.gid = f.gid; c.fin = 1;
    f.box = [c].concat(f.box.filter(x => x && x.rid !== c.rid)).slice(0, MAXC); S.last = {a: f.a, rid: c.rid, n: f.n, ti: c.ti, at: Date.now(), c: 1};
    put(f, last); app.log('Sent to ' + f.n + ': ' + c.ti + ' (' + c.min + ' min)'); return f.n;
  }
  // "Sam wasn't here": a note in the card's place takes the ride out of their history, and this home's line loses "with Sam"
  function undo(){
    const l = S.last; if(!l || !l.c || Date.now() - l.at > TEN) return; const f = S.list.find(x => x.a === l.a); S.last = null;
    if(f){ f.box = [{rid: l.rid, at: Date.now(), gid: f.gid, void: 1}].concat(f.box.filter(c => c.rid !== l.rid)).slice(0, MAXC); put(f); } else save();
    const a = rd('pw.logs', []), x = Array.isArray(a) ? a.find(y => y && y.rid === l.rid && !y.bud) : null;
    if(x && x.w === l.n){ delete x.w; wr('pw.logs', a); wr('pw.dataT', Date.now()); }
    app.log('Taken back out of ' + l.n + '’s history'); app.pub();
  }
  // a buddy kept as a linked friend: k is the lasting {id, key} the two apps agreed, q the buddy {gid, n, k}
  const has = gid => S.list.some(f => f.gid === gid), full = () => S.list.length >= MAXF;
  function add(k, q){
    if(!k || !ID.test(k.id) || !KEY.test(k.key) || !q || !GID.test(q.gid) || !nm(q.n) || full()) return false;
    const f = {a: rnd(6), id: k.id, key: k.key, wk: BB.make().wk, gid: q.gid, n: nm(q.n), k: typeof q.k === 'string' ? q.k.slice(0, 80) : '', at: Date.now(), box: []};
    S.list = S.list.filter(x => x.id !== f.id).concat(f).slice(-MAXF); S.msg = ''; put(f); app.pub(); return true;
  }
  function cmd(m){ if(!m) return; if(m.a === 'pick') pick(typeof m.who === 'string' ? m.who.slice(0, 12) : ''); else if(m.a === 'undo') undo(); }
  return {snap, cmd, now, card, add, has, full};
};
