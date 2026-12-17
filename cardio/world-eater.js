/* The World-Eater: on Prism Run's third lap, as you ride Whale Deep, space tears open beside the Earth and something vast pushes through.
   It opens its eyes, spreads its wings, takes the Earth in its claws and face tentacles, cracks it, draws it into a ring of teeth and
   eats it; then it sinks back through the tear, which snaps shut. The Earth is back on the next lap (the warp gate fixes everything).

   Built to be read from a kilometre or two away: big shapes, rim light from the tear behind it, glowing veins and eyes; the fine detail
   (warts, scales, suckers, the veins in the wings) comes from noise in the shaders. Every part of the body is cut away behind the plane
   of the tear unless it is inside the tear's opening, so it really comes through. Tentacles, arms, fingers and wing bones are tubes bent
   along 8 points in the vertex shader; the points are moved on the CPU each frame. Nothing is built or compiled until prepare() is called.

   Lengths below are in the creature's own units; the whole thing is scaled by SC. Its +z looks at the Earth, +y is up. */
import {clamp, lerp, smooth} from './circuit.js';

export function makeEater({T, R, scene, earth, earthPos, viewFrom, sunPos, pools, sfx, kit, NOISE, glowTex, quality = () => 2, swing = 0.9, dist = 950, drop = 300}){
  const TAU = Math.PI * 2, V = (x, y, z) => new T.Vector3(x, y, z), Q = quality();
  let seed = 77; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, rr = (a, b) => a + rnd() * (b - a);
  const SC = 1.3, RE0 = 260 / SC;
  const RIFT_Z = -260, RIFT_Y = 200, RIFT_H = 1500, RIFT_W = 760;
  const root = new T.Group(), body = new T.Group(); root.add(body); root.visible = false; scene.add(root);
  // it stands beyond the Earth and to one side of it as seen from Whale Deep, facing the Earth, so the road sees it three-quarters on
  const U = {uT: {value: 0}, uSun: {value: V(0, 1, 0)}, uRimC: {value: new T.Color(0.6, 0.22, 1.0)}, uGlow: {value: 0.3}, uLit: {value: 0},
    uRootInv: {value: new T.Matrix4()}, uBodyInv: {value: new T.Matrix4()}, uRift: {value: new T.Vector4(RIFT_Z, RIFT_Y, RIFT_H, 0)}};
  function place(sw, di, dr){ const D = earthPos.clone().sub(viewFrom).setY(0).normalize().applyAxisAngle(V(0, 1, 0), sw);
    root.position.copy(earthPos).addScaledVector(D, di); root.position.y = earthPos.y - dr; root.lookAt(earthPos.x, root.position.y, earthPos.z); root.scale.setScalar(SC); root.updateMatrixWorld(true);
    U.uSun.value.copy(sunPos).sub(root.position).normalize(); U.uRootInv.value.copy(root.matrixWorld).invert(); }
  place(swing, dist, drop);

  /* ---------- shaders ---------- */
  const END = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}';
  const VARY = 'varying vec3 vW; varying vec3 vN; varying vec3 vO; varying vec3 vL; varying float vPale; varying vec2 vS;';
  // behind the tear's plane only what is inside the opening shows
  const CLIP = `uniform vec4 uRift;
    void clipRift(vec3 l){ if(l.z < uRift.x){ float y = (l.y - uRift.y) / uRift.z; if(abs(l.x) > uRift.w * max(0.0, 1.0 - y * y)) discard; } }`;
  const SKIN_VS = `${VARY} uniform mat4 uRootInv, uBodyInv;
    void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vL = (uRootInv * w).xyz; vO = (uBodyInv * w).xyz; vN = normalize(mat3(modelMatrix) * normal); vPale = 0.0; vS = vec2(0.0); gl_Position = projectionMatrix * viewMatrix * w; }`;
  // a tube bent along a smooth curve through 8 points; its underside (pale, with suckers) faces the point uHint
  const TUBE_VS = `${VARY} uniform mat4 uRootInv, uBodyInv; uniform vec3 uP[8]; uniform vec3 uRad, uHint; uniform float uLen;
    attribute vec2 aUA;
    vec3 crv(float u){ float f = clamp(u, 0.0, 1.0) * 7.0; int i = int(min(floor(f), 6.0)); float t = f - float(i);
      vec3 p1 = uP[i], p2 = uP[i + 1], p0 = i == 0 ? 2.0 * p1 - p2 : uP[max(i - 1, 0)], p3 = i == 6 ? 2.0 * p2 - p1 : uP[min(i + 2, 7)];
      float t2 = t * t, t3 = t2 * t; return 0.5 * (2.0 * p1 + (p2 - p0) * t + (2.0 * p0 - 5.0 * p1 + 4.0 * p2 - p3) * t2 + (3.0 * p1 - p0 - 3.0 * p2 + p3) * t3); }
    void main(){
      float u = aUA.x, a = aUA.y * 6.2831853;
      vec3 c = crv(u), tg = normalize(crv(min(u + 0.004, 1.0)) - crv(max(u - 0.004, 0.0)));
      vec3 hd = normalize(uHint - c), nx = cross(tg, hd); if(dot(nx, nx) < 1e-4) nx = cross(tg, vec3(0.0, 0.0, 1.0)); nx = normalize(nx); vec3 bx = cross(tg, nx);
      float r = mix(uRad.x, uRad.y, pow(u, uRad.z)) * (1.0 + 0.045 * sin(u * uLen * 0.07)) * (1.0 - smoothstep(0.985, 1.0, u) * 0.85);
      vec3 nr = cos(a) * nx + sin(a) * bx, p = c + nr * r;
      vec4 w = modelMatrix * vec4(p, 1.0); vW = w.xyz; vL = (uRootInv * w).xyz; vO = (uBodyInv * w).xyz; vN = normalize(mat3(modelMatrix) * nr);
      vPale = smoothstep(-0.25, -0.7, sin(a)); vS = vec2(u * uLen / max(r, 2.0) * 0.5, aUA.y - 0.75);
      gl_Position = projectionMatrix * viewMatrix * w; }`;
  const SKIN_FS = `${VARY} ${NOISE} ${CLIP}
    uniform float uT, uGlow, uLit, uSuck, uScales; uniform vec3 uSun, uRimC, uTint;
    void main(){
      clipRift(vL);
      vec3 n = normalize(vN), Vd = normalize(cameraPosition - vW), L = normalize(uSun);
      float w1 = fbm(vO * 0.022), w2 = noise(vO * 0.11);
      vec3 g = vec3(noise(vO * 0.045 + 1.3), noise(vO * 0.045 + 7.1), noise(vO * 0.045 + 3.7)) - 0.5;
      n = normalize(n + g * 0.85);   // warts and wrinkles
      vec3 base = mix(vec3(0.016, 0.034, 0.04), vec3(0.075, 0.13, 0.095), smoothstep(0.35, 0.72, w1)) * uTint;
      base = mix(base, vec3(0.1, 0.035, 0.11) * uTint, smoothstep(0.55, 0.8, noise(vO * 0.006 + 4.0)) * 0.6);   // bruise-purple blotches
      float sc = 1.0 - smoothstep(0.0, 0.1, abs(sin(vO.x * 0.06 + sin(vO.y * 0.05) * 1.6) * sin(vO.y * 0.06 + sin(vO.z * 0.05) * 1.6)));
      base *= 1.0 - 0.45 * sc * uScales;   // scales
      float row = vS.y * 6.2831853, k = fract(vS.x + step(0.0, row) * 0.5) - 0.5, d = length(vec2(k, (abs(row) - 0.36) / 0.34));
      float cup = uSuck * vPale * (1.0 - smoothstep(0.34, 0.42, d));   // two rows of suckers
      base = mix(base, vec3(0.2, 0.11, 0.14), vPale * (0.3 + 0.5 * uSuck));
      base = mix(base, mix(vec3(0.08, 0.02, 0.04), vec3(0.5, 0.3, 0.3), smoothstep(0.16, 0.3, d)), cup);
      float ndl = dot(n, L), dif = max(ndl, 0.0) * 0.8 + 0.2 * (0.5 + 0.5 * ndl);
      float rim = pow(1.0 - max(dot(normalize(vN), Vd), 0.0), 3.4) * (0.7 + 0.6 * w2);
      float spec = pow(max(dot(reflect(-L, n), Vd), 0.0), 26.0) * (0.2 + 0.5 * w2);
      float vein = 1.0 - smoothstep(0.0, 0.016, abs(fbm(vO * 0.009 + vec3(0.0, uT * 0.015, 0.0)) - 0.5));
      float pulse = 0.55 + 0.45 * sin(uT * 2.2 - vO.y * 0.012);
      vec3 col = base * (0.12 + dif * 1.5) + vec3(0.8, 0.9, 1.0) * spec * 0.4 + uRimC * rim * (0.2 + 0.62 * uLit) + vec3(0.12, 1.0, 0.55) * vein * uGlow * pulse * (1.0 - vPale) * 0.8;
      col = mix(col, vec3(0.045, 0.02, 0.08), 0.1);   // a veil of dusk over something this far away
      gl_FragColor = vec4(col, 1.0);` + END;
  const EYE_VS = `varying vec3 vP; varying vec3 vN; varying vec3 vW; varying vec3 vL; uniform mat4 uRootInv;
    void main(){ vP = position; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vL = (uRootInv * w).xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`;
  const EYE_FS = `varying vec3 vP; varying vec3 vN; varying vec3 vW; varying vec3 vL; ${NOISE} ${CLIP}
    uniform float uT, uPupil, uFlare; uniform vec3 uSun, uIris1, uIris2;
    void main(){ clipRift(vL); vec3 p = normalize(vP); float d = length(p.xy), front = step(0.0, p.z);
      float iris = front * (1.0 - smoothstep(0.7, 0.76, d)), ang = atan(p.y, p.x);
      float fib = noise(vec3(ang * 9.0, d * 12.0, uT * 0.15)) * 0.6 + noise(vec3(ang * 30.0, d * 5.0, 2.0)) * 0.4;
      vec3 ic = mix(uIris1, uIris2, smoothstep(0.12, 0.7, d)) * (0.55 + 0.9 * fib);
      float wd = uPupil * max(0.0, 1.0 - pow(p.y / 0.66, 2.0)), slit = (1.0 - smoothstep(wd * 0.7, wd + 0.01, abs(p.x))) * step(abs(p.y), 0.66);
      vec3 col = mix(vec3(0.1, 0.012, 0.015) + vec3(0.3, 0.03, 0.02) * smoothstep(0.55, 0.8, noise(p * 14.0)), ic * (1.5 + uFlare * 2.5), iris);
      col = mix(col, vec3(0.0), slit * iris); col *= 1.0 - 0.6 * smoothstep(0.6, 0.76, d) * iris;
      vec3 n = normalize(vN), Vd = normalize(cameraPosition - vW);
      col += vec3(1.0) * pow(max(dot(reflect(-normalize(uSun), n), Vd), 0.0), 70.0) * 0.9;
      gl_FragColor = vec4(col, 1.0);` + END;
  const FLAT_VS = `varying vec2 vUv; varying vec3 vL; varying vec2 vP; uniform mat4 uRootInv;
    void main(){ vUv = uv; vP = position.xy; vec4 w = modelMatrix * vec4(position, 1.0); vL = (uRootInv * w).xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
  // the maw: rings of teeth round a throat that glows hotter as the Earth comes in
  const MAW_FS = `varying vec2 vUv; varying vec3 vL; ${NOISE} ${CLIP} uniform float uT, uHeat;
    void main(){ clipRift(vL); vec2 q = vUv * 2.0 - 1.0; float r = length(q), a = atan(q.y, q.x); if(r > 1.0) discard;
      vec3 col = mix(vec3(1.0, 0.42, 0.08) * (0.5 + uHeat * 1.6) * (0.7 + 0.3 * sin(uT * 3.0 - r * 9.0)), vec3(0.06, 0.0, 0.03), smoothstep(0.0, 0.55, r));
      for(int k = 0; k < 4; k++){ float rk = 0.96 - float(k) * 0.17, n = 34.0 - float(k) * 6.0, tri = abs(fract(a / 6.2831853 * n + float(k) * 0.5) - 0.5) * 2.0;
        float tip = rk - 0.15 * (1.0 - tri), tooth = step(tip, r) * step(r, rk);
        col = mix(col, vec3(0.85, 0.8, 0.66) * (0.35 + 0.65 * smoothstep(tip, rk, r)) * (0.8 + 0.5 * uHeat), tooth); }
      col = mix(col, vec3(0.02, 0.03, 0.03), smoothstep(0.96, 1.0, r));
      gl_FragColor = vec4(col, 1.0);` + END;
  // the tear: a jagged gash, a slow whirl of nothing inside it, its edges crackling
  const RIFT_FS = `varying vec2 vP; ${NOISE} uniform float uT, uOpen; uniform vec3 uDim;
    void main(){ float y = vP.y / uDim.x; if(abs(y) > 1.0) discard;
      float jag = 1.0 + 0.28 * (noise(vec3(vP.y * 0.012, uT * 0.25, 1.0)) - 0.5) + 0.12 * (noise(vec3(vP.y * 0.06, uT * 0.6, 5.0)) - 0.5);
      float hw = max(uDim.y * uOpen * (1.0 - y * y) * jag, 3.0 * (1.0 - y * y)), d = abs(vP.x) / hw; if(d > 1.0) discard;
      float a = atan(vP.y, vP.x), r = length(vec2(vP.x, vP.y * 0.6));
      float sw = fbm(vec3(cos(a + r * 0.004 - uT * 0.12) * 2.2, sin(a + r * 0.004 - uT * 0.12) * 2.2, r * 0.004 - uT * 0.1));
      vec3 col = mix(vec3(0.012, 0.0, 0.03), vec3(0.16, 0.02, 0.3), smoothstep(0.35, 0.8, sw)) + vec3(0.0, 0.25, 0.18) * pow(smoothstep(0.55, 0.9, sw), 3.0);
      col += vec3(0.5, 0.9, 0.7) * step(0.992, hash(floor(vec3(vP * 0.06, 3.0))));
      float edge = pow(d, 7.0), crack = smoothstep(0.55, 0.95, noise(vec3(vP.y * 0.03, uT * 5.0, 9.0))) * pow(d, 3.0);
      col += mix(vec3(0.75, 0.2, 1.0), vec3(0.4, 1.0, 0.75), noise(vec3(vP.y * 0.01, uT, 0.0))) * (edge * 1.5 + crack * 1.2);
      gl_FragColor = vec4(col, 1.0);` + END;
  // wing skin: dark leather with veins, lit from behind by the tear
  const MEM_VS = `varying vec3 vW; varying vec3 vN; varying vec3 vL; varying vec2 vUv; uniform mat4 uRootInv;
    void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vL = (uRootInv * w).xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`;
  const MEM_FS = `varying vec3 vW; varying vec3 vN; varying vec3 vL; varying vec2 vUv; ${NOISE} ${CLIP} uniform float uT, uLit, uGlow; uniform vec3 uSun, uRimC;
    void main(){ clipRift(vL); vec3 n = normalize(vN), Vd = normalize(cameraPosition - vW); if(dot(n, Vd) < 0.0) n = -n;
      float f = fbm(vec3(vUv * vec2(9.0, 5.0), 1.0)), vein = 1.0 - smoothstep(0.0, 0.05, abs(f - 0.5)), rib = 1.0 - smoothstep(0.0, 0.05, abs(fract(vUv.y) - 0.5) - 0.44);
      float thin = 0.35 + 0.65 * smoothstep(0.0, 0.5, vUv.x);
      vec3 col = vec3(0.05, 0.03, 0.045) * (0.4 + max(dot(n, normalize(uSun)), 0.0) * 1.2);
      col += mix(vec3(0.55, 0.1, 0.5), uRimC, 0.5) * thin * (0.25 + 0.75 * (1.0 - vein)) * (0.3 + 0.7 * f) * uLit * 0.55;
      col = mix(col, vec3(0.015, 0.0, 0.02), max(vein * 0.8, rib));
      col += vec3(0.12, 1.0, 0.55) * vein * uGlow * 0.12 + uRimC * pow(1.0 - abs(dot(n, Vd)), 3.0) * 0.4 * uLit;
      gl_FragColor = vec4(col, 1.0);` + END;
  const SHOCK_FS = `varying vec2 vUv; uniform float uA;
    void main(){ float r = length(vUv * 2.0 - 1.0); float a = (exp(-pow((r - 0.9) / 0.035, 2.0)) + 0.3 * exp(-pow((r - 0.78) / 0.1, 2.0))) * uA; gl_FragColor = vec4(mix(vec3(0.7, 0.4, 1.0), vec3(1.0), exp(-pow((r - 0.9) / 0.02, 2.0))) * a, a);` + END;

  /* ---------- small maths ---------- */
  const h3 = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
  const n3 = (x, y, z) => { const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), xf = x - xi, yf = y - yi, zf = z - zi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf), w = zf * zf * (3 - 2 * zf);
    const a = lerp(lerp(h3(xi, yi, zi), h3(xi + 1, yi, zi), u), lerp(h3(xi, yi + 1, zi), h3(xi + 1, yi + 1, zi), u), v), b = lerp(lerp(h3(xi, yi, zi + 1), h3(xi + 1, yi, zi + 1), u), lerp(h3(xi, yi + 1, zi + 1), h3(xi + 1, yi + 1, zi + 1), u), v); return lerp(a, b, w); };
  const crC = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
  // the same curve as the tubes' shader, on the CPU
  const cr = (P, u, out) => { const f = clamp(u, 0, 1) * 7, i = Math.min(6, Math.floor(f)), t = f - i, p1 = P[i], p2 = P[i + 1], p0 = P[i - 1], p3 = P[i + 2];
    return out.set(crC(p0 ? p0.x : 2 * p1.x - p2.x, p1.x, p2.x, p3 ? p3.x : 2 * p2.x - p1.x, t), crC(p0 ? p0.y : 2 * p1.y - p2.y, p1.y, p2.y, p3 ? p3.y : 2 * p2.y - p1.y, t), crC(p0 ? p0.z : 2 * p1.z - p2.z, p1.z, p2.z, p3 ? p3.z : 2 * p2.z - p1.z, t)); };
  const A1 = V(0, 0, 0), A2 = V(0, 0, 0), A3 = V(0, 0, 0), A4 = V(0, 0, 0), A5 = V(0, 0, 0), A6 = V(0, 0, 0), M4 = new T.Matrix4();

  /* ---------- the body, built when first wanted ---------- */
  const HEAD_C = V(0, 480, 20), HS = 360;
  const EYES = [{d: [0.42, 0.1, 0.9], r: 54}, {d: [-0.42, 0.1, 0.9], r: 54}, {d: [0.68, 0.3, 0.66], r: 30}, {d: [-0.68, 0.3, 0.66], r: 30}, {d: [0.22, 0.44, 0.87], r: 25}, {d: [-0.22, 0.44, 0.87], r: 25}, {d: [0, 0.62, 0.78], r: 62, third: true}];
  EYES.forEach(e => { e.dir = V(...e.d).normalize(); });
  // the head: a point of the unit ball pushed out into a swollen mantle swept back, a brow, eye sockets and a face that narrows to the mouth
  function headPt(d, out){
    let r = 1;
    r *= 1 + 0.05 * Math.sin(Math.atan2(d.x, -d.z) * 7 + d.y * 4) * smooth(0.1, 0.9, d.y) * smooth(0.6, -0.2, d.z);
    r += 0.07 * Math.exp(-Math.pow((d.y - 0.24) / 0.09, 2)) * smooth(0.3, 0.85, d.z);
    for(const e of EYES) r -= 0.055 * Math.exp(-(1 - d.dot(e.dir)) / (0.00016 * e.r));
    r *= 1 + 0.05 * (n3(d.x * 3 + 1, d.y * 3, d.z * 3) - 0.5) + 0.025 * (n3(d.x * 9, d.y * 9 + 2, d.z * 9) - 0.5);
    let x = d.x * r, y = d.y * r * 1.08, z = d.z * r;
    if(y > 0){ z -= 0.55 * y * y; x *= 1 + 0.12 * y; }   // the mantle swells up and back
    const low = smooth(-0.1, -1.05, y); x *= 1 - 0.3 * low; z = z * (1 - 0.15 * low) + 0.1 * low;
    return (out || V(0, 0, 0)).set(x * HS + HEAD_C.x, y * HS + HEAD_C.y, z * HS + HEAD_C.z);
  }
  const MAW_D = V(0, -0.5, 0.87).normalize(), MAW_N = V(0, -0.3, 0.95).normalize(), MAW_P = headPt(MAW_D).addScaledVector(MAW_N, 14), MAW_R = 215;
  let P = null;   // the parts
  const skinMat = o => new T.ShaderMaterial({uniforms: Object.assign({}, U, {uSuck: {value: 0}, uScales: {value: 0}, uTint: {value: new T.Color(1, 1, 1)}}, o || {}), vertexShader: SKIN_VS, fragmentShader: SKIN_FS});
  function build(){
    if(P) return; P = {};
    const hq = Q >= 2;
    // tubes share one grid of (along, around)
    const TUBE = (() => { const NA = hq ? 14 : 10, NU = hq ? 96 : 56, ua = [], idx = [], pos = [];
      for(let i = 0; i <= NU; i++) for(let j = 0; j <= NA; j++){ ua.push(i / NU, j / NA); pos.push(0, 0, 0); }
      for(let i = 0; i < NU; i++) for(let j = 0; j < NA; j++){ const a = i * (NA + 1) + j, b = a + NA + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('aUA', new T.Float32BufferAttribute(ua, 2)); g.setIndex(idx); return g; })();
    const tube = (r0, r1, pw, o) => { const pts = Array.from({length: 8}, () => V(0, 0, 0));
      const m = new T.Mesh(TUBE, new T.ShaderMaterial({uniforms: Object.assign({}, U, {uP: {value: pts}, uRad: {value: V(r0, r1, pw)}, uHint: {value: V(0, 0, 4000)}, uLen: {value: 1000}, uSuck: {value: 0}, uScales: {value: 0}, uTint: {value: new T.Color(1, 1, 1)}}, o || {}), vertexShader: TUBE_VS, fragmentShader: SKIN_FS}));
      m.frustumCulled = false; body.add(m); const tb = {m, P: pts, u: m.material.uniforms, len(){ let l = 0; for(let i = 0; i < 7; i++) l += pts[i].distanceTo(pts[i + 1]); tb.u.uLen.value = l; }}; return tb; };
    // head
    { const g = new T.SphereGeometry(1, hq ? 128 : 72, hq ? 96 : 54), p = g.attributes.position, d = V(0, 0, 0), o = V(0, 0, 0);
      for(let i = 0; i < p.count; i++){ d.fromBufferAttribute(p, i).normalize(); headPt(d, o); p.setXYZ(i, o.x, o.y, o.z); } g.computeVertexNormals();
      P.head = new T.Mesh(g, skinMat()); P.head.frustumCulled = false; body.add(P.head); }
    // the long body, trailing back into the tear: broad shoulders, a ridge of spines, scales
    { const g = new T.SphereGeometry(1, hq ? 72 : 44, hq ? 64 : 40), p = g.attributes.position, d = V(0, 0, 0);
      for(let i = 0; i < p.count; i++){ d.fromBufferAttribute(p, i).normalize(); let r = 1 + 0.09 * (n3(d.x * 3, d.y * 5, d.z * 3) - 0.5) + 0.04 * (n3(d.x * 8, d.y * 14, d.z * 8) - 0.5);
        if(d.z < -0.55 && Math.abs(d.x) < 0.22) r += 0.14 * Math.pow(Math.max(0, Math.sin(d.y * 26)), 2) * smooth(0.22, 0.05, Math.abs(d.x));
        let x = d.x * r, y = d.y * r, z = d.z * r; const sh = smooth(0.1, 0.8, y), low = smooth(-0.1, -1, y);
        x *= (1 + 0.32 * sh) * (1 - 0.45 * low); z *= (1 - 0.15 * sh) * (1 - 0.3 * low);
        p.setXYZ(i, x * 520, y * 1000 - 820, z * 380 - 170 - low * low * 700); }
      g.computeVertexNormals(); P.torso = new T.Mesh(g, skinMat({uScales: {value: 1}})); P.torso.frustumCulled = false; body.add(P.torso); }
    // eyes: a ball in a socket, two lids, a glow
    const lidGeo = new T.SphereGeometry(1.1, 24, 12, 0, TAU, 0, Math.PI / 2), eyeGeo = new T.SphereGeometry(1, 32, 24), lidMat = skinMat({uTint: {value: new T.Color(0.7, 0.75, 0.7)}});
    P.eyes = EYES.map((e, i) => { const sp = headPt(e.dir), n = sp.clone().sub(V(HEAD_C.x, HEAD_C.y + e.dir.y * HS * 0.3, HEAD_C.z - HS * 0.2)).normalize(), g = new T.Group();
      g.position.copy(sp).addScaledVector(n, -e.r * 0.5); g.quaternion.setFromUnitVectors(V(0, 0, 1), n); if(e.third) g.rotateZ(Math.PI / 2);
      const u = {uT: U.uT, uSun: U.uSun, uRootInv: U.uRootInv, uRift: U.uRift, uPupil: {value: 0.16}, uFlare: {value: 0}, uIris1: {value: new T.Color(e.third ? 0xff3a1a : 0xd8ff40)}, uIris2: {value: new T.Color(e.third ? 0x7a0010 : 0xff7a10)}};
      const ball = new T.Mesh(eyeGeo, new T.ShaderMaterial({uniforms: u, vertexShader: EYE_VS, fragmentShader: EYE_FS})); ball.scale.setScalar(e.r); g.add(ball);
      const up = new T.Mesh(lidGeo, lidMat), dn = new T.Mesh(lidGeo, lidMat); up.scale.setScalar(e.r); dn.scale.set(e.r, -e.r, e.r); g.add(up, dn);
      const gl = new T.Sprite(new T.SpriteMaterial({map: glowTex, color: e.third ? 0xff3010 : 0xc8ff50, transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false})); gl.position.set(0, 0, e.r * 1.2); gl.scale.setScalar(e.r * 7); g.add(gl);
      body.add(g); return {e, g, ball, up, dn, gl, u, ph: rr(0, TAU), blink: rr(3, 9)}; });
    // the maw
    P.maw = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({uniforms: {uT: U.uT, uRootInv: U.uRootInv, uRift: U.uRift, uHeat: {value: 0}}, vertexShader: FLAT_VS, fragmentShader: MAW_FS, side: T.DoubleSide}));
    P.maw.position.copy(MAW_P); P.maw.quaternion.setFromUnitVectors(V(0, 0, 1), MAW_N); body.add(P.maw);
    // face tentacles, rooted in a ring round the maw; the longest hang in the middle
    { const X = V(1, 0, 0), Ym = V(0, 0, 0).crossVectors(MAW_N, X).normalize(), N = hq ? 11 : 7; P.tents = [];
      for(let k = 0; k < N; k++){ const q = k / (N - 1), ph = -Math.PI / 2 + (q - 0.5) * 5.1, dir = MAW_D.clone().addScaledVector(X, Math.cos(ph) * 0.44).addScaledVector(Ym, Math.sin(ph) * 0.44).normalize(), rootP = headPt(dir);
        const tb = tube(rr(46, 60), 5, 0.8, {uSuck: {value: 1}}); P.tents.push(Object.assign(tb, {root: rootP, out: rootP.clone().sub(MAW_P).normalize().multiplyScalar(0.7).add(MAW_N).normalize(), L: 980 + 380 * Math.cos((q - 0.5) * Math.PI) + rr(-90, 90), ph: rr(0, TAU),
          axis: V(Math.cos(ph) * 0.9 + rr(-0.3, 0.3), Math.sin(ph) * 0.9 + rr(-0.3, 0.3), rr(-0.35, 0.35)).normalize(), turn: (k % 2 ? 1 : -1) * rr(0.7, 0.95), slide: rr(-1, 1), delay: Math.abs(q - 0.5) * 2.4 + rr(0, 0.6), idle: Array.from({length: 8}, () => V(0, 0, 0)), wrap: Array.from({length: 8}, () => V(0, 0, 0))})); } }
    // arms, hands, fingers and claws
    const clawGeo = new T.ConeGeometry(1, 1, 8, 4); clawGeo.translate(0, 0.5, 0); const clawMat = skinMat({uTint: {value: new T.Color(3.4, 3.0, 2.3)}});
    P.arms = [-1, 1].map(sg => { const arm = tube(122, 64, 0.8, {uScales: {value: 1}}), palm = new T.Mesh(new T.SphereGeometry(1, 20, 14), skinMat({uScales: {value: 1}})); palm.scale.set(64, 30, 80); palm.frustumCulled = false; body.add(palm);
      const fingers = [-1.5, -0.5, 0.5, 1.5, 9].map(ix => { const tb = tube(ix === 9 ? 21 : 18, 8, 1), claw = new T.Mesh(clawGeo, clawMat); claw.frustumCulled = false; body.add(claw); return Object.assign(tb, {ix, claw, open: Array.from({length: 8}, () => V(0, 0, 0))}); });
      return {sg, arm, palm, fingers, W: V(0, 0, 0), E: V(0, 0, 0)}; });
    // wings: an arm, four finger bones, and skin stretched between them and down to the flank
    P.wings = [-1, 1].map(sg => { const arm = tube(60, 34, 1), bones = [0, 1, 2, 3].map(() => tube(26, 5, 0.9));
      const NU = 14, NV = 8, NP = 5, n = NP * (NU + 1) * (NV + 1), pos = new Float32Array(n * 3), uv = new Float32Array(n * 2), idx = [];
      for(let pnl = 0; pnl < NP; pnl++) for(let i = 0; i <= NU; i++) for(let j = 0; j <= NV; j++){ const k = pnl * (NU + 1) * (NV + 1) + i * (NV + 1) + j; uv[k * 2] = i / NU; uv[k * 2 + 1] = pnl + j / NV;
        if(i < NU && j < NV){ const b = k + NV + 1; idx.push(k, k + 1, b, k + 1, b + 1, b); } }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('uv', new T.BufferAttribute(uv, 2)); g.setIndex(idx);
      const skin = new T.Mesh(g, new T.ShaderMaterial({uniforms: U, vertexShader: MEM_VS, fragmentShader: MEM_FS, side: T.DoubleSide})); skin.frustumCulled = false; body.add(skin);
      return {sg, arm, bones, skin, pos, NU, NV, NP, hipL: Array.from({length: 2}, () => V(0, 0, 0))}; });
    // the tear and its glow
    P.rift = new T.Mesh(new T.PlaneGeometry(RIFT_W * 3, RIFT_H * 2.1), new T.ShaderMaterial({uniforms: {uT: U.uT, uRootInv: U.uRootInv, uOpen: {value: 0}, uDim: {value: V(RIFT_H, RIFT_W, 0)}}, vertexShader: FLAT_VS, fragmentShader: RIFT_FS, depthWrite: false, side: T.DoubleSide}));
    P.rift.position.set(0, RIFT_Y, RIFT_Z); P.rift.renderOrder = -5; P.rift.frustumCulled = false; root.add(P.rift);
    P.halo = new T.Sprite(new T.SpriteMaterial({map: glowTex, color: 0x9a40ff, transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false})); P.halo.position.set(0, RIFT_Y, RIFT_Z - 40); P.halo.scale.set(RIFT_W * 5, RIFT_H * 2.6, 1); root.add(P.halo);
    // the ring of light when the Earth goes, and the pieces of it
    P.shock = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({uniforms: {uA: {value: 0}}, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: SHOCK_FS, transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide}));
    P.shock.visible = false; P.shock.frustumCulled = false; P.shock.renderOrder = 6; scene.add(P.shock);
    { const g = new T.IcosahedronGeometry(1, 1), p = g.attributes.position, c = [], v = V(0, 0, 0);
      for(let i = 0; i < p.count; i++){ v.fromBufferAttribute(p, i); const k = 1 + 0.35 * Math.sin(v.x * 3.1 + 1) * Math.sin(v.y * 2.7 + 2) * Math.sin(v.z * 3.3); const crust = v.y > 0.25 ? 1 : 0; p.setXYZ(i, v.x * k, v.y * k * 0.7, v.z * k); c.push(crust, crust, crust); }
      g.setAttribute('color', new T.Float32BufferAttribute(c, 3)); g.computeVertexNormals();
      const m = new T.MeshStandardMaterial({vertexColors: true, roughness: 0.85, flatShading: true});
      m.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  totalEmissiveRadiance += vec3(1.0, 0.2, 0.02) * (1.0 - smoothstep(0.02, 0.2, max(vColor.r, max(vColor.g, vColor.b)))) * 1.15;'); };
      const NCH = hq ? 80 : 44; P.chunks = new T.InstancedMesh(g, m, NCH); P.chunks.frustumCulled = false; P.chunks.visible = false; scene.add(P.chunks);
      P.chunk = Array.from({length: NCH}, () => ({p: V(0, 0, 0), v: V(0, 0, 0), ax: V(rr(-1, 1), rr(-1, 1), rr(-1, 1)).normalize(), a: 0, w: rr(-2, 2), sc: rr(8, 34), on: false}));
      const col = new T.Color(), pal = [0x1a4a9a, 0x1a4a9a, 0x2a6ac0, 0x3f8a3a, 0x9a8a5a, 0xe8eef4]; P.chunk.forEach((ch, i) => { P.chunks.setColorAt(i, col.set(pal[Math.floor(rnd() * pal.length)])); }); }
  }

  /* ---------- sounds ---------- */
  sfx.add('we-tear', (p, tone, hiss) => { hiss({f: 180, f2: 2600, q: 2, dur: 3.6, vol: 0.2 * p.vol, a: 1.6}); tone({f: 52, f2: 30, type: 'sawtooth', lp: 240, dur: 4, vol: 0.26 * p.vol, a: 0.8}); for(let k = 0; k < 7; k++) hiss({type: 'highpass', f: 3000, dur: 0.12, vol: 0.12 * p.vol, at: 0.6 + k * 0.42 + Math.random() * 0.2, a: 0.005, pan: Math.random() - 0.5}); });
  sfx.add('we-roar', (p, tone, hiss) => { tone({f: 74, f2: 38, type: 'sawtooth', lp: 620, dur: 4.4, vol: 0.34 * p.vol, vib: 9, vibAmt: 0.1, a: 0.5}); tone({f: 111, f2: 55, type: 'sawtooth', lp: 900, dur: 4, vol: 0.2 * p.vol, vib: 13, vibAmt: 0.14, a: 0.7, at: 0.15});
    tone({f: 37, f2: 27, dur: 4.8, vol: 0.4 * p.vol, a: 0.6}); hiss({type: 'lowpass', f: 1100, f2: 220, dur: 4.2, vol: 0.3 * p.vol, a: 0.6}); tone({f: 310, f2: 196, type: 'sawtooth', lp: 1400, dur: 3, vol: 0.05 * p.vol, vib: 6, vibAmt: 0.06, a: 1, at: 0.4}); });
  sfx.add('we-wing', (p, tone, hiss) => { hiss({type: 'lowpass', f: 260, f2: 900, dur: 1.8, vol: 0.34 * p.vol, a: 0.7}); hiss({type: 'lowpass', f: 900, f2: 160, dur: 1.6, vol: 0.3 * p.vol, a: 0.2, at: 1.5}); });
  sfx.add('we-crunch', (p, tone, hiss) => { hiss({type: 'lowpass', f: 2600, f2: 90, dur: 2.8, vol: 0.6 * p.vol, a: 0.01}); tone({f: 64, f2: 21, dur: 2.4, vol: 0.5 * p.vol, a: 0.01}); tone({f: 41, f2: 30, type: 'sawtooth', lp: 300, dur: 3.5, vol: 0.3 * p.vol, a: 0.05});
    for(let k = 0; k < 9; k++) hiss({type: 'bandpass', f: 500 + Math.random() * 1600, q: 3, dur: 0.16, vol: 0.3 * p.vol, at: 0.1 + k * 0.17 + Math.random() * 0.08, a: 0.004, pan: Math.random() - 0.5}); });
  sfx.add('we-close', (p, tone, hiss) => { tone({f: 30, f2: 120, type: 'sawtooth', lp: 500, dur: 2.2, vol: 0.2 * p.vol, a: 1.4}); hiss({f: 400, f2: 5000, q: 1.5, dur: 2.2, vol: 0.18 * p.vol, a: 1.8}); tone({f: 90, f2: 34, dur: 1.2, vol: 0.4 * p.vol, at: 2.2, a: 0.01}); hiss({type: 'highpass', f: 2500, dur: 0.3, vol: 0.25 * p.vol, at: 2.2, a: 0.005}); });
  const drone = k => { try{ sfx.loop('we-drone', {src: 'sawtooth', pitch: 36.7, type: 'lowpass', f: 90 + k * 170, vol: k * 0.13, lfo: [0.23, 0.5], ease: 1.2}); sfx.loop('we-choir', {src: 'triangle', pitch: 155.6, type: 'lowpass', f: 600, vol: k * 0.035, lfo: [0.11, 0.9], ease: 1.5}); }catch(e){} };

  /* ---------- the show ---------- */
  // tau runs 0..56 at one a second when you ride gently, faster if you ride faster, so the whole thing stays in front of you
  const st = {on: false, tau: 0, lastS: 0, eaten: false, done: {}, shock: -1, shockHit: false, chunksOn: false};
  const eye = new T.Object3D(); scene.add(eye);   // where to look: follows focus, for the cinematic camera
  const api = {root, eye, place, focus: V(0, 0, 0), shake: 0, fear: 0, lookK: 0, gaze: 0, onBeat: null,
    get on(){ return st.on; }, get eaten(){ return st.eaten; }, get tau(){ return st.tau; }, set tau(v){ st.tau = v; },
    prepare, start, stop, restore, update};
  const beat = (name, at, fn) => { if(st.tau >= at && !st.done[name]){ st.done[name] = true; try{ fn(); if(api.onBeat) api.onBeat(name); }catch(e){ kit.CARDIO.log('World-Eater: ' + name + ' · ' + e.message); } } };
  function prepare(cam){ if(P) return; const t0 = performance.now(); build(); pose(22, 0, 0.016);
    // make the programs now, out of sight, so nothing stutters when it shows
    try{ root.visible = true; P.shock.visible = P.chunks.visible = true; R.compile(root, cam, scene); R.compile(P.chunks, cam, scene); R.compile(P.shock, cam, scene); }catch(e){} root.visible = false; P.shock.visible = P.chunks.visible = false;
    kit.CARDIO.log('World-Eater ready in ' + Math.round(performance.now() - t0) + ' ms'); }
  function start(s){ if(st.on) return; build(); st.on = true; st.tau = 0; st.lastS = s; st.done = {}; st.shock = -1; st.shockHit = false; st.chunksOn = false; root.visible = true; }
  function stop(){ if(!st.on && !P) return; st.on = false; root.visible = false; api.fear = 0; api.lookK = 0; api.gaze = 0; api.shake = 0; drone(0);
    if(P){ P.shock.visible = false; P.chunks.visible = false; } if(!st.eaten) putEarth(1, 0, earthPos, 0); }
  function restore(){ st.eaten = false; putEarth(1, 0, earthPos, 0); }
  function putEarth(scale, doom, pos, gone){ earth.group.position.copy(pos); earth.group.scale.setScalar(scale); earth.doom(doom); earth.hide(gone); }

  let camP = null;
  const EW = V(0, 0, 0), EC = V(0, 0, 0), MW = V(0, 0, 0), TMPQ = new T.Quaternion(), DOWN = V(0, -1, 0);
  // everything in its place for the moment tau
  function pose(tau, t, dt){
    const open = smooth(5, 12, tau) * (1 - smooth(48.5, 51.5, tau)), crack = smooth(1.2, 6, tau) * (1 - smooth(51, 52.4, tau));
    const emerge = smooth(9, 22, tau) * (1 - smooth(45, 50.5, tau)), wake = smooth(19.4, 21, tau) * (1 - smooth(49, 50.5, tau));
    const spread = smooth(21.5, 28, tau) * (1 - smooth(44.5, 48, tau)), reach = smooth(25, 30.5, tau) * (1 - smooth(42.6, 46, tau)), grip = smooth(29, 32, tau) * (1 - smooth(42.2, 44, tau));
    const wrapT = tau - 27, pull = smooth(33, 41.6, tau), doom = smooth(28.5, 41, tau), mawK = smooth(34, 39.5, tau) * (1 - smooth(43.5, 46.5, tau)), third = smooth(42.1, 43.2, tau) * (1 - smooth(48.5, 50, tau));
    const gone = tau >= 42;
    U.uT.value = t; U.uGlow.value = 0.25 + 0.75 * wake + 1.6 * Math.exp(-Math.pow((tau - 42.3) / 1.2, 2)); U.uLit.value = open;
    U.uRift.value.w = RIFT_W * 0.86 * Math.max(open, 0.002);
    P.rift.material.uniforms.uOpen.value = open; P.rift.material.uniforms.uDim.value.x = Math.max(1, RIFT_H * crack); P.rift.visible = crack > 0.001;
    P.halo.material.opacity = 0.42 * open + 0.06 * crack;
    // it comes up and out of the tear, breathing; the head tips down to its meal and back as it swallows
    const swallow = Math.exp(-Math.pow((tau - 42.6) / 1.1, 2));
    body.position.set(0, lerp(-300, 0, emerge) + Math.sin(t * 0.33) * 10, lerp(-1080, 0, emerge * emerge * (3 - 2 * emerge))); body.rotation.set(0.1 * pull - 0.22 * swallow + Math.sin(t * 0.21) * 0.012, Math.sin(t * 0.17) * 0.03 * wake, Math.sin(t * 0.13) * 0.015);
    body.updateMatrixWorld(true); U.uBodyInv.value.copy(body.matrixWorld).invert();
    // the Earth: cracked, pulled into the maw and made smaller as it goes
    MW.copy(MAW_P).addScaledVector(MAW_N, 40); body.localToWorld(MW);
    if(st.on){ EW.copy(earthPos).lerp(MW, pull * 0.95); if(!gone) putEarth(1 - 0.5 * pull, doom, EW, 0); else if(!st.eaten){ st.eaten = true; putEarth(1, 0, earthPos, 1); } }
    else EW.copy(earthPos);
    EC.copy(EW); body.worldToLocal(EC); const re = RE0 * (1 - 0.5 * pull);
    // eyes: they open, look at you, look at the Earth, blink; the red one opens when the Earth is gone
    P.eyes.forEach((e, i) => { const o = e.e.third ? third : wake * (1 - 0.92 * Math.pow(Math.max(0, Math.sin(t * 0.9 / e.blink * 3 + e.ph)), 60)), flare = e.e.third ? Math.exp(-Math.pow((tau - 43) / 1.4, 2)) : Math.exp(-Math.pow((tau - 20.6) / 1.0, 2));
      e.up.rotation.x = lerp(1.2, -0.42, o); e.dn.rotation.x = lerp(-1.2, 0.42, o);
      const lookEarth = smooth(24, 27, tau) * (1 - smooth(42, 43, tau)); A1.copy(camP || viewFrom).lerp(EW, e.e.third ? 0 : lookEarth * (i < 2 ? 1 : 0.7)); e.ball.lookAt(A1);
      e.u.uPupil.value = lerp(0.3, 0.09, flare) + 0.05 * Math.sin(t * 0.7 + e.ph); e.u.uFlare.value = flare; e.gl.material.opacity = o * (0.3 + 0.6 * flare); });
    P.maw.scale.setScalar(MAW_R * Math.max(0.02, 0.25 + 0.75 * mawK)); P.maw.material.uniforms.uHeat.value = mawK * (0.4 + 0.6 * pull) + swallow;
    // tentacles: they hang and sway; then each in turn reaches out and coils round the Earth
    for(const tn of P.tents){
      const l = tn.L / 7, sw0 = 34 + 80 * wake + 60 * swallow, part = 1 + 0.5 * mawK;
      for(let i = 0; i < 8; i++){ const q = i / 7, p = tn.idle[i]; p.copy(tn.root).addScaledVector(tn.out, l * i * (0.55 - 0.3 * q) * part).addScaledVector(DOWN, l * i * (0.5 + 0.45 * q));
        const sw = sw0 * Math.pow(q, 1.3); p.x += Math.sin(t * 0.33 + tn.ph + i * 0.75) * sw; p.z += Math.cos(t * 0.27 + tn.ph * 1.7 + i * 0.6) * sw * 0.8 + 70 * Math.sin(q * Math.PI);
        if(i >= 5){ const c = (i - 4) / 3; p.y += l * 0.75 * c * c * (1 + 0.3 * Math.sin(t * 0.5 + tn.ph)); p.z += l * 0.55 * c * c; p.x -= tn.root.x * 0.25 * c; } }
      const w = smooth(tn.delay, tn.delay + 3.2, wrapT) * (1 - smooth(42.3, 45.5, tau));
      if(w > 0){ A1.copy(tn.root).sub(EC); A2.copy(tn.axis); A1.addScaledVector(A2, -A1.dot(A2)).normalize(); A3.crossVectors(A2, A1);
        tn.wrap[0].copy(tn.root); tn.wrap[1].copy(tn.root).lerp(A4.copy(EC).addScaledVector(A1, re + 60), 0.55).addScaledVector(DOWN, 40);
        for(let i = 2; i < 8; i++){ const th = (i - 2) * tn.turn + Math.sin(t * 0.6 + tn.ph + i) * 0.05, rad = re + 22 - i * 1.5; tn.wrap[i].copy(EC).addScaledVector(A1, Math.cos(th) * rad).addScaledVector(A3, Math.sin(th) * rad).addScaledVector(A2, (i - 4.5) * 26 * tn.slide); } }
      for(let i = 0; i < 8; i++) tn.P[i].copy(tn.idle[i]).lerp(tn.wrap[i], w);
      tn.u.uHint.value.set(tn.root.x * 0.3, tn.root.y - 500, 4000).lerp(EC, w); tn.len();
    }
    // arms: folded at the chest, then out to take the Earth by its sides
    for(const a of P.arms){ const sg = a.sg, S = A1.set(sg * 500, -40, -110);
      a.W.set(sg * 330, -560, 240).lerp(A2.set(EC.x + sg * (re + 74), EC.y - 14, EC.z - 40), reach);
      a.E.copy(S).add(a.W).multiplyScalar(0.5).add(A2.set(sg * (170 + 70 * reach), -150 + 70 * reach, -90));
      const pa = a.arm.P; pa[0].copy(S); pa[1].copy(S).lerp(a.E, 0.36); pa[2].copy(S).lerp(a.E, 0.72); pa[3].copy(a.E); pa[4].copy(a.E).lerp(a.W, 0.33); pa[5].copy(a.E).lerp(a.W, 0.66); pa[6].copy(a.W);
      const f = A3.copy(a.W).sub(a.E).normalize(); pa[7].copy(a.W).addScaledVector(f, 40); a.arm.u.uHint.value.set(0, -3000, 0); a.arm.len();
      // the hand: fingers along f, the palm facing the Earth
      const pc = A4.copy(a.W).addScaledVector(f, 58), n = A5.copy(EC).sub(pc); n.addScaledVector(f, -n.dot(f)).normalize(); if(reach < 0.02) n.set(-sg, 0, 0).addScaledVector(f, sg * f.x).normalize();
      const s = A6.crossVectors(n, f).normalize(); M4.makeBasis(s, n, f); a.palm.position.copy(pc); a.palm.quaternion.setFromRotationMatrix(M4);
      for(const fg of a.fingers){ const thumb = fg.ix === 9, Lf = thumb ? 170 : 235, base = fg.P[0];
        if(thumb) base.copy(pc).addScaledVector(f, 10).addScaledVector(s, sg * 62); else base.copy(pc).addScaledVector(f, 56).addScaledVector(s, fg.ix * 31);
        const dir = thumb ? A1.copy(f).multiplyScalar(0.5).addScaledVector(s, sg * 0.85).normalize() : A1.copy(f).addScaledVector(s, fg.ix * 0.2).normalize();
        const s0 = A2.copy(base).sub(EC).normalize(), ax = V(0, 0, 0).crossVectors(s0, dir).normalize(), curl = 0.35 + 0.25 * Math.sin(t * 0.8 + fg.ix + sg);
        for(let i = 1; i < 8; i++){ const q = i / 7; fg.open[i].copy(base).addScaledVector(dir, q * Lf).addScaledVector(n, curl * q * q * Lf * 0.55);
          fg.P[i].copy(s0).applyAxisAngle(ax, q * Lf / Math.max(60, re)).multiplyScalar(re + 22).add(EC).lerp(fg.open[i], 1 - grip); }
        fg.u.uHint.value.copy(pc).addScaledVector(n, 400); fg.len();
        const tip = fg.P[7], td = A2.copy(tip).sub(fg.P[6]).normalize().addScaledVector(n, 0.5).normalize(); fg.claw.position.copy(tip).addScaledVector(td, -6); fg.claw.quaternion.setFromUnitVectors(V(0, 1, 0), td); fg.claw.scale.set(11, 62, 11); } }
    // wings: folded behind, then opened wide; the skin billows
    for(const wg of P.wings){ const sg = wg.sg, k = spread, beatW = Math.sin(t * 0.55) * 0.5 + 0.5, flap = (40 + 60 * k) * (beatW - 0.5);
      const rootW = A1.set(sg * 260, 520, -150), elbow = A2.set(sg * lerp(430, 760, k), lerp(960, 1040, k), lerp(-235, -200, k)), wrist = A3.set(sg * lerp(560, 1300, k), lerp(640, 1180, k), lerp(-240, -150, k) + flap * 0.4);
      const pa = wg.arm.P; pa[0].copy(rootW); pa[1].copy(rootW).lerp(elbow, 0.4); pa[2].copy(rootW).lerp(elbow, 0.8); pa[3].copy(elbow); pa[4].copy(elbow).lerp(wrist, 0.35); pa[5].copy(elbow).lerp(wrist, 0.7); pa[6].copy(wrist); pa[7].copy(wrist).addScaledVector(A4.copy(wrist).sub(elbow).normalize(), 30);
      wg.arm.u.uHint.value.set(0, 0, -5000); wg.arm.len();
      [1.05, 0.5, -0.05, -0.62].forEach((al, j) => { const len = [1050, 1250, 1200, 1000][j], b = wg.bones[j];
        const tip = A4.set(wrist.x + sg * lerp(40 + 60 * j, Math.cos(al) * len, k), lerp(wrist.y - 790 - 80 * j, wrist.y + Math.sin(al) * len, k), lerp(-238 + 4 * j, -150 - 40 * Math.abs(Math.sin(al)) + flap * (1 + 0.3 * j), k));
        for(let i = 0; i < 8; i++){ const q = i / 7; b.P[i].copy(wrist).lerp(tip, q); b.P[i].z += Math.sin(q * Math.PI) * (20 + 50 * k) + flap * q * q * 0.6; b.P[i].y += Math.sin(q * Math.PI) * 40 * k * (j < 2 ? 1 : -1); }
        b.u.uHint.value.set(0, 0, -5000); b.len(); });
      wg.hipL[0].copy(rootW); wg.hipL[1].set(sg * 330, -330, -230);
      // skin panels: between neighbouring finger bones, from the last finger down to the flank, and from the arm to the flank
      const {pos, NU, NV, NP} = wg; let o = 0; const a = V(0, 0, 0), bq = V(0, 0, 0), a1 = V(0, 0, 0), b1 = V(0, 0, 0), sagD = V(0, 0, 0);
      for(let pnl = 0; pnl < NP; pnl++){
        const edge = (side, u, out) => { if(pnl < 3) return cr(wg.bones[pnl + side].P, u, out); if(pnl === 3) return side ? out.copy(wrist).lerp(wg.hipL[1], u) : cr(wg.bones[3].P, u, out); return side ? out.copy(rootW).lerp(wg.hipL[1], u) : cr(wg.arm.P, u * 6 / 7, out); };
        edge(0, 1, a1); edge(1, 1, b1); const span = a1.distanceTo(b1), org = pnl === 4 ? rootW : wrist; sagD.copy(org).sub(a1.add(b1).multiplyScalar(0.5)).normalize();
        for(let i = 0; i <= NU; i++){ const u = i / NU; edge(0, u, a); edge(1, u, bq);
          for(let j = 0; j <= NV; j++){ const v = j / NV, sv = Math.sin(v * Math.PI), sag = sv * u * u * 0.24 * span;
            pos[o++] = lerp(a.x, bq.x, v) + sagD.x * sag; pos[o++] = lerp(a.y, bq.y, v) + sagD.y * sag; pos[o++] = lerp(a.z, bq.z, v) + sagD.z * sag - sv * Math.sin(u * 2.8) * (18 + 40 * k) * (1 + 0.5 * Math.sin(t * 0.9 + pnl + u * 3)); } } }
      wg.skin.geometry.attributes.position.needsUpdate = true; wg.skin.geometry.computeVertexNormals(); }
    return {open, wake, spread, reach, pull, doom, gone, swallow, mawK};
  }

  function update(dt, t, s, rider, cam){
    if(!st.on){ api.shake = Math.max(0, api.shake - dt); return; }
    let ds = s - st.lastS; if(ds < 0 || ds > 8) ds = 0; st.lastS = s;
    st.tau += Math.max(dt, ds * 0.2);
    const tau = st.tau; camP = cam.position;
    const k = pose(tau, t, dt);
    // what the camera should look at: its eyes when they open, the Earth going down its throat
    A1.copy(HEAD_C).add(A2.set(0, 40, 300)); body.localToWorld(A1); api.focus.copy(A1).lerp(EW, smooth(26, 36, tau) * 0.6 * (1 - smooth(43, 46, tau)));
    api.lookK = Math.max(smooth(19.2, 20.4, tau) * (1 - smooth(25, 27, tau)), smooth(39.8, 41, tau) * (1 - smooth(46.5, 48.5, tau)));
    api.fear = smooth(19.4, 22, tau) * (1 - smooth(51, 55, tau)); api.gaze = smooth(4, 9, tau) * (1 - smooth(51.5, 55.5, tau)); eye.position.copy(api.focus);
    drone(smooth(0, 12, tau) * (1 - smooth(49, 53, tau)) * (0.6 + 0.4 * k.wake));
    api.shake = Math.max(0, api.shake - dt * 0.9);
    // the beats
    beat('stir', 1.5, () => { kit.banner('Something stirs…', 'Out beyond the Earth', 'scary'); });
    beat('tear', 5, () => { sfx.play('we-tear'); kit.banner('Space is tearing open', '', 'scary'); });
    beat('rise', 12.5, () => { sfx.play('we-roar', {vol: 0.45}); kit.banner('It is coming through', '', 'scary'); });
    beat('eyes', 19.6, () => { sfx.play('we-roar', {vol: 1}); kit.flash(0.3); api.shake = 0.45; kit.banner('THE WORLD-EATER', 'It has seen the Earth', 'scary'); });
    beat('wings', 22, () => { sfx.play('we-wing'); });
    beat('grab', 28, () => { kit.banner('It wants the Earth!', 'Nothing you can do but ride', 'scary'); sfx.play('we-roar', {vol: 0.6}); });
    beat('pull', 34.5, () => { sfx.play('we-tear', {vol: 0.7}); });
    beat('gulp', 40.2, () => {});
    beat('crunch', 42, () => { sfx.play('we-crunch'); kit.flash(0.85); api.shake = 0.8; kit.banner('EARTH: EATEN', 'It was a nice planet', 'scary'); st.shock = 0; burst(); });
    beat('sink', 45.5, () => { sfx.play('we-wing', {vol: 0.7}); });
    beat('close', 49.2, () => { sfx.play('we-close'); });
    beat('snap', 51.5, () => { kit.flash(0.4); });
    beat('gone', 53, () => { kit.banner('Gone.', 'Ride on: the warp gate puts everything back', 'cute'); });
    // sparks and embers: the tear's edge spits, the Earth bleeds fire as it cracks
    if(k.open > 0.05 && Math.random() < dt * 40 * k.open){ const y = rr(-1, 1); A1.set((Math.random() < 0.5 ? -1 : 1) * RIFT_W * k.open * (1 - y * y), RIFT_Y + y * RIFT_H, RIFT_Z + 20); root.localToWorld(A1); pools.glitter.add(A1.x, A1.y, A1.z, rr(-30, 30), rr(-30, 30), rr(-30, 30), rr(0.8, 2), rr(14, 30), 4, 0.9); }
    if(k.doom > 0.1 && !k.gone) for(let n = Math.random() < dt * 60 * k.doom ? 2 : 0; n > 0; n--){ A1.set(rr(-1, 1), rr(-1, 1), rr(-1, 1)).normalize(); const r0 = earth.radius * earth.group.scale.x; pools.fire.add(EW.x + A1.x * r0, EW.y + A1.y * r0, EW.z + A1.z * r0, A1.x * rr(10, 40), A1.y * rr(10, 40), A1.z * rr(10, 40), rr(1.5, 3.5), rr(16, 36), 6, 0.8); }
    chunksStep(dt, tau);
    // the ring of light races out from the maw and rocks the road as it passes
    if(st.shock >= 0){ st.shock += dt; const rad = 150 + st.shock * 520, d = MW.distanceTo(rider); P.shock.visible = st.shock < 6; P.shock.position.copy(MW); P.shock.lookAt(rider.x, rider.y, rider.z); P.shock.scale.setScalar(rad / 0.9); P.shock.material.uniforms.uA.value = 0.9 * (1 - smooth(2.5, 6, st.shock));
      if(!st.shockHit && rad * 0.9 > d * 0.75){ st.shockHit = true; api.shake = Math.max(api.shake, 0.9); try{ sfx.play('pr-whoosh', {vol: 1}); sfx.play('pr-boom', {vol: 0.8}); }catch(e){} } if(st.shock > 6){ st.shock = -1; P.shock.visible = false; } }
    if(tau > 56){ st.on = false; root.visible = false; api.fear = 0; api.lookK = 0; api.gaze = 0; drone(0); P.chunks.visible = false; }
  }
  // the Earth comes apart: pieces fly out, then the maw draws them in
  function burst(){ st.chunksOn = true; P.chunks.visible = true; const r0 = earth.radius * 0.5;
    P.chunk.forEach(ch => { A1.set(rr(-1, 1), rr(-1, 1), rr(-1, 1)).normalize(); ch.p.copy(EW).addScaledVector(A1, rr(0.2, 1) * r0); ch.v.copy(A1).multiplyScalar(rr(120, 420)); ch.on = true; ch.s = 1; });
    for(let n = 0; n < 260; n++){ A1.set(rr(-1, 1), rr(-1, 1), rr(-1, 1)).normalize(); const sp = rr(60, 380); (n % 3 ? pools.fire : pools.dust).add(EW.x + A1.x * r0, EW.y + A1.y * r0, EW.z + A1.z * r0, A1.x * sp, A1.y * sp, A1.z * sp, rr(2, 6), rr(24, 70), rr(40, 120), 0.9); }
    for(let n = 0; n < 120; n++){ A1.set(rr(-1, 1), rr(-1, 1), rr(-1, 1)).normalize(); const sp = rr(200, 700); pools.glitter.add(EW.x, EW.y, EW.z, A1.x * sp, A1.y * sp, A1.z * sp, rr(1.5, 4), rr(20, 40), 6, 1); } }
  const CM = new T.Matrix4(), CS = V(1, 1, 1);
  function chunksStep(dt, tau){ if(!st.chunksOn) return; let any = false; const suck = smooth(42.6, 44, tau);
    P.chunk.forEach((ch, i) => { if(ch.on){ any = true; A1.copy(MW).sub(ch.p); const d = A1.length() || 1; ch.v.addScaledVector(A1, suck * 900 * dt / d).multiplyScalar(1 - (0.6 + suck * 1.6) * dt); ch.p.addScaledVector(ch.v, dt); ch.a += ch.w * dt;
        if(suck > 0.5 && d < 150){ ch.s -= dt * 2.5; if(ch.s <= 0) ch.on = false; }
        if(Math.random() < dt * 3) pools.fire.add(ch.p.x, ch.p.y, ch.p.z, rr(-8, 8), rr(-8, 8), rr(-8, 8), rr(0.8, 1.6), ch.sc * 1.2, 4, 0.7); }
      CM.compose(ch.p, TMPQ.setFromAxisAngle(ch.ax, ch.a), CS.setScalar(ch.on ? ch.sc * Math.max(0.01, ch.s) : 0.0001)); P.chunks.setMatrixAt(i, CM); });
    P.chunks.instanceMatrix.needsUpdate = true; if(!any || tau > 50){ st.chunksOn = false; P.chunks.visible = false; } }
  return api;
}
