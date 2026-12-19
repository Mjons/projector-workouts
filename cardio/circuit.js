/* Shared pieces for the one-player circuits: the track as a real loop, laps and sectors, the camera, the mini map and particles.
   A course file (ember-river.js) builds its world on top of these. Everything here works in world metres:
   x to the east, z to the south (the map's "down"), y up. "s" is metres along the lap from the start line. */

export const EFFORT = {Easy: {mult: 0.6, spm: 20}, Steady: {mult: 1, spm: 24}, Push: {mult: 1.5, spm: 28}, Sprint: {mult: 2.2, spm: 32}};

export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

/* a curve through key points that never overshoots between them (heights along the lap) */
export function monotone(keys){
  const n = keys.length, xs = keys.map(k => k[0]), ys = keys.map(k => k[1]), d = [], m = new Array(n);
  for(let i = 0; i < n - 1; i++) d.push((ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]));
  m[0] = d[0]; m[n - 1] = d[n - 2];
  for(let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2;
  for(let i = 0; i < n - 1; i++){ if(d[i] === 0){ m[i] = m[i + 1] = 0; continue; } const a = m[i] / d[i], b = m[i + 1] / d[i], h = a * a + b * b; if(h > 9){ const t = 3 / Math.sqrt(h); m[i] = t * a * d[i]; m[i + 1] = t * b * d[i]; } }
  return x => { if(x <= xs[0]) return ys[0]; if(x >= xs[n - 1]) return ys[n - 1]; let i = 0; while(x > xs[i + 1]) i++;
    const h = xs[i + 1] - xs[i], t = (x - xs[i]) / h, t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * h * m[i] + (-2 * t3 + 3 * t2) * ys[i + 1] + (t3 - t2) * h * m[i + 1]; };
}
/* straight lines between key points (widths along the lap) */
export const linear = keys => x => { if(x <= keys[0][0]) return keys[0][1]; for(let i = 0; i < keys.length - 1; i++){ const a = keys[i], b = keys[i + 1]; if(x <= b[0]) return lerp(a[1], b[1], (x - a[0]) / (b[0] - a[0])); } return keys[keys.length - 1][1]; };

/* The loop: a smooth closed curve through the map's points, scaled so one lap is o.lap metres, sampled every metre.
   o.pts are the map's points (x right, y down); o.height(s) and o.half(s) give the surface height and half the channel's width. */
export function makeTrack(T, o){
  let v = o.pts.map(p => new T.Vector3(p[0], 0, p[1]));
  let curve = new T.CatmullRomCurve3(v, true, 'catmullrom', 0.5); curve.arcLengthDivisions = 6000;
  const k = o.lap / curve.getLength();
  v = v.map(p => p.multiplyScalar(k)); curve = new T.CatmullRomCurve3(v, true, 'catmullrom', 0.5); curve.arcLengthDivisions = 6000;
  const L = o.lap, N = Math.round(L), pts = curve.getSpacedPoints(N);
  const X = new Float32Array(N + 1), Z = new Float32Array(N + 1), Y = new Float32Array(N + 1), TX = new Float32Array(N + 1), TZ = new Float32Array(N + 1), HW = new Float32Array(N + 1);
  for(let i = 0; i <= N; i++){ X[i] = pts[i].x; Z[i] = pts[i].z; Y[i] = o.height(i * L / N); HW[i] = o.half(i * L / N); }
  for(let i = 0; i <= N; i++){ const a = (i - 3 + N) % N, b = (i + 3) % N, dx = X[b] - X[a], dz = Z[b] - Z[a], d = Math.hypot(dx, dz) || 1; TX[i] = dx / d; TZ[i] = dz / d; }
  const wrap = s => ((s % L) + L) % L;
  // where s is: position, the way forward (tx, tz), right-hand side (rx, rz), slope, half-width
  function at(s, out){
    out = out || {}; const f = wrap(s) * N / L, i = Math.min(N - 1, Math.floor(f)), u = f - i;
    out.x = lerp(X[i], X[i + 1], u); out.z = lerp(Z[i], Z[i + 1], u); out.y = lerp(Y[i], Y[i + 1], u);
    let tx = lerp(TX[i], TX[i + 1], u), tz = lerp(TZ[i], TZ[i + 1], u); const d = Math.hypot(tx, tz) || 1; tx /= d; tz /= d;
    out.tx = tx; out.tz = tz; out.rx = -tz; out.rz = tx; out.slope = (Y[Math.min(N, i + 1)] - Y[i]) * N / L; out.half = lerp(HW[i], HW[i + 1], u); out.s = wrap(s);
    return out;
  }
  // a point beside the track: off metres to the right (negative: left), up metres above the surface
  const side = (s, off, up, out) => { const p = at(s, out); p.x += p.rx * off; p.z += p.rz * off; p.y += up || 0; return p; };
  const yawOf = (tx, tz) => Math.atan2(-tx, -tz);   // a group facing -z turned to face (tx, tz)
  // metres from a to b going forward round the lap
  const ahead = (a, b) => wrap(b - a);
  return {L, N, X, Y, Z, TX, TZ, HW, k, at, side, wrap, yawOf, ahead, curve};
}

/* For each point of a grid: the nearest point of the track (sample index) and how far it is, by spreading each sample over the cells around it.
   skip(s) leaves parts of the lap out (the geyser flight is not a river). */
export function trackField(track, x0, z0, cell, nx, nz, reach, skip){
  const n = nx * nz, D = new Float32Array(n).fill(1e9), I = new Int32Array(n).fill(-1), r = Math.ceil(reach / cell);
  for(let i = 0; i < track.N; i += 2){
    const s = i * track.L / track.N; if(skip && skip(s)) continue;
    const px = track.X[i], pz = track.Z[i], cx = Math.round((px - x0) / cell), cz = Math.round((pz - z0) / cell);
    for(let gz = Math.max(0, cz - r); gz <= Math.min(nz - 1, cz + r); gz++){ const wz = z0 + gz * cell, dz = wz - pz, row = gz * nx;
      for(let gx = Math.max(0, cx - r); gx <= Math.min(nx - 1, cx + r); gx++){ const dx = x0 + gx * cell - px, d = dx * dx + dz * dz, j = row + gx; if(d < D[j]){ D[j] = d; I[j] = i; } } }
  }
  for(let j = 0; j < n; j++) D[j] = Math.sqrt(D[j]);
  return {D, I};
}

/* Soft round particles with their own size and fade, in world space: steam, smoke, ash, sparks, embers, spray. */
export function particles(T, scene, o){
  const n = o.n, geo = new T.BufferGeometry(), pos = new Float32Array(n * 3), size = new Float32Array(n), alpha = new Float32Array(n);
  geo.setAttribute('position', new T.BufferAttribute(pos, 3)); geo.setAttribute('aSize', new T.BufferAttribute(size, 1)); geo.setAttribute('aAlpha', new T.BufferAttribute(alpha, 1));
  const mat = new T.ShaderMaterial({
    transparent: true, depthWrite: false, blending: o.add ? T.AdditiveBlending : T.NormalBlending, fog: !o.add,
    uniforms: T.UniformsUtils.merge([T.UniformsLib.fog, {uCol: {value: new T.Color(o.color)}, uScale: {value: 600}, uSoft: {value: o.soft ?? 0.6}}]),
    vertexShader: `attribute float aSize; attribute float aAlpha; varying float vA; uniform float uScale;
      #include <fog_pars_vertex>
      void main(){ vA = aAlpha; vec4 mvPosition = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mvPosition; gl_PointSize = aSize * uScale / max(0.5, -mvPosition.z);
        #include <fog_vertex>
      }`,
    fragmentShader: `uniform vec3 uCol; uniform float uSoft; varying float vA;
      #include <fog_pars_fragment>
      void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; float a = (1.0 - smoothstep(1.0 - uSoft, 1.0, d)) * vA; if(a < 0.004) discard; gl_FragColor = vec4(uCol, a);
        #include <fog_fragment>
      }`
  });
  const pts = new T.Points(geo, mat); pts.frustumCulled = false; pts.renderOrder = o.order || 2; scene.add(pts);
  const ps = [];
  const P = {n, ps, mat, pts, gravity: o.gravity || 0, drag: o.drag || 0,
    // life in seconds, size from s0 to s1 metres, a: peak opacity
    add(x, y, z, vx, vy, vz, life, s0, s1, a){ if(ps.length >= n) ps.shift(); ps.push({x, y, z, vx, vy, vz, life, s0, s1: s1 ?? s0, a: a ?? 1, age: 0}); },
    step(dt){
      const g = P.gravity, dr = Math.max(0, 1 - P.drag * dt);
      for(let i = ps.length - 1; i >= 0; i--){ const p = ps[i]; p.age += dt; if(p.age > p.life){ ps.splice(i, 1); continue; } p.vy -= g * dt; p.vx *= dr; p.vy *= dr; p.vz *= dr; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if(P.floor && p.y < P.floor(p)){ p.y = P.floor(p); p.vy = 0; p.vx *= 0.5; p.vz *= 0.5; } }
      let i = 0; for(const p of ps){ const k = p.age / p.life; pos[i * 3] = p.x; pos[i * 3 + 1] = p.y; pos[i * 3 + 2] = p.z; size[i] = lerp(p.s0, p.s1, k); alpha[i] = p.a * Math.min(1, k * 8) * (1 - k * k); i++; }
      for(; i < n; i++){ alpha[i] = 0; size[i] = 0; }
      geo.attributes.position.needsUpdate = geo.attributes.aSize.needsUpdate = geo.attributes.aAlpha.needsUpdate = true;
    },
    clear(){ ps.length = 0; }
  };
  return P;
}

/* Laps, sectors, the countdown and the lap times. The course says how far the boat moved; this keeps score and tells the page. */
export function makeLaps(kit, o){
  const {S, CARDIO} = kit, track = o.track, L = track.L;
  // skipped: this lap was cut short by a skip, so its time does not count. pick: a skip before the ride chose where it starts.
  // jump: a skip since the last frame; frame() hands it on as jumped for that one frame, for a course to clear what it left behind.
  const st = {s: 0, lap: 1, lapT: 0, count: 0, last: 0, best: 0, rideT0: null, laps: [], dist: 0, time: 0, wsum: 0, newBest: false, onLap: null, skipped: false, pick: false, jump: null, jumped: null};
  const keyOf = () => 'cardio.best.' + o.id + '.' + ((o.lane ? S[o.lane].label : S.row.label || S.bike.label) || 'you');   // best laps are kept per course and per rider
  const loadBest = () => { try{ return Number(localStorage.getItem(keyOf())) || 0; }catch(e){ return 0; } };
  const secOf = s => { let i = 0; for(let k = 0; k < o.sectors.length; k++) if(s >= o.sectors[k].from) i = k; return i; };
  function frame(dt, v, w){
    const R0 = S.ride, paused = !!(R0 && R0.pAt), riding = !!R0;
    st.jumped = st.jump; st.jump = null;
    if(riding && R0.t0 !== st.rideT0){   // a new ride: back to the start line (or the scene picked with a skip) and count down
      const cs = S.circStart; S.circStart = null;   // a test link can start part-way round
      st.rideT0 = R0.t0; st.s = cs ? cs.s : st.pick && st.s < L ? o.sectors[secOf(st.s)].from : 0; st.lap = cs ? cs.lap : 1; st.lapT = 0; st.count = cs && cs.noCount ? 0 : 3.4; st.laps = []; st.dist = st.time = st.wsum = 0; st.best = loadBest(); st.newBest = false; st.skipped = st.pick = false;
      if(o.onStart) o.onStart();
    }
    if(!riding) st.rideT0 = null;
    let moved = 0;
    if(!paused && !S.ward){
      if(st.count > 0){ const was = Math.ceil(st.count); st.count -= dt; const now = Math.ceil(st.count); if(now !== was && now >= 1) kit.sfx.play('count'); if(st.count <= 0){ kit.sfx.play('start'); kit.banner('Go!', o.name, 'gold'); } }
      else { moved = v * dt; st.s += moved; if(riding){ st.lapT += dt; st.time += dt; st.dist += moved; st.wsum += w * dt; } }
    }
    if(st.s >= L){ st.s -= L; const t = st.lapT;
      if(riding && t > 20 && !st.skipped){ st.laps.push(t); st.last = t; const best = !st.best || t < st.best; if(best){ st.best = t; st.newBest = true; try{ localStorage.setItem(keyOf(), String(Math.round(t * 10) / 10)); }catch(e){} }
        kit.sfx.play(best ? 'fanfare' : 'ding', {n: 2}); kit.banner(best ? 'Best lap!' : 'Lap ' + st.lap, fmt(t) + (best ? '' : ' · best ' + fmt(st.best)), best ? 'gold' : 'cute'); }
      else if(riding && st.skipped && !st.jumped){ kit.sfx.play('ding', {n: 2}); kit.banner('Lap ' + st.lap, 'Not timed: you skipped ahead', 'cute'); }   // (a skip over the line has its own banner)
      st.lap++; st.lapT = 0; st.skipped = false; if(st.onLap) st.onLap(st.lap);
    }
    // what the page shows: the sector, its effort, how far it runs, and the next one
    const i = secOf(st.s), sec = o.sectors[i], nx = o.sectors[(i + 1) % o.sectors.length], end = i + 1 < o.sectors.length ? nx.from : L, eff = EFFORT[sec.effort];
    const seg = riding && S.tgt !== false && st.count <= 0 && eff ? {i: i + (st.lap - 1) * o.sectors.length, n: sec.effort, mult: eff.mult, spm: eff.spm, mood: 0, left: end - st.s, next: EFFORT[nx.effort] ? {n: nx.effort, spm: EFFORT[nx.effort].spm} : null} : null;
    S.circ = {id: o.id, name: o.name, lap: st.lap, lapT: st.lapT, last: st.last, best: st.best || loadBest(), s: st.s, L, count: riding ? st.count : 0, riding, sec: {i, name: sec.name, effort: sec.effort, left: end - st.s, color: sec.color, say: sec.say}, next: nx.name, seg,
      skipTo: nx.name, here: sec.name, start: riding ? '' : (st.pick ? sec : o.sectors[0]).name, pick: st.pick,   // for the remote's Next scene button, and where a ride would start
      stats: {laps: st.laps.slice(), dist: st.dist, time: st.time, w: st.time > 0 ? st.wsum / st.time : 0, best: st.best, newBest: st.newBest}, map: o.mapInfo};
    return moved;
  }
  /* Skip ahead to the next scene: the start of the next sector, or the start line after the last one (the lap then turns over in the next frame).
     Before a ride (or in its countdown) this picks where the ride starts; during one, that lap's time no longer counts.
     Returns the scene's name and a line to show under it (the page shows them once a frame has run: a course can rename a scene, as Prism Run's routes do), or null. */
  function skip(){
    if(st.s >= L) return null;   // the last skip is still on its way over the line
    const i = secOf(st.s), j = (i + 1) % o.sectors.length, to = j ? o.sectors[j].from : L, live = !!S.ride && st.count <= 0;
    st.jump = {from: st.s, to}; st.s = to;
    if(live) st.skipped = true; else st.pick = j > 0;
    return {name: o.sectors[j].name, note: live ? (j ? 'Skipped ahead: this lap is not timed' : 'Lap ' + (st.lap + 1) + ' starts here') : j ? 'The ride starts here' : 'Back to the start line'};
  }
  return {st, frame, secOf, skip};
}
export const fmt = t => Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0');

/* The mini map: the true shape of the loop seen from above, each sector in its colour, a dot for the boat and markers for what is coming.
   Drawn on a canvas in the page; the same points go to the phone remote. */
export function miniMap(track, sectors, marks, el){
  const P = [], step = 6; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
  for(let s = 0; s <= track.L; s += step){ const p = track.at(Math.min(s, track.L - 0.01)); P.push([p.x, p.z, s]); x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); z0 = Math.min(z0, p.z); z1 = Math.max(z1, p.z); }
  const span = Math.max(x1 - x0, z1 - z0) * 1.12, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  const norm = (x, z) => [(x - cx) / span + 0.5, (z - cz) / span + 0.5];
  const secAt = s => { let i = 0; sectors.forEach((q, k) => { if(s >= q.from) i = k; }); return i; };
  const info = {pts: P.filter((_, i) => i % 2 === 0).map(p => norm(p[0], p[1]).map(v => Math.round(v * 1000) / 1000)), sec: sectors.map(q => [Math.round(q.from / step / 2), q.color, q.name]), marks: marks.map(m => { const p = track.at(m.s); return norm(p.x, p.z).map(v => Math.round(v * 1000) / 1000); })};
  let ctx = null, last = 0;
  function draw(s, t, extra){
    if(!el) return; const W = el.clientWidth, H = el.clientHeight; if(!W || !H) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1); if(el.width !== Math.round(W * dpr)){ el.width = Math.round(W * dpr); el.height = Math.round(H * dpr); }
    if(t - last < 0.06) return; last = t; ctx = ctx || el.getContext('2d');
    const c = ctx, sz = Math.min(el.width, el.height), ox = (el.width - sz) / 2, oy = (el.height - sz) / 2, X = (x, z) => { const n = norm(x, z); return [ox + n[0] * sz, oy + n[1] * sz]; };
    c.clearRect(0, 0, el.width, el.height);
    if(extra && extra.under) extra.under(c, X, sz);
    c.lineCap = 'round'; c.lineJoin = 'round';
    c.strokeStyle = 'rgba(0,0,0,.6)'; c.lineWidth = sz * 0.06; c.beginPath(); P.forEach((p, i) => { const q = X(p[0], p[1]); i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1]); }); c.closePath(); c.stroke();
    for(let i = 0; i < P.length - 1; i++){ const a = X(P[i][0], P[i][1]), b = X(P[i + 1][0], P[i + 1][1]), q = sectors[secAt(P[i][2])]; c.strokeStyle = q.color; c.lineWidth = sz * (q.dash ? 0.018 : 0.034); c.setLineDash(q.dash ? [sz * 0.02, sz * 0.03] : []); c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke(); }
    c.setLineDash([]);
    // set pieces: a ring that pulses as you come up to it
    for(const m of marks){ const p = track.at(m.s), q = X(p.x, p.z), near = track.ahead(s, m.s), pulse = near < 90 ? 0.5 + 0.5 * Math.sin(t * 8) : 0;
      c.fillStyle = '#fff'; c.strokeStyle = '#111'; c.lineWidth = sz * 0.012; c.beginPath(); c.arc(q[0], q[1], sz * (0.026 + pulse * 0.018), 0, Math.PI * 2); c.fill(); c.stroke(); }
    // the start line
    { const p = track.at(0), a = X(p.x + p.rx * 9, p.z + p.rz * 9), b = X(p.x - p.rx * 9, p.z - p.rz * 9); c.strokeStyle = '#fff'; c.lineWidth = sz * 0.014; c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke(); }
    // you, with a short tail showing which way you are going
    const p = (extra && extra.at && extra.at(s)) || track.at(s), q = X(p.x, p.z), ang = Math.atan2(p.tz, p.tx);   // extra.at: a course's own point for s (a route off the main road)
    c.save(); c.translate(q[0], q[1]); c.rotate(ang); c.fillStyle = '#fff'; c.strokeStyle = '#0b1220'; c.lineWidth = sz * 0.014;
    c.beginPath(); c.moveTo(sz * 0.055, 0); c.lineTo(-sz * 0.035, sz * 0.035); c.lineTo(-sz * 0.02, 0); c.lineTo(-sz * 0.035, -sz * 0.035); c.closePath(); c.fill(); c.stroke(); c.restore();
    if(extra && extra.over) extra.over(c, X, sz);
  }
  return {draw, info, norm};
}

/* The cinematic camera on a circuit: a small director, like the one on the duo ride. It holds each shot 6-10 s, never cuts sooner than 5 s,
   and cuts to what is happening: a set piece the course points at, something chasing you, a new lap. No roll and no shake.
   Shots are placed in your own frame along the course (ahead, right, up), so they follow every bend, bank and corkscrew.
   Each frame the course gives o = {clock, dt, s, v, at(s, right, up, out) (a point on the course), sprint, narrow (a tunnel: shots stay close),
   spots ([{o: Object3D, r: size, until}] set pieces worth a look), chaser (where something chasing you is, or null), orbit (a lap just ended), lift (raise the low shots),
   force (a shot to hold, e.g. in the warp), scale}. It returns {pos, look, fov, cut} (cut: a new shot started, so don't ease into it). */
export function director(T, rnd){
  const d = {shot: '', t0: -99, len: 0, seen: new Set(), featOk: 0, pursOk: 0, side: 1, fly: null, tgt: null};
  const SHOTS = ['side', 'front', 'drone', 'flyby', 'ots'], SPRINT = ['low', 'side', 'flyby', 'front'], NARROW = ['ots', 'low', 'front'];
  const pos = new T.Vector3(), look = new T.Vector3(), R0 = new T.Vector3(), Rv = new T.Vector3(), Uv = new T.Vector3(), Tg = new T.Vector3(), A = new T.Vector3(), B = new T.Vector3(), q = {};
  const P = (o, s, r, u, out) => { const p = o.at(s, r, u, q); return out.set(p.x, p.y, p.z); };
  function step(o){
    const sc = o.scale || 1, s = o.s, now = o.clock;
    P(o, s, 0, 1.2 * sc, R0); P(o, s, 1, 0, Rv).sub(P(o, s, 0, 0, A)); P(o, s, 0, 1, Uv).sub(A);
    // what is worth cutting to
    let want = o.force || null;
    if(!want && o.orbit) want = 'orbit';
    else if(!want && o.chaser && now > (d.pursOk || 0)) want = 'pursuit';   // a long chase: look back at it, then away for a few seconds, then back
    else if(!want && !o.narrow && now > d.featOk){
      for(const sp of o.spots || []){ if(d.seen.has(sp) || !sp.o.visible || now > sp.until) continue; sp.o.getWorldPosition(Tg); const dist = Tg.distanceTo(R0);
        if(dist < 40 + (sp.r || 2) * 5){ want = 'feature'; d.cand = sp; break; } }
    }
    const cut = sh => { d.shot = sh; d.t0 = now; d.fly = null; d.side = rnd() < 0.5 ? -1 : 1; d.len = sh === 'feature' ? 6.5 : sh === 'pursuit' || sh === 'orbit' || sh === o.force ? 99 : 6 + rnd() * 4;
      if(sh === 'feature'){ d.tgt = d.cand; d.seen.add(d.cand); d.featOk = now + 12; } };
    const pick = () => { const ok = (o.narrow ? NARROW : o.sprint ? SPRINT : SHOTS).filter(x => x !== d.shot); return ok[Math.floor(rnd() * ok.length)]; };
    const age = now - d.t0, was = d.shot, held = sh => sh === 'orbit' || sh === 'pursuit' || sh === o.force;
    if(!d.shot || age < 0) cut(o.narrow ? 'ots' : 'side');
    else if(d.shot === 'pursuit' && age > 12 && o.chaser){ d.pursOk = now + 7; cut(pick()); }
    else if(want && (want === 'orbit' || want === o.force) && d.shot !== want) cut(want);   // the lap line and the warp cut straight in
    else if(held(d.shot) && want !== d.shot) cut(want || pick());
    else if(want && want !== d.shot && age > 5) cut(want);
    else if(o.narrow && !NARROW.includes(d.shot) && d.shot !== 'pursuit') cut(pick());   // into a tunnel: nothing that would sit in the rock
    else if(age > d.len && want !== d.shot) cut(pick());
    const t = now - d.t0, sd = d.side, lf = o.lift || 0; let fov = 46;   // lift: a course with a see-through road looks down on it a little more
    switch(d.shot){
      case 'side': P(o, s - 1.2 * sc + t * 0.12, sd * 4.4 * sc, 1.25 * sc + lf, pos); P(o, s + 0.6 * sc, 0, 1.2 * sc, look); fov = 40; break;   // tracking alongside
      case 'front': P(o, s + (5.6 - t * 0.15) * sc, sd * 2.4 * sc, 1.75 * sc + lf * 0.6, pos); P(o, s, 0, 1.45 * sc, look); fov = 38; break;   // your face, easing in
      case 'drone': P(o, s - (8 + t * 0.45) * sc, sd * (3.5 + t * 0.1) * sc, (5 + t * 0.12) * sc, pos); P(o, s + 6 * sc, 0, 0.4 * sc, look); fov = 52; break;   // up and back
      case 'ots': P(o, s - 2.9 * sc, sd * 0.7 * sc, 2.3 * sc, pos); P(o, s + 16 * sc, -sd * 0.4 * sc, 0.9 * sc, look); fov = 58; break;   // over your shoulder, up the course
      case 'low': P(o, s - 3.4 * sc, sd * 1.1 * sc, 0.5 * sc + lf * 0.4, pos); P(o, s + 4 * sc, 0, 1 * sc, look); fov = 64; break;   // low and fast
      case 'flyby': { if(!d.fly) d.fly = {s: s + (10 + o.v * 2.5) * sc, r: sd * 2.8 * sc}; P(o, d.fly.s, d.fly.r, 1 * sc + lf, pos); look.copy(R0); fov = 36;   // parked ahead; you go past
        const past = o.ahead ? o.ahead(d.fly.s, s) : s - d.fly.s; if(past > 9 * sc && past < 500 && age > 5) d.len = 0; d.len = Math.min(d.len, 11); break; }
      case 'feature': { const sp = d.tgt;
        if(sp && sp.o.visible){ sp.o.getWorldPosition(Tg); const dir = A.subVectors(Tg, R0), dist = dir.length() || 1; dir.divideScalar(dist);
          const away = -Math.sign(dir.dot(Rv)) || sd, k = Math.min(9, 4.5 + dist * 0.03) * sc, h = Math.min(4.5, 1.4 + dist * 0.02) * sc;   // across you, towards it
          pos.copy(R0).addScaledVector(dir, -k).addScaledVector(Rv, away * k * 0.45).addScaledVector(Uv, h);
          const toR = B.subVectors(R0, pos).normalize(), toT = look.subVectors(Tg, pos).normalize(), ang = Math.acos(Math.max(-1, Math.min(1, toR.dot(toT))));
          look.copy(toR).add(toT).normalize().multiplyScalar(10).add(pos); fov = Math.max(40, Math.min(80, ang * 57.3 * 1.7 + 12)); }
        else { P(o, s - 2.9 * sc, sd * 0.7 * sc, 2.3 * sc, pos); P(o, s + 16 * sc, 0, 0.9 * sc, look); fov = 56; }
        break; }
      case 'pursuit': { const c = o.chaser || R0; P(o, s + 6.5 * sc + Math.sin(t * 0.4) * 0.5, sd * 1.8 * sc, 1.9 * sc, pos); look.copy(R0).lerp(c, 0.5);   // ahead of you, looking back at what's chasing
        fov = Math.max(48, Math.min(74, 42 + R0.distanceTo(c) * 1.1)); break; }
      case 'orbit': { const an = 0.6 + t * 0.22, r = 5.8 * sc; P(o, s + Math.cos(an) * r, Math.sin(an) * r, 1.6 * sc, pos); look.copy(R0); fov = 42; break; }   // round you, at the lap line
    }
    return {pos, look, fov: fov + (o.sprint ? 6 : 0), cut: d.shot !== was, shot: d.shot};
  }
  return {step, reset(){ d.shot = ''; d.seen.clear(); d.featOk = d.pursOk = 0; }, get shot(){ return d.shot; }};
}

/* The chase camera: behind and above, turning with the river, lagging a little; and the first-person seat. A course can take it over for a moment. */
// A brief lens pull on acceleration. Two time scales reject stroke jitter
// and return to neutral at cruising speed. Split views have separate histories.
const lensHistory = new WeakMap();
export function lensPull(cam, speed, dt, reset){
  let h = lensHistory.get(cam);
  if(!h || reset){
    lensHistory.set(cam, {fast:speed, slow:speed});
    return 0;
  }
  h.fast += (speed - h.fast) * (1 - Math.exp(-dt * 5));
  h.slow += (speed - h.slow) * (1 - Math.exp(-dt * 1.25));
  return clamp((h.fast - h.slow) * 6, -0.8, 1.8);
}

export function chaseCam(T){
  const cam = new T.PerspectiveCamera(55, 16 / 9, 0.1, 2600), pos = new T.Vector3(), look = new T.Vector3(), want = new T.Vector3(), wantL = new T.Vector3();
  let init = false, fov = 55, shake = 0;
  function update(dt, o){
    // o: {x, y, z (boat), tx, tz (forward), fp, back, high, ahead, fov, take: {pos, look, fov, k} }
    const back = o.back ?? 9.5, high = o.high ?? 3.4, ah = o.ahead ?? 6;
    if(o.fp && o.eye){ want.copy(o.eye); wantL.set(o.eye.x + o.tx * 6, o.y - 0.3 + (o.lookY || 0), o.eye.z + o.tz * 6); }   // the rider's own eyes, sliding with the seat, looking down past the hands and chain as in the duo ride
    else if(o.fp){ want.set(o.x + o.tx * 0.1, o.y + 1.42, o.z + o.tz * 0.1); wantL.set(o.x + o.tx * 14, o.y + 0.05 + (o.lookY || 0), o.z + o.tz * 14); }
    else if(o.base){ want.copy(o.base.pos); wantL.copy(o.base.look); }   // the cinematic director's shot
    else { want.set(o.x - o.tx * back, o.y + high, o.z - o.tz * back); wantL.set(o.x + o.tx * ah, o.y + 0.6 + (o.lookY || 0), o.z + o.tz * ah); }
    let f = o.base && !o.fp ? o.base.fov : o.fov ?? 55;
    if(o.take){ const k = o.take.k; want.lerp(o.take.pos, k); wantL.lerp(o.take.look, k); f = lerp(f, o.take.fov ?? f, k); }
    if(!init || o.snap){ pos.copy(want); look.copy(wantL); init = true; if(o.snap) fov = f; }
    const direct = o.fp || o.base, kp = direct ? 1 : Math.min(1, dt * (o.take ? 2.2 : 3.2)), kl = direct ? 1 : Math.min(1, dt * 4.5);
    pos.lerp(want, kp); look.lerp(wantL, kl);
    if(o.minY != null && pos.y < o.minY) pos.y = o.minY;
    shake = Math.max(0, shake - dt * 1.4); const sh = shake * shake * 0.35, tt = performance.now() / 1000;
    cam.position.set(pos.x + Math.sin(tt * 37) * sh, pos.y + Math.sin(tt * 43 + 1) * sh, pos.z + Math.sin(tt * 31 + 2) * sh);
    cam.lookAt(look);
    if(o.roll) cam.rotation.z += o.roll;
    fov = lerp(fov, f, Math.min(1, dt * 2)); if(Math.abs(cam.fov - fov) > 0.05){ cam.fov = fov; cam.updateProjectionMatrix(); }
  }
  return {cam, update, shake(v){ shake = Math.max(shake, v); }, get pos(){ return pos; }, get look(){ return look; }, reset(){ init = false; }};
}
