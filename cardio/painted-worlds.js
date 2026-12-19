/* Painted Worlds: a duo circuit through ten alien places painted in the style of the calendar pages the user shared (kerz.zip), 3260 m, about 8 minutes a lap.
   The cyclist rides the painted road; the rower flies beside it on a sky manta whose wings beat with each stroke. Each moves at their own effort;
   past DMAX metres apart a harness of light tows the one behind, so nobody is held back. One person on either machine works too.
   The lap: Sunset Boulevard (start, easy), Impact Plain (push: meteors), Mossback Spires, Glow Jungle, Cloud Sea, Star Forge, Waterfall Savanna (the calm peak),
   Ember Wood (push), The Grinner (sprint: it chases you) and the Sky Beam that fires you up to the great disc and down onto the start line.
   Between places a curtain of painted cloud closes for a moment while the colours change. Laps 1-3 build up each place's set piece; from lap 4 each picks a version.
   At the jungle the road forks: left is Glow Jungle, right is Frost Lagoon (the remote picks; odd laps go left and even laps right if nobody does).
   The plan is in Claude outputs/painted-worlds-plan.md; the look is painted-look.js, the creatures painted-life.js. */
import {clamp, lerp, smooth, monotone, makeTrack, trackField, particles, makeLaps, miniMap, director, lensPull} from './circuit.js';
import {PALETTES, makeLook, applyPalette} from './painted-look.js';
import {makeLife} from './painted-life.js';
import {paintBanks, growBanks} from './painted-banks.js';
import {paintVista} from './painted-vistas.js';

export default function paintedWorlds(kit){
  const {T, R, S, CARDIO, sfx} = kit;
  const TAU = Math.PI * 2, $ = id => document.getElementById(id);
  const rnd = (() => { let s = 73; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
  const rr = (a, b) => a + rnd() * (b - a), pick = a => a[Math.floor(rnd() * a.length)];
  const log = m => CARDIO.log('Painted Worlds: ' + m);
  const V = (x, y, z) => new T.Vector3(x, y, z);
  const Q = new URLSearchParams(location.search);

  /* ---------- the lap ---------- */
  const PTS = [[0, 0], [110, -20], [220, -10], [310, 40], [350, 130], [330, 230], [260, 300], [160, 330], [60, 370], [-60, 390], [-170, 360], [-250, 290], [-290, 190], [-270, 90], [-200, 30], [-100, 10]];
  const LAP = 3260, HALF = 3.2;
  const SECTORS = [
    {name: 'Sunset Boulevard', from: 0, effort: 'Easy', key: 'boulevard', say: 'Easy: roll down the boulevard'},
    {name: 'Impact Plain', from: 288, effort: 'Push', key: 'impact', say: 'Push: outrun the meteors'},
    {name: 'Mossback Spires', from: 662, effort: 'Steady', key: 'spires', say: 'Steady: through the spires'},
    {name: 'Glow Jungle', from: 1020, effort: 'Steady', key: 'jungle', say: 'Steady: quiet in the jungle'},
    {name: 'Cloud Sea', from: 1345, effort: 'Steady', key: 'clouds', say: 'Steady: climb into the clouds'},
    {name: 'Star Forge', from: 1670, effort: 'Steady', key: 'forge', say: 'Steady: round the star'},
    {name: 'Waterfall Savanna', from: 1963, effort: 'Easy', key: 'savanna', say: 'Easy: look around'},
    {name: 'Ember Wood', from: 2323, effort: 'Push', key: 'ember', say: 'Push: through the fire'},
    {name: 'The Grinner', from: 2614, effort: 'Sprint', key: 'grinner', say: 'Sprint: it is right behind you'},
    {name: 'Sky Beam', from: 2926, effort: '', dash: true, key: 'beam', say: 'Hold on!'}
  ];
  SECTORS.forEach((q, i) => { q.to = i + 1 < SECTORS.length ? SECTORS[i + 1].from : LAP; q.color = PALETTES[q.key].rim; q.pal = PALETTES[q.key]; });
  SECTORS[0].color = '#ff8a4a'; SECTORS[3].color = '#3fd0c0'; SECTORS[4].color = '#ff7a96'; SECTORS[9].color = '#e8e030';
  const AT = {sign: 70, strike: 560, frog: 1190, pool: 2140, arch: 2050, leap: 2790, crater: 2962, top: 3110, land: 3236};
  // how strongly the cloud curtain closes at each border (Ember Wood and The Grinner are one wood)
  const CURTAIN = {lagoon: 1, impact: 0.9, spires: 1, jungle: 1, clouds: 0.8, forge: 1, savanna: 1, ember: 1, grinner: 0, beam: 0.45, boulevard: 0.55};
  const HEIGHT = monotone([[0, 0], [288, 0], [480, -2], [662, 0], [840, 5], [1020, 3], [1180, 5], [1345, 4], [1500, 34], [1670, 70], [1810, 92], [1963, 66], [2150, 26], [2323, 0], [2614, 0], [2926, 0], [AT.crater, 1], [3060, 150], [AT.top, 188], [3160, 150], [AT.land - 6, 14], [LAP, 0]]);
  const track = makeTrack(T, {pts: PTS, lap: LAP, height: HEIGHT, half: () => HALF});
  const {L, N} = track;
  const BEAM_V = (LAP - SECTORS[9].from) / 30;   // the Sky Beam takes 30 s

  // the road's own frame every metre: forward, up (banked a little into bends; pitched on the beam), right
  const PX = new Float32Array(N + 1), PY = new Float32Array(N + 1), PZ = new Float32Array(N + 1), FX = new Float32Array(N + 1), FY = new Float32Array(N + 1), FZ = new Float32Array(N + 1);
  const UX = new Float32Array(N + 1), UY = new Float32Array(N + 1), UZ = new Float32Array(N + 1), RX = new Float32Array(N + 1), RY = new Float32Array(N + 1), RZ = new Float32Array(N + 1);
  {
    const n = N, ix = i => ((i % n) + n) % n, f0 = new Float32Array(n * 3), r0 = new Float32Array(n * 3), kap = new Float32Array(n), bank = new Float32Array(n);
    for(let i = 0; i < n; i++){ const a = ix(i - 2), b = ix(i + 2), o = i * 3; let fx = track.X[b] - track.X[a], fy = track.Y[b] - track.Y[a], fz = track.Z[b] - track.Z[a]; const l = Math.hypot(fx, fy, fz) || 1; f0[o] = fx / l; f0[o + 1] = fy / l; f0[o + 2] = fz / l;
      const h = Math.hypot(f0[o], f0[o + 2]) || 1; r0[o] = -f0[o + 2] / h; r0[o + 1] = 0; r0[o + 2] = f0[o] / h; }
    for(let i = 0; i < n; i++){ const a = ix(i - 8) * 3, b = ix(i + 8) * 3, o = i * 3; kap[i] = ((f0[b] - f0[a]) * r0[o] + (f0[b + 2] - f0[a + 2]) * r0[o + 2]) / 16; }
    for(let i = 0; i < n; i++){ let sm = 0; for(let k = -24; k <= 24; k++) sm += kap[ix(i + k)]; bank[i] = clamp(sm / 49 * 14, -0.22, 0.22); }
    for(let i = 0; i <= N; i++){ const j = i % n, o = j * 3; PX[i] = track.X[i]; PY[i] = track.Y[i]; PZ[i] = track.Z[i];
      const fx = f0[o], fy = f0[o + 1], fz = f0[o + 2];
      // up: square to forward, leaning with the bank
      let ux = -fx * fy, uy = 1 - fy * fy, uz = -fz * fy; let ul = Math.hypot(ux, uy, uz) || 1; ux /= ul; uy /= ul; uz /= ul;
      const c = Math.cos(bank[j]), s = Math.sin(bank[j]); ux = ux * c + r0[o] * s; uy = uy * c; uz = uz * c + r0[o + 2] * s;
      const d = ux * fx + uy * fy + uz * fz; ux -= fx * d; uy -= fy * d; uz -= fz * d; ul = Math.hypot(ux, uy, uz) || 1; ux /= ul; uy /= ul; uz /= ul;
      FX[i] = fx; FY[i] = fy; FZ[i] = fz; UX[i] = ux; UY[i] = uy; UZ[i] = uz; RX[i] = fy * uz - fz * uy; RY[i] = fz * ux - fx * uz; RZ[i] = fx * uy - fy * ux; }
  }
  function mainFr(s, o){
    o = o || {}; const w = track.wrap(s), f = w * N / L, i = Math.min(N - 1, Math.floor(f)), u = f - i;
    o.x = lerp(PX[i], PX[i + 1], u); o.y = lerp(PY[i], PY[i + 1], u); o.z = lerp(PZ[i], PZ[i + 1], u);
    let fx = lerp(FX[i], FX[i + 1], u), fy = lerp(FY[i], FY[i + 1], u), fz = lerp(FZ[i], FZ[i + 1], u), l = Math.hypot(fx, fy, fz) || 1; o.fx = fx / l; o.fy = fy / l; o.fz = fz / l;
    let ux = lerp(UX[i], UX[i + 1], u), uy = lerp(UY[i], UY[i + 1], u), uz = lerp(UZ[i], UZ[i + 1], u); l = Math.hypot(ux, uy, uz) || 1; o.ux = ux / l; o.uy = uy / l; o.uz = uz / l;
    o.rx = o.fy * o.uz - o.fz * o.uy; o.ry = o.fz * o.ux - o.fx * o.uz; o.rz = o.fx * o.uy - o.fy * o.ux; o.s = w; return o;
  }
  /* ---------- the fork: the right-hand road to Frost Lagoon, from the jungle border to the cloud border ----------
     A second path that peels off to the right and dips into a basin, then comes back. It is measured so that its 325 lap metres
     are spread evenly along it (it is about a tenth longer than the jungle road, so it rides a little faster).
     BR.pick: the road chosen for this lap; BR.on: the road in use, fixed while you are within 40 m of either end. */
  const BR = {from: 1020, to: 1345, on: false, pick: false, chosen: null, force: null, inWin: false, OFF: 75, DROP: 3};
  { const fq = Q.get('fork'); if(fq === 'r') BR.force = true; if(fq === 'l') BR.force = false; }
  {
    const M = BR.to - BR.from, base = [], q = {}, qq = {};
    const bump = s => smooth(BR.from, BR.from + 130, s) * smooth(BR.to, BR.to - 130, s);
    for(let k = 0; k <= M * 2; k++){ const s = BR.from + k / 2; mainFr(s, q); const h = Math.hypot(q.fx, q.fz) || 1, b = bump(s); base.push([q.x - q.fz / h * BR.OFF * b, q.y - BR.DROP * b, q.z + q.fx / h * BR.OFF * b, s]); }
    const cum = [0]; for(let k = 1; k < base.length; k++){ const a = base[k - 1], c = base[k]; cum.push(cum[k - 1] + Math.hypot(c[0] - a[0], c[1] - a[1], c[2] - a[2])); }
    BR.len = cum[cum.length - 1]; BR.M = M;
    const A = n => new Float32Array(n + 1); BR.X = A(M); BR.Y = A(M); BR.Z = A(M); BR.FX = A(M); BR.FY = A(M); BR.FZ = A(M); BR.UX = A(M); BR.UY = A(M); BR.UZ = A(M); BR.RX = A(M); BR.RY = A(M); BR.RZ = A(M); BR.B = A(M);
    let j = 0; for(let k = 0; k <= M; k++){ const want = k / M * BR.len; while(j < cum.length - 2 && cum[j + 1] < want) j++; const u = clamp((want - cum[j]) / ((cum[j + 1] - cum[j]) || 1), 0, 1);
      BR.X[k] = lerp(base[j][0], base[j + 1][0], u); BR.Y[k] = lerp(base[j][1], base[j + 1][1], u); BR.Z[k] = lerp(base[j][2], base[j + 1][2], u); BR.B[k] = bump(lerp(base[j][3], base[j + 1][3], u)); }
    for(let k = 0; k <= M; k++){ const a = Math.max(0, k - 2), c = Math.min(M, k + 2); let fx = BR.X[c] - BR.X[a], fy = BR.Y[c] - BR.Y[a], fz = BR.Z[c] - BR.Z[a], l = Math.hypot(fx, fy, fz) || 1; fx /= l; fy /= l; fz /= l;
      // up: level on the branch, the main road's banked up at its two ends, so the roll joins without a step
      mainFr(BR.from + k, qq); const b = BR.B[k]; let ux = lerp(qq.ux, -fx * fy, b), uy = lerp(qq.uy, 1 - fy * fy, b), uz = lerp(qq.uz, -fz * fy, b);
      const d = ux * fx + uy * fy + uz * fz; ux -= fx * d; uy -= fy * d; uz -= fz * d; l = Math.hypot(ux, uy, uz) || 1; ux /= l; uy /= l; uz /= l;
      BR.FX[k] = fx; BR.FY[k] = fy; BR.FZ[k] = fz; BR.UX[k] = ux; BR.UY[k] = uy; BR.UZ[k] = uz; BR.RX[k] = fy * uz - fz * uy; BR.RY[k] = fz * ux - fx * uz; BR.RZ[k] = fx * uy - fy * ux; }
    BR.track = {N: M, L: M, X: BR.X, Z: BR.Z};
  }
  function brFr(w, o){
    o = o || {}; const f = clamp(w - BR.from, 0, BR.M), i = Math.min(BR.M - 1, Math.floor(f)), u = f - i;
    o.x = lerp(BR.X[i], BR.X[i + 1], u); o.y = lerp(BR.Y[i], BR.Y[i + 1], u); o.z = lerp(BR.Z[i], BR.Z[i + 1], u);
    let fx = lerp(BR.FX[i], BR.FX[i + 1], u), fy = lerp(BR.FY[i], BR.FY[i + 1], u), fz = lerp(BR.FZ[i], BR.FZ[i + 1], u), l = Math.hypot(fx, fy, fz) || 1; o.fx = fx / l; o.fy = fy / l; o.fz = fz / l;
    let ux = lerp(BR.UX[i], BR.UX[i + 1], u), uy = lerp(BR.UY[i], BR.UY[i + 1], u), uz = lerp(BR.UZ[i], BR.UZ[i + 1], u); l = Math.hypot(ux, uy, uz) || 1; o.ux = ux / l; o.uy = uy / l; o.uz = uz / l;
    o.rx = o.fy * o.uz - o.fz * o.uy; o.ry = o.fz * o.ux - o.fx * o.uz; o.rz = o.fx * o.uy - o.fy * o.ux; o.s = w; return o;
  }
  const onBranch = s => { if(!BR.on) return false; const w = track.wrap(s); return w > BR.from && w < BR.to; };
  // where s is, as a frame: on the lagoon road while it is in use, else on the main road
  function fr(s, o){ return onBranch(s) ? brFr(track.wrap(s), o) : mainFr(s, o); }
  // a point beside the lagoon road on level ground (like flatAt)
  function brFlat(s, off, o){ o = brFr(track.wrap(s), o); const h = Math.hypot(o.fx, o.fz) || 1; o.tx = o.fx / h; o.tz = o.fz / h; o.x += -o.tz * off; o.z += o.tx * off; return o; }
  const brY = s => { const f = clamp(track.wrap(s) - BR.from, 0, BR.M), i = Math.min(BR.M - 1, Math.floor(f)); return lerp(BR.Y[i], BR.Y[i + 1], f - i); };
  const at3 = (s, off, up, o) => { o = fr(s, o); o.x += o.rx * off + o.ux * up; o.y += o.ry * off + o.uy * up; o.z += o.rz * off + o.uz * up; return o; };
  const M4 = new T.Matrix4(), B1 = V(0, 0, 0), B2 = V(0, 0, 0), B3 = V(0, 0, 0);
  function orient(obj, o){ M4.makeBasis(B1.set(o.rx, o.ry, o.rz), B2.set(o.ux, o.uy, o.uz), B3.set(-o.fx, -o.fy, -o.fz)); obj.quaternion.setFromRotationMatrix(M4); }
  const Q0 = {}, Q1 = {}, Q2 = {}, Q3 = {}, Q4 = {}, QB = {}, QS = {};
  // a point beside the road on level ground (no bank, no pitch): for things standing on the land
  const flatAt = (s, off, o) => { o = track.at(s, o); o.x += o.rx * off; o.z += o.rz * off; return o; };
  // the same, on whichever road is in use at s
  const landAt = (s, off, o) => onBranch(s) ? brFlat(s, off, o) : flatAt(s, off, o);
  const yawTo = (o) => Math.atan2(-o.tx, -o.tz);   // face along the road

  /* ---------- the look ---------- */
  const look = makeLook(T), U = look.U, life = makeLife(kit, look);
  const scene = new T.Scene();
  scene.add(look.sky);
  const hemi = new T.HemisphereLight(0xffffff, 0x404060, 1.2), keyL = new T.DirectionalLight(0xffffff, 1.6), rimL = new T.DirectionalLight(0xffffff, 1.4);
  scene.add(hemi, keyL, keyL.target, rimL, rimL.target);
  const pTmp = new T.Color();

  // particles: crisp painted dots, embers, sparkles, mist, spray, spores
  const dots = particles(T, scene, {n: 900, color: 0x9ff0ff, add: false, soft: 0.12});
  const embers = particles(T, scene, {n: 700, color: 0xffa040, add: true, soft: 0.35});
  const sparks = particles(T, scene, {n: 600, color: 0xfff0a0, add: true, soft: 0.3});
  const mist = particles(T, scene, {n: 400, color: 0xfff4f0, add: false, soft: 0.95});
  const spray = particles(T, scene, {n: 500, color: 0x8fdcf0, add: false, soft: 0.2});
  const spores = particles(T, scene, {n: 500, color: 0x9affb0, add: true, soft: 0.4});
  const reds = particles(T, scene, {n: 300, color: 0xff4a5a, add: false, soft: 0.15});
  const pools = [dots, embers, sparks, mist, spray, spores, reds];
  const per = (rate, dt) => { const x = rate * dt; return Math.floor(x) + (rnd() < x % 1 ? 1 : 0); };

  /* ---------- the road: a painted ribbon, its colour per place, dashes down both edges, dots down the middle ---------- */
  const roadU = Object.assign({}, U, {uL: {value: L}, uRider: {value: 0}, uPulseS: {value: -999}, uPulseT: {value: -99}, uBeam: {value: V(SECTORS[9].from, AT.land, AT.top)}, uBr: {value: V(BR.from, BR.to, 0)}});
  const ROADCOL = {boulevard: ['#f2b65a', '#fff0b0'], impact: ['#3e2e5c', '#9ff0ff'], spires: ['#d6a39a', '#fff2d0'], jungle: ['#22344a', '#7affd0'], clouds: ['#ffc4cc', '#ffffff'], forge: ['#fff0c8', '#ff9a3a'],
    savanna: ['#ffc977', '#fff6d6'], ember: ['#3a1c2a', '#ffb02a'], grinner: ['#3a1c2a', '#ffd04a'], beam: ['#3c3a82', '#7ad8ff'], lagoon: ['#4a5aa8', '#ffffff']};
  const road = (() => {
    const pos = new Float32Array((N + 1) * 6), aS = new Float32Array((N + 1) * 2), aU = new Float32Array((N + 1) * 2), cA = new Float32Array((N + 1) * 6), cB = new Float32Array((N + 1) * 6), idx = [];
    const ca = new T.Color(), cb = new T.Color(), cc = new T.Color(), cd = new T.Color();
    for(let i = 0; i <= N; i++){ const s = i * L / N, sec = SECTORS[secOf(Math.min(s, L - 0.01))], nx = SECTORS[(SECTORS.indexOf(sec) + 1) % SECTORS.length], k = smooth(sec.to - 12, sec.to + 12, s);
      ca.set(ROADCOL[sec.key][0]).lerp(cc.set(ROADCOL[nx.key][0]), k); cb.set(ROADCOL[sec.key][1]).lerp(cd.set(ROADCOL[nx.key][1]), k);
      for(let q = 0; q < 2; q++){ const sg = q ? 1 : -1, j = i * 2 + q; pos[j * 3] = PX[i] + RX[i] * sg * HALF; pos[j * 3 + 1] = PY[i] + RY[i] * sg * HALF + 0.03; pos[j * 3 + 2] = PZ[i] + RZ[i] * sg * HALF; aS[j] = s; aU[j] = sg;
        cA.set([ca.r, ca.g, ca.b], j * 3); cB.set([cb.r, cb.g, cb.b], j * 3); }
      if(i < N){ const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('aS', new T.BufferAttribute(aS, 1)); g.setAttribute('aU', new T.BufferAttribute(aU, 1));
    g.setAttribute('aCa', new T.BufferAttribute(cA, 3)); g.setAttribute('aCb', new T.BufferAttribute(cB, 3)); g.setAttribute('aBr', new T.BufferAttribute(new Float32Array((N + 1) * 2), 1)); g.setIndex(idx); g.computeBoundingSphere();
    const m = new T.Mesh(g, new T.ShaderMaterial({side: T.DoubleSide, toneMapped: false, uniforms: roadU, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
      vertexShader: 'attribute float aS; attribute float aU; attribute vec3 aCa; attribute vec3 aCb; attribute float aBr; varying float vS; varying float vU; varying vec3 vA; varying vec3 vB; varying vec3 vW; varying float vBr; void main(){ vS = aS; vU = aU; vA = aCa; vB = aCb; vBr = aBr; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: `uniform vec3 uFog, uCam; uniform float uFogNear, uFogFar, uCurtain, uT, uL, uRider, uPulseS, uPulseT, uGrain, uFlash; uniform vec3 uBeam, uBr; varying float vS; varying float vU; varying vec3 vA; varying vec3 vB; varying vec3 vW; varying float vBr;
        float pgHash(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
        void main(){
          float ds = mod(vS - uRider + uL, uL); if(ds > 1300.0 && ds < uL - 220.0) discard;   // only the road near you is drawn
          if(vBr < 0.5 && uBr.z > 0.5 && vS > uBr.x + 0.5 && vS < uBr.y - 0.5) discard;   // the jungle road, while you take the lagoon road
          if(vBr > 0.5 && uBr.z < 0.5) discard;   // the lagoon road, while you don't
          float e = abs(vU), along = vS;
          vec3 col = vA;
          float beam = step(uBeam.x + 36.0, vS) * step(vS, uBeam.y - 10.0) * mix(1.0, 0.4, step(uBeam.z, vS));   // full light up the climb, softer on the slide down
          // the edges: a band of the place's light colour, broken into dashes; dots down the middle
          float edge = smoothstep(0.78, 0.82, e) * (1.0 - smoothstep(0.93, 0.97, e));
          float dash = step(0.38, fract(along / 3.2));
          // Ink strokes on land, paired filaments on the airborne roads.
          float sky=smoothstep(1335.,1360.,vS)*(1.-smoothstep(1940.,1963.,vS));
          float wild=smoothstep(270.,306.,vS)*(1.-smoothstep(2910.,2940.,vS))*(1.-sky);
          if(sky>0.){
            float thread=1.-smoothstep(.01,.033,abs(e-.65-.035*sin(along*.44)));
            col=mix(col,col*vec3(.79,.66,.88),sky*(.6+.28*sin(vU*16.+sin(along*.3))));
            edge=mix(edge,max(thread*.72,1.-smoothstep(.025,.06,abs(e-.89))),sky);
            dash=mix(dash,.8+.2*sin(along*.96-uT*1.5),sky);
          }
          if(wild>0.){
            float sweep=sin(along*.29+vU*3.)+.38*sin(along*.93-vU*1.8);
            float brush=e+.045*sweep;
            float veining=sin(brush*48.+sweep*1.8);
            float shade=smoothstep(.28,.5,sin(along*.36+vU*1.8)+.6*sin(along*.77-vU*4.));
            col*=1.-wild*(.08+.26*shade+.065*step(.48,veining)*smoothstep(-.2,.5,sweep));
            col=mix(col,vB,.24*wild*smoothstep(.74,.95,brush));
            edge=mix(edge,1.-smoothstep(.012,.048,abs(brush-.86)),wild);
            dash=mix(dash,smoothstep(-.62,-.37,sin(along*1.35+vU*3.)+.55*sweep),wild);
          }
          col = mix(col, vB, edge * dash);
          col = mix(col, vA * 0.72, smoothstep(0.96, 1.0, e));
          float dc = length(vec2(fract(along / 4.0) - 0.5, e * 1.4)) ; col = mix(col, vB, (1.-smoothstep(0.08, 0.11, dc)) * 0.85 * (1.-wild));
          // the wave of dashes each turn of the pedals sends up the road
          float age = uT - uPulseT, pd = vS - (uPulseS + 3.0 + age * 24.0), pulse = exp(-pd * pd * 0.05) * exp(-age * 1.4) * smoothstep(0.0, 0.1, age);
          float pdash = step(0.5, fract(e * 3.0 + along * 0.0)) * step(0.3, fract(along / 1.6));
          col = mix(col, vB * 1.15 + 0.1, pulse * pdash * 0.9);
          // the beam: the road is a shaft of light running up
          col = mix(col, mix(vec3(1.0, 0.96, 0.84), vec3(0.6, 0.9, 1.0), smoothstep(0.4, 1.0, e)) + 0.1 * step(0.5, fract(vS / 2.0 - uT * 3.0)), beam);
          float d = length(uCam - vW); float f = smoothstep(uFogNear, uFogFar, d); f = max(f * f * (3.0 - 2.0 * f), uCurtain * smoothstep(6.0, 26.0, d)); col = mix(col, uFog, clamp(f, 0.0, 1.0) * (1.0 - beam * 0.7));
          col += uFlash; col += (pgHash(gl_FragCoord.xy + floor(uT * 12.0) * 17.0) - 0.5) * 0.03 * uGrain;
          gl_FragColor = vec4(col, 1.0);
          #include <colorspace_fragment>
        }`}));
    m.frustumCulled = false; m.renderOrder = 1; scene.add(m); return m;
  })();
  // the lagoon road: the same painted ribbon along the right-hand path, in the lagoon's colours (the spires' and the clouds' at its two ends)
  {
    const M = BR.M, pos = new Float32Array((M + 1) * 6), aS = new Float32Array((M + 1) * 2), aU = new Float32Array((M + 1) * 2), cA = new Float32Array((M + 1) * 6), cB = new Float32Array((M + 1) * 6), idx = [];
    const ca = new T.Color(), cb = new T.Color(), cc = new T.Color();
    for(let k = 0; k <= M; k++){ const e0 = smooth(14, 0, k), e1 = smooth(M - 14, M, k);
      ca.set(ROADCOL.lagoon[0]).lerp(cc.set(ROADCOL.spires[0]), e0).lerp(cc.set(ROADCOL.clouds[0]), e1); cb.set(ROADCOL.lagoon[1]).lerp(cc.set(ROADCOL.spires[1]), e0).lerp(cc.set(ROADCOL.clouds[1]), e1);
      for(let q = 0; q < 2; q++){ const sg = q ? 1 : -1, j = k * 2 + q; pos[j * 3] = BR.X[k] + BR.RX[k] * sg * HALF; pos[j * 3 + 1] = BR.Y[k] + BR.RY[k] * sg * HALF + 0.03; pos[j * 3 + 2] = BR.Z[k] + BR.RZ[k] * sg * HALF; aS[j] = BR.from + k; aU[j] = sg;
        cA.set([ca.r, ca.g, ca.b], j * 3); cB.set([cb.r, cb.g, cb.b], j * 3); }
      if(k < M){ const a = k * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('aS', new T.BufferAttribute(aS, 1)); g.setAttribute('aU', new T.BufferAttribute(aU, 1));
    g.setAttribute('aCa', new T.BufferAttribute(cA, 3)); g.setAttribute('aCb', new T.BufferAttribute(cB, 3)); g.setAttribute('aBr', new T.BufferAttribute(new Float32Array((M + 1) * 2).fill(1), 1)); g.setIndex(idx);
    const m = new T.Mesh(g, road.material); m.frustumCulled = false; m.renderOrder = 1; scene.add(m); BR.road = m;
  }
  function secOf(s){ let i = 0; for(let k = 0; k < SECTORS.length; k++) if(s >= SECTORS[k].from) i = k; return i; }

  /* ---------- the places ---------- */
  const places = {};
  // a place: its group (shown only near it), its far silhouettes, where its sun and light come from, and its set pieces
  function place(key, sec0){
    const sec = sec0 || SECTORS.find(q => q.key === key), g = new T.Group(), sil = new T.Group(); scene.add(g); scene.add(sil); g.visible = sil.visible = false;
    let fx = 0, fz = 0, cx = 0, cz = 0, cy = 0, n = 0; const o = {};
    for(let s = sec.from; s < sec.to; s += 4){ track.at(s, o); fx += o.tx; fz += o.tz; cx += o.x; cz += o.z; cy += o.y; n++; }
    const fl = Math.hypot(fx, fz) || 1, fwd = V(fx / fl, 0, fz / fl), right = V(-fwd.z, 0, fwd.x), center = V(cx / n, cy / n, cz / n), pal = sec.pal;
    const az = pal.sunDir[0] * Math.PI / 180, el = pal.sunDir[1] * Math.PI / 180;
    const sun = fwd.clone().multiplyScalar(Math.cos(az) * Math.cos(el)).addScaledVector(right, Math.sin(az) * Math.cos(el)).add(V(0, Math.sin(el), 0)).normalize();
    const lit = sun.clone().multiplyScalar(0.45).addScaledVector(right, 0.55).add(V(0, 0.75, 0)).normalize();
    const P = places[key] = {key, sec, g, sil, fwd, right, center, sun, lit, pal, upd: [], ver: 0, groundY: s => track.Y[Math.round(track.wrap(s) * N / L) % N]};
    return P;
  }
  function silhouettes(P, profile, seed, lift = 0){
    P.pal.far.forEach((c, i) => { const r = [760, 1150, 1650][i], m = look.silhouette(r, c, (a, s) => look.PROFILES[profile](a, s) * (1 + i * 0.35) + lift, seed + i * 3.1); m.position.set(P.center.x, P.center.y - 20, P.center.z); m.renderOrder = -5 - i; P.sil.add(m); }); }

  /* the ground of a place: a grid round its stretch of road, height by distance from the road (flat to 12 m, so nothing ever pokes through the road
     or the manta's lane), coloured by the place's own painter. prof(D, x, z, s) gives the height over the road; paint(D, x, z, s, y) the colour. */
  function ground(P, W, cell, prof, paint, opt = {}){
    const sec = P.sec, s0 = sec.from - (opt.pre ?? 30), s1 = sec.to + (opt.post ?? 30); let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; const o = {};
    for(let s = s0; s <= s1; s += 4){ track.at(s, o); x0 = Math.min(x0, o.x); x1 = Math.max(x1, o.x); z0 = Math.min(z0, o.z); z1 = Math.max(z1, o.z); }
    x0 -= W; x1 += W; z0 -= W; z1 += W; const nx = Math.ceil((x1 - x0) / cell) + 1, nz = Math.ceil((z1 - z0) / cell) + 1;
    const inS = s => { const a = track.wrap(s - s0); return a <= s1 - s0; };
    const F = trackField(track, x0, z0, cell, nx, nz, W + cell * 2, s => !inS(s)), FA = trackField(track, x0, z0, cell, nx, nz, W + cell * 2);   // FA: the whole road, so this ground never rises over another stretch of it
    const FB = opt.avoidBr ? trackField(BR.track, x0, z0, cell, nx, nz, W + cell * 2) : null;   // and the lagoon road, beside the fork
    const pos = new Float32Array(nx * nz * 3), colA = new Float32Array(nx * nz * 3), keep = new Uint8Array(nx * nz), c = new T.Color();
    for(let gz = 0; gz < nz; gz++) for(let gx = 0; gx < nx; gx++){ const j = gz * nx + gx, x = x0 + gx * cell, z = z0 + gz * cell, I = F.I[j], D = Math.min(F.D[j], W + cell * 2);
      const si = I < 0 ? 0 : I, s = si * L / N, yr = I < 0 ? P.center.y : track.Y[si], y = yr + prof(D, x, z, s);
      pos[j * 3] = x; pos[j * 3 + 1] = y; pos[j * 3 + 2] = z; keep[j] = I >= 0 && D < W && D <= FA.D[j] + cell * 1.5 && (!FB || D <= FB.D[j] + cell * 1.5) ? 1 : 0; c.set(paint(D, x, z, s, y - yr)); colA.set([c.r, c.g, c.b], j * 3); }
    const idx = []; for(let gz = 0; gz < nz - 1; gz++) for(let gx = 0; gx < nx - 1; gx++){ const a = gz * nx + gx, b = a + 1, cc = a + nx, d = cc + 1; if(keep[a] + keep[b] + keep[cc] + keep[d] >= 3) idx.push(a, cc, b, b, cc, d); }
    const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.BufferAttribute(pos, 3)); geo.setAttribute('color', new T.BufferAttribute(colA, 3)); geo.setIndex(idx); geo.computeVertexNormals();
    const bank = paintBanks(T,P,track,F,geo,AT,RY);
    const m = new T.Mesh(geo, look.painted({vc: true, rim: 0, dash: opt.dash ?? 0.55, shadeMix: 0.45, bank})); m.renderOrder = 0; P.g.add(m); P.ground = m;
    if(bank) m.material.uniforms.uRayShadow={value:new T.Vector2(-100,0)};
    P.groundY = (s, off) => { const q = flatAt(s, off, Q4); const D = Math.abs(off); return track.Y[Math.round(track.wrap(s) * N / L) % N] + prof(D, q.x, q.z, s); };
    return m;
  }
  const vn = life.vn, hs = (x, z) => { const s = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453; return s - Math.floor(s); };
  const flat12 = D => D < 12 ? -0.08 + 0.04 * smooth(6, 12, D) : -0.04;
  // stand a group on the land beside the road at s, off metres to the right, turned yaw from facing along the road
  function stand(P, obj, s, off, yaw = 0, lift = 0){ const q = flatAt(s, off, Q2); obj.position.set(q.x, P.groundY(s, off) + lift, q.z); obj.rotation.set(0, yawTo(q) + yaw, 0); P.g.add(obj); return obj; }
  // a scatter of one shape (an instanced mesh) beside the road between a and b, between near and far metres out
  function scatter(P, geo, mat, n, a, b, near, far, sc, fn){
    const im = new T.InstancedMesh(geo, mat, n), m = new T.Object3D(), list = [];
    for(let i = 0; i < n; i++){ const s = rr(a, b), side = rnd() < 0.5 ? -1 : 1, off = side * rr(near, far), q = flatAt(s, off, Q2), k = rr(sc[0], sc[1]);
      m.position.set(q.x, P.groundY(s, off), q.z); m.rotation.set(0, rr(0, TAU), 0); m.scale.setScalar(k); if(fn) fn(m, i, s, off); m.updateMatrix(); im.setMatrixAt(i, m.matrix); list.push({s, off, k}); }
    im.instanceMatrix.needsUpdate = true; im.frustumCulled = false; P.g.add(im); im.userData.list = list; return im;
  }
  // a bank of painted cloud across the road at a border, open in the middle where you pass
  function curtainClouds(P, s, colours){
    for(let i = 0; i < 10; i++){ const side = i % 2 ? 1 : -1, w = rr(16, 34), m = life.cloud(w, rr(9, 16), colours), off = side * (w * 0.6 + rr(16, 30)), up = rr(-4, 14); const q = at3(s + rr(-14, 14), off, up, Q2); m.position.set(q.x, q.y, q.z); P.g.add(m); }
    for(let i = 0; i < 4; i++){ const m = life.cloud(rr(20, 30), rr(6, 9), colours); const q = at3(s + rr(-10, 10), rr(-6, 10), 0, Q2); m.position.set(q.x, q.y + 13 + m.userData.under, q.z); P.g.add(m); }
  }

  /* ----- 1. Sunset Boulevard: the city under the red sun ----- */
  const BLV = place('boulevard');
  {
    const P = BLV;
    ground(P, 220, 5, (D, x, z) => flat12(D) + (D > 60 ? smooth(60, 200, D) * 18 * vn(x * 0.01, 0, z * 0.01) : 0), (D, x, z, s) => {
      if(D < 15){ const line = Math.abs(((s / 7) % 1 + 1) % 1 - 0.5) > 0.46 || Math.abs(D - 9) < 0.35 || Math.abs(D - 14) < 0.4; return line ? '#d48a3c' : '#f2b65a'; }
      if(D < 60) return vn(x * 0.2, 1, z * 0.2) > 0.6 ? '#2e5a8a' : '#2c3c86';
      return vn(x * 0.02, 2, z * 0.02) > 0.55 ? '#5a3a7a' : '#3c3474'; }, {dash: 0});
    silhouettes(P, 'city', 1.3);
    // the city: blocks of navy and blue with rows of warm windows, arches on the boulevard side, gardens and halo trees on the roofs
    const winC = (p, n) => { if(n.y > 0.7) return '#3f8a4a'; const w = Math.sin(p.y * 2.1) > 0.45 && Math.sin((p.x + p.z) * 1.6) > 0.2; return w ? '#ffd27a' : Math.abs(n.x) > Math.abs(n.z) ? '#26347a' : '#33489a'; };
    const blocks = []; const BOX = new T.BoxGeometry(1, 1, 1);
    for(let s = -60; s < 340; s += rr(14, 22)) for(const side of [-1, 1]){ const off = side * rr(30, 40), w = rr(10, 16), h = rr(7, 16), d = rr(10, 16), q = flatAt(s, off, Q2), yaw = yawTo(q);
      blocks.push({geo: BOX, pos: [q.x, P.groundY(s, off) + h / 2, q.z], scl: [w, h, d], rot: [0, yaw, 0], col: winC});
      blocks.push({geo: BOX, pos: [q.x - Math.sin(yaw) * 0, P.groundY(s, off) + h + 0.4, q.z], scl: [w * 0.9, 0.8, d * 0.9], rot: [0, yaw, 0], col: '#f0a24a'}); }
    P.g.add(kit.sculpt(blocks, look.painted({vc: true, rim: 0.25, dash: 0, facade:true})));
    // halo trees and ringed lamp posts along the boulevard
    for(let s = -40; s < 300; s += 26) for(const side of [-1, 1]){ const t = life.haloTree(); t.g.scale.setScalar(rr(0.9, 1.2)); stand(P, t.g, s + rr(-4, 4), side * rr(19, 22), rr(0, TAU)); }
    const postM = look.painted({color: '#2a2a5a', rim: 0.8}), ringM = life.glowP('#ffe27a');
    for(let s = -30; s < 300; s += 18) for(const side of [-1, 1]){ const off = side < 0 ? -6.2 : 16.5, pg = new T.Group(); const p = new T.Mesh(new T.CylinderGeometry(0.12, 0.16, 5, 6), postM); p.position.y = 2.5; pg.add(p);
      const r = new T.Mesh(new T.TorusGeometry(0.55, 0.08, 6, 18), ringM); r.position.y = 5.3; r.rotation.x = Math.PI / 2; pg.add(r); const b = new T.Mesh(new T.SphereGeometry(0.22, 8, 6), ringM); b.position.y = 5.0; pg.add(b); stand(P, pg, s, off); }
    // the crowd on both sides, a few with green banners
    const fig = life.figureGeo();
    P.crowd = scatter(P, fig, look.painted({vc: true, rim: 0.6}), 160, -30, 300, 14.5, 17.5, [0.9, 1.15]);
    const flagM = look.painted({color: '#3a8a4a', rim: 0.8, side: T.DoubleSide});
    P.flags = []; for(let i = 0; i < 14; i++){ const fg = new T.Group(), pole = new T.Mesh(new T.CylinderGeometry(0.04, 0.04, 3.4, 4), postM); pole.position.y = 1.7; fg.add(pole); const f = new T.Mesh(new T.PlaneGeometry(1.1, 1.6), flagM); f.position.set(0.55, 2.6, 0); fg.add(f); stand(P, fg, rr(0, 280), (i % 2 ? 1 : -1) * rr(15.5, 17.5), rr(-0.5, 0.5)); P.flags.push(f); }
    // the start arch, with the lap sign under it
    { const ag = new T.Group(), am = look.painted({color: '#e8e4f4', rim: 1, dash: 0.5}); for(const side of [-1, 1]){ const pil = new T.Mesh(new T.CylinderGeometry(0.7, 0.9, 9, 8), am); pil.position.set(side * 18, 4.5, 0); ag.add(pil); }
      const arch = new T.Mesh(new T.TorusGeometry(18, 0.8, 8, 48, Math.PI), am); arch.position.y = 9; ag.add(arch);
      for(let i = 0; i < 13; i++){ const d = new T.Mesh(new T.SphereGeometry(0.5, 8, 6), ringM); const a = i / 12 * Math.PI; d.position.set(Math.cos(a) * 18, 9 + Math.sin(a) * 18, -0.9); ag.add(d); }
      const q = flatAt(2, 4, Q2); ag.position.set(q.x, P.groundY(2, 0), q.z); ag.rotation.y = yawTo(q); P.g.add(ag); }
    // the egg ship over the sun, and pods round it
    P.egg = life.eggShip(); P.egg.g.scale.setScalar(1.6); P.g.add(P.egg.g);
    { const far = P.center.clone().addScaledVector(P.sun, 520); P.eggHome = V(far.x, Math.max(70, far.y), far.z); P.egg.g.position.copy(P.eggHome); }
    P.pods = [0, 1, 2, 3].map(i => { const p = life.pod(['#ffe27a', '#7affd0', '#ff9a5a', '#ffe27a'][i]); P.g.add(p.g); return {g: p.g, ph: i * TAU / 4, r: rr(30, 60), h: rr(30, 55)}; });
    P.upd.push((dt, t, s) => { P.egg.update(dt, t); const ph = P.eggPhase || 0;
      P.pods.forEach(p => { const a = t * 0.25 + p.ph; p.g.position.set(P.egg.g.position.x + Math.cos(a) * p.r, P.egg.g.position.y - 10 + Math.sin(t * 0.7 + p.ph) * 4 - ph * 20, P.egg.g.position.z + Math.sin(a) * p.r); p.g.rotation.y = -a; });
      P.flags.forEach((f, i) => { f.rotation.y = Math.sin(t * 3 + i) * 0.4; });
      if(P.lanterns && rnd() < dt * 6){ const q = flatAt(s + rr(-20, 120), (rnd() < 0.5 ? -1 : 1) * rr(14, 30), Q2); embers.add(q.x, 1.5, q.z, 0, rr(1.2, 2.2), 0, rr(6, 10), 0.5, 0.35, 1); } });
  }

  /* ----- 2. Impact Plain: meteors on a purple lava plain with pale blue pools ----- */
  const IMP = place('impact');
  {
    const P = IMP;
    ground(P, 210, 4, (D, x, z) => { if(D < 12) return flat12(D); const pool = vn(x * 0.045, 0, z * 0.045); return smooth(12, 40, D) * (vn(x * 0.07, 3, z * 0.07) * 2.2 - (pool > 0.62 ? 0.8 : 0)) + smooth(70, 200, D) * 26 * vn(x * 0.012, 5, z * 0.012); },
      (D, x, z, s, h) => { if(D < 3.6) return '#3e2e5c'; const pool = vn(x * 0.045, 0, z * 0.045), crack = Math.abs(vn(x * 0.06, 9, z * 0.06) - 0.5);
        if(D > 7 && pool > 0.665) return '#9eb4e2'; if(D > 7 && pool > 0.62) return '#d4e2fa'; if(D > 6 && crack < 0.018) return '#ff6a24'; if(D > 6 && crack < 0.03) return '#ffb03a';
        return h > 8 ? (vn(x * 0.03, 4, z * 0.03) > 0.55 ? '#5a3a66' : '#4a3060') : vn(x * 0.15, 2, z * 0.15) > 0.6 ? '#382a52' : '#4a3560'; });
    silhouettes(P, 'rocks', 4.1);
    // jagged rocks, rimmed in gold by the palette
    P.rocks = scatter(P, life.ROCK, look.painted({color: '#4a3462', rim: 1.2, dash: 0.6}), 70, P.sec.from - 20, P.sec.to + 20, 25, 120, [1.5, 7], m => { m.scale.y *= rr(0.8, 1.8); });
    // the molten planet in the sky
    { const mp = new T.Mesh(new T.SphereGeometry(260, 40, 28), look.painted({color: '#3a2a5a', rim: 1.4, emis: 0.05, fogK: 0})); const p = P.center.clone().addScaledVector(P.fwd, 1900).addScaledVector(P.right, -700); mp.position.set(p.x, 520, p.z); P.g.add(mp);
      const lava = new T.Mesh(new T.SphereGeometry(262, 40, 28, 0, Math.PI * 0.9, Math.PI * 0.45, Math.PI * 0.55), look.painted({color: '#ff8a2a', emis: 0.6, rim: 0, fogK: 0})); lava.position.copy(mp.position); lava.lookAt(P.center); lava.rotateY(-0.6); P.g.add(lava); P.planet = mp; }
    P.meteors = [0, 1, 2, 3, 4, 5, 6, 7].map(() => { const m = life.meteor(); m.g.visible = false; P.g.add(m.g); return {m, live: false}; });
    P.splash = life.splash(); P.splash.g.visible = false; P.g.add(P.splash.g);
  }
  // a meteor from the sky to a point on the land, with a dotted trail; on landing, a splash, a flash and a boom
  function fallMeteor(to, size, dur, big){ const P = IMP, mm = P.meteors.find(x => !x.live); if(!mm) return; mm.live = true; const m = mm.m; m.g.visible = true; m.g.scale.setScalar(size);
    const from = to.clone().add(V(rr(-0.4, 0.4) * 300, 260 + rr(0, 120), rr(-0.4, 0.4) * 300)).addScaledVector(P.fwd, 120), dir = to.clone().sub(from).normalize(); m.g.lookAt(m.g.position.clone().add(dir)); m.g.rotateY(Math.PI);
    let t = 0; hear('pw-whistle', to.x, to.z, {vol: 0.6});
    act(dt => { t += dt; const u = Math.min(1, t / dur); m.g.position.lerpVectors(from, to, u); m.rock.rotation.x += dt * 2;
      for(let k = 0; k < 3; k++){ const b = m.g.position; dots.add(b.x - dir.x * k * size * 0.8, b.y - dir.y * k * size * 0.8, b.z - dir.z * k * size * 0.8, 0, 0, 0, rr(0.6, 1.2), size * 0.42, size * 0.1, 1); }
      if(u >= 1){ mm.live = false; m.g.visible = false; impact(to, size, big); return false; } }); }
  function impact(p, size, big){ hear('pw-boom', p.x, p.z, {vol: big ? 1.4 : 0.9}); const d = Math.hypot(p.x - rider.x, p.z - rider.z); if(d < 160){ kit.flash(clamp(0.6 - d / 300, 0.05, 0.5)); shake = Math.max(shake, clamp(1 - d / 140, 0, 0.7)); }
    for(let k = 0; k < (big ? 120 : 40); k++){ const a = rr(0, TAU), sp = rr(4, 18) * (big ? 1.6 : 1); embers.add(p.x, p.y + 1, p.z, Math.cos(a) * sp, rr(6, 22), Math.sin(a) * sp, rr(0.8, 2), rr(0.4, 1.2), 0.1, 1); }
    for(let k = 0; k < 16; k++) mist.add(p.x + rr(-6, 6), p.y + rr(0, 6), p.z + rr(-6, 6), rr(-3, 3), rr(1, 4), rr(-3, 3), rr(2, 4), size * 2.2, size * 5, 0.6);
    if(big){ const sp = IMP.splash; sp.g.visible = true; sp.g.position.copy(p); sp.g.scale.setScalar(size * 0.35); let t = 0; act(dt => { t += dt; sp.set(Math.min(1, t / 2.6)); if(t > 2.6){ sp.g.visible = false; return false; } }); } }

  /* ----- 3. Mossback Spires: pink dusk, rock spires with glowing rods, mossbacks grazing, mantas gliding ----- */
  const SPR = place('spires');
  {
    const P = SPR;
    ground(P, 210, 5, (D, x, z) => D < 12 ? flat12(D) : smooth(12, 40, D) * vn(x * 0.06, 1, z * 0.06) * 2 + smooth(60, 200, D) * 22 * vn(x * 0.01, 7, z * 0.01),
      (D, x, z) => { if(D < 3.6) return '#d6a39a'; const w = vn(x * 0.03, 5, z * 0.03); if(D > 20 && w > 0.66) return '#9ee6e0'; if(D > 20 && w > 0.63) return '#d8fff4'; return vn(x * 0.1, 0, z * 0.1) > 0.58 ? '#dca6a2' : '#c48a8c'; }, {avoidBr: true});
    silhouettes(P, 'spires', 2.7);
    P.spires = [];
    for(let i = 0; i < 16; i++){ const s = rr(P.sec.from - 20, P.sec.to + 30), side = i % 2 ? 1 : -1, off = side * rr(26, 110), sp = life.spire(rr(18, 48), i * 1.7); stand(P, sp.g, s, off, rr(0, TAU)); P.spires.push(sp); }
    // the great mesa, its caves full of lights
    { const mes = new T.Group(), rock = (p, n) => n.y > 0.7 ? '#7a9a6a' : vn(p.x * 0.05, p.y * 0.05, p.z * 0.05) > 0.6 ? '#7a5a7a' : '#6a4a6c'; mes.add(kit.sculpt([kit.ball(0, 60, 0, 70, 70, 60, rock), kit.ball(10, 135, 5, 90, 26, 70, rock), kit.ball(-20, 20, 0, 85, 30, 75, rock)], look.painted({vc: true, rim: 0.8, dash: 0.6})));
      const cm = life.glowP('#bff4ff'); for(let i = 0; i < 40; i++){ const d = new T.Mesh(new T.SphereGeometry(rr(0.8, 1.8), 6, 4), cm); const a = rr(-0.8, 0.8); d.position.set(Math.sin(a) * 88, rr(95, 122), Math.cos(a) * 70); mes.add(d); }
      const q = flatAt((P.sec.from + P.sec.to) / 2 + 60, -260, Q2); mes.position.set(q.x, 0, q.z); mes.lookAt(P.center.x, 0, P.center.z); P.g.add(mes); P.mesa = mes; }
    P.moss = [];
    for(let i = 0; i < 4; i++){ const m = life.mossback({scale: rr(1.45, 1.9)}); const s = P.sec.from + 40 + i * 80, off = i%2 ? rr(21,25) : -rr(11,15); stand(P, m.g, s, off, i % 2 ? -0.4 : 0.4); P.moss.push({m, s, off}); }
    P.mantas = []; for(let i = 0; i < 5; i++){ const m = life.manta({scale: rr(0.9, 1.4), top: pick(['#5f9a58', '#7aa84a', '#4a8a6a'])}); P.g.add(m.g); P.mantas.push({m, ph: rr(0, TAU), r: rr(50, 110), h: rr(26, 60), c: flatAt(rr(P.sec.from, P.sec.to), rr(-80, 80), {}), sp: rr(0.05, 0.09) * (i % 2 ? 1 : -1)}); }
    // lightning between the rods: a few jagged lines that flicker
    P.bolts = []; const boltM = look.painted({color: '#fffbd0', emis: 1, rim: 0, fogK: 0.3});
    for(let i = 0; i < 4; i++){ const pts = []; for(let k = 0; k <= 12; k++) pts.push(V(0, 0, 0)); const geo = new T.TubeGeometry(new T.CatmullRomCurve3(pts), 24, 0.3, 4); const m = new T.Mesh(geo, boltM); m.visible = false; m.frustumCulled = false; P.g.add(m); P.bolts.push(m); }
    P.upd.push((dt, t, s) => {
      P.spires.forEach((sp, i) => { sp.cry.rotation.y += dt * 0.6; sp.cry.material.uniforms.uEmis.value = 0.8 + Math.sin(t * 2 + i) * 0.2; });
      P.moss.forEach(o => { o.m.update(dt, t, 0.3); });
      P.mantas.forEach((o, i) => { if(o.escort) return; const a = t * o.sp + o.ph; o.m.g.position.set(o.c.x + Math.cos(a) * o.r, o.h + Math.sin(t * 0.4 + i) * 4, o.c.z + Math.sin(a) * o.r); o.m.g.rotation.set(0, -a + (o.sp > 0 ? Math.PI : 0), Math.sin(t * 0.5 + i) * 0.25); o.m.update(dt, t, 0.35); });
      if(P.storm){ P.bolts.forEach(b => { if(b.visible && rnd() < dt * 6) b.visible = false; });
        if(rnd() < dt * 1.4){ const a = pick(P.spires), b = pick(P.spires); if(a !== b){ const pa = V(0, 0, 0), pb = V(0, 0, 0); a.cry.getWorldPosition(pa); b.cry.getWorldPosition(pb); if(pa.distanceTo(pb) < 160){ const bolt = P.bolts.find(x => !x.visible) || P.bolts[0], pts = [];
          for(let k = 0; k <= 12; k++){ const u = k / 12; pts.push(pa.clone().lerp(pb, u).add(V(rr(-4, 4), rr(-3, 3) + Math.sin(u * Math.PI) * 10, rr(-4, 4)).multiplyScalar(k && k < 12 ? 1 : 0))); }
          bolt.geometry.dispose(); bolt.geometry = new T.TubeGeometry(new T.CatmullRomCurve3(pts), 24, 0.35, 4); bolt.visible = true; hear('pw-zap', pa.x, pa.z, {vol: 0.7}); U.uFlash.value = Math.max(U.uFlash.value, 0.06); } } } } });
  }

  /* ----- 4. Glow Jungle: a dark teal wood of glowing spots, flutterers, spore pods, and the spotted frog-beast ----- */
  const JUN = place('jungle');
  {
    const P = JUN;
    ground(P, 170, 4, (D, x, z) => D < 12 ? flat12(D) : smooth(12, 50, D) * (vn(x * 0.05, 2, z * 0.05) * 6) + smooth(50, 170, D) * 16,
      (D, x, z) => { if(D < 3.6) return '#22344a'; const v = vn(x * 0.12, 3, z * 0.12); if(D > 5 && v > 0.74) return '#4fd6c0'; if(D > 5 && v > 0.7) return '#ff7a5a'; return vn(x * 0.04, 1, z * 0.04) > 0.55 ? '#2a4a52' : '#24384c'; });
    silhouettes(P, 'jungle', 3.3);
    growBanks({T,P,look,flatAt,AT});
    // trunks and the branches that arch over the road (well above it)
    const barkM = look.painted({color: '#2a2c54', rim: 1, dash: 0.4});
    for(let i = 0; i < 22; i++){ const s = rr(P.sec.from, P.sec.to), side = rnd() < 0.5 ? -1 : 1, off = side * rr(16, 60), q = flatAt(s, off, Q2), gy = P.groundY(s, off), h = rr(26, 46);
      const pts = []; for(let k = 0; k <= 8; k++){ const u = k / 8; pts.push(V(q.x + Math.sin(u * 3 + i) * 2, gy + u * h, q.z + Math.cos(u * 2 + i) * 2)); }
      const tr = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 16, rr(1.2, 2.2), 7), barkM); P.g.add(tr); }
    for(let i = 0; i < 7; i++){ const s = P.sec.from + 30 + i * 44, a = flatAt(s, -rr(18, 26), {}), b = flatAt(s + rr(-12, 12), rr(18, 26), {}), ya = P.groundY(s, -20) + 2, yb = P.groundY(s, 20) + 2, top = track.Y[Math.round(s * N / L) % N] + rr(15, 22);
      const pts = [V(a.x, ya, a.z), V(lerp(a.x, b.x, 0.3), top - 2, lerp(a.z, b.z, 0.3)), V(lerp(a.x, b.x, 0.5), top, lerp(a.z, b.z, 0.5)), V(lerp(a.x, b.x, 0.7), top - 2, lerp(a.z, b.z, 0.7)), V(b.x, yb, b.z)];
      P.g.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 30, rr(0.8, 1.4), 7), barkM)); }
    // big leaves, glowing caps and spore pods
    const leafG = kit.sculpt([kit.ball(0, 0.4, 0, 2.6, 0.35, 1.3, (p, n) => n.y > 0 ? '#3a7a5a' : '#1e3a40')]).geometry;
    scatter(P, leafG, look.painted({vc: true, rim: 1.3}), 70, P.sec.from, P.sec.to, 17, 45, [0.8, 2.2], m => { m.position.y += rr(0, 6); m.rotation.z = rr(-0.5, 0.5); });
    const capG = kit.sculpt([kit.tube([0, 0, 0], [0, 1.4, 0], 0.16, 0.12, '#d8f0ff'), kit.ball(0, 1.5, 0, 0.7, 0.35, 0.7, '#ff6aa0')]).geometry;
    scatter(P, capG, look.painted({vc: true, rim: 0.4, emis: 0.55}), 90, P.sec.from, P.sec.to, 16, 34, [0.6, 1.6]);
    const podG = kit.sculpt([kit.ball(0, 0, 0, 1, 0.8, 1, life.spots('#e2384a', '#ff8a6a', '#ffd04a', 2.2, 0.6))]).geometry;
    P.pods = scatter(P, podG, look.painted({vc: true, rim: 1.2, emis: 0.2}), 26, P.sec.from, P.sec.to, 17, 40, [0.6, 1.4], m => { m.position.y += rr(4, 14); });
    P.flies = life.flutterers(18, ['#7affd0', '#ffd34a', '#ff8ad0', '#9ad0ff']); P.flies.list.forEach((f, i) => { const q = flatAt(rr(P.sec.from, P.sec.to), (i % 2 ? 1 : -1) * rr(20, 32), {}); f.home.set(q.x, P.groundY(q.s, 10) + rr(3, 9), q.z); P.g.add(f.g); });
    // the frog-beast on its log, beside the road on the left
    { const lg = new T.Mesh(new T.CylinderGeometry(1.8, 2.2, 22, 10), look.painted({color: '#3a2a4a', rim: 1, dash: 0.5})); lg.rotation.z = Math.PI / 2; const q = flatAt(AT.frog, -22, Q2); lg.position.set(q.x, P.groundY(AT.frog, -22) + 1.2, q.z); lg.rotation.y = yawTo(q); P.g.add(lg); }
    P.frog = life.frogBeast(); stand(P, P.frog.g, AT.frog, -17, Math.PI / 2 + 0.4, 2.6); P.frog.g.scale.multiplyScalar(1.35); P.frogHome = P.frog.g.position.clone(); P.frogRot = P.frog.g.rotation.y;
    P.upd.push((dt, t, s) => { P.flies.update(dt, t); const d = AT.frog - s; P.frog.update(dt, t, d > -30 && d < 80 ? clamp(-d * 0.012, -0.8, 0.9) : 0);
      if(rnd() < dt * 8){ const q = flatAt(s + rr(0, 80), (rnd() < 0.5 ? -1 : 1) * rr(6, 30), Q2); spores.add(q.x, P.groundY(q.s, 10) + rr(0.5, 6), q.z, rr(-0.3, 0.3), rr(0.1, 0.6), rr(-0.3, 0.3), rr(3, 6), rr(0.15, 0.3), 0.05, 1); } });
  }

  /* ----- 5. Cloud Sea: the road climbs onto pink clouds; jelly balloons, the domed city on jets of fire ----- */
  const CLD = place('clouds');
  {
    const P = CLD; silhouettes(P, 'clouds', 5.5, -40);
    const cc = {c1: '#f2627e', c2: '#ffb0b4', c3: '#c84466'}, cy = {c1: '#ff9a5a', c2: '#ffe08a', c3: '#e8604a'}, cb = {c1: '#3a7ab8', c2: '#9ad8f0', c3: '#2a4a8a'};
    for(let i = 0; i < 46; i++){ const s = rr(P.sec.from - 60, P.sec.to + 40), side = rnd() < 0.5 ? -1 : 1, off = side * rr(11, 130), q = at3(s, off, 0, Q2), m = life.cloud(rr(18, 50), rr(10, 24), i % 7 === 0 ? cy : i % 5 === 0 ? cb : cc);
      const ry = track.Y[Math.round(track.wrap(s) * N / L) % N]; m.position.set(q.x, Math.abs(off) > 40 + m.userData.half ? ry - rr(10, 26) + rr(0, 40) : ry - m.userData.top - rr(3, 8), q.z); m.rotation.y = rr(0, TAU); P.g.add(m); }
    // the cloud floor right under the road, so it never floats on nothing
    for(let s = P.sec.from - 40; s < P.sec.to + 30; s += 26){ const q = at3(s, rr(-3, 3), 0, Q2), m = life.cloud(rr(26, 34), rr(7, 9), cc); m.position.set(q.x, q.y - m.userData.top - 1.2, q.z); P.g.add(m); }
    P.jellies = []; for(let i = 0; i < 10; i++){ const j = life.jelly({scale: rr(0.8, 2.2), tint: pick(['#d23a46', '#e85a3a', '#c8304a'])}); const sd = rnd() < 0.5 ? -1 : 1, q = at3(rr(P.sec.from, P.sec.to + 60), sd * rr(sd > 0 ? 26 : 16, 70), rr(8, 40), Q2); j.g.position.set(q.x, q.y, q.z); j.base = j.g.position.clone(); P.g.add(j.g); P.jellies.push(j); }
    P.city = life.domeCity(); { const q = at3(P.sec.from + 200, -150, 0, Q2); P.cityHome = V(q.x, q.y - 40, q.z); P.city.g.position.copy(P.cityHome); P.g.add(P.city.g); }
    P.upd.push((dt, t, s) => { P.jellies.forEach((j, i) => { j.update(dt, t); j.g.position.y = j.base.y + Math.sin(t * 0.35 + i) * 3; }); P.city.update(dt, t); }); }

  /* ----- 6. Star Forge: a road of light in space round a star wrapped in ribbons of fire ----- */
  const FRG = place('forge');
  {
    const P = FRG; silhouettes(P, 'flat', 0);
    P.star = life.forgeStar(170); { const q = at3((P.sec.from + P.sec.to) / 2, -520, 40, Q2); P.star.g.position.set(q.x, q.y, q.z); P.g.add(P.star.g); }
    // the red giant (its surface in cells), and the dark planet that crosses it on lap 2
    P.giant = new T.Mesh(new T.SphereGeometry(900, 48, 32), new T.ShaderMaterial({toneMapped: false, uniforms: Object.assign({}, U),
      vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform float uT; varying vec3 vP; vec3 h33(vec3 p){ p = vec3(dot(p, vec3(127.1, 311.7, 74.7)), dot(p, vec3(269.5, 183.3, 246.1)), dot(p, vec3(113.5, 271.9, 124.6))); return fract(sin(p) * 43758.5453); }
        void main(){ vec3 p = normalize(vP) * 9.0 + vec3(0.0, uT * 0.02, 0.0), i = floor(p), f = fract(p); float d1 = 9.0, d2 = 9.0;
          for(int x = -1; x <= 1; x++) for(int y = -1; y <= 1; y++) for(int z = -1; z <= 1; z++){ vec3 g = vec3(x, y, z), o = h33(i + g); float d = length(g + o - f); if(d < d1){ d2 = d1; d1 = d; } else if(d < d2) d2 = d; }
          vec3 col = mix(vec3(1.0, 0.42, 0.12), vec3(0.62, 0.1, 0.08), smoothstep(0.1, 0.6, d1));
          col = mix(col, vec3(1.0, 0.85, 0.35), smoothstep(0.08, 0.0, d2 - d1) * 0.9); col = mix(col, vec3(0.3, 0.04, 0.06), smoothstep(0.35, 0.6, d1) * 0.6);
          gl_FragColor = vec4(col, 1.0);
          #include <colorspace_fragment>
        }`}));
    { const p = P.center.clone().addScaledVector(P.fwd, 2600).addScaledVector(P.right, 900); P.giant.position.set(p.x, P.center.y - 300, p.z); P.g.add(P.giant); }
    P.dark = life.crackedPlanet(220); P.dark.visible = false; P.g.add(P.dark);
    // the fire ribbon that arches over the road when the star flares
    { const pts = []; for(let k = 0; k <= 30; k++){ const u = k / 30, q = at3(P.sec.from + 150 + (u - 0.5) * 60, (u - 0.5) * 140, Math.sin(u * Math.PI) * 26 - 4, {}); pts.push(V(q.x, q.y, q.z)); }
      const geo = new T.TubeGeometry(new T.CatmullRomCurve3(pts), 80, 6, 10); P.ribbon = new T.Mesh(geo, look.painted({color: '#ff7a2a', emis: 0.7, rim: 1.2, alpha: 0.88, side: T.DoubleSide, fogK: 0.2})); P.ribbon.visible = false; P.g.add(P.ribbon); }
    P.rocks = scatter(P, life.ROCK, look.painted({color: '#4a3462', rim: 1.4}), 60, P.sec.from - 30, P.sec.to + 30, 30, 160, [1, 6], m => { m.position.y += rr(-40, 50); });
    P.upd.push((dt, t, s) => { P.star.update(dt); if(P.dark.visible){ P.darkT = (P.darkT || 0) + dt; const u = clamp(P.darkT / 45, 0, 1), c = P.giant.position; P.dark.position.set(c.x + (u - 0.5) * 1400 * P.right.x, c.y + 380, c.z + (u - 0.5) * 1400 * P.right.z); } });
  }

  /* ----- 7. Waterfall Savanna: golden plains, a teal pool under a waterfall, coral plants, and the drinkers (the calm peak) ----- */
  const SAV = place('savanna');
  {
    const P = SAV; const pool = flatAt(AT.pool, -34, {}); P.poolC = V(pool.x, 0, pool.z);
    ground(P, 220, 4, (D, x, z, s) => { if(D < 12) return flat12(D); const pd = Math.hypot(x - pool.x, z - pool.z); if(pd < 24) return -0.6 - smooth(24, 0, pd) * 1.2; return smooth(12, 40, D) * vn(x * 0.05, 4, z * 0.05) * 1.5 + smooth(70, 220, D) * 14; },
      (D, x, z) => { if(D < 3.6) return '#ffc977'; const pd = Math.hypot(x - pool.x, z - pool.z); if(pd < 22) return pd < 18 ? '#4fb2aa' : '#9fe6dc'; const v = vn(x * 0.09, 1, z * 0.09); return v > 0.66 ? '#ffcf7a' : v < 0.3 ? '#e48a3c' : '#f0a24a'; });
    silhouettes(P, 'mesas', 6.2);
    // the rock and its waterfall at the far side of the pool; dark purple rock with hanging plants
    { const rg = new T.Group(), rock = (p, n) => n.y > 0.6 ? '#4aa05a' : vn(p.x * 0.2, p.y * 0.2, p.z * 0.2) > 0.6 ? '#3a2a56' : '#2a1e40';
      rg.add(kit.sculpt([kit.ball(0, 10, 0, 12, 14, 9, rock), kit.ball(-8, 22, 2, 9, 9, 8, rock), kit.ball(9, 6, -3, 8, 8, 7, rock), kit.ball(-2, 30, 0, 7, 5, 6, rock)], look.painted({vc: true, rim: 1.2, dash: 0.6})));
      const fallM = new T.ShaderMaterial({toneMapped: false, transparent: true, side: T.DoubleSide, uniforms: Object.assign({}, U),
        vertexShader: 'varying vec2 vUv; varying vec3 vW; void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
        fragmentShader: `uniform float uT; varying vec2 vUv; float h(float x){ return fract(sin(x * 91.3) * 437.5); }
          void main(){
            float x=(vUv.x-.5)*(.8+.2*vUv.y)+.5+.009*sin(16.*vUv.y+uT*2.);
            float lane=floor(x*26.), seed=h(lane);
            float foam=fract(vUv.y*1.6+uT*(.7+.3*seed)+h(lane+1.));
            vec3 c=mix(vec3(.07,.29,.42),vec3(.34,.74,.78),seed);
            c=mix(c,vec3(.89,.96,.88),smoothstep(.63,.7,foam+seed*.24));
            c+=vec3(.36,.45,.48)*(1.-smoothstep(.0,.17,vUv.y));
            gl_FragColor=vec4(c,smoothstep(.0,.14,min(x,1.-x)+seed*.07));
            #include <colorspace_fragment>
          }`});
      const fall = new T.Mesh(new T.PlaneGeometry(10, 32), fallM); fall.position.set(-2, 15, 9.3); rg.add(fall); P.fall = fallM;
      const q = flatAt(AT.pool + 12, -47, Q2); rg.position.set(q.x, P.groundY(AT.pool, -40) - 1, q.z); rg.lookAt(pool.x, rg.position.y, pool.z);
      rg.scale.set(1.32,1.45,1.18); P.g.add(rg); P.rock = rg;
      P.sprayOrigin=rg.localToWorld(V(-2,1,9.3)); }
    growBanks({T,P,look,flatAt,AT});
    // the arch over the road, hung with plants
    { const ag = new T.Group(), rock = (p, n) => n.y > 0.5 ? '#4aa05a' : '#2c2048', q0 = flatAt(AT.arch, -22, {}), q1 = flatAt(AT.arch + 6, 22, {}), y0 = P.groundY(AT.arch, -22), y1 = P.groundY(AT.arch, 22), top = track.Y[Math.round(AT.arch * N / L)] + 19;
      const pts = [V(q0.x, y0 - 2, q0.z), V(lerp(q0.x, q1.x, 0.25), top - 3, lerp(q0.z, q1.z, 0.25)), V(lerp(q0.x, q1.x, 0.5), top, lerp(q0.z, q1.z, 0.5)), V(lerp(q0.x, q1.x, 0.75), top - 3, lerp(q0.z, q1.z, 0.75)), V(q1.x, y1 - 2, q1.z)];
      const curve = new T.CatmullRomCurve3(pts); ag.add(new T.Mesh(new T.TubeGeometry(curve, 40, 3.2, 9), look.painted({color: '#2c2048', rim: 1.3, dash: 0.6})));
      const vineM = look.painted({color: '#3e8a4a', rim: 0.8}); for(let i = 0; i < 16; i++){ const p = curve.getPoint(0.15 + i / 16 * 0.7); const len = rr(3, 9); const v = new T.Mesh(new T.CylinderGeometry(0.12, 0.08, len, 4), vineM); v.position.set(p.x + rr(-1, 1), p.y - 2.5 - len / 2, p.z + rr(-1, 1)); ag.add(v);
        const l = new T.Mesh(new T.SphereGeometry(0.6, 6, 4), vineM); l.position.set(v.position.x, v.position.y - len / 2, v.position.z); l.scale.set(1, 0.5, 1.6); ag.add(l); }
      P.g.add(ag); }
    // coral plants and drinkers
    const cg = [life.coralGeo(11), life.coralGeo(23), life.coralGeo(37)];
    cg.forEach((g, i) => scatter(P, g, look.painted({vc: true, rim: 0.8}), 26, P.sec.from - 10, P.sec.to + 10, 17, 60, [0.9, 2.4]));
    P.drinkers = [];
    const herd = [[AT.pool - 6, -14, 1.85, 'pool'], [AT.pool + 30, -29, 1.55, 'graze'], [AT.pool + 65, -22, 1.35, 'graze'], [P.sec.from + 60, 28, 1.55, 'graze'], [AT.pool + 8, 29, 1.45, 'graze'], [AT.pool - 10, -19, .88, 'calf']];
    herd.forEach(([s, off, sc, role], i) => { const d = life.drinker({scale: sc, red: role === 'calf' ? '#e8606a' : undefined}); stand(P, d.g, s, off, role === 'pool' ? -Math.PI / 2 - 0.3 : rr(-1, 1) + (off > 0 ? Math.PI : 0)); P.drinkers.push({d, s, off, role, home: d.g.position.clone(), yaw: d.g.rotation.y}); });
    P.upd.push((dt, t, s) => { P.drinkers.forEach((o, i) => { const walk = o.walk || 0; o.d.update(dt, t, walk, o.role === 'pool' ? (Math.sin(t * 0.25) > -0.3 && !P.sprayOn ? 1 : 0) : o.role === 'graze' && !walk ? (Math.sin(t * 0.2 + i * 2) > 0.4 ? 0.8 : 0) : 0); if(o.go) o.go(dt, t); });
      if(rnd() < dt * 14){ const r = P.sprayOrigin; mist.add(r.x + rr(-6, 6), r.y + rr(0, 4), r.z + rr(-6, 6), rr(-1, 1), rr(0.5, 1.5), rr(-1, 1), rr(2, 4), rr(3, 6), rr(6, 10), 0.35); } });
  }

  /* ----- 8 and 9. Ember Wood and The Grinner: burnt trunks over lava, green seed pods, red-eyed critters, and the beast ----- */
  const EMB = place('ember'), GRN = place('grinner');
  for(const P of [EMB, GRN]){
    const hot = P === GRN;
    ground(P, 190, 4, (D, x, z) => { if(D < 12) return flat12(D); const l = vn(x * 0.04, 2, z * 0.04); return smooth(12, 30, D) * (vn(x * 0.08, 1, z * 0.08) * 2 - (l > 0.6 ? 0.7 : 0)) + smooth(60, 190, D) * 14; },
      (D, x, z) => { if(D < 3.6) return '#3a1c2a'; const l = vn(x * 0.04, 2, z * 0.04); if(D > 6 && l > 0.66) return hot ? '#ffd04a' : '#ffb02a'; if(D > 6 && l > 0.6) return '#ff6a1a'; return vn(x * 0.1, 3, z * 0.1) > 0.6 ? '#5a1a2a' : hot ? '#8a2626' : '#a0302a'; }, {pre: hot ? 0 : 30, post: hot ? 30 : 0});
    silhouettes(P, 'forest', hot ? 8.8 : 7.1);
    const trunkG = new T.CylinderGeometry(0.7, 1.1, 1, 7); trunkG.translate(0, 0.5, 0);
    scatter(P, trunkG, look.painted({color: '#391330', flat:true}), 70, P.sec.from, P.sec.to, 17, 90, [1, 1.6], m => { m.scale.y = rr(18, 46); m.rotation.z = rr(-0.12, 0.12); m.rotation.x = rr(-0.12, 0.12); });
    const bushG = kit.sculpt([kit.ball(0, 1.2, 0, 2.2, 1.6, 2.0, (p, n) => n.y > 0.3 ? '#3a6ab8' : '#24407a'), kit.ball(1.4, 2.2, 0.3, 1.2, 1.0, 1.2, '#3a6ab8'), kit.ball(-1.2, 2.0, -0.4, 1.1, 0.9, 1.1, '#2e5aa0')]).geometry;
    scatter(P, bushG, look.painted({vc: true, rim: 1.3}), 30, P.sec.from, P.sec.to, 17, 40, [0.7, 1.4]);
    // seed pods hanging high in the trunks
    const podG = kit.sculpt([kit.ball(0, 0, 0, 1.6, 2.2, 1.6, (p, n) => n.y > 0.5 ? '#7affc0' : '#2e8a7a')]).geometry;
    P.pods = scatter(P, podG, look.painted({vc: true, rim: 1.4, alpha: 0.88, transparent: true}), 16, P.sec.from, P.sec.to, 14, 50, [1, 2], m => { m.position.y += rr(14, 26); });
    P.crits = []; for(let i = 0; i < 9; i++){ const c = life.critter(); const s = rr(P.sec.from, P.sec.to), off = (i % 2 ? 1 : -1) * rr(17, 26); stand(P, c.g, s, off, off > 0 ? Math.PI / 2 : -Math.PI / 2, rr(0, 6)); c.g.scale.setScalar(rr(1.2, 1.8)); P.crits.push({c, s, off, home: c.g.position.clone()}); }
    P.upd.push((dt, t, s) => { if(rnd() < dt * 22){ const q = flatAt(s + rr(-10, 90), (rnd() < 0.5 ? -1 : 1) * rr(4, 50), Q2); embers.add(q.x, P.groundY(q.s, 12) + rr(0, 3), q.z, rr(-0.5, 0.5), rr(1.5, 4), rr(-0.5, 0.5), rr(2, 5), rr(0.15, 0.4), 0.05, 1); }
      P.crits.forEach((o, i) => { o.c.g.rotation.z = Math.sin(t * 3 + i) * 0.08; }); });
  }
  const GR = life.grinner(); GR.g.scale.setScalar(1.25); GR.g.visible = false; scene.add(GR.g);

  /* ----- 10. The Sky Beam: dark storm clouds at the crater, the beam up to the great disc, and the sights at the top ----- */
  const BEM = place('beam');
  {
    const P = BEM; silhouettes(P, 'clouds', 9.9, -60);
    const dk = {c1: '#2a2a5c', c2: '#4ab8e8', c3: '#18183a'}, rd = {c1: '#3a2050', c2: '#ff5a7a', c3: '#1c1030'};
    for(let i = 0; i < 26; i++){ const s = rr(P.sec.from - 30, AT.crater + 60), side = rnd() < 0.5 ? -1 : 1, w = rr(20, 44), off = side * (w * 0.6 + rr(18, 50)), q = at3(s, off, 0, Q2), m = life.cloud(w, rr(12, 26), i % 3 ? dk : rd);
      m.position.set(q.x, track.Y[Math.round(track.wrap(s) * N / L) % N] + rr(-4, 30), q.z); P.g.add(m); }
    // the beam itself: a tube of light up the climb
    { const pts = []; for(let s = AT.crater - 10; s <= AT.top + 10; s += 8){ const q = fr(s, {}); pts.push(V(q.x, q.y, q.z)); }
      const bm = new T.ShaderMaterial({toneMapped: false, transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: Object.assign({}, U, {uA: {value: 0}}),
        vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: `uniform float uT, uA; varying vec2 vUv; void main(){ float r = abs(fract(vUv.y * 1.0) - 0.5) * 2.0; float a = uA * (0.15 + 0.5 * smoothstep(0.6, 1.0, r)) * (0.75 + 0.25 * step(0.5, fract(vUv.x * 30.0 - uT * 2.0)));
          gl_FragColor = vec4(vec3(1.0, 0.95, 0.8) * a, a);
          #include <colorspace_fragment>
        }`});
      P.beam = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 120, 14, 18), bm); P.beam.frustumCulled = false; P.beam.renderOrder = 4; P.g.add(P.beam); P.beamU = bm.uniforms; }
    // a flock that crosses the great disc as you hang at the top: dark wings against the yellow
    P.flock = life.flutterers(15, ['#2a1f5c', '#3b2a78', '#ff5a7a', '#241a4a', '#4a3a8c']); P.flock.list.forEach(f => { f.g.scale.setScalar(rr(7, 11)); f.g.visible = false; P.g.add(f.g); });
    // rings of light on the beam: one for each 3 s you held the sprint
    P.rings = [0, 1, 2, 3].map(i => { const m = new T.Mesh(new T.TorusGeometry(15, 0.8, 8, 48), life.glowP(['#ffe27a', '#7affd0', '#ff8ad0', '#9ad8ff'][i])); putOn(m, AT.crater + 30 + i * 26, 0, 0); m.visible = false; P.g.add(m); return m; });
    // the white planet that splashes into the dark, and the black hole beside it
    { const wp = new T.Group(); const pc = (p) => { const v = vn(p.x * 0.012, p.y * 0.012, p.z * 0.012); return v > 0.66 ? '#b8c8c4' : v > 0.6 ? '#e8e0c8' : '#f4ecd6'; };
      wp.add(kit.sculpt([kit.ball(0, 0, 0, 200, 200, 200, pc)], look.painted({vc: true, rim: 1.4, fogK: 0})));
      const sm = look.painted({vc: true, rim: 1.2, fogK: 0}); const lobes = []; for(let i = 0; i < 30; i++){ const a = rr(-0.9, 0.9), d = rr(200, 330), r = rr(10, 34); lobes.push(kit.ball(Math.cos(a) * d, Math.sin(a) * d, rr(-30, 30), r * 1.8, r, r, i % 3 ? '#a8e0e8' : '#f0f6f4', [0, 0, a])); }
      wp.add(kit.sculpt(lobes, sm)); const q = at3(AT.top + 300, 500, 120, {}), qt = fr(AT.top, {}); wp.position.set(q.x, q.y, q.z); wp.lookAt(qt.x, q.y, qt.z); wp.visible = false; P.g.add(wp); P.white = wp;
      const bh = new T.Group(); [['#ff3a2a', 60], ['#ff7a2a', 48], ['#ffb03a', 36], ['#ffe07a', 24]].forEach(([c, r]) => { const m = new T.Mesh(new T.TorusGeometry(r, 3, 6, 48), life.glowP(c)); m.scale.z = 0.5; bh.add(m); });
      bh.add(new T.Mesh(new T.SphereGeometry(18, 20, 14), look.painted({color: '#0a0610', rim: 0, flat: true}))); const jet = new T.Mesh(new T.CylinderGeometry(1.2, 1.2, 420, 6), life.glowP('#ff8a3a')); jet.rotation.z = 0.5; bh.add(jet);
      const q2 = at3(AT.top + 200, -420, 260, Q2); bh.position.set(q2.x, q2.y, q2.z); bh.rotation.set(1.1, 0.3, 0.2); bh.visible = false; P.g.add(bh); P.hole = bh; }
    // the green blast: a burst of flat spikes, with burning rocks flung past
    { const nm = new T.ShaderMaterial({toneMapped: false, transparent: true, depthWrite: false, uniforms: Object.assign({}, U, {uK: {value: 0}}),
        vertexShader: 'varying vec2 vUv; void main(){ vUv = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: `uniform float uK, uT; varying vec2 vUv; float h(float x){ return fract(sin(x * 91.7) * 4373.1); }
          void main(){ float r = length(vUv), a = atan(vUv.y, vUv.x); float k = floor((a + 3.1416) / 6.2832 * 48.0); float ray = step(r, 0.3 + h(k) * 0.7 * uK) * step(0.6, h(k + 7.0));
            float core = smoothstep(0.32 * uK + 0.05, 0.3 * uK, r), ring = smoothstep(0.03, 0.0, abs(r - 0.55 * uK)) * 0.8;
            vec3 c = mix(vec3(0.2, 0.75, 0.45), vec3(1.0, 0.98, 0.85), core); c = mix(c, vec3(0.75, 1.0, 0.6), ring);
            float al = max(max(core, ray * 0.85), ring) * smoothstep(0.0, 0.1, uK) * (1.0 - smoothstep(0.85, 1.0, uK));
            gl_FragColor = vec4(c, al);
            #include <colorspace_fragment>
          }`});
      P.nova = new T.Mesh(new T.PlaneGeometry(900, 900), nm); const q = at3(AT.top + 500, 0, 380, Q2); P.nova.position.set(q.x, q.y, q.z); P.nova.visible = false; P.nova.renderOrder = -2; P.g.add(P.nova); P.novaU = nm.uniforms; }
    P.upd.push((dt, t, s) => { if(P.hole.visible) P.hole.rotation.z += dt * 0.2; });
  }
  function putOn(obj, s, off, up){ const o = at3(s, off || 0, up || 0, Q0); obj.position.set(o.x, o.y, o.z); orient(obj, o); return o; }

  // the border curtains: banks of painted cloud where one place gives way to the next
  curtainClouds(IMP, IMP.sec.from, {c1: '#c86a6a', c2: '#ffd0a0', c3: '#8a4a6a'});
  curtainClouds(SPR, SPR.sec.from, {c1: '#d8a0b0', c2: '#fff0e0', c3: '#a87a90'});
  curtainClouds(JUN, JUN.sec.from, {c1: '#3a6a70', c2: '#9adcd0', c3: '#24404a'});
  curtainClouds(CLD, CLD.sec.from + 20, {c1: '#f2627e', c2: '#ffb0b4', c3: '#c84466'});
  curtainClouds(FRG, FRG.sec.from, {c1: '#5a2a6a', c2: '#ff8a5a', c3: '#2a1440'});
  curtainClouds(SAV, SAV.sec.from, {c1: '#f0c08a', c2: '#fff4d0', c3: '#c88a5a'});
  curtainClouds(EMB, EMB.sec.from, {c1: '#8a2a2a', c2: '#ff9a4a', c3: '#4a1424'});
  curtainClouds(BLV, 8, {c1: '#ff8a5a', c2: '#ffe0a0', c3: '#c8504a'});
  /* ----- 4b. Frost Lagoon: the right-hand road at the jungle fork. A frozen lake under a periwinkle sky: clear ice over dark water,
     frosted patches and cracks, ice spires, frost trees on the snowy shore, sleepy floe seals, aurora ribbons, and the Lantern Whale under the ice. ----- */
  const LAG_SEC = {name: 'Frost Lagoon', key: 'lagoon', from: BR.from, to: BR.to, effort: 'Steady', say: 'Steady: across the ice', color: '#9ad8ff', pal: PALETTES.lagoon};
  AT.breach = 1190;
  const LAG = place('lagoon', LAG_SEC);
  {
    const P = LAG;
    // height over the ice by distance from the lagoon road: the lake (its bed well below), the shore, the snow hills
    const lagH = (D, x, z) => D < 86 ? -7 - vn(x * 0.03, 5, z * 0.03) * 2.5 : D < 104 ? lerp(-7, 0.6, smooth(86, 104, D)) : 0.6 + smooth(104, 190, D) * 28 * (0.45 + vn(x * 0.012, 9, z * 0.012));
    const W = 190, cell = 4; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    for(let k = 0; k <= BR.M; k++){ x0 = Math.min(x0, BR.X[k]); x1 = Math.max(x1, BR.X[k]); z0 = Math.min(z0, BR.Z[k]); z1 = Math.max(z1, BR.Z[k]); }
    x0 -= W; x1 += W; z0 -= W; z1 += W; const nx = Math.ceil((x1 - x0) / cell) + 1, nz = Math.ceil((z1 - z0) / cell) + 1;
    const F = trackField(BR.track, x0, z0, cell, nx, nz, W + cell * 2);
    // the main road outside the jungle stretch: this ground stops where that road is nearer (as every place's ground does)
    const FO = trackField(track, x0, z0, cell, nx, nz, W + cell * 2, s => s > BR.from - 20 && s < BR.to + 20);
    const pos = new Float32Array(nx * nz * 3), ipos = new Float32Array(nx * nz * 3), colA = new Float32Array(nx * nz * 3), keep = new Uint8Array(nx * nz), ice = new Uint8Array(nx * nz), c = new T.Color();
    for(let gz = 0; gz < nz; gz++) for(let gx = 0; gx < nx; gx++){ const j = gz * nx + gx, x = x0 + gx * cell, z = z0 + gz * cell, I = F.I[j], D = Math.min(F.D[j], W + cell * 2);
      const yi = (I < 0 ? BR.Y[0] : BR.Y[I]) - 0.12, h = lagH(D, x, z), y = yi + h;
      pos[j * 3] = x; pos[j * 3 + 1] = y; pos[j * 3 + 2] = z; ipos[j * 3] = x; ipos[j * 3 + 1] = yi; ipos[j * 3 + 2] = z;
      keep[j] = I >= 0 && D < W && D <= FO.D[j] + cell * 1.5 ? 1 : 0; ice[j] = keep[j] && D < 101 ? 1 : 0;
      const v = vn(x * 0.05, 2, z * 0.05);
      c.set(h < -3 ? (v > 0.6 ? '#4a90c4' : '#3a7db8') : h < 0.3 ? '#cfd8f2' : vn(x * 0.03, 4, z * 0.03) > 0.62 ? '#c8c2ec' : v > 0.55 ? '#ffffff' : '#e6eaf8'); colA.set([c.r, c.g, c.b], j * 3); }
    const quads = (mask) => { const idx = []; for(let gz = 0; gz < nz - 1; gz++) for(let gx = 0; gx < nx - 1; gx++){ const a = gz * nx + gx, b = a + 1, cc = a + nx, d = cc + 1; if(mask[a] + mask[b] + mask[cc] + mask[d] >= 3) idx.push(a, cc, b, b, cc, d); } return idx; };
    const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.BufferAttribute(pos, 3)); geo.setAttribute('color', new T.BufferAttribute(colA, 3)); geo.setIndex(quads(keep)); geo.computeVertexNormals();
    P.ground = new T.Mesh(geo, look.painted({vc: true, rim: 0, dash: 0, shadeMix: 0.4})); P.g.add(P.ground);
    // the ice: clear over the dark water, hazy and frosted patches, cracks; on lap 2 rings of light run out through the cracks
    P.iceU = Object.assign({}, U, {uCrackT: {value: -99}, uCrackP: {value: V(0, 0, 0)}, uSing: {value: 0}, uClear: {value: new T.Color('#5a9ad0')}, uHaze: {value: new T.Color('#a9cbec')}, uFrost: {value: new T.Color('#f2f8ff')}, uGlow: {value: new T.Color('#21d6b0')}, uWhale: {value: V(0, -999, 0)}, uWGlow: {value: 0.5}});
    const ig = new T.BufferGeometry(); ig.setAttribute('position', new T.BufferAttribute(ipos, 3)); ig.setIndex(quads(ice));
    const iceM = new T.ShaderMaterial({transparent: true, depthWrite: false, toneMapped: false, uniforms: P.iceU,
      vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: `uniform vec3 uFog, uCam, uClear, uHaze, uFrost, uGlow, uCrackP, uWhale; uniform float uFogNear, uFogFar, uCurtain, uT, uGrain, uFlash, uCrackT, uSing, uWGlow; varying vec3 vW;
        float h2(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
        float vn2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1.0, 0.0)), f.x), mix(h2(i + vec2(0.0, 1.0)), h2(i + vec2(1.0, 1.0)), f.x), f.y); }
        float edge(vec2 p){ vec2 i = floor(p), f = fract(p); float d1 = 8.0, d2 = 8.0;
          for(int y = -1; y <= 1; y++) for(int x = -1; x <= 1; x++){ vec2 g = vec2(float(x), float(y)); vec2 o = vec2(h2(i + g), h2(i + g + 17.0)); float d = length(g + o - f); if(d < d1){ d2 = d1; d1 = d; } else if(d < d2) d2 = d; }
          return d2 - d1; }
        void main(){
          vec2 p = vW.xz;
          float n = vn2(p * 0.03) * 0.65 + vn2(p * 0.11) * 0.35;
          float haze = step(0.5, n), frost = step(0.63, n);
          vec3 col = mix(uClear, uHaze, haze); col = mix(col, uFrost, frost);
          // Long, broken reflections below the moving aurora.
          float light=sin(p.x*.19+p.y*.09+1.8*n+sin(uT*.33+p.y*.07));
          col+=mix(vec3(.16,.04,.26),vec3(.02,.38,.26),n)*smoothstep(.2,.87,light)*(1.-frost);
          float a = mix(0.2, 0.5, haze); a = mix(a, 0.92, frost);
          float e = edge(p * 0.07), e2 = edge(p * 0.23 + 4.0);
          float crack = max(smoothstep(0.09, 0.035, e), smoothstep(0.06, 0.02, e2) * 0.7 * (1.0 - frost));
          col = mix(col, uFrost, crack * 0.9); a = max(a, crack * 0.95);
          float age = uT - uCrackT, rd = length(p - uCrackP.xz), band = exp(-pow((rd - age * 18.0) / 6.0, 2.0)) * exp(-age * 0.25) * step(0.0, age);
          float sing = band * uSing; col = mix(col, uGlow, clamp(crack * sing * 1.5, 0.0, 1.0)); col = mix(col, mix(col, uGlow, 0.22), sing * (1.0 - crack)); a = max(a, crack * sing);
          // over the whale the ice clears, and its lanterns light it from below (in two flat rings, as a painter would)
          float wd = length(p - uWhale.xz) + step(900.0, -uWhale.y) * 1e5;
          float win = step(wd, 15.0), win2 = step(wd, 9.0);
          a = mix(a, max(a * 0.6, 0.34), win); col = mix(col, mix(uClear, uGlow, 0.3 * uWGlow), win * (1.0 - crack)); col += uGlow * crack * win2 * 0.6 * uWGlow;
          float d = length(uCam - vW); float f = smoothstep(uFogNear, uFogFar, d); f = max(f * f * (3.0 - 2.0 * f), uCurtain * smoothstep(6.0, 26.0, d));
          col = mix(col, uFog, f); a = mix(a, 1.0, f);
          col += uFlash; col += (h2(gl_FragCoord.xy + floor(uT * 12.0) * 17.0) - 0.5) * 0.03 * uGrain;
          gl_FragColor = vec4(col, a);
          #include <colorspace_fragment>
        }`});
    P.ice = new T.Mesh(ig, iceM); P.ice.renderOrder = 2; P.g.add(P.ice);
    const DZ = s => BR.Y[clamp(Math.round(track.wrap(s) - BR.from), 0, BR.M)] - 0.12;
    P.groundY = (s, off) => DZ(s) + Math.max(0, lagH(Math.abs(off), 0, 0));
    silhouettes(P, 'spires', 7.7);
    // put a thing on the land beside the lagoon road
    const standL = (obj, s, off, yaw = 0, lift = 0) => { const q = brFlat(s, off, Q2); obj.position.set(q.x, P.groundY(s, off) + lift, q.z); obj.rotation.set(0, yawTo(q) + yaw, 0); P.g.add(obj); return obj; };
    const scatterL = (geo, mat, n, near, far, sc, fn) => { const im = new T.InstancedMesh(geo, mat, n), m = new T.Object3D();
      for(let i = 0; i < n; i++){ const s = rr(BR.from + 25, BR.to - 25), side = rnd() < 0.5 ? -1 : 1, off = side * rr(near, far), q = brFlat(s, off, Q2);
        m.position.set(q.x, P.groundY(s, off), q.z); m.rotation.set(0, rr(0, TAU), 0); m.scale.setScalar(rr(sc[0], sc[1])); if(fn) fn(m, i, s, off); m.updateMatrix(); im.setMatrixAt(i, m.matrix); }
      P.g.add(im); return im; };
    // ice spires in clusters on the lake and the shore (clear of the manta's lane on the right), frost trees on the shore
    const spM = look.painted({vc: true, rim: 1.5, dash: 0.3, shadeMix: 0.5});
    [11, 29, 47, 83].forEach(sd => scatterL(life.iceSpireGeo(sd), spM, 13, 22, 150, [0.8, 2.2]));
    const trM = look.painted({vc: true, rim: 1.1, wind: 0.2});
    [5, 17].forEach(sd => scatterL(life.frostTreeGeo(sd), trM, 22, 106, 175, [0.9, 1.6]));
    // floe seals beside the road (left ones nearer; the right ones past the manta's wings)
    P.seals = [[1060, -15], [1100, 19], [1150, -21], [1230, 24], [1272, -14], [1305, 20]].map(([s, off]) => { const sl = life.floeSeal(); standL(sl.g, s, off, off < 0 ? -1.2 : 1.2); return {sl, s, off}; });
    // snow moths
    P.flies = life.flutterers(16, ['#ffffff', '#cfe8ff', '#ffd6f0', '#d8ccff']); P.flies.list.forEach((f, i) => { const s = rr(BR.from + 30, BR.to - 30), q = brFlat(s, (i % 2 ? 1 : -1) * rr(18, 30), Q2); f.home.set(q.x, DZ(s) + rr(3, 8), q.z); P.g.add(f.g); });
    // the aurora: three ribbons of flat streaks hung high over the lake
    P.auroraU = {uT: U.uT, uA: {value: 0.8}, uC1: {value: new T.Color('#24d8a0')}, uC2: {value: new T.Color('#f04ab4')}};
    const aurM = new T.ShaderMaterial({transparent: true, depthWrite: false, toneMapped: false, side: T.DoubleSide, uniforms: P.auroraU,
      vertexShader: 'uniform float uT; varying vec2 vUv; void main(){ vUv = uv; vec3 p = position; p.x += sin(uv.x * 7.0 + uT * 0.25) * 10.0 * uv.y; p.z += cos(uv.x * 5.0 + uT * 0.2) * 10.0 * uv.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }',
      fragmentShader: `uniform float uT, uA; uniform vec3 uC1, uC2; varying vec2 vUv;
        void main(){ float x = vUv.x, y = vUv.y; float rays = step(0.45, fract(x * 46.0 + sin(x * 9.0 + uT * 0.4) * 0.8));
          float body = smoothstep(0.0, 0.2, y) * (1.0 - smoothstep(0.55, 1.0, y)) * smoothstep(0.0, 0.08, x) * (1.0 - smoothstep(0.92, 1.0, x));
          vec3 c = mix(uC1, uC2, step(0.62, y + sin(x * 20.0) * 0.04)); gl_FragColor = vec4(c, clamp(body * (0.45 + 0.45 * rays) * uA, 0.0, 0.92));
          #include <colorspace_fragment>
        }`});
    [[1120, -230, 110, 520], [1230, 220, 130, 460], [1310, -40, 170, 600]].forEach(([s, off, hgt, len], i) => { const q = brFlat(s, off, {}), dx = q.tx, dz = q.tz, cols = 48, pg = new T.PlaneGeometry(1, 1, cols, 1), ps = pg.attributes.position, uv = pg.attributes.uv;
      for(let k = 0; k < ps.count; k++){ const u = uv.getX(k), v = uv.getY(k), along = (u - 0.5) * len, bend = Math.sin(u * Math.PI * 1.6 + i) * 70;
        ps.setXYZ(k, q.x + dx * along - dz * bend, DZ(s) + hgt + v * 110, q.z + dz * along + dx * bend); }
      pg.computeBoundingSphere(); const am = new T.Mesh(pg, aurM); am.frustumCulled = false; am.renderOrder = -1; P.g.add(am); });
    // the Lantern Whale, and the holes and shards for when it breaks out
    P.whale = life.lanternWhale(); P.whale.g.scale.setScalar(1); P.g.add(P.whale.g); P.whaleMode = 'idle';
    const holeG = new T.CircleGeometry(1, 18), hp = holeG.attributes.position; for(let k = 1; k < hp.count; k++){ const r = 1 + (k % 2 ? 0.25 : -0.1); hp.setXY(k, hp.getX(k) * r, hp.getY(k) * r); }
    P.holes = [0, 1].map(() => { const h = new T.Group(), dark = new T.Mesh(holeG, look.painted({color: '#141a48', flat: true})), rimH = new T.Mesh(new T.RingGeometry(1.05, 1.5, 18), look.painted({color: '#ffffff', flat: true}));
      dark.rotation.x = rimH.rotation.x = -Math.PI / 2; rimH.position.y = 0.02; h.add(dark, rimH); h.scale.setScalar(5); h.visible = false; P.g.add(h); return h; });
    const shardG = new T.ConeGeometry(0.5, 2.2, 4), shardM = look.painted({color: '#dff2ff', rim: 1.6});
    P.shards = Array.from({length: 14}, () => { const m = new T.Mesh(shardG, shardM); m.visible = false; P.g.add(m); return {m, v: V(0, 0, 0), w: V(0, 0, 0), live: false}; });
    P.DZ = DZ;
    P.upd.push((dt, t, s) => {
      P.flies.update(dt, t); P.iceU.uSing.value = Math.max(0, P.iceU.uSing.value - dt * 0.05);
      P.seals.forEach(o => { const d = o.s - track.wrap(s); o.sl.update(dt, t, d < 45 && d > -15 ? 1 : 0, o.off < 0 ? 0.6 : -0.6); });
      // snow drifting down round you
      if(onBranch(s) && rnd() < dt * 30){ const q = at3(s + rr(-10, 50), rr(-25, 25), rr(4, 18), Q4); mist.add(q.x, q.y, q.z, rr(-0.4, 0.4), -rr(0.6, 1.2), rr(-0.4, 0.4), rr(4, 7), rr(0.08, 0.16), 0, 1); }
      // the whale on its own: a slow loop round the far side of the lake
      if(P.whaleMode === 'idle'){ const a = t * 0.06, ws = 1180 + Math.cos(a) * 70, off = 46 + Math.sin(a) * 18; placeWhale(ws, off, -4.6, ws - Math.sin(a) * 4, off + Math.cos(a) * 2); }
      P.whale.update(dt, t, 0.6, P.whaleGlow ?? 0.5); P.iceU.uWhale.value.copy(P.whale.g.position); if(P.whaleMode === 'breach') P.iceU.uWhale.value.y = -9999; P.iceU.uWGlow.value = P.whaleGlow ?? 0.5;
      P.shards.forEach(o => { if(!o.live) return; o.v.y -= 14 * dt; o.m.position.addScaledVector(o.v, dt); o.m.rotation.x += o.w.x * dt; o.m.rotation.z += o.w.z * dt; if(o.m.position.y < P.whaleIce - 0.3){ o.live = false; o.m.visible = false; } });
    });
  }
  // the whale at lap metres ws, off metres right of the lagoon road, depth under the ice; it faces the point (ts, toff)
  const WT = V(0, 0, 0);
  function placeWhale(ws, off, depth, ts, toff){ const P = LAG, q = brFlat(ws, off, Q4), y = P.DZ(ws) + depth; P.whale.g.position.set(q.x, y, q.z); const r = brFlat(ts, toff, Q4); WT.set(r.x, y, r.z);
    if(WT.distanceToSquared(P.whale.g.position) > 0.01){ P.whale.g.lookAt(WT); P.whale.g.rotateY(Math.PI); } }
  const ORDER = SECTORS.map(q => places[q.key]);
  const ALLP = [...ORDER, LAG];
  const paintedGrounds=ORDER.filter(p=>p.ground);
  for(const P of ALLP) paintVista({T,P,look,flatAt:P===LAG?brFlat:flatAt,at3,AT});
  const placeAt = s => onBranch(s) ? LAG : ORDER[secOf(track.wrap(s))];
  curtainClouds(LAG, BR.from, {c1: '#c8d4f0', c2: '#ffffff', c3: '#9aa8d8'});
  // the lagoon road on the mini map: pale and dashed until it is the road you will take
  const QM = {}, BRMAP = []; for(let k = 0; k <= BR.M; k += 6) BRMAP.push([BR.X[k], BR.Z[k]]);
  function drawBranch(c, X, sz){ const on = BR.inWin ? BR.on : BR.pick; c.lineCap = 'round'; c.lineJoin = 'round';
    c.strokeStyle = 'rgba(0,0,0,.6)'; c.lineWidth = sz * 0.05; c.beginPath(); BRMAP.forEach((p, i) => { const q = X(p[0], p[1]); i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1]); }); c.stroke();
    c.strokeStyle = LAG_SEC.color; c.lineWidth = sz * (on ? 0.032 : 0.016); c.setLineDash(on ? [] : [sz * 0.02, sz * 0.025]); c.beginPath(); BRMAP.forEach((p, i) => { const q = X(p[0], p[1]); i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1]); }); c.stroke(); c.setLineDash([]); }

  /* ---------- the duo: the bike on the road, the rower on the manta beside it ---------- */
  const duoOn = () => true;   // this course is always for two (one person on either machine works too)
  const DUO_OFF = 8.5, DUO_UP = 3.3, DMAX = 30;
  const ride = life.manta({saddle: true, scale: 0.92, top: '#5f9a58', edge: '#f2a23c'}); scene.add(ride.g); ride.g.visible = false;
  const towU = {uT: {value: 0}, uA: {value: 0}};
  const tow = new T.Mesh(new T.CylinderGeometry(0.1, 0.1, 1, 6, 1, true), new T.ShaderMaterial({transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, toneMapped: false, uniforms: towU,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform float uT, uA; varying vec2 vUv; void main(){ float d = step(0.5, fract(vUv.y * 14.0 - uT * 2.5)); float k = uA * (0.35 + 0.65 * d); gl_FragColor = vec4(vec3(1.0, 0.7, 0.3) * k * 1.4, k); }'}));
  tow.visible = false; tow.frustumCulled = false; tow.renderOrder = 3; scene.add(tow);
  // flat shadows under the two of you, in the place's shadow colour
  const blobM = new T.MeshBasicMaterial({color: 0x222244, transparent: true, opacity: 0.42, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4});
  const blobB = new T.Mesh(new T.CircleGeometry(1, 20), blobM), blobR = new T.Mesh(new T.CircleGeometry(1, 20), blobM); blobB.scale.set(0.55, 1.3, 1); blobR.scale.set(3.4, 2.4, 1); scene.add(blobB, blobR);
  let rowerIn = false, floatsWas = [], wheelWas = true;
  function mountRower(){ const b = kit.boat; if(rowerIn || !b) return; rowerIn = true; ride.seat.add(b); b.position.set(0, 0, 0); b.rotation.set(0, 0, 0); b.quaternion.identity(); b.scale.setScalar(1); b.visible = true;
    floatsWas = (kit.floats || []).map(f => f.visible); (kit.floats || []).forEach(f => { f.visible = false; }); if(kit.sternWheel){ wheelWas = kit.sternWheel.visible; kit.sternWheel.visible = false; } }
  function unmountRower(){ const b = kit.boat; if(!rowerIn || !b) return; rowerIn = false; kit.scene.add(b); b.position.set(0, 0, 0); b.rotation.set(0, 0, 0); b.quaternion.identity(); b.scale.setScalar(1);
    (kit.floats || []).forEach((f, i) => { f.visible = floatsWas[i] !== false; }); if(kit.sternWheel) kit.sternWheel.visible = wheelWas; (kit.rOwn || []).forEach(m => { m.visible = !m.userData.off; }); }
  let pairD = 0, towing = false, towK = 0, towSaid = -99, duoLat = 0, duoShown = 0;
  function pairV(dt, moving){
    const B = S.bike, W = S.row, vb = B.who ? B.v : 0, vr = W.who ? W.v : 0; towing = false;
    if(!(B.who && W.who)){ pairD = lerp(pairD, 0, Math.min(1, dt * 0.6)); return B.who ? vb : vr; }
    if(!moving || dt <= 0) return (vb + vr) / 2;
    let ab = vb * dt, ar = vr * dt; const nd = pairD + ab - ar;
    if(nd > DMAX){ ar = ab - (DMAX - pairD); towing = true; } else if(nd < -DMAX){ ab = ar + (-DMAX - pairD); towing = true; }
    pairD = clamp(pairD + ab - ar, -DMAX, DMAX);
    if(towing && clock - towSaid > 45){ towSaid = clock; const mantaLeads = pairD < 0;
      kit.banner('Harness!', mantaLeads ? 'The manta is towing the bike · pedal to catch up' : 'The bike is towing the manta · row to catch up', 'cute');
      later(0.8, () => { try{ kit.CHAT.say(mantaLeads ? 'bike' : 'row', pick(LINES.tow)); }catch(e){} }); }
    return (ab + ar) / 2 / dt;
  }
  let strokeKick = 0;
  const TA = V(0, 0, 0), TB = V(0, 0, 0);
  function mantaStep(dt, t, s, pdt, show, qb, fpRow){
    ride.g.visible = show; blobR.visible = show; if(!show){ tow.visible = false; towK = 0; return null; }
    const W = S.row, rs = kit.rowStep(pdt, fpRow ? 1 : undefined), sS = s - pairD / 2;
    const q = at3(sS, DUO_OFF, DUO_UP + Math.sin(t * 1.1) * 0.25, QS); ride.g.position.set(q.x, q.y, q.z); orient(ride.g, q);
    ride.g.rotateZ(Math.sin(t * 0.7) * 0.05); ride.body.rotation.x = -rs.surge * 0.25;
    if(pdt&&rs.caught&&W.v>.5)U.uRowBloom.value.set(q.x,q.y,q.z,U.uBloomTime.value);
    if(rs.caught && W.v > 0.5){ strokeKick = 1; for(const sd of [-1, 1]){ const n = at3(sS + 0.5, DUO_OFF + sd * 4.6, DUO_UP, Q1); for(let k = 0; k < 10; k++) sparks.add(n.x, n.y, n.z, rr(-1, 1), rr(-0.5, 1.5), rr(-1, 1), rr(0.4, 0.9), rr(0.12, 0.25), 0.02, 1); } }
    strokeKick = Math.max(0, strokeKick - dt * 2);
    ride.update(dt, t, W.who ? clamp(W.v / 6, 0.1, 1) : 0.15, rs.caught && W.v > 0.5 ? 1 : 0);
    // the shadow on whatever is under the manta
    const P = placeAt(sS); if(P.ground && !inAir(sS) && P===LAG){ const fq = landAt(sS, DUO_OFF, Q1); blobR.position.set(fq.x, P.groundY(sS, DUO_OFF) + 0.06, fq.z); blobR.rotation.set(-Math.PI / 2, 0, -yawTo(fq)); blobR.visible = true; } else blobR.visible = false;
    const both = !!(S.bike.who && W.who); towK = lerp(towK, both ? (towing ? 1 : smooth(DMAX - 5, DMAX, Math.abs(pairD)) * 0.45) : 0, Math.min(1, dt * 4));
    tow.visible = towK > 0.02 && !!qb;
    if(tow.visible){ TA.set(qb.x + qb.ux * 1.2, qb.y + qb.uy * 1.2, qb.z + qb.uz * 1.2); TB.set(q.x + q.ux * 0.3, q.y + q.uy * 0.3, q.z + q.uz * 0.3);
      tow.position.copy(TA).add(TB).multiplyScalar(0.5); const len = TA.distanceTo(TB) || 1; TB.sub(TA).divideScalar(len); tow.quaternion.setFromUnitVectors(V(0, 1, 0), TB); tow.scale.set(1, len, 1); towU.uA.value = towK; towU.uT.value = pairD < 0 ? -t : t; }
    return q;
  }
  const inAir = s => s > CLD.sec.from + 60 && s < SAV.sec.from + 20 || s > AT.crater + 6;   // the cloud road, space and the beam: no land under you

  /* ---------- sounds and things to say ---------- */
  sfx.add('pw-boom', (p, tone, hiss) => { hiss({type: 'lowpass', f: 900, f2: 80, dur: 1.6, vol: 0.5 * p.vol, a: 0.01, pan: p.pan}); tone({f: 80, f2: 28, dur: 1.2, vol: 0.32 * p.vol, pan: p.pan}); });
  sfx.add('pw-whistle', (p, tone) => { tone({f: 1600, f2: 300, dur: 1.4, vol: 0.05 * p.vol, type: 'sine', a: 0.3}); });
  sfx.add('pw-zap', (p, tone, hiss) => { hiss({type: 'highpass', f: 2000, dur: 0.3, vol: 0.2 * p.vol, a: 0.005, pan: p.pan}); tone({f: 220, f2: 60, type: 'sawtooth', lp: 1800, dur: 0.35, vol: 0.12 * p.vol}); });
  sfx.add('pw-roar', (p, tone, hiss) => { tone({f: 120, f2: 70, type: 'sawtooth', lp: 700, dur: 1.6, vib: 9, vibAmt: 0.08, vol: 0.22 * p.vol, a: 0.15}); hiss({type: 'bandpass', f: 500, f2: 300, q: 1.2, dur: 1.5, vol: 0.25 * p.vol, a: 0.1}); });
  sfx.add('pw-moo', (p, tone) => { tone({f: 95, f2: 75, type: 'sawtooth', lp: 500, dur: 2.2, vib: 3, vol: 0.12 * p.vol, a: 0.4, pan: p.pan}); });
  sfx.add('pw-trumpet', (p, tone) => { tone({f: 330, f2: 420, type: 'square', lp: 1400, dur: 0.9, vib: 6, vol: 0.06 * p.vol, a: 0.08, pan: p.pan}); tone({f: 440, f2: 360, type: 'square', lp: 1400, at: 0.7, dur: 0.6, vol: 0.05 * p.vol, pan: p.pan}); });
  sfx.add('pw-croak', (p, tone) => { tone({f: 140, f2: 90, type: 'square', lp: 600, dur: 0.35, vol: 0.12 * p.vol, pan: p.pan}); tone({f: 130, f2: 85, type: 'square', lp: 600, at: 0.45, dur: 0.35, vol: 0.1 * p.vol, pan: p.pan}); });
  sfx.add('pw-chime', (p, tone) => { const n = p.n || 1; tone({f: 660 * n, dur: 1.0, vol: 0.06 * p.vol, a: 0.005, type: 'triangle'}); tone({f: 990 * n, at: 0.06, dur: 0.8, vol: 0.035 * p.vol, type: 'triangle'}); });
  sfx.add('pw-whoosh', (p, tone, hiss) => { hiss({f: 300, f2: 2600, q: 1.1, dur: 1.1, vol: 0.22 * p.vol, a: 0.35, pan: p.pan}); });
  sfx.add('pw-beam', (p, tone, hiss) => { tone({f: 110, f2: 880, type: 'sawtooth', lp: 2400, dur: 3, vol: 0.12 * p.vol, a: 0.6}); hiss({f: 600, f2: 5000, q: 0.7, dur: 3.2, vol: 0.2 * p.vol, a: 1}); tone({f: 220, f2: 1760, type: 'triangle', at: 0.4, dur: 2.6, vol: 0.06 * p.vol, a: 0.8}); });
  sfx.add('pw-ice', (p, tone, hiss) => { hiss({type: 'highpass', f: 3000, dur: 0.25, vol: 0.3 * p.vol, a: 0.002, pan: p.pan}); tone({f: 1800, f2: 600, dur: 0.5, vol: 0.05 * p.vol, type: 'triangle', a: 0.003}); tone({f: 140, f2: 50, dur: 0.6, vol: 0.18 * p.vol, a: 0.005}); });
  sfx.add('pw-whale', (p, tone) => { tone({f: 70, f2: 130, type: 'sine', dur: 2.4, vib: 2, vibAmt: 0.06, vol: 0.2 * p.vol, a: 0.6, pan: p.pan}); tone({f: 140, f2: 95, type: 'triangle', at: 1.6, dur: 2.0, vol: 0.08 * p.vol, a: 0.4, pan: p.pan}); });
  sfx.add('pw-splash', (p, tone, hiss) => { hiss({type: 'bandpass', f: 1200, f2: 500, q: 0.8, dur: 1.4, vol: 0.25 * p.vol, a: 0.05, pan: p.pan}); });
  const LINES = {
    boulevard: ['Look at that sun!', 'Everyone came out to watch!', 'Is that ship… landing?'],
    meteor: ['Meteors! Go go go!', 'Shooting stars. Big ones.', 'Did that one just land?!'],
    strike: ['Through the splash!', 'WHOA! Right in front of us!', 'That was way too close!'],
    spires: ['Those rocks are glowing!', 'Look at the big mossy ones!', 'Pink sky. Love it.'],
    moss: ['Hello, mossy friend!', 'It has a backpack!', 'So fuzzy. So slow.'],
    storm: ['Lightning!', 'The rods are sparking!', 'Ooh, crackly.'],
    mantas: ['We’ve got company!', 'Manta squad!', 'Flying with friends!'],
    jungle: ['Glowing everything!', 'So quiet in here…', 'Is something watching us?'],
    frog: ['That frog is HUGE!', 'Don’t blink. It blinked.', 'Look at its spots!'],
    leap: ['IT JUMPED OVER US!', 'Flying frog!', 'Nope! Nope! Okay, it’s fine.'],
    spore: ['Spores! Don’t breathe!', 'Pop pop pop!'],
    lagoon: ['Ice! Real ice!', 'It’s so quiet out here.', 'My breath is a cloud!'],
    whale: ['Something BIG under us!', 'Look at its lights!', 'It’s swimming with us!'],
    sing: ['The ice is singing!', 'Listen to that!', 'The cracks are glowing!'],
    breach: ['IT JUMPED OUT!', 'Through the spray!', 'Whale in the sky!'],
    seal: ['A seal said hi!', 'Sleepy seals!', 'Hello, round friend!'],
    clouds: ['We’re riding on clouds!', 'Pink clouds. Pink!', 'Up we go!'],
    jelly: ['Balloon jellies!', 'There’s a garden in that one!', 'Floaty!'],
    city: ['A city on fire jets!', 'It’s flying!', 'Who lives up there?'],
    forge: ['Space! Real space!', 'That star is wearing a scarf of fire.', 'Hot, hot, hot!'],
    eclipse: ['A planet crossing the sun!', 'Look at those cracks!'],
    flare: ['Under the fire ribbon!', 'Duck!', 'Toasty!'],
    savanna: ['So peaceful.', 'Golden hour.', 'I could live here.'],
    drinker: ['They have trunks!', 'Look, it’s drinking!', 'A water sac on its neck!'],
    calf: ['A baby one!', 'Aww, the little one!'],
    spray: ['It sprayed us!', 'A rainbow!', 'Thanks for the shower!'],
    ember: ['The forest is on fire!', 'Hot hot hot!', 'Red eyes in the trees…'],
    grinner: ['What is THAT?!', 'It’s grinning at us!', 'Teeth. So many teeth.'],
    run: ['RUN!', 'It’s right behind us!', 'Faster! Faster!'],
    bite: ['It nearly got me!', 'Too close!', 'Ow! My tail!'],
    leapG: ['It jumped OVER us!', 'Through its legs! GO!', 'Why is it smiling?!'],
    escaped: ['Phew!', 'Made it!', 'Bye, grinny!'],
    beam: ['UP WE GO!', 'Into the light!', 'Hold on tight!'],
    top: ['Look at the disc!', 'We’re so high!', 'Wow.'],
    planet: ['That planet is splashing!', 'A black hole!'],
    nova: ['A star just exploded!', 'GREEN!', 'Supernova!'],
    land: ['Home again!', 'Nice landing!', 'Again! Again!'],
    tow: ['Hitching a ride!', 'Wait for meee!', 'Thanks for the lift!', 'Harness on!'],
    best: ['New record!', 'Fastest lap yet!']
  };
  const used = {};
  const talker = () => S.row.who && (!S.bike.who || Math.random() < 0.5) ? 'row' : 'bike';
  const say = (cat, delay) => { const l = LINES[cat]; if(!l) return; let i; do i = Math.floor(Math.random() * l.length); while(l.length > 1 && i === used[cat]); used[cat] = i; later(delay ?? 0.6, () => { try{ kit.CHAT.say(talker(), l[i]); }catch(e){} }); };

  /* ---------- laps and the map ---------- */
  const MARKS = [{s: AT.sign}, {s: AT.strike}, {s: 840}, {s: AT.frog}, {s: 1500}, {s: 1810}, {s: AT.pool}, {s: 2450}, {s: AT.leap}, {s: AT.top}];
  const map = miniMap(track, SECTORS, MARKS, $('mmap'));
  const laps = makeLaps(kit, {id: 'painted', name: 'Painted Worlds', track, sectors: SECTORS, mapInfo: map.info,
    get lane(){ const b = !!S.bike.who, r = !!S.row.who; return b && !r ? 'bike' : r && !b ? 'row' : undefined; },
    onStart: () => { planLap(laps.st.lap); prevS = laps.st.s; started = true; pairD = 0; clearScenes(); }});
  const threat = $('threat');

  /* ---------- what happens where, lap by lap ---------- */
  let lapNo = 1, vers = {}, lastVers = {}, cues = [], actors = [], timers = [], clock = 0, prevS = 0, started = false, chase = null, heartLevel = 0, takes = [], shake = 0, lapAt = -99, beamOn = null, beamLit = 0, beamHeld = 0;
  const spots = [], spot = (o, r, secs) => { if(o) spots.push({o, r, until: clock + secs}); };
  const later = (sec, fn) => timers.push({at: clock + sec, fn});
  const act = fn => actors.push(fn);
  const passed = (a, b, x) => { const da = track.ahead(a, x), db = track.ahead(a, b); return db < 200 && da > 0 && da <= db; };
  const rider = {x: 0, y: 0, z: 0};
  const hear = (name, x, z, o) => { const d = Math.hypot(x - rider.x, z - rider.z); sfx.play(name, Object.assign({vol: clamp(1.8 / (1 + d / 22), 0.05, 1)}, o || {})); };
  const KEYS = ['boulevard', 'impact', 'spires', 'jungle', 'lagoon', 'clouds', 'forge', 'savanna', 'ember', 'grinner', 'beam'];
  const VQ = Q.get('pv');   // tests: ?pv=2 makes every place show its third version
  function planLap(n){
    lapNo = n; vers = {};
    for(const k of KEYS){ let v = Math.min(2, n - 1); if(n >= 4){ do v = Math.floor(rnd() * 3); while(v === lastVers[k]); } if(VQ != null && /^[0-2]$/.test(VQ)) v = Number(VQ); vers[k] = v; lastVers[k] = v; }
    BR.pick = BR.force ?? BR.chosen ?? (n % 2 === 0);   // nobody chose: odd laps the jungle, even laps the lagoon
    cues = [
      {s: 30, fn: boulevardScene}, {s: IMP.sec.from + 6, fn: impactScene}, {s: SPR.sec.from + 10, fn: spiresScene}, {s: JUN.sec.from + 10, fn: () => (BR.inWin ? BR.on : BR.pick) ? lagoonScene() : jungleScene()},
      {s: CLD.sec.from + 10, fn: cloudScene}, {s: FRG.sec.from + 8, fn: forgeScene}, {s: SAV.sec.from + 10, fn: savannaScene}, {s: EMB.sec.from + 8, fn: emberScene},
      {s: GRN.sec.from, fn: grinnerScene}, {s: AT.crater, fn: beamScene}, {s: AT.top - 8, fn: topScene}, {s: AT.land - 30, fn: landScene}
    ];
    // the egg ship and the lanterns belong to the start of the lap, so set them now
    BLV.eggPhase = 0; BLV.lanterns = vers.boulevard === 2; BLV.egg.g.position.copy(BLV.eggHome);
  }
  function boulevardScene(){ const v = vers.boulevard; say('boulevard', 3);
    if(lapNo === 1) kit.banner('Painted Worlds', 'Ten places, one lap · the manta flies beside you', 'gold'); else kit.banner('Sunset Boulevard', v === 2 ? 'A festival of lanterns' : v === 1 ? 'The egg ship is landing' : 'Under the red sun', 'cute');
    spot(BLV.egg.g, 20, 30);
    if(v === 1){ let t = 0; act(dt => { t += dt; const u = smooth(0, 40, t); BLV.eggPhase = u; BLV.egg.g.position.copy(BLV.eggHome).lerp(V(BLV.eggHome.x, 30, BLV.eggHome.z), u); return t < 45; }); }
    if(v === 2){ BLV.lanterns = true; let t = 0; act(dt => { t += dt; BLV.crowd.position.y = Math.abs(Math.sin(t * 6)) * 0.25; return t < 60; }); } }
  function impactScene(){ const v = vers.impact, P = IMP; kit.banner('Impact Plain', v === 1 ? 'A meteor shower, right behind you' : v === 2 ? 'Something big is coming' : 'Meteors in the sky', v ? 'scary' : 'cute'); say('meteor', 2); spot(P.planet, 260, 20);
    let t = 0, next = 1.5; act(dt => { t += dt; next -= dt; const s = laps.st.s; if(s > P.sec.to + 20 || s < P.sec.from - 50) return false;
      if(next <= 0){ next = v === 1 ? rr(0.5, 1.2) : rr(1.5, 3.2); const ahead = rr(60, 220), side = (rnd() < 0.5 ? -1 : 1) * rr(30, 160), q = flatAt(s + ahead, side, Q2); fallMeteor(V(q.x, P.groundY(s + ahead, side), q.z), rr(2, 4.5), rr(2.4, 3.6), false); } });
    if(v === 1){ startChase('Meteor shower', 'meteor', 7.6, P.sec.to - 10); }
    if(v === 2){ const q = flatAt(AT.strike, 2, Q2), to = V(q.x, P.groundY(AT.strike, 0), q.z); let armed = true; act(dt => { if(!armed) return false; const s = laps.st.s; if(AT.strike - s < 95 && AT.strike - s > 0){ armed = false; fallMeteor(to, 7, 3.0, true); kit.banner('Incoming!', 'Ride through the splash', 'scary'); spot(P.splash.g, 30, 10); takes.push({from: clock + 2.2, to: clock + 6.5, kind: 'strike', p: to}); say('strike', 3.2); } }); } }
  function spiresScene(){ const v = vers.spires, P = SPR; kit.banner('Mossback Spires', v === 1 ? 'A storm between the rods' : v === 2 ? 'The mantas fly with you' : 'Mossbacks grazing', 'cute'); say(v === 1 ? 'storm' : v === 2 ? 'mantas' : 'spires', 2.5);
    spot(P.moss[1].m.g, 6, 30); later(6, () => { hear('pw-moo', P.moss[1].m.g.position.x, P.moss[1].m.g.position.z, {vol: 1}); say('moss', 1); }); P.storm = v === 1;
    if(v === 2){ let t = 0; P.mantas.forEach((o, i) => { o.escort = i < 3; o.k = 0; }); spot(P.mantas[0].m.g, 6, 25); act(dt => { t += dt; const s = laps.st.s; if(s > P.sec.to || s < P.sec.from - 30){ P.mantas.forEach(o => { o.escort = false; }); return false; }
      P.mantas.forEach((o, i) => { if(!o.escort) return; o.k = Math.min(1, o.k + dt * 0.3); const q = at3(s - pairD / 2 + 8 + i * 9, DUO_OFF + 13 + i * 6, 7 + i * 3 + Math.sin(t + i) * 1.5, Q2); o.m.g.position.lerp(V(q.x, q.y, q.z), o.k * 0.08 + 0.02); orient(o.m.g, q); o.m.update(0, t, 0.5); }); }); } }
  function jungleScene(){ const v = vers.jungle, P = JUN; kit.banner('Glow Jungle', v === 1 ? 'The spore pods are ripe' : v === 2 ? 'Something big on that log…' : 'Something is watching', 'cute'); say('jungle', 2.5);
    later(10, () => { spot(P.frog.g, 6, 16); hear('pw-croak', P.frog.g.position.x, P.frog.g.position.z, {vol: 1}); say('frog', 1); });
    if(v === 1){ let t = 0, popped = 0; act(dt => { t += dt; const s = laps.st.s; if(s > P.sec.to) return false; const list = P.pods.userData.list; for(let i = popped; i < list.length; i++){ const o = list[i]; if(o.s - s < 30 && o.s - s > 0 && !o.pop){ o.pop = true; const q = flatAt(o.s, o.off, Q2);
      for(let k = 0; k < 40; k++){ const a = rr(0, TAU); reds.add(q.x, P.groundY(o.s, o.off) + rr(5, 12), q.z, Math.cos(a) * rr(1, 4), rr(-1, 3), Math.sin(a) * rr(1, 4), rr(1.5, 3), rr(0.2, 0.45), 0.1, 1); } if(i % 3 === 0) say('spore', 0.3); hear('pw-zap', q.x, q.z, {vol: 0.3}); } } }); P.pods.userData.list.forEach(o => { o.pop = false; }); }
    if(v === 2){ let armed = true; act(() => { if(!armed) return false; const s = laps.st.s; if(AT.frog - s < 34){ armed = false; const a = P.frog.g.position.clone(), q = flatAt(AT.frog + 22, 26, Q2), b = V(q.x, P.groundY(AT.frog + 22, 26) + 0.5, q.z);
      P.frog.leap(a, b, 16, 2.6); spot(P.frog.g, 8, 8); takes.push({from: clock + 0.2, to: clock + 3.2, kind: 'leap', o: P.frog.g}); say('leap', 1.2); hear('pw-croak', a.x, a.z, {vol: 1.2});
      later(9, () => { P.frog.g.position.copy(P.frogHome); P.frog.g.rotation.set(0, P.frogRot, 0); }); } }); } }
  function cloudScene(){ const v = vers.clouds, P = CLD; kit.banner('Cloud Sea', v === 1 ? 'The sky city rises' : v === 2 ? 'A jelly swarm' : 'Jelly balloons drift by', 'cute'); say('clouds', 2); spot(P.jellies[0].g, 4, 20);
    P.city.g.position.copy(P.cityHome);
    if(v === 1){ let t = 0; later(5, () => { say('city', 0); spot(P.city.g, 30, 20); }); act(dt => { t += dt; P.city.g.position.y = P.cityHome.y + smooth(0, 30, t) * 110; return t < 50; }); }
    if(v === 2){ const sw = []; for(let i = 0; i < 12; i++){ const j = life.jelly({scale: rr(0.4, 0.8)}); scene.add(j.g); sw.push({j, off: rnd() < 0.5 ? -rr(10, 24) : rr(22, 30), ds: rr(10, 80), up: rr(-6, 4), sp: rr(1, 3)}); } say('jelly', 1); let t = 0;
      act(dt => { t += dt; const s = laps.st.s; sw.forEach(o => { const q = at3(s + o.ds - t * 0.5, o.off, o.up + t * o.sp * 0.6, Q2); o.j.g.position.set(q.x, q.y, q.z); o.j.update(dt, clock); }); if(t > 30 || s > P.sec.to + 40){ sw.forEach(o => scene.remove(o.j.g)); return false; } }); } }
  function forgeScene(){ const v = vers.forge, P = FRG; kit.banner('Star Forge', v === 1 ? 'A dark planet crosses the red sun' : v === 2 ? 'The star is flaring!' : 'A star wrapped in fire', v === 2 ? 'scary' : 'gold'); say('forge', 2); spot(P.star.g, 170, 25);
    P.dark.visible = v === 1; P.darkT = 0; if(v === 1) later(8, () => say('eclipse', 0));
    P.ribbon.visible = v === 2; if(v === 2){ later(7, () => say('flare', 0)); let t = 0; act(dt => { t += dt; const s = laps.st.s; if(s > P.sec.to) { P.ribbon.visible = false; return false; } P.ribbon.material.uniforms.uEmis.value = 0.6 + Math.sin(t * 7) * 0.15;
      if(Math.abs(s - (P.sec.from + 150)) < 40) for(let k = per(80, dt); k > 0; k--){ const q = at3(s + rr(-5, 30), rr(-20, 20), rr(10, 26), Q2); embers.add(q.x, q.y, q.z, rr(-2, 2), rr(-4, -1), rr(-2, 2), rr(1, 2), rr(0.3, 0.7), 0.1, 1); } }); } }
  function savannaScene(){ const v = vers.savanna, P = SAV; kit.banner('Waterfall Savanna', v === 1 ? 'A herd on the move, with a calf' : v === 2 ? 'Someone wants to share' : 'Easy: look around', 'cute'); say('savanna', 2);
    later(8, () => { const d = P.drinkers[0]; spot(d.d.g, 8, 26); hear('pw-trumpet', d.d.g.position.x, d.d.g.position.z, {vol: 1}); say('drinker', 1.5); });
    P.drinkers.forEach(o => { o.walk = 0; o.go = null; o.d.g.position.copy(o.home); o.d.g.rotation.y = o.yaw; }); P.sprayOn = false;
    if(v === 1){ later(4, () => say('calf', 6)); P.drinkers.forEach((o, i) => { if(o.role === 'pool') return; let along = 0; o.walk = 1; o.go = dt => { const s = laps.st.s; if(s > P.sec.to){ o.walk = 0; o.go = null; return; } along = Math.min(along + dt * 1.6, 999);
      const ws = clamp(s - pairD / 2 - 14 + i * 7, P.sec.from, P.sec.to), off = (i % 2 ? -1 : 1) * (22 + i * 4), q = flatAt(ws, off, Q2), y = P.groundY(ws, off); o.d.g.position.lerp(V(q.x, y, q.z), Math.min(1, dt * 0.6)); o.d.g.rotation.y = yawTo(q); }; });
      spot(P.drinkers[5].d.g, 4, 20); }
    if(v === 2){ let armed = true; act(dt => { if(!armed) return false; const s = laps.st.s; if(AT.pool - s < 14){ armed = false; P.sprayOn = true; const d = P.drinkers[0], hp = V(0, 0, 0); kit.banner('A shower!', 'And a rainbow', 'gold'); say('spray', 1); hear('pw-splash', d.d.g.position.x, d.d.g.position.z, {vol: 1.2});
      takes.push({from: clock, to: clock + 5, kind: 'spray', o: d.d.g}); const bow = rainbow(); let t = 0;
      act(dt2 => { t += dt2; d.d.head.getWorldPosition(hp); const q = at3(laps.st.s + 6, 2, 5, Q2); for(let k = per(160, dt2); k > 0 && t < 3.2; k--){ const dx = q.x - hp.x, dy = q.y + 6 - hp.y, dz = q.z - hp.z; spray.add(hp.x, hp.y, hp.z, dx * 0.6 + rr(-1.5, 1.5), dy * 0.6 + rr(3, 6), dz * 0.6 + rr(-1.5, 1.5), rr(1, 1.8), rr(0.12, 0.26), 0.06, 1); }
        bow.material.uniforms.uA.value = smooth(1, 2.5, t) * (1 - smooth(14, 18, t)); if(t > 18){ P.g.remove(bow); P.sprayOn = false; return false; } }); } }); } }
  function rainbow(){ const P = SAV, m = new T.Mesh(new T.TorusGeometry(60, 6, 4, 60, Math.PI), new T.ShaderMaterial({transparent: true, depthWrite: false, toneMapped: false, side: T.DoubleSide, uniforms: {uA: {value: 0}},
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'uniform float uA; varying vec2 vUv; void main(){ float b = floor(vUv.y * 6.0); vec3 c = b < 1.0 ? vec3(0.9, 0.3, 0.35) : b < 2.0 ? vec3(1.0, 0.6, 0.25) : b < 3.0 ? vec3(1.0, 0.9, 0.4) : b < 4.0 ? vec3(0.45, 0.85, 0.5) : b < 5.0 ? vec3(0.4, 0.65, 0.95) : vec3(0.6, 0.45, 0.85); gl_FragColor = vec4(c, uA * 0.75);\n#include <colorspace_fragment>\n}'}));
    const q = at3(AT.pool + 70, 0, 0, Q2); m.position.set(q.x, q.y - 4, q.z); orient(m, q); P.g.add(m); return m; }
  function emberScene(){ const v = vers.ember, P = EMB; kit.banner('Ember Wood', v === 1 ? 'The seed pods are bursting' : v === 2 ? 'The critters are following' : 'The wood is burning', 'scary'); say('ember', 2.5); spot(P.crits[0].c.g, 2, 20);
    if(v === 1){ act(dt => { const s = laps.st.s; if(s > P.sec.to) return false; for(const o of P.pods.userData.list){ if(!o.pop && o.s - s < 25 && o.s - s > 0){ o.pop = true; const q = flatAt(o.s, o.off, Q2); for(let k = 0; k < 50; k++){ const a = rr(0, TAU); spores.add(q.x, P.groundY(o.s, o.off) + rr(16, 26), q.z, Math.cos(a) * rr(1, 5), rr(-2, 3), Math.sin(a) * rr(1, 5), rr(2, 4), rr(0.2, 0.5), 0.1, 1); } hear('pw-zap', q.x, q.z, {vol: 0.35}); } } }); P.pods.userData.list.forEach(o => { o.pop = false; }); }
    if(v === 2){ let t = 0; act(dt => { t += dt; const s = laps.st.s; if(s > GRN.sec.from + 40){ P.crits.forEach(o => { o.c.g.position.copy(o.home); }); return false; } P.crits.forEach((o, i) => { if(i > 4) return; const ws = s + 4 + i * 6, off = (i % 2 ? -1 : 1) * (13 + i), q = flatAt(ws, off, Q2); o.c.g.position.set(q.x, P.groundY(ws, off) + Math.abs(Math.sin(t * 9 + i)) * 0.6, q.z); o.c.g.rotation.y = yawTo(q); }); }); } }

  /* Frost Lagoon: the whale swims with you; lap 2 the ice sings; lap 3 it breaks out across the road ahead */
  function lagoonScene(){ const v = vers.lagoon, P = LAG; kit.banner('Frost Lagoon', v === 1 ? 'Listen: the ice is singing' : v === 2 ? 'Something big is coming up…' : 'Something under the ice', 'cute'); say('lagoon', 2.5);
    later(7, () => { if(onBranch(laps.st.s)) say('seal', 0.3); });
    P.whaleMode = 'glide'; P.whaleGlow = v === 1 ? 1 : 0.7; let t = 0, said = false, broke = false;
    const path = (ws, k) => lerp(46, 25 + 5 * Math.sin((ws - BR.from) * 0.03), k);   // under the manta's side, so the rower looks down on it
    act(dt => { t += dt; const s = laps.st.s; if(!onBranch(s)){ if(P.whaleMode === 'glide') P.whaleMode = 'idle'; return false; } if(P.whaleMode !== 'glide') return true;
      const k = smooth(0, 7, t), ws = Math.min(BR.to - 20, s + lerp(70, 13, k) + Math.sin(t * 0.25) * 5);
      placeWhale(ws, path(ws, k), -5, ws + 3, path(ws + 3, k));
      if(!said && k > 0.8){ said = true; say('whale', 0.2); const p = P.whale.g.position; hear('pw-whale', p.x, p.z, {vol: 1}); spot(P.whale.g, 12, 10); }
      if(v === 2 && !broke && s >= AT.breach - 34){ broke = true; breach(); } });
    if(v === 1){ let acc = 1.5; act(dt => { const s = laps.st.s; if(!onBranch(s)){ P.auroraU.uA.value = 0.8; return false; } acc += dt; P.auroraU.uA.value = lerp(P.auroraU.uA.value, 1.7, Math.min(1, dt));
      if(acc > 2.4){ acc = 0; P.iceU.uCrackT.value = clock; P.iceU.uCrackP.value.set(rider.x, rider.y, rider.z); P.iceU.uSing.value = 1; sfx.play('pw-chime', {n: pick([1, 1.25, 1.5, 2]), vol: 0.8}); } });
      later(4, () => say('sing', 0)); } }
  function breach(){ const P = LAG, cs = laps.st.s + 22, ice = P.DZ(cs); P.whaleIce = ice; P.whaleMode = 'breach';
    const A = brFlat(cs - 4, 26, {}), B = brFlat(cs + 4, -26, {}), a = V(A.x, ice, A.z), b = V(B.x, ice, B.z), mid = a.clone().lerp(b, 0.5);
    const burst = (p, n) => { for(let k = 0; k < n; k++) spray.add(p.x + rr(-3, 3), p.y + rr(0, 1.5), p.z + rr(-3, 3), rr(-4, 4), rr(6, 15), rr(-4, 4), rr(1.6, 2.8), rr(0.3, 0.7), 0.3, 1);
      let m = 0; for(const o of P.shards){ if(o.live || m >= 7) continue; m++; o.live = true; o.m.visible = true; o.m.position.set(p.x + rr(-2, 2), p.y + 0.5, p.z + rr(-2, 2)); o.v.set(rr(-5, 5), rr(8, 14), rr(-5, 5)); o.w.set(rr(-6, 6), 0, rr(-6, 6)); }
      hear('pw-ice', p.x, p.z, {vol: 1.2}); hear('pw-splash', p.x, p.z, {vol: 1.1}); };
    P.holes[0].position.set(a.x, ice + 0.04, a.z); P.holes[0].visible = true; burst(a, 70); shake = 0.5;
    kit.banner('It broke through!', 'Ride through the spray!', 'scary'); say('breach', 0.4); hear('pw-whale', mid.x, mid.z, {vol: 1.4});
    takes.push({from: clock, to: clock + 4, kind: 'breach', o: P.whale.g}); spot(P.whale.g, 14, 6);
    let t = 0, landed = false; const dur = 2.6, p0 = V(0, 0, 0), p1 = V(0, 0, 0);
    const at = (u, o) => o.copy(a).lerp(b, u).setY(ice - 3 + Math.sin(u * Math.PI) * 17);
    act(dt => { t += dt; const u = clamp(t / dur, 0, 1); at(u, p0); at(Math.min(1, u + 0.03), p1); if(u >= 1) p1.addScaledVector(p1.clone().sub(at(0.97, V(0, 0, 0))), 1).setY(p0.y - 1);
      P.whale.g.position.copy(p0); P.whale.g.lookAt(p1); P.whale.g.rotateY(Math.PI);
      if(p0.y > ice && rnd() < dt * 40) spray.add(p0.x + rr(-4, 4), p0.y + rr(-1, 1), p0.z + rr(-4, 4), rr(-1, 1), rr(-1, 1), rr(-1, 1), rr(1, 2), rr(0.25, 0.5), 0.3, 1);
      // the spray hangs over the road where it crossed, so you ride through it
      if(t < 6 && rnd() < dt * 60){ const q = brFlat(cs + rr(-3, 3), rr(-6, 6), Q4); spray.add(q.x, ice + rr(1, 7), q.z, rr(-0.6, 0.6), rr(-0.5, 0.8), rr(-0.6, 0.6), rr(1.2, 2.2), rr(0.25, 0.55), 0.2, 1); }
      if(u >= 1 && !landed){ landed = true; P.holes[1].position.set(b.x, ice + 0.04, b.z); P.holes[1].visible = true; burst(b, 60); }
      if(t > dur + 0.8){ P.whaleMode = 'idle'; return false; } });
    later(14, () => { P.holes.forEach(h => { h.visible = false; }); }); }
  function chooseFork(lap, id, side){ if(id !== BR.from || lap !== lapNo || !['left', 'right'].includes(side) || BR.inWin) return; BR.pick = side === 'right'; BR.chosen = BR.pick; }
  /* the Grinner: it chases the one of you who is behind; hold the sprint and it hangs back. On lap 3 it leaps over you and turns. */
  function startChase(name, kind, need, until){ chase = {name, kind, need, until, gap: 30, hitT: -9, t: 0}; }
  function grinnerScene(){ const v = vers.grinner; GR.g.visible = true; beamHeld = 0; beamLit = 0;
    kit.banner('The Grinner!', v === 2 ? 'It wants to play' : 'Sprint: it is right behind you', 'scary'); say('grinner', 0.8); later(3, () => say('run', 0)); sfx.play('pw-roar', {vol: 1.2});
    startChase('Grinner', 'grinner', 9.4, AT.crater - 6); chase.leap = v === 2 ? 'ready' : null; spot(GR.g, 6, 30); }
  function chaseStep(dt, v){ if(!chase) return; const c = chase, s = laps.st.s - (S.bike.who && S.row.who ? Math.abs(pairD) / 2 : 0); c.t += dt;
    if(s >= c.until || s < c.until - 900){ const g = c.kind === 'grinner'; chase = null; threat.hidden = true; heartLevel = 0; if(g){ grinnerHowl(); } else kit.banner('Escaped!', '', 'gold'); say('escaped', 0.5); return; }
    const leaping = !!(c.leap && c.leap.t != null);   // mid-leap the Grinner is ahead of you: no bite, no 'm behind'
    if(!leaping) c.gap = clamp(c.gap + (v - c.need) * dt * 0.9, 2.5, 42);
    if(!leaping && c.gap < 4.5 && clock - c.hitT > 5){ c.hitT = clock; c.gap = 15; kit.flash(0.6); shake = 0.6; kit.banner(c.kind === 'grinner' ? 'Snap!' : 'Singed!', 'Keep pushing', 'scary'); say(c.kind === 'grinner' ? 'bite' : 'meteor', 0.3); if(c.kind === 'grinner') sfx.play('pw-roar', {vol: 0.8}); }
    heartLevel = leaping ? 1 : smooth(18, 4, c.gap); const tx = leaping && c.gap < 0 ? c.name + ' ahead!' : c.name + ' ' + Math.round(Math.max(0, c.gap)) + ' m behind'; threat.hidden = false; if(threat.textContent !== tx) threat.textContent = tx; threat.dataset.hot = c.gap < 8 ? '1' : '0';
    if(c.kind === 'meteor' && rnd() < dt * 1.6){ const side = rr(-14, 14), q = flatAt(s - c.gap + rr(-4, 4), side, Q2); fallMeteor(V(q.x, IMP.groundY(q.s, side), q.z), rr(1.5, 3), 1.0, false); }
    if(c.kind === 'grinner'){
      // lap 3: it leaps over you, lands ahead, turns and roars, then steps aside and comes after you again
      if(c.leap === 'ready' && s > AT.leap - 40){ c.leap = {t: 0, from: s - c.gap, land: s + 30}; kit.banner('It jumped!', 'Through its legs!', 'scary'); say('leapG', 0.5); sfx.play('pw-roar', {vol: 1.3}); takes.push({from: clock, to: clock + 4.5, kind: 'grinLeap'}); }
      const run = clamp(v / 9, 0.6, 1.4); let gs = s - c.gap, off = 0, up = 0, turn = 0;
      if(c.leap && c.leap.t != null){ const L0 = c.leap; L0.t += dt; const u = clamp(L0.t / 1.6, 0, 1);
        if(L0.t < 1.6){ gs = lerp(L0.from, L0.land, u); up = Math.sin(u * Math.PI) * 13; }
        else if(L0.t < 3.4){ gs = L0.land; turn = Math.PI; GR.update(dt, clock, 0.1, 1); if(!L0.roared){ L0.roared = true; sfx.play('pw-roar', {vol: 1.4}); shake = 0.4; } }
        else if(L0.t < 5){ gs = L0.land; off = lerp(0, -16, smooth(3.4, 4.4, L0.t)); turn = Math.PI * (1 - smooth(3.4, 5, L0.t)); }
        else { c.gap = Math.max(c.gap, 26); c.leap = null; }
        if(L0.t < 5) c.gap = clamp(s - gs, -40, 42); }
      const q = at3(gs, off, up, Q2); GR.g.position.set(q.x, q.y, q.z); orient(GR.g, q); if(turn) GR.g.rotateY(turn);
      if(!(c.leap && c.leap.t != null && c.leap.t >= 1.6 && c.leap.t < 3.4)) GR.update(dt, clock, up > 0 ? 0.3 : run, c.gap < 9 ? 1 : 0);
      if(rnd() < dt * 0.12) sfx.play('pw-roar', {vol: 0.7});
      for(let k = per(10, dt); k > 0; k--) embers.add(q.x + rr(-2, 2), q.y + 0.3, q.z + rr(-2, 2), rr(-1, 1), rr(1, 3), rr(-1, 1), rr(0.4, 0.9), 0.25, 0.05, 1); }
  }
  function grinnerHowl(){ kit.banner('It can’t follow you there!', 'Into the beam', 'gold'); const gs = AT.crater - 24; const q = at3(gs, -5, 0, Q2); GR.g.position.set(q.x, q.y, q.z); orient(GR.g, q); let t = 0;
    let howled = false; act(dt => { t += dt; GR.update(dt, clock, 0, 1); GR.head.rotation.x = -0.6; if(t > 1 && !howled){ howled = true; sfx.play('pw-roar', {vol: 0.5}); } if(t > 10){ GR.g.visible = false; return false; } }); }
  function beamScene(){ const P = BEM, full = beamLit >= 4; beamOn = {t: 0, full}; kit.banner(full ? 'Full beam!' : 'Sky Beam', full ? 'Every ring lit · hold on!' : 'Up to the great disc', 'gold'); say('beam', 0.4); sfx.play('pw-beam', {vol: full ? 1.3 : 1}); kit.flash(0.45);
    P.rings.forEach((r, i) => { r.visible = i < beamLit; }); P.white.visible = vers.beam === 1; P.hole.visible = vers.beam === 1; P.nova.visible = vers.beam === 2; P.novaU.uK.value = 0;
    takes.push({from: clock + 0.3, to: clock + 5.2, kind: 'launch'}); }
  function topScene(){ const v = vers.beam, P = BEM; kit.banner(v === 1 ? 'A splashing world' : v === 2 ? 'Supernova!' : 'The great disc', v === 1 ? 'And a black hole beside it' : v === 2 ? 'A star just went green' : 'The landmark you saw from everywhere', 'gold'); say(v === 1 ? 'planet' : v === 2 ? 'nova' : 'top', 0.8);
    takes.push({from: clock, to: clock + 16, kind: 'top'});
    // the float: the disc bursts into rays, three ripples go out from it, a flock crosses it, gold flecks rise round the two of you
    { let t = 0, rip = -1; const D = U.uDiscDir.value, ax = V().crossVectors(D, V(0, 1, 0)).normalize(), c = fr(AT.top, {}), base = V(c.x, c.y - 26, c.z).addScaledVector(D, 150); sfx.play('pw-whoosh', {vol: 0.5});
      P.flock.list.forEach((f, i) => { f.g.visible = true; f.row = Math.floor((i + 1) / 2) * (i % 2 ? 1 : -1); });
      act(dt => { t += dt; const s = laps.st.s, u = s - AT.top, k = smooth(-10, 6, u) * (1 - smooth(34, 70, u)); U.uDiscBurst.value = k;
        const n = Math.floor(t / 1.7); if(n > rip && n < 3 && u < 30){ rip = n; sfx.play('pw-chime', {n: [1, 1.25, 1.5][n], vol: 0.8}); } U.uDiscRing.value = rip >= 0 && t - rip * 1.7 < 1.7 ? (t - rip * 1.7) / 1.7 : 0;
        // the flock: a loose V, left to right across the disc, wings beating
        P.flock.list.forEach(f => { const a = Math.sin(t * f.sp * 0.45 + f.ph) * 0.8; f.ws.forEach((w, j) => { w.rotation.x = (j < 2 ? 1 : -1) * a; });
          const along = -95 + t * 19 - Math.abs(f.row) * 6.5; f.g.position.copy(base).addScaledVector(ax, along).addScaledVector(D, f.row * 5); f.g.position.y += Math.sin(t * 1.3 + f.ph) * 2.2 + Math.abs(f.row) * 1.4 - 6; f.g.rotation.set(0, Math.atan2(ax.x, ax.z) - Math.PI / 2, 0); });
        if(u > -6 && u < 26 && rnd() < dt * 26){ const q = fr(s + rr(-4, 10), Q2); sparks.add(q.x + rr(-9, 14), q.y + rr(-2, 4), q.z + rr(-9, 9), rr(-0.4, 0.4), rr(1.5, 3.5), rr(-0.4, 0.4), rr(1.2, 2.2), 0.5, 0.05, 1); }
        if(u > 75 || u < -40 || t > 22){ U.uDiscBurst.value = 0; U.uDiscRing.value = 0; P.flock.list.forEach(f => { f.g.visible = false; }); return false; } }); }
    if(v === 1) spot(P.white, 200, 10);
    if(v === 2){ let t = 0; sfx.play('pw-boom', {vol: 1.5}); kit.flash(0.7); act(dt => { t += dt; P.novaU.uK.value = smooth(0, 7, t); if(t > 1 && t < 6 && rnd() < dt * 3){ const a = at3(laps.st.s + 200, rr(-200, 200), rr(60, 200), {}); const to = at3(laps.st.s - 80, rr(-60, 60), rr(-40, 20), {}); const m = life.meteor(); m.g.scale.setScalar(rr(3, 7)); scene.add(m.g); let u = 0; act(dd => { u += dd / 2.2; m.g.position.lerpVectors(V(a.x, a.y, a.z), V(to.x, to.y, to.z), u); m.rock.rotation.x += dd * 3; embers.add(m.g.position.x, m.g.position.y, m.g.position.z, 0, 0, 0, 0.8, 3, 0.5, 1); if(u >= 1){ scene.remove(m.g); return false; } }); }
      if(t > 9){ P.nova.visible = false; return false; } }); } }
  function landScene(){ say('land', 1.5); later(2.5, () => { BEM.white.visible = BEM.hole.visible = BEM.nova.visible = false; BEM.rings.forEach(r => { r.visible = false; }); }); }

  /* ---------- entering and leaving the tab ---------- */
  const bike = kit.bike;
  // the lap sign over the boulevard
  const signC = document.createElement('canvas'); signC.width = 1024; signC.height = 256; const signTex = new T.CanvasTexture(signC); signTex.colorSpace = T.SRGBColorSpace;
  const sign = new T.Mesh(new T.PlaneGeometry(16, 4), new T.MeshBasicMaterial({map: signTex, transparent: true, depthWrite: false, toneMapped: false, side: T.DoubleSide})); putOn(sign, AT.sign, 0, 8.2); sign.renderOrder = 4; BLV.g.add(sign);
  function drawSign(big, small){ const g = signC.getContext('2d'); g.clearRect(0, 0, 1024, 256); g.textAlign = 'center'; g.fillStyle = '#2c3c86'; g.beginPath(); g.roundRect(40, 20, 944, 216, 40); g.fill(); g.strokeStyle = '#ffe48e'; g.lineWidth = 10; g.setLineDash([36, 24]); g.stroke(); g.setLineDash([]);
    g.fillStyle = '#ffe48e'; g.font = '900 104px "Barlow Condensed", Arial Narrow, sans-serif'; g.fillText(big, 512, 130); g.font = '700 58px "Barlow Condensed", Arial Narrow, sans-serif'; g.fillStyle = '#ffb27a'; g.fillText(small || '', 512, 206); signTex.needsUpdate = true; }
  drawSign('PAINTED WORLDS', 'Lap 1');
  function lapSign(){ const st = laps.st; drawSign('LAP ' + st.lap, st.last ? 'Last ' + Math.floor(st.last / 60) + ':' + String(Math.floor(st.last % 60)).padStart(2, '0') : 'Painted Worlds'); }
  function enter(){ scene.add(bike); bike.visible = true; camInit = false; planLap(laps.st.lap); prevS = laps.st.s; mountRower(); ride.g.visible = true; duoShown = 0; lapSign();
    kit.banner('Painted Worlds', 'Bike on the road · the rower rides the manta', 'gold'); log('Course open'); }
  function leave(){ kit.scene.add(bike); bike.quaternion.identity(); bike.visible = true; (kit.bOwn || []).forEach(m => { m.visible = !m.userData.off; }); unmountRower(); ride.g.visible = false; tow.visible = false; pairD = 0; threat.hidden = true; S.circ = null; chase = null; heartLevel = 0; GR.g.visible = false; }
  function clearScenes(){ actors.length = 0; timers.length = 0; takes.length = 0; spots.length = 0; cineDir.reset(); chase = null; beamOn = null; threat.hidden = true; heartLevel = 0; pools.forEach(p => p.clear()); GR.g.visible = false;
    IMP.meteors.forEach(m => { m.live = false; m.m.g.visible = false; }); IMP.splash.g.visible = false; SPR.storm = false; SPR.bolts.forEach(b => { b.visible = false; }); SPR.mantas.forEach(o => { o.escort = false; });
    JUN.frog.g.position.copy(JUN.frogHome); JUN.frog.g.rotation.set(0, JUN.frogRot, 0); CLD.city.g.position.copy(CLD.cityHome); FRG.ribbon.visible = false; FRG.dark.visible = false;
    SAV.drinkers.forEach(o => { o.walk = 0; o.go = null; o.d.g.position.copy(o.home); o.d.g.rotation.y = o.yaw; }); SAV.sprayOn = false; EMB.crits.forEach(o => { o.c.g.position.copy(o.home); });
    LAG.whaleMode = 'idle'; LAG.whaleGlow = 0.5; LAG.holes.forEach(h => { h.visible = false; }); LAG.shards.forEach(o => { o.live = false; o.m.visible = false; }); LAG.iceU.uSing.value = 0; LAG.auroraU.uA.value = 0.8;
    BEM.white.visible = BEM.hole.visible = BEM.nova.visible = false; BEM.rings.forEach(r => { r.visible = false; }); BEM.flock.list.forEach(f => { f.g.visible = false; }); U.uDiscBurst.value = 0; U.uDiscRing.value = 0; BLV.crowd.position.y = 0; U.uFlash.value = 0; }

  /* ---------- the camera ---------- */
  const cam = new T.PerspectiveCamera(58, 16 / 9, 0.2, 9000);
  const cPos = V(0, 0, 0), cLook = V(0, 0, 0), cUp = V(0, 1, 0), wPos = V(0, 0, 0), wLook = V(0, 0, 0), wUp = V(0, 1, 0), tPos = V(0, 0, 0), tLook = V(0, 0, 0), eyeV = V(0, 0, 0);
  let camInit = false, fov = 58, fpNow = false;
  const cineDir = director(T, Math.random), cineQ = {};
  const atDuo = (s, r, u, o) => at3(s, r + duoLat, u, o);
  function camStep(dt, s, v, q, qb, qm){
    const B = S.bike, W = S.row, gap = Math.abs(pairD), bikeOn = !!B.who || !W.who, rowOn = !!W.who || !B.who;
    const fpB = S.view && S.view.bike === 'fp' && bikeOn, fpR = !fpB && S.view && S.view.row === 'fp' && rowOn && !!qm, fp = fpB || fpR;
    const cine = !fp && S.view && (S.view.bike === 'cine' || S.view.row === 'cine'); fpNow = fp;
    (kit.bOwn || []).forEach(m => { m.visible = !fpB && !m.userData.off; }); (kit.rOwn || []).forEach(m => { m.visible = !fpR && !m.userData.off; });
    if(cine && kit.tags) kit.tags.forEach(m => { m.visible = false; });
    let cut = false, f = 0;
    if(cine){ for(let i = spots.length - 1; i >= 0; i--) if(clock > spots[i].until) spots.splice(i, 1);
      const r = cineDir.step({clock, dt, s, v, at: atDuo, ahead: track.ahead, scale: 1.55 + gap * 0.02, lift: 0.6, sprint: SECTORS[laps.secOf(s)].effort === 'Sprint', spots, orbit: clock - lapAt < 5 && !beamOn, narrow: false,
        chaser: chase && chase.kind === 'grinner' ? GR.g.position.clone() : null, force: beamOn ? 'low' : null});
      wPos.copy(r.pos); wLook.copy(r.look); f = r.fov; cut = r.cut; }
    else if(fpB){ wPos.set(qb.x - qb.fx * 0.4 + qb.ux * 1.95, qb.y - qb.fy * 0.4 + qb.uy * 1.95, qb.z - qb.fz * 0.4 + qb.uz * 1.95); wLook.set(qb.x + qb.fx * 12 - qb.ux * 1.15, qb.y + qb.fy * 12 - qb.uy * 1.15, qb.z + qb.fz * 12 - qb.uz * 1.15); }
    else if(fpR){ ride.g.updateMatrixWorld(true); const e = kit.boatEye; eyeV.set(0, (e ? e.y : 1.1) + 0.05, (e ? lerp(0.05, e.z, 0.7) : 0.1) - 0.1); kit.boat.localToWorld(eyeV); wPos.copy(eyeV); wLook.set(eyeV.x + qm.fx * 6 - qm.ux * 1.6, eyeV.y + qm.fy * 6 - qm.uy * 1.6, eyeV.z + qm.fz * 6 - qm.uz * 1.6); }
    else { const two = bikeOn && rowOn, back = 9.5 + clamp(v - 7, 0, 8) * 0.25 + (chase ? 3 : 0) + (two ? 3 + gap * 0.55 : 1.5), high = 3.5 + (two ? 1.1 + gap * 0.05 : 0.6), lat = duoLat;
      wPos.set(q.x - q.fx * back + q.ux * high + q.rx * lat, q.y - q.fy * back + q.uy * high + q.ry * lat, q.z - q.fz * back + q.uz * high + q.rz * lat); wLook.set(q.x + q.fx * 6 + q.ux * 1.1 + q.rx * lat, q.y + q.fy * 6 + q.uy * 1.1 + q.ry * lat, q.z + q.fz * 6 + q.uz * 1.1 + q.rz * lat); }
    wUp.set(q.ux, q.uy, q.uz); if(!cine) f = fp ? 72 + clamp(v - 5, 0, 13) : 58 + clamp(v - 6, 0, 9);
    f += lensPull(cam,v/10,S.ride?.pAt?0:dt,!camInit||fp||cine||!!beamOn);
    if(!cine && !fp && !beamOn && !chase && !inAir(s)){
      // Rise through the colour wash, then drift across the new skyline.
      const section=secOf(s), age=s-ORDER[section].sec.from;
      const reveal=smooth(0,25,age)*(1-smooth(37,78,age));
      const sweep=(section%2?1:-1)*2.6*reveal;
      wPos.x+=q.rx*sweep+(q.ux*3.2-q.fx*2.7)*reveal;
      wPos.y+=q.ry*sweep+(q.uy*3.2-q.fy*2.7)*reveal;
      wPos.z+=q.rz*sweep+(q.uz*3.2-q.fz*2.7)*reveal;
      f+=5*reveal;
    }
    if(beamOn) f += 14 * smooth(0, 1.2, beamOn.t) * (1 - smooth(AT.top + 40, AT.land, s));
    // shots of its own: the line-up, the strike, the leaps, the spray, the launch, the view from the top
    let k = 0; const cnt = laps.st.count;
    if(!fp && S.ride && cnt > 0){ k = 1 - smooth(0.4, 2.6, 3.4 - cnt); tPos.set(q.x + q.fx * 6 + q.rx * (lat0()) + q.ux * 1.8, q.y + q.fy * 6 + q.uy * 1.8, q.z + q.fz * 6 + q.rz * lat0()); tLook.set(q.x + q.ux * 1.4 + q.rx * lat0(), q.y + q.uy * 1.4, q.z + q.uz * 1.4 + q.rz * lat0()); }
    for(let i = takes.length - 1; i >= 0; i--){ const tk = takes[i]; if(clock > tk.to){ takes.splice(i, 1); continue; } if(fp || cine || clock < tk.from) continue; let kk = smooth(tk.from, tk.from + 0.7, clock) * (1 - smooth(tk.to - 0.8, tk.to, clock)); if(tk.kind === 'top') kk *= 1 - smooth(46, 66, s - AT.top); if(kk <= k) continue; k = kk;
      if(tk.kind === 'strike'){ const a = at3(s + 10, -26, 6, Q2); tPos.set(a.x, a.y, a.z); tLook.set(tk.p.x, tk.p.y + 10, tk.p.z); }
      if(tk.kind === 'leap'){ const a = at3(s + 16, 12, 2, Q2); tPos.set(a.x, a.y, a.z); tk.o.getWorldPosition(tLook); }
      if(tk.kind === 'grinLeap'){ const a = at3(s + 40, 4, 2.5, Q2); tPos.set(a.x, a.y, a.z); tLook.copy(GR.g.position); tLook.y += 3; }
      if(tk.kind === 'breach'){ const a = at3(s - 8, -7, 2.2, Q2); tPos.set(a.x, a.y, a.z); tk.o.getWorldPosition(tLook); }
      if(tk.kind === 'spray'){ const a = at3(s + 18, 16, 4, Q2); tPos.set(a.x, a.y, a.z); tk.o.getWorldPosition(tLook); tLook.y += 6; }
      // inside the beam (its wall is 14 m out), low and behind, so the two of you rise up the frame
      if(tk.kind === 'launch'){ const a = at3(s - 13, 5, 3.5, Q2); tPos.set(a.x, a.y, a.z); tLook.set(q.x + q.fx * 10 + q.ux * 3, q.y + q.fy * 10 + q.uy * 3, q.z + q.fz * 10 + q.uz * 3); }
      // at the top: behind you, looking past you to the great disc, so you and the disc share the picture
      // (above you, so the manta shows its back, not its belly; the disc high in the frame, the two of you low)
      // Once you tip over the top the camera hangs back and climbs, a crane over the crest: it never drops behind the hill (the road used to fill the picture there).
      // It holds the disc while you float, then tips down after you into the dive
      if(tk.kind === 'top'){ const D = U.uDiscDir.value, h = Math.hypot(D.x, D.z) || 1, dx = D.x / h, dz = D.z / h, u = s - AT.top, past = smooth(0, 44, u), back = 20 - 8 * past;
        // (never lower than the road under the camera, or the road between it and you)
        tPos.set(q.x - dx * back, Math.max(q.y + 0.8 + 6 * past, fr(Math.max(AT.crater, s - back), Q2).y + 3.5, fr(Math.max(AT.crater, s - back * 0.5), Q1).y + 2.4), q.z - dz * back); f += 6 * kk * (1 - smooth(7, 38, u));
        const dive = smooth(7, 38, u); tLook.set(lerp(tPos.x + dx * 30, q.x + dx * 4, dive), lerp(tPos.y + 13.6, q.y + 1, dive), lerp(tPos.z + dz * 30, q.z + dz * 4, dive)); } }
    if(k > 0.001){ wPos.lerp(tPos, k); wLook.lerp(tLook, k); wUp.lerp(V(0, 1, 0), k * 0.7).normalize(); }
    if(!camInit || cut){ cPos.copy(wPos); cLook.copy(wLook); cUp.copy(wUp); camInit = true; }
    const kp = fp || cine ? 1 : Math.min(1, dt * (beamOn ? 6 : 4)), kl = fp || cine ? 1 : Math.min(1, dt * 7);
    cPos.lerp(wPos, kp); cLook.lerp(wLook, kl); cUp.lerp(wUp, fp ? 1 : Math.min(1, dt * 4)).normalize();
    // keep the camera out of the land
    const P = placeAt(s); if(P.ground && !inAir(s) && !fp){ const gy = P.groundY(s, 0) + 0.8; if(cPos.y < gy) cPos.y = gy; }
    shake = Math.max(0, shake - dt * 1.2); const sh = shake * shake * 0.4, tt = performance.now() / 1000;
    cam.position.set(cPos.x + Math.sin(tt * 37) * sh, cPos.y + Math.sin(tt * 43 + 1) * sh, cPos.z + Math.sin(tt * 31 + 2) * sh); cam.up.copy(cUp); cam.lookAt(cLook);
    fov = cut ? f : lerp(fov, f, Math.min(1, dt * 2)); if(Math.abs(cam.fov - fov) > 0.05){ cam.fov = fov; cam.updateProjectionMatrix(); }
  }
  const lat0 = () => duoLat;

  /* ---------- every frame ---------- */
  function passCues(a, b){ for(const c of cues) if(!c.done && passed(a, b, c.s)){ c.done = true; try{ c.fn(); }catch(e){ log('Cue error: ' + e.message + ' · ' + String(e.stack || '').split('\n')[1]); } } }
  const TS = Number(Q.get('ts')) || 1;
  const tmpC = new T.Color(), skyCol = new T.Color();
  let curKey = '', pulseN = 0;
  function frame(dt){
    dt *= TS; clock += dt; const t = clock, B = S.bike, W = S.row, paused = !!(S.ride && S.ride.pAt), pdt = paused ? 0 : dt;
    const fpB = S.view && S.view.bike === 'fp', bs = kit.bikeStep(paused ? 0 : dt, fpB ? 1 : undefined); kit.dressTick(t);
    if(bs.rev && B.v > 0.5 && B.who){ pulseN++; roadU.uPulseS.value = laps.st.s + pairD / 2; roadU.uPulseT.value = t; }
    // speed: the two of you together; the beam carries you at its own pace
    const sNow = laps.st.s, inBeam = sNow >= AT.crater - 1 && sNow < L - 0.5 && !!beamOn;
    let v = pairV(pdt, !paused && !S.ward && laps.st.count <= 0 && !inBeam);
    // (over the top you float: the beam lets go, and for a few seconds the two of you hang in front of the great disc before the drop)
    if(inBeam){ v = BEAM_V * (1 - 0.66 * Math.exp(-Math.pow((sNow - AT.top - 2) / 19, 2))); pairD = lerp(pairD, 0, Math.min(1, dt * 0.8)); }
    let before = prevS; laps.frame(dt, v, (B.who ? B.w : 0) + (W.who ? W.w : 0)); const s = laps.st.s; if(started){ started = false; before = s; }
    else if(laps.st.jumped){ before = track.wrap(laps.st.jumped.to - 0.5); clearScenes(); camInit = false; }
    if(laps.st.lap !== lapNo){ planLap(laps.st.lap); lapAt = clock; lapSign(); if(laps.st.newBest && laps.st.lapT < 1) say('best', 1); }
    if(beamOn && s < AT.crater - 1 && s < 300){ beamOn = null; }
    // the fork: which road you are on (fixed within 40 m of either end), the offer on the remote while you can still choose, the lagoon's name while you are on it
    { const inWin = s >= BR.from - 40 && s < BR.to + 40; if(inWin && !BR.inWin) BR.on = BR.pick; if(!inWin) BR.on = false; BR.inWin = inWin; roadU.uBr.value.z = BR.on ? 1 : 0; BR.road.visible = BR.on;
      if(S.circ){ if(onBranch(s)){ const c = S.circ.sec; c.name = LAG_SEC.name; c.say = LAG_SEC.say; c.color = LAG_SEC.color; }
        if(secOf(s) === 2 && BR.pick) S.circ.next = LAG_SEC.name;
        if(s >= SPR.sec.from && s < BR.from - 40 && laps.st.count <= 0) S.circ.fork = {lap: lapNo, id: BR.from, left: 'Glow Jungle', right: 'Frost Lagoon', side: BR.pick ? 'right' : 'left', metres: Math.ceil(BR.from - 40 - s)}; } }
    passCues(before, s);
    for(let i = timers.length - 1; i >= 0; i--) if(t >= timers[i].at){ const f = timers[i].fn; timers.splice(i, 1); try{ f(); }catch(e){ log('Timer error: ' + e.message); } }
    for(let i = actors.length - 1; i >= 0; i--){ let keep; try{ keep = actors[i](pdt); }catch(e){ keep = false; log('Scene error: ' + e.message + ' · ' + String(e.stack || '').split('\n')[1]); } if(keep === false) actors.splice(i, 1); }
    chaseStep(pdt, v);
    // the sprint charges the beam: a ring for every 3 s at the sprint's pace
    if(chase && chase.kind === 'grinner' && v >= 9.0){ beamHeld += pdt; const lit = Math.min(4, Math.floor(beamHeld / 3)); if(lit > beamLit){ beamLit = lit; sfx.play('pw-chime', {n: [1, 1.25, 1.5, 2][lit - 1]}); if(lit === 4) kit.banner('Beam charged!', 'All four rings', 'gold'); } }
    // the beam goes out as you crest the top, so the view to the disc is clear
    if(beamOn){ beamOn.t += dt; BEM.beamU.uA.value = smooth(0, 0.6, beamOn.t) * (1 - smooth(AT.top - 12, AT.top + 6, s)); BEM.rings.forEach((r, i) => { r.rotation.z += dt * (1 + i * 0.4); }); }
    else BEM.beamU.uA.value = s > AT.top - 12 && s < AT.land + 40 ? 0 : 0.25;
    // the pair on the road and on the manta
    const q = fr(s, Q3), qb = fr(s + pairD / 2, QB); bike.position.set(qb.x, qb.y, qb.z); orient(bike, qb); rider.x = q.x; rider.y = q.y; rider.z = q.z;
    bike.visible = !!B.who || !W.who; const mantaOn = !!W.who || !B.who;
    U.uBloomTime.value+=pdt;
    const qm = mantaStep(dt, t, s, pdt, mantaOn, bike.visible ? qb : null, S.view && S.view.row === 'fp' && !fpB);
    if(mantaOn)U.uMantaWind.value.copy(ride.g.position);
    else U.uMantaWind.value.set(0,-999,0);
    if(pdt&&bike.visible&&bs.rev&&B.v>.5)U.uBikeBloom.value.set(qb.x,qb.y,qb.z,U.uBloomTime.value);
    duoLat = lerp(duoLat, mantaOn ? (bike.visible ? DUO_OFF / 2 : DUO_OFF) : 0, Math.min(1, dt * 1.5));
    { const shown = (bike.visible ? 1 : 0) | (mantaOn ? 2 : 0), was = duoShown; duoShown = shown;
      if(was && (was | shown) === 3 && was !== shown && (shown !== 3 ? was !== 3 : !!(B.who && W.who))){ kit.flash(0.35); sfx.play('pw-whoosh'); kit.banner(shown === 3 ? 'Two riders!' : 'Swap!', shown === 3 ? 'Bike on the road · the rower rides the manta' : shown === 2 ? 'You’re on the manta now' : 'You’re on the bike now', 'gold'); } }
    { const P = placeAt(s + pairD / 2); if(bike.visible && P.ground && !inAir(s)){ blobB.visible = true; blobB.position.set(qb.x, qb.y + 0.05, qb.z); blobB.rotation.set(-Math.PI / 2, 0, -Math.atan2(-qb.fx, -qb.fz)); } else blobB.visible = false; }
    // the places: show the ones near you, blend their colours, close the curtain at the borders
    const i = secOf(s); let P = ORDER[i], nx = ORDER[(i + 1) % ORDER.length], pv = ORDER[(i + ORDER.length - 1) % ORDER.length];
    if(i === 3 && BR.on) P = LAG; if(i === 2 && (BR.inWin ? BR.on : BR.pick)) nx = LAG; if(i === 4 && BR.on) pv = LAG;
    ORDER.forEach((pl, j) => { const a = track.ahead(s, pl.sec.from), b = track.ahead(pl.sec.to, s); const near = j === i || (a < 140) || (b < 70 && b >= 0); pl.g.visible = near; });
    { const lag = BR.inWin ? BR.on : BR.pick && track.ahead(s, BR.from) < 140; if(lag) JUN.g.visible = false; LAG.g.visible = lag; }
    const toNext = P.sec.to - s, fromStart = s - P.sec.from;
    let A = P, Bp = P, k = 0; if(toNext < 22){ Bp = nx; k = smooth(22, -22, toNext); } else if(fromStart < 22){ A = pv; k = smooth(-22, 22, fromStart); }
    const pr = applyPalette(T, U, A.pal, Bp.pal, k, tmpC);
    const showSil = k < 0.5 ? A : Bp; ALLP.forEach(pl => { pl.sil.visible = pl === showSil; });
    const near = Math.min(Math.abs(toNext), Math.abs(fromStart)), cur = toNext < fromStart ? CURTAIN[nx.key] : CURTAIN[P.key];
    U.uCurtain.value = (cur ?? 0) * Math.exp(-Math.pow(near / 15, 2)) * 0.9;
    // where the sun and the light come from: each place's own, blended
    U.uSunDir.value.copy(A.sun).lerp(Bp.sun, k).normalize(); U.uLitDir.value.copy(A.lit).lerp(Bp.lit, k).normalize(); U.uDiscK.value = pr.disc;
    // the great disc: high over the lap, and up ahead when the beam takes you to it
    { const bq = fr(AT.top, Q1), bd = V(bq.fx, 0, bq.fz).normalize(); U.uDiscDir.value.copy(bd).multiplyScalar(0.55).add(V(0, 0.62, 0)).normalize(); U.uDiscSize.value = 0.11 + 0.22 * smooth(AT.crater, AT.top, s) * (1 - smooth(AT.top + 40, AT.land, s)) + 0.05 * U.uDiscBurst.value; }
    if(P.key !== curKey){ curKey = P.key; }
    hemi.color.copy(U.uSky1.value).lerp(skyCol.set(0xffffff), 0.4); hemi.groundColor.copy(U.uShade.value); keyL.color.copy(U.uLit.value); rimL.color.copy(U.uRim.value);
    keyL.position.set(q.x, q.y, q.z).addScaledVector(U.uLitDir.value, 60); keyL.target.position.set(q.x, q.y, q.z);
    rimL.position.set(q.x - U.uLitDir.value.x * 60, q.y + 20, q.z - U.uLitDir.value.z * 60); rimL.target.position.set(q.x, q.y, q.z);
    blobM.color.copy(U.uShade.value);
    const mantaS=s-pairD/2;
    for(const bank of paintedGrounds) bank.ground.material.uniforms.uRayShadow.value.set(
      ride.g.visible && !inAir(mantaS) && !onBranch(mantaS) ? track.wrap(mantaS) : -100,DUO_OFF);
    U.uFlash.value = Math.max(0, U.uFlash.value - dt * 0.5);
    ALLP.forEach(pl => { if(pl.g.visible) pl.upd.forEach(f => { try{ f(pdt, t, s, v); }catch(e){ log('Place error (' + pl.key + '): ' + e.message); } }); });
    // something new now and then, anywhere: a drifting jelly-light, a shooting star
    if(rnd() < dt / 10 && U.uStars.value > 0.4){ const a = at3(s + rr(80, 300), rr(-300, 300), rr(80, 200), {}), d = V(rr(-1, 1), -rr(0.2, 0.6), rr(-1, 1)).normalize(); let u = 0; act(dd => { u += dd; for(let kk = 0; kk < 4; kk++) dots.add(a.x + d.x * u * 120, a.y + d.y * u * 120, a.z + d.z * u * 120, 0, 0, 0, 0.7, 1.4, 0.3, 1); return u < 1.1; }); }
    sfx.heartbeat(heartLevel, performance.now()); sfx.wind(inBeam ? 12 : v * 0.8);
    pools.forEach(p => p.step(pdt));
    U.uT.value = t; U.uCam.value.copy(cam.position);
    camStep(dt, s, v, q, qb, qm);
    U.uCam.value.copy(cam.position); look.sky.position.copy(cam.position);
    roadU.uRider.value = s;
    // draw
    const w = R.domElement.clientWidth, h = R.domElement.clientHeight;
    if(R.domElement.width !== Math.round(w * R.getPixelRatio()) || R.domElement.height !== Math.round(h * R.getPixelRatio())) R.setSize(w, h, false);
    cam.aspect = w / h; cam.updateProjectionMatrix();
    const scale = R.domElement.height / (2 * Math.tan(cam.fov * Math.PI / 360)); pools.forEach(p => { p.mat.uniforms.uScale.value = scale; });
    U.uGrain.value = kit.quality >= 2 ? 1 : 0.5;
    kit.weather?.(scene,cam,laps.st,dt,bike.visible?bike.position:ride.g.position,v,{at:at3,palette:U,frost:onBranch(s),partner:mantaOn&&bike.visible?ride.g.position:null,link:1-smooth(3,11,Math.abs(pairD)),low:kit.quality===0,length:L,edge:S.circ?.sec?.left});
    R.toneMappingExposure = 1.0; R.setScissorTest(false); R.setViewport(0, 0, w, h); R.setClearColor(skyCol.copy(U.uFog.value)); R.clear(); R.render(scene, cam); R.setScissorTest(true);
    try{ kit.CHAT.tick(dt); kit.CHAT.mark({kind: fpNow ? 'fp' : 'chase', lane: fpNow ? (S.view.bike === 'fp' ? 'bike' : 'row') : 'bike'}, cam, 0, 0, w, h, h); kit.CHAT.place(); }catch(e){}
    map.draw(s, t, {under: drawBranch, at: x => onBranch(x) ? brFlat(x, 0, QM) : null, over: (c, X, sz) => { if(!(S.bike.who && S.row.who)) return; const m = fr(s - pairD / 2, Q1), p = X(m.x + m.rx * DUO_OFF, m.z + m.rz * DUO_OFF); c.fillStyle = '#56d2e2'; c.strokeStyle = '#0b1220'; c.lineWidth = sz * 0.01; c.beginPath(); c.arc(p[0], p[1], sz * 0.022, 0, TAU); c.fill(); c.stroke(); }});
    prevS = s;
  }
  planLap(1);
  // for tests: jump to s on a lap (the moments on the way still happen if the jump is under 600 m)
  const go = (s, lap) => { if(lap && lap !== laps.st.lap){ laps.st.lap = lap; planLap(lap); prevS = laps.st.s; }
    let from = prevS; const total = track.ahead(from, s); if(total < 600) for(let d = 0; d < total; d += 50){ const to = track.wrap(from + Math.min(50, total - d)); passCues(from, to); from = to; }
    laps.st.s = s; prevS = s; camInit = false; cineDir.reset(); return 'at ' + s + ' lap ' + laps.st.lap; };
  log('Built: ' + ORDER.length + ' places');
  return {enter, leave, frame, scene, track, laps, api: {go, planLap, chooseFork, branch: BR, LAG, get vers(){ return vers; }, cam, places, ORDER, U, look, life, GR, ride, fr, at3, spots, actors, get shot(){ return cineDir.shot; }, get pair(){ return pairD; }, set pair(d){ pairD = clamp(d, -DMAX, DMAX); }, get beamLit(){ return beamLit; }, set beamLit(n){ beamLit = n; }, get chase(){ return chase; }}};
}
