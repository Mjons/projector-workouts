/* Ember River: one rower, a lava river round a volcano, dinosaurs, and a geyser that throws you back up to the start.
   The lap: a crater lake high up, a gorge where water meets lava, a ford of longnecks, lava rapids and a fall, a lava tube,
   a T-rex on a black-sand coast, a basin of geysers, and the flight back to the lake. The volcano builds over four laps:
   quiet, rumbling, eruption, aftermath. Built from the cardio page's own pieces (the kit) and the shared circuit code. */
import {EFFORT, clamp, lerp, smooth, monotone, linear, makeTrack, trackField, particles, makeLaps, miniMap, chaseCam, fmt, director} from './circuit.js';

export default function emberRiver(kit){
  const {T, R, S, CARDIO, sculpt, ball, tube, barrel, spike, dot, coat, shade, tint, eyePair, hide, membrane, glowM, quad, sfx} = kit;
  const TAU = Math.PI * 2, $ = id => document.getElementById(id);
  const rnd = (() => { let s = 23; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
  const rr = (a, b) => a + rnd() * (b - a), pick = a => a[Math.floor(rnd() * a.length)];
  const log = m => CARDIO.log('Ember River: ' + m);

  /* ---------- the lap ---------- */
  const PTS = [[-50, -200], [50, -196], [148, -160], [205, -84], [176, -8], [232, 62], [176, 140], [84, 176], [-22, 196], [-112, 150], [-132, 62], [-214, 22], [-262, -64], [-208, -140], [-132, -150]];
  const SECTORS = [
    {name: 'Caldera Lake', from: 0, effort: 'Easy', color: '#5fd0c8'},
    {name: 'Steam Gorge', from: 140, effort: 'Steady', color: '#d9e2e6'},
    {name: 'Longneck Ford', from: 276, effort: 'Steady', color: '#7fd35a'},
    {name: 'Firefall', from: 503, effort: 'Push', color: '#ff7a2e', say: 'Push: keep her straight'},
    {name: 'The Tube', from: 690, effort: 'Steady', color: '#9a5cff'},
    {name: 'Rex Run', from: 874, effort: 'Sprint', color: '#ff3b3b'},
    {name: 'Geyser Basin', from: 1036, effort: 'Easy', color: '#ffd24d', say: 'Every stroke pumps the geyser'},
    {name: 'The Lift', from: 1142, effort: '', color: '#ffffff', dash: true, say: 'Hold on!'}
  ];
  const LAP = 1220, LIFT0 = 1142, VENT = 1142;
  const HEIGHT = monotone([[0, 40], [128, 40], [150, 39.2], [276, 33], [503, 27], [672, 22.6], [686, 13], [700, 12.4], [874, 8], [1036, 3], [1140, 2.6], [1150, 7], [1166, 36], [1186, 58], [1204, 52], [1220, 40]]);
  const HALF = linear([[0, 7], [118, 7], [150, 4.3], [262, 4.5], [300, 9], [480, 9], [520, 5.6], [684, 5.4], [700, 5.8], [874, 5.4], [905, 8], [1030, 8.5], [1062, 15], [1126, 15], [1142, 9], [1220, 7]]);
  const LAVA = linear([[0, 0], [206, 0], [228, 1], [1040, 1], [1072, 0], [1220, 0]]);    // 1: lava, 0: water
  const CRUST = linear([[0, 0], [276, 0.25], [300, 0.8], [470, 0.8], [503, 0.3], [690, 0.25], [874, 0.4], [1036, 0.35], [1220, 0.35]]);
  const track = makeTrack(T, {pts: PTS, lap: LAP, height: HEIGHT, half: HALF});
  const {L, N, X, Y, Z, TX, TZ, HW} = track, K = track.k;
  const VX = 30 * K, VZ = 30 * K;                                         // the volcano
  const LK = {x: -5 * K, z: -206 * K, rx: 120 * K, rz: 48 * K};           // the crater lake
  const lakeQ = (x, z) => Math.hypot((x - LK.x) / LK.rx, (z - LK.z) / LK.rz);
  const P0 = {}, P1 = {}, P2 = {};   // scratch points on the track

  /* ---------- the scene, sky and light ---------- */
  const scene = new T.Scene();
  scene.fog = new T.Fog(0xd9c4a8, 140, 1100);
  const skyU = {top: {value: new T.Color()}, hor: {value: new T.Color()}, sunDir: {value: new T.Vector3(0, 1, 0)}, sunCol: {value: new T.Color()}, stars: {value: 0}, haze: {value: 0}, time: {value: 0}, glow: {value: new T.Color(0)}, vdir: {value: new T.Vector3(VX, 0, VZ)}};
  const sky = new T.Mesh(new T.SphereGeometry(2000, 32, 16), new T.ShaderMaterial({
    side: T.BackSide, depthWrite: false, fog: false, uniforms: skyU,
    vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      uniform vec3 top, hor, sunDir, sunCol, glow, vdir; uniform float stars, haze, time; varying vec3 vD;
      float hash(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      void main(){
        vec3 d = normalize(vD); float h = d.y;
        vec3 col = mix(hor, top, smoothstep(-0.02, 0.5 + haze * 0.3, h));
        col = mix(col, hor * 0.5, 1.0 - smoothstep(-0.25, 0.0, h));
        float sd = max(dot(d, normalize(sunDir)), 0.0);
        col += sunCol * (pow(sd, 6.0) * 0.25 + pow(sd, 80.0) * 0.5) * (1.0 - haze * 0.6);
        col = mix(col, sunCol * 3.0, smoothstep(0.9988, 0.9994, sd) * (1.0 - haze * 0.7));
        vec2 vd2 = normalize(vdir.xz); float tv = max(dot(normalize(d.xz + 1e-4), vd2), 0.0);
        col += glow * pow(tv, 6.0) * exp(-max(h, 0.0) * 4.0);   // the volcano lights the sky above it
        if(stars > 0.01 && h > 0.0){ float st = hash(floor(d * 260.0)); col += vec3(step(0.997, st) * (0.6 + 0.4 * sin(time * 3.0 + st * 60.0)) * stars * smoothstep(0.0, 0.3, h)); }
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  }));
  sky.frustumCulled = false; sky.renderOrder = -1; scene.add(sky);
  const hemi = new T.HemisphereLight(0xfff0dd, 0x4a3324, 1); scene.add(hemi);
  const sun = new T.DirectionalLight(0xffffff, 2.4); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, {left: -30, right: 30, top: 30, bottom: -30, near: 1, far: 220}); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.04;
  scene.add(sun, sun.target);
  const lavaLight = new T.PointLight(0xff6a20, 0, 34, 1.4); scene.add(lavaLight);   // the glow of the lava on the banks and the boat
  const ringLight = new T.PointLight(0x9ff0ff, 0, 30, 1.6); scene.add(ringLight);    // the light of your stroke in the tunnel
  const C = h => new T.Color(h);
  const MOODS = {
    quiet: {top: C(0x3f86d8), hor: C(0xffd6a8), sun: C(0xffe2b8), dir: new T.Vector3(-0.4, 0.62, -0.5), sunI: 2.6, hs: C(0xe6efff), hg: C(0x5a4030), hi: 1.0, fog: C(0xd7c7b0), near: 160, far: 1250, stars: 0, haze: 0.05, glow: C(0x220800), exp: 1.0, smoke: 0.25, ash: 0},
    rumble: {top: C(0x5b6178), hor: C(0xe09058), sun: C(0xff9a58), dir: new T.Vector3(0.5, 0.2, -0.75), sunI: 1.9, hs: C(0xffc49a), hg: C(0x4a2a20), hi: 0.85, fog: C(0xb07a58), near: 110, far: 900, stars: 0, haze: 0.45, glow: C(0x5a1a04), exp: 1.05, smoke: 0.7, ash: 0},
    erupt: {top: C(0x140808), hor: C(0x8a2a10), sun: C(0xff5a24), dir: new T.Vector3(0.3, 0.25, -0.9), sunI: 1.1, hs: C(0xff7a4a), hg: C(0x2a0a06), hi: 0.75, fog: C(0x3a140c), near: 60, far: 620, stars: 0, haze: 0.9, glow: C(0xff3a08), exp: 1.25, smoke: 1, ash: 1},
    after: {top: C(0x04050c), hor: C(0x2a1a24), sun: C(0x9fb0ff), dir: new T.Vector3(-0.45, 0.5, -0.7), sunI: 0.9, hs: C(0x7080c8), hg: C(0x2a1410), hi: 0.8, fog: C(0x1c1420), near: 90, far: 820, stars: 0.6, haze: 0.4, glow: C(0x8a2008), exp: 1.35, smoke: 0.55, ash: 0.6},
    dawn: {top: C(0x4a6fb0), hor: C(0xffb07a), sun: C(0xffb880), dir: new T.Vector3(-0.6, 0.18, -0.75), sunI: 2.1, hs: C(0xffd8c0), hg: C(0x4a3028), hi: 0.95, fog: C(0xe0b498), near: 130, far: 1100, stars: 0.05, haze: 0.2, glow: C(0x3a1004), exp: 1.05, smoke: 0.3, ash: 0}
  };
  const cur = {}; for(const k in MOODS.quiet){ const v = MOODS.quiet[k]; cur[k] = v.clone ? v.clone() : v; }
  function moodStep(tg, k){ for(const key in cur){ const a = cur[key], b = tg[key]; if(a.isColor) a.lerp(b, k); else if(a.isVector3) a.lerp(b, k).normalize(); else cur[key] = lerp(a, b, k); } }
  function moodApply(){
    skyU.top.value.copy(cur.top); skyU.hor.value.copy(cur.hor); skyU.sunDir.value.copy(cur.dir); skyU.sunCol.value.copy(cur.sun); skyU.stars.value = cur.stars; skyU.haze.value = cur.haze; skyU.glow.value.copy(cur.glow);
    hemi.color.copy(cur.hs); hemi.groundColor.copy(cur.hg); hemi.intensity = cur.hi; sun.color.copy(cur.sun); sun.intensity = cur.sunI;
    scene.fog.color.copy(cur.fog); scene.fog.near = cur.near; scene.fog.far = cur.far;
    waterU.uSky.value.copy(cur.hor).lerp(cur.top, 0.4); waterU.uSun.value.copy(cur.dir); waterU.uSunCol.value.copy(cur.sun); waterU.uNight.value = clamp(cur.stars * 1.4 + (cur.exp - 1) * 1.5, 0, 1);
  }

  /* ---------- the island: one ground, shaped round the river, the crater lake and the volcano ---------- */
  const CELL = 2.6, GX0 = -470, GZ0 = -450, NX = 362, NZ = 350;
  const field = trackField(track, GX0, GZ0, CELL, NX, NZ, 270, s => s > LIFT0 + 1);
  function cone(r){ const top = 124, R0 = 300, rim = 24, hr = q => top * Math.pow(Math.max(0, 1 - q / R0), 1.5); if(r >= rim) return hr(r); return hr(rim) - 9 * (1 - (r / rim) ** 2); }
  const hills = (x, z) => 3.2 * Math.sin(x * 0.031 + 1.2) * Math.sin(z * 0.027 + 0.4) + 2.2 * Math.sin(x * 0.071 + z * 0.052) + 1.2 * Math.sin(x * 0.13 - z * 0.11);
  const coastD = s => s >= 874 && s < 1040 ? 24 : s >= 1040 ? 60 : s < 165 ? 120 : 80;
  const CRATER = cone(24) - 7.6;   // the lava lake in the crater
  function ground(x, z, d, i){
    const r = Math.hypot(x - VX, z - VZ), ang = Math.atan2(z - VZ, x - VX), ridge = 3.5 * Math.sin(ang * 7 + r * 0.03) * smooth(30, 90, r) * (1 - smooth(140, 260, r));
    if(i < 0) return r < 210 ? cone(r) + ridge : -12;
    const s = i * L / N, ty = Y[i], half = HW[i], e = d - half;
    const inside = (x - X[i]) * -TZ[i] + (z - Z[i]) * TX[i] > 0;   // the right-hand bank faces the volcano
    let h;
    if(e < 0) h = ty - 1.6 + 0.9 * (d / half) ** 2;
    else {
      // the bank stays under the surface for two metres, so a ground cell never lifts over the water, then rises
      const bank = ty - 0.7 + 0.4 * smooth(0, 2, e) + 1.5 * smooth(2, 5, e);
      const up = Math.max(0, cone(r) + ridge - ty - 1) * smooth(8, inside ? 70 : 120, e);
      const gorge = 15 * smooth(3.5, 10, e) * smooth(140, 165, s) * (1 - smooth(246, 274, s));
      const tub = 9 * smooth(2.5, 10, e) * (1 - smooth(16, 34, e)) * smooth(682, 694, s) * (1 - smooth(866, 880, s));
      h = bank + hills(x, z) * smooth(6, 35, e) + up + gorge + tub;
      if(!inside){ const cd = coastD(s); h = lerp(h, -10, smooth(cd, cd + 50, e)); }
    }
    const q = lakeQ(x, z);
    if(q < 1) h = Math.min(h, 37.2 + 2.2 * q * q);
    else if(q < 1.8){   // the crater's rim, fading out with distance, with a notch where the river leaves
      const rimH = 40.6 + 8.5 * smooth(1, 1.12, q) * (1 - smooth(1.3, 1.8, q)), k = (1 - smooth(1.25, 1.8, q)) * smooth(4, 10, e);
      h = lerp(h, Math.max(h, rimH), k); }
    return h;
  }
  const HF = new Float32Array(NX * NZ);
  for(let gz = 0; gz < NZ; gz++) for(let gx = 0; gx < NX; gx++){ const j = gz * NX + gx; HF[j] = ground(GX0 + gx * CELL, GZ0 + gz * CELL, field.D[j], field.I[j]); }
  // height of the ground anywhere, and what the river is doing nearby
  function groundAt(x, z){
    const fx = clamp((x - GX0) / CELL, 0, NX - 1.001), fz = clamp((z - GZ0) / CELL, 0, NZ - 1.001), ix = Math.floor(fx), iz = Math.floor(fz), u = fx - ix, v = fz - iz, j = iz * NX + ix;
    return lerp(lerp(HF[j], HF[j + 1], u), lerp(HF[j + NX], HF[j + NX + 1], u), v);
  }
  function nearAt(x, z){ const gx = clamp(Math.round((x - GX0) / CELL), 0, NX - 1), gz = clamp(Math.round((z - GZ0) / CELL), 0, NZ - 1), j = gz * NX + gx, i = field.I[j]; return {d: field.D[j], i, s: i < 0 ? -1 : i * L / N, e: i < 0 ? 999 : field.D[j] - HW[i]}; }
  {
    const geo = new T.PlaneGeometry((NX - 1) * CELL, (NZ - 1) * CELL, NX - 1, NZ - 1); geo.rotateX(-Math.PI / 2); geo.translate(GX0 + (NX - 1) * CELL / 2, 0, GZ0 + (NZ - 1) * CELL / 2);
    const pos = geo.attributes.position, col = new Float32Array(pos.count * 3);
    for(let j = 0; j < pos.count; j++) pos.setY(j, HF[j]);
    geo.computeVertexNormals();
    const nor = geo.attributes.normal, c = new T.Color(), c2 = new T.Color();
    const JUNGLE = C(0x2f5a24), MOSS = C(0x4a6a2a), SOIL = C(0x5a4632), ASH = C(0x2e2826), ROCK = C(0x4a4038), SAND = C(0xbfa478), BSAND = C(0x1e1b1c), SCORCH = C(0x1c1614), SINTER = C(0xe8dcc0), OCHRE = C(0xd89a3a), TERR = C(0x5fc8c0), DEEP = C(0x1a3a44), RIM = C(0x6a5a48);
    for(let j = 0; j < pos.count; j++){
      const x = pos.getX(j), z = pos.getZ(j), h = HF[j], ny = nor.getY(j), i = field.I[j], e = i < 0 ? 999 : field.D[j] - HW[i], s = i < 0 ? -1 : i * L / N, r = Math.hypot(x - VX, z - VZ), w = Math.sin(x * 0.37) * Math.sin(z * 0.41);
      c.copy(JUNGLE).lerp(MOSS, 0.5 + 0.5 * Math.sin(x * 0.05 + z * 0.04));
      c.lerp(SOIL, smooth(0.86, 0.7, ny) * 0.8);                           // steep ground is bare
      c.lerp(ASH, smooth(46, 80, h + w * 6));                              // the volcano's upper slopes are ash
      c.lerp(ROCK, smooth(0.74, 0.55, ny) * 0.7);
      if(h < 2.2 && i >= 0 && !(s > 874 && s < 1040)) c.lerp(SAND, smooth(2.2, 0.6, h));
      if(h < -1) c.copy(DEEP).lerp(SAND, smooth(-6, -1, h));
      if(s > 874 && s < 1040 && h < 6) c.lerp(BSAND, smooth(6, 1.5, h));   // the black-sand coast
      if(i >= 0 && LAVA(s) > 0.5 && e < 6) c.lerp(SCORCH, smooth(6, 1, e) * 0.85);   // scorched banks along the lava
      if(s > 1040 && s < 1140 && e < 26 && e > -1){ const ring = Math.sin(e * 1.3 + w * 2); c.lerp(ring > 0.3 ? SINTER : ring > -0.4 ? OCHRE : TERR, 0.75 * smooth(26, 14, e)); }   // terraces round the hot springs
      const q = lakeQ(x, z); if(q > 1 && q < 1.8) c.lerp(RIM, 0.5 * smooth(1, 1.15, q) * (1 - smooth(1.35, 1.8, q)));
      if(r < 34) c.lerp(C(0x3a1a10), smooth(34, 20, r));
      c2.copy(c).multiplyScalar(0.92 + 0.08 * w); col[j * 3] = c2.r; col[j * 3 + 1] = c2.g; col[j * 3 + 2] = c2.b;
    }
    geo.setAttribute('color', new T.BufferAttribute(col, 3));
    const m = new T.Mesh(geo, new T.MeshStandardMaterial({vertexColors: true, flatShading: true, roughness: 0.96})); m.receiveShadow = true; scene.add(m);
  }

  /* ---------- water and lava: one shader for the sea, the lake and the river ---------- */
  const waterU = {uTime: {value: 0}, uSky: {value: new T.Color()}, uSun: {value: new T.Vector3(0, 1, 0)}, uSunCol: {value: new T.Color()}, uNight: {value: 0}, uPulseS: {value: -99}, uPulseT: {value: -99}, uHeat: {value: 1}, uBoat: {value: new T.Vector3()}, uWake: {value: 0}};
  const waterMat = new T.ShaderMaterial({
    fog: true, uniforms: Object.assign(T.UniformsUtils.clone(T.UniformsLib.fog), waterU),   // waterU itself, not a copy, so the frame's updates reach the shader
    vertexShader: `
      attribute float aS, aU, aLava, aCrust, aHalf; attribute vec3 aTint;
      varying float vS, vU, vLava, vCrust, vHalf; varying vec3 vTint, vW;
      #include <fog_pars_vertex>
      void main(){ vS = aS; vU = aU; vLava = aLava; vCrust = aCrust; vHalf = aHalf; vTint = aTint; vec4 wp = modelMatrix * vec4(position, 1.0); vW = wp.xyz; vec4 mvPosition = viewMatrix * wp; gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `
      uniform float uTime, uNight, uPulseS, uPulseT, uHeat, uWake; uniform vec3 uSky, uSun, uSunCol, uBoat;
      varying float vS, vU, vLava, vCrust, vHalf; varying vec3 vTint, vW;
      #include <fog_pars_fragment>
      float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
      float fbm(vec2 p){ float a = 0.5, s = 0.0; for(int i = 0; i < 4; i++){ s += a * vn(p); p = p * 2.03 + 7.1; a *= 0.5; } return s; }
      void main(){
        vec3 col;
        if(vLava > 0.01){
          // lava: plates of crust riding on it, glowing cracks, and a brighter flow down the middle
          vec2 p = vec2(vU * 0.42, vS * 0.42 - uTime * 0.55);
          float n = fbm(p), n2 = fbm(p * 1.9 + vec2(3.1, -uTime * 0.25));
          float vein = 1.0 - smoothstep(0.0, 0.07, abs(n2 - 0.5));
          float edge = smoothstep(0.5, 1.0, abs(vU) / max(vHalf, 1.0));
          float crust = clamp(vCrust + edge * 0.7 + (n - 0.5) * 1.2, 0.0, 1.0);
          crust = smoothstep(0.35, 0.65, crust);
          vec3 hot = mix(vec3(0.9, 0.16, 0.02), vec3(1.0, 0.5, 0.08), smoothstep(0.4, 0.85, n)) * (1.25 + 0.15 * sin(uTime * 1.7 + vS * 0.13)) * uHeat;
          vec3 cold = vec3(0.06, 0.045, 0.04) + vec3(1.0, 0.22, 0.03) * vein * 0.8 * uHeat;
          vec3 lava = mix(hot, cold, crust);
          float front = uPulseS + (uTime - uPulseT) * 14.0, fade = exp(-(uTime - uPulseT) * 1.2);
          lava += vec3(1.0, 0.45, 0.1) * exp(-abs(vS - front) * 0.35) * fade * 0.9 * (1.0 - crust * 0.5);   // the glow of your stroke running ahead
          col = lava;
          if(vLava < 0.99){
            vec3 v = normalize(cameraPosition - vW); float fr = pow(1.0 - max(v.y, 0.0), 3.0);
            vec3 wat = mix(vTint, uSky * 0.8, 0.1 + fr * 0.5);
            col = mix(wat, lava, smoothstep(0.0, 1.0, vLava));
          }
        } else {
          // water: ripples, the sky in it, the sun's glint, and a wake behind the boat
          vec2 q = vW.xz; float t = uTime;
          float dx = cos(q.x * 0.9 + q.y * 0.3 + t * 1.3) * 0.06 + cos(q.x * 2.3 - q.y * 1.7 + t * 2.1) * 0.03 + cos(q.y * 3.7 + t * 2.7) * 0.015;
          float dz = cos(q.y * 1.1 - q.x * 0.4 + t * 1.1) * 0.06 + cos(q.y * 2.6 + q.x * 1.3 - t * 1.9) * 0.03;
          vec3 nn = normalize(vec3(-dx, 1.0, -dz)), v = normalize(cameraPosition - vW);
          float fr = pow(1.0 - max(dot(nn, v), 0.0), 3.0);
          col = mix(vTint * (1.0 - uNight * 0.7), uSky * 0.85, clamp(0.04 + fr * 0.42, 0.0, 1.0));
          col += uSunCol * pow(max(dot(reflect(-v, nn), normalize(uSun)), 0.0), 120.0) * 1.4 * (1.0 - uNight);
          vec2 w = vW.xz - uBoat.xz; float bd = length(w);
          col += vec3(0.8) * uWake * exp(-bd * 0.5) * (0.5 + 0.5 * sin(bd * 3.0 - t * 6.0)) * 0.12 * (1.0 - uNight * 0.6);
        }
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`
  });
  const attrs = (geo, f) => { const n = geo.attributes.position.count, a = {aS: new Float32Array(n), aU: new Float32Array(n), aLava: new Float32Array(n), aCrust: new Float32Array(n), aHalf: new Float32Array(n), aTint: new Float32Array(n * 3)};
    for(let j = 0; j < n; j++) f(j, a); for(const k in a) geo.setAttribute(k, new T.BufferAttribute(a[k], k === 'aTint' ? 3 : 1)); return geo; };
  const LAKE_T = C(0x1f8f8a), SPRING_T = C(0x149a9a), SEA_T = C(0x0f4a6a);
  { // the sea all round
    const g = attrs(new T.PlaneGeometry(5000, 5000, 1, 1).rotateX(-Math.PI / 2), (j, a) => { a.aTint[j * 3] = SEA_T.r; a.aTint[j * 3 + 1] = SEA_T.g; a.aTint[j * 3 + 2] = SEA_T.b; a.aHalf[j] = 1; });
    scene.add(new T.Mesh(g, waterMat));
  }
  { // the crater lake
    const g = attrs(new T.CircleGeometry(1, 64).rotateX(-Math.PI / 2), (j, a) => { a.aTint[j * 3] = LAKE_T.r; a.aTint[j * 3 + 1] = LAKE_T.g; a.aTint[j * 3 + 2] = LAKE_T.b; a.aHalf[j] = 1; });
    const m = new T.Mesh(g, waterMat); m.scale.set(LK.rx * 1.02, 1, LK.rz * 1.02); m.position.set(LK.x, 40.02, LK.z); scene.add(m);
  }
  const RIB0 = 112, RIB1 = VENT + 4;
  { // the river: a ribbon down the channel, a little wider than the channel so its edges sit under the banks
    const cols = [-1, -0.82, -0.55, -0.25, 0, 0.25, 0.55, 0.82, 1], rows = Math.round(RIB1 - RIB0) + 1, pos = new Float32Array(rows * cols.length * 3), idx = [];
    const tint = new T.Color();
    const g = new T.BufferGeometry(); const A = {aS: new Float32Array(rows * cols.length), aU: new Float32Array(rows * cols.length), aLava: new Float32Array(rows * cols.length), aCrust: new Float32Array(rows * cols.length), aHalf: new Float32Array(rows * cols.length), aTint: new Float32Array(rows * cols.length * 3)};
    for(let r = 0; r < rows; r++){ const s = RIB0 + r, p = track.at(s, P0), w = p.half + 3.2;
      tint.copy(LAKE_T).lerp(SPRING_T, smooth(1040, 1075, s));
      cols.forEach((u, c) => { const j = r * cols.length + c; pos[j * 3] = p.x + p.rx * u * w; pos[j * 3 + 1] = p.y; pos[j * 3 + 2] = p.z + p.rz * u * w;
        A.aS[j] = s; A.aU[j] = u * w; A.aLava[j] = LAVA(s); A.aCrust[j] = CRUST(s); A.aHalf[j] = p.half; A.aTint[j * 3] = tint.r; A.aTint[j * 3 + 1] = tint.g; A.aTint[j * 3 + 2] = tint.b; });
      if(r < rows - 1) for(let c = 0; c < cols.length - 1; c++){ const a = r * cols.length + c, b = a + cols.length; idx.push(a, a + 1, b, b, a + 1, b + 1); } }   // wound to face up
    g.setAttribute('position', new T.BufferAttribute(pos, 3)); for(const k in A) g.setAttribute(k, new T.BufferAttribute(A[k], k === 'aTint' ? 3 : 1)); g.setIndex(idx);
    const m = new T.Mesh(g, waterMat); m.frustumCulled = false; scene.add(m);
  }

  /* ---------- the volcano: a lava lake in the crater, streams down its sides, and smoke ---------- */
  const craterTop = new T.Vector3(VX, CRATER, VZ);
  const craterLight = new T.PointLight(0xff5a14, 0, 520, 1.1); craterLight.position.set(VX, CRATER + 30, VZ); scene.add(craterLight);
  { const m = new T.Mesh(new T.CircleGeometry(17, 32).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({color: 0xff7a24, fog: false})); m.position.set(VX, CRATER, VZ); scene.add(m);
    // lava streams down the slopes: glowing ribbons that follow the ground
    const sm = new T.MeshBasicMaterial({color: 0xff5a14, fog: true});
    for(const a0 of [0.4, 1.9, 2.8, 4.1, 5.3]){ const pts = [], idx = []; let a = a0;
      for(let k = 0; k <= 40; k++){ const r = 22 + k * 3.2, w = 1.6 + k * 0.05; a += Math.sin(k * 0.4 + a0) * 0.012; const x = VX + Math.cos(a) * r, z = VZ + Math.sin(a) * r, nx = -Math.sin(a), nz = Math.cos(a);
        for(const sd of [-1, 1]){ const px = x + nx * w * sd, pz = z + nz * w * sd; pts.push(px, groundAt(px, pz) + 0.35, pz); }
        if(k < 40) idx.push(k * 2, k * 2 + 1, k * 2 + 2, k * 2 + 1, k * 2 + 3, k * 2 + 2); }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(pts), 3)); g.setIndex(idx); const m2 = new T.Mesh(g, sm); scene.add(m2); }
  }

  /* ---------- particles ---------- */
  const steam = particles(T, scene, {n: 700, color: 0xf2f2f0, soft: 0.9, drag: 0.6});
  const smoke = particles(T, scene, {n: 260, color: 0x3a3230, soft: 0.95, drag: 0.15, order: 1});
  const ash = particles(T, scene, {n: 700, color: 0x6a6460, soft: 0.6});
  const sparks = particles(T, scene, {n: 500, color: 0xffa040, add: true, soft: 0.5, gravity: 9});
  const fire = particles(T, scene, {n: 1500, color: 0xff6a1a, add: true, soft: 0.8, gravity: 4, drag: 0.4});
  const cloud = particles(T, scene, {n: 1500, color: 0x806660, soft: 0.95, drag: 0.3, order: 1});   // the eruption's column and the ash cloud that chases you
  const spray = particles(T, scene, {n: 700, color: 0xe8fbff, soft: 0.7, gravity: 14});
  const worms = particles(T, scene, {n: 360, color: 0x7affc8, add: true, soft: 0.6});
  const pools = [steam, smoke, ash, sparks, fire, spray, cloud];
  const per = (rate, dt) => { const x = rate * dt; return Math.floor(x) + (Math.random() < x % 1 ? 1 : 0); };   // how many to add this frame for so many a second

  /* ---------- plants and rocks: built once, placed once ---------- */
  const leafy = new T.MeshStandardMaterial({vertexColors: true, roughness: 0.9, flatShading: true});
  const dm = new T.Object3D();
  function scatter(geo, mat, list){ const m = new T.InstancedMesh(geo, mat, list.length); m.castShadow = true; m.receiveShadow = true;
    list.forEach((it, i) => { dm.position.set(it.x, it.y, it.z); dm.rotation.set(it.tx || 0, it.rot, it.tz || 0); dm.scale.setScalar(it.sc); dm.updateMatrix(); m.setMatrixAt(i, dm.matrix); }); m.instanceMatrix.needsUpdate = true; m.computeBoundingSphere(); scene.add(m); return m; }
  const GL = new T.SphereGeometry(1, 6, 4), lb = (x, y, z, sx, sy, sz, col, rot) => ({geo: GL, pos: [x, y, z], scl: [sx, sy, sz], rot, col});   // a 48-triangle leaf piece
  const frond = (len, w, droop, col, yaw, y0, tilt) => { const out = []; for(let k = 0; k < 4; k++){ const u = k / 3, a = tilt + droop * u * u; out.push(lb(Math.sin(yaw) * Math.cos(a) * len * u, y0 + Math.sin(a) * len * u, Math.cos(yaw) * Math.cos(a) * len * u, w * (1 - u * 0.7), 0.04, len * 0.16, col, [-(a), yaw, 0])); } return out; };
  const PALM = sculpt([tube([0, 0, 0], [0.15, 2.4, 0], 0.26, 0.2, 0x7a5a3a), tube([0.15, 2.4, 0], [0.5, 4.8, 0], 0.2, 0.16, 0x6a4c30, 2), tube([0.5, 4.8, 0], [0.9, 6.8, 0], 0.16, 0.13, 0x7a5a3a, 2), ball(0.9, 6.9, 0, 0.3, 0.25, 0.3, 0x4a3a22),
    Array.from({length: 8}, (_, k) => frond(3.2, 0.5, -1.3, k % 2 ? 0x3f7a2a : 0x4f8a30, k / 8 * TAU, 6.9, 0.35)).flat().map(p => (p.pos[0] += 0.9, p))], leafy).geometry;
  const TREEFERN = sculpt([tube([0, 0, 0], [0, 3.6, 0], 0.22, 0.17, 0x4a3a2a), Array.from({length: 10}, (_, k) => frond(2.4, 0.42, -1.6, k % 2 ? 0x2f6a24 : 0x3a7a2a, k / 10 * TAU + 0.2, 3.6, 0.55)).flat()], leafy).geometry;
  const CYCAD = sculpt([tube([0, 0, 0], [0, 1.3, 0], 0.42, 0.3, 0x6a5232), lb(0, 1.35, 0, 0.32, 0.18, 0.32, 0x5a4a2a), Array.from({length: 12}, (_, k) => frond(1.6, 0.26, -0.6, 0x4a7a2a, k / 12 * TAU, 1.35, 0.9)).flat()], leafy).geometry;
  const MONKEY = sculpt([tube([0, 0, 0], [0, 11, 0], 0.4, 0.18, 0x5a4636), Array.from({length: 4}, (_, t) => Array.from({length: 6}, (_, k) => { const y = 5 + t * 1.6, l = 3.2 - t * 0.6, a = k / 6 * TAU + t * 0.5; return [tube([0, y, 0], [Math.sin(a) * l, y - 0.3, Math.cos(a) * l], 0.09, 0.05, 0x4a3a2a, 0), lb(Math.sin(a) * l * 0.75, y + 0.05, Math.cos(a) * l * 0.75, 0.5, 0.35, 0.5, 0x2a4a22)]; }).flat()).flat(), lb(0, 11.2, 0, 0.8, 0.9, 0.8, 0x2a4a22)], leafy).geometry;
  const FERN = sculpt([Array.from({length: 7}, (_, k) => frond(1.3, 0.32, -0.9, k % 2 ? 0x3f8a2a : 0x56a03a, k / 7 * TAU, 0.05, 1.0)).flat()], leafy).geometry;
  const HORSETAIL = sculpt([Array.from({length: 9}, (_, k) => { const a = k / 9 * TAU, r = 0.25 + (k % 3) * 0.12, h = 1.4 + (k % 4) * 0.4; return [tube([Math.cos(a) * r, 0, Math.sin(a) * r], [Math.cos(a) * r * 1.3, h, Math.sin(a) * r * 1.3], 0.035, 0.025, 0x6a9a3a, 0), lb(Math.cos(a) * r * 1.3, h + 0.08, Math.sin(a) * r * 1.3, 0.05, 0.14, 0.05, 0x8a6a3a)]; }).flat()], leafy).geometry;
  const indexed = g => { if(!g.index) g.setIndex(Array.from({length: g.attributes.position.count}, (_, i) => i)); return g; };   // the page's sculpt() wants indexed pieces
  const BOULDER = sculpt([{geo: indexed(new T.DodecahedronGeometry(1, 0)), pos: [0, 0.3, 0], scl: [1, 0.7, 1.1], col: (p, n) => shade(0x1e1c1c, 0x3a3634, n.y)}], leafy).geometry;
  {
    const want = [[PALM, 170, 9, 0, 34, 0.8, 1.35], [TREEFERN, 150, 8, 0, 40, 0.8, 1.3], [CYCAD, 120, 6, 0, 46, 0.8, 1.5], [MONKEY, 55, 14, 3, 36, 0.8, 1.2], [FERN, 420, 3.5, 0, 48, 0.7, 1.6], [HORSETAIL, 260, 3, 0, 30, 0.8, 1.4], [BOULDER, 280, 4, -1, 90, 0.5, 2.6]];
    for(const [geo, n, gap, minH, maxH, s0, s1] of want){ const list = []; let tries = 0;
      while(list.length < n && tries++ < n * 40){ const x = rr(-380, 360), z = rr(-330, 330), h = groundAt(x, z); if(h < 1.6 + minH || h > maxH) continue;
        const nr = nearAt(x, z); if(nr.e < gap || lakeQ(x, z) < 1.08) continue; if(nr.s > 1130 && nr.e < 30) continue;   // never on the geyser's path
        if(geo !== BOULDER && geo !== FERN && nr.e < 12 && ((nr.s > 280 && nr.s < 500) || (nr.s > 874 && nr.s < 1036))) continue;   // the dinosaurs' banks stay clear
        list.push({x, y: h - 0.15, z, sc: rr(s0, s1), rot: rr(0, TAU), tx: rr(-0.08, 0.08), tz: rr(-0.08, 0.08)}); }
      const m = scatter(geo, leafy, list); if(geo === FERN || geo === HORSETAIL || geo === BOULDER) m.castShadow = false; }
  }

  /* ---------- the gorge, the falls, the tube, the basin, the geyser ---------- */
  // the lava tube: an arch of rock over the river, lit by the lava, glow-worms on the roof and crystals in the walls
  const TUBE0 = 690, TUBE1 = 874, tubeArch = (s, a, k, out) => { const p = track.at(s, out), w = (p.half + 1.2) * k, hgt = 7.6 * k; return {x: p.x + p.rx * Math.cos(a) * w, y: p.y - 0.5 + Math.sin(a) * hgt, z: p.z + p.rz * Math.cos(a) * w}; };
  {
    const seg = 18, rows = TUBE1 - TUBE0 + 1, pos = new Float32Array(rows * (seg + 1) * 3), colA = new Float32Array(rows * (seg + 1) * 3), idx = [];
    for(let r = 0; r < rows; r++){ const s = TUBE0 + r; for(let k = 0; k <= seg; k++){ const a = k / seg * Math.PI, wob = 1 + 0.06 * Math.sin(s * 0.7 + k * 1.3) + 0.04 * Math.sin(s * 0.23 + k), q = tubeArch(s, a, wob, P0), j = r * (seg + 1) + k;
      pos[j * 3] = q.x; pos[j * 3 + 1] = q.y; pos[j * 3 + 2] = q.z; const v = 0.13 + 0.05 * Math.sin(s * 1.3 + k * 2.1); colA[j * 3] = v * 1.1; colA[j * 3 + 1] = v * 0.85; colA[j * 3 + 2] = v * 0.8; }
      if(r < rows - 1) for(let k = 0; k < seg; k++){ const a = r * (seg + 1) + k, b = a + seg + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); } }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('color', new T.BufferAttribute(colA, 3)); g.setIndex(idx); g.computeVertexNormals();
    const m = new T.Mesh(g, new T.MeshStandardMaterial({vertexColors: true, roughness: 0.9, flatShading: true, side: T.DoubleSide})); m.receiveShadow = true; m.castShadow = true; scene.add(m);
    // rocky lips at both mouths
    for(const s of [TUBE0, TUBE1]){ const p = track.at(s, P0); const ring = new T.Mesh(new T.TorusGeometry(1, 0.16, 6, 20, Math.PI), new T.MeshStandardMaterial({color: 0x2a2220, roughness: 1, flatShading: true})); ring.scale.set(p.half + 1.6, 8.4, 6); ring.position.set(p.x, p.y - 0.5, p.z); ring.rotation.y = track.yawOf(p.tx, p.tz); scene.add(ring); }
  }
  const crystalMat = new T.MeshStandardMaterial({color: 0x2a1a4a, emissive: 0x8a4aff, emissiveIntensity: 0.6, roughness: 0.2, metalness: 0.3, flatShading: true});
  { const list = []; for(let k = 0; k < 110; k++){ const s = rr(TUBE0 + 6, TUBE1 - 6), a = rnd() < 0.5 ? rr(0.15, 0.7) : rr(2.45, 3.0), q = tubeArch(s, a, 0.97, P0); list.push({x: q.x, y: q.y, z: q.z, sc: rr(0.25, 0.75), rot: rr(0, TAU), tx: rr(-0.6, 0.6), tz: rr(-0.6, 0.6)}); }
    const m = scatter(new T.OctahedronGeometry(1, 0).scale(0.5, 1.5, 0.5), crystalMat, list); m.castShadow = false; }
  const wormPts = []; for(let k = 0; k < 360; k++){ const s = rr(TUBE0 + 8, TUBE1 - 8), q = tubeArch(s, Math.PI / 2 + rr(-0.85, 0.85), 0.95, P0); wormPts.push([q.x, q.y, q.z, rr(0, TAU)]); }
  // cave paintings on the wall, lit by your strokes: what they show depends on the lap
  const paintTex = (kind) => { const c = document.createElement('canvas'); c.width = 512; c.height = 256; const x = c.getContext('2d');
    x.fillStyle = '#00000000'; x.clearRect(0, 0, 512, 256); x.strokeStyle = x.fillStyle = kind === 'erupt' ? '#ff8a3a' : '#e0a060'; x.lineWidth = 7; x.lineCap = 'round'; x.lineJoin = 'round';
    const line = (...p) => { x.beginPath(); x.moveTo(p[0], p[1]); for(let i = 2; i < p.length; i += 2) x.lineTo(p[i], p[i + 1]); x.stroke(); };
    if(kind === 'rex'){ // a figure rowing, a T-rex behind with its mouth open
      line(30, 200, 200, 200); line(60, 190, 170, 190); x.beginPath(); x.arc(115, 150, 11, 0, TAU); x.stroke(); line(115, 162, 112, 188); line(112, 172, 70, 160, 50, 215); line(112, 172, 160, 160, 180, 215);
      line(470, 200, 450, 140, 420, 120, 360, 118); line(360, 118, 330, 92, 300, 92, 290, 108, 320, 116); line(300, 108, 290, 124, 330, 130, 360, 128); line(420, 120, 430, 185, 410, 210); line(445, 150, 470, 200, 500, 215); line(385, 125, 375, 142);
      for(let i = 0; i < 4; i++) line(300 + i * 8, 108, 303 + i * 8, 116); }
    else { // the volcano blowing, rocks flying, the little rower again
      line(150, 230, 250, 90, 290, 90, 390, 230); for(let i = 0; i < 9; i++){ const a = -Math.PI / 2 + (i - 4) * 0.28; line(270 + Math.cos(a) * 30, 80 + Math.sin(a) * 30, 270 + Math.cos(a) * 80, 80 + Math.sin(a) * 75); }
      for(const [px, py] of [[190, 40], [350, 30], [120, 90], [420, 70]]){ x.beginPath(); x.arc(px, py, 9, 0, TAU); x.fill(); }
      line(40, 230, 120, 230); x.beginPath(); x.arc(80, 200, 9, 0, TAU); x.stroke(); line(80, 210, 78, 226); }
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t; };
  // drawn in glowing ochre: faint in the dark, flaring as each stroke's ring of light runs past
  const paintMat = new T.MeshBasicMaterial({map: paintTex('rex'), transparent: true, opacity: 0.3, depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -2});
  const paintTexs = {rex: paintMat.map, erupt: paintTex('erupt')};
  const paintings = [];
  for(const [s, sd] of [[768, 1], [792, -1], [815, 1]]){ const a = sd > 0 ? 0.6 : Math.PI - 0.6, q = tubeArch(s, a, 0.86, P0), p = track.at(s, P1);
    const m = new T.Mesh(new T.PlaneGeometry(5.2, 2.6), paintMat); m.position.set(q.x, q.y, q.z); m.lookAt(p.x, q.y - 0.8, p.z); m.visible = false; scene.add(m); paintings.push(m); }
  // the geyser's vent, the column of water, and the little geysers and mud pots of the basin
  const ventP = track.at(VENT, {}); const vent = new T.Mesh(new T.CylinderGeometry(4.2, 6, 1.6, 18), new T.MeshStandardMaterial({color: 0xe8dcc0, roughness: 0.8, flatShading: true})); vent.position.set(ventP.x, ventP.y - 0.9, ventP.z); scene.add(vent);
  const liftPath = new T.CatmullRomCurve3(Array.from({length: 25}, (_, k) => { const p = track.at(VENT - 2 + k * (L - VENT + 2) / 24); return new T.Vector3(p.x, p.y - 1.2, p.z); }));
  const colMat = new T.ShaderMaterial({transparent: true, depthWrite: false, side: T.DoubleSide, fog: true,
    uniforms: T.UniformsUtils.merge([T.UniformsLib.fog, {uTime: {value: 0}, uUpTo: {value: 0}, uFade: {value: 0}}]),
    vertexShader: `varying vec2 vUv;
      #include <fog_pars_vertex>
      void main(){ vUv = uv; vec4 mvPosition = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `uniform float uTime, uUpTo, uFade; varying vec2 vUv;
      #include <fog_pars_fragment>
      float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      void main(){ if(vUv.x > uUpTo) discard; float n = h(floor(vec2(vUv.x * 160.0 - uTime * 30.0, vUv.y * 14.0)));
        float a = (0.55 + 0.35 * n) * uFade * (1.0 - smoothstep(uUpTo - 0.06, uUpTo, vUv.x)); gl_FragColor = vec4(mix(vec3(0.75, 0.92, 1.0), vec3(1.0), n), a);
        #include <fog_fragment>
      }`});
  const column = new T.Mesh(new T.TubeGeometry(liftPath, 120, 2.1, 12, false), colMat); column.frustumCulled = false; column.renderOrder = 3; scene.add(column);
  const vents = []; for(let k = 0; k < 9; k++){ const s = 1050 + k * 10 + rr(-3, 3), sd = k % 2 ? 1 : -1, p = track.side(s, sd * (HALF(s) + rr(3, 9)), 0, {}); p.y = groundAt(p.x, p.z); vents.push(p);
    const m = new T.Mesh(new T.CylinderGeometry(0.6, 1.1, 0.5, 10), new T.MeshStandardMaterial({color: 0xd8c8a0, roughness: 0.9})); m.position.set(p.x, p.y, p.z); scene.add(m); }

  /* ---------- the boat on lava: a scorched stone hull with a glowing waterline ---------- */
  const stoneHull = new T.MeshStandardMaterial({color: 0x2a2624, roughness: 0.85, flatShading: true});
  const glowMat = new T.MeshBasicMaterial({color: 0xff6a1a, transparent: true, opacity: 0.85}), glowLine = new T.Group(); glowLine.material = glowMat;   // a hot rim round each float
  for(const x of [-0.6, 0.6]){ const g = new T.Mesh(new T.CapsuleGeometry(0.22, 3.5, 4, 14), glowMat); g.rotation.x = Math.PI / 2; g.scale.set(1.08, 1, 0.12); g.position.set(x, 0.03, 0.15); glowLine.add(g); }

  /* ---------- creatures ---------- */
  // pterosaurs: a long beak, a crest, and wings of skin from the arm to a single long finger
  function ptero(big){
    const g = new T.Group(), b = new T.Group(); g.add(b); g.rotation.order = 'YXZ';
    const BR = big ? 0x7a4a2e : 0x5a5f6a, BEL = 0xe0d0b0, M1 = big ? 0xc0602e : 0x8a7a9a, M2 = big ? 0x6a2a18 : 0x4a3a5a, skin = coat(BR, BEL);
    b.add(sculpt([ball(0, 0, 0, 0.13, 0.12, 0.34, skin), ball(0, 0.03, -0.3, 0.1, 0.1, 0.14, skin), tube([0, 0.06, -0.38], [0, 0.17, -0.6], 0.055, 0.04, skin), ball(0, 0.19, -0.66, 0.07, 0.065, 0.11, skin),
      spike(0, 0.17, -1.0, 0.035, 0.38, 0.028, 0xe8d8b0, [-Math.PI / 2, 0, 0]), spike(0, 0.28, -0.5, 0.02, 0.36, 0.08, 0xd23a2a, [1.0, 0, 0]), eyePair(0.05, 0.22, -0.7, 0.016),
      tube([0, 0, 0.3], [0, -0.02, 0.6], 0.03, 0.008, skin), [-1, 1].map(s => tube([s * 0.06, -0.08, 0.2], [s * 0.09, -0.12, 0.46], 0.03, 0.02, skin))], hide));
    const flatW = (s, pts) => { const sh = new T.Shape(); pts.forEach(([x, y], i) => i ? sh.lineTo(s * x, y) : sh.moveTo(s * x, y)); const ge = new T.ShapeGeometry(sh); ge.rotateX(-Math.PI / 2); return {geo: ge, pos: [0, 0, 0], scl: [1, 1, 1], col: p => shade(M1, M2, clamp(Math.abs(p.x) / 2.6, 0, 1))}; };
    const wings = [-1, 1].map(s => { const inr = new T.Group(), out = new T.Group(); inr.position.set(s * 0.1, 0.06, -0.24); b.add(inr); out.position.set(s * 1.05, 0, -0.06); inr.add(out);
      inr.add(sculpt([flatW(s, [[0, 0.12], [1.05, 0.1], [1.1, -0.2], [0.6, -0.6], [0, -0.78]]), tube([0, 0.02, -0.08], [s * 1.05, 0.02, -0.08], 0.05, 0.035, M2)], membrane));
      out.add(sculpt([flatW(s, [[0, 0.1], [1.55, -0.12], [1.75, -0.38], [1.0, -0.5], [0, -0.42]]), tube([0, 0.02, -0.02], [s * 1.7, 0.02, 0.25], 0.035, 0.012, M2)], membrane));
      return {inr, out, s}; });
    g.traverse(o => { o.castShadow = true; });
    const st = {f: rr(0, 6)};
    return {g, update(dt, flap, bank){ st.f += dt * TAU * (flap > 0.05 ? 1.5 : 0.25); const sn = Math.sin(st.f);
      wings.forEach(w => { w.inr.rotation.z = w.s * ((0.12 + 0.62 * sn) * flap + 0.06 * (1 - flap)); w.out.rotation.z = w.s * (0.45 * Math.sin(st.f - 0.9) * flap - 0.05 * (1 - flap)); });
      b.position.y = -0.09 * sn * flap; g.rotation.z = bank || 0; }};
  }
  // longnecks, on the same legs and gaits as the animals of the Duo ride
  function longneck(){
    const BACK = 0x6b7a5a, BELLY = 0xcfc8a4, SPOT = 0x4a573c, body = coat(BACK, BELLY, (c, p, n) => { if(n.y > 0.15 && Math.sin(p.x * 9 + 1) * Math.sin(p.z * 7 + p.y * 5) > 0.5) tint(c, SPOT, 0.7); });
    const tail = []; for(let i = 0; i < 5; i++){ const r0 = lerp(0.2, 0.04, i / 5), r1 = lerp(0.2, 0.04, (i + 1) / 5); tail.push({at: i ? [0, 0.48] : [0.04, 0.95], pieces: [tube([0, 0, 0], [0, -0.03, 0.5], r0, r1, body, i ? 2 : 3)]}); }
    const q = quad({coat: body, mat: hide, poseRate: 1.6, reach: 0.02,
      foot: (sp, col) => ({geo: new T.CylinderGeometry(sp.r[3] * 1.25, sp.r[3] * 1.5, sp.fh, 10), pos: [0, -(sp.c - sp.fh / 2), 0], scl: [1, 1, 1.1], col: 0x4a4436}),
      chest: [barrel(-0.02, -0.66, 0.02, 0.05, 0.4, 0.45, 0.82, body), ball(0, -0.06, -0.6, 0.31, 0.37, 0.3, body)],
      haunch: [barrel(0.02, 0.05, 0.0, 0.66, 0.45, 0.36, 0.86, body)],
      front: {x: 0.2, y: -0.22, z: -0.56, u: 0.46, m: 0.42, c: 0.32, fh: 0.06, r: [0.15, 0.12, 0.11, 0.11]},
      hind: {x: 0.22, y: -0.18, z: 0.6, u: 0.48, m: 0.4, c: 0.32, fh: 0.06, r: [0.2, 0.14, 0.12, 0.12], muscle: [0.15, 0.22, 0.02]},
      neckAt: [0.22, -0.72], neckLen: 2.3, neckTilt: 0.5,
      neck: [tube([0, 0, 0], [0, 2.3, 0], 0.22, 0.085, body), ball(0, 0.05, 0.02, 0.27, 0.3, 0.26, body)],
      head: [ball(0, 0.03, -0.08, 0.1, 0.1, 0.15, body), ball(0, -0.01, -0.2, 0.07, 0.06, 0.1, body), eyePair(0.078, 0.06, -0.07, 0.022)],
      tail, tailFn(q, dt, t){ q.tail.forEach((sg, i) => sg.rotation.set(0.05 + i * 0.03, Math.sin(t * 0.9 - i * 0.6) * 0.12, 0)); }});
    return q;
  }
  // two-legged hunters: a T-rex, and small raptors from the same body
  function biped(o){
    const g = new T.Group(), b = new T.Group(); g.add(b); const sk = o.skin, rap = !!o.raptor;
    b.add(sculpt([ball(0, 0.05, -0.2, 0.3, 0.34, 0.62, sk), ball(0, 0, 0.22, 0.26, 0.3, 0.36, sk), ball(0, -0.04, -0.62, 0.27, 0.3, 0.3, sk),
      [-1, 1].map(s => [tube([s * 0.2, -0.12, -0.74], [s * 0.24, rap ? -0.38 : -0.3, rap ? -0.98 : -0.88], 0.05, 0.03, sk), spike(s * 0.24, rap ? -0.42 : -0.33, rap ? -1.02 : -0.9, 0.015, 0.08, 0.015, 0xe8e0c8, [2.2, 0, 0])]),
      rap ? Array.from({length: 6}, (_, i) => spike(0, 0.34, -0.5 + i * 0.16, 0.02, 0.18, 0.06, o.crest || 0x2a4a8a, [0.6, 0, 0])) : null], hide));
    const neck = new T.Group(); neck.position.set(0, 0.12, -0.84); b.add(neck);
    neck.add(sculpt([tube([0, 0, 0], [0, 0.14, -0.3], 0.2, 0.17, sk)], hide));
    const head = new T.Group(), jaw = new T.Group(); head.position.set(0, 0.15, -0.32); neck.add(head); head.add(jaw); head.rotation.order = 'YXZ';
    const hl = rap ? 0.8 : 1;
    head.add(sculpt([ball(0, 0.05, -0.22 * hl, 0.19 * (rap ? 0.75 : 1), 0.19, 0.36 * hl, sk), ball(0, 0, -0.52 * hl, 0.14 * (rap ? 0.7 : 1), 0.13, 0.24 * hl, sk), [-1, 1].map(s => ball(s * 0.1, 0.17, -0.3 * hl, 0.06, 0.04, 0.12, sk)),
      eyePair(0.15 * (rap ? 0.75 : 1), 0.12, -0.32 * hl, 0.03), Array.from({length: 7}, (_, i) => [-1, 1].map(s => spike(s * (0.12 - i * 0.008) * (rap ? 0.7 : 1), -0.08, (-0.3 - i * 0.07) * hl, 0.018, 0.07, 0.018, 0xf4ecd8, [Math.PI, 0, 0])))], hide));
    const lid = new T.Mesh(kit.GS, new T.MeshStandardMaterial({color: o.lid || 0x3a4a28, roughness: 0.8})); lid.scale.set(0.05, 0.04, 0.05); [-1, 1].forEach(s => { const m = lid.clone(); m.position.set(s * 0.15 * (rap ? 0.75 : 1), 0.12, -0.32 * hl); m.userData.lid = 1; head.add(m); });
    jaw.position.set(0, -0.09, -0.12); jaw.add(sculpt([ball(0, -0.04, -0.3 * hl, 0.14 * (rap ? 0.7 : 1), 0.07, 0.36 * hl, (p, n) => shade(o.belly, o.back, smooth(-0.2, 0.6, n.y))), Array.from({length: 6}, (_, i) => [-1, 1].map(s => spike(s * (0.11 - i * 0.008) * (rap ? 0.7 : 1), 0.04, (-0.24 - i * 0.07) * hl, 0.016, 0.06, 0.016, 0xf4ecd8)))], hide));
    const tail = []; let par = b; for(let i = 0; i < 7; i++){ const sg = new T.Group(); sg.position.set(0, i ? 0 : 0.05, i ? 0.36 : 0.42); const r0 = lerp(0.26, 0.03, i / 7), r1 = lerp(0.26, 0.03, (i + 1) / 7);
      sg.add(sculpt([tube([0, 0, 0], [0, 0, 0.36], r0, r1, sk, i ? 2 : 3)], hide)); par.add(sg); tail.push(sg); par = sg; }
    // legs: a big thigh, a shin, a long upright foot bone, and toes; knees point forward
    const seg = (r0, r1, extra) => { const m = sculpt([tube([0, 0, 0], [0, 1, 0], r0, r1, sk), extra || null], hide); g.add(m); return m; };
    const legs = [-1, 1].map(s => ({s, th: seg(0.15, 0.09, ball(0, 0.32, 0, 0.2, 0.42, 0.24, sk)), sh: seg(0.085, 0.06), mt: seg(0.06, 0.045), toe: sculpt([[-1, 0, 1].map(k => tube([k * 0.05, 0, 0], [k * 0.09, -0.02, -0.2], 0.035, 0.015, 0x3a3428))], hide)}));
    legs.forEach(l => g.add(l.toe));
    const UPV = new T.Vector3(0, 1, 0), va = new T.Vector3(), vb = new T.Vector3(), vd = new T.Vector3();
    const place = (m, a, bb) => { vd.subVectors(bb, a); const len = vd.length() || 0.001; m.position.copy(a); m.scale.set(1, len, 1); m.quaternion.setFromUnitVectors(UPV, vd.divideScalar(len)); };
    const LT = 0.52, LS = 0.54, LM = 0.34, st = {tau: rr(0, 1), hipY: 1, pitch: 0, sleep: 0, sit: 0, roar: 0, eye: 1, look: 0, lean: 0};
    const hipW = new T.Vector3(), kn = new T.Vector3(), an = new T.Vector3(), ft = new T.Vector3(), tip = new T.Vector3();
    return {g, st, jaw, head, b, legs, sc: 1,
      setAsh(on){ g.traverse(m => { if(m.isMesh && m.material === hide){ m.material = on ? ashHide : hide; } else if(m.isMesh && m.material === ashHide && !on) m.material = hide; }); },
      update(dt, t, v, p){   // v: speed (m/s); p: {sleep, sit, roar, eye, look (yaw of the head), lean}
        for(const k of ['sleep', 'sit', 'roar', 'eye', 'look', 'lean']) st[k] += ((p[k] || 0) - st[k]) * Math.min(1, dt * (k === 'eye' ? 6 : 2.5));
        const vu = v / g.scale.x, run = smooth(0.8, 2.2, vu), f = vu > 0.05 ? lerp(0.9, 2.1, run) * Math.min(1, vu * 1.5) : 0, Ls = f > 0 ? Math.min(1.25, vu / Math.max(f, 0.5)) : 0, beta = lerp(0.62, 0.38, run);
        st.tau = (st.tau + f * dt) % 1;
        const low = Math.max(st.sleep, st.sit * 0.8), bob = 0.04 * Math.cos(st.tau * TAU * 2) * Math.min(1, vu);
        const hy = lerp(0.98, 0.36, low) + bob, pitch = -0.12 * run - 0.05 + st.sit * -0.35 + st.sleep * 0.08 - st.roar * 0.2;
        b.position.set(0, hy, 0); b.rotation.set(pitch, 0, Math.sin(st.tau * TAU) * 0.04 * Math.min(1, vu));
        neck.rotation.x = 0.15 * run + st.sleep * 0.55 + st.sit * 0.35 - st.roar * 0.7 + Math.sin(t * 1.3) * 0.03; neck.rotation.y = st.look * 0.5;
        head.rotation.set(st.sleep * 0.3 + st.sit * 0.25 - st.roar * 0.2 + 0.08 * Math.sin(st.tau * TAU * 2) * run, st.look * 0.5, 0); jaw.rotation.x = -(0.05 + st.roar * 0.75 + 0.05 * Math.sin(t * 2));
        head.children.forEach(m => { if(m.userData.lid) m.scale.set(0.055, lerp(0.045, 0.01, st.eye), 0.055); });
        tail.forEach((sg, i) => sg.rotation.set(0.04 - pitch * 0.25 + st.sleep * 0.03, Math.sin(st.tau * TAU + i * 0.5) * 0.06 * Math.min(1, vu) + Math.sin(t * 0.7 - i * 0.4) * 0.05, 0));
        b.updateMatrixWorld();
        legs.forEach((l, i) => {
          hipW.set(l.s * 0.2, 0, 0.12).applyMatrix4(b.matrix);
          const ph = (st.tau + i * 0.5) % 1; let fz, fy = 0;
          if(ph < beta){ fz = -Ls / 2 + Ls * (ph / beta); } else { const u = (ph - beta) / (1 - beta); fz = Ls / 2 - Ls * (0.5 - 0.5 * Math.cos(Math.PI * u)); fy = 0.22 * Math.sin(Math.PI * u) * Math.min(1, Ls * 2); }
          const fx = l.s * lerp(0.2, 0.32, low); fz = lerp(fz + 0.05, -0.12 - st.sit * 0.1, low);
          ft.set(fx, fy, fz); an.set(fx, fy + LM * 0.9, fz + LM * 0.42 * (1 - low * 0.6));
          // knee: where the two bones meet, bent forward
          let dy = an.y - hipW.y, dz = an.z - hipW.z; const d = Math.min(LT + LS - 0.002, Math.hypot(dy, dz) || 0.001); const hd = Math.hypot(dy, dz) || 0.001; dy /= hd; dz /= hd;
          const aa = (LT * LT - LS * LS + d * d) / (2 * d), hh = Math.sqrt(Math.max(0, LT * LT - aa * aa));
          kn.set(lerp(hipW.x, an.x, 0.5), hipW.y + dy * aa + dz * hh, hipW.z + dz * aa - dy * hh);
          an.set(an.x, hipW.y + dy * d, hipW.z + dz * d);
          place(l.th, hipW, kn); place(l.sh, kn, an); tip.set(ft.x, ft.y + 0.04, ft.z); place(l.mt, an, tip); l.toe.position.copy(tip);
        });
      }};
  }
  const ashHide = new T.MeshStandardMaterial({color: 0x8a8682, roughness: 1});
  const REX = {skin: coat(0x4c5a2c, 0xcbb98a, (c, p, n) => { if(n.y > 0.1 && Math.sin(p.z * 14 + p.x * 3) > 0.55) tint(c, 0x2e3a1c, 0.7); }), back: 0x4c5a2c, belly: 0xcbb98a};
  const RAPTOR = {raptor: true, skin: coat(0x8a5a32, 0xe0cfa8, (c, p, n) => { if(n.y > 0.1 && Math.sin(p.z * 18) > 0.4) tint(c, 0x2a4a8a, 0.6); }), back: 0x8a5a32, belly: 0xe0cfa8, crest: 0x2a5aaa, lid: 0x6a4a2a};

  // creatures are built a few at a time after the course opens, so nothing stutters
  const stock = {ptero: [], pterS: [], neck: [], rex: [], raptor: [], serpent: []};
  const want = [['ptero', () => ptero(true), 5], ['pterS', () => ptero(false), 14], ['neck', longneck, 4], ['rex', () => biped(REX), 1], ['raptor', () => biped(RAPTOR), 3], ['serpent', () => kit.A.serpent(), 1]];
  const queue = []; want.forEach(([k, mk, n]) => { for(let i = 0; i < n; i++) queue.push([k, mk]); });
  const inUse = new Map(), temp = new Set();   // creatures out on the course, and things a scene added (rolling rocks)
  const grab = k => { if(!stock[k].length){ const w = want.find(x => x[0] === k); stock[k].push(w[1]()); } const c = stock[k].pop(); inUse.set(c, k); scene.add(c.g); return c; };
  const give = (k, c) => { if(!inUse.has(c)) return; inUse.delete(c); scene.remove(c.g); stock[k].push(c); };
  // a new ride starts with an empty stage: every scene stops, every creature goes back
  function clearScenes(){
    actors.length = 0; timers.length = 0; spots.length = 0; cineDir.reset(); inUse.forEach((k, c) => { scene.remove(c.g); stock[k].push(c); }); inUse.clear(); circlers.length = 0;
    temp.forEach(m => scene.remove(m)); temp.clear(); bombs.forEach(b => { b.live = false; b.m.visible = false; }); snatch = null;
    threat.hidden = true; heartLevel = 0; lookBack = null; rainbow.visible = false; lavafall.visible = false; craterLight.intensity = 0; [...pools, worms].forEach(q => q.clear());
  }

  /* ---------- sounds and things to say ---------- */
  sfx.add('rumble', (p, tone, hiss) => { hiss({type: 'lowpass', f: 160, f2: 80, dur: 2.6, vol: 0.4 * p.vol, a: 0.5}); tone({f: 40, f2: 30, dur: 2.4, vol: 0.28 * p.vol, a: 0.4}); });
  sfx.add('boom', (p, tone, hiss) => { hiss({type: 'lowpass', f: 1200, f2: 90, dur: 3.4, vol: 0.6 * p.vol, a: 0.01}); tone({f: 60, f2: 26, type: 'sawtooth', lp: 300, dur: 3, vol: 0.45 * p.vol, a: 0.02}); });
  sfx.add('steam', (p, tone, hiss) => { hiss({type: 'highpass', f: 2600, f2: 3600, dur: 1.8, vol: 0.13 * p.vol, a: 0.3, pan: p.pan}); });
  sfx.add('geyser', (p, tone, hiss) => { hiss({f: 400, f2: 2600, q: 0.6, dur: 3, vol: 0.4 * p.vol, a: 0.3}); hiss({type: 'lowpass', f: 320, dur: 2.4, vol: 0.25 * p.vol, a: 0.1}); });
  sfx.add('thud', (p, tone, hiss) => { tone({f: 62, f2: 34, dur: 0.32, vol: 0.32 * p.vol, pan: p.pan}); hiss({type: 'lowpass', f: 220, dur: 0.22, vol: 0.18 * p.vol, pan: p.pan}); });
  sfx.add('screech', (p, tone) => { tone({f: 1500, f2: 900, type: 'sawtooth', lp: 2600, dur: 0.5, vib: 18, vol: 0.07 * p.vol, pan: p.pan}); tone({f: 1900, f2: 1100, type: 'sawtooth', lp: 2600, dur: 0.4, vol: 0.05 * p.vol, at: 0.14, pan: p.pan}); });
  sfx.add('sizzle', (p, tone, hiss) => { hiss({type: 'highpass', f: 3800, dur: 0.9, vol: 0.16 * p.vol, a: 0.02, pan: p.pan}); });
  sfx.add('snort', (p, tone, hiss) => { hiss({f: 280, q: 2, dur: 0.4, vol: 0.3 * p.vol, a: 0.03, pan: p.pan}); });
  sfx.add('crack', (p, tone, hiss) => { hiss({type: 'highpass', f: 1500, dur: 0.14, vol: 0.32 * p.vol}); tone({f: 200, f2: 60, dur: 0.25, vol: 0.22 * p.vol}); });
  sfx.add('spark', (p, tone, hiss) => { hiss({type: 'highpass', f: 3400, f2: 5000, dur: 0.28, vol: 0.06 * p.vol, a: 0.01}); });
  sfx.add('chime', (p, tone) => { tone({f: 880 * (p.n || 1), dur: 0.6, vol: 0.06, a: 0.01}); tone({f: 1320 * (p.n || 1), dur: 0.5, vol: 0.03, at: 0.02}); });
  const LINES = {
    lake: ['Calm water. Suspicious.', 'Is this lake inside a volcano?', 'Nice and easy. For now.'],
    ptero: ['Did that bird have teeth?', 'Pterosaur! Wave!', 'Mind my head!', 'Nice wings!'],
    quake: ['Did the ground just burp?', 'Was that my stomach?', 'Ominous rumbling. Love it.'],
    steam: ['I can’t see a thing!', 'Free facial!', 'Sauna mode: on.'],
    lava: ['Hot hot hot!', 'Do NOT touch the water.', 'My boat is very brave.', 'Is it getting warm in here?'],
    longneck: ['Big. Very big.', 'Hello up there!', 'Necks for days.'],
    under: ['Under the belly!', 'Please don’t sit down!', 'Duck!'],
    herd: ['Stampede!', 'Everybody run!', 'Wait for meee!'],
    baby: ['A baby! I’m not crying.', 'Tiny longneck! Tiny!'],
    falls: ['Over the edge!', 'Hold on to your oars!', 'Wheeee!'],
    tube: ['Spooky.', 'Who turned off the lights?', 'Glow-worms! Pretty.'],
    paint: ['Is that… me?', 'Someone’s been here before.', 'Nice art. Worrying plot.'],
    rex: ['Shh. It’s sleeping.', 'Row quietly. Row QUIETLY.', 'Big teeth. Big nap.'],
    chase: ['REX! Row! ROW!', 'Not today, big guy!', 'Tiny arms, big problems!'],
    chomp: ['It nibbled my oar!', 'Too close!', 'Rude!'],
    escaped: ['Bye, rexy!', 'Can’t catch this!', 'Phew!'],
    erupt: ['Volcano! VOLCANO!', 'That was not in the brochure!', 'Row for your life!'],
    ash: ['Ash cloud! Faster!', 'Don’t breathe in. Row out.'],
    friends: ['Run, rexy, run!', 'We’re on the same side now!'],
    sorry: ['Aww. Ashy rexy.', 'Rough day, big guy?'],
    geyser: ['Pump it up!', 'Every stroke counts!', 'Here comes the big one…'],
    lift: ['I’m flyyyyying!', 'Best. Ride. Ever.', 'Wheeeeeee!'],
    splash: ['Splashdown!', 'Again! Again!'],
    after: ['Is it over?', 'So… quiet.', 'Everything glows now.'],
    raptor: ['Little ones! Bitey little ones!', 'Raptors! Keep rowing!']
  };
  const used = {};
  const say = (cat, delay) => { const l = LINES[cat]; if(!l) return; let i; do i = Math.floor(Math.random() * l.length); while(l.length > 1 && i === used[cat]); used[cat] = i; setTimeout(() => { try{ kit.CHAT.say('row', l[i]); }catch(e){} }, (delay ?? 0.6) * 1000); };

  /* ---------- the ride: laps, the camera, the map ---------- */
  const MARKS = [{s: 60}, {s: 215}, {s: 420}, {s: 680}, {s: 780}, {s: 940}, {s: VENT}];
  const map = miniMap(track, SECTORS, MARKS, $('mmap'));
  const laps = makeLaps(kit, {id: 'ember', name: 'Ember River', track, sectors: SECTORS, mapInfo: map.info, onStart: () => { planLap(laps.st.lap); prevS = laps.st.s; started = true; clearScenes(); }});
  const cc = chaseCam(T), cam = cc.cam, cineDir = director(T, Math.random);
  const threat = $('threat'), gaugeEl = $('gauge'), gaugeL = $('gauge-l');
  const flashEl = document.createElement('div'); flashEl.style.cssText = 'position:fixed;inset:0;pointer-events:none;opacity:0;background:radial-gradient(ellipse at center,#fff4d0 0%,#ff7a20cc 55%,#6a1000ee 100%);z-index:2;mix-blend-mode:screen';
  document.body.appendChild(flashEl); let glare = 0;

  /* ---------- the director: what happens where, lap by lap ---------- */
  // phase of the volcano: 0 quiet, 1 rumbling, 2 eruption, 3 aftermath; laps 5 on start the cycle again, and the sectors pick their versions afresh
  let ph = 0, lapNo = 1, vers = {}, lastVers = {}, cues = [], actors = [], timers = [], clock = 0, erupted = false, gauge = 0, pulseT = -99, prevS = 0, liftOn = 0, liftFade = 0, snatch = null;
  const later = (sec, fn) => timers.push({at: clock + sec, fn});
  const act = fn => actors.push(fn);
  const boatS = () => laps.st.s;
  const passed = (a, b, x) => { const da = track.ahead(a, x), db = track.ahead(a, b); return db < 200 && da > 0 && da <= db; };   // did the boat go from a to b past x
  const hear = (name, x, z, o) => { const d = Math.hypot(x - boat.position.x, z - boat.position.z); sfx.play(name, Object.assign({vol: clamp(1.6 / (1 + d / 14), 0.05, 1), pan: clamp(((x - boat.position.x) * -F.tz + (z - boat.position.z) * F.tx) / 20, -1, 1)}, o || {})); };
  const F = {tx: 0, tz: -1};   // which way the boat faces
  function planLap(n){
    lapNo = n; ph = (n - 1) % 4; erupted = false; snatch = null;
    // from lap 5 each sector picks a version of its own, never the same as last time; the volcano's own moments stay with its phase
    vers = {}; for(const k of ['lake', 'gorge', 'ford', 'falls', 'tube']){ let v = ph; if(n >= 5){ do v = Math.floor(rnd() * 4); while(v === lastVers[k]); } vers[k] = v; lastVers[k] = v; }
    vers.rex = ph; vers.raptors = n >= 3 && rnd() < 0.25; vers.snatch = n >= 5 && rnd() < 0.18;
    SECTORS[5].say = ph === 1 ? 'Sprint: outrun the rex' : ph === 2 ? 'Sprint: outrun the ash' : null;
    for(const p of paintings){ p.visible = vers.tube === 1 || vers.tube === 2; } paintMat.map = vers.tube === 2 ? paintTexs.erupt : paintTexs.rex; paintMat.needsUpdate = true;
    crystalMat.emissiveIntensity = vers.tube === 3 ? 2.6 : 0.6;
    lavafall.visible = false; craterLight.intensity = 0;
    cues = [
      {s: 4, fn: lakeScene}, {s: 150, fn: gorgeScene}, {s: 200, fn: steamOut}, {s: 300, fn: fordScene}, {s: 520, fn: fallsScene}, {s: 700, fn: tubeScene}, {s: 840, fn: rexScene},
      {s: 1036, fn: basinScene}, {s: VENT - 1, fn: launch}
    ].map(c => Object.assign(c, {done: false}));
    log('Lap ' + n + ' · ' + ['quiet', 'rumbling', 'eruption', 'aftermath'][ph] + ' · versions ' + JSON.stringify(vers));
  }
  laps.st.onLap = n => { planLap(n); lapAt = clock; };
  // for the cinematic camera: set pieces worth a look, and whatever is chasing you
  let lapAt = -99, chaserT = -9; const spots = [], spot = (o, r, secs) => { if(o) spots.push({o, r, until: clock + secs}); }, chaserAt = new T.Vector3();
  const chasing = (x, y, z) => { chaserAt.set(x, y, z); chaserT = clock; };

  // 1 · Caldera Lake
  const circlers = [];
  function lakeScene(){
    const v = vers.lake;
    if(v === 0){ const p = grab('ptero'); let t = 0; spot(p.g, 5, 15); say('ptero', 3); hear('screech', boat.position.x, boat.position.z); kit.banner('Pterosaur!', 'Coming in low', 'cute');
      act(dt => { t += dt; const s = boatS(), u = smooth(0, 4, t), out = smooth(11, 15, t), q = track.side(s + lerp(40, 2, u) + out * 30, -lerp(14, 4.5, u) - out * 6, lerp(26, 1.4, u) + out * 30, P1), nx = track.side(s + 6, -4.5, 1.4, P2);
        p.g.position.set(q.x, q.y, q.z); p.g.rotation.y = track.yawOf(F.tx, F.tz) + (u < 1 ? 0.4 * (1 - u) : 0); p.g.rotation.x = -0.4 * (1 - u) + out * 0.5; p.g.scale.setScalar(2.4); p.update(dt, u < 1 ? 0.3 : out > 0 ? 1 : 0.05, 0.25 * u * (1 - out));
        if(t > 4 && t < 11 && Math.random() < 0.6) spray.add(q.x - F.tz * 4.5 - F.tx * 1, q.y - 1.3, q.z + F.tx * 4.5 - F.tz * 1, rr(-1, 1), rr(1, 3), rr(-1, 1), 0.8, 0.25, 0.6, 0.8);   // the wingtip in the water
        if(t > 17){ give('ptero', p); return false; } }); }
    if(v === 1){ quake(0.8); say('quake', 1.5); for(let k = 0; k < 6; k++) later(k * 0.4, () => { const q = track.side(boatS() + rr(10, 50), rr(-30, 30), 0, P1); ringAt(q.x, 40.08, q.z, rr(6, 12)); }); }
    if(v === 2){ kit.banner('Ash on the water', 'The volcano is waking up', 'scary'); }
    if(v === 3){ const sp = grab('serpent'), at = track.side(95, 11, 0, {}), t0 = {t: 0}; kit.banner('Something in the lake…', '', 'scary'); say('after', 2); spot(sp.g, 5, 30);
      act(dt => { t0.t += dt; const d = track.ahead(boatS(), 95), raise = clamp(1 - Math.abs(d > 600 ? d - L : d) / 60, 0, 1), sink = smooth(0, 6, track.ahead(95, boatS()) < 400 ? track.ahead(95, boatS()) : 0);
        sp.g.position.set(at.x, 40 - 1.4 - sink * 5 + raise * 0.6, at.z); sp.g.scale.setScalar(2.2); sp.g.rotation.y = Math.atan2(-(boat.position.x - at.x), -(boat.position.z - at.z));
        sp.update(dt, clock, {x: at.x, s: -at.z, yaw: sp.g.rotation.y}, {x: boat.position.x, s: -boat.position.z}, raise);
        if(t0.t > 40){ give('serpent', sp); return false; } }); }
  }
  // 2 · Steam Gorge
  function gorgeScene(){ const v = vers.gorge;
    if(v === 2){ const sp = track.side(250, 1, 0, {}), top = track.side(252, HALF(252) + 5, 14, {}); later(3, () => { kit.banner('The wall split!', 'Lava pouring in', 'scary'); sfx.play('crack'); quake(0.5); lavafall.visible = true; spot(lavafall, 8, 20); });
      let t = 0; act(dt => { t += dt; if(t > 3 && t < 40){ for(let k = per(110, dt); k > 0; k--) fire.add(top.x + rr(-0.6, 0.6), top.y, top.z + rr(-0.6, 0.6), (sp.x - top.x) * 0.3 + rr(-0.3, 0.3), rr(0, 1), (sp.z - top.z) * 0.3 + rr(-0.3, 0.3), 1.6, 1.4, 0.6, 0.9); } return t < 40; }); }
  }
  function steamOut(){ const v = vers.gorge, p = track.at(214, {}); kit.banner('Steam Gorge', 'Water meets lava', 'cute'); sfx.play('steam'); say('steam', 2.2); say('lava', 9);
    let t = 0; act(dt => { t += dt; const n = per(t < 7 ? 140 : 30, dt); for(let k = 0; k < n; k++){ const q = track.side(214 + rr(-12, 20), rr(-6, 6), rr(0, 3), P1); steam.add(q.x, q.y, q.z, rr(-0.8, 0.8), rr(1.5, 3.5), rr(-0.8, 0.8), rr(3, 6), rr(3, 5), rr(9, 14), v === 3 ? 0.55 : 0.4); }
      if(v === 1 && t > 1 && t < 12 && !rainbow.visible){ rainbow.visible = true; const q = track.side(236, 0, 6, P1); rainbow.position.set(q.x, q.y, q.z); rainbow.rotation.y = track.yawOf(F.tx, F.tz); spot(rainbow, 12, 11); }
      if(t > 12) rainbow.visible = false; return t < 14; }); }
  const rainbow = new T.Group(); rainbow.visible = false; scene.add(rainbow);
  const fallU = {uTime: {value: 0}};
  const lavafall = (() => { const top = track.side(252, HALF(252) + 5, 14, {}), mid = track.side(251, HALF(251) + 2.2, 6, {}), bot = track.side(250, 1, -0.3, {});
    const m = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3([new T.Vector3(top.x, top.y, top.z), new T.Vector3(mid.x, mid.y, mid.z), new T.Vector3(bot.x, bot.y, bot.z)]), 24, 1.2, 8, false), new T.ShaderMaterial({uniforms: fallU,
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform float uTime; varying vec2 vUv; float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
        void main(){ vec2 p = vec2(vUv.y * 6.0, vUv.x * 10.0 - uTime * 4.0); vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          float n = mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y);
          vec3 c = mix(vec3(0.9, 0.18, 0.02), vec3(1.0, 0.55, 0.1), n); c = mix(c, vec3(0.08, 0.04, 0.03), smoothstep(0.75, 0.9, n) * 0.8); gl_FragColor = vec4(c, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`}));
    m.visible = false; scene.add(m); return m; })();
  ['#ff3b3b', '#ff9a2e', '#ffe14a', '#4ade80', '#3ba0ff', '#6b5bff', '#b05bff'].forEach((c, i) => rainbow.add(new T.Mesh(new T.TorusGeometry(12 - i * 0.45, 0.24, 6, 48, Math.PI), new T.MeshBasicMaterial({color: c, transparent: true, opacity: 0.35, depthWrite: false, fog: false}))));
  // 3 · Longneck Ford
  function fordScene(){
    const v = vers.ford; kit.banner(v === 2 ? 'Stampede!' : v === 3 ? 'A baby longneck' : 'Longnecks!', v === 1 ? 'One is crossing…' : '', v === 2 ? 'scary' : 'cute'); say(v === 1 ? 'under' : v === 2 ? 'herd' : v === 3 ? 'baby' : 'longneck', v === 1 ? 9 : 2);
    const herd = [];
    if(v === 0 || v === 1){ for(const [s0, off, sc] of [[350, -(HALF(350) + 12), 5.2], [392, HALF(392) + 13, 5.6], [455, -(HALF(455) + 14), 5.0]]){ const q = grab('neck'), p = track.side(s0, off, 0, {}); herd.push({q, x: p.x, z: p.z, yaw: track.yawOf(-p.rz * Math.sign(off), -p.rz * 0) + rr(-0.6, 0.6), sc, graze: rnd() < 0.7, watch: s0 === 392}); } }
    if(v === 1){ const S0 = 430, q = grab('neck'); herd.push({q, cross: S0, sc: 7, lat: -24}); }
    if(v === 2){ for(let k = 0; k < 4; k++){ const q = grab('neck'), off = -(HALF(330) + 7 + k * 3.5); herd.push({q, run: true, off, ds: 12 + k * 9 + rr(0, 4), sc: 4.6 + rnd() * 0.8}); } }
    if(v === 3){ const mom = grab('neck'), kid = grab('neck'); herd.push({q: mom, run: true, off: -(HALF(330) + 10), ds: 16, sc: 5.4}, {q: kid, run: true, off: -(HALF(330) + 5.5), ds: 9, sc: 1.7, kid: true}); }
    if(vers.raptors && v !== 1) raptors(330, 480);
    if(herd.length) spot((herd.find(h => h.cross != null || h.kid || h.watch) || herd[0]).q.g, 8, 45);
    let t = 0, stepT = 0;
    act(dt => {
      t += dt; const s = boatS(), p = track.at(s, P0);
      for(const h of herd){ const q = h.q; let spd = 0, x, z, y, yaw;
        if(h.cross != null){   // wades across the river just as you get there, so you pass under its belly
          const fr = clamp((track.ahead(h.cross - 55, s) < 400 ? track.ahead(h.cross - 55, s) : 0) / 110, 0, 1), lat = lerp(-24, 24, fr), c = track.side(h.cross, lat, 0, P1);
          spd = Math.abs(lat - (h.lat ?? lat)) / Math.max(dt, 1e-3); h.lat = lat; x = c.x; z = c.z; y = Math.abs(lat) < HALF(h.cross) + 2 ? c.y - 1.5 : groundAt(x, z); yaw = track.yawOf(c.rx, c.rz);
          q.pose({neck: smooth(16, 0, Math.abs(lat)) * 0.9, head: -0.3 * smooth(16, 0, Math.abs(lat))}); q.look = Math.abs(lat) < 18 ? {x: boat.position.x, s: -boat.position.z} : null;
          if(Math.abs(lat) < HALF(h.cross)) for(let k = per(40, dt); k > 0; k--) steam.add(x + rr(-3, 3), c.y + 0.5, z + rr(-3, 3), 0, rr(1, 2), 0, 2.5, 1.5, 4, 0.35);
        } else if(h.run){   // running along the bank beside you
          const want = (S.row.v || 4) * (h.slow || 1) + (h.kid ? Math.sin(t * 0.8) * 0.6 : 0.3); h.sp = h.sp ?? s + h.ds; h.sp += want * dt; spd = want;
          if(track.ahead(s, h.sp) > 60 && track.ahead(s, h.sp) < 400) h.sp -= want * dt * 0.6;
          const c = track.side(h.sp, h.off, 0, P1); x = c.x; z = c.z; y = groundAt(x, z); yaw = track.yawOf(c.tx, c.tz); q.pose({neck: -0.1}); q.look = null;
        } else { x = h.x; z = h.z; y = groundAt(x, z); yaw = h.yaw;
          const near = Math.hypot(x - boat.position.x, z - boat.position.z) < 40;
          if(h.watch && near){ q.pose({neck: -0.15, head: 0.1}); q.look = {x: boat.position.x, s: -boat.position.z}; } else if(h.graze){ q.pose({neck: 1.25, head: 0.3}); q.look = null; } else { q.pose({neck: 0.1}); q.look = null; } }
        q.g.position.set(x, y, z); q.g.rotation.y = yaw; q.g.scale.setScalar(h.sc); q.sc = h.sc; q.update(dt, clock, spd, {x, s: -z, yaw});
      }
      stepT -= dt; if(stepT < 0 && herd.length){ stepT = v === 2 ? 0.35 : 0.9; const h = pick(herd); hear('thud', h.q.g.position.x, h.q.g.position.z, {vol: v === 2 ? 1 : 0.6}); if(v === 2) cc.shake(0.25); }
      if(track.ahead(503, s) < 300 && track.ahead(503, s) > 40){ herd.forEach(h => give('neck', h.q)); return false; }
    });
  }
  function raptors(from, to){ const pack = []; for(let k = 0; k < 3; k++){ const r = grab('raptor'); pack.push({r, ds: rr(-6, 10), off: (k % 2 ? 1 : -1) * (HALF(from + 30) + rr(5, 9)), wob: rr(0, 6)}); } say('raptor', 2.5); spot(pack[0].r.g, 3, 30);
    act(dt => { const s = boatS(); for(const k of pack){ k.sp = k.sp ?? s + k.ds; const want = (S.row.v || 4) + Math.sin(clock * 0.9 + k.wob) * 1.2; k.sp += want * dt; const c = track.side(k.sp, k.off + Math.sin(clock * 1.3 + k.wob) * 1.2, 0, P1);
      k.r.g.position.set(c.x, groundAt(c.x, c.z), c.z); k.r.g.rotation.y = track.yawOf(c.tx, c.tz); k.r.g.scale.setScalar(1.15); k.r.update(dt, clock, want, {roar: Math.sin(clock * 2 + k.wob) > 0.9 ? 1 : 0, look: Math.sin(clock + k.wob) * 0.5}); }
      if(track.ahead(to, s) < 300){ pack.forEach(k => give('raptor', k.r)); return false; } }); }
  // 4 · Firefall
  function fallsScene(){ const v = vers.falls;
    if(v === 1) for(const s0 of [570, 615]){ let t = 0, rolled = false; const top = track.side(s0 + 30, HALF(s0) + 18, 0, {}), end = track.side(s0 + 30, rr(-2, 2), 0, {}); top.y = groundAt(top.x, top.z) + 1.4;
      const rock = new T.Mesh(new T.DodecahedronGeometry(1.4, 0), new T.MeshStandardMaterial({color: 0x2a2422, roughness: 1, flatShading: true})); rock.castShadow = true; scene.add(rock); temp.add(rock); rock.visible = false;
      act(dt => { const d = track.ahead(boatS(), s0 + 30); if(!rolled && d < 55 && d > 10){ rolled = true; rock.visible = true; sfx.play('crack'); }
        if(rolled){ t += dt; const u = clamp(t / 2.4, 0, 1), x = lerp(top.x, end.x, u), z = lerp(top.z, end.z, u), y = u < 1 ? Math.max(groundAt(x, z), end.y) + 1.4 : end.y - (t - 2.4) * 1.5; rock.position.set(x, y, z); rock.rotation.x += dt * 6; rock.rotation.z += dt * 4;
          if(u >= 1 && !rock.userData.sp){ rock.userData.sp = 1; for(let k = 0; k < 40; k++) sparks.add(x, end.y + 0.3, z, rr(-4, 4), rr(4, 10), rr(-4, 4), 1.4, 0.35, 0.1, 1); hear('sizzle', x, z); hear('thud', x, z); cc.shake(0.3); } }
        if(t > 5){ scene.remove(rock); temp.delete(rock); return false; } return true; }); }
  }
  function fallsDrop(){ const v = vers.falls, p = track.at(689, {}); kit.banner('Firefall!', '', 'gold'); say('falls', 0.2); sfx.play('boom', {vol: 0.4}); cc.shake(v === 2 ? 0.9 : 0.55);
    for(let k = 0; k < (v === 2 ? 220 : 120); k++) sparks.add(p.x + rr(-4, 4), p.y + 0.2, p.z + rr(-4, 4), rr(-6, 6), rr(4, v === 2 ? 18 : 12), rr(-6, 6), rr(1, 2.2), rr(0.3, 0.6), 0.1, 1);
    if(v === 2) for(let k = 0; k < 60; k++) fire.add(p.x + rr(-6, 6), p.y + 0.5, p.z + rr(-6, 6), rr(-2, 2), rr(3, 8), rr(-2, 2), rr(1.5, 3), 2.5, 0.5, 0.9); }
  // 5 · The Tube
  function tubeScene(){ const v = vers.tube; kit.banner('The Tube', v === 1 ? 'Look at the walls' : v === 2 ? 'The walls are shaking' : v === 3 ? 'The crystals are awake' : 'Into the dark', v === 2 ? 'scary' : 'cute'); say(v === 1 ? 'paint' : 'tube', v === 1 ? 9 : 3);
    if(v === 0){ const flock = []; for(let k = 0; k < 12; k++) flock.push({p: grab('pterS'), ds: rr(20, 45), off: rr(-3, 3), h: rr(2, 6), sp: rr(0, 6)}); let t = 0; later(1.5, () => sfx.play('screech', {vol: 0.6}));
      act(dt => { t += dt; const s = boatS(); for(const f of flock){ f.ds += (S.row.v + 3 + t * 1.5) * dt - (S.row.v) * dt; const q = track.side(s + f.ds, f.off + Math.sin(clock * 3 + f.sp) * 0.8, f.h + Math.sin(clock * 4 + f.sp) * 0.5, P1); f.p.g.position.set(q.x, q.y, q.z); f.p.g.rotation.y = track.yawOf(F.tx, F.tz) + Math.sin(clock * 2 + f.sp) * 0.3; f.p.g.scale.setScalar(0.55); f.p.update(dt, 1, Math.sin(clock * 3 + f.sp) * 0.3); }
        if(t > 9){ flock.forEach(f => give('pterS', f.p)); return false; } }); }
    if(v === 2){ let t = 0; act(dt => { t += dt; if(Math.random() < dt * 0.5) quake(0.35); if(Math.random() < dt * 6){ const q = tubeArch(boatS() + rr(5, 40), Math.PI / 2 + rr(-0.6, 0.6), 0.92, P1); fire.add(q.x, q.y, q.z, 0, -2, 0, 1.6, 0.7, 0.3, 1); } return t < 26 && boatS() < 880; }); }
  }
  // 6 · Rex Run
  function rexScene(){
    const v = vers.rex, rex = grab('rex'); rex.setAsh(v === 3); if(v !== 1) spot(rex.g, 9, 80);
    const at = 962, off = HALF(at) + 6, runOff = -(HALF(at) + 7); let t = 0, gap = 26, chomp = 0, done = false, roared = false, nextLook = 0;
    if(v === 0){ kit.banner('Shh…', 'Something big is asleep', 'cute'); }
    if(v === 1){ say('rex', 1); }
    if(v === 3){ kit.banner('Rex Run', 'Somebody had a rough day', 'cute'); }
    act(dt => {
      t += dt; const s = boatS(); let x, z, yaw, spd = 0, pose = {};
      if(v === 0 || v === 3){ const c = track.side(at, off, 0, P1); x = c.x; z = c.z; yaw = track.yawOf(-c.rx, -c.rz) + 0.4;
        const d = Math.hypot(x - boat.position.x, z - boat.position.z), look = Math.atan2(-(boat.position.x - x), -(boat.position.z - z)) - yaw;
        if(v === 0){ const wake = d < 32; pose = {sleep: 1, eye: wake ? 1 : 0, look: wake ? clamp(((look + Math.PI) % TAU + TAU) % TAU - Math.PI, -1, 1) : 0}; if(wake && !roared){ roared = true; hear('snort', x, z); say('rex', 0.5); } }
        else { pose = {sit: 1, eye: 0.7, look: clamp(((look + Math.PI) % TAU + TAU) % TAU - Math.PI, -0.8, 0.8)}; if(d < 30 && !roared){ roared = true; hear('snort', x, z); say('sorry', 0.8); } if(Math.random() < dt * 0.6) smoke.add(x + rr(-2, 2), 5, z + rr(-2, 2), 0, 0.6, 0, 3, 1.5, 3, 0.25); }
        if(track.ahead(1036, s) < 300 && track.ahead(1036, s) > 10) done = true;
      }
      if(v === 1){   // the chase: it runs on the shore after you until the basin
        if(track.ahead(890, s) > 600){ x = 1e5; } else {
          const want = CARDIO.effortSpeed(S.level.row * 1.55, S.level.row), mine = S.row.v || 0; if(!roared){ roared = true; kit.banner('REX!', 'Sprint!', 'scary'); hear('roar', boat.position.x, boat.position.z, {vol: 1}); say('chase', 1); cc.shake(0.4); }
          if(s < 1036){ gap += (mine - want) * dt; gap = clamp(gap, 1, 40); } else { gap += 6 * dt; }
          if(clock > nextLook && s < 1030){ const first = !nextLook; nextLook = clock + 9; lookBack = {from: clock, to: clock + (first ? 3.4 : 2.4), at: new T.Vector3()}; }
          if(gap < 3 && clock > chomp){ chomp = clock + 4; gap = 13; sfx.play('bite'); kit.flash(1); cc.shake(0.6); say('chomp', 0.3); kit.banner('Chomp!', 'Missed! Keep sprinting', 'scary'); }
          const c = track.side(s - Math.min(gap, 24), runOff, 0, P1); x = c.x; z = c.z; yaw = track.yawOf(c.tx, c.tz);   // drawn no further back than you can see it
          if(lookBack) lookBack.at.set(x, groundAt(x, z) + 5, z); if(s < 1036) chasing(x, groundAt(x, z) + 5, z); spd = s < 1036 ? Math.max(4, mine + (want - mine)) : Math.max(0, 6 - t * 0.2); pose = {roar: gap < 8 ? 1 : 0, look: 0.3};
          if(s < 1036){ threat.hidden = false; threat.textContent = 'Rex ' + Math.max(0, Math.round(gap)) + ' m behind'; threat.dataset.hot = gap < 8 ? '1' : '0'; heartLevel = clamp((20 - gap) / 18, 0, 1); }
          else if(!done){ done = true; threat.hidden = true; heartLevel = 0; kit.banner('You escaped!', 'It gave up at the basin', 'gold'); say('escaped', 0.6); hear('roar', x, z); sfx.play('escape'); }
          if(Math.random() < dt * 3) hear('thud', x, z);
        } }
      if(v === 2){   // the volcano blew: it runs with you this time
        const want = (S.row.v || 4) * 1.05 + 0.6; t > 0 && (rex.sp = (rex.sp ?? s - 10) + want * dt); const c = track.side(rex.sp, runOff, 0, P1); x = c.x; z = c.z; yaw = track.yawOf(c.tx, c.tz); spd = want; pose = {look: Math.sin(clock * 1.5) * 0.4};
        if(!roared && track.ahead(880, s) < 200){ roared = true; later(4, () => say('friends')); } if(s > 1040) done = true; }
      rex.g.position.set(x, groundAt(x, z), z); rex.g.rotation.y = yaw; rex.g.scale.setScalar(3.6); rex.update(dt, clock, spd, pose);
      if(done && (track.ahead(1060, s) < 300 || v !== 1)){ if(track.ahead(at + 80, s) < 300 || v === 1){ give('rex', rex); threat.hidden = true; heartLevel = 0; return false; } }
    });
    if(vers.raptors && v !== 1) raptors(890, 1030);
  }
  let heartLevel = 0, lookBack = null, started = false;
  // the eruption: at the far end of the tube, on lap 3 of each cycle
  function eruption(){
    erupted = true; kit.banner('ERUPTION!', 'Outrun the ash', 'scary'); sfx.play('boom'); sfx.play('rumble'); glare = 1; cc.shake(1.4); say('erupt', 0.8); takeT = clock;
    let t = 0, gap = 32, bombT = 0, singe = 0;
    act(dt => {
      t += dt; const s = boatS();
      const blast = t < 8 ? 1 : 0.45;   // the first seconds are the biggest
      for(let k = per(380 * blast, dt); k > 0; k--) fire.add(craterTop.x + rr(-8, 8), craterTop.y + 2, craterTop.z + rr(-8, 8), rr(-16, 16), rr(35, 75) * blast + 10, rr(-16, 16), rr(2.5, 4.5), rr(12, 22), 4, 1);
      if(t < 60) for(let k = per(45, dt); k > 0; k--) cloud.add(craterTop.x + rr(-12, 12), craterTop.y + rr(10, 60), craterTop.z + rr(-12, 12), rr(-4, 4) + 3, rr(14, 26), rr(-4, 4), rr(10, 16), rr(40, 60), rr(110, 170), 0.9);
      craterLight.intensity = (t < 8 ? 9 : 4) * (0.8 + 0.2 * Math.sin(clock * 13) * Math.sin(clock * 7.3)) * (t < 90 ? 1 : smooth(120, 90, t));
      if(t > 6 && s < 1030 && !lookBack && clock > (eruption.nextLook || 0)){ eruption.nextLook = clock + 11; lookBack = {from: clock, to: clock + 2.8, at: new T.Vector3()}; }
      if(s < 1040){ const q = track.side(s - gap - 6, 0, 7, P2); if(lookBack) lookBack.at.set(q.x, q.y, q.z); chasing(q.x, q.y, q.z); }
      // lava bombs, landing round the boat
      bombT -= dt; if(s < 1040 && bombT < 0){ bombT = rr(0.45, 0.9); bomb(); }
      // the ash cloud rolls down the slope behind you
      if(s < 1040){ const want = CARDIO.effortSpeed(S.level.row * 1.5, S.level.row), mine = S.row.v || 0; gap = clamp(gap + (mine - want) * dt, 2, 45);
        if(gap < 4 && clock > singe){ singe = clock + 5; gap = 16; kit.flash(1); cc.shake(0.5); kit.banner('Singed!', 'Keep going!', 'scary'); sfx.play('sizzle'); say('ash', 0.3); }
        threat.hidden = false; threat.textContent = 'Ash cloud ' + Math.round(gap) + ' m behind'; threat.dataset.hot = gap < 10 ? '1' : '0'; heartLevel = clamp((22 - gap) / 20, 0, 1);
        for(let k = per(170, dt); k > 0; k--){ const q = track.side(s - gap - rr(0, 25), rr(-20, 20), rr(0, 16), P1); cloud.add(q.x, q.y, q.z, F.tx * 5 + rr(-1, 1), rr(-0.5, 1.5), F.tz * 5 + rr(-1, 1), rr(3, 5), rr(8, 12), rr(16, 26), 0.95); }
        if(Math.random() < dt * 4){ const q = track.side(s - gap - rr(0, 10), rr(-14, 14), rr(1, 8), P1); fire.add(q.x, q.y, q.z, 0, rr(0, 2), 0, 0.8, rr(3, 6), 1, 0.8); } }   // glowing embers inside it
      else if(!threat.hidden){ threat.hidden = true; heartLevel = 0; kit.banner('You made it!', 'The ash settles over the basin', 'gold'); sfx.play('escape'); }
      const on = t < 120 && !(s > 1100 && s < 1140 && t > 20); if(!on) craterLight.intensity = 0; return on;
    });
  }
  const bombs = []; for(let k = 0; k < 8; k++){ const m = new T.Mesh(new T.IcosahedronGeometry(0.9, 0), new T.MeshStandardMaterial({color: 0x2a1408, emissive: 0xff5a10, emissiveIntensity: 1.6, flatShading: true})); m.visible = false; scene.add(m); bombs.push({m, live: false}); }
  function bomb(){ const b = bombs.find(o => !o.live); if(!b) return; const tg = track.side(boatS() + rr(12, 50), rr(-9, 9), 0, {}), T0 = rr(2.2, 3), g = 22, from = craterTop.clone().add(new T.Vector3(rr(-5, 5), 4, rr(-5, 5)));
    b.live = true; b.t = 0; b.T = T0; b.p0 = from; b.v = new T.Vector3((tg.x - from.x) / T0, (tg.y - from.y) / T0 + 0.5 * g * T0, (tg.z - from.z) / T0); b.g = g; b.tg = tg; b.m.visible = true; }
  function bombStep(dt){ for(const b of bombs){ if(!b.live) continue; b.t += dt; const t = b.t; b.m.position.set(b.p0.x + b.v.x * t, b.p0.y + b.v.y * t - 0.5 * b.g * t * t, b.p0.z + b.v.z * t); b.m.rotation.x += dt * 5;
    sparks.add(b.m.position.x, b.m.position.y, b.m.position.z, rr(-1, 1), rr(-1, 1), rr(-1, 1), 0.7, 0.7, 0.2, 0.9);
    if(t >= b.T){ b.live = false; b.m.visible = false; const p = b.tg; for(let k = 0; k < 40; k++) sparks.add(p.x, p.y + 0.3, p.z, rr(-5, 5), rr(5, 14), rr(-5, 5), rr(0.8, 1.6), 0.45, 0.1, 1); for(let k = 0; k < 10; k++) fire.add(p.x, p.y + 0.5, p.z, rr(-2, 2), rr(2, 6), rr(-2, 2), 1.2, 2, 0.5, 0.9);
      hear('sizzle', p.x, p.z); const d = Math.hypot(p.x - boat.position.x, p.z - boat.position.z); if(d < 14) cc.shake(0.4 * (1 - d / 14)); hear('thud', p.x, p.z); } } }
  // 7 · Geyser Basin
  function basinScene(){ kit.banner('Geyser Basin', 'Every stroke pumps the geyser', 'cute'); say('geyser', 3); gauge = 0.08; }
  // 8 · The Lift
  function launch(){
    if(vers.snatch){ snatch = {p: grab('ptero'), t: 0}; kit.banner('Taxi!', 'A pterosaur grabbed the boat', 'gold'); say('lift', 1); sfx.play('screech'); }
    else { const full = gauge > 0.85; kit.banner(full ? 'Full power!' : 'Geyser launch!', '', 'gold'); sfx.play('geyser', {vol: full ? 1.2 : 0.9}); say('lift', 1.2); liftOn = clock; liftFade = 1; cc.shake(full ? 0.7 : 0.45);
      for(let k = 0; k < (full ? 260 : 160); k++) spray.add(ventP.x + rr(-2, 2), ventP.y + rr(0, 3), ventP.z + rr(-2, 2), rr(-5, 5), rr(14, full ? 34 : 26), rr(-5, 5), rr(1.5, 3), rr(0.4, 0.9), 0.2, 0.9); }
    // two pterosaurs fly up alongside
    const pair = [grab('ptero'), grab('ptero')]; let t = 0;
    act(dt => { t += dt; const s = boatS(), on = s > VENT - 5 || s < 30; pair.forEach((p, i) => { const sd = i ? 1 : -1, q = track.side(on && s > VENT - 5 ? s + 4 : L + 4, sd * (9 + i * 3), 2 + Math.sin(clock * 1.5 + i) * 1.5, P1);
      p.g.position.set(q.x, q.y + (s < VENT ? 0 : 0), q.z); p.g.rotation.y = track.yawOf(F.tx, F.tz); p.g.rotation.x = -Math.atan(track.at(s, P2).slope) * 0.6; p.g.scale.setScalar(2.2); p.update(dt, 0.8, sd * 0.15); });
      if(t > 1 && t < 2 && Math.random() < 0.05) sfx.play('screech', {vol: 0.5});
      if(t > 9 || (s > 25 && s < 600)){ pair.forEach(p => give('ptero', p)); return false; } });
  }
  function splashdown(){ const p = track.at(0.5, {}); for(let k = 0; k < 220; k++) spray.add(p.x + rr(-2, 2), 40.2, p.z + rr(-2, 2), rr(-7, 7), rr(4, 15), rr(-7, 7), rr(1, 2.2), rr(0.4, 0.8), 0.2, 0.9);
    for(let k = 0; k < 4; k++) later(k * 0.25, () => ringAt(p.x, 40.08, p.z, 8 + k * 6)); sfx.play('splash', {vol: 1}); cc.shake(0.5); say('splash', 0.8); kit.banner('Splashdown!', 'Lap ' + laps.st.lap, 'cute'); }
  // ripples on the lake
  const rings = []; for(let k = 0; k < 12; k++){ const m = new T.Mesh(new T.RingGeometry(0.85, 1, 40).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({color: 0xe0fbff, transparent: true, opacity: 0, depthWrite: false})); m.visible = false; scene.add(m); rings.push({m, age: 9, life: 2, r: 1}); }
  function ringAt(x, y, z, r){ let o = rings[0]; for(const k of rings) if(k.age / k.life > o.age / o.life) o = k; o.m.position.set(x, y, z); o.r = r; o.age = 0; o.life = 2.4; }
  function quake(v){ cc.shake(v); sfx.play('rumble', {vol: v}); for(let k = 0; k < 10; k++){ const q = track.side(boatS() + rr(-10, 60), rr(-20, 20), 0, P1); smoke.add(q.x, groundAt(q.x, q.z) + 1, q.z, 0, rr(0.5, 1.5), 0, 3, 2, 5, 0.25); } }
  // light in the tunnel: a ring of light runs ahead with each stroke
  const lightRings = []; for(let k = 0; k < 4; k++){ const m = new T.Mesh(new T.TorusGeometry(1, 0.05, 6, 40), new T.MeshBasicMaterial({color: 0xa8f4ff, transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending, fog: false})); m.visible = false; scene.add(m); lightRings.push({m, s: 0, t: 9}); }
  let ringI = 0, tubeLight = 0;

  /* ---------- entering and leaving the tab ---------- */
  const boat = kit.boat, floatMats = kit.floats.map(f => f.material), mmapWrap = $('mmap');
  let inside = false, takeT = -99;
  function enter(){
    inside = true; scene.add(boat); kit.floats.forEach(f => { f.material = stoneHull; }); boat.add(glowLine);
    cc.reset(); planLap(laps.st.lap); prevS = laps.st.s; log('Course open');
  }
  function leave(){
    inside = false; kit.scene.add(boat); kit.floats.forEach((f, i) => { f.material = floatMats[i]; }); boat.remove(glowLine); boat.rotation.set(0, 0, 0);
    if(tagHid && kit.tags){ kit.tags[1].visible = true; tagHid = false; }
    (kit.rOwn || []).forEach(m => { m.visible = !m.userData.off; });
    threat.hidden = true; gaugeEl.classList.remove('on'); gaugeL.classList.remove('on'); flashEl.style.opacity = 0; S.circ = null;
  }

  /* ---------- every frame ---------- */
  // the moments that belong to places on the lap, for a boat that went from a to b
  function passCues(a, b){
    for(const c of cues) if(!c.done && passed(a, b, c.s)){ c.done = true; try{ c.fn(); }catch(e){ log('Cue error: ' + e.message + ' · ' + String(e.stack || '').split('\n')[1]); } }
    if(passed(a, b, 684)) fallsDrop();
    if(ph === 2 && !erupted && passed(a, b, TUBE1)) eruption();
    if(passed(a, b, 0.2) && a > L - 60) splashdown();
  }
  let last = 0, warm = 0, liftWas = false, rideWas = null, catches = 0;
  const TS = Number(new URLSearchParams(location.search).get('ts')) || 1;   // tests only: run time faster where frames are slow
  function frame(dt){
    dt *= TS; clock += dt; const t = clock, W = S.row, paused = !!(S.ride && S.ride.pAt);
    // build a creature now and then until all are made
    if(queue.length && (warm -= dt) < 0){ warm = 0.25; const [k, mk] = queue.shift(); try{ stock[k].push(mk()); }catch(e){ log('Creature build failed (' + k + '): ' + e.message); } }
    // the rower: pose from the real stroke; sparks and a glow on the lava at each catch
    const fpNow = !!(S.view && S.view.row === 'fp'), rs = kit.rowStep(paused ? 0 : dt, fpNow ? 1 : undefined), sNow = laps.st.s, inLift = sNow >= VENT - 0.5;
    kit.dressTick(t);
    if(rs.caught && W.v > 0.5 && !paused){ catches++; pulseT = t; waterU.uPulseS.value = sNow; waterU.uPulseT.value = t;
      const lava = LAVA(sNow) > 0.5 && !inLift;
      for(const x of [-0.3, 0.3]){ kit.sternWheel.localToWorld(P2v.set(x, -0.2, 0)); for(let k = 0; k < 9; k++) (lava ? sparks : spray).add(P2v.x, P2v.y, P2v.z, rr(-1.2, 1.2), rr(2, 5), rr(-1.2, 1.2), rr(0.5, 1), lava ? 0.22 : 0.2, 0.05, 1); }
      sfx.play(lava ? 'spark' : 'stroke', {vol: 0.8});
      if(sNow >= 1036 && sNow < VENT){ gauge = Math.min(1, gauge + 0.12); const vv = vents.slice().sort((a, b) => Math.hypot(a.x - boat.position.x, a.z - boat.position.z) - Math.hypot(b.x - boat.position.x, b.z - boat.position.z)).slice(0, 2);
        vv.forEach(p => { for(let k = 0; k < 40; k++) spray.add(p.x + rr(-0.4, 0.4), p.y + 0.4, p.z + rr(-0.4, 0.4), rr(-1, 1), rr(8, 16), rr(-1, 1), rr(1, 1.8), rr(0.3, 0.6), 0.1, 0.9); hear('steam', p.x, p.z, {vol: 0.5}); }); }
      if(sNow > TUBE0 && sNow < TUBE1){ const r = lightRings[ringI++ % lightRings.length]; r.s = sNow + 2; r.t = 0; sfx.play('chime', {n: 1 + (catches % 4) * 0.125}); }
    }
    // speed: your effort, except in the countdown, and the geyser carries you up whatever you do
    let v = W.who ? W.v : 0; if(inLift) v = 13 + (gauge > 0.85 ? 1.5 : 0);
    if(snatch && sNow > VENT - 12 && sNow < VENT) v = Math.max(v, 6);
    let before = prevS; laps.frame(dt, v, W.w); const s = laps.st.s; if(started){ started = false; before = s; }   // where the boat was last frame, so a jump still passes the moments on the way
    if(S.ride && laps.st.count > 0) { cc.reset(); }
    // the moments that belong to places on the lap
    passCues(before, s);
    for(let i = timers.length - 1; i >= 0; i--) if(t >= timers[i].at){ const f = timers[i].fn; timers.splice(i, 1); try{ f(); }catch(e){ log('Timer error: ' + e.message); } }
    for(let i = actors.length - 1; i >= 0; i--){ let keep; try{ keep = actors[i](paused ? 0 : dt); }catch(e){ keep = false; log('Scene error: ' + e.message + ' · ' + String(e.stack || '').split('\n')[1]); } if(keep === false) actors.splice(i, 1); }
    bombStep(paused ? 0 : dt);
    // the boat on the river, or in the air on the geyser
    const p = track.at(s + rs.surge * 0.9, P0); F.tx = p.tx; F.tz = p.tz;
    let bob = Math.sin(t * 1.3) * 0.03, roll = Math.sin(t * 0.9) * 0.015, pitch = -Math.atan(p.slope);
    if(s > 520 && s < 672){ bob += Math.sin(t * 5 + s * 0.6) * 0.09; roll += Math.sin(t * 3.7 + s * 0.3) * 0.05; }   // the rapids
    if(inLift){ roll = Math.sin(t * 2) * 0.05; pitch *= 0.5; }
    if(snatch){ snatch.t += dt; const q = snatch.p; const up = sNow > VENT - 10 || sNow < 5; q.g.position.set(p.x, p.y + (up ? 3.4 : 30), p.z); q.g.rotation.y = track.yawOf(p.tx, p.tz); q.g.scale.setScalar(2.6); q.update(dt, 1, 0); if(sNow < VENT - 12 && sNow > 30){ give('ptero', q); snatch = null; } }
    boat.position.set(p.x, p.y + bob, p.z); boat.rotation.order = 'YXZ'; boat.rotation.set(-pitch, track.yawOf(p.tx, p.tz), roll);
    glowLine.visible = LAVA(s) > 0.3 && !inLift; glowLine.material.opacity = 0.6 + 0.3 * Math.sin(t * 4);
    // the geyser's column
    const lp = inLift ? clamp((s - (VENT - 2)) / (L - VENT + 2), 0, 1) : liftOn > 0 && s < 40 ? 1 : 0;
    if(!inLift && liftFade > 0 && s < 200) liftFade = Math.max(0, liftFade - dt * 0.6); if(snatch) liftFade = 0;
    colMat.uniforms.uUpTo.value = Math.max(0.02, lp + 0.02); colMat.uniforms.uFade.value = liftFade; colMat.uniforms.uTime.value = t; column.visible = liftFade > 0.01;
    if(inLift && !snatch) for(let k = per(220, dt); k > 0; k--){ const q = liftPath.getPointAt(clamp(lp * rnd(), 0, 1)); spray.add(q.x + rr(-1.5, 1.5), q.y + rr(-1, 1), q.z + rr(-1.5, 1.5), rr(-3, 3), rr(-2, 4), rr(-3, 3), rr(1, 2), rr(0.5, 1), 0.2, 0.7); }
    // the volcano: smoke always, thicker as it wakes, and the pressure gauge in the basin
    const moodNow = ph === 0 ? (lapNo > 4 && s < 300 ? 'dawn' : 'quiet') : ph === 1 ? 'rumble' : ph === 2 ? (erupted || s > TUBE1 ? 'erupt' : 'rumble') : 'after';
    moodStep(MOODS[moodNow], Math.min(1, dt * (moodNow === 'erupt' ? 0.8 : 0.15))); moodApply();
    if(Math.random() < dt * (3 + cur.smoke * 10)) smoke.add(craterTop.x + rr(-6, 6), craterTop.y + 2, craterTop.z + rr(-6, 6), rr(-1, 1) + 1.5, rr(4, 7), rr(-1, 1), rr(16, 26), rr(10, 16), rr(40, 70), 0.35 + cur.smoke * 0.5);
    if(cur.ash > 0.05) for(let k = per(cur.ash * 160, dt); k > 0; k--){ const q = cam.position; ash.add(q.x + rr(-30, 30), q.y + rr(4, 18), q.z + rr(-30, 30), rr(-0.4, 0.4), -rr(0.8, 1.6), rr(-0.4, 0.4), rr(6, 10), 0.14, 0.12, 0.8); }
    if(ph === 1 && Math.random() < dt / 16) quake(0.35);
    if(s > 1036 && s < VENT){ gauge = Math.max(0.08, gauge - dt * 0.015); } else if(!inLift) gauge = Math.max(0, gauge - dt * 0.4);
    const gOn = s > 1036 && s < VENT + 5; gaugeEl.classList.toggle('on', gOn); gaugeL.classList.toggle('on', gOn); gaugeEl.firstChild.style.height = Math.round(gauge * 100) + '%';
    // the lake's pterosaurs, circling high over the crater
    if(circlers.length < 3 && stock.ptero.length > 2){ const p2 = grab('ptero'); circlers.push({p: p2, a: rr(0, TAU), r: rr(55, 90), h: rr(70, 95), w: rr(0.05, 0.09)}); }
    circlers.forEach(c => { c.a += c.w * dt; const x = LK.x + Math.cos(c.a) * c.r, z = LK.z + Math.sin(c.a) * c.r * 0.7; c.p.g.position.set(x, c.h + Math.sin(t * 0.3 + c.r) * 4, z); c.p.g.rotation.y = Math.atan2(Math.sin(c.a), -Math.cos(c.a) * 0.7) + Math.PI; c.p.g.scale.setScalar(2.4); c.p.update(dt, Math.sin(t * 0.4 + c.r) > 0.6 ? 0.6 : 0, -0.35); });
    // lights: the sun's shadows follow the boat; the lava glows on the banks; the tunnel is lit by your strokes
    sun.target.position.set(boat.position.x, boat.position.y, boat.position.z); sun.position.copy(sun.target.position).addScaledVector(cur.dir, 120);
    const lava = LAVA(s), inTube = s > TUBE0 - 3 && s < TUBE1 + 3;
    lavaLight.position.set(p.x + p.tx * 5, p.y + 2.5, p.z + p.tz * 5); lavaLight.intensity = lerp(lavaLight.intensity, (inLift ? 0 : lava) * (inTube ? 9 : 4 + cur.stars * 4), Math.min(1, dt * 3));
    let rl = 0; lightRings.forEach(r => { r.t += dt; const on = r.t < 1.6; r.m.visible = on; if(!on) return; const sp = r.s + r.t * 16, q = track.at(sp, P1); r.m.position.set(q.x, q.y - 0.5, q.z); r.m.rotation.set(0, track.yawOf(q.tx, q.tz), 0); r.m.scale.set(q.half + 1.1, 7.4, 1); r.m.material.opacity = 0.9 * (1 - r.t / 1.6); if(1 - r.t / 1.6 > rl){ rl = 1 - r.t / 1.6; ringLight.position.set(q.x, q.y + 3, q.z); } });
    ringLight.intensity = inTube ? rl * 14 : 0;
    if(paintings[0].visible){ let near = 0; for(const r of lightRings) if(r.t < 1.6) for(const m of paintings){ const q = track.at(r.s + r.t * 16, P1); near = Math.max(near, (1 - r.t / 1.6) * smooth(12, 2, Math.hypot(m.position.x - q.x, m.position.z - q.z))); }
      paintMat.opacity = lerp(paintMat.opacity, 0.3 + 0.65 * near, Math.min(1, dt * 8)); }
    // particles and glow-worms
    pools.forEach(q => q.step(paused ? 0 : dt));
    if(inTube || track.ahead(s, TUBE0) < 120){ worms.clear(); for(const w of wormPts){ const d = track.ahead(s - 20, 0); worms.add(w[0], w[1], w[2], 0, 0, 0, 1, 0.16, 0.16, 0.55 + 0.45 * Math.sin(t * 2 + w[3])); } worms.ps.forEach(q => { q.age = 0.5; }); } else worms.clear();
    worms.step(0);
    rings.forEach(o => { o.age += dt; const k = o.age / o.life; o.m.visible = k < 1; if(k < 1){ o.m.scale.setScalar(o.r * (0.2 + 0.8 * k)); o.m.material.opacity = 0.6 * (1 - k); } });
    // the camera: chase or first person, with a few moments of its own
    const fp = fpNow;
    (kit.rOwn || []).forEach(m => { m.visible = !fp && !m.userData.off; });   // your own head and back stay out of your first-person view; the hands stay
    let take = null;
    const kLift = inLift ? smooth(VENT - 2, VENT + 10, s) : s < 14 && liftFade > 0 ? 1 - smooth(4, 14, s) : 0;
    // the lift: first from the basin floor beside the vent, watching the column throw the boat up; then from high behind, as the lake opens below
    if(kLift > 0.001 && !fp){ const v0 = track.at(VENT, P1), up = s < 600 ? 1 : smooth(1149, 1160, s);
      const lx = v0.x - v0.tx * 24 - v0.rx * 16, lz = v0.z - v0.tz * 24 - v0.rz * 16, ly = Math.max(v0.y + 3, groundAt(lx, lz) + 2);
      const m = track.at(s, P2), hx = boat.position.x - m.tx * 15, hz = boat.position.z - m.tz * 15, hy = boat.position.y + 7;
      take = {pos: P3v.set(lerp(lx, hx, up), lerp(ly, hy, up), lerp(lz, hz, up)), look: P4v.set(boat.position.x + m.tx * 12 * up, boat.position.y + 1 - 5 * up, boat.position.z + m.tz * 12 * up), fov: lerp(50, 64, up), k: kLift}; }
    const kFall = !fp ? smooth(650, 662, s) * (1 - smooth(688, 694, s)) : 0;
    if(kFall > 0.001){ const m = track.at(704, P1); take = {pos: P3v.set(m.x, m.y + 2.6, m.z), look: P4v.set(boat.position.x, boat.position.y + 1, boat.position.z), fov: 58, k: kFall}; }
    const kErupt = !fp && erupted ? smooth(0, 0.6, t - takeT) * (1 - smooth(3.6, 5, t - takeT)) : 0;
    if(kErupt > 0.001){   // from the far side of the boat, so the boat is in front and the volcano blows behind it
      let dx = boat.position.x - craterTop.x, dz = boat.position.z - craterTop.z; const dl = Math.hypot(dx, dz) || 1; dx /= dl; dz /= dl;
      const cx = boat.position.x + dx * 16, cz = boat.position.z + dz * 16, cy = Math.max(boat.position.y + 3, groundAt(cx, cz) + 2);
      take = {pos: P3v.set(cx, cy, cz), look: P4v.set(cx - dx * 50, cy + 14, cz - dz * 50), fov: 64, k: kErupt}; }
    // the rex chase: now and then a look back from in front of the boat
    const kBack = !fp && lookBack ? smooth(lookBack.from, lookBack.from + 0.4, t) * (1 - smooth(lookBack.to - 0.5, lookBack.to, t)) : 0;
    if(lookBack && t > lookBack.to) lookBack = null;
    if(kBack > 0.001 && lookBack.at.lengthSq() > 0){ take = {pos: P3v.set(boat.position.x + F.tx * 8 + F.tz * 3, boat.position.y + 3.2, boat.position.z + F.tz * 8 - F.tx * 3), look: P4v.copy(boat.position).lerp(lookBack.at, 0.6), fov: 62, k: kBack}; }
    const under = vers.ford === 1 && s > 395 && s < 440, chaseBack = threat.hidden ? 9.5 : 13;
    // the cinematic camera: a director picks the shots; the course's own moments above still take over from it
    const cine = !fp && S.view && S.view.row === 'cine'; let base = null, cut = false;
    const tag = kit.tags && kit.tags[1]; if(tag && cine){ tag.visible = false; tagHid = true; } else if(tag && tagHid){ tag.visible = true; tagHid = false; }   // close-ups: your name stays in the corner box
    if(cine){ for(let i = spots.length - 1; i >= 0; i--) if(clock > spots[i].until) spots.splice(i, 1);
      base = cineDir.step({clock: t, dt, s, v, at: track.side, ahead: track.ahead, scale: 1.3, sprint: SECTORS[laps.secOf(s)].effort === 'Sprint', narrow: inTube || under || track.at(s, halfQ).half < 7,
        spots, orbit: t - lapAt < 5 && s < 300, chaser: t - chaserT < 0.4 ? chaserAt : null}); cut = base.cut; }
    const be = kit.boatEye, eye = fp && be ? (boat.updateMatrixWorld(), boat.localToWorld(P5v.set(0, be.y, lerp(0.05, be.z, 0.7) + 0.06))) : null;   // the rower's eyes, as in the duo ride
    cc.update(dt, {x: boat.position.x, y: boat.position.y, z: boat.position.z, tx: F.tx, tz: F.tz, fp, eye, back: under ? 7 : inTube ? 7.5 : chaseBack, high: under ? 1.9 : inTube ? 2.6 : 3.4, lookY: under ? 2.2 : 0, fov: fp ? 74 + clamp((v - 5) / 13, 0, 1) * 14 : inLift ? 60 : 55 + clamp(v - 6, 0, 8), take, base, snap: cut, minY: boat.position.y + 0.8});
    // keep the chase camera out of the tunnel's roof and the ground
    if(!fp && !take){ const gy = groundAt(cam.position.x, cam.position.z) + 1.2; if(cam.position.y < gy && !inTube) cam.position.y = gy; }
    sky.position.copy(cam.position);
    waterU.uTime.value = t; fallU.uTime.value = t; waterU.uBoat.value.copy(boat.position); waterU.uWake.value = clamp(v / 5, 0, 1); waterU.uHeat.value = 1 + cur.glow.r * 0.4;
    // the stroke's glow on the gauge of how fast the river moves past
    sfx.wind(inLift ? 14 : v); sfx.heartbeat(heartLevel, performance.now());
    glare = Math.max(0, glare - dt * 0.5); flashEl.style.opacity = (glare * glare).toFixed(3);
    // draw
    const w = R.domElement.clientWidth, h = R.domElement.clientHeight;
    if(R.domElement.width !== Math.round(w * R.getPixelRatio()) || R.domElement.height !== Math.round(h * R.getPixelRatio())) R.setSize(w, h, false);
    cam.aspect = w / h; cam.updateProjectionMatrix();
    const scale = R.domElement.height / (2 * Math.tan(cam.fov * Math.PI / 360)); [...pools, worms].forEach(q => { q.mat.uniforms.uScale.value = scale; });
    R.setScissorTest(false); R.setViewport(0, 0, w, h); R.setClearColor(0x000000); R.clear(); R.render(scene, cam); R.setScissorTest(true);
    // speech bubbles, the mini map
    try{ kit.CHAT.tick(dt); kit.CHAT.mark({kind: fp ? 'fp' : 'chase', lane: 'row'}, cam, 0, 0, w, h, h); kit.CHAT.place(); }catch(e){}
    map.draw(s, t);
    prevS = s;
  }
  const P2v = new T.Vector3(), P3v = new T.Vector3(), P4v = new T.Vector3(), P5v = new T.Vector3();
  const halfQ = {}; let tagHid = false;
  planLap(1);
  // for tests: jump the boat to s on a lap (the moments between where it was and s still happen if the jump is under 200 m)
  const go = (s, lap) => { if(lap && lap !== laps.st.lap){ laps.st.lap = lap; planLap(lap); prevS = laps.st.s; }
    // forward jumps pass every moment on the way, a few metres at a time
    let from = prevS; const total = track.ahead(from, s); if(total < 600) for(let d = 0; d < total; d += 50){ const to = track.wrap(from + Math.min(50, total - d)); passCues(from, to); from = to; }
    laps.st.s = s; prevS = s; cc.reset(); cineDir.reset(); return 'at ' + s + ' lap ' + laps.st.lap; };
  return {enter, leave, frame, scene, track, laps, api: {get ph(){ return ph; }, get vers(){ return vers; }, get shot(){ return cineDir.shot; }, spots, cam, cc, planLap, eruption, launch, stock, actors, groundAt, go}};
}
