/* Heart rate on the cardio screen: zones, the heart line on the rider cards, the Heart rate panel, and the remote's switches.
   The page (Cardio-Test.html) reads a watch or chest strap over the standard Bluetooth heart rate service, and the PM5's own
   heart rate when a strap is paired with the monitor, and hands the beats here through api.read().
   Zones come from the share of the rider's heart rate range, (beats − resting) ÷ (top − resting), mapped onto the efforts the
   courses already use: 55% is Easy (0.6 × your level), 70% Steady (1.0), 82% Push (1.5), 92% Sprint (2.2). The top comes from the
   age (208 − 0.7 × age) and rises if the rider holds a higher rate; resting starts at 60 and drops if a lower rate is held.
   Heart rate is health data: it stays on the big screen phone. The remote link goes through a public relay, so the remote is told
   only whether a heart rate is coming in, never the beats, the zone or the age. Nothing ever asks anyone to reach a heart rate.
   Plan: Claude outputs/plans/to-review/watch-and-basic-machine-plan.md (stage A).
   Screen: HeartRate.screen(api). Remote: HeartRate.remote(api). Maths: HeartRate.calc(bpm, top, rest). */
(() => {
'use strict';
const KEY = 'cardio.hr';
const ZONES = [{n: 'Rest', at: -1}, {n: 'Easy', at: 0.4}, {n: 'Steady', at: 0.625}, {n: 'Push', at: 0.76}, {n: 'Sprint', at: 0.87}];
const PTS = [[0.55, 0.6], [0.70, 1.0], [0.82, 1.5], [0.92, 2.2]];   // share of range → effort multiple
const REST0 = 60;
const ageTop = age => Math.round(208 - 0.7 * age);
/* bpm → {f: share of range, z: zone index, zn: zone name, e: effort multiple}, or null */
function calc(bpm, top, rest){
  if(!(bpm > 0) || !(top > rest)) return null;
  const f = (bpm - rest) / (top - rest);
  let z = 0; for(let i = ZONES.length - 1; i > 0; i--) if(f >= ZONES[i].at){ z = i; break; }
  let e = PTS[3][1];
  if(f <= PTS[0][0]) e = Math.max(0, PTS[0][1] * (f - 0.3) / (PTS[0][0] - 0.3));
  else for(let i = 0; i < 3; i++) if(f <= PTS[i + 1][0]){ const [a, x] = PTS[i], [b, y] = PTS[i + 1]; e = x + (y - x) * (f - a) / (b - a); break; }
  return {f, z, zn: ZONES[z].n, e};
}
const LS = {get(k){ try{ return localStorage.getItem(k); }catch(e){ return null; } }, set(k, v){ try{ localStorage.setItem(k, v); }catch(e){} }};
function load(){
  let v = {}; try{ v = JSON.parse(LS.get(KEY) || '{}') || {}; }catch(e){}
  const n = (x, a, b) => typeof x === 'number' && x >= a && x <= b ? Math.round(x) : 0;
  return {age: n(v.age, 10, 100), top: n(v.top, 120, 230), rest: n(v.rest, 35, 100), num: v.num !== false, lane: v.lane === 'row' ? 'row' : 'bike'};
}
function css(text){ const s = document.createElement('style'); s.textContent = text; document.head.appendChild(s); }
const esc = s => String(s).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'})[c]);

/* =====================================================================================================
   Big screen
   api: {state, read() -> {watch: {on, bpm, at, name}, pm: {bpm, at}}, defLane() -> 'bike'|'row', log(s), pub(), guide(dev)}
   Writes state.bike/row.hr (beats, 0 when none), .hrZ (zone index or -1) and .hrE (effort multiple, 0 until the age is set).
   ===================================================================================================== */
function screen(api){
  css(`
.hr{display:flex;align-items:baseline;gap:.4em;font:700 clamp(.78rem,calc(var(--u)*2.5),1.3rem)/1.05 var(--display);letter-spacing:.06em;text-transform:uppercase;color:var(--muted);white-space:nowrap}
.hr[hidden]{display:none}
.card.row .hr{justify-content:flex-end}
.hr i{font-style:normal;color:#ff5a7a;display:inline-block;animation:hrBeat 1s ease-out infinite}
.hr b{color:var(--text);font-variant-numeric:tabular-nums} .hr small{font-size:.75em;color:var(--muted)} .hr u{text-decoration:none}
.hr[data-z="0"] u{color:var(--muted)} .hr[data-z="1"] u{color:#8fd3ff} .hr[data-z="2"] u{color:var(--ok)} .hr[data-z="3"] u{color:var(--amber)} .hr[data-z="4"] u{color:#ff6a5a}
@keyframes hrBeat{0%,45%,100%{transform:scale(1)}15%{transform:scale(1.28)}}
@media (prefers-reduced-motion:reduce){.hr i{animation:none}}
#hrp{position:fixed;top:0;right:0;bottom:0;width:min(94vw,440px);display:grid;grid-template-rows:auto 1fr;gap:8px;padding:14px;background:color-mix(in srgb,var(--ink) 94%,transparent);border-left:1px solid var(--line);z-index:7}
#hrp[hidden]{display:none}
#hrp header{display:flex;align-items:center;justify-content:space-between}
#hrp header b,#hrp h3{margin:0;font:700 1rem var(--display);letter-spacing:.14em;text-transform:uppercase}
#hrp h3{margin:16px 0 6px;color:var(--muted);font-size:.86rem}
#hrp button{min-height:44px;padding:0 12px;border-radius:10px;background:var(--raise);border:1px solid var(--line);color:var(--text);font:700 .95rem var(--display);letter-spacing:.06em;text-transform:uppercase;cursor:pointer}
#hrp button[aria-pressed="true"]{border-color:var(--amber);color:var(--amber)}
#hrp .hp-body{overflow:auto}
#hrp .hp-row{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:6px 0}
#hrp .hp-age{min-width:2.6em;text-align:center;font:800 1.8rem var(--display);font-variant-numeric:tabular-nums}
#hrp .hp-now{margin:0;font:600 1.05rem/1.35 var(--body)} #hrp .hp-now b{font:800 2.2rem var(--display);color:var(--text)}
#hrp .hp-hint{margin:8px 0 0;font:500 .82rem/1.4 var(--body);color:var(--muted)}
`);
  const S = api.state;
  let cfg = load();
  const save = () => LS.set(KEY, JSON.stringify(cfg));
  const top = () => cfg.age ? Math.max(ageTop(cfg.age), cfg.top || 0) : 0;
  const rest = () => cfg.rest || REST0;

  /* the heart line on each rider card */
  const line = {};
  for(const [l, id] of [['bike', 'bk-card'], ['row', 'rw-card']]){
    const side = document.querySelector('#' + id + ' .side'); if(!side) continue;
    const el = document.createElement('div'); el.className = 'hr'; el.id = (l === 'bike' ? 'bk' : 'rw') + '-hr'; el.hidden = true;
    el.innerHTML = '<i aria-hidden="true">♥</i><b></b><small></small><u></u>'; side.appendChild(el);
    line[l] = {el, i: el.querySelector('i'), b: el.querySelector('b'), s: el.querySelector('small'), u: el.querySelector('u'), sig: null};   // null: not painted yet, so the first paint always runs
  }
  /* the bar's button for the panel, beside Connect watch */
  const btn = document.createElement('button'); btn.id = 'b-hrs'; btn.textContent = 'Heart rate'; btn.hidden = true;
  { const after = document.getElementById('b-hr'), bar = document.querySelector('.bar'); if(after) after.after(btn); else if(bar) bar.appendChild(btn); }
  btn.addEventListener('click', () => open(!panelOpen));

  /* the panel: age, the number on or off, whose watch */
  const pn = document.createElement('aside'); pn.id = 'hrp'; pn.hidden = true; pn.setAttribute('aria-label', 'Heart rate');
  pn.innerHTML = `<header><b>Heart rate</b><button data-a="x">Close</button></header><div class="hp-body">
    <p class="hp-now" id="hp-now"></p>
    <h3>Age of the rider wearing it</h3>
    <div class="hp-row"><button data-a="age" data-d="-5">−5</button><button data-a="age" data-d="-1">−1</button><span class="hp-age" id="hp-age">–</span><button data-a="age" data-d="1">+1</button><button data-a="age" data-d="5">+5</button></div>
    <p class="hp-hint" id="hp-range"></p>
    <h3>On the big screen</h3>
    <div class="hp-row"><button data-a="num" id="hp-num"></button></div>
    <div id="hp-whose"><h3>Whose heart rate</h3><div class="hp-row"><button data-a="lane" data-l="bike" id="hp-lb">Bike rider</button><button data-a="lane" data-l="row" id="hp-lr">Rower</button></div></div>
    <div class="hp-row" style="margin-top:14px"><button data-a="guide">How to connect a watch</button><button data-a="forget" id="hp-forget">Forget learned top and resting</button></div>
    <p class="hp-hint">Zones come from the age: Easy, Steady, Push and Sprint, the same words as the ride’s efforts. Nothing here asks you to reach a heart rate. The heart rate stays on this phone: the remote is only told that one is coming in.</p>
  </div>`;
  document.body.appendChild(pn);
  let panelOpen = false;
  function open(on){ panelOpen = !!on; pn.hidden = !panelOpen; paintPanel(true); api.pub(); }
  pn.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if(!b) return; const a = b.dataset.a;
    if(a === 'x') return open(false);
    if(a === 'age'){ const d = Number(b.dataset.d); cfg.age = cfg.age ? Math.max(10, Math.min(100, cfg.age + d)) : 40; save(); api.log('Heart rate: age set'); }
    if(a === 'num') cmd({num: !cfg.num});
    if(a === 'lane') cmd({lane: b.dataset.l});
    if(a === 'forget'){ cfg.top = 0; cfg.rest = 0; save(); api.log('Heart rate: learned top and resting forgotten'); }
    if(a === 'guide'){ open(false); api.guide('hr'); return; }
    paintPanel(true); });
  addEventListener('keydown', e => { if(panelOpen && e.key === 'Escape') open(false); });

  /* learning: a top held above the age's for 15 s, a resting rate held below 60 for a minute */
  const learn = {hi: 0, hiMin: 0, lo: 0, loMax: 0};
  function teach(bpm, now){
    const t = top();
    if(t && bpm > t){ if(!learn.hi){ learn.hi = now; learn.hiMin = bpm; } learn.hiMin = Math.min(learn.hiMin, bpm);
      if(now - learn.hi > 15000 && learn.hiMin > t){ cfg.top = learn.hiMin; save(); api.log('Heart rate: top raised to ' + cfg.top); learn.hi = 0; } }
    else learn.hi = 0;
    if(bpm < rest() && bpm >= 35){ if(!learn.lo){ learn.lo = now; learn.loMax = bpm; } learn.loMax = Math.max(learn.loMax, bpm);
      if(now - learn.lo > 60000 && learn.loMax < rest()){ cfg.rest = learn.loMax; save(); api.log('Heart rate: resting lowered to ' + cfg.rest); learn.lo = 0; } }
    else learn.lo = 0;
  }

  let cur = {live: false, src: '', on: false, two: false, bpm: 0};
  function you(){ return ['bike', 'row'].filter(l => S[l].who === 'you'); }
  function tick(){
    const now = performance.now(), r = api.read() || {}, w0 = r.watch || {}, p0 = r.pm || {};
    const w = w0.on && now - w0.at < 5000 && w0.bpm > 0 ? w0.bpm : 0, p = now - (p0.at || -1e9) < 5000 && p0.bpm > 0 ? p0.bpm : 0;
    const ys = you(), two = ys.length === 2;
    const per = {bike: 0, row: 0}, src = {bike: '', row: ''};
    if(p){ per.row = p; src.row = 'pm5'; }   // a strap paired with the PM5 is the rower's
    if(w){ const l = ys.length === 1 ? ys[0] : two ? cfg.lane : api.defLane(); per[l] = w; src[l] = 'watch'; }   // the watch wins on its own lane
    const main = w || p; if(main) teach(main, now);
    const t = top(), rs = rest();
    for(const l of ['bike', 'row']){
      const c = per[l] && t ? calc(per[l], t, rs) : null;
      S[l].hr = per[l]; S[l].hrZ = c ? c.z : -1; S[l].hrE = c ? c.e : 0;
      paintLine(l, per[l], c);
    }
    cur = {live: !!main, src: w ? 'watch' : p ? 'pm5' : '', on: !!w0.on, two, bpm: main, name: w0.name || ''};
    btn.hidden = !(w0.on || main || panelOpen);
    btn.dataset.on = main ? '1' : '0';
    if(panelOpen) paintPanel(false);
  }
  function paintLine(l, bpm, c){
    const L = line[l]; if(!L) return;
    const sig = bpm ? [Math.round(bpm), c ? c.z : -1, cfg.num ? 1 : 0, cfg.age ? 1 : 0].join() : '';
    if(sig === L.sig) return; L.sig = sig;
    L.el.hidden = !bpm; if(!bpm) return;
    L.el.dataset.z = c ? String(c.z) : '';
    L.i.style.animationDuration = (60 / Math.max(30, bpm)).toFixed(2) + 's';
    L.b.textContent = cfg.num ? String(Math.round(bpm)) : '';
    L.s.textContent = cfg.num && !c ? 'bpm' : '';
    L.u.textContent = c ? c.zn : cfg.num ? '' : 'on';
    L.el.setAttribute('aria-label', 'Heart rate' + (cfg.num ? ' ' + Math.round(bpm) : '') + (c ? ', ' + c.zn : ''));
  }
  let pSig = '';
  function paintPanel(force){
    const t = top(), c = cur.bpm && t ? calc(cur.bpm, t, rest()) : null;
    const sig = [cur.bpm, cur.src, cfg.age, cfg.num, cfg.lane, cur.two, cfg.top, cfg.rest].join();
    if(!force && sig === pSig) return; pSig = sig;
    const from = cur.src === 'watch' ? 'from ' + (cur.name || 'the watch') : cur.src === 'pm5' ? 'from the rower’s monitor' : '';
    pn.querySelector('#hp-now').innerHTML = cur.bpm ? `<b>${Math.round(cur.bpm)}</b> beats a minute${c ? ' · ' + c.zn : ''}<br><span style="color:var(--muted)">${esc(from)}</span>`
      : cur.on ? 'Watch connected. Waiting for a beat: keep it snug on the wrist.' : 'No heart rate coming in. Tap Connect watch on the bar, or see How to connect a watch.';
    pn.querySelector('#hp-age').textContent = cfg.age ? String(cfg.age) : '–';
    pn.querySelector('#hp-range').textContent = cfg.age ? 'Top heart rate ' + t + (cfg.top > ageTop(cfg.age) ? ' (learned on a ride)' : ' (from the age)') + ' · resting ' + rest() + (cfg.rest ? ' (learned)' : ' (a starting guess)') : 'Set the age to see zones. Tap + or − to start at 40.';
    const nb = pn.querySelector('#hp-num'); nb.textContent = cfg.num ? 'Number: shown' : 'Number: hidden'; nb.setAttribute('aria-pressed', String(!cfg.num));
    pn.querySelector('#hp-whose').hidden = !cur.two;
    pn.querySelector('#hp-lb').setAttribute('aria-pressed', String(cfg.lane === 'bike')); pn.querySelector('#hp-lr').setAttribute('aria-pressed', String(cfg.lane === 'row'));
    pn.querySelector('#hp-forget').hidden = !(cfg.top || cfg.rest);
  }
  function cmd(m){ if(!m) return;
    if(typeof m.num === 'boolean' && m.num !== cfg.num){ cfg.num = m.num; save(); api.log('Heart rate: number ' + (cfg.num ? 'shown' : 'hidden')); }
    if((m.lane === 'bike' || m.lane === 'row') && m.lane !== cfg.lane){ cfg.lane = m.lane; save(); api.log('Heart rate: the watch is the ' + (m.lane === 'bike' ? 'bike rider' : 'rower') + '’s'); }
    if(m.open === true || m.open === false) open(m.open);
    for(const l of ['bike', 'row']) if(line[l]) line[l].sig = null;   // repaint both, including the one losing the heart rate
    tick(); if(panelOpen) paintPanel(true); api.pub();
  }
  setInterval(tick, 250); tick();
  return {
    cmd, open, get cfg(){ return Object.assign({}, cfg); },
    /* for the remote: no beats, no zone, no age (the link goes through a public relay) */
    snap(){ return {live: cur.live ? 1 : 0, src: cur.src, on: cur.on ? 1 : 0, num: cfg.num ? 1 : 0, two: cur.two ? 1 : 0, lane: cfg.lane, aged: cfg.age ? 1 : 0, open: panelOpen ? 1 : 0}; }
  };
}

/* =====================================================================================================
   Remote: whether a heart rate is coming in, and the two switches. api: {send(k, extra), st() -> the screen's latest state or null}
   ===================================================================================================== */
function remote(api){
  css(`#hrr p{margin:0 0 10px} #hrr .row{margin-bottom:8px} #hrr .hrr-on{color:#ff7a90;font-weight:700} #hrr button[aria-pressed="true"]{border-color:var(--amber);color:var(--amber)}`);
  const sec = document.createElement('section'); sec.id = 'hrr'; sec.hidden = true; sec.setAttribute('aria-label', 'Heart rate');
  const lanes = document.getElementById('lanes'), host = document.querySelector('#ui > div');
  if(lanes) lanes.after(sec); else if(host) host.appendChild(sec);
  let sig = '';
  function paint(){
    const s = api.st(), h = s && s.hr;
    const ns = h ? JSON.stringify(h) : ''; if(ns === sig) return; sig = ns;
    sec.hidden = !h; if(!h) return;
    let t = '<h2>Heart rate</h2>';
    if(h.live) t += `<p><span class="hrr-on">♥ Coming in</span> from ${h.src === 'pm5' ? 'the rower’s monitor' : 'the watch'}. The number and zone show on the big screen.</p>`;
    else if(h.on) t += '<p>Watch connected, waiting for a beat. Keep it snug on the wrist.</p>';
    else t += `<p>No watch connected. A watch or chest strap shows your heart rate and zone on the big screen.</p><div class="row"><button data-a="guide">How to connect a watch</button></div>`;
    t += `<div class="row"><button data-a="num" aria-pressed="${h.num ? 'false' : 'true'}">Number on big screen: ${h.num ? 'shown' : 'hidden'}</button></div>`;
    if(h.two) t += `<div class="row"><span class="lbl">Whose</span><button data-a="lane" data-l="bike" aria-pressed="${h.lane === 'bike'}">Bike rider</button><button data-a="lane" data-l="row" aria-pressed="${h.lane === 'row'}">Rower</button></div>`;
    if(h.live && !h.aged) t += '<p class="hint">For zones, set the rider’s age on the big screen: tap Heart rate on its bar.</p>';
    t += '<p class="hint" style="margin:0">The heart rate itself stays on the big screen phone. This remote is only told that one is coming in.</p>';
    sec.innerHTML = t;
    sec.querySelectorAll('[data-a]').forEach(b => b.addEventListener('click', () => {
      const a = b.dataset.a;
      if(a === 'guide') api.send('guide', {a: 'open', d: 'hr'});
      else if(a === 'num') api.send('hr', {num: !h.num});
      else if(a === 'lane') api.send('hr', {lane: b.dataset.l});
    }));
  }
  setInterval(paint, 250);
  return {paint};
}

window.HeartRate = {screen, remote, calc, ageTop, ZONES};
})();
