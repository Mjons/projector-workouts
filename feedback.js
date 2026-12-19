// Send feedback: one small form that every page's menu opens (BTFeedback.open). It goes to /api/feedback, which keeps it and emails it
// to the owner. With no connection the message waits on this device (localStorage pw.fbq) and goes out by itself once it can.
window.BTFeedback = (() => {
  'use strict';
  const Q = 'pw.fbq', WHO = 'pw.fbContact', API = () => (window.__API || '/api/') + 'feedback';
  const KINDS = [['problem', 'Problem'], ['idea', 'Idea'], ['other', 'Other']];
  const ls = {get(k, d){ try{ const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; }catch(e){ return d; } }, set(k, v){ try{ localStorage.setItem(k, JSON.stringify(v)); }catch(e){} }};
  let box = null, opts = {}, busy = false, back = null;

  const CSS = `
.btfb{position:fixed;inset:0;z-index:2147483000;display:grid;place-items:start center;overflow:auto;padding:max(16px,env(safe-area-inset-top)) 14px 24px;background:rgba(4,8,16,.72);-webkit-backdrop-filter:blur(3px);backdrop-filter:blur(3px)}
.btfb[hidden]{display:none}
.btfb-box{width:min(520px,100%);margin:auto 0;display:grid;gap:12px;padding:18px;border-radius:18px;background:#111a2b;border:1px solid #2a3650;color:#f4f0e6;font:500 1rem/1.4 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;box-shadow:0 18px 60px rgba(0,0,0,.5)}
.btfb-box h3{margin:0;font-size:1.25rem;font-weight:800;line-height:1.2;letter-spacing:.02em}
.btfb-box p{margin:0;color:#9aa6bd;font-size:.92rem}
.btfb-kind{display:grid;grid-template-columns:repeat(3,1fr);gap:6px}
.btfb button{min-height:44px;padding:0 14px;border-radius:12px;border:1px solid #2a3650;background:#1a2538;color:#f4f0e6;font-family:inherit;font-size:.95rem;font-weight:700;line-height:1;cursor:pointer}
.btfb-kind button[aria-pressed="true"]{background:#f4f0e6;color:#0b1220;border-color:transparent}
.btfb textarea,.btfb input[type=text]{width:100%;box-sizing:border-box;padding:12px;border-radius:12px;border:1px solid #2a3650;background:#0b1220;color:#f4f0e6;font-family:inherit;font-size:1rem;line-height:1.4}
.btfb textarea{min-height:130px;resize:vertical}
.btfb label{display:grid;gap:6px;font-weight:600;font-size:.92rem}
.btfb label.btfb-ck{display:flex;align-items:flex-start;gap:10px;font-weight:500;color:#c9d1e0}
.btfb label.btfb-ck input{width:22px;height:22px;margin:0;flex:none;accent-color:#ffc44d}
.btfb-row{display:flex;gap:8px;justify-content:flex-end}
.btfb-row .btfb-go{background:#ffc44d;color:#0b1220;border-color:transparent;min-width:110px}
.btfb button:disabled{opacity:.55;cursor:default}
.btfb-st{min-height:1.3em;font-size:.92rem;color:#ffc44d}
.btfb-st[data-ok="1"]{color:#7ee2a8}
.btfb :focus-visible{outline:3px solid #ffc44d;outline-offset:2px}`;

  function details(){
    const o = {};
    try{ o.page = opts.page || document.title; o.address = location.host + location.pathname; }catch(e){}
    try{ o.screen = innerWidth + '×' + innerHeight + ' @' + (Math.round((devicePixelRatio || 1) * 100) / 100); }catch(e){}
    try{ o.browser = navigator.userAgent; }catch(e){}
    try{ o.language = navigator.language; o.timezone = Intl.DateTimeFormat().resolvedOptions().timeZone; }catch(e){}
    try{ o.installed = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true; }catch(e){}
    try{ o.localTime = new Date().toString().slice(0, 24); }catch(e){}
    try{ const x = typeof opts.details === 'function' ? opts.details() : null; if(x && typeof x === 'object') for(const [k, v] of Object.entries(x)) if(v != null && v !== '') o[k] = typeof v === 'object' ? JSON.stringify(v) : v; }catch(e){}
    return o;
  }

  async function post(item){
    let r;
    try{ r = await fetch(API(), {method: 'POST', headers: {'x-bt': '1', 'content-type': 'application/json'}, body: JSON.stringify(item), cache: 'no-store'}); }
    catch(e){ return {wait: true}; }
    let j = null; try{ j = await r.json(); }catch(e){}
    if(r.ok && j && j.ok) return {ok: true};
    if(!j || r.status >= 500 || r.status === 404) return {wait: true};   // no server here, or it is having trouble: keep it for later
    return {error: j.error || 'That didn’t go through. Try again.', slow: r.status === 429};
  }
  async function flush(){
    const q = ls.get(Q, []); if(!Array.isArray(q) || !q.length || flush.on) return;
    flush.on = true;
    try{
      const left = [];
      for(const it of q){ if(left.length){ left.push(it); continue; } const r = await post(it); if(r.wait || r.slow) left.push(it); }   // stop at the first that can't go yet; drop ones the server refused
      ls.set(Q, left);
    }finally{ flush.on = false; }
  }

  function el(tag, attrs, kids){ const e = document.createElement(tag); for(const [k, v] of Object.entries(attrs || {})){ if(k === 'text') e.textContent = v; else e.setAttribute(k, v); } (kids || []).forEach(c => e.appendChild(c)); return e; }
  function build(){
    const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
    box = el('div', {class: 'btfb', hidden: '', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'btfb-h'});
    const kind = el('div', {class: 'btfb-kind', role: 'group', 'aria-label': 'What kind of feedback'}, KINDS.map(([k, t]) => el('button', {type: 'button', 'data-k': k, 'aria-pressed': 'false', text: t})));
    const inner = el('form', {class: 'btfb-box', novalidate: ''}, [
      el('h3', {id: 'btfb-h', text: 'Send feedback'}),
      el('p', {text: 'Something not working, or an idea? It goes straight to the people who make the app.'}),
      kind,
      el('label', {}, [document.createTextNode('Your message'), el('textarea', {id: 'btfb-msg', maxlength: '4000', placeholder: 'What happened, or what would you like?'})]),
      el('label', {}, [document.createTextNode('Name or email, if you’d like a reply (optional)'), el('input', {type: 'text', id: 'btfb-who', maxlength: '120', autocomplete: 'email'})]),
      el('label', {class: 'btfb-ck'}, [el('input', {type: 'checkbox', id: 'btfb-dev', checked: ''}), el('span', {text: 'Include details about this device (page, phone and browser, screen size). They help with fixing problems.'})]),
      el('p', {class: 'btfb-st', id: 'btfb-st', role: 'status'}),
      el('div', {class: 'btfb-row'}, [el('button', {type: 'button', id: 'btfb-x', text: 'Cancel'}), el('button', {type: 'submit', class: 'btfb-go', id: 'btfb-go', text: 'Send'})])
    ]);
    box.appendChild(inner); document.body.appendChild(box);
    const $ = id => box.querySelector('#' + id);
    kind.addEventListener('click', e => { const b = e.target.closest('button[data-k]'); if(!b) return; kind.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', String(x === b))); });
    $('btfb-x').addEventListener('click', () => close());
    $('btfb-msg').addEventListener('input', () => { if(!busy && $('btfb-st').dataset.ok !== '1') $('btfb-st').textContent = ''; });
    box.addEventListener('click', e => { if(e.target === box && !busy) close(); });
    box.addEventListener('keydown', e => { if(e.key === 'Escape' && !busy){ e.stopPropagation(); close(); } });
    inner.addEventListener('submit', async e => {
      e.preventDefault(); if(busy) return;
      const msg = $('btfb-msg').value.trim(), stEl = $('btfb-st');
      if(!msg){ stEl.dataset.ok = '0'; stEl.textContent = 'Write something first.'; $('btfb-msg').focus(); return; }
      const k = kind.querySelector('[aria-pressed="true"]'), who = $('btfb-who').value.trim();
      const item = {kind: k ? k.dataset.k : 'other', msg, contact: who, page: opts.page || '', info: $('btfb-dev').checked ? details() : null};
      ls.set(WHO, who);
      busy = true; $('btfb-go').disabled = true; stEl.dataset.ok = '0'; stEl.textContent = 'Sending…';
      const r = await post(item);
      busy = false; $('btfb-go').disabled = false;
      if(r.error){ stEl.textContent = r.error; return; }
      if(r.wait){ const q = ls.get(Q, []); q.push(item); ls.set(Q, q.slice(-10)); }
      stEl.dataset.ok = '1'; stEl.textContent = r.ok ? 'Thanks, it’s sent.' : 'Saved on this device. It goes out by itself once it can reach the server.';
      $('btfb-msg').value = ''; $('btfb-go').disabled = true;
      setTimeout(() => { if(!box.hidden) close(); }, r.ok ? 1600 : 3200);
    });
  }
  function open(o){
    opts = o || {};
    if(!box) build();
    const $ = id => box.querySelector('#' + id);
    box.querySelectorAll('.btfb-kind button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.k === (opts.kind || 'problem'))));
    $('btfb-who').value = ls.get(WHO, '') || '';
    $('btfb-st').textContent = ''; $('btfb-go').disabled = false; $('btfb-dev').checked = true;
    back = document.activeElement;
    box.hidden = false;
    setTimeout(() => { try{ $('btfb-msg').focus(); }catch(e){} }, 30);
  }
  function close(){
    if(!box || box.hidden) return;
    box.hidden = true;
    try{ if(back && back.focus) back.focus({preventScroll: true}); }catch(e){}
    if(typeof opts.onClose === 'function') try{ opts.onClose(); }catch(e){}
  }
  addEventListener('online', () => flush());
  setTimeout(flush, 4000);
  return {open, close, flush, get isOpen(){ return !!box && !box.hidden; }};
})();
