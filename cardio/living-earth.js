/* A living Earth for Prism Run: real land and shallow seas from NASA's Blue Marble (land_shallow_topo, public domain; earth/earth-day.jpg),
   with the ocean's currents drawn as glowing flow lines that move: the Gulf Stream, Kuroshio, Agulhas, Brazil and East Australian currents,
   the Antarctic Circumpolar Current and the equatorial bands, and eddies that swell, fade and drift west, thickest beside the big currents.
   Green plankton blooms pulse, clouds drift, the sea glints and the atmosphere glows; the night edge has city lights.

   How the currents work: a stream function psi(lon, lat, time) is drawn into a small texture (the "flow pass", every frame or two).
   Its contour lines are the streamlines, so drawing every few levels of psi gives the swirls round each eddy and the bundles of lines along
   each current; the sea's speed (from psi's slope) sets how bright they are, and a streak texture slides along the flow so it visibly runs.
   psi is packed into two 8-bit channels (16 bits), so it works on any phone, and read back with a hand-made bilinear filter. */

// the currents: points (lon, lat) in the direction of flow; J strength, w half-width (degrees), meanders m (degrees) starting m0 degrees along
const JETS = [
  {name: 'Gulf Stream', J: 1.5, w: 0.6, m: 1.0, m0: 16, k: 0.55, om: 0.11, boost: 1, pts: [[-90, 23], [-86.5, 25.6], [-83, 24.2], [-80.2, 25.6], [-79.6, 29], [-77.6, 32.4], [-75, 35.3], [-70, 37.6], [-62, 39.6], [-54, 40.8], [-46, 42.3], [-39, 45], [-31, 48.5], [-22, 52.5], [-12, 57]]},
  {name: 'Kuroshio', J: 1.3, w: 0.8, m: 1.2, m0: 22, k: 0.6, om: 0.09, boost: 1, pts: [[122, 21], [123.5, 25], [127, 28.6], [131, 31.2], [136, 33.6], [141, 35.2], [147, 36], [155, 37], [165, 38], [176, 39]]},
  {name: 'Agulhas', J: 1.2, w: 0.8, m: 1.4, m0: 10, k: 0.5, om: 0.1, boost: 1, pts: [[41, -24], [36, -29], [31, -32.5], [26, -35.6], [21, -38], [17.5, -39.6], [18, -41.8], [24, -41.3], [32, -40.6], [44, -41], [60, -42.5]]},
  {name: 'Brazil', J: 0.8, w: 0.9, m: 1.3, m0: 14, k: 0.45, om: 0.08, boost: 0.7, pts: [[-35, -9], [-38.5, -18], [-44, -26], [-49.5, -33], [-53, -37.5], [-50.5, -40.5], [-41, -42.5], [-26, -44]]},
  {name: 'East Australian', J: 0.8, w: 0.8, m: 1.2, m0: 10, k: 0.5, om: 0.09, boost: 0.7, pts: [[154.5, -19], [154, -25], [153.6, -29], [153, -32.5], [152, -35], [157, -36.5], [166, -36], [173, -34]]}
];
// broad bands that run round the globe: lat, J (+ eastward), w
const BANDS = [{lat: -55, J: 1.25, w: 3.4, mer: 1.6, n: 20}, {lat: 15, J: -0.45, w: 5}, {lat: 7, J: 0.38, w: 1.7}, {lat: -3.5, J: -0.55, w: 4}, {lat: 45, J: 0.25, w: 6, mer: 2, n: 9}];

const f1 = v => (Math.round(v * 1000) / 1000).toFixed(3);
function jetGLSL(j, i){
  let s = `  { float best = 1e9, sd = 0.0, al = 0.0, acc = 0.0; vec2 a, b;\n`;
  for(let k = 0; k + 1 < j.pts.length; k++){ const [ax, ay] = j.pts[k], [bx, by] = j.pts[k + 1];
    s += `    a = vec2(${f1(ax)} * cl, ${f1(ay)}); b = vec2(${f1(bx)} * cl, ${f1(by)}); seg(p, a, b, acc, best, sd, al); acc += length(b - a);\n`; }
  // meanders: three waves of unrelated length running downstream, their size swelling and shrinking along the current, so no two bends match
  s += `    float mA = ${f1(j.m)} * smoothstep(${f1(j.m0)}, ${f1(j.m0 + 8)}, al) * smoothstep(0.0, 6.0, acc - al) * (0.55 + 0.45 * sin(al * 0.11 - uT * 0.02 + ${f1(i * 2.3)}));
    float sdm = sd + mA * (sin(al * ${f1(j.k)} - uT * ${f1(j.om)} + ${f1(i * 1.7)}) + 0.55 * sin(al * ${f1(j.k * 1.73)} - uT * ${f1(j.om * 1.4)} + ${f1(i * 2.9 + 1.0)}) + 0.3 * sin(al * ${f1(j.k * 3.1)} - uT * ${f1(j.om * 2.2)} + ${f1(i * 0.7 + 2.0)}));
    float env = exp(-best * best / 30.0);
    psi += ${f1(j.J)} * tanh(sdm / ${f1(j.w)}) * env; near = max(near, ${f1(j.boost)} * exp(-best * best / 70.0)); }\n`;
  return s;
}
const FLOW_FS = `precision highp float;
  varying vec2 vUv; uniform float uT;
  float hash(vec2 p){ p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
  void seg(vec2 p, vec2 a, vec2 b, float acc, inout float best, inout float sd, inout float al){
    vec2 ab = b - a; float L = length(ab), t = clamp(dot(p - a, ab) / (L * L), 0.0, 1.0); vec2 d = p - (a + ab * t); float dist = length(d);
    if(dist < best){ best = dist; vec2 dir = ab / L; sd = dot(d, vec2(-dir.y, dir.x)); al = acc + t * L; } }
  void main(){
    float lon = vUv.x * 360.0 - 180.0, lat = vUv.y * 180.0 - 90.0, cl = max(cos(radians(lat)), 0.05);
    vec2 p = vec2(lon * cl, lat); float psi = 0.0, near = 0.0;
${JETS.map(jetGLSL).join('')}
${BANDS.map(b => `    { float m = ${b.mer ? `${f1(b.mer)} * sin(radians(lon) * ${b.n}.0 - uT * 0.05) + 0.6 * sin(radians(lon) * ${b.n * 2 + 1}.0 + uT * 0.04)` : '0.0'};
      psi += ${f1(b.J)} * tanh((lat - (${f1(b.lat)}) + m) / ${f1(b.w)}); ${Math.abs(b.J) > 1 ? 'near = max(near, exp(-pow((lat - (' + f1(b.lat) + ') + m) / 7.0, 2.0)));' : ''} }`).join('\n')}
    // eddies: one per cell, drifting west; each swells and fades on its own clock; many more beside the strong currents
    const float CW = 5.0, CH = 4.0, NX = 72.0;
    vec2 q = vec2(lon + uT * 0.03 + 180.0, lat + 90.0), c = floor(q / vec2(CW, CH));
    float boost = 0.35 + 2.4 * near, eq = smoothstep(2.0, 12.0, abs(lat));
    for(int i = -1; i <= 1; i++) for(int j = -1; j <= 1; j++){
      vec2 id = c + vec2(float(i), float(j)); vec2 idw = vec2(mod(id.x, NX), id.y);
      float h1 = hash(idw), h2 = hash(idw + 17.3), h3 = hash(idw + 41.7), h4 = hash(idw + 73.1);
      vec2 ctr = (id + vec2(0.2 + 0.6 * h1, 0.2 + 0.6 * h2)) * vec2(CW, CH); vec2 d = q - ctr; d.x *= cl;
      float r = mix(0.7, 1.9, h3), life = 0.5 + 0.5 * sin(uT * mix(0.05, 0.13, h4) + h1 * 6.283);
      float amp = (h2 < 0.5 ? -1.0 : 1.0) * mix(0.12, 0.42, h4) * life * boost * eq;
      psi += amp * exp(-dot(d, d) / (r * r));
    }
    float x = clamp((psi + 6.0) / 12.0, 0.0, 1.0) * 255.0, hi = floor(x);
    gl_FragColor = vec4(hi / 255.0, fract(x), near, 1.0);
  }`;

// quality: a function giving the page's quality now (2 full, 1 or 0 when the phone struggles)
export function makeEarth({T, R, quality = () => 2, radius = 300}){
  const TAU = Math.PI * 2, q = quality();
  const group = new T.Group(), tilt = new T.Group(), spin = new T.Group();
  tilt.rotation.z = 23.4 * Math.PI / 180; group.add(tilt); tilt.add(spin);
  const base = new URL('./earth/', import.meta.url).href, load = new T.TextureLoader();
  let left = 2, loaded = false, hidden = false; const ready = () => { if(--left === 0){ loaded = true; group.visible = !hidden; } };
  group.visible = false;
  const day = load.load(base + 'earth-day.jpg', ready, undefined, () => {}); day.colorSpace = T.SRGBColorSpace; day.anisotropy = 4;
  const mask = load.load(base + 'earth-mask.png', ready, undefined, () => {});

  // the flow pass: psi into a small texture
  const FW = q >= 2 ? 1024 : 512, FH = FW / 2;
  const rt = new T.WebGLRenderTarget(FW, FH, {minFilter: T.NearestFilter, magFilter: T.NearestFilter, depthBuffer: false, generateMipmaps: false});
  rt.texture.wrapS = T.RepeatWrapping;
  const flowU = {uT: {value: 0}};
  const fsScene = new T.Scene(), fsCam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  fsScene.add(new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({uniforms: flowU, depthTest: false, depthWrite: false,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: FLOW_FS})));

  const U = {uDay: {value: day}, uMask: {value: mask}, uFlow: {value: rt.texture}, uFS: {value: new T.Vector2(FW, FH)}, uT: {value: 0}, uSun: {value: new T.Vector3(1, 0, 0)}, uStreak: {value: q >= 2 ? 1 : 0}, uDoom: {value: 0}};
  const earthMat = new T.ShaderMaterial({uniforms: U,
    vertexShader: `varying vec2 vUv; varying vec3 vN; varying vec3 vW; varying vec3 vObj;
      void main(){ vUv = uv; vObj = normalize(position); vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform sampler2D uDay, uMask, uFlow; uniform vec2 uFS; uniform float uT, uStreak, uDoom; uniform vec3 uSun;
      varying vec2 vUv; varying vec3 vN; varying vec3 vW; varying vec3 vObj;
      vec3 h33(vec3 p){ p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
      float hash(vec2 p){ p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
      float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
      float psiT(vec2 ij){ vec4 c = texture2D(uFlow, (ij + 0.5) / uFS); return (c.r * 255.0 + c.g) / 255.0 * 12.0 - 6.0; }
      float psiAt(vec2 uv){ vec2 f = uv * uFS - 0.5, i = floor(f), w = f - i; i.y = clamp(i.y, 0.0, uFS.y - 2.0);
        return mix(mix(psiT(i), psiT(i + vec2(1, 0)), w.x), mix(psiT(i + vec2(0, 1)), psiT(i + vec2(1, 1)), w.x), w.y); }
      void main(){
        vec2 uv = vUv; float lon = uv.x * 360.0 - 180.0, lat = uv.y * 180.0 - 90.0, cl = max(cos(radians(lat)), 0.05);
        vec3 dayC = texture2D(uDay, uv).rgb; vec4 mk = texture2D(uMask, uv); float sea = mk.r, open = mk.g;
        // the sea's flow: psi, its contour lines, and the speed from its slope (degrees of lon and lat per texel)
        vec2 tx = 1.0 / uFS; float psi = psiAt(uv);
        float dl = 360.0 / uFS.x, dp = 180.0 / uFS.y;
        float pe = psiAt(uv + vec2(tx.x, 0.0)), pw = psiAt(uv - vec2(tx.x, 0.0)), pn = psiAt(uv + vec2(0.0, tx.y)), ps = psiAt(uv - vec2(0.0, tx.y));
        vec2 vel = vec2((pn - ps) / (2.0 * dp), -(pe - pw) / (2.0 * dl * cl));   // east, north (per degree)
        float spd = length(vel), k = clamp(spd / 1.6, 0.0, 1.0);
        // where the lines crowd closer than a pixel or two they melt into an even glow instead of shimmering
        float f = psi * 4.5, fw = max(fwidth(f), 1e-4), line = mix(1.0 - clamp(abs(fract(f) - 0.5) / fw - 0.6, 0.0, 1.0), 0.35, smoothstep(0.25, 0.7, fw));
        float f2 = psi * 14.0, fw2 = max(fwidth(f2), 1e-4), fine = mix(1.0 - clamp(abs(fract(f2) - 0.5) / fw2 - 0.3, 0.0, 1.0), 0.3, smoothstep(0.25, 0.7, fw2));
        // streaks that slide along the flow (two phases, so they never stretch too far), smeared along it
        float streak = 0.0;
        if(uStreak > 0.5){ vec2 P = vec2(lon * cl, lat) * 3.2, dir = spd > 1e-4 ? vel / spd : vec2(1.0, 0.0);
          float ph = fract(uT * 0.07), wgt = abs(1.0 - 2.0 * ph);
          for(int s = -3; s <= 3; s++){ vec2 o = dir * float(s) * 0.55; streak += mix(vnoise(P + o - vel * ph * 9.0), vnoise(P + o + 37.0 - vel * fract(ph + 0.5) * 9.0), wgt); }
          streak = smoothstep(0.5, 0.78, streak / 7.0); }
        // the sea: deep blue, the shallows from the map, plankton blooms that come and go
        float depth = vnoise(vec2(lon, lat) * 0.08 + 3.0);
        vec3 ocean = mix(vec3(0.003, 0.005, 0.03), vec3(0.007, 0.016, 0.06), depth);
        float shallow = smoothstep(0.12, 0.35, dayC.g - dayC.r * 0.4 - 0.05) * (1.0 - open * 0.7);
        ocean = mix(ocean, dayC * 1.15, shallow);
        float pl = smoothstep(0.5, 0.85, vnoise(vec2(lon * cl, lat) * 0.12 + vec2(uT * 0.006, 0.0)) * 0.6 + vnoise(vec2(lon, lat) * 0.4 - uT * 0.01) * 0.4);
        pl *= (smoothstep(30.0, 52.0, abs(lat)) * 0.8 + (1.0 - open) * 0.7) * (0.7 + 0.3 * sin(uT * 0.25 + lon * 0.05));
        ocean = mix(ocean, vec3(0.02, 0.12, 0.09), clamp(pl, 0.0, 1.0) * 0.6);
        // the flow lines breathe: a slow swell of light that runs along the currents
        vec3 lc = vec3(0.5, 0.86, 1.0) * (0.85 + 0.15 * sin(uT * 0.5 - psi * 1.3));
        float flowK = sea * smoothstep(0.0, 0.6, open + shallow * 0.3), kk = pow(k, 1.3);
        ocean += lc * flowK * (line * (0.035 + 0.95 * kk) * 0.6 + fine * (0.015 + 0.5 * kk) * 0.35 + streak * (0.03 + 1.1 * kk) * 0.55 + kk * 0.1);
        vec3 land = pow(dayC, vec3(0.92)) * 1.08;
        vec3 col = mix(land, ocean, sea);
        // light: day, a soft edge, the night side's cities; a glint of sun on the sea; the air at the rim
        vec3 n = normalize(vN), L = normalize(uSun), V = normalize(cameraPosition - vW);
        float ndl = dot(n, L), dayK = smoothstep(-0.12, 0.3, ndl);
        col *= 0.06 + 0.98 * dayK * (0.55 + 0.45 * smoothstep(-0.1, 0.7, ndl));
        vec2 tg = vec2(lon, lat) * 3.2, tc = floor(tg);
        float town = (1.0 - sea) * step(0.93, hash(tc)) * smoothstep(0.3, 0.05, length(fract(tg) - 0.5 - 0.3 * (vec2(hash(tc + 5.0), hash(tc + 9.0)) - 0.5))) * 0.7 * smoothstep(-55.0, -30.0, lat) * (1.0 - smoothstep(62.0, 70.0, lat)) * (1.0 - smoothstep(0.55, 0.8, dayC.r + dayC.g * 0.3));
        town *= 1.0 - uDoom;
        col += vec3(1.0, 0.72, 0.35) * town * (1.0 - dayK) * (0.6 + 0.4 * sin(uT * 3.0 + lon * 7.0 + lat * 3.0));
        col += vec3(1.0, 0.92, 0.75) * pow(max(dot(reflect(-L, n), V), 0.0), 140.0) * sea * 0.25 * dayK;
        float fr = pow(1.0 - max(dot(n, V), 0.0), 3.0);
        col += mix(vec3(0.25, 0.5, 1.0), vec3(1.0, 0.3, 0.08), uDoom) * fr * (0.15 + 0.55 * dayK);
        // the end of the world: the crust breaks into plates, fire shows in the cracks and spreads, the lights go out
        if(uDoom > 0.001){ vec3 P = vObj * 5.5, ci = floor(P), cf = fract(P); float f1 = 9.0, f2 = 9.0;
          for(int x = -1; x <= 1; x++) for(int y = -1; y <= 1; y++) for(int z = -1; z <= 1; z++){ vec3 o = vec3(float(x), float(y), float(z)); float d = length(o + h33(ci + o) - cf); if(d < f1){ f2 = f1; f1 = d; } else if(d < f2) f2 = d; }
          float e = f2 - f1, wide = 0.02 + 0.16 * uDoom * uDoom, crack = (1.0 - smoothstep(0.0, wide, e)) * smoothstep(0.0, 0.25, uDoom);
          float heat = 0.75 + 0.25 * sin(uT * 4.0 + f1 * 20.0);
          col = col * (1.0 - 0.6 * uDoom) + vec3(1.0, 0.36, 0.05) * crack * (1.6 + 2.4 * uDoom) * heat + vec3(0.5, 0.06, 0.0) * uDoom * uDoom * 0.35 * (1.0 - smoothstep(0.0, 0.5, e)); }
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`});
  const SEG = q >= 2 ? [128, 96] : [80, 60];
  const earth = new T.Mesh(new T.SphereGeometry(radius, SEG[0], SEG[1]), earthMat); spin.add(earth);

  // clouds: thin and drifting, a little faster than the ground
  const cloudU = {uT: {value: 0}, uSun: U.uSun, uDoom: U.uDoom};
  const clouds = new T.Mesh(new T.SphereGeometry(radius * 1.012, SEG[0], SEG[1]), new T.ShaderMaterial({uniforms: cloudU, transparent: true, depthWrite: false,
    vertexShader: 'varying vec3 vP; varying vec3 vN; void main(){ vP = normalize(position); vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float uT, uDoom; uniform vec3 uSun; varying vec3 vP; varying vec3 vN;
      float h3(vec3 p){ p = fract(p * 0.3183099 + vec3(0.71, 0.113, 0.419)); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      float n3(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(mix(h3(i), h3(i + vec3(1, 0, 0)), f.x), mix(h3(i + vec3(0, 1, 0)), h3(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(h3(i + vec3(0, 0, 1)), h3(i + vec3(1, 0, 1)), f.x), mix(h3(i + vec3(0, 1, 1)), h3(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
      float fbm(vec3 p){ float a = 0.5, s = 0.0; for(int k = 0; k < 5; k++){ s += a * n3(p); p = p * 2.07 + vec3(5.1, 1.7, 3.3); a *= 0.5; } return s; }
      void main(){ float c = cos(uT * 0.004), s = sin(uT * 0.004); vec3 p = vec3(vP.x * c - vP.z * s, vP.y, vP.x * s + vP.z * c);
        // wisps: the noise is squeezed north-south so clouds stretch along the winds, and bent by a second noise
        vec3 w = p * 3.0 + vec3(fbm(p * 2.0 + uT * 0.01), fbm(p * 2.0 + 9.0), 0.0) * 1.1;
        float lat = abs(vP.y), d = smoothstep(0.58, 0.74, fbm(vec3(w.x * 1.7, w.y * 4.2, w.z * 1.7) + vec3(0.0, uT * 0.004, 0.0))) * (0.35 + 0.65 * smoothstep(0.15, 0.6, lat));
        float l = smoothstep(-0.15, 0.4, dot(normalize(vN), normalize(uSun)));
        gl_FragColor = vec4(mix(vec3(0.95, 0.97, 1.0), vec3(0.35, 0.2, 0.15), uDoom) * (0.12 + 0.95 * l), d * 0.6 * (1.0 - 0.7 * uDoom));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`}));
  clouds.renderOrder = 1; spin.add(clouds);

  // the air: a soft blue halo round the edge, breathing slowly
  const haloU = {uK: {value: 1}, uDoom: U.uDoom};
  const halo = new T.Mesh(new T.SphereGeometry(radius * 1.05, 64, 40), new T.ShaderMaterial({uniforms: haloU, side: T.BackSide, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    vertexShader: 'varying vec3 vN; varying vec3 vV; void main(){ vN = normalize(normalMatrix * normal); vec4 mv = modelViewMatrix * vec4(position, 1.0); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }',
    // seen from outside, the back of this shell: 0 at its own edge, strongest where it meets the Earth's edge (cos = 0.305 for a shell 1.05 times as big)
    fragmentShader: `uniform float uK, uDoom; varying vec3 vN; varying vec3 vV;
      void main(){ float x = -dot(normalize(vN), normalize(vV)), i = pow(smoothstep(0.0, 0.305, x), 2.4); gl_FragColor = vec4(mix(vec3(0.18, 0.45, 1.0), vec3(1.0, 0.25, 0.05), uDoom) * i * 0.9 * uK * (1.0 + uDoom), i * uK);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`}));
  halo.renderOrder = 2; group.add(halo);

  // where a point of the map ends up (lon, lat in degrees), for facing a part of the world towards the road
  const local = (lon, lat) => { const ph = (lon + 180) * Math.PI / 180, th = (90 - lat) * Math.PI / 180; return new T.Vector3(-Math.cos(ph) * Math.sin(th), Math.cos(th), Math.sin(ph) * Math.sin(th)); };
  let spin0 = 0;
  function face(lon, lat, toward){   // turn the globe so that (lon, lat) looks along the world direction "toward"
    const p = local(lon, lat), w = new T.Vector3(), want = toward.clone().normalize(); let best = -2;
    for(let a = 0; a < 720; a++){ spin.rotation.y = a / 720 * TAU; group.updateMatrixWorld(true); w.copy(p).applyMatrix4(spin.matrixWorld).sub(group.position).normalize(); const d = w.dot(want); if(d > best){ best = d; spin0 = spin.rotation.y; } }
    spin.rotation.y = spin0; return best;
  }
  const frustum = new T.Frustum(), PM = new T.Matrix4(), SPH = new T.Sphere();
  let tick = 0;
  return {group, radius, face,
    get loaded(){ return loaded; },
    // 0: alive. Up to 1: the crust cracks and burns (the World-Eater's doing)
    doom(k){ U.uDoom.value = k; },
    // taken out of the sky, or put back
    hide(h){ hidden = !!h; group.visible = loaded && !hidden; },
    // turn: extra spin (radians); sun: world direction to the light
    update(t, turn, sun, cam){
      spin.rotation.y = spin0 + turn; U.uT.value = t; cloudU.uT.value = t; flowU.uT.value = t; if(sun) U.uSun.value.copy(sun).normalize();
      haloU.uK.value = 0.9 + 0.1 * Math.sin(t * 0.45);
      if(!group.visible || !cam) return;
      PM.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); frustum.setFromProjectionMatrix(PM); SPH.set(group.position, radius * 1.1);
      if(!frustum.intersectsSphere(SPH)) return;   // out of sight: the currents wait
      // the currents change slowly, so their picture is redrawn only every few frames (the streaks still slide every frame); less often when far or on a struggling phone
      const qq = quality(); U.uStreak.value = qq >= 2 ? 1 : 0;
      const every = (qq >= 2 ? 2 : 4) * (cam.position.distanceTo(group.position) > radius * 6 ? 3 : 1);
      if(tick++ % every) return;
      const prev = R.getRenderTarget(); R.setRenderTarget(rt); R.render(fsScene, fsCam); R.setRenderTarget(prev);
    },
    dispose(){ rt.dispose(); }};
}
