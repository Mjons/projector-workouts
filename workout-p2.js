/* Player 2 is a friend: a friend who trains at your place as your Player 2 gets their own part of every two-player workout in their
   own app. Loaded by both workout files; cardio/buddy.js does the locking, the relay channel and the server's box.

   The big screen keeps the links (pw.p2l): up to six friends, which of them is Player 2 today, and the home's own Player 2 name and
   outfit so they come back when a friend is switched off. A phone that is a remote only shows what the screen says (state.p2) and
   sends it commands (t:'p2').

   Linking, once: the screen makes an invite and shows its code (ride.html#<id>.<key>.p). The friend's phone says who they are; the
   home says yes; the two apps then agree a lasting id and key between themselves (BTBuddy.pair / agree), so the lasting key is never
   in the link or on the home's own channel. After each two-player workout the screen writes the friend's card into their box on the
   server, locked. The friend's app picks it up the next time it opens (RideIn in the workout files).

   window.createP2(app) -> {snap, cmd, card, paint, view, slot}
   app: {screen, off, storage, cfg(), applyCfg(o), saveData(), push(), send(t, x), linked(), remote(), toast(t), qr(text), unsend(rid)} */
window.createP2 = app => {
  const BB = window.BTBuddy, none = {snap: () => null, cmd(){}, card: () => null, paint(){}, slot: () => ''};
  if(!app || app.off || !BB || !window.crypto || !crypto.subtle) return none;
  const KEEP = !!app.screen, K = 'pw.p2l', INV = 'pw.budInv', MAXF = 6, MAXC = 24, TEN = 600e3, DAY = 864e5, LS = app.storage;
  const ID = /^[A-Za-z0-9_-]{12}$/, KEY = /^[A-Za-z0-9_-]{22}$/, WK = /^[A-Za-z0-9_-]{24}$/, GID = /^[A-Za-z0-9_-]{6,16}$/;
  const $ = id => document.getElementById(id);
  const nm = v => typeof v === 'string' ? v.replace(/[^\p{L}\p{N} .'-]/gu, '').trim().slice(0, 14) : '';
  const rnd = n => { let s = ''; for(const b of crypto.getRandomValues(new Uint8Array(n))) s += 'abcdefghijklmnopqrstuvwxyz0123456789'[b % 36]; return s; };
  const host = () => nm(app.cfg().p1);

  /* ---------- the big screen: the links, who is Player 2 today, the cards ---------- */
  const S = {list: [], on: '', own: null, last: null, msg: ''};
  function load(){ const o = LS.get(K, null); if(!o || typeof o !== 'object') return;
    S.list = (Array.isArray(o.list) ? o.list : []).filter(f => f && ID.test(f.id) && KEY.test(f.key) && WK.test(f.wk) && typeof f.a === 'string' && GID.test(f.gid) && nm(f.n)).slice(0, MAXF);
    S.list.forEach(f => { if(!Array.isArray(f.box)) f.box = []; });
    S.on = S.list.some(f => f.a === o.on) ? o.on : ''; S.own = o.own && typeof o.own === 'object' ? o.own : null;
    S.last = o.last && typeof o.last === 'object' ? o.last : null; S.msg = typeof o.msg === 'string' ? o.msg.slice(0, 120) : ''; }
  // the cardio screen (cardio/p2-ride.js) is another page on this device and writes the same list: a ride's card, a switch of Player 2
  if(KEEP){ load(); addEventListener('storage', e => { if(e.key === K){ load(); app.push(); } }); }
  const save = () => { if(KEEP) LS.set(K, S); };
  let L = null;   // linking right now: {inv, url, ch, ask: {gid, n, k, pub}, ok: {gid, pub, until}, until}

  function snap(){
    if(!KEEP) return null; if(!S.list.length && !L && !S.msg) return null;
    const c = app.cfg(), l = S.last && !S.last.c && Date.now() - S.last.at < TEN ? S.last : null;   // c: a ride, shown on the cardio remote
    const o = {fr: S.list.map(f => ({a: f.a, n: f.n, seen: f.seen || 0, at: f.at})), on: S.on, pl: c.pl === '1' ? '1' : '2', own: S.own ? nm(S.own.n) : nm(c.p2)};
    if(L) o.lk = {u: L.url, ask: L.ask ? L.ask.n : '', ok: L.ok ? 1 : 0}; if(l) o.last = {rid: l.rid, n: l.n, ti: l.ti}; if(S.msg) o.msg = S.msg;
    return o;
  }
  // who is Player 2: a linked friend (their name and outfit on the screen, their part sent to them), the home's own, or nobody
  function pick(who){
    const f = S.list.find(x => x.a === who), c = app.cfg();
    if(f){ if(!S.own) S.own = {n: c.p2 || '', k: c.k2 || '', l: c.l2 || ''}; S.on = f.a; const p = {pl: '2', p2: f.n}; if(f.k) p.k2 = f.k; app.applyCfg(p); }
    else { const o = S.own, p = {pl: who === 'me' ? '1' : '2'}; S.on = ''; S.own = null; if(o){ p.p2 = o.n; if(o.k) p.k2 = o.k; p.l2 = o.l || ''; } app.applyCfg(p); }
    save(); app.saveData();
  }
  const cut = f => ({id: f.id, key: f.key, wk: f.wk, long: 1});
  function flush(f, extra){
    f.dirty = 1; f.tried = Date.now(); save();
    return BB.put(cut(f), Object.assign({cards: f.box}, extra || {})).then(r => { if(!r || !r.ok) return false;
      f.dirty = 0; if(r.seen) f.seen = r.seen; save(); if(r.stop && S.list.includes(f)) unlink(f.a, f.n + ' stopped receiving, so nothing more is sent to them.'); app.push(); return true; }, () => false);
  }
  function unlink(a, msg){
    const f = S.list.find(x => x.a === a); if(!f) return;
    if(S.on === a) pick('own');
    S.list = S.list.filter(x => x !== f); if(msg) S.msg = msg; if(S.last && S.last.a === a) S.last = null; save();
    BB.put(cut(f), {cards: f.box, end: 1});   // their app is told, keeps what it has, and forgets the link
    app.push();
  }
  // a finished two-player workout: the friend's card, into their box. Answers {rid, n} for the home's own line.
  // o.duo: Player 2's own routine in Each your own, which always has two people
  function card(o){
    if(!KEEP || !o) return null; const f = S.list.find(x => x.a === S.on); if(!f || (!o.duo && app.cfg().pl !== '2')) return null;
    const rid = 'w' + rnd(9), c = {rid, at: Date.now(), key: String(o.key || '').slice(0, 40), type: o.type === 's' ? 's' : 'w', min: o.min, full: o.full ? 1 : 0, pc: o.pc, ok: o.ok ? 1 : 0,
      ti: String(o.ti || 'Workout').slice(0, 40), tg: String(o.tg || '').slice(0, 24), w: host(), gid: f.gid, fin: 1};
    if(o.sc) c.sc = o.sc; if(Array.isArray(o.lf) && o.lf.length) c.lf = o.lf.slice(0, 16); if(Array.isArray(o.fm) && o.fm.length) c.fm = o.fm.slice(0, 12);
    f.box = [c].concat(f.box).slice(0, MAXC); S.last = {a: f.a, rid, n: f.n, ti: c.ti, at: c.at}; flush(f);
    return {rid, n: f.n};
  }
  // weights the friend picks after the finish (the last moves' questions are answered then) join the card already sent: the same card
  // again with v one higher, which their app takes in place of the first
  function amend(rid, lf){
    const l = S.last; if(!KEEP || !l || l.c || l.rid !== rid || !Array.isArray(lf) || !lf.length) return;
    const f = S.list.find(x => x.a === l.a), c = f && f.box.find(x => x.rid === rid && !x.void); if(!c) return;
    const n = lf.slice(0, 16); if(JSON.stringify(n) === JSON.stringify(c.lf || [])) return;
    c.lf = n; c.v = (c.v || 0) + 1; flush(f);
  }
  // "Sam wasn't here": the card comes back out of their box, and a note in its place takes the line out of their history
  function undo(){
    const l = S.last; if(!l || l.c || Date.now() - l.at > TEN) return; const f = S.list.find(x => x.a === l.a); S.last = null;
    if(f){ f.box = [{rid: l.rid, at: Date.now(), gid: f.gid, void: 1}].concat(f.box.filter(c => c.rid !== l.rid)).slice(0, MAXC); flush(f); }
    save(); app.unsend(l.rid);
  }

  /* linking: an invite's channel, open for fifteen minutes or until someone is linked */
  function end(){ if(!L) return; try{ L.ch.close(); }catch(e){} L = null; }
  function begin(){
    if(S.list.length >= MAXF) return; end();
    const inv = BB.make(), ch = BB.channel(inv, 's', got); if(!ch) return;
    L = {inv, url: BB.link(inv, null, 1), ch, ask: null, ok: null, until: Date.now() + 15 * 60e3};
  }
  function got(m){
    if(!L || !m) return;
    if(m.t === 'want'){ const n = nm(m.n); if(!n || !GID.test(String(m.gid || '')) || typeof m.pub !== 'string' || m.pub.length < 80 || m.pub.length > 100) return;
      if(L.ok || (L.ask && L.ask.gid !== m.gid)) return;   // one question at a time
      if(!L.ask){ L.ask = {gid: m.gid, n, k: typeof m.k === 'string' ? m.k.slice(0, 80) : '', pub: m.pub}; app.push(); } return; }
    if(m.t === 'done' && L.ok && m.gid === L.ok.gid){ end(); app.push(); }
  }
  async function answer(yes){
    if(!L || !L.ask) return; const q = L.ask, ch = L.ch; L.ask = null;
    if(!yes){ ch.send({t: 'no', to: q.gid}); app.push(); return; }
    const mine = await BB.pair(), k = await BB.agree(mine.priv, q.pub); if(!k || !L || L.ch !== ch){ app.push(); return; }
    const f = {a: rnd(6), id: k.id, key: k.key, wk: BB.make().wk, gid: q.gid, n: q.n, k: q.k, at: Date.now(), box: []};
    S.list = S.list.filter(x => x.id !== f.id).concat(f).slice(-MAXF); S.msg = '';
    L.ok = {gid: q.gid, pub: mine.pub, until: Date.now() + 60e3}; ch.send({t: 'ok', to: q.gid, pub: mine.pub, host: host()});
    pick(f.a); flush(f); app.push();
  }
  function cmd(c){
    if(!KEEP || !c) return; const a = c.a, who = typeof c.who === 'string' ? c.who.slice(0, 12) : '';
    if(a === 'new') begin(); else if(a === 'cancel') end(); else if(a === 'yes') answer(true); else if(a === 'no') answer(false);
    else if(a === 'pick') pick(who); else if(a === 'unlink') unlink(who, ''); else if(a === 'undo') undo(); else if(a === 'seen'){ S.msg = ''; save(); }
  }
  if(KEEP){
    setInterval(() => {
      if(L){ if(Date.now() > L.until || (L.ok && Date.now() > L.ok.until)){ end(); app.push(); }
        else { L.ch.send({t: 'lk', host: host()}); if(L.ok) L.ch.send({t: 'ok', to: L.ok.gid, pub: L.ok.pub, host: host()}); } }
      S.list.forEach(f => { if(f.dirty && Date.now() - (f.tried || 0) > 30e3) flush(f); });   // a card that couldn't be sent goes again
    }, 2000);
    // now and then: has their app picked anything up, or said stop? Cards nobody has picked up for 60 days end the link.
    const check = () => S.list.slice().forEach(f => BB.stat(cut(f)).then(r => {
      if(r){ if(r.seen) f.seen = r.seen; if(r.stop){ unlink(f.a, f.n + ' stopped receiving, so nothing more is sent to them.'); return; } save(); }
      const wait = f.box.filter(c => !c.void && c.at > (f.seen || 0));
      if(wait.length && Date.now() - wait[wait.length - 1].at > 60 * DAY) unlink(f.a, f.n + '’s app hasn’t picked up a workout for 60 days, so sending stopped.');
    }, () => {}));
    setTimeout(check, 8000); setInterval(check, 6 * 3600e3);
  }

  /* ---------- what people see: the chip by Start, the picker, the link panel, Settings, "Sent to Sam" ---------- */
  const V = () => KEEP ? snap() : app.remote();
  const act = c => { if(KEEP){ cmd(c); app.push(); paint(); } else if(app.linked()) app.send('p2', c); else app.toast('Turn on your big screen first.'); };
  const mk = (tag, cls, text) => { const e = document.createElement(tag); if(cls) e.className = cls; if(text != null) e.textContent = text; return e; };
  const btn = (text, fn, cls) => { const b = mk('button', cls || '', text); b.type = 'button'; b.addEventListener('click', fn); return b; };
  const ago = t => { const d = Math.floor((Date.now() - t) / DAY); return d <= 0 ? 'today' : d === 1 ? 'yesterday' : d + ' days ago'; };
  const css = mk('style'); css.textContent = '.p2c{justify-self:start;cursor:pointer}.p2c[data-s="on"]{border-color:var(--ok)}#p2-sent{border-color:var(--ok)}#p2-sent h3{color:var(--ok)}'
    + '#p2d .pr-qr{margin:0 auto;width:min(60vw,220px)}#p2d .p2-pick{display:grid;gap:8px}#p2d .p2-pick button{min-height:58px;text-align:left;padding:9px 16px;border:1px solid var(--line);border-radius:14px;background:var(--ink,#0b1220);font:700 1.1rem/1.2 var(--body,system-ui)}#p2d .p2-pick button[aria-pressed="true"]{border-color:var(--amber,#ffc44d);color:var(--amber,#ffc44d)}'
    + '#p2d .p2-pick small{display:block;margin-top:2px;font-weight:500;font-size:.85rem;color:var(--muted)}#p2-set{display:grid;gap:10px}';
  document.head.appendChild(css);
  const chip = btn('', () => { dlg = 'pick'; dlgAt = Date.now(); paint(); }, 'chip p2c'); chip.id = 'pv-p2'; chip.hidden = true;
  const sent = mk('section', 'sets'); sent.id = 'p2-sent'; sent.hidden = true;
  const setH = mk('h3', 'set-sub', 'Player 2 is a friend'), setB = mk('div'); setB.id = 'p2-set';
  const box = mk('div', 'cj'); box.id = 'p2d'; box.hidden = true; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true');
  const inner = mk('div', 'cj-box'); box.appendChild(inner); document.body.appendChild(box);
  { const go = $('pv-go'); if(go) go.before(chip); const cols = document.querySelector('.hm-cols'); if(cols) cols.before(sent);
    const row = $('nm-save') && $('nm-save').closest('.set'); if(row){ row.after(setH); setH.after(setB); } }
  let dlg = '', dlgAt = 0, hid = '', sig = '', sure = '', had = -1, hadLk = false;
  const recs = () => { const a = LS.get(INV, []); return Array.isArray(a) ? a.filter(x => x && x.kind === 'p2' && !x.off && ID.test(x.id) && KEY.test(x.key)) : []; };
  const qrs = new Map();
  function qr(text){
    const h = mk('div', 'pr-qr'); let q = qrs.get(text); if(q === undefined){ q = app.qr(text); qrs.set(text, q); } if(!q){ h.hidden = true; return h; }
    const NS = 'http://www.w3.org/2000/svg', s = document.createElementNS(NS, 'svg'), p = document.createElementNS(NS, 'path');
    s.setAttribute('viewBox', '-4 -4 ' + (q.n + 8) + ' ' + (q.n + 8)); s.setAttribute('shape-rendering', 'crispEdges'); s.setAttribute('role', 'img'); s.setAttribute('aria-label', 'Code for your friend to scan');
    p.setAttribute('d', q.d); s.appendChild(p); h.appendChild(s); return h;
  }
  async function share(u){
    try{ if(navigator.share){ await navigator.share({title: 'Train with me', text: 'Link up as my Player 2, and the workouts we do together land in your own app.', url: u}); return; } }catch(e){ if(e && e.name === 'AbortError') return; }
    try{ await navigator.clipboard.writeText(u); app.toast('Link copied'); }catch(e){ app.toast(u); }
  }
  async function stopIn(r){
    const x = await BB.stop({id: r.id, key: r.key}); if(!x){ app.toast('Couldn’t reach burntout.app. Try again in a moment.'); return; }
    // kept in the list, switched off: an account's backup joins lists and would bring a removed link back
    const a = LS.get(INV, []); LS.set(INV, (Array.isArray(a) ? a : []).map(y => y && y.id === r.id ? Object.assign({}, y, {off: 1, at: Date.now()}) : y)); app.toast('Stopped. Nothing more comes from ' + (nm(r.host) || 'them') + '.'); sig = ''; paint();
  }
  const twice = (key, b, text, fn) => () => { if(sure === key){ sure = ''; fn(); return; } sure = key; b.textContent = text; setTimeout(() => { if(sure === key){ sure = ''; sig = ''; paint(); } }, 3500); };

  function paint(){
    const v = V() || {fr: []}, fr = Array.isArray(v.fr) ? v.fr : [], lk = v.lk || null, mine = recs(), on = fr.find(f => f.a === v.on), two = v.pl !== '1';
    if(dlg === 'link' && !lk && Date.now() - dlgAt > 4000) dlg = '';              // linked, or called off somewhere else
    if(!dlg && lk && (KEEP || lk.ask)){ dlg = 'link'; dlgAt = Date.now(); }        // the big screen shows the code; every phone gets the question
    if(had >= 0 && fr.length > had && (lk || hadLk)) app.toast(fr[fr.length - 1].n + ' is linked as your Player 2'); had = fr.length; hadLk = !!lk;
    const s = JSON.stringify([v, dlg, hid, mine.map(r => r.id), KEEP || app.linked()]); if(s === sig) return; sig = s;

    chip.hidden = !fr.length; chip.dataset.s = on && two ? 'on' : '';
    chip.textContent = 'Player 2: ' + (!two ? 'just me' : on ? on.n + ' ↗' : v.own || 'Player 2');
    chip.setAttribute('aria-label', chip.textContent + '. Change who Player 2 is');

    const l = v.last && v.last.rid !== hid ? v.last : null; sent.hidden = !l;
    if(l){ const p = mk('div', 'pair'); p.append(btn(l.n + ' wasn’t here', () => { hid = l.rid; act({a: 'undo'}); app.toast('Taken back out of ' + l.n + '’s history'); }), btn('OK', () => { hid = l.rid; paint(); }));
      sent.replaceChildren(mk('h3', '', 'Sent to ' + l.n + ' ✓'), mk('p', 'note', l.ti + ': their part goes into their own app.'), p); }

    const rows = [];
    fr.forEach(f => { const r = mk('div', 'set'), b = btn('Unlink', () => {}); b.onclick = twice('u' + f.a, b, 'Really unlink?', () => act({a: 'unlink', who: f.a}));
      const pr = mk('div', 'pair'); pr.appendChild(b); r.append(mk('span', '', f.n + ' ↗ · ' + (f.seen ? 'picked up ' + ago(f.seen) : 'nothing picked up yet')), pr); rows.push(r); });
    if(v.msg){ const r = mk('div', 'set'), pr = mk('div', 'pair'); pr.appendChild(btn('OK', () => act({a: 'seen'}))); r.append(mk('span', '', v.msg), pr); rows.push(r); }
    { const r = mk('div', 'set'), pr = mk('div', 'pair'), full = fr.length >= MAXF, b = btn(full ? 'Six is the most' : fr.length ? 'Link another friend' : 'Link a friend', () => { dlg = 'link'; dlgAt = Date.now(); act({a: 'new'}); paint(); });
      b.id = 'p2-new'; b.disabled = full || (!KEEP && !app.linked()); pr.appendChild(b); r.append(mk('span', '', !KEEP && !app.linked() ? 'Turn on your big screen to link a friend' : 'A friend who trains here'), pr); rows.push(r); }
    rows.push(mk('p', 'note', 'A linked friend trains as your Player 2. After every two-player workout, their own part goes to their own app. Nothing else of yours is shared, and either of you can stop it.'));
    if(mine.length){ rows.push(mk('h3', 'set-sub', 'Workouts from friends'));
      mine.forEach(r => { const row = mk('div', 'set'), b = btn('Stop', () => {}); b.onclick = twice('s' + r.id, b, 'Really stop?', () => stopIn(r));
        const pr = mk('div', 'pair'); pr.appendChild(b); row.append(mk('span', '', 'From ' + (nm(r.host) || 'a friend') + (nm(r.n) ? ', as ' + nm(r.n) : '')), pr); rows.push(row); });
      rows.push(mk('p', 'note', 'Your part of the workouts you do at their place comes to this app.')); }
    setB.replaceChildren(...rows);

    box.hidden = !dlg; if(!dlg){ inner.replaceChildren(); return; }
    const close = () => { const was = dlg; dlg = ''; sig = ''; if(was === 'link' && (V() || {}).lk) act({a: 'cancel'}); paint(); };
    if(dlg === 'pick'){
      const list = mk('div', 'p2-pick'), opt = (who, label, small, cur) => { const b = btn('', () => { dlg = ''; sig = ''; act({a: 'pick', who}); paint(); }); b.append(label); if(small) b.appendChild(mk('small', '', small)); b.setAttribute('aria-pressed', String(!!cur)); list.appendChild(b); };
      fr.forEach(f => opt(f.a, f.n + ' ↗', 'A friend. Their part is sent to their own app.', two && v.on === f.a));
      opt('own', v.own || 'Player 2', 'Your home’s own Player 2. Nothing is sent.', two && !on); opt('me', 'Just me', 'One player. Nothing is sent.', !two);
      const pr = mk('div', 'pair'); pr.appendChild(btn('Close', close));
      inner.replaceChildren(mk('h3', '', 'Player 2 today'), list, pr);
    } else if(lk && lk.ask){
      const pr = mk('div', 'pair'); pr.append(btn('Yes, link ' + lk.ask, () => { act({a: 'yes'}); }, 'cj-go'), btn('No', () => { act({a: 'no'}); }));
      inner.replaceChildren(mk('h3', '', 'Link ' + lk.ask + ' as your Player 2?'), mk('p', '', 'After every two-player workout, ' + lk.ask + '’s own part is sent to their own app. You can switch them off or unlink them at any time.'), pr);
    } else if(lk && lk.ok){
      const pr = mk('div', 'pair'); pr.appendChild(btn('Close', () => { dlg = ''; sig = ''; paint(); }));
      inner.replaceChildren(mk('h3', '', 'Linked'), mk('p', '', 'Player 2 is now your friend. Change it with the Player 2 button by Start.'), pr);
    } else {
      const pr = mk('div', 'pair'); if(lk) pr.appendChild(btn('Send the link', () => share(lk.u), 'cj-go')); pr.appendChild(btn('Close', close));
      inner.replaceChildren(mk('h3', '', 'Link a friend as Player 2'), lk ? qr(lk.u) : mk('p', 'note', 'Making the code…'),
        mk('p', '', lk ? 'Your friend scans this with their own phone, or you send them the link. Then you both say yes.' : ''), pr);
    }
  }
  setInterval(paint, 1000); setTimeout(paint, 0);
  // the friend who is Player 2 now, as a slot for their own weight sheet (Lift.setSlot in the workout files): 'x' + the link's short id, or ''
  const slot = () => { const on = KEEP ? S.on : (app.remote() || {}).on; return typeof on === 'string' && /^[a-z0-9]{6}$/.test(on) ? 'x' + on : ''; };
  return {snap, cmd, card, amend, paint, view: V, slot, slots: () => KEEP ? S.list.map(f => f.a) : []};
};
