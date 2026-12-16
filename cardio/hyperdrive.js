/* Hyperdrive (sample): one rider at hyperspeed in a rocket-boosted pod racer, on the bike or the rower, whichever you are on.
   Your character sits in the open cockpit on top, still pedalling or rowing; your effort is the throttle and a hard surge burns the boost.
   A short test lap, about 90 seconds: Blind Basin and The Cork (a slot canyon where rocks come down), Braided River and Canopy Run
   (a jungle river under the trees), Iron Breeze and Shelter (a scrapyard of giant rusted tanks and a tunnel of arches).
   Built from the cardio page's own pieces (the kit) and the shared circuit code. */
import {clamp, lerp, smooth, monotone, makeTrack, particles, makeLaps, miniMap, director} from './circuit.js';

export default function hyperdrive(kit){
  const {T, R, S, CARDIO, sfx} = kit;
  const TAU = Math.PI * 2, $ = id => document.getElementById(id);
  const rnd = (() => { let s = 77; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
  const rr = (a, b) => a + rnd() * (b - a), pick = a => a[Math.floor(rnd() * a.length)];
  const log = m => CARDIO.log('Hyperdrive: ' + m);
  const V = (x, y, z) => new T.Vector3(x, y, z);
  // value noise, for rock, dunes and colour
  const hsh = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
  const vn = (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = hsh(i, j), b = hsh(i + 1, j), c = hsh(i, j + 1), d = hsh(i + 1, j + 1), su = u * u * (3 - 2 * u), sv = v * v * (3 - 2 * v); return lerp(lerp(a, b, su), lerp(c, d, su), sv); };
  const fbm = (x, y) => vn(x, y) * 0.55 + vn(x * 2.1, y * 2.1) * 0.3 + vn(x * 4.3, y * 4.3) * 0.15;

  /* ---------- the lap ---------- */
  const PTS = [[0, 0], [300, -80], [650, -60], [950, 80], [1150, 320], [1100, 620], [900, 820], [600, 900], [300, 860], [0, 760], [-260, 620], [-420, 380], [-380, 120], [-200, 30]];
  const LAP = 9000;
  const SECTORS = [
    {name: 'Blind Basin', from: 0, effort: 'Steady', color: '#e0a15c'},
    {name: 'The Cork', from: 1700, effort: 'Push', say: 'Push: rocks coming down', color: '#c8693a'},
    {name: 'Braided River', from: 3000, effort: 'Steady', color: '#5fc8b5'},
    {name: 'Canopy Run', from: 4500, effort: 'Push', color: '#7fd35a'},
    {name: 'Iron Breeze', from: 6000, effort: 'Steady', color: '#b08cff'},
    {name: 'Shelter', from: 7700, effort: 'Sprint', say: 'Sprint: through the shelter', color: '#ff8a3a'}
  ];
  const HEIGHT = monotone([[0, 0], [900, -6], [1800, -14], [2500, -8], [3000, 0], [6000, 0], [6600, 8], [7200, 2], [7700, 10], [8900, 1], [9000, 0]]);
  const track = makeTrack(T, {pts: PTS, lap: LAP, height: HEIGHT, half: () => 12});
  const {L, N} = track;
  // how much of each world you are in: canyon, jungle, scrapyard (blended over 200 m at the joins)
  const zones = s => { s = track.wrap(s); const j = smooth(2900, 3100, s) * (1 - smooth(5900, 6100, s)), k = smooth(5900, 6100, s) * (1 - smooth(8800, 9000, s)); return [Math.max(0, 1 - j - k), j, k]; };
  const zoneOf = s => { const z = zones(s); return z[0] >= z[1] && z[0] >= z[2] ? 0 : z[1] >= z[2] ? 1 : 2; };
  // half the width of the racing line's channel
  const HW = s => { const [c, j, k] = zones(s), cork = smooth(1650, 1800, s) * (1 - smooth(2900, 3000, s)); return c * lerp(11, 8.5, cork) + j * 13 + k * 14; };
  // the racing line weaves from side to side; everything on the floor is placed to just miss it
  const W = new Float32Array(N + 1);
  for(let i = 0; i <= N; i++){ const s = i * L / N; W[i] = 0.42 * HW(s) * Math.sin(s / 165 + Math.sin(s / 520) * 1.4) * smooth(0, 300, s) * (1 - smooth(8700, 9000, s)); }
  const lineAt = s => { const f = track.wrap(s) * N / L, i = Math.min(N - 1, Math.floor(f)); return lerp(W[i], W[i + 1], f - i); };
  // the floor under the racing line: water in the jungle sits a little lower
  const WATER = -0.3;
  const floorY = s => { const q = track.at(s), j = zones(s)[1]; return q.y + j * WATER; };

  /* ---------- the world ---------- */
  const scene = new T.Scene();
  const fog = new T.Fog(0xf1c58a, 60, 1500); scene.fog = fog;
  const hemi = new T.HemisphereLight(0xcfe3ff, 0x5a3c28, 1.1); scene.add(hemi);
  const sun = new T.DirectionalLight(0xfff0d8, 2.2); sun.position.set(300, 500, 200); scene.add(sun); scene.add(sun.target);
  const ZSKY = [
    {top: new T.Color(0x5d8fd6), hor: new T.Color(0xf3c38c), fog: new T.Color(0xe9b47c), sun: new T.Color(0xffe2b8), hemiG: new T.Color(0x6b3f25)},
    {top: new T.Color(0x6aa6dc), hor: new T.Color(0xd8e8e0), fog: new T.Color(0xa9c4bc), sun: new T.Color(0xfff6e0), hemiG: new T.Color(0x2e4a26)},
    {top: new T.Color(0x2c2058), hor: new T.Color(0xe6a07a), fog: new T.Color(0x9b7a8c), sun: new T.Color(0xffc49a), hemiG: new T.Color(0x3b2a30)}
  ];
  const sky = new T.Mesh(new T.SphereGeometry(4000, 24, 16), new T.ShaderMaterial({side: T.BackSide, depthWrite: false, fog: false,
    uniforms: {uTop: {value: new T.Color()}, uHor: {value: new T.Color()}},
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform vec3 uTop; uniform vec3 uHor; varying vec3 vP; void main(){ float h = clamp(vP.y, 0.0, 1.0); gl_FragColor = vec4(mix(uHor, uTop, pow(h, 0.55)), 1.0); }'}));
  sky.renderOrder = -1; scene.add(sky);
  // moons hang in the sky in fixed directions
  const moonTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d');
    const g = x.createRadialGradient(100, 96, 20, 128, 128, 126); g.addColorStop(0, '#f6f2ea'); g.addColorStop(0.7, '#cfc8c0'); g.addColorStop(1, '#a9a2a0'); x.fillStyle = g; x.beginPath(); x.arc(128, 128, 124, 0, TAU); x.fill();
    for(let i = 0; i < 26; i++){ const r = rr(4, 18), a = rr(0, TAU), d = rr(0, 100); x.fillStyle = 'rgba(120,110,110,' + rr(0.12, 0.3).toFixed(2) + ')'; x.beginPath(); x.arc(128 + Math.cos(a) * d, 128 + Math.sin(a) * d, r, 0, TAU); x.fill(); }
    x.globalCompositeOperation = 'destination-in'; const m = x.createRadialGradient(128, 128, 118, 128, 128, 128); m.addColorStop(0, 'rgba(0,0,0,1)'); m.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = m; x.fillRect(0, 0, 256, 256);
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t; })();
  const moons = [[0.55, 0.32, -0.77, 420, 0.75], [-0.3, 0.5, -0.81, 200, 0.6], [0.8, 0.18, 0.57, 300, 0.7]].map(([x, y, z, r, a]) => {
    const m = new T.Mesh(new T.PlaneGeometry(r, r), new T.MeshBasicMaterial({map: moonTex, transparent: true, opacity: a, depthWrite: false, fog: false})); m.userData.dir = V(x, y, z).normalize(); m.renderOrder = 0; scene.add(m); return m; });

  // the ground: one long strip along the lap, its cross-section a canyon, a river bank or dunes
  const O = [-900, -500, -260, -150, -110, -80, -60, -46, -36, -29, -24, -20, -17, -14.5, -12.5, -10.8, -9.4, -8, -6, -4, -2, 0];
  for(let i = O.length - 2; i >= 0; i--) O.push(-O[i]);
  function prof(s, o){
    const a = Math.abs(o), h = HW(s), [c, j, k] = zones(s), n = fbm(s * 0.02 + (o > 0 ? 50 : 0), a * 0.05);
    const cork = smooth(1650, 1800, s) * (1 - smooth(2900, 3000, s));
    const wallH = (46 + 22 * fbm(s * 0.004, o > 0 ? 3 : 7)) * (1 + cork * 0.35);
    const cy = a < h ? 0.3 * n : a < h + 3.5 ? lerp(0.3, 14, (a - h) / 3.5) + n * 3 : a < 300 ? Math.min(wallH, 14 + (a - h - 3.5) * 2.4) + n * 6 : wallH + (a - 300) * 0.02;
    const jy = a < h + 1 ? -1.4 : a < h + 7 ? lerp(-1.4, 2.6, (a - h - 1) / 6) + n : a < 300 ? 2.6 + (a - h - 7) * 0.05 + n * 2.2 : 16 + (a - 300) * 0.06 + n * 30;
    const ky = a < h ? 0.2 * n : a < 300 ? (a - h) * 0.06 + 5 * fbm(s * 0.01, a * 0.03) * smooth(h, h + 30, a) : 14 + (a - 300) * 0.05 + n * 40;
    return c * cy + j * jy + k * ky;
  }
  const C0 = new T.Color(), C1 = new T.Color(), CC = new T.Color(), JC = new T.Color();
  const SAND = [new T.Color(0xb8693a), new T.Color(0xdc9c5c), new T.Color(0x8e4b2c), new T.Color(0xe9b47a)];
  function colAt(s, o, y, out){
    const a = Math.abs(o), h = HW(s), [c, j, k] = zones(s), n = fbm(s * 0.03 + 9, a * 0.09);
    // canyon: bands of sandstone; jungle: mud by the water, moss and grass above; scrapyard: sand with dark scars
    const band = 0.5 + 0.5 * Math.sin(y * 0.42 + n * 3);
    C0.copy(SAND[0]).lerp(SAND[1], band).lerp(SAND[2], n * 0.5); if(a < h) C0.lerp(SAND[3], 0.3).lerp(SAND[2], smooth(0.45, 0.8, fbm(s * 0.045, o * 0.35)) * 0.55);
    const cc = CC.copy(C0);
    C0.setRGB(0.3, 0.26, 0.2); if(a > h + 1) C0.lerp(C1.setRGB(0.42, 0.33, 0.21), smooth(h + 1, h + 4, a)).lerp(C1.setRGB(0.22, 0.4, 0.16), smooth(h + 4, h + 10, a) * (0.6 + n * 0.5));
    const jc = JC.copy(C0);
    C0.setRGB(0.58, 0.49, 0.43).lerp(C1.setRGB(0.33, 0.27, 0.26), smooth(0.5, 0.8, n)); if(a < h) C0.lerp(C1.setRGB(0.44, 0.38, 0.36), 0.45).lerp(C1.setRGB(0.25, 0.21, 0.21), smooth(0.5, 0.8, fbm(s * 0.05, o * 0.3)) * 0.6);
    return out.setRGB(cc.r * c + jc.r * j + C0.r * k, cc.g * c + jc.g * j + C0.g * k, cc.b * c + jc.b * j + C0.b * k);
  }
  const STEP = 5, ROWS = Math.round(L / STEP), COLS = O.length;
  const ground = (() => {
    const pos = new Float32Array((ROWS + 1) * COLS * 3), col = new Float32Array((ROWS + 1) * COLS * 3), idx = [], q = {}, cl = new T.Color();
    for(let r = 0; r <= ROWS; r++){ const s = (r % ROWS) * STEP; track.at(s, q);
      for(let c = 0; c < COLS; c++){ const o = O[c], y = q.y + prof(s, o), i = (r * COLS + c) * 3; pos[i] = q.x + q.rx * o; pos[i + 1] = y; pos[i + 2] = q.z + q.rz * o; colAt(s, o, y - q.y, cl); col[i] = cl.r; col[i + 1] = cl.g; col[i + 2] = cl.b; } }
    for(let r = 0; r < ROWS; r++) for(let c = 0; c < COLS - 1; c++){ const a = r * COLS + c, b = a + COLS; idx.push(a, b, a + 1, a + 1, b, b + 1); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('color', new T.BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
    const m = new T.Mesh(g, new T.MeshStandardMaterial({vertexColors: true, flatShading: true, roughness: 0.95, metalness: 0})); m.frustumCulled = false; scene.add(m); return m; })();
  // a ribbon along the lap between two offsets, at a height above the track
  function ribbon(s0, s1, o0, o1, up, mat, step = 4){
    const pos = [], uv = [], idx = [], q = {}; let n = 0;
    for(let s = s0; s <= s1; s += step){ track.at(s, q); pos.push(q.x + q.rx * o0, q.y + up, q.z + q.rz * o0, q.x + q.rx * o1, q.y + up, q.z + q.rz * o1); uv.push(0, s / 40, 1, s / 40); if(n) idx.push(n * 2 - 2, n * 2, n * 2 - 1, n * 2 - 1, n * 2, n * 2 + 1); n++; }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    const m = new T.Mesh(g, mat); m.frustumCulled = false; scene.add(m); return m;
  }
  // the river: glassy, with long streaks that rush past
  const waterTex = (() => { const c = document.createElement('canvas'); c.width = 64; c.height = 512; const x = c.getContext('2d'); x.fillStyle = '#3f8f96'; x.fillRect(0, 0, 64, 512);
    for(let i = 0; i < 90; i++){ x.fillStyle = 'rgba(220,255,250,' + rr(0.05, 0.3).toFixed(2) + ')'; x.fillRect(rr(0, 64), rr(0, 512), rr(1, 3), rr(20, 90)); }
    const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.colorSpace = T.SRGBColorSpace; return t; })();
  const water = ribbon(2900, 6100, -22, 22, WATER, new T.MeshStandardMaterial({map: waterTex, color: 0x2a7884, roughness: 0.18, metalness: 0.25, transparent: true, opacity: 0.94}));

  /* ---------- props: instanced, a set per world so the far ones can switch off ---------- */
  const groups = [new T.Group(), new T.Group(), new T.Group()]; groups.forEach(g => scene.add(g));
  const RANGES = [[8800, 3200], [2800, 6200], [5800, 9200]];
  const D = new T.Object3D();
  function inst(geo, mat, list, g, colors){
    const m = new T.InstancedMesh(geo, mat, Math.max(1, list.length)); m.count = list.length;
    list.forEach((it, i) => { D.position.set(it.x, it.y, it.z); D.rotation.set(it.rx || 0, it.ry || 0, it.rz || 0, it.order || 'YXZ'); D.scale.set(it.sx, it.sy, it.sz); D.updateMatrix(); m.setMatrixAt(i, D.matrix); if(colors) m.setColorAt(i, it.c); });
    if(colors && m.instanceColor) m.instanceColor.needsUpdate = true; m.frustumCulled = false; g.add(m); return m;
  }
  const q0 = {}, at = (s, o, up) => { const p = track.at(s, {}); return {x: p.x + p.rx * o, y: p.y + (up || 0), z: p.z + p.rz * o, yaw: track.yawOf(p.tx, p.tz), p}; };
  const groundAt = (s, o) => track.at(s, q0).y + prof(s, o);
  const rockGeo = new T.IcosahedronGeometry(1, 1), rockMat = new T.MeshStandardMaterial({flatShading: true, roughness: 0.9, color: 0xffffff});
  // obstacles on the floor: each just misses the racing line, on the far side from where you will be
  const OBST = [];
  for(let s = 420; s < L - 250; s += rr(150, 230)){ const z = zoneOf(s); if(z === 2 && s > 7700) continue; const w = lineAt(s), h = HW(s), side = w > 0.4 ? -1 : w < -0.4 ? 1 : (rnd() < 0.5 ? -1 : 1), r = z === 1 ? rr(1.1, 1.8) : rr(1.2, 2.2);
    const lat = clamp(w + side * (r + rr(1.6, 3.2)), -h + r * 0.5, h - r * 0.5); if(Math.abs(lat - w) - r < 0.8) continue; OBST.push({s, lat, r, z, seen: false}); }
  // the canyon: boulders on the walls, rock pillars, natural arches overhead
  { const rocks = [], g = groups[0], c = new T.Color();
    for(let s = 0; s < L; s += 7){ const [cz] = zones(s); if(cz < 0.5) continue; for(const sd of [-1, 1]){ if(rnd() < 0.7) continue; const o = sd * (HW(s) + rr(1.5, 8)), sc = rr(1, 4.5); rocks.push({x: 0, y: 0, z: 0, ...(() => { const a = at(s, o); return {x: a.x, z: a.z}; })(), y: groundAt(s, o) + sc * 0.3, sx: sc * rr(0.8, 1.4), sy: sc * rr(0.6, 1.1), sz: sc * rr(0.8, 1.4), ry: rr(0, TAU), rx: rr(-0.4, 0.4), c: c.setHSL(rr(0.04, 0.07), rr(0.45, 0.6), rr(0.32, 0.5)).clone()}); } }
    for(let s = 0; s < L; s += 9){ const [cz, , kz] = zones(s); if(cz + kz < 0.5) continue; const o = rr(-HW(s) + 0.5, HW(s) - 0.5); if(Math.abs(o - lineAt(s)) < 1.6) continue; const a = at(s, o), sc = rr(0.12, 0.35);
      rocks.push({x: a.x, y: groundAt(s, o) + sc * 0.2, z: a.z, sx: sc * 1.4, sy: sc * 0.6, sz: sc, ry: rr(0, TAU), c: c.setHSL(0.05, 0.4, rr(0.18, 0.3)).clone()}); }   // pebbles on the floor: something to rush past
    for(const o of OBST) if(o.z === 0){ const a = at(o.s, o.lat); rocks.push({x: a.x, y: groundAt(o.s, o.lat) + o.r * 1.1, z: a.z, sx: o.r, sy: o.r * rr(1.6, 2.6), sz: o.r, ry: rr(0, TAU), c: c.setHSL(0.05, 0.55, 0.38).clone()}); }
    inst(rockGeo, rockMat, rocks, g, true);
    const arch = new T.TorusGeometry(1, 0.22, 7, 18, Math.PI), archMat = new T.MeshStandardMaterial({color: 0xb4683a, flatShading: true, roughness: 0.95});
    [520, 1180, 1990, 2420, 2780].forEach(s => { const a = at(s, 0), h = HW(s) + 9; const m = new T.Mesh(arch, archMat); m.position.set(a.x, a.p.y - 2, a.z); m.rotation.set(0, a.yaw, 0); m.scale.set(h, h * rr(1.5, 2.1), h * 0.9); g.add(m); }); }
  // the jungle: trees on both banks, some leaning out over the river, rocks in the water with warning lights
  { const g = groups[1], trunks = [], crowns = [], c = new T.Color(), stones = [], lamps = [];
    for(let s = 2850; s < 6150; s += 5.5){ const [, jz] = zones(s); if(jz < 0.4) continue;
      for(const sd of [-1, 1]){ if(rnd() < 0.3) continue; const lean = rnd() < 0.28, o = sd * (lean ? HW(s) + rr(2, 4) : HW(s) + rr(5, 70)), a = at(s, o), base = groundAt(s, o) - 0.5, h = lean ? rr(16, 24) : rr(8, 20), tilt = lean ? sd * rr(0.35, 0.6) : rr(-0.1, 0.1);
        const yaw = a.yaw; // lean toward the river: tilt about the track's forward axis
        trunks.push({x: a.x, y: base, z: a.z, sx: rr(0.5, 0.9), sy: h, sz: rr(0.5, 0.9), ry: yaw, rz: tilt, order: 'YZX'});
        const tx = a.x + a.p.rx * (-Math.sin(tilt) * h), tz = a.z + a.p.rz * (-Math.sin(tilt) * h), ty = base + Math.cos(tilt) * h;
        for(let k = 0; k < (lean ? 3 : 2); k++){ const sc = rr(3, lean ? 7 : 6); crowns.push({x: tx + rr(-2, 2), y: ty + rr(-1.5, 2), z: tz + rr(-2, 2), sx: sc * rr(1, 1.5), sy: sc * rr(0.55, 0.8), sz: sc * rr(1, 1.5), ry: rr(0, TAU), c: c.setHSL(rr(0.22, 0.33), rr(0.45, 0.65), rr(0.2, 0.36)).clone()}); }
      } }
    const trunkGeo = new T.CylinderGeometry(0.55, 1, 1, 6); trunkGeo.translate(0, 0.5, 0);
    inst(trunkGeo, new T.MeshStandardMaterial({color: 0x5b4330, flatShading: true, roughness: 1}), trunks, g);
    inst(new T.IcosahedronGeometry(1, 1), new T.MeshStandardMaterial({flatShading: true, roughness: 0.9, color: 0xffffff}), crowns, g, true);
    for(const o of OBST) if(o.z === 1){ const a = at(o.s, o.lat); stones.push({x: a.x, y: floorY(o.s) - 0.2, z: a.z, sx: o.r * 1.3, sy: o.r * 0.9, sz: o.r * 1.2, ry: rr(0, TAU), c: c.setHSL(0.08, 0.12, rr(0.25, 0.38)).clone()});
      for(const k of [-1, 1]) lamps.push({x: a.x + a.p.tx * k * 0.6, y: floorY(o.s) + o.r * 0.7, z: a.z + a.p.tz * k * 0.6, sx: 0.35, sy: 0.2, sz: 1.2, ry: a.yaw}); }
    inst(rockGeo, rockMat, stones, g, true);
    inst(new T.BoxGeometry(1, 1, 1), new T.MeshBasicMaterial({color: 0xff7a2a}), lamps, g); }
  // the scrapyard: giant rusted tanks half in the sand, the ribs of wrecks, debris on the floor, and the Shelter's tunnel of arches
  const rustTex = (() => { const c = document.createElement('canvas'); c.width = 512; c.height = 128; const x = c.getContext('2d');
    const cols = ['#8e3f22', '#b45a2c', '#6b2e1c', '#c9763c', '#e6d2b0', '#a8452a']; let px = 0; while(px < 512){ const w = rr(10, 60); x.fillStyle = pick(cols); x.fillRect(px, 0, w, 128); px += w; }
    for(let i = 0; i < 400; i++){ x.fillStyle = 'rgba(40,20,10,' + rr(0.05, 0.25).toFixed(2) + ')'; x.fillRect(rr(0, 512), rr(0, 128), rr(2, 14), rr(2, 30)); }
    x.fillStyle = 'rgba(255,240,210,.5)'; for(let i = 0; i < 6; i++) x.fillRect(rr(0, 512), rr(40, 90), rr(30, 80), 6);
    const t = new T.CanvasTexture(c); t.wrapS = T.RepeatWrapping; t.colorSpace = T.SRGBColorSpace; return t; })();
  const ARCH0 = 7780, ARCH1 = 8880;
  { const g = groups[2], tanks = [], ribs = [], junk = [], c = new T.Color();
    for(let s = 5950; s < 9050; s += rr(28, 60)){ if(zones(s)[2] < 0.4 || (s > ARCH0 - 40 && s < ARCH1 + 40)) continue; const sd = rnd() < 0.5 ? -1 : 1, near = rnd() < 0.35, o = sd * (HW(s) + (near ? rr(9, 18) : rr(20, 120))), a = at(s, o), r = near ? rr(6, 10) : rr(5, 14);
      tanks.push({x: a.x, y: groundAt(s, o) + r * 0.35, z: a.z, sx: r, sy: rr(18, 44), sz: r, rz: Math.PI / 2 + rr(-0.15, 0.15), ry: a.yaw + rr(-1.2, 1.2), order: 'YZX'}); }
    for(let s = 5950; s < 9050; s += rr(24, 50)){ if(zones(s)[2] < 0.4) continue; const sd = rnd() < 0.5 ? -1 : 1, o = sd * (HW(s) + rr(8, 90)), a = at(s, o), r = rr(5, 12);
      ribs.push({x: a.x, y: groundAt(s, o) - r * 0.15, z: a.z, sx: r, sy: r * rr(1, 1.5), sz: r, ry: a.yaw + rr(-0.6, 0.6), rz: rr(-0.25, 0.25)}); }
    for(const o of OBST) if(o.z === 2){ const a = at(o.s, o.lat); junk.push({x: a.x, y: groundAt(o.s, o.lat) + o.r * 0.5, z: a.z, sx: o.r * 1.6, sy: o.r, sz: o.r * 1.1, ry: rr(0, TAU), rx: rr(-0.3, 0.3), c: c.setHSL(rr(0.02, 0.07), 0.55, rr(0.3, 0.45)).clone()}); }
    inst(new T.CylinderGeometry(1, 1, 1, 22), new T.MeshStandardMaterial({map: rustTex, roughness: 0.85, metalness: 0.25}), tanks, g);
    inst(new T.TorusGeometry(1, 0.06, 5, 16, Math.PI * 1.15), new T.MeshStandardMaterial({color: 0x5a3426, roughness: 0.8, metalness: 0.4}), ribs, g);
    inst(new T.BoxGeometry(1, 1, 1), new T.MeshStandardMaterial({flatShading: true, roughness: 0.8, metalness: 0.3, color: 0xffffff}), junk, g, true);
    // the Shelter: arches every 26 m, lamps under each one
    const arches = [], beams = [], lamps = [];
    for(let s = ARCH0; s <= ARCH1; s += 26){ const a = at(s, 0), h = HW(s) + 3, y = groundAt(s, 0) - 1;
      arches.push({x: a.x, y, z: a.z, sx: h, sy: h * 0.85, sz: h, ry: a.yaw});
      beams.push({x: a.x, y: y + h * 0.85 + 0.6, z: a.z, sx: 1.2, sy: 1, sz: 26, ry: a.yaw});
      for(const k of [-0.75, 0, 0.75]){ const p = at(s, k * h * 0.8); lamps.push({x: p.x, y: y + Math.sqrt(Math.max(0, 1 - k * k * 0.64)) * h * 0.85 - 0.4, z: p.z, sx: 0.6, sy: 0.25, sz: 2.6, ry: a.yaw}); } }
    inst(new T.TorusGeometry(1, 0.07, 6, 22, Math.PI), new T.MeshStandardMaterial({color: 0x2b2a33, roughness: 0.6, metalness: 0.6}), arches, g);
    inst(new T.BoxGeometry(1, 1, 1), new T.MeshStandardMaterial({color: 0x34313a, roughness: 0.7, metalness: 0.5}), beams, g);
    inst(new T.BoxGeometry(1, 1, 1), new T.MeshBasicMaterial({color: 0xffa040}), lamps, g); }
  // lights along both edges of the floor every 18 m: the faster you go, the more they streak
  { const list = [], c = new T.Color(), g = new T.Group(); scene.add(g);
    for(let s = 0; s < L; s += 18){ const z = zoneOf(s); for(const sd of [-1, 1]){ const o = sd * (HW(s) + 0.4), a = at(s, o); list.push({x: a.x, y: (z === 1 ? floorY(s) : groundAt(s, o)) + 0.25, z: a.z, sx: 0.28, sy: 0.12, sz: 2.4, ry: a.yaw, c: c.set(z === 1 ? 0x58f0ff : z === 2 ? 0xffb050 : 0xff8a3a).clone()}); } }
    inst(new T.BoxGeometry(1, 1, 1), new T.MeshBasicMaterial({color: 0xffffff, fog: false}), list, g, true); }
  // distant mountains all round, mostly silhouettes in the haze
  { const list = [], g = new T.Group(); scene.add(g); const cx = 450, cz = 400;
    for(let i = 0; i < 46; i++){ const a = i / 46 * TAU + rr(-0.05, 0.05), d = rr(2200, 3200), h = rr(250, 700); list.push({x: cx + Math.cos(a) * d, y: -20, z: cz + Math.sin(a) * d, sx: rr(300, 600), sy: h, sz: rr(300, 600), ry: rr(0, TAU)}); }
    const geo = new T.ConeGeometry(1, 1, 6, 1); geo.translate(0, 0.5, 0);
    inst(geo, new T.MeshStandardMaterial({color: 0x8a7f86, flatShading: true, roughness: 1}), list, g); }

  /* ---------- the ship: a pod with two long engines and three boosters; you ride on top, in an open cockpit ---------- */
  const graffiti = pal => { const c = document.createElement('canvas'); c.width = 512; c.height = 256; const x = c.getContext('2d'); x.fillStyle = pal[0]; x.fillRect(0, 0, 512, 256);
    for(let i = 0; i < 40; i++){ x.fillStyle = pick(pal.slice(1)); x.save(); x.translate(rr(0, 512), rr(0, 256)); x.rotate(rr(-0.6, 0.6)); const k = rnd();
      if(k < 0.35) x.fillRect(-rr(20, 90), -rr(3, 10), rr(40, 180), rr(6, 20));
      else if(k < 0.6){ x.beginPath(); x.arc(0, 0, rr(6, 26), 0, TAU); x.fill(); }
      else { x.lineWidth = rr(4, 9); x.strokeStyle = x.fillStyle; x.beginPath(); for(let j = 0; j < 7; j++) x.lineTo(j * 16, j % 2 ? 14 : -14); x.stroke(); }
      x.restore(); }
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.wrapS = T.RepeatWrapping; return t; };
  const PAL = {bike: ['#2a1a3a', '#ff3e8a', '#ffb02e', '#7a2bff', '#ff6a2a', '#ffe14d'], row: ['#13233a', '#1fe0d0', '#ff4fae', '#3b7bff', '#b6ff3b', '#ffffff']};
  const paint = {bike: graffiti(PAL.bike), row: graffiti(PAL.row)};
  const ship = new T.Group(), hull = new T.Group(); ship.add(hull); scene.add(ship);
  const hullMat = new T.MeshStandardMaterial({map: paint.row, roughness: 0.45, metalness: 0.35}), paintMats = [hullMat], darkMat = new T.MeshStandardMaterial({color: 0x1a1d26, roughness: 0.5, metalness: 0.6}), chrome = new T.MeshStandardMaterial({color: 0xc8d0dc, roughness: 0.25, metalness: 0.9});
  const RIM = 0.62;   // the cockpit's rim: your hips sit at this height
  { // the pod: a long rounded body, lower than the rim, a nose cone in front
    const prof = []; for(let i = 0; i <= 16; i++){ const u = i / 16; prof.push(new T.Vector2(Math.max(0.02, Math.sin(Math.PI * Math.pow(u, 0.75)) * 1.05), (u - 0.5) * 5.6)); }
    const pod = new T.Mesh(new T.LatheGeometry(prof, 18), hullMat); pod.rotation.x = -Math.PI / 2; pod.scale.set(1.1, 1, 0.62); pod.position.set(0, 0.02, 0.2); hull.add(pod);
    const rim = new T.Mesh(new T.TorusGeometry(1, 0.09, 8, 28), darkMat); rim.rotation.x = Math.PI / 2; rim.scale.set(0.72, 1.45, 1); rim.position.set(0, RIM - 0.02, 0.35); hull.add(rim);
    const hole = new T.Mesh(new T.CircleGeometry(1, 28), new T.MeshStandardMaterial({color: 0x07080c, roughness: 1})); hole.rotation.x = -Math.PI / 2; hole.scale.set(0.7, 1.42, 1); hole.position.set(0, RIM - 0.06, 0.35); hull.add(hole);
    const screen = new T.Mesh(new T.SphereGeometry(1, 20, 10, 0, TAU, 0, Math.PI / 2), new T.MeshStandardMaterial({color: 0x9fe8ff, transparent: true, opacity: 0.28, roughness: 0.05, metalness: 0.2, side: T.DoubleSide}));
    screen.scale.set(0.75, 0.42, 0.5); screen.position.set(0, RIM - 0.05, -1.05); hull.add(screen);
    // the centre booster at the back
    const noz = new T.Mesh(new T.CylinderGeometry(0.36, 0.5, 0.7, 18, 1, true), chrome); noz.rotation.x = Math.PI / 2; noz.position.set(0, 0.02, 3.1); hull.add(noz);
    // two engines on struts, long and striped, with intake rings
    for(const sd of [-1, 1]){
      const eng = new T.Group(); eng.position.set(sd * 2.25, 0.25, -0.2); hull.add(eng);
      const em = new T.MeshStandardMaterial({map: paint.row, roughness: 0.45, metalness: 0.35}); paintMats.push(em); const body = new T.Mesh(new T.CylinderGeometry(0.52, 0.44, 5.6, 18), em); body.rotation.x = Math.PI / 2; eng.add(body); eng.userData.body = body;
      const cone = new T.Mesh(new T.ConeGeometry(0.52, 1.4, 18), darkMat); cone.rotation.x = -Math.PI / 2; cone.position.z = -3.5; eng.add(cone);
      [-2.4, -1.9].forEach(z => { const r = new T.Mesh(new T.TorusGeometry(0.56, 0.07, 6, 20), chrome); r.position.z = z; eng.add(r); });
      const n = new T.Mesh(new T.CylinderGeometry(0.34, 0.48, 0.6, 18, 1, true), chrome); n.rotation.x = Math.PI / 2; n.position.z = 3.05; eng.add(n);
      for(const fz of [-1.2, 1.6]){ const st = new T.Mesh(new T.BoxGeometry(1.7, 0.1, 0.45), darkMat); st.position.set(-sd * 1.05, -0.05, fz); st.rotation.z = sd * 0.12; eng.add(st); }
      const fin = new T.Mesh(new T.BoxGeometry(0.06, 0.7, 1.1), darkMat); fin.position.set(0, 0.6, 2.2); fin.rotation.x = -0.4; eng.add(fin);
    }
  }
  // the flames: three cones of light behind, longer with speed, blue-white when boosting
  const plumeMat = new T.ShaderMaterial({transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false,
    uniforms: {uT: {value: 0}, uHot: {value: 0}},
    vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float uT; uniform float uHot; varying vec2 vU;
      void main(){ float along = vU.y; float edge = 1.0 - abs(vU.x - 0.5) * 2.0; float f = 0.85 + 0.15 * sin(uT * 60.0 + along * 20.0);
        vec3 core = mix(vec3(1.0, 0.75, 0.45), vec3(0.75, 0.9, 1.0), uHot); vec3 col = mix(core * 0.35, vec3(1.0), pow(along, 3.0));
        float a = pow(along, 1.6) * pow(edge, 0.7) * f; gl_FragColor = vec4(col * a * 1.4, a); }`});
  const plumes = [[0, 0.02, 3.45, 0.36], [-2.25, 0.25, 3.35, 0.34], [2.25, 0.25, 3.35, 0.34]].map(([x, y, z, r]) => {
    const g = new T.ConeGeometry(r, 1, 16, 1, true); g.translate(0, -0.5, 0); g.rotateX(-Math.PI / 2);   // tip pointing back (+z), base at the nozzle
    const m = new T.Mesh(g, plumeMat); m.position.set(x, y, z); m.renderOrder = 5; hull.add(m);
    const glow = new T.Sprite(new T.SpriteMaterial({map: kit.dotTex || null, color: 0xbfe6ff, blending: T.AdditiveBlending, transparent: true, depthWrite: false, fog: false})); glow.scale.setScalar(r * 2.6); glow.position.set(x, y, z - 0.05); glow.renderOrder = 6; hull.add(glow);
    return {m, glow}; });
  const engLight = new T.PointLight(0x9fd0ff, 30, 18, 2); engLight.position.set(0, 0.6, 4.2); ship.add(engLight);
  // a soft shadow under the ship, on whatever is below
  const shadowTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 4, 64, 64, 62); g.addColorStop(0, 'rgba(0,0,0,.55)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); return new T.CanvasTexture(c); })();
  const blob = new T.Mesh(new T.PlaneGeometry(7, 9), new T.MeshBasicMaterial({map: shadowTex, transparent: true, depthWrite: false})); blob.rotation.x = -Math.PI / 2; blob.renderOrder = 1; scene.add(blob);

  /* ---------- effects ---------- */
  const dust = particles(T, scene, {n: 700, color: 0xd9b48a, soft: 0.8, drag: 1.2});
  const spray = particles(T, scene, {n: 700, color: 0xe8fbff, soft: 0.7, gravity: 6, drag: 0.6});
  const sparks = particles(T, scene, {n: 600, color: 0xffb050, add: true, soft: 0.6, gravity: 9});
  const fireP = particles(T, scene, {n: 500, color: 0xff7a2a, add: true, soft: 0.9, drag: 1.5});
  const pools = [dust, spray, sparks, fireP];
  // speed streaks: thin lines of light that rush past the camera
  const STK = 70, stkMat = new T.MeshBasicMaterial({color: 0xffffff, transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false, fog: false});
  const streaks = new T.InstancedMesh(new T.BoxGeometry(0.03, 0.03, 1), stkMat, STK); streaks.frustumCulled = false; streaks.renderOrder = 7; scene.add(streaks);
  const stk = Array.from({length: STK}, () => ({s: rr(-10, 120), a: rr(0, TAU), r: rr(3, 11)}));
  // falling rocks in The Cork, and the fireball in the Shelter
  const fallers = [];
  const fireball = new T.Mesh(new T.IcosahedronGeometry(1, 3), new T.ShaderMaterial({transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false, uniforms: {uT: {value: 0}, uA: {value: 0}},
    vertexShader: 'varying vec3 vN; varying vec3 vP; uniform float uT; void main(){ vN = normal; vec3 p = position * (1.0 + 0.18 * sin(position.x * 5.0 + uT * 9.0) * sin(position.y * 4.0 - uT * 7.0)); vP = p; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }',
    fragmentShader: 'uniform float uA; varying vec3 vN; varying vec3 vP; void main(){ float r = length(vP); vec3 c = mix(vec3(1.0, 0.95, 0.7), vec3(1.0, 0.35, 0.05), smoothstep(0.4, 1.1, r)); gl_FragColor = vec4(c * uA, uA); }'}));
  fireball.visible = false; fireball.renderOrder = 4; scene.add(fireball);
  let boom = null; const BOOM_S = 8330;

  /* ---------- sounds ---------- */
  sfx.add('hd-boost', (p, tone, hiss) => { hiss({f: 400, f2: 4200, q: 0.8, dur: 1.4, vol: 0.28 * p.vol, a: 0.1}); tone({f: 90, f2: 260, type: 'sawtooth', lp: 900, dur: 1.2, vol: 0.12 * p.vol, a: 0.05}); });
  sfx.add('hd-miss', (p, tone, hiss) => { hiss({f: 1800, f2: 500, q: 1.4, dur: 0.45, vol: 0.22 * p.vol, a: 0.02, pan: p.pan}); });
  sfx.add('hd-boom', (p, tone, hiss) => { hiss({type: 'lowpass', f: 1400, f2: 80, dur: 1.8, vol: 0.5 * p.vol, a: 0.01}); tone({f: 70, f2: 28, dur: 1.4, vol: 0.35 * p.vol}); });
  sfx.add('hd-rock', (p, tone, hiss) => { hiss({type: 'lowpass', f: 600, f2: 90, dur: 0.9, vol: 0.35 * p.vol, a: 0.01, pan: p.pan}); tone({f: 60, f2: 35, dur: 0.6, vol: 0.2 * p.vol, pan: p.pan}); });

  /* ---------- laps and the page ---------- */
  const map = miniMap(track, SECTORS, [{s: 1800}, {s: BOOM_S}], document.createElement('canvas'));
  let started = false, prevS = 0;
  const laps = makeLaps(kit, {id: 'hyperdrive', name: 'Hyperdrive', track, sectors: SECTORS, mapInfo: map.info, onStart: () => { started = true; reset(); }});
  // split times every 100 m on your best lap, for the ahead/behind number
  const SPLIT = 100, splitsKey = 'cardio.hyd.splits';
  let bestSplits = (() => { try{ const v = JSON.parse(localStorage.getItem(splitsKey) || 'null'); return Array.isArray(v) ? v : null; }catch(e){ return null; } })(), curSplits = [];
  laps.st.onLap = () => { const t = laps.st.last; if(t && laps.st.newBest && curSplits.length > L / SPLIT * 0.8){ bestSplits = curSplits.slice(); try{ localStorage.setItem(splitsKey, JSON.stringify(bestSplits.map(x => Math.round(x * 100) / 100))); }catch(e){} } curSplits = []; OBST.forEach(o => { o.seen = false; }); boom = null; };
  function reset(){ curSplits = []; boost = 0.35; boosting = false; uS = 0; OBST.forEach(o => { o.seen = false; }); fallers.length = 0; boom = null; fireball.visible = false; pools.forEach(p => p.clear()); }

  /* ---------- the HUD: speed and boost, the gap to your best, the lap clock, where you are ---------- */
  const css = `
  #hyd{position:fixed;inset:0;pointer-events:none;z-index:4;font-family:system-ui,-apple-system,sans-serif;color:#fff;text-shadow:0 1px 3px rgba(0,0,0,.6)}
  #hyd .tl{position:absolute;left:2.2vw;top:calc(2.4vh + clamp(70px,13vh,120px))} #hyd .tr{position:absolute;right:2.2vw;top:2.4vh;text-align:right} #hyd .br{position:absolute;right:2.4vw;bottom:3vh;text-align:right;width:clamp(150px,22vw,320px)} #hyd .bl{position:absolute;left:2.4vw;bottom:3vh}
  #hyd small{display:block;font-size:clamp(.55rem,1.1vw,.8rem);letter-spacing:.14em;font-weight:800;opacity:.85}
  #hyd .dl{font:italic 800 clamp(1.1rem,3.2vw,2.4rem)/1 system-ui,sans-serif;color:#5ff0ff} #hyd .dl.bad{color:#ff9a4a} #hyd .dl::before{content:'';display:inline-block;width:.12em;height:.9em;background:currentColor;margin-right:.25em;transform:skewX(-12deg);vertical-align:-.1em}
  #hyd .tm{font:italic 800 clamp(1rem,2.6vw,2rem)/1 system-ui,sans-serif}
  #hyd .sp{font:italic 900 clamp(2.2rem,7vw,5.4rem)/.9 system-ui,sans-serif;letter-spacing:-.03em} #hyd .sp i{font-size:.22em;font-style:normal;letter-spacing:.1em;margin-left:.3em}
  #hyd .bar{height:clamp(4px,.7vh,8px);background:rgba(255,255,255,.18);border-radius:3px;margin-top:.6vh;overflow:hidden;transform:skewX(-20deg)} #hyd .bar b{display:block;height:100%;width:0;background:linear-gradient(90deg,#3d7bff,#5ff0ff)} #hyd .on .bar b{background:linear-gradient(90deg,#5ff0ff,#fff)}
  #hyd .bl small{margin-bottom:.4vh} #hyd .ef{font:italic 800 clamp(.9rem,2.2vw,1.6rem)/1.1 system-ui,sans-serif}
  #hyd .zn{position:absolute;right:2.2vw;top:calc(2.4vh + clamp(50px,8vh,80px));width:clamp(170px,26vw,380px)} #hyd .zn .row{display:flex;justify-content:space-between} #hyd .zn .trk{position:relative;height:2px;background:rgba(255,255,255,.45);margin-top:.6vh}
  #hyd .zn .trk u{position:absolute;top:-4px;width:2px;height:10px;background:rgba(255,255,255,.7)} #hyd .zn .trk em{position:absolute;top:-6px;width:10px;height:10px;margin-left:-5px;background:#5ff0ff;transform:rotate(45deg)}
  #hyd .pop{position:absolute;left:50%;bottom:16vh;transform:translateX(-50%);font:italic 800 clamp(.8rem,1.8vw,1.3rem)/1 system-ui,sans-serif;letter-spacing:.16em;opacity:0;transition:opacity .25s}
  body.hyd .col{display:none!important}
  body.ui-min #hyd .tl,body.ui-min #hyd .bl,body.ui-min #hyd .zn{display:none}
  body.ui-off.hq #hyd{visibility:hidden}`;
  let hud = null, hudEls = {};
  function makeHud(){
    if(!$('hyd-css')){ const st = document.createElement('style'); st.id = 'hyd-css'; st.textContent = css; document.head.appendChild(st); }
    hud = document.createElement('div'); hud.id = 'hyd';
    hud.innerHTML = '<div class="tl"><small class="bt">BEST LAP</small><div class="dl">--</div></div><div class="tr"><small>RACE TIME</small><div class="tm">00:00.00</div></div>'
      + '<div class="zn"><div class="row"><small class="zname"></small><small class="km"></small></div><div class="trk">' + SECTORS.map(q => '<u style="left:' + (q.from / L * 100).toFixed(1) + '%"></u>').join('') + '<em></em></div></div>'
      + '<div class="bl"><small class="who">YOU</small><div class="ef"></div></div><div class="br"><div class="sp">0<i>KM/H</i></div><div class="bar"><b></b></div><small class="bl2" style="display:flex;justify-content:space-between;margin-top:.5vh"><span class="bw">BOOST</span><span class="bp">0%</span></small></div><div class="pop"></div>';
    document.body.appendChild(hud);
    for(const k of ['dl', 'bt', 'tm', 'zname', 'km', 'ef', 'who', 'sp', 'bw', 'bp', 'pop']) hudEls[k] = hud.querySelector('.' + k);
    hudEls.fill = hud.querySelector('.bar b'); hudEls.dot = hud.querySelector('.trk em'); hudEls.br = hud.querySelector('.br');
  }
  let popT = 0;
  function pop(t){ if(!hudEls.pop) return; hudEls.pop.textContent = t; hudEls.pop.style.opacity = '1'; popT = 1.1; }
  const ftime = t => { const m = Math.floor(t / 60), s = t - m * 60; return String(m).padStart(2, '0') + ':' + (s < 10 ? '0' : '') + s.toFixed(2); };
  let hudAt = 0;
  function paintHud(s, kmh, cad, lane){
    if(!hud) return; const st = laps.st;
    hudEls.sp.firstChild.nodeValue = String(Math.round(kmh)); hudEls.fill.style.width = Math.round(boost * 100) + '%'; hudEls.bp.textContent = Math.round(boost * 100) + '%';
    hudEls.bw.textContent = boosting ? 'BOOSTING' : boost > 0.95 ? 'SURGE TO BOOST' : 'BOOST'; hudEls.br.classList.toggle('on', boosting);
    if(clock - hudAt < 0.1) return; hudAt = clock;
    hudEls.tm.textContent = ftime(st.lapT);
    const c = S.circ, sec = c && c.sec; hudEls.zname.textContent = sec ? sec.name.toUpperCase() : ''; hudEls.km.textContent = (s / 1000).toFixed(1) + ' KM'; hudEls.dot.style.left = (s / L * 100).toFixed(2) + '%';
    if(bestSplits && bestSplits.length > 2 && st.count <= 0 && S.ride){ const f = s / SPLIT, i = Math.floor(f), b = i + 1 < bestSplits.length ? lerp(bestSplits[i], bestSplits[i + 1], f - i) : null;
      if(b != null){ const d = st.lapT - b; hudEls.dl.textContent = (d < 0 ? '−' : '+') + Math.abs(d).toFixed(2) + ' s'; hudEls.dl.classList.toggle('bad', d > 0); hudEls.bt.textContent = 'BEST LAP ' + ftime(st.best || 0); } }
    else { hudEls.dl.textContent = st.best ? ftime(st.best) : 'FIRST LAP'; hudEls.dl.classList.remove('bad'); hudEls.bt.textContent = 'BEST LAP'; }
    const seg = c && c.seg, word = lane === 'bike' ? ' rpm' : ' s/m'; hudEls.who.textContent = String(S[lane].label || 'You').toUpperCase() + (lane === 'bike' ? ' · BIKE' : ' · ROWER');
    hudEls.ef.textContent = (seg ? seg.n.toUpperCase() + (lane === 'row' && seg.spm ? ' · ' + seg.spm + word : '') + ' · ' : '') + 'you ' + Math.round(cad) + word;
  }

  /* ---------- the camera ---------- */
  const cam = new T.PerspectiveCamera(64, 16 / 9, 0.2, 9000);
  const cPos = V(0, 0, 0), cLook = V(0, 0, 0), cUp = V(0, 1, 0), tPos = V(), tLook = V();
  const cineDir = director(T, Math.random);
  let camInit = false, fovNow = 64, latC = 0, hC = 0, spy = null;

  /* ---------- the rider in the cockpit ---------- */
  let lane = '', machine = null, floatsWas = [], wheelWas = true;
  const RS = 1.3;   // you, a size up from the ship's scale so you read from behind
  const MOUNT = {bike: {y: RIM - 1.04 * RS, z: 0.35, eye: V(0, 1.95, 0.25)}, row: {y: RIM - 0.6 * RS, z: 0.15, eye: null}};
  function mount(l){
    unmount(); lane = l; machine = l === 'bike' ? kit.bike : kit.boat; if(!machine) return;
    hull.add(machine); machine.position.set(0, MOUNT[l].y, MOUNT[l].z); machine.rotation.set(0, 0, 0); machine.quaternion.identity(); machine.scale.setScalar(RS); machine.visible = true;
    if(l === 'row'){ floatsWas = (kit.floats || []).map(f => f.visible); (kit.floats || []).forEach(f => { f.visible = false; }); if(kit.sternWheel){ wheelWas = kit.sternWheel.visible; kit.sternWheel.visible = false; } }
    for(const m of paintMats){ m.map = paint[l]; m.needsUpdate = true; }   // the ship's own paint only: never the rider's name tag or the rower's screen
    log('Rider on the ' + l);
  }
  function unmount(){
    if(!machine) return;
    kit.scene.add(machine); machine.position.set(0, 0, 0); machine.quaternion.identity(); machine.rotation.set(0, 0, 0); machine.scale.setScalar(1);
    if(lane === 'row'){ (kit.floats || []).forEach((f, i) => { f.visible = floatsWas[i] !== false; }); if(kit.sternWheel) kit.sternWheel.visible = wheelWas; }
    machine = null; lane = '';
  }

  /* ---------- enter and leave ---------- */
  let inside = false;
  function enter(){ inside = true; camInit = false; makeHud(); document.body.classList.add('hyd'); log('Course open'); }
  function leave(){ inside = false; unmount(); if(hud){ hud.remove(); hud = null; hudEls = {}; } document.body.classList.remove('hyd'); (kit.tags || []).forEach(t => { if(t) t.visible = true; }); S.circ = null; }

  /* ---------- every frame ---------- */
  let clock = 0, uS = 0, boost = 0.35, boosting = false, vAvg = 0, kmh = 0, shakeT = 0;
  const Q = {}, Q2 = {}, F = V(), Rt = V(), Up = V(), M4 = new T.Matrix4(), WUP = V(0, 1, 0), P1 = V(), P2 = V();
  const TS = Number(new URLSearchParams(location.search).get('ts')) || 1;   // tests only: run time faster where frames are slow
  // the ship's frame at s: forward along the floor (with its slope), right, up; banked by roll
  function frameAt(s, roll, out){
    const q = track.at(s, out || Q); F.set(q.tx, q.slope, q.tz).normalize(); Rt.crossVectors(F, WUP).normalize(); Up.crossVectors(Rt, F).normalize();
    if(roll){ Rt.applyAxisAngle(F, roll); Up.applyAxisAngle(F, roll); } return q;
  }
  function frame(dt){
    dt *= TS; clock += dt; const t = clock, paused = !!(S.ride && S.ride.pAt), pdt = paused ? 0 : dt;
    // who rides: the page says which machine is in use
    const l = S.bike.who ? 'bike' : 'row'; if(l !== lane || !machine) mount(l);
    const Lr = S[l], fp = !!(S.view && S.view[l] === 'fp'), cine = !!(S.view && S.view[l] === 'cine');
    if(l === 'bike') kit.bikeStep(pdt, fp ? 1 : undefined); else kit.rowStep(pdt, fp ? 1 : undefined);
    try{ kit.dressTick(t); }catch(e){}
    // the throttle: your effort, with a little weight to it; a surge over your recent average burns the boost
    const v = Lr.who ? Math.max(0, Lr.v || 0) : 0;
    vAvg = vAvg ? lerp(vAvg, v, Math.min(1, dt / 12)) : v;
    const wantBoost = v > Math.max(2, vAvg * 1.16) && boost > 0.06;
    if(wantBoost && !boosting && boost > 0.2){ boosting = true; sfx.play('hd-boost'); }
    if(boosting && (!wantBoost || boost <= 0.01)) boosting = false;
    if(!paused){ if(boosting) boost = Math.max(0, boost - dt * 0.14); else boost = Math.min(1, boost + dt * (0.012 + 0.01 * clamp(v / 6, 0, 1))); }
    const base = v > 0.3 ? 30 + 13.5 * v : v * 100, target = base * (boosting ? 1.35 : 1);
    uS = paused ? uS * Math.max(0, 1 - dt * 2) : lerp(uS, target, Math.min(1, dt * (target > uS ? 1.1 : 0.7)));
    kmh = lerp(kmh, uS * 8.6, Math.min(1, dt * 4));   // a steady effort shows about 1000 km/h
    // along the lap
    let before = prevS; laps.frame(dt, uS, Lr.w || 0); const s = laps.st.s; if(started){ started = false; before = s; } prevS = s;
    if(S.ride && laps.st.count <= 0){ const i = Math.floor(s / SPLIT); while(curSplits.length <= i) curSplits.push(laps.st.lapT); }
    const passed = x => before <= s ? (x > before && x <= s) : (x > before || x <= s);
    // near misses: the floor's obstacles are placed to just miss you; each one adds boost
    for(const o of OBST) if(!o.seen && passed(o.s)){ o.seen = true; const gap = Math.abs(lineAt(o.s) - o.lat) - o.r; if(gap < 3.4 && uS > 40){ boost = Math.min(1, boost + 0.15); pop('NEAR MISS +15%'); sfx.play('hd-miss', {pan: clamp(o.lat - lineAt(o.s), -1, 1) * 0.8}); } }
    // the ship: on the racing line, hovering, banked into the weave and the bends
    const lat = lineAt(s), dl = (lineAt(s + 6) - lineAt(s - 6)) / 12, curv = (() => { const a = track.at(s - 30, Q2), ax = a.tx, az = a.tz, b = track.at(s + 30, Q2); return (ax * b.tz - az * b.tx); })();
    const roll = clamp(-dl * 2.6 - curv * 2.2, -0.55, 0.55);
    const q = frameAt(s, roll), fy = floorY(s), hover = 1.35 + Math.sin(t * 3.1) * 0.06 + (zoneOf(s) === 1 ? 0.15 : 0);
    ship.position.set(q.x + Rt.x * 0, fy + hover, q.z).addScaledVector(V(q.rx, 0, q.rz), lat);
    M4.makeBasis(Rt, Up, F.clone().negate()); ship.quaternion.setFromRotationMatrix(M4);
    hull.position.y = Math.sin(t * 17) * 0.015 * clamp(uS / 80, 0, 1);
    blob.position.set(ship.position.x, fy + 0.06, ship.position.z); blob.rotation.z = -track.yawOf(q.tx, q.tz); blob.material.opacity = 0.9;
    // the flames
    const heat = clamp(uS / 120, 0, 1.3); plumeMat.uniforms.uT.value = t; plumeMat.uniforms.uHot.value = lerp(plumeMat.uniforms.uHot.value, boosting ? 1 : 0.15, Math.min(1, dt * 4));
    plumes.forEach((p, i) => { const len = (0.6 + heat * 3.2 + (boosting ? 2.4 : 0)) * (i ? 0.9 : 1) * (0.92 + 0.08 * Math.sin(t * 40 + i)); p.m.scale.set(1 + (boosting ? 0.15 : 0), 1 + (boosting ? 0.15 : 0), len); p.glow.material.opacity = 0.35 + heat * 0.3; p.glow.material.color.setHex(boosting ? 0xdff4ff : 0xffd2a0); });
    engLight.intensity = 10 + heat * 30 + (boosting ? 25 : 0); engLight.color.setHex(boosting ? 0x9fd0ff : 0xffb070);
    // what the ship throws up: dust on sand, spray on water
    if(uS > 25 && !paused){ const z = zoneOf(s), n = Math.min(6, Math.floor(uS / 25) + (boosting ? 2 : 0));
      for(let k = 0; k < n; k++){ ship.localToWorld(P1.set(rr(-2.4, 2.4), -1.2, rr(2, 4)));
        if(z === 1) spray.add(P1.x, fy + 0.1, P1.z, rr(-3, 3), rr(2, 6), rr(-3, 3), rr(0.4, 0.9), rr(0.4, 0.8), rr(1.5, 3), 0.5);
        else dust.add(P1.x, fy + 0.3, P1.z, rr(-4, 4), rr(0.5, 2.5), rr(-4, 4), rr(0.6, 1.4), rr(0.8, 1.4), rr(3, 6), 0.35); } }
    // The Cork: rocks come down off the walls ahead of you and land just off your line
    if(s > 1750 && s < 2900 && !paused && rnd() < dt * 0.9){ const sa = s + rr(160, 260), w = lineAt(sa), sd = w > 0 ? -1 : 1, latR = clamp(w + sd * rr(4, 6), -HW(sa) + 1.5, HW(sa) - 1.5), wall = sd * (HW(sa) + 4), a0 = at(sa, wall), a1 = at(sa, latR), r = rr(1.2, 2.6);
      const m = new T.Mesh(rockGeo, new T.MeshStandardMaterial({color: 0x9a5530, flatShading: true, roughness: 0.9})); m.scale.setScalar(r); scene.add(m);
      fallers.push({m, x0: a0.x, z0: a0.z, x1: a1.x, z1: a1.z, y0: groundAt(sa, wall) + rr(8, 18), y1: groundAt(sa, latR) + r * 0.8, t: 0, dur: rr(1.1, 1.6), r, done: false, spin: V(rr(-3, 3), rr(-3, 3), rr(-3, 3))}); }
    for(let i = fallers.length - 1; i >= 0; i--){ const f = fallers[i]; f.t += pdt; const u = Math.min(1, f.t / f.dur);
      f.m.position.set(lerp(f.x0, f.x1, u), lerp(f.y0, f.y1, u * u) + Math.sin(u * Math.PI) * 4, lerp(f.z0, f.z1, u)); f.m.rotation.x += f.spin.x * pdt; f.m.rotation.y += f.spin.y * pdt;
      if(u >= 1 && !f.done){ f.done = true; for(let k = 0; k < 26; k++) dust.add(f.x1, f.y1, f.z1, rr(-6, 6), rr(1, 6), rr(-6, 6), rr(1, 2.4), rr(1.5, 3), rr(5, 9), 0.5); sfx.play('hd-rock', {vol: 0.7}); }
      if(f.t > f.dur + 6){ scene.remove(f.m); f.m.material.dispose(); fallers.splice(i, 1); } }
    // the Shelter: a tank goes up in the tunnel ahead of you, off to one side
    if(!boom && track.ahead(s, BOOM_S) < 230 && track.ahead(s, BOOM_S) > 120){ const w = lineAt(BOOM_S), sd = w > 0 ? -1 : 1, a = at(BOOM_S, clamp(w + sd * 7, -HW(BOOM_S) + 2, HW(BOOM_S) - 2)); boom = {x: a.x, y: groundAt(BOOM_S, 0) + 3, z: a.z, t: 0}; sfx.play('hd-boom'); kit.flash(0.35); }
    if(boom){ boom.t += pdt; const u = boom.t; fireball.visible = u < 3.2; fireball.position.set(boom.x, boom.y + u * 1.5, boom.z); fireball.scale.setScalar(2 + u * 6); fireball.material.uniforms.uT.value = t; fireball.material.uniforms.uA.value = Math.max(0, 1 - u / 3.2) * 0.9;
      if(u < 1.2) for(let k = 0; k < 10; k++){ sparks.add(boom.x, boom.y, boom.z, rr(-18, 18), rr(4, 22), rr(-18, 18), rr(0.6, 1.4), 0.4, 0.15, 1); fireP.add(boom.x + rr(-2, 2), boom.y + rr(-1, 3), boom.z + rr(-2, 2), rr(-4, 4), rr(2, 7), rr(-4, 4), rr(0.8, 1.6), rr(2, 4), rr(6, 10), 0.8); }
      if(u > 8 && track.ahead(s, BOOM_S) > 500) boom = null; }
    // the sky, fog and light follow the world you are in
    { const z = zones(s), a = ZSKY[0], b = ZSKY[1], c = ZSKY[2], mix = (k, out) => out.setRGB(a[k].r * z[0] + b[k].r * z[1] + c[k].r * z[2], a[k].g * z[0] + b[k].g * z[1] + c[k].g * z[2], a[k].b * z[0] + b[k].b * z[1] + c[k].b * z[2]);
      mix('top', sky.material.uniforms.uTop.value); mix('hor', sky.material.uniforms.uHor.value); mix('fog', fog.color); mix('sun', sun.color); mix('hemiG', hemi.groundColor);
      fog.near = 60 + z[0] * 40 + z[1] * 60; fog.far = 1400 - z[1] * 250; sun.intensity = 2.3 - z[2] * 0.8; hemi.intensity = 1.1 - z[2] * 0.25 + (s > ARCH0 && s < ARCH1 ? -0.3 : 0);
      for(let k = 0; k < 3; k++) groups[k].visible = (() => { const [a0, a1] = RANGES[k], ws = track.wrap(s); const inR = a0 < a1 ? ws > a0 - 1500 && ws < a1 : ws > a0 - 1500 || ws < a1; return inR || track.ahead(ws, a0) < 1600; })();
      sun.position.set(ship.position.x + 300, ship.position.y + 500, ship.position.z + 200); sun.target.position.copy(ship.position); }
    pools.forEach(p => p.step(pdt));
    camStep(dt, s, q, fp, cine, lat, roll);
    // the streaks, around the camera, longer with speed
    const kS = clamp((uS - 60) / 90, 0, 1) * 0.8 + (boosting ? 0.35 : 0); stkMat.opacity = Math.min(0.75, kS * 0.6); streaks.visible = kS > 0.03;
    if(streaks.visible){ const len = 2 + uS * 0.09 + (boosting ? 6 : 0); cam.getWorldDirection(F); Rt.crossVectors(F, WUP).normalize(); Up.crossVectors(Rt, F).normalize();
      stk.forEach((p, i) => { p.s -= uS * dt * 0.9; if(p.s < -12) { p.s += 130; p.a = rr(0, TAU); p.r = rr(3, 11); }
        P1.copy(cam.position).addScaledVector(F, p.s).addScaledVector(Rt, Math.cos(p.a) * p.r).addScaledVector(Up, Math.sin(p.a) * p.r * 0.6);
        D.position.copy(P1); D.lookAt(P1.x + F.x, P1.y + F.y, P1.z + F.z); D.scale.set(1, 1, len); D.updateMatrix(); streaks.setMatrixAt(i, D.matrix); }); streaks.instanceMatrix.needsUpdate = true; }
    // the moons sit far off in their own directions; the sky dome follows the camera
    sky.position.copy(cam.position); moons.forEach((m, i) => { m.position.copy(cam.position).addScaledVector(m.userData.dir, 3200); m.lookAt(cam.position); m.visible = i !== 1 || zoneOf(s) === 2; });
    // the sound of it
    sfx.wind(Math.min(14, uS / 9));
    // the floating names only when the screen info allows
    (kit.tags || []).forEach(tg => { if(tg) tg.visible = !S.noTags && !fp && !cine; });
    if(popT > 0){ popT -= dt; if(popT <= 0 && hudEls.pop) hudEls.pop.style.opacity = '0'; }
    paintHud(s, kmh, l === 'bike' ? Lr.rpm || 0 : Lr.spm || 0, l);
    // draw
    const w = R.domElement.clientWidth, h = R.domElement.clientHeight;
    if(R.domElement.width !== Math.round(w * R.getPixelRatio()) || R.domElement.height !== Math.round(h * R.getPixelRatio())) R.setSize(w, h, false);
    cam.aspect = w / h; cam.updateProjectionMatrix();
    const scale = R.domElement.height / (2 * Math.tan(cam.fov * Math.PI / 360)); pools.forEach(p => { p.mat.uniforms.uScale.value = scale; });
    R.toneMappingExposure = 1.05; R.setScissorTest(false); R.setViewport(0, 0, w, h); R.setClearColor(0x000000); R.clear(); R.render(scene, cam); R.setScissorTest(true);
    try{ kit.CHAT.tick(dt); kit.CHAT.mark({kind: fp ? 'fp' : 'chase', lane: l}, cam, 0, 0, w, h, h); kit.CHAT.place(); }catch(e){}
  }
  function camStep(dt, s, q, fp, cine, lat, roll){
    let fov;
    if(fp && machine){
      // your eyes, in the cockpit: the world comes straight at you
      const eye = lane === 'row' && kit.boatEye ? P1.set(0, kit.boatEye.y + 0.05, lerp(0.05, kit.boatEye.z, 0.7) - 0.1) : P1.copy(MOUNT.bike.eye);
      machine.updateMatrixWorld(true); machine.localToWorld(eye); tPos.copy(eye);
      frameAt(s, roll); tLook.copy(tPos).addScaledVector(F, 40).addScaledVector(Up, -2.5);
      cPos.copy(tPos); cLook.lerp(tLook, camInit ? Math.min(1, dt * 10) : 1); cUp.copy(Up); fov = 72 + clamp(uS / 150, 0, 1) * 14;
    } else if(cine){
      const o = {clock, dt, s, v: uS / 12, scale: 2.2, narrow: (s > ARCH0 && s < ARCH1) || (s > 1700 && s < 2950), sprint: boosting, lift: 0.8,
        at: (ss, r, u, out) => { const p = track.at(ss, out || {}); const lt = lineAt(ss) + r; p.x += p.rx * lt; p.z += p.rz * lt; p.y = floorY(ss) + 1.3 + u; return p; },
        spots: boom ? [{o: fireball, r: 10, until: clock + 3}] : []};
      const sh = cineDir.step(o); tPos.copy(sh.pos); tLook.copy(sh.look); fov = sh.fov;
      cPos.copy(tPos); cLook.copy(tLook); cUp.set(0, 1, 0);
    } else {
      // the chase: low behind the ship, the ship in the lower third, leaning with it a little
      frameAt(s, roll * 0.35); const back = 7.2 + clamp(uS / 150, 0, 1) * 1.6 - (boosting ? 0.8 : 0);
      latC = camInit ? lerp(latC, lineAt(s - back) * 0.75 + lat * 0.25, Math.min(1, dt * 5)) : lat; hC = camInit ? lerp(hC, ship.position.y + 2.1, Math.min(1, dt * 6)) : ship.position.y + 2.1;
      const fq = track.at(s - back, Q2);   // tied to the track, never trailing: only the side-to-side and the height ease
      tPos.set(fq.x + fq.rx * latC, Math.max(floorY(s - back) + 1.5, hC), fq.z + fq.rz * latC);
      tLook.copy(ship.position).addScaledVector(F, 24).addScaledVector(Up, 1.4);
      cPos.copy(tPos); cLook.copy(tLook);
      cUp.lerp(Up, Math.min(1, dt * 4)).normalize(); fov = 62 + clamp(uS / 150, 0, 1) * 16 + (boosting ? 8 : 0);
    }
    camInit = true; fovNow = lerp(fovNow, fov, Math.min(1, dt * 3));
    if(spy){ ship.updateMatrixWorld(true); cPos.copy(ship.localToWorld(P1.copy(spy.p))); cLook.copy(ship.localToWorld(P2.copy(spy.l))); cUp.set(0, 1, 0); fovNow = spy.fov || 40; }   // tests: a fixed camera on the ship
    shakeT += dt; const sh = (fp ? 0.012 : 0.03) * clamp((uS - 70) / 80, 0, 1) * (boosting ? 1.8 : 1);
    cam.position.copy(cPos).add(P2.set(Math.sin(shakeT * 37) * sh, Math.sin(shakeT * 43 + 1) * sh, 0)); cam.up.copy(cUp); cam.lookAt(cLook); cam.fov = fovNow;
  }
  log('Built: ' + OBST.length + ' obstacles, ' + ROWS + ' rows of ground');
  return {enter, leave, frame, scene, track, laps, api: {cam, ship, OBST, get speed(){ return uS; }, get kmh(){ return kmh; }, get boost(){ return boost; }, get boosting(){ return boosting; }, get lane(){ return lane; }, set boost(v){ boost = v; }, set spy(v){ spy = v ? {p: V(...v.p), l: V(...v.l), fov: v.fov} : null; }}};
}
