/* Prism Run: one rider on a road of light through space, a figure of eight about 3.1 km round, about eight minutes a lap.
   The lap: the Dock by a ring station, a skim past the sun, Comet Alley and a crystal asteroid, the Aurora Climb up to the bridge,
   a corkscrew through a ringed planet's rings, the Nebula Garden of jellyfish, Whale Deep on a glass road with the living Earth ahead, the Meteor Storm,
   the Slingshot round a black hole, and the Warp Gate that fires you back to the start. Laps 1-3 build up each set piece; from lap 4
   each part picks a version of its own. Built from the cardio page's own pieces (the kit) and the shared circuit code.
   Every third lap the black hole is open: fork right in the Slingshot, fall through, and ride the start of the next lap in another universe (other-side.js).
   Prism Duo (its own tab, mode 'prismduo') is this same course for two: the cyclist rides the road and the rower flies the Prism Skiff beside it.
   You move along together at the pace of the two of you; the harder worker pulls ahead, up to DMAX metres, and then a tow beam brings the other along. */
import {clamp, lerp, smooth, monotone, makeTrack, particles, makeLaps, miniMap, fmt, director, lensPull} from './circuit.js';
import {makeDive,planets} from './planet-dive.js';
import {makeEntryHeat} from './planet-entry.js';
import {makeEarth} from './living-earth.js';
import {makeStarWhales} from './star-whale.js';
import {makeMoon} from './moon.js';
import {makeStation} from './space-station.js';
import {makeGasGiant, makeIceWorld} from './prism-planets.js';
import {makeDrifters} from './space-drifters.js';
import {makeEater} from './world-eater.js';
import {prismChimes} from './prism-chimes.js';
import {makeOtherSide} from './other-side.js';

export default function prismRun(kit){
  const {T, R, S, CARDIO, sfx} = kit;
  const TAU = Math.PI * 2, $ = id => document.getElementById(id);
  const rnd = (() => { let s = 41; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
  const rr = (a, b) => a + rnd() * (b - a), pick = a => a[Math.floor(rnd() * a.length)];
  const log = m => CARDIO.log('Prism Run: ' + m);
  const V = (x, y, z) => new T.Vector3(x, y, z);

  /* ---------- the lap ---------- */
  // a figure of eight: the small loop goes round the sun, the big one round the ringed planet and the black hole; the road crosses itself on a bridge
  const PTS = [[150, -92], [80, -56], [0, 0], [-115, 78], [-232, 52], [-268, -48], [-196, -122], [-96, -86], [0, 0], [84, 96], [170, 160], [280, 190], [400, 185], [490, 130], [530, 40], [505, -50], [440, -110], [350, -140], [250, -130]];
  const LAP = 3130, HALF = 4.2;
  const SECTORS = [
    {name: 'Dock', from: 0, effort: 'Easy'},
    {name: 'Solar Skim', from: 220, effort: 'Push', say: 'Push: skim the sun'},
    {name: 'Comet Alley', from: 640, effort: 'Steady'},
    {name: 'Aurora Climb', from: 1060, effort: 'Steady'},
    {name: 'Ring Dive', from: 1400, effort: 'Steady'},
    {name: 'Nebula Garden', from: 1690, effort: 'Easy'},
    {name: 'Whale Deep', from: 1935, effort: 'Easy', say: 'Easy: look around'},
    {name: 'Meteor Storm', from: 2230, effort: 'Push'},
    {name: 'Slingshot', from: 2605, effort: 'Sprint', say: 'Sprint: break free'},
    {name: 'Warp Gate', from: 2900, effort: 'Steady', say: 'Hold steady: light the gate'}
  ];
  // the road runs through the spectrum once a lap: red at the start line, violet at the end
  const HUE = s => 0.76 * s / LAP;
  SECTORS.forEach((q, i) => { const e = i + 1 < SECTORS.length ? SECTORS[i + 1].from : LAP; q.color = '#' + new T.Color().setHSL(HUE((q.from + e) / 2), 0.95, 0.6).getHexString(); });
  const AT = {flare: 470, flare2: 548, crystal0: 848, crystal1: 908, bridge: 1360, cork0: 1478, cork1: 1612, glass0: 1945, glass1: 2225, gate: 3000, warp: 3004};
  const HEIGHT = monotone([[0, 0], [220, 0], [268, -2], [640, -6], [900, 12], [1060, 22], [1340, 44], [1400, 44], [1690, 6], [1935, 0], [2230, -10], [2605, -4], [2750, -14], [2900, -4], [3130, 0]]);
  const track = makeTrack(T, {pts: PTS, lap: LAP, height: HEIGHT, half: () => HALF});
  const {L, N} = track;

  // the road's own frame every metre: where it is, forward, up (banked into the bends, and all the way round in the corkscrew), right
  const CORK_R = 9, cork = s => TAU * smooth(AT.cork0, AT.cork1, s);
  const PX = new Float32Array(N + 1), PY = new Float32Array(N + 1), PZ = new Float32Array(N + 1), FX = new Float32Array(N + 1), FY = new Float32Array(N + 1), FZ = new Float32Array(N + 1);
  const UX = new Float32Array(N + 1), UY = new Float32Array(N + 1), UZ = new Float32Array(N + 1), RX = new Float32Array(N + 1), RY = new Float32Array(N + 1), RZ = new Float32Array(N + 1);
  {
    const n = N, ix = i => ((i % n) + n) % n, f0 = new Float32Array(n * 3), u0 = new Float32Array(n * 3), r0 = new Float32Array(n * 3);
    const nrm = (a, o) => { const l = Math.hypot(a[o], a[o + 1], a[o + 2]) || 1; a[o] /= l; a[o + 1] /= l; a[o + 2] /= l; };
    const crs = (f, u, r, o) => { r[o] = f[o + 1] * u[o + 2] - f[o + 2] * u[o + 1]; r[o + 1] = f[o + 2] * u[o] - f[o] * u[o + 2]; r[o + 2] = f[o] * u[o + 1] - f[o + 1] * u[o]; };
    for(let i = 0; i < n; i++){ const a = ix(i - 2), b = ix(i + 2), o = i * 3;
      f0[o] = track.X[b] - track.X[a]; f0[o + 1] = track.Y[b] - track.Y[a]; f0[o + 2] = track.Z[b] - track.Z[a]; nrm(f0, o);
      const fy = f0[o + 1]; u0[o] = -f0[o] * fy; u0[o + 1] = 1 - fy * fy; u0[o + 2] = -f0[o + 2] * fy; nrm(u0, o); crs(f0, u0, r0, o); }
    // banking: lean into the bend, more for a tighter one
    const kap = new Float32Array(n), bank = new Float32Array(n);
    for(let i = 0; i < n; i++){ const a = ix(i - 8) * 3, b = ix(i + 8) * 3, o = i * 3; kap[i] = ((f0[b] - f0[a]) * r0[o] + (f0[b + 2] - f0[a + 2]) * r0[o + 2]) / 16; }
    for(let i = 0; i < n; i++){ let sm = 0; for(let k = -24; k <= 24; k++) sm += kap[ix(i + k)]; bank[i] = clamp(sm / 49 * 24, -0.5, 0.5); }
    // the corkscrew: the road winds once round a line through the air, with you on the inside
    for(let i = 0; i <= N; i++){ const j = i % n, o = j * 3, th = cork(i * L / N), sn = Math.sin(th) * CORK_R, cs = (1 - Math.cos(th)) * CORK_R;
      PX[i] = track.X[i] + r0[o] * sn + u0[o] * cs; PY[i] = track.Y[i] + r0[o + 1] * sn + u0[o + 1] * cs; PZ[i] = track.Z[i] + r0[o + 2] * sn + u0[o + 2] * cs; }
    for(let i = 0; i <= N; i++){ const j = i % n, o = j * 3, a = ix(j - 2), b = ix(j + 2);
      let fx = PX[b] - PX[a], fy = PY[b] - PY[a], fz = PZ[b] - PZ[a]; const fl = Math.hypot(fx, fy, fz) || 1; fx /= fl; fy /= fl; fz /= fl;
      const phi = bank[j] - cork(i * L / N), c = Math.cos(phi), s = Math.sin(phi);
      let ux = u0[o] * c + r0[o] * s, uy = u0[o + 1] * c + r0[o + 1] * s, uz = u0[o + 2] * c + r0[o + 2] * s; const d = ux * fx + uy * fy + uz * fz; ux -= fx * d; uy -= fy * d; uz -= fz * d;
      const ul = Math.hypot(ux, uy, uz) || 1; ux /= ul; uy /= ul; uz /= ul;
      FX[i] = fx; FY[i] = fy; FZ[i] = fz; UX[i] = ux; UY[i] = uy; UZ[i] = uz; RX[i] = fy * uz - fz * uy; RY[i] = fz * ux - fx * uz; RZ[i] = fx * uy - fy * ux; }
  }
  // where s is, as a frame: position (x, y, z), forward (fx..), up (ux..), right (rx..)
  let early, dive, hole;
  const along = (s,d) => {
    const path=s<1000 ? early : dive;
    return path.active && s>=path.start-90 && s<=path.end+90 ? path.along(s,d) : s+d;
  };
  function fr(s, o){
    if(hole?.covers(s)) return hole.frame(s, o);
    if(early?.active && s >= early.start && s <= early.end) return early.frame(s, o);
    if(dive?.active && s >= dive.start && s <= dive.end) return dive.frame(s, o);
    return orbitalFrame(s, o);
  }
  function orbitalFrame(s, o){
    o = o || {}; const w = track.wrap(s), f = w * N / L, i = Math.min(N - 1, Math.floor(f)), u = f - i;
    o.x = lerp(PX[i], PX[i + 1], u); o.y = lerp(PY[i], PY[i + 1], u); o.z = lerp(PZ[i], PZ[i + 1], u);
    let fx = lerp(FX[i], FX[i + 1], u), fy = lerp(FY[i], FY[i + 1], u), fz = lerp(FZ[i], FZ[i + 1], u), l = Math.hypot(fx, fy, fz) || 1; o.fx = fx / l; o.fy = fy / l; o.fz = fz / l;
    let ux = lerp(UX[i], UX[i + 1], u), uy = lerp(UY[i], UY[i + 1], u), uz = lerp(UZ[i], UZ[i + 1], u); l = Math.hypot(ux, uy, uz) || 1; o.ux = ux / l; o.uy = uy / l; o.uz = uz / l;
    o.rx = o.fy * o.uz - o.fz * o.uy; o.ry = o.fz * o.ux - o.fx * o.uz; o.rz = o.fx * o.uy - o.fy * o.ux; o.s = w; return o;
  }
  // a point off the road: off metres to the right, up metres above it (in the road's own frame)
  const at3 = (s, off, up, o) => { o = fr(s, o); o.x += o.rx * off + o.ux * up; o.y += o.ry * off + o.uy * up; o.z += o.rz * off + o.uz * up; return o; };
  const atHome = (s, off, up, o) => { if(!hole?.far) return at3(s, off, up, o); o = orbitalFrame(s, o); o.x += o.rx * off + o.ux * up; o.y += o.ry * off + o.uy * up; o.z += o.rz * off + o.uz * up; return o; };   // the main road, even when you are on the other side of the black hole (the lap's shared scenery stays in the home universe)
  const M4 = new T.Matrix4(), B1 = V(0, 0, 0), B2 = V(0, 0, 0), B3 = V(0, 0, 0);
  // stand an object on the road: its -z faces forward, +y the road's up
  function orient(obj, o){ M4.makeBasis(B1.set(o.rx, o.ry, o.rz), B2.set(o.ux, o.uy, o.uz), B3.set(-o.fx, -o.fy, -o.fz)); obj.quaternion.setFromRotationMatrix(M4); }
  function putOn(obj, s, off, up){ const o = at3(s, off || 0, up || 0, Q0); obj.position.set(o.x, o.y, o.z); orient(obj, o); return o; }
  const Q0 = {}, Q1 = {}, Q2 = {}, Q3 = {};
  const vec = o => V(o.x, o.y, o.z);

  /* ---------- shared looks ---------- */
  const NOISE = `
    float hash(vec3 p){ p = fract(p * 0.3183099 + vec3(0.71, 0.113, 0.419)); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
    float noise(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
      return mix(mix(mix(hash(i), hash(i + vec3(1.0, 0.0, 0.0)), f.x), mix(hash(i + vec3(0.0, 1.0, 0.0)), hash(i + vec3(1.0, 1.0, 0.0)), f.x), f.y),
                 mix(mix(hash(i + vec3(0.0, 0.0, 1.0)), hash(i + vec3(1.0, 0.0, 1.0)), f.x), mix(hash(i + vec3(0.0, 1.0, 1.0)), hash(i + vec3(1.0, 1.0, 1.0)), f.x), f.y), f.z); }
    float fbm(vec3 p){ float a = 0.5, s = 0.0; for(int k = 0; k < 4; k++){ s += a * noise(p); p = p * 2.03 + vec3(11.7, 3.1, 7.3); a *= 0.5; } return s; }
    vec3 hue(float h){ return clamp(abs(mod(h * 6.0 + vec3(0.0, 4.0, 2.0), 6.0) - 3.0) - 1.0, 0.0, 1.0); }
  `;
  const END = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}';
  const VS_UV = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
  const glowMat = o => new T.ShaderMaterial(Object.assign({transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide}, o));
  const glowTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.18, 'rgba(255,255,255,0.6)'); gr.addColorStop(0.45, 'rgba(255,255,255,0.16)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t; })();
  const glow = (col, size, op) => { const s = new T.Sprite(new T.SpriteMaterial({map: glowTex, color: col, transparent: true, opacity: op ?? 1, blending: T.AdditiveBlending, depthWrite: false})); s.scale.setScalar(size); return s; };
  const basic = (c, o) => new T.MeshBasicMaterial(Object.assign({color: c}, o || {}));
  const std = (c, o) => new T.MeshStandardMaterial(Object.assign({color: c, roughness: 0.6}, o || {}));
  const mesh = (g, m, parent, x, y, z, sx, sy, sz) => { const k = new T.Mesh(g, m); k.position.set(x || 0, y || 0, z || 0); if(sx != null) k.scale.set(sx, sy ?? sx, sz ?? sx); if(parent) parent.add(k); return k; };
  const SPH = new T.SphereGeometry(1, 20, 14), SPH_LO = new T.SphereGeometry(1, 10, 8), BOX = new T.BoxGeometry(1, 1, 1), CYL = new T.CylinderGeometry(1, 1, 1, 12);

  /* ---------- the scene, the sky and the light ---------- */
  const scene = new T.Scene();
  // the sky is painted once into a cube: deep blue, coloured gas clouds and stars, bright enough for a projector in a room that is not dark
  const skyMat = new T.ShaderMaterial({side: T.BackSide, depthWrite: false,
    vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: NOISE + `
      varying vec3 vD;
      float star(vec3 d, float sc, float th){ vec3 p = d * sc, i = floor(p); float h = hash(i); if(h < th) return 0.0;
        vec3 c = i + 0.5 + (vec3(hash(i + 3.1), hash(i + 7.7), hash(i + 1.9)) - 0.5) * 0.5; return smoothstep(0.42, 0.0, length(p - c)) * (0.4 + 0.6 * (h - th) / (1.0 - th)); }
      void main(){
        vec3 d = normalize(vD);
        vec3 col = mix(vec3(0.05, 0.025, 0.08), vec3(0.03, 0.035, 0.11), d.y * 0.5 + 0.5);
        float band = exp(-pow(dot(d, normalize(vec3(0.35, 0.75, 0.55))), 2.0) * 10.0);   // the galaxy's band
        float n1 = fbm(d * 2.1 + 1.3), n2 = fbm(d * 3.4 + 7.0), n3 = fbm(d * 1.4 + 3.0);
        col += vec3(0.55, 0.08, 0.42) * smoothstep(0.42, 0.8, n1) * 0.55;
        col += vec3(0.04, 0.32, 0.46) * smoothstep(0.46, 0.85, n2) * 0.5;
        col += vec3(0.6, 0.24, 0.05) * pow(smoothstep(0.5, 0.9, n3), 2.0) * 0.45;
        col += vec3(0.16, 0.12, 0.22) * band * (0.5 + n2);
        float st = star(d, 190.0, 0.985 - band * 0.02) + star(d, 95.0, 0.994) * 1.6 + star(d, 320.0, 0.99 - band * 0.04) * 0.6;
        col += vec3(0.95, 0.92, 1.0) * st * 1.4;
        gl_FragColor = vec4(col, 1.0);
      }`});
  const cubeRT = new T.WebGLCubeRenderTarget(1024, {generateMipmaps: false});
  { const sk = new T.Scene(); sk.add(new T.Mesh(new T.SphereGeometry(50, 48, 24), skyMat)); const cc = new T.CubeCamera(1, 200, cubeRT);
    const sc = R.getScissorTest(), ac = R.autoClear; R.setScissorTest(false); R.autoClear = true; cc.update(R, sk); R.autoClear = ac; R.setScissorTest(sc); }
  scene.background = cubeRT.texture;
  const hemi = new T.HemisphereLight(0xc8d4ff, 0x4a2a60, 1.1); scene.add(hemi);
  const sunL = new T.DirectionalLight(0xffe2b0, 2.4); scene.add(sunL, sunL.target);
  const fillL = new T.PointLight(0xffffff, 0, 40, 1.6); scene.add(fillL);   // a coloured light that follows you through the crystal cave and the gate

  /* ---------- the road of light ---------- */
  const roadU = {uT: {value: 0}, uL: {value: L}, uRider: {value: 0}, uPulseS: {value: -999}, uPulseT: {value: -99}, uSpeed: {value: 0}, uCycle: {value: 0}, uGlass: {value: new T.Vector2(AT.glass0, AT.glass1)}};
  roadU.uFork = {value:0};
  const road = (() => {
    const pos = new Float32Array((N + 1) * 6), aS = new Float32Array((N + 1) * 2), aU = new Float32Array((N + 1) * 2), idx = [];
    for(let i = 0; i <= N; i++){ for(let k = 0; k < 2; k++){ const sg = k ? 1 : -1, j = i * 2 + k; pos[j * 3] = PX[i] + RX[i] * sg * HALF; pos[j * 3 + 1] = PY[i] + RY[i] * sg * HALF; pos[j * 3 + 2] = PZ[i] + RZ[i] * sg * HALF; aS[j] = i * L / N; aU[j] = sg; }
      if(i < N){ const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('aS', new T.BufferAttribute(aS, 1)); g.setAttribute('aU', new T.BufferAttribute(aU, 1)); g.setIndex(idx); g.computeBoundingSphere();
    const m = new T.Mesh(g, new T.ShaderMaterial({transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: roadU,
      vertexShader: `attribute float aS,aU; varying float vS,vU,vMark;
        #ifdef DIVE_LANE
          attribute float aMetres;
        #endif
        void main(){
          vS=aS; vU=aU; vMark=aS;
          #ifdef DIVE_LANE
            vMark=aMetres;
          #endif
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
      fragmentShader: NOISE + `
        uniform float uT, uL, uRider, uPulseS, uPulseT, uSpeed, uCycle, uFork; uniform vec2 uGlass; varying float vS,vU,vMark;
        void main(){
          float e = abs(vU);
          vec3 c = hue(0.76 * vS / uL + uCycle);
          float glass = smoothstep(uGlass.x, uGlass.x + 25.0, vS) * (1.0 - smoothstep(uGlass.y - 25.0, uGlass.y, vS));
          float edge = smoothstep(0.82, 0.96, e), rim = smoothstep(0.965, 1.0, e);
          float cv = fract((vMark + e * 2.4) / 7.0), chev = smoothstep(0.0, 0.05, cv) * (1.0 - smoothstep(0.1, 0.17, cv)) * (1.0 - smoothstep(0.5, 0.78, e));
          float age = uT - uPulseT, pd = vS - (uPulseS + 4.0 + age * 30.0), pulse = exp(-pd * pd * 0.08) * exp(-age * 1.6) * smoothstep(0.0, 0.12, age);   // a ring of light that runs ahead of the wheel
          float ds = mod(uRider - vS + uL, uL), trail = step(ds, 300.0) * exp(-ds / (1.0 + uSpeed * 1.1)) * (1.0 - smoothstep(0.08, 0.3, e)) * smoothstep(0.0, 1.5, ds);
          float lap = min(vS, uL - vS), chk = (1.0 - step(1.8, lap)) * step(0.5, mod(floor(vS * 1.7) + floor(vU * 4.0 + 4.0), 2.0));
          float a = mix(0.6, 0.12, glass) + edge * 0.6 + chev * mix(0.32, 0.14, glass) + pulse * 0.8 + trail * 0.35 + chk * 0.6;
          vec3 col = c * (0.38 + edge * 1.5 + chev * 0.7 + pulse * 1.7 + trail * 0.8) + vec3(rim * 0.8 + pulse * 0.3 + chk * 1.2);
          col = mix(col, col * vec3(0.55, 1.0, 1.2) + vec3(0.02, 0.07, 0.1), glass * (1.0 - edge));
          // Let the camera pass through the upper ribbon at the two junctions.
          float localS = vS<1000. ? vS+1488. : vS;
          float junction = min(abs(localS-1626.),abs(localS-1922.));
          float fade = step(1616.,localS)*step(localS,1932.)*(1.-smoothstep(10.,24.,junction))*(1.-smoothstep(8.,29.,abs(uRider-vS)));
          #ifdef DIVE_LANE
            // Let the globe show through the long stretch of road ahead.
            a*=1.-smoothstep(38.,240.,1./gl_FragCoord.w);
          #endif
          gl_FragColor = vec4(col, clamp(a, 0.0, 1.0)*(1.-uFork*fade));` + END}));
    m.renderOrder = 1; m.frustumCulled = false; scene.add(m); return m;
  })();
  // rainbow arches every 90 m, coloured like the road under them
  const ARCH = new T.TorusGeometry(HALF + 1.1, 0.14, 6, 28, Math.PI), archS = [];
  for(let s = 40; s < L - 40; s += 90) if(!(s > AT.glass0 - 20 && s < AT.glass1 + 20) && !(s > AT.gate - 110)) archS.push(s);
  const arches = new T.InstancedMesh(ARCH, basic(0xffffff, {toneMapped: false}), archS.length);
  { const m = new T.Object3D(), c = new T.Color(); archS.forEach((s, i) => { putOn(m, s, 0, 0); m.updateMatrix(); arches.setMatrixAt(i, m.matrix); arches.setColorAt(i, c.setHSL(HUE(s), 1, 0.62)); }); }
  scene.add(arches);
  const diveKit={T, scene, orbitalFrame, road, NOISE, END, glowTex};
  early = makeDive(diveKit,true);
  dive = makeDive(diveKit);

  /* ---------- particles ---------- */
  const glitter = particles(T, scene, {n: 1200, color: 0xd8f2ff, add: true, soft: 0.7});
  const fire = particles(T, scene, {n: 1400, color: 0xff9a3c, add: true, soft: 0.8});
  const ice = particles(T, scene, {n: 900, color: 0xdff6ff, add: true, soft: 0.6});
  const dust = particles(T, scene, {n: 700, color: 0xc0a890, add: true, soft: 0.8});
  const bloom = particles(T, scene, {n: 600, color: 0x9fffe0, add: true, soft: 0.7});
  const pink = particles(T, scene, {n: 400, color: 0xff6ad5, add: true, soft: 0.7}), gold = particles(T, scene, {n: 400, color: 0xffd54a, add: true, soft: 0.7}), cyan = particles(T, scene, {n: 400, color: 0x5fe8ff, add: true, soft: 0.7});
  const pools = [glitter, fire, ice, dust, bloom, pink, gold, cyan];
  const entryHeat=makeEntryHeat({T,scene,NOISE,END,pools});
  const per = (rate, dt) => { const x = rate * dt; return Math.floor(x) + (rnd() < x % 1 ? 1 : 0); };
  // big still clouds of glowing gas, each its own colour
  const cloudMat = new T.ShaderMaterial({transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: {uScale: {value: 600}, uA: {value: 1}},
    vertexShader: 'attribute float aSize; attribute vec4 aCol; varying vec4 vC; uniform float uScale; void main(){ vC = aCol; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = aSize * uScale / max(1.0, -mv.z); }',
    fragmentShader: 'uniform float uA; varying vec4 vC; void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; float a = (1.0 - smoothstep(0.0, 1.0, d)); a *= a * vC.a * uA; if(a < 0.003) discard; gl_FragColor = vec4(vC.rgb * a, a); }'});
  function cloudPts(list){ const n = list.length, p = new Float32Array(n * 3), sz = new Float32Array(n), cl = new Float32Array(n * 4);
    list.forEach((q, i) => { p.set([q[0], q[1], q[2]], i * 3); sz[i] = q[3]; cl.set([q[4], q[5], q[6], q[7]], i * 4); });
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('aSize', new T.BufferAttribute(sz, 1)); g.setAttribute('aCol', new T.BufferAttribute(cl, 4));
    const m = new T.Points(g, cloudMat); m.frustumCulled = false; m.renderOrder = 0; scene.add(m); return m; }

  /* ---------- landmarks ---------- */
  // the sun, in the middle of the small loop
  const SUN = V(-232, -10, -22), SUN_R = 82;
  const sunU = {uT: {value: 0}};
  const sun = mesh(new T.SphereGeometry(SUN_R, 64, 40), new T.ShaderMaterial({uniforms: sunU,
    vertexShader: 'varying vec3 vN; varying vec3 vP; varying vec3 vV; void main(){ vN = normalize(normalMatrix * normal); vP = position; vec4 mv = modelViewMatrix * vec4(position, 1.0); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }',
    fragmentShader: NOISE + `uniform float uT; varying vec3 vN; varying vec3 vP; varying vec3 vV;
      void main(){ float n = fbm(vP * 0.05 + vec3(0.0, uT * 0.04, uT * 0.02)), g = fbm(vP * 0.22 - vec3(uT * 0.12)); float mu = max(dot(vN, vV), 0.0);
        vec3 col = mix(vec3(0.9, 0.18, 0.02), vec3(1.0, 0.7, 0.25), smoothstep(0.3, 0.8, n)) * (0.55 + 0.7 * g); col *= (0.35 + 0.75 * pow(mu, 0.6)) * 1.35;
        gl_FragColor = vec4(col, 1.0);` + END}), scene, SUN.x, SUN.y, SUN.z);
  const sunGlow = glow(0xff7a20, SUN_R * 3.6, 0.5); sunGlow.position.copy(SUN); scene.add(sunGlow);
  const sunGlow2 = glow(0xffa050, SUN_R * 2.5, 0.4); sunGlow2.position.copy(SUN); scene.add(sunGlow2);
  // fire: a shader for flares, loops and the wave of fire; uGrow shows it from one end
  const fireMat = (grow) => glowMat({uniforms: {uT: {value: 0}, uGrow: {value: grow ?? 1}, uA: {value: 1}}, vertexShader: VS_UV,
    fragmentShader: NOISE + `uniform float uT, uGrow, uA; varying vec2 vUv;
      void main(){ float n = fbm(vec3(vUv.x * 14.0 - uT * 1.6, vUv.y * 5.0, uT * 0.4)); float show = 1.0 - smoothstep(uGrow - 0.06, uGrow, vUv.x);
        vec3 col = mix(vec3(1.0, 0.22, 0.02), vec3(1.0, 0.75, 0.3), n * n) * (0.55 + n * 0.8); float a = show * uA * (0.3 + n * 0.7);
        gl_FragColor = vec4(col, a);` + END});
  // small loops of fire on the sun's edge, on the side facing the road
  const sunLoops = []; { const toward = fr(AT.flare, {}), dir = V(toward.x - SUN.x, 0, toward.z - SUN.z).normalize();
    for(let k = 0; k < 6; k++){ const a = (k - 2.5) * 0.32, d = dir.clone().applyAxisAngle(V(0, 1, 0), a), up = V(0, 1, 0), r = rr(12, 22);
      const base = SUN.clone().addScaledVector(d, SUN_R * 0.97).addScaledVector(up, rr(-30, 40)), side = new T.Vector3().crossVectors(d, up).normalize();
      const pts = []; for(let j = 0; j <= 12; j++){ const u = j / 12 * Math.PI; pts.push(base.clone().addScaledVector(side, Math.cos(u) * r).addScaledVector(d, Math.sin(u) * r * 1.4)); }
      const m = mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 40, 1.6, 8), fireMat(1), scene); m.visible = false; sunLoops.push({m, ph: rr(0, TAU), sp: rr(0.3, 0.6)}); } }
  // a flare: rises from the sun, arches over the road at s and lands beyond it
  function flareArch(s){ const q = fr(s, {}), Pq = vec(q), out = V(q.x - SUN.x, 0, q.z - SUN.z).normalize(), S0 = SUN.clone().addScaledVector(out, SUN_R * 0.95);
    const pts = [S0, S0.clone().lerp(Pq, 0.4).add(V(0, 40, 0)), Pq.clone().add(V(0, 34, 0)), Pq.clone().addScaledVector(out, 45).add(V(0, 18, 0)), Pq.clone().addScaledVector(out, 80).add(V(0, -26, 0))];
    const m = mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 120, 6, 12), fireMat(0), scene); m.visible = false; m.renderOrder = 3; return m; }
  const flares = [flareArch(AT.flare), flareArch(AT.flare2)];
  // the wave of fire that chases you on lap 3
  const fireWall = mesh(new T.PlaneGeometry(26, 20), fireMat(1), scene); fireWall.visible = false; fireWall.renderOrder = 3;

  // the ring station by the Dock, and the hoop of the start line
  const station = new T.Group(); scene.add(station);
  { const st = fr(40, {}); station.position.set(st.x + st.rx * -95, st.y + 34, st.z + st.rz * -95); station.lookAt(st.x, st.y + 10, st.z);
    const hull = std(0xc8d0e0, {metalness: 0.6, roughness: 0.35}), dark = std(0x3a4258, {metalness: 0.5, roughness: 0.5});
    const ring = new T.Group(); station.add(ring); station.userData.ring = ring;
    mesh(new T.TorusGeometry(40, 4.2, 12, 64), hull, ring); mesh(new T.TorusGeometry(40, 4.5, 4, 64), basic(0x7fe8ff, {transparent: true, opacity: 0.0}), ring);
    for(let k = 0; k < 6; k++){ const a = k / 6 * TAU, sp = mesh(CYL, dark, ring, Math.cos(a) * 20, Math.sin(a) * 20, 0, 1.1, 40, 1.1); sp.rotation.z = a + Math.PI / 2; }
    mesh(SPH, hull, ring, 0, 0, 0, 9, 9, 12); mesh(CYL, dark, station, 0, 0, 20, 3, 34, 3).rotation.x = Math.PI / 2;
    for(let k = 0; k < 24; k++){ const a = k / 24 * TAU; mesh(SPH_LO, basic(k % 2 ? 0xffd54a : 0x7fe8ff), ring, Math.cos(a) * 40, Math.sin(a) * 40, 4.4, 0.8); }
    for(let k = 0; k < 4; k++){ const a = k / 4 * TAU + 0.4, p = mesh(BOX, std(0x2a4a9a, {metalness: 0.4, roughness: 0.3, emissive: 0x0a1840}), station, Math.cos(a) * 14, Math.sin(a) * 14, 26, 18, 0.5, 7); p.rotation.z = a; } }
  const hoop = new T.Group(); { putOn(hoop, 0, 0, 0); mesh(new T.TorusGeometry(HALF + 2.4, 0.35, 10, 48, Math.PI), basic(0xffffff, {toneMapped: false}), hoop); const g2 = glow(0xfff0c0, 30, 0.35); g2.position.set(0, HALF, 0); hoop.add(g2); scene.add(hoop); }
  // your lap time written in light above the road after the start line
  const signC = document.createElement('canvas'); signC.width = 1024; signC.height = 256; const signTex = new T.CanvasTexture(signC); signTex.colorSpace = T.SRGBColorSpace;
  const sign = mesh(new T.PlaneGeometry(22, 5.5), basic(0xffffff, {map: signTex, transparent: true, depthWrite: false, toneMapped: false, side: T.DoubleSide}), scene); putOn(sign, 70, 0, 7.5); sign.renderOrder = 4;
  function drawSign(big, small, col){ const g = signC.getContext('2d'); g.clearRect(0, 0, 1024, 256); g.textAlign = 'center'; g.shadowColor = col || '#7fe8ff'; g.shadowBlur = 28; g.fillStyle = '#fff';
    g.font = '900 128px "Barlow Condensed", Arial Narrow, sans-serif'; g.fillText(big, 512, 132); g.font = '700 64px "Barlow Condensed", Arial Narrow, sans-serif'; g.fillStyle = col || '#bff4ff'; g.fillText(small || '', 512, 222); signTex.needsUpdate = true; }
  drawSign('PRISM RUN', 'Lap 1');

  // rocks: Comet Alley's tumbling field, and more out in the Meteor Storm
  const ROCK = (() => { const g = new T.IcosahedronGeometry(1, 1), p = g.attributes.position, v = V(0, 0, 0);
    for(let i = 0; i < p.count; i++){ v.fromBufferAttribute(p, i); const n = Math.sin(v.x * 3.1 + 1) * Math.sin(v.y * 2.7 + 2) * Math.sin(v.z * 3.3 + 0.5); v.multiplyScalar(1 + n * 0.3 + Math.sin(v.x * 7 + v.z * 5) * 0.05); p.setXYZ(i, v.x, v.y * 0.82, v.z); }
    g.computeVertexNormals(); return g; })();
  const rockMat = std(0x8a7f92, {roughness: 0.9, flatShading: true});
  const rocks = []; { const add = (s0, s1, n, near, far, sz) => { for(let k = 0; k < n; k++){ const s = rr(s0, s1), sd = rnd() < 0.5 ? -1 : 1, q = at3(s, sd * rr(near, far), rr(-30, 40), {}); rocks.push({x: q.x, y: q.y, z: q.z, sc: rr(sz[0], sz[1]) * (rnd() < 0.08 ? 3 : 1), ax: V(rr(-1, 1), rr(-1, 1), rr(-1, 1)).normalize(), a: rr(0, TAU), w: rr(-0.4, 0.4)}); } };
    add(640, 1060, 130, 14, 140, [1, 4.5]); add(2230, 2605, 70, 20, 160, [1.5, 6]); add(220, 640, 20, 40, 120, [2, 5]); }
  const rockIM = new T.InstancedMesh(ROCK, rockMat, rocks.length); scene.add(rockIM); rockIM.frustumCulled = false;
  const RQ = new T.Quaternion(), RO = new T.Object3D();
  function rocksStep(dt){ rocks.forEach((r, i) => { r.a += r.w * dt; RO.position.set(r.x, r.y, r.z); RO.quaternion.setFromAxisAngle(r.ax, r.a); RO.scale.setScalar(r.sc); RO.updateMatrix(); rockIM.setMatrixAt(i, RO.matrix); }); rockIM.instanceMatrix.needsUpdate = true; }

  // the crystal asteroid: a hollow rock the road runs through, lined with glowing crystals
  const crystalMat = basic(0xffffff, {toneMapped: false});
  const crystal = new T.Group(); scene.add(crystal);
  { const J = 34, K = 26, s0 = AT.crystal0 - 10, s1 = AT.crystal1 + 10, pos = [], idx = [], cols = [], c = new T.Color(), q = {};
    const rad = (j, k) => { const t = j / J, mouth = 1 + 1.6 * Math.pow(Math.abs(t - 0.5) * 2, 6); return (12 + 3.2 * Math.sin(k * 1.7 + j * 0.9) * Math.sin(j * 0.6 + k * 0.4) + 1.6 * Math.sin(k * 3.1 - j * 1.3)) * mouth; };
    for(let j = 0; j <= J; j++){ const s = lerp(s0, s1, j / J); fr(s, q); const cx = q.x + q.ux * 3, cy = q.y + q.uy * 3, cz = q.z + q.uz * 3;
      for(let k = 0; k <= K; k++){ const a = k / K * TAU, r = rad(j, k % K), dx = q.rx * Math.cos(a) + q.ux * Math.sin(a), dy = q.ry * Math.cos(a) + q.uy * Math.sin(a), dz = q.rz * Math.cos(a) + q.uz * Math.sin(a);
        pos.push(cx + dx * r, cy + dy * r, cz + dz * r); c.setHSL(0.75 + 0.05 * Math.sin(j + k), 0.25, 0.22 + 0.08 * Math.sin(j * 2.1 + k * 1.3)); cols.push(c.r, c.g, c.b); } }
    for(let j = 0; j < J; j++) for(let k = 0; k < K; k++){ const a = j * (K + 1) + k, b = a + K + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new T.Float32BufferAttribute(cols, 3)); g.setIndex(idx); g.computeVertexNormals();
    mesh(g, std(0xffffff, {vertexColors: true, roughness: 0.95, flatShading: true, side: T.DoubleSide}), crystal);
    // crystals on the inside, pointing in
    const CR = new T.ConeGeometry(0.55, 4, 5); CR.translate(0, 2, 0); const n = 150, im = new T.InstancedMesh(CR, crystalMat, n), o = new T.Object3D();
    for(let i = 0; i < n; i++){ const j = Math.floor(rr(3, J - 3)), k = Math.floor(rr(0, K)), s = lerp(s0, s1, j / J); fr(s, q); const a = k / K * TAU, r = rad(j, k) * 0.96;
      const d = V(q.rx * Math.cos(a) + q.ux * Math.sin(a), q.ry * Math.cos(a) + q.uy * Math.sin(a), q.rz * Math.cos(a) + q.uz * Math.sin(a));
      if(d.dot(V(q.ux, q.uy, q.uz)) < -0.45){ i--; continue; }   // none in the road
      o.position.set(q.x + q.ux * 3 + d.x * r, q.y + q.uy * 3 + d.y * r, q.z + q.uz * 3 + d.z * r); o.quaternion.setFromUnitVectors(V(0, 1, 0), d.clone().negate().add(V(rr(-0.3, 0.3), rr(-0.3, 0.3), rr(-0.3, 0.3))).normalize()); o.scale.set(rr(0.6, 1.6), rr(0.6, 2.2), rr(0.6, 1.6)); o.updateMatrix();
      im.setMatrixAt(i, o.matrix); im.setColorAt(i, c.setHSL(pick([0.52, 0.85, 0.75, 0.48]), 1, 0.62)); }
    crystal.add(im); crystal.userData.im = im; crystal.userData.base = []; for(let i = 0; i < n; i++){ const cc = new T.Color(); im.getColorAt(i, cc); crystal.userData.base.push(cc); } }

  // the ice planet below the bridge, with aurora curtains hanging over the Aurora Climb
  const ICE = V(-60, -175, -430);
  // the frozen moon (prism-planets.js): cracked ice with a glowing sea underneath
  const iceWorld = makeIceWorld({T, radius: 150, sunDir: V(SUN.x - ICE.x, SUN.y - ICE.y + 120, SUN.z - ICE.z)}), icePlanet = iceWorld.mesh; icePlanet.position.copy(ICE); scene.add(icePlanet);
  icePlanet.rotation.z = 0.35;
  const curtainU = {uT: {value: 0}, uPulse: {value: 0}, uA: {value: 0}};
  const curtainMat = glowMat({uniforms: curtainU, vertexShader: 'uniform float uT; varying vec2 vUv; void main(){ vUv = uv; vec3 p = position; p.x += sin(uv.x * 18.0 + uT * 0.6) * 3.0 * uv.y; p.z += cos(uv.x * 13.0 - uT * 0.5) * 3.0 * uv.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }',
    fragmentShader: NOISE + `uniform float uT, uPulse, uA; varying vec2 vUv;
      void main(){ float ray = noise(vec3(vUv.x * 90.0, uT * 0.8, 0.0)) * 0.7 + noise(vec3(vUv.x * 300.0, uT * 2.0, 3.0)) * 0.5;
        float hgt = smoothstep(0.0, 0.08, vUv.y) * (1.0 - smoothstep(0.35, 1.0, vUv.y)); float wav = 0.6 + 0.4 * sin(vUv.x * 30.0 - uT * 0.9);
        vec3 col = mix(vec3(0.15, 1.0, 0.45), vec3(0.85, 0.25, 0.95), smoothstep(0.25, 0.8, vUv.y)); float a = hgt * ray * wav * uA * (0.4 + uPulse * 0.7);
        gl_FragColor = vec4(col * (0.75 + uPulse * 1.1), a);` + END});
  function curtain(s0, s1, off, lean, base, h){ const n = 90, pos = [], uv = [], idx = [], q = {};
    for(let i = 0; i <= n; i++){ const s = lerp(s0, s1, i / n), o = typeof off === 'function' ? off(s) : off; fr(s, q); const bx = q.x + q.rx * o, by = q.y + base, bz = q.z + q.rz * o, sg = Math.sign(o) || 1;
      for(let k = 0; k <= 1; k++){ pos.push(bx - q.rx * sg * lean * k * h, by + k * h, bz - q.rz * sg * lean * k * h); uv.push(i / n, k); } if(i < n){ const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
    const m = mesh(g, curtainMat, scene); m.frustumCulled = false; m.renderOrder = 2; return m; }
  const curtainsWide = [curtain(1070, 1390, s => -38 - 14 * Math.sin(s * 0.02), 0.1, -20, 90), curtain(1090, 1380, s => 46 + 12 * Math.sin(s * 0.017 + 1), 0.1, -24, 100), curtain(1150, 1340, -95, 0, -50, 140)];
  const curtainsTunnel = [curtain(1120, 1350, -11, 0.5, -6, 26), curtain(1120, 1350, 11, 0.5, -6, 26)];
  const iceCap = mesh(new T.TorusGeometry(70, 9, 8, 60), glowMat({uniforms: {uT: curtainU.uT}, vertexShader: VS_UV, fragmentShader: 'uniform float uT; varying vec2 vUv; void main(){ float a = 0.35 + 0.25 * sin(vUv.x * 40.0 + uT); gl_FragColor = vec4(vec3(0.2, 1.0, 0.5) * a, a);' + END}), scene, ICE.x, ICE.y + 128, ICE.z); iceCap.rotation.x = Math.PI / 2;

  // the ringed planet: the road corkscrews down through its rings
  const RP = V(55, -42, 290), RNORM = V(-0.28, 0.92, -0.27).normalize();
  const ringPlanet = new T.Group(); ringPlanet.position.copy(RP); ringPlanet.quaternion.setFromUnitVectors(V(0, 1, 0), RNORM); scene.add(ringPlanet);
  // its globe and rings are drawn in prism-planets.js: sliding belts, storms, ringlets, and each one's shadow on the other
  const gas = makeGasGiant({T, radius: 76, ringIn: 104, ringOut: 215, gap: [150, 160], sunDir: V(SUN.x - RP.x, SUN.y - RP.y + 120, SUN.z - RP.z), quat: ringPlanet.quaternion}), planetU = gas.U, ringU = gas.ringU, rings = gas.rings; ringPlanet.add(gas.globe, rings);
  const poleGlow = mesh(new T.TorusGeometry(26, 5, 8, 48), glowMat({uniforms: {uT: curtainU.uT}, vertexShader: VS_UV, fragmentShader: 'uniform float uT; varying vec2 vUv; void main(){ float a = 0.5 + 0.3 * sin(vUv.x * 30.0 + uT * 2.0); gl_FragColor = vec4(vec3(0.3, 1.0, 0.6) * a, a);' + END}), ringPlanet, 0, 72, 0);
  poleGlow.rotation.x = Math.PI / 2; poleGlow.visible = false;
  const moon = mesh(new T.SphereGeometry(20, 28, 18), std(0xc8c0b8, {roughness: 1, flatShading: true, emissive: 0x2a2620}), scene); moon.visible = false;
  // ice chunks in the rings; the ones beside the road ring a note as you pass
  const chunkMat = std(0xe6f6ff, {roughness: 0.25, metalness: 0.1, emissive: 0x204060, flatShading: true});
  const chunks = []; for(let k = 0; k < 220; k++){ const s = rr(1420, 1680), q = at3(s, (rnd() < 0.5 ? -1 : 1) * rr(10, 80), rr(-25, 25), {}); chunks.push({x: q.x, y: q.y, z: q.z, sc: rr(0.6, 2.6), ax: V(rr(-1, 1), rr(-1, 1), rr(-1, 1)).normalize(), a: rr(0, TAU), w: rr(-0.6, 0.6)}); }
  const chimes = []; for(let s = 1430; s < 1680; s += 22){ const sd = (chimes.length % 2 ? 1 : -1), q = at3(s, sd * 6.5, 2.4, {}); chimes.push({s, n: chimes.length}); chunks.push({x: q.x, y: q.y, z: q.z, sc: 0.9, ax: V(rr(-1, 1), 1, rr(-1, 1)).normalize(), a: 0, w: 0.8, chime: true}); }
  const chunkIM = new T.InstancedMesh(new T.IcosahedronGeometry(1, 0), chunkMat, chunks.length); chunkIM.frustumCulled = false; scene.add(chunkIM);
  function chunksStep(dt){ chunks.forEach((r, i) => { r.a += r.w * dt; RO.position.set(r.x, r.y, r.z); RO.quaternion.setFromAxisAngle(r.ax, r.a); RO.scale.setScalar(r.sc * (r.ring ? 1 + r.ring : 1)); RO.updateMatrix(); chunkIM.setMatrixAt(i, RO.matrix); if(r.ring) r.ring = Math.max(0, r.ring - dt * 1.5); }); chunkIM.instanceMatrix.needsUpdate = true; }
  rocksStep(0); chunksStep(0);
  // a line of hoops to ride through (rare)
  const hoops = []; for(let k = 0; k < 6; k++){ const h = new T.Group(); mesh(new T.TorusGeometry(3.2, 0.22, 8, 32), basic(0xffd54a, {toneMapped: false}), h); putOn(h, 1626 + k * 11, 0, 2.2); h.visible = false; scene.add(h); hoops.push(h); }

  // the nebula garden: still clouds of pink and teal gas round the road
  const nebula = (() => { const list = []; for(let k = 0; k < 260; k++){ const s = rr(1680, 1950), q = at3(s, (rnd() < 0.5 ? -1 : 1) * rr(8, 90), rr(-30, 50), {}), c = pick([[1, 0.35, 0.8], [0.3, 0.95, 0.9], [0.6, 0.4, 1], [1, 0.6, 0.4]]); list.push([q.x, q.y, q.z, rr(14, 46), c[0], c[1], c[2], rr(0.05, 0.16)]); } return cloudPts(list); })();

  // the black hole, inside the big loop's last bend
  const BH = V(480, 6, -330);   // dead ahead as the Slingshot starts, then swung past on the right
  const bhGroup = new T.Group(); bhGroup.position.copy(BH); scene.add(bhGroup);
  mesh(new T.SphereGeometry(18, 32, 20), basic(0x000000, {side: T.DoubleSide}), bhGroup);   // black from the inside too: past the horizon there is only you and the road
  const diskU = {uT: {value: 0}, uK: {value: 1}};
  const diskMat = glowMat({uniforms: diskU, vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: NOISE + `uniform float uT, uK; varying vec2 vP;
      void main(){ float r = length(vP), a = atan(vP.y, vP.x); float sw = fbm(vec3(cos(a - uT * 2.0 * 30.0 / r) * 2.0, sin(a - uT * 2.0 * 30.0 / r) * 2.0, r * 0.08));
        float t = clamp((r - 24.0) / 70.0, 0.0, 1.0); vec3 col = mix(vec3(1.0, 0.95, 0.85), mix(vec3(1.0, 0.55, 0.12), vec3(0.7, 0.12, 0.05), smoothstep(0.3, 1.0, t)), smoothstep(0.0, 0.35, t));
        float dop = 0.75 + 0.45 * cos(a + 0.6); float k = (1.0 - smoothstep(0.75, 1.0, t)) * smoothstep(0.0, 0.04, t) * (0.45 + sw * 1.1) * dop;
        gl_FragColor = vec4(col * k * 2.2 * uK, k * uK);` + END});
  const lensMat = diskMat.clone(); lensMat.uniforms = {uT: diskU.uT, uK: {value: 0.38}};
  const disk = mesh(new T.RingGeometry(23, 96, 160, 8), diskMat, bhGroup); disk.rotation.x = -Math.PI / 2 + 0.22; disk.rotation.y = 0.1;
  const lens = mesh(new T.RingGeometry(20, 44, 120, 4), lensMat, bhGroup); lens.renderOrder = 2;   // the bent light of the far side of the disk, always facing you
  const photon = mesh(new T.RingGeometry(18.2, 19.6, 96, 1), basic(0xffe8c0, {transparent: true, opacity: 0.85, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false, side: T.DoubleSide}), bhGroup);
  const bhGlow = glow(0xff9a50, 120, 0.3); bhGroup.add(bhGlow);
  // the Other Side (other-side.js): every third lap the hole is open. Fork right and the road spirals in over the disc, through a throat of light,
  // and out of a white hole in another universe, where the start of the next lap is ridden; a rift brings you home at the Aurora Climb
  hole = makeOtherSide({T, R, scene, kit, sfx, L, BH, bh: {disk, glow: bhGlow}, orbitalFrame, roadU, half: HALF, NOISE, END, homeSky: cubeRT.texture, lights: {hemi, sun: sunL},
    say: (c, d) => say(c, d), later: (sec, fn) => later(sec, fn), spot: (ob, r, secs) => spot(ob, r, secs), take: tk => takes.push(tk), now: () => clock, shake: k => { shake = Math.max(shake, k); }});

  // the living Earth (living-earth.js): ahead and to the right through Whale Deep, left behind as the road bends away. It turns all the time, once in EARTH_DAY seconds,
  // so every pass shows another part of the world: day, the evening edge, and the city lights of the night side
  const EARTH = V(1450, 10, 400), EARTH_DAY = 150, earth = makeEarth({T, R, quality: () => kit.quality ?? 2, radius: 260});
  earth.group.position.copy(EARTH); scene.add(earth.group);
  { const p = fr(2060, {}); earth.face(-45, 30, V(p.x - EARTH.x, p.y + 6 - EARTH.y, p.z - EARTH.z)); }
  // light from the sun, swung round a little so the evening edge shows
  const earthSun = V(SUN.x - EARTH.x, SUN.y - EARTH.y + 260, SUN.z - EARTH.z).normalize().applyAxisAngle(V(0, 1, 0), -0.85);
  // the Moon (moon.js): a quarter of the Earth's width, as the real one is, once round the Earth in MOON_MONTH seconds. Its orbit faces Whale Deep (tipped back a little),
  // so from the glass road the Moon stays about as far away as the Earth and looks its true size beside it. Only its distance from the Earth is not to scale
  const MOON_MONTH = 400, moonN = vec(fr(2050, {})).sub(EARTH).setY(0).normalize().multiplyScalar(Math.cos(0.3)).add(V(0, Math.sin(0.3), 0));
  const luna = makeMoon({T, R, radius: 260 * 0.2727, center: EARTH, dist: 470, period: MOON_MONTH, normal: moonN, sunDir: earthSun, earthR: 260, at0: 0}); scene.add(luna.group);
  // the space station (space-station.js): about a tenth of the Earth's width, or it could not be seen at all (at true size: 4 mm). Its orbit is tipped 51.6° to the
  // equator as the real one is, turned so that it crosses the Earth's face at a slant seen from Whale Deep; once round in STATION_ORBIT seconds
  const STATION_ORBIT = 75, STATION = (() => { const north = V(-Math.sin(0.4084), Math.cos(0.4084), 0), toRoad = vec(fr(2110, {})).sub(EARTH).normalize(), e0 = V().crossVectors(north, V(0, 0, 1)).normalize(), n = V(), best = V(); let bd = 9;
    for(let i = 0; i < 360; i++){ n.copy(north).multiplyScalar(Math.cos(0.9006)).addScaledVector(V().copy(e0).applyAxisAngle(north, i / 360 * TAU), Math.sin(0.9006)); const d = Math.abs(n.dot(toRoad) - 0.45); if(d < bd){ bd = d; best.copy(n); } }
    return makeStation({T, size: 56, center: EARTH, earthR: 260, alt: 55, period: STATION_ORBIT, normal: best, sunDir: earthSun, at0: 0}); })();
  scene.add(STATION.group, STATION.cupola);
  moon.geometry = new T.SphereGeometry(20, 48, 32); moon.material = std(0xe6d2b8, {map: luna.uniforms.uCol.value, roughness: 1, emissive: 0x14110d});   // the little moon that crosses the rings gets a cratered face too
  // the World-Eater (world-eater.js): on lap 3 it comes through a tear in space beside the Earth, and eats it; the Earth is back on lap 4
  const eater = makeEater({T, R, scene, earth, earthPos: EARTH, viewFrom: vec(fr(2000, {})), sunPos: SUN, pools: {fire, dust, glitter}, sfx, kit, NOISE, glowTex, quality: () => kit.quality ?? 2});
  const STATION_TEST = new URLSearchParams(location.search).get('station');   // tests only: 0 the fly-past, 1 the hail, on every lap
  const EATER_ALWAYS = new URLSearchParams(location.search).get('eater') === '1';   // tests only: every lap is lap 3
  let earthBack = false;

  // the warp gate: four rings that light one by one while you hold your pace; then the tunnel
  const gate = new T.Group(); putOn(gate, AT.gate, 0, 2.5); scene.add(gate);
  const gateRings = [9.5, 11.2, 12.9, 14.6].map((r, i) => { const m = mesh(new T.TorusGeometry(r, 0.45, 10, 64), basic(0x404060, {toneMapped: false}), gate); m.userData.ax = [V(0, 0, 1), V(1, 0, 0), V(0, 1, 0), V(1, 1, 0).normalize()][i]; return m; });
  const gateCore = mesh(new T.CircleGeometry(9, 48), glowMat({uniforms: {uT: {value: 0}, uA: {value: 0.15}}, vertexShader: VS_UV,
    fragmentShader: 'uniform float uT, uA; varying vec2 vUv; void main(){ vec2 p = vUv - 0.5; float r = length(p) * 2.0, a = atan(p.y, p.x); float sw = 0.5 + 0.5 * sin(a * 6.0 + r * 12.0 - uT * 4.0); vec3 c = 0.5 + 0.5 * cos(6.2831 * (r * 0.6 + uT * 0.2 + vec3(0.0, 0.33, 0.67))); float k = uA * (0.4 + sw * 0.6) * (1.0 - smoothstep(0.8, 1.0, r)); gl_FragColor = vec4(c * k * 1.6, k);' + END}), gate);
  const tunnelU = {uT: {value: 0}, uOn: {value: 0}, uCycle: {value: 0}};
  const tunnel = (() => { const pts = []; for(let s = AT.gate - 8; s <= L + 20; s += 6){ const q = at3(s, 0, 2.5, {}); pts.push(vec(q)); }
    const m = mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 120, 9, 32, false), glowMat({uniforms: tunnelU, vertexShader: VS_UV,
      fragmentShader: `uniform float uT, uOn, uCycle; varying vec2 vUv; float h1(float n){ return fract(sin(n * 127.1) * 43758.5453); }
        void main(){ float lane = floor(vUv.y * 72.0), sp = 0.8 + h1(lane) * 1.6, x = fract(vUv.x * 4.0 + uT * sp + h1(lane + 7.0));
          float st = smoothstep(0.0, 0.55, x) * (1.0 - smoothstep(0.55, 0.6, x)) * step(0.4, h1(lane + 3.0));
          vec3 base = mix(vec3(0.75, 0.88, 1.0), 0.5 + 0.5 * cos(6.2831 * (vUv.x * 2.0 - uT * 0.7 + vec3(0.0, 0.33, 0.67))), uCycle);
          float a = (0.12 + st * 0.9) * uOn; gl_FragColor = vec4(base * (0.5 + st * 2.2), a);` + END}), scene);
    m.visible = false; m.renderOrder = 5; m.frustumCulled = false; return m; })();
  // speed streaks: lines of light round you, longer as you go faster, stretched near the black hole and in the warp
  const NSTK = 90, stkMat = basic(0xe8f4ff, {transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false});
  const streaks = new T.InstancedMesh(new T.BoxGeometry(0.05, 0.05, 1), stkMat, NSTK); streaks.frustumCulled = false; scene.add(streaks);
  const stk = []; for(let i = 0; i < NSTK; i++){ const a = rr(0, TAU), r = rr(8, 28); stk.push({a, r, s: rr(-20, 80)}); }

  /* ---------- creatures and craft ---------- */
  // the star whale (star-whale.js): a humpback with the night sky inside it. It sings in light: a band runs from nose to tail and rings spread out
  const starWhales = makeStarWhales({T, scene, sunDir: earthSun, earthPos: EARTH});
  let whaleN = 0; const whale = () => starWhales.make(3 - whaleN++ % 4);
  // jellyfish: a glowing bell with a bright rim, and tentacles that trail and sway
  const bellGeo = new T.SphereGeometry(1, 28, 14, 0, TAU, 0, Math.PI * 0.55);
  function jelly(col){
    const g = new T.Group(), c = new T.Color(col);
    const bell = mesh(bellGeo, glowMat({uniforms: {uC: {value: c}, uA: {value: 1}}, vertexShader: 'varying vec3 vN; varying vec3 vV; void main(){ vN = normalize(normalMatrix * normal); vec4 mv = modelViewMatrix * vec4(position, 1.0); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }',
      fragmentShader: 'uniform vec3 uC; uniform float uA; varying vec3 vN; varying vec3 vV; void main(){ float f = 1.0 - abs(dot(normalize(vN), normalize(vV))); float k = (0.18 + pow(f, 2.2) * 1.1) * uA; gl_FragColor = vec4(uC * k * 1.4, k);' + END}), g);
    mesh(SPH_LO, basic(c.clone().lerp(new T.Color(0xffffff), 0.5), {transparent: true, opacity: 0.7, blending: T.AdditiveBlending, depthWrite: false}), g, 0, 0.35, 0, 0.35);
    const lines = []; for(let k = 0; k < 7; k++){ const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.BufferAttribute(new Float32Array(14 * 3), 3)); const l = new T.Line(geo, new T.LineBasicMaterial({color: c, transparent: true, opacity: 0.75, blending: T.AdditiveBlending, depthWrite: false})); l.frustumCulled = false; g.add(l); lines.push({l, a: k / 7 * TAU, r: k ? 0.7 : 0, len: k ? rr(2.4, 4) : 5}); }
    return {g, bell, update(dt, t, ph){ const pulse = Math.sin(t * 1.6 + ph); bell.scale.set(1 + pulse * 0.08, 0.85 - pulse * 0.1, 1 + pulse * 0.08);
      lines.forEach(L => { const p = L.l.geometry.attributes.position; for(let j = 0; j < 14; j++){ const u = j / 13, sw = Math.sin(t * 1.3 + ph + u * 4 + L.a) * u * 0.6; p.setXYZ(j, Math.cos(L.a) * L.r * (1 - u * 0.3) + sw, -u * L.len, Math.sin(L.a) * L.r * (1 - u * 0.3) + Math.cos(t * 1.1 + u * 3 + L.a) * u * 0.5); } p.needsUpdate = true; }); }};
  }
  const JCOL = [0xff6ad5, 0x5fe8ff, 0xb07bff, 0x7fffb0, 0xffa06a];
  // the flying saucer, its beam, and a cow
  const saucer = (() => { const g = new T.Group(); mesh(SPH, std(0xc0c8d8, {metalness: 0.8, roughness: 0.25}), g, 0, 0, 0, 4.2, 0.9, 4.2); mesh(SPH, new T.MeshStandardMaterial({color: 0x7fe8ff, transparent: true, opacity: 0.55, roughness: 0.1, emissive: 0x0a3040}), g, 0, 0.7, 0, 1.8, 1.4, 1.8);
    const lights = []; for(let k = 0; k < 12; k++){ const a = k / 12 * TAU; lights.push(mesh(SPH_LO, basic(0xffffff, {toneMapped: false}), g, Math.cos(a) * 3.9, -0.1, Math.sin(a) * 3.9, 0.3)); }
    const beam = mesh(new T.ConeGeometry(4, 12, 24, 1, true), glowMat({uniforms: {uT: {value: 0}}, vertexShader: VS_UV, fragmentShader: 'uniform float uT; varying vec2 vUv; void main(){ float k = (0.12 + 0.1 * sin(vUv.y * 30.0 + uT * 6.0)) * (0.3 + vUv.y * 0.7); gl_FragColor = vec4(vec3(0.6, 1.0, 0.7) * k, k);' + END}), g, 0, -6.6, 0); beam.visible = false;
    const cow = new T.Group(); const wht = std(0xf4f0ea), blk = std(0x222222), pnk = std(0xf0a8b0); mesh(BOX, wht, cow, 0, 0, 0, 1.4, 0.8, 0.75); mesh(BOX, blk, cow, 0.2, 0.15, 0.38, 0.5, 0.4, 0.02); mesh(BOX, blk, cow, -0.35, -0.1, -0.38, 0.4, 0.35, 0.02);
    mesh(BOX, wht, cow, 0.85, 0.25, 0, 0.5, 0.45, 0.45); mesh(BOX, pnk, cow, 1.12, 0.15, 0, 0.12, 0.25, 0.35); for(const [x, z] of [[0.5, 0.25], [0.5, -0.25], [-0.5, 0.25], [-0.5, -0.25]]) mesh(BOX, wht, cow, x, -0.6, z, 0.16, 0.5, 0.16); mesh(BOX, blk, cow, 0.85, 0.55, 0.18, 0.08, 0.15, 0.08); mesh(BOX, blk, cow, 0.85, 0.55, -0.18, 0.08, 0.15, 0.08);
    cow.position.y = -7; cow.visible = false; g.add(cow); g.visible = false; scene.add(g); return {g, lights, beam, cow}; })();
  // the cargo ship that undocks on lap 2
  const ship = (() => { const g = new T.Group(), hull = std(0xb8bcc8, {metalness: 0.5, roughness: 0.4}); mesh(BOX, hull, g, 0, 0, 0, 7, 5, 46); mesh(BOX, hull, g, 0, 3, -20, 5, 3, 8);
    [0xff6b3d, 0x3ba0ff, 0xffd54a, 0x4ade80, 0xff6ad5].forEach((c, i) => { mesh(BOX, std(c), g, i % 2 ? 4.6 : -4.6, 0, -14 + i * 7, 2.6, 4, 6); });
    for(const x of [-2.2, 2.2]){ mesh(CYL, std(0x444a58), g, x, 0, 24, 1.6, 3, 1.6).rotation.x = Math.PI / 2; const fl = glow(0x7fd8ff, 9, 0.9); fl.position.set(x, 0, 26); g.add(fl); }
    for(let k = 0; k < 6; k++) mesh(SPH_LO, basic(k % 2 ? 0xff4040 : 0x40ff80), g, k % 2 ? 3.6 : -3.6, 2.6, -22 + k * 9, 0.35);
    g.visible = false; scene.add(g); return g; })();
  // water bears and astronauts at ease all round the lap (space-drifters.js); one of the astronauts is the course's own, to wave or to fish
  const drifters = makeDrifters({T, scene, frame: orbitalFrame, env: cubeRT.texture, quality: () => kit.quality ?? 2, sfx, onBump: () => { say('bump', 0.25); kit.banner('Boop!', 'Sorry to wake you', 'cute'); }});
  const astro = drifters.scripted();
  // giant rubber ducks, for the wrong turn
  const ducks = (() => { const list = [], yel = std(0xffd23a, {roughness: 0.4}), org = std(0xff8a1a, {roughness: 0.4}), blk = basic(0x111111);
    const one = () => { const g = new T.Group(); mesh(SPH, yel, g, 0, 0, 0, 1.3, 0.85, 1.7); mesh(SPH, yel, g, 0, 1.15, -0.9, 0.75); mesh(SPH, org, g, 0, 1.0, -1.65, 0.38, 0.14, 0.4); mesh(SPH_LO, blk, g, 0.32, 1.35, -1.45, 0.1); mesh(SPH_LO, blk, g, -0.32, 1.35, -1.45, 0.1); mesh(SPH, yel, g, 0, 0.5, 1.5, 0.4, 0.5, 0.3); return g; };
    const sea = mesh(new T.CircleGeometry(260, 48), std(0x2a7ad8, {roughness: 0.3, metalness: 0.2, emissive: 0x0a2a50}), scene); sea.rotation.x = -Math.PI / 2; sea.visible = false;
    for(let k = 0; k < 14; k++){ const g = one(); g.visible = false; scene.add(g); list.push({g, ph: rr(0, TAU), sc: rr(2.5, 6)}); } return {list, sea}; })();
  // meteors: a glowing head that streaks across, leaving fire behind
  const meteors = []; for(let k = 0; k < 10; k++){ const m = mesh(SPH_LO, basic(0xfff0c0, {toneMapped: false}), scene, 0, 0, 0, 1.2); const gl = glow(0xffa040, 14, 0.9); m.add(gl); m.visible = false; meteors.push({m, live: false}); }
  // the comet
  const comet = (() => { const m = mesh(SPH_LO, basic(0xe8fbff, {toneMapped: false}), scene, 0, 0, 0, 3); m.add(glow(0x9fe8ff, 9, 0.8)); m.visible = false; return m; })();
  // a ghost of you, for the echo in the Slingshot
  let ghost = null; const gSrc = [], gDst = [];
  function makeGhost(){ if(ghost) return ghost; let skinned = false; kit.bike.traverse(o => { if(o.isSkinnedMesh) skinned = true; }); if(skinned) return null;
    ghost = kit.bike.clone(true); const gm = basic(0x9fe8ff, {transparent: true, opacity: 0.32, blending: T.AdditiveBlending, depthWrite: false});
    ghost.traverse(o => { if(o.isMesh) o.material = gm; if(o.isSprite) o.visible = false; }); kit.bike.traverse(o => gSrc.push(o)); ghost.traverse(o => gDst.push(o)); ghost.visible = false; scene.add(ghost); return ghost; }

  /* ---------- Prism Duo: the rower's ship ---------- */
  const duoOn = () => S.mode === 'prismduo';
  // the ship flies beside the road on the right; the two of you can be DMAX metres apart before the tow beam takes the strain
  const DUO_OFF = 6.8, DUO_UP = 1.5, DMAX = 30;
  const resonance=prismChimes(T,scene,at3,L);
  // the Prism Skiff: a long six-sided crystal hull with a rainbow line down each side, two engines that flare with every stroke, and the rower on deck
  const skiff = (() => {
    const g = new T.Group(), body = new T.Group(); g.add(body);
    const shell = std(0xe4e8ff, {metalness: 0.45, roughness: 0.28, emissive: 0x2a2266}), trim = std(0x8a90c8, {metalness: 0.5, roughness: 0.35, emissive: 0x141040});
    const HULL = new T.CylinderGeometry(1, 0.8, 4.4, 6); HULL.rotateX(Math.PI / 2); mesh(HULL, shell, body, 0, 0, 0.3, 1.2, 0.42, 1);
    const NOSE = new T.ConeGeometry(1, 2.4, 6); NOSE.rotateX(-Math.PI / 2); mesh(NOSE, shell, body, 0, 0, -3.1, 0.96, 0.336, 1);
    mesh(BOX, trim, body, 0, 0.3, 0.5, 1.5, 0.08, 3.4);   // the deck
    const lineU = {uT: {value: 0}};
    const lineMat = glowMat({uniforms: lineU, vertexShader: VS_UV, fragmentShader: NOISE + 'uniform float uT; varying vec2 vUv; void main(){ vec3 c = hue(fract(vUv.x * 0.8 - uT * 0.35)); gl_FragColor = vec4(c * 1.5, 0.95);' + END});
    for(const sd of [-1, 1]) mesh(BOX, lineMat, body, sd * 1.05, 0, 0.1, 0.03, 0.12, 4.6);
    const tip = mesh(new T.OctahedronGeometry(0.32), lineMat, body, 0, 0.05, -4.35);
    // the engines: a pod each side, a ring of light and a flame that grows with every stroke
    const POD = new T.CylinderGeometry(0.42, 0.34, 1.8, 12); POD.rotateX(Math.PI / 2);
    const FLAME = new T.ConeGeometry(0.3, 1, 12, 1, true); FLAME.translate(0, 0.5, 0); FLAME.rotateX(Math.PI / 2);
    const flameU = {uT: {value: 0}, uK: {value: 0.4}};
    const flameMat = glowMat({uniforms: flameU, vertexShader: VS_UV, fragmentShader: 'uniform float uT, uK; varying vec2 vUv; void main(){ float a = pow(1.0 - vUv.y, 1.6) * uK * (0.8 + 0.2 * sin(uT * 40.0 + vUv.x * 30.0)); gl_FragColor = vec4(mix(vec3(0.3, 0.8, 1.0), vec3(1.0), pow(1.0 - vUv.y, 4.0)) * a * 1.6, a);' + END});
    const flames = [], glows = [];
    for(const sd of [-1, 1]){ mesh(POD, shell, body, sd * 1.45, 0.1, 1.3); mesh(BOX, trim, body, sd * 1.2, 0.1, 1.2, 0.6, 0.1, 0.9);
      mesh(new T.TorusGeometry(0.36, 0.06, 8, 20), basic(0x7fe8ff, {toneMapped: false}), body, sd * 1.45, 0.1, 2.2);
      const f = mesh(FLAME, flameMat, body, sd * 1.45, 0.1, 2.2); f.renderOrder = 3; flames.push(f);
      const gw = glow(0x7fe8ff, 2.4, 0.7); gw.position.set(sd * 1.45, 0.1, 2.35); body.add(gw); glows.push(gw);
      const fin = new T.Group(); fin.position.set(sd * 1.5, 0.45, 1.5); fin.rotation.set(-0.55, 0, sd * -0.3); body.add(fin);   // a swept fin on each engine, out of the way of the rower
      mesh(BOX, lineMat, fin, 0, 0.32, 0, 0.04, 0.64, 0.7); mesh(SPH_LO, basic(sd < 0 ? 0xff4060 : 0x40ff90, {toneMapped: false}), fin, 0, 0.66, 0.1, 0.09); }
    const under = glow(0xb07bff, 7, 0.32); under.position.set(0, -0.6, 0); body.add(under);
    const seat = new T.Group(); seat.position.set(0, 0.34, 0.45); body.add(seat);
    g.visible = false; scene.add(g);
    return {g, body, seat, tip, flames, glows, flameU, lineU};
  })();
  // the tow beam: a rope of light from the one in front to the one it pulls along
  const towU = {uT: {value: 0}, uA: {value: 0}};
  const tow = mesh(new T.CylinderGeometry(0.14, 0.14, 1, 8, 1, true), glowMat({uniforms: towU, vertexShader: VS_UV,
    fragmentShader: 'uniform float uT, uA; varying vec2 vUv; void main(){ float d = abs(fract(vUv.y * 9.0 - uT * 2.5) - 0.5); float k = uA * (0.3 + 0.7 * smoothstep(0.3, 0.05, d)); gl_FragColor = vec4(mix(vec3(0.4, 0.9, 1.0), vec3(1.0, 0.5, 1.0), vUv.y) * k * 1.7, k);' + END}), scene);
  tow.visible = false; tow.frustumCulled = false; tow.renderOrder = 3;
  // the rower and their machine sit in the ship while Prism Duo is open; the floats and stern wheel stay behind (as on Hyperdrive)
  let rowerIn = false, floatsWas = [], wheelWas = true;
  function mountRower(){ const b = kit.boat; if(rowerIn || !b) return; rowerIn = true; skiff.seat.add(b); b.position.set(0, 0, 0); b.rotation.set(0, 0, 0); b.quaternion.identity(); b.scale.setScalar(1); b.visible = true;
    floatsWas = (kit.floats || []).map(f => f.visible); (kit.floats || []).forEach(f => { f.visible = false; }); if(kit.sternWheel){ wheelWas = kit.sternWheel.visible; kit.sternWheel.visible = false; }
    (kit.rOwn || []).forEach(m => { m.visible = !m.userData.off; }); }
  function unmountRower(){ const b = kit.boat; if(!rowerIn || !b) return; rowerIn = false; kit.scene.add(b); b.position.set(0, 0, 0); b.rotation.set(0, 0, 0); b.quaternion.identity(); b.scale.setScalar(1);
    (kit.floats || []).forEach((f, i) => { f.visible = floatsWas[i] !== false; }); if(kit.sternWheel) kit.sternWheel.visible = wheelWas; }
  // how fast the two of you move along together, and how far apart you are (pairD: metres the bike is ahead of the ship).
  // Each moves at their own speed; past DMAX apart the one behind is towed at the leader's speed, so nobody is ever held back by the other.
  let pairD = 0, towing = false, towK = 0, towSaid = -99, thrust = 0, duoLat = 0, duoShown = 0;
  // Fly in close formation across the sharp changes of pitch. Only the
  // rendering gap changes here. The original lead still drives the tow.
  function formation(s){
    const path=s<1000?early:dive;
    if(!path.active) return pairD;
    const a=s-path.start, b=path.end-s;
    const close=smooth(-30,0,a)*smooth(132,98,a)+smooth(-30,0,b)*smooth(118,87,b);
    return pairD*(1-.85*close);
  }
  function pairV(dt, moving){
    const B = S.bike, W = S.row, vb = B.who ? B.v : 0, vr = W.who ? W.v : 0; towing = false;
    if(!(B.who && W.who)){ pairD = lerp(pairD, 0, Math.min(1, dt * 0.6)); return B.who ? vb : vr; }   // one of you: no gap
    if(!moving || dt <= 0) return (vb + vr) / 2;
    let ab = vb * dt, ar = vr * dt; const nd = pairD + ab - ar;
    if(nd > DMAX){ ar = ab - (DMAX - pairD); towing = true; } else if(nd < -DMAX){ ab = ar + (-DMAX - pairD); towing = true; }
    pairD = clamp(pairD + ab - ar, -DMAX, DMAX);
    if(towing && clock - towSaid > 45){ towSaid = clock; const ship = pairD < 0;
      kit.banner('Tow beam!', ship ? 'The ship is towing the bike · pedal to catch up' : 'The bike is towing the ship · row to catch up', 'cute');
      later(0.8, () => { const l = LINES.tow; try{ kit.CHAT.say(ship ? 'bike' : 'row', l[Math.floor(Math.random() * l.length)]); }catch(e){} }); }
    return (ab + ar) / 2 / dt;
  }
  const QS = {}, QN = {}, QB = {}, TA = V(0, 0, 0), TB = V(0, 0, 0);
  function shipStep(dt, t, s, pdt, show, qb){
    skiff.g.visible = show; if(!show){ tow.visible = false; towK = 0; return; }
    const W = S.row, rs = kit.rowStep(pdt), sS = along(s,-formation(s)/2);
    if(pdt&&W.who&&W.v>.5&&rs.caught)resonance.hit(sS,true);
    const q = at3(sS, DUO_OFF, DUO_UP + Math.sin(t * 1.3) * 0.16, QS); skiff.g.position.set(q.x, q.y, q.z); orient(skiff.g, q);
    skiff.body.rotation.set(rs.surge * 0.22 + Math.sin(t * 0.9) * 0.02, 0, Math.sin(t * 0.7) * 0.05); skiff.body.position.z = -rs.surge * 1.4;   // the nose lifts and the ship lunges on the drive
    // the engines: a burst at every catch, a steady burn while you row
    if(rs.caught && W.v > 0.5){ thrust = 1; for(const sd of [-1, 1]){ const n = at3(along(sS,-2.5), DUO_OFF + sd * 1.45, DUO_UP + 0.1, QN); for(let k = 0; k < 14; k++){ const sp = rr(6, 12); cyan.add(n.x, n.y, n.z, -n.fx * sp + rr(-1, 1), -n.fy * sp + rr(-1, 1), -n.fz * sp + rr(-1, 1), rr(0.4, 0.8), rr(0.5, 0.9), 0.1, 0.9); } } }
    thrust = Math.max(0, thrust - dt * 1.8);
    const idle = W.who ? clamp(W.v / 4, 0.15, 1) : 0.1, k = Math.max(idle * 0.55, thrust);
    skiff.flames.forEach(f => { f.scale.set(1, 1, 0.5 + k * 2.4); }); skiff.flameU.uK.value = 0.35 + k * 0.9; skiff.flameU.uT.value = t; skiff.lineU.uT.value = t;
    skiff.glows.forEach(gw => { gw.material.opacity = 0.45 + k * 0.5; gw.scale.setScalar(2 + k * 1.6); }); skiff.tip.rotation.y += dt * 1.5;
    if(W.v > 1) for(let n = per(14 * idle, dt); n > 0; n--){ const sd = rnd() < 0.5 ? -1 : 1, p = at3(along(sS,-2.6), DUO_OFF + sd * 1.45, DUO_UP + 0.1, QN); cyan.add(p.x, p.y, p.z, -p.fx * 4, -p.fy * 4, -p.fz * 4, rr(0.3, 0.6), 0.35, 0.05, 0.7); }
    // the tow beam: shows as you near the limit, bright while it pulls
    const both = !!(S.bike.who && W.who); towK = lerp(towK, both ? (towing ? 1 : smooth(DMAX - 5, DMAX, Math.abs(pairD)) * 0.45) : 0, Math.min(1, dt * 4));
    tow.visible = towK > 0.02 && !!qb;
    if(tow.visible){ TA.set(qb.x + qb.ux * 1.3, qb.y + qb.uy * 1.3, qb.z + qb.uz * 1.3); TB.set(q.x + q.ux * 0.9, q.y + q.uy * 0.9, q.z + q.uz * 0.9);
      tow.position.copy(TA).add(TB).multiplyScalar(0.5); const len = TA.distanceTo(TB) || 1; TB.sub(TA).divideScalar(len); tow.quaternion.setFromUnitVectors(V(0, 1, 0), TB); tow.scale.set(1, len, 1);
      towU.uA.value = towK; towU.uT.value = pairD < 0 ? -t : t; }
  }
  // whales and jellies are built a few at a time after the course opens, so nothing stutters
  const stock = {whale: [], jelly: []};
  const want = [['whale', whale, 4], ['jelly', () => jelly(JCOL[stock.jelly.length % JCOL.length]), 9]];
  const queue = []; want.forEach(([k, mk, n]) => { for(let i = 0; i < n; i++) queue.push([k, mk]); });
  const inUse = new Map();
  const grab = k => { if(!stock[k].length){ const w = want.find(x => x[0] === k); stock[k].push(w[1]()); } const c = stock[k].pop(); inUse.set(c, k); scene.add(c.g); c.g.visible = true; return c; };
  const give = (k, c) => { if(!inUse.has(c)) return; inUse.delete(c); scene.remove(c.g); stock[k].push(c); };

  /* ---------- sounds and things to say ---------- */
  sfx.add('pr-whale', (p, tone) => { tone({f: 170, f2: 92, dur: 3.4, vib: 5, vibAmt: 0.04, vol: 0.13 * p.vol, a: 0.9}); tone({f: 340, f2: 250, at: 1.4, dur: 2.4, vol: 0.05 * p.vol, a: 0.6, vib: 3}); tone({f: 90, f2: 130, at: 2.6, dur: 2, vol: 0.08 * p.vol, a: 0.5}); });
  sfx.add('pr-song', (p, tone) => { const n = p.n || 0, v = p.vol;   // 0 a greeting, 1 a short call, 2 far away and low, 3 a calf
    if(n === 0){ tone({f: 105, f2: 178, dur: 2.3, vib: 4.5, vibAmt: 0.03, vol: 0.13 * v, a: 0.7}); tone({f: 210, f2: 356, dur: 2.3, vol: 0.035 * v, a: 0.8}); tone({f: 330, f2: 560, at: 2.1, dur: 0.7, vol: 0.07 * v, a: 0.15});
      tone({f: 520, f2: 240, at: 2.9, dur: 1.9, vib: 6, vibAmt: 0.03, vol: 0.08 * v, a: 0.3}); tone({f: 74, f2: 58, at: 4.3, dur: 1.6, type: 'sawtooth', lp: 260, vol: 0.09 * v, a: 0.4}); }
    else if(n === 1){ tone({f: 240, f2: 420, dur: 1.1, vol: 0.08 * v, a: 0.3}); tone({f: 420, f2: 300, at: 1, dur: 1.4, vib: 5, vibAmt: 0.04, vol: 0.07 * v, a: 0.2}); tone({f: 120, f2: 95, at: 1.8, dur: 1.8, vol: 0.1 * v, a: 0.5}); }
    else if(n === 2){ tone({f: 150, f2: 82, dur: 4, vib: 4, vibAmt: 0.04, vol: 0.11 * v, a: 1.2}); tone({f: 300, f2: 220, at: 1.6, dur: 2.6, vol: 0.04 * v, a: 0.8}); tone({f: 66, f2: 96, at: 3.2, dur: 2.4, type: 'sawtooth', lp: 240, vol: 0.07 * v, a: 0.8}); }
    else { tone({f: 620, f2: 980, dur: 0.35, vol: 0.06 * v, a: 0.05}); tone({f: 760, f2: 1240, at: 0.42, dur: 0.4, vol: 0.06 * v, a: 0.05}); tone({f: 900, f2: 520, at: 0.9, dur: 0.6, vib: 9, vibAmt: 0.05, vol: 0.05 * v, a: 0.08}); } });
  sfx.add('pr-flare', (p, tone, hiss) => { hiss({type: 'lowpass', f: 700, f2: 120, dur: 3, vol: 0.45 * p.vol, a: 0.4}); tone({f: 70, f2: 38, type: 'sawtooth', lp: 380, dur: 2.6, vol: 0.22 * p.vol, a: 0.3}); });
  sfx.add('pr-warp', (p, tone, hiss) => { tone({f: 110, f2: 1900, type: 'sawtooth', lp: 3200, dur: 2.6, vol: 0.14 * p.vol, a: 0.7}); hiss({f: 700, f2: 6000, q: 0.7, dur: 2.8, vol: 0.22 * p.vol, a: 0.9}); });
  sfx.add('pr-radio', (p, tone) => { tone({f: 1250, dur: 0.11, vol: 0.045 * p.vol, a: 0.004}); tone({f: 1660, at: 0.13, dur: 0.16, vol: 0.045 * p.vol, a: 0.004}); if(p.n) tone({f: 2090, at: 0.3, dur: 0.3, vol: 0.04 * p.vol, a: 0.004}); });
  sfx.add('pr-chime', (p, tone) => { const n = p.n || 1; tone({f: 880 * n, dur: 0.9, vol: 0.06 * p.vol, a: 0.005, pan: p.pan}); tone({f: 1320 * n, dur: 0.7, vol: 0.03 * p.vol, at: 0.02, pan: p.pan}); });
  sfx.add('pr-boom', (p, tone, hiss) => { hiss({type: 'lowpass', f: 1000, f2: 90, dur: 1.3, vol: 0.45 * p.vol, a: 0.01, pan: p.pan}); tone({f: 90, f2: 32, dur: 0.9, vol: 0.3 * p.vol, pan: p.pan}); });
  sfx.add('pr-whoosh', (p, tone, hiss) => { hiss({f: 300, f2: 2600, q: 1.1, dur: 1, vol: 0.2 * p.vol, a: 0.35, pan: p.pan}); });
  sfx.add('pr-beep', (p, tone) => { tone({f: 1180, dur: 0.09, vol: 0.05 * p.vol, type: 'square', lp: 2600}); tone({f: 1560, at: 0.13, dur: 0.09, vol: 0.05 * p.vol, type: 'square', lp: 2600}); tone({f: 980, at: 0.26, dur: 0.12, vol: 0.04 * p.vol, type: 'square', lp: 2600}); });
  sfx.add('pr-moo', (p, tone) => { tone({f: 150, f2: 115, type: 'sawtooth', lp: 650, dur: 1.2, vib: 4, vol: 0.12 * p.vol, a: 0.15}); });
  sfx.add('pr-quack', (p, tone) => { tone({f: 720, f2: 430, type: 'sawtooth', lp: 1600, dur: 0.2, vol: 0.1 * p.vol, pan: p.pan}); });
  sfx.add('pr-gate', (p, tone) => { const n = p.n || 1; tone({f: 523 * n, dur: 0.5, vol: 0.08 * p.vol, type: 'triangle'}); tone({f: 784 * n, at: 0.08, dur: 0.5, vol: 0.05 * p.vol, type: 'triangle'}); });
  sfx.add('pr-crackle', (p, tone, hiss) => { hiss({type: 'highpass', f: 2400, dur: 0.5, vol: 0.12 * p.vol, a: 0.01, pan: p.pan}); });
  const LINES = {
    entry: ['We’re burning up! Look at those flames!', 'We hit the atmosphere! We’re glowing!', 'We’re a shooting star! Look at the fire!'],
    dock: ['Space road. Obviously.', 'Is this road made of rainbows?', 'Next stop: everywhere.'],
    sun: ['Sunscreen. Did I bring sunscreen?', 'Hot hot hot!', 'Don’t look directly at it!'],
    flare: ['It’s arching over me!', 'Under the fire! Go go go!', 'That flare has my name on it!'],
    chaseF: ['Fire behind! Pedal!', 'Outrun the sun!', 'Not today, sunshine!'],
    comet: ['Make a wish!', 'Comet! Pretty!', 'Glitter from space!'],
    crash: ['Rocks! Duck!', 'Space bumper cars!', 'That was close!'],
    ice: ['Brrr! Space snow!', 'Ice blizzard!', 'Can’t see a thing!'],
    crystal: ['Sparkly!', 'Inside a giant geode!', 'Shiny shiny shiny.'],
    fish: ['Catching anything?', 'Space fishing. Of course.'],
    aurora: ['The lights are dancing!', 'Aurora! Wow.', 'Riding through a dream.'],
    ufo: ['UFO! Act natural.', 'Is it… beeping at me?', 'Take me to your leader.'],
    cow: ['Is that a cow?!', 'Moo-ving at light speed!', 'Put her down!'],
    bridge: ['Look down!', 'Long way down!', 'I can see the start from here!'],
    rings: ['Upside down! Whoa!', 'Round and round!', 'Corkscrew time!'],
    moon: ['The rings are rippling!', 'Moon coming through!'],
    storm: ['Lightning on the planet!', 'Spooky storm.'],
    hoops: ['Through the hoops!', 'Ding ding ding!'],
    jelly: ['Space jellyfish!', 'They glow!', 'Don’t touch the tentacles.'],
    big: ['Under the big one!', 'It’s right above me!'],
    bloom: ['So many!', 'Jelly party!'],
    under: ['Something’s under the glass…', 'What is THAT down there?', 'Big shadow. Very big shadow.'],
    whale: ['A whale! In SPACE!', 'Hello, big friend!', 'It’s looking at me!', 'It sings in colours!'],
    roll: ['It’s rolling right over me!', 'Stardust! I’m covered in stardust!', 'Show-off.'],
    station: ['The space station!', 'People live up there!', 'Sixteen sunrises a day up there.', 'It goes round the world in ninety minutes.'],
    hail: ['They waved back!', 'Hello up there!', 'Best window in the universe.', 'I want that view.'],
    bye: ['It’s going home.', 'Bye, big friend!', 'Say hi to Earth for me.'],
    pod: ['A whole family!', 'Baby whale!', 'Look at it loop!', 'They’re answering each other!'],
    calf: ['The little one wants to race!', 'Hello, small friend!', 'It’s doing loops round me!'],
    earth: ['Is that… home?', 'Look at the oceans swirl!', 'Hi, Earth!', 'You can see the Gulf Stream!', 'And there’s the Moon!'],
    breach: ['It went UNDER me!', 'WHOA! Starlight shower!', 'Best. Thing. Ever.'],
    meteor: ['Shooting stars!', 'Make a wish! Lots of wishes!'],
    impact: ['Boom!', 'That was close!', 'Space rocks are rude.'],
    chaseM: ['Meteors behind! Go!', 'Pedal pedal pedal!', 'Faster than a falling star!'],
    hole: ['Black hole. Sprint!', 'Don’t get sucked in!', 'Everything is stretching!'],
    echo: ['Is that… me?', 'My ghost is faster than me!', 'Spooky echo.'],
    gate: ['Light up the gate!', 'Hold it steady…', 'Warp gate! Ready?'],
    warp: ['WARP SPEED!', 'Wheeee!', 'Hold on to your helmet!'],
    ducks: ['Wait, where are we?', 'Ducks?! Giant ducks!', 'Wrong turn! Wrong turn!'],
    singed: ['Ow! Toasty!', 'My eyebrows!', 'Ouch! Spicy!'],
    escaped: ['Phew!', 'Made it!', 'Too fast for you!'],
    best: ['Fireworks! For me?', 'New record!'],
    bears: ['Water bears!', 'Tardigrades! They really can live in space.', 'Look at their tiny claws!', 'So chubby. So unbothered.'],
    astro: ['Astronaut nap club.', 'Now THAT is relaxed.', 'Hi up there!'],
    bump: ['Oops! Sorry!', 'Boop!', 'Coming through! Sorry!'],
    eater1: ['What IS that?!', 'Nope. Nope nope nope.', 'It’s looking at me!'],
    eater2: ['Put the Earth DOWN!', 'Not the Earth! I live there!', 'Pedal. Just pedal.'],
    eater3: ['Did it just… eat the Earth?!', 'Bye, Earth…', 'I left the oven on. Never mind.'],
    earthBack: ['Earth! You’re back!', 'Good as new!', 'Let’s not do that again.'],
    tow: ['Hitching a ride!', 'Wait for meee!', 'Thanks for the lift!', 'Tow beam engaged!']
  };
  Object.assign(LINES, hole.lines);
  const used = {};
  // who says it: in Prism Duo either of you, the rower a little less often (the bike's lines were written first)
  const talker = () => duoOn() && S.row.who && (!S.bike.who || Math.random() < 0.45) ? 'row' : 'bike';
  const say = (cat, delay) => { const l = LINES[cat]; if(!l) return; let i; do i = Math.floor(Math.random() * l.length); while(l.length > 1 && i === used[cat]); used[cat] = i; later(delay ?? 0.6, () => { try{ kit.CHAT.say(talker(), l[i]); }catch(e){} }); };

  /* ---------- the ride: laps, the map ---------- */
  const MARKS = [{s: 70}, {s: AT.flare}, {s: AT.crystal0 + 30}, {s: 1250}, {s: 1545}, {s: 1810}, {s: 2080}, {s: 2420}, {s: 2700}, {s: AT.gate}];
  const map = miniMap(track, SECTORS, MARKS, $('mmap'));
  // Prism Duo keeps its own best laps: under the name of whoever rides alone, or the rower's when there are two
  const laps = makeLaps(kit, {get id(){ return duoOn() && S.bike.who && S.row.who ? 'prismduo' : 'prism'; }   /* one rider keeps their Prism Run best laps */, get name(){ return duoOn() ? 'Prism Duo' : 'Prism Run'; }, track, sectors: SECTORS, mapInfo: map.info,
    get lane(){ if(!duoOn()) return 'bike'; const b = !!S.bike.who, r = !!S.row.who; return b && !r ? 'bike' : r && !b ? 'row' : undefined; },
    onStart: () => { hole.clear(); planLap(laps.st.lap); prevS = laps.st.s; started = true; pairD = 0; clearScenes(); }});
  const threat = $('threat');

  /* ---------- the director: what happens where, lap by lap ---------- */
  // lap 1 the tour, lap 2 things wake up, lap 3 the full show; from lap 4 each part picks a version, never the same as last time, with rare ones mixed in
  let lapNo = 1, vers = {}, lastVers = {}, cues = [], actors = [], timers = [], clock = 0, prevS = 0, started = false, chase = null, heartLevel = 0, warp = null, takes = [];
  let gateLit = 0, gateOn = 0, pulseN = 0, lapAt = -99;
  const spots = [], spot = (o, r, secs) => { if(o) spots.push({o, r, until: clock + secs}); };   // set pieces the cinematic camera may cut to
  const later = (sec, fn) => timers.push({at: clock + sec, fn});
  const act = fn => actors.push(fn);
  const riderS = () => laps.st.s;
  const passed = (a, b, x) => { const da = track.ahead(a, x), db = track.ahead(a, b); return db < 200 && da > 0 && da <= db; };
  const rider = {x: 0, y: 0, z: 0};
  const hear = (name, x, z, o) => { const d = Math.hypot(x - rider.x, z - rider.z); sfx.play(name, Object.assign({vol: clamp(1.8 / (1 + d / 18), 0.05, 1)}, o || {})); };
  const KEYS = ['dock', 'sun', 'comet', 'crystal', 'aurora', 'ring', 'nebula', 'whale', 'meteor', 'sling', 'gate'];
  const destinations=planets.map(([name])=>name);
  function openFork(){
    const s=laps.st.s;
    if(hole.on) return;
    if(hole.open && s>=2450 && s<hole.start) return hole;
    if(s<early.start && laps.st.count<=0) return early;
    if(s>=1420 && s<dive.start) return dive;
  }
  function chooseFork(lap,id,side){
    const fork=openFork();
    if(!fork || fork.start!==id || lap!==lapNo || !['left','right'].includes(side)) return;
    fork.active=side==='right';
  }
  function descent(fork){
    if(!fork.active) return;
    const [name,approach]=planets[fork.index];
    kit.banner(name,approach,fork.index===2 || fork.index===4?'gold':'cute');
    sfx.play('pr-whoosh');
  }
  function entryCues(fork){
    return [
      {s:fork.start+4, fn(){ descent(fork); }},
      {s:fork.start+16, fn(){ if(fork.active) sfx.play('pr-whoosh'); }},
      {s:fork.start+57, fn(){
        if(!fork.active) return;
        // The first-person camera hides the cyclist's speech bubble.
        if(S.view?.bike==='fp' && S.bike.who) kit.banner('Atmospheric entry',pick(LINES.entry),'gold');
        else say('entry',0);
        sfx.play('pr-crackle',{vol:.8});
      }}
    ];
  }
  function planLap(n){
    lapNo = n; vers = {};
    early.index=((n-1)*2)%destinations.length;
    dive.index=early.index+1;
    early.active=dive.active=n<=planets.length/2;
    hole.plan(n); if(hole.away) early.active=false;
    // Resolve the cues when reached so a late remote selection is honoured.
    for(const k of KEYS){ let v = Math.min(2, n - 1); if(n >= 4){ do v = Math.floor(rnd() * 3); while(v === lastVers[k]); } vers[k] = v; lastVers[k] = v; }
    vers.station = STATION_TEST != null ? Number(STATION_TEST) : n === 1 ? 0 : n === 2 ? 1 : rnd() < 0.5 ? 1 : 0;
    vers.eater = n === 3 || EATER_ALWAYS; if(vers.eater){ vers.whale = 0; eater.prepare(cam); } else if(eater.eaten){ eater.restore(); earthBack = true; }
    drifters.reset();
    vers.double = n >= 4 && rnd() < 0.2; vers.fish = n >= 2 && rnd() < 0.2; vers.hoops = n >= 4 && rnd() < 0.3; vers.wrong = n >= 3 && rnd() < 0.25;
    SECTORS[8].say = vers.sling === 1 ? 'Sprint: race your echo' : 'Sprint: break free';
    SECTORS[1].say = vers.sun === 2 ? 'Push: outrun the flare' : 'Push: skim the sun';
    SECTORS[7].say = vers.meteor === 2 ? 'Push: outrun the meteors' : null;
    flares.forEach(f => { f.visible = false; f.material.uniforms.uGrow.value = 0; }); sunLoops.forEach(l => { l.m.visible = vers.sun === 0; });
    curtainsWide.forEach(c => { c.visible = vers.aurora !== 2; }); curtainsTunnel.forEach(c => { c.visible = vers.aurora === 2; });
    poleGlow.visible = vers.ring === 2; hoops.forEach(h => { h.visible = vers.hoops; h.userData.done = false; });
    cues = [{s: 8, fn: dockScene},
      ...entryCues(early),
      {s: 230, fn(){ if(!early.active) sunScene(); }},
      {s: 246, fn(){ if(early.active && early.index===2) sfx.play('pr-flare',{vol:.75}); }},
      {s: 274, fn(){ if(early.active && early.index===4) sfx.play('pr-gate',{n:.75}); }},
      {s: 374, fn(){ if(early.active) sfx.play('pr-whoosh'); }},
      {s: 399, fn(){ if(early.active) sunScene(); }},
      {s: 60, fn(){ if(lapNo === 1){ say('astro', 1.5); spot(drifters.heroRing, 7, 14); } }},
      {s: 660, fn: cometScene}, {s: AT.crystal0 - 30, fn: crystalScene}, {s: 978, fn: bearScene}, {s: 1070, fn: auroraScene}, {s: AT.bridge - 22, fn: bridgeScene},
      {s: 1405, fn: ringScene},
      ...entryCues(dive),
      {s: 1700, fn(){ if(!dive.active) nebulaScene(); }},
      {s: 1758, fn(){ if(dive.active && dive.index===3) sfx.play('pr-whale',{vol:.7}); }},
      {s: 1764, fn(){ if(dive.active && dive.index===5) sfx.play('pr-chime',{n:1.25}); }},
      {s: 1778, fn(){ if(dive.active && dive.index===1) sfx.play('pr-gate',{n:1.5}); }},
      {s: 1862, fn(){ if(dive.active) sfx.play('pr-whoosh'); }},
      {s: 1940, fn: whaleScene}, {s: 1942, fn: stationAim}, {s: 1947, fn: eaterScene}, {s: 2090, fn: earthScene}, {s: 2125, fn: stationScene}, {s: 2235, fn: meteorScene}, {s: 2612, fn: slingScene}, {s: 2905, fn: gateScene}, {s: AT.warp, fn: warpScene}].map(c => Object.assign(c, {done: false}));
    log('Lap ' + n + ' · versions ' + JSON.stringify(vers));
  }
  laps.st.onLap = n => { hole.turn(); planLap(n); lapSign(); lapAt = clock; };
  function lapSign(){ const st = laps.st, best = st.newBest && st.last && st.last === st.best;
    drawSign('LAP ' + st.lap, st.last ? 'Last ' + fmt(st.last) + (best ? '  ·  BEST!' : st.best ? '  ·  best ' + fmt(st.best) : '') : 'Prism Run', best ? '#ffd54a' : null);
    if(best){ say('best', 1.5); for(let k = 0; k < 7; k++) later(1 + k * 0.45, () => { const q = at3(70 + rr(-6, 10), rr(-14, 14), rr(10, 20), {}), P = pick([pink, gold, cyan]); for(let j = 0; j < 70; j++){ const v = V(rr(-1, 1), rr(-1, 1), rr(-1, 1)).normalize().multiplyScalar(rr(6, 11)); P.add(q.x, q.y, q.z, v.x, v.y, v.z, rr(1.2, 2), 0.5, 0.15, 1); } sfx.play('pr-crackle', {pan: rr(-0.6, 0.6)}); }); }
  }

  // 1 · Dock
  function dockScene(){ const v = vers.dock; say('dock', 2.5);
    if(v === 1){ kit.banner('Cargo ship', 'Undocking overhead', 'cute'); let t = 0; ship.visible = true; spot(ship, 24, 16);
      act(dt => { t += dt; const q = at3(riderS() + 50, lerp(-120, 140, t / 16), 16 + Math.sin(t * 0.4) * 2, Q1); ship.position.set(q.x, q.y, q.z); M4.makeBasis(B1.set(-q.fx, -q.fy, -q.fz), B2.set(q.ux, q.uy, q.uz), B3.set(-q.rx, -q.ry, -q.rz)); ship.quaternion.setFromRotationMatrix(M4);
        if(t > 6 && t < 6.1) hear('pr-whoosh', q.x, q.z, {vol: 0.8}); if(t > 16){ ship.visible = false; return false; } }); }
    if(v === 2){ kit.banner('Hello!', 'An astronaut out for a float', 'cute'); let t = 0; astro.g.visible = true; astro.rod.visible = false; spot(astro.g, 3, 30);
      act(dt => { t += dt; const q = putOn(astro.g, 120, -7, 2.5 + Math.sin(t) * 0.4); astro.g.rotateY(Math.PI * 0.85); astro.arm.rotation.z = -2.4 + Math.sin(t * 7) * 0.5; if(track.ahead(120, riderS()) > 40 && track.ahead(120, riderS()) < 300){ astro.g.visible = false; return false; } }); }
  }
  // 2 · Solar Skim
  function sunScene(){ const v = vers.sun; say('sun', 4); kit.banner('Solar Skim', 'The sun up close', 'gold'); if(v === 0) spot(sun, SUN_R, 40);
    if(v === 1 || vers.double){ const list = vers.double ? flares : [flares[0]]; list.forEach((f, i) => { let t = -1; const s0 = (i ? AT.flare2 : AT.flare) - 110;
      act(dt => { const s = riderS(); if(t < 0 && s > s0 && s < s0 + 200){ t = 0; f.visible = true; if(!i){ kit.banner(vers.double ? 'Fire tunnel!' : 'Solar flare!', 'Ride under it', 'scary'); sfx.play('pr-flare'); say('flare', 1.5); takes.push({from: clock + 1.6, to: clock + 7, kind: 'flare', s: AT.flare}); } }
        if(t >= 0){ t += dt; const u = f.material.uniforms; u.uGrow.value = clamp(t / 3, 0, 1.06); u.uA.value = 1 - smooth(14, 18, t); if(Math.random() < dt * 30){ const q = at3(i ? AT.flare2 : AT.flare, rr(-30, 30), rr(20, 36), Q2); fire.add(q.x, q.y, q.z, rr(-2, 2), rr(-4, -1), rr(-2, 2), rr(1.5, 3), rr(1.5, 3), 0.3, 0.9); } if(t > 18){ f.visible = false; return false; } } }); }); }
    if(v === 2) later(4, () => { startChase('Flare', 'flare', 7.6, 632); kit.banner('Flare behind you!', 'Push to stay ahead', 'scary'); sfx.play('pr-flare'); say('chaseF', 1); });
  }
  // 3 · Comet Alley
  function cometScene(){ const v = vers.comet;
    if(v === 0){ kit.banner('Comet!', 'Make a wish', 'cute'); say('comet', 2); let t = 0; const s0 = riderS(), A = at3(s0 + 320, -380, 140, {}), B = at3(s0 + 160, 420, 70, {}); comet.visible = true; spot(comet, 12, 18); hear('pr-whoosh', A.x, A.z, {vol: 0.6});
      act(dt => { t += dt; const u = t / 16; comet.position.set(lerp(A.x, B.x, u), lerp(A.y, B.y, u), lerp(A.z, B.z, u)); const away = V(comet.position.x - SUN.x, comet.position.y - SUN.y, comet.position.z - SUN.z).normalize();
        for(let k = per(70, dt); k > 0; k--) glitter.add(comet.position.x + rr(-2, 2), comet.position.y + rr(-2, 2), comet.position.z + rr(-2, 2), away.x * rr(6, 14) + rr(-1, 1), away.y * rr(6, 14) - 1.5, away.z * rr(6, 14) + rr(-1, 1), rr(3, 6), rr(2, 4), rr(4, 9), 0.7);
        if(t > 7 && t < 20) for(let k = per(40, dt); k > 0; k--){ const q = at3(riderS() + rr(-5, 40), rr(-14, 14), rr(6, 16), Q2); glitter.add(q.x, q.y, q.z, rr(-0.4, 0.4), -rr(0.8, 1.6), rr(-0.4, 0.4), rr(4, 7), 0.18, 0.1, 0.9); }
        if(t > 20){ comet.visible = false; return false; } }); }
    if(v === 1){ kit.banner('Asteroid crash!', 'Heads up', 'scary'); let t = 0; const C = at3(riderS() + 150, 55, 22, {}), a = mesh(ROCK, rockMat, scene, 0, 0, 0, 7), b = mesh(ROCK, rockMat, scene, 0, 0, 0, 5), frag = []; spot(a, 14, 5);
      act(dt => { t += dt; const u = Math.min(1, t / 5); a.position.set(C.x - 80 * (1 - u), C.y + 20 * (1 - u), C.z); b.position.set(C.x + 70 * (1 - u), C.y - 10 * (1 - u), C.z + 20 * (1 - u)); a.rotation.x += dt; b.rotation.y += dt * 1.4;
        if(t >= 5 && !frag.length){ scene.remove(a); scene.remove(b); kit.flash(0.35); hear('pr-boom', C.x, C.z, {vol: 1}); say('crash', 0.8); const tg = at3(riderS() + 40, 0, 3, {});
          for(let k = 0; k < 14; k++){ const m = mesh(ROCK, rockMat, scene, C.x, C.y, C.z, rr(0.6, 2)); const d = k < 5 ? V(tg.x - C.x + rr(-10, 10), tg.y - C.y + rr(2, 8), tg.z - C.z + rr(-10, 10)).normalize().multiplyScalar(rr(18, 26)) : V(rr(-1, 1), rr(-1, 1), rr(-1, 1)).normalize().multiplyScalar(rr(8, 20)); frag.push({m, d}); }
          for(let k = 0; k < 160; k++){ const d = V(rr(-1, 1), rr(-1, 1), rr(-1, 1)).normalize().multiplyScalar(rr(4, 16)); (k % 3 ? dust : fire).add(C.x, C.y, C.z, d.x, d.y, d.z, rr(1, 2.5), rr(1, 3), rr(3, 6), 0.8); } }
        frag.forEach(f => { f.m.position.addScaledVector(f.d, dt); f.m.rotation.x += dt * 2; f.m.rotation.z += dt; });
        if(t > 13){ frag.forEach(f => scene.remove(f.m)); scene.remove(a); scene.remove(b); return false; } }); }
    if(v === 2){ kit.banner('Ice blizzard!', 'Through the comet’s tail', 'cute'); say('ice', 2); let t = 0;
      act(dt => { t += dt; const k0 = smooth(0, 3, t) * (1 - smooth(16, 20, t)); for(let k = per(320 * k0, dt); k > 0; k--){ const q = at3(riderS() + rr(30, 70), rr(-16, 16), rr(-4, 14), Q2); ice.add(q.x, q.y, q.z, -q.fx * rr(18, 28) + rr(-2, 2), -q.fy * 20 + rr(-1, 1), -q.fz * rr(18, 28) + rr(-2, 2), rr(2, 3), rr(0.12, 0.28), 0.1, 0.9); } if(t > 20) return false; }); }
    if(vers.fish){ let t = 0; astro.g.visible = true; astro.rod.visible = true; const rk = mesh(ROCK, rockMat, scene, 0, 0, 0, 2.6); spot(astro.g, 3, 30);
      act(dt => { t += dt; const q = at3(790, 11, 1.5, Q1); rk.position.set(q.x, q.y, q.z); astro.g.position.set(q.x + q.ux * 2.2, q.y + q.uy * 2.2, q.z + q.uz * 2.2); orient(astro.g, q); astro.g.rotateY(Math.PI / 2); astro.arm.rotation.z = -0.4;
        if(track.ahead(760, riderS()) < 30 && !astro.g.userData.said){ astro.g.userData.said = true; say('fish', 0); }
        if(track.ahead(790, riderS()) > 40 && track.ahead(790, riderS()) < 400){ astro.g.visible = false; astro.g.userData.said = false; scene.remove(rk); return false; } }); }
  }
  // the crystal asteroid: every lap; the crystals answer your pedalling
  function crystalScene(){ const v = vers.crystal; kit.banner('Crystal Hollow', v === 2 ? 'Every colour at once' : v === 1 ? 'The crystals follow your legs' : 'Ride through the geode', 'cute'); say('crystal', 3); }
  // 4 · Aurora Climb
  function auroraScene(){ const v = vers.aurora; kit.banner('Aurora Climb', v === 2 ? 'Into the lights' : 'Up to the bridge', 'cute'); say('aurora', 3);
    if(v >= 1){ let t = 0, beep = 0; saucer.g.visible = true; spot(saucer.g, 6, 22); saucer.beam.visible = v === 2; saucer.cow.visible = v === 2; later(4, () => { kit.banner(v === 2 ? 'Is that a cow?' : 'UFO!', v === 2 ? 'Beam her down!' : 'It’s pacing you', 'cute'); say(v === 2 ? 'cow' : 'ufo', 1); });
      act(dt => { t += dt; const leave = smooth(22, 28, t), q = at3(riderS() + 24 - leave * 10, 8 + Math.sin(t * 0.7) * 2, 6.5 + Math.sin(t * 1.3) * 1.2 + leave * 160, Q1); saucer.g.position.set(q.x, q.y, q.z); orient(saucer.g, q); saucer.g.rotateY(t * 1.2);
        saucer.lights.forEach((m, i) => m.material.color.setHSL((i / 12 + t * 0.5) % 1, 1, 0.6)); if(v === 2){ saucer.cow.rotation.y += dt * 1.5; saucer.cow.position.y = -7 + Math.sin(t * 1.4) * 0.6; saucer.beam.material.uniforms.uT.value = t; }
        if((beep -= dt) < 0 && t < 22){ beep = v === 2 ? 3.4 : 2.2; sfx.play(v === 2 && beep > 3 && rnd() < 0.5 ? 'pr-moo' : 'pr-beep', {vol: 0.7}); }
        if(t > 28){ saucer.g.visible = false; return false; } }); }
  }
  // the bridge, high over the start straight: a look from the side
  function bridgeScene(){ say('bridge', 1.4); takes.push({from: clock + 1.2, to: clock + 6.2, kind: 'bridge'}); }
  // 5 · Ring Dive
  function ringScene(){ const v = vers.ring; kit.banner('Ring Dive', 'Corkscrew through the rings', 'gold'); later(9, () => say('rings', 0)); if(v !== 1) spot(ringPlanet, 76, 40);
    if(v === 1){ let t = 0; moon.visible = true; spot(moon, 20, 34); later(3, () => { kit.banner('A moon!', 'The rings ripple', 'cute'); say('moon', 1); });
      act(dt => { t += dt; const a = -1.2 + t * 0.05, p = V(Math.cos(a) * 260, 0, Math.sin(a) * 260).applyQuaternion(ringPlanet.quaternion).add(RP); moon.position.copy(p).addScaledVector(RNORM, 60); ringU.uWave.value = smooth(0, 4, t) * (1 - smooth(30, 36, t)); if(t > 36){ moon.visible = false; return false; } }); }
    if(v === 2){ later(5, () => { kit.banner('Lightning!', 'A storm on the dark side', 'scary'); say('storm', 1); }); let t = 0; act(dt => { t += dt; planetU.uFlash.value = Math.random() < 0.08 ? 1 : planetU.uFlash.value * 0.85; if(t > 40){ planetU.uFlash.value = 0; return false; } }); }
  }
  // 6 · Nebula Garden
  function nebulaScene(){ const v = vers.nebula; kit.banner('Nebula Garden', v === 2 ? 'A jelly bloom' : 'Drift with the jellies', 'cute'); say(v === 2 ? 'bloom' : 'jelly', 3);
    const js = []; for(let k = 0; k < 6; k++){ const j = grab('jelly'); js.push({j, s: 1730 + k * 34 + rr(-8, 8), off: (k % 2 ? 1 : -1) * rr(12, 26), up: rr(2, 18), sc: rr(1.6, 3), ph: rr(0, TAU)}); }
    if(v === 1){ const j = grab('jelly'); js.push({j, s: 1830, off: 0, up: 9.5, sc: 6, ph: 0, big: true}); spot(j.g, 9, 40); later(6, () => { kit.banner('The big one', 'Ride under it', 'cute'); say('big', 1); }); }
    let t = 0; if(v !== 1) spot(js[1].j.g, 4, 30);
    act(dt => { t += dt; js.forEach(o => { const q = at3(o.s + Math.sin(t * 0.2 + o.ph) * 4, o.off + Math.sin(t * 0.3 + o.ph) * 2, o.up + Math.sin(t * 0.8 + o.ph) * 1.4 + t * 0.05, Q1); o.j.g.position.set(q.x, q.y, q.z); o.j.g.scale.setScalar(o.sc); o.j.update(dt, t, o.ph);
        const response=Math.min(1,resonance.resonance(o.s,false)+resonance.resonance(o.s,true));
        o.j.bell.material.uniforms.uA.value=1+.62*response;
        o.j.bell.scale.y*=1+.22*response;
        if(o.big && !o.rung && track.ahead(o.s - 2, riderS()) < 4){ o.rung = true; sfx.play('pr-chime', {n: 0.75}); for(let k = 0; k < 90; k++) bloom.add(q.x + rr(-6, 6), q.y - rr(0, 6), q.z + rr(-6, 6), rr(-1, 1), rr(-1.5, 0.5), rr(-1, 1), rr(2, 4), rr(0.2, 0.5), 0.1, 1); } });
      if(v === 2) for(let k = per(90, dt); k > 0; k--){ const q = at3(riderS() + rr(-10, 80), rr(-40, 40), rr(-25, -8), Q2); bloom.add(q.x, q.y, q.z, rr(-0.3, 0.3), rr(2.5, 5), rr(-0.3, 0.3), rr(6, 10), rr(0.3, 0.8), rr(0.2, 0.5), 0.9); }
      if(riderS() > 1950 || riderS() < 1600){ js.forEach(o => give('jelly', o.j)); return false; } });
  }
  // 7 · Whale Deep
  // a whale goes where its path says and faces the way it is moving; roll is in radians about its own length
  const WV = V(), WD = V(), WU = V(), WX = V(), WQ = {}, whaleLook = {k: 0, want: 0, p: V()}; let riderV = 0;
  const pathOf = keys => { const f = [1, 2, 3, 4].map(i => monotone(keys.map(k => [k[0], k[i] || 0]))); return (t, o) => { o.ds = f[0](t); o.off = f[1](t); o.up = f[2](t); o.roll = f[3](t); return o; }; };
  function swimTo(w, q, dt, sc, roll){ const st = w.st || (w.st = {p: V(), d: V(), ok: false, sp: 0});
    WV.set(q.x, q.y, q.z); if(!st.ok){ st.p.copy(WV); st.d.set(q.fx, q.fy, q.fz); st.ok = true; st.sp = 6; }
    if(dt > 0){ WD.copy(WV).sub(st.p).divideScalar(dt); const sp = WD.length(); st.sp += (sp - st.sp) * Math.min(1, dt * 3); WD.x += q.fx * 5; WD.y += q.fy * 5; WD.z += q.fz * 5;   // it leans into a move more than it turns to face it
      if(WD.lengthSq() > 1) st.d.lerp(WD.normalize(), Math.min(1, dt * 2.4)).normalize(); }
    st.p.copy(WV); w.g.position.copy(WV); WD.copy(st.d).negate(); WU.set(q.ux, q.uy, q.uz); WX.crossVectors(WU, WD); if(WX.lengthSq() < 0.002) WX.set(q.rx, q.ry, q.rz); WX.normalize(); WU.crossVectors(WD, WX).normalize();
    M4.makeBasis(WX, WU, WD); w.g.quaternion.setFromRotationMatrix(M4); if(roll) w.g.rotateZ(roll); w.g.scale.setScalar(sc);
    return st; }
  const swimHow = (w, dt, t, k) => { const sp = w.st.sp; w.update(dt, t, clamp(0.5 + sp / 13, 0.5, 1.6) * (k || 1), clamp(0.45 + sp / 11, 0.6, 2)); };
  // stardust: a trail off the flukes, a blow from the top of the head, a shower off the whole of it
  function wake(w, dt, rate, sc){ if(w.st.sp < 1.5) return; for(const nm of ['flukeL', 'flukeR']){ w.point(nm, WV); for(let k = per(rate, dt); k > 0; k--) glitter.add(WV.x + rr(-0.4, 0.4) * sc, WV.y + rr(-0.2, 0.2) * sc, WV.z + rr(-0.4, 0.4) * sc, rr(-0.5, 0.5), rr(-0.5, 0.5), rr(-0.5, 0.5), rr(2.2, 4), 0.07 * sc, 0.02 * sc, 0.9); } }
  function blow(w, n, sc){ w.point('blow', WV); WU.set(0, 1, 0).applyQuaternion(w.g.quaternion); for(let k = 0; k < n; k++){ const sp = rr(1, 2.2) * sc; cyan.add(WV.x, WV.y, WV.z, WU.x * sp + rr(-0.3, 0.3) * sc, WU.y * sp + rr(-0.3, 0.3) * sc, WU.z * sp + rr(-0.3, 0.3) * sc, rr(0.9, 1.9), 0.1 * sc, 0.5 * sc, 0.75); } }
  function shower(w, dt, rate, sc){ const p = w.g.position; for(let k = per(rate, dt); k > 0; k--) glitter.add(p.x + rr(-2.4, 2.4) * sc, p.y + rr(-0.6, 0.6) * sc, p.z + rr(-2.4, 2.4) * sc, rr(-1, 1), rr(-3.5, -0.8), rr(-1, 1), rr(2.5, 4.5), rr(0.25, 0.6), 0.08, 1); }
  // a song: the sound, the band of light down its body, and rings of light spreading from its head
  function sing(w, n, size, vol, col){ sfx.play('pr-song', {n, vol: vol ?? 1}); w.sing(1, n === 3 ? 1.2 : 0.6); w.point('head', WV); for(let k = 0; k < 3; k++) starWhales.ring(WV, size * (1 - k * 0.12), col ?? 0x66eeff, 3.4, null, k * 0.45, 0.7); }
  function whaleScene(){ const v = vers.whale; kit.banner('Whale Deep', 'The road turns to glass', 'cute'); sfx.play('pr-song', {n: 2, vol: 0.55}); let t = 0;
    const rate = () => clamp(riderV / 6.5, 1, 1.8), out = (s, list) => { if(s > 2245 || s < 1900){ list.forEach(w => give('whale', w)); return true; } };
    // lap 1: it comes up from under the glass, looks you in the eye and sings, rolls right over the road in a shower of stardust, and swims off toward the Earth
    if(v === 0){ const w = grab('whale'), SC = 7, path = pathOf([[0, -40, 2, -10.5, 0], [5, 18, 0, -10, 0], [9, 46, -8, -7, 0.15], [13, 38, -17, 3, 0.45], [19, 33, -15.5, 4, 0.3], [23, 38, -7, 10.5, -1.5], [26.5, 40, 5, 12, -3.7], [30, 44, 19, 6, -TAU], [35, 80, 27, 9, -TAU], [41, 160, 40, 22, -TAU], [47, 300, 60, -40, -TAU]]);
      w.st = null; w.tint(0); const did = {}, once = (k, at) => { if(t >= at && !did[k]){ did[k] = 1; return true; } };
      act(dt => { const s = riderS(), fl = vers.eater ? Math.max(0, t - 5) : 0; t += dt * (fl ? 1 : rate()); const o = path(Math.min(t, fl ? 9 + fl * 0.4 : 99), WQ);
        swimTo(w, at3(s + o.ds + fl * fl * 11, o.off - fl * 3, o.up + fl * fl * 4, Q1), dt, SC, o.roll); swimHow(w, dt, clock, 1 + fl * 0.4); wake(w, dt, 34, SC);
        if(!fl){ whaleLook.want = smooth(8, 12.5, t) * (1 - smooth(32, 38, t)) * 0.5; whaleLook.p.copy(w.g.position);
          if(once('under', 2.5)) say('under', 0);
          if(once('hello', 13.2)){ kit.banner('A star whale', 'It sings in light', 'gold'); sing(w, 0, 46); say('whale', 1.2); spot(w.g, 14, 24); }
          if(once('blow', 16.4)) sfx.play('pr-whoosh', {vol: 0.5}); if(t > 16.4 && t < 17.6) blow(w, per(160, dt), SC);
          if(once('roll', 22.2)){ sing(w, 1, 40); say('roll', 2.2); } if(t > 22.5 && t < 31) shower(w, dt, 170, SC);
          if(once('bye', 35)){ kit.banner('Homeward', 'It is heading for the Earth', 'cute'); sing(w, 2, 90, 0.8); say('bye', 1.5); } }
        if(t > 48 || fl > 5 || out(s, [w])){ give('whale', w); return false; } }); }
    // lap 2: a pod swims by in line, singing to each other, while the calf comes over to loop round you
    if(v === 1){ const pod = [grab('whale'), grab('whale'), grab('whale')], calf = grab('whale'), SCS = [6.2, 5.2, 4.6], all = pod.concat(calf), did = {}, once = (k, at) => { if(t >= at && !did[k]){ did[k] = 1; return true; } };
      const path = pathOf([[0, -34, -24, 9, 0], [7, 34, -25, 5, 0], [15, 46, -22, 4, 0.15], [23, 52, -4, 13, 0], [29, 56, 24, 8, -0.15], [37, 115, 40, 13, 0], [46, 260, 62, 22, 0]]);
      pod.forEach((w, i) => { w.st = null; w.tint(i); }); calf.st = null; calf.tint(3); const CQ = {};
      act(dt => { const s = riderS(); t += dt * rate();
        pod.forEach((w, i) => { const o = path(t - i * 1.6, WQ); swimTo(w, at3(s + o.ds + i * 9, o.off - i * 5 * (1 - smooth(20, 30, t)), o.up - i * 3.5 + Math.sin(clock * 0.3 + i * 2) * 1.5, Q1), dt, SCS[i], o.roll); swimHow(w, dt, clock + i * 3); wake(w, dt, 14, SCS[i]); });
        // the calf: with its mother, then over to you for a few loops, then called back
        const play = smooth(5, 9, t) * (1 - smooth(25, 30, t)), a = t * 0.62, m = path(t + 0.8, CQ), q = at3(s + lerp(m.ds - 9, 17, play), lerp(m.off + 7, Math.cos(a) * 8.5, play), lerp(m.up - 4, 2.6 + Math.sin(a) * 8.5, play), Q2);
        swimTo(calf, q, dt, 1.9, play * Math.sin(a * 2) * 0.5); swimHow(calf, dt, clock * 1.3, 1.25); wake(calf, dt, 18, 1.9);
        whaleLook.want = smooth(3, 7, t) * (1 - smooth(30, 36, t)) * 0.3; whaleLook.p.copy(pod[0].g.position).lerp(calf.g.position, 0.5);
        if(once('pod', 3)){ kit.banner('A pod of star whales', 'With a calf!', 'gold'); say('pod', 1); spot(pod[0].g, 14, 26); }
        if(once('s0', 5)) sing(pod[0], 0, 44); if(once('s1', 8.2)) sing(pod[1], 1, 36, 0.8, 0xffc070); if(once('s2', 10.4)) sing(pod[2], 1, 32, 0.7, 0x70ffc0);
        if(once('c1', 12)){ sing(calf, 3, 12, 0.9, 0xff9ae0); say('calf', 0.8); spot(calf.g, 4, 12); } if(once('c2', 18)){ sing(calf, 3, 12, 0.9, 0xff9ae0); blow(calf, 40, 1.9); }
        if(once('call', 24.5)){ kit.banner('Time to go', 'Its mother is calling', 'cute'); sing(pod[0], 1, 50); } if(once('ans', 26.5)) sing(calf, 3, 12, 0.9, 0xff9ae0);
        if(once('bye', 36)){ sing(pod[0], 2, 90, 0.8); later(1.4, () => sing(pod[1], 2, 70, 0.4, 0xffc070)); }
        if(t > 48 || out(s, all)){ all.forEach(w => give('whale', w)); return false; } }); }
    // later laps: the big one. It passes under the glass, then breaches right over the road
    if(v === 2){ const w = grab('whale'), SC = 10, path = pathOf([[0, 90, 4, -15, 0], [9, 22, 0, -14, 0], [15, 12, -24, -17, 0], [18, 26, -40, -13, 0.3], [21.2, 31, 0, 27, 1.7], [24.4, 36, 40, -13, 3.14], [31, 110, 70, -36, 3.14]]);
      w.st = null; w.tint(0); let above = false; const did = {}, once = (k, at) => { if(t >= at && !did[k]){ did[k] = 1; return true; } };
      act(dt => { const s = riderS(); t += dt * rate(); const o = path(t, WQ), q = at3(s + o.ds, o.off, o.up, Q1); swimTo(w, q, dt, SC, o.roll); swimHow(w, dt, clock, t > 17 && t < 25 ? 1.4 : 1); wake(w, dt, 30, SC);
        if(once('under', 4)){ kit.banner('Under the glass…', 'Something huge', 'cute'); sing(w, 2, 60, 1); say('under', 1); }
        const up = o.up > -1; if(up !== above && t > 17){ above = up; const r = at3(s + o.ds, o.off, 0.2, Q2); WV.set(r.x, r.y, r.z); WD.set(r.ux, r.uy, r.uz); for(let k = 0; k < 3; k++) starWhales.ring(WV, 90 - k * 16, 0x9fe8ff, 2.8, WD, k * 0.3, 0.9);
          hear('pr-boom', r.x, r.z, {vol: 0.6}); for(let k = 0; k < 160; k++) glitter.add(r.x + rr(-9, 9), r.y, r.z + rr(-9, 9), rr(-6, 6), rr(4, 16) * (up ? 1 : 0.6), rr(-6, 6), rr(1.6, 3.2), rr(0.3, 0.7), 0.1, 1);
          if(up){ kit.banner('BREACH!', 'Starlight shower', 'gold'); say('breach', 0.6); sing(w, 0, 70); takes.push({from: clock, to: clock + 5.5, kind: 'breach'}); } }
        if(above) shower(w, dt, 420, SC * 0.6);
        if(t > 32 || out(s, [w])){ give('whale', w); return false; } }); }
  }
  // the living Earth, after the whales have had their moment
  function earthScene(){ if(!earth.group.visible || vers.eater) return; spot(earth.group, 260, 30);
    if(earthBack){ earthBack = false; kit.banner('Earth is back', 'Good as new. Don’t ask.', 'cute'); say('earthBack', 2.5); return; }
    kit.banner('Earth', 'A living planet: watch the oceans swirl', 'cute'); say('earth', 2.5); }
  // lap 3: the World-Eater. It keeps its own time (world-eater.js); here its big moments get a camera shot and a word from the rider
  function eaterScene(){ if(!vers.eater || eater.on) return; eater.start(riderS()); spot(eater.eye, 420, 50); }
  /* the space station: brought round its orbit so that it comes over the Earth's edge as you reach the end of Whale Deep, then seen from close by.
     Lap 1 (and some later laps): a fly-past. Lap 2 (and others): hold a steady pace for five seconds and the crew answers: a spacewalker waves, then the view from the Cupola.
     Nothing is lost by missing it. */
  const stCam = {p: V(), l: V(), u: V(), f: 42, on: null, was: false}, SX = V(), SY = V(), SZ = V(), SL = V(), SS = V(), SP = V(), SM = new T.Matrix4(), ASTRO_K = 0.4;
  function stationAim(){ if(vers.eater) return; STATION.aim(STATION.nearest(vec(fr(2110, {}))) - 0.8, 185 / Math.max(riderV, 3));
    act(() => { const s = riderS(); if(s > 2124 || s < 1930) return false; STATION.eta((2125 - s) / Math.max(riderV, 2.5)); }); }
  function stationShot(shot, age){ STATION.axes(SX, SY, SZ); const S = STATION.size, P = STATION.pos, k = S / 109;
    if(shot === 0){   // from above on the sunny side, drifting round it, the Earth turning below
      const sg = earthSun.dot(SZ) < 0 ? -1 : 1, a = 0.5 - age * 0.085;   // ahead of it or behind, whichever side the sun is on, so the truss lies across the picture
      stCam.p.copy(P).addScaledVector(SZ, sg * Math.cos(a) * 0.8 * S).addScaledVector(SX, Math.sin(a) * 0.8 * S).addScaledVector(SY, 0.72 * S); stCam.l.copy(P).addScaledVector(SY, -0.06 * S); stCam.u.copy(SY); stCam.f = 44; }
    else if(shot === 1){   // the spacewalker by the truss
      STATION.point('walk', SP); stCam.l.copy(SP).addScaledVector(SZ, -1.2 * k).addScaledVector(SY, 0.5 * k).addScaledVector(SX, -1.2 * k); stCam.p.copy(stCam.l).addScaledVector(SZ, (-4.6 + age * 0.2) * k).addScaledVector(SY, 2.0 * k).addScaledVector(SX, (3.6 - age * 0.3) * k); stCam.u.copy(SY); stCam.f = 50; }
    else {   // looking straight down through the Cupola
      STATION.point('cupola', stCam.p); stCam.l.copy(EARTH); stCam.u.copy(SZ).negate(); stCam.f = 80; } }
  function stationScene(){ if(vers.eater || !earth.group.visible || !STATION.group.visible) return; spot(STATION.group, STATION.radius, 26); sfx.play('pr-radio');
    if(vers.station !== 1){ kit.banner('The space station', lapNo === 1 ? 'People live up there' : 'Sixteen sunrises a day', 'cute'); say('station', 1.0); takes.push({from: clock + 3.4, to: clock + 9.6, kind: 'station', shot: 0}); return; }
    kit.banner('Station overhead', 'Hold a steady pace to hail it', 'gold'); let hold = 0, ref = riderV, lit = 0;
    act(dt => { const s = riderS(); if(s > 2182 || s < 2100) return false;
      const ok = riderV > 2.5 && Math.abs(riderV - ref) < ref * 0.1; ref = lerp(ref, riderV, Math.min(1, dt * 0.7)); hold = ok ? hold + dt : Math.max(0, hold - dt * 3);
      const n = Math.floor(hold); if(n > lit){ sfx.play('pr-gate', {n: [1, 1.125, 1.25, 1.5, 2][Math.min(4, n - 1)]}); STATION.flash(0.5); } lit = n;
      if(hold >= 5){ hailed(); return false; } }); }
  function hailed(){ kit.banner('They saw you!', 'The crew waves back', 'gold'); sfx.play('pr-radio', {n: 1}); STATION.flash(6);
    takes.push({from: clock + 1.3, to: clock + 5.6, kind: 'station', shot: 1}, {from: clock + 5.6, to: clock + 10.4, kind: 'station', shot: 2});
    later(5.8, () => kit.banner('The Cupola', 'Their window on the world', 'cute')); later(11, () => say('hail', 0));
    // the spacewalker: floating by the front of the truss, waving
    let t = 0; astro.rod.visible = false; astro.g.scale.setScalar(ASTRO_K);
    act(dt => { t += dt; STATION.axes(SX, SY, SZ); const k = STATION.size / 109; STATION.point('walk', SP); astro.g.visible = t > 1.2 && t < 5.7;
      astro.g.position.copy(SP).addScaledVector(SZ, -1.9 * k).addScaledVector(SX, -1.2 * k).addScaledVector(SY, (-0.7 + Math.sin(t * 0.9) * 0.1) * k); SS.copy(SZ).negate(); SL.crossVectors(SY, SS); SM.makeBasis(SL, SY, SS); astro.g.quaternion.setFromRotationMatrix(SM); astro.g.rotateY(Math.PI + 0.5);
      astro.arm.rotation.z = -2.4 + Math.sin(t * 7) * 0.5; if(t > 5.8){ astro.g.visible = false; astro.g.scale.setScalar(1.6); return false; } }); }

  eater.onBeat = name => { if(name === 'eyes'){ takes.push({from: clock + 0.2, to: clock + 6.5, kind: 'eater'}); say('eater1', 1.6); }
    if(name === 'grab') say('eater2', 1.2); if(name === 'gulp') takes.push({from: clock, to: clock + 8, kind: 'eater'}); if(name === 'gone') say('eater3', 0.4); };
  // a herd of water bears crosses the road at the end of Comet Alley
  function bearScene(){ spot(drifters.heroBear, 5, 16); say('bears', 1.2); if(lapNo <= 2) kit.banner('Water bears!', lapNo === 1 ? 'Tardigrades: tough enough to live in space' : 'Mind the herd', 'cute'); }
  // 8 · Meteor Storm
  function meteorScene(){ const v = vers.meteor; kit.banner('Meteor Storm', v === 2 ? 'They’re right behind you' : 'Shooting stars everywhere', v === 2 ? 'scary' : 'cute'); say(v === 2 ? 'chaseM' : 'meteor', 2);
    let t = 0, next = 0; act(dt => { t += dt; if((next -= dt) < 0 && t < 38){ next = v === 0 ? rr(0.8, 1.8) : rr(0.6, 1.3); fireMeteor(v); } if(t > 40 || riderS() > 2610) return false; });
    if(v === 2) later(3, () => startChase('Meteors', 'meteor', 7.6, 2600));
  }
  function fireMeteor(v){ const m = meteors.find(x => !x.live); if(!m) return; const s = riderS(), close = v >= 1 && rnd() < 0.6;
    const tgt = close ? at3(s + rr(25, 80), rr(-14, 14), rr(-6, 4), {}) : at3(s + rr(120, 400), rr(-300, 300), rr(-60, 80), {}), from = V(tgt.x + rr(-80, 80), tgt.y + rr(90, 160), tgt.z + rr(-80, 80));
    m.live = true; m.t = 0; m.dur = close ? rr(1.4, 2) : rr(2, 3.5); m.a = from; m.b = vec(tgt); m.close = close; m.m.visible = true; if(close) hear('pr-whoosh', tgt.x, tgt.z, {vol: 0.9}); }
  function meteorsStep(dt){ meteors.forEach(m => { if(!m.live) return; m.t += dt; const u = Math.min(1, m.t / m.dur); m.m.position.lerpVectors(m.a, m.b, u);
    for(let k = per(m.close ? 120 : 50, dt); k > 0; k--) fire.add(m.m.position.x + rr(-0.5, 0.5), m.m.position.y + rr(-0.5, 0.5), m.m.position.z + rr(-0.5, 0.5), rr(-1, 1), rr(-1, 1), rr(-1, 1), rr(0.8, 1.6), m.close ? rr(1.2, 2.2) : rr(2, 4), 0.2, 0.8);
    if(u >= 1){ m.live = false; m.m.visible = false; if(m.close){ boom(m.b, 1); if(rnd() < 0.4) say('impact', 0.3); } } }); }
  function boom(p, k){ for(let j = 0; j < 120 * k; j++){ const d = V(rr(-1, 1), rr(-1, 1), rr(-1, 1)).normalize().multiplyScalar(rr(4, 18)); (j % 3 ? fire : dust).add(p.x, p.y, p.z, d.x, d.y, d.z, rr(0.6, 1.6), rr(0.8, 2), rr(2, 5), 0.9); }
    hear('pr-boom', p.x, p.z, {vol: k}); const d = Math.hypot(p.x - rider.x, p.z - rider.z); if(d < 60) shake = Math.max(shake, 0.5 * (1 - d / 60)); }
  // 9 · Slingshot
  function slingScene(){ const v = vers.sling; kit.banner('Slingshot', v === 1 ? 'Race your echo' : 'Sprint: break free', 'scary'); say(v === 1 ? 'echo' : 'hole', v === 1 ? 6 : 2); spot(bhGroup, 60, 26);
    if(v === 1 && makeGhost()){ ghost.visible = true; spot(ghost, 3, 24); let t = 0; act(dt => { t += dt; if(riderS() > 2890 || riderS() < 2500){ ghost.visible = false; return false; } }); }
    if(v === 2){ let t = 0; later(4, () => kit.banner('Torn to dust', 'Asteroids spiral in', 'scary'));
      act(dt => { t += dt; if(t < 24) for(let k = per(60, dt); k > 0; k--){ const a = rr(0, TAU), r = rr(120, 170); dust.add(BH.x + Math.cos(a) * r, BH.y + rr(-12, 12), BH.z + Math.sin(a) * r, -Math.sin(a) * 30, 0, Math.cos(a) * 30, rr(5, 9), rr(1.2, 3), 0.3, 0.9); } if(t > 30) return false; }); }
  }
  // 10 · Warp Gate
  function gateScene(){ gateLit = 0; gateOn = 0; kit.banner('Warp Gate', 'Hold your pace to light the rings', 'gold'); say('gate', 2); }
  function warpScene(){ const full = gateLit >= 4, wrong = vers.wrong;
    warp = {t: 0, full, wrong, v: wrong ? 21 : full ? 44 : 36}; tunnel.visible = !wrong; tunnelU.uCycle.value = vers.gate >= 1 || full ? 1 : 0; sfx.play('pr-warp', {vol: full ? 1.2 : 1}); kit.flash(0.5); say('warp', 0.4);
    if(full) kit.banner('Full warp!', 'Every ring lit', 'gold');
    if(wrong){ kit.banner('Wrong turn!', 'Somewhere very silly', 'cute'); say('ducks', 1); ducks.sea.visible = true; ducks.list.forEach(d => { d.g.visible = true; d.side = rnd() < 0.5 ? -1 : 1; d.off = rr(9, 40); d.ds = rr(-20, 120); }); }
  }

  /* ---------- chases: something behind you; hold the target and it hangs back ---------- */
  function startChase(name, kind, need, until){ chase = {name, kind, need, until, gap: 28, hitT: -9, t: 0}; }
  function chaseStep(dt, v){ if(!chase) return; const c = chase, s = riderS() - (duoOn() ? Math.abs(pairD) / 2 : 0); c.t += dt;   // in Prism Duo it chases whichever of you is behind
    if(s >= c.until || s < c.until - 700){ chase = null; threat.hidden = true; heartLevel = 0; fireWall.visible = false; kit.banner('Escaped!', '', 'gold'); say('escaped', 0.5); return; }
    c.gap = clamp(c.gap + (v - c.need) * dt * 0.9, 2, 42);
    if(c.gap < 4.5 && clock - c.hitT > 5){ c.hitT = clock; c.gap = 15; kit.flash(0.7); shake = 0.6; kit.banner(c.kind === 'flare' ? 'Singed!' : 'Ouch!', 'Keep pushing', 'scary'); say('singed', 0.3); }
    heartLevel = smooth(18, 4, c.gap); const tx = c.name + ' ' + Math.round(c.gap) + ' m behind'; threat.hidden = false; if(threat.textContent !== tx) threat.textContent = tx; threat.dataset.hot = c.gap < 8 ? '1' : '0';
    if(c.kind === 'flare'){ const q = putOn(fireWall, s - c.gap, 0, 8); fireWall.visible = true; fireWall.material.uniforms.uGrow.value = 1.2; for(let k = per(160, dt); k > 0; k--){ const p = at3(s - c.gap + rr(-2, 2), rr(-13, 13), rr(0, 16), Q2); fire.add(p.x, p.y, p.z, q.fx * rr(2, 6), rr(1, 4), q.fz * rr(2, 6), rr(0.6, 1.2), rr(1.5, 3), 0.3, 0.9); } }
    if(c.kind === 'meteor' && Math.random() < dt * 2.2){ const p = at3(s - c.gap + rr(-3, 3), rr(-8, 8), rr(-2, 3), {}); boom(vec(p), 0.7); }
  }

  /* ---------- entering and leaving the tab ---------- */
  const bike = kit.bike, mmapWrap = $('mmap');
  function enter(){ scene.add(bike); bike.visible = true; camInit = false; planLap(laps.st.lap); prevS = laps.st.s; lapSign();
    if(duoOn()){ mountRower(); skiff.g.visible = true; duoShown = 0; drawSign('PRISM DUO', 'Lap ' + laps.st.lap); kit.banner('Prism Duo', 'Bike on the road · the rower flies the ship', 'gold'); } else { unmountRower(); skiff.g.visible = false; tow.visible = false; }
    log('Course open' + (duoOn() ? ' (Prism Duo)' : '')); }
  function leave(){ kit.scene.add(bike); bike.quaternion.identity(); bike.scale.setScalar(1); skiff.g.scale.setScalar(1); bike.visible = true; (kit.bOwn || []).forEach(m => { m.visible = !m.userData.off; }); unmountRower(); skiff.g.visible = false; tow.visible = false; pairD = 0; threat.hidden = true; S.circ = null; chase = null; heartLevel = 0; hole.leave(); }
  // a new ride starts with an empty stage
  function clearScenes(){ actors.length = 0; timers.length = 0; takes.length = 0; spots.length = 0; cineDir.reset(); inUse.forEach((k, c) => { scene.remove(c.g); stock[k].push(c); }); inUse.clear(); chase = null; warp = null; threat.hidden = true; heartLevel = 0; eater.stop(); drifters.reset(); starWhales.clear(); whaleLook.want = 0; astro.g.scale.setScalar(1.6); STATION.cupola.visible = false;
    [ship, astro.g, saucer.g, comet, moon, fireWall, tunnel, ducks.sea].forEach(o => { o.visible = false; }); ducks.list.forEach(d => { d.g.visible = false; }); meteors.forEach(m => { m.live = false; m.m.visible = false; }); if(ghost) ghost.visible = false;
    flares.forEach(f => { f.visible = false; }); planetU.uFlash.value = 0; ringU.uWave.value = 0; pools.forEach(p => p.clear()); }

  /* ---------- the camera: behind you, rolling with the road; or first person; with a few shots of its own ---------- */
  const cam = new T.PerspectiveCamera(58, 16 / 9, 0.2, 8000);
  const cPos = V(0, 0, 0), cLook = V(0, 0, 0), cUp = V(0, 1, 0), wPos = V(0, 0, 0), wLook = V(0, 0, 0), wUp = V(0, 1, 0), tPos = V(0, 0, 0), tLook = V(0, 0, 0);
  let camInit = false, fov = 58, shake = 0;
  const cineDir = director(T, Math.random), cineQ = {};

  /* ---------- every frame ---------- */
  function passCues(a, b){
    for(const c of cues) if(!c.done && passed(a, b, c.s)){ c.done = true; if(hole.skips(c.s)) continue;   // on the Other Side the main road's moments do not happen
      try{ c.fn(); }catch(e){ log('Cue error: ' + e.message + ' · ' + String(e.stack || '').split('\n')[1]); } }
    chimes.forEach((c, i) => { if(passed(a, b, c.s)){ sfx.play('pr-chime', {n: [1, 1.125, 1.25, 1.5, 1.333, 1.125][i % 6], pan: i % 2 ? 0.5 : -0.5, vol: 0.8}); const ch = chunks[chunks.length - chimes.length + i]; ch.ring = 0.8; } });
    if(vers.hoops) hoops.forEach((h, i) => { if(passed(a, b, 1626 + i * 11)){ sfx.play('pr-gate', {n: 1 + i * 0.125}); if(i === 0) say('hoops', 0.2); h.userData.flash = 1; } });
  }
  let warm = 0;
  const TS = Number(new URLSearchParams(location.search).get('ts')) || 1;   // tests only: run time faster where frames are slow
  function frame(dt){
    dt *= TS; clock += dt; const t = clock, B = S.bike, paused = !!(S.ride && S.ride.pAt), pdt = paused ? 0 : dt;
    if(queue.length && (warm -= dt) < 0){ warm = 0.3; const [k, mk] = queue.shift(); try{ stock[k].push(mk()); }catch(e){ log('Build failed (' + k + '): ' + e.message); } if(!queue.length) hole.warm(cam); }
    // the rider: legs from the real cadence; a pulse of light runs ahead at each turn of the pedals
    const bs = kit.bikeStep(paused ? 0 : dt, S.view && S.view.bike === 'fp' ? 1 : undefined); kit.dressTick(t);
    const duo = duoOn(), W = S.row;
    const pedalS=duo ? along(laps.st.s,formation(laps.st.s)/2) : laps.st.s;
    if(pdt&&B.who&&B.v>.5&&bs.rev)resonance.hit(pedalS,false);
    if(bs.rev && B.v > 0.5){ pulseN++; roadU.uPulseS.value = pedalS; roadU.uPulseT.value = t; curtainU.uPulse.value = vers.aurora === 1 ? 1 : 0.35; }
    // speed: your effort, except in the countdown; the warp carries you. Prism Duo: the two of you together (pairV)
    const sNow = laps.st.s, inWarp = !!warp && sNow >= AT.warp - 1; let v = B.who ? B.v : 0;
    if(duo) v = pairV(pdt, !paused && !S.ward && laps.st.count <= 0 && !inWarp);
    if(inWarp) v = warp.v;
    if(hole.on) v = hole.speed(v, sNow);   // the black hole pulls, the throat carries
    riderV = v; let before = prevS; laps.frame(dt, v, duo ? (B.who ? B.w : 0) + (W.who ? W.w : 0) : B.w); const s = laps.st.s; if(started){ started = false; before = s; }
    else if(laps.st.jumped){ before = track.wrap(laps.st.jumped.to - 0.5); clearScenes(); camInit = false; }   // the remote's Next scene: leave the last scene behind, but still set off what starts this one
    hole.move(s); if(hole.cut){ if(hole.far) hole.carry([[cPos], [cLook], [cUp, true]]); else camInit = false; }   // through the horizon the camera goes with you; back through the rift it cuts
    const fork=openFork(), route=s<1000?early:dive;
    const boost=route.boost(s);
    if(fork) S.circ.fork={lap:lapNo,id:fork.start,left:fork.left||(fork===early?'Solar Skim':'Nebula Garden'),
      right:fork.right||destinations[fork.index],side:fork.active?'right':'left',metres:Math.ceil(fork.start-s)};
    roadU.uFork.value=route.active?1:0;
    if(route.active){
      if(s>=route.start && s<route.end){
        const sector=S.circ.sec;
        sector.name=destinations[route.index];
        sector.say=null;
        if(sector.i===0) S.circ.next='Push';
        if(sector.i===4) S.circ.next='Easy';
        if(sector.i===1){
          sector.left=route.end-s;
          S.circ.next='Solar Skim';
        }
      }
      if(s<route.start && (S.circ.sec.i===0 || S.circ.sec.i===4)) S.circ.next=destinations[route.index];
    }
    hole.label(S.circ, s);
    passCues(before, s);
    for(let i = timers.length - 1; i >= 0; i--) if(t >= timers[i].at){ const f = timers[i].fn; timers.splice(i, 1); try{ f(); }catch(e){ log('Timer error: ' + e.message); } }
    for(let i = actors.length - 1; i >= 0; i--){ let keep; try{ keep = actors[i](pdt); }catch(e){ keep = false; log('Scene error: ' + e.message + ' · ' + String(e.stack || '').split('\n')[1]); } if(keep === false) actors.splice(i, 1); }
    chaseStep(pdt, v); meteorsStep(pdt);
    // the bike on the road
    const q = fr(s, Q3), qb = duo ? fr(along(s,formation(s)/2), QB) : q; bike.position.set(qb.x, qb.y, qb.z); orient(bike, qb); { const k = hole.stretch; bike.scale.set(1 - k * 0.3, 1 - k * 0.3, 1 + k * 1.5); skiff.g.scale.copy(bike.scale); } rider.x = q.x; rider.y = q.y; rider.z = q.z;
    drifters.update(pdt, t, cam, rider, s, eater.fear); eater.update(pdt, t, s, rider, cam); if(eater.shake > shake) shake = eater.shake;
    // Prism Duo: the ship beside you (or alone, if only the rower is in use); the camera moves over to keep you both in the picture
    if(duo){ bike.visible = !!B.who || !W.who; const shipOn = !!W.who || !B.who; shipStep(dt, t, s, pdt, shipOn, bike.visible ? qb : null); duoLat = lerp(duoLat, W.who ? (B.who ? DUO_OFF / 2 : DUO_OFF) : 0, Math.min(1, dt * 1.5));
      // one person changing machines (or a second person joining): say so
      const shown = (bike.visible ? 1 : 0) | (shipOn ? 2 : 0), was = duoShown; duoShown = shown;
      if(was && (was | shown) === 3 && was !== shown && (shown !== 3 ? was !== 3 : !!(B.who && W.who))){ kit.flash(0.35);   // bike ⇄ ship, or a second rider (not a machine being connected) sfx.play('pr-whoosh');
        kit.banner(shown === 3 ? 'Two riders!' : 'Swap!', shown === 3 ? 'Bike on the road · the rower flies the ship' : shown === 2 ? 'You’re flying the ship now' : 'You’re on the bike now', 'gold'); } }
    // the warp: the tunnel, then a flash at the start line; or six seconds somewhere silly
    if(warp){ warp.t += dt; tunnelU.uOn.value = smooth(0, 0.4, warp.t) * (s > 20 && s < AT.warp ? 0 : 1);
      if(warp.wrong){ ducks.sea.position.set(q.x, q.y - 1.6, q.z); ducks.list.forEach((d, i) => { const p = at3(AT.warp + d.ds, d.side * d.off, -1.2 + Math.sin(t * 1.2 + d.ph) * 0.3, Q2); d.g.position.set(p.x, p.y, p.z); orient(d.g, p); d.g.rotateY(d.side * 1.2 + Math.sin(t * 0.5 + d.ph) * 0.3); d.g.scale.setScalar(d.sc); });
        if(Math.random() < dt * 1.5) sfx.play('pr-quack', {pan: rr(-0.8, 0.8)}); }
      if(s < AT.warp - 1 && s < 200){ kit.flash(0.9); sfx.play('pr-whoosh'); tunnel.visible = false; ducks.sea.visible = false; ducks.list.forEach(d => { d.g.visible = false; }); if(warp.wrong) kit.banner('Back on track', 'Lap ' + laps.st.lap, 'cute'); warp = null; } }
    // the gate: a ring lights for every three seconds you hold your pace on the way in
    if(s > 2905 && s < AT.gate && !hole.on){ const on = v >= 5.9; if(on) gateOn += dt; const lit = Math.min(4, Math.floor(gateOn / 3)); if(lit > gateLit){ gateLit = lit; sfx.play('pr-gate', {n: [1, 1.25, 1.5, 2][lit - 1]}); } }
    gateRings.forEach((m, i) => { m.rotateOnAxis(m.userData.ax, dt * (0.3 + i * 0.15) * (i % 2 ? -1 : 1)); m.material.color.setHSL(i * 0.2 + t * 0.05, i < gateLit ? 1 : 0.2, i < gateLit ? 0.62 : 0.3); });
    gateCore.material.uniforms.uT.value = t; gateCore.material.uniforms.uA.value = 0.15 + gateLit * 0.18;
    // the echo: a ghost of you a few metres ahead, pedalling as you do
    if(ghost && ghost.visible){ for(let i = 1; i < gDst.length && i < gSrc.length; i++){ gDst[i].position.copy(gSrc[i].position); gDst[i].quaternion.copy(gSrc[i].quaternion); gDst[i].scale.copy(gSrc[i].scale); } const g = fr(s + 7 + Math.sin(t * 0.7) * 1.5, Q2); ghost.position.set(g.x, g.y, g.z); orient(ghost, g); }
    // the world moves on its own
    station.userData.ring.rotation.z += dt * 0.05; sunU.uT.value = t; sunLoops.forEach(l => { if(l.m.visible){ l.m.material.uniforms.uT.value = t; l.m.material.uniforms.uGrow.value = 0.55 + 0.5 * Math.sin(t * l.sp + l.ph); } });
    flares.forEach(f => { f.material.uniforms.uT.value = t; }); fireWall.material.uniforms.uT.value = t;
    curtainU.uT.value = t; curtainU.uPulse.value = Math.max(0, curtainU.uPulse.value - dt * 2.5); curtainU.uA.value = 0.5 + 0.5 * smooth(1000, 1100, s) * (1 - smooth(1380, 1450, s));
    planetU.uT.value = t; iceWorld.U.uT.value = t; diskU.uT.value = -t; tunnelU.uT.value = t;   // (the disc turns the way the road into the hole goes round it)
    lens.quaternion.copy(cam.quaternion); photon.quaternion.copy(cam.quaternion);
    if(sNow > 1380 && sNow < 1700) chunksStep(dt); if(t % 0.5 < dt || (sNow > 600 && sNow < 1100) || (sNow > 2200 && sNow < 2650)) rocksStep(dt);
    hoops.forEach(h => { if(h.userData.flash){ h.userData.flash = Math.max(0, h.userData.flash - dt); h.scale.setScalar(1 + h.userData.flash * 0.4); } });
    // the crystals: glow as you come through, chase your pedalling on lap 2, every colour on lap 3
    { const near = s > AT.crystal0 - 40 && s < AT.crystal1 + 20 && !hole.on; fillL.intensity = lerp(fillL.intensity, near ? 18 : 0, Math.min(1, dt * 3)); if(near){ fillL.position.set(q.x + q.ux * 4, q.y + q.uy * 4, q.z + q.uz * 4); fillL.color.setHSL((t * 0.1) % 1, 0.8, 0.6);
      const im = crystal.userData.im, base = crystal.userData.base, c = new T.Color(); for(let i = 0; i < base.length; i++){ if(vers.crystal === 2) c.setHSL((i * 0.07 + t * 0.3) % 1, 1, 0.6); else c.copy(base[i]).multiplyScalar(vers.crystal === 1 ? 0.5 + 0.9 * Math.max(0, Math.sin(i * 0.9 - (t - roadU.uPulseT.value) * 9)) * Math.exp(-(t - roadU.uPulseT.value)) : 1); im.setColorAt(i, c); } im.instanceColor.needsUpdate = true;
      if(vers.crystal === 2) for(let k = per(60, dt); k > 0; k--){ const p = at3(s + rr(0, 30), rr(-8, 8), rr(0, 10), Q2); glitter.add(p.x, p.y, p.z, 0, -0.6, 0, rr(1, 2), 0.2, 0.05, 1); } } }
    // shooting stars, now and then, anywhere
    if(Math.random() < dt / 9){ const a = at3(s + rr(80, 300), rr(-300, 300), rr(80, 200), {}), d = V(rr(-1, 1), -rr(0.2, 0.6), rr(-1, 1)).normalize(); let u = 0; act(dd => { u += dd; for(let k = 0; k < 6; k++) glitter.add(a.x + d.x * u * 120, a.y + d.y * u * 120, a.z + d.z * u * 120, 0, 0, 0, 0.6, 1.4, 0.2, 1); return u < 1.1; }); }
    // the black hole: the heartbeat, the hush, the stretching light
    const nearBH = smooth(260, 120, Math.hypot(q.x - BH.x, q.z - BH.z)), inSling = s > 2605 && s < 2900;
    if(vers.sling === 2) dust.ps.forEach(p => { const dx = BH.x - p.x, dz = BH.z - p.z, d = Math.hypot(dx, dz) || 1; if(d < 220){ p.vx += dx / d * 18 * dt; p.vz += dz / d * 18 * dt; p.vy += (BH.y - p.y) * dt * 0.6; if(d < 24) p.age = p.life; } });
    sfx.heartbeat(Math.max(heartLevel, inSling ? 0.55 : 0), performance.now()); sfx.wind((inSling ? 0.4 : 0.8) * (warp ? 14 : v));
    // the streaks
    const kS = clamp((v - 7) / 9, 0, 1) * 0.35 + (inSling ? nearBH * 0.6 : 0) + (warp ? 1 : boost); stkMat.opacity = Math.min(1, kS) * 0.7; streaks.visible = kS > 0.02;
    if(streaks.visible){ const len = 1 + v * 0.35 + (warp ? 14 : 23*boost) + nearBH * 8 * (inSling ? 1 : 0); stk.forEach((p, i) => { p.s -= ((v + 8)*.4+boost*100)*pdt; if(p.s < -25) p.s += 110; const o = at3(along(s,p.s), Math.cos(p.a) * p.r, 1.5 + Math.sin(p.a) * p.r, Q2);
      RO.position.set(o.x, o.y, o.z); orient(RO, o); RO.scale.set(1, 1, len); RO.updateMatrix(); streaks.setMatrixAt(i, RO.matrix); }); streaks.instanceMatrix.needsUpdate = true; }
    // the road knows where you are, how fast you go and what colour the lap is
    roadU.uT.value = t; roadU.uRider.value = s; roadU.uSpeed.value = warp ? 20 : v; roadU.uCycle.value = warp && (warp.full || vers.gate >= 1) ? t * 0.6 : 0;
    // light: the sun lights you from wherever it is
    sunL.position.set(q.x + (SUN.x - q.x) * 0.2, q.y + 60, q.z + (SUN.z - q.z) * 0.2); sunL.target.position.set(q.x, q.y, q.z); planetU.uSun.value.set(SUN.x - RP.x, SUN.y - RP.y + 120, SUN.z - RP.z).normalize();
    entryHeat(route,s,pdt,S.view?.bike==='fp'?null:bike,duo?skiff.g:null);
    pools.forEach(p => p.step(pdt));
    hole.update(dt, pdt, t, cam, v, s, q, bike.visible);
    camStep(dt, s, v, q, qb, boost);
    starWhales.step(pdt, cam);
    if(STATION.cupola.visible){ STATION.cupola.position.copy(cam.position); STATION.cupola.quaternion.copy(cam.quaternion); }
    early.update(s,t,cam);
    dive.update(s, t, cam);
    earth.update(t, TAU * t / EARTH_DAY, earthSun, cam);   // the Earth turns by the clock, whether you ride or rest
    luna.hide(earth.loaded && !earth.group.visible); luna.update(t, cam);
    STATION.hide(earth.loaded && !earth.group.visible); STATION.update(dt, cam);
    // draw
    const w = R.domElement.clientWidth, h = R.domElement.clientHeight;
    if(R.domElement.width !== Math.round(w * R.getPixelRatio()) || R.domElement.height !== Math.round(h * R.getPixelRatio())) R.setSize(w, h, false);
    cam.aspect = w / h; cam.updateProjectionMatrix();
    const scale = R.domElement.height / (2 * Math.tan(cam.fov * Math.PI / 360)); pools.forEach(p => { p.mat.uniforms.uScale.value = scale; }); cloudMat.uniforms.uScale.value = scale;
    resonance.tick(pdt,s,duo,!!warp||laps.st.count>0||!!laps.st.jumped,kit.quality===0);
    kit.weather?.(scene,cam,laps.st,dt,bike.visible?bike.position:skiff.g.position,v,{
      at:atHome,solar:sunL,enclosed:hole.far,diving:route.active&&s>=route.start&&s<=route.end,destination:route.index,away:hole.far,
      partner:duo&&skiff.g.visible&&bike.visible?skiff.g.position:null,link:1-smooth(3,11,Math.abs(pairD)),
      low:kit.quality===0,length:L,edge:S.circ?.sec?.left});
    R.toneMappingExposure = 1.05; R.setScissorTest(false); R.setViewport(0, 0, w, h); R.setClearColor(0x000000); R.clear(); R.render(scene, cam); R.setScissorTest(true);
    try{ kit.CHAT.tick(dt); kit.CHAT.mark({kind: fpNow ? 'fp' : 'chase', lane: 'bike'}, cam, 0, 0, w, h, h); kit.CHAT.place(); }catch(e){}
    map.draw(s, t);
    prevS = s;
  }
  let fpNow = false;
  // the cinematic shots in Prism Duo are placed round the middle of the two of you, not the middle of the road
  const atDuo = (s, r, u, o) => at3(s, r + duoLat, u, o);
  function camStep(dt, s, v, q, qb, boost){
    const duo = duoOn(), gap = duo ? Math.abs(formation(s)) : 0, bikeOn = !duo || !!S.bike.who || !S.row.who;
    const fp = S.view && S.view.bike === 'fp' && bikeOn, cine = !fp && S.view && S.view.bike === 'cine'; fpNow = fp; (kit.bOwn || []).forEach(m => { m.visible = !fp && !m.userData.off; });
    if(fp && duo) q = qb;   // first person is the cyclist's, wherever the pair is
    if(cine && kit.tags) kit.tags.forEach(m => { m.visible = false; });   // close-ups: your name stays in the corner box, not floating in the shot
    let cut = false, f = 0;
    const diving = (early.active && s>=early.start && s<=early.end) || (dive.active && s>=dive.start && s<=dive.end);
    if(cine && !diving){ for(let i = spots.length - 1; i >= 0; i--) if(clock > spots[i].until) spots.splice(i, 1);
      const r = cineDir.step({clock, dt, s, v, at: duo ? atDuo : at3, ahead: track.ahead, scale: duo ? 1.5 + gap * 0.02 : 1.25, lift: 1.6, sprint: SECTORS[laps.secOf(s)].effort === 'Sprint', spots, orbit: clock - lapAt < 5 && !warp,
        chaser: chase ? (() => { const c = at3(s - chase.gap, 0, 3, cineQ); return V(c.x, c.y, c.z); })() : null, force: warp || hole.tube ? 'low' : null});
      wPos.copy(r.pos); wLook.copy(r.look); f = r.fov; cut = r.cut; }
    else if(fp){ wPos.set(q.x - q.fx * 0.4 + q.ux * 1.95, q.y - q.fy * 0.4 + q.uy * 1.95, q.z - q.fz * 0.4 + q.uz * 1.95); wLook.set(q.x + q.fx * 12 - q.ux * 1.15, q.y + q.fy * 12 - q.uy * 1.15, q.z + q.fz * 12 - q.uz * 1.15); }
    else { const back = 9.5 + clamp(v - 7, 0, 8) * 0.25 + (chase ? 3 : 0) + (duo ? 2.5 + gap * 0.55 : 0), high = 3.3 + (duo ? 0.9 + gap * 0.05 : 0), lat = duo ? duoLat : 0;   // Prism Duo: further back and over to the side, so both of you are in the picture
      wPos.set(q.x - q.fx * back + q.ux * high + q.rx * lat, q.y - q.fy * back + q.uy * high + q.ry * lat, q.z - q.fz * back + q.uz * high + q.rz * lat); wLook.set(q.x + q.fx * 6 + q.ux * 0.9 + q.rx * lat, q.y + q.fy * 6 + q.uy * 0.9 + q.ry * lat, q.z + q.fz * 6 + q.uz * 0.9 + q.rz * lat); }
    wUp.set(q.ux, q.uy, q.uz); if(!cine || diving) f = fp ? 72 + clamp(v - 5, 0, 13) : 58 + clamp(v - 6, 0, 9);
    if(diving) f += 6 * Math.abs(q.fy) + (fp ? 12 : 18)*boost;
    f += lensPull(cam,v/10,S.ride?.pAt?0:dt,!camInit||fp||cine||!!warp);
    if(diving && !fp){
      // Use the local road frame even on the far side of the planet.
      const path = s<1000 ? early : dive, a=s-path.start, b=path.end-s;
      const entry=smooth(0,32,a)*(1-smooth(48,92,a));
      const exit=smooth(0,24,b)*(1-smooth(40,85,b));
      const bank=(entry-exit)*(duo?.055:.085)*(path===early?1:-1);
      const sweep=bank*23, rise=entry*2.4+exit*1.6, back=entry*1.8+exit*3.2;
      wPos.x+=q.rx*sweep+q.ux*rise-q.fx*back;
      wPos.y+=q.ry*sweep+q.uy*rise-q.fy*back;
      wPos.z+=q.rz*sweep+q.uz*rise-q.fz*back;
      // Follow the ribbon around the pull-out. Extending a straight tangent
      // behind the bike would put the camera under the descending lane.
      const bend=smooth(71,81,a)*smooth(111,98,a)+smooth(91,80,b)*smooth(52,65,b);
      if(bend>0){
        const distance=9.5+back+(duo?2.5+gap*.55:0);
        const behind=at3(path.along(s,-distance),sweep+(duo?duoLat:0),4.5+rise+(duo?1+gap*.08:0),Q1);
        wPos.lerp(tPos.set(behind.x,behind.y,behind.z),bend);
        const aim=at3(s,duo?duoLat:0,1.5,Q2);
        wLook.lerp(tLook.set(aim.x,aim.y,aim.z),bend);
      }
      wUp.set(q.ux+bank*q.rx,q.uy+bank*q.ry,q.uz+bank*q.rz).normalize();
      f+=4*entry+7*exit;
    }
    if(diving && early.index===2){
      const breach=smooth(213,239,s)*smooth(295,266,s);
      wLook.y+=breach*2.4;
      f+=breach*5;
    }
    if(diving && dive.index===3){
      const lookDown=smooth(1744,1767,s)*smooth(1820,1797,s);
      wLook.y-=lookDown*(fp?3.4:2.2);
      if(!fp) wPos.y+=lookDown*3.8;
    }
    if(warp) f += 22 * smooth(0, 0.6, warp.t); f += hole.fov; if(s > 2605 && s < 2900) f += 8 * smooth(260, 120, Math.hypot(q.x - BH.x, q.z - BH.z));
    // the shots of its own: the line-up in the countdown, the flare from the side, the bridge from below, the whale's breach
    let k = 0; const cnt = laps.st.count;
    if(!fp && S.ride && cnt > 0){ k = 1 - smooth(0.4, 2.6, 3.4 - cnt); tPos.set(q.x + q.fx * 4.2 + q.rx * 1.2 + q.ux * 1.5, q.y + q.fy * 4.2 + q.ry * 1.2 + q.uy * 1.5, q.z + q.fz * 4.2 + q.rz * 1.2 + q.uz * 1.5); tLook.set(q.x + q.ux * 1.2, q.y + q.uy * 1.2, q.z + q.uz * 1.2); }
    stCam.on = null;
    for(let i = takes.length - 1; i >= 0; i--){ const tk = takes[i]; if(clock > tk.to){ takes.splice(i, 1); continue; } if(tk.kind === 'station'){ if(clock >= tk.from && !diving) stCam.on = tk; continue; } if(fp || diving || clock < tk.from) continue; const kk = smooth(tk.from, tk.from + 0.7, clock) * (1 - smooth(tk.to - 0.8, tk.to, clock)); if(kk <= k) continue; k = kk;
      if(tk.kind === 'flare'){ const a = at3(tk.s + 22, -30, 4, Q2); tPos.set(a.x, a.y, a.z); tLook.set(q.x + q.ux * 8, q.y + q.uy * 8 + 6, q.z + q.uz * 8); }
      if(tk.kind === 'eater'){ const F = eater.focus, dx = F.x - q.x, dz = F.z - q.z, dl = Math.hypot(dx, dz) || 1; tPos.set(q.x - dx / dl * 13 + dz / dl * 3, q.y + 4.2, q.z - dz / dl * 13 - dx / dl * 3); tLook.set(F.x, F.y - 60, F.z); }
      if(tk.kind === 'white'){ const a = at3(s + 17, 8, 3.2, Q2); tPos.set(a.x, a.y, a.z); tLook.set(q.x + q.ux * 2.6 - q.fx * 6, q.y + q.uy * 2.6 - q.fy * 6, q.z + q.uz * 2.6 - q.fz * 6); }   // out of the white hole: from ahead, looking back at you and at it
      if(tk.kind === 'bridge'){ const a = at3(AT.bridge + 8, 16, -5, Q2); tPos.set(a.x, a.y, a.z); tLook.set(q.x, q.y + 1, q.z); }
      if(tk.kind === 'breach'){ const a = at3(s + 30, 0, 12, Q2); const b = at3(s - 15, -9, 8, Q1); tPos.set(b.x, b.y, b.z); tLook.set(a.x, a.y, a.z); } }
    if(k > 0.001){ wPos.lerp(tPos, k); wLook.lerp(tLook, k); wUp.lerp(V(0, 1, 0), k * 0.6).normalize(); }
    // beside the space station: a cut there and a cut back, not a move
    if(stCam.on){ stationShot(stCam.on.shot, clock - stCam.on.from); wPos.copy(stCam.p); wLook.copy(stCam.l); wUp.copy(stCam.u); f = stCam.f; k = 1; cut = true; } else if(stCam.was) cut = true;
    stCam.was = !!stCam.on; STATION.cupola.visible = !!stCam.on && stCam.on.shot === 2;
    // behind the bike, the camera leans toward the World-Eater so it stays in the picture (you stay in it too)
    if(!fp && !cine && !diving && eater.gaze > 0.001){ const g = eater.gaze * (1 - k) * 0.55; tPos.copy(wLook).sub(wPos).normalize(); tLook.copy(eater.focus).sub(wPos).normalize(); tPos.lerp(tLook, g).normalize(); wLook.copy(wPos).addScaledVector(tPos, 15.5); f += 7 * eater.gaze; }
    // and toward a whale that has come to say hello
    { const g = whaleLook.k = lerp(whaleLook.k, whaleLook.want, Math.min(1, dt * 2.5)); whaleLook.want = 0;
      if(g > 0.002 && !cine && !diving){ const gg = g * (1 - k) * (fp ? 0.7 : 1); tPos.copy(wLook).sub(wPos).normalize(); tLook.copy(whaleLook.p).sub(wPos).normalize(); tPos.lerp(tLook, gg).normalize(); wLook.copy(wPos).addScaledVector(tPos, fp ? 12 : 15.5); if(!fp) f += 6 * g; } }
    // in first person you turn your head to the World-Eater
    if(fp && eater.lookK > 0.001){ tPos.copy(wLook).sub(wPos).normalize(); tLook.copy(eater.focus).sub(wPos).normalize(); tPos.lerp(tLook, eater.lookK * 0.6).normalize(); wLook.copy(wPos).addScaledVector(tPos, 12); }
    if(!camInit || cut){ cPos.copy(wPos); cLook.copy(wLook); cUp.copy(wUp); camInit = true; }
    // At warp speed even a fraction of a second of lag loses the rider.
    const lock=smooth(0,.35,boost);
    const kp = fp || cine ? 1 : Math.min(1, dt * (s > AT.cork0 - 30 && s < AT.cork1 + 20 ? 7 : 4)), kl = fp || cine ? 1 : Math.min(1, dt * 7);
    cPos.lerp(wPos, lerp(kp,1,lock)); cLook.lerp(wLook, lerp(kl,1,lock)); cUp.lerp(wUp, fp ? 1 : lerp(Math.min(1, dt * 4),1,lock)).normalize();
    shake = Math.max(0, shake - dt * 1.2); const sh = shake * shake * 0.4, tt = performance.now() / 1000;
    cam.position.set(cPos.x + Math.sin(tt * 37) * sh, cPos.y + Math.sin(tt * 43 + 1) * sh, cPos.z + Math.sin(tt * 31 + 2) * sh); cam.up.copy(cUp); cam.lookAt(cLook);
    fov = cut ? f : lerp(fov, f, Math.min(1, dt * 2)); if(Math.abs(cam.fov - fov) > 0.05){ cam.fov = fov; cam.updateProjectionMatrix(); }
  }
  planLap(1);
  // for tests: jump to s on a lap (the moments on the way still happen if the jump is under 600 m)
  const go = (s, lap) => { if(lap && lap !== laps.st.lap){ laps.st.lap = lap; planLap(lap); prevS = laps.st.s; }
    let from = prevS; const total = track.ahead(from, s); if(total < 600) for(let d = 0; d < total; d += 50){ const to = track.wrap(from + Math.min(50, total - d)); passCues(from, to); from = to; }
    laps.st.s = s; prevS = s; camInit = false; cineDir.reset(); return 'at ' + s + ' lap ' + laps.st.lap; };
  return {enter, leave, frame, scene, track, laps, api: {chooseFork, get vers(){ return vers; }, cam, eater, hole, drifters, earth, moon: luna, station: STATION, planLap, go, fr, stock, actors, spots, get shot(){ return cineDir.shot; }, get gateLit(){ return gateLit; }, skiff, get pair(){ return pairD; }, set pair(d){ pairD = clamp(d, -DMAX, DMAX); }}};
}
