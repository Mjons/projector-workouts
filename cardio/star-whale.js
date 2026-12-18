/* The star whale of Prism Run's Whale Deep: a humpback made of night sky.
   One mesh a whale (about 9,000 triangles): a lofted body with a lip line and a narrow upper jaw, long knobbly flippers, flukes with a notch,
   a small fin on a hump, knobs on the head, eyes. It swims in the vertex shader: a wave runs down the back half of the body, the flukes lag
   behind it and bend at the tips, the flippers row. The skin is drawn in the fragment shader: the back is a window into space (stars and
   glowing gas that sit inside the body and shift as you move round it), the belly is pale with glowing throat grooves, constellations run
   down the flanks, and the edges catch a rainbow of light. When it sings, a band of light runs from nose to tail and rings of light spread out.
   makeStarWhales({T, scene, sunDir, earthPos}) gives {make(tint), ring(pos, size, col, secs, flatUp), step(dt, cam)}.
   A whale: {g, update(dt, t, swim, beat), sing(k), point(name, out), U}. It faces -z and is 6.4 units long (scale it up to size). */
import {clamp, smooth, monotone} from './circuit.js';

export function makeStarWhales({T, scene, sunDir, earthPos}){
  const TAU = Math.PI * 2, L = 6.4, zOf = u => (u - 0.5) * L;
  let seed = 77; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, rr = (a, b) => a + rnd() * (b - a);

  /* ---------- the shape ---------- */
  // half width, height above the middle line and depth below it, as shares of the body length, from the snout (0) to the root of the flukes (1)
  const W = monotone([[0, 0.016], [0.02, 0.05], [0.08, 0.082], [0.18, 0.1], [0.3, 0.106], [0.42, 0.098], [0.55, 0.078], [0.68, 0.05], [0.8, 0.027], [0.9, 0.014], [0.96, 0.0105], [1, 0.009]]);
  const HT = monotone([[0, 0.008], [0.02, 0.024], [0.08, 0.04], [0.16, 0.056], [0.28, 0.084], [0.4, 0.092], [0.55, 0.083], [0.64, 0.074], [0.7, 0.058], [0.8, 0.041], [0.9, 0.027], [0.97, 0.017], [1, 0.011]]);
  const HB = monotone([[0, 0.012], [0.03, 0.044], [0.1, 0.08], [0.2, 0.102], [0.32, 0.103], [0.45, 0.091], [0.58, 0.07], [0.72, 0.045], [0.85, 0.027], [0.95, 0.017], [1, 0.011]]);
  const LIP = monotone([[0, 0.05], [0.06, 0.3], [0.15, 0.32], [0.21, 0.1], [0.25, -0.25]]);   // the lip line, as the sine of the angle round the head
  // a point on the skin: u along the body, a round it (0 the right side, a quarter turn the top of the back)
  function skinPt(u, a, o){
    const c = Math.cos(a), s = Math.sin(a), head = 1 - smooth(0.2, 0.3, u), tailK = smooth(0.7, 0.92, u), e = 2 / (2 + 0.5 * head - 0.45 * tailK);
    let x = Math.sign(c) * Math.pow(Math.abs(c), e) * W(u) * L, y = Math.sign(s) * Math.pow(Math.abs(s), e) * (s > 0 ? HT(u) : HB(u)) * L;
    if(head > 0){ const m = LIP(u), lipK = head * smooth(0.005, 0.03, u) * (1 - smooth(0.235, 0.255, u));
      x *= 1 - 0.2 * head * smooth(m, m + 0.3, s) * smooth(0.0, 0.05, u);   // the upper jaw is narrower and sits in the lower one
      const g = Math.exp(-Math.pow((s - m) / 0.075, 2)) * lipK; x *= 1 - 0.085 * g; o[3] = g; } else o[3] = 0;
    y += 0.007 * L * Math.exp(-Math.pow((u - 0.185) / 0.022, 2)) * smooth(0.55, 1, s);   // the blowhole's splash guard
    o[0] = x; o[1] = y; o[2] = zOf(u); return o;
  }
  const parts = [];
  const done = p => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p.pos, 3)); g.setIndex(p.idx); g.computeVertexNormals(); p.nor = Array.from(g.attributes.normal.array); g.dispose(); parts.push(p); return p; };
  const loft = (p, n, m, capA, capB) => { for(let i = 0; i < n - 1; i++) for(let j = 0; j < m; j++){ const a = i * m + j, b = i * m + (j + 1) % m, c = a + m, d = b + m; p.idx.push(a, b, c, b, d, c); }
    if(capA != null) for(let j = 0; j < m; j++) p.idx.push(capA, (j + 1) % m, j); if(capB != null) for(let j = 0; j < m; j++) p.idx.push(capB, (n - 1) * m + j, (n - 1) * m + (j + 1) % m); };
  // the body
  { const p = {pos: [], aA: [], aB: [], idx: []}, NU = 74, NA = 44, o = [0, 0, 0, 0];
    for(let i = 0; i < NU; i++){ const u = 0.002 + 0.998 * Math.pow(i / (NU - 1), 1.15); for(let j = 0; j < NA; j++){ const a = j / NA * TAU; skinPt(u, a, o); p.pos.push(o[0], o[1], o[2]); p.aA.push(u, Math.sin(a), 0, 0); p.aB.push(Math.cos(a), 0, o[3], 0); } }
    p.pos.push(0, -0.01, zOf(0) - 0.05); p.aA.push(0, 0, 0, 0); p.aB.push(0, 0, 0, 0); p.pos.push(0, 0, zOf(1) + 0.02); p.aA.push(1, 0, 0, 0); p.aB.push(0, 0, 0, 0);
    loft(p, NU, NA, NU * NA, NU * NA + 1); done(p); }
  // a fin: a wing built from sections along its span. In its own space the span runs along +x, the leading edge faces -z, the thickness is in y
  const foil = x => Math.sqrt(Math.max(0, x)) * (1 - x) / 0.385;
  function wing(o){
    const p = {pos: [], aA: [], aB: [], idx: []}, v3 = new T.Vector3();
    for(let i = 0; i <= o.n; i++){ const v = 1 - Math.pow(1 - i / o.n, 1.5), ch = o.chord(v), le = o.le(v), th = o.thick(v);
      for(let k = 0; k < o.m; k++){ const a = k / o.m * TAU, xc = 0.5 - 0.5 * Math.cos(a), sy = Math.sin(a); v3.set(v * o.len, Math.sign(sy) * foil(xc) * th, le + xc * ch).applyMatrix4(o.mat); if(o.mirror) v3.x = -v3.x;
        p.pos.push(v3.x, v3.y, v3.z); p.aA.push(o.u + xc * 0.04, sy * (o.flip ? -1 : 1), o.part, v); p.aB.push(o.mirror ? -1 : 1, xc, 0, 0); } }
    loft(p, o.n + 1, o.m); return done(p);
  }
  const M = (x, y, z, ry, rz) => new T.Matrix4().makeTranslation(x, y, z).multiply(new T.Matrix4().makeRotationY(ry || 0)).multiply(new T.Matrix4().makeRotationZ(rz || 0));
  // the flippers: a third of the body long, knobs down the leading edge, a wavy trailing edge
  const PIV = skinPt(0.305, -0.62, [0, 0, 0]); PIV[0] -= 0.07;
  for(const mirror of [false, true]) wing({n: 22, m: 12, len: 2.05, part: 1, u: 0.3, mirror, mat: M(PIV[0], PIV[1], PIV[2], -0.5, -0.42),
    le: v => 0.22 * v * v - 0.035 * Math.pow(Math.max(0, Math.sin(v * 8.5 * Math.PI)), 2) * (1 - v * 0.4), chord: v => (0.52 - 0.1 * v) * Math.pow(Math.max(0.0001, 1 - Math.pow(v, 3.4)), 0.6) * (1 + 0.035 * Math.sin(v * 19)) + 0.02, thick: v => 0.065 * (1 - 0.6 * v) + 0.008});
  // the flukes: swept back, a notch in the middle, a scalloped trailing edge
  const ZF = zOf(0.97);
  for(const mirror of [false, true]) wing({n: 20, m: 12, len: 1.18, part: 2, u: 1, mirror, mat: M(0, 0, zOf(1), 0, 0),
    le: v => -0.4 + 0.84 * Math.pow(v, 1.35), chord: v => Math.max(0.035, 0.84 * Math.pow(1 - v, 0.75)) * (1 - 0.22 * Math.exp(-Math.pow(v / 0.1, 2))) * (1 + 0.035 * Math.sin(v * 30) * smooth(0.1, 0.3, v)), thick: v => 0.08 * (1 - v) + 0.012});
  // the fin on its hump
  wing({n: 9, m: 10, len: 0.25, part: 3, u: 0.63, mat: M(0, HT(0.64) * L - 0.035, zOf(0.6), 0, Math.PI / 2), le: v => 0.4 * Math.pow(v, 0.8), chord: v => 0.5 * Math.pow(1 - v, 0.9) + 0.03, thick: v => 0.035 * (1 - v) + 0.006});
  // knobs on the head, and the eyes
  function ball(u, a, r, sink, part, seg){ const o = skinPt(u, a, [0, 0, 0]), n = new T.Vector3(o[0], o[1] * 1.2, 0).normalize(), g = new T.SphereGeometry(r, seg[0], seg[1]), ps = g.attributes.position, ns = g.attributes.normal, p = {pos: [], aA: [], aB: [], idx: Array.from(g.index.array)};
    for(let i = 0; i < ps.count; i++){ p.pos.push(ps.getX(i) + o[0] - n.x * r * sink, ps.getY(i) + o[1] - n.y * r * sink, ps.getZ(i) + o[2]); p.aA.push(u, Math.sin(a), part, 0); p.aB.push(Math.sign(o[0]) || 1, 0, 0, ns.getX(i) * n.x + ns.getY(i) * n.y); }
    g.dispose(); done(p); }
  for(let k = 0; k < 5; k++) ball(0.035 + k * 0.03, Math.PI / 2, rr(0.04, 0.052), 0.45, 5, [7, 5]);
  for(const sd of [-1, 1]){ for(let k = 0; k < 5; k++) ball(0.045 + k * 0.03, Math.PI / 2 + sd * 0.62, rr(0.036, 0.05), 0.45, 5, [7, 5]);
    for(let k = 0; k < 4; k++) ball(0.05 + k * 0.042, sd > 0 ? -0.22 : Math.PI + 0.22, rr(0.04, 0.055), 0.5, 5, [7, 5]);
    for(let k = 0; k < 2; k++) ball(0.03 + k * 0.04, -Math.PI / 2 + sd * 0.5, 0.045, 0.5, 5, [7, 5]);
    ball(0.262, sd > 0 ? -0.1 : Math.PI + 0.1, 0.074, 0.5, 4, [14, 10]); }
  const geo = (() => { const pos = [], nor = [], aA = [], aB = [], idx = []; for(const p of parts){ const off = pos.length / 3; pos.push(...p.pos); nor.push(...p.nor); aA.push(...p.aA); aB.push(...p.aB); for(const i of p.idx) idx.push(i + off); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setAttribute('aA', new T.Float32BufferAttribute(aA, 4)); g.setAttribute('aB', new T.Float32BufferAttribute(aB, 4)); g.setIndex(idx);
    g.boundingSphere = new T.Sphere(new T.Vector3(0, 0, 0), 4.6); return g; })();

  /* ---------- the constellations: drawn once, wrapped from the ridge of the back (top of the picture) to the middle of the belly, the same on both sides ---------- */
  const map = (() => { const c = document.createElement('canvas'); c.width = 1024; c.height = 256; const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 1024, 256);
    const star = (x, y, r, a) => { const gr = g.createRadialGradient(x, y, 0, x, y, r * 2.6); gr.addColorStop(0, `rgba(255,0,0,${a})`); gr.addColorStop(0.3, `rgba(255,0,0,${a * 0.5})`); gr.addColorStop(1, 'rgba(255,0,0,0)'); g.fillStyle = gr; g.fillRect(x - r * 3, y - r * 3, r * 6, r * 6);
      if(r > 2.4){ g.strokeStyle = `rgba(255,0,0,${a * 0.7})`; g.lineWidth = 0.9; g.beginPath(); g.moveTo(x - r * 3.4, y); g.lineTo(x + r * 3.4, y); g.moveTo(x, y - r * 3.4); g.lineTo(x, y + r * 3.4); g.stroke(); } };
    g.globalCompositeOperation = 'lighter';
    for(let k = 0; k < 7; k++){ let x = 110 + k * 125 + rr(-24, 24), y = rr(30, 78); const pts = [[x, y]]; for(let j = 0, n = 3 + Math.floor(rnd() * 2); j < n; j++){ x += rr(-58, 58); y = clamp(y + rr(-34, 34), 14, 104); pts.push([x, y]); }
      if(rnd() < 0.6) pts.push(pts[Math.floor(rnd() * 2)]);   // some close into a loop
      g.strokeStyle = 'rgba(120,0,0,0.9)'; g.lineWidth = 2.6; g.beginPath(); pts.forEach((q, i) => i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])); g.stroke(); pts.forEach(q => star(q[0], q[1], rr(3.6, 6), 1)); }
    for(let k = 0; k < 70; k++) star(rr(30, 1010), rr(4, 112), rr(1.4, 2.6), rr(0.5, 1));
    // green: a row of lights along each flank, larger toward the middle
    for(let x = 250; x < 940; x += 30){ const r = 4.2 + 3 * Math.sin((x - 250) / 690 * Math.PI), y = 132 + Math.sin(x * 0.012) * 5, gr = g.createRadialGradient(x, y, 0, x, y, r * 2.2); gr.addColorStop(0, 'rgba(0,255,0,1)'); gr.addColorStop(0.4, 'rgba(0,255,0,0.55)'); gr.addColorStop(1, 'rgba(0,255,0,0)'); g.fillStyle = gr; g.fillRect(x - 18, y - 18, 36, 36); }
    const t = new T.CanvasTexture(c); t.flipY = false; t.wrapS = t.wrapT = T.ClampToEdgeWrapping; t.anisotropy = 4; return t; })();

  /* ---------- the shaders ---------- */
  const E0 = (zOf(0.3)).toFixed(4), E1 = (zOf(1) - zOf(0.3)).toFixed(4);
  const VS = `attribute vec4 aA; attribute vec4 aB; uniform float uPh, uSwim, uFlapL, uFlapR, uSweep; uniform vec3 uPiv, uCamO;
    varying vec4 vA; varying vec4 vB; varying vec3 vObj; varying vec3 vN; varying vec3 vW; varying vec3 vVo;
    // the swimming wave: how far the spine is lifted at z, and its slope there
    vec2 bend(float z){ float e = (z - (${E0})) / ${E1}, pe = max(e, 0.0), A = uSwim * (0.48 * pe * pe + 0.05 * e), dA = uSwim * (0.96 * pe + 0.05), th = uPh - 2.4 * e;
      return vec2(A * sin(th), (dA * sin(th) - 2.4 * A * cos(th)) / ${E1}); }
    vec3 rx(vec3 v, float c, float s){ return vec3(v.x, v.y * c + v.z * s, -v.y * s + v.z * c); }
    void main(){ vA = aA; vB = aB; vObj = position; vVo = uCamO - position; vec3 p = position, n = normal; float part = aA.z, zr = p.z, extra = 0.0;
      if(part > 0.5 && part < 1.5){ vec3 pv = vec3(uPiv.x * aB.x, uPiv.y, uPiv.z); float f = (aB.x > 0.0 ? uFlapR : uFlapL) * (0.3 + 0.7 * aA.w) * aB.x, sw = -uSweep * aB.x * (0.5 + 0.5 * aA.w);
        float c = cos(f), s = sin(f), c2 = cos(sw), s2 = sin(sw); vec3 r = p - pv; r = vec3(r.x * c - r.y * s, r.x * s + r.y * c, r.z); r = vec3(r.x * c2 + r.z * s2, r.y, -r.x * s2 + r.z * c2);
        n = vec3(n.x * c - n.y * s, n.x * s + n.y * c, n.z); n = vec3(n.x * c2 + n.z * s2, n.y, -n.x * s2 + n.z * c2); p = pv + r; zr = pv.z; }
      if(part > 1.5 && part < 2.5){ zr = ${ZF.toFixed(4)}; float th = uPh - 2.4 * (zr - (${E0})) / ${E1}; extra = uSwim * (0.42 * sin(th - 1.57) + aA.w * 0.5 * sin(th - 2.3)); }
      vec2 b = bend(zr); float ang = atan(b.y) + extra, c = cos(ang), s = sin(ang);
      p = vec3(0.0, b.x, zr) + rx(vec3(p.x, p.y, p.z - zr), c, s); n = rx(n, c, s);
      vec4 w = modelMatrix * vec4(p, 1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix) * n); gl_Position = projectionMatrix * viewMatrix * w; }`;
  const FS = `precision highp float; uniform sampler2D uMap; uniform float uT, uSong, uSongK, uEarthK, uLife; uniform vec3 uSunDir, uEarthP, uNebA, uNebB, uGlowC;
    varying vec4 vA; varying vec4 vB; varying vec3 vObj; varying vec3 vN; varying vec3 vW; varying vec3 vVo;
    float h31(vec3 p){ p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
    vec3 h33(vec3 p){ p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
    float n3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
      return mix(mix(mix(h31(i), h31(i + vec3(1, 0, 0)), f.x), mix(h31(i + vec3(0, 1, 0)), h31(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(h31(i + vec3(0, 0, 1)), h31(i + vec3(1, 0, 1)), f.x), mix(h31(i + vec3(0, 1, 1)), h31(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
    float fbm(vec3 p){ return 0.55 * n3(p) + 0.28 * n3(p * 2.1 + 7.3) + 0.17 * n3(p * 4.3 + 2.1); }
    vec3 hue(float h){ return clamp(abs(mod(h * 6.0 + vec3(0.0, 4.0, 2.0), 6.0) - 3.0) - 1.0, 0.0, 1.0); }
    float stars(vec3 p, float t){ vec3 i = floor(p), f = fract(p) - 0.5; vec3 r = h33(i); float d = length(f - (r - 0.5) * 0.55), on = step(0.62, r.z);
      return on * smoothstep(0.05 + 0.12 * r.x, 0.0, d) * (0.6 + 0.4 * sin(t * (1.0 + r.y * 3.0) + r.x * 40.0)); }
    void main(){ float u = vA.x, top = vA.y, part = vA.z, span = vA.w, chord = vB.y;
      vec3 N = normalize(vN) * (gl_FrontFacing ? 1.0 : -1.0), V = normalize(cameraPosition - vW), vo = normalize(vVo);
      float nv = max(dot(N, V), 0.0), fres = pow(1.0 - nv, 3.0), body = step(part, 0.5), fin = step(0.5, part) * step(part, 3.5);
      float back = smoothstep(-0.2, 0.42, top), belly = smoothstep(-0.3, -0.8, top) * smoothstep(0.94, 0.62, u) * body;
      float band = exp(-pow((u - uSong) / 0.085, 2.0)) * uSongK;   // the song: a band of light on its way from nose to tail
      // skin
      float mott = fbm(vObj * vec3(5.0, 5.0, 2.2));
      vec3 skin = mix(vec3(0.035, 0.085, 0.26), vec3(0.012, 0.02, 0.075), back) * (0.75 + 0.5 * mott);
      vec3 pale = vec3(0.40, 0.43, 0.62) * (0.8 + 0.35 * mott);
      skin = mix(skin, pale, belly);
      // the flippers and the flukes are white underneath, with dark edges and scratches, as a humpback's are
      float under = fin * step(part, 2.5) * smoothstep(0.1, -0.5, top) * smoothstep(0.02, 0.2, chord) * smoothstep(1.0, 0.72, chord) * smoothstep(1.0, 0.8, span) * smoothstep(0.35, 0.6, mott + 0.25);
      skin = mix(skin, pale, under * 0.9);
      // white speckles on the chin and the knobs
      float speck = smoothstep(0.7, 0.78, n3(vObj * 46.0)) * smoothstep(0.22, 0.04, u) * body;
      skin = mix(skin, vec3(0.55, 0.6, 0.72), speck * 0.4);
      skin *= 1.0 - 0.75 * vB.z * body;   // the lip line
      // the throat grooves: from the chin back to the middle of the belly
      float ang = atan(vB.x, -top), pk = body * smoothstep(0.03, 0.09, u) * (1.0 - smoothstep(0.46, 0.57, u)) * smoothstep(0.12, -0.25, top);
      float groove = smoothstep(0.55, 0.96, 0.5 + 0.5 * cos(ang * 34.0)) * pk;
      skin *= 1.0 - 0.6 * groove;
      // light: the sun, the blue of the Earth, the lilac of the sky
      float nl = dot(N, normalize(uSunDir)), dif = smoothstep(-0.25, 1.0, nl); vec3 Le = normalize(uEarthP - vW);
      vec3 light = vec3(1.25, 1.1, 0.9) * dif * 1.15 + vec3(0.2, 0.42, 0.95) * max(dot(N, Le), 0.0) * uEarthK + vec3(0.2, 0.17, 0.38) * (0.7 + 0.3 * N.y);
      vec3 col = skin * light;
      col += vec3(1.0, 0.92, 0.8) * pow(max(dot(N, normalize(normalize(uSunDir) + V)), 0.0), 60.0) * 0.55 * (1.0 - belly * 0.5);
      // the back is a window into space: gas and stars that sit inside the body
      vec3 p1 = vObj - vo * 0.1, p2 = vObj - vo * 0.3;
      float neb = fbm(p2 * 1.7 + vec3(0.0, uT * 0.02, uT * 0.05)), neb2 = fbm(p2 * 2.9 + vec3(4.0, -uT * 0.03, 1.0));
      vec3 gas = mix(uNebA, uNebB, smoothstep(0.34, 0.68, neb2)); gas = mix(gas, vec3(1.0, 0.5, 0.28), smoothstep(0.6, 0.82, neb) * 0.55);
      vec3 space = gas * pow(smoothstep(0.4, 0.8, neb), 1.5) * 1.15 * (0.8 + band);
      space += vec3(0.82, 0.95, 1.0) * stars(p1 * 5.0, uT) * 1.6 + vec3(1.0, 0.86, 0.7) * stars(p2 * 2.7, uT * 0.7) * 2.4;
      float win = back * (1.0 - under) * mix(1.0, 0.75, fin);
      col = mix(col, col * 0.5 + space, win * 0.95);
      // constellations and the row of lights down each flank
      vec2 mp = texture2D(uMap, vec2(u, acos(clamp(top, -1.0, 1.0)) / 3.14159)).rg * body;
      float tw = 0.75 + 0.25 * sin(uT * 2.3 + u * 40.0);
      col += vec3(1.0, 0.8, 0.45) * mp.r * (1.3 * tw + 3.0 * band) + uGlowC * mp.g * (0.9 + 0.5 * sin(uT * 1.6 - u * 22.0) + 3.0 * band);
      // glow in the grooves, on the knobs and along the trailing edges; all of it flares as the song goes by
      float run = 0.5 + 0.5 * sin(uT * 1.3 - u * 26.0);
      col += uGlowC * groove * (0.3 + 0.35 * run + 2.2 * band);
      float edge = fin * max(smoothstep(0.72, 1.0, chord), smoothstep(0.9, 1.0, span) * 0.7);
      col += mix(uGlowC, vec3(1.0, 0.4, 0.85), smoothstep(0.2, 1.0, span)) * edge * (0.75 + 1.5 * band + 0.25 * run);
      float knob = step(4.5, part) * smoothstep(0.55, 1.0, vB.w);
      col += uGlowC * knob * (0.9 + 0.5 * sin(uT * 2.0 + u * 90.0) + 2.0 * band);
      // the eye: a dark ball, a ring of gold, a point of light
      if(part > 3.5 && part < 4.5){ float c = vB.w; vec3 iris = mix(vec3(1.0, 0.72, 0.2), uGlowC, smoothstep(0.86, 0.72, c));
        col = mix(vec3(0.012, 0.016, 0.04), iris * (1.1 + band), smoothstep(0.74, 0.8, c) * smoothstep(0.93, 0.9, c)) + vec3(1.0) * pow(max(dot(N, normalize(normalize(uSunDir) + V)), 0.0), 90.0) * 1.5; }
      // the rim: a rainbow that slides along the body
      col += (hue(u * 0.75 + uT * 0.05 + top * 0.12) * 0.7 + vec3(0.2, 0.5, 1.0) * 0.3) * fres * (0.85 + 1.4 * band) + uGlowC * band * 0.1;
      gl_FragColor = vec4(col * uLife, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`;
  // tints: the gas colours and the glow, so no two whales in a pod look alike
  const TINTS = [[[0.62, 0.1, 0.95], [0.05, 0.7, 0.9], [0.25, 0.95, 1.0]], [[0.95, 0.2, 0.5], [0.95, 0.6, 0.15], [1.0, 0.75, 0.4]], [[0.1, 0.75, 0.5], [0.15, 0.3, 1.0], [0.4, 1.0, 0.75]], [[1.0, 0.35, 0.75], [0.45, 0.6, 1.0], [1.0, 0.7, 0.95]]];
  const tmp = new T.Vector3();

  function make(tint){
    const tn = TINTS[(tint || 0) % TINTS.length];
    const U = {uMap: {value: map}, uT: {value: 0}, uPh: {value: 0}, uSwim: {value: 1}, uFlapL: {value: 0}, uFlapR: {value: 0}, uSweep: {value: 0}, uPiv: {value: new T.Vector3(PIV[0], PIV[1], PIV[2])}, uCamO: {value: new T.Vector3(0, 0, 30)},
      uSong: {value: -1}, uSongK: {value: 0}, uEarthK: {value: 0.5}, uLife: {value: 1}, uSunDir: {value: sunDir || new T.Vector3(0.5, 0.6, 0.4)}, uEarthP: {value: earthPos || new T.Vector3(0, -1000, 0)},
      uNebA: {value: new T.Vector3(...tn[0])}, uNebB: {value: new T.Vector3(...tn[1])}, uGlowC: {value: new T.Vector3(...tn[2])}};
    const mat = new T.ShaderMaterial({uniforms: U, vertexShader: VS, fragmentShader: FS, side: T.DoubleSide});
    const g = new T.Group(), m = new T.Mesh(geo, mat); g.add(m);
    m.onBeforeRender = (r, s, cam) => { tmp.copy(cam.position); m.worldToLocal(tmp); U.uCamO.value.copy(tmp); };
    let ph = rr(0, TAU), song = null, roll = 0;
    const wh = {g, U, mesh: m,
      // swim: how hard the tail works (1 is cruising); beat: how fast. lean: -1..1, one flipper up and one down, as in a turn
      update(dt, t, swim, beat, lean){ ph += dt * 1.5 * (beat || 1); U.uPh.value = ph; U.uSwim.value = swim; U.uT.value = t; roll += ((lean || 0) - roll) * Math.min(1, dt * 2);
        const row = Math.sin(t * 0.8) * 0.16 * Math.min(1.5, swim); U.uFlapR.value = 0.1 + row + roll * 0.5; U.uFlapL.value = 0.1 + row - roll * 0.5; U.uSweep.value = 0.12 + Math.sin(t * 0.8 - 1.2) * 0.14;
        if(earthPos){ g.getWorldPosition(tmp); U.uEarthK.value = clamp(520 / tmp.distanceTo(earthPos), 0.15, 1.1); }
        if(song){ song.x += dt * song.v; U.uSong.value = song.x; U.uSongK.value = song.k * smooth(-0.15, 0.02, song.x) * (1 - smooth(1.0, 1.25, song.x)); if(song.x > 1.3){ song = null; U.uSongK.value = 0; } } },
      // a band of light from nose to tail, about two seconds long
      sing(k, v){ song = {x: -0.15, k: k ?? 1, v: v ?? 0.6}; },
      tint(i){ const c = TINTS[i % TINTS.length]; U.uNebA.value.set(...c[0]); U.uNebB.value.set(...c[1]); U.uGlowC.value.set(...c[2]); },
      get singing(){ return !!song; },
      // where a part of it is in the world: 'head', 'blow' (the blowhole), 'tail' (the root of the flukes), 'flukeL', 'flukeR', 'eye'
      point(name, out){ const sw = U.uSwim.value, e = (ZF - zOf(0.3)) / (zOf(1) - zOf(0.3)), A = sw * (0.48 * e * e + 0.05 * e), y = A * Math.sin(ph - 2.4 * e);
        if(name === 'head') out.set(0, 0, zOf(0) - 0.1); else if(name === 'blow') out.set(0, HT(0.185) * L + 0.05, zOf(0.185)); else if(name === 'eye') out.set(W(0.262) * L, -0.03, zOf(0.262));
        else if(name === 'tail') out.set(0, y, zOf(1)); else out.set(name === 'flukeL' ? -0.9 : 0.9, y, zOf(1) + 0.25);
        return g.localToWorld(out); },
      dispose(){ mat.dispose(); }};
    return wh;
  }

  /* ---------- rings of light: the song made visible ---------- */
  const ringGeo = new T.PlaneGeometry(2, 2), rings = [];
  const ringFS = `uniform float uK, uA; uniform vec3 uC; varying vec2 vUv;
    vec3 hue(float h){ return clamp(abs(mod(h * 6.0 + vec3(0.0, 4.0, 2.0), 6.0) - 3.0) - 1.0, 0.0, 1.0); }
    void main(){ vec2 p = vUv * 2.0 - 1.0; float r = length(p), w = mix(0.09, 0.014, uK), k = smoothstep(w, 0.0, abs(r - 0.93)) + 0.25 * smoothstep(w * 3.0, 0.0, abs(r - 0.93));
      float a = k * (1.0 - uK) * (1.0 - uK) * uA; if(a < 0.003) discard; vec3 c = mix(uC, hue(atan(p.y, p.x) / 6.2832 + uK * 0.6), 0.4); gl_FragColor = vec4(c * a, a);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`;
  for(let k = 0; k < 10; k++){ const m = new T.Mesh(ringGeo, new T.ShaderMaterial({transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, uniforms: {uK: {value: 0}, uA: {value: 1}, uC: {value: new T.Color(0x66eeff)}},
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: ringFS}));
    m.visible = false; m.frustumCulled = false; m.renderOrder = 4; scene.add(m); rings.push({m, t: 0, dur: 0, size: 1, wait: 0, flat: false}); }
  // a ring that grows to size metres across in secs. flatUp: lie in the plane with this normal (a splash) instead of facing the camera
  function ring(pos, size, col, secs, flatUp, wait, a){ const r = rings.find(x => x.dur <= 0); if(!r) return; r.t = 0; r.dur = secs || 3; r.size = size; r.wait = wait || 0; r.flat = !!flatUp; r.m.position.copy(pos); r.m.material.uniforms.uC.value.set(col ?? 0x66eeff); r.m.material.uniforms.uA.value = a ?? 0.8;
    if(flatUp) r.m.quaternion.setFromUnitVectors(tmp.set(0, 0, 1), flatUp); }
  function step(dt, cam){ for(const r of rings){ if(r.dur <= 0) continue; if(r.wait > 0){ r.wait -= dt; continue; } r.t += dt; const k = r.t / r.dur; if(k >= 1){ r.dur = 0; r.m.visible = false; continue; }
      r.m.visible = true; r.m.material.uniforms.uK.value = k; r.m.scale.setScalar(r.size * 0.5 * (0.06 + 0.94 * (1 - Math.pow(1 - k, 2.2)))); if(!r.flat) r.m.quaternion.copy(cam.quaternion); } }
  function clear(){ for(const r of rings){ r.dur = 0; r.m.visible = false; } }
  return {make, ring, step, clear, tris: geo.index.count / 3, L};
}
