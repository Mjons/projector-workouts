/* The Other Side: on the third lap of Prism Run the black hole is open. Fork right in the Slingshot and the road spirals down over the
   glowing disc and into the hole. A throat of stretched light carries you over the lap line and out of a white hole in another universe,
   where the sky is bright, the stars are dark and things run the other way: rocks fall together into a moon, the white hole pushes
   everything away, and a planet has a hole through its middle. The road there takes the place of the Dock, the Solar Skim and Comet Alley
   on the next lap (same distances, same efforts, so lap times compare), and ends at a window of night: your own universe, at the Aurora Climb.

   How it is laid out. "u" is metres of lap ridden since the fork: u = s - START on the lap you dive, then s + UW on the next one.
     0 .. UH    the way in (in the home universe): off the road, round the hole over its disc, and the plunge
     UH .. UW   the throat (in the other universe, which sits OFF away, beyond the camera's far plane, so neither universe shows in the other)
     UW .. UE   the course on the other side, from the white hole's mouth (the lap line) to the rift
   Near the hole one metre of lap covers up to G metres of road (D[u] is the road ridden by u), so you fall faster and faster
   without the lap getting longer. */
import {clamp, lerp, smooth, particles} from './circuit.js';

export function makeOtherSide(o){
  const {T, R, scene, kit, sfx, L, BH, bh, orbitalFrame, roadU: homeU, NOISE, END, homeSky, lights} = o;
  const TAU = Math.PI * 2, HALF = o.half || 4.2, V = (x, y, z) => new T.Vector3(x || 0, y || 0, z || 0);
  let seed = 977; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, rr = (a, b) => a + rnd() * (b - a);
  const per = (rate, dt) => { const x = rate * dt; return Math.floor(x) + (Math.random() < x % 1 ? 1 : 0); };
  const Q = new URLSearchParams(location.search), ALWAYS = Q.get('hole') === '1';   // tests only: the hole is open on every lap

  const START = 2690, OFFER = 2450, CUT = 2950, REJOIN = 1060, FALL = 12;
  const UH = CUT - START, UW = Math.round(L) - START, UE = UW + REJOIN, NU = UE;
  const OFF = V(0, 20000, 0), WR = 26, MX = WR, AHEAD = 200;

  /* ---------- the way in: a spiral about the hole in the plane of its disc, then straight down the middle ---------- */
  const nD = V(0, 0, 1).applyQuaternion(bh.disk.quaternion); if(nD.y < 0) nD.negate();
  const q0 = orbitalFrame(START, {}), rel = V(q0.x, q0.y, q0.z).sub(BH), h0 = rel.dot(nD), inP = rel.clone().addScaledVector(nD, -h0), r0 = inP.length();
  const e1 = inP.clone().normalize(), e2 = V().crossVectors(nD, e1), f0 = V(q0.fx, q0.fy, q0.fz); f0.addScaledVector(nD, -f0.dot(nD)).normalize();
  // pitch: the angle between the road and the straight line in. It starts as the road's own, opens out into an orbit, and closes for the plunge
  const psi0 = Math.atan2(Math.abs(f0.dot(e2)), -f0.dot(e1)), turn = Math.sign(f0.dot(e2)) || -1, PSI = 76 / 57.3;
  const pitch = r => lerp(psi0, PSI, smooth(190, 95, r)) * smooth(12, 72, r);
  const STEP = 0.5, sp = [];   // radius, angle and pitch every STEP metres of road
  { let r = r0, th = 0; while(r > 0.25 && sp.length < 9000){ const p = pitch(r); sp.push(r, th, p); r -= Math.cos(p) * STEP; th += turn * Math.sin(p) * STEP / Math.max(r, 0.25); } }
  const nSp = sp.length / 3, dCentre = (nSp - 1) * STEP, PAST = 14, LA = dCentre + PAST;   // the cut to the other universe comes PAST metres beyond the middle, well inside the horizon
  const hOf = r => lerp(3.2, h0, smooth(105, r0, r)) * smooth(5, 32, r);   // metres above the disc
  function spiral(d, p, up){
    if(d >= dCentre){ const th = sp[(nSp - 1) * 3 + 1], x = d - dCentre; p.copy(BH).addScaledVector(e1, -Math.cos(th) * x).addScaledVector(e2, -Math.sin(th) * x); if(up) up.copy(nD); return p; }
    const f = d / STEP, i = clamp(Math.floor(f), 0, nSp - 2), k = f - i, r = lerp(sp[i * 3], sp[i * 3 + 3], k), th = lerp(sp[i * 3 + 1], sp[i * 3 + 4], k), ps = lerp(sp[i * 3 + 2], sp[i * 3 + 5], k), c = Math.cos(th), s = Math.sin(th);
    p.copy(BH).addScaledVector(e1, c * r).addScaledVector(e2, s * r).addScaledVector(nD, hOf(r));
    if(up){ const bank = clamp(Math.sin(ps) / Math.max(r, 20) * 26, 0, 0.6) * smooth(10, 26, r); up.copy(nD).multiplyScalar(Math.cos(bank)).addScaledVector(e1, -c * Math.sin(bank)).addScaledVector(e2, -s * Math.sin(bank)); }   // leaning into the hole
    return p; }
  const qm = {};
  // the first 80 m ease off the main road
  function secA(d, p, up){ spiral(d, p, up); const k = smooth(0, 80, d); if(k < 1){ orbitalFrame(START + d, qm); p.set(lerp(qm.x, p.x, k), lerp(qm.y, p.y, k), lerp(qm.z, p.z, k)); if(up) up.set(lerp(qm.ux, up.x, k), lerp(qm.uy, up.y, k), lerp(qm.uz, up.z, k)).normalize(); } return p; }

  // how far a metre of lap takes you: 1 on the road, G near the hole and through the throat
  let K = 0; for(let u = 0; u < UH; u++) K += smooth(60, 235, u + 0.5);
  const G = 1 + (LA - UH) / K;
  const gOf = u => u < UH ? 1 + (G - 1) * smooth(60, 235, u) : 1 + (G - 1) * (1 - smooth(UW - 80, UW + 50, u));
  const D = new Float64Array(NU + 3); for(let u = 0; u <= NU + 1; u++) D[u + 1] = D[u] + gOf(u + 0.5);
  const LT = D[UW] - D[UH], LC = D[NU] - D[UW];   // the throat's length, and the course's

  /* ---------- the other side: the throat, then arcs and straights from the white hole's mouth ---------- */
  function throat(d, p, up){ const amp = 11 * smooth(60, 170, d) * smooth(LT - 30, LT - 150, d); p.set(MX - (LT - d), amp * Math.sin(d * 0.021), amp * Math.sin(d * 0.015 + 1.1));
    if(up){ const roll = TAU * smooth(50, LT - 70, d); up.set(0, Math.cos(roll), Math.sin(roll)); } return p; }   // one slow roll on the way through
  // [metres, bend (left is +)]: out of the mouth, a long left-hand loop back toward the white hole, past it, a bend to line up on the Torus World, through it, and on to the rift
  const SEG = [[70, 0], [90 * 230 / 57.2958, 1 / 90], [190, 0], [260 * 30 / 57.2958, -1 / 260], [200, 0], [200 * 25 / 57.2958, 1 / 200], [260, 0]];
  const CS = 0.5, cx = [], cz = [], ca = [], ck = [];
  { let x = MX, z = 0, a = 0; for(const [len, k] of SEG) for(let d = 0; d < len; d += CS){ cx.push(x); cz.push(z); ca.push(a); ck.push(k); x += Math.cos(a) * CS; z -= Math.sin(a) * CS; a += k * CS; } }
  const nC = cx.length, lean = ck.map((_, i) => { let s = 0, n = 0; for(let j = -40; j <= 40; j++){ const m = i + j; if(m >= 0 && m < nC){ s += ck[m]; n++; } } return clamp(s / n * 26, -0.45, 0.45); });
  const yC = c => -6 * smooth(150, 300, c) * (1 - smooth(380, 520, c)) + 7 * smooth(430, 560, c) * (1 - smooth(640, 800, c));
  function course(c, p, up){ const f = c / CS, i = clamp(Math.floor(f), 0, nC - 2), k = f - i, a = lerp(ca[i], ca[i + 1], k);
    p.set(lerp(cx[i], cx[i + 1], k), yC(c), lerp(cz[i], cz[i + 1], k));
    if(up){ const b = lerp(lean[i], lean[i + 1], clamp(k, 0, 1)); up.set(-Math.sin(a) * Math.sin(b), Math.cos(b), -Math.cos(a) * Math.sin(b)); } return p; }
  const secB = (d, p, up) => d < LT ? throat(d, p, up) : course(d - LT, p, up);

  // the road's frame at every metre of u: where, forward, up, right (as prism-run keeps for the main road). 0..UH-1 in the home universe, UH.. in the other
  const N1 = NU + 2, PX = new Float64Array(N1), PY = new Float64Array(N1), PZ = new Float64Array(N1), FX = new Float64Array(N1), FY = new Float64Array(N1), FZ = new Float64Array(N1), UX = new Float64Array(N1), UY = new Float64Array(N1), UZ = new Float64Array(N1);
  { const P = V(), Pa = V(), Pb = V(), Up = V();
    for(let i = 0; i <= NU; i++){ const a = i < UH, d = a ? D[i] : D[i] - LA, sec = a ? secA : secB;
      sec(d, P, Up); sec(d + 0.3, Pa); sec(d - 0.3, Pb); Pa.sub(Pb).normalize(); Up.addScaledVector(Pa, -Up.dot(Pa)).normalize(); if(!a) P.add(OFF);
      PX[i] = P.x; PY[i] = P.y; PZ[i] = P.z; FX[i] = Pa.x; FY[i] = Pa.y; FZ[i] = Pa.z; UX[i] = Up.x; UY[i] = Up.y; UZ[i] = Up.z; } }
  // the frame at u, on one side of the horizon or the other. Each side runs on in a straight line past its own end, so the bike, the ship beside it
  // and the camera behind them always stand in the same universe
  function sample(onA, u, q){ q = q || {}; let i, k, ex = 0;
    if(onA){ if(u > UH - 1){ ex = (u - (UH - 1)) * G; i = UH - 2; k = 1; } else { u = Math.max(0, u); i = Math.min(UH - 2, Math.floor(u)); k = u - i; } }
    else if(u < UH){ ex = (u - UH) * G; i = UH; k = 0; } else if(u >= NU){ ex = u - NU; i = NU - 1; k = 1; } else { i = Math.floor(u); k = u - i; }
    const j = i + 1; let fx = lerp(FX[i], FX[j], k), fy = lerp(FY[i], FY[j], k), fz = lerp(FZ[i], FZ[j], k), l = Math.hypot(fx, fy, fz) || 1; fx /= l; fy /= l; fz /= l;
    let ux = lerp(UX[i], UX[j], k), uy = lerp(UY[i], UY[j], k), uz = lerp(UZ[i], UZ[j], k); l = Math.hypot(ux, uy, uz) || 1;
    q.x = lerp(PX[i], PX[j], k) + fx * ex; q.y = lerp(PY[i], PY[j], k) + fy * ex; q.z = lerp(PZ[i], PZ[j], k) + fz * ex;
    q.fx = fx; q.fy = fy; q.fz = fz; q.ux = ux / l; q.uy = uy / l; q.uz = uz / l; q.rx = fy * q.uz - fz * q.uy; q.ry = fz * q.ux - fx * q.uz; q.rz = fx * q.uy - fy * q.ux; return q; }
  const off = (q, right, up) => { q.x += q.rx * right + q.ux * up; q.y += q.ry * right + q.uy * up; q.z += q.rz * right + q.uz * up; return q; };

  /* ---------- where you are ---------- */
  // phase 0: on the main road. 1: on the way in and through, on the lap you dived. 2: the lap after, until the rift
  let phase = 0, uNow = 0, uWas = 0, isFar = false, offered = false, show = 0, said = {};
  const uOf = s => s >= START - 1e-6 ? s - START : s + UW;
  const api = {start: START, left: 'Warp Gate', right: 'Black hole', open: false, active: false, cut: false, stretch: 0, fov: 0, tube: false,
    get on(){ return phase > 0; }, get away(){ return phase === 2; }, get far(){ return isFar; }, get phase(){ return phase; }, get u(){ return uNow; },
    covers: s => phase > 0 && (s >= START - 1e-6 || s <= REJOIN + AHEAD),   // a little past the rift too: the camera looks ahead of you, and must not look into the wrong universe
    frame(s, q){ q = sample(uNow < UH, uOf(s), q); q.s = s; return q; },
    // a cue of the main road that this way round does not pass
    skips: s => (phase === 1 && s >= START) || (phase === 2 && s < REJOIN),
    lines: {
      holeOpen: ['The black hole is… open?', 'A road INTO the black hole?!', 'That turning was not there before.'],
      holeIn: ['I’m going in!', 'Here goes everything!', 'This is a terrible idea. Faster!'],
      stretch: ['I’m getting loooonger!', 'Spaghetti legs!', 'My front wheel is in next week!'],
      other: ['The sky is… bright?', 'The stars are dark here!', 'Did I just fall OUT of a hole?'],
      rewind: ['It un-crashed!', 'Things fall together here!', 'Do that again! Backwards!'],
      fountain: ['A white hole! Nothing can fall in!', 'It’s pushing me away!', 'So that’s where everything went.'],
      torus: ['A doughnut planet!', 'There’s land above me. And below. And…', 'Cities! All the way round!'],
      twin: ['Is that… me?', 'Hello, me!', 'I look good from here.'],
      homeAgain: ['Home! Dark sky, my old friend.', 'Back in my own universe!', 'Did that really happen?']
    }};

  /* ---------- looks ---------- */
  const VS_W = 'varying vec3 vP; varying vec3 vN; varying vec3 vW; varying vec2 vUv; void main(){ vP = position; vUv = uv; vN = normalize(mat3(modelMatrix) * normal); vW = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
  const soft = u => Object.assign({transparent: true, depthWrite: false, side: T.DoubleSide}, u);
  const world = new T.Group(); world.position.copy(OFF); world.visible = false; scene.add(world);   // everything of the other universe
  const spur = new T.Group(); spur.visible = false; scene.add(spur);   // the road into the hole, in this one

  // the road: on the way in it is the road of light you know; out of the white hole it is a road of shadow with the colours running the other way
  const roadU = {uT: {value: 0}, uRider: {value: -999}, uPulseS: {value: -999}, uPulseT: {value: -99}, uSpeed: {value: 0}, uShow: {value: 0}, uFrom: {value: -999}, uUH: {value: UH}, uUW: {value: UW}, uS0: {value: START}, uL: {value: L}};
  const roadMat = new T.ShaderMaterial({transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: roadU,
    vertexShader: 'attribute float aS; attribute float aU; varying float vS; varying float vU; void main(){ vS = aS; vU = aU; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: NOISE + `
      uniform float uT, uRider, uPulseS, uPulseT, uSpeed, uShow, uFrom, uUH, uUW, uS0, uL; varying float vS; varying float vU;
      void main(){
        float e = abs(vU), k = smoothstep(uUW - 120.0, uUW + 24.0, vS);   // k: 0 the road of light, 1 the road of shadow
        float h = 0.76 * min(vS + uS0, uL) / uL - 0.5 * max(vS - uUW, 0.0) / 1060.0;
        vec3 c = hue(fract(h));
        float edge = smoothstep(0.82, 0.96, e), rim = smoothstep(0.965, 1.0, e);
        float cv = fract((vS + uS0 + e * 2.4 * (1.0 - 2.0 * k)) / 7.0), chev = smoothstep(0.0, 0.05, cv) * (1.0 - smoothstep(0.1, 0.17, cv)) * (1.0 - smoothstep(0.5, 0.78, e));
        float age = uT - uPulseT, pd = vS - (uPulseS + 4.0 + age * 30.0), pulse = exp(-pd * pd * 0.08) * exp(-age * 1.6) * smoothstep(0.0, 0.12, age);
        float ds = uRider - vS, trail = step(0.0, ds) * step(ds, 300.0) * exp(-ds / (1.0 + uSpeed * 1.1)) * (1.0 - smoothstep(0.08, 0.3, e)) * smoothstep(0.0, 1.5, ds);
        float aL = 0.6 + edge * 0.6 + chev * 0.32 + pulse * 0.8 + trail * 0.35;
        vec3 cL = c * (0.38 + edge * 1.5 + chev * 0.7 + pulse * 1.7 + trail * 0.8) + vec3(rim * 0.8 + pulse * 0.3);
        vec3 cD = mix(vec3(0.045, 0.035, 0.13), c * 0.95, clamp(edge * 0.95 + chev * 0.6 + trail * 0.5, 0.0, 1.0)) + vec3(rim * 0.9 + pulse * 0.85);
        float aD = 0.86 + edge * 0.14;
        // it comes apart as it crosses the horizon, and is there again in the throat; from the fork it grows toward the hole when the hole opens
        float gone = smoothstep(uUH - 12.0, uUH - 5.0, vS) * (1.0 - smoothstep(uUH + 1.0, uUH + 14.0, vS));
        float grown = (1.0 - smoothstep(uShow - 10.0, uShow, vS)) * smoothstep(5.0, 26.0, vS);
        gl_FragColor = vec4(mix(cL, cD, k), clamp(mix(aL, aD, k), 0.0, 1.0) * (1.0 - gone) * grown * step(uFrom, vS));` + END});
  function ribbon(onA, u0, u1, parent){ const n = u1 - u0, pos = new Float32Array((n + 1) * 6), aS = new Float32Array((n + 1) * 2), aU = new Float32Array((n + 1) * 2), idx = [], q = {}, sh = onA ? V() : OFF;
    for(let i = 0; i <= n; i++){ sample(onA, u0 + i, q); for(let k = 0; k < 2; k++){ const sg = k ? 1 : -1, j = i * 2 + k; pos[j * 3] = q.x + q.rx * sg * HALF - sh.x; pos[j * 3 + 1] = q.y + q.ry * sg * HALF - sh.y; pos[j * 3 + 2] = q.z + q.rz * sg * HALF - sh.z; aS[j] = u0 + i; aU[j] = sg; }
      if(i < n){ const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('aS', new T.BufferAttribute(aS, 1)); g.setAttribute('aU', new T.BufferAttribute(aU, 1)); g.setIndex(idx); g.computeBoundingSphere();
    const m = new T.Mesh(g, roadMat); m.renderOrder = 2; m.frustumCulled = false; parent.add(m); return m; }
  ribbon(true, 0, UH + 1, spur);
  ribbon(false, UH - 5, NU, world);
  // three hoops over the turning, so you can see it from the Slingshot
  const hoops = [16, 36, 56].map((u, i) => { const m = new T.Mesh(new T.TorusGeometry(HALF + 1.6, 0.16, 8, 40), new T.MeshBasicMaterial({color: 0xb07bff, toneMapped: false})), q = sample(true, u, {}); off(q, 0, 1.2);
    m.position.set(q.x, q.y, q.z); m.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(V(q.rx, q.ry, q.rz), V(q.ux, q.uy, q.uz), V(-q.fx, -q.fy, -q.fz))); spur.add(m); return m; });

  // the sky of the other side, painted once into a cube: peach low down, periwinkle overhead, a pale band of far-off galaxies, veils of ink, and dark stars
  const sky = new T.WebGLCubeRenderTarget(512, {generateMipmaps: false});
  { const sk = new T.Scene(); sk.add(new T.Mesh(new T.SphereGeometry(50, 48, 24), new T.ShaderMaterial({side: T.BackSide, depthWrite: false,
      vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: NOISE + `
        varying vec3 vD;
        float star(vec3 d, float sc, float th){ vec3 p = d * sc, i = floor(p); float h = hash(i); if(h < th) return 0.0;
          vec3 c = i + 0.5 + (vec3(hash(i + 3.1), hash(i + 7.7), hash(i + 1.9)) - 0.5) * 0.5; return smoothstep(0.42, 0.0, length(p - c)) * (0.4 + 0.6 * (h - th) / (1.0 - th)); }
        void main(){
          vec3 d = normalize(vD);
          vec3 col = mix(vec3(0.86, 0.58, 0.40), vec3(0.34, 0.42, 0.78), smoothstep(-0.35, 0.8, d.y));
          float band = exp(-pow(dot(d, normalize(vec3(-0.3, 0.7, 0.6))), 2.0) * 9.0);
          col = mix(col, vec3(0.95, 0.86, 0.66), band * 0.6);
          float n1 = fbm(d * 2.1 + 4.3), n2 = fbm(d * 3.2 + 9.0), n3 = fbm(d * 1.3 + 2.0);
          col = mix(col, vec3(0.90, 0.92, 0.98), pow(smoothstep(0.4, 0.9, n3), 2.0) * 0.5);
          col = mix(col, vec3(0.42, 0.10, 0.36), smoothstep(0.5, 0.86, n1) * 0.5);
          col = mix(col, vec3(0.05, 0.30, 0.38), smoothstep(0.52, 0.9, n2) * 0.45);
          float st = star(d, 190.0, 0.985 - band * 0.02) + star(d, 95.0, 0.994) * 1.6 + star(d, 320.0, 0.99 - band * 0.04) * 0.6;
          col = mix(col, vec3(0.03, 0.02, 0.12), clamp(st * 1.5, 0.0, 1.0));
          gl_FragColor = vec4(pow(col, vec3(2.2)), 1.0);   // painted in screen colours; the sky is drawn from linear ones
        }`})));
    const cc = new T.CubeCamera(1, 200, sky), sc = R.getScissorTest(), ac = R.autoClear; R.setScissorTest(false); R.autoClear = true; cc.update(R, sk); R.autoClear = ac; R.setScissorTest(sc); }

  // the throat: a tube of stretched light round the road. Black where you come in, the last red light of home, then every colour, then white
  const tubeU = {uT: {value: 0}};
  const tube = (() => { const SEGS = 22, TR = 8.5, pos = [], uv = [], idx = [], q = {}, u0 = UH - 22, u1 = UW + 3, n = u1 - u0;
    for(let i = 0; i <= n; i++){ sample(false, u0 + i, q); off(q, 0, 2.5); const x = clamp((u0 + i - UH) / (UW - UH), 0, 1);
      for(let k = 0; k <= SEGS; k++){ const a = k / SEGS * TAU, c = Math.cos(a) * TR, s = Math.sin(a) * TR; pos.push(q.x + q.rx * c + q.ux * s - OFF.x, q.y + q.ry * c + q.uy * s - OFF.y, q.z + q.rz * c + q.uz * s - OFF.z); uv.push(x, k / SEGS); }
      if(i < n) for(let k = 0; k < SEGS; k++){ const a = i * (SEGS + 1) + k, b = a + SEGS + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); } }
    // closed behind you
    sample(false, u0, q); off(q, 0, 2.5); const c0 = pos.length / 3; pos.push(q.x - OFF.x, q.y - OFF.y, q.z - OFF.z); uv.push(0, 0); for(let k = 0; k < SEGS; k++) idx.push(c0, k, k + 1);
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
    const m = new T.Mesh(g, new T.ShaderMaterial({side: T.DoubleSide, uniforms: tubeU, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform float uT; varying vec2 vUv; float h1(float n){ return fract(sin(n * 127.1) * 43758.5453); }
        void main(){ float x = vUv.x, lane = floor(vUv.y * 66.0), sp = 0.7 + h1(lane) * 1.5, f = fract(x * 11.0 + uT * sp * 0.4 + h1(lane + 7.0));
          float st = smoothstep(0.0, 0.5, f) * (1.0 - smoothstep(0.5, 0.56, f)) * step(0.38, h1(lane + 3.0));
          vec3 spec = 0.5 + 0.5 * cos(6.2831 * (x * 3.0 - uT * 0.15 + vec3(0.0, 0.33, 0.67)));
          vec3 base = mix(vec3(0.9, 0.07, 0.02), spec, smoothstep(0.12, 0.4, x)); base = mix(base, vec3(1.0), smoothstep(0.62, 0.97, x));
          float rib = pow(max(0.0, sin(x * 150.0 - uT * 5.0)), 24.0) * 0.3 * smoothstep(0.2, 0.5, x), lit = smoothstep(0.55, 1.0, x);
          vec3 col = base * (st * 1.9 + rib) * smoothstep(0.03, 0.16, x) + vec3(1.0, 0.98, 0.94) * lit * lit * 1.15;
          gl_FragColor = vec4(col, 1.0);` + END}));
    m.frustumCulled = false; m.visible = false; world.add(m); return m; })();

  // the white hole: a ball of light, a corona of shadow streaming out of it with a thin edge of every colour, a disc pouring outward, and two jets
  const whU = {uT: {value: 0}, uA: {value: 1}};
  const whBall = new T.Mesh(new T.SphereGeometry(WR, 40, 26), new T.ShaderMaterial({uniforms: whU, vertexShader: VS_W,
    fragmentShader: NOISE + `uniform float uT; varying vec3 vP; varying vec3 vN; varying vec3 vW;
      void main(){ float n = fbm(vP * 0.16 + vec3(uT * 0.25, 0.0, -uT * 0.18)), mu = max(dot(normalize(vN), normalize(cameraPosition - vW)), 0.0);
        vec3 col = mix(vec3(1.0), vec3(0.72, 0.88, 1.0), smoothstep(0.35, 0.75, n) * 0.6); col = mix(vec3(1.0, 0.93, 0.7), col, pow(mu, 0.5));
        gl_FragColor = vec4(col * 1.25, 1.0);
        #include <colorspace_fragment>
      }`}));
  world.add(whBall);
  const corona = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial(soft({uniforms: whU, vertexShader: VS_W,
    fragmentShader: NOISE + `uniform float uT, uA; varying vec2 vUv;
      void main(){ vec2 p = vUv - 0.5; float r = length(p) * 10.0, a = atan(p.y, p.x);   // r in white-hole radii
        float rays = fbm(vec3(cos(a) * 3.0, sin(a) * 3.0, r * 1.3 - uT * 0.9)), fine = noise(vec3(a * 16.0, r * 3.0 - uT * 2.2, 1.0));
        float ring = smoothstep(0.96, 1.04, r) * (1.0 - smoothstep(1.04, 1.26, r));
        float dark = (1.0 - smoothstep(1.05, 4.7, r)) * smoothstep(0.9, 1.05, r) * (0.42 + rays * 0.95) * (0.72 + fine * 0.28);
        vec3 ink = mix(vec3(0.03, 0.02, 0.14), vec3(0.22, 0.09, 0.46), smoothstep(1.2, 3.8, r));
        vec3 col = mix(ink, hue(fract(a / 6.2831 + uT * 0.03 + r * 0.5)), ring * 0.9) + vec3(1.0) * (1.0 - smoothstep(0.9, 1.1, r));
        gl_FragColor = vec4(col, clamp(dark + ring, 0.0, 1.0) * uA);` + END})));
  corona.scale.setScalar(WR * 5); corona.renderOrder = 1; world.add(corona);
  const flowMat = new T.ShaderMaterial(soft({uniforms: whU, vertexShader: VS_W,
    fragmentShader: NOISE + `uniform float uT; varying vec3 vP;
      void main(){ float r = length(vP.xy), a = atan(vP.y, vP.x), t = clamp((r - 30.0) / 92.0, 0.0, 1.0);
        float arms = fbm(vec3(cos(a + r * 0.03) * 2.5, sin(a + r * 0.03) * 2.5, r * 0.06 - uT * 0.9));   // it all moves outward
        float k = (1.0 - smoothstep(0.45, 1.0, t)) * smoothstep(0.0, 0.05, t) * (0.2 + arms * 1.05);
        vec3 col = mix(vec3(1.0), mix(vec3(0.30, 0.66, 1.0), vec3(0.30, 0.16, 0.72), smoothstep(0.15, 0.9, t)), smoothstep(0.0, 0.28, t));
        gl_FragColor = vec4(col, clamp(k, 0.0, 0.88));` + END}));
  const flow = new T.Mesh(new T.RingGeometry(WR + 4, 122, 120, 6), flowMat); flow.rotation.x = -Math.PI / 2; flow.position.y = -9; world.add(flow);
  const jetMat = new T.ShaderMaterial(soft({uniforms: whU, vertexShader: VS_W,
    fragmentShader: NOISE + `uniform float uT; varying vec2 vUv;
      void main(){ float fl = fbm(vec3(vUv.x * 10.0, vUv.y * 7.0 - uT * 1.6, 2.0)), a = (1.0 - smoothstep(0.08, 1.0, vUv.y)) * (0.3 + fl * 0.75);
        vec3 col = mix(vec3(1.0), vec3(0.26, 0.2, 0.78), smoothstep(0.0, 0.5, vUv.y + fl * 0.3));
        gl_FragColor = vec4(col, clamp(a, 0.0, 0.9));` + END}));
  for(const sd of [1, -1]){ const j = new T.Mesh(new T.CylinderGeometry(20, 6, 420, 24, 1, true), jetMat); j.position.y = sd * (WR + 204); if(sd < 0) j.rotation.x = Math.PI; world.add(j); }
  // rings of light it throws out, one after another; each rocks the road as it passes
  const pulses = [0, 1, 2].map(() => { const m = new T.Mesh(new T.RingGeometry(0.9, 1, 128, 1), new T.ShaderMaterial(soft({uniforms: {uA: {value: 0}}, vertexShader: VS_W,
    fragmentShader: 'uniform float uA; varying vec3 vP; void main(){ float r = length(vP.xy); vec3 col = mix(vec3(1.0), vec3(0.18, 0.1, 0.5), smoothstep(0.93, 0.955, r)); gl_FragColor = vec4(col, uA);' + END})));
    m.rotation.x = -Math.PI / 2; m.position.y = -3; m.visible = false; world.add(m); return {m, t: -1, r: 0}; });

  // a planet with a hole through it: seas, land, snow on its two rims, cloud, and cities on the side the white hole does not light
  const TC = course(860, V()), TDIR = course(861, V()).sub(course(859, V())).normalize(), TR0 = 150, TR1 = 58;
  const torusU = {uT: {value: 0}, uSun: {value: TC.clone().negate().normalize()}};
  const torus = new T.Group(); torus.position.copy(TC); torus.quaternion.setFromUnitVectors(V(0, 0, 1), TDIR); world.add(torus);
  const torusM = new T.Mesh(new T.TorusGeometry(TR0, TR1, 40, 120), new T.ShaderMaterial({uniforms: torusU, vertexShader: VS_W,
    fragmentShader: NOISE + `uniform float uT; uniform vec3 uSun; varying vec3 vP; varying vec3 vN; varying vec3 vW;
      void main(){ vec3 p = vP * 0.014;
        float cont = fbm(p * 1.6 + 3.0) + 0.5 * fbm(p * 4.3 + 9.0) - 0.25, land = smoothstep(0.5, 0.56, cont), rough = fbm(p * 6.0 + 2.0);
        vec3 sea = mix(vec3(0.015, 0.13, 0.32), vec3(0.02, 0.34, 0.47), rough), grn = mix(vec3(0.10, 0.33, 0.10), vec3(0.52, 0.44, 0.2), rough);
        vec3 col = mix(sea, grn, land);
        col = mix(col, vec3(0.92, 0.95, 1.0), smoothstep(0.74, 0.9, abs(vP.z) / ${TR1.toFixed(1)} + (rough - 0.5) * 0.25) * 0.92);
        float cl = smoothstep(0.5, 0.72, fbm(p * 2.6 + vec3(uT * 0.012, 0.0, uT * 0.008)));
        col = mix(col, vec3(1.0), cl * 0.85);
        vec3 N = normalize(vN), Vw = normalize(cameraPosition - vW); float d = dot(N, normalize(uSun)), day = smoothstep(-0.2, 0.3, d), fres = pow(1.0 - max(dot(N, Vw), 0.0), 3.0);
        float city = step(0.84, hash(floor(vP * 0.8))) * land * (1.0 - cl);
        vec3 lit = mix(col * 0.14 + vec3(1.0, 0.76, 0.38) * city * 1.7, col * (0.4 + 0.85 * max(d, 0.0)), day) + vec3(0.42, 0.68, 1.0) * fres * (0.22 + 0.5 * day);
        gl_FragColor = vec4(lit, 1.0);` + END}));
  torus.add(torusM);

  // a pearl-coloured giant with dark rings, far ahead as you come out
  const PEARL = V(840, 70, 190), PR = 200, pearlU = {uT: {value: 0}, uSun: {value: PEARL.clone().negate().normalize()}};
  const pearl = new T.Mesh(new T.SphereGeometry(PR, 56, 36), new T.ShaderMaterial({uniforms: pearlU, vertexShader: VS_W,
    fragmentShader: NOISE + `uniform float uT; uniform vec3 uSun; varying vec3 vP; varying vec3 vN; varying vec3 vW;
      void main(){ vec3 p = normalize(vP); float w = fbm(p * 3.0 + vec3(0.0, uT * 0.004, 0.0)), b = p.y * 7.0 + w * 2.2;
        vec3 col = mix(mix(vec3(0.98, 0.9, 0.78), vec3(0.86, 0.52, 0.6), 0.5 + 0.5 * sin(b * 2.0)), vec3(0.34, 0.6, 0.72), (0.5 + 0.5 * sin(b * 0.7 + 1.3)) * 0.55);
        col = mix(col, vec3(1.0), smoothstep(0.7, 0.8, fbm(p * 5.0 + 4.0)) * 0.5);
        vec3 N = normalize(vN); float d = dot(N, normalize(uSun)), day = smoothstep(-0.25, 0.45, d), fres = pow(1.0 - max(dot(N, normalize(cameraPosition - vW)), 0.0), 2.5);
        gl_FragColor = vec4(mix(vec3(0.14, 0.1, 0.32) * (0.6 + col * 0.6), col * (0.55 + 0.6 * max(d, 0.0)), day) + vec3(1.0, 0.9, 0.95) * fres * 0.3, 1.0);` + END}));
  pearl.position.copy(PEARL); pearl.rotation.z = 0.3; world.add(pearl);
  const pearlRing = new T.Mesh(new T.RingGeometry(PR * 1.35, PR * 2.25, 120, 4), new T.ShaderMaterial(soft({vertexShader: VS_W,
    fragmentShader: NOISE + `varying vec3 vP; void main(){ float r = length(vP.xy) / ${PR.toFixed(1)}, b = noise(vec3(r * 46.0, 0.0, 0.0)), g = smoothstep(1.35, 1.42, r) * (1.0 - smoothstep(2.1, 2.25, r)) * (0.12 + 0.88 * smoothstep(0.015, 0.06, abs(r - 1.82)));
      gl_FragColor = vec4(mix(vec3(0.16, 0.1, 0.36), vec3(0.5, 0.28, 0.6), b), g * (0.35 + b * 0.5));` + END})));
  pearlRing.position.copy(PEARL); pearlRing.rotation.set(-Math.PI / 2 + 0.42, 0.25, 0); world.add(pearlRing);

  // dark stars close by, each with a pale halo, and veils of ink further off; soft round dots that keep their size in metres
  const puffMat = new T.ShaderMaterial({transparent: true, depthWrite: false, uniforms: {uScale: {value: 600}},
    vertexShader: 'attribute float aSize; attribute vec4 aCol; varying vec4 vC; uniform float uScale; void main(){ vC = aCol; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = min(aSize * uScale / max(1.0, -mv.z), 420.0); }',
    fragmentShader: `varying vec4 vC; void main(){ float d = length(gl_PointCoord - 0.5) * 2.0, a = 1.0 - smoothstep(0.0, 1.0, d); a *= a * vC.a; if(a < 0.004) discard; gl_FragColor = vec4(vC.rgb, a);
      #include <colorspace_fragment>
    }`});
  function puffs(list){ const n = list.length, p = new Float32Array(n * 3), sz = new Float32Array(n), cl = new Float32Array(n * 4); list.forEach((q, i) => { p.set([q[0], q[1], q[2]], i * 3); sz[i] = q[3]; cl.set([q[4], q[5], q[6], q[7]], i * 4); });
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('aSize', new T.BufferAttribute(sz, 1)); g.setAttribute('aCol', new T.BufferAttribute(cl, 4)); const m = new T.Points(g, puffMat); m.frustumCulled = false; world.add(m); return m; }
  { const P = V(), Up = V(), clear = (x, y, z, min) => { if(Math.hypot(x, y, z) < 150 || Math.hypot(x - TC.x, y - TC.y, z - TC.z) < TR0 + TR1 + 30) return false; if(x < MX + 10 && x > MX - LT - 40 && Math.hypot(y, z) < min + 20) return false;   /* not in the throat's way */ for(let i = 0; i < nC; i += 40) if(Math.hypot(x - cx[i], y - yC(i * CS), z - cz[i]) < min) return false; return true; };
    const stars = [], halos = [], veils = [];
    for(let n = 0; n < 400 && stars.length < 44; n++){ course(rr(0, LC + 80), P, Up); const a = rr(0, TAU), d = rr(45, 260), x = P.x + Math.cos(a) * d, y = P.y + rr(-70, 110), z = P.z + Math.sin(a) * d; if(!clear(x, y, z, 38)) continue; const sc = rr(1.4, 6) * (rnd() < 0.12 ? 2.2 : 1); stars.push([x, y, z, sc]); halos.push([x, y, z, sc * 7, 1, 0.97, 0.9, 0.85]); }
    for(let n = 0; n < 400 && veils.length < 60; n++){ course(rr(0, LC + 80), P, Up); const a = rr(0, TAU), d = rr(220, 800), x = P.x + Math.cos(a) * d, y = P.y + rr(-240, 300), z = P.z + Math.sin(a) * d; if(!clear(x, y, z, 160)) continue; const c = [[0.36, 0.09, 0.36], [0.05, 0.28, 0.4], [0.16, 0.1, 0.44], [0.95, 0.9, 0.82]][Math.floor(rnd() * 4)]; veils.push([x, y, z, rr(90, 240), c[0], c[1], c[2], rr(0.07, 0.2)]); }
    puffs(veils); puffs(halos);
    const im = new T.InstancedMesh(new T.IcosahedronGeometry(1, 2), new T.MeshBasicMaterial({color: 0x0a0726}), stars.length), ob = new T.Object3D(); stars.forEach((s, i) => { ob.position.set(s[0], s[1], s[2]); ob.scale.setScalar(s[3]); ob.updateMatrix(); im.setMatrixAt(i, ob.matrix); }); im.frustumCulled = false; world.add(im); }
  // two kinds of drifting speck, drawn dark and light (a glow that adds to the picture would not show on a bright sky)
  const ink = particles(T, scene, {n: 700, color: 0x2a1c78, soft: 0.7}), milk = particles(T, scene, {n: 700, color: 0xffffff, soft: 0.8});
  ink.mat.fog = milk.mat.fog = false;

  // the un-crash: scattered rocks that fall together into a moon as you ride up to it
  const rockGeo = (() => { const g = new T.IcosahedronGeometry(1, 1), p = g.attributes.position, v = V(); for(let i = 0; i < p.count; i++){ v.fromBufferAttribute(p, i); const n = Math.sin(v.x * 3.1 + 1) * Math.sin(v.y * 2.7 + 2) * Math.sin(v.z * 3.3 + 0.5); v.multiplyScalar(1 + n * 0.32); p.setXYZ(i, v.x, v.y * 0.84, v.z); } g.computeVertexNormals(); return g; })();
  const moonGeo = (() => { const g = new T.IcosahedronGeometry(1, 4), p = g.attributes.position, v = V(); for(let i = 0; i < p.count; i++){ v.fromBufferAttribute(p, i); let h = Math.sin(v.x * 5.1 + 1) * Math.sin(v.y * 4.3 + 2) * Math.sin(v.z * 4.7) * 0.05;
      for(const [cx0, cy0, cz0, cr] of [[0.6, 0.5, 0.62, 0.34], [-0.7, 0.2, 0.68, 0.28], [0.1, -0.8, 0.59, 0.3], [-0.3, 0.9, -0.3, 0.26], [0.9, -0.2, -0.38, 0.24]]){ const dd = Math.hypot(v.x - cx0, v.y - cy0, v.z - cz0) / cr; if(dd < 1.25) h += (dd < 1 ? -0.07 * (1 - dd * dd) : 0.035 * (1.25 - dd) / 0.25); }
      v.multiplyScalar(1 + h); p.setXYZ(i, v.x, v.y, v.z); } g.computeVertexNormals(); return g; })();
  const MOON_AT = (() => { const P = V(), Up = V(), a = course(168, P, Up).clone(), b = course(169, V()).sub(a).normalize(); return a.add(V(b.z, 0, -b.x).multiplyScalar(-36)).add(V(0, 13, 0)); })();   // on the outside of the bend
  const moonG = new T.Group(); moonG.position.copy(MOON_AT); world.add(moonG);
  const moonMat = new T.MeshStandardMaterial({color: 0x9c94c4, roughness: 0.95, flatShading: true, emissive: 0x1a1630});
  const moon = new T.Mesh(moonGeo, moonMat); moon.scale.setScalar(9); moon.visible = false; moonG.add(moon);
  const bits = []; for(let k = 0; k < 16; k++){ const m = new T.Mesh(rockGeo, moonMat), d = V(rr(-1, 1), rr(-0.7, 0.9), rr(-1, 1)).normalize(); m.userData = {far: d.clone().multiplyScalar(rr(26, 64)), near: d.clone().multiplyScalar(rr(2, 6)), sc: rr(1.2, 3.6), ax: V(rr(-1, 1), rr(-1, 1), rr(-1, 1)).normalize(), w: rr(0.4, 1.6)}; m.position.copy(m.userData.far); m.scale.setScalar(m.userData.sc); moonG.add(m); bits.push(m); }
  const moonRing = pulses[0].m.clone(); moonRing.material = pulses[0].m.material.clone(); moonRing.material.uniforms = {uA: {value: 0}}; moonRing.visible = false; moonRing.position.set(0, 0, 0); moonG.add(moonRing);
  let unT = -1;   // seconds into the un-crash (-1: not yet, 99: done)

  // the rift: a round window of night in the bright sky, with your own stars in it; and your mirror twin riding out of it to meet you
  const END_Q = sample(false, UE, {}), riftU = {uT: {value: 0}};
  const rift = new T.Group(); { const q = off(sample(false, UE, {}), 0, 2.6); rift.position.set(q.x - OFF.x, q.y - OFF.y, q.z - OFF.z); rift.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(V(q.rx, q.ry, q.rz), V(q.ux, q.uy, q.uz), V(-q.fx, -q.fy, -q.fz))); world.add(rift); }
  const riftDisc = new T.Mesh(new T.CircleGeometry(11, 56), new T.ShaderMaterial(soft({uniforms: riftU, vertexShader: VS_W,
    fragmentShader: NOISE + `uniform float uT; varying vec2 vUv;
      void main(){ vec2 p = (vUv - 0.5) * 2.0; float r = length(p), a = atan(p.y, p.x); vec2 g = p * 26.0 + vec2(uT * 0.3, 0.0), gi = floor(g); float h = hash(vec3(gi, 3.0));
        float st = step(0.82, h) * smoothstep(0.34, 0.0, length(fract(g) - 0.5 - (vec2(hash(vec3(gi, 7.0)), hash(vec3(gi, 9.0))) - 0.5) * 0.5));
        vec3 col = vec3(0.02, 0.015, 0.07) + vec3(0.5, 0.08, 0.4) * fbm(vec3(p * 1.6, uT * 0.05)) * 0.35 + vec3(0.95, 0.93, 1.0) * st * 1.6;
        float edge = smoothstep(0.8, 0.97, r); col = mix(col, hue(fract(a / 6.2831 - uT * 0.12)) * 1.4, edge);
        gl_FragColor = vec4(col, (1.0 - smoothstep(0.97, 1.0, r)));` + END})));
  rift.add(riftDisc); rift.visible = false;
  let twin = null; const tSrc = [], tDst = [];
  function makeTwin(){ if(twin || !kit.bike) return twin; let skinned = false; kit.bike.traverse(m => { if(m.isSkinnedMesh) skinned = true; }); if(skinned) return null;
    twin = kit.bike.clone(true); const mat = new T.MeshBasicMaterial({color: 0xf4f0ff, transparent: true, opacity: 0.9, side: T.DoubleSide});
    twin.traverse(m => { if(m.isMesh) m.material = mat; if(m.isSprite) m.visible = false; }); kit.bike.traverse(m => tSrc.push(m)); twin.traverse(m => tDst.push(m)); twin.visible = false; twin.renderOrder = 3; scene.add(twin); return twin; }

  // a white-out over the whole picture (the page's own flash is the red one of a near miss)
  const flashU = {uA: {value: 0}};
  const flashM = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({transparent: true, depthTest: false, depthWrite: false, uniforms: flashU,
    vertexShader: 'void main(){ gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: 'uniform float uA; void main(){ gl_FragColor = vec4(1.0, 1.0, 1.0, uA); }'}));
  flashM.frustumCulled = false; flashM.renderOrder = 999; flashM.visible = false; scene.add(flashM);
  const flashW = k => { flashU.uA.value = Math.max(flashU.uA.value, k); };

  /* ---------- sounds ---------- */
  sfx.add('os-open', (p, tone) => { tone({f: 55, f2: 41, type: 'sawtooth', lp: 300, dur: 3.2, vol: 0.16 * p.vol, a: 0.8}); tone({f: 880, f2: 660, dur: 2.4, vol: 0.035 * p.vol, a: 0.6, vib: 6, vibAmt: 0.02}); tone({f: 1320, f2: 990, at: 0.3, dur: 2.2, vol: 0.025 * p.vol, a: 0.6}); });
  sfx.add('os-fall', (p, tone, hiss) => { tone({f: 240, f2: 26, type: 'sawtooth', lp: 520, dur: 5.5, vol: 0.2 * p.vol, a: 0.3}); hiss({type: 'lowpass', f: 2400, f2: 70, dur: 5, vol: 0.3 * p.vol, a: 0.2}); tone({f: 48, f2: 30, dur: 4, vol: 0.2 * p.vol, a: 1.5}); });
  sfx.add('os-throat', (p, tone, hiss) => { for(let k = 0; k < 4; k++) tone({f: 196 * Math.pow(1.5, k), f2: 392 * Math.pow(1.5, k), at: k * 1.7, dur: 7, vol: 0.05 * p.vol, a: 2.5, vib: 4, vibAmt: 0.01}); hiss({f: 400, f2: 5200, q: 0.8, at: 3, dur: 9, vol: 0.12 * p.vol, a: 7}); });
  sfx.add('os-burst', (p, tone, hiss) => { hiss({type: 'highpass', f: 900, f2: 5000, dur: 2.2, vol: 0.34 * p.vol, a: 0.02}); [523, 784, 1047, 1568].forEach((f, i) => tone({f, dur: 3.4, vol: 0.085 * p.vol, at: i * 0.05, a: 0.03, type: 'triangle'})); tone({f: 110, f2: 55, dur: 1.4, vol: 0.2 * p.vol}); });
  sfx.add('os-unboom', (p, tone, hiss) => { hiss({type: 'lowpass', f: 90, f2: 1500, dur: 1.5, vol: 0.4 * p.vol, a: 1.42, pan: p.pan}); tone({f: 34, f2: 120, dur: 1.5, vol: 0.26 * p.vol, a: 1.4, pan: p.pan}); tone({f: 1175, at: 1.5, dur: 0.9, vol: 0.09 * p.vol, a: 0.005, pan: p.pan}); });
  sfx.add('os-pulse', (p, tone, hiss) => { tone({f: 62, f2: 118, dur: 0.9, vol: 0.2 * p.vol, a: 0.25}); hiss({f: 500, f2: 2400, q: 0.9, dur: 0.9, vol: 0.12 * p.vol, a: 0.4}); });
  sfx.add('os-home', (p, tone, hiss) => { [1568, 1047, 784, 523].forEach((f, i) => tone({f, dur: 1.6, vol: 0.07 * p.vol, at: i * 0.09, type: 'triangle'})); hiss({f: 3000, f2: 300, q: 0.9, dur: 1.2, vol: 0.2 * p.vol, a: 0.05}); });

  /* ---------- which universe is on show ---------- */
  const hemi0 = {sky: lights.hemi.color.clone(), ground: lights.hemi.groundColor.clone(), k: lights.hemi.intensity};
  function setSpace(far){ isFar = far; world.visible = far; scene.background = far ? sky.texture : homeSky;
    if(far){ lights.hemi.color.set(0xffffff); lights.hemi.groundColor.set(0xcdbcf0); lights.hemi.intensity = 1.7; } else { lights.hemi.color.copy(hemi0.sky); lights.hemi.groundColor.copy(hemi0.ground); lights.hemi.intensity = hemi0.k; } }
  function reset(){ flashU.uA.value = 0; phase = 0; uNow = uWas = 0; offered = false; show = 0; said = {}; unT = -1; api.stretch = api.fov = 0; api.tube = false; if(isFar) setSpace(false); bh.glow.material.opacity = 0.3;
    if(twin) twin.visible = false; rift.visible = false; tube.visible = false; pulses.forEach(p => { p.t = -1; p.m.visible = false; }); moon.visible = false; moonRing.visible = false; bits.forEach(m => { m.visible = true; m.position.copy(m.userData.far); }); ink.clear(); milk.clear(); }
  const rule = n => ALWAYS || n === 3;   // the third time round, and only then
  // a lap has turned over: if you are in the throat, the next lap starts on the other side
  api.turn = () => { if(phase === 1) phase = 2; };
  api.plan = n => { if(phase === 2){ api.open = api.active = false; return; } if(phase === 1) reset(); api.open = rule(n); api.active = api.open; offered = false; show = 0; };
  api.clear = reset;
  api.leave = reset;
  // tests: stand anywhere. force(1) the lap you dive, force(2) the lap after
  api.force = p => { reset(); phase = p; api.open = api.active = p === 1; if(p) roadU.uShow.value = show = 9999; };
  api.info = () => ({G: +G.toFixed(2), wayIn: Math.round(LA), throat: Math.round(LT), course: Math.round(LC), turns: +(Math.abs(sp[(nSp - 1) * 3 + 1]) / TAU).toFixed(2), phase, u: Math.round(uNow), far: isFar});

  const once = (k, fn) => { if(!said[k]){ said[k] = 1; fn(); } };
  // called as soon as the lap knows where you are, before anything is placed: the fork, the horizon, the rift
  api.move = s => { api.cut = false;
    if(phase === 0 && api.open && s >= OFFER && s < START && !offered){ offered = true; sfx.play('os-open'); o.say('holeOpen', 2.2);
      kit.banner('The black hole is open', api.active ? 'Fork right: ride in · left on the remote for the Warp Gate' : 'Right on the remote to ride in', 'gold'); }
    if(phase === 0 && api.open && api.active && s >= START && s < L - 1){ phase = 1; said = {}; unT = -1; roadU.uShow.value = show = 9999; kit.banner('Event Horizon', 'Sprint: dive in', 'scary'); o.say('holeIn', 1.2); }
    if(phase === 2 && s >= REJOIN && s < START){ reset(); api.cut = true; api.open = api.active = false; flashW(0.9); sfx.play('os-home'); kit.banner('Home universe', 'Dark sky, bright stars · Aurora Climb', 'gold'); o.say('homeAgain', 2.2); return; }
    if(!phase){ uNow = uWas = 0; return; }
    uWas = uNow; uNow = uOf(s);
    if(uWas < UH && uNow >= UH && uWas > UH - 60) api.cut = true;   // through the horizon (the camera is carried across, not cut)
    const far = uNow >= UH; if(far !== isFar) setSpace(far);
  };
  // your speed on the way through: the hole pulls harder and harder, the throat carries you, and you coast out of the mouth
  api.speed = (v, s) => { if(phase === 1){ const u = s - START; return u >= UH - 12 ? FALL : Math.max(v, FALL * smooth(70, UH - 12, u)); } if(phase === 2 && s < 46) return Math.max(v, FALL * (1 - smooth(0, 46, s))); return v; };
  // what the page says about where you are
  api.label = (c, s) => { const sec = c && c.sec; if(!sec) return;
    if(phase === 0){ if(api.open && api.active && s >= 2605 && s < START){ sec.say = 'Sprint: into the black hole'; c.next = 'Event Horizon'; } return; }
    if(phase === 1){ const u = s - START, inT = u >= UH; sec.name = inT ? 'The Throat' : 'Event Horizon'; sec.say = u < 150 ? 'Sprint: dive in' : inT ? 'Nothing to do but fall' : 'It has you now: let go'; sec.left = (inT ? L : CUT) - s; c.next = inT ? 'The Other Side' : 'The Throat'; if(u > 150) c.seg = null; return; }
    if(sec.i === 0){ sec.name = 'White Fountain'; sec.say = 'Easy: look around. It all runs backwards'; c.next = 'The Outflow'; }
    else if(sec.i === 1){ sec.name = 'The Outflow'; sec.say = 'Push: past the white hole'; c.next = 'Torus World'; }
    else if(sec.i === 2){ sec.name = 'Torus World'; sec.say = 'Steady: through the hole'; }
  };
  // carry a point (or a direction) of the camera across the horizon: where it stood by the bike a moment ago, it stands by the bike now
  const CA = {}, CB = {};
  api.carry = (list) => { sample(true, uWas, CA); sample(false, uNow, CB);
    for(const [v, dir] of list){ const x = v.x - (dir ? 0 : CA.x), y = v.y - (dir ? 0 : CA.y), z = v.z - (dir ? 0 : CA.z), r = x * CA.rx + y * CA.ry + z * CA.rz, u = x * CA.ux + y * CA.uy + z * CA.uz, f = x * CA.fx + y * CA.fy + z * CA.fz;
      v.set((dir ? 0 : CB.x) + CB.rx * r + CB.ux * u + CB.fx * f, (dir ? 0 : CB.y) + CB.ry * r + CB.uy * u + CB.fy * f, (dir ? 0 : CB.z) + CB.rz * r + CB.uz * u + CB.fz * f); } };
  // build the other side's looks before they are needed, so the first sight of them does not stall
  api.warm = cam => { try{ const w = world.visible, s = spur.visible, t = tube.visible; world.visible = spur.visible = tube.visible = true; R.compile(world, cam, scene); R.compile(spur, cam, scene); world.visible = w; spur.visible = s; tube.visible = t; }catch(e){} };

  /* ---------- every frame ---------- */
  const A = V(), B = V(), C = V(), QA = {}, QB = {};
  let pulseAt = 0, riseAt = 0;
  // dt: the frame; pdt: 0 while paused; q: the frame you are at (the middle of the two of you in Prism Duo); bikeOn: the cyclist is on the road
  api.update = (dt, pdt, t, cam, v, s, q, bikeOn) => {
    const u = uNow, far = isFar, c = u - UW;   // c: metres since the white hole's mouth
    flashU.uA.value = Math.max(0, flashU.uA.value - dt * 0.9); flashM.visible = flashU.uA.value > 0.004;
    spur.visible = (api.open || phase === 1) && !far;
    if(spur.visible){ if(phase === 0) show = offered ? Math.min(UH + 30, show + dt * 85) : 0; roadU.uShow.value = phase ? 9999 : show; hoops.forEach((h, i) => { h.visible = show > 60; h.material.color.setHSL(0.76 - i * 0.03, 1, 0.55 + 0.2 * Math.sin(t * 4 - i * 1.2)); h.scale.setScalar(1 + 0.05 * Math.sin(t * 4 - i * 1.2)); }); }
    roadU.uT.value = t; roadU.uSpeed.value = v; roadU.uFrom.value = phase === 2 ? UW - 2 : -999; roadU.uRider.value = phase ? u : -999; roadU.uPulseT.value = homeU.uPulseT.value; roadU.uPulseS.value = phase ? uOf(homeU.uPulseS.value) : -999;
    // the fall: you stretch, the picture stretches, and the glow of the hole falls away behind the dark
    api.stretch = phase === 1 ? smooth(UH - 120, UH - 6, u) * (1 - smooth(UW - 110, UW - 20, u)) : 0;
    api.fov = phase === 1 ? 24 * smooth(UH - 150, UH - 4, u) : phase === 2 ? 24 * (1 - smooth(0, 60, c)) : 0;
    api.tube = phase > 0 && u > UH - 30 && u < UW + 8;
    if(phase === 1 && !far){ const d = Math.hypot(q.x - BH.x, q.y - BH.y, q.z - BH.z); bh.glow.material.opacity = 0.3 * smooth(30, 110, d);
      if(u > 150) once('stretch', () => { kit.banner('Everything is stretching', 'You too', 'cute'); o.say('stretch', 0.6); });
      if(u > UH - 26) once('fall', () => { sfx.play('os-fall'); kit.banner('Over the edge', 'No way back now', 'scary'); }); }
    else if(!phase) bh.glow.material.opacity = 0.3;
    if(!far) return;

    // ---- the other universe ----
    const scale = R.domElement.height / (2 * Math.tan(cam.fov * Math.PI / 360)); puffMat.uniforms.uScale.value = ink.mat.uniforms.uScale.value = milk.mat.uniforms.uScale.value = scale;
    whU.uT.value = tubeU.uT.value = torusU.uT.value = pearlU.uT.value = riftU.uT.value = t; corona.quaternion.copy(cam.quaternion); torusM.rotation.z = t * 0.02;
    tube.visible = u < UW + 16; torus.visible = phase === 2;   // the throat runs through where the Torus World stands, so that is not there until you are out
    // the light of this universe is the white hole
    A.set(OFF.x - q.x, OFF.y - q.y, OFF.z - q.z).normalize(); lights.sun.position.set(q.x + A.x * 60, q.y + A.y * 60 + 25, q.z + A.z * 60); lights.sun.target.position.set(q.x, q.y, q.z);
    if(phase === 1){ once('throat', () => { sfx.play('os-throat'); o.later(1.4, () => kit.banner('The Throat', 'Every colour you have ever ridden', 'gold')); }); ink.step(pdt); milk.step(pdt); return; }
    // out of the mouth
    once('out', () => { flashW(0.85); sfx.play('os-burst'); o.shake(0.5); const now = o.now(); o.take({from: now + 0.5, to: now + 6.8, kind: 'white'}); o.spot(whBall, WR, 60);
      o.later(3, () => kit.banner('The Other Side', 'Out through a white hole: nothing ever falls into one', 'gold')); o.say('other', 5.2); makeTwin();
      for(let k = 0; k < 160; k++){ B.set(rr(0.4, 1), rr(-0.5, 0.5), rr(-0.6, 0.6)).normalize().multiplyScalar(rr(12, 46)); (k % 2 ? ink : milk).add(OFF.x + MX, OFF.y + rr(-3, 6), OFF.z + rr(-4, 4), B.x, B.y, B.z, rr(2, 5), rr(0.4, 1), rr(1.5, 3.5), 0.8); } });
    // it pours out: specks of light and dark, flung from the ball across the road
    const dHole = Math.hypot(q.x - OFF.x, q.z - OFF.z);
    if(dHole < 560) for(let k = per(dHole < 260 ? 90 : 40, pdt); k > 0; k--){ B.set(Math.random() * 2 - 1, (Math.random() * 2 - 1) * 0.3, Math.random() * 2 - 1).normalize(); const sp2 = 24 + Math.random() * 30;
      (k % 2 ? ink : milk).add(OFF.x + B.x * (WR + 2), OFF.y + B.y * (WR + 2), OFF.z + B.z * (WR + 2), B.x * sp2, B.y * sp2, B.z * sp2, 5 + Math.random() * 4, 0.5, 1.6 + Math.random() * 1.4, 0.7); }
    // and it beats: a ring of light every few seconds, which rocks you as it goes by
    if(pdt > 0 && c > 30 && c < 760 && t > pulseAt){ pulseAt = t + 5.2; const p = pulses.find(x => x.t < 0); if(p){ p.t = 0; p.r = WR; p.m.visible = true; } }
    pulses.forEach(p => { if(p.t < 0) return; p.t += pdt; const was = p.r; p.r = WR + p.t * 62; p.m.scale.setScalar(p.r); p.m.material.uniforms.uA.value = 0.8 * smooth(0, 0.3, p.t) * (1 - smooth(3.2, 6.2, p.t));
      if(was < dHole && p.r >= dHole && p.t < 6){ sfx.play('os-pulse'); o.shake(0.28); for(let k = 0; k < 40; k++){ const w = sample(false, u + rr(-6, 14), QA); off(w, rr(-7, 7), rr(0, 4)); milk.add(w.x, w.y, w.z, -A.x * rr(8, 18), rr(0, 3), -A.z * rr(8, 18), rr(0.8, 1.6), 0.25, 0.9, 0.8); } }
      if(p.t > 6.4){ p.t = -1; p.m.visible = false; } });
    if(c > 222) once('push', () => { kit.banner('The Outflow', 'It pushes everything away: push back', 'scary'); o.say('fountain', 7); });
    // stars that fall up: a streak rising from below, back into the sky
    if(pdt > 0 && t > riseAt && c < 1000){ riseAt = t + 2.6 + Math.random() * 3; const w = sample(false, u + 60 + Math.random() * 150, QA); off(w, (Math.random() < 0.5 ? -1 : 1) * (30 + Math.random() * 120), -50 - Math.random() * 40);
      for(let k = 0; k < 26; k++){ const f = k / 26; milk.add(w.x + f * 20, w.y + f * 110, w.z + f * 8, 0, 0, 0, 0.5 + (1 - f) * 0.9, 1.6 - f, 0.2, 0.9); } }
    // the un-crash
    if(unT < 0 && c > 92 && c < 300){ unT = 0; o.later(3.5, () => sfx.play('os-unboom')); o.spot(moonG, 10, 20); }
    if(unT >= 0 && unT < 99){ unT += pdt; const k = smooth(0.6, 5, unT), kk = k * k;
      bits.forEach(m => { const d = m.userData; m.position.lerpVectors(d.far, d.near, kk); m.rotateOnAxis(d.ax, dt * d.w * (1 + kk * 4)); m.scale.setScalar(d.sc * (1 - 0.5 * smooth(4, 5, unT))); });
      for(let n = per(70 * k, pdt); n > 0; n--){ B.set(Math.random() * 2 - 1, Math.random() * 2 - 1, Math.random() * 2 - 1).normalize(); const r = 18 + Math.random() * 24; ink.add(OFF.x + MOON_AT.x + B.x * r, OFF.y + MOON_AT.y + B.y * r, OFF.z + MOON_AT.z + B.z * r, -B.x * r * 0.9, -B.y * r * 0.9, -B.z * r * 0.9, 1, 1.2, 0.3, 0.7); }
      if(unT >= 5){ unT = 99; bits.forEach(m => { m.visible = false; }); moon.visible = true; moonRing.visible = true; moonRing.userData.t = 0; flashW(0.25); o.shake(0.35); kit.banner('Un-crash!', 'Here, things fall together', 'cute'); o.say('rewind', 0.8); } }
    if(moon.visible){ moon.rotation.y += dt * 0.12; if(moonRing.visible){ const rt = moonRing.userData.t += pdt; moonRing.scale.setScalar(9 + rt * 30); moonRing.material.uniforms.uA.value = 0.9 * (1 - smooth(0.2, 2.2, rt)); moonRing.quaternion.copy(cam.quaternion); if(rt > 2.3) moonRing.visible = false; } }
    // the Torus World
    if(c > 640) once('torus', () => { kit.banner('Torus World', 'A planet with a hole through it: ride through', 'cute'); o.spot(torus, 150, 40); });
    if(c > 812) once('torusIn', () => o.say('torus', 0.4));
    // the rift home, and your twin riding out of it to meet you
    rift.visible = c > 700; riftDisc.rotation.z = t * 0.1;
    const left = UE - u;
    if(left < 105){ once('twin', () => { kit.banner('Is that… you?', 'Your mirror twin, coming the other way', 'cute'); o.say('twin', 1.4); });
      if(twin && bikeOn){ twin.visible = true; for(let i = 1; i < tDst.length && i < tSrc.length; i++){ tDst[i].position.copy(tSrc[i].position); tDst[i].quaternion.copy(tSrc[i].quaternion); tDst[i].scale.copy(tSrc[i].scale); }
        const b = kit.bike, off2 = (s - REJOIN) * 2;   // as far beyond the window as the bike is short of it
        twin.position.set(b.position.x - END_Q.fx * off2, b.position.y - END_Q.fy * off2, b.position.z - END_Q.fz * off2); twin.quaternion.copy(b.quaternion); twin.scale.set(1, 1, -1); } }
    else if(twin) twin.visible = false;
    ink.step(pdt); milk.step(pdt);
  };
  return api;
}
