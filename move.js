/* The app moved from mjons.github.io/projector-workouts to burntout.app.

   Every page loads this first. On the old address it stops the page before the app starts, and:
     - the first time: locks this browser's saved data (settings, logs, the coach board, waiting meal photos, music files) with a fresh key,
       posts the locked copy to burntout.app, and opens burntout.app/move.html with the key after the # (which no server ever sees).
       move.html puts the data back and opens the same page there, with the same link (#join=..., #coach=... and so on);
     - after that: opens the same page on burntout.app straight away.
   ?stay=1 keeps the old address for one visit (in case burntout.app can't be reached). ?handover=1 sends the data again.
   On burntout.app it only checks one thing: see the note at the top of the code. */
(() => {
  'use strict';
  const M = window.__MOVE || {from: 'mjons.github.io', to: 'https://burntout.app', base: '/projector-workouts'};
  const OLD = M.old || 'https://' + M.from;
  if(location.hostname !== M.from){
    // On the new address. If the old address just sent this browser on (it believes the move is done) but nothing here says a move
    // arrived (storage was cleared, or this is a separate copy of the browser's storage), ask the old address to send it again.
    // The answer always comes back through move.html, so this can't go round in circles.
    try{
      if(location.hostname === new URL(M.to).hostname && !/\/move\.html$/.test(location.pathname) && document.referrer
        && new URL(document.referrer).hostname === M.from && !localStorage.getItem('pw.movedIn')){
        try{ window.stop(); }catch(e){}
        location.replace(OLD + (M.base || '') + location.pathname + (location.search ? location.search + '&' : '?') + 'handover=1' + location.hash);
      }
    }catch(e){}
    return;
  }
  const q = new URLSearchParams(location.search);
  if(q.has('stay')) return;
  try{ window.stop(); }catch(e){}

  const base = M.base || '';
  let path = location.pathname.startsWith(base) ? location.pathname.slice(base.length) : location.pathname;
  if(!path || path[0] !== '/') path = '/' + path;
  q.delete('handover');
  const rest = path + (q.toString() ? '?' + q.toString() : '') + location.hash;
  const go = u => { try{ location.replace(u); }catch(e){ location.href = u; } };
  let moved = null; try{ moved = localStorage.getItem('pw.moved'); }catch(e){}
  if(moved && !new URLSearchParams(location.search).has('handover')){ go(M.to + rest); return; }

  // what the person sees while it works (the page itself never started)
  const page = () => {
    const d = document; let b = d.body; if(!b){ b = d.createElement('body'); d.documentElement.appendChild(b); }
    d.title = 'Moving to burntout.app';
    b.setAttribute('style', 'margin:0;min-height:100vh;display:grid;place-content:center;gap:14px;padding:24px;box-sizing:border-box;background:#0b1220;color:#f4f0e6;font:500 1.05rem/1.5 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;text-align:center');
    return b;
  };
  const say = (t, sub, btns) => {
    const b = page(); b.replaceChildren();
    const h = document.createElement('p'); h.style.cssText = 'margin:0;font-weight:700;font-size:1.25rem'; h.textContent = t; b.appendChild(h);
    if(sub){ const p = document.createElement('p'); p.style.cssText = 'margin:0;color:#9ba8c0;max-width:30em'; p.textContent = sub; b.appendChild(p); }
    (btns || []).forEach(([label, fn]) => { const x = document.createElement('button'); x.textContent = label; x.style.cssText = 'font:inherit;padding:12px 18px;border-radius:12px;border:1px solid #2b3854;background:#141d30;color:inherit;cursor:pointer'; x.onclick = fn; b.appendChild(x); });
  };
  say('Moving to burntout.app…', 'The app has a new home. Your settings and history come with you. This takes a few seconds.');

  const b64u = u8 => { let s = ''; for(let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
  const KEYS = /^(pw\.|cardio|fathom\.)/;
  const MUSIC_MAX = 60e6;
  const idbAll = (name, store, withKeys) => new Promise(res => {
    try{
      const r = indexedDB.open(name);
      r.onupgradeneeded = () => { try{ r.transaction.abort(); }catch(e){} res([]); };   // it didn't exist: don't make it
      r.onerror = () => res([]);
      r.onsuccess = () => {
        const db = r.result;
        if(!db.objectStoreNames.contains(store)){ db.close(); res([]); return; }
        const out = [], c = db.transaction(store).objectStore(store).openCursor();
        c.onsuccess = () => { const k = c.result; if(!k){ db.close(); res(out); return; } out.push(withKeys ? [k.key, k.value] : k.value); k.continue(); };
        c.onerror = () => { db.close(); res(out); };
      };
    }catch(e){ res([]); }
  });

  (async () => {
    const ls = {};
    try{ for(let i = 0; i < localStorage.length; i++){ const k = localStorage.key(i); if(k && KEYS.test(k)) ls[k] = localStorage.getItem(k); } }catch(e){}
    const meals = await idbAll('pw-meals', 'out', false);
    const music = [], parts = []; let size = 0, skipped = 0;
    for(const [k, v] of await idbAll('pw-music', 'files', true)){
      if(!(v instanceof Blob)) continue;
      if(size + v.size > MUSIC_MAX){ skipped++; continue; }
      music.push({k: String(k), type: v.type || '', name: v.name || '', size: v.size}); parts.push(v); size += v.size;
    }
    if(!Object.keys(ls).length && !meals.length && !music.length){   // nothing saved here: just go (through move.html, which notes that the move is done)
      try{ localStorage.setItem('pw.moved', String(Date.now())); }catch(e){}
      go(M.to + '/move.html#none.-.' + b64u(new TextEncoder().encode(rest))); return;
    }
    const head = new TextEncoder().encode(JSON.stringify({v: 1, at: Date.now(), ls, meals, music, skipped}));
    const len = new Uint8Array(4); new DataView(len.buffer).setUint32(0, head.length);
    const plain = new Uint8Array(await new Blob([len, head].concat(parts)).arrayBuffer());
    const raw = crypto.getRandomValues(new Uint8Array(32)), iv = crypto.getRandomValues(new Uint8Array(12));
    const key = await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt']);
    const ct = new Uint8Array(await crypto.subtle.encrypt({name: 'AES-GCM', iv}, key, plain));
    const r = await fetch(M.to + '/api/move', {method: 'POST', headers: {'content-type': 'application/octet-stream'}, body: new Blob([iv, ct])});
    if(!r.ok) throw new Error('status ' + r.status);
    const {id} = await r.json();
    if(!/^[a-z0-9]{20}$/.test(String(id))) throw new Error('bad reply');
    try{ localStorage.setItem('pw.moved', String(Date.now())); }catch(e){}
    go(M.to + '/move.html#' + id + '.' + b64u(raw) + '.' + b64u(new TextEncoder().encode(rest)));
  })().catch(() => {
    say('Couldn’t move to burntout.app just now', 'Check the internet connection and try again. Nothing was lost: everything is still on this phone.', [
      ['Try again', () => location.reload()],
      ['Use the old address this time', () => { const u = new URL(location.href); u.searchParams.set('stay', '1'); go(u.href); }]
    ]);
  });
})();
