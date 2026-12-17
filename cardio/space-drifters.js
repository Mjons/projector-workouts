/* Drifters for Prism Run: water bears (tardigrades) paddling through space, and astronauts at ease, floating loose like rag dolls.

   Tardigrades: one instanced mesh holds all of them. The eight stubby legs paddle in the vertex shader, so a bear costs nothing per frame
   but its place. The skin is see-through and rim-lit, as under a microscope's dark field: the gut, the sucking pharynx, the stylets and a
   clutch of eggs glow inside a wrinkled, papillate cuticle. Each foot has four hooked claws; two dark eyespots sit behind the snout.

   Astronauts: one skinned mesh each, 11 bones. Every joint is a soft spring pulled towards a relaxed pose (the floating "neutral body
   posture", a lounge with hands behind the helmet, a lotus, a star); the springs overshoot and sway, lag when the body turns, splay out
   when it spins and fling when it is knocked, so they move like rag dolls. One naps in the road in Comet Alley and gets booped.

   frame(s, o) gives the road's frame at s (position, forward, up, right), as in prism-run.js. */
export function makeDrifters({T, scene, frame, env, quality = () => 2, sfx, onBump}){
  const TAU = Math.PI * 2, Q = quality();
  let seed = 913; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, rr = (a, b) => a + rnd() * (b - a);
  const sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const V = (x, y, z) => new T.Vector3(x, y, z);
  const mix3 = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
  const angDiff = (x, y) => { let d = (x - y) % TAU; if(d > Math.PI) d -= TAU; if(d < -Math.PI) d += TAU; return d; };
  const F0 = {};
  // a place beside the road, with the road's own axes there
  const place = (s, off, up) => { const o = frame(s, F0); return {p: V(o.x + o.rx * off + o.ux * up, o.y + o.ry * off + o.uy * up, o.z + o.rz * off + o.uz * up), f: V(o.fx, o.fy, o.fz), u: V(o.ux, o.uy, o.uz), r: V(o.rx, o.ry, o.rz), c: V(o.x, o.y, o.z)}; };
  const M4 = new T.Matrix4();
  // a rotation from axes: the body's head (+y) and its front (-z)
  const qFrom = (head, front, out) => { const y = head.clone().normalize(), z = front.clone().negate(); z.addScaledVector(y, -z.dot(y)).normalize(); const x = new T.Vector3().crossVectors(y, z); M4.makeBasis(x, y, z); return (out || new T.Quaternion()).setFromRotationMatrix(M4); };

  // merge three.js geometries into flat arrays, each moved by a matrix and coloured by a function of its position
  function sink(){
    const o = {P: [], N: [], C: [], I: [], extra: {}};
    o.add = (g, m, color, attrs) => {
      const base = o.P.length / 3, p = g.attributes.position, n = g.attributes.normal, v = V(0, 0, 0), w = V(0, 0, 0), nm = new T.Matrix3().getNormalMatrix(m);
      for(let i = 0; i < p.count; i++){
        v.fromBufferAttribute(p, i).applyMatrix4(m); w.fromBufferAttribute(n, i).applyMatrix3(nm).normalize();
        o.P.push(v.x, v.y, v.z); o.N.push(w.x, w.y, w.z); const c = typeof color === 'function' ? color(v) : color; o.C.push(c[0], c[1], c[2]);
        if(attrs) for(const k in attrs){ const val = typeof attrs[k] === 'function' ? attrs[k](v) : attrs[k]; (o.extra[k] = o.extra[k] || []).push(...(Array.isArray(val) ? val : [val])); }
      }
      if(g.index) for(const k of g.index.array) o.I.push(base + k); else for(let i = 0; i < p.count; i++) o.I.push(base + i);
    };
    o.geo = sizes => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(o.P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(o.N, 3)); g.setAttribute('color', new T.Float32BufferAttribute(o.C, 3));
      for(const k in o.extra) g.setAttribute(k, new T.Float32BufferAttribute(o.extra[k], (sizes && sizes[k]) || 1)); g.setIndex(o.I); return g; };
    return o;
  }
  const mtx = (x, y, z, sx, sy, sz, rx, ry, rz) => new T.Matrix4().compose(V(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx || 0, ry || 0, rz || 0)), V(sx, sy ?? sx, sz ?? sx));

  /* ================= water bears ================= */
  // body along z: the snout at z = -1.05, the tail at +1.03; +y is the back. Five segments: the head and four that carry a pair of legs each
  const FOLDS = [0.165, 0.345, 0.525, 0.705, 0.865];
  const bodyR = (u, a) => {
    let r = 0.44 * Math.pow(Math.sin(Math.PI * Math.min(1, (u + 0.025) / 1.025)), 0.58);
    for(const f of FOLDS) r *= 1 - 0.075 * Math.exp(-Math.pow((u - f) / 0.022, 2));   // the folds between segments
    const s = Math.sin(a);
    r *= 1 + 0.012 * Math.sin(u * 140 + Math.cos(a * 3) * 1.5);   // fine wrinkles round the cuticle
    r *= 1 + 0.035 * Math.pow(Math.max(0, Math.sin(u * 72) * Math.sin(a * 9)), 6) * sm(0.08, 0.2, u);   // papillae: little bumps in rows
    r *= 1 + 0.05 * Math.pow(Math.max(0, s), 2) * (0.6 + 0.4 * Math.cos((u - 0.08) * TAU * 5.5));   // the back swells between folds
    r *= 1 + 0.22 * Math.pow(Math.max(0, Math.cos(a * 3)), 4) * Math.exp(-Math.pow(u / 0.035, 2));   // lobes round the mouth
    return r;
  };
  const bodyP = (u, a) => { const r = bodyR(u, a), s = Math.sin(a); return V(Math.cos(a) * r, s * r * (s < 0 ? 0.8 : 1) + 0.045 * Math.sin(Math.PI * u), -1.05 + u * 2.08); };
  const CREAM = [0.93, 0.76, 0.55], FOLD = [0.5, 0.33, 0.24], BELLY = [0.98, 0.9, 0.76], DARK = [0.12, 0.05, 0.05];
  const bodyC = (u, a) => {
    let k = 0; for(const f of FOLDS) k += Math.exp(-Math.pow((u - f) / 0.028, 2));
    let c = mix3(CREAM, FOLD, Math.min(1, k) * 0.9); const s = Math.sin(a);
    if(s < -0.2) c = mix3(c, BELLY, 0.35 * Math.min(1, (-s - 0.2) * 2));
    c = mix3(c, [1, 0.95, 0.86], 0.45 * Math.pow(Math.max(0, Math.sin(u * 72) * Math.sin(a * 9)), 6));
    if(u < 0.03) c = mix3(c, [0.42, 0.2, 0.15], sm(0.03, 0, u));
    if(Math.sin(u * 311 + a * 17) * Math.sin(u * 97 - a * 29) > 0.93) c = mix3(c, [0.62, 0.42, 0.25], 0.5);   // flecks of pigment
    return c;
  };
  function bearGeo(){
    const NU = Q >= 2 ? 60 : 40, NA = Q >= 2 ? 30 : 20, NL = Q >= 2 ? 10 : 7;
    const P = [], C = [], LG = [], HP = [], WW = [], I = [];
    const vtx = (p, c, leg, hip, w) => { P.push(p.x, p.y, p.z); C.push(c[0], c[1], c[2]); LG.push(leg); HP.push(hip ? hip.x : 0, hip ? hip.y : 0, hip ? hip.z : 0); WW.push(w || 0); return P.length / 3 - 1; };
    for(let i = 0; i <= NU; i++){ const u = i / NU; for(let j = 0; j < NA; j++){ const a = j / NA * TAU; vtx(bodyP(u, a), bodyC(u, a), -1); } }
    for(let i = 0; i < NU; i++) for(let j = 0; j < NA; j++){ const a = i * NA + j, a1 = i * NA + (j + 1) % NA, b = a + NA, b1 = a1 + NA; I.push(a, a1, b, a1, b1, b); }
    { const c = vtx(V(0, 0.005, -0.99), [0.25, 0.1, 0.08], -1); for(let j = 0; j < NA; j++) I.push(c, (j + 1) % NA, j); }   // the mouth, a dark round opening
    // tube along a path of points with a radius at each; frames carried along so the rings never twist
    const tubeAlong = (pts, rads, ring, colorAt, leg, hip, wAt) => {
      const n = pts.length, base = P.length / 3; let prevN = null;
      for(let i = 0; i < n; i++){
        const t = V(0, 0, 0).subVectors(pts[Math.min(n - 1, i + 1)], pts[Math.max(0, i - 1)]).normalize();
        let nn = prevN ? prevN.clone().addScaledVector(t, -prevN.dot(t)) : V(0, 0, 1).cross(t); if(nn.lengthSq() < 1e-6) nn = V(1, 0, 0).cross(t); nn.normalize(); prevN = nn;
        const bb = V(0, 0, 0).crossVectors(t, nn);
        for(let k = 0; k < ring; k++){ const a = k / ring * TAU, d = nn.clone().multiplyScalar(Math.cos(a)).addScaledVector(bb, Math.sin(a)); vtx(pts[i].clone().addScaledVector(d, rads[i]), colorAt(i / (n - 1)), leg, hip, wAt(i / (n - 1))); }
      }
      for(let i = 0; i < n - 1; i++) for(let k = 0; k < ring; k++){ const a = base + i * ring + k, a1 = base + i * ring + (k + 1) % ring, b = a + ring, b1 = a1 + ring; I.push(a, a1, b, a1, b1, b); }
    };
    // eight legs: three pairs under the body, and the last pair pointing back
    const LEGS = [{u: 0.31, a: 0.92, d: [0.55, -1, -0.18]}, {u: 0.49, a: 0.95, d: [0.62, -1, 0]}, {u: 0.67, a: 0.92, d: [0.55, -1, 0.15]}, {u: 0.925, a: 0.55, d: [0.35, -0.55, 0.85]}];
    LEGS.forEach((L, pi) => [-1, 1].forEach(sg => {
      const leg = pi * 2 + (sg > 0 ? 1 : 0), a = -Math.PI / 2 + sg * L.a, s0 = bodyP(L.u, a), hip = V(s0.x * 0.82, s0.y * 0.82, s0.z), d = V(sg * L.d[0], L.d[1], L.d[2]).normalize();
      const LEN = pi === 3 ? 0.3 : 0.34, pts = [], rads = [];
      for(let i = 0; i <= NL; i++){ const w = i / NL; pts.push(hip.clone().addScaledVector(d, LEN * w)); rads.push((0.115 + (0.08 - 0.115) * w) * (1 - 0.13 * Math.exp(-Math.pow((w - 0.38) / 0.06, 2)) - 0.13 * Math.exp(-Math.pow((w - 0.7) / 0.06, 2))) * (1 + 0.04 * Math.sin(w * 40))); }
      for(let k = 1; k <= 4; k++){ const f = k / 4 * Math.PI / 2; pts.push(hip.clone().addScaledVector(d, LEN + 0.07 * Math.sin(f))); rads.push(0.08 * Math.cos(f) + 0.001); }   // the round foot
      const nAll = pts.length;
      tubeAlong(pts, rads, Q >= 2 ? 10 : 8, t => { const w = t * nAll / (NL + 1); return mix3(CREAM, FOLD, 0.25 + 0.35 * Math.exp(-Math.pow((w - 0.38) / 0.07, 2)) + 0.35 * Math.exp(-Math.pow((w - 0.7) / 0.07, 2)) + 0.2 * w); }, leg, hip, t => Math.min(1, t * nAll / (NL + 1)));
      // four hooked claws on each foot, the hooks curling back towards the body
      const foot = hip.clone().addScaledVector(d, LEN + 0.035), ref = pi < 3 ? V(0, 0, -1) : V(0, -1, 0), o = ref.clone().addScaledVector(d, -ref.dot(d)).normalize(), side = V(0, 0, 0).crossVectors(d, o);
      for(const th of (Q >= 2 ? [-0.8, -0.28, 0.28, 0.8] : [-0.5, 0.5])){
        const sp = o.clone().multiplyScalar(Math.cos(th)).addScaledVector(side, Math.sin(th)), cp = [], cr = [];
        for(let k = 0; k <= 4; k++){ const t = k / 4; cp.push(foot.clone().addScaledVector(sp, 0.025 + 0.095 * t).addScaledVector(d, 0.075 * t - 0.1 * t * t * t)); cr.push(0.017 * (1 - t) + 0.0015); }
        tubeAlong(cp, cr, 5, t => mix3([0.55, 0.36, 0.16], [0.25, 0.14, 0.06], t), leg, hip, () => 1);
      }
    }));
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('color', new T.Float32BufferAttribute(C, 3));
    g.setAttribute('aLeg', new T.Float32BufferAttribute(LG, 1)); g.setAttribute('aHip', new T.Float32BufferAttribute(HP, 3)); g.setAttribute('aW', new T.Float32BufferAttribute(WW, 1));
    g.setIndex(I); g.computeVertexNormals(); return g;
  }
  // what glows inside: the gut with its meal, the pharynx bulb with its stripes, the mouth tube and stylets, the brain, the eggs
  function organGeo(){
    const k = sink(), S = new T.SphereGeometry(1, Q >= 2 ? 14 : 10, Q >= 2 ? 10 : 7), CY = new T.CylinderGeometry(1, 1, 1, 8, 1);
    k.add(S, mtx(0, -0.03, 0.17, 0.19, 0.16, 0.5), p => mix3([0.3, 0.6, 0.16], [0.5, 0.32, 0.1], 0.5 + 0.5 * Math.sin(p.z * 23 + p.x * 40) * Math.sin(p.y * 31)));
    k.add(S, mtx(0, 0.0, -0.68, 0.085, 0.08, 0.11), p => mix3([0.98, 0.55, 0.5], [0.7, 0.25, 0.3], Math.pow(Math.abs(Math.sin(p.z * 80)), 4)));
    k.add(CY, mtx(0, 0, -0.9, 0.02, 0.24, 0.02, Math.PI / 2), [0.9, 0.75, 0.55]);
    for(const sg of [-1, 1]){ k.add(CY, mtx(sg * 0.028, 0, -0.86, 0.007, 0.24, 0.007, Math.PI / 2, 0, 0).premultiply(new T.Matrix4().makeRotationY(sg * 0.12)), [0.95, 0.9, 0.75]); k.add(S, mtx(sg * 0.07, 0.07, -0.82, 0.06, 0.05, 0.07), [0.95, 0.85, 0.78]); }
    for(const [x, y, z, r] of [[0.09, 0.1, 0.42, 0.07], [-0.08, 0.12, 0.5, 0.075], [0.05, 0.13, 0.6, 0.065], [-0.1, 0.06, 0.66, 0.06], [0.11, 0.04, 0.7, 0.055]]) k.add(S, mtx(x, y, z, r), [1, 0.62, 0.26]);
    return k.geo();
  }
  const bearU = {uT: {value: 0}}, EYE = bodyP(0.095, Math.PI / 2 - 0.78);
  const bearMat = new T.MeshStandardMaterial({vertexColors: true, roughness: 0.42, metalness: 0, transparent: true, opacity: 0.86, envMap: env || null, envMapIntensity: 0.3});
  bearMat.onBeforeCompile = sh => {
    sh.uniforms.uT = bearU.uT;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
      attribute float aLeg; attribute vec3 aHip; attribute float aW; attribute float aPh; uniform float uT; varying vec3 vObjP; varying float vSc;
      // a leg swings fore and aft about its hip, more towards the foot; the foot curls in on the back stroke
      mat3 legRot(){ if(aLeg < -0.5) return mat3(1.0);
        float ph = aLeg * 1.37 + aPh * 6.2831, rear = step(5.5, aLeg), w = clamp(aW, 0.0, 1.0);
        float a = (0.42 * sin(uT * (1.1 + aPh * 0.5) + ph) * (0.35 + 0.65 * w) + (0.22 + 0.16 * sin(uT * 1.7 + ph)) * w * w) * (1.0 - rear * 0.4);
        float c = cos(a), s = sin(a); return mat3(1.0, 0.0, 0.0, 0.0, c, s, 0.0, -s, c); }`)
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n  mat3 LR = legRot(); objectNormal = LR * objectNormal;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n  if(aLeg > -0.5) transformed = aHip + LR * (transformed - aHip);\n  vObjP = position; vSc = length(instanceMatrix[0].xyz);');
    // the cuticle: rings of wrinkles round the body and a pebbled skin, as a bump on the normal and a shade in the creases (it fades out with distance)
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vObjP; varying float vSc;
      float tbHash(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      float tbN(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(mix(tbHash(i), tbHash(i + vec3(1, 0, 0)), f.x), mix(tbHash(i + vec3(0, 1, 0)), tbHash(i + vec3(1, 1, 0)), f.x), f.y),
                   mix(mix(tbHash(i + vec3(0, 0, 1)), tbHash(i + vec3(1, 0, 1)), f.x), mix(tbHash(i + vec3(0, 1, 1)), tbHash(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
      float tbH(vec3 p){ float w = tbN(p * 5.0), rings = sin(p.z * 58.0 + w * 5.0 + sin(atan(p.y, p.x) * 3.0) * 1.3), cells = tbN(p * 30.0);
        return rings * 0.45 + (cells - 0.5) * 1.1 + (tbN(p * 80.0) - 0.5) * 0.4; }
      float tbFade(){ return 1.0 - smoothstep(0.012, 0.05, length(fwidth(vObjP))); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      float tbh = tbH(vObjP), tbf = tbFade(); diffuseColor.rgb *= mix(1.0, 0.66 + 0.5 * smoothstep(-0.7, 0.6, tbh), tbf);
      float tbe = 1.0 - smoothstep(0.022, 0.04, distance(vec3(abs(vObjP.x), vObjP.yz), vec3(${EYE.x.toFixed(4)}, ${EYE.y.toFixed(4)}, ${EYE.z.toFixed(4)}))); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.05, 0.02, 0.02), tbe);   // eyespots`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      { vec3 dpx = dFdx(-vViewPosition), dpy = dFdy(-vViewPosition); float hx = dFdx(tbh), hy = dFdy(tbh);
        vec3 r1 = cross(dpy, normal), r2 = cross(normal, dpx); float det = dot(dpx, r1);
        normal = normalize(abs(det) * normal - sign(det) * (hx * r1 + hy * r2) * 0.011 * vSc * tbf); }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      float fres = pow(1.0 - abs(dot(normal, normalize(vViewPosition))), 2.0);
      totalEmissiveRadiance += vColor.rgb * (0.07 + fres * 0.45) * (0.75 + 0.25 * smoothstep(-0.7, 0.6, tbh)) + vec3(0.35, 0.55, 0.75) * pow(fres, 3.0) * 0.55;`);
  };
  const organMat = new T.MeshStandardMaterial({vertexColors: true, roughness: 0.6});
  organMat.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  totalEmissiveRadiance += vColor.rgb * 0.75;'); };

  // where they live: a herd crossing the road at the end of Comet Alley, a few round every part of the lap, and two giants far out
  // (the planet dives, 128-444 and 1616-1932 on laps 1 to 3, are left alone)
  const bears = [];
  const bear = (s, off, up, sc, o) => { const pl = place(s, off, up); bears.push(Object.assign({s, B: pl.p, f: pl.f, u: pl.u, r: pl.r, sc, ph: rnd(), rad: rr(2, 6) * sc / 3, w: rr(0.04, 0.09) * (rnd() < 0.5 ? -1 : 1), a0: rr(0, TAU), bob: rr(0.3, 0.7), tilt: rr(-0.35, 0.35), roll: rr(0.15, 0.4), tint: rnd()}, o || {})); };
  const herd = [];
  for(let k = 0; k < 7; k++){ bear(992 + k * 8 + rr(-3, 3), rr(-4, 4), rr(2.6, 7.5), rr(1.1, 1.8), {cross: true, span: 44, speed: rr(0.55, 0.8), dir: k % 2 ? 1 : -1, x0: rr(0, 44)}); herd.push(bears.length - 1); }
  for(const [s0, s1, n] of [[10, 120, 3], [450, 640, 3], [660, 980, 3], [1070, 1380, 3], [1410, 1600, 3], [1940, 2220, 4], [2240, 2600, 3], [2620, 2880, 2]])
    for(let k = 0; k < (Q >= 2 ? n : Math.ceil(n / 2)); k++){ const sd = rnd() < 0.5 ? -1 : 1; bear(rr(s0, s1), sd * rr(9, 46), rr(-6, 22), rr(1, 2.6)); }
  bear(2080, -170, 35, 22, {w: 0.015, rad: 30}); bear(760, 150, 60, 18, {w: -0.012, rad: 26});
  const NB = bears.length, bG = bearGeo();
  const aPh = new Float32Array(NB); bears.forEach((b, i) => { aPh[i] = b.ph; }); bG.setAttribute('aPh', new T.InstancedBufferAttribute(aPh, 1));
  const bearIM = new T.InstancedMesh(bG, bearMat, NB), organIM = new T.InstancedMesh(organGeo(), organMat, NB);
  bearIM.frustumCulled = organIM.frustumCulled = false; bearIM.renderOrder = 2; organIM.renderOrder = 1;
  { const c = new T.Color(); bears.forEach((b, i) => { c.setHSL(0.07 + (b.tint - 0.5) * 0.1, 0.35, 0.82 + b.tint * 0.12); bearIM.setColorAt(i, c); b.col = c.clone(); }); }
  scene.add(organIM, bearIM);
  const heroBear = new T.Object3D(); scene.add(heroBear);   // for the cinematic camera: the herd's middle
  const BQ = new T.Quaternion(), BQ2 = new T.Quaternion(), BX = V(0, 0, 0), BP = V(0, 0, 0), BS = V(1, 1, 1), BH = V(0, 0, 0), BF = V(0, 0, 0), M = new T.Matrix4();
  // only the bears near the camera are drawn (a giant counts as near from far off); the drawn ones are packed to the front of the list
  let bearKey = '';
  function bearsStep(t, cam){
    bearU.uT.value = t; let nb = 0, no = 0, key = '';
    bears.forEach((b, i) => {
      const lim = 110 + 60 * b.sc, d2 = b.B.distanceToSquared(cam.position), on = d2 < lim * lim; if(!on && i !== herd[3]) return;
      if(b.cross){ const x = ((b.x0 + t * b.speed) % b.span) - b.span / 2; BP.copy(b.B).addScaledVector(b.r, x * b.dir).addScaledVector(b.u, Math.sin(t * b.bob + b.ph * 6) * 0.35); BF.copy(b.r).multiplyScalar(b.dir); }
      else { const a = b.a0 + b.w * t; BP.copy(b.B).addScaledVector(b.f, Math.cos(a) * b.rad).addScaledVector(b.r, Math.sin(a) * b.rad).addScaledVector(b.u, Math.sin(t * b.bob + b.ph * 6) * 0.4 * b.sc);
        BF.copy(b.f).multiplyScalar(-Math.sin(a)).addScaledVector(b.r, Math.cos(a)).multiplyScalar(Math.sign(b.w)); }
      BH.copy(b.u).applyAxisAngle(BF, b.tilt + Math.sin(t * 0.3 + b.ph * 5) * b.roll);
      qFrom(BH, BF, BQ); BQ2.setFromAxisAngle(BX.set(1, 0, 0), Math.sin(t * 0.25 + b.ph * 3) * 0.15); BQ.multiply(BQ2);
      if(i === herd[3]) heroBear.position.copy(BP); if(!on) return;
      M.compose(BP, BQ, BS.setScalar(b.sc)); bearIM.setMatrixAt(nb, M); if(d2 < lim * lim * 0.2) organIM.setMatrixAt(no++, M);
      b.slot = nb++; key += i + ',';
    });
    if(key !== bearKey){ bearKey = key; const ph = bG.attributes.aPh, col = bearIM.instanceColor; bears.forEach(b => { if(b.slot >= 0){ ph.setX(b.slot, b.ph); col.setXYZ(b.slot, b.col.r, b.col.g, b.col.b); b.slot = -1; } }); ph.needsUpdate = col.needsUpdate = true; }
    else bears.forEach(b => { b.slot = -1; });
    bearIM.count = nb; organIM.count = no;
    bearIM.instanceMatrix.needsUpdate = organIM.instanceMatrix.needsUpdate = true;
  }

  /* ================= astronauts ================= */
  const BONES = ['pelvis', 'torso', 'head', 'armL', 'foreL', 'armR', 'foreR', 'thighL', 'shinL', 'thighR', 'shinR'];
  const PARENT = [-1, 0, 1, 1, 3, 1, 5, 0, 7, 0, 9];
  const JP = [[0, 1.0, 0], [0, 1.12, 0], [0, 1.55, 0], [-0.29, 1.46, 0], [-0.31, 1.17, 0], [0.29, 1.46, 0], [0.31, 1.17, 0], [-0.115, 0.95, 0], [-0.125, 0.53, 0], [0.115, 0.95, 0], [0.125, 0.53, 0]];
  const B = {}; BONES.forEach((b, i) => { B[b] = i; });
  // the suit: white fabric with grey joints and bearings, a backpack, a chest unit with a lit display, a helmet with a gold visor and two lamps
  function astroGeo(){
    const k = sink(), seg = Q >= 2 ? 1 : 0.6, S = new T.SphereGeometry(1, Math.round(18 * seg), Math.round(12 * seg)), S2 = new T.SphereGeometry(1, 10, 7), BX = new T.BoxGeometry(1, 1, 1), CY = new T.CylinderGeometry(1, 1, 1, Math.round(16 * seg), 1);
    const WHITE = [0.94, 0.95, 0.97], GREY = [0.62, 0.64, 0.69], DGREY = [0.2, 0.21, 0.24], GLOVE = [0.82, 0.83, 0.86];
    const one = b => ({skinIndex: [b, b, 0, 0], skinWeight: [1, 0, 0, 0], aMat: 0});
    const at = (b, mat) => ({skinIndex: [b, b, 0, 0], skinWeight: [1, 0, 0, 0], aMat: mat || 0});
    // a sleeve or trouser leg between two joints: folds of fabric, the child bone taking over from the parent along the first third
    const limb = (a, b, r0, r1, parent, child, opt) => {
      const A = V(...a), Bv = V(...b), len = A.distanceTo(Bv), g = new T.CylinderGeometry(1, 1, len, Math.round(14 * seg), 9, true), p = g.attributes.position;
      for(let i = 0; i < p.count; i++){ const t = (len / 2 - p.getY(i)) / len, r = (r0 + (r1 - r0) * t) * (1 + 0.07 * Math.pow(Math.max(0, Math.sin(t * Math.PI * 3)), 3)); p.setX(i, p.getX(i) * r); p.setZ(i, p.getZ(i) * r); }
      g.computeVertexNormals();
      const m = new T.Matrix4().compose(A.clone().add(Bv).multiplyScalar(0.5), new T.Quaternion().setFromUnitVectors(V(0, 1, 0), A.clone().sub(Bv).normalize()), V(1, 1, 1));
      const tOf = v => Math.max(0, Math.min(1, (A.y - v.y) / (A.y - Bv.y)));
      k.add(g, m, v => (opt && opt.stripe && Math.abs(tOf(v) - 0.42) < 0.06) ? [1, 1, 1] : WHITE,
        {skinIndex: [parent, child, 0, 0], skinWeight: v => { const w = 0.5 + 0.5 * sm(0, 0.35, tOf(v)); return [1 - w, w, 0, 0]; }, aMat: v => (opt && opt.stripe && Math.abs(tOf(v) - 0.42) < 0.06) ? 3 : 0});
    };
    // torso: the hard upper torso, the soft middle, briefs, the waist bearing
    k.add(S, mtx(0, 1.31, 0, 0.26, 0.27, 0.19), WHITE, one(B.torso));
    { const g = new T.CylinderGeometry(0.205, 0.19, 0.22, Math.round(20 * seg), 4, true); k.add(g, mtx(0, 1.08, 0, 1), WHITE, {skinIndex: [B.pelvis, B.torso, 0, 0], skinWeight: v => { const w = sm(0.99, 1.17, v.y); return [1 - w, w, 0, 0]; }, aMat: 0}); }
    k.add(S, mtx(0, 0.94, 0, 0.2, 0.15, 0.165), WHITE, one(B.pelvis));
    k.add(new T.TorusGeometry(0.2, 0.025, 6, Math.round(20 * seg)), mtx(0, 0.99, 0, 1, 1, 1, Math.PI / 2), GREY, one(B.pelvis));
    // chest unit: grey box, coloured switches, a little green display
    k.add(BX, mtx(0, 1.24, -0.19, 0.25, 0.12, 0.09), GREY, one(B.torso));
    [[0.95, 0.25, 0.2], [1, 0.8, 0.2], [0.25, 0.55, 1], [0.95, 0.95, 0.95]].forEach((c, i) => k.add(BX, mtx(-0.085 + i * 0.03, 1.215, -0.238, 0.018, 0.018, 0.012), c, one(B.torso)));
    k.add(BX, mtx(0.06, 1.255, -0.236, 0.07, 0.04, 0.008), [0.3, 1, 0.55], at(B.torso, 2));
    // backpack with a top module, vents and two amber lights
    k.add(BX, mtx(0, 1.32, 0.2, 0.44, 0.56, 0.19), WHITE, one(B.torso));
    k.add(BX, mtx(0, 1.63, 0.18, 0.38, 0.08, 0.17), GREY, one(B.torso));
    for(const y of [1.14, 1.2, 1.26]) k.add(BX, mtx(0, y, 0.296, 0.3, 0.018, 0.01), DGREY, one(B.torso));
    for(const sg of [-1, 1]) k.add(S2, mtx(sg * 0.17, 1.6, 0.275, 0.018), [1, 0.62, 0.15], at(B.torso, 2));
    for(const sg of [-1, 1]){ const TC = sg < 0 ? [0.86, 0.87, 0.9] : [0.98, 0.78, 0.22];   // two tanks, one of them yellow; a nozzle under each
      k.add(CY, mtx(sg * 0.12, 1.42, 0.305, 0.05, 0.2, 0.05), TC, one(B.torso)); k.add(S2, mtx(sg * 0.12, 1.52, 0.305, 0.05), TC, one(B.torso)); k.add(S2, mtx(sg * 0.12, 1.32, 0.305, 0.05), TC, one(B.torso));
      k.add(CY, mtx(sg * 0.12, 1.425, 0.305, 0.053, 0.02, 0.053), DGREY, one(B.torso));
      k.add(CY, mtx(sg * 0.15, 1.025, 0.22, 0.034, 0.05, 0.026), DGREY, one(B.torso)); }
    k.add(CY, mtx(0.17, 1.79, 0.17, 0.006, 0.26, 0.006), DGREY, one(B.torso)); k.add(S2, mtx(0.17, 1.925, 0.17, 0.017), [1, 0.25, 0.2], at(B.torso, 2));   // the antenna and its red light
    k.add(BX, mtx(0, 1.5, 0.297, 0.1, 0.06, 0.008), [0.2, 0.35, 0.8], one(B.torso));   // a blue plate with the flight number
    // neck ring, helmet, visor, lamps
    k.add(new T.TorusGeometry(0.155, 0.03, 6, Math.round(20 * seg)), mtx(0, 1.535, 0, 1, 1, 1, Math.PI / 2), GREY, one(B.torso));
    k.add(S, mtx(0, 1.69, 0.01, 0.195), WHITE, one(B.head));
    { const g = new T.SphereGeometry(0.203, Math.round(18 * seg), Math.round(10 * seg), Math.PI * 1.5 - 1.0, 2.0, 0.72, 1.45); k.add(g, mtx(0, 1.69, 0.0, 1), [1, 0.78, 0.36], at(B.head, 1)); }
    for(const sg of [-1, 1]){ k.add(CY, mtx(sg * 0.185, 1.76, -0.03, 0.035, 0.09, 0.035, Math.PI / 2), GREY, one(B.head)); k.add(S2, mtx(sg * 0.185, 1.76, -0.078, 0.028), [1, 0.96, 0.82], at(B.head, 2)); }
    // shoulders: bearings, sleeves, elbows, forearms, wrist rings, gloves
    for(const [sg, arm, fore] of [[-1, B.armL, B.foreL], [1, B.armR, B.foreR]]){
      k.add(new T.TorusGeometry(0.085, 0.022, 6, Math.round(16 * seg)), mtx(sg * 0.275, 1.44, 0, 1, 1, 1, Math.PI / 2), GREY, one(B.torso));
      limb([sg * 0.29, 1.46, 0], [sg * 0.31, 1.17, 0], 0.08, 0.07, B.torso, arm);
      k.add(S, mtx(sg * 0.31, 1.17, 0, 0.072), WHITE, {skinIndex: [arm, fore, 0, 0], skinWeight: [0.5, 0.5, 0, 0], aMat: 0});
      limb([sg * 0.31, 1.17, 0], [sg * 0.315, 0.92, 0], 0.068, 0.058, arm, fore);
      k.add(new T.TorusGeometry(0.06, 0.018, 6, Math.round(14 * seg)), mtx(sg * 0.315, 0.915, 0, 1, 1, 1, Math.PI / 2), GREY, one(fore));
      k.add(S2, mtx(sg * 0.318, 0.84, -0.005, 0.044, 0.07, 0.062), GLOVE, one(fore));
      k.add(S2, mtx(sg * 0.322, 0.765, -0.025, 0.04, 0.05, 0.055, -0.35), GLOVE, one(fore));
      k.add(S2, mtx(sg * 0.29, 0.84, -0.06, 0.02, 0.042, 0.022, -0.5, 0, sg * 0.3), GLOVE, one(fore));
    }
    // a mission patch on the left shoulder
    k.add(CY, mtx(-0.372, 1.37, 0, 0.05, 0.012, 0.05, 0, 0, Math.PI / 2), p => Math.hypot(p.y - 1.37, p.z) < 0.028 ? [1, 0.8, 0.2] : [0.15, 0.3, 0.85], one(B.armL));
    // legs: hip, thigh (a coloured band on the right one), knee, shin, boot with a dark sole
    for(const [sg, th, sh] of [[-1, B.thighL, B.shinL], [1, B.thighR, B.shinR]]){
      limb([sg * 0.115, 0.98, 0], [sg * 0.125, 0.53, 0], 0.105, 0.088, B.pelvis, th, {stripe: sg > 0});
      k.add(S, mtx(sg * 0.125, 0.53, -0.01, 0.088), WHITE, {skinIndex: [th, sh, 0, 0], skinWeight: [0.5, 0.5, 0, 0], aMat: 0});
      limb([sg * 0.125, 0.53, 0], [sg * 0.13, 0.13, 0], 0.085, 0.072, th, sh);
      k.add(S, mtx(sg * 0.13, 0.08, -0.04, 0.084, 0.082, 0.14), [0.88, 0.89, 0.92], one(sh));
      k.add(S2, mtx(sg * 0.13, 0.03, -0.042, 0.08, 0.03, 0.137), DGREY, one(sh));
      k.add(new T.TorusGeometry(0.076, 0.016, 6, Math.round(14 * seg)), mtx(sg * 0.13, 0.15, 0, 1, 1, 1, Math.PI / 2), GREY, one(sh));
    }
    const g = k.geo({skinIndex: 4, skinWeight: 4});
    g.setAttribute('skinIndex', new T.Uint16BufferAttribute(k.extra.skinIndex, 4));
    return g;
  }
  const PROTO = astroGeo();
  // one material each, so suits and stripes can differ; they all share one compiled program
  function astroMat(suit, stripe){
    const u = {uSuit: {value: new T.Color(suit)}, uStripe: {value: new T.Color(stripe)}};
    const m = new T.MeshStandardMaterial({vertexColors: true, roughness: 0.72, metalness: 0, envMap: env || null, envMapIntensity: 0.55});
    m.onBeforeCompile = sh => {
      sh.uniforms.uSuit = u.uSuit; sh.uniforms.uStripe = u.uStripe;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aMat; varying float vMat;').replace('#include <begin_vertex>', '#include <begin_vertex>\n  vMat = aMat;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vMat; uniform vec3 uSuit, uStripe;')
        .replace('#include <color_fragment>', `#include <color_fragment>
          float isSuit = 1.0 - step(0.5, vMat), lum = dot(diffuseColor.rgb, vec3(0.333));
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * uSuit, isSuit * smoothstep(0.55, 0.8, lum));
          diffuseColor.rgb = mix(diffuseColor.rgb, uStripe, step(2.5, vMat));`)
        .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
          float isVis = step(0.5, vMat) * (1.0 - step(1.5, vMat)); metalnessFactor = mix(metalnessFactor, 1.0, isVis); roughnessFactor = mix(roughnessFactor, 0.1, isVis);`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
          totalEmissiveRadiance += diffuseColor.rgb * step(1.5, vMat) * (1.0 - step(2.5, vMat)) * 2.5;
          totalEmissiveRadiance += vec3(1.0, 0.66, 0.2) * isVis * (0.16 + 0.5 * smoothstep(-0.3, 0.8, normal.y) + 0.7 * pow(1.0 - abs(dot(normal, normalize(vViewPosition))), 2.0));   // sky in the gold
          float frA = pow(1.0 - abs(dot(normal, normalize(vViewPosition))), 3.0); totalEmissiveRadiance += vec3(0.55, 0.65, 0.85) * frA * 0.3 * isSuit + diffuseColor.rgb * 0.06 * isSuit;`);
    };
    m.userData.u = u; return m;
  }
  // relaxed poses: x bends forward (for limbs hanging down; backwards for the torso and head), z swings out to the side
  const POSE = {
    float: {torso: [-0.15, 0, 0], head: [-0.2, 0, 0], armL: [0.75, 0, -0.45], foreL: [1.2, 0, 0], armR: [0.75, 0, 0.45], foreR: [1.2, 0, 0], thighL: [0.85, 0, -0.15], shinL: [-1.0, 0, 0], thighR: [0.85, 0, 0.15], shinR: [-1.0, 0, 0]},
    lounge: {torso: [0.22, 0, 0], head: [0.28, 0, 0.08], armL: [2.7, 0, -0.55], foreL: [2.3, 0, 0], armR: [2.7, 0, 0.55], foreR: [2.3, 0, 0], thighL: [0.95, 0, -0.12], shinL: [-1.5, 0, 0], thighR: [0.5, 0, -0.3], shinR: [-0.35, 0, 0]},
    star: {torso: [0.1, 0, 0.04], head: [0.25, 0, 0.1], armL: [0.3, 0, -1.3], foreL: [0.55, 0, 0], armR: [0.2, 0, 1.38], foreR: [0.4, 0, 0], thighL: [0.45, 0, -0.38], shinL: [-0.8, 0, 0], thighR: [0.2, 0, 0.5], shinR: [-0.5, 0, 0]},
    lotus: {torso: [-0.08, 0, 0], head: [-0.12, 0, 0], armL: [0.45, 0, -0.3], foreL: [0.85, 0, 0], armR: [0.45, 0, 0.3], foreR: [0.85, 0, 0], thighL: [1.45, -0.3, -0.75], shinL: [-2.4, 0, 0.25], thighR: [1.45, 0.3, 0.75], shinR: [-2.4, 0, -0.25]},
    nap: {torso: [-0.15, 0, 0], head: [-0.45, 0, 0], armL: [0.95, 0, -0.6], foreL: [1.45, 0, 0], armR: [0.95, 0, 0.6], foreR: [1.45, 0, 0], thighL: [0.9, 0, -0.12], shinL: [-1.1, 0, 0], thighR: [0.8, 0, 0.12], shinR: [-0.9, 0, 0]},
    sit: {torso: [-0.1, 0, 0], head: [-0.25, 0, 0], armL: [0.9, 0, -0.2], foreL: [0.5, 0, 0], armR: [1.0, 0, 0.15], foreR: [0.6, 0, 0], thighL: [1.55, 0, -0.1], shinL: [-1.5, 0, 0], thighR: [1.55, 0, 0.1], shinR: [-1.5, 0, 0]}
  };
  POSE.drink = Object.assign({}, POSE.lounge, {armR: [1.3, 0, 0.25], foreR: [1.95, 0, 0], head: [0.05, 0, 0]});
  POSE.uke = Object.assign({}, POSE.float, {armL: [1.05, -0.3, -0.2], foreL: [1.1, 0, 0], armR: [0.55, 0, 0.4], foreR: [1.55, 0, 0], thighL: [1.2, 0, -0.35], thighR: [1.2, 0, 0.35], shinL: [-1.4, 0, 0], shinR: [-1.4, 0, 0]});
  POSE.wave = Object.assign({}, POSE.float, {armR: [2.2, 0, 0.85], foreR: [0.7, 0, 0]});
  const poseArr = name => { const p = POSE[name], a = new Float32Array(33); BONES.forEach((b, i) => { const v = p[b]; if(v){ a[i * 3] = v[0]; a[i * 3 + 1] = v[1]; a[i * 3 + 2] = v[2]; } }); return a; };
  const POSES = {}; for(const k in POSE) POSES[k] = poseArr(k);
  const LIMB = new Set([B.armL, B.foreL, B.armR, B.foreR, B.thighL, B.shinL, B.thighR, B.shinR]), SIDE = [0, 0, 0, -1, -1, 1, 1, -1, -1, 1, 1];
  // little things they hold
  const propMat = new T.MeshStandardMaterial({vertexColors: true, roughness: 0.5});
  function prop(kind){
    const k = sink(), S = new T.SphereGeometry(1, 14, 10), CY = new T.CylinderGeometry(1, 1, 1, 14, 1), BX = new T.BoxGeometry(1, 1, 1);
    if(kind === 'mug'){ k.add(CY, mtx(0, 0, 0, 0.045, 0.1, 0.045), [0.9, 0.2, 0.25]); k.add(new T.TorusGeometry(0.03, 0.008, 6, 12), mtx(0.05, 0, 0, 1, 1, 1, 0, 0, 0), [0.9, 0.2, 0.25]); k.add(CY, mtx(0, 0.045, 0, 0.038, 0.012, 0.038), [0.35, 0.2, 0.12]); }
    if(kind === 'uke'){ const wood = [0.78, 0.48, 0.22]; k.add(S, mtx(0, 0, 0, 0.11, 0.1, 0.035), wood); k.add(S, mtx(0, 0.12, 0, 0.085, 0.08, 0.035), wood); k.add(CY, mtx(0, 0.04, -0.036, 0.03, 0.004, 0.03, Math.PI / 2), [0.12, 0.07, 0.04]);
      k.add(BX, mtx(0, 0.33, 0, 0.035, 0.32, 0.022), [0.45, 0.27, 0.12]); k.add(BX, mtx(0, 0.51, 0, 0.05, 0.07, 0.025), [0.3, 0.18, 0.08]); }
    if(kind === 'rod'){ k.add(CY, mtx(0, 1.3, 0, 0.018, 2.6, 0.018), [0.42, 0.29, 0.17]); k.add(CY, mtx(0, 0.15, 0, 0.03, 0.3, 0.03), [0.15, 0.15, 0.15]); }
    return new T.Mesh(k.geo(), propMat);
  }
  const SUITS = [0xffffff, 0xffffff, 0xffffff, 0xffb070, 0xffffff, 0xe8f0ff], STRIPES = [0xd8342c, 0xffffff, 0x2d6fe0, 0xffffff, 0xf2c230, 0xffffff];
  const astros = [];
  function astronaut(o){
    const bones = BONES.map(() => new T.Bone());
    bones.forEach((b, i) => { const p = PARENT[i]; b.position.set(JP[i][0] - (p < 0 ? 0 : JP[p][0]), JP[i][1] - (p < 0 ? 0 : JP[p][1]), JP[i][2] - (p < 0 ? 0 : JP[p][2])); if(p >= 0) bones[p].add(b); });
    const n = astros.length, mesh = new T.SkinnedMesh(PROTO, astroMat(SUITS[n % SUITS.length], STRIPES[n % STRIPES.length]));
    mesh.add(bones[0]); mesh.updateMatrixWorld(true); mesh.bind(new T.Skeleton(bones)); mesh.position.y = -1.0; mesh.frustumCulled = false;
    const g = new T.Group(); g.add(mesh); g.scale.setScalar(o.sc || 1.5);
    const a = Object.assign({g, mesh, bones, pose: o.pose || 'float', cur: new Float32Array(33), vel: new Float32Array(33), ph: Array.from({length: 33}, () => rr(0, TAU)), fq: Array.from({length: 33}, () => rr(0.25, 0.6)),
      K: rr(3, 4.5), D: rr(1.0, 1.5), noise: o.noise ?? 0.14, mode: o.mode || 'drift', spin: o.spin || 0, spinAx: o.spinAx || V(rr(-1, 1), rr(-1, 1), rr(-1, 1)).normalize(), drift: o.drift ?? 0.6,
      qPrev: new T.Quaternion(), pPrev: V(0, 0, 0), vPrev: V(0, 0, 0), w: V(0, 0, 0), alpha: V(0, 0, 0), acc: V(0, 0, 0), live: false}, o);
    a.cur.set(POSES[a.pose]);
    if(o.props) o.props.forEach(([kind, bone, x, y, z, rx, ry, rz]) => { const m = prop(kind); m.position.set(x, y, z); m.rotation.set(rx || 0, ry || 0, rz || 0); bones[B[bone]].add(m); a[kind] = m; });
    if(a.mode !== 'script') scene.add(g);
    astros.push(a); return a;
  }
  // the scene graph for one pinned in place by the course (the old waving / fishing astronaut): g is placed with its feet at the origin
  function scripted(){
    const outer = new T.Group(), inner = new T.Group(); outer.add(inner); outer.scale.setScalar(1.6); outer.visible = false; scene.add(outer);
    const a = astronaut({mode: 'script', pose: 'wave', sc: 1, noise: 0.07, props: [['rod', 'foreR', 0, -0.36, -0.03, -2.5, 0, 0]]});
    inner.add(a.g); a.rod.visible = false; a.outer = outer; a.inner = inner; a.arm = new T.Object3D();
    return {g: outer, arm: a.arm, rod: a.rod, a};
  }
  const Qtmp = new T.Quaternion(), Qd = new T.Quaternion(), Vt = V(0, 0, 0), Vt2 = V(0, 0, 0), Vt3 = V(0, 0, 0);
  function ragdoll(a, dt, t, fear){
    const ref = a.mode === 'script' ? a.outer : a.g;
    // how the body moved since last frame: turn rate and its change, and the change of speed, in the body's own frame
    Qd.copy(a.qPrev).invert().multiply(ref.quaternion); let ang = 2 * Math.acos(Math.min(1, Math.abs(Qd.w)));
    Vt.set(Qd.x, Qd.y, Qd.z); if(Vt.lengthSq() > 1e-12) Vt.normalize().multiplyScalar(ang * Math.sign(Qd.w || 1) / Math.max(dt, 1e-3)); else Vt.set(0, 0, 0);
    if(!a.live){ Vt.set(0, 0, 0); }
    Vt2.copy(Vt).sub(a.w).divideScalar(Math.max(dt, 1e-3)); a.alpha.lerp(Vt2, 0.3); a.w.copy(Vt);
    Vt3.copy(ref.position).sub(a.pPrev).divideScalar(Math.max(dt, 1e-3)); if(!a.live) Vt3.set(0, 0, 0);
    Vt2.copy(Vt3).sub(a.vPrev).divideScalar(Math.max(dt, 1e-3)).applyQuaternion(Qtmp.copy(ref.quaternion).invert()).divideScalar(ref.scale.x); a.acc.lerp(Vt2, 0.3); a.vPrev.copy(Vt3);
    a.qPrev.copy(ref.quaternion); a.pPrev.copy(ref.position); a.live = true;
    const spin = Math.min(2, a.w.length()), cl = v => Math.max(-30, Math.min(30, v)), ax = cl(a.alpha.x), az = cl(a.alpha.z), lx = cl(a.acc.x), lz = cl(a.acc.z);
    const base = POSES[a.pose], amp = a.noise * (1 + fear * 3.5), fs = 1 + fear * 2.5, h = Math.min(dt, 0.05) / 2;
    for(let step = 0; step < 2; step++) for(let j = 1; j < 11; j++){
      const limb = LIMB.has(j), sd = SIDE[j];
      for(let k = 0; k < 3; k++){
        const i = j * 3 + k; let tgt = base[i] + amp * Math.sin(t * a.fq[i] * fs + a.ph[i]) * (k === 1 ? 0.5 : 1);
        if(limb && k === 2) tgt += sd * Math.min(0.9, spin * 0.45 + fear * 0.5);   // a spin throws the arms and legs out
        if((j === B.foreL || j === B.foreR) && k === 0) tgt *= 1 - Math.min(0.6, spin * 0.3 + fear * 0.3);
        if(a.waveArm && j === B.foreR && k === 0) tgt += a.waveArm;
        if(a.strum && j === B.armR && k === 0) tgt += Math.sin(t * 7) * 0.12;
        let f = a.K * (tgt - a.cur[i]) - a.D * a.vel[i];
        if(limb){ if(k === 0) f += -ax * 0.35 + lz * 0.12; if(k === 2) f += -az * 0.35 - lx * 0.12; }
        a.vel[i] += f * h; a.cur[i] += a.vel[i] * h;
        // the joints only bend so far: elbows forward, knees back
        let lo = -3, hi = 3; if(k === 0 && (j === B.foreL || j === B.foreR)){ lo = -0.05; hi = 2.6; } if(k === 0 && (j === B.shinL || j === B.shinR)){ lo = -2.6; hi = 0.05; } if(j === B.head){ lo = -0.7; hi = 0.7; }
        if(a.cur[i] < lo){ a.cur[i] = lo; a.vel[i] *= -0.3; } if(a.cur[i] > hi){ a.cur[i] = hi; a.vel[i] *= -0.3; }
      }
      a.bones[j].rotation.set(a.cur[j * 3], a.cur[j * 3 + 1], a.cur[j * 3 + 2]);
    }
  }
  // the cast: where they float and how
  const sets = [];
  const one = (s, off, up, pose, o) => { const pl = place(s, off, up); return astronaut(Object.assign({s, home: pl.p.clone(), pose, pl}, o || {})); };
  // facing: head along h, front towards f
  const faceTo = (a, h, f) => { a.q0 = qFrom(h, f); };
  // a star of five holding hands above the dock, turning slowly
  { const pl = place(108, -24, 11), ring = []; for(let k = 0; k < 5; k++){ const a = astronaut({pose: 'star', mode: 'ring', noise: 0.06}); a.ringK = k; ring.push(a); }
    sets.push({kind: 'ring', c: pl.p, u: pl.u, f: pl.f, r: pl.r, list: ring, R: 3.0 * 1.5, w: 0.12}); }
  // two napping on tethers by the ring station
  const tethers = [];
  { const st = place(40, -95, 34).p; for(const [s, off, up] of [[58, -56, 31], [26, -60, 22]]){ const a = one(s, off, up, 'nap', {drift: 1.4, spin: 0.08}); faceTo(a, V(0, 1, 0).applyAxisAngle(V(1, 0, 0), rr(-0.6, 0.6)), a.pl.c.clone().sub(a.home));
    const hook = st.clone().add(a.home.clone().sub(st).normalize().multiplyScalar(44)); const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.BufferAttribute(new Float32Array(24 * 3), 3));
    const line = new T.Line(geo, new T.LineBasicMaterial({color: 0xd0d6e0})); line.frustumCulled = false; scene.add(line); tethers.push({a, hook, line}); } }
  // one asleep across the road in Comet Alley: the bike boops it
  const sleeper = one(722, 0, 2.75, 'nap', {drift: 0.15, spin: 0, bump: true});
  faceTo(sleeper, sleeper.pl.r.clone(), sleeper.pl.u.clone().negate().addScaledVector(sleeper.pl.f, 0.3));
  // a ukulele player on the climb, one with a mug on the bridge rail, two in lotus by the rings
  const uke = one(1185, 11, 5.5, 'uke', {strum: true, props: [['uke', 'torso', 0.02, 0.04, -0.25, 0.15, 0, 0.95]]}); faceTo(uke, uke.pl.u, uke.pl.c.clone().sub(uke.home).add(uke.pl.f.clone().multiplyScalar(-6)));
  const mugger = one(1366, -8.5, 3.6, 'drink', {props: [['mug', 'foreR', 0, -0.37, -0.07, 0, 0, 0]]}); faceTo(mugger, mugger.pl.u.clone().addScaledVector(mugger.pl.r, 0.9), mugger.pl.u.clone().addScaledVector(mugger.pl.r, -0.6).negate().addScaledVector(mugger.pl.f, -0.4));
  for(const [s, off, up] of [[1448, 17, 7], [1472, -19, 9]]){ const a = one(s, off, up, 'lotus', {spin: 0.06}); faceTo(a, a.pl.u, a.pl.c.clone().sub(a.home)); }
  // the lounge club in Whale Deep: lying back, watching the Earth
  const EARTHISH = place(2060, 260, 10).p;
  const loungers = [];
  for(const [s, off, up, pose] of [[1985, -16, 6, 'lounge'], [2035, -24, 10, 'drink'], [2095, -13, 4.5, 'lounge']]){
    const a = one(s, off, up, pose, {drift: 0.8, props: pose === 'drink' ? [['mug', 'foreR', 0, -0.37, -0.07, 0, 0, 0]] : null}), toE = EARTHISH.clone().sub(a.home).normalize();
    faceTo(a, a.pl.u.clone().multiplyScalar(0.4).addScaledVector(toE, -1), a.pl.u.clone().addScaledVector(toE, 0.7)); a.yaw = rr(0.02, 0.05); a.basePose = pose; loungers.push(a); }
  // tumblers in the meteor storm and near the black hole; wavers by the gate; one at the dock and a few more along the way
  for(const [s, off, up, pose, spin] of [[2290, 22, 9, 'star', 0.55], [2440, -26, 14, 'float', 0.35], [2700, 30, 12, 'float', 0.3]]){ const a = one(s, off, up, pose, {spin}); faceTo(a, V(rr(-1, 1), 1, rr(-1, 1)), V(rr(-1, 1), rr(-1, 1), rr(-1, 1))); }
  for(const [s, off] of [[2932, 8.5], [2958, -8.5]]){ const a = one(s, off, 5.5, 'wave', {wave: true, drift: 0.3}); faceTo(a, a.pl.u, a.pl.f.clone().negate().addScaledVector(a.pl.r, -Math.sign(off) * 0.8)); }
  for(const [s, off, up, pose] of [[640, -12, 7, 'lounge'], [905, 13, 5, 'float'], [1560, -15, 8, 'star'], [2520, 15, 6, 'lounge'], [2800, -12, 5, 'float']]){ const a = one(s, off, up, pose, {spin: pose === 'star' ? 0.12 : 0.04}); faceTo(a, a.pl.u.clone().addScaledVector(a.pl.f, rr(-0.5, 0.5)), a.pl.c.clone().sub(a.home)); }
  if(Q >= 2) for(const [s, off, up, pose] of [[18, 9, 4, 'float'], [820, -14, 6, 'lounge'], [1250, -16, 12, 'star'], [560, 18, 8, 'float']]){ const a = one(s, off, up, pose, {spin: pose === 'star' ? 0.15 : 0.05}); faceTo(a, a.pl.u.clone().addScaledVector(a.pl.f, rr(-0.5, 0.5)), a.pl.c.clone().sub(a.home)); }
  astros.forEach(a => { if(!a.q0) a.q0 = new T.Quaternion(); a.qNow = a.q0.clone(); });
  const heroRing = new T.Object3D(); heroRing.position.copy(sets[0].c); scene.add(heroRing);

  // the ukulele: a slow, easy strum, heard only near it
  if(sfx) sfx.add('dr-uke', (p, tone) => { (p.ch || [261.6, 329.6, 392, 523.3]).forEach((f, i) => tone({f, dur: 1.1, vol: 0.045 * p.vol, at: i * 0.035, type: 'triangle', a: 0.005, pan: p.pan})); });
  if(sfx) sfx.add('dr-boop', (p, tone) => { tone({f: 300, f2: 180, type: 'triangle', dur: 0.22, vol: 0.14 * p.vol}); tone({f: 520, f2: 880, dur: 0.18, vol: 0.06 * p.vol, at: 0.05, vib: 9, vibAmt: 0.05}); });
  const CHORDS = [[261.6, 329.6, 392, 523.3], [220, 261.6, 329.6, 440], [174.6, 220, 261.6, 349.2], [196, 246.9, 293.7, 392]];
  let strumAt = 0, chord = 0;

  const Wq = new T.Quaternion(), Wv = V(0, 0, 0), Wv2 = V(0, 0, 0), Wv3 = V(0, 0, 0);
  function astroStep(a, dt, t, cam, rider, s, fear){
    if(a.mode === 'script'){ a.g.visible = true;
      const fish = a.rod.visible; a.pose = fish ? 'sit' : 'wave'; a.inner.position.y = fish ? 0.25 : 1.0;
      a.waveArm = fish ? 0 : (a.arm.rotation.z + 2.4) * 0.9; if(!a.outer.visible){ a.live = false; return; }
      ragdoll(a, dt, t, 0); return; }
    const near = a.g.position.distanceToSquared(cam.position) < 230 * 230;
    if(a.mode === 'ring'){ const S = sets[0], ang = t * S.w + a.ringK / 5 * TAU, rad = Wv.copy(S.f).multiplyScalar(Math.cos(ang)).addScaledVector(S.r, Math.sin(ang));
      a.g.position.copy(S.c).addScaledVector(rad, S.R).addScaledVector(S.u, Math.sin(t * 0.4 + a.ringK) * 0.25);
      qFrom(Wv2.copy(rad).negate(), Wv3.copy(S.u).negate(), a.g.quaternion); }
    else if(a.mode === 'dyn'){ a.g.position.addScaledVector(a.v, dt); a.v.multiplyScalar(1 - 0.04 * dt); Wq.setFromAxisAngle(Wv.copy(a.om).normalize(), a.om.length() * dt); a.g.quaternion.premultiply(Wq); a.om.multiplyScalar(1 - 0.03 * dt);
      if((a.gone += dt) > 40) home(a); }
    else { const d = a.drift, k = a.ph[0];
      a.g.position.copy(a.home).add(Wv.set(Math.sin(t * 0.13 + k) * d, Math.sin(t * 0.11 + k * 2) * d * 0.6, Math.sin(t * 0.09 + k * 3) * d));
      a.qNow.copy(a.q0); if(a.spin) a.qNow.multiply(Wq.setFromAxisAngle(a.spinAx, t * a.spin)); if(a.yaw) a.qNow.premultiply(Wq.setFromAxisAngle(V(0, 1, 0), Math.sin(t * a.yaw) * 0.5));
      a.qNow.multiply(Wq.setFromEuler(new T.Euler(Math.sin(t * 0.21 + k) * 0.12, Math.sin(t * 0.17 + k * 2) * 0.15, Math.sin(t * 0.19 + k * 3) * 0.1))); a.g.quaternion.copy(a.qNow);
      if(a.bump && !a.bumped){ const d0 = a.s - s; if(d0 < 2.2 && d0 > -1.5 && Math.abs(rider.y - a.home.y) < 8){ boop(a); } } }
    if(a.wave) a.waveArm = Math.sin(t * 3.2 + a.ph[1]) * 0.55;
    a.g.visible = near; if(!near){ a.live = false; return; }
    // the club watching the Earth: they flail when something comes for it
    const scared = fear > 0 && a.s > 1940 && a.s < 2260 ? fear : 0;
    if(a.basePose) a.pose = scared > 0.3 ? 'star' : a.basePose;
    ragdoll(a, dt, t, scared);
  }
  function boop(a){ a.bumped = true; a.mode = 'dyn'; a.gone = 0; const pl = a.pl; a.v = pl.f.clone().multiplyScalar(4.5).addScaledVector(pl.u, 2.6).addScaledVector(pl.r, rr(-1.2, 1.2));
    a.om = V(rr(-1, 1), rr(-1, 1), rr(-1, 1)).normalize().multiplyScalar(2.4); for(let i = 3; i < 33; i++) a.vel[i] += rr(-7, 7); a.pose = 'star'; if(sfx) sfx.play('dr-boop'); if(onBump) onBump(a); }
  function home(a){ a.mode = 'drift'; a.bumped = false; a.pose = 'nap'; a.g.position.copy(a.home); a.live = false; }

  const tmpP = V(0, 0, 0);
  return {
    bears, astros, heroBear, heroRing, sleeper, scripted,
    update(dt, t, cam, rider, s, fear){
      bearsStep(t, cam);
      for(const a of astros) astroStep(a, dt, t, cam, rider, s, fear || 0);
      // tethers: a slack line from the belt to the hull
      for(const th of tethers){ if(!th.a.g.visible){ th.line.visible = false; continue; } th.line.visible = true; const p = th.line.geometry.attributes.position, a0 = th.a.g.position, b0 = th.hook;
        for(let i = 0; i < 24; i++){ const u = i / 23; tmpP.lerpVectors(a0, b0, u); tmpP.y -= Math.sin(u * Math.PI) * 3.5; tmpP.x += Math.sin(u * 9 + t * 0.7) * 0.6 * Math.sin(u * Math.PI); p.setXYZ(i, tmpP.x, tmpP.y, tmpP.z); } p.needsUpdate = true; }
      // the ukulele, near it
      if(sfx && uke.g.visible && (strumAt -= dt) < 0){ const d = uke.g.position.distanceTo(cam.position); if(d < 45){ strumAt = 1.15; sfx.play('dr-uke', {ch: CHORDS[Math.floor(chord++ / 2) % 4], vol: Math.min(1, 1.6 - d / 30), pan: 0.4}); } else strumAt = 0.5; }
    },
    // a new lap or a fresh start: the booped one floats back to its nap
    reset(){ astros.forEach(a => { if(a.mode === 'dyn') home(a); }); }
  };
}
