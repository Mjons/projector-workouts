/* DUO HD: Hyperdrive with two ships. This file began as a copy of hyperdrive.js (December 2026) and is its own course, on its own tab,
   so that nothing done here can break Hyperdrive. What it adds: a second ship that the AI flies on the machine you are not using, and,
   when both machines are in use at once, a split-screen race between the two riders. See "two players" below. The look file and the ships
   file are shared with Hyperdrive; a change to the track or the set pieces in hyperdrive.js has to be made here as well.

   Hyperdrive: one rider at hyperspeed in a rocket-boosted pod racer, on the bike or the rower, whichever you are on.
   Your character sits in the open cockpit on top, still pedalling or rowing; your effort is the throttle and a hard surge burns the boost.
   One lap is about 30 km of track, about six minutes at a steady effort:
     Blind Basin and The Cork (a slot canyon on a high plateau; rocks come down off the walls),
     THE DROP (the canyon ends at a 160 m cliff: you fly off it over a jungle valley, waterfalls either side, and dive to the river),
     Braided River, Glowshroom Hollow (a glowing tunnel through a giant hollow log), Iron Breeze (a scrapyard at dusk),
     THE LEVIATHAN (a sandstorm; a gigantic sand worm bursts out, arcs over you, then chases you: sprint or it catches you),
     Shelter (a tunnel of arches) and the HYPER GATE (a warp tunnel that fires you back to the start line).
   The ground is streamed: strips are built a few kilometres ahead of you and dropped behind.
   Looks (sky, light, colours, paint, post effects) come from ./hyperdrive-look.js, which Astra owns; see HYPERDRIVE-ASTRA.md. */
import {clamp, lerp, smooth, monotone, makeTrack, particles, makeLaps, miniMap, director, lensPull} from './circuit.js';
import {makeShips} from './hyperdrive-ships.js';   // the other ships you can pick from the remote (Jet Shark, Disco Tub)

export default function hyperdrive(kit){
  const {T, R, S, CARDIO, sfx} = kit;
  const TAU = Math.PI * 2, $ = id => document.getElementById(id);
  const mkRnd = seed => { let s = (seed * 9973 + 7) % 2147483647 || 1; return () => (s = (s * 16807) % 2147483647) / 2147483647; };
  const rnd = mkRnd(77), rr = (a, b) => a + rnd() * (b - a), pick = a => a[Math.floor(rnd() * a.length)];
  const log = m => CARDIO.log('Hyperdrive: ' + m);
  const V = (x, y, z) => new T.Vector3(x, y, z);
  const hsh = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
  const vn = (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = hsh(i, j), b = hsh(i + 1, j), c = hsh(i, j + 1), d = hsh(i + 1, j + 1), su = u * u * (3 - 2 * u), sv = v * v * (3 - 2 * v); return lerp(lerp(a, b, su), lerp(c, d, su), sv); };
  const fbm = (x, y) => vn(x, y) * 0.55 + vn(x * 2.1, y * 2.1) * 0.3 + vn(x * 4.3, y * 4.3) * 0.15;

  /* ---------- the look: Astra's file, with these as the fallback until it loads (or if it breaks) ---------- */
  const DEF = {
    SKY: {canyon: {top: 0x5d8fd6, hor: 0xf3c38c, fog: 0xe9b47c, near: 90, far: 1600, sun: 0xffe2b8, sunI: 2.3, ground: 0x6b3f25, hemiI: 1.1, exposure: 1.05},
      drop: {top: 0x4f86d8, hor: 0xffd6a0, fog: 0xd9c6a8, near: 200, far: 3400, sun: 0xffe6c0, sunI: 2.4, ground: 0x3c4a2a, hemiI: 1.1, exposure: 1.08},
      jungle: {top: 0x6aa6dc, hor: 0xd8e8e0, fog: 0xa9c4bc, near: 120, far: 1250, sun: 0xfff6e0, sunI: 2.1, ground: 0x2e4a26, hemiI: 1.05, exposure: 1.05},
      hollow: {top: 0x0b1a1c, hor: 0x123033, fog: 0x0d2629, near: 40, far: 520, sun: 0x7fe8ff, sunI: 0.6, ground: 0x203a30, hemiI: 1.2, exposure: 1.2},
      scrap: {top: 0x2c2058, hor: 0xe6a07a, fog: 0x9b7a8c, near: 90, far: 1500, sun: 0xffc49a, sunI: 1.6, ground: 0x3b2a30, hemiI: 0.9, exposure: 1.05},
      storm: {top: 0x6b4a2c, hor: 0xd99a55, fog: 0xc4894a, near: 60, far: 1000, sun: 0xffb46a, sunI: 1.5, ground: 0x5a3a20, hemiI: 1.0, exposure: 1.05},
      dusk: {top: 0x1d1540, hor: 0xd9806a, fog: 0x7a5a70, near: 80, far: 1300, sun: 0xff9a70, sunI: 1.2, ground: 0x2a1f2a, hemiI: 0.75, exposure: 1.05},
      hyper: {top: 0x05030f, hor: 0x2a0a4a, fog: 0x12052a, near: 200, far: 4000, sun: 0xb8a0ff, sunI: 1.0, ground: 0x100020, hemiI: 0.8, exposure: 1.1}},
    GROUND: {canyon: {band1: 0xb8693a, band2: 0xdc9c5c, dark: 0x8e4b2c, floor: 0xe9b47a}, jungle: {mud: 0x4d4233, bank: 0x6b5436, moss: 0x386629},
      scrap: {sand: 0x948070, scar: 0x544545, floor: 0x70615c}, dune: {sand: 0xd4a25e, ripple: 0xa8743c, floor: 0xc8955a}},
    SHIP: {bike: ['#2a1a3a', '#ff3e8a', '#ffb02e', '#7a2bff', '#ff6a2a', '#ffe14d'], row: ['#13233a', '#1fe0d0', '#ff4fae', '#3b7bff', '#b6ff3b', '#ffffff']},
    FX: {flameCool: 0xffbf73, flameHot: 0xc4e4ff, streak: 0xffffff, streakOpacity: 0.6, edge: {canyon: 0xff8a3a, jungle: 0x58f0ff, scrap: 0xffb050, dune: 0xffd27a}}
  };
  let look = null;
  const LK = k => (look && look[k]) || DEF[k];
  const lookErr = (where, e) => log('look ' + where + ': ' + e.message + ' · ' + String(e.stack || '').split('\n')[1]);

  /* ---------- the lap ---------- */
  const PTS = [[0, 0], [300, -80], [650, -60], [950, 80], [1150, 320], [1250, 600], [1150, 880], [950, 1050], [700, 1120], [450, 1200], [200, 1250], [-80, 1180], [-300, 1000], [-420, 760], [-560, 560], [-700, 380], [-650, 150], [-480, 0], [-300, -60], [-150, -50]];
  const LAP = 30000;
  const SECTORS = [
    {name: 'Blind Basin', from: 0, effort: 'Steady', color: '#e0a15c'},
    {name: 'The Cork', from: 3800, effort: 'Push', say: 'Push: rocks coming down', color: '#c8693a'},
    {name: 'The Drop', from: 7650, effort: 'Easy', say: 'Easy: enjoy the fall', color: '#ffd27a'},
    {name: 'Braided River', from: 8800, effort: 'Steady', color: '#5fc8b5'},
    {name: 'Glowshroom Hollow', from: 13200, effort: 'Push', color: '#3fe0c0'},
    {name: 'Iron Breeze', from: 16800, effort: 'Steady', color: '#b08cff'},
    {name: 'The Leviathan', from: 22000, effort: 'Sprint', say: 'Sprint: it is right behind you', color: '#ff5a3a'},
    {name: 'Shelter', from: 26000, effort: 'Steady', color: '#ff8a3a'},
    {name: 'Hyper Gate', from: 28300, effort: 'Sprint', say: 'Sprint: through the gate', color: '#c77dff'}
  ];
  const EDGE = 7650, DROP_END = 8800, HOL0 = 13200, HOL1 = 16800, WORM0 = 22000, WORM1 = 26000, ARCH0 = 26150, ARCH1 = 28150, GATE = 28300, BOOM_S = 27000;
  const SECS = [
    {id: 'canyon', s0: 0, s1: EDGE, ter: 'canyon', sky: 'canyon', hw: s => lerp(11, 8.5, smooth(3800, 4200, s))},
    {id: 'drop', s0: EDGE, s1: DROP_END, ter: 'jungle', sky: 'drop', hw: () => 13},
    {id: 'river', s0: DROP_END, s1: HOL0, ter: 'jungle', sky: 'jungle', hw: () => 13},
    {id: 'hollow', s0: HOL0, s1: HOL1, ter: 'jungle', sky: 'hollow', hw: () => 12},
    {id: 'scrap', s0: HOL1, s1: WORM0, ter: 'scrap', sky: 'scrap', hw: () => 14},
    {id: 'dunes', s0: WORM0, s1: WORM1, ter: 'dune', sky: 'storm', hw: () => 16},
    {id: 'shelter', s0: WORM1, s1: GATE, ter: 'scrap', sky: 'dusk', hw: () => 13},
    {id: 'hyper', s0: GATE, s1: LAP, ter: 'none', sky: 'hyper', hw: () => 16}
  ];
  // the flight path's height (the ship rides this) and, under it, the floor (they differ only in the Drop and the warp)
  const HEIGHT = monotone([[0, 175], [1500, 172], [3000, 166], [3800, 168], [5500, 162], [7400, 160], [EDGE, 160], [7760, 167], [7950, 158], [8200, 112], [8450, 48], [8650, 10], [DROP_END, 0],
    [HOL1, 0], [18000, 6], [19500, 2], [21000, 9], [WORM0, 3], [24000, 8], [WORM1, 4], [GATE, 4], [28700, 10], [29300, 120], [29800, 175], [LAP, 175]]);
  const track = makeTrack(T, {pts: PTS, lap: LAP, height: HEIGHT, half: () => 12});
  const {L, N} = track;
  const wrap = track.wrap;
  const secAt = s => { s = wrap(s); for(const q of SECS) if(s < q.s1) return q; return SECS[0]; };
  const SECI = s => SECS.indexOf(secAt(s));
  // how much of each section you are in: blends over B metres at the joins, except the cliff and the warp, which are hard edges
  const B = 260, hard = (a, b) => (a.id === 'canyon' && b.id === 'drop') || a.ter === 'none' || b.ter === 'none';
  let swS = NaN, swV = null;
  function secW(s){
    s = wrap(s); if(s === swS) return swV; swS = s;   /* asked many times per row of ground: remember the last answer */ const i = SECI(s), q = SECS[i], prev = SECS[(i + SECS.length - 1) % SECS.length], next = SECS[(i + 1) % SECS.length], out = [[q, 1]];
    const d0 = s - q.s0, d1 = q.s1 - s;
    if(d0 < B && !hard(prev, q)){ const f = 0.5 + 0.5 * d0 / B; out[0][1] = f; out.push([prev, 1 - f]); }
    if(d1 < B && !hard(q, next)){ const g = 0.5 + 0.5 * d1 / B; out.forEach(o => { o[1] *= g; }); out.push([next, 1 - g]); }
    return (swV = out);
  }
  const terW = s => { const w = {canyon: 0, jungle: 0, scrap: 0, dune: 0, none: 0}; for(const [q, k] of secW(s)) w[q.ter] += k; return w; };
  let hwS = NaN, hwV = 0;
  const HW = s => { if(s === hwS) return hwV; hwS = s; let h = 0; for(const [q, k] of secW(s)) h += q.hw(wrap(s)) * k; return (hwV = h); };
  // the floor under the flight path
  const floorBase = s => { s = wrap(s); return s > EDGE && s < DROP_END ? 0 : HEIGHT(s); };
  const WATER = -0.3;
  const floorY = s => floorBase(s) + terW(s).jungle * WATER;
  // the racing line weaves from side to side (not in the air or the warp); everything on the floor is placed to just miss it
  const W = new Float32Array(N + 1);
  for(let i = 0; i <= N; i++){ const s = i * L / N, air = smooth(EDGE - 200, EDGE, s) * (1 - smooth(8500, DROP_END, s)) + smooth(GATE - 150, GATE, s);
    W[i] = 0.42 * HW(s) * Math.sin(s / 165 + Math.sin(s / 520) * 1.4) * smooth(0, 300, s) * (1 - smooth(L - 300, L, s)) * (1 - Math.min(1, air)); }
  const lineAt = s => { const f = wrap(s) * N / L, i = Math.min(N - 1, Math.floor(f)); return lerp(W[i], W[i + 1], f - i); };

  /* ---------- the scene, light and sky ---------- */
  const scene = new T.Scene();
  const fog = new T.Fog(0xe9b47c, 90, 1600); scene.fog = fog;
  const hemi = new T.HemisphereLight(0xcfe3ff, 0x5a3c28, 1.1); scene.add(hemi);
  const sun = new T.DirectionalLight(0xfff0d8, 2.2); scene.add(sun); scene.add(sun.target);
  const sky = new T.Mesh(new T.SphereGeometry(4500, 24, 16), new T.ShaderMaterial({side: T.BackSide, depthWrite: false, fog: false,
    uniforms: {uTop: {value: new T.Color()}, uHor: {value: new T.Color()}},
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform vec3 uTop; uniform vec3 uHor; varying vec3 vP; void main(){ float h = clamp(vP.y, 0.0, 1.0); gl_FragColor = vec4(mix(uHor, uTop, pow(h, 0.55)), 1.0); }'}));
  sky.renderOrder = -1; scene.add(sky);
  const moonTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d');
    const g = x.createRadialGradient(100, 96, 20, 128, 128, 126); g.addColorStop(0, '#f6f2ea'); g.addColorStop(0.7, '#cfc8c0'); g.addColorStop(1, '#a9a2a0'); x.fillStyle = g; x.beginPath(); x.arc(128, 128, 124, 0, TAU); x.fill();
    for(let i = 0; i < 26; i++){ const r = rr(4, 18), a = rr(0, TAU), d = rr(0, 100); x.fillStyle = 'rgba(120,110,110,' + rr(0.12, 0.3).toFixed(2) + ')'; x.beginPath(); x.arc(128 + Math.cos(a) * d, 128 + Math.sin(a) * d, r, 0, TAU); x.fill(); }
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t; })();
  const moons = [[0.55, 0.32, -0.77, 420, 0.75], [-0.3, 0.5, -0.81, 200, 0.6], [0.8, 0.18, 0.57, 300, 0.7]].map(([x, y, z, r, a]) => {
    const m = new T.Mesh(new T.PlaneGeometry(r, r), new T.MeshBasicMaterial({map: moonTex, transparent: true, opacity: a, depthWrite: false, fog: false})); m.userData.dir = V(x, y, z).normalize(); scene.add(m); return m; });
  // stars, for the warp
  const stars = (() => { const n = 1600, p = new Float32Array(n * 3); for(let i = 0; i < n; i++){ const v = V(rr(-1, 1), rr(-1, 1), rr(-1, 1)).normalize().multiplyScalar(3800); p[i * 3] = v.x; p[i * 3 + 1] = v.y; p[i * 3 + 2] = v.z; }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3)); const m = new T.Points(g, new T.PointsMaterial({color: 0xffffff, size: 2.2, sizeAttenuation: false, fog: false, transparent: true, opacity: 0}));
    m.frustumCulled = false; scene.add(m); return m; })();
  // a ring of far mountains that travels with you, a silhouette in the haze
  const ridge = (() => { const list = [], g = new T.Group(); for(let i = 0; i < 40; i++){ const a = i / 40 * TAU + rr(-0.05, 0.05), d = rr(2600, 3400); list.push([Math.cos(a) * d, Math.sin(a) * d, rr(260, 720), rr(300, 600)]); }
    const geo = new T.ConeGeometry(1, 1, 6, 1); geo.translate(0, 0.5, 0); const m = new T.InstancedMesh(geo, new T.MeshStandardMaterial({color: 0x8a7f86, flatShading: true, roughness: 1}), list.length);
    const D = new T.Object3D(); list.forEach((l, i) => { D.position.set(l[0], -60, l[1]); D.scale.set(l[3], l[2], l[3]); D.rotation.y = rr(0, TAU); D.updateMatrix(); m.setMatrixAt(i, D.matrix); }); m.frustumCulled = false; g.add(m); scene.add(g); return g; })();

  /* ---------- shared materials (Astra restyles these through ctx.mats) ---------- */
  const mats = {
    ground: new T.MeshStandardMaterial({vertexColors: true, flatShading: true, roughness: 0.95, metalness: 0}),
    rock: new T.MeshStandardMaterial({flatShading: true, roughness: 0.9, color: 0xffffff}),
    trunk: new T.MeshStandardMaterial({color: 0x5b4330, flatShading: true, roughness: 1}),
    crown: new T.MeshStandardMaterial({flatShading: true, roughness: 0.9, color: 0xffffff}),
    tank: null, rib: new T.MeshStandardMaterial({color: 0x5a3426, roughness: 0.8, metalness: 0.4}),
    junk: new T.MeshStandardMaterial({flatShading: true, roughness: 0.8, metalness: 0.3, color: 0xffffff}),
    arch: new T.MeshStandardMaterial({color: 0x2b2a33, roughness: 0.6, metalness: 0.6}), beam: new T.MeshStandardMaterial({color: 0x34313a, roughness: 0.7, metalness: 0.5}),
    lamp: new T.MeshBasicMaterial({color: 0xffa040}), edge: new T.MeshBasicMaterial({color: 0xffffff, fog: false}),
    stoneArch: new T.MeshStandardMaterial({color: 0xb4683a, flatShading: true, roughness: 0.95}),
    spire: new T.MeshStandardMaterial({color: 0xb5773f, flatShading: true, roughness: 0.95})
  };

  /* ---------- the streamed ground: 600 m strips, built ahead of you, dropped behind ---------- */
  const O = [-900, -500, -260, -150, -110, -80, -60, -46, -36, -29, -24, -20, -17, -14.5, -12.5, -10.8, -9.4, -8, -6, -4, -2, 0];
  for(let i = O.length - 2; i >= 0; i--) O.push(-O[i]);
  const COLS = O.length;
  function prof(s, o, w){
    const a = Math.abs(o), h = HW(s), n = fbm(s * 0.02 + (o > 0 ? 50 : 0), a * 0.05); let y = 0;
    if(w.canyon){ const cork = smooth(3800, 4200, s) * (1 - smooth(EDGE - 300, EDGE, s)), wallH = (46 + 22 * fbm(s * 0.004, o > 0 ? 3 : 7)) * (1 + cork * 0.35);
      y += w.canyon * (a < h ? 0.3 * n : a < h + 3.5 ? lerp(0.3, 14, (a - h) / 3.5) + n * 3 : a < 300 ? Math.min(wallH, 14 + (a - h - 3.5) * 2.4) + n * 6 : wallH + (a - 300) * 0.02); }
    if(w.jungle){ const valley = smooth(EDGE, EDGE + 150, s) * (1 - smooth(DROP_END, DROP_END + 600, s));   // the valley under the Drop: hills further out
      y += w.jungle * (a < h + 1 ? -1.4 : a < h + 7 ? lerp(-1.4, 2.6, (a - h - 1) / 6) + n : a < 300 ? 2.6 + (a - h - 7) * (0.05 + valley * 0.12) + n * (2.2 + valley * 10) : 16 + (a - 300) * (0.06 + valley * 0.05) + n * 30); }
    if(w.scrap) y += w.scrap * (a < h ? 0.2 * n : a < 300 ? (a - h) * 0.06 + 5 * fbm(s * 0.01, a * 0.03) * smooth(h, h + 30, a) : 14 + (a - 300) * 0.05 + n * 40);
    if(w.dune){ const dn = 7 * Math.sin(s * 0.012 + o * 0.03) * Math.sin(o * 0.021 + s * 0.004) + 6 * fbm(s * 0.006, a * 0.01);
      y += w.dune * (a < h ? 0.25 * n : a < 300 ? smooth(h, h + 25, a) * (4 + dn + (a - h) * 0.04) : 16 + (a - 300) * 0.04 + n * 30); }
    return y;
  }
  const CA = new T.Color(), CB = new T.Color(), CCo = new T.Color(), CJ = new T.Color(), CS = new T.Color(), CD = new T.Color();
  const hex = (c, v) => c.setHex(v);
  function colAt(s, o, y, w, out){
    const a = Math.abs(o), h = HW(s), n = fbm(s * 0.03 + 9, a * 0.09), G = LK('GROUND');
    out.setRGB(0, 0, 0);
    if(w.canyon){ const band = 0.5 + 0.5 * Math.sin(y * 0.42 + n * 3), g = G.canyon;
      hex(CCo, g.band1).lerp(hex(CA, g.band2), band).lerp(hex(CB, g.dark), n * 0.5); if(a < h) CCo.lerp(hex(CA, g.floor), 0.3).lerp(hex(CB, g.dark), smooth(0.45, 0.8, fbm(s * 0.045, o * 0.35)) * 0.55);
      out.r += CCo.r * w.canyon; out.g += CCo.g * w.canyon; out.b += CCo.b * w.canyon; }
    if(w.jungle){ const g = G.jungle; hex(CJ, g.mud); if(a > h + 1) CJ.lerp(hex(CA, g.bank), smooth(h + 1, h + 4, a)).lerp(hex(CB, g.moss), smooth(h + 4, h + 10, a) * (0.6 + n * 0.5));
      out.r += CJ.r * w.jungle; out.g += CJ.g * w.jungle; out.b += CJ.b * w.jungle; }
    if(w.scrap){ const g = G.scrap; hex(CS, g.sand).lerp(hex(CA, g.scar), smooth(0.5, 0.8, n)); if(a < h) CS.lerp(hex(CA, g.floor), 0.45).lerp(hex(CB, g.scar), smooth(0.5, 0.8, fbm(s * 0.05, o * 0.3)) * 0.6);
      out.r += CS.r * w.scrap; out.g += CS.g * w.scrap; out.b += CS.b * w.scrap; }
    if(w.dune){ const g = G.dune; hex(CD, g.sand).lerp(hex(CA, g.ripple), (0.5 + 0.5 * Math.sin(s * 0.09 + o * 0.4 + n * 4)) * 0.35); if(a < h) CD.lerp(hex(CA, g.floor), 0.5);
      out.r += CD.r * w.dune; out.g += CD.g * w.dune; out.b += CD.b * w.dune; }
    return out;
  }
  const STEP = 5, CH = 600, NCH = Math.ceil(L / CH);
  const SHARED = new Set();   // geometries the strips share, never disposed with one
  const shared = g => { SHARED.add(g); return g; };
  const G_ROCK = shared(new T.IcosahedronGeometry(1, 1)), G_BOX = shared(new T.BoxGeometry(1, 1, 1)), G_CROWN = shared(new T.IcosahedronGeometry(1, 1));
  const G_TRUNK = shared((() => { const g = new T.CylinderGeometry(0.55, 1, 1, 6); g.translate(0, 0.5, 0); return g; })());
  const G_TANK = shared(new T.CylinderGeometry(1, 1, 1, 22)), G_RIB = shared(new T.TorusGeometry(1, 0.06, 5, 16, Math.PI * 1.15)), G_SPIRE = shared((() => { const g = new T.CylinderGeometry(0.55, 1, 1, 7); g.translate(0, 0.5, 0); return g; })());
  const D = new T.Object3D();
  function inst(geo, mat, list, g, colors){
    if(!list.length) return null;
    const m = new T.InstancedMesh(geo, mat, list.length);
    list.forEach((it, i) => { D.position.set(it.x, it.y, it.z); D.rotation.set(it.rx || 0, it.ry || 0, it.rz || 0, it.order || 'YXZ'); D.scale.set(it.sx, it.sy, it.sz); D.updateMatrix(); m.setMatrixAt(i, D.matrix); if(colors) m.setColorAt(i, it.c); });
    if(colors && m.instanceColor) m.instanceColor.needsUpdate = true; m.frustumCulled = false; g.add(m); return m;
  }
  const at = (s, o, up) => { const p = track.at(s, {}); return {x: p.x + p.rx * o, y: p.y + (up || 0), z: p.z + p.rz * o, yaw: track.yawOf(p.tx, p.tz), p}; };
  const groundAt = (s, o) => floorBase(s) + prof(wrap(s), o, terW(s));
  // obstacles on the floor: each just misses the racing line, on the far side from where you will be
  const OBST = [];
  for(let s = 420; s < L - 250; s += rr(150, 230)){
    const q = secAt(s); if(q.id === 'hyper' || (s > EDGE - 250 && s < DROP_END + 150) || (s > ARCH0 && s < ARCH1)) continue;
    const w = lineAt(s), h = HW(s), side = w > 0.4 ? -1 : w < -0.4 ? 1 : (rnd() < 0.5 ? -1 : 1), r = q.ter === 'jungle' ? rr(1.1, 1.8) : rr(1.2, 2.2);
    const lat = clamp(w + side * (r + rr(1.6, 3.2)), -h + r * 0.5, h - r * 0.5); if(Math.abs(lat - w) - r < 0.8) continue;
    OBST.push({s, lat, r, kind: q.id === 'hollow' ? 'shroom' : q.ter, seen: false});
  }
  // one strip: its ground, its water, its props
  function buildChunk(k){
    const s0 = k * CH, s1 = Math.min(L, s0 + CH), g = new T.Group(), R0 = mkRnd(k + 101), r = (a, b) => a + R0() * (b - a), c = new T.Color();
    // rows of ground (none in the warp); the cliff gets an extra row at its foot so its face is rock
    const rows = []; for(let s = s0; s <= s1 + 0.01; s += STEP){ const ss = Math.min(s, L - 0.001); if(secAt(ss).ter === 'none'){ rows.push(null); continue; } rows.push({s: ss}); if(ss < EDGE && ss + STEP > EDGE) rows.push({s: EDGE - 0.05, foot: true}); }
    const pos = [], col = [], idx = [], q = {}; let vi = 0, prevBase = -1;
    for(const row of rows){
      if(!row){ prevBase = -1; continue; }
      const s = row.s; track.at(s, q); const w = row.foot ? {canyon: 1, jungle: 0, scrap: 0, dune: 0} : terW(s), base = row.foot ? 0 : floorBase(s);
      const myBase = vi;
      for(let ci = 0; ci < COLS; ci++){ const o = O[ci], y = base + prof(s, o, w); pos.push(q.x + q.rx * o, y, q.z + q.rz * o); colAt(s, o, row.foot ? 60 + y * 0.3 : y - base, w, c); if(row.foot) c.multiplyScalar(0.7); col.push(c.r, c.g, c.b); vi++; }
      if(prevBase >= 0) for(let ci = 0; ci < COLS - 1; ci++){ const a = prevBase + ci, b = myBase + ci; idx.push(a, a + 1, b, a + 1, b + 1, b); }   /* wound so the faces look up */
      prevBase = myBase;
    }
    if(idx.length){ const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new T.Float32BufferAttribute(col, 3)); geo.setIndex(idx); geo.computeVertexNormals();
      const m = new T.Mesh(geo, mats.ground); m.frustumCulled = false; g.add(m); }
    // the river's surface, where there is jungle
    { const wp = [], wu = [], wi = []; let n = 0;
      for(let s = Math.max(s0, EDGE + 10); s <= Math.min(s1, HOL1 + 300); s += 4){ if(terW(s).jungle < 0.05) continue; track.at(s, q); const y = floorBase(s) + WATER;
        wp.push(q.x - q.rx * 22, y, q.z - q.rz * 22, q.x + q.rx * 22, y, q.z + q.rz * 22); wu.push(0, s / 40, 1, s / 40); if(n) wi.push(n * 2 - 2, n * 2 - 1, n * 2, n * 2 - 1, n * 2 + 1, n * 2); n++; }
      if(n > 1){ const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(wp, 3)); geo.setAttribute('uv', new T.Float32BufferAttribute(wu, 2)); geo.setIndex(wi); geo.computeVertexNormals(); const m = new T.Mesh(geo, mats.water); m.frustumCulled = false; g.add(m); } }
    // props
    const rocks = [], trunks = [], crowns = [], tanks = [], ribs = [], junk = [], lamps = [], edges = [], spires = [];
    const FXc = LK('FX');
    for(let s = s0; s < s1; s += 3){
      const w = terW(s), sec = secAt(s), inAir = s > EDGE - 5 && s < 8700;
      if(sec.id === 'hyper') continue;
      // canyon: boulders on the walls, pebbles on the floor
      if(w.canyon > 0.5 && R0() < 0.33) for(const sd of [-1, 1]){ if(R0() < 0.65) continue; const o = sd * (HW(s) + r(1.5, 8)), a = at(s, o), sc = r(1, 4.5); rocks.push({x: a.x, y: groundAt(s, o) + sc * 0.3, z: a.z, sx: sc * r(0.8, 1.4), sy: sc * r(0.6, 1.1), sz: sc * r(0.8, 1.4), ry: r(0, TAU), rx: r(-0.4, 0.4), c: c.setHSL(r(0.04, 0.07), r(0.45, 0.6), r(0.32, 0.5)).clone()}); }
      if((w.canyon + w.scrap + w.dune) > 0.5 && !inAir && R0() < 0.33){ const o = r(-HW(s) + 0.5, HW(s) - 0.5); if(Math.abs(o - lineAt(s)) > 1.6){ const a = at(s, o), sc = r(0.12, 0.35); rocks.push({x: a.x, y: groundAt(s, o) + sc * 0.2, z: a.z, sx: sc * 1.4, sy: sc * 0.6, sz: sc, ry: r(0, TAU), c: c.setHSL(0.05, 0.4, r(0.18, 0.3)).clone()}); } }
      // jungle: trees, some leaning out over the river (none inside the hollow log, none on the cliff)
      if(w.jungle > 0.4 && R0() < 0.55 && s > EDGE + 40) for(const sd of [-1, 1]){ if(R0() < 0.3) continue;
        const inLog = s > HOL0 - 30 && s < HOL1 + 30, valley = s < DROP_END + 400, lean = !inLog && R0() < 0.28, o = sd * (lean ? HW(s) + r(2, 4) : HW(s) + (inLog ? r(24, 90) : r(5, valley ? 260 : 70))), a = at(s, o), base = groundAt(s, o) - 0.5, ht = lean ? r(16, 24) : r(8, valley ? 26 : 20), tilt = lean ? sd * r(0.35, 0.6) : r(-0.1, 0.1);
        trunks.push({x: a.x, y: base, z: a.z, sx: r(0.5, 0.9), sy: ht, sz: r(0.5, 0.9), ry: a.yaw, rz: tilt, order: 'YZX'});
        const tx = a.x + a.p.rx * (-Math.sin(tilt) * ht), tz = a.z + a.p.rz * (-Math.sin(tilt) * ht), ty = base + Math.cos(tilt) * ht;
        for(let j = 0; j < (lean ? 3 : 2); j++){ const sc = r(3, lean ? 7 : 6); crowns.push({x: tx + r(-2, 2), y: ty + r(-1.5, 2), z: tz + r(-2, 2), sx: sc * r(1, 1.5), sy: sc * r(0.55, 0.8), sz: sc * r(1, 1.5), ry: r(0, TAU), c: c.setHSL(r(0.22, 0.33), r(0.45, 0.65), r(0.2, 0.36)).clone()}); } }
      // scrapyard: giant tanks half in the sand, ribs of wrecks (kept clear of the Shelter's arches)
      if(w.scrap > 0.4 && R0() < 0.07 && !(s > ARCH0 - 40 && s < ARCH1 + 40)){
        const sd = R0() < 0.5 ? -1 : 1, near = R0() < 0.35, gap = near ? r(9, 18) : r(20, 120);
        const rad = near ? r(6, 10) : r(5, 14), len = r(18, 44);
        // The cylinder lies on its side. Keep both ends clear at every yaw.
        const o = sd * (HW(s) + Math.max(gap, Math.hypot(rad, len / 2) + 2)), a = at(s, o);
        tanks.push({x: a.x, y: groundAt(s, o) + rad * 0.35, z: a.z, sx: rad, sy: len, sz: rad, rz: Math.PI / 2 + r(-0.15, 0.15), ry: a.yaw + r(-1.2, 1.2), order: 'YZX'}); }
      if(w.scrap > 0.4 && R0() < 0.09){ const sd = R0() < 0.5 ? -1 : 1, o = sd * (HW(s) + r(8, 90)), a = at(s, o), rad = r(5, 12); ribs.push({x: a.x, y: groundAt(s, o) - rad * 0.15, z: a.z, sx: rad, sy: rad * r(1, 1.5), sz: rad, ry: a.yaw + r(-0.6, 0.6), rz: r(-0.25, 0.25)}); }
      // dunes: sandstone spires, and the bleached ribs of something enormous (a hint)
      if(w.dune > 0.4 && R0() < 0.05){ const sd = R0() < 0.5 ? -1 : 1, o = sd * (HW(s) + r(20, 220)), a = at(s, o), ht = r(25, 90), rad = r(4, 12); spires.push({x: a.x, y: groundAt(s, o) - 2, z: a.z, sx: rad, sy: ht, sz: rad * r(0.8, 1.2), ry: r(0, TAU), rz: r(-0.08, 0.08), order: 'YZX'}); }
      if(w.dune > 0.4 && R0() < 0.02){ const sd = R0() < 0.5 ? -1 : 1, o = sd * (HW(s) + r(14, 60)), a = at(s, o), rad = r(10, 18); for(let j = 0; j < 6; j++){ const b = at(s + j * 5, o); ribs.push({x: b.x, y: groundAt(s, o) - rad * 0.3, z: b.z, sx: rad * (1 - j * 0.08), sy: rad * 1.3 * (1 - j * 0.08), sz: rad, ry: a.yaw, rz: 0}); } }
      // lights along both edges of the floor every 18 m; the faster you go, the more they streak
      if(!inAir && Math.floor(s / 18) !== Math.floor((s - 3) / 18)){ const zt = w.jungle > 0.5 ? 'jungle' : w.dune > 0.5 ? 'dune' : w.scrap > 0.5 ? 'scrap' : 'canyon';
        for(const sd of [-1, 1]){ const o = sd * (HW(s) + 0.4), a = at(s, o); edges.push({x: a.x, y: (zt === 'jungle' ? floorY(s) : groundAt(s, o)) + 0.25, z: a.z, sx: 0.28, sy: 0.12, sz: 2.4, ry: a.yaw, c: c.set(FXc.edge[zt]).clone()}); } }
    }
    // obstacles in this strip
    for(const ob of OBST){ if(ob.s < s0 || ob.s >= s1) continue; const a = at(ob.s, ob.lat);
      if(ob.kind === 'canyon' || ob.kind === 'dune') rocks.push({x: a.x, y: groundAt(ob.s, ob.lat) + ob.r * 1.1, z: a.z, sx: ob.r, sy: ob.r * r(1.6, 2.6), sz: ob.r, ry: r(0, TAU), c: c.setHSL(ob.kind === 'dune' ? 0.08 : 0.05, 0.5, 0.38).clone()});
      else if(ob.kind === 'jungle'){ rocks.push({x: a.x, y: floorY(ob.s) - 0.2, z: a.z, sx: ob.r * 1.3, sy: ob.r * 0.9, sz: ob.r * 1.2, ry: r(0, TAU), c: c.setHSL(0.08, 0.12, r(0.25, 0.38)).clone()});
        for(const kk of [-1, 1]) lamps.push({x: a.x + a.p.tx * kk * 0.6, y: floorY(ob.s) + ob.r * 0.7, z: a.z + a.p.tz * kk * 0.6, sx: 0.35, sy: 0.2, sz: 1.2, ry: a.yaw}); }
      else if(ob.kind === 'scrap') junk.push({x: a.x, y: groundAt(ob.s, ob.lat) + ob.r * 0.5, z: a.z, sx: ob.r * 1.6, sy: ob.r, sz: ob.r * 1.1, ry: r(0, TAU), rx: r(-0.3, 0.3), c: c.setHSL(r(0.02, 0.07), 0.55, r(0.3, 0.45)).clone()}); }
    inst(G_ROCK, mats.rock, rocks, g, true); inst(G_TRUNK, mats.trunk, trunks, g); inst(G_CROWN, mats.crown, crowns, g, true); inst(G_TANK, mats.tank, tanks, g); inst(G_RIB, mats.rib, ribs, g);
    inst(G_BOX, mats.junk, junk, g, true); inst(G_BOX, mats.lamp, lamps, g); inst(G_BOX, mats.edge, edges, g, true); inst(G_SPIRE, mats.spire, spires, g);
    scene.add(g); return g;
  }
  const chunks = new Map();
  function dropChunk(k){ const g = chunks.get(k); if(!g) return; scene.remove(g); g.traverse(o => { if(o.isInstancedMesh) o.dispose(); else if(o.isMesh && !SHARED.has(o.geometry)) o.geometry.dispose(); }); chunks.delete(k); }
  // the strips you need: one behind, five or six ahead (more over the Drop, where you can see a long way)
  function wanted(s){ const ahead = s > EDGE - 1200 && s < DROP_END ? 3800 : 2700, a = Math.floor((s - 500) / CH), b = Math.floor((s + ahead) / CH), out = []; for(let k = a; k <= b; k++) out.push(((k % NCH) + NCH) % NCH); return out; }
  function stream(s, all){
    const want = wanted(s); if(split){ const o = PL[1 - P.i]; for(const k of wanted(o.laps.st.s)) if(!want.includes(k)) want.push(k); }   // a race: ground for both riders
    const set = new Set(want);
    for(const k of [...chunks.keys()]) if(!set.has(k)) dropChunk(k);
    let built = 0; for(const k of want){ if(chunks.has(k)) continue; if(!all && built) break; try{ chunks.set(k, buildChunk(k)); }catch(e){ log('Strip ' + k + ' failed: ' + e.message + ' · ' + String(e.stack || '').split('\n')[1]); chunks.set(k, new T.Group()); } built++; }
  }
  const rebuildAll = () => { for(const k of [...chunks.keys()]) dropChunk(k); };

  /* ---------- the river surface, the tanks' rust ---------- */
  const waterTex = (() => { const c = document.createElement('canvas'); c.width = 64; c.height = 512; const x = c.getContext('2d'); x.fillStyle = '#3f8f96'; x.fillRect(0, 0, 64, 512);
    for(let i = 0; i < 90; i++){ x.fillStyle = 'rgba(220,255,250,' + rr(0.05, 0.3).toFixed(2) + ')'; x.fillRect(rr(0, 64), rr(0, 512), rr(1, 3), rr(20, 90)); }
    const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.colorSpace = T.SRGBColorSpace; return t; })();
  mats.water = new T.MeshStandardMaterial({map: waterTex, color: 0x1f6670, roughness: 0.35, metalness: 0, transparent: true, opacity: 0.95});
  const rustTex = (() => { const c = document.createElement('canvas'); c.width = 512; c.height = 128; const x = c.getContext('2d');
    const cols = ['#8e3f22', '#b45a2c', '#6b2e1c', '#c9763c', '#e6d2b0', '#a8452a']; let px = 0; while(px < 512){ const w = rr(10, 60); x.fillStyle = pick(cols); x.fillRect(px, 0, w, 128); px += w; }
    for(let i = 0; i < 400; i++){ x.fillStyle = 'rgba(40,20,10,' + rr(0.05, 0.25).toFixed(2) + ')'; x.fillRect(rr(0, 512), rr(0, 128), rr(2, 14), rr(2, 30)); }
    const t = new T.CanvasTexture(c); t.wrapS = T.RepeatWrapping; t.colorSpace = T.SRGBColorSpace; return t; })();
  mats.tank = new T.MeshStandardMaterial({map: rustTex, roughness: 0.85, metalness: 0.25});

  /* ---------- set pieces, built once ---------- */
  const sets = {};
  // canyon: natural arches overhead
  { const g = new T.Group(); scene.add(g); sets.arches = g; const geo = new T.TorusGeometry(1, 0.22, 7, 18, Math.PI);
    [600, 1800, 2900, 4700, 6400].forEach(s => { const a = at(s, 0), h = HW(s) + 9, m = new T.Mesh(geo, mats.stoneArch); m.position.set(a.x, floorBase(s) - 2, a.z); m.rotation.set(0, a.yaw, 0); m.scale.set(h, h * rr(1.5, 2.1), h * 0.9); g.add(m); }); }
  // THE DROP: waterfalls pouring off the cliff either side of the canyon mouth, mist below, a rainbow out over the valley
  mats.falls = new T.ShaderMaterial({transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: {uT: {value: 0}},
    vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float uT; varying vec2 vU; float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      void main(){ float x = vU.x, y = vU.y; float col = floor(x * 40.0); float streak = h(vec2(col, 1.0)); float v = fract(y * (2.0 + streak * 3.0) + uT * (0.8 + streak));
        float a = (0.55 + 0.45 * smoothstep(0.2, 0.0, abs(v - 0.5))) * smoothstep(0.0, 0.12, x) * smoothstep(1.0, 0.88, x) * (0.75 + 0.25 * smoothstep(0.0, 0.1, y));
        gl_FragColor = vec4(mix(vec3(0.75, 0.88, 0.95), vec3(1.0), v), a * 0.85); }`});
  { const g = new T.Group(); scene.add(g); sets.falls = g;
    for(const [o, w] of [[-40, 28], [42, 30], [-95, 50], [100, 44], [-170, 36], [178, 40]]){ const top = groundAt(EDGE - 6, o), bot = groundAt(EDGE + 30, o) - 2, a = at(EDGE + 1, o), geo = new T.PlaneGeometry(w, top - bot, 1, 8);
      const m = new T.Mesh(geo, mats.falls); m.position.set(a.x, (top + bot) / 2, a.z); m.rotation.y = a.yaw; m.renderOrder = 3; g.add(m); m.userData = {o, bot}; } }
  mats.rainbow = new T.ShaderMaterial({transparent: true, depthWrite: false, side: T.DoubleSide, fog: false,
    vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'varying vec2 vU; vec3 hue(float h){ return clamp(abs(mod(h * 6.0 + vec3(0.0, 4.0, 2.0), 6.0) - 3.0) - 1.0, 0.0, 1.0); } void main(){ float t = vU.y; gl_FragColor = vec4(hue(0.8 - t * 0.8), 0.32 * sin(t * 3.14159)); }'});
  { const a = at(8350, 0), m = new T.Mesh(new T.RingGeometry(150, 175, 64, 1, 0, Math.PI), mats.rainbow);
    const uv = m.geometry.attributes.uv, p = m.geometry.attributes.position; for(let i = 0; i < uv.count; i++){ const r = Math.hypot(p.getX(i), p.getY(i)); uv.setY(i, (r - 150) / 25); }
    m.position.set(a.x, -20, a.z); m.rotation.y = a.yaw; m.renderOrder = 2; scene.add(m); sets.rainbow = m; }
  // GLOWSHROOM HOLLOW: a giant hollow log the river runs through; glowing mushrooms all over its insides
  const barkTex = (() => { const c = document.createElement('canvas'); c.width = 256; c.height = 512; const x = c.getContext('2d'); x.fillStyle = '#3a2a1e'; x.fillRect(0, 0, 256, 512);
    for(let i = 0; i < 120; i++){ x.strokeStyle = 'rgba(' + (rnd() < 0.5 ? '20,12,8' : '90,66,44') + ',' + rr(0.2, 0.6).toFixed(2) + ')'; x.lineWidth = rr(2, 8); x.beginPath(); const px = rr(0, 256); x.moveTo(px, 0); for(let y = 0; y <= 512; y += 32) x.lineTo(px + Math.sin(y * 0.02 + i) * 8, y); x.stroke(); }
    const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.colorSpace = T.SRGBColorSpace; return t; })();
  mats.bark = new T.MeshStandardMaterial({map: barkTex, color: 0xbfa58a, roughness: 0.95, side: T.DoubleSide, emissive: 0x4a3a2c, emissiveMap: barkTex, emissiveIntensity: 1.4});
  mats.barkOut = new T.MeshStandardMaterial({map: barkTex, color: 0x9a8268, roughness: 0.95});
  mats.shroom = new T.MeshBasicMaterial({color: 0xffffff});
  mats.stem = new T.MeshStandardMaterial({color: 0xd8e8e0, emissive: 0x1a3a38, roughness: 0.7});
  const TUBE_R = 15, tubeY = s => floorBase(s) + 6;
  function tube(s0, s1, rad, step, mat){
    const ring = 26, pos = [], uv = [], idx = [], q = {}; let n = 0;
    for(let s = s0; s <= s1 + 0.01; s += step){ track.at(s, q); const cy = tubeY(s);
      for(let i = 0; i <= ring; i++){ const a = i / ring * TAU, rx = Math.cos(a) * rad, ry = Math.sin(a) * rad * 0.9; pos.push(q.x + q.rx * rx, cy + ry, q.z + q.rz * rx); uv.push(i / ring * 4, s / 30); }
      if(n){ const A = (n - 1) * (ring + 1), Bq = n * (ring + 1); for(let i = 0; i < ring; i++) idx.push(A + i, Bq + i, A + i + 1, A + i + 1, Bq + i, Bq + i + 1); } n++; }
    const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals();
    const m = new T.Mesh(geo, mat); m.frustumCulled = false; return m;
  }
  const capGeo = new T.SphereGeometry(1, 12, 6, 0, TAU, 0, Math.PI / 2), stemGeo = (() => { const g = new T.CylinderGeometry(1, 1.3, 1, 6); g.translate(0, -0.5, 0); return g; })();
  { const g = new T.Group(); scene.add(g); sets.tube = g;
    g.add(tube(HOL0, HOL1, TUBE_R, 6, mats.bark)); g.add(tube(HOL0, HOL1, TUBE_R + 1.6, 12, mats.barkOut));
    for(const s of [HOL0, HOL1]){ const a = at(s, 0), rim = new T.Mesh(new T.TorusGeometry(TUBE_R + 0.8, 1.2, 8, 30), mats.barkOut); rim.position.set(a.x, tubeY(s), a.z); rim.rotation.y = a.yaw; rim.scale.y = 0.9; g.add(rim); }
    const caps = [], stems = [], c = new T.Color(), cols = [0x3ff0d0, 0xff4fd8, 0x9dff5a, 0x5fa8ff];
    for(let s = HOL0 + 20; s < HOL1 - 20; s += 2.2){ const q = track.at(s, {}), cy = tubeY(s), ang = rnd() < 0.6 ? rr(Math.PI * 1.15, Math.PI * 1.85) : rr(0.15, Math.PI - 0.15);   // mostly low on the walls, some on the ceiling
      const rx = Math.cos(ang) * (TUBE_R - 0.3), ry = Math.sin(ang) * (TUBE_R - 0.3) * 0.9; if(cy + ry < floorBase(s) + 0.5) continue;   // not under the river
      const sc = rr(0.4, 2.6), x = q.x + q.rx * rx, z = q.z + q.rz * rx, y = cy + ry, yaw = track.yawOf(q.tx, q.tz), tilt = ang - Math.PI / 2;   // the stem points in towards the middle of the log
      stems.push({x, y, z, sx: sc * 0.25, sy: sc * 1.2, sz: sc * 0.25, ry: yaw, rz: tilt + Math.PI, order: 'YZX'});
      const ix = x - q.rx * Math.cos(ang) * sc * 1.1, iz = z - q.rz * Math.cos(ang) * sc * 1.1, iy = y - Math.sin(ang) * sc * 1.1 * 0.9;
      caps.push({x: ix, y: iy, z: iz, sx: sc, sy: sc * 0.5, sz: sc, ry: yaw, rz: tilt + Math.PI, order: 'YZX', c: c.set(pick(cols)).multiplyScalar(rr(0.7, 1.2)).clone()}); }
    inst(stemGeo, mats.stem, stems, g); inst(capGeo, mats.shroom, caps, g, true);
    // the obstacle mushrooms on the floor are big ones
    const big = [], bigStem = [];
    for(const ob of OBST) if(ob.kind === 'shroom'){ const a = at(ob.s, ob.lat), y = floorY(ob.s); bigStem.push({x: a.x, y: y + ob.r * 1.4, z: a.z, sx: ob.r * 0.35, sy: ob.r * 1.6, sz: ob.r * 0.35, ry: 0}); big.push({x: a.x, y: y + ob.r * 1.4, z: a.z, sx: ob.r * 1.3, sy: ob.r * 0.7, sz: ob.r * 1.3, ry: 0, c: c.set(pick(cols)).clone()}); }
    inst(stemGeo, mats.stem, bigStem, g); inst(capGeo, mats.shroom, big, g, true);
  }
  // the Shelter: arches every 26 m, a lamp under each
  { const g = new T.Group(); scene.add(g); sets.shelter = g; const arches = [], beams = [], lamps = [];
    for(let s = ARCH0; s <= ARCH1; s += 26){ const a = at(s, 0), h = HW(s) + 3, y = floorBase(s) - 1;
      arches.push({x: a.x, y, z: a.z, sx: h, sy: h * 0.85, sz: h, ry: a.yaw}); beams.push({x: a.x, y: y + h * 0.85 + 0.6, z: a.z, sx: 1.2, sy: 1, sz: 26, ry: a.yaw});
      for(const k of [-0.75, 0, 0.75]){ const p = at(s, k * h * 0.8); lamps.push({x: p.x, y: y + Math.sqrt(Math.max(0, 1 - k * k * 0.64)) * h * 0.85 - 0.4, z: p.z, sx: 0.6, sy: 0.25, sz: 2.6, ry: a.yaw}); } }
    inst(new T.TorusGeometry(1, 0.07, 6, 22, Math.PI), mats.arch, arches, g); inst(G_BOX, mats.beam, beams, g); inst(G_BOX, mats.lamp, lamps, g); }
  // the HYPER GATE: a giant ring with a swirling membrane, and beyond it the warp tunnel back to the start
  mats.gate = new T.MeshStandardMaterial({color: 0x2a2440, metalness: 0.8, roughness: 0.3, emissive: 0x5a2aff, emissiveIntensity: 0.6});
  mats.membrane = new T.ShaderMaterial({transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, fog: false, uniforms: {uT: {value: 0}, uA: {value: 0.8}},
    vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float uT; uniform float uA; varying vec2 vU;
      void main(){ vec2 p = vU - 0.5; float r = length(p) * 2.0, a = atan(p.y, p.x); float sw = sin(a * 6.0 + r * 14.0 - uT * 5.0) * 0.5 + 0.5;
        vec3 c = mix(vec3(0.35, 0.15, 1.0), vec3(0.2, 0.9, 1.0), sw) + vec3(1.0, 0.6, 1.0) * smoothstep(0.25, 0.0, r);
        gl_FragColor = vec4(c, uA * (0.35 + 0.5 * sw) * smoothstep(1.0, 0.85, r)); }`});
  { const g = new T.Group(); scene.add(g); sets.gate = g; const a = at(GATE, 0), y = floorBase(GATE) + 22;
    const ring = new T.Mesh(new T.TorusGeometry(30, 2.6, 14, 64), mats.gate); ring.position.set(a.x, y, a.z); ring.rotation.y = a.yaw; g.add(ring);
    const mem = new T.Mesh(new T.CircleGeometry(29, 48), mats.membrane); mem.position.copy(ring.position); mem.rotation.y = a.yaw; g.add(mem); g.userData.mem = mem;
    for(const sd of [-1, 1]){ const p = at(GATE, sd * 32), py = new T.Mesh(new T.CylinderGeometry(2.5, 4, 26, 8), mats.gate); py.position.set(p.x, floorBase(GATE) + 11, p.z); g.add(py); }
    const halo = new T.PointLight(0x9a6aff, 400, 260, 1.6); halo.position.copy(ring.position); g.add(halo); }
  mats.warp = new T.ShaderMaterial({transparent: true, depthWrite: false, side: T.BackSide, blending: T.AdditiveBlending, fog: false, uniforms: {uT: {value: 0}, uA: {value: 0}, uS: {value: 0}},
    vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float uT; uniform float uA; uniform float uS; varying vec2 vU; float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      vec3 hue(float x){ return clamp(abs(mod(x * 6.0 + vec3(0.0, 4.0, 2.0), 6.0) - 3.0) - 1.0, 0.0, 1.0); }
      void main(){ float lane = floor(vU.x * 24.0); float k = h(vec2(lane, 3.0)); float v = fract(vU.y * (0.3 + k * 0.6) - uS * (0.6 + k));
        float streak = smoothstep(0.0, 0.08, v) * smoothstep(0.5, 0.1, v); vec3 c = hue(fract(vU.y * 0.02 + uT * 0.1 + k * 0.3)) * (0.4 + streak * 1.6);
        gl_FragColor = vec4(c, uA * (0.25 + streak * 0.75)); }`});
  { const m = tube(GATE + 10, LAP - 5, 26, 8, mats.warp); m.renderOrder = 6; m.geometry.translate(0, -5, 0); scene.add(m); sets.warp = m; }
  mats.planet = new T.MeshStandardMaterial({color: 0xb88cff, emissive: 0x2a1050, roughness: 0.7});
  { const g = new T.Group(), a = at(29150, 900); const p = new T.Mesh(new T.SphereGeometry(380, 48, 24), mats.planet); g.add(p);
    const ring = new T.Mesh(new T.RingGeometry(520, 820, 96), new T.MeshBasicMaterial({color: 0xffd6a8, transparent: true, opacity: 0.45, side: T.DoubleSide, fog: false})); ring.rotation.x = Math.PI / 2.3; g.add(ring);
    g.position.set(a.x, 260, a.z); scene.add(g); sets.planet = g; }

  /* ---------- the ship: a pod with two long engines and three boosters; you ride on top, in an open cockpit ---------- */
  const graffiti = pal => { const c = document.createElement('canvas'); c.width = 512; c.height = 256; const x = c.getContext('2d'); x.fillStyle = pal[0]; x.fillRect(0, 0, 512, 256);
    for(let i = 0; i < 40; i++){ x.fillStyle = pick(pal.slice(1)); x.save(); x.translate(rr(0, 512), rr(0, 256)); x.rotate(rr(-0.6, 0.6)); const k = rnd();
      if(k < 0.35) x.fillRect(-rr(20, 90), -rr(3, 10), rr(40, 180), rr(6, 20)); else if(k < 0.6){ x.beginPath(); x.arc(0, 0, rr(6, 26), 0, TAU); x.fill(); }
      else { x.lineWidth = rr(4, 9); x.strokeStyle = x.fillStyle; x.beginPath(); for(let j = 0; j < 7; j++) x.lineTo(j * 16, j % 2 ? 14 : -14); x.stroke(); }
      x.restore(); }
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.wrapS = T.RepeatWrapping; return t; };
  let paint = {bike: graffiti(DEF.SHIP.bike), row: graffiti(DEF.SHIP.row)};
  mats.hull = new T.MeshStandardMaterial({map: paint.row, roughness: 0.45, metalness: 0.35}); mats.engine = new T.MeshStandardMaterial({map: paint.row, roughness: 0.45, metalness: 0.35});
  mats.dark = new T.MeshStandardMaterial({color: 0x1a1d26, roughness: 0.5, metalness: 0.6}); mats.chrome = new T.MeshStandardMaterial({color: 0xc8d0dc, roughness: 0.25, metalness: 0.9});
  const RIM = 0.62;
  /* Two ships fly the lap: yours, and the one you race (the AI's, or the other rider's when both machines are in use). Each is a "rig":
     the ship, its flames, its light, its shadow, its paint. */
  function podInto(hull, mHull, mEngine){ const prof = []; for(let i = 0; i <= 16; i++){ const u = i / 16; prof.push(new T.Vector2(Math.max(0.02, Math.sin(Math.PI * Math.pow(u, 0.75)) * 1.05), (u - 0.5) * 5.6)); }
    const pod = new T.Mesh(new T.LatheGeometry(prof, 18), mHull); pod.rotation.x = -Math.PI / 2; pod.scale.set(1.1, 1, 0.62); pod.position.set(0, 0.02, 0.2); hull.add(pod);
    const rim = new T.Mesh(new T.TorusGeometry(1, 0.09, 8, 28), mats.dark); rim.rotation.x = Math.PI / 2; rim.scale.set(0.72, 1.45, 1); rim.position.set(0, RIM - 0.02, 0.35); hull.add(rim);
    const hole = new T.Mesh(new T.CircleGeometry(1, 28), new T.MeshStandardMaterial({color: 0x07080c, roughness: 1})); hole.rotation.x = -Math.PI / 2; hole.scale.set(0.7, 1.42, 1); hole.position.set(0, RIM - 0.06, 0.35); hull.add(hole);
    mats.screen = mats.screen || new T.MeshStandardMaterial({color: 0x9fe8ff, transparent: true, opacity: 0.28, roughness: 0.05, metalness: 0.2, side: T.DoubleSide});
    const scr = new T.Mesh(new T.SphereGeometry(1, 20, 10, 0, TAU, 0, Math.PI / 2), mats.screen); scr.scale.set(0.75, 0.42, 0.5); scr.position.set(0, RIM - 0.05, -1.05); hull.add(scr);
    const noz = new T.Mesh(new T.CylinderGeometry(0.36, 0.5, 0.7, 18, 1, true), mats.chrome); noz.rotation.x = Math.PI / 2; noz.position.set(0, 0.02, 3.1); hull.add(noz);
    for(const sd of [-1, 1]){
      const eng = new T.Group(); eng.position.set(sd * 2.25, 0.25, -0.2); hull.add(eng);
      const body = new T.Mesh(new T.CylinderGeometry(0.52, 0.44, 5.6, 18), mEngine); body.rotation.x = Math.PI / 2; eng.add(body);
      const cone = new T.Mesh(new T.ConeGeometry(0.52, 1.4, 18), mats.dark); cone.rotation.x = -Math.PI / 2; cone.position.z = -3.5; eng.add(cone);
      [-2.4, -1.9].forEach(z => { const r = new T.Mesh(new T.TorusGeometry(0.56, 0.07, 6, 20), mats.chrome); r.position.z = z; eng.add(r); });
      const n = new T.Mesh(new T.CylinderGeometry(0.34, 0.48, 0.6, 18, 1, true), mats.chrome); n.rotation.x = Math.PI / 2; n.position.z = 3.05; eng.add(n);
      for(const fz of [-1.2, 1.6]){ const st = new T.Mesh(new T.BoxGeometry(1.7, 0.1, 0.45), mats.dark); st.position.set(-sd * 1.05, -0.05, fz); st.rotation.z = sd * 0.12; eng.add(st); }
      const fin = new T.Mesh(new T.BoxGeometry(0.06, 0.7, 1.1), mats.dark); fin.position.set(0, 0.6, 2.2); fin.rotation.x = -0.4; eng.add(fin);
    } }
  mats.flame = new T.ShaderMaterial({transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false, uniforms: {uT: {value: 0}, uHot: {value: 0}, uCool: {value: new T.Color(DEF.FX.flameCool)}, uHotC: {value: new T.Color(DEF.FX.flameHot)}},
    vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float uT; uniform float uHot; uniform vec3 uCool; uniform vec3 uHotC; varying vec2 vU;
      void main(){ float along = vU.y; float edge = 1.0 - abs(vU.x - 0.5) * 2.0; float f = 0.85 + 0.15 * sin(uT * 60.0 + along * 20.0);
        vec3 core = mix(uCool, uHotC, uHot); vec3 col = mix(core * 0.35, vec3(1.0), pow(along, 3.0)); float a = pow(along, 1.6) * pow(edge, 0.7) * f; gl_FragColor = vec4(col * a * 1.4, a); }`});
  const mkPlumes = hull => [[0, 0.02, 3.45, 0.36], [-2.25, 0.25, 3.35, 0.34], [2.25, 0.25, 3.35, 0.34]].map(([x, y, z, r]) => {
    const g = new T.ConeGeometry(r, 1, 16, 1, true); g.translate(0, -0.5, 0); g.rotateX(-Math.PI / 2);
    const m = new T.Mesh(g, mats.flame); m.position.set(x, y, z); m.renderOrder = 5; hull.add(m);
    const glow = new T.Sprite(new T.SpriteMaterial({map: kit.dotTex || null, color: 0xbfe6ff, blending: T.AdditiveBlending, transparent: true, depthWrite: false, fog: false})); glow.scale.setScalar(r * 2.6); glow.position.set(x, y, z - 0.05); glow.renderOrder = 6; hull.add(glow);
    return {m, glow}; });

  const shadowTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 4, 64, 64, 62); g.addColorStop(0, 'rgba(0,0,0,.55)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); return new T.CanvasTexture(c); })();
  function makeRig(i){
    const ship = new T.Group(), hull = new T.Group(); ship.add(hull); scene.add(ship);
    const mHull = i ? mats.hull.clone() : mats.hull, mEngine = i ? mats.engine.clone() : mats.engine;
    podInto(hull, mHull, mEngine); const podParts = hull.children.slice();   // the pod's own parts: hidden when another ship is picked
    const plumes = mkPlumes(hull);
    const engLight = new T.PointLight(0x9fd0ff, 30, 18, 2); engLight.position.set(0, 0.6, 4.2); ship.add(engLight);
    const ships = makeShips(T, hull, plumes, podParts, {mats: i ? Object.assign({}, mats) : mats, sfx});   // which ship: the first rig flies the one picked on the remote (S.ship), the second the next one along
    const blob = new T.Mesh(new T.PlaneGeometry(7, 9), new T.MeshBasicMaterial({map: shadowTex, transparent: true, depthWrite: false})); blob.rotation.x = -Math.PI / 2; blob.renderOrder = 1; scene.add(blob);
    return {i, ship, hull, plumes, engLight, ships, blob, paintMats: [mHull, mEngine]};
  }
  const RIGS = [makeRig(0), makeRig(1)];
  let {ship, hull, plumes, engLight, ships, blob, paintMats} = RIGS[0];   // the rig in hand: load() swaps these to the player being worked on

  /* ---------- THE LEVIATHAN ---------- */
  mats.worm = new T.MeshStandardMaterial({color: 0x8a6646, roughness: 0.85, metalness: 0.05, flatShading: true});
  mats.wormRidge = new T.MeshStandardMaterial({color: 0x5a3e2a, roughness: 0.9, flatShading: true});
  mats.teeth = new T.MeshStandardMaterial({color: 0xe8dcc0, roughness: 0.5});
  mats.throat = new T.MeshBasicMaterial({color: 0xff6a2a});
  const SEGS = 46, SEG_GAP = 5.2;
  const worm = (() => { const g = new T.Group(); g.visible = false; scene.add(g); const segGeo = new T.IcosahedronGeometry(1, 2), ridgeGeo = new T.TorusGeometry(1.02, 0.08, 5, 20), seg = [];
    for(let i = 0; i < SEGS; i++){ const r = lerp(6.5, 1.6, Math.pow(i / SEGS, 0.8)), m = new T.Group(); const b = new T.Mesh(segGeo, mats.worm); b.scale.set(r, r, r * 1.15); m.add(b); const rd = new T.Mesh(ridgeGeo, mats.wormRidge); rd.scale.setScalar(r); m.add(rd); m.userData.r = r; g.add(m); seg.push(m); }
    // the head: rings of teeth round an open mouth, a glowing throat (the mouth faces the head's -z)
    const head = seg[0], teeth = new T.Group(); head.add(teeth);
    for(let ring = 0; ring < 2; ring++) for(let i = 0; i < 14; i++){ const a = i / 14 * TAU + ring * 0.2, rad = 5 - ring * 1.4, t = new T.Mesh(new T.ConeGeometry(0.45, 2.4 - ring * 0.6, 5), mats.teeth);
      t.position.set(Math.cos(a) * rad, Math.sin(a) * rad, -6.2 + ring * 0.8); t.rotation.z = a - Math.PI / 2; t.rotateX(-0.5); teeth.add(t); }   // each tooth points in towards the throat
    const throat = new T.Mesh(new T.CircleGeometry(4.2, 24), mats.throat); throat.position.z = -5.8; throat.rotation.y = Math.PI; head.add(throat);
    return {g, seg, head, teeth, trail: [], st: 'idle', t: 0, gap: 70, caught: 0, sa: 0, pursOk: 0, hold: 0}; })();
  sets.worm = worm.g;
  const WH = V();
  function wormTrail(p){ const tr = worm.trail; if(!tr.length || tr[0].distanceTo(p) > 1.2){ tr.unshift(p.clone()); if(tr.length > 420) tr.pop(); } else tr[0].copy(p); }
  function wormPose(){
    const tr = worm.trail; if(tr.length < 2) return; let seg = 1, acc = 0;
    worm.seg[0].position.copy(tr[0]); worm.seg[0].lookAt(tr[1]); worm.seg[0].rotateY(Math.PI);   // the mouth leads
    for(let i = 1; i < tr.length && seg < SEGS; i++){ const d = tr[i - 1].distanceTo(tr[i]); acc += d; while(acc >= SEG_GAP && seg < SEGS){ acc -= SEG_GAP; const m = worm.seg[seg]; const k = d ? 1 - acc / d : 0; m.position.copy(tr[i - 1]).lerp(tr[i], k); m.lookAt(tr[i - 1]); seg++; } }
    for(; seg < SEGS; seg++) worm.seg[seg].position.copy(tr[tr.length - 1]);
  }

  /* ---------- effects ---------- */
  const dust = particles(T, scene, {n: 900, color: 0xd9b48a, soft: 0.8, drag: 1.2});
  const spray = particles(T, scene, {n: 900, color: 0xe8fbff, soft: 0.7, gravity: 6, drag: 0.6});
  const sparks = particles(T, scene, {n: 600, color: 0xffb050, add: true, soft: 0.6, gravity: 9});
  const fireP = particles(T, scene, {n: 500, color: 0xff7a2a, add: true, soft: 0.9, drag: 1.5});
  const spores = particles(T, scene, {n: 500, color: 0x7fffe0, add: true, soft: 0.8, drag: 0.3});
  const sand = particles(T, scene, {n: 1200, color: 0xc9975a, soft: 0.85, gravity: 7, drag: 0.4});
  const pools = [dust, spray, sparks, fireP, spores, sand];
  const STK = 80, stkMat = new T.MeshBasicMaterial({color: 0xffffff, transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false, fog: false});
  const streaks = new T.InstancedMesh(new T.BoxGeometry(0.03, 0.03, 1), stkMat, STK); streaks.frustumCulled = false; streaks.renderOrder = 7; scene.add(streaks);
  const stk = Array.from({length: STK}, () => ({s: rr(-10, 120), a: rr(0, TAU), r: rr(3, 11)}));
  const fallers = [];
  mats.fireball = new T.ShaderMaterial({transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false, uniforms: {uT: {value: 0}, uA: {value: 0}},
    vertexShader: 'varying vec3 vP; uniform float uT; void main(){ vec3 p = position * (1.0 + 0.18 * sin(position.x * 5.0 + uT * 9.0) * sin(position.y * 4.0 - uT * 7.0)); vP = p; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }',
    fragmentShader: 'uniform float uA; varying vec3 vP; void main(){ float r = length(vP); vec3 c = mix(vec3(1.0, 0.95, 0.7), vec3(1.0, 0.35, 0.05), smoothstep(0.4, 1.1, r)); gl_FragColor = vec4(c * uA, uA); }'});
  const fireball = new T.Mesh(new T.IcosahedronGeometry(1, 3), mats.fireball); fireball.visible = false; fireball.renderOrder = 4; scene.add(fireball); sets.fireball = fireball;
  let boom = null;

  /* ---------- sounds ---------- */
  sfx.add('hd-boost', (p, tone, hiss) => { hiss({f: 400, f2: 4200, q: 0.8, dur: 1.4, vol: 0.28 * p.vol, a: 0.1}); tone({f: 90, f2: 260, type: 'sawtooth', lp: 900, dur: 1.2, vol: 0.12 * p.vol, a: 0.05}); });
  sfx.add('hd-miss', (p, tone, hiss) => { hiss({f: 1800, f2: 500, q: 1.4, dur: 0.45, vol: 0.22 * p.vol, a: 0.02, pan: p.pan}); });
  sfx.add('hd-boom', (p, tone, hiss) => { hiss({type: 'lowpass', f: 1400, f2: 80, dur: 1.8, vol: 0.5 * p.vol, a: 0.01}); tone({f: 70, f2: 28, dur: 1.4, vol: 0.35 * p.vol}); });
  sfx.add('hd-rock', (p, tone, hiss) => { hiss({type: 'lowpass', f: 600, f2: 90, dur: 0.9, vol: 0.35 * p.vol, a: 0.01, pan: p.pan}); tone({f: 60, f2: 35, dur: 0.6, vol: 0.2 * p.vol, pan: p.pan}); });
  sfx.add('hd-roar', (p, tone, hiss) => { tone({f: 95, f2: 48, type: 'sawtooth', lp: 520, dur: 2.6, vib: 6, vibAmt: 0.08, vol: 0.32 * p.vol, a: 0.25}); tone({f: 61, f2: 40, type: 'square', lp: 300, dur: 2.4, vol: 0.18 * p.vol, a: 0.3}); hiss({type: 'lowpass', f: 900, f2: 200, dur: 2.4, vol: 0.3 * p.vol, a: 0.3}); });
  sfx.add('hd-warp', (p, tone, hiss) => { tone({f: 110, f2: 1900, type: 'sawtooth', lp: 3200, dur: 2.6, vol: 0.14 * p.vol, a: 0.7}); hiss({f: 700, f2: 6000, q: 0.7, dur: 2.8, vol: 0.22 * p.vol, a: 0.9}); });
  sfx.add('hd-splash', (p, tone, hiss) => { hiss({type: 'lowpass', f: 3000, f2: 300, dur: 1.6, vol: 0.35 * p.vol, a: 0.02}); });

  /* ---------- laps and the page ---------- */
  const map = miniMap(track, SECTORS, [{s: EDGE}, {s: WORM0 + 200}, {s: GATE}], document.createElement('canvas'));
  let started = false, prevS = 0;
  let laps = makeLaps(kit, {id: 'duohd1', name: 'Duo HD', track, sectors: SECTORS, mapInfo: map.info, onStart: () => { started = true; reset(); }});
  const SPLIT = 250, splitsKey = 'cardio.duohd1.splits';
  let bestSplits = (() => { try{ const v = JSON.parse(localStorage.getItem(splitsKey) || 'null'); return Array.isArray(v) ? v : null; }catch(e){ return null; } })(), curSplits = [];
  laps.st.onLap = () => { if(laps.st.last && laps.st.newBest && curSplits.length > L / SPLIT * 0.8){ bestSplits = curSplits.slice(); try{ localStorage.setItem(splitsKey, JSON.stringify(bestSplits.map(x => Math.round(x * 100) / 100))); }catch(e){} } curSplits = []; newLap(); };
  const said = new Set();
  function newLap(){ seen.fill(0); for(const k of [...said]) if(k.endsWith('#' + P.i)) said.delete(k); if(!worm.owner || worm.owner === P) wormReset(); }   // this player's new lap; the other's is untouched
  function wormReset(){ worm.owner = null; worm.st = 'idle'; worm.g.visible = false; worm.trail.length = 0; worm.t = 0; worm.gap = 70; worm.caught = 0; worm.hold = 0; }
  function reset(){ curSplits = []; boost = 0.35; boosting = false; uS = 0; fallers.forEach(f => scene.remove(f.m)); fallers.length = 0; fireball.visible = false; pools.forEach(p => p.clear()); boom = null; said.clear(); wormReset(); newLap(); P.side = 0;
    const o = PL[1 - P.i]; o.laps.st.s = laps.st.s; o.laps.st.lap = laps.st.lap; o.laps.st.lapT = 0; Object.assign(o.v, {uS: 0, kmh: 0, boost: 0.35, boosting: false, prevS: laps.st.s, camInit: false}); o.seen.fill(0); o.side = 0; }   // a new ride: both ships on the start line

  /* ---------- the HUD ---------- */
  const css = `
  #hyd{position:fixed;inset:0;pointer-events:none;z-index:4;font-family:system-ui,-apple-system,sans-serif;color:#fff;text-shadow:0 1px 3px rgba(0,0,0,.6)}
  #hyd .tl{position:absolute;left:2.2vw;top:calc(2.4vh + clamp(70px,13vh,120px))} #hyd .tr{position:absolute;right:2.2vw;top:2.4vh;text-align:right} #hyd .br{position:absolute;right:2.4vw;bottom:3vh;text-align:right;width:clamp(150px,22vw,320px)} #hyd .bl{position:absolute;left:2.4vw;bottom:3vh}
  #hyd small{display:block;font-size:clamp(.55rem,1.1vw,.8rem);letter-spacing:.14em;font-weight:800;opacity:.85}
  #hyd .dl{font:italic 800 clamp(1.1rem,3.2vw,2.4rem)/1 system-ui,sans-serif;color:#5ff0ff} #hyd .dl.bad{color:#ff9a4a} #hyd .dl::before{content:'';display:inline-block;width:.12em;height:.9em;background:currentColor;margin-right:.25em;transform:skewX(-12deg);vertical-align:-.1em}
  #hyd .tm{font:italic 800 clamp(1rem,2.6vw,2rem)/1 system-ui,sans-serif}
  #hyd .sp{font:italic 900 clamp(2.2rem,7vw,5.4rem)/.9 system-ui,sans-serif;letter-spacing:-.03em;white-space:nowrap} #hyd .sp i{font-size:.22em;font-style:normal;letter-spacing:.1em;margin-left:.3em}
  #hyd .bar{height:clamp(4px,.7vh,8px);background:rgba(255,255,255,.18);border-radius:3px;margin-top:.6vh;overflow:hidden;transform:skewX(-20deg)} #hyd .bar b{display:block;height:100%;width:0;background:linear-gradient(90deg,#3d7bff,#5ff0ff)} #hyd .on .bar b{background:linear-gradient(90deg,#5ff0ff,#fff)}
  #hyd .bl small{margin-bottom:.4vh} #hyd .ef{font:italic 800 clamp(.9rem,2.2vw,1.6rem)/1.1 system-ui,sans-serif}
  #hyd .zn{position:absolute;right:2.2vw;top:calc(2.4vh + clamp(50px,8vh,80px));width:clamp(170px,26vw,380px)} #hyd .zn .row{display:flex;justify-content:space-between} #hyd .zn .trk{position:relative;height:2px;background:rgba(255,255,255,.45);margin-top:.6vh}
  #hyd .zn .trk u{position:absolute;top:-4px;width:2px;height:10px;background:rgba(255,255,255,.7)} #hyd .zn .trk em{position:absolute;top:-6px;width:10px;height:10px;margin-left:-5px;background:#5ff0ff;transform:rotate(45deg)}
  #hyd .pop{position:absolute;left:50%;bottom:16vh;transform:translateX(-50%);font:italic 800 clamp(.8rem,1.8vw,1.3rem)/1 system-ui,sans-serif;letter-spacing:.16em;opacity:0;transition:opacity .25s;white-space:nowrap}
  #hyd .wm{position:absolute;left:50%;top:24vh;transform:translateX(-50%);text-align:center;opacity:0;transition:opacity .3s;width:clamp(180px,24vw,340px)} #hyd .wm > b{display:block;font:italic 900 clamp(1rem,3vw,2.2rem)/1 system-ui,sans-serif;color:#ff6a3a;letter-spacing:.1em} #hyd .wm .bar b{background:linear-gradient(90deg,#ff3a2a,#ffb03a)}
  body.hyd .col{display:none!important}
  body.ui-min #hyd .tl,body.ui-min #hyd .bl,body.ui-min #hyd .zn{display:none}
  body.ui-off.hq #hyd{visibility:hidden}
  #hyd .pos{position:absolute;left:2.2vw;top:calc(2.4vh + clamp(118px,22vh,200px));opacity:0;transition:opacity .3s} #hyd .pos.on{opacity:1}
  #hyd .pos b{display:block;font:italic 900 clamp(1.2rem,3.4vw,2.6rem)/1 system-ui,sans-serif;color:#ffd24a;margin-bottom:.4vh} #hyd .pos.behind b{color:#ff9a4a}
  #hyd.half{right:auto;width:50vw} #hyd.half.rt{left:50vw}
  #hyd.half .tl{display:none} #hyd.half .pos{top:2.4vh} #hyd.half .zn{width:clamp(120px,17vw,250px)}
  #hyd.half .sp{font-size:clamp(1.6rem,4.6vw,3.6rem)} #hyd.half .br{width:clamp(120px,16vw,240px)}
  body.hyd-split .lapc,body.hyd-split #seg{display:none!important}
  body.ui-min #hyd .pos{display:none}
  #hy-div{position:fixed;left:50vw;top:0;bottom:0;width:2px;margin-left:-1px;background:rgba(255,255,255,.55);z-index:4;pointer-events:none;display:none}
  body.hyd-split #hy-div{display:block}`.replace(/#hyd/g, ':is(#hyd,#hyd2)');   // two HUDs, one for each ship: the same rules for both
  let hud = null, hudEls = {};
  function makeHud(){
    if(!$('hyd-css')){ const st = document.createElement('style'); st.id = 'hyd-css'; st.textContent = css; document.head.appendChild(st); }
    else $('hyd-css').textContent = css;
    hud = document.createElement('div'); hud.id = P.i ? 'hyd2' : 'hyd'; if(P.i) hud.style.display = 'none';   // one HUD for each ship; the second shows only in a split-screen race
    if(!$('hy-div')){ const d = document.createElement('div'); d.id = 'hy-div'; document.body.appendChild(d); }
    hud.innerHTML = '<div class="tl"><small class="bt">BEST LAP</small><div class="dl">--</div></div><div class="tr"><small>RACE TIME</small><div class="tm">00:00.00</div></div>'
      + '<div class="zn"><div class="row"><small class="zname"></small><small class="km"></small></div><div class="trk">' + SECTORS.map(q => '<u style="left:' + (q.from / L * 100).toFixed(1) + '%"></u>').join('') + '<em></em></div></div>'
      + '<div class="wm"><b>LEVIATHAN</b><small class="wg">120 M BEHIND</small><div class="bar"><b class="wf"></b></div></div>'
      + '<div class="bl"><small class="who">YOU</small><div class="ef"></div></div><div class="br"><div class="sp">0<i>KM/H</i></div><div class="bar"><b class="bf"></b></div><small style="display:flex;justify-content:space-between;margin-top:.5vh"><span class="bw">BOOST</span><span class="bp">0%</span></small></div><div class="pop"></div><div class="pos"><b></b><small></small></div>';
    document.body.appendChild(hud);
    for(const k of ['dl', 'bt', 'tm', 'zname', 'km', 'ef', 'who', 'sp', 'bw', 'bp', 'pop', 'wm', 'wg', 'wf', 'bf']) hudEls[k] = hud.querySelector('.' + k);
    hudEls.dot = hud.querySelector('.trk em'); hudEls.br = hud.querySelector('.br'); hudEls.pos = hud.querySelector('.pos'); hudEls.posB = hud.querySelector('.pos b'); hudEls.posS = hud.querySelector('.pos small');
  }
  let popT = 0;
  function pop(t, sec){ if(!hudEls.pop) return; hudEls.pop.textContent = t; hudEls.pop.style.opacity = '1'; popT = sec || 1.1; }
  const ftime = t => { const m = Math.floor(t / 60), s = t - m * 60; return String(m).padStart(2, '0') + ':' + (s < 10 ? '0' : '') + s.toFixed(2); };
  let hudAt = 0;
  function paintHud(s, kmhShow, cad, lane){
    if(!hud) return; const st = laps.st;
    const kr = Math.round(kmhShow); hudEls.sp.firstChild.nodeValue = kr.toLocaleString('en-US'); const ks = kr >= 100000 ? 0.72 : kr >= 10000 ? 0.86 : 1; if(hudEls.ks !== ks){ hudEls.sp.style.fontSize = ''; if(ks < 1) hudEls.sp.style.fontSize = (parseFloat(getComputedStyle(hudEls.sp).fontSize) * ks) + 'px'; hudEls.ks = ks; } hudEls.bf.style.width = Math.round(boost * 100) + '%'; hudEls.bp.textContent = Math.round(boost * 100) + '%';
    hudEls.bw.textContent = boosting ? 'BOOSTING' : boost > 0.95 ? 'SURGE TO BOOST' : 'BOOST'; hudEls.br.classList.toggle('on', boosting);
    const wOn = worm.st === 'chase' && worm.owner === P; hudEls.wm.style.opacity = wOn ? '1' : '0'; if(wOn){ hudEls.wg.textContent = Math.max(0, Math.round(worm.gap)) + ' M BEHIND'; hudEls.wf.style.width = clamp(100 - worm.gap / 1.6, 0, 100) + '%'; }
    if(clock - hudAt < 0.1) return; hudAt = clock;
    hudEls.tm.textContent = ftime(st.lapT);
    const c = P.i ? null : S.circ, sec = c ? c.sec : SECTORS.reduce((a, q) => s >= q.from ? q : a, SECTORS[0]); hudEls.zname.textContent = sec ? sec.name.toUpperCase() : ''; hudEls.km.textContent = (s / 1000).toFixed(1) + ' KM'; hudEls.dot.style.left = (s / L * 100).toFixed(2) + '%';
    if(!P.i && bestSplits && bestSplits.length > 2 && st.count <= 0 && S.ride){ const f = s / SPLIT, i = Math.floor(f), b = i + 1 < bestSplits.length ? lerp(bestSplits[i], bestSplits[i + 1], f - i) : null;
      if(b != null){ const d = st.lapT - b; hudEls.dl.textContent = (d < 0 ? '−' : '+') + Math.abs(d).toFixed(2) + ' s'; hudEls.dl.classList.toggle('bad', d > 0); hudEls.bt.textContent = 'BEST LAP ' + ftime(st.best || 0); } }
    else { hudEls.dl.textContent = st.best ? ftime(st.best) : 'FIRST LAP'; hudEls.dl.classList.remove('bad'); hudEls.bt.textContent = 'BEST LAP'; }
    const seg = c ? c.seg : S.ride && S.tgt !== false && st.count <= 0 && sec && sec.effort ? {n: sec.effort} : null, word = lane === 'bike' ? ' rpm' : ' s/m'; hudEls.who.textContent = String(S[lane].label || 'You').toUpperCase() + (lane === 'bike' ? ' · BIKE' : ' · ROWER');
    hudEls.ef.textContent = (seg ? seg.n.toUpperCase() + (lane === 'row' && seg.spm ? ' · ' + seg.spm + word : '') + ' · ' : '') + 'you ' + Math.round(cad) + word;
    // the race: your place, and how far the other ship is
    { const o = PL[1 - P.i], on = o.ctl !== 'none' && st.count <= 0; hudEls.pos.classList.toggle('on', on);
      if(on){ const d = prog(P) - prog(o), ahead = d >= 0, m = Math.abs(d); hudEls.pos.classList.toggle('behind', !ahead); hudEls.posB.textContent = ahead ? '1ST' : '2ND';
        hudEls.posS.textContent = (o.ctl === 'ai' ? 'AI' : String(S[o.v.lane].label || 'Rival').toUpperCase()) + ' ' + (m < 3 ? 'LEVEL' : (m >= 1000 ? (m / 1000).toFixed(1) + ' KM ' : Math.round(m) + ' M ') + (ahead ? 'BEHIND' : 'AHEAD')); } }
  }

  /* ---------- the camera ---------- */
  const mkCam = () => new T.PerspectiveCamera(64, 16 / 9, 0.2, 9500);
  let cam = mkCam(), cPos = V(0, 0, 0), cLook = V(0, 0, 0), cUp = V(0, 1, 0); const tPos = V(), tLook = V();   // each player has a camera; load() puts theirs in hand
  const cineDir = director(T, Math.random);
  let camInit = false, fovNow = 64, latC = 0, hC = 0, spy = null;

  /* ---------- the rider in the cockpit ---------- */
  let lane = '', machine = null, floatsWas = [], wheelWas = true;
  const RS = 1.3, MOUNT = {bike: {y: RIM - 1.04 * RS, z: 0.35, eye: V(0, 1.95, 0.25)}, row: {y: RIM - 0.6 * RS, z: 0.15}};
  function mount(l){
    unmount(); lane = l; machine = l === 'bike' ? kit.bike : kit.boat; if(!machine) return;
    hull.add(machine); machine.position.set(0, MOUNT[l].y, MOUNT[l].z); machine.rotation.set(0, 0, 0); machine.quaternion.identity(); machine.scale.setScalar(RS); machine.visible = true;
    if(l === 'row'){ floatsWas = (kit.floats || []).map(f => f.visible); (kit.floats || []).forEach(f => { f.visible = false; }); if(kit.sternWheel){ wheelWas = kit.sternWheel.visible; kit.sternWheel.visible = false; } }
    for(const m of paintMats){ m.map = paint[l]; m.needsUpdate = true; }
    log('Rider on the ' + l);
  }
  function unmount(){
    if(!machine) return;
    kit.scene.add(machine); machine.position.set(0, 0, 0); machine.quaternion.identity(); machine.rotation.set(0, 0, 0); machine.scale.setScalar(1);
    if(lane === 'row'){ (kit.floats || []).forEach((f, i) => { f.visible = floatsWas[i] !== false; }); if(kit.sternWheel) kit.sternWheel.visible = wheelWas; }
    machine = null; lane = '';
  }

  /* ---------- the look: load Astra's file, apply it, call his hooks ---------- */
  // for the look file: the flames, the engine's light, the far ridge, the dust and the streaks (see HYPERDRIVE-ASTRA.md)
  Object.assign(sets, {plumes: RIGS[0].plumes.concat(RIGS[1].plumes), engLight: RIGS[0].engLight, engLights: RIGS.map(r => r.engLight), ridge, moons, stars, streaks, pools: {dust, spray, sparks, fire: fireP, spores, sand}}); mats.streak = stkMat; mats.mountain = ridge.children[0].material;
  const ctx = {T, R, scene, cam, mats, sets, ship, sky, fog, hemi, sun, kit};
  function applyLook(){
    const SH = LK('SHIP'); try{ paint = {bike: graffiti(SH.bike), row: graffiti(SH.row)}; for(const p of PL) if(p.v.lane) for(const m of p.rig.paintMats){ m.map = paint[p.v.lane]; m.needsUpdate = true; } }catch(e){ lookErr('ship', e); }
    const FX = LK('FX'); try{ mats.flame.uniforms.uCool.value.set(FX.flameCool); mats.flame.uniforms.uHotC.value.set(FX.flameHot); stkMat.color.set(FX.streak); }catch(e){ lookErr('fx', e); }
    rebuildAll();   // the ground strips pick up the new colours as they rebuild
    if(look && look.dress) try{ look.dress(ctx); }catch(e){ lookErr('dress', e); }
    { const [h1, e1] = RIGS[1].paintMats; h1.roughness = mats.hull.roughness; h1.metalness = mats.hull.metalness; e1.roughness = mats.engine.roughness; e1.metalness = mats.engine.metalness; }   // the second ship's paint takes the same finish
  }
  import(new URL('./hyperdrive-look.js', import.meta.url).href).then(m => { look = m; applyLook(); log('Look loaded'); }).catch(e => lookErr('load', e));

  /* ---------- enter and leave ---------- */
  function enter(){ for(const p of PL){ load(p); camInit = false; makeHud(); save(); } load(PL[0]); document.body.classList.add('hyd'); stream(laps.st.s, true); log('Course open'); }
  function leave(){ for(const p of PL){ load(p); unmount(); if(hud){ hud.remove(); hud = null; hudEls = {}; } save(); } load(PL[0]); PL[1].ctl = 'none'; split = wasRace = false; { const d = $('hy-div'); if(d) d.remove(); } document.body.classList.remove('hyd', 'hyd-split'); (kit.tags || []).forEach(t => { if(t) t.visible = true; }); S.circ = null; }

  /* ---------- every frame ---------- */
  let clock = 0, uS = 0, boost = 0.35, boosting = false, vAvg = 0, kmh = 0, shakeT = 0, shakeK = 0, warpK = 0;
  let swapT = 0, coastT = 0, coastV = 0, coastN = 0, coastArm = false, vRide = 0;   // the changeover between bike and rower

  /* ---------- two players ----------
     PL[0] is the main rider: the page's lap card, best laps and remote follow them. PL[1] is the ship they race: the AI's when one machine
     is in use, the other rider's when both are (then the picture splits in two, the bike's view on the left).
     Everything above and below works on "the player in hand": load(p) puts a player's ship, camera, lap and numbers into the
     variables the code uses, save() puts the numbers back. Never leave a player loaded without saving. */
  const LAPS0 = laps;
  function lapsLite(){   // the second ship's place on the lap: it starts and counts down with the main rider's
    const st = {s: 0, lap: 1, lapT: 0, count: 0, last: 0, best: 0, newBest: false, onLap: null};
    return {st, frame(dt, v){ st.count = LAPS0.st.count; if(paused() || S.ward || st.count > 0) return 0; const mv = v * dt; st.s += mv; if(S.ride) st.lapT += dt;
      if(st.s >= L){ st.s -= L; const tm = st.lapT; if(S.ride && tm > 20){ st.last = tm; if(!st.best || tm < st.best) st.best = tm; } st.lap++; st.lapT = 0; if(st.onLap) st.onLap(st.lap, tm); }
      return mv; }}; }
  let seen = new Uint8Array(OBST.length), P = null, split = false, wasRace = false, simOnce = true, chatOk = true;
  const pack = () => ({uS, boost, boosting, vAvg, kmh, shakeT, shakeK, warpK, swapT, coastT, coastV, coastN, coastArm, vRide, prevS, started, lane, machine, floatsWas, wheelWas, camInit, fovNow, latC, hC, popT, hudAt});
  const PL = RIGS.map((rig, i) => ({i, rig, ctl: i ? 'none' : 'human', v: pack(), cam: i ? mkCam() : cam, cPos: i ? V() : cPos, cLook: i ? V() : cLook, cUp: i ? V(0, 1, 0) : cUp, laps: i ? lapsLite() : laps, hud: null, hudEls: {}, seen: i ? new Uint8Array(OBST.length) : seen, side: 0, fp: false, cine: false}));
  PL[1].v.boost = 0.35; P = PL[0];
  function load(p){ P = p; ({uS, boost, boosting, vAvg, kmh, shakeT, shakeK, warpK, swapT, coastT, coastV, coastN, coastArm, vRide, prevS, started, lane, machine, floatsWas, wheelWas, camInit, fovNow, latC, hC, popT, hudAt} = p.v);
    ({ship, hull, plumes, engLight, ships, blob, paintMats} = p.rig); cam = p.cam; cPos = p.cPos; cLook = p.cLook; cUp = p.cUp; laps = p.laps; hud = p.hud; hudEls = p.hudEls; seen = p.seen; ctx.ship = ship; ctx.cam = cam; }
  function save(){ P.v = pack(); P.hud = hud; P.hudEls = hudEls; }
  const prog = p => (p.laps.st.lap - 1) * L + p.laps.st.s;   // how far round, laps and all
  PL[1].laps.st.onLap = (lap, tm) => { newLap(); if(P.ctl === 'human' && S.ride && tm > 20) kit.banner((S[lane].label || 'Rider') + ': lap ' + (lap - 1), ftime(tm), 'cute'); };
  function park(){ ship.position.set(0, -9000, 0); blob.visible = false; engLight.intensity = 0; uS = 0; kmh = 0; }   // out of sight, but still in the scene: a light that comes and goes makes every material compile again
  function setLanes(m, o){ for(const p of PL){ load(p); unmount(); save(); } load(PL[0]); mount(m); save(); load(PL[1]); mount(o); save(); }
  // the two players change places (ships, cameras, where they are); the main rider's lap card goes with whoever is now the main one
  function swapPlayers(){ const a = PL[0], b = PL[1]; for(const k of ['rig', 'v', 'cam', 'cPos', 'cLook', 'cUp', 'seen', 'side', 'fp', 'cine']){ const x = a[k]; a[k] = b[k]; b[k] = x; }
    for(const k of ['s', 'lap', 'lapT']){ const x = a.laps.st[k]; a.laps.st[k] = b.laps.st[k]; b.laps.st[k] = x; } a.v.popT = b.v.popT = 0; a.v.hudAt = b.v.hudAt = 0; if(worm.owner) worm.owner = worm.owner === a ? b : a; curSplits = [];
    const keys = [...said]; said.clear(); for(const k of keys) said.add(k.replace(/#(\d)$/, (m, d) => '#' + (1 - d))); }
  // who flies what, from what the page says about the two machines: one rider (the other ship is the AI's), or both (a race)
  function roles(){
    const hb = !!S.bike.who && S.bike.who !== 'ai', hr = !!S.row.who && S.row.who !== 'ai', race = hb && hr, ended = wasRace && !race;
    if(ended && (hb || hr) && PL[0].v.lane !== (hb ? 'bike' : 'row')) swapPlayers();   // the race is over and the one still riding was in the second ship: they keep it, and it becomes the main one
    const p0 = PL[0], p1 = PL[1], main = race && p0.v.lane ? p0.v.lane : hb ? 'bike' : 'row', other = main === 'bike' ? 'row' : 'bike', was = p0.v.lane;
    if(p0.v.lane !== main || p1.v.lane !== other || !p0.v.machine){ setLanes(main, other);
      if(was && was !== main && p0.v.machine && !ended){ const v0 = p0.v; v0.swapT = 12; if(v0.uS > 25){ v0.coastT = Math.max(v0.coastT, 12); v0.coastV = Math.max(v0.coastV, v0.vRide * 0.85); } v0.coastArm = false;   // you changed machine: the ship coasts while you get going on the new one
        kit.banner(main === 'bike' ? 'On the bike' : 'On the rower', main === 'bike' ? 'Start pedalling' : 'Start rowing', 'gold'); } }
    const want = race ? 'human' : S[other].who === 'ai' ? 'ai' : 'none';
    if(want !== 'none' && (p1.ctl === 'none' || (race && !wasRace))){ const a = p0.laps.st, b = p1.laps.st; b.s = a.s; b.lap = a.lap; b.lapT = a.lapT; Object.assign(p1.v, {uS: p0.v.uS, prevS: a.s, camInit: false, boost: 0.35, boosting: false}); p1.seen.fill(0); p1.seen.set(p0.seen); }   // it joins beside you: the AI's ship when you start, the second rider's when a race starts (a level start)
    if(want === 'human' && p1.ctl !== 'human'){ p1.v.camInit = false; p1.v.vAvg = 0; kit.banner('Race!', (S.bike.label || 'Bike') + ' on the bike · ' + (S.row.label || 'Rower') + ' on the rower', 'gold'); sfx.play('hd-boost', {vol: 0.7}); log('Two riders: split screen'); }
    if(ended && (hb || hr)){ kit.banner('One rider again', 'The other ship is the AI’s', 'cute'); log('One rider: full screen'); }
    p1.ctl = want; split = race; wasRace = race;
    if(want === 'ai') S[other].d = S[main].d + prog(p1) - prog(p0);   // what the page knows of the gap is the gap on the course
    if(worm.owner && worm.owner.ctl !== 'human') wormReset();
    document.body.classList.toggle('hyd-split', split);
    for(const p of PL) if(p.hud){ const cls = split ? 'half ' + (p.v.lane === 'bike' ? 'lt' : 'rt') : '', d = p.i && !split ? 'none' : ''; if(p.hud.className !== cls) p.hud.className = cls; if(p.hud.style.display !== d) p.hud.style.display = d; }
  }
  // the set pieces this view can see, and its warp
  function viewSets(s){
    sets.falls.visible = s > EDGE - 2500 && s < DROP_END + 3000; sets.rainbow.visible = sets.falls.visible; sets.tube.visible = s > HOL0 - 2500 && s < HOL1 + 1500;
    sets.shelter.visible = s > ARCH0 - 2000 && s < ARCH1 + 300; sets.gate.visible = s > GATE - 2500 || s < 200;
    sets.warp.visible = warpK > 0.01; mats.warp.uniforms.uA.value = warpK; sets.planet.visible = warpK > 0.01;
  }
  // the AI's ship: its effort comes from the page (your level and the rival setting); it keeps the race close, and waits if you stop
  function simAI(dt, t, pdt){
    const l = lane, Lr = S[l], you = PL[0], gap = prog(P) - prog(you), v = Math.max(0, Lr.v || 0);   // gap: how far ahead of you it is
    if(l === 'bike') kit.bikeStep(pdt); else kit.rowStep(pdt);
    const band = gap > 0 ? 1 - Math.min(0.22, gap / 500) - clamp((gap - 500) / 1000, 0, 0.5) : 1 + Math.min(0.3, -gap / 400) + clamp((-gap - 400) / 800, 0, 0.5);   // ahead of you it eases off, behind it pushes: never far out of sight
    const wait = you.v.uS < 5 && gap > 120, target = wait ? 0 : (v > 0.3 ? 22 + 9.5 * v : v * 80) * band;
    boosting = band > 1.1 && v > 1 && !wait; warpK = 0;
    uS = pdt ? lerp(uS, target, Math.min(1, dt * (target > uS ? 1.1 : 0.7))) : uS * Math.max(0, 1 - dt * 2); kmh = uS * 12;
    laps.frame(dt, uS); const s = laps.st.s, d = track.ahead(you.laps.st.s, s);
    if(d < 2600 || d > L - 450) pose(s, t, dt, pdt, false, secAt(s)); else { const u = uS, k = kmh; park(); uS = u; kmh = k; }   // only drawn where there is ground under it
  }
  const Q = {}, Q2 = {}, F = V(), Rt = V(), Up = V(), M4 = new T.Matrix4(), WUP = V(0, 1, 0), P1 = V(), P2 = V(), TMP = new T.Color(), skyC = {top: new T.Color(), hor: new T.Color(), fog: new T.Color(), sun: new T.Color(), ground: new T.Color()};
  const TS = Number(new URLSearchParams(location.search).get('ts')) || 1;
  function frameAt(s, roll, out){
    const q = track.at(s, out || Q); F.set(q.tx, q.slope, q.tz).normalize(); Rt.crossVectors(F, WUP).normalize(); Up.crossVectors(Rt, F).normalize();
    if(roll){ Rt.applyAxisAngle(F, roll); Up.applyAxisAngle(F, roll); } return q;
  }
  const bn = (t, sub, tone) => kit.banner(t, split ? (S[lane].label || 'Rider') + (sub ? ' · ' + sub : '') : sub || '', tone || 'gold');   // in a race, a banner says whose it is
  const say = (key, t, sub, tone) => { const k = key + '#' + P.i; if(said.has(k)) return; said.add(k); bn(t, sub, tone); };
  const paused = () => !!(S.ride && S.ride.pAt);
  function frame(dt){
    dt *= TS; clock += dt; const t = clock, pdt = paused() ? 0 : dt;
    save();    // the main player is in hand between frames: keep anything set since the last one (a new ride, a test)
    roles();   // who rides what: the page says which machines are in use
    try{ kit.dressTick(t); }catch(e){}
    simOnce = true;
    for(const p of PL){ load(p); if(p.ctl === 'human'){ sim(dt, t, pdt); simOnce = false; } else if(p.ctl === 'ai') simAI(dt, t, pdt); else park(); save(); }
    pools.forEach(p => p.step(pdt));
    // draw: one view, or two side by side when both machines are in use (the bike's on the left)
    const w = R.domElement.clientWidth, h = R.domElement.clientHeight;
    if(R.domElement.width !== Math.round(w * R.getPixelRatio()) || R.domElement.height !== Math.round(h * R.getPixelRatio())) R.setSize(w, h, false);
    R.setScissorTest(false); R.setViewport(0, 0, w, h); R.setClearColor(0x000000); R.clear();
    try{ kit.CHAT.tick(dt); }catch(e){}
    const views = split ? (PL[0].v.lane === 'bike' ? [PL[0], PL[1]] : [PL[1], PL[0]]) : [PL[0]];
    chatOk = true; views.forEach((p, i) => { load(p); draw(dt, t, i, views.length, w, h); save(); });
    R.setScissorTest(true);
    if(chatOk) try{ kit.CHAT.place(); }catch(e){}
    load(PL[0]);
  }
  /* one rider's frame: effort to speed, along the lap, the ship, what happens there, the camera */
  function sim(dt, t, pdt){
    const l = lane, Lr = S[l], fp = P.fp = !!(S.view && S.view[l] === 'fp'), cine = P.cine = !split && !!(S.view && S.view[l] === 'cine');
    if(l === 'bike') kit.bikeStep(pdt, fp ? 1 : undefined); else kit.rowStep(pdt, fp ? 1 : undefined);
    // the throttle: your effort with a little weight to it; a surge over your recent average burns the boost
    const v = Lr.who ? Math.max(0, Lr.v || 0) : 0;
    // changing machines: with both connected, stopping does not stop the ship at once. It coasts for a few seconds while you get off one and onto the other
    if(v > 1.5){ vRide = vRide ? lerp(vRide, v, Math.min(1, pdt / 3)) : v; coastArm = true; if(coastT > 0 && v > coastV * 0.9) coastT = 0; }
    else if(v < 0.8 && coastArm && pdt && S.bike.on && S.row.on && !split){ coastArm = false; coastT = 14; coastV = vRide * 0.85; }
    if(coastT > 0){ coastT -= pdt * (v > 1.5 ? 3 : 1); const n = Math.ceil(coastT); if(coastT > 0 && n !== coastN && v < 1.5){ coastN = n; pop('COASTING · ' + n, 1.2); } if(coastT <= 0){ coastT = 0; coastV = 0; coastN = 0; } }
    if(swapT > 0) swapT -= pdt;
    const vE = Math.max(v, coastT > 0 ? coastV * clamp(coastT / 3, 0, 1) : 0);   // the effort the ship flies on
    vAvg = swapT > 0 ? v : coastT > 0 ? Math.max(vAvg, v) : vAvg ? lerp(vAvg, v, Math.min(1, dt / 12)) : v;   // no boost from the changeover itself
    const wantBoost = v > Math.max(2, vAvg * 1.16) && boost > 0.06;
    if(wantBoost && !boosting && boost > 0.2){ boosting = true; sfx.play('hd-boost'); }
    if(boosting && (!wantBoost || boost <= 0.01)) boosting = false;
    if(!paused()){ if(boosting) boost = Math.max(0, boost - dt * 0.12); else boost = Math.min(1, boost + dt * (0.012 + 0.01 * clamp(v / 6, 0, 1))); }
    const base = vE > 0.3 ? 22 + 9.5 * vE : vE * 80, target = base * (boosting ? 1.35 : 1);
    uS = paused() ? uS * Math.max(0, 1 - dt * 2) : lerp(uS, target, Math.min(1, dt * (target > uS ? 1.1 : 0.7)));
    kmh = lerp(kmh, uS * 12, Math.min(1, dt * 4));   // a steady effort shows about 1000 km/h
    // along the lap
    let before = prevS; laps.frame(dt, uS, Lr.w || 0); const s = laps.st.s; if(started){ started = false; before = s; }
    const jumped = Math.min(track.ahead(prevS, s), track.ahead(s, prevS)) > 400; prevS = s; if(jumped) before = s;   // a jump (a test link, a new ride) sets nothing off
    if(S.ride && laps.st.count <= 0){ const i = Math.floor(s / SPLIT); while(curSplits.length <= i) curSplits.push(laps.st.lapT); }
    const passed = x => before <= s ? (x > before && x <= s) : (x > before || x <= s);
    const sec = secAt(s);
    stream(s, jumped || !camInit);
    // near misses: the obstacles are placed to just miss you; each one adds boost
    for(let oi = 0; oi < OBST.length; oi++){ const o = OBST[oi]; if(seen[oi] || !passed(o.s)) continue; seen[oi] = 1; const gap = Math.abs(lineAt(o.s) - o.lat) - o.r; if(gap < 3.4 && uS > 40){ boost = Math.min(1, boost + 0.15); pop('NEAR MISS +15%'); ships.snap(); sfx.play('hd-miss', {pan: clamp(o.lat - lineAt(o.s), -1, 1) * 0.8}); } }
    const {lat, roll} = pose(s, t, dt, pdt, fp, sec);
    sections(s, t, dt, pdt, passed, lat);
    camStep(dt, s, fp, cine, lat, roll);
  }
  // the ship in hand, at a place on the lap: on the racing line, hovering, banked into the weave and the bends; in the Drop it flies. Two ships side by side move apart
  function pose(s, t, dt, pdt, fp, sec){
    { const o = PL[1 - P.i], d = o.ctl === 'none' ? 1e9 : Math.abs(prog(P) - prog(o)), near = 1 - smooth(14, 45, d), SEP = 3.8; let want = (P.i ? SEP : -SEP) * near;
      if(near > 0.02){   // side by side they would not both fit past an obstacle: the pair moves over, the one on its side takes the racing line (which just misses it) and the other goes wide
        const sR = prog(P) >= prog(o) ? s : o.laps.st.s, far = Math.max(70, uS * 1.1); let best = 1e9, sd = 0;
        for(const ob of OBST){ const a = track.ahead(sR, ob.s), dd = a < far ? a : L - a < 25 ? L - a : -1; if(dd >= 0 && dd < best){ best = dd; sd = ob.sd || (ob.sd = Math.sign(ob.lat - lineAt(ob.s)) || 1); } }
        want -= sd * SEP * near; }
      const h = Math.max(0, HW(s) - 2.4), w0 = lineAt(s); want = clamp(w0 + want, -h, h) - w0;
      P.side = lerp(P.side, want, Math.min(1, dt * 3.5)); }
    const lat = lineAt(s) + P.side, dl = (lineAt(s + 6) - lineAt(s - 6)) / 12, curv = (() => { const a = track.at(s - 30, Q2), ax = a.tx, az = a.tz, b = track.at(s + 30, Q2); return ax * b.tz - az * b.tx; })();
    const air = s > EDGE && s < DROP_END ? Math.sin(Math.PI * (s - EDGE) / (DROP_END - EDGE)) : 0;
    const roll = clamp(-dl * 2.6 - curv * 2.2 + Math.sin(t * 0.9) * 0.25 * air, -0.55, 0.55);
    const q = frameAt(s, roll), fy = floorY(s), hover = 1.35 + Math.sin(t * 3.1) * 0.06 + (terW(s).jungle > 0.5 ? 0.15 : 0);
    const wet = s > EDGE && s < DROP_END ? WATER * smooth(8600, DROP_END, s) : terW(s).jungle * WATER;
    ship.position.set(q.x + q.rx * lat, HEIGHT(s) + wet + hover, q.z + q.rz * lat);
    M4.makeBasis(Rt, Up, P2.copy(F).negate()); ship.quaternion.setFromRotationMatrix(M4);
    hull.position.y = Math.sin(t * 17) * 0.015 * clamp(uS / 80, 0, 1);
    const hAbove = ship.position.y - fy; blob.visible = hAbove < 30 && sec.id !== 'hyper'; blob.position.set(ship.position.x, fy + 0.06, ship.position.z); blob.rotation.z = -track.yawOf(q.tx, q.tz); blob.material.opacity = clamp(1 - hAbove / 30, 0, 0.9); blob.scale.setScalar(1 + hAbove * 0.05);
    // the flames
    const heat = clamp(uS / 120, 0, 1.3); mats.flame.uniforms.uT.value = t; if(!P.i) mats.flame.uniforms.uHot.value = lerp(mats.flame.uniforms.uHot.value, boosting || warpK > 0.2 ? 1 : 0.15, Math.min(1, dt * 4));
    plumes.forEach((p, i) => { const len = (0.6 + heat * 3.2 + (boosting ? 2.4 : 0) + warpK * 5) * (i ? 0.9 : 1) * (0.92 + 0.08 * Math.sin(t * 40 + i)); p.m.scale.set(1 + (boosting ? 0.15 : 0), 1 + (boosting ? 0.15 : 0), len); p.glow.material.opacity = 0.35 + heat * 0.3; p.glow.material.color.setHex(boosting ? 0xdff4ff : 0xffd2a0); });
    try{ const kinds = ['pod', 'shark', 'tub'], k0 = kinds.includes(S.ship) ? S.ship : 'pod'; ships.tick(dt, t, {kind: P.rig.i ? kinds[(kinds.indexOf(k0) + 1) % 3] : k0, speed: uS, boosting, fp}); }catch(e){ if(!ships.err){ ships.err = 1; log('ship error: ' + e.message); } }
    // Give the AI's exhaust a different colour and rhythm on successive laps.
    if(P.ctl==='ai'){
      const style=(laps.st.lap-1)%3;
      const pulse=Math.sin(t*(4+style*3));
      for(const plume of plumes){
        plume.glow.material.color.setHex([0xff7549,0xbb70ff,0x38ffe1][style]);
        plume.glow.material.opacity*=.84+.16*pulse;
        plume.m.scale.z*=1+.095*pulse;
      }
    }
    engLight.intensity = 10 + heat * 30 + (boosting ? 25 : 0); engLight.distance = sec.id === 'hollow' ? 45 : 18; engLight.color.setHex(boosting ? 0x9fd0ff : 0xffb070);
    // what the ship throws up: dust on sand, spray on water (not in the air)
    if(uS > 25 && pdt && hAbove < 4){ const n = Math.min(6, Math.floor(uS / 25) + (boosting ? 2 : 0)), wetNow = terW(s).jungle > 0.5;
      for(let k = 0; k < n; k++){ const sd = k % 2 ? 1 : -1, out = sd * rr(5, 12); ship.localToWorld(P1.set(sd * rr(1.9, 2.9), -1.2, rr(1.5, 3.5)));   /* two tails from under the engines, thrown out sideways: dust dropped across the middle hangs in front of the chase camera as a haze */
        if(wetNow) spray.add(P1.x, fy + 0.1, P1.z, Rt.x * out + rr(-1, 1), rr(4, 9), Rt.z * out + rr(-1, 1), rr(0.9, 1.5), rr(0.2, 0.4), rr(1.4, 2.6), 0.4);
        else dust.add(P1.x, fy + 0.25, P1.z, Rt.x * out + rr(-1, 1), rr(0.8, 2.4), Rt.z * out + rr(-1, 1), rr(1.2, 1.8), rr(0.9, 1.3), rr(3.6, 5.2), sec.id === 'dunes' ? 0.3 : 0.17); } }
    return {lat, roll};
  }
  /* one view: the sky and light of where this player is, what they can see from there, their HUD, then the picture (all of it, or their half) */
  function draw(dt, t, vi, vn, W, H){
    const s = laps.st.s, sec = secAt(s), l = lane, Lr = S[l], fp = P.fp, cine = P.cine;
    viewSets(s);
    // the sky, fog and light follow the part of the lap you are in
    { const SK = LK('SKY'); let near = 0, far = 0, sunI = 0, hemiI = 0, expo = 0; for(const k in skyC) skyC[k].setRGB(0, 0, 0);
      for(const [qq, w] of secW(s)){ const p = SK[qq.sky] || DEF.SKY[qq.sky]; for(const k of ['top', 'hor', 'fog', 'sun', 'ground']){ TMP.setHex(p[k]); skyC[k].r += TMP.r * w; skyC[k].g += TMP.g * w; skyC[k].b += TMP.b * w; } near += p.near * w; far += p.far * w; sunI += p.sunI * w; hemiI += p.hemiI * w; expo += (p.exposure || 1) * w; }
      sky.material.uniforms.uTop.value.copy(skyC.top); sky.material.uniforms.uHor.value.copy(skyC.hor); fog.color.copy(skyC.fog); sun.color.copy(skyC.sun); hemi.groundColor.copy(skyC.ground);
      fog.near = near; fog.far = far; sun.intensity = sunI; hemi.intensity = hemiI; R.toneMappingExposure = expo;
      sun.position.set(ship.position.x + 300, ship.position.y + 500, ship.position.z + 200); sun.target.position.copy(ship.position); }
    // the streaks, around the camera, longer with speed; the warp turns them into a storm
    const kS = clamp((uS - 60) / 90, 0, 1) * 0.8 + (boosting ? 0.35 : 0) + warpK; stkMat.opacity = Math.min(0.9, kS * LK('FX').streakOpacity); streaks.visible = kS > 0.03;
    if(streaks.visible){ const len = 2 + uS * 0.09 + (boosting ? 6 : 0) + warpK * 30; cam.getWorldDirection(F); Rt.crossVectors(F, WUP).normalize(); Up.crossVectors(Rt, F).normalize();
      stk.forEach((p, i) => { p.s -= (uS + warpK * 400) * dt * 0.9 / vn; if(p.s < -12){ p.s += 130; p.a = rr(0, TAU); p.r = rr(3, 11) * (1 + warpK); }
        P1.copy(cam.position).addScaledVector(F, p.s).addScaledVector(Rt, Math.cos(p.a) * p.r).addScaledVector(Up, Math.sin(p.a) * p.r * 0.6);
        D.position.copy(P1); D.rotation.set(0, 0, 0, 'XYZ'); D.lookAt(P1.x + F.x, P1.y + F.y, P1.z + F.z); D.scale.set(1, 1, len); D.updateMatrix(); streaks.setMatrixAt(i, D.matrix); }); streaks.instanceMatrix.needsUpdate = true; }
    // things that travel with the camera: the sky dome, the moons, the stars, the far ridge
    sky.position.copy(cam.position); ridge.position.set(cam.position.x, 0, cam.position.z); ridge.visible = sec.id !== 'hyper' && sec.id !== 'hollow';
    moons.forEach((m, i) => { m.position.copy(cam.position).addScaledVector(m.userData.dir, 3500); m.lookAt(cam.position); m.visible = sec.id !== 'hollow' && (i !== 1 || sec.ter === 'scrap' || sec.id === 'hyper'); });
    stars.position.copy(cam.position); stars.material.opacity = warpK;
    if(!vi) sfx.wind(Math.min(14, uS / 9 + warpK * 6));
    (kit.tags || []).forEach(tg => { if(tg) tg.visible = !S.noTags && !fp && !cine; });
    if(popT > 0){ popT -= dt; if(popT <= 0 && hudEls.pop) hudEls.pop.style.opacity = '0'; }
    const kmhShow = kmh * (1 + warpK * warpK * 95);
    paintHud(s, kmhShow, l === 'bike' ? Lr.rpm || 0 : Lr.spm || 0, l);
    // Astra's per-frame polish
    const info = {t, dt, s, section: sec.id, speed: uS, kmh: kmhShow, boosting, warp: warpK, chase: worm.st === 'chase' && worm.owner === P, view: vi, views: vn, plain: vn > 1};   // view, views: which picture this is of how many; plain: no glow pass (a split screen)
    if(look && look.tick) try{ look.tick(ctx, info); }catch(e){ if(!ctx.tickErr){ ctx.tickErr = 1; lookErr('tick', e); } }
    // draw
    const vw = W / vn, vx = vi * vw;
    cam.aspect = vw / H; cam.updateProjectionMatrix();
    const scale = R.domElement.height / (2 * Math.tan(cam.fov * Math.PI / 360)); pools.forEach(p => { p.mat.uniforms.uScale.value = scale; });
    const rival=PL[1-P.i];
    kit.weather?.(scene,cam,laps.st,dt,ship.position,uS,{sky:sky.material.uniforms,at:track.side,floor:groundAt,sun,boost:boosting,view:vi,split:vn>1,partner:rival.ctl!=='none'?rival.rig.ship.position:null,link:1-smooth(1,12,Math.abs(prog(P)-prog(rival))),low:kit.quality===0,length:L,edge:S.circ?.sec?.left});
    let drawn = false;
    if(vn === 1){ R.setScissorTest(false); R.setViewport(0, 0, W, H); if(look && look.render) try{ drawn = !!look.render(ctx, info); }catch(e){ if(!ctx.renderErr){ ctx.renderErr = 1; lookErr('render', e); } drawn = false; } }
    else { R.setViewport(vx, 0, vw, H); R.setScissor(vx, 0, vw, H); R.setScissorTest(true); }
    if(!drawn) R.render(scene, cam);
    try{ kit.CHAT.mark({kind: fp ? 'fp' : 'chase', lane: l}, cam, vx, 0, vw, H, H); }catch(e){ chatOk = false; }
  }

  /* ---------- what happens where ---------- */
  function sections(s, t, dt, pdt, passed, lat){
    const sec = secAt(s);
    // The Cork: rocks come down off the walls ahead of you and land just off your line
    if(s > 3900 && s < EDGE - 300 && pdt && rnd() < dt * 0.9){ const sa = s + rr(160, 260), w = lineAt(sa), sd = w > 0 ? -1 : 1, latR = clamp(w + sd * rr(4, 6), -HW(sa) + 1.5, HW(sa) - 1.5), wall = sd * (HW(sa) + 4), a0 = at(sa, wall), a1 = at(sa, latR), r = rr(1.2, 2.6);
      const m = new T.Mesh(G_ROCK, mats.rock); m.scale.setScalar(r); scene.add(m);
      fallers.push({m, x0: a0.x, z0: a0.z, x1: a1.x, z1: a1.z, y0: groundAt(sa, wall) + rr(8, 18), y1: groundAt(sa, latR) + r * 0.8, t: 0, dur: rr(1.1, 1.6), done: false, spin: V(rr(-3, 3), rr(-3, 3), rr(-3, 3))}); }
    if(simOnce) for(let i = fallers.length - 1; i >= 0; i--){ const f = fallers[i]; f.t += pdt; const u = Math.min(1, f.t / f.dur);
      f.m.position.set(lerp(f.x0, f.x1, u), lerp(f.y0, f.y1, u * u) + Math.sin(u * Math.PI) * 4, lerp(f.z0, f.z1, u)); f.m.rotation.x += f.spin.x * pdt; f.m.rotation.y += f.spin.y * pdt;
      if(u >= 1 && !f.done){ f.done = true; for(let k = 0; k < 26; k++) dust.add(f.x1, f.y1, f.z1, rr(-6, 6), rr(1, 6), rr(-6, 6), rr(1, 2.4), rr(1.5, 3), rr(5, 9), 0.5); sfx.play('hd-rock', {vol: 0.7}); }
      if(f.t > f.dur + 6){ scene.remove(f.m); fallers.splice(i, 1); } }
    // THE DROP
    if(passed(EDGE - 400)) say('drop0', 'The Drop', 'Hold on', 'gold');
    if(passed(EDGE)){ sfx.play('hd-boost', {vol: 1.2}); shakeK = Math.max(shakeK, 0.6); }
    sets.falls.visible = s > EDGE - 2500 && s < DROP_END + 3000; sets.rainbow.visible = sets.falls.visible; mats.falls.uniforms.uT.value = t;
    if(sets.falls.visible && pdt && rnd() < dt * 30) for(const m of sets.falls.children){ const a = at(EDGE + rr(4, 30), m.userData.o + rr(-8, 8)); spray.add(a.x, m.userData.bot + rr(0, 6), a.z, rr(-6, 6), rr(2, 10), rr(0, 8), rr(1.5, 3), rr(4, 8), rr(14, 26), 0.35); }
    if(passed(DROP_END - 60)){ sfx.play('hd-splash'); for(let k = 0; k < 60; k++) spray.add(ship.position.x + rr(-6, 6), floorY(s) + 0.2, ship.position.z + rr(-6, 6), rr(-10, 10), rr(4, 16), rr(-10, 10), rr(0.8, 1.8), rr(1, 2), rr(3, 6), 0.6); shakeK = Math.max(shakeK, 0.8); }
    // GLOWSHROOM HOLLOW
    sets.tube.visible = s > HOL0 - 2500 && s < HOL1 + 1500;
    if(passed(HOL0 - 300)) say('hollow', 'Glowshroom Hollow', 'Push through the dark', 'cute');
    if(sec.id === 'hollow' && pdt) for(let k = 0; k < 3; k++){ const sa = s + rr(-20, 160), a = at(sa, rr(-12, 12)); spores.add(a.x, tubeY(sa) + rr(-6, 9), a.z, rr(-0.6, 0.6), rr(-0.2, 0.6), rr(-0.6, 0.6), rr(2, 4), rr(0.15, 0.35), rr(0.05, 0.2), 0.9); }
    // THE LEVIATHAN
    wormStep(s, t, dt, pdt, passed);
    // the Shelter: a tank goes up in the tunnel ahead of you, off to one side
    sets.shelter.visible = s > ARCH0 - 2000 && s < ARCH1 + 300;
    if(!boom && sec.id === 'shelter' && track.ahead(s, BOOM_S) < 230 && track.ahead(s, BOOM_S) > 120){ const w = lineAt(BOOM_S), sd = w > 0 ? -1 : 1, a = at(BOOM_S, clamp(w + sd * 7, -HW(BOOM_S) + 2, HW(BOOM_S) - 2)); boom = {x: a.x, y: groundAt(BOOM_S, 0) + 3, z: a.z, t: 0}; sfx.play('hd-boom'); kit.flash(0.35); }
    if(boom && boom.t > 9) boom = null;   // done: the next one through sets off another
    if(boom && simOnce){ boom.t += pdt; const u = boom.t; fireball.visible = u < 3.2; fireball.position.set(boom.x, boom.y + u * 1.5, boom.z); fireball.scale.setScalar(2 + u * 6); mats.fireball.uniforms.uT.value = t; mats.fireball.uniforms.uA.value = Math.max(0, 1 - u / 3.2) * 0.9;
      if(u < 1.2) for(let k = 0; k < 10; k++){ sparks.add(boom.x, boom.y, boom.z, rr(-18, 18), rr(4, 22), rr(-18, 18), rr(0.6, 1.4), 0.4, 0.15, 1); fireP.add(boom.x + rr(-2, 2), boom.y + rr(-1, 3), boom.z + rr(-2, 2), rr(-4, 4), rr(2, 7), rr(-4, 4), rr(0.8, 1.6), rr(2, 4), rr(6, 10), 0.8); } }
    // THE HYPER GATE and the warp
    sets.gate.visible = s > GATE - 2500 || s < 200; mats.membrane.uniforms.uT.value = t;
    if(passed(GATE - 700)) say('gate', 'Hyper Gate', 'Sprint through it', 'gold');
    if(passed(GATE)){ sfx.play('hd-warp'); kit.flash(0.6); shakeK = 1; }
    warpK = sec.id === 'hyper' ? smooth(GATE, GATE + 160, s) * (1 - smooth(LAP - 120, LAP - 10, s)) : 0;
    sets.warp.visible = warpK > 0.01; mats.warp.uniforms.uA.value = warpK; mats.warp.uniforms.uT.value = t; if(simOnce || warpK > 0.01) mats.warp.uniforms.uS.value += dt * (0.6 + uS * 0.012);
    sets.planet.visible = warpK > 0.01; if(sets.planet.visible) sets.planet.rotation.y += dt * 0.05;
    if(passed(LAP - 40)){ kit.flash(1); sfx.play('hd-boost', {vol: 0.8}); }
  }
  function wormStep(s, t, dt, pdt, passed){
    const w = worm, inDunes = s > WORM0 - 200 && s < WORM1 + 400;
    if(w.owner && w.owner !== P) return;   // there is one Leviathan: it is after whoever woke it
    if(!inDunes){ if(w.st !== 'idle') wormReset(); return; }
    if(passed(WORM0 - 300)) say('storm', 'Sandstorm', 'Something is moving under the sand…', 'cute');
    if(w.st === 'idle' && s > WORM0 + 250 && s < WORM0 + 1500){ w.st = 'arc'; w.owner = P; w.t = 0; w.sa = s + 330; w.trail.length = 0; w.g.visible = true; sfx.play('hd-roar'); shakeK = 1; bn('LEVIATHAN!', 'Sprint!', 'gold'); }
    if(w.st === 'idle' || w.st === 'done') return;
    w.t += pdt;
    const head = WH; let sandAt = null;
    if(w.st === 'arc' || w.st === 'leap'){
      const dur = w.st === 'arc' ? 6 : 5.5, u = Math.min(1.2, w.t / dur), sd = w.st === 'arc' ? 1 : -1, sA = w.sa + (1 - 2 * u) * 40, a = at(sA, sd * lerp(75, -75, u)), fl = floorBase(sA);
      head.set(a.x, fl - 14 + 82 * Math.sin(Math.PI * clamp(u, 0, 1)), a.z);
      if((u > 0.04 && u < 0.14) || (u > 0.86 && u < 0.96)) sandAt = head;
      if(u >= 1.2){ if(w.st === 'arc'){ w.st = 'under'; w.t = 0; } else { w.st = 'done'; w.g.visible = false; } }
    } else if(w.st === 'under'){
      if(w.trail.length) head.copy(w.trail[0]); head.y -= 40 * dt;
      if(w.t > 2.5){ w.st = 'chase'; w.t = 0; w.gap = 45; w.hold = 6; w.trail.length = 0; sfx.play('hd-roar'); shakeK = 0.8; pop('IT\u2019S BEHIND YOU', 2.5); }
    } else if(w.st === 'chase'){
      const pace = uS > 5 ? uS : 0, uW = lerp(95, pace, 0.75); w.gap = clamp(w.gap + (pace - uW) * pdt, 0, 400);   /* it keeps pace with you: a sprint pulls away slowly, a steady effort gets caught in about 10 s */
      const sh = s - w.gap, a = at(sh, lineAt(sh) + Math.sin(t * 0.8) * 7), fl = floorBase(sh); head.set(a.x, fl + 4 + 3.5 * Math.sin(t * 1.6), a.z); if(rnd() < 0.5) sandAt = head;
      if(w.gap < 12 && clock > w.caught){ w.caught = clock + 6; boost = 0; boosting = false; kit.flash(0.7); shakeK = 1.2; sfx.play('hd-roar'); pop('CAUGHT! IT TOOK YOUR BOOST', 2.5); w.gap = 45; w.hold = 4; }
      if(w.gap < 28 && clock > w.pursOk){ w.pursOk = clock + 14; w.hold = Math.max(w.hold, 4); }
      if(w.gap > 170){ w.st = 'leap'; w.t = 0; w.sa = s + 380; w.trail.length = 0; bn('Escaped!', 'It gave up', 'gold'); }
      else if(s > WORM1 - 500){ w.st = 'leap'; w.t = 0; w.sa = s + 380; w.trail.length = 0; sfx.play('hd-roar'); bn('Made it!', 'One last leap…', 'gold'); }
      if(pdt && rnd() < dt * 0.25) sfx.play('hd-rock', {vol: 0.5});
    }
    if(w.st !== 'done'){ wormTrail(head); wormPose(); w.hold = Math.max(0, w.hold - dt);
      // the jaws work; sand pours off the body where it breaks the surface
      w.teeth.scale.setScalar(1 + 0.15 * Math.sin(t * 6)); w.teeth.rotation.z += dt * 0.6;
      if(sandAt && pdt) for(let k = 0; k < 14; k++) sand.add(sandAt.x + rr(-6, 6), sandAt.y + rr(-2, 4), sandAt.z + rr(-6, 6), rr(-12, 12), rr(6, 22), rr(-12, 12), rr(1.2, 2.4), rr(2, 4), rr(8, 14), 0.8);
      const gy = floorBase(s);
      if(pdt) for(let i = 4; i < SEGS; i += 5){ const m = w.seg[i]; if(Math.abs(m.position.y - gy) < m.userData.r && rnd() < 0.5) sand.add(m.position.x + rr(-3, 3), gy + 0.5, m.position.z + rr(-3, 3), rr(-4, 4), rr(3, 9), rr(-4, 4), rr(0.8, 1.6), rr(1.5, 3), rr(5, 9), 0.6); }
      // the closer it is, the more the picture shakes
      const d = ship.position.distanceTo(w.seg[0].position); shakeK = Math.max(shakeK, clamp(1 - d / 120, 0, 1) * 0.7); }
  }

  function camStep(dt, s, fp, cine, lat, roll){
    let fov;
    shakeK = Math.max(0, shakeK - dt * 0.8);
    if(fp && machine){
      const eye = lane === 'row' && kit.boatEye ? P1.set(0, kit.boatEye.y + 0.05, lerp(0.05, kit.boatEye.z, 0.7) - 0.1) : P1.copy(MOUNT.bike.eye);
      machine.updateMatrixWorld(true); machine.localToWorld(eye); tPos.copy(eye);
      frameAt(s, roll); tLook.copy(tPos).addScaledVector(F, 40).addScaledVector(Up, -2.5);
      cPos.copy(tPos); cLook.lerp(tLook, camInit ? Math.min(1, dt * 10) : 1); cUp.copy(Up); fov = 72 + clamp(uS / 150, 0, 1) * 14 + warpK * 22;
    } else if(cine){
      const o = {clock, dt, s, v: uS / 12, scale: 2.2, narrow: (s > ARCH0 && s < ARCH1) || (s > 3900 && s < EDGE) || (s > HOL0 && s < HOL1) || warpK > 0.1, sprint: boosting, lift: 0.8,
        at: (ss, r, u, out) => { const p = track.at(ss, out || {}); const lt = lineAt(ss) + r; p.x += p.rx * lt; p.z += p.rz * lt; p.y = HEIGHT(ss) + 1.3 + u; return p; },
        chaser: worm.st === 'chase' ? worm.seg[0].position : null, orbit: false,
        spots: [boom ? {o: fireball, r: 10, until: clock + 3} : null, worm.g.visible ? {o: worm.seg[0], r: 20, until: clock + 3} : null].filter(Boolean)};
      const sh = cineDir.step(o); tPos.copy(sh.pos); tLook.copy(sh.look); fov = sh.fov;
      cPos.copy(tPos); cLook.copy(tLook); cUp.set(0, 1, 0);
    } else if(s > EDGE + 5 && s < 8050){
      // the Drop: hold a wide shot from the cliff edge as you fly out over the valley
      const a = at(EDGE - 40, 3); tPos.set(a.x, floorBase(EDGE - 40) + 4.5, a.z); tLook.copy(ship.position);
      cPos.copy(tPos); cLook.lerp(tLook, camInit ? Math.min(1, dt * 6) : 1); cUp.set(0, 1, 0); fov = 50;
    } else if(worm.hold > 0 && worm.g.visible && worm.owner === P){
      // the Leviathan: a few seconds looking back past you at it
      const a = at(s + 15, lat + 4); tPos.set(a.x, ship.position.y + 3.6, a.z); tLook.copy(ship.position).lerp(worm.seg[0].position, 0.45);
      cPos.copy(tPos); cLook.lerp(tLook, camInit ? Math.min(1, dt * 8) : 1); cUp.set(0, 1, 0); fov = 62;
    } else {
      // the chase: low behind the ship, tied to the track (never trailing), leaning a little with it
      const motion=split ? .55 : 1, canyon=1-smooth(3500,3900,s);
      const skim=motion*smooth(65,145,uS)*(canyon+smooth(DROP_END,9250,s)*(1-smooth(12600,HOL0,s)));
      // Carry the exit move over the lap seam, clear of the start countdown.
      const exit=motion*(s>GATE ? smooth(LAP-340,LAP-60,s) : laps.st.lap>1 ? 1-smooth(0,290,s) : 0);
      frameAt(s, roll * (.35+.13*canyon*motion)); const back = 7.2 + 2*exit + clamp(uS / 150, 0, 1) * 1.6 - (boosting ? 0.8 : 0);
      latC = camInit ? lerp(latC, (lineAt(s - back) + P.side) * 0.75 + lat * 0.25, Math.min(1, dt * 5)) : lat; hC = camInit ? lerp(hC, ship.position.y + 2.1 - .68*skim + 1.5*exit, Math.min(1, dt * 6)) : ship.position.y + 2.1;
      const fq = track.at(s - back, Q2); tPos.set(fq.x + fq.rx * latC, Math.max(floorY(s - back) + 1.5, hC), fq.z + fq.rz * latC);
      tLook.copy(ship.position).addScaledVector(F, 24).addScaledVector(Up, 1.4);
      cPos.copy(tPos); cLook.copy(tLook);
      cUp.lerp(Up, Math.min(1, dt * 4)).normalize(); fov = 62 + clamp(uS / 150, 0, 1) * 16 + (boosting ? 8 : 0) + warpK * 26 + 4*exit;
      fov+=motion*lensPull(cam,uS/150,paused()?0:dt,!camInit||!!spy||!!laps.st.jumped);
    }
    camInit = true; fovNow = lerp(fovNow, fov, Math.min(1, dt * 3));
    if(spy){ ship.updateMatrixWorld(true); cPos.copy(ship.localToWorld(P1.copy(spy.p))); cLook.copy(ship.localToWorld(P2.copy(spy.l))); cUp.set(0, 1, 0); fovNow = spy.fov || 40; }
    shakeT += dt; const sh = ((fp ? 0.012 : 0.03) * clamp((uS - 70) / 80, 0, 1) * (boosting ? 1.8 : 1) + shakeK * 0.18) * (spy ? 0 : 1);
    cam.position.copy(cPos).add(P2.set(Math.sin(shakeT * 37) * sh, Math.sin(shakeT * 43 + 1) * sh, 0)); cam.up.copy(cUp); cam.lookAt(cLook); cam.fov = fovNow;
  }
  stream(0, true);
  log('Built: ' + OBST.length + ' obstacles, ' + NCH + ' ground strips of ' + CH + ' m');
  return {enter, leave, frame, scene, track, laps: LAPS0, api: {get cam(){ return PL[0].cam; }, get ship(){ return PL[0].rig.ship; }, get ships(){ return PL[0].rig.ships; }, players: PL, get split(){ return split; }, OBST, worm, sets, mats, chunks, ctx, get speed(){ return uS; }, get kmh(){ return kmh; }, get boost(){ return boost; }, get boosting(){ return boosting; }, get lane(){ return lane; }, get warp(){ return warpK; }, set boost(v){ boost = v; },
    set spy(v){ spy = v ? {p: V(...v.p), l: V(...v.l), fov: v.fov} : null; }, secAt}};
}
