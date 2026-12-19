/* Ember River: one rower, a lava river round a volcano, dinosaurs, and a geyser that throws you back up to the start.
   The lap: a crater lake high up, a gorge where water meets lava, a ford of longnecks, lava rapids and a fall, a lava tube,
   a T-rex on a black-sand coast, a basin of geysers, and the flight back to the lake. The volcano builds over four laps:
   quiet, rumbling, eruption, aftermath. Built from the cardio page's own pieces (the kit) and the shared circuit code. */
import {EFFORT, clamp, lerp, smooth, monotone, linear, makeTrack, trackField, particles, makeLaps, miniMap, chaseCam, fmt, director, lensPull} from './circuit.js';
import {skyVisitors} from './sky-visitors.js';

export default function emberRiver(kit){
  const {T, R, S, CARDIO, sculpt, ball, tube, barrel, spike, dot, coat, shade, tint, eyePair, hide: sharedHide, membrane: sharedWing, glowM, quad, sfx} = kit;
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
    {name: 'Sky Ride', from: 1142, effort: '', color: '#ffffff', dash: true, say: 'Hold on!'}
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
  // Keep the strike fixed on the horizon even when the chase camera turns.
  skyU.squall = {value:0};
  skyU.strike = {value:0};
  skyU.boltDir = {value:new T.Vector2(1,0)};
  skyU.boltSeed = {value:0};
  const skyDome = new T.Mesh(new T.SphereGeometry(2000, 32, 16), new T.ShaderMaterial({
    side: T.BackSide, depthWrite: false, fog: false, uniforms: skyU,
    vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      uniform vec3 top, hor, sunDir, sunCol, glow, vdir; uniform float stars, haze, time; varying vec3 vD;
      float hash(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      uniform float squall, strike, boltSeed;
      uniform vec2 boltDir;
      float zig(float h){
        float i = floor(h);
        return mix(hash(vec3(i,boltSeed,1.0)),hash(vec3(i+1.0,boltSeed,1.0)),fract(h))-0.5;
      }
      float arc(float x,float h){
        float centre = 0.088*zig(h*18.0)+0.036*zig(h*57.0)+0.013*zig(h*193.0);
        float fork = max(0.0,0.26-h);
        float trunk = abs(x-centre);
        float branch = abs(x-centre+fork*(0.62+0.45*zig(h*32.0)));
        float core = exp(-trunk*480.0)+0.54*exp(-branch*750.0)*smoothstep(0.1,0.22,h);
        return (core+0.11*exp(-trunk*58.0))*smoothstep(0.02,0.12,h)*(1.0-smoothstep(0.27,0.4,h));
      }
      float billow(vec2 p){
        vec2 i = floor(p), u = fract(p);
        u = u*u*(3.0-2.0*u);
        return mix(mix(hash(vec3(i,1)), hash(vec3(i+vec2(1,0),1)), u.x),
                   mix(hash(vec3(i+vec2(0,1),1)), hash(vec3(i+1.0,1)), u.x), u.y);
      }
      void main(){
        vec3 d = normalize(vD); float h = d.y;
        vec3 col = mix(hor, top, smoothstep(-0.02, 0.28 + haze * 0.24, h));
        col = mix(col, hor * 0.5, 1.0 - smoothstep(-0.25, 0.0, h));
        float sd = max(dot(d, normalize(sunDir)), 0.0);
        col += sunCol * (pow(sd, 6.0) * 0.25 + pow(sd, 80.0) * 0.5) * (1.0 - haze * 0.6);
        col = mix(col, sunCol * 3.0, smoothstep(0.9988, 0.9994, sd) * (1.0 - haze * 0.7));
        vec2 vd2 = normalize(vdir.xz); float tv = max(dot(normalize(d.xz + 1e-4), vd2), 0.0);
        col += glow * pow(tv, 6.0) * exp(-max(h, 0.0) * 4.0);   // the volcano lights the sky above it
        if(h > 0.0){
          float rise = smoothstep(0.0,0.16,h);
          if(stars > 0.01){
            float st = hash(floor(d * 260.0));
            col += vec3(step(0.997, st) * (0.7 + 0.3 * sin(time * 2.0 + st * 5000.0)) * stars * rise);
            // Folded curtains of green and violet behind the ash.
            float a = atan(d.z,d.x);
            float band = h-0.19-0.055*sin(3.0*a+time*0.14)-0.035*sin(8.0*a-time*0.22);
            float rays = billow(d.xz*65.0+time*0.18);
            col += mix(vec3(0.02,0.93,0.72),vec3(0.46,0.12,0.94),smoothstep(0.0,0.17,band))
              * stars * rise * smoothstep(-0.04,0.02,band) * exp(-abs(band)*8.0) * (0.4+rays);
          }
          vec2 p = d.xz / (h+0.09) * vec2(0.95,1.5) + time*vec2(0.018,0.006);
          float n = 0.54*billow(p) + 0.27*billow(p*2.13+4.0) + 0.13*billow(p*4.3) + 0.06*billow(p*9.0);
          float cover = smoothstep(0.47,0.62,n+haze*0.075);
          vec3 underside = mix(top*0.58,hor*0.7,0.52) + glow*0.34;
          vec3 rim = sunCol*(0.85+pow(sd,8.0)*1.6)*(1.0-stars);
          col = mix(col,mix(rim,underside,smoothstep(0.48,0.73,n)),cover*rise*0.88);
          if(squall>0.001){
            // A low blue-grey shelf rolls over the last band of amber light.
            vec2 front = d.xz*5.0/(h+0.42)+time*vec2(0.095,-0.028);
            float fold = billow(front)*0.64+billow(front*2.8)*0.24+n*0.12;
            float lip = h+0.19*(fold-0.5)+squall*0.11;
            float density = smoothstep(0.18,0.31,lip)*smoothstep(0.0,0.42,squall);
            vec3 slate = mix(vec3(0.023,0.026,0.066),vec3(0.21,0.24,0.35),smoothstep(0.22,0.85,fold));
            slate += vec3(0.72,0.26,0.06)*exp(-abs(lip-0.215)*21.0);
            col = mix(col,slate,density);
            if(strike>0.001 && dot(d.xz,boltDir)>0.76){
              float x = dot(d.xz,vec2(-boltDir.y,boltDir.x));
              float halo = exp(-x*x*48.0-(h-0.29)*(h-0.29)*34.0);
              col += strike*smoothstep(0.76,0.86,dot(d.xz,boltDir))*vec3(0.56,0.78,1.0)*(halo*(0.28+fold)+arc(x,h)*5.0);
            }
          }
        }
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  }));
  skyDome.frustumCulled = false; skyDome.renderOrder = -1; scene.add(skyDome);
  const hemi = new T.HemisphereLight(0xfff0dd, 0x4a3324, 1); scene.add(hemi);
  const sun = new T.DirectionalLight(0xffffff, 2.4); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, {left: -30, right: 30, top: 30, bottom: -30, near: 1, far: 220}); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.04;
  scene.add(sun, sun.target);
  // A broad opposing light keeps the shaded side of the animals readable.
  const rim = new T.DirectionalLight(0xb3eaff, 1);
  scene.add(rim);
  const lavaLight = new T.PointLight(0xff6a20, 0, 34, 1.4); scene.add(lavaLight);   // the glow of the lava on the banks and the boat
  const ringLight = new T.PointLight(0x9ff0ff, 0, 30, 1.6); scene.add(ringLight);    // the light of your stroke in the tunnel
  const C = h => new T.Color(h);
  const MOODS = {
    quiet: {top: C(0x3f86d8), hor: C(0xffd6a8), sun: C(0xffe2b8), dir: new T.Vector3(-0.4, 0.62, -0.5), sunI: 2.6, hs: C(0xe6efff), hg: C(0x5a4030), hi: 1.0, fog: C(0xd7c7b0), near: 160, far: 1250, stars: 0, haze: 0.05, glow: C(0x220800), exp: 1.0, smoke: 0.25, ash: 0},
    rumble: {top: C(0x5b6178), hor: C(0xe09058), sun: C(0xff9a58), dir: new T.Vector3(0.5, 0.2, -0.75), sunI: 1.9, hs: C(0xffc49a), hg: C(0x4a2a20), hi: 0.85, fog: C(0xb07a58), near: 110, far: 900, stars: 0, haze: 0.45, glow: C(0x5a1a04), exp: 1.05, smoke: 0.7, ash: 0},
    storm: {top: C(0x251a3d), hor: C(0xd14232), sun: C(0xff6141), dir: new T.Vector3(0.3, 0.32, -0.9), sunI: 1.8, hs: C(0xb5a2e6), hg: C(0xa43225), hi: 1.05, fog: C(0x963f49), near: 55, far: 710, stars: 0, haze: 0.73, glow: C(0xc62208), exp: 1.14, smoke: 0.9, ash: 0.24},
    erupt: {top: C(0x140808), hor: C(0x8a2a10), sun: C(0xff5a24), dir: new T.Vector3(0.3, 0.25, -0.9), sunI: 1.1, hs: C(0xff7a4a), hg: C(0x2a0a06), hi: 0.75, fog: C(0x3a140c), near: 60, far: 620, stars: 0, haze: 0.9, glow: C(0xff3a08), exp: 1.25, smoke: 1, ash: 1},
    after: {top: C(0x060625), hor: C(0x213267), sun: C(0x9fb0ff), dir: new T.Vector3(-0.45, 0.5, -0.7), sunI: 1.2, hs: C(0x8096ec), hg: C(0x2a1410), hi: 0.88, fog: C(0x22346a), near: 90, far: 820, stars: 0.72, haze: 0.28, glow: C(0x8a2008), exp: 1.35, smoke: 0.55, ash: 0.6},
    dawn: {top: C(0x4a6fb0), hor: C(0xffb07a), sun: C(0xffb880), dir: new T.Vector3(-0.6, 0.18, -0.75), sunI: 2.1, hs: C(0xffd8c0), hg: C(0x4a3028), hi: 0.95, fog: C(0xe0b498), near: 130, far: 1100, stars: 0.05, haze: 0.2, glow: C(0x3a1004), exp: 1.05, smoke: 0.3, ash: 0}
  };
  const cur = {}; for(const k in MOODS.quiet){ const v = MOODS.quiet[k]; cur[k] = v.clone ? v.clone() : v; }
  function moodStep(tg, k){ for(const key in cur){ const a = cur[key], b = tg[key]; if(a.isColor) a.lerp(b, k); else if(a.isVector3) a.lerp(b, k).normalize(); else cur[key] = lerp(a, b, k); } }
  const moonlight = C(0x75cdff), skylight = C(0x97dfff), emberLight = C(0xff6a30);
  const afterglow = {value:0}, paradise = {value:1};
  const burnSites = [], burnLevel = {value:0};
  function moodApply(s){
    const cave = smooth(TUBE0-6,TUBE0+12,s)*(1-smooth(TUBE1-12,TUBE1+5,s));
    skyU.top.value.copy(cur.top); skyU.hor.value.copy(cur.hor); skyU.sunDir.value.copy(cur.dir); skyU.sunCol.value.copy(cur.sun); skyU.stars.value = cur.stars; skyU.haze.value = cur.haze; skyU.glow.value.copy(cur.glow);
    hemi.color.copy(cur.hs).lerp(moonlight,cave*0.55);
    hemi.groundColor.copy(cur.hg).lerp(emberLight,0.36*LAVA(s));
    hemi.intensity = (cur.hi+0.24+cur.stars*0.5)*(1-cave*0.58);
    const cloudShade = skyU.squall.value;
    sun.color.copy(cur.sun); sun.intensity = cur.sunI*(1.18-cave)*(1-0.34*cloudShade);
    hemi.color.lerp(skylight,0.24*cloudShade);
    rim.position.set(-cur.dir.x,0.32,-cur.dir.z);
    rim.color.copy(skylight).lerp(emberLight,cur.haze*0.62).lerp(moonlight,Math.max(cave,cur.stars));
    rim.intensity = 0.72+cur.stars*0.76+cave*0.36;
    scene.fog.color.copy(cur.fog).lerp(cur.hor,0.26);
    scene.fog.near = cur.near*0.24; scene.fog.far = cur.far*(0.74-0.16*cloudShade);
    airU.strength.value = (1-cave)*(1-0.36*cloudShade);
    airU.mist.value.copy(cur.fog).lerp(cur.hs,0.38).lerp(moonlight,cur.stars*0.65);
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
  waterU.uAfter = afterglow;
  waterU.uParadise = paradise;
  waterU.uStrokeOrigin = {value:new T.Vector2()};
  waterU.uHeading = {value:new T.Vector2()};
  waterU.uRaftWake = {value:new T.Vector4()};
  waterU.uRaftHeading = {value:new T.Vector2()};
  waterU.uPedalT = {value:-99};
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
      uniform float uTime, uNight, uPulseS, uPulseT, uHeat, uWake, uAfter; uniform vec3 uSky, uSun, uSunCol, uBoat;
      uniform vec2 uStrokeOrigin, uHeading;
      uniform vec2 uRaftHeading;
      uniform vec4 uRaftWake;
      uniform float uPedalT;
      uniform float uParadise;
      varying float vS, vU, vLava, vCrust, vHalf; varying vec3 vTint, vW;
      #include <fog_pars_fragment>
      float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
      // Two spreading bow waves and a broken train of bubbles aft. The
      // raft and boat use their own heading, even on opposite sides of a bend.
      float hullTrail(vec2 delta,vec2 dir,float age,float width){
        float aft=-dot(delta,dir)+1.35;
        if(aft<0. || aft>19.)return 0.;
        float lateral=abs(dot(delta,vec2(-dir.y,dir.x)));
        float chop=vn(vW.xz*2.4+dir*uTime*1.9);
        float seam=abs(lateral-(width+.245*aft+.32*chop));
        float foam=(1.-smoothstep(.045,.33,seam))*(.42+.8*chop);
        float beat=1.-smoothstep(.05,.48,abs(aft-2.-age*8.));
        float churn=(1.-smoothstep(.2,width+.12*aft,lateral))*smoothstep(.47,.78,chop);
        return smoothstep(0.,1.2,aft)*(1.-smoothstep(3.,19.,aft))*
          (foam*(.68+.32*beat)+churn*(.56+.44*beat));
      }
      // Difference between the two closest seeds leaves a hot seam around each raft.
      vec2 plates(vec2 p){
        vec2 cell = floor(p), f = fract(p);
        float nearest = 8.0, second = 8.0, cooling = 0.0;
        for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){
          vec2 offset = vec2(float(x),float(y)), id = cell+offset;
          vec2 seed = vec2(h21(id),h21(id+31.7));
          vec2 d = offset+0.15+0.7*seed-f;
          float r = dot(d,d);
          if(r<nearest){second=nearest; nearest=r; cooling=seed.x;}
          else second=min(second,r);
        }
        return vec2(sqrt(second)-sqrt(nearest),cooling);
      }
      void main(){
        vec3 col;
        if(vLava > 0.01){
          vec2 p = vec2(vU*0.55,(vS-uTime*1.45)*0.37);
          float swirl = vn(p*0.78+vec2(0.0,-uTime*0.23));
          float grain = vn(p*6.5);
          float eddy = vn(p*2.6+vec2(4.1,-uTime*0.12));
          p += vec2(swirl, vn(p+5.3))*0.72 + (grain-0.5)*0.13 + vec2(0.19,-0.12)*(eddy-0.5);
          vec2 rock = plates(p);
          float edge = smoothstep(0.32,0.96,abs(vU)/max(vHalf,1.0));
          float cooling = vCrust + edge*0.44 + (swirl-0.5)*0.86 + rock.y*0.48 + (eddy-0.5)*0.38;
          float gap = mix(0.4,0.024,smoothstep(0.16,1.08,cooling));
          float aa = clamp(fwidth(rock.x),0.012,0.12);
          float crust = smoothstep(gap-aa,gap+aa,rock.x);
          float seam = 1.0-smoothstep(0.0,gap+0.04,rock.x);
          float core = clamp(seam*0.6+swirl*0.68+grain*0.12-edge*0.24,0.0,1.0);
          vec3 hot = mix(vec3(1.1,0.045,0.003),vec3(2.8,0.86,0.11),core*core)*uHeat;
          vec3 cold = vec3(0.054,0.034,0.046)*(0.28+grain*0.85+rock.y*0.5);
          float fracture = 1.0-smoothstep(0.0,0.045,abs(eddy+0.12*grain-0.55));
          cold += vec3(0.82,0.095,0.006)*fracture*(1.0-smoothstep(0.04,0.32,rock.x));
          cold += vec3(0.62,0.044,0.003)*exp(-max(rock.x-gap,0.0)*18.0);
          cold += uAfter*vec3(0.004,0.019,0.081)*(0.12+swirl*swirl+edge);
          vec3 lava = mix(hot,cold,crust*(1.0-0.48*smoothstep(0.12,0.42,gap)));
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
          // Shoals below the crater lake scatter from the bow and each oar stroke.
          if(vW.y>36. && bd<36.){
            vec2 water=q+vec2(dx,dz)*1.7-w*.62*exp(-bd*.32);
            float pulse=exp(-abs(bd-(t-uPulseT)*4.)*1.8);
            vec2 cell=water-vec2(t*.85,t*.27);
            float phase=floor(cell.y/4.)*5.;
            cell.y+=sin(cell.x*.46+phase)*.85+pulse*.44;
            cell.x+=sin(phase)*2.7;
            vec2 fish=mod(cell,vec2(7.,4.))-vec2(3.5,2.);
            fish.y+=.08*sin(fish.x*6.+t*6.)+fish.x*.26;
            float body=length(fish*vec2(1.34,5.2));
            float tail=max(abs(fish.x+.81)*4.,abs(fish.y)*4.+(fish.x+.91)*2.);
            float shade=(1.-smoothstep(.74,1.1,min(body,tail)))*(1.-smoothstep(12.,36.,bd));
            col*=1.-shade*.55*(1.-fr);
          }
          if(uParadise>0.0 && vW.y>0.5){
            vec2 pool = q*1.42+vec2(dx,dz)*3.1;
            float light = sin(pool.x+t*0.36)+sin(pool.y*1.3-t*0.42)+sin(dot(pool,vec2(0.8,1.1))+t*0.31);
            float caustic = 1.0-smoothstep(0.0,0.22,abs(light));
            vec3 shallows = vec3(0.005,0.37,0.44)+vec3(0.04,0.23,0.16)*caustic*exp(-bd*0.085);
            col = mix(col,shallows,uParadise*0.84*(1.0-fr));
          }
          if(uAfter>0.0){
            float age = max(0.0,t-uPulseT);
            float ring = abs(length(q-uStrokeOrigin)-age*3.5+dx*1.4);
            float behind = -dot(w,uHeading);
            float across = abs(dot(w,vec2(-uHeading.y,uHeading.x)));
            float wake = exp(-abs(across-0.55-0.32*behind+dz*2.0)*2.9)
              * smoothstep(-1.5,0.7,behind)*exp(-bd*0.18);
            float flecks = vn(q*4.0+vec2(dx,dz)*5.0);
            col += vec3(0.01,0.92,0.8)*uAfter*uWake*
              (wake*(0.3+flecks*flecks*1.8)+exp(-ring*4.0-age*1.3)+0.13*exp(-bd*0.6));
          }
          col += vec3(0.8) * uWake * exp(-bd * 0.5) * (0.5 + 0.5 * sin(bd * 3.0 - t * 6.0)) * 0.12 * (1.0 - uNight * 0.6);
        }
        if(uWake>0.){
          float froth=abs(vW.y-uBoat.y)<6. ? hullTrail(vW.xz-uBoat.xz,uHeading,uTime-uPulseT,.49) : 0.;
          if(uRaftWake.w>0. && abs(vW.y-uRaftWake.y)<6.)froth=max(froth,hullTrail(vW.xz-uRaftWake.xz,uRaftHeading,uTime-uPedalT,.95));
          col=mix(col,mix(vec3(.63,1.,.98),vec3(2.6,.81,.055),vLava),clamp(froth*uWake,0.,.94));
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
  const cinders = particles(T, scene, {n: 160, color: 0xffb438, add: true, soft: 0.65, drag: 0.25});
  const pools = [steam, smoke, ash, sparks, fire, spray, cloud, cinders];
  const per = (rate, dt) => { const x = rate * dt; return Math.floor(x) + (Math.random() < x % 1 ? 1 : 0); };   // how many to add this frame for so many a second

  /* ---------- plants and rocks: built once, placed once ---------- */
  const leafy = new T.MeshStandardMaterial({vertexColors: true, roughness: 0.9, flatShading: true});
  const dm = new T.Object3D();
  // Small domes ride the current, then collapse into a short spray of sparks.
  const boils = new T.InstancedMesh(new T.SphereGeometry(1,12,8),
    new T.MeshStandardMaterial({color:0x9a2406,emissive:0xff4606,roughness:0.26}),32);
  boils.frustumCulled = false;
  scene.add(boils);
  let boilTime = 0;
  function updateLava(s,dt){
    boils.count = 0;
    if(s<175 || s>1060) return;
    boilTime += dt;
    for(let i=Math.floor((s-10)/2);i<=(s+44)/2;i++){
      const period = 1.4+0.55*Math.sin(i*37);
      const phase = (boilTime/period+i*0.618)%1;
      const at = 2*i+phase*1.45*period;
      if(at<228 || at>1040 || (at>670 && at<692)) continue;
      const side = (i%2 ? 1 : -1)*(0.52+0.26*Math.sin(i*13.8));
      const q = track.side(at,side*HALF(at),0,P2);
      const size = (0.32+0.16*Math.sin(i*2.74))*smooth(0,0.44,phase)*(1-smooth(0.44,0.52,phase));
      if(size>0.01){
        dm.position.set(q.x,q.y-0.025,q.z);
        dm.rotation.set(0,0,0);
        dm.scale.set(size,size*0.73,size*1.15);
        dm.updateMatrix();
        boils.setMatrixAt(boils.count++,dm.matrix);
      }
      if(phase>=0.46 && phase-dt/period<0.46){
        for(let j=0;j<6;j++){
          const a = i+j*2.4;
          sparks.add(q.x,q.y+0.14,q.z,Math.sin(a)*0.9,1.7+j*0.54,Math.cos(a)*0.9,0.8,0.17,0.025,1);
        }
        cinders.add(q.x,q.y+0.12,q.z,0.6,1.9,0.25,2.7,0.12,0.03,0.95);
      }
    }
    boils.instanceMatrix.needsUpdate = true;
  }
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

  // Broken volcanic skyline beyond the island. Keep the shore and peaks in separate fog layers.
  for(let layer=0;layer<2;layer++){
    const verts = [], colors = [], faces = [];
    const low = C(layer ? 0x554968 : 0x235061), high = C(layer ? 0xb69498 : 0x718394);
    for(let i=0;i<=384;i++){
      const a = TAU*i/384, phase = a+layer*1.76;
      const h = 34+layer*32+65*Math.pow(0.5+0.5*Math.sin(phase*13),3)
        +15*Math.cos(phase*23)+8*Math.sin(phase*83);
      for(let j=0;j<=4;j++){
        const u = j/4, r = 455+layer*188+u*88+29*Math.sin(phase*11+u)+9*Math.sin(phase*57);
        verts.push(Math.cos(a)*r,-8+u*h,Math.sin(a)*r);
        colors.push(...low.clone().lerp(high,u*u).toArray());
        const k = i*5+j;
        if(i && j) faces.push(k-6,k-1,k,k-6,k,k-5);
      }
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(verts,3));
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    g.setIndex(faces);
    scene.add(new T.Mesh(g,new T.MeshLambertMaterial({flatShading:true,vertexColors:true,side:T.DoubleSide})));
  }
  {
    const pillars = [], palms = [], ferns = [];
    for(let i=0;i<220;i++){
      const s = 12+i*4.7, p = track.at(s,P0), side = i%2 ? 1 : -1;
      const basalt = (s>148 && s<270) || (s>510 && s<675);
      if(s>675 && s<875) continue;
      for(let j=0;j<5;j++){
        const offset = side*(p.half+(basalt ? 3 : 13)+j*1.55+2*Math.sin(i*2.1));
        const drift = basalt ? j : 5*Math.sin(i*14.23+j*3.71);
        const x = p.x+p.rx*offset+p.tx*drift, z = p.z+p.rz*offset+p.tz*drift, y = groundAt(x,z);
        if(y<1 || lakeQ(x,z)<1.04 || nearAt(x,z).e<2.5) continue;
        const wave = Math.sin(i*1.35+j*2.7);
        if(basalt) pillars.push({x,y:y-1,z,rot:i,sc:0.8+0.32*wave+j*0.19,tx:0.09*wave});
        else if(y<53 && Math.cos(i*0.83+j*2.3)>-0.55){
          const tall = j===4 || (j===2 && wave>0.6);
          (tall ? palms : ferns).push({x,y:y-0.2,z,rot:i+j,sc:(tall ? 1.4 : 0.92)+0.4*wave,tz:0.18*wave});
        }
      }
    }
    const columnGeo = sculpt([{geo:new T.CylinderGeometry(0.91,1.16,7,6),pos:[0,1,0],scl:[1,1,1],
      col:(p,n)=>n.y>0.8 ? 0x877473 : shade(0x262238,0x524257,(p.y+2)/7)}],leafy).geometry;
    scatter(columnGeo,leafy,pillars);
    const breeze = leafy.clone();
    breeze.onBeforeCompile = shader => {
      shader.uniforms.windTime = skyU.time;
      shader.uniforms.squall = skyU.squall;
      shader.uniforms.burnLevel = burnLevel;
      shader.uniforms.uAfter = afterglow;
      shader.vertexShader = 'uniform float windTime, uAfter, squall, burnLevel; varying vec3 leafGlow;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        vec2 anchor = instanceMatrix[3].xz;
        float gust = sin(dot(anchor,vec2(0.12,0.06))-windTime*1.6);
        float flutter = sin(windTime*3.6+position.z*1.4+anchor.y);
        float bend = max(position.y,0.0);
        gust += squall*(1.1+0.85*sin(dot(anchor,vec2(0.18,0.09))-windTime*3.4));
        flutter *= 1.0+squall;
        transformed.x += bend*(0.055*gust+0.012*flutter);
        transformed.z += bend*0.025*sin(windTime+anchor.x*0.2);
        transformed.y += length(position.xz)*0.055*flutter;
        // The painted red petals, light leaf ribs and cooler fronds each fluoresce differently.
        float pulse = 0.77+0.23*sin(dot(anchor,vec2(0.19,0.13))-windTime*1.45+position.y);
        float petal = smoothstep(0.44,0.85,color.r);
        float rib = smoothstep(0.09,0.52,color.g)*smoothstep(0.35,1.8,position.y);
        float variant = 0.5+0.5*sin(anchor.x*0.37+anchor.y*0.12);
        vec3 foliage = mix(vec3(0.01,0.94,0.64),vec3(0.18,0.09,1.0),variant);
        leafGlow = uAfter*pulse*(foliage*rib*rib*0.93 + petal*vec3(1.8,0.045,0.64));
        float heat = burnLevel*smoothstep(0.1,0.92,sin(anchor.x*0.27+anchor.y*0.33));
        vColor.rgb *= mix(vec3(1.0),vec3(0.42,0.16,0.1),heat);
        leafGlow += heat*vec3(0.92,0.085,0.004)*rib*(0.7+0.3*sin(windTime*7.0+anchor.y));
      `);
      shader.fragmentShader = 'varying vec3 leafGlow;\n'+shader.fragmentShader.replace(
        '#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += leafGlow;');
    };
    const vines = [];
    for(let i=0;i<3;i++){
      const x = 0.65+i*0.34, z = i*0.44-0.55;
      for(let j=0;j<5+i;j++){
        const knot = k=>[x+0.14*Math.sin(k+i),6.85-k*0.56,z+0.17*Math.cos(k)];
        const a = knot(j), b = knot(j+1);
        vines.push(tube(a,b,0.042,0.036,0x45642a,0),
          lb(...b,0.18,0.34,0.09,j%2 ? 0x72b831 : 0x298849,[0,i,j%2 ? 0.64 : -0.64]));
      }
    }
    const vinePalm = sculpt([{geo:PALM,pos:[0,0,0],scl:[1,1,1],col:0x489934},vines],leafy).geometry;
    // Preserve the original palm's painted trunk and fronds.
    vinePalm.attributes.color.array.set(PALM.attributes.color.array);
    scatter(vinePalm,breeze,palms).castShadow = false;
    scatter(CYCAD,breeze,ferns).castShadow = false;

    // Folded leaves with a raised central rib and drooping tips.
    const xyz = [], colors = [], faces = [];
    for(let i=0;i<10;i++){
      const angle = i*2.4, length = 1.8+0.62*Math.cos(i*3.1);
      const green = C([0x1a9951,0x60ba2f,0x098563,0x93cf37][i%4]);
      for(let j=0;j<=7;j++){
        const u = j/7, r = length*u, width = 0.46*Math.sin(Math.PI*u)**0.68;
        for(let k=-1;k<=1;k++){
          const h = (1.55+0.47*Math.sin(i*3.7))*Math.sin(u*2.25)+u*0.25-Math.abs(k)*width*0.44;
          const n = xyz.length/3;
          xyz.push(r*Math.sin(angle)+k*width*Math.cos(angle),h,r*Math.cos(angle)-k*width*Math.sin(angle));
          colors.push(...green.clone().multiplyScalar((0.24+u*0.86)*(k===0?1.3:0.72)).toArray());
          if(j && k>-1) faces.push(n-4,n-1,n,n-4,n,n-3);
        }
      }
    }
    const leaves = new T.BufferGeometry();
    leaves.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
    leaves.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    leaves.setIndex(faces);
    leaves.computeVertexNormals();
    const broad = breeze.clone();
    broad.onBeforeCompile = breeze.onBeforeCompile;
    broad.side = T.DoubleSide;
    const flowers = sculpt([-1,1].map(side=>{
      const top = [side*0.48,2.15+side*0.26,side*0.33];
      return [tube([0,0,0],top,0.055,0.032,0x75a32e,0),
        Array.from({length:7},(_,j)=>lb(top[0]+0.17*(j%2?1:-1),top[1]+j*0.12,top[2],
          0.15,0.35-j*0.022,0.115,j>4 ? 0xffc22e : j%2 ? 0xff4225 : 0xe81441,[0,0,j%2?-0.83:0.83]))];
    }),leafy).geometry;
    const clumps = [], blooms = [];
    for(let i=0;i<480;i++){
      const s = 5+i*2.36, side = i%2 ? 1 : -1;
      if((s>505 && s<875) || s>1035 || Math.sin(i*0.39)<-0.65) continue;
      const busy = s>275;
      const off = HALF(s)+(busy ? 5.5 : 2.4)+3.8*(1+Math.sin(i*7.7));
      const q = track.side(s,side*off,0,P0), y = groundAt(q.x,q.z);
      if(y<1.2 || lakeQ(q.x,q.z)<1.01 || nearAt(q.x,q.z).e<2.4) continue;
      const plant = {x:q.x,y:y-0.14,z:q.z,rot:i*2.4,sc:(busy ? 0.89 : 1.28)+0.36*Math.sin(i*5.1)};
      clumps.push(plant);
      if(s>92 && Math.sin(q.x*0.27+q.z*0.33)>0.35) burnSites.push({...plant,s});
      if(i%3===0) blooms.push(plant);
      // Low satellites fill out the bank without hiding the crossing animals.
      for(let j=0;j<4;j++){
        const a = i*1.37+j*2.4, r = 1.6+j*0.65;
        const x = plant.x+r*Math.cos(a), z = plant.z+r*Math.sin(a), h = groundAt(x,z);
        if(h<1.2 || lakeQ(x,z)<1.01 || nearAt(x,z).e<2) continue;
        clumps.push({x,y:h-0.13,z,rot:a,sc:0.6+0.24*Math.sin(a*4)});
      }
    }
    // Share the trunk transform and wind deformation so the crown stays attached.
    const crowns = leaves.clone().scale(1.12,0.72,1.12).translate(0.79,5.9,0);
    scatter(crowns,broad,palms).castShadow = false;
    scatter(leaves,broad,clumps).castShadow = false;
    scatter(flowers,breeze,blooms).castShadow = false;
  }

  // Apocalypse. The fire grows from the actual plant positions. Fade it at a
  // distance and keep it out of the camera's immediate foreground.
  const bankFire = new T.InstancedMesh(new T.PlaneGeometry(1,1),new T.ShaderMaterial({
    uniforms:{time:skyU.time,level:burnLevel},transparent:true,depthWrite:false,
    vertexShader:`
      varying vec2 vUv;
      varying float phase, strength;
      uniform float level;
      void main(){
        vec4 centre = modelViewMatrix*instanceMatrix[3];
        float d = -centre.z;
        phase = instanceMatrix[3].x*1.42;
        vUv = uv;
        strength = level*smoothstep(3.0,10.0,d)*(1.0-smoothstep(50.0,105.0,d));
        centre.xy += vec2(position.x*5.6+uv.y*0.86,uv.y*5.4)*instanceMatrix[0].x;
        gl_Position = projectionMatrix*centre;
      }`,
    fragmentShader:`
      uniform float time;
      varying vec2 vUv;
      varying float phase, strength;
      void main(){
        float y = vUv.y, t = time*4.3+phase-y*9.0;
        float x = vUv.x*2.0-1.0 + y*(0.14*sin(t)+0.065*sin(2.1*t));
        float tongues = 0.23*sin(14.0*x+t)+0.1*sin(29.0*x-t*1.6)+0.05*sin(52.0*x+t*2.2);
        float heat = 0.83-abs(x)-y*1.27+tongues*(0.4+y);
        float alpha = smoothstep(-0.08,0.09,heat)*smoothstep(0.0,0.09,y)*(1.0-smoothstep(0.68,0.98,y));
        vec3 flame = mix(vec3(1.65,0.045,0.002),vec3(3.8,1.34,0.08),smoothstep(0.0,0.58,heat));
        gl_FragColor = vec4(flame,alpha*strength);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  }),burnSites.length);
  burnSites.forEach((p,i)=>{
    dm.position.set(p.x,p.y,p.z);
    dm.rotation.set(0,0,0);
    dm.scale.setScalar(0.72+p.sc*0.66);
    dm.updateMatrix();
    bankFire.setMatrixAt(i,dm.matrix);
  });
  bankFire.frustumCulled = false;
  scene.add(bankFire);

  // Fireflies drift around fixed roosts. Keep their layout independent of the encounter RNG.
  const flyScale = {value:1};
  function makeFireflies(){
    const xyz = [], phases = [];
    let seed = 371;
    const rand = () => (seed=seed*16807%2147483647)/2147483647;
    for(let i=0;i<240;i++){
      const s = 4+i*4.7;
      if((s>510 && s<885) || (s>146 && s<264)) continue;
      const bank = (i%2 ? 1 : -1)*HALF(s)*(0.63+rand()*0.85);
      for(let j=0;j<16;j++){
        const p = track.side(s+rand()*8,bank+rand()*5-2.5,0,P0);
        xyz.push(p.x,Math.max(p.y,groundAt(p.x,p.z))+0.8+rand()**2*4.8,p.z);
        phases.push(rand()*TAU,rand());
      }
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
    g.setAttribute('phase',new T.Float32BufferAttribute(phases,2));
    const m = new T.ShaderMaterial({
      uniforms:{time:skyU.time, power:afterglow, size:flyScale},
      transparent:true,depthWrite:false,blending:T.AdditiveBlending,
      vertexShader:`
        attribute vec2 phase;
        uniform float time, power, size;
        varying float intensity, hue;
        void main(){
          float t = time*(0.62+phase.y*0.52)+phase.x;
          vec3 p = position + vec3(sin(t)*1.16,0.49*sin(1.7*t),cos(t*0.86));
          vec4 eye = modelViewMatrix*vec4(p,1.0);
          float d = -eye.z;
          intensity = power*smoothstep(2.0,6.0,d)*(1.0-smoothstep(26.0,56.0,d))
            *(0.14+0.86*pow(0.5+0.5*sin(t*2.7),2.0));
          hue = phase.y;
          gl_Position = projectionMatrix*eye;
          gl_PointSize = clamp(size*(0.34+phase.y*0.23)/max(1.0,d),4.0,26.0);
        }`,
      fragmentShader:`
        varying float intensity, hue;
        void main(){
          vec2 p = gl_PointCoord*2.0-1.0;
          float r = dot(p,p);
          vec3 light = mix(vec3(0.15,1.0,0.84),vec3(1.0,0.87,0.22),smoothstep(0.4,0.6,hue));
          gl_FragColor = vec4(light,intensity*(exp(-r*6.0)*0.47+exp(-r*65.0)*1.6));
        }`
    });
    return new T.Points(g,m);
  }
  const fireflies = makeFireflies();
  scene.add(fireflies);

  // Paradise: falling water follows a parabolic arc from the cliff to the pool.
  // The vertical texture coordinate is flight time, so the streams stretch as they fall.
  const cascades = new T.Group(), plungePools = [];
  scene.add(cascades);
  const waterfall = new T.ShaderMaterial({
    transparent:true, depthWrite:false, side:T.DoubleSide,
    uniforms:{time:skyU.time, power:paradise},
    vertexShader:`
      varying vec2 flow;
      void main(){
        flow = uv;
        gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0);
      }`,
    fragmentShader:`
      uniform float time, power;
      varying vec2 flow;
      void main(){
        float v = flow.y-time;
        float x = flow.x+0.012*sin(v*13.0+flow.x*18.0);
        float strands = sin(x*42.0+sin(v*5.0))+0.5*sin(x*93.0+v*11.0);
        float froth = 0.5+0.5*sin(v*21.0+sin(x*34.0+v*4.0)*2.0);
        float white = smoothstep(-0.48,1.52,strands*0.61+froth*0.75);
        float edge = 1.0-smoothstep(0.36,0.5,abs(x-0.5));
        gl_FragColor = vec4(mix(vec3(0.035,0.52,0.72),vec3(1.36,1.63,1.65),white),
          power*edge*(0.56+0.44*white));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  waterfall.forceSinglePass = true;
  function cascade(top,base,width){
    const g = new T.PlaneGeometry(1,1,12,22), {position,uv} = g.attributes;
    const dx = base.x-top.x, dz = base.z-top.z, span = Math.hypot(dx,dz);
    const duration = Math.sqrt(2*(top.y-base.y)/9.81);
    for(let i=0;i<position.count;i++){
      const u = uv.getX(i), t = 1-uv.getY(i);
      const across = (u-0.5)*width*(0.88+0.33*t*t);
      const run = t*(1+0.045*Math.sin(u*27)+0.08*Math.cos(u*6.28));
      position.setXYZ(i,top.x+dx*run-dz*across/span,lerp(top.y,base.y-0.24,t*t),top.z+dz*run+dx*across/span);
      uv.setY(i,t*duration);
    }
    cascades.add(new T.Mesh(g,waterfall));
    plungePools.push({...base,width,nx:-dz/span,nz:dx/span});
  }
  for(const [s,side,width] of [[162,-1,6],[181,1,7],[198,-1,4.2]]){
    const lip = track.side(s,side*(HALF(s)+10),0,{});
    lip.y = groundAt(lip.x,lip.z)+0.1;
    cascade(lip,track.side(s-4,side*(HALF(s)-0.3),0,{}),width);
  }
  for(const a of [-0.47,0.66]){
    const shore = k=>({x:LK.x+LK.rx*k*Math.cos(a),z:LK.z+LK.rz*k*Math.sin(a),y:40.03});
    const lip = shore(1.12);
    lip.y = groundAt(lip.x,lip.z)+0.1;
    cascade(lip,shore(0.94),a<0 ? 8 : 5);
  }

  // A single butterfly mesh with hinged, patterned wings. The body stays level in flight.
  function makeButterflies(){
    const xyz = [], colors = [], indices = [];
    for(const side of [-1,1]){
      for(const [z,span,radius] of [[-0.14,0.38,0.21],[0.13,0.28,0.15]]){
        const start = xyz.length/3;
        for(const k of [0,0.78,1]){
          for(let i=0;i<12;i++){
            const a = TAU*i/12;
            xyz.push(side*span*(0.52+0.48*k*Math.cos(a)),0,z+radius*k*Math.sin(a));
            const c = k===1 ? 0.045 : k===0 ? 1.6 : 0.8;
            colors.push(c,c,c);
            if(k>0){
              const n = start+(k===1 ? 12 : 0), b = n+i, d = n+(i+1)%12;
              indices.push(b,b+12,d,d,b+12,d+12);
            }
          }
        }
      }
    }
    const body = xyz.length/3;
    xyz.push(-0.027,0,-0.24,0.027,0,-0.24,-0.015,0,0.28,0.015,0,0.28);
    colors.push(...Array(12).fill(0.035));
    indices.push(body,body+1,body+2,body+1,body+2,body+3);
    const g = new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    g.setIndex(indices);
    const mat = new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,transparent:true});
    mat.forceSinglePass = true;
    mat.onBeforeCompile = shader=>{
      shader.uniforms.time = skyU.time;
      shader.vertexShader = 'uniform float time;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        float phase = instanceMatrix[3].x*0.47+instanceMatrix[3].z;
        float beat = 0.29+0.99*sin(time*(24.0+3.0*sin(phase))+phase);
        transformed.x *= cos(beat);
        transformed.y += abs(position.x)*sin(beat);
        transformed += vec3(1.6*sin(time+phase),0.52*sin(time*2.3+phase),1.3*cos(time*1.35+phase));
      `);
    };
    const sites = [];
    for(let i=0;i<94;i++){
      const s = i*11.8;
      if((s>137 && s<268) || (s>501 && s<882)) continue;
      for(let j=0;j<6;j++){
        const off = (i%2 ? 1 : -1)*HALF(s)*(0.84+0.39*Math.cos(i+j*1.6));
        const p = track.side(s+1.3*j,off,0,{});
        sites.push({x:p.x,y:Math.max(p.y,groundAt(p.x,p.z))+2.2+Math.sin(i+j),z:p.z,
          sc:0.81+0.21*Math.cos(i*7+j),rot:i+j*2.4,tx:0.45,tz:Math.sin(i+j)*0.6});
      }
    }
    const m = scatter(g,mat,sites);
    m.castShadow = m.receiveShadow = false;
    sites.forEach((_,i)=>m.setColorAt(i,C([0x13deff,0xffa210,0xff508e,0x32a4ff][i%4])));
    return m;
  }
  const butterflies = makeButterflies();
  const fish = sculpt([
    ball(0,0,0,0.15,0.21,0.53,coat(0x009fb8,0xffdd80)),
    [-1,1].map(side=>[
      lb(0,side*0.12,0.52,0.045,0.08,0.24,0xff8821,[-side*0.64,0,0]),
      lb(side*0.14,0,0,0.07,0.04,0.19,0xffac25,[0,side*0.56,0]),
      dot(side*0.113,0.044,-0.28,0.046,0x101530)
    ]),
    lb(0,0.19,0.06,0.032,0.1,0.17,0xff8c26,[0.6,0,0])
  ],leafy);
  const school = new T.InstancedMesh(fish.geometry,leafy,7);
  school.frustumCulled = false;
  scene.add(school);
  function fishJump(s,dt){
    school.count = 0;
    if(s>115 || ph!==0) return;
    // Stagger each school by distance. Every fish completes its arc even if the rower stops.
    for(const jump of jumps){
      if(s<jump.at || s>jump.at+45 || jump.age>3.5) continue;
      jump.age += dt;
      for(let i=0;i<7;i++){
        const age = jump.age-i*0.23, duration = 1.24+0.15*Math.sin(i*2);
        if(age<0 || age>=duration+dt) continue;
        const u = Math.min(1,age/duration), side = jump.side;
        const p = track.side(jump.at+14+i*1.65+u*2,side*(5-10*u),0,P2);
        if(age<dt || age>=duration){
          ringAt(p.x,40.08,p.z,1.5);
          for(let k=0;k<9;k++) spray.add(p.x,40.1,p.z,1.2*Math.cos(k),2+k*0.42,1.2*Math.sin(k),0.8,0.14,0.04,0.9);
        }
        if(age>=duration) continue;
        dm.position.set(p.x,39.85+4.905*age*(duration-age),p.z);
        dm.rotation.set(Math.atan2(4.905*duration*(duration-2*age),Math.hypot(10,2)),
          track.yawOf(2*p.tx-side*10*p.rx,2*p.tz-side*10*p.rz),0.24*Math.sin(i+u*8),'YXZ');
        dm.scale.setScalar(1.08+0.24*Math.cos(i));
        dm.updateMatrix();
        school.setMatrixAt(school.count++,dm.matrix);
      }
    }
    school.instanceMatrix.needsUpdate = true;
  }
  const jumps = [{at:20,side:1,age:0},{at:72,side:-1,age:0}];
  function paradiseStep(s,dt){
    paradise.value = lerp(paradise.value,ph===0 ? 1 : 0,1-Math.exp(-dt*1.75));
    butterflies.visible = paradise.value>0.01 && (s<530 || s>800);
    butterflies.material.opacity = paradise.value;
    cascades.visible = paradise.value>0.01 && (s<245 || s>VENT);
    fishJump(s,dt);
    if(!cascades.visible || !dt) return;
    for(const q of plungePools){
      if(Math.hypot(q.x-boat.position.x,q.z-boat.position.z)>65) continue;
      for(let i=per(65*paradise.value,dt);i>0;i--){
        const d = (Math.random()-0.5)*q.width;
        spray.add(q.x+q.nx*d,q.y+0.1,q.z+q.nz*d,Math.sin(i+s),3+Math.random()*4,Math.cos(i+s),0.94,0.72,0.32,0.82);
      }
      for(let i=per(13*paradise.value,dt);i>0;i--){
        const d = (Math.random()-0.5)*q.width;
        steam.add(q.x+q.nx*d,q.y+0.24,q.z+q.nz*d,0.45,1.3,0.2,1.8,1.5,3.8,0.22);
      }
    }
  }

  // Depth-tested ribbons of river mist and shafts of light, anchored to the banks.
  // One batch, with the near fade measured from the actual camera for flyovers.
  const airU = {time:skyU.time, sunDir:skyU.sunDir, sunCol:skyU.sunCol, haze:skyU.haze,
    stars:skyU.stars, mist:{value:C(0xffffff)}, strength:{value:1}};
  {
    const anchors = [], shapes = [];
    for(let i=0;i<92;i++){
      const s = 6+i*12.3;
      if(s>663 && s<882) continue;
      const side = i%2 ? 1 : -1;
      const p = track.side(s,side*(HALF(s)+2+3*Math.sin(i*3.8)),0,P0);
      anchors.push(p.x,p.y+1.65,p.z);
      shapes.push(34+8*Math.sin(i),5+1.8*Math.cos(i*2),i,0);
      if(i%3===0 || (s>504 && s<663)) continue;
      anchors.push(p.x,Math.max(groundAt(p.x,p.z),p.y)-2,p.z);
      shapes.push(6+3*Math.cos(i*4),24+6*Math.sin(i),i,1);
    }
    const g = new T.InstancedBufferGeometry();
    const plane = new T.PlaneGeometry();
    g.setIndex(plane.index);
    g.setAttribute('position',plane.attributes.position);
    g.setAttribute('anchor',new T.InstancedBufferAttribute(new Float32Array(anchors),3));
    g.setAttribute('shape',new T.InstancedBufferAttribute(new Float32Array(shapes),4));
    g.instanceCount = anchors.length/3;
    const mat = new T.ShaderMaterial({
      uniforms:airU, transparent:true, depthWrite:false, side:T.DoubleSide,
      vertexShader:`
        attribute vec3 anchor;
        attribute vec4 shape;
        uniform float time, strength;
        uniform vec3 sunDir;
        varying vec4 beam;
        varying float fade;
        void main(){
          vec3 centre = (viewMatrix*vec4(anchor,1.0)).xyz;
          float range = -centre.z;
          fade = strength*smoothstep(7.0,26.0,range)*(1.0-smoothstep(68.0,145.0,range));
          beam = vec4(position.xy,shape.zw);
          if(shape.w>0.5){
            float y = position.y+0.5;
            centre += mat3(viewMatrix)*sunDir*y*shape.y;
            centre.x += position.x*shape.x*(1.0-0.45*y);
          }else{
            centre.xy += position.xy*shape.xy;
            centre.x += 3.5*sin(time*0.19+shape.z);
          }
          gl_Position = projectionMatrix*vec4(centre,1.0);
        }`,
      fragmentShader:`
        uniform vec3 mist, sunCol;
        uniform float time, haze, stars;
        varying vec4 beam;
        varying float fade;
        void main(){
          float x = beam.x, y = beam.y, phase = beam.z+time*0.22;
          float opacity;
          vec3 tint;
          if(beam.w>0.5){
            float strands = 0.64+0.25*sin(x*26.0+phase)+0.11*sin(x*63.0-phase);
            opacity = strands*exp(-18.0*x*x)*(1.0-smoothstep(0.18,0.5,abs(y)));
            opacity *= (0.26-0.18*haze)*(0.8+0.2*sin(phase));
            tint = sunCol*1.6;
          }else{
            y += 0.08*sin(x*8.0+phase)+0.04*sin(x*21.0-phase);
            opacity = (1.0-smoothstep(0.0,0.24,x*x+y*y))*(0.15+0.16*haze+0.09*stars);
            opacity *= 0.78+0.22*sin(phase*2.0);
            tint = mist;
          }
          gl_FragColor = vec4(tint,opacity*fade);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`
    });
    mat.forceSinglePass = true;
    const air = new T.Mesh(g,mat);
    air.frustumCulled = false;
    scene.add(air);
  }

  /* ---------- the gorge, the falls, the tube, the basin, the geyser ---------- */
  // the lava tube: an arch of rock over the river, lit by the lava, glow-worms on the roof and crystals in the walls
  const TUBE0 = 690, TUBE1 = 874, tubeArch = (s, a, k, out) => { const p = track.at(s, out), w = (p.half + 1.2) * k, hgt = 7.6 * k; return {x: p.x + p.rx * Math.cos(a) * w, y: p.y - 0.5 + Math.sin(a) * hgt, z: p.z + p.rz * Math.cos(a) * w}; };
  const gemPower = {value: 1}, wallSegments = 18;
  const wallGlow = new Float32Array((TUBE1-TUBE0+1)*(wallSegments+1)*3);
  {
    const seg = wallSegments, rows = TUBE1 - TUBE0 + 1, pos = new Float32Array(rows * (seg + 1) * 3), colA = new Float32Array(rows * (seg + 1) * 3), idx = [];
    for(let r = 0; r < rows; r++){ const s = TUBE0 + r; for(let k = 0; k <= seg; k++){ const a = k / seg * Math.PI, wob = 1 + 0.06 * Math.sin(s * 0.7 + k * 1.3) + 0.04 * Math.sin(s * 0.23 + k), q = tubeArch(s, a, wob, P0), j = r * (seg + 1) + k;
      pos[j * 3] = q.x; pos[j * 3 + 1] = q.y; pos[j * 3 + 2] = q.z; const v = 0.13 + 0.05 * Math.sin(s * 1.3 + k * 2.1); colA[j * 3] = v * 1.1; colA[j * 3 + 1] = v * 0.85; colA[j * 3 + 2] = v * 0.8; }
      if(r < rows - 1) for(let k = 0; k < seg; k++){ const a = r * (seg + 1) + k, b = a + seg + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); } }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('color', new T.BufferAttribute(colA, 3)); g.setIndex(idx); g.computeVertexNormals();
    // Store the light cast by each cluster in the rock rather than adding 110 point lights.
    g.setAttribute('gemBounce',new T.BufferAttribute(wallGlow,3));
    const wall = new T.MeshStandardMaterial({vertexColors:true,roughness:0.9,flatShading:true,side:T.DoubleSide});
    wall.onBeforeCompile = shader => {
      shader.uniforms.gemPower = gemPower;
      shader.vertexShader = 'attribute vec3 gemBounce; varying vec3 spill;\n'+shader.vertexShader.replace(
        '#include <begin_vertex>', '#include <begin_vertex>\nspill = gemBounce;');
      shader.fragmentShader = 'uniform float gemPower; varying vec3 spill;\n'+shader.fragmentShader.replace(
        '#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += spill*gemPower;');
    };
    const m = new T.Mesh(g,wall); m.receiveShadow = true; m.castShadow = true; scene.add(m);
    // rocky lips at both mouths
    for(const s of [TUBE0, TUBE1]){ const p = track.at(s, P0); const ring = new T.Mesh(new T.TorusGeometry(1, 0.16, 6, 20, Math.PI), new T.MeshStandardMaterial({color: 0x2a2220, roughness: 1, flatShading: true})); ring.scale.set(p.half + 1.6, 8.4, 6); ring.position.set(p.x, p.y - 0.5, p.z); ring.rotation.y = track.yawOf(p.tx, p.tz); scene.add(ring); }
  }
  {
    // One instanced fan. Each flat face has a different brightness, with icy tips.
    const xyz = [], rgb = [], distances = [], list = [];
    for(const [tilt, yaw, size] of [[0,0,1],[0.57,0,0.72],[0.74,2,0.5],[0.48,3.7,0.81],[0.86,5.1,0.44]]){
      const rot = new T.Euler(tilt,yaw,0,'YXZ');
      function vertex(i,h,r,v){
        const a = i*TAU/6;
        xyz.push(...new T.Vector3(r*Math.cos(a),h,r*Math.sin(a)).multiplyScalar(size).applyEuler(rot).toArray());
        rgb.push(v,h/2.8,r === 0 ? 1 : 0);
      }
      for(let i=0;i<6;i++){
        const v = [0.32,0.88,0.48,1,0.26,0.65][i];
        const base = j => vertex(j,-0.5,0.38,v);
        const shoulder = j => vertex(j,2,0.31,v);
        base(i); base(i+1); shoulder(i);
        shoulder(i); base(i+1); shoulder(i+1);
        shoulder(i); shoulder(i+1); vertex(i,2.8,0,v);
      }
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
    g.setAttribute('facet',new T.Float32BufferAttribute(rgb,3));
    for(let k=0;k<110;k++){
      const s = rr(TUBE0+6,TUBE1-6), a = rnd()<0.5 ? rr(0.15,0.7) : rr(2.45,3.0);
      const q = tubeArch(s,a,0.97,P0), side = Math.sign(Math.cos(a));
      const sc = rr(0.4,1.03), roll = rr(0,TAU), lean = rr(-0.24,0.24), pitch = rr(-0.28,0.28);
      const axis = new T.Vector3(-side*P0.rx+lean*P0.tx,0.84-Math.sin(a)*0.15+pitch,-side*P0.rz+lean*P0.tz).normalize();
      const rotation = new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),axis);
      rotation.multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),roll));
      const e = new T.Euler().setFromQuaternion(rotation);
      list.push({...q,sc,rot:e.y,tx:e.x,tz:e.z});
      distances.push(s);
      const hue = 0.5+0.5*Math.sin(s*0.16);
      const light = C(0x32ecff).lerp(C(0xb642ff),hue).lerp(C(0xff469e),smooth(0.85,1,hue));
      for(let r=Math.floor(s)-5;r<=Math.ceil(s)+5;r++){
        for(let j=0;j<=wallSegments;j++){
          const d2 = (r-s)**2 + (7*(j*Math.PI/wallSegments-a))**2;
          const intensity = sc*0.21*Math.exp(-d2/5);
          const index = ((r-TUBE0)*(wallSegments+1)+j)*3;
          wallGlow[index] += light.r*intensity;
          wallGlow[index+1] += light.g*intensity;
          wallGlow[index+2] += light.b*intensity;
        }
      }
    }
    g.setAttribute('along',new T.InstancedBufferAttribute(new Float32Array(distances),1));
    const mat = new T.ShaderMaterial({
      side:T.DoubleSide, uniforms:{time:skyU.time, pulseS:waterU.uPulseS, pulseT:waterU.uPulseT, power:gemPower},
      vertexShader:`
        attribute vec3 facet;
        attribute float along;
        uniform float time, pulseS, pulseT, power;
        varying vec3 light;
        void main(){
          float age = time-pulseT;
          float wave = max(0.0,1.0-age/1.6)*exp(-abs(along-pulseS-age*16.0)*0.6);
          float hue = 0.5+0.5*sin(along*0.16);
          vec3 gem = mix(vec3(0.04,0.96,1.0),vec3(0.52,0.07,1.0),hue);
          gem = mix(gem,vec3(1.0,0.14,0.52),smoothstep(0.85,1.0,hue));
          float sheen = pow(max(0.0,sin(time*1.7+along-facet.y*4.0)),16.0);
          light = mix(gem,vec3(1.0),facet.z*0.95) * (0.22+facet.y) *
            (facet.x*power+wave*3.0+sheen*0.48) + facet.z*0.55;
          gl_Position = projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.0);
        }`,
      fragmentShader:`
        varying vec3 light;
        void main(){
          gl_FragColor = vec4(light,1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`
    });
    scatter(g,mat,list).castShadow = false;
  }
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
  // the Sky Ride: the column goes straight up, higher than every ridge round the basin, and the flight home is kept clear of the ground
  const HOME = track.at(0, {}), APEX = (() => { let m = 0; for(let a = 0; a < TAU; a += 0.2) for(let r = 0; r <= 90; r += 10) m = Math.max(m, groundAt(ventP.x + Math.cos(a) * r, ventP.z + Math.sin(a) * r)); return Math.max(ventP.y + 80, m + 36); })();
  const liftPath = new T.CatmullRomCurve3([0, 0.5, 1].map(k => new T.Vector3(ventP.x, lerp(ventP.y - 1.2, APEX - 0.4, k), ventP.z)));
  const REL = new T.Vector3(HOME.x - HOME.tx * 30, HOME.y + 18, HOME.z - HOME.tz * 30);   // where the pterosaur lets go: the boat falls the last few metres into the lake
  const flyPath = (() => {
    // out over the coast, a long banking turn with the volcano in view, then home along the lake facing the way the river runs
    const way = [[ventP.x, APEX, ventP.z], [-140, APEX + 3, -95], [-192, APEX + 6, -110], [-210, APEX + 2, -158], [-168, APEX - 8, -192], [-114, APEX - 20, -186], [REL.x, REL.y, REL.z]];
    const raw = new T.CatmullRomCurve3(way.map(p => new T.Vector3(p[0], p[1], p[2])), false, 'centripetal'), n = 160, need = [], pts = [];
    for(let i = 0; i <= n; i++){ const q = raw.getPointAt(i / n); let g = groundAt(q.x, q.z); for(let a = 0; a < TAU; a += TAU / 8) g = Math.max(g, groundAt(q.x + Math.cos(a) * 12, q.z + Math.sin(a) * 12)); need.push(Math.max(0, g + 18 - q.y)); pts.push(q); }
    // a ridge lifts the path well before it gets there, not in a jump
    return new T.CatmullRomCurve3(pts.map((q, i) => { let m = 0; for(let j = Math.max(0, i - 24); j <= Math.min(n, i + 24); j++) m = Math.max(m, need[j] * (1 - Math.abs(i - j) / 25)); return q.clone().setY(q.y + m); }));
  })();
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
  const column = new T.Mesh((() => { const g = new T.TubeGeometry(liftPath, 90, 2.2, 16, false), p = g.attributes.position;   // wide and roiling at the foot, narrowing as it climbs
    for(let j = 0; j < p.count; j++){ const k = clamp((p.getY(j) - ventP.y) / (APEX - ventP.y), 0, 1), w = lerp(1.6, 0.85, Math.sqrt(k)) * (1 + 0.08 * Math.sin(p.getY(j) * 0.7 + j)); p.setX(j, ventP.x + (p.getX(j) - ventP.x) * w); p.setZ(j, ventP.z + (p.getZ(j) - ventP.z) * w); }
    g.computeVertexNormals(); return g; })(), colMat); column.frustumCulled = false; column.renderOrder = 3; scene.add(column);
  const vents = []; for(let k = 0; k < 9; k++){ const s = 1050 + k * 10 + rr(-3, 3), sd = k % 2 ? 1 : -1, p = track.side(s, sd * (HALF(s) + rr(3, 9)), 0, {}); p.y = groundAt(p.x, p.z); vents.push(p);
    const m = new T.Mesh(new T.CylinderGeometry(0.6, 1.1, 0.5, 10), new T.MeshStandardMaterial({color: 0xd8c8a0, roughness: 0.9})); m.position.set(p.x, p.y, p.z); scene.add(m); }

  /* ---------- the boat on lava: a scorched stone hull with a glowing waterline ---------- */
  const stoneHull = new T.MeshStandardMaterial({color: 0x2a2624, roughness: 0.85, flatShading: true});
  const glowMat = new T.MeshBasicMaterial({color: 0xff6a1a, transparent: true, opacity: 0.85}), glowLine = new T.Group(); glowLine.material = glowMat;   // a hot rim round each float
  for(const x of [-0.6, 0.6]){ const g = new T.Mesh(new T.CapsuleGeometry(0.22, 3.5, 4, 14), glowMat); g.rotation.x = Math.PI / 2; g.scale.set(1.08, 1, 0.12); g.position.set(x, 0.03, 0.15); glowLine.add(g); }

  /* ---------- Ember Duo: the cyclist's paddle raft beside the rower's boat ---------- */
  // The same course for two (mode 'emberduo'): the rower in the stone boat, the cyclist on a raft of charred logs whose stern paddle wheel the bike drives.
  // Each moves at their own effort; past DMAX metres apart a chain of hot links tows the one behind, so nobody is held back. One person on either machine
  // works too: the page puts away the machine nobody is on (prismLanes) and its vehicle is hidden. On the geyser both go up together, side by side.
  const duoOn = () => S.mode === 'emberduo', DMAX = 30, LASH = 2.6, bike = kit.bike;
  const raft = (() => {
    const g = new T.Group(), logM = new T.MeshStandardMaterial({color: 0x4a3426, roughness: 0.95, flatShading: true}), boneM = new T.MeshStandardMaterial({color: 0xdccfb0, roughness: 0.7, flatShading: true});
    const darkM = new T.MeshStandardMaterial({color: 0x17120f, roughness: 0.8}), frillM = boneM.clone(); frillM.side = T.DoubleSide;
    const add = (geo, mat, x, y, z, o, to) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); if(o) o(m); m.castShadow = true; (to || g).add(m); return m; };
    const link = (a, b, r, mat) => { const d = new T.Vector3().subVectors(b, a), m = new T.Mesh(new T.CylinderGeometry(r, r, 1, 6), mat); m.position.copy(a).addScaledVector(d, 0.5); m.scale.y = d.length(); m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize()); m.castShadow = true; g.add(m); return m; };
    // two stone floats like the boat's, a hot rim where each meets the lava, and a deck of charred logs
    for(const x of [-0.92, 0.92]) add(new T.CapsuleGeometry(0.3, 3.3, 4, 12), stoneHull, x, 0.14, 0.15, m => { m.rotation.x = Math.PI / 2; m.scale.set(1, 1, 0.75); });
    const glow = new T.Group(); g.add(glow);
    for(const x of [-0.92, 0.92]){ const m = new T.Mesh(new T.CapsuleGeometry(0.3, 3.3, 4, 14), glowMat); m.rotation.x = Math.PI / 2; m.scale.set(1.08, 1, 0.12); m.position.set(x, 0.03, 0.15); glow.add(m); }
    for(let k = 0; k < 7; k++) add(new T.CylinderGeometry(0.12, 0.12, 2.3, 7), logM, 0, 0.5, -1.25 + k * 0.42, m => { m.rotation.set(k * 0.7, 0, Math.PI / 2); });
    for(const z of [-1.0, 1.05]) add(new T.BoxGeometry(2.3, 0.05, 0.08), boneM, 0, 0.63, z);   // lashings
    // the bike stands on a trainer: a roller under the back wheel drives the chain to the paddle wheel
    const DECK = 0.62, hub = new T.Vector3(0.07, DECK + 0.36, 0.46);
    for(const x of [-0.3, 0.3]) link(new T.Vector3(x, DECK, 0.46), new T.Vector3(Math.sign(x) * 0.07, hub.y, 0.46), 0.03, darkM);
    add(new T.CylinderGeometry(0.07, 0.07, 0.4, 10), darkM, 0, DECK + 0.05, 0.46, m => { m.rotation.z = Math.PI / 2; });
    add(new T.BoxGeometry(0.14, 0.12, 0.34), darkM, 0, DECK + 0.06, -0.66);
    // the paddle wheel at the stern, between the floats, its blades dipping into the lava
    const wheel = new T.Group(); wheel.position.set(0, 0.32, 2.12); g.add(wheel);
    for(let k = 0; k < 8; k++){ const a = k / 8 * TAU; add(new T.BoxGeometry(1.0, 0.06, 0.34), logM, 0, Math.sin(a) * 0.33, Math.cos(a) * 0.33, m => { m.rotation.x = -a; }, wheel); }
    for(const x of [-0.52, 0.52]) add(new T.TorusGeometry(0.5, 0.035, 6, 24), boneM, x, 0, 0, m => { m.rotation.y = Math.PI / 2; }, wheel);
    add(new T.CylinderGeometry(0.06, 0.06, 2.1, 8), darkM, 0, 0.32, 2.12, m => { m.rotation.z = Math.PI / 2; });
    link(hub, new T.Vector3(0.07, 0.32, 2.12), 0.025, darkM);
    // two lanterns at the stern
    const lampM = new T.MeshBasicMaterial({color: 0xffb04a});
    for(const x of [-0.92, 0.92]){ link(new T.Vector3(x, 0.4, 1.75), new T.Vector3(x, 1.3, 1.75), 0.03, darkM); add(new T.SphereGeometry(0.09, 8, 6), lampM, x, 1.36, 1.75); }
    // a horned skull on the bow
    const sk = new T.Group(); sk.position.set(0, 0.7, -1.72); sk.scale.setScalar(0.8); g.add(sk);
    add(new T.SphereGeometry(0.26, 10, 8), boneM, 0, 0, 0, m => { m.scale.set(1, 0.85, 1.3); }, sk);
    add(new T.ConeGeometry(0.12, 0.34, 6), boneM, 0, -0.06, -0.44, m => { m.rotation.x = -Math.PI / 2; }, sk);
    for(const x of [-0.13, 0.13]){ add(new T.ConeGeometry(0.05, 0.42, 6), boneM, x, 0.2, -0.08, m => { m.rotation.x = -0.9; }, sk); add(new T.SphereGeometry(0.06, 6, 5), darkM, x * 1.15, 0.06, -0.2, null, sk); }
    add(new T.ConeGeometry(0.04, 0.16, 5), boneM, 0, 0.1, -0.38, m => { m.rotation.x = -0.5; }, sk);
    add(new T.CircleGeometry(0.34, 12, 0, Math.PI), frillM, 0, 0.1, 0.24, m => { m.rotation.x = -0.9; }, sk);
    g.visible = false; scene.add(g);
    return {g, glow, wheel, DECK};
  })();
  // the tow chain: dark links, hot at the joints, running toward the one behind
  const towU = {uT: {value: 0}, uA: {value: 0}, uLen: {value: 1}};
  const tow = new T.Mesh(new T.CylinderGeometry(0.07, 0.07, 1, 6, 1, true), new T.ShaderMaterial({transparent: true, depthWrite: false, side: T.DoubleSide, toneMapped: false, uniforms: towU,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform float uT, uA, uLen; varying vec2 vUv; void main(){ float f = fract(vUv.y * uLen * 2.5 - uT * 1.5); float hot = smoothstep(0.15, 0.35, f) * smoothstep(0.85, 0.65, f); gl_FragColor = vec4(mix(vec3(0.09, 0.06, 0.05), vec3(1.6, 0.68, 0.14), hot * 0.85), uA); }'}));
  tow.visible = false; tow.frustumCulled = false; tow.renderOrder = 3; scene.add(tow);
  // pairD: metres the raft is ahead of the boat. packV: how fast the two of you move along together (the course's own scenes keep pace with it)
  let pairD = 0, towing = false, towK = 0, towSaid = -99, duoLat = 0, duoShown = 0, packV = 0, skyOff = 0, bikeIn = false;
  function pairV(dt, moving){
    const B = S.bike, W = S.row, vb = B.who ? B.v : 0, vr = W.who ? W.v : 0; towing = false;
    if(!(B.who && W.who)){ pairD = lerp(pairD, 0, Math.min(1, dt * 0.6)); return B.who ? vb : vr; }
    if(!moving || dt <= 0) return (vb + vr) / 2;
    let ab = vb * dt, ar = vr * dt; const nd = pairD + ab - ar;
    if(nd > DMAX){ ar = ab - (DMAX - pairD); towing = true; } else if(nd < -DMAX){ ab = ar + (-DMAX - pairD); towing = true; }
    pairD = clamp(pairD + ab - ar, -DMAX, DMAX);
    if(towing && clock - towSaid > 45){ towSaid = clock; const raftLeads = pairD > 0;
      kit.banner('Tow chain!', raftLeads ? 'The raft is towing the boat · row to catch up' : 'The boat is towing the raft · pedal to catch up', 'cute');
      later(0.8, () => { try{ kit.CHAT.say(raftLeads ? 'row' : 'bike', pick(LINES.tow)); }catch(e){} }); }
    return (ab + ar) / 2 / dt;
  }
  // how fast the course expects you to go at k times your usual effort: with two of you, the middle of the two
  const effWant = k => { const f = n => CARDIO.effortSpeed(S.level[n] * k, S.level[n]); if(!duoOn()) return f('row'); const b = !!S.bike.who, r = !!S.row.who; return b && r ? (f('bike') + f('row')) / 2 : b ? f('bike') : f('row'); };
  // where the one at the back is: chasers chase them
  const tailS = () => laps.st.s - (duoOn() && S.bike.who && S.row.who ? Math.abs(pairD) / 2 : 0);
  function mountBike(){ if(bikeIn) return; bikeIn = true; raft.g.add(bike); bike.position.set(0, raft.DECK, -0.1); bike.rotation.set(0, 0, 0); bike.quaternion.identity(); bike.visible = true; }
  function unmountBike(){ if(!bikeIn) return; bikeIn = false; kit.scene.add(bike); bike.position.set(0, 0, 0); bike.quaternion.identity(); bike.visible = true; (kit.bOwn || []).forEach(m => { m.visible = !m.userData.off; }); }
  const FOC = new T.Vector3(), RQ = {}, RF = {tx: 0, tz: -1}, TA = new T.Vector3(), TB = new T.Vector3(), P6v = new T.Vector3(), Y0 = new T.Vector3(0, 1, 0); let revs = 0;
  // the raft each frame: on the river at its own place, or in the air beside the boat; the paddle wheel turns with the pedals
  function raftStep(dt, t, s, pdt, bs, air, two, show){
    const B = S.bike; raft.g.visible = show; if(!show){ tow.visible = false; towK = 0; return; }
    let sB = s + pairD / 2;
    if(air){ boat.updateMatrixWorld(); boat.localToWorld(P6v.set(two ? LASH : 0, 0, 0)); raft.g.position.copy(P6v); raft.g.quaternion.copy(boat.quaternion); RF.tx = F.tx; RF.tz = F.tz; raft.glow.visible = false; }
    else { sB = track.wrap(sB); const q = track.at(sB, RQ); RF.tx = q.tx; RF.tz = q.tz;
      let bob = Math.sin(t * 1.2 + 1.7) * 0.035, roll = Math.sin(t * 0.8 + 0.6) * 0.018;
      if(sB > 520 && sB < 672){ bob += Math.sin(t * 5.3 + sB * 0.6) * 0.09; roll += Math.sin(t * 3.3 + sB * 0.3) * 0.05; }   // the rapids
      raft.g.position.set(q.x + q.rx * duoLat, q.y + bob, q.z + q.rz * duoLat); raft.g.rotation.order = 'YXZ'; raft.g.rotation.set(Math.atan(q.slope), track.yawOf(q.tx, q.tz), roll);
      raft.glow.visible = LAVA(sB) > 0.3; }
    const vb = B.who ? B.v : 0; raft.wheel.rotation.x -= vb / 0.5 * pdt;
    if(vb > 1 && pdt > 0 && !air){ const lava = LAVA(sB) > 0.5;   // the paddle wheel throws up lava sparks, or spray on water
      for(let k = per(clamp(vb * 2.2, 0, 22), pdt); k > 0; k--){ raft.g.localToWorld(P6v.set(rr(-0.5, 0.5), 0.0, 2.55)); (lava ? sparks : spray).add(P6v.x, P6v.y, P6v.z, rr(-1, 1), rr(1.5, 4), rr(-1, 1), rr(0.4, 0.8), lava ? 0.2 : 0.18, 0.05, 1); }
      if(bs && bs.rev && ++revs % 2 === 0) sfx.play(lava ? 'spark' : 'stroke', {vol: 0.3}); }
    // the tow chain, from the stern of the one in front to the bow of the one behind
    towK = lerp(towK, two && !air ? (towing ? 1 : smooth(DMAX - 5, DMAX, Math.abs(pairD)) * 0.45) : 0, Math.min(1, dt * 4)); tow.visible = towK > 0.02;
    if(tow.visible){ const raftLeads = pairD > 0; raft.g.updateMatrixWorld(); boat.updateMatrixWorld(); raft.g.localToWorld(TA.set(0, 0.5, raftLeads ? 2.0 : -1.9)); boat.localToWorld(TB.set(0, 0.45, raftLeads ? -1.9 : 1.9));
      tow.position.copy(TA).add(TB).multiplyScalar(0.5); const len = TA.distanceTo(TB) || 1; TB.sub(TA).divideScalar(len); tow.quaternion.setFromUnitVectors(Y0, TB); tow.scale.set(1, len, 1); towU.uA.value = Math.min(1, towK * 1.4); towU.uLen.value = len; towU.uT.value = t; }
  }

  /* ---------- creatures ---------- */
  // pterosaurs: a long beak, a crest, and wings of skin from the arm to a single long finger
  // Local coordinates keep the markings attached to the moving neck, tail and wing segments.
  // Only Ember River's copies receive the shader, leaving the shared ride materials alone.
  function luminousSkin(material){
    material.onBeforeCompile = shader => {
      shader.uniforms.uAfter = afterglow;
      shader.uniforms.uClock = skyU.time;
      shader.vertexShader = 'varying vec3 patternPos;\n'+shader.vertexShader.replace(
        '#include <begin_vertex>', '#include <begin_vertex>\npatternPos = position;');
      shader.fragmentShader = 'uniform float uAfter, uClock; varying vec3 patternPos;\n'+shader.fragmentShader.replace(
        '#include <emissivemap_fragment>',`
        #include <emissivemap_fragment>
        if(uAfter>0.0){
          vec3 p = patternPos;
          float wave = 0.78+0.22*sin(uClock*1.9-5.0*(p.y+p.z));
          float flank = smoothstep(0.13,0.23,abs(p.x));
          vec2 cell = vec2(p.z*6.0,(p.y-0.11-0.055*sin(p.z*8.0))*8.0);
          float spots = 1.0-smoothstep(0.17,0.32,length(vec2(fract(cell.x+0.5)-0.5,cell.y)));
          float crest = 0.0;
          #ifdef USE_COLOR
            crest = smoothstep(0.51,0.92,vColor.r)*(1.0-smoothstep(0.12,0.34,vColor.b));
          #endif
          totalEmissiveRadiance += uAfter*wave*(flank*spots*vec3(0.13,1.48,1.05)
            + crest*vec3(0.42,0.41,1.85));
        }`);
    };
    return material;
  }
  const hide = luminousSkin(sharedHide.clone()), membrane = luminousSkin(sharedWing.clone());
  function ptero(big){
    const g = new T.Group(), b = new T.Group(); g.add(b); g.rotation.order = 'YXZ';
    const BR = big ? 0xa43625 : 0x255774, BEL = 0xffdf9a, M1 = big ? 0xff8424 : 0x31d8d2, M2 = big ? 0x471735 : 0x24204d, skin = coat(BR, BEL);
    b.add(sculpt([ball(0, 0, 0, 0.13, 0.12, 0.34, skin), ball(0, 0.03, -0.3, 0.1, 0.1, 0.14, skin), tube([0, 0.06, -0.38], [0, 0.17, -0.6], 0.055, 0.04, skin), ball(0, 0.19, -0.66, 0.07, 0.065, 0.11, skin),
      spike(0, 0.17, -1.0, 0.035, 0.38, 0.028, 0xe8d8b0, [-Math.PI / 2, 0, 0]), spike(0, 0.28, -0.5, 0.02, 0.36, 0.08, 0xd23a2a, [1.0, 0, 0]), eyePair(0.05, 0.22, -0.7, 0.016),
      tube([0, 0, 0.3], [0, -0.02, 0.6], 0.03, 0.008, skin), [-1, 1].map(s => tube([s * 0.06, -0.08, 0.2], [s * 0.09, -0.12, 0.46], 0.03, 0.02, skin))], hide));
    const flatW = (s, pts) => { const sh = new T.Shape(); pts.forEach(([x, y], i) => i ? sh.lineTo(s * x, y) : sh.moveTo(s * x, y)); const ge = new T.ShapeGeometry(sh); ge.rotateX(-Math.PI / 2); return {geo: ge, pos: [0, 0, 0], scl: [1, 1, 1], col: p => shade(M1, M2, clamp(Math.abs(p.x) / 2.6, 0, 1))}; };
    const wings = [-1, 1].map(s => { const inr = new T.Group(), out = new T.Group(); inr.position.set(s * 0.1, 0.06, -0.24); b.add(inr); out.position.set(s * 1.05, 0, -0.06); inr.add(out);
      inr.add(sculpt([flatW(s, [[0, 0.12], [1.05, 0.1], [1.1, -0.2], [0.6, -0.6], [0, -0.78]]), tube([0, 0.02, -0.08], [s * 1.05, 0.02, -0.08], 0.05, 0.035, M2)], membrane));
      out.add(sculpt([flatW(s, [[0, 0.1], [1.55, -0.12], [1.75, -0.38], [1.0, -0.5], [0, -0.42]]), tube([0, 0.02, -0.02], [s * 1.7, 0.02, 0.25], 0.035, 0.012, M2)], membrane));
      // Contrasting wing bars and an eyespot on each folding outer panel.
      out.add(sculpt([
        ball(0.84*s,0,0.23,0.27,0.013,0.17,0xffce55),
        ball(0.86*s,0,0.23,0.18,0.018,0.12,M2),
        ball(0.88*s,0,0.23,0.085,0.022,0.063,M1),
        [0.18,0.37].map(x=>tube([s*x,0,0],[s*(x+0.14),0,0.42],0.033,0.01,0xffde8a,0))
      ],membrane));
      return {inr, out, s}; });
    g.traverse(o => { o.castShadow = true; });
    const st = {f: rr(0, 6)};
    return {g, update(dt, flap, bank){ st.f += dt * TAU * (flap > 0.05 ? 1.5 : 0.25); const sn = Math.sin(st.f);
      wings.forEach(w => { w.inr.rotation.z = w.s * ((0.12 + 0.62 * sn) * flap + 0.06 * (1 - flap)); w.out.rotation.z = w.s * (0.45 * Math.sin(st.f - 0.9) * flap - 0.05 * (1 - flap)); });
      b.position.y = -0.09 * sn * flap; g.rotation.z = bank || 0; }};
  }
  // the giant that flies you home: the same pterosaur, with legs that reach down and talons that close on the boat's frame
  function giant(){
    const c = ptero(true), b = c.g.children[0], LEG = 0x3b1d24, CLAW = 0xf2e6cc, legs = [];
    for(const s of [-1, 1]){ const hip = new T.Group(); hip.position.set(s * 0.07, -0.08, 0.14); b.add(hip);
      hip.add(sculpt([tube([0, 0, 0], [s * 0.05, -0.27, -0.05], 0.05, 0.032, LEG), tube([s * 0.05, -0.27, -0.05], [s * 0.11, -0.52, 0], 0.032, 0.022, LEG, 2), ball(s * 0.11, -0.53, -0.01, 0.045, 0.026, 0.07, LEG),
        [-0.045, 0, 0.045].map(dx => spike(s * 0.11 + dx, -0.56, -0.06, 0.013, 0.09, 0.013, CLAW, [-2.3, 0, 0])), spike(s * 0.11, -0.55, 0.05, 0.012, 0.07, 0.012, CLAW, [2.4, 0, 0])], hide));
      legs.push(hip); }
    c.g.traverse(o => { o.castShadow = true; });
    // reach: 0 tucked back for flight, 1 hanging straight down to grip
    c.reach = k => legs.forEach(h => { h.rotation.x = lerp(-1.25, 0, k); });
    c.reach(0); return c;
  }
  // longnecks, on the same legs and gaits as the animals of the Duo ride
  function longneck(){
    const BACK = 0x168584, BELLY = 0xfce19f, SPOT = 0x113c59, body = coat(BACK, BELLY, (c, p, n) => {
      if(n.y > -0.2 && Math.sin(p.x * 9 + 1) * Math.sin(p.z * 7 + p.y * 5) > 0.35) tint(c, SPOT, 0.8);
    });
    const tail = []; for(let i = 0; i < 5; i++){ const r0 = lerp(0.2, 0.04, i / 5), r1 = lerp(0.2, 0.04, (i + 1) / 5); tail.push({at: i ? [0, 0.48] : [0.04, 0.95], pieces: [tube([0, 0, 0], [0, -0.03, 0.5], r0, r1, body, i ? 2 : 3)]}); }
    const q = quad({coat: body, mat: hide, poseRate: 1.6, reach: 0.02,
      foot: (sp, col) => ({geo: new T.CylinderGeometry(sp.r[3] * 1.25, sp.r[3] * 1.5, sp.fh, 10), pos: [0, -(sp.c - sp.fh / 2), 0], scl: [1, 1, 1.1], col: 0x4a4436}),
      chest: [barrel(-0.02, -0.66, 0.02, 0.05, 0.4, 0.45, 0.82, body), ball(0, -0.06, -0.6, 0.31, 0.37, 0.3, body)],
      haunch: [barrel(0.02, 0.05, 0.0, 0.66, 0.45, 0.36, 0.86, body)],
      front: {x: 0.2, y: -0.22, z: -0.56, u: 0.46, m: 0.42, c: 0.32, fh: 0.06, r: [0.15, 0.12, 0.11, 0.11]},
      hind: {x: 0.22, y: -0.18, z: 0.6, u: 0.48, m: 0.4, c: 0.32, fh: 0.06, r: [0.2, 0.14, 0.12, 0.12], muscle: [0.15, 0.22, 0.02]},
      neckAt: [0.22, -0.72], neckLen: 2.3, neckTilt: 0.5,
      neck: [tube([0, 0, 0], [0, 2.3, 0], 0.22, 0.085, body), ball(0, 0.05, 0.02, 0.27, 0.3, 0.26, body),
        Array.from({length:13},(_,i)=>{
          const y = 0.22+i*0.16, r = 0.22-y*0.058;
          return [spike(0,y,r+0.045,0.04,0.22+0.12*Math.sin(i*0.25),0.094,i%3 ? 0xffab36 : 0xe95928,[1.04,0,0]),
            [-1,1].map(s=>dot(s*r*0.94,y,0.02,r*0.22,0xffda71))];
        })],
      head: [ball(0, 0.03, -0.08, 0.1, 0.1, 0.15, body), ball(0, -0.01, -0.2, 0.07, 0.06, 0.1, body), eyePair(0.078, 0.06, -0.07, 0.022)],
      tail, tailFn(q, dt, t){ q.tail.forEach((sg, i) => sg.rotation.set(0.05 + i * 0.03, Math.sin(t * 0.9 - i * 0.6) * 0.12, 0)); }});
    return q;
  }
  // two-legged hunters: a T-rex, and small raptors from the same body
  function biped(o){
    const g = new T.Group(), b = new T.Group(); g.add(b); const sk = o.skin, rap = !!o.raptor;
    b.add(sculpt([ball(0, 0.05, -0.2, 0.3, 0.34, 0.62, sk), ball(0, 0, 0.22, 0.26, 0.3, 0.36, sk), ball(0, -0.04, -0.62, 0.27, 0.3, 0.3, sk),
      [-1, 1].map(s => [tube([s * 0.2, -0.12, -0.74], [s * 0.24, rap ? -0.38 : -0.3, rap ? -0.98 : -0.88], 0.05, 0.03, sk), spike(s * 0.24, rap ? -0.42 : -0.33, rap ? -1.02 : -0.9, 0.015, 0.08, 0.015, 0xe8e0c8, [2.2, 0, 0])]),
      Array.from({length: 8}, (_, i) => spike(0, 0.39-0.007*(i-3)**2, -0.59+i*0.14, 0.045,
        (rap ? 0.34 : 0.22)-0.013*i,0.09,rap ? o.crest : i%2 ? 0xff7c27 : 0xb72d1f,[0.68,0,0]))], hide));
    const neck = new T.Group(); neck.position.set(0, 0.12, -0.84); b.add(neck);
    neck.add(sculpt([tube([0, 0, 0], [0, 0.14, -0.3], 0.2, 0.17, sk)], hide));
    const head = new T.Group(), jaw = new T.Group(); head.position.set(0, 0.15, -0.32); neck.add(head); head.add(jaw); head.rotation.order = 'YXZ';
    const hl = rap ? 0.8 : 1;
    head.add(sculpt([-1,1].map(s=>[
      tube([s*0.14*hl,0.16,-0.36*hl],[s*0.19*hl,0.23,-0.13*hl],0.042,0.067,rap ? 0x2bced1 : 0xe85425),
      spike(s*0.19*hl,0.26,-0.075*hl,0.046,rap ? 0.32 : 0.19,0.079,rap ? o.crest : 0xffb436,[0.88,0,-s*0.28]),
      dot(s*0.088*hl,0.064,-0.65*hl,0.023,0x281624)
    ]),hide));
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
  const ashHide = luminousSkin(new T.MeshStandardMaterial({color: 0x8a8682, roughness: 1}));
  const REX = {skin: coat(0x9a3825, 0xf3bb76, (c, p, n) => { if(n.y > -0.22 && Math.sin(p.z * 18 + p.y * 5) > 0.34) tint(c, 0x241c32, 0.93); }), back: 0x9a3825, belly: 0xf3bb76, lid:0x75231a};
  const RAPTOR = {raptor: true, skin: coat(0x8a5a32, 0xe0cfa8, (c, p, n) => { if(n.y > 0.1 && Math.sin(p.z * 18) > 0.4) tint(c, 0x2a4a8a, 0.6); }), back: 0x8a5a32, belly: 0xe0cfa8, crest: 0x2a5aaa, lid: 0x6a4a2a};

  // creatures are built a few at a time after the course opens, so nothing stutters
  const stock = {ptero: [], pterS: [], neck: [], rex: [], raptor: [], serpent: [], giant: []};
  const want = [['giant', giant, 1], ['ptero', () => ptero(true), 5], ['pterS', () => ptero(false), 14], ['neck', longneck, 4], ['rex', () => biped(REX), 1], ['raptor', () => biped(RAPTOR), 3], ['serpent', () => kit.A.serpent(), 1]];
  const queue = []; want.forEach(([k, mk, n]) => { for(let i = 0; i < n; i++) queue.push([k, mk]); });
  const inUse = new Map(), temp = new Set();   // creatures out on the course, and things a scene added (rolling rocks)
  const grab = k => { if(!stock[k].length){ const w = want.find(x => x[0] === k); stock[k].push(w[1]()); } const c = stock[k].pop(); inUse.set(c, k); scene.add(c.g); return c; };
  const give = (k, c) => { if(!inUse.has(c)) return; inUse.delete(c); scene.remove(c.g); stock[k].push(c); };
  // a new ride starts with an empty stage: every scene stops, every creature goes back
  function clearScenes(){
    actors.length = 0; timers.length = 0; spots.length = 0; cineDir.reset(); inUse.forEach((k, c) => { scene.remove(c.g); stock[k].push(c); }); inUse.clear(); circlers.length = 0;
    temp.forEach(m => scene.remove(m)); temp.clear(); bombs.forEach(b => { b.live = false; b.m.visible = false; }); sky.on = false;
    threat.hidden = true; heartLevel = 0; lookBack = null; rainbow.visible = false; lavafall.visible = false; craterLight.intensity = 0; [...pools, worms].forEach(q => q.clear());
  }

  /* ---------- sounds and things to say ---------- */
  sfx.add('rumble', (p, tone, hiss) => { hiss({type: 'lowpass', f: 160, f2: 80, dur: 2.6, vol: 0.4 * p.vol, a: 0.5}); tone({f: 40, f2: 30, dur: 2.4, vol: 0.28 * p.vol, a: 0.4}); });
  sfx.add('boom', (p, tone, hiss) => { hiss({type: 'lowpass', f: 1200, f2: 90, dur: 3.4, vol: 0.6 * p.vol, a: 0.01}); tone({f: 60, f2: 26, type: 'sawtooth', lp: 300, dur: 3, vol: 0.45 * p.vol, a: 0.02}); });
  sfx.add('steam', (p, tone, hiss) => { hiss({type: 'highpass', f: 2600, f2: 3600, dur: 1.8, vol: 0.13 * p.vol, a: 0.3, pan: p.pan}); });
  sfx.add('geyser', (p, tone, hiss) => { hiss({f: 400, f2: 2600, q: 0.6, dur: 3, vol: 0.4 * p.vol, a: 0.3}); hiss({type: 'lowpass', f: 320, dur: 2.4, vol: 0.25 * p.vol, a: 0.1}); });
  sfx.add('thud', (p, tone, hiss) => { tone({f: 62, f2: 34, dur: 0.32, vol: 0.32 * p.vol, pan: p.pan}); hiss({type: 'lowpass', f: 220, dur: 0.22, vol: 0.18 * p.vol, pan: p.pan}); });
  sfx.add('screech', (p, tone) => { tone({f: 1500, f2: 900, type: 'sawtooth', lp: 2600, dur: 0.5, vib: 18, vol: 0.07 * p.vol, pan: p.pan}); tone({f: 1900, f2: 1100, type: 'sawtooth', lp: 2600, dur: 0.4, vol: 0.05 * p.vol, at: 0.14, pan: p.pan}); });
  sfx.add('cry', (p, tone) => { tone({f: 520, f2: 300, type: 'sawtooth', lp: 1400, dur: 0.9, vib: 9, vol: 0.12 * p.vol, a: 0.05, pan: p.pan}); tone({f: 260, f2: 170, type: 'square', lp: 700, dur: 1.0, vol: 0.08 * p.vol, a: 0.08, at: 0.05, pan: p.pan}); });   // the giant: low and hoarse
  sfx.add('wingbeat', (p, tone, hiss) => { hiss({type: 'lowpass', f: 380, f2: 140, dur: 0.38, vol: 0.32 * p.vol, a: 0.06, pan: p.pan}); tone({f: 55, f2: 40, dur: 0.3, vol: 0.12 * p.vol, a: 0.05, pan: p.pan}); });
  sfx.add('wind', (p, tone, hiss) => { hiss({f: 700, f2: 1500, q: 0.5, dur: 3.2, vol: 0.14 * p.vol, a: 0.8}); });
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
    catch: ['Nice catch, big bird!', 'Taxi! To the lake, please.', 'Talons! TALONS!'],
    rival: ['Hey! Get your own boat!', 'I’m spoken for!', 'Not the face!'],
    drop: ['Gently! GENTLY!', 'Wait, not from up here!', 'Cannonbaaaall!'],
    splash: ['Splashdown!', 'Again! Again!'],
    after: ['Is it over?', 'So… quiet.', 'Everything glows now.'],
    raptor: ['Little ones! Bitey little ones!', 'Raptors! Keep rowing!'],
    tow: ['Hitching a ride!', 'Wait for meee!', 'Thanks for the tow!', 'Chain on!']
  };
  const used = {};
  // Ember Duo: either of you may say it; the cyclist's words are about pedals and the raft, not oars and the boat
  const talker = () => duoOn() && S.bike.who && (!S.row.who || Math.random() < 0.45) ? 'bike' : 'row';
  const forBike = x => x.replace(/\boars\b/g, 'pedals').replace(/\boar\b/g, 'paddle wheel').replace(/\bboat\b/g, 'raft').replace(/\bROW\b/g, 'PEDAL').replace(/\bRow\b/g, 'Pedal').replace(/\browing\b/g, 'pedalling');
  const say = (cat, delay) => { const l = LINES[cat]; if(!l) return; let i; do i = Math.floor(Math.random() * l.length); while(l.length > 1 && i === used[cat]); used[cat] = i; const who = talker(); setTimeout(() => { try{ kit.CHAT.say(who, who === 'bike' ? forBike(l[i]) : l[i]); }catch(e){} }, (delay ?? 0.6) * 1000); };

  /* ---------- the ride: laps, the camera, the map ---------- */
  const MARKS = [{s: 60}, {s: 215}, {s: 420}, {s: 680}, {s: 780}, {s: 940}, {s: VENT}];
  const map = miniMap(track, SECTORS, MARKS, $('mmap'));
  const laps = makeLaps(kit, {get id(){ return duoOn() && S.bike.who && S.row.who ? 'emberduo' : 'ember'; }, get name(){ return duoOn() ? 'Ember Duo' : 'Ember River'; },
    get lane(){ if(!duoOn()) return undefined; const b = !!S.bike.who, r = !!S.row.who; return b && !r ? 'bike' : r && !b ? 'row' : undefined; },   // best laps: per rider, or per pair
    track, sectors: SECTORS, mapInfo: map.info, onStart: () => { planLap(laps.st.lap); paradise.value = ph===0 ? 1 : 0; prevS = laps.st.s; started = true; pairD = 0; clearScenes(); }});
  const cc = chaseCam(T), cam = cc.cam, cineDir = director(T, Math.random);
  const threat = $('threat'), gaugeEl = $('gauge'), gaugeL = $('gauge-l');
  const flashEl = document.createElement('div'); flashEl.style.cssText = 'position:fixed;inset:0;pointer-events:none;opacity:0;background:radial-gradient(ellipse at center,#fff4d0 0%,#ff7a20cc 55%,#6a1000ee 100%);z-index:2;mix-blend-mode:screen';
  document.body.appendChild(flashEl); let glare = 0;

  /* ---------- the director: what happens where, lap by lap ---------- */
  // phase of the volcano: 0 quiet, 1 rumbling, 2 eruption, 3 aftermath; laps 5 on start the cycle again, and the sectors pick their versions afresh
  let ph = 0, lapNo = 1, vers = {}, lastVers = {}, cues = [], actors = [], timers = [], clock = 0, erupted = false, gauge = 0, pulseT = -99, prevS = 0, liftOn = 0, liftFade = 0, sky = {on: false};
  const later = (sec, fn) => timers.push({at: clock + sec, fn});
  const act = fn => actors.push(fn);
  const boatS = () => laps.st.s;
  const passed = (a, b, x) => { const da = track.ahead(a, x), db = track.ahead(a, b); return db < 200 && da > 0 && da <= db; };   // did the boat go from a to b past x
  const hear = (name, x, z, o) => { const d = Math.hypot(x - FOC.x, z - FOC.z); sfx.play(name, Object.assign({vol: clamp(1.6 / (1 + d / 14), 0.05, 1), pan: clamp(((x - FOC.x) * -F.tz + (z - FOC.z) * F.tx) / 20, -1, 1)}, o || {})); };
  const F = {tx: 0, tz: -1};   // which way the boat faces
  function planLap(n){
    lapNo = n; ph = (n - 1) % 4; erupted = false;
    weather.age = Infinity;
    weather.next = 0;
    skyU.strike.value = 0;
    for(const jump of jumps) jump.age = 0;
    // from lap 5 each sector picks a version of its own, never the same as last time; the volcano's own moments stay with its phase
    vers = {}; for(const k of ['lake', 'gorge', 'ford', 'falls', 'tube']){ let v = ph; if(n >= 5){ do v = Math.floor(rnd() * 4); while(v === lastVers[k]); } vers[k] = v; lastVers[k] = v; }
    vers.rex = ph; vers.raptors = n >= 3 && rnd() < 0.25; vers.rival = n >= 2 && rnd() < 0.25;
    SECTORS[5].say = ph === 1 ? 'Sprint: outrun the rex' : ph === 2 ? 'Sprint: outrun the ash' : null;
    for(const p of paintings){ p.visible = vers.tube === 1 || vers.tube === 2; } paintMat.map = vers.tube === 2 ? paintTexs.erupt : paintTexs.rex; paintMat.needsUpdate = true;
    gemPower.value = vers.tube === 3 ? 2.4 : 1.25;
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
    if(v === 1){ quake(0.48); say('quake', 1.5); for(let k = 0; k < 6; k++) later(k * 0.4, () => { const q = track.side(boatS() + rr(10, 50), rr(-30, 30), 0, P1); ringAt(q.x, 40.08, q.z, rr(6, 12)); }); }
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
          const want = (packV || 4) * (h.slow || 1) + (h.kid ? Math.sin(t * 0.8) * 0.6 : 0.3); h.sp = h.sp ?? s + h.ds; h.sp += want * dt; spd = want;
          if(track.ahead(s, h.sp) > 60 && track.ahead(s, h.sp) < 400) h.sp -= want * dt * 0.6;
          const c = track.side(h.sp, h.off, 0, P1); x = c.x; z = c.z; y = groundAt(x, z); yaw = track.yawOf(c.tx, c.tz); q.pose({neck: -0.1}); q.look = null;
        } else { x = h.x; z = h.z; y = groundAt(x, z); yaw = h.yaw;
          const near = Math.hypot(x - boat.position.x, z - boat.position.z) < 40;
          if(h.watch && near){ q.pose({neck: -0.15, head: 0.1}); q.look = {x: boat.position.x, s: -boat.position.z}; } else if(h.graze){ q.pose({neck: 1.25, head: 0.3}); q.look = null; } else { q.pose({neck: 0.1}); q.look = null; } }
        // The bank herd stops grazing and looks toward the strike in staggered beats.
        // Keep the crossing animal's neck pose so the boat still passes beneath it.
        if(ph===1 && !h.run && h.cross==null){
          const age = weather.age-0.4-0.45*Math.sin(h.sc*13);
          if(age>0 && age<5){
            q.pose({neck:-0.32+0.09*Math.sin(age*4),head:-0.21+0.12*Math.cos(age*3)});
            q.look = weather.target;
          }
        }
        q.g.position.set(x, y, z); q.g.rotation.y = yaw; q.g.scale.setScalar(h.sc); q.sc = h.sc; q.update(dt, clock, spd, {x, s: -z, yaw});
      }
      stepT -= dt; if(stepT < 0 && herd.length){ stepT = v === 2 ? 0.35 : 0.9; const h = pick(herd); hear('thud', h.q.g.position.x, h.q.g.position.z, {vol: v === 2 ? 1 : 0.6}); if(v === 2) cc.shake(0.25); }
      if(track.ahead(503, s) < 300 && track.ahead(503, s) > 40){ herd.forEach(h => give('neck', h.q)); return false; }
    });
  }
  function raptors(from, to){ const pack = []; for(let k = 0; k < 3; k++){ const r = grab('raptor'); pack.push({r, ds: ph===2 ? 15+k*4 : rr(-6, 10), off: (k % 2 ? 1 : -1) * (HALF(from + 30) + rr(5, 9)), wob: rr(0, 6)}); } say('raptor', 2.5); spot(pack[0].r.g, 3, 30);
    act(dt => { const s = boatS(); for(const k of pack){ k.sp = k.sp ?? s + k.ds; const want = (packV || 4) + Math.sin(clock * 0.9 + k.wob) * 1.2; k.sp += want * dt; const c = track.side(k.sp, k.off + Math.sin(clock * 1.3 + k.wob) * 1.2, 0, P1);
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
      act(dt => { t += dt; const s = boatS(); for(const f of flock){ f.ds += (packV + 3 + t * 1.5) * dt - packV * dt; const q = track.side(s + f.ds, f.off + Math.sin(clock * 3 + f.sp) * 0.8, f.h + Math.sin(clock * 4 + f.sp) * 0.5, P1); f.p.g.position.set(q.x, q.y, q.z); f.p.g.rotation.y = track.yawOf(F.tx, F.tz) + Math.sin(clock * 2 + f.sp) * 0.3; f.p.g.scale.setScalar(0.55); f.p.update(dt, 1, Math.sin(clock * 3 + f.sp) * 0.3); }
        if(t > 9){ flock.forEach(f => give('pterS', f.p)); return false; } }); }
    if(v === 2){ let t = 0; act(dt => { t += dt; if(Math.random() < dt * 0.5) quake(0.35); if(Math.random() < dt * 6){ const q = tubeArch(boatS() + rr(5, 40), Math.PI / 2 + rr(-0.6, 0.6), 0.92, P1); fire.add(q.x, q.y, q.z, 0, -2, 0, 1.6, 0.7, 0.3, 1); } return t < 26 && boatS() < 880; }); }
  }
  // 6 · Rex Run
  function rexScene(){
    let escapeS;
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
          const want = effWant(1.55), mine = packV; if(!roared){ roared = true; kit.banner('REX!', 'Sprint!', 'scary'); hear('roar', boat.position.x, boat.position.z, {vol: 1}); say('chase', 1); cc.shake(0.4); }
          if(s < 1036){ gap += (mine - want) * dt; gap = clamp(gap, 1, 40); } else { gap += 6 * dt; }
          if(clock > nextLook && s < 1030){ const first = !nextLook; nextLook = clock + 9; lookBack = {from: clock, to: clock + (first ? 3.4 : 2.4), at: new T.Vector3()}; }
          if(gap < 3 && clock > chomp){ chomp = clock + 4; gap = 13; sfx.play('bite'); kit.flash(1); cc.shake(0.6); say('chomp', 0.3); kit.banner('Chomp!', 'Missed! Keep sprinting', 'scary'); }
          const c = track.side(tailS() - Math.min(gap, 24), runOff, 0, P1); x = c.x; z = c.z; yaw = track.yawOf(c.tx, c.tz);   // drawn no further back than you can see it
          if(lookBack) lookBack.at.set(x, groundAt(x, z) + 5, z); if(s < 1036) chasing(x, groundAt(x, z) + 5, z); spd = s < 1036 ? Math.max(4, mine + (want - mine)) : Math.max(0, 6 - t * 0.2); pose = {roar: gap < 8 ? 1 : 0, look: 0.3};
          if(s < 1036){ threat.hidden = false; threat.textContent = 'Rex ' + Math.max(0, Math.round(gap)) + ' m behind'; threat.dataset.hot = gap < 8 ? '1' : '0'; heartLevel = clamp((20 - gap) / 18, 0, 1); }
          else if(!done){ done = true; threat.hidden = true; heartLevel = 0; kit.banner('You escaped!', 'It gave up at the basin', 'gold'); say('escaped', 0.6); hear('roar', x, z); sfx.play('escape'); }
          if(Math.random() < dt * 3) hear('thud', x, z);
        } }
      if(v === 2){   // the volcano blew: it runs with you this time
        // Start each escape just outside the tube. Keep the animal in sight through the bends.
        const want = packV*1.03+0.45;
        escapeS = clamp((escapeS ?? 892)+want*dt,Math.max(892,s+10),Math.max(892,s+26));
        const c = track.side(escapeS, runOff, 0, P1); x = c.x; z = c.z; yaw = track.yawOf(c.tx, c.tz); spd = want; pose = {look: Math.sin(clock * 1.5) * 0.4};
        if(!roared && track.ahead(880, s) < 200){ roared = true; later(4, () => say('friends')); } if(s > 1040) done = true; }
      rex.g.position.set(x, groundAt(x, z), z); rex.g.rotation.y = yaw; rex.g.scale.setScalar(3.6); rex.update(dt, clock, spd, pose);
      if(done && (track.ahead(1060, s) < 300 || v !== 1)){ if(track.ahead(at + 80, s) < 300 || v === 1){ give('rex', rex); threat.hidden = true; heartLevel = 0; return false; } }
    });
    if(vers.raptors && v !== 1 && v !== 2) raptors(890, 1030);
  }
  let heartLevel = 0, lookBack = null, started = false;
  // Ballistic streams break into smaller pieces at the crest. Reuse two batches
  // for the entire route, leaving the channel between the banks open.
  const ventsOfLava = [238,262,326,396,465,528,548,574,595,613,636,654,673,886,907,929,958,978,1004,1024]
    .map((at,i)=>track.side(at,(i%2 ? -1 : 1)*HALF(at)*0.86,0,{}));
  const molten = new T.InstancedMesh(new T.IcosahedronGeometry(1,1),
    new T.ShaderMaterial({
      vertexShader:`
        varying vec3 heat;
        void main(){
          vec3 n = normalize(normalMatrix*mat3(instanceMatrix)*normal);
          float facing = max(0.0,n.z);
          heat = mix(vec3(0.49,0.014,0.001),instanceColor,facing*facing);
          gl_Position = projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.0);
        }`,
      fragmentShader:`
        varying vec3 heat;
        void main(){
          gl_FragColor = vec4(heat,1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`
    }),512);
  molten.instanceColor = new T.InstancedBufferAttribute(new Float32Array(512*3),3);
  const debris = new T.InstancedMesh(new T.DodecahedronGeometry(1,0),
    new T.MeshStandardMaterial({color:0x37232b,flatShading:true,emissive:0x731607}),80);
  for(const batch of [molten,debris]){
    batch.frustumCulled = false;
    batch.count = 0;
    scene.add(batch);
  }
  const jetColor = C(0), coreColor = C(0xffa521), crustColor = C(0xeb2706);
  function apocalypseStep(s,t,dt){
    const active = ph===2;
    burnLevel.value = active ? 0.68+0.32*smooth(250,890,s) : 0;
    bankFire.visible = active;
    molten.count = debris.count = 0;
    if(!active || s>1070) return;
    for(const p of burnSites){
      if(p.s<s-14 || p.s>s+65) continue;
      for(let k=per(6,dt);k>0;k--){
        smoke.add(p.x,p.y+1.9,p.z,1.2,2.8,0.6,3.8,1.6,5.4,0.52);
        cinders.add(p.x,p.y+1.3,p.z,0.7+Math.random(),3+Math.random()*2,0.4,2,0.19,0.03,0.96);
      }
    }
    for(let i=0;i<ventsOfLava.length;i++){
      const p = ventsOfLava[i], ahead = p.s-s;
      if(ahead < -18 || ahead>83) continue;
      const side = i%2 ? -1 : 1;
      const pulse = 0.5+0.5*Math.sin(2.2*t+i*3.45);
      const maxHeight = p.s<510 ? 4.6 : 8.4;
      const period = Math.sqrt(8*maxHeight/18);
      for(let j=0;j<64;j++){
        const age = (j*period/64+t)%period;
        const launchPower = 0.5+0.5*Math.sin(2.2*(t-age)+i*3.45);
        const height = maxHeight*(0.26+0.74*launchPower);
        const u = age/Math.sqrt(8*height/18);
        if(u>=1) continue;
        const reach = 2.4+1.6*launchPower;
        const spread = u*(0.32+0.9*launchPower);
        const lateral = side*reach*u+Math.sin(j*17)*spread;
        const along = 1.1*u+Math.cos(j*7.3)*spread;
        const size = (0.38+0.065*Math.sin(j*3.1))*(1-0.82*u);
        dm.position.set(p.x+p.rx*lateral+p.tx*along,p.y+4*height*u*(1-u)+spread*Math.sin(j*2.4),p.z+p.rz*lateral+p.tz*along);
        dm.scale.set(size,size*(1.15+Math.abs(1-2*u)*1.6),size);
        dm.rotation.set(side*p.rz*0.2,t+j,-side*p.rx*0.2,'ZXY');
        dm.updateMatrix();
        jetColor.copy(coreColor).lerp(crustColor,clamp(u+0.24*Math.sin(j*7),0,1)).multiplyScalar(1.55);
        molten.setColorAt(molten.count,jetColor);
        molten.setMatrixAt(molten.count++,dm.matrix);
      }
      for(let k=per(23*pulse,dt);k>0;k--){
        sparks.add(p.x,p.y+0.2,p.z,Math.sin(k+t)*1.6,6+Math.random()*8,Math.cos(k+t)*1.6,2.4,0.22,0.04,1);
      }
      if(p.s<510) continue;
      // Tumbling fragments land beyond the edge of the rowing line.
      for(let j=0;j<7;j++){
        const period = 2.5+0.24*j, age = (t+i*1.63+j*1.18)%period;
        const off = side*(p.half+2+j*0.83), along = (j-3)*2.7;
        const x = p.x+p.rx*off+p.tx*along, z = p.z+p.rz*off+p.tz*along;
        const floor = Math.max(p.y,groundAt(x,z)), size = 0.18+0.07*j;
        if(age<dt) sparks.add(x,floor+0.2,z,0.4,3.6,0.2,0.8,0.68,0.08,1);
        const y = floor+4.905*(period*period-age*age);
        dm.position.set(x+side*(period-age)*2.8,y,z+period-age);
        dm.scale.set(size,size*1.45,size*0.84);
        dm.rotation.set(age*4,j+age*3,age*2);
        dm.updateMatrix();
        debris.setMatrixAt(debris.count++,dm.matrix);
        if(Math.random()<dt*17) cinders.add(dm.position.x,y,dm.position.z,0,0.8,0,0.55,size,0.05,0.85);
      }
    }
    if(molten.count){
      molten.instanceMatrix.needsUpdate = true;
      molten.instanceColor.needsUpdate = true;
    }
    if(debris.count) debris.instanceMatrix.needsUpdate = true;
  }

  // the eruption: at the far end of the tube, on lap 3 of each cycle
  function eruption(){
    // The chase camera faces the crater for the first five seconds.
    later(S.view.row==='fp' ? 0.3 : 4.5,()=>{
      if(ph===2 && boatS()<1000) scatterFlock(boatS(),-1);
    });
    raptors(890,1030);
    erupted = true; kit.banner('ERUPTION!', 'Outrun the ash', 'scary'); sfx.play('boom'); sfx.play('rumble'); glare = 1; cc.shake(1.4); say('erupt', 0.8); takeT = clock;
    let t = 0, gap = 32, bombT = 0, singe = 0;
    act(dt => {
      if(ph!==2){ craterLight.intensity = 0; threat.hidden = true; heartLevel = 0; return false; }
      t += dt; const s = boatS();
      const blast = t < 8 ? 1 : 0.45;   // the first seconds are the biggest
      for(let k = per(380 * blast, dt); k > 0; k--) fire.add(craterTop.x + rr(-8, 8), craterTop.y + 2, craterTop.z + rr(-8, 8), rr(-16, 16), rr(35, 75) * blast + 10, rr(-16, 16), rr(2.5, 4.5), rr(12, 22), 4, 1);
      if(t < 60) for(let k = per(45, dt); k > 0; k--) cloud.add(craterTop.x + rr(-12, 12), craterTop.y + rr(10, 60), craterTop.z + rr(-12, 12), rr(-4, 4) + 3, rr(14, 26), rr(-4, 4), rr(10, 16), rr(40, 60), rr(110, 170), 0.9);
      craterLight.intensity = (t < 8 ? 9 : 4) * (0.8 + 0.2 * Math.sin(clock * 13) * Math.sin(clock * 7.3)) * (t < 90 ? 1 : smooth(120, 90, t));
      if(t > 6 && s < 1030 && !lookBack && clock > (eruption.nextLook || 0)){ eruption.nextLook = clock + 11; lookBack = {from: clock, to: clock + 2.8, at: new T.Vector3()}; }
      if(s < 1040){ const q = track.side(tailS() - gap - 6, 0, 7, P2); if(lookBack) lookBack.at.set(q.x, q.y, q.z); chasing(q.x, q.y, q.z); }
      // lava bombs, landing round the boat
      bombT -= dt; if(s < 1040 && bombT < 0){ bombT = rr(0.45, 0.9); bomb(); }
      // the ash cloud rolls down the slope behind you
      if(s < 1040){ const want = effWant(1.5), mine = packV; gap = clamp(gap + (mine - want) * dt, 2, 45);
        if(gap < 4 && clock > singe){ singe = clock + 5; gap = 16; kit.flash(1); cc.shake(0.5); kit.banner('Singed!', 'Keep going!', 'scary'); sfx.play('sizzle'); say('ash', 0.3); }
        threat.hidden = false; threat.textContent = 'Ash cloud ' + Math.round(gap) + ' m behind'; threat.dataset.hot = gap < 10 ? '1' : '0'; heartLevel = clamp((22 - gap) / 20, 0, 1);
        for(let k = per(170, dt); k > 0; k--){ const q = track.side(tailS() - gap - rr(0, 25), rr(-20, 20), rr(0, 16), P1); cloud.add(q.x, q.y, q.z, F.tx * 5 + rr(-1, 1), rr(-0.5, 1.5), F.tz * 5 + rr(-1, 1), rr(3, 5), rr(8, 12), rr(16, 26), 0.95); }
        if(Math.random() < dt * 4){ const q = track.side(tailS() - gap - rr(0, 10), rr(-14, 14), rr(1, 8), P1); fire.add(q.x, q.y, q.z, 0, rr(0, 2), 0, 0.8, rr(3, 6), 1, 0.8); } }   // glowing embers inside it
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
  // 8 · The Sky Ride: the geyser throws you straight up, a giant pterosaur takes the boat at the top and flies you home to the lake
  // shares of the ride: the top of the column, the catch, letting go; the course runs at SKY_V so the splash lands on the lap line
  const RIDE = {up: 0.17, dive: 0.12, grab: 0.27, rel: 0.89, dur: 22}, SKY_V = (L - VENT) / RIDE.dur, GRIP = 3.05;
  const rideU = s => clamp((s - VENT) / (L - VENT), 0, 1), easeIO = x => x * x * (3 - 2 * x), carryW = x => x * x * (2 - x);
  const angTo = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a)), tanAt = (w, out) => flyPath.getTangentAt(clamp(w, 0, 1), out);
  const sV = new T.Vector3(), sW = new T.Vector3(), sX = new T.Vector3(), sY = new T.Vector3(), UPV = new T.Vector3(0, 1, 0);
  const homeYaw = track.yawOf(HOME.tx, HOME.tz);
  const visitors = skyVisitors({T,ball,tube,spike,sculpt,shade,apex:APEX});
  scene.add(visitors.root);
  const DROPCAM = (() => { const c = [-1, 1].map(sd => ({x: HOME.x - HOME.tz * sd * 18 + HOME.tx * 12, z: HOME.z + HOME.tx * sd * 18 + HOME.tz * 12})); return lakeQ(c[0].x, c[0].z) < lakeQ(c[1].x, c[1].z) ? c[0] : c[1]; })();   // on the water, on the lake's side of the landing
  function launch(){
    if(sky.on) return;
    const full = gauge > 0.85; kit.banner(full ? 'Full power!' : 'Geyser launch!', 'Hold on!', 'gold'); sfx.play('geyser', {vol: full ? 1.25 : 0.95}); say('lift', 1.4); liftOn = clock; liftFade = 1; cc.shake(full ? 0.75 : 0.5);
    for(let k = 0; k < (full ? 300 : 200); k++) spray.add(ventP.x + rr(-2.5, 2.5), ventP.y + rr(0, 3), ventP.z + rr(-2.5, 2.5), rr(-6, 6), rr(16, full ? 38 : 30), rr(-6, 6), rr(1.5, 3), rr(0.5, 1), 0.2, 0.9);
    const g = grab('giant'); g.g.scale.setScalar(4.6); g.reach(0);
    const t0 = tanAt(0, sV); Object.assign(sky, {on: true, g, full, yaw0: track.yawOf(ventP.tx, ventP.tz), yawF: track.yawOf(t0.x, t0.z), caught: false, cried: false, let: false, after: -1, bank: 0, yawPrev: null, beat: 0, u: 0,
      escorts: [grab('ptero'), grab('ptero')], rival: vers.rival ? grab('ptero') : null, snapped: false, relPos: new T.Vector3(), relVel: new T.Vector3(), relYaw: 0});
    sky.escorts.forEach(p => { p.g.scale.setScalar(2.3); p.g.position.set(0, -500, 0); }); if(sky.rival){ sky.rival.g.scale.setScalar(3.4); sky.rival.g.position.set(0, -500, 0); }
    later(1.2, () => { hear('cry', ventP.x, ventP.z, {vol: 0.5}); });
  }
  function endSky(){ if(!sky.on) return; give('giant', sky.g); sky.escorts.forEach(p => give('ptero', p)); if(sky.rival) give('ptero', sky.rival); sky.on = false; }
  // where the giant is tt seconds after letting go: on along its heading, climbing (leaves its heading in sX)
  const away = (tt, out) => { sX.copy(sky.relVel).setY(0).normalize(); return out.copy(sky.relPos).addScaledVector(sX, 24 * tt).add(UPV.set(0, GRIP + 3 * tt * tt, 0)); };
  // puts a flyer at p facing along d, banked
  function flyer(c, p, d, bank, flap, dt){ c.g.position.copy(p); c.g.rotation.y = track.yawOf(d.x, d.z); c.g.rotation.x = Math.atan2(d.y, Math.hypot(d.x, d.z)) * 0.7; c.update(dt, flap, bank); }
  // every frame of the ride: where the boat is, the giant, its escorts, and the camera's cue
  function skyStep(dt, s, t){
    const g = sky.g, inAir = s >= VENT - 1.5 && s < L;
    if(!inAir){   // after the splash the giant climbs away over the lake, then everyone goes home
      if(!sky.let){ sky.let = true; flyPath.getPointAt(1, sky.relPos); sky.relVel.copy(tanAt(1, sV)).multiplyScalar(26); }   // a slow frame skipped the drop
      if(sky.after < 0) sky.after = 0; sky.after += dt; const tt = (1 - RIDE.rel) * RIDE.dur + sky.after;
      flyer(g, away(tt, sW), sV.copy(sX).setY(0.3), -0.35, 1, dt);
      sky.escorts.forEach((p, i) => { const sd = i ? 1 : -1, sp = 26 + i * 4 + 6 * tt; flyer(p, sY.set(sW.x - sX.z * sd * sp, sW.y + 2 + 3 * tt, sW.z + sX.x * sd * sp), sV.copy(sX).setY(0.3), sd * 0.35, 0.9, dt); });
      if(sky.after > 6) endSky(); return; }
    const u = rideU(s); sky.u = u;
    let yaw, pitch = 0, roll = 0;
    const P = sW;   // the boat
    if(u < RIDE.grab){
      // up the column, then held at its top while the giant comes down out of the sky
      const k = clamp(u / RIDE.up, 0, 1); P.set(ventP.x, lerp(ventP.y, APEX, 1 - Math.pow(1 - k, 2.4)) + (k >= 1 ? Math.sin(t * 2.6) * 0.35 : 0), ventP.z);
      P.x += Math.sin(t * 3.1) * 0.25 * k; P.z += Math.cos(t * 2.7) * 0.25 * k;
      yaw = sky.yaw0 + angTo(sky.yaw0, sky.yawF) * easeIO(clamp(u / RIDE.grab, 0, 1)); roll = Math.sin(t * 2.3) * 0.06 * k; pitch = Math.sin(t * 1.7) * 0.05 * k;
      const fw = sV.set(-Math.sin(sky.yawF), 0, -Math.cos(sky.yawF)), d0 = RIDE.grab - RIDE.dive;
      if(u < d0){   // circling high over the column, waiting
        const a = Math.atan2(-fw.z, -fw.x) - (d0 - u) * RIDE.dur * 0.5, q = sX.set(ventP.x + Math.cos(a) * 42, APEX + 34, ventP.z + Math.sin(a) * 42);
        flyer(g, q, sY.set(-Math.sin(a), 0, Math.cos(a)), 0.42, 0.55, dt); g.reach(0);
      } else {   // the dive, flaring at the bottom with the legs down
        const x = (u - d0) / RIDE.dive, e = easeIO(x), a0 = sX.set(ventP.x - fw.x * 42, APEX + 34, ventP.z - fw.z * 42), c1 = sY.set(ventP.x - fw.x * 10, APEX + 14, ventP.z - fw.z * 10), end = new T.Vector3(P.x, P.y + GRIP, P.z);
        const q = new T.Vector3().copy(a0).multiplyScalar((1 - e) * (1 - e)).addScaledVector(c1, 2 * (1 - e) * e).addScaledVector(end, e * e);
        const d = new T.Vector3().copy(c1).sub(a0).multiplyScalar(2 * (1 - e)).addScaledVector(end.clone().sub(c1), 2 * e);
        if(x > 0.85) d.y = Math.max(d.y, 0.6 * d.length());   // pull up to brake
        flyer(g, q, d.lengthSq() > 1e-4 ? d.normalize() : fw, 0, x < 0.55 ? 0.1 : 1, dt); g.reach(smooth(0.45, 0.9, x));
        if(!sky.cried && x > 0.15){ sky.cried = true; hear('cry', q.x, q.z, {vol: 1}); sfx.play('wind', {vol: 0.6}); }
      }
    } else if(u < RIDE.rel){
      // carried home: the boat hangs from the talons and leans with the giant through the turns
      if(!sky.caught){ sky.caught = true; sfx.play('screech', {vol: 1}); sfx.play('thud', {vol: 1}); cc.shake(0.6); kit.banner('Got you!', 'Pterosaur taxi to the lake', 'gold'); say('catch', 0.8); g.reach(1); }
      const w = carryW((u - RIDE.grab) / (RIDE.rel - RIDE.grab)); flyPath.getPointAt(w, P); const d = tanAt(w, sV);
      yaw = track.yawOf(d.x, d.z); pitch = Math.atan2(d.y, Math.hypot(d.x, d.z)) * 0.7;
      if(sky.yawPrev !== null && dt > 0) sky.bank = lerp(sky.bank, clamp(angTo(sky.yawPrev, yaw) / dt * 0.9, -0.7, 0.7), Math.min(1, dt * 2));
      let extra = 0;
      if(sky.rival){   // a rival comes in from the side, snaps at the boat and gets shaken off
        const r = clamp((w - 0.34) / 0.3, 0, 1), bell = Math.sin(r * Math.PI), sd = 1, sx = Math.cos(yaw), sz = -Math.sin(yaw), bx = -Math.sin(yaw), bz = -Math.cos(yaw);
        const q = sX.set(P.x + sx * sd * (5 + 40 * (1 - bell)) - bx * (3 + 10 * (1 - bell)), P.y + 2 + 18 * (1 - bell) * (r > 0.5 ? 1.6 : 1), P.z + sz * sd * (5 + 40 * (1 - bell)) - bz * (3 + 10 * (1 - bell)));
        flyer(sky.rival, r > 0 && r < 1 ? q : sX.set(0, -500, 0), sY.set(bx, r > 0.5 ? 0.4 : -0.2, bz), -sd * 0.5 * bell, 1, dt);
        if(!sky.snapped && r > 0.5){ sky.snapped = true; sfx.play('screech', {vol: 1}); later(0.15, () => sfx.play('screech', {vol: 0.8})); cc.shake(0.7); kit.banner('Hands off!', 'Another one wants you', 'scary'); say('rival', 0.5); }
        extra = -sd * 0.5 * bell;
      }
      roll = sky.bank + extra + Math.sin(t * 1.6) * 0.04; sky.yawPrev = yaw;
      if((sky.beat -= dt) < 0 && d.y > -0.08){ sky.beat = 0.8; hear('wingbeat', P.x, P.z, {vol: 0.7}); }
      if(u >= RIDE.rel - 0.005 && !sky.let){ sky.relPos.copy(P); sky.relVel.copy(d).multiplyScalar(flyPath.getLength() / ((RIDE.rel - RIDE.grab) * RIDE.dur)); sky.relYaw = yaw; }
    } else {
      // let go: the boat falls the last few metres into the lake, turning to face down the river
      if(!sky.let){ sky.let = true; if(!sky.relVel.lengthSq()){ flyPath.getPointAt(1, sky.relPos); sky.relVel.copy(tanAt(1, sV)).multiplyScalar(26); sky.relYaw = track.yawOf(sky.relVel.x, sky.relVel.z); }
        hear('cry', sky.relPos.x, sky.relPos.z, {vol: 0.9}); kit.banner('Bombs away!', '', 'cute'); say('drop', 0.2); }
      const x = (u - RIDE.rel) / (1 - RIDE.rel), T0 = (1 - RIDE.rel) * RIDE.dur, tt = x * T0, vy0 = 0.6, gg = 2 * (sky.relPos.y - HOME.y + vy0 * T0) / (T0 * T0);
      P.copy(sky.relPos).lerp(HOME, 1 - (1 - x) * (1 - x)); P.y = sky.relPos.y + vy0 * tt - 0.5 * gg * tt * tt;
      yaw = sky.relYaw + angTo(sky.relYaw, homeYaw) * easeIO(x); pitch = -0.12 * Math.sin(x * Math.PI); roll = sky.bank * (1 - x);
      // the giant climbs away
      flyer(g, away(tt, sY), sV.copy(sX).setY(0.25), -0.35 * x, 1, dt); g.reach(1 - smooth(0, 0.5, x));
    }
    // the boat: placed, and the giant above it holding on
    boat.position.copy(P); boat.rotation.order = 'YXZ'; boat.rotation.set(pitch, yaw, roll); F.tx = -Math.sin(yaw); F.tz = -Math.cos(yaw);
    if(skyOff){ boat.updateMatrixWorld(); boat.localToWorld(sY.set(-skyOff, 0, 0)); boat.position.copy(sY); }   // Ember Duo: the boat on the left of the grip, the raft on the right
    if(u >= RIDE.grab && u < RIDE.rel){ boat.updateMatrixWorld(); boat.localToWorld(sX.set(skyOff, GRIP, 0.1)); g.g.position.copy(sX); g.g.rotation.set(pitch, yaw, roll); g.update(dt, clamp(0.6 + tanAt(carryW((u - RIDE.grab) / (RIDE.rel - RIDE.grab)), sY).y * 3, 0.3, 1), roll); g.g.rotation.z = roll; }
    // two escorts join after the catch and peel off when it lets go
    if(u >= RIDE.grab){ const k = smooth(RIDE.grab, RIDE.grab + 0.1, u), off = u > RIDE.rel ? (u - RIDE.rel) / (1 - RIDE.rel) : 0;
      const A = u > RIDE.rel ? g.g.position : P, ay = u > RIDE.rel ? track.yawOf(sky.relVel.x, sky.relVel.z) : yaw;   // in formation off the giant's wingtips, well clear of the camera
      sky.escorts.forEach((p, i) => { const sd = i ? 1 : -1, sx = Math.cos(ay), sz = -Math.sin(ay), bx = -Math.sin(ay), bz = -Math.cos(ay), side = 25 + i * 5 + off * 20, back = lerp(70, i * 6 - 4, k);
        flyer(p, sX.set(A.x + sx * sd * side - bx * back, A.y + 4 + Math.sin(t * 1.3 + i * 2) * 1.2 + off * 10, A.z + sz * sd * side - bz * back), sY.set(bx, 0.05 + off * 0.4, bz), roll * 0.8 + sd * off * 0.4, 0.8, dt); }); }
  }
  function splashdown(){ const p = track.at(0.5, {}); for(let k = 0; k < 220; k++) spray.add(p.x + rr(-2, 2), 40.2, p.z + rr(-2, 2), rr(-7, 7), rr(4, 15), rr(-7, 7), rr(1, 2.2), rr(0.4, 0.8), 0.2, 0.9);
    for(let k = 0; k < 4; k++) later(k * 0.25, () => ringAt(p.x, 40.08, p.z, 8 + k * 6)); sfx.play('splash', {vol: 1}); cc.shake(0.5); say('splash', 0.8); kit.banner('Splashdown!', 'Lap ' + laps.st.lap, 'cute'); }
  // ripples on the lake
  const rings = []; for(let k = 0; k < 12; k++){ const m = new T.Mesh(new T.RingGeometry(0.85, 1, 40).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({color: 0xe0fbff, transparent: true, opacity: 0, depthWrite: false})); m.visible = false; scene.add(m); rings.push({m, age: 9, life: 2, r: 1}); }
  function ringAt(x, y, z, r){ let o = rings[0]; for(const k of rings) if(k.age / k.life > o.age / o.life) o = k; o.m.position.set(x, y, z); o.r = r; o.age = 0; o.life = 2.4; }
  function quake(v){ cc.shake(v); sfx.play('rumble', {vol: v}); for(let k = 0; k < 10; k++){ const q = track.side(boatS() + rr(-10, 60), rr(-20, 20), 0, P1); smoke.add(q.x, groundAt(q.x, q.z) + 1, q.z, 0, rr(0.5, 1.5), 0, 3, 2, 5, 0.25); } }

  // A gust scatters a flock across the lake or ford before it climbs away.
  function scatterFlock(s,side){
    const phase = ph;
    const flock = Array.from({length:7},(_,i)=>{
      const c = grab('pterS');
      c.g.scale.setScalar(0.69+0.08*(i%4));
      return c;
    });
    const origin = track.at(s+28,{}), pos = new T.Vector3(), dir = new T.Vector3();
    let elapsed = 0;
    act(dt=>{
      elapsed += dt;
      if(elapsed>8 || ph!==phase){
        flock.forEach(c=>give('pterS',c));
        return false;
      }
      flock.forEach((c,i)=>{
        const t = elapsed-i*0.17;
        const off = side*(17-t*(9+i%3)), ahead = i*2+t*2;
        const loft = Math.max(0,t-1.6);
        const x = origin.x+origin.rx*off+origin.tx*ahead, z = origin.z+origin.rz*off+origin.tz*ahead;
        const y = origin.y+3.6+i%3+0.85*loft*loft+Math.sin(t*2+i);
        pos.set(x,Math.max(groundAt(x,z)+2,y),z);
        dir.set(2*origin.tx-side*origin.rx*(9+i%3),1.7*loft+2*Math.cos(t*2+i),2*origin.tz-side*origin.rz*(9+i%3)).normalize();
        flyer(c,pos,dir,side*(0.4*Math.sin(t+i)-0.18),t<3 ? 1 : 0.48,dt);
      });
      return true;
    });
  }
  const weather = {age:Infinity,next:0,target:{x:0,s:0},origin:{},side:1};
  const leafGust = new T.InstancedMesh(GL,new T.MeshLambertMaterial({side:T.DoubleSide}),40);
  leafGust.visible = false;
  leafGust.frustumCulled = false;
  scene.add(leafGust);
  for(let i=0;i<leafGust.count;i++) leafGust.setColorAt(i,C([0xc6da4f,0xffb130,0x6eb039,0xea6922][i%4]));
  function blowLeaves(age){
    const p = weather.origin;
    leafGust.visible = ph===1 && age<6 && (p.s<145 || (p.s>270 && p.s<520) || p.s>885);
    if(!leafGust.visible) return;
    for(let i=0;i<leafGust.count;i++){
      const u = clamp((age-0.045*i)/4.2,0,1), a = i*2.41+u*10;
      const off = weather.side*(p.half+5)*(1-2*u)+1.7*Math.sin(a);
      const along = i%8*3+u*6+Math.cos(a)*2;
      const y = 1.1+0.74*(i%6)+0.8*Math.sin(a*1.6)+2*(1-u);
      dm.position.set(p.x+p.rx*off+p.tx*along,p.y+y,p.z+p.rz*off+p.tz*along);
      dm.rotation.set(a,i+u*7,a*1.7);
      dm.scale.set(0.09,0.014,0.21).multiplyScalar(smooth(0,0.15,u)*(1-smooth(0.74,1,u)));
      dm.updateMatrix();
      leafGust.setMatrixAt(i,dm.matrix);
    }
    leafGust.instanceMatrix.needsUpdate = true;
  }
  const strikes = [38,122,304,384,478,570,645,908,1006,1080];
  function awakeningStep(s,dt){
    const active = ph===1;
    const power = active ? 0.32+0.68*smooth(0,1036,s) : 0;
    skyU.squall.value = lerp(skyU.squall.value,power,1-Math.exp(-dt*0.95));
    if(!active){ leafGust.visible = false; return; }
    if(!dt) return;
    const prev = weather.age;
    weather.age += dt;
    // Skip missed cues on a mid-lap start. Never replay a backlog or flash in the cave.
    while(weather.next<strikes.length && s>=strikes[weather.next]){
      const i = weather.next++, at = strikes[i];
      if(s-at>10 || weather.age<6) continue;
      const p = track.at(s+8,weather.origin), side = i%2 ? -1 : 1;
      weather.side = side;
      const offset = at===38 ? -0.44 : side*(0.41+0.075*Math.sin(i*4));
      const dir = skyU.boltDir.value.set(p.tx+p.rx*offset,p.tz+p.rz*offset).normalize();
      skyU.boltSeed.value = i+0.25;
      weather.target.x = p.x+dir.x*400;
      weather.target.s = -p.z-dir.y*400;
      weather.age = 0;
      if(at===38 || at===304) scatterFlock(s,side);
    }
    const age = weather.age;
    blowLeaves(age);
    skyU.strike.value = smooth(0,0.12,age)*(1-smooth(0.15,1.12,age));
    if(prev<1.4 && age>=1.4){
      quake(0.24+0.18*power);
      if(LAVA(s)>0.9){
        for(let i=0;i<4;i++){
          const at = s+10+i*6, side = i%2 ? 1 : -1;
          const q = track.side(at,side*HALF(at)*0.76,0.12,P1);
          for(let j=0;j<11;j++){
            sparks.add(q.x,q.y,q.z,Math.cos(j*2.4)*1.7,3+power*(j%6),Math.sin(j*2.4)*1.7,1.5,0.22,0.03,1);
          }
        }
      }
      // A short series of ripples marks the pressure wave in the open pools.
      if(s<110 || (s>1068 && s<1120)){
        for(const side of [-1,1]){
          const q = track.side(s+10,side*4,0,P1);
          ringAt(q.x,q.y+0.09,q.z,6);
        }
      }
    }
  }
  // light in the tunnel: a ring of light runs ahead with each stroke
  const lightRings = []; for(let k = 0; k < 4; k++){ const m = new T.Mesh(new T.TorusGeometry(1, 0.05, 6, 40), new T.MeshBasicMaterial({color: 0xa8f4ff, transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending, fog: false})); m.visible = false; scene.add(m); lightRings.push({m, s: 0, t: 9}); }
  let ringI = 0, tubeLight = 0;

  /* ---------- entering and leaving the tab ---------- */
  const boat = kit.boat, floatMats = kit.floats.map(f => f.material), mmapWrap = $('mmap');
  let inside = false, takeT = -99;
  function enter(){
    inside = true; scene.add(boat); kit.floats.forEach(f => { f.material = stoneHull; }); boat.add(glowLine); boat.visible = true;
    if(duoOn()){ mountBike(); raft.g.visible = true; duoShown = 0; kit.banner('Ember Duo', 'Rower in the boat · the bike drives the paddle raft', 'gold'); } else { unmountBike(); raft.g.visible = false; tow.visible = false; }
    pairD = 0; cc.reset(); planLap(laps.st.lap); prevS = laps.st.s; log('Course open' + (duoOn() ? ' (Ember Duo)' : ''));
  }
  function leave(){
    unmountBike(); raft.g.visible = false; tow.visible = false; pairD = 0; boat.visible = true; if(bTagHid && kit.tags){ kit.tags[0].visible = true; bTagHid = false; }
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
    // Ember Duo: who is shown. Nobody on either machine shows both; one person shows only their own vehicle
    const duo = duoOn(), B = S.bike, pdt = paused ? 0 : dt, rowOn = !duo || !!W.who || !B.who, bikeOn = duo && (!!B.who || !W.who), two = rowOn && bikeOn;
    const fpB = bikeOn && !!(S.view && S.view.bike === 'fp'), fpNow = !fpB && rowOn && !!(S.view && S.view.row === 'fp');
    const rs = kit.rowStep(pdt, fpNow ? 1 : undefined), bs = duo ? kit.bikeStep(pdt, fpB ? 1 : undefined) : null, sNow = laps.st.s, inLift = sNow >= VENT - 0.5;
    kit.dressTick(t);
    if(bs && bs.rev && B.who && B.v > 0.5 && !paused && sNow >= 1036 && sNow < VENT) gauge = Math.min(1, gauge + 0.05);   // the pedals pump the geyser too
    if(rs.caught && W.v > 0.5 && !paused && (!duo || W.who)){ catches++; pulseT = t; waterU.uPulseS.value = sNow; waterU.uPulseT.value = t;
      waterU.uStrokeOrigin.value.set(boat.position.x,boat.position.z);
      const lava = LAVA(sNow) > 0.5 && !inLift;
      for(const x of [-0.3, 0.3]){ kit.sternWheel.localToWorld(P2v.set(x, -0.2, 0)); for(let k = 0; k < 9; k++) (lava ? sparks : spray).add(P2v.x, P2v.y, P2v.z, rr(-1.2, 1.2), rr(2, 5), rr(-1.2, 1.2), rr(0.5, 1), lava ? 0.22 : 0.2, 0.05, 1); }
      sfx.play(lava ? 'spark' : 'stroke', {vol: 0.8});
      if(sNow >= 1036 && sNow < VENT){ gauge = Math.min(1, gauge + 0.12); const vv = vents.slice().sort((a, b) => Math.hypot(a.x - boat.position.x, a.z - boat.position.z) - Math.hypot(b.x - boat.position.x, b.z - boat.position.z)).slice(0, 2);
        vv.forEach(p => { for(let k = 0; k < 40; k++) spray.add(p.x + rr(-0.4, 0.4), p.y + 0.4, p.z + rr(-0.4, 0.4), rr(-1, 1), rr(8, 16), rr(-1, 1), rr(1, 1.8), rr(0.3, 0.6), 0.1, 0.9); hear('steam', p.x, p.z, {vol: 0.5}); }); }
      if(sNow > TUBE0 && sNow < TUBE1){ const r = lightRings[ringI++ % lightRings.length]; r.s = sNow + 2; r.t = 0; sfx.play('chime', {n: 1 + (catches % 4) * 0.125}); }
    }
    // speed: your effort, except in the countdown, and the geyser carries you up whatever you do
    let v = duo ? pairV(pdt, !paused && !S.ward && laps.st.count <= 0 && !inLift) : W.who ? W.v : 0; packV = v;
    if(inLift){ v = SKY_V; pairD = 0; }   // the Sky Ride runs to its own clock, whatever you do, and takes the two of you up together
    let before = prevS; laps.frame(dt, v, duo ? (B.who ? B.w : 0) + (W.who ? W.w : 0) : W.w); const s = laps.st.s; if(started){ started = false; before = s; }   // where the boat was last frame, so a jump still passes the moments on the way
    else if(laps.st.jumped){ before = track.wrap(laps.st.jumped.to - 0.5); clearScenes(); cc.reset(); }   // the remote's Next scene: leave the last scene behind, but still set off what starts this one
    if(S.ride && laps.st.count > 0) { cc.reset(); }
    // the moments that belong to places on the lap
    passCues(before, s);
    awakeningStep(s,paused ? 0 : dt);
    for(let i = timers.length - 1; i >= 0; i--) if(t >= timers[i].at){ const f = timers[i].fn; timers.splice(i, 1); try{ f(); }catch(e){ log('Timer error: ' + e.message); } }
    for(let i = actors.length - 1; i >= 0; i--){ let keep; try{ keep = actors[i](paused ? 0 : dt); }catch(e){ keep = false; log('Scene error: ' + e.message + ' · ' + String(e.stack || '').split('\n')[1]); } if(keep === false) actors.splice(i, 1); }
    bombStep(paused ? 0 : dt);
    // the boat on the river, or in the air on the geyser
    // Ember Duo: the boat sits pairD/2 behind the middle of the two of you and to the left; the raft ahead and to the right
    const sR = duo ? track.wrap(s - pairD / 2) : s, air = inLift && sky.on;
    duoLat = lerp(duoLat, !two ? 0 : air ? LASH / 2 : clamp(HALF(sR) * 0.32, 1.15, 2.3), Math.min(1, dt * 1.5)); skyOff = two ? LASH / 2 : 0;
    const p = track.at(sR + rs.surge * 0.9, P0); F.tx = p.tx; F.tz = p.tz;
    let bob = Math.sin(t * 1.3) * 0.03, roll = Math.sin(t * 0.9) * 0.015, pitch = -Math.atan(p.slope);
    if(sR > 520 && sR < 672){ bob += Math.sin(t * 5 + sR * 0.6) * 0.09; roll += Math.sin(t * 3.7 + sR * 0.3) * 0.05; }   // the rapids
    if(inLift){ roll = Math.sin(t * 2) * 0.05; pitch *= 0.5; }
    boat.position.set(p.x - p.rx * duoLat, p.y + bob, p.z - p.rz * duoLat); boat.rotation.order = 'YXZ'; boat.rotation.set(-pitch, track.yawOf(p.tx, p.tz), roll); boat.visible = rowOn;
    if(s >= VENT - 0.5 && s < L && !sky.on) launch();   // a jump straight into the ride still gets the whole of it
    if(sky.on) skyStep(paused ? 0 : dt, s, t);
    if(duo){ raftStep(dt, t, s, pdt, bs, air, two, bikeOn);
      const shown = (bikeOn ? 1 : 0) | (rowOn ? 2 : 0), was = duoShown; duoShown = shown;   // one of you got off and the other got on, or a second person joined
      if(was && (was | shown) === 3 && was !== shown && (shown !== 3 ? was !== 3 : !!(B.who && W.who))){ kit.flash(0.35); sfx.play('splash', {vol: 0.5});
        kit.banner(shown === 3 ? 'Two riders!' : 'Swap!', shown === 3 ? 'Rower in the boat · the bike drives the raft' : shown === 2 ? 'You’re rowing the boat now' : 'You’re on the paddle raft now', 'gold'); } }
    // the point the camera, the sun and the sounds follow: the middle of the two of you, or whichever is shown
    if(two){ raft.g.updateMatrixWorld(); FOC.copy(boat.position).add(raft.g.position).multiplyScalar(0.5); } else FOC.copy(bikeOn ? raft.g.position : boat.position);
    const flight = inLift && sky.on ? carryW(clamp((sky.u-RIDE.grab)/(RIDE.rel-RIDE.grab),0,1)) : 0;
    visitors.update(ph,flight,sky.u*RIDE.dur);
    const sighting = smooth(0.14,0.27,flight)*(1-smooth(0.79,0.9,flight));
    glowLine.visible = LAVA(sR) > 0.3 && !inLift; glowLine.material.opacity = 0.6 + 0.3 * Math.sin(t * 4);
    // the geyser's column
    // the column: it climbs under the boat and holds it at the top, then falls away once the giant has you
    const uR = inLift ? rideU(s) : 1, lp = !inLift || !sky.on ? 0 : uR < RIDE.grab ? clamp((boat.position.y - ventP.y - 0.6) / (APEX - ventP.y), 0, 1) : clamp(1 - (uR - RIDE.grab) / 0.13, 0, 1);
    if(liftFade > 0 && (!inLift || uR > RIDE.grab + 0.08)) liftFade = Math.max(0, liftFade - dt * 0.7);
    colMat.uniforms.uUpTo.value = Math.max(0.02, lp + 0.02); colMat.uniforms.uFade.value = liftFade; colMat.uniforms.uTime.value = t; column.visible = liftFade > 0.01 && lp > 0.005;
    if(lp > 0.01 && !paused){
      for(let k = per(260, dt); k > 0; k--){ const q = liftPath.getPointAt(clamp(lp * rnd(), 0, 1)); spray.add(q.x + rr(-2, 2), q.y + rr(-1, 1), q.z + rr(-2, 2), rr(-4, 4), rr(-2, 6), rr(-4, 4), rr(1, 2.2), rr(0.5, 1), 0.2, 0.7); }
      const top = liftPath.getPointAt(lp);   // the crown: water bursting out round the hull, then raining down once the column falls
      const fpC = fpNow || fpB, r0 = fpC ? 3.2 : 2;   // in your own eyes the crown starts clear of the hull, so it doesn't cover the lens
      for(let k = per((uR < RIDE.grab ? 160 : 90) * (fpC ? 0.45 : 1), dt); k > 0; k--){ const a = rr(0, TAU), sp = rr(3, 9); spray.add(top.x + Math.cos(a) * r0,top.y + rr(0, 1.5), top.z + Math.sin(a) * 2, Math.cos(a) * sp, uR < RIDE.grab ? rr(2, 9) : rr(-6, 0), Math.sin(a) * sp, rr(1.2, 2.6), rr(0.6, 1.2), 0.35, 0.8); } }
    // the volcano: smoke always, thicker as it wakes, and the pressure gauge in the basin
    const moodNow = ph === 0 ? (lapNo > 4 && s < 300 ? 'dawn' : 'quiet') : ph === 1 ? 'rumble' : ph === 2 ? (erupted || s > TUBE1 ? 'erupt' : 'storm') : 'after';
    paradiseStep(s,paused ? 0 : dt);
    afterglow.value = smooth(0.09,0.6,cur.stars);
    fireflies.visible = afterglow.value>0.001 && !inLift;
    moodStep(MOODS[moodNow], 1-Math.exp(-dt*(moodNow === 'erupt' ? 0.8 : 0.38))); moodApply(s);
    if(Math.random() < dt * (3 + cur.smoke * 10)) smoke.add(craterTop.x + rr(-6, 6), craterTop.y + 2, craterTop.z + rr(-6, 6), rr(-1, 1) + 1.5, rr(4, 7), rr(-1, 1), rr(16, 26), rr(10, 16), rr(40, 70), 0.35 + cur.smoke * 0.5);
    if(cur.ash > 0.05) for(let k = per(cur.ash * 160, dt); k > 0; k--){ const q = cam.position; ash.add(q.x + rr(-30, 30), q.y + rr(4, 18), q.z + rr(-30, 30), rr(-0.4, 0.4), -rr(0.8, 1.6), rr(-0.4, 0.4), rr(6, 10), 0.14, 0.12, 0.8); }
    if(s > 1036 && s < VENT){ gauge = Math.max(0.08, gauge - dt * 0.015); } else if(!inLift) gauge = Math.max(0, gauge - dt * 0.4);
    const gOn = s > 1036 && s < VENT + 5; gaugeEl.classList.toggle('on', gOn); gaugeL.classList.toggle('on', gOn); gaugeEl.firstChild.style.height = Math.round(gauge * 100) + '%';
    // the lake's pterosaurs, circling high over the crater
    if(circlers.length < 3 && stock.ptero.length > 2){ const p2 = grab('ptero'); circlers.push({p: p2, a: rr(0, TAU), r: rr(55, 90), h: rr(70, 95), w: rr(0.05, 0.09)}); }
    circlers.forEach(c => { c.a += c.w * dt; const x = LK.x + Math.cos(c.a) * c.r, z = LK.z + Math.sin(c.a) * c.r * 0.7; c.p.g.position.set(x, c.h + Math.sin(t * 0.3 + c.r) * 4, z); c.p.g.rotation.y = Math.atan2(Math.sin(c.a), -Math.cos(c.a) * 0.7) + Math.PI; c.p.g.scale.setScalar(2.4); c.p.update(dt, Math.sin(t * 0.4 + c.r) > 0.6 ? 0.6 : 0, -0.35); });
    // lights: the sun's shadows follow the boat; the lava glows on the banks; the tunnel is lit by your strokes
    sun.target.position.copy(FOC); sun.position.copy(sun.target.position).addScaledVector(cur.dir, 120);
    const lava = LAVA(s), inTube = s > TUBE0 - 3 && s < TUBE1 + 3;
    lavaLight.position.set(p.x + p.tx * 5, p.y + 2.5, p.z + p.tz * 5); lavaLight.intensity = lerp(lavaLight.intensity, (inLift ? 0 : lava) * (inTube ? 9 : 4 + cur.stars * 4), Math.min(1, dt * 3));
    let rl = 0; lightRings.forEach(r => { r.t += dt; const on = r.t < 1.6; r.m.visible = on; if(!on) return; const sp = r.s + r.t * 16, q = track.at(sp, P1); r.m.position.set(q.x, q.y - 0.5, q.z); r.m.rotation.set(0, track.yawOf(q.tx, q.tz), 0); r.m.scale.set(q.half + 1.1, 7.4, 1); r.m.material.opacity = 0.9 * (1 - r.t / 1.6); if(1 - r.t / 1.6 > rl){ rl = 1 - r.t / 1.6; ringLight.position.set(q.x, q.y + 3, q.z); } });
    ringLight.intensity = inTube ? rl * 14 : 0;
    if(paintings[0].visible){ let near = 0; for(const r of lightRings) if(r.t < 1.6) for(const m of paintings){ const q = track.at(r.s + r.t * 16, P1); near = Math.max(near, (1 - r.t / 1.6) * smooth(12, 2, Math.hypot(m.position.x - q.x, m.position.z - q.z))); }
      paintMat.opacity = lerp(paintMat.opacity, 0.3 + 0.65 * near, Math.min(1, dt * 8)); }
    // particles and glow-worms
    updateLava(s,paused ? 0 : dt);
    apocalypseStep(s,t,paused ? 0 : dt);
    pools.forEach(q => q.step(paused ? 0 : dt));
    if(inTube || track.ahead(s, TUBE0) < 120){ worms.clear(); for(const w of wormPts){ const d = track.ahead(s - 20, 0); worms.add(w[0], w[1], w[2], 0, 0, 0, 1, 0.16, 0.16, 0.55 + 0.45 * Math.sin(t * 2 + w[3])); } worms.ps.forEach(q => { q.age = 0.5; }); } else worms.clear();
    worms.step(0);
    rings.forEach(o => { o.age += dt; const k = o.age / o.life; o.m.visible = k < 1; if(k < 1){ o.m.scale.setScalar(o.r * (0.2 + 0.8 * k)); o.m.material.opacity = 0.6 * (1 - k); } });
    // the camera: chase or first person, with a few moments of its own
    const fp = fpNow || fpB, gap = two ? Math.abs(pairD) : 0;
    (kit.rOwn || []).forEach(m => { m.visible = !fpNow && !m.userData.off; }); if(duo) (kit.bOwn || []).forEach(m => { m.visible = !fpB && !m.userData.off; });   // your own head and back stay out of your first-person view; the hands stay
    let take = null;
    // the Sky Ride: from the basin floor as the column fires; beside the top for the catch; behind and above for the flight,
    // swinging out to the side as the volcano comes round; and from the lake for the drop, until the boat is rowing again
    const kSky = sky.on && !fp ? (inLift ? 1 : sky.let ? 1 - smooth(1.4, 3.4, sky.after) : 0) : 0;
    if(kSky > 0.001){ const u = inLift ? rideU(s) : 1, bp = FOC, sx = -F.tz, sz = F.tx; let fv = 64;
      if(u < RIDE.up - 0.02){ P3v.set(ventP.x - ventP.tx * 26 - ventP.rx * 18, 0, ventP.z - ventP.tz * 26 - ventP.rz * 18); P3v.y = Math.max(ventP.y + 2, groundAt(P3v.x, P3v.z) + 1.8); P4v.set(bp.x, bp.y + 1, bp.z); fv = 62; }
      else if(u < RIDE.grab + 0.05){ P3v.set(ventP.x + sx * 19 + F.tx * 7, APEX - 1, ventP.z + sz * 19 + F.tz * 7); P4v.set(bp.x - F.tx * 3, bp.y + 4.5, bp.z - F.tz * 3); fv = 60; }
      else if(u < RIDE.rel){ const w = carryW((u - RIDE.grab) / (RIDE.rel - RIDE.grab)), kS = smooth(0.5, 0.6, w) * (1 - smooth(0.78, 0.88, w));
        P3v.set(bp.x - F.tx * 26 + sx * 6, bp.y + 11, bp.z - F.tz * 26 + sz * 6).lerp(P5v.set(bp.x - sx * 46 - F.tx * 12, bp.y + 7, bp.z - sz * 46 - F.tz * 12), kS);
        P4v.set(bp.x + F.tx * 16, bp.y - 5, bp.z + F.tz * 16).lerp(P5v.set(bp.x + F.tx * 4, bp.y + 1.5, bp.z + F.tz * 4), kS);
        P4v.lerp(visitors.root.position,0.32*sighting);
        // Climb over the carrier's shoulder before the side view.
        const reveal = smooth(.07,.30,w)*(1-smooth(.42,.56,w))*(1-sighting);
        P3v.y += 7*reveal; P4v.y -= 3*reveal;
        fv = lerp(64, 56, kS) + 6*reveal; }
      else { P3v.set(DROPCAM.x, HOME.y + 1.4, DROPCAM.z); P4v.set(bp.x, bp.y + 1, bp.z); fv = 58; }
      take = {pos: P3v, look: P4v, fov: fv, k: kSky}; }
    const kFall = !fp ? smooth(650, 662, s) * (1 - smooth(688, 694, s)) : 0;
    if(kFall > 0.001){ const m = track.at(704, P1); take = {pos: P3v.set(m.x, m.y + 2.6, m.z), look: P4v.set(FOC.x, FOC.y + 1, FOC.z), fov: 58, k: kFall}; }
    const kErupt = !fp && erupted ? smooth(0, 0.6, t - takeT) * (1 - smooth(3.6, 5, t - takeT)) : 0;
    if(kErupt > 0.001){   // from the far side of the boat, so the boat is in front and the volcano blows behind it
      let dx = FOC.x - craterTop.x, dz = FOC.z - craterTop.z; const dl = Math.hypot(dx, dz) || 1; dx /= dl; dz /= dl;
      const pull = smooth(.35,3.7,t-takeT), distance = 16 + gap*.5 + 10*pull;
      const cx = FOC.x + dx*distance, cz = FOC.z + dz*distance, cy = Math.max(FOC.y + 3 + 3*pull, groundAt(cx, cz) + 2);
      take = {pos: P3v.set(cx, cy, cz), look: P4v.set(cx - dx * 50, cy + 14, cz - dz * 50), fov: 64 + 6*pull, k: kErupt}; }
    // the rex chase: now and then a look back from in front of the boat
    const kBack = !fp && lookBack ? smooth(lookBack.from, lookBack.from + 0.4, t) * (1 - smooth(lookBack.to - 0.5, lookBack.to, t)) : 0;
    if(lookBack && t > lookBack.to) lookBack = null;
    if(kBack > 0.001 && lookBack.at.lengthSq() > 0){ take = {pos: P3v.set(FOC.x + F.tx * (8 + gap * 0.5) + F.tz * 3, FOC.y + 3.2, FOC.z + F.tz * (8 + gap * 0.5) - F.tx * 3), look: P4v.copy(FOC).lerp(lookBack.at, 0.6), fov: 62, k: kBack}; }
    const under = vers.ford === 1 && s > 395 && s < 440, chaseBack = threat.hidden ? 9.5 : 13;
    // the cinematic camera: a director picks the shots; the course's own moments above still take over from it
    const cine = !fp && S.view && (S.view.row === 'cine' || (duo && S.view.bike === 'cine')); let base = null, cut = false;
    const tag = kit.tags && kit.tags[1]; if(tag && cine){ tag.visible = false; tagHid = true; } else if(tag && tagHid){ tag.visible = true; tagHid = false; }   // close-ups: your name stays in the corner box
    const bTag = duo && kit.tags && kit.tags[0]; if(bTag && cine){ bTag.visible = false; bTagHid = true; } else if(kit.tags && bTagHid){ kit.tags[0].visible = true; bTagHid = false; }
    if(cine){ for(let i = spots.length - 1; i >= 0; i--) if(clock > spots[i].until) spots.splice(i, 1);
      base = cineDir.step({clock: t, dt, s, v, at: track.side, ahead: track.ahead, scale: two ? 1.5 + gap * 0.02 : 1.3, sprint: SECTORS[laps.secOf(s)].effort === 'Sprint', narrow: inTube || under || track.at(s, halfQ).half < 7,
        spots, orbit: t - lapAt < 5 && s < 300, chaser: t - chaserT < 0.4 ? chaserAt : null}); cut = base.cut; }
    const be = kit.boatEye, eye = fpB ? (raft.g.updateMatrixWorld(true), bike.localToWorld(P5v.set(0, 1.95, 0.4))) : fp && be ? (boat.updateMatrixWorld(), boat.localToWorld(P5v.set(0, be.y, lerp(0.05, be.z, 0.7) + 0.06))) : null;   // the rower's eyes, as in the duo ride
    // A small glance into the banking turn, independent of the boat's heading.
    const glance = fp ? 0.53*smooth(0.36,0.52,flight)*(1-smooth(0.72,0.88,flight)) : 0;
    const FF = fpB ? RF : F;   // first person on the raft looks the raft's way
    const tx = FF.tx*Math.cos(glance)-FF.tz*Math.sin(glance);
    const tz = FF.tz*Math.cos(glance)+FF.tx*Math.sin(glance);
    const wide = two ? 2.5 + gap * 0.55 : 0, up2 = two ? 0.9 + gap * 0.05 : 0;   // Ember Duo: further back and higher, so both of you are in the picture
    const skim = smooth(588,623,s)*(1-smooth(642,655,s));
    const pullFov = lensPull(cam,v/8,pdt,fp||cine||!!take||!!laps.st.jumped);
    cc.update(dt, {x: FOC.x, y: fpB ? raft.g.position.y : FOC.y, z: FOC.z, tx, tz, fp, eye, back: (under ? 7 : inTube ? 7.5 : chaseBack) + wide - 1.35*skim, high: (under ? 1.9 : inTube ? 2.6 : 3.4) + up2 - (two?1.1:1.8)*skim, lookY: fpB ? 2.3 + 2.05*sighting : under ? 2.2 : 2.05*sighting, fov: fp ? 74 + clamp((v - 5) / 13, 0, 1) * 14 : inLift ? 60 : 55 + clamp(v - 6, 0, 8) + 5*skim + pullFov, take, base, snap: cut, minY: kSky > 0.001 ? null : FOC.y + 0.8});
    // keep the chase camera out of the tunnel's roof and the ground
    if(!fp && !take){ const gy = groundAt(cam.position.x, cam.position.z) + 1.2; if(cam.position.y < gy && !inTube) cam.position.y = gy; }
    skyDome.position.copy(cam.position);
    skyU.time.value = t;
    skyU.vdir.value.subVectors(craterTop, cam.position);
    waterU.uTime.value = t; fallU.uTime.value = t; waterU.uBoat.value.copy(rowOn ? boat.position : raft.g.position); waterU.uWake.value = clamp(v / 5, 0, 1); waterU.uHeat.value = 1 + cur.glow.r * 0.4;
    if(air)waterU.uWake.value=0;
    waterU.uHeading.value.set(rowOn?F.tx:RF.tx,rowOn?F.tz:RF.tz);
    const rp=raft.g.position;
    waterU.uRaftWake.value.set(rp.x,rp.y,rp.z,two?1:0);
    waterU.uRaftHeading.value.set(RF.tx,RF.tz);
    if(bikeOn&&bs.rev&&B.v>.5){
      waterU.uPedalT.value=t;
      if(!rowOn)waterU.uPulseT.value=t;
    }
    // the stroke's glow on the gauge of how fast the river moves past
    sfx.wind(inLift ? 14 : v); sfx.heartbeat(heartLevel, performance.now());
    glare = Math.max(0, glare - dt * 0.5); flashEl.style.opacity = (glare * glare).toFixed(3);
    // draw
    const w = R.domElement.clientWidth, h = R.domElement.clientHeight;
    if(R.domElement.width !== Math.round(w * R.getPixelRatio()) || R.domElement.height !== Math.round(h * R.getPixelRatio())) R.setSize(w, h, false);
    cam.aspect = w / h; cam.updateProjectionMatrix();
    const scale = R.domElement.height / (2 * Math.tan(cam.fov * Math.PI / 360)); [...pools, worms].forEach(q => { q.mat.uniforms.uScale.value = scale; });
    flyScale.value = scale;
    kit.weather?.(scene,cam,laps.st,dt,FOC,v,{at:track.side,sun,stroke:rs.caught,enclosed:inTube,low:kit.quality===0,length:L,edge:S.circ?.sec?.left});
    R.setScissorTest(false); R.setViewport(0, 0, w, h); R.setClearColor(0x000000); R.clear(); R.render(scene, cam); R.setScissorTest(true);
    // speech bubbles, the mini map
    try{ kit.CHAT.tick(dt); kit.CHAT.mark({kind: fp ? 'fp' : 'chase', lane: fpB ? 'bike' : 'row'}, cam, 0, 0, w, h, h); kit.CHAT.place(); }catch(e){}
    map.draw(s, t);
    prevS = s;
  }
  const P2v = new T.Vector3(), P3v = new T.Vector3(), P4v = new T.Vector3(), P5v = new T.Vector3();
  const halfQ = {}; let tagHid = false, bTagHid = false;
  planLap(1);
  // for tests: jump the boat to s on a lap (the moments between where it was and s still happen if the jump is under 200 m)
  const go = (s, lap) => { if(lap && lap !== laps.st.lap){ laps.st.lap = lap; planLap(lap); prevS = laps.st.s; }
    // forward jumps pass every moment on the way, a few metres at a time
    let from = prevS; const total = track.ahead(from, s); if(total < 600) for(let d = 0; d < total; d += 50){ const to = track.wrap(from + Math.min(50, total - d)); passCues(from, to); from = to; }
    laps.st.s = s; prevS = s; cc.reset(); cineDir.reset(); return 'at ' + s + ' lap ' + laps.st.lap; };
  return {enter, leave, frame, scene, track, laps, api: {get ph(){ return ph; }, get vers(){ return vers; }, get shot(){ return cineDir.shot; }, spots, cam, cc, planLap, eruption, launch, get sky(){ return sky; }, get pair(){ return pairD; }, set pair(d){ pairD = clamp(d, -DMAX, DMAX); }, raft, flyPath, stock, actors, groundAt, go}};
}
