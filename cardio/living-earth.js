/* A living Earth for Prism Run, built from NASA's public-domain maps (earth/CREDITS.txt): the land's real colour, the sea floor's real depth,
   one day's real clouds, the real city lights of the night side and the real reach of winter snow.
   The sea is coloured by its depth: navy over the abyss, lighter over the ridges, turquoise over the shelves and along the coasts.
   Over it the ocean's currents are drawn as glowing flow lines that move: the Gulf Stream, Kuroshio, Agulhas, Brazil and East Australian currents,
   the cold currents of the eastern shores, the Antarctic Circumpolar Current and the equatorial bands, and eddies that swell, fade and drift west.
   The planet breathes: the seasons go round every minute and a half, so snow comes down over the north and melts back while the sea ice of each pole
   grows and shrinks; plankton blooms pulse; the clouds drift, are kneaded and throw shadows; the sea glints; the air glows blue at the rim and orange at dusk.

   How the currents work: a stream function psi(lon, lat, time) is drawn into a small texture (the "flow pass", every frame or two).
   Its contour lines are the streamlines, so drawing every few levels of psi gives the swirls round each eddy and the bundles of lines along
   each current; the sea's speed (from psi's slope) sets how bright they are, and a streak texture slides along the flow so it visibly runs.
   psi is packed into two 8-bit channels (16 bits), so it works on any phone, and read back with a hand-made bilinear filter. */

// the currents: points (lon, lat) in the direction of flow; J strength, w half-width (degrees), meanders m (degrees) starting m0 degrees along
const JETS = [
  {name: 'Gulf Stream', J: 1.5, w: 0.6, m: 1.0, m0: 16, k: 0.55, om: 0.11, boost: 1, pts: [[-90, 23], [-86.5, 25.6], [-83, 24.2], [-80.2, 25.6], [-79.6, 29], [-77.6, 32.4], [-75, 35.3], [-70, 37.6], [-62, 39.6], [-54, 40.8], [-46, 42.3], [-39, 45], [-31, 48.5], [-22, 52.5], [-12, 57], [-4, 61.5], [4, 65.5], [11, 69.5]]},
  {name: 'Kuroshio', J: 1.3, w: 0.8, m: 1.2, m0: 22, k: 0.6, om: 0.09, boost: 1, pts: [[122, 21], [123.5, 25], [127, 28.6], [131, 31.2], [136, 33.6], [141, 35.2], [147, 36], [155, 37], [165, 38], [176, 39]]},
  {name: 'Agulhas', J: 1.2, w: 0.8, m: 1.4, m0: 10, k: 0.5, om: 0.1, boost: 1, pts: [[41, -24], [36, -29], [31, -32.5], [26, -35.6], [21, -38], [17.5, -39.6], [18, -41.8], [24, -41.3], [32, -40.6], [44, -41], [60, -42.5]]},
  {name: 'Brazil', J: 0.8, w: 0.9, m: 1.3, m0: 14, k: 0.45, om: 0.08, boost: 0.7, pts: [[-35, -9], [-38.5, -18], [-44, -26], [-49.5, -33], [-53, -37.5], [-50.5, -40.5], [-41, -42.5], [-26, -44]]},
  {name: 'East Australian', J: 0.8, w: 0.8, m: 1.2, m0: 10, k: 0.5, om: 0.09, boost: 0.7, pts: [[154.5, -19], [154, -25], [153.6, -29], [153, -32.5], [152, -35], [157, -36.5], [166, -36], [173, -34]]},
  // the cold currents of the eastern shores, and the ones that come down from the Arctic
  {name: 'Humboldt', J: 0.6, w: 1.1, m: 0.8, m0: 12, k: 0.5, om: 0.08, boost: 0.5, pts: [[-76.5, -46], [-75, -37], [-73, -28], [-73.5, -20], [-78.5, -13], [-83, -6], [-91, -1.5]]},
  {name: 'Benguela', J: 0.55, w: 1.1, m: 0.8, m0: 10, k: 0.5, om: 0.08, boost: 0.5, pts: [[16.5, -35], [14, -28], [11, -21], [9.5, -14], [5, -8]]},
  {name: 'California', J: 0.5, w: 1.1, m: 0.8, m0: 10, k: 0.5, om: 0.07, boost: 0.5, pts: [[-127, 47], [-126.5, 41], [-123.5, 35], [-119, 29], [-115.5, 23], [-117, 16]]},
  {name: 'Canary', J: 0.45, w: 1.1, m: 0.7, m0: 10, k: 0.5, om: 0.07, boost: 0.4, pts: [[-12, 41], [-12, 35], [-15.5, 29], [-19, 22], [-22, 14]]},
  {name: 'Oyashio', J: 0.6, w: 0.9, m: 0.9, m0: 8, k: 0.55, om: 0.09, boost: 0.6, pts: [[165, 54.5], [159, 49.5], [152, 45], [146.5, 41.5], [148, 38.5]]},
  {name: 'Labrador', J: 0.6, w: 0.9, m: 0.8, m0: 8, k: 0.55, om: 0.09, boost: 0.6, pts: [[-59, 61], [-55.5, 55.5], [-51.5, 50.5], [-48, 46.5], [-50, 43]]},
  {name: 'East Greenland', J: 0.5, w: 0.9, m: 0.6, m0: 8, k: 0.5, om: 0.08, boost: 0.4, pts: [[-8, 77], [-16, 72], [-25, 67.5], [-35, 63.5], [-42, 59.5]]},
  {name: 'Somali', J: 0.7, w: 0.9, m: 0.9, m0: 8, k: 0.5, om: 0.1, boost: 0.6, pts: [[42, -3.5], [47, 1.5], [51, 7], [54.5, 12], [59, 16]]},
  {name: 'Leeuwin', J: 0.45, w: 0.9, m: 0.7, m0: 8, k: 0.5, om: 0.08, boost: 0.4, pts: [[112.5, -21], [112.8, -27], [114, -33.5], [117.5, -36], [125, -35.5]]},
  {name: 'Alaska', J: 0.5, w: 1.0, m: 0.7, m0: 8, k: 0.5, om: 0.08, boost: 0.4, pts: [[-136, 50], [-139, 56], [-146.5, 59], [-153, 57], [-162, 53.5]]}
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
  // the big maps (4096 wide) on a phone that can hold them, the small ones otherwise
  const big = q >= 2 && R.capabilities.maxTextureSize >= 4096 && !(navigator.deviceMemory && navigator.deviceMemory < 4), sfx = big ? '' : '-2k';
  let left = 3, loaded = false, hidden = false;
  const ready = tex => { try{ R.initTexture(tex); }catch(e){} if(--left === 0){ loaded = true; group.visible = !hidden; } };
  group.visible = false;
  const tex = (file, srgb) => { const t = load.load(base + file, ready, undefined, () => {}); if(srgb) t.colorSpace = T.SRGBColorSpace; t.wrapS = T.RepeatWrapping; t.anisotropy = 4; return t; };
  const land = tex('earth-land' + sfx + '.jpg', true), data = tex('earth-data' + sfx + '.jpg', false), snow = tex('earth-snow.jpg', false);

  // the flow pass: psi into a small texture
  const FW = q >= 2 ? 1024 : 512, FH = FW / 2;
  const rt = new T.WebGLRenderTarget(FW, FH, {minFilter: T.NearestFilter, magFilter: T.NearestFilter, depthBuffer: false, generateMipmaps: false});
  rt.texture.wrapS = T.RepeatWrapping;
  const flowU = {uT: {value: 0}};
  const fsScene = new T.Scene(), fsCam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  fsScene.add(new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({uniforms: flowU, depthTest: false, depthWrite: false,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: FLOW_FS})));

  // shared by the ground and the clouds: east and north on the map, in the world; noise that has no seam; the textures' size
  const VS = `varying vec2 vUv; varying vec3 vN; varying vec3 vW; varying vec3 vObj; varying vec3 vE; varying vec3 vNo;
    void main(){ vUv = uv; vObj = normalize(position); mat3 m = mat3(modelMatrix); vN = normalize(m * normal);
      vec3 e = vec3(vObj.z, 0.0, -vObj.x); e = normalize(e + vec3(1e-5, 0.0, 0.0)); vE = normalize(m * e); vNo = normalize(m * cross(vObj, e));
      vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
  const NOISE3 = `float h3(vec3 p){ p = fract(p * 0.3183099 + vec3(0.71, 0.113, 0.419)); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
    float n3(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
      return mix(mix(mix(h3(i), h3(i + vec3(1, 0, 0)), f.x), mix(h3(i + vec3(0, 1, 0)), h3(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(h3(i + vec3(0, 0, 1)), h3(i + vec3(1, 0, 1)), f.x), mix(h3(i + vec3(0, 1, 1)), h3(i + vec3(1, 1, 1)), f.x), f.y), f.z); }`;

  const U = {uLand: {value: land}, uData: {value: data}, uSnow: {value: snow}, uFlow: {value: rt.texture}, uFS: {value: new T.Vector2(FW, FH)}, uT: {value: 0}, uSun: {value: new T.Vector3(1, 0, 0)},
    uStreak: {value: q >= 2 ? 1 : 0}, uFine: {value: q >= 2 ? 1 : 0}, uDoom: {value: 0}, uSeason: {value: 0}, uCloud: {value: 0}, uLines: {value: 1}};
  const earthMat = new T.ShaderMaterial({uniforms: U, vertexShader: VS,
    fragmentShader: `uniform sampler2D uLand, uData, uSnow, uFlow; uniform vec2 uFS; uniform float uT, uStreak, uFine, uDoom, uSeason, uCloud, uLines; uniform vec3 uSun;
      varying vec2 vUv; varying vec3 vN; varying vec3 vW; varying vec3 vObj; varying vec3 vE; varying vec3 vNo;
      vec3 h33(vec3 p){ p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
      float hash(vec2 p){ p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
      float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
      ${NOISE3}
      float psiT(vec2 ij){ vec4 c = texture2D(uFlow, (ij + 0.5) / uFS); return (c.r * 255.0 + c.g) / 255.0 * 12.0 - 6.0; }
      void main(){
        vec2 uv = vUv; float lon = uv.x * 360.0 - 180.0, lat = uv.y * 180.0 - 90.0, cl = max(cos(radians(lat)), 0.05);
        // the maps: clouds, height (sea floor below 0.42, land above 0.58) and city lights in one picture; the land's colour in another
        // (seen from close by, as from the space station, the map is drawn larger than life and the blur of the two soft readings below would vanish,
        // leaving the squares of the picture's compression in the shallows; "zoom" is how far in we are, and it puts the blur back)
        vec2 ts = vec2(textureSize(uData, 0)); float zoom = max(0.0, -log2(max(max(length(dFdx(uv) * ts), length(dFdy(uv) * ts)), 1e-4)));
        vec3 dat = texture2D(uData, uv).rgb; float hb = texture2D(uData, uv, 3.5 + zoom).g, hs = texture2D(uData, uv, 1.6 + zoom * 2.0).g, hgt = mix(dat.g, texture2D(uData, uv, 1.2 + zoom).g, smoothstep(0.3, 1.5, zoom) * (1.0 - smoothstep(0.47, 0.5, dat.g)));
        float sea = 1.0 - smoothstep(0.47, 0.53, hgt), depth = clamp((0.42 - hgt) / 0.42, 0.0, 1.0), elev = clamp((hgt - 0.58) / 0.42, 0.0, 1.0);
        vec3 landC = texture2D(uLand, uv).rgb;
        float nA = n3(vObj * 9.0 + vec3(0.0, uT * 0.012, 0.0)), nB = n3(vObj * 34.0 - vec3(uT * 0.01, 0.0, 0.0)), nC = n3(vObj * 95.0);
        // the sea's flow: psi, its contour lines, and the speed from its slope (degrees of lon and lat per texel)
        // (the slope is taken at the four texels round the point and blended between them: a slope taken from the blended psi jumps at every texel edge,
        // and from close by, as from the space station, the sea showed in squares)
        float dl = 360.0 / uFS.x, dp = 180.0 / uFS.y;
        vec2 ff = uv * uFS - 0.5, i0 = floor(ff), fw0 = ff - i0; i0.y = clamp(i0.y, 0.0, uFS.y - 2.0);
        float p00 = psiT(i0), p10 = psiT(i0 + vec2(1.0, 0.0)), p01 = psiT(i0 + vec2(0.0, 1.0)), p11 = psiT(i0 + vec2(1.0, 1.0));
        float pW0 = psiT(i0 + vec2(-1.0, 0.0)), pW1 = psiT(i0 + vec2(-1.0, 1.0)), pE0 = psiT(i0 + vec2(2.0, 0.0)), pE1 = psiT(i0 + vec2(2.0, 1.0));
        float pS0 = psiT(i0 + vec2(0.0, -1.0)), pS1 = psiT(i0 + vec2(1.0, -1.0)), pN0 = psiT(i0 + vec2(0.0, 2.0)), pN1 = psiT(i0 + vec2(1.0, 2.0));
        float psi = mix(mix(p00, p10, fw0.x), mix(p01, p11, fw0.x), fw0.y);
        float dpx = mix(mix(p10 - pW0, pE0 - p00, fw0.x), mix(p11 - pW1, pE1 - p01, fw0.x), fw0.y) * 0.5, dpy = mix(mix(p01 - pS0, p11 - pS1, fw0.x), mix(pN0 - p00, pN1 - p10, fw0.x), fw0.y) * 0.5;
        vec2 vel = vec2(dpy / dp, -dpx / (dl * cl));   // east, north (per degree)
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
        // the sea: navy over the deep, lighter over the ridges, turquoise over the shelves and along the coasts, milky green where plankton blooms
        vec3 ocean = mix(vec3(0.009, 0.046, 0.16), vec3(0.003, 0.013, 0.062), smoothstep(0.08, 0.7, depth)) * (0.8 + 0.4 * nA);
        float warm = 1.0 - 0.7 * smoothstep(56.0, 72.0, abs(lat));
        // (the shelf is read from a slightly blurred depth, so its edge is soft; "coast" is how near the land is)
        float shelf = 1.0 - smoothstep(0.02, 0.15, clamp((0.42 - hs) / 0.42, 0.0, 1.0)), coast = smoothstep(0.36, 0.5, hb);
        float tq = shelf * warm * (0.45 + 0.35 * nB + 0.35 * coast);
        ocean = mix(ocean, vec3(0.016, 0.19, 0.31), clamp(tq, 0.0, 1.0));
        ocean = mix(ocean, vec3(0.07, 0.44, 0.47), shelf * coast * warm * smoothstep(0.25, 0.8, nA * 0.55 + nB * 0.45 + coast * 0.25) * 0.75);
        float pl = smoothstep(0.5, 0.8, nA * 0.6 + nB * 0.4) * (smoothstep(34.0, 54.0, abs(lat)) * 0.8 + coast * 0.6) * (0.7 + 0.3 * sin(uT * 0.25 + lon * 0.05));
        ocean = mix(ocean, vec3(0.02, 0.17, 0.14), clamp(pl, 0.0, 1.0) * 0.5);
        // sea ice: it grows in each pole's winter and melts back in its summer, with a ragged, drifting edge and dark leads
        float rag = (nA - 0.5) * 7.0 + (nB - 0.5) * 3.0;
        float eS = mix(-58.5, -67.5, uSeason) + 2.2 * sin(radians(lon) * 2.0 + 1.0) + 1.5 * sin(radians(lon) * 5.0);
        float eN = min(mix(80.0, 63.0, uSeason) + 13.0 * exp(-pow((lon - 12.0) / 42.0, 2.0)) - 5.0 * exp(-pow((lon + 80.0) / 30.0, 2.0)), 83.5);
        float iceAmt = max(smoothstep(eS + 1.6, eS - 1.6, lat + rag), smoothstep(eN - 1.6, eN + 1.6, lat + rag));
        float ice = sea * smoothstep(0.3, 0.7, iceAmt + (nC - 0.5) * 0.9 * (1.0 - abs(2.0 * iceAmt - 1.0)));
        float leads = 1.0 - (1.0 - smoothstep(0.0, 0.03, abs(n3(vObj * 48.0 + 3.0) - 0.5))) * 0.3 * smoothstep(0.35, 0.6, nB) - 0.12 * nC;
        // the flow lines breathe: a slow swell of light that runs along the currents
        vec3 lc = vec3(0.55, 0.86, 1.0) * (0.85 + 0.15 * sin(uT * 0.5 - psi * 1.3));
        float flowK = sea * (0.2 + 0.8 * smoothstep(0.03, 0.22, depth)) * (1.0 - ice) * (1.0 - smoothstep(79.0, 85.0, abs(lat))) * uLines, kk = pow(k, 1.3);
        ocean = mix(ocean, ocean * 0.45, flowK * smoothstep(0.02, 0.35, kk));   // the sea darkens under a strong current, so its lines glow
        ocean += flowK * (lc * (line * (0.05 + 1.5 * kk) * 0.6 + fine * (0.02 + 0.8 * kk) * 0.35 + streak * (0.04 + 1.7 * kk) * 0.55) + vec3(0.02, 0.16, 1.0) * kk * 0.55);
        ocean = mix(ocean, vec3(0.46, 0.52, 0.60) * leads, ice);
        // the land: winter snow comes down from the north and goes back; lakes take the colour of the shallows
        float snowLine = mix(76.0, 30.0, uSeason * uSeason);
        float snowK = texture2D(uSnow, uv).r * smoothstep(snowLine - 5.0, snowLine + 5.0, lat + (nB - 0.5) * 9.0 + elev * 22.0);
        vec3 land = pow(landC, vec3(0.94)) * 1.1;
        float lake = (1.0 - sea) * smoothstep(1.35, 1.9, landC.b / max(landC.r, 0.004)) * smoothstep(0.16, 0.05, landC.g);
        land = mix(land, vec3(0.02, 0.19, 0.30), lake * 0.75);
        land = mix(land, vec3(0.74, 0.79, 0.86), snowK * 0.85);
        vec3 col = mix(land, ocean, sea);
        // light: day, a soft edge with a little sunset in it; mountains catch the low sun; clouds throw shadows
        vec3 n = normalize(vN), L = normalize(uSun), V = normalize(cameraPosition - vW), E = normalize(vE), No = normalize(vNo);
        float ndl = dot(n, L), dayK = smoothstep(-0.12, 0.3, ndl), sE = dot(L, E), sN = dot(L, No), relief = 1.0, shadow = 1.0;
        vec2 toSun = vec2(sE / cl * 0.0019, sN * 0.0038) / max(ndl, 0.3);
        if(uFine > 0.5){ vec2 px = vec2(1.0 / 2048.0, 1.0 / 1024.0);
          float hE = max(texture2D(uData, uv + vec2(px.x, 0.0)).g, 0.58) - max(texture2D(uData, uv - vec2(px.x, 0.0)).g, 0.58), hN = max(texture2D(uData, uv + vec2(0.0, px.y)).g, 0.58) - max(texture2D(uData, uv - vec2(0.0, px.y)).g, 0.58);
          relief = clamp(1.0 - (hE / cl * sE + hN * sN) * 9.0 * (1.0 - sea), 0.45, 1.6);
          shadow = 1.0 - 0.5 * smoothstep(0.12, 0.6, texture2D(uData, uv - vec2(uCloud, 0.0) + toSun * 1.6).r) * smoothstep(-0.05, 0.25, ndl); }
        float tw = exp(-pow((ndl - 0.05) / 0.1, 2.0));
        col *= (0.03 + 1.02 * dayK * (0.55 + 0.45 * smoothstep(-0.1, 0.7, ndl)) * relief * shadow) * mix(vec3(1.0), vec3(1.0, 0.78, 0.6), tw * 0.5);
        // the night side's cities
        float town = pow(dat.b, 1.25) * (1.0 - sea * 0.5) * (1.0 - uDoom);
        col += vec3(1.0, 0.74, 0.40) * town * 2.4 * (1.0 - dayK) * (0.75 + 0.25 * sin(uT * 3.0 + lon * 7.0 + lat * 3.0));
        // the sun on the sea: a small hot glint inside a wide soft one
        float rv = max(dot(reflect(-L, n), V), 0.0), wet = max(sea * (1.0 - ice * 0.8), lake);
        col += vec3(1.0, 0.93, 0.78) * (pow(rv, 110.0) * 0.4 * (0.6 + 0.8 * nC) + pow(rv, 26.0) * 0.2 + pow(rv, 7.0) * 0.07) * wet * dayK * shadow;
        // the air: blue haze that thickens towards the rim, orange where day meets night
        float fr = pow(1.0 - max(dot(n, V), 0.0), 2.6);
        vec3 air = mix(vec3(0.20, 0.47, 1.0), vec3(1.0, 0.3, 0.08), uDoom);
        col = col * (1.0 - 0.5 * fr) + air * (fr * 0.8 + 0.022) * (0.04 + 0.96 * dayK) + vec3(1.0, 0.42, 0.14) * tw * fr * 0.3 * (1.0 - uDoom);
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

  // clouds: the real weather of one day, from NASA's cloud map, drifting a little faster than the ground and slowly kneaded so it is never still
  const cloudU = {uData: U.uData, uT: U.uT, uSun: U.uSun, uDoom: U.uDoom, uCloud: U.uCloud};
  const clouds = new T.Mesh(new T.SphereGeometry(radius * 1.012, SEG[0], SEG[1]), new T.ShaderMaterial({uniforms: cloudU, transparent: true, depthWrite: false, vertexShader: VS,
    fragmentShader: `uniform sampler2D uData; uniform float uT, uDoom, uCloud; uniform vec3 uSun;
      varying vec2 vUv; varying vec3 vN; varying vec3 vW; varying vec3 vObj; varying vec3 vE; varying vec3 vNo;
      void main(){ float lat = vUv.y * 180.0 - 90.0, cl = max(cos(radians(lat)), 0.05);
        vec2 uv = vUv - vec2(uCloud, 0.0) + 0.0022 * vec2(sin(vUv.y * 43.0 + uT * 0.05) + sin(vUv.x * 31.4 + uT * 0.03), sin(vUv.x * 62.8 - uT * 0.04));
        vec3 n = normalize(vN), L = normalize(uSun), V = normalize(cameraPosition - vW);
        float ndl = dot(n, L), l = smoothstep(-0.15, 0.4, ndl);
        vec2 toSun = vec2(dot(L, normalize(vE)) / cl * 0.0019, dot(L, normalize(vNo)) * 0.0038) / max(ndl, 0.3);
        float c = texture2D(uData, uv).r, c2 = texture2D(uData, uv + toSun * 1.2).r;
        // the poles' unbroken cover is thinned, so the ice below shows
        float d = smoothstep(0.16, 0.72, c) * mix(0.4, 1.0, smoothstep(-82.0, -58.0, lat)) * mix(1.0, 0.55, smoothstep(68.0, 84.0, lat));
        // thick cloud is whiter; the side away from the sun is shaded; the evening edge turns orange
        float tw = exp(-pow((ndl - 0.05) / 0.11, 2.0)), fr = pow(1.0 - max(dot(n, V), 0.0), 2.6);
        vec3 col = mix(vec3(0.70, 0.77, 0.86), vec3(1.0), smoothstep(0.25, 0.85, c)) * clamp(1.0 + (c - c2) * 2.4, 0.55, 1.2) * mix(vec3(1.0), vec3(1.0, 0.6, 0.4), tw * 0.8);
        col = mix(col, vec3(0.35, 0.2, 0.15), uDoom) * (0.03 + 1.05 * l);
        col = col * (1.0 - 0.4 * fr) + mix(vec3(0.20, 0.47, 1.0), vec3(1.0, 0.3, 0.08), uDoom) * fr * 0.6 * (0.04 + 0.96 * l);
        gl_FragColor = vec4(col, d * 0.9 * (1.0 - 0.7 * uDoom));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`}));
  clouds.renderOrder = 1; spin.add(clouds);

  // the air: a soft blue halo round the sunlit edge, breathing slowly; the night edge is all but dark
  const haloU = {uK: {value: 1}, uDoom: U.uDoom, uSun: U.uSun};
  const halo = new T.Mesh(new T.SphereGeometry(radius * 1.05, 64, 40), new T.ShaderMaterial({uniforms: haloU, side: T.BackSide, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    vertexShader: 'varying vec3 vN; varying vec3 vV; varying vec3 vNw; void main(){ vN = normalize(normalMatrix * normal); vNw = normalize(mat3(modelMatrix) * normal); vec4 mv = modelViewMatrix * vec4(position, 1.0); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }',
    // seen from outside, the back of this shell: 0 at its own edge, strongest where it meets the Earth's edge (cos = 0.305 for a shell 1.05 times as big)
    fragmentShader: `uniform float uK, uDoom; uniform vec3 uSun; varying vec3 vN; varying vec3 vV; varying vec3 vNw;
      void main(){ float x = -dot(normalize(vN), normalize(vV)), g = smoothstep(0.0, 0.305, x), i = pow(g, 2.4), sl = dot(normalize(vNw), normalize(uSun)), day = mix(0.05 + 0.95 * smoothstep(-0.3, 0.35, sl), 1.0, uDoom);
        vec3 c = mix(mix(vec3(0.16, 0.42, 1.0), vec3(0.45, 0.75, 1.0), pow(g, 8.0)), vec3(1.0, 0.25, 0.05), uDoom) + vec3(0.9, 0.3, 0.05) * exp(-pow(sl / 0.16, 2.0)) * 0.5 * (1.0 - uDoom);
        gl_FragColor = vec4(c * i * 1.05 * uK * day * (1.0 + uDoom), i * uK * day);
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
  const YEAR = 84;   // seconds for the seasons to go round once: the snow and the sea ice breathe in and out
  let tick = 0;
  return {group, radius, face, uniforms: U,
    get loaded(){ return loaded; },
    // 0: alive. Up to 1: the crust cracks and burns (the World-Eater's doing)
    doom(k){ U.uDoom.value = k; },
    // taken out of the sky, or put back
    hide(h){ hidden = !!h; group.visible = loaded && !hidden; },
    // turn: how far the globe has turned (radians); sun: world direction to the light
    update(t, turn, sun, cam){
      spin.rotation.y = spin0 + turn; U.uT.value = t; flowU.uT.value = t; if(sun) U.uSun.value.copy(sun).normalize();
      U.uSeason.value = 0.5 - 0.5 * Math.cos(t * TAU / YEAR); U.uCloud.value = (t * 0.00035) % 1;
      haloU.uK.value = 0.9 + 0.1 * Math.sin(t * 0.45);
      if(!group.visible || !cam) return;
      PM.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); frustum.setFromProjectionMatrix(PM); SPH.set(group.position, radius * 1.1);
      if(!frustum.intersectsSphere(SPH)) return;   // out of sight: the currents wait
      // the currents change slowly, so their picture is redrawn only every few frames (the streaks still slide every frame); less often when far or on a struggling phone
      const qq = quality(); U.uStreak.value = qq >= 2 ? 1 : 0; U.uFine.value = qq >= 2 ? 1 : 0;
      const every = (qq >= 2 ? 2 : 4) * (cam.position.distanceTo(group.position) > radius * 6 ? 3 : 1);
      if(tick++ % every) return;
      const prev = R.getRenderTarget(); R.setRenderTarget(rt); R.render(fsScene, fsCam); R.setRenderTarget(prev);
    },
    dispose(){ rt.dispose(); [land, data, snow].forEach(x => x.dispose()); }};
}
