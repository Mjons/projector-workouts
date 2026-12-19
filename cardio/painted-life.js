/* Painted Worlds: the creatures and things of the ten places, my own designs in the spirit of the calendar pages.
   Each is sculpted from rounded pieces (the kit's sculpt) and painted by vertex: flat colour areas, spots with a lighter heart, stripes.
   The painted shader (painted-look.js) does the rest: three tones, the rim and the haze. Every creature faces -z with +y up, and has an update().
   Sizes are in metres; the rider on the bike is about 2 m tall. */

export function makeLife(kit, look){
  const {T} = kit, {sculpt, ball, tube, spike, dot} = kit;
  const TAU = Math.PI * 2, V = (x, y, z) => new T.Vector3(x, y, z);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t, sm = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const rnd = (() => { let s = 977; return () => (s = (s * 16807) % 2147483647) / 2147483647; })(), rr = (a, b) => a + rnd() * (b - a);

  // value noise, for spots and patches painted into the vertex colours
  const h3 = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
  function vn(x, y, z){ const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z); let fx = x - xi, fy = y - yi, fz = z - zi; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy); fz = fz * fz * (3 - 2 * fz);
    const a = lerp(h3(xi, yi, zi), h3(xi + 1, yi, zi), fx), b = lerp(h3(xi, yi + 1, zi), h3(xi + 1, yi + 1, zi), fx), c = lerp(h3(xi, yi, zi + 1), h3(xi + 1, yi, zi + 1), fx), d = lerp(h3(xi, yi + 1, zi + 1), h3(xi + 1, yi + 1, zi + 1), fx);
    return lerp(lerp(a, b, fy), lerp(c, d, fy), fz); }
  const C = new T.Color(), C2 = new T.Color();
  const col = h => C.set(h);
  // spots: base colour with blotches of a second colour, each with a lighter heart (as on the frog and the grinner)
  const spots = (base, sp, heart, sc, th, off = 0) => p => { const v = vn(p.x * sc + off, p.y * sc + 7.3, p.z * sc - off); if(v > th + 0.12 && heart) return C.set(heart); if(v > th) return C.set(sp); return C.set(base); };
  const stripes = (base, st, freq, w, dir = [0, 0.4, 1]) => p => { const k = Math.sin((p.x * dir[0] + p.y * dir[1] + p.z * dir[2]) * freq + vn(p.x * 2, p.y * 2, p.z * 2) * 2.5); return C.set(k > 1 - w ? st : base); };
  const belly = (back, under, cut = -0.2) => (p, n) => C.set(n.y < cut ? under : back);

  const skin = look.painted({vc: true, rim: 1});
  const skinD = look.painted({vc: true, rim: 1, side: T.DoubleSide});
  const glass = look.painted({color: 0xbfeaf0, alpha: 0.38, rim: 1.6, side: T.DoubleSide});
  const glowCache = {}; const glowP = c => glowCache[c] || (glowCache[c] = look.painted({color: c, emis: 0.9, rim: 0, shadeMix: 0, fogK: 0.6}));
  const flat = c => look.painted({color: c, flat: true});
  const M = (geo, mat, parent, x = 0, y = 0, z = 0) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); if(parent) parent.add(m); return m; };
  const S = (pieces, mat = skin) => { const m = sculpt(pieces, mat); m.castShadow = false; return m; };
  const grp = (parent, x = 0, y = 0, z = 0) => { const g = new T.Group(); g.position.set(x, y, z); if(parent) parent.add(g); return g; };

  /* ---------- the Drinker: a tall grazer with a trunk for a nose and a water sac at its throat (the waterfall savanna) ---------- */
  function drinker(o = {}){
    const sc = o.scale || 1, g = grp(), body = grp(g, 0, 4.1, 0); g.scale.setScalar(sc);
    const red = o.red || '#d8465c', light = o.light || '#f28e8a', dark = '#8a2a4a';
    const hide = stripes(red, light, 5.5, 0.16, [0.2, 0.5, 1]);
    body.add(S([ball(0, 0, 0.9, 0.85, 0.95, 1.1, hide), ball(0, 0.1, -0.6, 0.95, 1.05, 1.25, hide), ball(0, -0.15, 0.2, 0.8, 0.75, 1.3, hide), ball(0, 0.2, 1.75, 0.18, 0.18, 0.5, red, [0.6, 0, 0])]));
    const legs = [];
    for(const [x, z] of [[-0.48, -1.1], [0.48, -1.1], [-0.45, 1.05], [0.45, 1.05]]){
      const hip = grp(body, x, -0.35, z);
      hip.add(S([tube([0, 0.2, 0], [0, -1.7, z < 0 ? -0.08 : 0.15], 0.3, 0.17, hide), tube([0, -1.7, z < 0 ? -0.08 : 0.15], [0, -3.62, 0.02], 0.17, 0.12, red, 2), ball(0, -3.7, -0.04, 0.17, 0.1, 0.24, dark)]));
      legs.push(hip); }
    const neck = grp(body, 0, 0.55, -1.35); neck.rotation.x = -0.32;
    neck.add(S([tube([0, 0, 0], [0, 3.1, -0.2], 0.5, 0.26, hide)]));
    // the water sac hangs at the front of the neck and wobbles as it walks
    const sac = M(new T.SphereGeometry(1, 16, 12), glass, neck, 0, 1.2, -0.42); sac.scale.set(0.42, 1.0, 0.34);
    const sacW = M(new T.SphereGeometry(1, 10, 8), look.painted({color: 0x4aa8c8, alpha: 0.6, rim: 1.2}), neck, 0, 0.82, -0.44); sacW.scale.set(0.32, 0.5, 0.26);
    const head = grp(neck, 0, 3.15, -0.2);
    head.add(S([ball(0, 0.05, -0.15, 0.36, 0.34, 0.55, red), dot(-0.26, 0.15, -0.3, 0.07, '#1a0a14'), dot(0.26, 0.15, -0.3, 0.07, '#1a0a14'),
      // little branching nubs, like coral
      tube([0, 0.3, 0.05], [0, 0.95, 0.15], 0.08, 0.06, red), ball(0, 0.98, 0.15, 0.1, 0.1, 0.1, light), tube([0, 0.7, 0.1], [-0.3, 0.95, 0.12], 0.05, 0.04, red), ball(-0.32, 0.97, 0.12, 0.07, 0.07, 0.07, light),
      tube([0, 0.62, 0.1], [0.32, 0.86, 0.1], 0.05, 0.04, red), ball(0.34, 0.88, 0.1, 0.07, 0.07, 0.07, light),
      tube([-0.25, 0.3, 0.05], [-0.45, 0.6, 0.15], 0.05, 0.03, red), tube([0.25, 0.3, 0.05], [0.45, 0.6, 0.15], 0.05, 0.03, red)]));
    // the trunk: three segments that curl
    const trunk = []; let par = head, at = [0, -0.05, -0.6];
    for(let i = 0; i < 3; i++){ const tg = grp(par, at[0], at[1], at[2]); const len = 0.55 - i * 0.08, r0 = 0.17 - i * 0.035; tg.add(S([tube([0, 0, 0], [0, -len, -0.12], r0, r0 - 0.03, i === 2 ? light : red, i ? 2 : 3)])); trunk.push(tg); par = tg; at = [0, -len, -0.12]; }
    trunk[2].add(S([ball(0, -0.5, -0.12, 0.13, 0.08, 0.13, light)]));
    const tail = grp(body, 0, 0.3, 1.85); tail.add(S([tube([0, 0, 0], [0, -1.0, 0.25], 0.08, 0.04, red), ball(0, -1.05, 0.26, 0.12, 0.2, 0.12, dark)]));
    let ph = rr(0, TAU), drink = 0;
    return {g, head, neck, sac, update(dt, t, walk = 0, wantDrink = 0){
      ph += dt * (1.2 + walk * 1.8); drink = lerp(drink, wantDrink, Math.min(1, dt * 0.8));
      const sw = 0.32 * walk;
      legs[0].rotation.x = Math.sin(ph) * sw; legs[3].rotation.x = Math.sin(ph) * sw; legs[1].rotation.x = Math.sin(ph + Math.PI) * sw; legs[2].rotation.x = Math.sin(ph + Math.PI) * sw;
      body.position.y = 4.1 + Math.abs(Math.sin(ph)) * 0.06 * walk - drink * 0.25; body.rotation.x = drink * 0.08;
      neck.rotation.x = lerp(-0.32 + Math.sin(t * 0.4 + ph * 0.1) * 0.05, -1.75, drink); head.rotation.x = lerp(0.1, 1.15, drink);
      head.rotation.y = Math.sin(t * 0.3 + ph * 0.05) * 0.25 * (1 - drink);
      trunk.forEach((tg, i) => { tg.rotation.x = (0.35 + Math.sin(t * 1.1 + i) * 0.15) * (1 - drink * 0.6) + drink * (i === 0 ? 0.2 : -0.1); });
      sac.scale.set(0.42 + Math.sin(t * 3 + ph) * 0.02, 1 + Math.sin(ph * 2) * 0.05 * walk, 0.34);
      tail.rotation.x = Math.sin(t * 1.4) * 0.15; tail.rotation.z = Math.sin(t * 0.9) * 0.2; }};
  }

  /* ---------- the Mossback: a slow, moss-covered grazer in an orange harness, berries in its moss (the pink spires) ---------- */
  function mossback(o = {}){
    const g = grp(), body = grp(g, 0, 0, 0); g.scale.setScalar(o.scale || 1);
    const moss = spots('#5f9c46', '#3d7538', null, 1.6, 0.62);
    const mossB = (p, n) => { const v = vn(p.x * 3.1, p.y * 3.1, p.z * 3.1); if(v > 0.83) return C.set('#e2524a'); return moss(p, n); };
    const skinC = '#8c5c76';
    const lumps = [];
    for(let i = 0; i < 9; i++){ const z = -2.4 + i * 0.62, r = 1.55 * Math.sin((i + 1) / 10 * Math.PI) + 0.4; lumps.push(ball(rr(-0.15, 0.15), 1.25 + r * 0.55, z, r * 1.05, r * 0.85, 0.85, mossB)); }
    for(let i = 0; i < 14; i++){ const a = rr(0, TAU), z = rr(-2, 2.4); lumps.push(ball(Math.cos(a) * 1.3, 1.6 + Math.abs(Math.sin(a)) * 1.2, z, rr(0.35, 0.6), rr(0.3, 0.5), rr(0.35, 0.6), mossB)); }
    lumps.push(ball(0, 0.55, 0, 1.45, 0.6, 2.9, skinC));   // the foot it creeps on
    body.add(S(lumps));
    // the harness: two straps round the body and a strap down the back, in orange, with a bag on each side
    const strapM = look.painted({color: '#f08a2a', rim: 0.8});
    for(const z of [-1.2, 0.9]){ const st = M(new T.TorusGeometry(1.75, 0.09, 6, 30), strapM, body, 0, 1.55, z); st.scale.set(0.95, 1.05, 1); }
    M(new T.BoxGeometry(0.16, 0.08, 3.0), strapM, body, 0, 3.0, -0.15);
    for(const s of [-1, 1]){ const bag = M(new T.SphereGeometry(1, 10, 8), look.painted({color: '#a86a3a', rim: 0.8}), body, s * 1.75, 1.3, -0.2); bag.scale.set(0.3, 0.45, 0.5); }
    const head = grp(body, 0, 1.0, -2.85);
    head.add(S([ball(0, 0, 0, 0.62, 0.5, 0.7, '#3c2a42'), ball(0, -0.22, -0.4, 0.42, 0.28, 0.42, '#4c3450')]));
    const eyeM = glowP('#b4ff6a'); for(const s of [-1, 1]){ M(new T.SphereGeometry(0.11, 10, 8), eyeM, head, s * 0.32, 0.18, -0.5); }
    // whiskers that curl up, like the feelers on the page
    for(const s of [-1, 1]){ const pts = []; for(let k = 0; k <= 10; k++){ const u = k / 10; pts.push(V(s * (0.3 + u * 0.7), 0.25 + Math.sin(u * 2.4) * 0.8, -0.3 - u * 0.5 + u * u * 0.6)); }
      M(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 16, 0.035, 5), look.painted({color: '#4a8a4a', rim: 0.5}), head); }
    const arms = []; for(const s of [-1, 1]){ const a = grp(body, s * 1.1, 0.8, -2.2); a.add(S([tube([0, 0, 0], [s * 0.2, -0.75, -0.35], 0.22, 0.16, skinC), ball(s * 0.22, -0.8, -0.45, 0.22, 0.1, 0.28, '#5a3a52')])); arms.push(a); }
    let ph = rr(0, TAU);
    return {g, head, update(dt, t, crawl = 0.3){ ph += dt * (0.8 + crawl * 1.2);
      body.scale.set(1 - Math.sin(ph) * 0.025, 1 + Math.sin(ph) * 0.035, 1 + Math.sin(ph) * 0.05); head.rotation.x = Math.sin(ph * 0.5) * 0.12 + 0.1; head.rotation.y = Math.sin(t * 0.25) * 0.3;
      arms.forEach((a, i) => { a.rotation.x = Math.sin(ph + i * Math.PI) * 0.4 * crawl; }); }};
  }

  /* ---------- the sky manta: a broad glider with a long whip tail (the spires' fliers). o.saddle: a seat on its back for the rower ---------- */
  function manta(o = {}){
    const g = grp(), body = grp(g); g.scale.setScalar(o.scale || 1);
    const top = o.top || '#5f9a58', edge = o.edge || '#f2a23c', under = o.under || '#eadcb4';
    const topC = (p, n) => { if(n.y < -0.25) return C.set(under); const v = vn(p.x * 1.8, 3.1, p.z * 1.8); return C.set(v > 0.68 ? '#a6d46a' : top); };
    body.add(S([ball(0, 0, 0.2, 1.05, 0.42, 2.5, topC), ball(0, 0.05, -1.7, 0.85, 0.36, 0.9, topC), ball(0, 0.18, 0.6, 0.6, 0.3, 1.2, topC)]));
    // the two curled lobes at the front
    for(const s of [-1, 1]){ const pts = []; for(let k = 0; k <= 10; k++){ const u = k / 10; pts.push(V(s * (0.55 + u * 0.25), 0.02 + Math.sin(u * 3.4) * 0.22, -2.3 - u * 0.75 + Math.max(0, u - 0.7) * 1.2)); }
      M(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 14, 0.13, 6), look.painted({color: edge, rim: 1}), body); }
    const eyeM = glowP('#fff3a0'); for(const s of [-1, 1]) M(new T.SphereGeometry(0.09, 8, 6), eyeM, body, s * 0.62, 0.22, -2.05);
    const wings = [];
    for(const s of [-1, 1]){ const w = grp(body, s * 0.85, 0, 0.1); const tip = grp(w, s * 2.4, 0, 0.35);
      w.add(S([ball(s * 1.15, 0, 0.15, 1.45, 0.17, 1.55, topC), ball(s * 0.4, 0, 0.1, 0.9, 0.26, 1.85, topC)], skinD));
      tip.add(S([ball(s * 0.8, 0, 0.2, 1.05, 0.11, 0.8, topC), ball(s * 1.7, 0, 0.45, 0.55, 0.07, 0.36, edge)], skinD));
      wings.push({w, tip, s}); }
    const tail = []; let par = body, at = [0, 0, 2.6];
    for(let i = 0; i < 5; i++){ const tg = grp(par, at[0], at[1], at[2]); tg.add(S([tube([0, 0, 0], [0, 0, 1.0], 0.12 - i * 0.02, 0.1 - i * 0.02, i === 4 ? edge : top, i ? 2 : 3)])); tail.push(tg); par = tg; at = [0, 0, 1.0]; }
    let seat = null;
    if(o.saddle){ seat = grp(body, 0, 0.42, 0.25); const sm = look.painted({color: '#f08a2a', rim: 0.9});
      M(new T.BoxGeometry(1.0, 0.1, 2.9), look.painted({color: '#7a4a2a', rim: 0.6}), body, 0, 0.38, 0.25);
      for(const z of [-0.9, 1.2]){ const st = M(new T.TorusGeometry(1.0, 0.06, 6, 24), sm, body, 0, 0.0, z); st.scale.set(1.05, 0.48, 1); } }
    let ph = rr(0, TAU), beat = 0;
    return {g, body, seat, wings, update(dt, t, flap = 0.5, kick = 0){
      beat = Math.max(beat * Math.exp(-dt * 2.4), kick);
      ph += dt * (1.4 + flap * 1.8 + beat * 4);
      const a = Math.sin(ph) * (0.22 + flap * 0.3 + beat * 0.35);
      wings.forEach(({w, tip, s}) => { w.rotation.z = s * a; tip.rotation.z = s * Math.sin(ph - 0.7) * (0.25 + flap * 0.3 + beat * 0.3); });
      body.position.y = -Math.sin(ph) * 0.12 * (0.5 + flap);
      tail.forEach((tg, i) => { tg.rotation.y = Math.sin(t * 1.6 - i * 0.7) * 0.12; tg.rotation.x = Math.sin(ph - i * 0.6) * 0.08; }); }};
  }

  /* ---------- the spotted frog-beast of the glow jungle: a dark dome of a head ringed with orange spots, a long spotted beak ---------- */
  function frogBeast(){
    const g = grp(), body = grp(g); const navy = '#262a5a', teal = '#3fb0b8', or = '#ff7a2a', ye = '#ffd34a';
    const spotted = spots(navy, or, ye, 1.25, 0.6, 3);
    const beakC = spots(teal, or, ye, 2.6, 0.62, 9);
    body.add(S([ball(0, 1.8, 0.8, 1.6, 1.5, 1.9, spotted), ball(0, 1.0, 1.4, 1.2, 0.7, 1.3, '#2f3466')]));
    const legs = []; for(const [x, z, fr] of [[-1.3, -0.1, 1], [1.3, -0.1, 1], [-1.5, 1.8, 0], [1.5, 1.8, 0]]){ const l = grp(body, x, 1.2, z);
      l.add(S(fr ? [tube([0, 0, 0], [x * 0.15, -1.1, -0.4], 0.4, 0.28, spotted), ball(x * 0.17, -1.2, -0.65, 0.4, 0.16, 0.55, teal)] : [ball(0, -0.2, 0, 0.8, 0.75, 1.0, spotted), ball(x * 0.1, -1.0, -0.6, 0.45, 0.15, 0.7, teal)])); legs.push(l); }
    const head = grp(body, 0, 2.6, -0.6);
    head.add(S([ball(0, 0.5, 0.1, 1.45, 1.55, 1.45, spotted), ball(0, -0.15, -0.6, 0.95, 0.65, 0.9, '#2c3068'),
      ...[0, 1, 2, 3, 4, 5, 6, 7, 8].map(i => { const a = -1.2 + i * 0.3; return ball(Math.sin(a) * 1.38, 0.95 + Math.cos(a) * 0.6, 0.15 + Math.cos(a * 2) * 0.2, 0.2, 0.2, 0.2, i % 3 ? or : ye); })]));
    const beak = grp(head, 0, -0.2, -1.2); beak.add(S([ball(0, -0.1, -0.7, 0.55, 0.45, 1.1, beakC), ball(0, -0.35, -1.5, 0.3, 0.25, 0.55, beakC)]));
    const eyes = []; for(const s of [-1, 1]){ const e = grp(head, s * 0.95, 0.35, -0.85); M(new T.SphereGeometry(0.36, 14, 10), look.painted({color: '#14142e', rim: 1.6}), e); M(new T.TorusGeometry(0.36, 0.06, 6, 20), glowP('#ffd34a'), e).rotation.y = s * 0.6;
      const lid = M(new T.SphereGeometry(0.39, 12, 8, 0, TAU, 0, Math.PI / 2), look.painted({color: navy, rim: 0.6}), e); lid.rotation.x = -0.3; eyes.push(lid); }
    const throat = M(new T.SphereGeometry(1, 12, 10), look.painted({color: '#7ad0c8', rim: 1}), head, 0, -0.65, -0.35); throat.scale.set(0.7, 0.45, 0.6);
    let blinkT = 2, leap = null;
    return {g, head, body, update(dt, t, look2 = 0){
      throat.scale.y = 0.45 + Math.max(0, Math.sin(t * 2.2)) * 0.2; head.rotation.y = lerp(head.rotation.y, look2, Math.min(1, dt * 1.2)); head.rotation.z = Math.sin(t * 0.5) * 0.05;
      blinkT -= dt; const b = blinkT < 0.15 ? 1 : 0; if(blinkT < 0) blinkT = rr(2, 5); eyes.forEach(l => { l.rotation.x = lerp(-0.3, 1.3, b); });
      if(leap){ leap.t += dt; const u = clamp(leap.t / leap.dur, 0, 1); g.position.lerpVectors(leap.a, leap.b, u); g.position.y += Math.sin(u * Math.PI) * leap.h; body.rotation.x = -0.5 * Math.cos(u * Math.PI);
        legs.forEach((l, i) => { l.rotation.x = (i < 2 ? -1 : 1) * Math.sin(u * Math.PI) * 0.9; }); if(u >= 1) leap = null; }
    }, leap(a, b, h, dur){ leap = {a: a.clone(), b: b.clone(), h, dur, t: 0}; g.lookAt(b.x, g.position.y, b.z); g.rotateY(Math.PI); }, get leaping(){ return !!leap; }};
  }

  /* ---------- flutterers: little four-winged flyers (one mesh each, wings beaten in the shader) ---------- */
  function flutterers(n, colours){
    const wing = new T.PlaneGeometry(0.9, 0.32); wing.translate(0.45, 0, 0);
    const parts = [];
    for(const [ry, rz] of [[0.3, 0], [-0.3, 0], [Math.PI - 0.3, 0], [Math.PI + 0.3, 0]]){ const w = wing.clone(); w.rotateY(ry); parts.push(w); }
    const bodyG = new T.SphereGeometry(0.16, 8, 6); bodyG.scale(1, 1, 1.8);
    const mats = colours.map(c => look.painted({color: c, alpha: 0.75, rim: 0.4, side: T.DoubleSide, emis: 0.25}));
    const list = [];
    for(let i = 0; i < n; i++){ const g = grp(), m = mats[i % mats.length]; M(bodyG, glowP(colours[i % colours.length]), g); const ws = parts.map(p => M(p, m, g)); list.push({g, ws, ph: rr(0, TAU), sp: rr(14, 22), home: V(0, 0, 0), r: rr(2, 7), w: rr(0.3, 0.7)}); }
    return {list, update(dt, t){ for(const f of list){ const a = Math.sin(t * f.sp + f.ph) * 0.7; f.ws.forEach((w, k) => { w.rotation.x = (k < 2 ? 1 : -1) * a; });
      const u = t * f.w + f.ph; f.g.position.set(f.home.x + Math.cos(u) * f.r, f.home.y + Math.sin(u * 2.3) * 0.8, f.home.z + Math.sin(u) * f.r); f.g.rotation.y = -u; } }};
  }

  /* ---------- jelly balloons of the cloud sea: a glass dome with a little garden inside, red tendrils hanging ---------- */
  function jelly(o = {}){
    const g = grp(); g.scale.setScalar(o.scale || 1);
    const dome = M(new T.SphereGeometry(1.6, 20, 12, 0, TAU, 0, Math.PI / 2), glass, g, 0, 0, 0);
    M(new T.TorusGeometry(1.6, 0.1, 6, 28), look.painted({color: '#3a8a86', rim: 1}), g).rotation.x = Math.PI / 2;
    g.add(S([ball(0, 0.25, 0, 1.2, 0.35, 1.2, spots('#4a9a4a', '#2e6e3e', null, 3, 0.6)), ball(0.4, 0.6, 0.2, 0.3, 0.35, 0.3, '#5aaa4a'), ball(-0.5, 0.5, -0.3, 0.25, 0.3, 0.25, '#3a8a3a')]));
    const ring = M(new T.CylinderGeometry(1.45, 1.6, 0.3, 24, 1, true), look.painted({color: '#2a3a5a', rim: 0.6, side: T.DoubleSide}), g, 0, -0.1, 0);
    const tend = [], tm = look.painted({color: o.tint || '#d23a46', rim: 0.8});
    for(let i = 0; i < 7; i++){ const a = i / 7 * TAU, pts = [], L = rr(3, 6); for(let k = 0; k <= 16; k++){ const u = k / 16; pts.push(V(Math.cos(a) * 1.1 * (1 - u * 0.4) + Math.sin(u * 14 + i) * 0.22, -0.2 - u * L, Math.sin(a) * 1.1 * (1 - u * 0.4) + Math.cos(u * 13 + i) * 0.22)); }
      const tg = grp(g); M(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 30, 0.12, 5), tm, tg); tend.push(tg); }
    let ph = rr(0, TAU);
    return {g, update(dt, t){ ph += dt; g.position.y += Math.sin(ph * 0.8) * dt * 0.4; tend.forEach((tg, i) => { tg.rotation.x = Math.sin(t * 0.9 + i) * 0.08; tg.rotation.z = Math.cos(t * 0.7 + i * 1.3) * 0.08; }); dome.scale.y = 1 + Math.sin(ph * 1.5) * 0.04; }};
  }

  /* ---------- the domed city that rides on jets of fire ---------- */
  function domeCity(){
    const g = grp(), R0 = 26;
    g.add(S([ball(0, 0, 0, R0, 4.5, R0, '#3a2a48'), ball(0, -3, 0, R0 * 0.8, 4, R0 * 0.8, '#2a1e3a')]));
    const lights = new T.Group(); g.add(lights); const lm = glowP('#ff5a3a');
    for(let i = 0; i < 48; i++){ const a = i / 48 * TAU; M(new T.SphereGeometry(0.45, 6, 4), lm, lights, Math.cos(a) * R0 * 0.98, 0.5, Math.sin(a) * R0 * 0.98); }
    // the towers: pyramids with rows of lit windows
    const win = (p, n) => { const r = Math.abs(n.y) > 0.9; if(r) return C.set('#3a2030'); const k = Math.sin(p.y * 3.2) > 0.6 && Math.sin((p.x + p.z) * 2.8) > 0.3; return C.set(k ? '#ffb24a' : '#8a3428'); };
    for(let i = 0; i < 7; i++){ const a = i / 7 * TAU + 0.3, r = i ? rr(7, 15) : 0, h = rr(14, 26); g.add(S([spike(Math.cos(a) * r, 4 + h / 2, Math.sin(a) * r, rr(4, 6), h, rr(4, 6), win, [0, rr(0, 1), 0])])); }
    g.add(S([ball(0, 4.2, 0, R0 * 0.9, 1.2, R0 * 0.9, spots('#4a8a4a', '#e8e8e0', null, 0.2, 0.62))]));
    const dome = M(new T.SphereGeometry(R0 * 0.97, 32, 16, 0, TAU, 0, Math.PI / 2), look.painted({color: 0xffc0d0, alpha: 0.26, rim: 1.8, side: T.DoubleSide}), g, 0, 3.5, 0);
    const jets = [], jm = look.painted({color: '#ffb02a', emis: 1, alpha: 0.85, rim: 0, transparent: true, depthWrite: false, fogK: 0.5}), jm2 = look.painted({color: '#ff6a1a', emis: 1, alpha: 0.7, rim: 0, transparent: true, depthWrite: false, fogK: 0.5});
    for(let i = 0; i < 5; i++){ const a = i / 5 * TAU, x = Math.cos(a) * 12, z = Math.sin(a) * 12; const j = grp(g, x, -6, z); const c1 = new T.ConeGeometry(2.6, 18, 10, 1, true); c1.translate(0, -9, 0); c1.rotateX(Math.PI);
      M(c1, jm2, j).rotation.x = Math.PI; const c2 = new T.ConeGeometry(1.4, 11, 8, 1, true); c2.translate(0, -5.5, 0); M(c2, jm, j).rotation.x = Math.PI; jets.push(j); }
    return {g, dome, update(dt, t){ jets.forEach((j, i) => { j.scale.set(1, 0.85 + Math.sin(t * 9 + i * 2) * 0.15 + Math.sin(t * 23 + i) * 0.05, 1); }); lights.rotation.y += dt * 0.05; }};
  }

  /* ---------- the Grinner: a pale, long-limbed beast with a grin full of yellow teeth and two round orange eyes (the burning wood) ---------- */
  function grinner(){
    const g = grp(), body = grp(g, 0, 3.0, 0); const W = '#f2e9dc', W2 = '#e4d4c4', stripe = '#f0873a';
    const hide = (p, n) => { const k = Math.sin(p.z * 3.4 + p.x * 0.6 + vn(p.x, p.y, p.z) * 1.6); return C.set(k > 0.72 && p.y > -0.2 ? stripe : n.y < -0.4 ? W2 : W); };
    body.add(S([ball(0, 0.2, -0.6, 1.0, 1.05, 1.3, hide), ball(0, 0.05, 0.6, 0.78, 0.82, 1.0, hide), ball(0, 0.0, 1.5, 0.82, 0.82, 0.75, hide),
      ...[0, 1, 2, 3].map(i => ball(0, -0.62, -0.9 + i * 0.32, 0.5, 0.12, 0.1, W2))]));
    const legs = [];
    // long front arms with big hands; shorter hind legs
    for(const [x, z, front] of [[-0.75, -0.9, 1], [0.75, -0.9, 1], [-0.6, 1.6, 0], [0.6, 1.6, 0]]){ const hip = grp(body, x, -0.1, z);
      const a = front ? [tube([0, 0.2, 0], [x * 0.25, -1.6, -0.5], 0.36, 0.22, hide), tube([x * 0.25, -1.6, -0.5], [x * 0.3, -2.9, -0.2], 0.22, 0.16, W, 2), ball(x * 0.3, -3.0, -0.45, 0.34, 0.14, 0.55, W2),
        ...[-1, 0, 1].map(k => tube([x * 0.3 + k * 0.17, -3.0, -0.8], [x * 0.3 + k * 0.22, -3.02, -1.25], 0.07, 0.03, '#f6f0e6', 2))]
        : [tube([0, 0.2, 0], [0, -1.2, 0.55], 0.45, 0.28, hide), tube([0, -1.2, 0.55], [0, -2.95, 0.15], 0.24, 0.14, W, 2), ball(0, -3.0, -0.1, 0.26, 0.12, 0.5, W2)];
      hip.add(S(a)); legs.push(hip); }
    const tail = []; { let par = body, at = [0, 0.4, 2.1]; for(let i = 0; i < 6; i++){ const tg = grp(par, at[0], at[1], at[2]); tg.add(S([tube([0, 0, 0], [0, 0.35, 0.75], 0.16 - i * 0.02, 0.14 - i * 0.02, i % 2 ? stripe : W, i ? 2 : 3)])); tail.push(tg); par = tg; at = [0, 0.35, 0.75]; } }
    const neck = grp(body, 0, 0.6, -1.6); neck.add(S([tube([0, 0, 0], [0, 0.5, -0.7], 0.5, 0.4, hide)]));
    const head = grp(neck, 0, 0.65, -0.95);
    head.add(S([ball(0, 0.25, 0, 1.1, 0.95, 1.0, hide), ball(0, -0.2, -0.55, 0.9, 0.55, 0.7, W),
      ball(0, 0.15, -1.0, 0.22, 0.3, 0.25, '#5a3a6a'),   // the nose: a dark wedge between the eyes
      ...[-1, 1].map(s => ball(s * 1.0, 0.75, 0.35, 0.65, 0.22, 0.42, '#f4d6d0', [0.2, s * 0.4, s * 0.5]))]));
    for(const s of [-1, 1]) head.add(S([spike(s * 0.5, 1.15, 0.15, 0.14, 0.75, 0.14, '#5a3a6a', [0.4, 0, s * -0.5])]));
    const eyes = []; for(const s of [-1, 1]){ const e = grp(head, s * 0.48, 0.4, -0.78); M(new T.SphereGeometry(0.42, 16, 12), look.painted({color: '#ff8a3a', rim: 1, emis: 0.25}), e); const pu = M(new T.SphereGeometry(0.17, 10, 8), look.painted({color: '#2a0e1c', rim: 0.2}), e, 0, 0, -0.33); eyes.push(pu); }
    // the grin: a dark mouth with a row of yellow teeth above and below
    const jaw = grp(head, 0, -0.35, -0.6);
    const mouth = M(new T.SphereGeometry(1, 18, 10, 0, Math.PI, 0, Math.PI), look.painted({color: '#4a1838', rim: 0.3, side: T.DoubleSide}), head, 0, -0.2, -0.95); mouth.rotation.x = Math.PI / 2; mouth.scale.set(0.82, 0.35, 0.36);
    const teethU = [], teethL = [];
    for(let i = 0; i < 9; i++){ const x = -0.68 + i * 0.17, cv = 1 - Math.pow(x / 0.75, 2) * 0.2; teethU.push(spike(x, -0.15 - cv * 0.02, -1.12 + Math.abs(x) * 0.25, 0.07, 0.26, 0.06, '#ffd96a', [Math.PI, 0, 0])); teethL.push(spike(x + 0.08, 0.08, -0.55 + Math.abs(x) * 0.25, 0.065, 0.24, 0.06, '#ffd96a')); }
    head.add(S(teethU)); jaw.add(S([ball(0, -0.05, -0.35, 0.78, 0.22, 0.5, W), ...teethL]));
    // the tongue: a long purple ribbon that swings
    const tongue = []; { let par = jaw, at = [0.25, 0.05, -0.65]; for(let i = 0; i < 6; i++){ const tg = grp(par, at[0], at[1], at[2]); tg.add(S([tube([0, 0, 0], [0.18, -0.12, -0.45], 0.11, 0.09, '#6a3a8a', i ? 2 : 3)])); tongue.push(tg); par = tg; at = [0.18, -0.12, -0.45]; } }
    let ph = 0, roar = 0;
    return {g, head, jaw, update(dt, t, run = 1, open = 0){
      ph += dt * (2 + run * 5.5); roar = lerp(roar, open, Math.min(1, dt * 4));
      const sw = 0.25 + run * 0.55, f = Math.sin(ph), f2 = Math.sin(ph + 0.9);
      legs[0].rotation.x = f * sw; legs[1].rotation.x = Math.sin(ph + 0.35) * sw; legs[2].rotation.x = -f2 * sw; legs[3].rotation.x = -Math.sin(ph + 1.25) * sw;
      body.rotation.x = Math.sin(ph * 2) * 0.05 * run; body.position.y = 3.0 + Math.abs(Math.sin(ph)) * 0.35 * run;
      head.rotation.x = -0.15 + Math.sin(ph * 2 + 0.6) * 0.08 * run - roar * 0.25; jaw.rotation.x = 0.12 + roar * 0.55 + Math.max(0, Math.sin(t * 3)) * 0.06;
      tail.forEach((tg, i) => { tg.rotation.x = 0.25 + Math.sin(ph - i * 0.6) * 0.2; tg.rotation.y = Math.sin(t * 2 - i * 0.5) * 0.2; });
      tongue.forEach((tg, i) => { tg.rotation.x = 0.35 + Math.sin(ph * 0.5 - i * 0.7) * 0.25; tg.rotation.z = Math.sin(t * 2.3 - i * 0.8) * 0.3; });
      eyes.forEach(e => { e.position.x = Math.sin(t * 0.7) * 0.06; }); }};
  }

  /* ---------- the little red-eyed critters that sit on the vines of the burning wood ---------- */
  function critter(){
    const g = grp(); g.add(S([ball(0, 0.35, 0, 0.32, 0.35, 0.3, '#3a1e3e'), ball(0, 0.85, 0, 0.42, 0.36, 0.38, '#4a2648'), spike(-0.42, 1.12, 0, 0.12, 0.55, 0.08, '#4a2648', [0, 0, 0.9]), spike(0.42, 1.12, 0, 0.12, 0.55, 0.08, '#4a2648', [0, 0, -0.9]),
      tube([-0.2, 0.3, -0.1], [-0.45, -0.15, -0.2], 0.08, 0.05, '#3a1e3e'), tube([0.2, 0.3, -0.1], [0.45, -0.15, -0.2], 0.08, 0.05, '#3a1e3e')]));
    const em = glowP('#ff4a2a'); for(const s of [-1, 1]){ M(new T.SphereGeometry(0.15, 8, 6), em, g, s * 0.17, 0.9, -0.3); M(new T.SphereGeometry(0.05, 6, 4), glowP('#fff0c0'), g, s * 0.2, 0.93, -0.43); }
    return {g};
  }

  /* ---------- the egg ship over the red sun: white shell, blue panel lines, a round window with someone inside ---------- */
  function eggShip(){
    const g = grp();
    const shell = (p, n) => { const line = Math.abs(Math.sin(p.y * 1.25)) < 0.07 || Math.abs(Math.sin(Math.atan2(p.x, p.z) * 4)) < 0.05; return C.set(line ? '#7ab4e0' : n.y < -0.3 ? '#c8d8f0' : '#f4f2ec'); };
    g.add(S([ball(0, 0, 0, 7, 9, 7, shell), ball(0, 7.5, 0, 3.2, 2.6, 3.2, shell)]));
    for(const s of [-1, 1]) g.add(S([ball(s * 7.2, 3.6, 0, 3.4, 1.0, 1.6, shell, [0, 0, s * -0.7]), ball(s * 8.8, 1.4, 0, 1.4, 0.5, 1.0, '#7ab4e0', [0, 0, s * -1.1])]));
    const win = M(new T.CircleGeometry(2.4, 28), look.painted({color: '#1e4a7a', rim: 0, emis: 0.2}), g, 0, -2.2, -6.62); win.rotation.x = 0.25;
    M(new T.TorusGeometry(2.45, 0.22, 6, 28), look.painted({color: '#7ab4e0', rim: 1}), g, 0, -2.2, -6.6).rotation.x = 0.25;
    g.add(S([ball(0, -2.9, -6.2, 0.55, 0.8, 0.3, '#0e1a2a'), ball(0, -1.9, -6.2, 0.34, 0.34, 0.3, '#0e1a2a')]));   // the figure in the window
    const glowU = M(new T.CircleGeometry(5, 24), look.painted({color: '#bfe8ff', emis: 1, alpha: 0.5, rim: 0, transparent: true, depthWrite: false, fogK: 0.4}), g, 0, -9.2, 0); glowU.rotation.x = Math.PI / 2;
    return {g, update(dt, t){ g.rotation.y = Math.sin(t * 0.2) * 0.15; g.rotation.z = Math.sin(t * 0.5) * 0.03; glowU.material.uniforms.uAlpha.value = 0.4 + Math.sin(t * 3) * 0.1; }};
  }

  /* ---------- small flying pods with a halo ring, trailing a line of dashes ---------- */
  function pod(c){
    const g = grp(); g.add(S([ball(0, 0, 0, 1.3, 0.9, 1.6, '#2a3a6a'), ball(0, 0.35, -0.3, 0.9, 0.5, 0.9, '#3a5aa0'), dot(-0.5, 0.0, -1.5, 0.2, '#ffe07a'), dot(0.5, 0.0, -1.5, 0.2, '#ffe07a')]));
    M(new T.TorusGeometry(1.9, 0.12, 6, 28), glowP(c || '#ffe07a'), g).rotation.x = Math.PI / 2 + 0.25;
    return {g};
  }

  /* ---------- halo trees: a round crown of leaves with a ring of light floating over it ---------- */
  function haloTree(){
    const g = grp(); const leaf = spots('#3f8a3a', '#2a6a30', null, 1.6, 0.6);
    g.add(S([tube([0, 0, 0], [0, 3, 0], 0.35, 0.25, '#4a2a2a'), ball(0, 4.4, 0, 2.2, 2.0, 2.2, leaf), ball(-1, 4.0, 0.5, 1.4, 1.2, 1.4, leaf), ball(1.1, 4.6, -0.3, 1.3, 1.2, 1.3, leaf), ball(0.2, 5.6, 0.2, 1.3, 1.1, 1.3, leaf)]));
    const ring = M(new T.TorusGeometry(2.2, 0.13, 6, 30), glowP('#ffe27a'), g, 0, 7.2, 0); ring.rotation.x = Math.PI / 2;
    return {g, ring};
  }

  /* ---------- coral plants of the savanna: orange stems branching, a red dot on every tip ---------- */
  const CORAL_TIP = new T.SphereGeometry(1, 6, 4);
  function coralGeo(seed){
    const pieces = []; let s = seed;
    const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    // open tubes and small low tips: 26 of these stand in a field, so each must stay near 1.5k triangles (with the kit's round caps it was 13k)
    const tip = (x, y, z, r, col) => ({geo: CORAL_TIP, pos: [x, y, z], scl: [r, r, r], col});
    const grow = (x, y, z, dx, dy, dz, len, rad, d) => { const ex = x + dx * len, ey = y + dy * len, ez = z + dz * len; pieces.push(tube([x, y, z], [ex, ey, ez], rad, rad * 0.8, '#f0a43a', 0));
      if(d >= 3){ pieces.push(tip(ex, ey + 0.1, ez, 0.22, '#e83a52')); return; } pieces.push(tip(ex, ey, ez, rad * 0.8, '#f0a43a'));
      const n = 2 + (r() < 0.4 ? 1 : 0); for(let k = 0; k < n; k++){ const a = r() * TAU; grow(ex, ey, ez, dx * 0.5 + Math.cos(a) * 0.5, 0.8, dz * 0.5 + Math.sin(a) * 0.5, len * 0.72, rad * 0.72, d + 1); } };
    grow(0, 0, 0, 0, 1, 0, 1.6, 0.16, 0);
    return S(pieces).geometry;
  }

  /* ---------- the rock spires of the pink dusk: dark stacked rock, a cap of moss, and a glowing rod on a twisted stand ---------- */
  function spire(h, seed){
    const g = grp(); const rock = (p, n) => C.set(n.y > 0.55 ? '#a6d07a' : vn(p.x * 0.4 + seed, p.y * 0.4, p.z * 0.4) > 0.6 ? '#2c3a52' : '#1f2a40');
    const pieces = []; let y = 0; for(let i = 0; y < h; i++){ const r = (1 - y / h * 0.55) * rr(3.4, 4.6), hh = rr(3, 6); pieces.push(ball(rr(-0.6, 0.6), y + hh / 2, rr(-0.6, 0.6), r, hh * 0.62, r * rr(0.8, 1.1), rock)); y += hh * 0.8; }
    pieces.push(ball(0, y + 0.4, 0, 2.6, 1.0, 2.6, '#a6d07a'));
    g.add(S(pieces));
    const rod = grp(g, 0, y + 0.8, 0);
    for(const s of [0, Math.PI]){ const pts = []; for(let k = 0; k <= 16; k++){ const u = k / 16; pts.push(V(Math.cos(u * TAU * 1.5 + s) * 0.7, u * 4.5, Math.sin(u * TAU * 1.5 + s) * 0.7)); } M(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 30, 0.16, 6), look.painted({color: '#2a4a3a', rim: 0.8}), rod); }
    M(new T.TorusGeometry(0.9, 0.12, 6, 20), look.painted({color: '#e8783a', rim: 1}), rod, 0, 4.6, 0).rotation.x = Math.PI / 2;
    const cry = M(new T.OctahedronGeometry(1, 0), glowP('#fff2b0'), rod, 0, 7.5, 0); cry.scale.set(0.8, 3.2, 0.8);
    return {g, top: y + 8.3, cry};
  }

  /* ---------- meteors: a dark rock glowing orange on its leading face, with a dotted trail ---------- */
  const ROCK = (() => { const gg = new T.IcosahedronGeometry(1, 2), p = gg.attributes.position, v = V(0, 0, 0);
    for(let i = 0; i < p.count; i++){ v.fromBufferAttribute(p, i); const n = vn(v.x * 1.7 + 3, v.y * 1.7, v.z * 1.7); v.multiplyScalar(0.8 + n * 0.45); p.setXYZ(i, v.x, v.y, v.z); }
    gg.computeVertexNormals(); return gg; })();
  function meteor(){
    const g = grp(), geo = ROCK.clone(), cA = new Float32Array(geo.attributes.position.count * 3), n = V(0, 0, 0);
    for(let i = 0; i < geo.attributes.position.count; i++){ n.fromBufferAttribute(geo.attributes.normal, i); const k = n.z < -0.25 ? (n.z < -0.6 ? '#ffd45a' : '#ff7a2a') : '#3a2a5a'; C2.set(k); cA.set([C2.r, C2.g, C2.b], i * 3); }
    geo.setAttribute('color', new T.BufferAttribute(cA, 3));
    const rock = M(geo, look.painted({vc: true, rim: 1.2, emis: 0.15}), g);
    return {g, rock};
  }

  /* ---------- the impact: a crown of flat shards thrown up and out ---------- */
  function splash(){
    const g = grp(), shards = [], sm = look.painted({color: '#fff2c0', emis: 0.6, rim: 0, side: T.DoubleSide, fogK: 0.5}), sm2 = look.painted({color: '#ffb03a', emis: 0.5, rim: 0, side: T.DoubleSide, fogK: 0.5});
    const sh = new T.ConeGeometry(1, 1, 4); sh.translate(0, 0.5, 0);
    for(let i = 0; i < 26; i++){ const a = i / 26 * TAU + rr(-0.1, 0.1), m = M(sh, i % 3 ? sm : sm2, g); m.userData = {a, lean: rr(0.15, 0.75), h: rr(10, 28), w: rr(0.8, 2.4)}; shards.push(m); }
    const core = M(new T.SphereGeometry(1, 16, 10), look.painted({color: '#fff6d8', emis: 1, rim: 0, fogK: 0.3}), g);
    return {g, set(k){ const grow = Math.min(1, k * 2.5);   // k: 0 (the strike) to 1 (gone)
      shards.forEach(m => { const d = m.userData; m.position.set(Math.cos(d.a) * grow * 4, 0, Math.sin(d.a) * grow * 4); m.rotation.set(0, 0, 0); m.rotateY(-d.a); m.rotateZ(-d.lean * (0.6 + grow)); m.scale.set(Math.max(0.01, d.w * (1 - k * 0.6)), Math.max(0.01, d.h * grow * (1 - k * k)), d.w * 0.4); });
      core.scale.setScalar(Math.max(0.01, 7 * Math.sin(Math.min(1, k * 1.6) * Math.PI))); }};
  }

  /* ---------- crowd and lantern figures for the boulevard: tiny flat silhouettes ---------- */
  function figureGeo(){ return S([ball(0, 0.75, 0, 0.26, 0.55, 0.2, '#1c1630'), ball(0, 1.5, 0, 0.2, 0.22, 0.2, '#1c1630')]).geometry; }

  /* ---------- the star of the forge: a yellow ball dotted with darker pits, wrapped in ribbons of fire ---------- */
  function forgeStar(R){
    const g = grp();
    const pits = (p) => { const v = vn(p.x * 0.09, p.y * 0.09, p.z * 0.09); return C.set(v > 0.68 ? '#f6b23a' : v > 0.62 ? '#ffe88a' : '#ffd24a'); };
    const star = S([ball(0, 0, 0, R, R, R, pits)], look.painted({vc: true, emis: 0.55, rim: 0.4, shadeMix: 0.1, fogK: 0.2})); g.add(star);
    const ribbons = [];
    const band = ['#c81e2a', '#ff5a2a', '#ff9a3a', '#ffd25a', '#7a1a3a'];
    for(let i = 0; i < 9; i++){ const pts = [], tilt = rr(-0.9, 0.9), off = rr(0, TAU), r0 = R * rr(1.15, 1.8), turns = rr(0.5, 1.1);
      for(let k = 0; k <= 40; k++){ const u = k / 40, a = off + u * TAU * turns, r = r0 * (1 + Math.sin(u * 5 + i) * 0.12); pts.push(V(Math.cos(a) * r, Math.sin(a) * r * Math.sin(tilt) + Math.sin(u * 7 + i) * R * 0.15, Math.sin(a) * r * Math.cos(tilt))); }
      const geo = new T.TubeGeometry(new T.CatmullRomCurve3(pts), 80, R * rr(0.06, 0.14), 8); geo.scale(1, 0.45, 1);
      const cA = new Float32Array(geo.attributes.position.count * 3), uv = geo.attributes.uv; for(let k = 0; k < uv.count; k++){ const b = band[Math.floor(clamp(uv.getY(k) * 0.999, 0, 0.999) * 3 + (uv.getX(k) * 9 + i) % 2) % band.length]; C2.set(b); cA.set([C2.r, C2.g, C2.b], k * 3); }
      geo.setAttribute('color', new T.BufferAttribute(cA, 3));
      const m = M(geo, look.painted({vc: true, emis: 0.45, rim: 0.6, side: T.DoubleSide, fogK: 0.3}), g); m.userData.sp = rr(0.02, 0.06) * (i % 2 ? 1 : -1); ribbons.push(m); }
    return {g, star, update(dt){ ribbons.forEach(m => { m.rotation.y += m.userData.sp * dt; }); star.rotation.y += dt * 0.02; }};
  }

  /* ---------- the dark planet with glowing cracks, crossing the red sun ---------- */
  function crackedPlanet(R){
    const mat = new T.ShaderMaterial({toneMapped: false, uniforms: Object.assign({}, look.U),
      vertexShader: 'varying vec3 vP; varying vec3 vN; varying vec3 vW; void main(){ vP = position; vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: `uniform vec3 uRim, uCam; uniform float uT; varying vec3 vP; varying vec3 vN; varying vec3 vW;
        vec3 h33(vec3 p){ p = vec3(dot(p, vec3(127.1, 311.7, 74.7)), dot(p, vec3(269.5, 183.3, 246.1)), dot(p, vec3(113.5, 271.9, 124.6))); return fract(sin(p) * 43758.5453); }
        void main(){ vec3 p = normalize(vP) * 5.0, i = floor(p), f = fract(p); float d1 = 9.0, d2 = 9.0;
          for(int x = -1; x <= 1; x++) for(int y = -1; y <= 1; y++) for(int z = -1; z <= 1; z++){ vec3 g = vec3(x, y, z), o = h33(i + g); float d = length(g + o - f); if(d < d1){ d2 = d1; d1 = d; } else if(d < d2) d2 = d; }
          float crack = smoothstep(0.09, 0.03, d2 - d1);
          vec3 col = mix(vec3(0.06, 0.1, 0.2), vec3(0.08, 0.42, 0.45), smoothstep(0.5, 0.2, d1) * 0.6);
          col = mix(col, vec3(1.0, 0.25, 0.2), crack);
          float fr = 1.0 - max(dot(normalize(vN), normalize(uCam - vW)), 0.0); col = mix(col, vec3(1.0, 0.85, 0.45), smoothstep(0.7, 0.78, fr));
          gl_FragColor = vec4(col, 1.0);
          #include <colorspace_fragment>
        }`});
    return M(new T.SphereGeometry(R, 48, 32), mat, null);
  }

  /* ---------- clouds: lumpy stacks of round lobes, each lobe lit on top with a bright rim (the cloud sea, the beam) ---------- */
  function cloud(w, h, o = {}){
    const n = Math.round(6 + w / 6), pieces = [], c1 = o.c1 || '#f2627e', c2 = o.c2 || '#ff9aa6', c3 = o.c3 || '#c84466';
    const shadeF = (p, n2) => C.set(n2.y > 0.45 ? c2 : n2.y < -0.3 ? c3 : c1);
    for(let i = 0; i < n; i++){ const u = rr(-0.5, 0.5), r = rr(0.35, 0.6) * h * (1 - Math.abs(u) * 0.8); pieces.push(ball(u * w, r * 0.6 + rr(-0.1, 0.4) * h * (1 - Math.abs(u)), rr(-0.25, 0.25) * w * 0.4, r * rr(1.0, 1.4), r, r * rr(0.9, 1.2), shadeF)); }
    pieces.push(ball(0, 0, 0, w * 0.55, h * 0.25, w * 0.22, c3));
    const m = S(pieces, look.painted({vc: true, cloud:true, rim: o.rim ?? 1.2, fogK: o.fogK ?? 1}));
    // how far it reaches: up from its base (top), down (under) and out to the side (half), so it can be kept clear of the road
    let top = 0, under = 0, half = 0; for(const p of pieces){ top = Math.max(top, p.pos[1] + p.scl[1]); under = Math.max(under, p.scl[1] - p.pos[1]); half = Math.max(half, Math.abs(p.pos[0]) + p.scl[0], Math.abs(p.pos[2]) + p.scl[2]); }
    m.userData.top = top; m.userData.under = under; m.userData.half = half; return m;
  }


  /* ---------- Frost Lagoon (the right-hand road at the jungle fork) ---------- */
  const LOWS = new T.SphereGeometry(1, 8, 6);
  const lowBall = (x, y, z, sx, sy, sz, col) => ({geo: LOWS, pos: [x, y, z], scl: [sx, sy, sz], col});

  /* the Lantern Whale: a long indigo swimmer under the ice, a row of glowing lanterns down each side, four long fins. About 26 m; faces -z.
     update(dt, t, swim 0..1, glow 0..1) */
  function lanternWhale(){
    const g = grp(), body = grp(g);
    // its own skin: under the ice a bright rim would read as white rings, so almost none
    const wsk = look.painted({vc: true, rim: 0.15, shadeMix: 0.7}), wskD = look.painted({vc: true, rim: 0.15, shadeMix: 0.7, side: T.DoubleSide});
    const back = '#1c1f56', mott = '#2c3878', under = '#7a88c8', finC = '#2c3a80';
    const hide = (p, n) => { if(n.y < -0.35) return C.set(under); return C.set(vn(p.x * 0.35, p.y * 0.35 + 2, p.z * 0.35) > 0.62 ? mott : back); };
    body.add(S([ball(0, 0, -9, 2.6, 2.3, 3.4, hide), ball(0, -0.95, -9.4, 2.2, 1.15, 2.9, under), ball(0, 0.1, -4, 3.2, 2.8, 4.4, hide), ball(0, -0.1, 1.4, 2.8, 2.4, 4.0, hide), ball(0, 0.05, -6.6, 2.85, 2.5, 3.0, hide), ball(0, 0, -0.9, 3.0, 2.6, 3.2, hide),
      ...[-7, -4.5, -2, 0.5, 3].map((z, i) => ball(0, 2.3 - Math.abs(z + 2) * 0.08, z, 0.42, 0.3, 0.7, i % 2 ? '#8a9ad8' : '#c8d0f4'))], wsk));
    // eyes: dark, with a pale ring
    for(const s of [-1, 1]){ M(new T.SphereGeometry(0.34, 10, 8), look.painted({color: '#10122e', rim: 1.6}), body, s * 2.05, 0.3, -10.4); M(new T.TorusGeometry(0.36, 0.07, 6, 18), glowP('#cfe8ff'), body, s * 2.08, 0.3, -10.4).rotation.y = s * 1.2; }
    // the lanterns: two rows down each side, in their own glowing material so they can pulse
    const lm = look.painted({color: '#9affe8', emis: 0.9, rim: 0, shadeMix: 0, fogK: 0.35}), lm2 = look.painted({color: '#ffe27a', emis: 0.9, rim: 0, shadeMix: 0, fogK: 0.35});
    const wAt = z => z < -6 ? 2.45 : z < 0 ? 3.05 : 2.6 - (z - 0) * 0.12, dotsA = [], dotsB = [];
    for(let z = -8.6; z <= 5.4; z += 1.4){ for(const s of [-1, 1]){ const w = wAt(z); (Math.round(z * 10) % 2 ? dotsA : dotsB).push(lowBall(s * w * 0.93, -0.35, z, 0.26, 0.26, 0.26, '#ffffff')); } }
    body.add(S(dotsA, lm)); body.add(S(dotsB, lm2));
    const fins = [];
    for(const [x, y, z, len, wid, rear] of [[-2.7, -0.9, -5, 3.4, 1.3, 0], [2.7, -0.9, -5, 3.4, 1.3, 0], [-2.3, -0.7, 2.6, 2.0, 0.8, 1], [2.3, -0.7, 2.6, 2.0, 0.8, 1]]){
      const s = Math.sign(x), f = grp(body, x, y, z); f.add(S([ball(s * len * 0.85, 0, 0.5, len, 0.22, wid, finC), lowBall(s * len * 1.7, 0, 1.0, 0.45, 0.16, 0.35, '#cfe8ff')], wskD)); fins.push({f, s, rear}); }
    const tail = []; let par = body, at = [0, 0, 5.2];
    for(let i = 0; i < 4; i++){ const r0 = 2.2 - i * 0.45, tg = grp(par, at[0], at[1], at[2]);
      tg.add(S([tube([0, 0, 0], [0, 0.1, 2.4], r0, r0 - 0.42, back, 2)], wsk));
      if(i === 3) tg.add(S([ball(-1.7, 0.1, 2.9, 2.1, 0.18, 0.95, finC), ball(1.7, 0.1, 2.9, 2.1, 0.18, 0.95, finC)], wskD));
      tail.push(tg); par = tg; at = [0, 0.1, 2.4]; }
    let ph = rr(0, TAU);
    return {g, body, update(dt, t, swim = 1, glow = 0.5){
      ph += dt * (0.9 + swim * 0.9);
      tail.forEach((tg, i) => { tg.rotation.x = Math.sin(ph - i * 0.7) * (0.12 + swim * 0.1); });
      body.rotation.x = Math.sin(ph + 1.2) * 0.04;
      fins.forEach(({f, s, rear}) => { f.rotation.z = s * Math.sin(ph * (rear ? 1.2 : 1) - (rear ? 1 : 0)) * 0.28; f.rotation.y = s * Math.sin(ph * 0.5) * 0.12; });
      const p = 0.5 + 0.5 * Math.sin(t * 2.4);
      lm.userData.u.uEmis.value = 0.45 + glow * (0.5 + p * 0.6); lm2.userData.u.uEmis.value = 0.45 + glow * (0.5 + (1 - p) * 0.6); }};
  }

  /* floe seals: round and sleepy, lilac-white, on a little ice floe; they lift their heads as you pass. update(dt, t, look 0..1, yaw) */
  function floeSeal(){
    const g = grp(), body = grp(g, 0, 0.32, 0);
    g.add(S([ball(0, 0, 0, 2.2, 0.32, 1.9, (p, n) => C.set(n.y > 0.5 ? '#f4f8ff' : '#9ab8e0'))]));
    const coat = (p, n) => C.set(n.y < -0.3 ? '#cfc6ec' : vn(p.x * 2, p.y * 2, p.z * 2) > 0.66 ? '#d8d0f0' : '#f2eefc');
    body.add(S([ball(0, 0.5, 0.25, 0.8, 0.55, 1.15, coat), lowBall(-0.62, 0.2, -0.2, 0.42, 0.12, 0.22, '#b8aee0'), lowBall(0.62, 0.2, -0.2, 0.42, 0.12, 0.22, '#b8aee0'), lowBall(0, 0.3, 1.35, 0.55, 0.12, 0.3, '#b8aee0')]));
    const head = grp(body, 0, 0.75, -0.75);
    head.add(S([ball(0, 0.15, -0.2, 0.5, 0.46, 0.5, coat), lowBall(0, 0.02, -0.62, 0.2, 0.15, 0.16, '#f2a8c8'), lowBall(-0.2, 0.28, -0.58, 0.09, 0.11, 0.06, '#1a1838'), lowBall(0.2, 0.28, -0.58, 0.09, 0.11, 0.06, '#1a1838')]));
    let up = 0;
    return {g, head, update(dt, t, lookUp = 0, yaw = 0){ up = lerp(up, lookUp, Math.min(1, dt * 1.5));
      head.rotation.x = lerp(0.35, -0.45, up) + Math.sin(t * 1.3) * 0.03; head.rotation.y = lerp(0, yaw, up); body.scale.y = 1 + Math.sin(t * 1.1) * 0.025; }};
  }

  /* a cluster of ice spires: pale cones, white at the tips (one geometry, for instancing) */
  function iceSpireGeo(seed){
    let s = seed; const r = () => (s = (s * 16807) % 2147483647) / 2147483647, pieces = [];
    const n = 3 + Math.floor(r() * 4);
    for(let i = 0; i < n; i++){ const h = 3 + r() * (i ? 7 : 12), rad = 0.5 + r() * 1.2, a = r() * TAU, d = i ? 0.8 + r() * 2.2 : 0, tilt = i ? (r() - 0.5) * 0.4 : 0;
      pieces.push(spike(Math.cos(a) * d, h / 2, Math.sin(a) * d, rad, h, rad * (0.7 + r() * 0.5), (p) => C.set(p.y > h * 0.72 ? '#f6fbff' : p.y > h * 0.3 ? '#c8e8f8' : '#9ec8ee'), [tilt, 0, (r() - 0.5) * 0.3])); }
    return S(pieces).geometry;
  }

  /* a frost tree for the shore: a white-lilac trunk and puffs of pink and white */
  function frostTreeGeo(seed){
    let s = seed; const r = () => (s = (s * 16807) % 2147483647) / 2147483647, pieces = [];
    const h = 5 + r() * 3, lean = (r() - 0.5) * 0.8;
    pieces.push(tube([0, 0, 0], [lean, h, 0], 0.32, 0.18, '#e8e2f8', 0));
    for(let i = 0; i < 4; i++){ const a = r() * TAU, d = 0.6 + r() * 1.2; pieces.push(lowBall(lean + Math.cos(a) * d, h - 0.4 + r() * 1.4, Math.sin(a) * d, 1.3 + r() * 0.8, 1.0 + r() * 0.5, 1.3 + r() * 0.8, i % 2 ? '#ffd0e4' : '#fff6fb')); }
    return S(pieces).geometry;
  }

  return {lanternWhale, floeSeal, iceSpireGeo, frostTreeGeo, drinker, mossback, manta, frogBeast, flutterers, jelly, domeCity, grinner, critter, eggShip, pod, haloTree, coralGeo, spire, meteor, splash, figureGeo, forgeStar, crackedPlanet, cloud, ROCK, vn, spots, glowP, flat, glass, skin};
}
