/* Fathom's living things: one way of building bodies for every animal, and the fields of plants and burrowers on the sea floor.
   Bodies are made in their own space, one unit long along z with the nose at -0.5 and the tail at +0.5, then scaled to their real size.
   Swimming, flapping, curling arms, glowing and the cuttlefish's moving colours all happen on the graphics chip, so a whole herd costs
   no more to animate than one animal. Every animal here is a real species and does what it does in life. */

export const SPECIES = {
  // stage 3: the first complete lap
  gardenEel: ['Garden eels', 'Lives in a burrow and almost never leaves it.'],
  greenTurtle: ['Green turtle', 'Comes back to lay her eggs on the beach where she hatched.'],
  coral: ['Reef corals', 'An animal, not a plant, with algae living inside it that make its food.'],
  clownfish: ['Clownfish', 'All are born male. The biggest one becomes the female.'],
  parrotfish: ['Parrotfish', 'Grinds up coral and passes it as sand. A lot of white beach is this.'],
  xmasWorm: ['Christmas tree worm', 'Pulls into its tube in a blink.'],
  manta: ['Manta ray', 'Has the largest brain of any fish.'],
  sardine: ['Sardines', 'Their shoals can be kilometres long.'],
  dolphin: ['Common dolphin', 'Herds fish into a ball with walls of bubbles.'],
  gannet: ['Cape gannet', 'Hits the water at close to 100 km/h.'],
  bryde: ['Bryde’s whale', 'Swallows one side of the ball in a single lunge.'],
  kelp: ['Giant kelp', 'Can grow half a metre in a day.'],
  seaLion: ['Sea lion', 'The acrobat of the kelp forest.'],
  garibaldi: ['Garibaldi', 'The male tends a garden of red algae for his nest.'],
  gpo: ['Giant Pacific octopus', 'Three hearts, blue blood, and most of its nerve cells are in its arms.'],
  cuttle: ['Giant cuttlefish', 'Colour-blind, yet it can match almost any colour.'],
  seaFan: ['Sea fans and sponges', 'A sea fan is a colony of thousands of tiny animals.'],
  hammerhead: ['Scalloped hammerhead', 'Gathers in schools of hundreds by day. Its wide head senses electricity.'],
  blueWhale: ['Blue whale', 'The largest animal that has ever lived.'],
  salp: ['Salps', 'Each chain is a line of clones joined together.'],
  lanternfish: ['Lanternfish', 'Part of the largest migration on Earth: up every night, down every day.'],
  combJelly: ['Comb jelly', 'The rainbow is not its own light. It is your light, scattered by its beating combs.'],
  siphonophore: ['Giant siphonophore', 'A colony of clones that can grow longer than a blue whale.'],
  angler: ['Anglerfish', 'Only the female has the lure. Its light is made by bacteria.'],
  tubeWorm: ['Giant tube worm', 'No mouth and no gut. Bacteria inside it make its food from the vent’s chemicals.'],
  atolla: ['Atolla jelly', 'Its spinning light is a burglar alarm: it calls something bigger to eat its attacker.'],
  giantSquid: ['Giant squid', 'Eyes as big as dinner plates, among the largest of any animal.'],
  spermWhale: ['Sperm whale', 'Dives more than 2 km and holds its breath for over an hour. The loudest animal on Earth.'],
  boneWorm: ['Bone-eating worm', 'No mouth. It dissolves whale bone with acid.'],
  dumbo: ['Dumbo octopus', 'Flaps ear-like fins to swim. The deepest-living octopus known.'],
  spinner: ['Spinner dolphin', 'Spins up to seven times in one leap.'],
  // the guests: some laps meet these instead of the first lap's cast
  eagleRay: ['Spotted eagle ray', 'Digs buried clams out of the sand with its snout and cracks them with plate-like teeth.'],
  whitetip: ['Whitetip reef shark', 'Unlike most sharks it can lie still on the bottom, pumping water over its gills. It hunts the reef’s cracks at night.'],
  copperShark: ['Copper shark', 'Also called the bronze whaler. Follows the sardine run up the South African coast every winter.'],
  whaleShark: ['Whale shark', 'The biggest fish in the sea lives on some of the smallest food: plankton.'],
  mola: ['Ocean sunfish', 'One of the heaviest bony fish. It lies flat at the surface to warm up after dives into cold water.'],
  sleeperShark: ['Pacific sleeper shark', 'Slow, and at home in near-freezing water. It has been filmed feeding at whale falls.'],
  pyrosome: ['Pyrosome', 'A glowing tube made of thousands of clones. Light one end and a wave of light runs along it.'],
  swimCrab: ['Henslow’s swimming crab', 'Leaves the sea floor to swim in open water, in swarms of thousands.'],
  loggerhead: ['Loggerhead turtle', 'Its big head holds jaws strong enough to crush crabs and conchs.'],
  commonOcto: ['Common octopus', 'Hunts by throwing its web of arms over a rock and feeling underneath for crabs.'],
  moonJelly: ['Moon jelly', 'About 95% water, with no brain, no heart and no blood.']
};
export const LOGBOOK_TOTAL = 80;   // the full list in Claude outputs/fathom-2-animals.md; the rest arrive with stage 4

export function makeLife(T, U){
  const TAU = Math.PI * 2, V = (x, y, z) => new T.Vector3(x, y, z), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, rr = (a, b) => a + rnd() * (b - a);
  const C = new T.Color(), C2 = new T.Color(), M = new T.Matrix4(), NM = new T.Matrix3(), Q = new T.Quaternion(), E = new T.Euler(), P = V(0, 0, 0), N = V(0, 0, 0), S = V(1, 1, 1);
  const mtx = (x, y, z, rx, ry, rz, sx, sy, sz, ord) => new T.Matrix4().compose(V(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx || 0, ry || 0, rz || 0, ord || 'XYZ')), V(sx ?? 1, sy ?? sx ?? 1, sz ?? sx ?? 1));
  // a fin made flat in x-y, laid level (x out to the side, its -y toward the tail), mirrored to the left for sd = -1 and drooped down by droop
  const side = (sd, x, y, z, droop = 0, yaw = 0) => mtx(sd * x, y, z, -Math.PI / 2, sd * yaw, -sd * droop, sd, 1, 1, 'ZYX');

  /* ---------- shapes ---------- */
  // a body round the z axis: r(u) its radius, w(u) and h(u) stretch it sideways and up, dy(u) lifts it; u runs 0 at the nose to 1 at the tail
  function body(o){
    const n = o.n || 14, rings = o.rings || 26, pos = [], idx = [];
    for(let i = 0; i < rings; i++){ const u = i / (rings - 1), r = Math.max(0.0005, o.r(u)), w = o.w ? o.w(u) : 1, h = o.h ? o.h(u) : 1, dy = o.dy ? o.dy(u) : 0;
      for(let j = 0; j < n; j++){ const a = j / n * TAU; pos.push(Math.cos(a) * r * w, Math.sin(a) * r * h + dy, u - 0.5); } }
    for(let i = 0; i < rings - 1; i++) for(let j = 0; j < n; j++){ const a = i * n + j, b = i * n + (j + 1) % n, c = a + n, d = b + n; idx.push(a, c, b, b, c, d); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
  }
  // a flat fin from 2D points (x, y), made in the x-y plane; turn it into place with a matrix
  function fin(pts){ const sh = new T.Shape(); pts.forEach((p, i) => i ? sh.lineTo(p[0], p[1]) : sh.moveTo(p[0], p[1])); const g = new T.ShapeGeometry(sh); return g; }
  // a tapered tube along points; arm: its number, so the chip can curl it (t runs 0 at the root to 1 at the tip)
  function tubeAlong(pts, r0, r1, o = {}){
    const curve = new T.CatmullRomCurve3(pts), rings = o.rings || 14, n = o.n || 6, pos = [], idx = [], bend = [];
    const fr = curve.computeFrenetFrames(rings - 1, false);
    for(let i = 0; i < rings; i++){ const u = i / (rings - 1), c = curve.getPointAt(u), r = r0 + (r1 - r0) * Math.pow(u, o.pw || 1), nn = fr.normals[i], bb = fr.binormals[i];
      for(let j = 0; j < n; j++){ const a = j / n * TAU, ca = Math.cos(a) * r, sa = Math.sin(a) * r; pos.push(c.x + nn.x * ca + bb.x * sa, c.y + nn.y * ca + bb.y * sa, c.z + nn.z * ca + bb.z * sa); bend.push(o.arm != null ? Math.max(0.001, u) : 0, o.arm != null ? o.arm : 0); } }
    for(let i = 0; i < rings - 1; i++) for(let j = 0; j < n; j++){ const a = i * n + j, b = i * n + (j + 1) % n, c = a + n, d = b + n; idx.push(a, c, b, b, c, d); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('aBend', new T.Float32BufferAttribute(bend, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
  }
  const SPH = new T.SphereGeometry(1, 14, 10), SPH_LO = new T.SphereGeometry(1, 8, 6), CONE = new T.ConeGeometry(1, 1, 7);
  // many parts into one geometry: each part {g, m (Matrix4), col (hex, or fn(p, n) -> Color), glow (number or fn(p) -> 0..1)}
  function merge(parts){
    parts = parts.flat(Infinity).filter(Boolean); let nv = 0, ni = 0;
    for(const p of parts){ if(!p.g.index) indexed(p.g); nv += p.g.attributes.position.count; ni += p.g.index.count; }
    const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), col = new Float32Array(nv * 3), bend = new Float32Array(nv * 2), glow = new Float32Array(nv), idx = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
    let vo = 0, io = 0;
    for(const p of parts){
      const m = p.m || M.identity(); NM.getNormalMatrix(m); const gp = p.g.attributes.position, gn = p.g.attributes.normal, gb = p.g.attributes.aBend, gi = p.g.index, fc = typeof p.col === 'function', fg = typeof p.glow === 'function';
      if(!fc) C.set(p.col ?? 0xffffff);
      for(let i = 0; i < gp.count; i++){
        P.fromBufferAttribute(gp, i).applyMatrix4(m); if(gn) N.fromBufferAttribute(gn, i).applyMatrix3(NM).normalize(); else N.set(0, 1, 0);
        if(fc) C.copy(p.col(P, N));
        const k = (vo + i) * 3; pos[k] = P.x; pos[k + 1] = P.y; pos[k + 2] = P.z; nor[k] = N.x; nor[k + 1] = N.y; nor[k + 2] = N.z; col[k] = C.r; col[k + 1] = C.g; col[k + 2] = C.b;
        if(gb){ bend[(vo + i) * 2] = gb.getX(i); bend[(vo + i) * 2 + 1] = gb.getY(i); } else if(p.bend){ const b = p.bend(P, i); bend[(vo + i) * 2] = b[0]; bend[(vo + i) * 2 + 1] = b[1]; }
        glow[vo + i] = fg ? p.glow(P) : (p.glow || 0);
      }
      for(let i = 0; i < gi.count; i++) idx[io + i] = gi.getX(i) + vo;
      vo += gp.count; io += gi.count;
    }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('normal', new T.BufferAttribute(nor, 3)); g.setAttribute('color', new T.BufferAttribute(col, 3));
    g.setAttribute('aBend', new T.BufferAttribute(bend, 2)); g.setAttribute('aGlow', new T.BufferAttribute(glow, 1)); g.setIndex(new T.BufferAttribute(idx, 1)); g.computeBoundingSphere(); return g;
  }
  function indexed(g){ const n = g.attributes.position.count, a = []; for(let i = 0; i < n; i++) a.push(i); g.setIndex(a); return g; }

  /* ---------- the animal material: swims, flaps, curls, glows and changes colour on the chip ---------- */
  // swim: [amplitude, waves along the body, speed, axis (0 side to side like a fish, 1 up and down like a whale)]
  // flap: [amplitude, speed, where the wing starts (|x|)], arms: [amplitude, speed, curl], skin: [strength, speed, bands per unit, glow]
  function animalMat(o = {}){
    const u = {uT: U.uT, uPh: {value: o.ph || 0}, uSwim: {value: new T.Vector4(...(o.swim || [0, 1, 0, 0]))}, uFlap: {value: new T.Vector4(...(o.flap || [0, 0, 0, 0]))},
      uArm: {value: new T.Vector4(...(o.arms || [0, 0, 0, 0]))}, uGlow: {value: o.glow ?? 0}, uGlowC: {value: new T.Color(o.glowC ?? 0x66ffee)},
      uSkin: {value: new T.Vector4(...(o.skin || [0, 0, 0, 0]))}, uSkinC: {value: new T.Color(o.skinC ?? 0xffffff)}, uPulse: {value: 0}, uOpen: {value: 0}};
    const m = new T.MeshStandardMaterial({vertexColors: true, roughness: o.rough ?? 0.55, metalness: o.metal ?? 0.05, side: T.DoubleSide, transparent: !!o.opacity, opacity: o.opacity ?? 1, depthWrite: !o.opacity});
    m.userData.u = u;
    m.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, u);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
        attribute vec2 aBend; attribute float aGlow; uniform float uT, uPh, uOpen; uniform vec4 uSwim, uFlap, uArm; varying float vGlow; varying vec3 vL;`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>
        vL = transformed; vGlow = aGlow;
        float iph = uPh;
        #ifdef USE_INSTANCING
          iph += instanceMatrix[3].x * 0.37 + instanceMatrix[3].z * 0.23;
        #endif
        float kk = transformed.z + 0.5;
        float wv = sin(kk * uSwim.y * 6.2832 - uT * uSwim.z + iph) * uSwim.x * smoothstep(0.08, 1.0, kk) * (0.25 + kk);
        if(uSwim.w < 0.5) transformed.x += wv; else transformed.y += wv;
        float ax = abs(transformed.x) - uFlap.z;
        if(uFlap.x > 0.0 && ax > 0.0) transformed.y += sin(uT * uFlap.y + iph - ax * 1.2) * uFlap.x * ax;
        if(aBend.x > 0.0){
          float a = aBend.y, t = aBend.x;
          if(a >= 20.0){ transformed.y += sin(transformed.z * 26.0 - uT * 7.0 + iph) * 0.035 * t; }   // a cuttlefish's skirt, rippling
          else if(a >= 10.0){ transformed.y -= uOpen * t * 0.5; }   // a jaw: opens downward
          else { float c = sin(uT * uArm.y + iph + a * 1.9 - t * 4.0) * uArm.x * t * t + uArm.z * t * t; transformed.x += c * cos(a * 0.7854); transformed.y += c * sin(a * 0.7854); }
        }`);
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
        uniform float uT, uGlow, uPulse; uniform vec3 uGlowC, uSkinC; uniform vec4 uSkin; varying float vGlow; varying vec3 vL;`)
        .replace('#include <color_fragment>', `#include <color_fragment>
        float skinM = 0.0;
        if(uSkin.x > 0.0){ float b = sin(vL.z * uSkin.z * 6.2832 + vL.x * 3.0 - uT * uSkin.y - uPulse); skinM = smoothstep(0.25, 0.95, b) * uSkin.x * (1.0 - step(0.05, vGlow)); diffuseColor.rgb = mix(diffuseColor.rgb, uSkinC, skinM); }`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance += uGlowC * vGlow * uGlow + uSkinC * skinM * uSkin.w;`);
    };
    m.customProgramCacheKey = () => 'fathom-animal' + (o.opacity ? 't' : '');
    return m;
  }
  const mesh = (geo, mat, len) => { const me = new T.Mesh(geo, mat); me.scale.setScalar(len); me.frustumCulled = false; return me; };
  // colour helpers: back to belly, with a stripe or spots
  const counter = (back, belly, edge = 0) => (p, n) => C2.set(belly).lerp(C.set(back), smooth(-0.35 + edge, 0.25 + edge, n.y + p.y * 2.5));
  const hsh = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };

  /* ---------- the body plans ---------- */
  // a fish or a whale. o: r(u), w, h, dy (the shape), col, tail ('fork' 'lunate' 'round' 'fluke' 'shark'), dorsal [u, height, length], pecs [u, size], extras (more parts)
  function fishGeo(o){
    const parts = [{g: body({r: o.r, w: o.w, h: o.h, dy: o.dy, n: o.n || 14, rings: o.rings || 28}), col: o.col}];
    const tc = o.finCol ?? o.col, tl = o.tailSize ?? 0.22, dyT = o.dy ? o.dy(1) : 0;
    const tailPts = {fork: [[0, 0], [tl * 0.9, tl * 1.1], [tl * 0.45, 0.02], [tl * 0.9, -tl * 1.1]], lunate: [[0, 0], [tl * 0.55, tl * 1.35], [tl * 0.35, 0], [tl * 0.55, -tl * 1.35]],
      round: [[0, tl * 0.15], [tl * 0.7, tl * 0.75], [tl * 1.0, 0], [tl * 0.7, -tl * 0.75], [0, -tl * 0.15]], shark: [[0, 0], [tl * 0.7, tl * 1.4], [tl * 0.55, tl * 0.2], [tl * 0.45, -tl * 0.65]],
      fluke: [[0, 0], [tl * 0.55, tl * 1.25], [tl * 0.62, tl * 0.1], [tl * 0.42, 0.0], [tl * 0.62, -tl * 0.1], [tl * 0.55, -tl * 1.25]]}[o.tail || 'fork'];
    if(tailPts){ const g = fin(tailPts); parts.push({g, m: o.tail === 'fluke' ? mtx(0, dyT, 0.47, 0, -Math.PI / 2, -Math.PI / 2, 1, 1, 1, 'ZYX') : mtx(0, dyT, 0.47, 0, -Math.PI / 2, 0), col: tc}); }
    if(o.dorsal){ const [u, hgt, len] = o.dorsal, y = o.r(u) * (o.h ? o.h(u) : 1) + (o.dy ? o.dy(u) : 0) - 0.005; parts.push({g: fin([[-len * 0.5, 0], [len * 0.25, hgt], [len * 0.5, 0]]), m: mtx(0, y, u - 0.5, 0, -Math.PI / 2, 0), col: tc}); }
    if(o.anal){ const [u, hgt, len] = o.anal, y = -o.r(u) * (o.h ? o.h(u) : 1) + (o.dy ? o.dy(u) : 0) + 0.005; parts.push({g: fin([[-len * 0.5, 0], [len * 0.2, -hgt], [len * 0.5, 0]]), m: mtx(0, y, u - 0.5, 0, -Math.PI / 2, 0), col: tc}); }
    if(o.pecs){ const [u, sz, droop = 0.3, sweep = 0.6] = o.pecs, x = o.r(u) * (o.w ? o.w(u) : 1) * 0.9, y = (o.dy ? o.dy(u) : 0) - o.r(u) * 0.35;
      for(const sd of [-1, 1]) parts.push({g: fin([[0, -sz * 0.18], [sz, -sz * sweep * 0.5], [sz * 0.9, -sz * sweep], [0, sz * 0.18]]), m: side(sd, x, y, u - 0.5, droop), col: tc}); }
    if(o.eyes){ const [u, sz, up = 0.3] = o.eyes, x = o.r(u) * (o.w ? o.w(u) : 1) * 0.82, y = (o.dy ? o.dy(u) : 0) + o.r(u) * up;
      for(const sd of [-1, 1]){ parts.push({g: SPH_LO, m: mtx(sd * x, y, u - 0.5, 0, 0, 0, sz), col: o.eyeCol ?? 0x101418, glow: o.eyeGlow || 0}); if(!o.eyeGlow) parts.push({g: SPH_LO, m: mtx(sd * (x + sz * 0.5), y + sz * 0.35, u - 0.5 - sz * 0.35, 0, 0, 0, sz * 0.3), col: 0xffffff}); } }
    if(o.extras) parts.push(...o.extras);
    return merge(parts);
  }
  // a profile from keys [u, r]: a smooth body outline
  const prof = keys => u => { for(let i = 0; i < keys.length - 1; i++){ const a = keys[i], b = keys[i + 1]; if(u <= b[0]){ const t = (u - a[0]) / (b[0] - a[0]); return a[1] + (b[1] - a[1]) * (t * t * (3 - 2 * t)); } } return keys[keys.length - 1][1]; };

  /* ---------- the species ---------- */
  const B = {};   // name -> {geo, mat, len}: built once, used as many times as wanted
  const def = (k, len, geo, mat) => { B[k] = {geo, mat, len}; };

  // shallow water
  def('clownfish', 0.11, fishGeo({r: prof([[0, 0.02], [0.12, 0.16], [0.45, 0.19], [0.85, 0.07], [1, 0.05]]), w: () => 0.55, tail: 'round', tailSize: 0.2, dorsal: [0.45, 0.13, 0.55], anal: [0.7, 0.1, 0.25], pecs: [0.32, 0.14],
    eyes: [0.14, 0.035], col: p => { const z = p.z; const band = Math.abs(z + 0.3) < 0.05 || Math.abs(z - 0.02) < 0.06 || Math.abs(z - 0.38) < 0.03; return band ? C.set(0xffffff) : Math.abs(z + 0.3) < 0.075 || Math.abs(z - 0.02) < 0.085 ? C.set(0x111111) : C.set(0xff6a10); }, finCol: 0xff7a1a}),
    animalMat({swim: [0.05, 1, 14, 0], rough: 0.4}));
  def('parrotfish', 0.6, fishGeo({r: prof([[0, 0.03], [0.1, 0.15], [0.4, 0.2], [0.85, 0.08], [1, 0.05]]), w: () => 0.5, tail: 'lunate', tailSize: 0.22, dorsal: [0.5, 0.06, 0.6], anal: [0.7, 0.05, 0.3], pecs: [0.3, 0.15], eyes: [0.12, 0.03],
    col: (p, n) => { C.setHSL(0.47 + Math.sin(p.z * 30) * 0.03, 0.75, 0.45 + 0.08 * Math.sin(p.z * 60 + p.y * 40)); if(p.z < -0.42) C.set(0xf0f0e0); return C.lerp(C2.set(0xff7ab0), smooth(0.03, 0.12, -p.y + 0.02) * 0.4); }, finCol: 0x2ab0e0}),
    animalMat({swim: [0.04, 1, 9, 0], rough: 0.35}));
  def('tang', 0.25, fishGeo({r: prof([[0, 0.03], [0.15, 0.28], [0.5, 0.3], [0.85, 0.08], [1, 0.05]]), w: () => 0.3, tail: 'lunate', tailSize: 0.2, dorsal: [0.5, 0.05, 0.6], anal: [0.55, 0.05, 0.5], eyes: [0.14, 0.03],
    col: () => C.set(0xffd21a), finCol: 0xffe24a}), animalMat({swim: [0.05, 1, 12, 0], rough: 0.4}));
  def('chromis', 0.1, fishGeo({r: prof([[0, 0.03], [0.15, 0.18], [0.45, 0.2], [0.85, 0.07], [1, 0.05]]), w: () => 0.45, tail: 'fork', tailSize: 0.25, dorsal: [0.45, 0.07, 0.5], eyes: [0.14, 0.035],
    col: (p, n) => C.setHSL(0.5, 0.85, 0.55 + n.y * 0.1), finCol: 0x4ae0ff}), animalMat({swim: [0.06, 1, 16, 0], rough: 0.3}));
  def('garibaldi', 0.3, fishGeo({r: prof([[0, 0.03], [0.12, 0.2], [0.45, 0.22], [0.85, 0.08], [1, 0.05]]), w: () => 0.45, tail: 'round', tailSize: 0.22, dorsal: [0.5, 0.08, 0.6], anal: [0.72, 0.08, 0.3], pecs: [0.3, 0.14], eyes: [0.14, 0.032],
    col: () => C.set(0xff6a00), finCol: 0xff7a10}), animalMat({swim: [0.05, 1, 10, 0], rough: 0.35}));
  def('greenTurtle', 1.1, merge([
    {g: SPH, m: mtx(0, 0.02, 0.02, 0, 0, 0, 0.42, 0.13, 0.5), col: (p) => { const cell = hsh(Math.floor(p.x * 9), 0, Math.floor(p.z * 7)); return C.setHSL(0.09 + cell * 0.04, 0.55, 0.22 + cell * 0.12); }},
    {g: SPH, m: mtx(0, -0.03, 0.02, 0, 0, 0, 0.4, 0.07, 0.47), col: 0xe8d8a0},
    {g: SPH, m: mtx(0, 0.0, -0.55, 0.1, 0, 0, 0.11, 0.09, 0.14), col: (p) => C.setHSL(0.1, 0.4, 0.25 + 0.15 * hsh(Math.floor(p.x * 60), 1, Math.floor(p.z * 60)))},
    ...[-1, 1].map(sd => ({g: fin([[0, -0.07], [0.55, -0.22], [0.62, -0.28], [0.25, 0.02], [0, 0.07]]), m: side(sd, 0.32, 0, -0.25, 0.1), col: 0x5a4a2a})),
    ...[-1, 1].map(sd => ({g: fin([[0, -0.05], [0.22, -0.14], [0.1, 0.05]]), m: side(sd, 0.28, 0, 0.42, 0.1), col: 0x5a4a2a})),
    ...[-1, 1].map(sd => ({g: SPH_LO, m: mtx(sd * 0.07, 0.03, -0.62, 0, 0, 0, 0.022), col: 0x101010}))]),
    animalMat({flap: [0.35, 2.2, 0.3, 0], rough: 0.6}));
  // a manta: a flat diamond, black above and white below, with horns that unroll to feed
  def('manta', 5.5, (() => { const g = new T.PlaneGeometry(1, 1, 28, 18); g.rotateX(-Math.PI / 2); const p = g.attributes.position;
    for(let i = 0; i < p.count; i++){ const x = p.getX(i), z = p.getZ(i), ax = Math.abs(x) * 2, lead = -0.32 + ax * 0.42, trail = 0.12 + ax * 0.05 - Math.pow(ax, 3) * 0.22, zz = lead + (z + 0.5) * (trail - lead);
      const th = 0.06 * Math.pow(Math.max(0, 1 - ax), 1.3) * Math.sin(Math.PI * (z + 0.5)); p.setXYZ(i, x * (1 - Math.pow(Math.max(0, ax - 0.9), 1) * 0.3), th - ax * ax * 0.04, zz * 0.95); }
    g.computeVertexNormals(); const bottom = g.clone(); const bp = bottom.attributes.position; for(let i = 0; i < bp.count; i++) bp.setY(i, -bp.getY(i) * 0.6 - 0.002); bottom.computeVertexNormals();
    return merge([{g, col: p => C.setHSL(0.6, 0.12, 0.08 + 0.05 * hsh(Math.floor(p.x * 30), 0, Math.floor(p.z * 30)))}, {g: bottom, col: p => Math.abs(p.x) < 0.25 && p.z > -0.2 && hsh(Math.floor(p.x * 40), 2, Math.floor(p.z * 40)) > 0.85 ? C.set(0x202428) : C.set(0xf2f2ee)},
      ...[-1, 1].map(sd => ({g: SPH_LO, m: mtx(sd * 0.075, -0.005, -0.33, 0.3, 0, 0, 0.022, 0.012, 0.07), col: 0x1a1a1e})),
      {g: tubeAlong([V(0, 0, 0.1), V(0, 0, 0.45), V(0, 0.01, 0.75)], 0.008, 0.002), col: 0x111111}]); })(),
    animalMat({flap: [0.55, 1.6, 0.1, 0], rough: 0.5}));
  def('dolphin', 2.2, fishGeo({r: prof([[0, 0.01], [0.04, 0.035], [0.1, 0.06], [0.18, 0.11], [0.45, 0.13], [0.8, 0.05], [1, 0.02]]), w: () => 0.9, dy: u => u < 0.1 ? -0.01 : 0, tail: 'fluke', tailSize: 0.15,
    dorsal: [0.47, 0.12, 0.14], pecs: [0.25, 0.12, 0.6, 0.5], eyes: [0.11, 0.012, 0.1],
    col: (p, n) => { const side = smooth(-0.2, 0.25, n.y); const hour = Math.abs(p.z + 0.05) < 0.18 && n.y < 0.4 && n.y > -0.3 ? 1 : 0; return C.set(0xf4f2ea).lerp(C2.set(0x2a3240), side).lerp(C2.set(0xd8c070), hour * (1 - side) * 0.7); }, finCol: 0x2a3240}),
    animalMat({swim: [0.05, 0.8, 7, 1], rough: 0.3, metal: 0.1}));
  def('spinner', 1.9, B.dolphin.geo, animalMat({swim: [0.05, 0.8, 7.5, 1], rough: 0.3, metal: 0.1}));
  def('gannet', 0.95, merge([{g: body({r: prof([[0, 0.005], [0.12, 0.05], [0.3, 0.1], [0.6, 0.1], [1, 0.02]]), w: () => 1, n: 10, rings: 16}), col: (p) => p.z < -0.3 ? C.set(0xf0d070) : C.set(0xf8f8f4)},
    ...[-1, 1].map(sd => ({g: fin([[0, 0.12], [0.32, -0.45], [0.24, -0.62], [0, -0.22]]), m: side(sd, 0.05, 0.02, -0.05, 0.1), col: (p) => p.z > 0.38 ? C.set(0x1a1a1a) : C.set(0xf8f8f4)})),
    {g: CONE, m: mtx(0, 0, -0.56, -Math.PI / 2, 0, 0, 0.03, 0.14, 0.03), col: 0x8a9aa8}]), animalMat({rough: 0.6}));
  def('bryde', 14, fishGeo({r: prof([[0, 0.02], [0.05, 0.06], [0.2, 0.085], [0.45, 0.085], [0.8, 0.03], [1, 0.012]]), w: () => 0.95, h: u => u < 0.25 ? 0.85 : 1, tail: 'fluke', tailSize: 0.12, dorsal: [0.68, 0.035, 0.05], pecs: [0.25, 0.08, 0.6, 0.3], eyes: [0.08, 0.007, -0.1],
    col: (p, n) => { const grooves = n.y < -0.2 && p.z < 0.05 ? 0.12 * (0.5 + 0.5 * Math.sin(Math.atan2(p.y, p.x) * 60)) : 0; return C.set(0xe8e4dc).lerp(C2.set(0x2c3038), smooth(-0.3, 0.2, n.y)).multiplyScalar(1 - grooves); }, finCol: 0x2c3038,
    extras: [{g: body({r: prof([[0, 0.01], [0.3, 0.06], [1, 0.04]]), w: () => 1.2, h: () => 0.5, n: 10, rings: 8}), m: mtx(0, -0.045, -0.37, 0, 0, 0, 1, 1, 0.26), col: 0xf0ece4, bend: (p) => [smooth(-0.24, -0.5, p.z), 10]}]}),
    animalMat({swim: [0.025, 0.7, 2.5, 1], rough: 0.4}));
  def('seaLion', 2.1, fishGeo({r: prof([[0, 0.02], [0.06, 0.07], [0.14, 0.06], [0.22, 0.09], [0.45, 0.12], [0.8, 0.05], [1, 0.02]]), w: () => 0.95, tail: 'round', tailSize: 0.12, pecs: [0.3, 0.2, 0.3, 0.4], eyes: [0.06, 0.018, 0.3],
    col: (p, n) => C.set(0x8a6a48).lerp(C2.set(0x4a3424), smooth(-0.2, 0.4, n.y)), finCol: 0x3a2a1c}), animalMat({swim: [0.06, 0.8, 6, 1], flap: [0.0, 0, 0, 0], rough: 0.35, metal: 0.1}));
  // the giant Pacific octopus: a soft head, and eight long arms that curl as it glides
  def('gpo', 3.2, merge([{g: SPH, m: mtx(0, 0.02, -0.28, 0, 0, 0, 0.09, 0.08, 0.13), col: (p) => C.setHSL(0.02, 0.62, 0.32 + 0.12 * hsh(Math.floor(p.x * 90), Math.floor(p.y * 90), Math.floor(p.z * 90)))},
    {g: SPH, m: mtx(0, 0.0, -0.17, 0, 0, 0, 0.07, 0.06, 0.06), col: 0x9a3020}, ...[-1, 1].map(sd => ({g: SPH_LO, m: mtx(sd * 0.05, 0.03, -0.16, 0, 0, 0, 0.016), col: 0xe0c060})),
    ...Array.from({length: 8}, (_, i) => { const a = i / 8 * TAU, sx = Math.cos(a) * 0.05, sy = Math.sin(a) * 0.035;
      return {g: tubeAlong([V(sx, sy, -0.14), V(sx * 1.6, sy * 1.4, 0.05), V(sx * 1.3, sy * 1.2, 0.3), V(sx * 0.8, sy * 0.6, 0.62)], 0.022, 0.002, {arm: i, rings: 16}), col: (p) => C.setHSL(0.02, 0.6, 0.36 + (p.y < sy ? 0.2 : 0))}; })]),
    animalMat({arms: [0.06, 2.2, 0.02], rough: 0.45}));
  // the giant cuttlefish: a shield-shaped body, a frilled skirt that ripples, eight short arms in front; waves of colour roll down its back
  def('cuttle', 0.9, merge([{g: body({r: prof([[0, 0.05], [0.18, 0.13], [0.5, 0.14], [0.85, 0.09], [1, 0.02]]), w: () => 1.3, h: () => 0.62, n: 16, rings: 22}), m: mtx(0, 0, 0.12, 0, 0, 0, 1, 1, 0.78),
      col: (p, n) => { const mot = hsh(Math.floor(p.x * 40), 1, Math.floor(p.z * 40)); return C.setHSL(0.08 - mot * 0.03, 0.42, n.y > 0 ? 0.3 + mot * 0.12 : 0.72); }},
    ...[-1, 1].map(sd => ({g: (() => { const g = new T.PlaneGeometry(0.06, 0.72, 2, 24); return g; })(), m: mtx(sd * 0.21, 0, 0.13, -Math.PI / 2, 0, 0), col: 0xc9a880, bend: (p) => [smooth(0.18, 0.24, Math.abs(p.x)), 20]})),
    ...Array.from({length: 8}, (_, i) => { const a = i / 8 * TAU, sx = Math.cos(a) * 0.05, sy = Math.sin(a) * 0.03;
      return {g: tubeAlong([V(sx, sy, -0.24), V(sx * 1.3, sy * 1.2, -0.36), V(sx * 0.9, sy, -0.5)], 0.02, 0.004, {arm: i, rings: 8, n: 5}), col: 0xb08a6a}; }),
    ...[-1, 1].map(sd => ({g: SPH_LO, m: mtx(sd * 0.1, 0.04, -0.2, 0, 0, 0, 0.034), col: 0xc8b070})), ...[-1, 1].map(sd => ({g: SPH_LO, m: mtx(sd * 0.128, 0.045, -0.2, 0, 0, 0, 0.012, 0.02, 0.012), col: 0x101010}))]),
    animalMat({arms: [0.02, 1.5, -0.04], skin: [0.85, 5, 2.2, 0.35], skinC: 0xf0f0f0, rough: 0.5}));
  def('hammerhead', 3.2, fishGeo({r: prof([[0, 0.03], [0.08, 0.06], [0.3, 0.085], [0.6, 0.06], [0.9, 0.02], [1, 0.012]]), w: () => 0.9, tail: 'shark', tailSize: 0.2, dorsal: [0.36, 0.14, 0.12], anal: [0.72, 0.03, 0.05], pecs: [0.28, 0.12, 0.35, 0.6],
    col: (p, n) => C.set(0xf0f0ec).lerp(C2.set(0x6a7884), smooth(-0.3, 0.15, n.y)), finCol: 0x5a6874,
    extras: [{g: SPH, m: mtx(0, 0, -0.45, 0, 0, 0, 0.17, 0.018, 0.045), col: 0x6a7884}, ...[-1, 1].map(sd => ({g: SPH_LO, m: mtx(sd * 0.165, 0, -0.45, 0, 0, 0, 0.01), col: 0x101010}))]}),
    animalMat({swim: [0.05, 0.9, 4.5, 0], rough: 0.5}));
  def('blueWhale', 26, fishGeo({r: prof([[0, 0.02], [0.04, 0.045], [0.18, 0.062], [0.4, 0.065], [0.75, 0.03], [1, 0.008]]), w: () => 1, h: u => u < 0.2 ? 0.75 + u : 1, tail: 'fluke', tailSize: 0.08, dorsal: [0.76, 0.012, 0.03], pecs: [0.22, 0.07, 0.5, 0.35], eyes: [0.07, 0.004, -0.2],
    col: (p, n) => { const mot = hsh(Math.floor(p.x * 120), Math.floor(p.y * 120), Math.floor(p.z * 60)); const grooves = n.y < -0.3 && p.z < 0 ? 0.1 * (0.5 + 0.5 * Math.sin(Math.atan2(p.y, p.x) * 80)) : 0; return C.set(0xa8b8c8).lerp(C2.set(0x4a6078), smooth(-0.4, 0.1, n.y)).multiplyScalar(0.85 + mot * 0.3 - grooves); }, finCol: 0x4a6078}),
    animalMat({swim: [0.02, 0.6, 1.5, 1], rough: 0.5}));
  // the sperm whale: a huge square head, a narrow jaw underneath, wrinkled skin; scars from squid suckers
  def('spermWhale', 16, fishGeo({r: prof([[0, 0.06], [0.04, 0.09], [0.3, 0.095], [0.5, 0.08], [0.8, 0.035], [1, 0.012]]), w: u => u < 0.33 ? 0.8 : 1, h: u => u < 0.33 ? 1.15 : 1, dy: u => u < 0.3 ? 0.01 : 0, tail: 'fluke', tailSize: 0.1, dorsal: [0.62, 0.02, 0.08], pecs: [0.34, 0.05, 0.5, 0.3], eyes: [0.3, 0.006, -0.1],
    col: (p, n) => { const wr = 0.88 + 0.12 * Math.sin(p.z * 300 + Math.sin(p.y * 80) * 2); const scar = p.z < -0.15 && hsh(Math.floor(p.x * 70), Math.floor(p.y * 70), Math.floor(p.z * 70)) > 0.93 ? 1 : 0; return C.set(0x3a3a40).multiplyScalar(wr).lerp(C2.set(0xd8d8d0), scar * 0.7); }, finCol: 0x34343a,
    extras: [{g: body({r: prof([[0, 0.008], [0.4, 0.02], [1, 0.02]]), n: 8, rings: 8}), m: mtx(0, -0.085, -0.33, 0, 0, 0, 1, 1, 0.3), col: 0xd8d8d0, bend: (p) => [smooth(-0.2, -0.48, p.z), 10]}]}),
    animalMat({swim: [0.022, 0.6, 2.2, 1], rough: 0.65}));
  // the deep
  def('angler', 0.9, fishGeo({r: prof([[0, 0.2], [0.12, 0.3], [0.4, 0.28], [0.8, 0.1], [1, 0.05]]), w: () => 0.85, tail: 'round', tailSize: 0.2, dorsal: [0.7, 0.06, 0.2], pecs: [0.45, 0.1], eyes: [0.18, 0.02, 0.45], eyeCol: 0x223040,
    col: (p) => C.setHSL(0.03, 0.25, 0.08 + 0.06 * hsh(Math.floor(p.x * 50), Math.floor(p.y * 50), 0)), finCol: 0x1a1210,
    extras: [...Array.from({length: 18}, (_, i) => { const a = (i / 17 - 0.5) * 2.4, lower = i % 2; return {g: CONE, m: mtx(Math.sin(a) * 0.17, lower ? -0.13 : 0.02, -0.47 + Math.abs(Math.sin(a)) * 0.05, lower ? 0 : Math.PI, 0, 0, 0.012, 0.11, 0.012), col: 0xe8e8e0}; }),
      {g: tubeAlong([V(0, 0.27, -0.25), V(0, 0.48, -0.42), V(0, 0.42, -0.62), V(0, 0.32, -0.7)], 0.01, 0.006, {arm: 3, rings: 10, n: 5}), col: 0x2a1a14},
      {g: SPH_LO, m: mtx(0, 0.3, -0.71, 0, 0, 0, 0.05), col: 0xffffff, glow: 1}]}),
    animalMat({glow: 2.6, glowC: 0x9ff8ff, swim: [0.03, 0.8, 3, 0], arms: [0.05, 1.2, 0], rough: 0.7}));
  def('giantSquid', 12, merge([{g: body({r: prof([[0, 0.002], [0.04, 0.02], [0.18, 0.035], [0.25, 0.034], [0.28, 0.026]]), n: 14, rings: 18}), m: mtx(0, 0, -0.08, 0, 0, 0, 1, 1, 1),   /* the mantle, tail first */
      col: (p, n) => C.setHSL(0.99, 0.55, 0.3 + 0.12 * hsh(Math.floor(p.x * 300), Math.floor(p.y * 300), Math.floor(p.z * 200)))},
    ...[-1, 1].map(sd => ({g: fin([[0, 0], [0.04, -0.01], [0.005, 0.09]]), m: mtx(sd * 0.006, 0, -0.56, -Math.PI / 2, 0, sd > 0 ? 0 : Math.PI), col: 0xa03028})),
    {g: SPH, m: mtx(0, 0, 0.21, 0, 0, 0, 0.03, 0.028, 0.035), col: 0xa83a30}, ...[-1, 1].map(sd => ({g: SPH, m: mtx(sd * 0.028, 0.004, 0.2, 0, 0, 0, 0.012, 0.013, 0.013), col: 0x0a1018, glow: 0.12})),
    ...Array.from({length: 8}, (_, i) => { const a = i / 8 * TAU, sx = Math.cos(a) * 0.016, sy = Math.sin(a) * 0.016; return {g: tubeAlong([V(sx, sy, 0.24), V(sx * 1.8, sy * 1.8, 0.32), V(sx * 1.4, sy * 1.4, 0.42), V(sx, sy, 0.5)], 0.007, 0.0012, {arm: i, rings: 14, n: 5}), col: 0xb04034}; }),
    ...[-1, 1].map((sd, i) => ({g: tubeAlong([V(sd * 0.008, 0, 0.24), V(sd * 0.02, 0.01, 0.5), V(sd * 0.03, 0, 0.8), V(sd * 0.015, -0.01, 1.05)], 0.003, 0.004, {arm: i * 4 + 1, rings: 24, n: 5, pw: 2}), col: 0xb04034}))]),
    animalMat({arms: [0.05, 1.6, 0.01], rough: 0.45, metal: 0.1}));
  def('dumbo', 0.6, merge([{g: SPH, m: mtx(0, 0.05, 0, 0, 0, 0, 0.22, 0.26, 0.22), col: (p) => C.setHSL(0.96, 0.4, 0.62 + 0.1 * (p.y))},
    ...[-1, 1].map(sd => ({g: fin([[0, -0.07], [0.2, -0.12], [0.24, 0.05], [0, 0.08]]), m: side(sd, 0.17, 0.18, 0, -0.3), col: 0xf2a8b8})),
    ...[-1, 1].map(sd => ({g: SPH_LO, m: mtx(sd * 0.13, 0.06, -0.16, 0, 0, 0, 0.035), col: 0x101010})),
    {g: (() => { const g = new T.ConeGeometry(0.32, 0.36, 16, 4, true); g.translate(0, -0.18, 0); return g; })(), m: mtx(0, -0.1, 0, 0, 0, 0), col: 0xf0a0b0, bend: (p) => [smooth(-0.1, -0.45, p.y), 5]}]),
    animalMat({flap: [0.6, 3, 0.15, 0], arms: [0.04, 2, 0], rough: 0.5}));

  // the guests
  // the spotted eagle ray: swept, pointed wings, dark with white spots above, white below, a snout like a duck's bill and a whip of a tail
  def('eagleRay', 2.4, (() => { const g = new T.PlaneGeometry(1, 0.8, 44, 26); g.rotateX(-Math.PI / 2); const p = g.attributes.position;
    for(let i = 0; i < p.count; i++){ const x = p.getX(i), z = p.getZ(i) / 0.8, ax = Math.abs(x) * 2, lead = -0.22 + ax * 0.5, trail = 0.16 - ax * 0.06 - Math.pow(ax, 2.2) * 0.3, zz = lead + (z + 0.5) * (trail - lead);
      const th = 0.07 * Math.pow(Math.max(0, 1 - ax), 1.2) * Math.sin(Math.PI * (z + 0.5)); p.setXYZ(i, x, th - ax * ax * 0.03, zz * 0.9); }
    g.computeVertexNormals(); const bottom = g.clone(); const bp = bottom.attributes.position; for(let i = 0; i < bp.count; i++) bp.setY(i, -bp.getY(i) * 0.6 - 0.002); bottom.computeVertexNormals();
    const spot = p => { const cx = Math.floor(p.x * 13), cz = Math.floor(p.z * 13), fx = p.x * 13 - cx - 0.5, fz = p.z * 13 - cz - 0.5; return hsh(cx, 4, cz) > 0.4 && fx * fx + fz * fz < 0.07; };
    return merge([{g, col: p => spot(p) ? C.set(0xf4f2e8) : C.setHSL(0.6, 0.25, 0.1 + 0.04 * hsh(Math.floor(p.x * 30), 0, Math.floor(p.z * 30)))}, {g: bottom, col: 0xf2f2ee},
      {g: SPH, m: mtx(0, 0.0, -0.3, 0, 0, 0, 0.07, 0.045, 0.1), col: 0x1c2430}, ...[-1, 1].map(sd => ({g: SPH_LO, m: mtx(sd * 0.06, 0.02, -0.25, 0, 0, 0, 0.016), col: 0x0a0a0a})),
      {g: tubeAlong([V(0, 0, 0.12), V(0, 0, 0.6), V(0, 0.01, 1.1), V(0, 0.02, 1.5)], 0.012, 0.002), col: 0x141820}]); })(),
    animalMat({flap: [0.32, 1.8, 0.1, 0], rough: 0.5}));
  const sharkCol = (back, belly, tip) => ({col: (p, n) => C.set(belly).lerp(C2.set(back), smooth(-0.3, 0.15, n.y)), finCol: tip ? p => (p.y > 0.1 || p.z > 0.62) ? C.set(tip) : C.set(back) : back});
  def('whitetip', 1.6, fishGeo({r: prof([[0, 0.02], [0.08, 0.055], [0.3, 0.075], [0.6, 0.05], [0.9, 0.018], [1, 0.012]]), w: () => 0.85, tail: 'shark', tailSize: 0.2, dorsal: [0.36, 0.11, 0.12], anal: [0.72, 0.03, 0.05], pecs: [0.28, 0.12, 0.35, 0.6], eyes: [0.07, 0.01],
    ...sharkCol(0x6a6a66, 0xe8e6e0, 0xf6f6f2)}), animalMat({swim: [0.06, 0.9, 4, 0], rough: 0.5}));
  def('copperShark', 2.8, fishGeo({r: prof([[0, 0.025], [0.08, 0.06], [0.3, 0.085], [0.6, 0.06], [0.9, 0.02], [1, 0.012]]), w: () => 0.88, tail: 'shark', tailSize: 0.21, dorsal: [0.34, 0.12, 0.12], anal: [0.72, 0.03, 0.05], pecs: [0.27, 0.15, 0.4, 0.6], eyes: [0.07, 0.009],
    ...sharkCol(0x8a6a3e, 0xeae4d8)}), animalMat({swim: [0.05, 0.9, 5, 0], rough: 0.4, metal: 0.15}));
  // the whale shark: a broad flat head with the mouth right at the front, a pattern of white spots and stripes like a starry chessboard
  def('whaleShark', 10, fishGeo({r: prof([[0, 0.045], [0.06, 0.07], [0.3, 0.085], [0.6, 0.06], [0.88, 0.022], [1, 0.012]]), w: u => u < 0.3 ? 1.35 - u : 1.05, h: u => u < 0.3 ? 0.7 + u : 1, tail: 'shark', tailSize: 0.2, dorsal: [0.42, 0.09, 0.1], anal: [0.74, 0.025, 0.04], pecs: [0.26, 0.14, 0.3, 0.6], eyes: [0.06, 0.006, 0.1],
    col: (p, n) => { const top = smooth(-0.35, 0.1, n.y), cx = Math.floor(p.z * 70), cy = Math.floor(Math.atan2(p.y, p.x) * 9), fz = p.z * 70 - cx - 0.5, fy = Math.atan2(p.y, p.x) * 9 - cy - 0.5, stripe = Math.abs(fz) < 0.09 && cx % 3 === 0, dot = fz * fz + fy * fy < 0.09;
      return C.set(0xd8dcd8).lerp(C2.set(0x34485a), top).lerp(C2.set(0xe8ecee), top * (stripe || dot ? 0.85 : 0)); },
    finCol: p => C.set(0x34485a).lerp(C2.set(0xe8ecee), hsh(Math.floor(p.x * 120), Math.floor(p.y * 120), Math.floor(p.z * 120)) > 0.7 ? 0.7 : 0),
    extras: [{g: SPH, m: mtx(0, -0.01, -0.5, 0, 0, 0, 0.075, 0.012, 0.012), col: 0x1a1e24}]}),
    animalMat({swim: [0.035, 0.8, 1.6, 0], rough: 0.55}));
  // the ocean sunfish: all head and no tail, a tall fin above and below that it sculls side to side
  def('mola', 2.7, fishGeo({r: prof([[0, 0.1], [0.08, 0.27], [0.45, 0.34], [0.8, 0.27], [1, 0.14]]), w: () => 0.3, h: () => 1.15, tail: 'round', tailSize: 0.1, dorsal: [0.72, 0.55, 0.2], anal: [0.72, 0.55, 0.2], pecs: [0.34, 0.09], eyes: [0.13, 0.042, 0.3], rings: 40, n: 22,
    col: (p, n) => { const blot = hsh(Math.floor(p.y * 7 + p.z * 3), 2, Math.floor(p.z * 8)) > 0.62 ? 1 : 0, speck = hsh(Math.floor(p.y * 40), 5, Math.floor(p.z * 40)) > 0.9 ? 1 : 0, rib = 0.5 + 0.5 * Math.sin(p.y * 90 + p.z * 20);
      return C.setHSL(0.6, 0.22, 0.42 - smooth(0, 0.6, n.y) * 0.1 + rib * 0.04 * smooth(0, 0.3, p.z)).lerp(C2.set(0xc8d4dc), Math.min(1, blot * 0.6 + speck * 0.7)).lerp(C2.set(0xe8eef2), smooth(-0.1, -0.38, p.y) * 0.6); }, finCol: 0x5a6a7c,
    extras: [{g: SPH, m: mtx(0, -0.045, -0.5, 0, 0, 0, 0.02, 0.028, 0.03), col: 0xe8c8c0}, {g: SPH_LO, m: mtx(0, -0.045, -0.515, 0, 0, 0, 0.012, 0.016, 0.02), col: 0x3a2a2a}]}),
    animalMat({swim: [0.03, 1, 1.6, 0], rough: 0.6}));
  def('sleeperShark', 4.5, fishGeo({r: prof([[0, 0.04], [0.1, 0.08], [0.35, 0.1], [0.65, 0.075], [0.9, 0.025], [1, 0.015]]), w: () => 0.92, tail: 'shark', tailSize: 0.15, dorsal: [0.45, 0.04, 0.08], anal: [0.75, 0.02, 0.04], pecs: [0.24, 0.08, 0.3, 0.5], eyes: [0.06, 0.008],
    col: (p, n) => C.setHSL(0.08, 0.15, 0.16 + 0.05 * hsh(Math.floor(p.x * 60), Math.floor(p.y * 60), Math.floor(p.z * 60))).lerp(C2.set(0x6a6460), smooth(0.1, -0.5, n.y) * 0.4), finCol: 0x2e2a26}),
    animalMat({swim: [0.03, 0.9, 1.2, 0], rough: 0.8}));

  // a swimming crab: a wide flat shell, claws held up, and hind legs that end in paddles
  def('swimCrab', 0.14, merge([{g: SPH, m: mtx(0, 0, 0, 0, 0, 0, 0.5, 0.13, 0.32), col: (p, n) => n.y > -0.2 ? C.setHSL(0.06 + 0.02 * hsh(Math.floor(p.x * 30), 0, Math.floor(p.z * 30)), 0.95, 0.52) : C.set(0xf6ead2)},
    ...[-1, 1].map(sd => ({g: SPH_LO, m: mtx(sd * 0.16, 0.12, -0.3, 0, 0, 0, 0.05), col: 0x0a0a0a})),
    ...[-1, 1].flatMap((sd, k) => [{g: tubeAlong([V(sd * 0.4, 0, -0.2), V(sd * 0.62, 0.08, -0.5), V(sd * 0.5, 0.3, -0.72)], 0.06, 0.05, {arm: k * 4, rings: 8, n: 5}), col: 0xf08a28},
      {g: CONE, m: mtx(sd * 0.47, 0.42, -0.8, -0.6, 0, sd * 0.2, 0.05, 0.26, 0.05), col: 0xd85a18}]),
    ...[-1, 1].flatMap((sd, k) => [0, 1, 2].map(j => ({g: tubeAlong([V(sd * 0.42, -0.02, -0.02 + j * 0.13), V(sd * 0.75, 0.02, 0.1 + j * 0.2), V(sd * 0.82, -0.3, 0.2 + j * 0.25)], 0.03, 0.008, {arm: k * 4 + j + 1, rings: 8, n: 4}), col: 0xe89a48}))),
    ...[-1, 1].map(sd => ({g: fin([[0, -0.05], [0.3, -0.12], [0.42, 0], [0.3, 0.12], [0, 0.05]]), m: side(sd, 0.4, -0.02, 0.3, 0.5, -0.5), col: 0xf0a860}))]),
    animalMat({arms: [0.08, 7, 0.02], rough: 0.5}));
  // the loggerhead: a turtle with a big blocky head, a red-brown shell and yellowish skin
  def('loggerhead', 1.1, merge([
    {g: SPH, m: mtx(0, 0.02, 0.04, 0, 0, 0, 0.4, 0.14, 0.5), col: (p) => { const cell = hsh(Math.floor(p.x * 8), 0, Math.floor(p.z * 6)); return C.setHSL(0.05 + cell * 0.03, 0.5, 0.2 + cell * 0.12); }},
    {g: SPH, m: mtx(0, -0.03, 0.04, 0, 0, 0, 0.38, 0.07, 0.47), col: 0xe0c888},
    {g: SPH, m: mtx(0, 0.01, -0.56, 0.1, 0, 0, 0.16, 0.13, 0.19), col: (p) => C.setHSL(0.09, 0.5, 0.3 + 0.2 * hsh(Math.floor(p.x * 40), 1, Math.floor(p.z * 40)))},
    ...[-1, 1].map(sd => ({g: fin([[0, -0.07], [0.5, -0.2], [0.58, -0.27], [0.25, 0.02], [0, 0.07]]), m: side(sd, 0.3, 0, -0.25, 0.1), col: (p) => C.setHSL(0.08, 0.4, 0.22 + 0.12 * hsh(Math.floor(p.x * 30), 3, Math.floor(p.z * 30)))})),
    ...[-1, 1].map(sd => ({g: fin([[0, -0.05], [0.22, -0.14], [0.1, 0.05]]), m: side(sd, 0.27, 0, 0.42, 0.1), col: 0x5a4020})),
    ...[-1, 1].map(sd => ({g: SPH_LO, m: mtx(sd * 0.12, 0.05, -0.65, 0, 0, 0, 0.024), col: 0x101010}))]),
    animalMat({flap: [0.35, 1.8, 0.3, 0], rough: 0.65}));
  // the common octopus: mottled yellow and brown like the weedy rock it hunts over; clouds of pale colour pass across its skin
  def('commonOcto', 1.1, merge([{g: SPH, m: mtx(0, 0.02, -0.28, 0, 0, 0, 0.1, 0.09, 0.14), col: (p) => { const m = hsh(Math.floor(p.x * 70), Math.floor(p.y * 70), Math.floor(p.z * 70)); return C.setHSL(0.11 + m * 0.03, 0.6, 0.2 + m * 0.38); }},
    {g: SPH, m: mtx(0, 0.0, -0.17, 0, 0, 0, 0.075, 0.065, 0.065), col: 0x8a6a2a}, ...[-1, 1].map(sd => ({g: SPH_LO, m: mtx(sd * 0.05, 0.045, -0.17, 0, 0, 0, 0.02), col: 0xe8a030})),
    ...Array.from({length: 8}, (_, i) => { const a = i / 8 * TAU, sx = Math.cos(a) * 0.05, sy = Math.sin(a) * 0.035;
      // arms splayed like a star (it sits head up on the rock: the head is at -z), tips drooping over the edge, a web of skin between them
      const cx = Math.cos(a), cy = Math.sin(a); return {g: tubeAlong([V(sx, sy, -0.14), V(cx * 0.24, cy * 0.24, -0.04), V(cx * 0.42, cy * 0.42, 0.02), V(cx * 0.52, cy * 0.52, 0.16), V(cx * 0.5, cy * 0.5, 0.3)], 0.034, 0.004, {arm: i, rings: 16}), col: (p) => { const m = hsh(Math.floor(p.x * 30), i, Math.floor(p.y * 30)); return C.setHSL(0.1 + m * 0.03, 0.6, 0.22 + m * 0.32); }}; }),
    {g: SPH, m: mtx(0, 0, -0.04, 0, 0, 0, 0.3, 0.3, 0.05), col: (p) => { const m = hsh(Math.floor(p.x * 24), 9, Math.floor(p.y * 24)); return C.setHSL(0.1 + m * 0.03, 0.55, 0.2 + m * 0.3); }}]),
    animalMat({arms: [0.04, 1.8, 0.02], skin: [0.6, 3, 1.4, 0.3], skinC: 0xf4ecd0, rough: 0.45}));

  /* ---------- drifters: jellies and chains that glow ---------- */
  const jellyMat = o => { const u = {uT: U.uT, uCol: {value: new T.Color(o.col)}, uGlowC: {value: new T.Color(o.glow)}, uK: {value: o.k ?? 1}, uSpin: {value: o.spin ?? 0}, uRain: {value: o.rain ?? 0}, uPh: {value: o.ph ?? 0}, uFlash: {value: 0}};
    const m = new T.ShaderMaterial({transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, fog: true, uniforms: Object.assign(T.UniformsUtils.clone(T.UniformsLib.fog), u),
      vertexShader: `uniform float uT, uPh; varying vec3 vL; varying vec3 vN; varying vec3 vV;
        #include <fog_pars_vertex>
        void main(){ vec3 p = position; float pulse = sin(uT * 2.2 + uPh); if(p.y > -0.05){ p.xz *= 1.0 + 0.12 * pulse * (1.0 - p.y); p.y *= 1.0 - 0.1 * pulse; }
          else { float t = -p.y; p.x += sin(uT * 1.6 + uPh + t * 3.0) * 0.08 * t; p.z += cos(uT * 1.3 + uPh + t * 2.5) * 0.08 * t; }
          vL = position; vN = normalize(normalMatrix * normal); vec4 mvPosition = modelViewMatrix * vec4(p, 1.0); vV = normalize(-mvPosition.xyz); gl_Position = projectionMatrix * mvPosition;
          #include <fog_vertex>
        }`,
      fragmentShader: `uniform float uT, uK, uSpin, uRain, uFlash; uniform vec3 uCol, uGlowC; varying vec3 vL; varying vec3 vN; varying vec3 vV;
        #include <fog_pars_fragment>
        vec3 hue(float h){ return clamp(abs(mod(h * 6.0 + vec3(0.0, 4.0, 2.0), 6.0) - 3.0) - 1.0, 0.0, 1.0); }
        void main(){ float rim = pow(1.0 - abs(dot(vN, vV)), 1.6); vec3 c = uCol * (0.25 + rim * 0.9);
          float ang = atan(vL.z, vL.x);
          if(uSpin > 0.0){ float ring = smoothstep(0.06, 0.0, abs(length(vL.xz) - 0.86)) * step(-0.05, vL.y); float run = pow(0.5 + 0.5 * sin(ang * 3.0 - uT * uSpin), 8.0); c += uGlowC * ring * (0.4 + run * 2.6 + uFlash * 3.0); }
          if(uRain > 0.0){ float rows = smoothstep(0.88, 1.0, cos(ang * 8.0)); c += hue(fract(vL.y * 1.5 - uT * 0.8 + ang * 0.2)) * rows * uRain * (0.6 + rim); }
          float ff = smoothstep(fogNear, fogFar, vFogDepth); gl_FragColor = vec4(c * uK * (1.0 - ff), 1.0);
          #include <colorspace_fragment>
        }`});
    m.userData.u = u; return m; };
  // a bell: a dome on top, a fringe of tentacles below (y up, about one unit across)
  function bellGeo(tent = 16, len = 1.2){ const parts = [{g: new T.SphereGeometry(1, 20, 10, 0, TAU, 0, Math.PI * 0.5), m: mtx(0, 0, 0, 0, 0, 0, 1, 0.65, 1)}];
    const g = new T.BufferGeometry(), pos = []; for(let i = 0; i < tent; i++){ const a = i / tent * TAU; for(let k = 0; k < 10; k++){ const y0 = -k / 10 * len, y1 = -(k + 1) / 10 * len; pos.push(Math.cos(a) * 0.85, y0 - 0.01, Math.sin(a) * 0.85, Math.cos(a) * 0.85, y1 - 0.01, Math.sin(a) * 0.85); } }
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(pos.map((v, i) => i % 3 === 1 ? 1 : 0), 3)); return {bell: new T.SphereGeometry(1, 20, 10, 0, TAU, 0, Math.PI * 0.5).scale(1, 0.65, 1), lines: g}; }
  function jelly(o){ const geo = bellGeo(o.tent || 16, o.tlen || 1.2), mat = jellyMat(o), gr = new T.Group(); gr.add(new T.Mesh(geo.bell, mat)); const lm = new T.LineSegments(geo.lines, mat); gr.add(lm); gr.scale.setScalar(o.size || 1); gr.userData.mat = mat; return gr; }
  // a comb jelly: an egg of glass with eight rows of rainbow
  function combJelly(size){ const mat = jellyMat({col: 0x6fa8c0, glow: 0xffffff, rain: 1.3, k: 0.9}), m = new T.Mesh(new T.SphereGeometry(1, 20, 14).scale(0.7, 1, 0.7), mat); m.scale.setScalar(size); m.userData.mat = mat; return m; }

  /* ---------- a shoal: thousands of one fish, drawn at once, circling a centre; they part round a point (you) and close behind ---------- */
  function shoal(o){
    const base = o.geo || fishGeo({r: prof([[0, 0.02], [0.15, 0.1], [0.45, 0.11], [0.85, 0.04], [1, 0.02]]), w: () => 0.5, tail: 'fork', tailSize: 0.25, n: 6, rings: 8}), n = o.n;
    const g = new T.InstancedBufferGeometry(); g.index = base.index; g.setAttribute('position', base.attributes.position); g.setAttribute('normal', base.attributes.normal); g.instanceCount = n;
    const seed = new Float32Array(n * 4); for(let i = 0; i < n; i++){ seed[i * 4] = Math.pow(rnd(), o.hollow ? 0.35 : 0.6); seed[i * 4 + 1] = rr(0, TAU); seed[i * 4 + 2] = rr(-1, 1); seed[i * 4 + 3] = rnd(); }
    g.setAttribute('aSeed', new T.InstancedBufferAttribute(seed, 4));
    const u = {uT: U.uT, uR: {value: o.r}, uH: {value: o.h}, uSpd: {value: o.speed}, uSize: {value: o.size}, uHole: {value: 0}, uHoleP: {value: V(0, 999, 0)}, uBack: {value: new T.Color(o.back)}, uBelly: {value: new T.Color(o.belly)}, uLight: {value: 1}, uGlow: {value: o.glow || 0}, uSquash: {value: 1}};
    const mat = new T.ShaderMaterial({fog: true, side: T.DoubleSide, uniforms: Object.assign(T.UniformsUtils.clone(T.UniformsLib.fog), u),
      vertexShader: `attribute vec4 aSeed; uniform float uT, uR, uH, uSpd, uSize, uHole, uSquash; uniform vec3 uHoleP; varying vec3 vN; varying float vSide; varying float vK;
        #include <fog_pars_vertex>
        vec3 orb(float t){ float r = uR * (0.25 + 0.75 * aSeed.x); float a = aSeed.y + t * uSpd * (0.75 + 0.5 * aSeed.w) / (1.0 + r * 0.08); float h = aSeed.z * uH * (1.0 - 0.4 * aSeed.x) + sin(t * 0.5 + aSeed.y * 3.0) * uH * 0.12;
          return vec3(cos(a) * r, h * uSquash, sin(a) * r); }
        void main(){ vec3 p0 = orb(uT), p1 = orb(uT + 0.04); vec3 f = normalize(p1 - p0 + vec3(1e-5));
          vec3 d = p0 - uHoleP; float dl = length(d); if(uHole > 0.0){ float push = max(0.0, uHole - dl); p0 += d / max(dl, 0.01) * push * 1.2; }
          vec3 rt = normalize(cross(vec3(0.0, 1.0, 0.0), f)); vec3 up = cross(f, rt);
          vec3 lp = position * uSize; float kk = position.z + 0.5; lp.x += sin(uT * 14.0 + aSeed.y * 20.0 - kk * 6.0) * 0.06 * uSize * kk;
          vec3 wp = p0 + rt * lp.x + up * lp.y - f * lp.z;
          vN = normalize(normalMatrix * (rt * normal.x + up * normal.y - f * normal.z)); vSide = abs(dot(normalize(rt * normal.x + up * normal.y - f * normal.z), vec3(0.0, 1.0, 0.0))); vK = aSeed.w;
          vec4 mvPosition = modelViewMatrix * vec4(wp, 1.0); gl_Position = projectionMatrix * mvPosition;
          #include <fog_vertex>
        }`,
      fragmentShader: `uniform vec3 uBack, uBelly; uniform float uLight, uGlow; varying vec3 vN; varying float vSide; varying float vK;
        #include <fog_pars_fragment>
        void main(){ vec3 n = normalize(vN); vec3 c = mix(uBelly, uBack, smoothstep(-0.2, 0.5, n.y)); float flash = pow(max(0.0, abs(n.x)), 6.0) * (0.5 + 0.5 * vK);
          c = c * (0.35 + 0.65 * uLight * (0.6 + 0.4 * max(0.0, n.y))) + vec3(0.9, 0.95, 1.0) * flash * 0.5 * uLight + uBack * uGlow;
          gl_FragColor = vec4(c, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          #include <fog_fragment>
        }`});
    const m = new T.Mesh(g, mat); m.frustumCulled = false; m.userData.u = u; return m;
  }

  /* ---------- fields: things fixed to the floor, swaying and pulling in as you pass ---------- */
  // sway: how far the tips move; ret: [inside this many metres pulled in fully, from this many metres starting to, how small] ; sh: height for the sway curve
  function fieldMat(o = {}){
    const u = {uT: U.uT, uNear: U.uNear, uCur: U.uCur || {value: new T.Vector3()}, uSurge: U.uSurge || {value: new T.Vector3()}, uSway: {value: o.sway ?? 0.3}, uSH: {value: o.sh ?? 1}, uSpd: {value: o.spd ?? 1}, uRet: {value: new T.Vector3(...(o.ret || [0, 0, 1]))}, uGlow: {value: o.glow ?? 0}, uGlowC: {value: new T.Color(o.glowC ?? 0xffffff)}};
    const m = new T.MeshStandardMaterial({vertexColors: true, roughness: o.rough ?? 0.75, metalness: 0, side: o.side ?? T.DoubleSide, transparent: !!o.opacity, opacity: o.opacity ?? 1, flatShading: !!o.flat});
    m.userData.u = u;
    m.onBeforeCompile = sh => { Object.assign(sh.uniforms, u);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
        attribute float aGlow; uniform float uT, uSway, uSH, uSpd; uniform vec3 uNear, uRet, uCur, uSurge; varying float vGlow;`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>
        vGlow = aGlow; float iph = 0.0; float shrink = 1.0; float iscl = 1.0; vec3 io = vec3(0.0);
        #ifdef USE_INSTANCING
          io = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz; iph = io.x * 0.21 + io.z * 0.17; iscl = length(instanceMatrix[1].xyz);
          if(uRet.z < 1.0) shrink = mix(uRet.z, 1.0, smoothstep(uRet.x, uRet.y, distance(io, uNear)));
        #endif
        float hh = max(0.0, transformed.y) / uSH; float sw = uSway * hh * hh;
        transformed.x += sin(uT * uSpd + iph) * sw + sin(uT * uSpd * 2.3 + iph * 2.0 + hh * 2.0) * sw * 0.3; transformed.z += cos(uT * uSpd * 0.8 + iph) * sw * 0.6;
        transformed.y *= shrink; transformed.xz *= mix(1.0, shrink, 0.5);
        // the current: a steady lean, and the surge of the waves travelling through the field (in the world's directions, so after the plant is turned and placed)
        vec3 curOff = (uCur + uSurge * sin(uT * 0.8 - dot(io.xz, normalize(uSurge.xz + vec2(1e-4))) * 0.09)) * sw * iscl * 2.2 * shrink;`)
        .replace('#include <project_vertex>', `vec4 mvPosition = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          mvPosition = instanceMatrix * mvPosition;
        #endif
        mvPosition.xyz += curOff; mvPosition = modelViewMatrix * mvPosition; gl_Position = projectionMatrix * mvPosition;`);
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
        uniform float uGlow; uniform vec3 uGlowC; varying float vGlow;`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance += uGlowC * vGlow * uGlow;`);
    };
    m.customProgramCacheKey = () => 'fathom-field' + (o.opacity ? 't' : '') + (o.flat ? 'f' : '');
    return m;
  }
  // the shapes that grow on the floor (y up from the ground, about one unit tall unless said)
  const F = {};
  { // a table coral: a stalk and a wide flat plate
    F.table = merge([{g: new T.CylinderGeometry(0.08, 0.14, 0.5, 6), m: mtx(0, 0.25, 0), col: 0xd8c8b0}, {g: new T.CylinderGeometry(1, 0.85, 0.08, 18, 1), m: mtx(0, 0.52, 0, 0.05, 0, 0.04), col: (p) => C.setHSL(0.08, 0.3, 0.75 - 0.25 * Math.sqrt(p.x * p.x + p.z * p.z))}]);
    // brain coral: a lumpy dome with grooves
    F.brain = (() => { const g = new T.SphereGeometry(1, 22, 14, 0, TAU, 0, Math.PI * 0.55); const p = g.attributes.position; for(let i = 0; i < p.count; i++){ const x = p.getX(i), y = p.getY(i), z = p.getZ(i); const k = 1 + 0.04 * Math.sin(x * 14 + Math.sin(z * 9) * 2) * Math.sin(z * 13); p.setXYZ(i, x * k, y * k * 0.7, z * k); } g.computeVertexNormals();
      return merge([{g, col: (p) => C.setHSL(0.15, 0.35, 0.5 + 0.22 * Math.sin(p.x * 18 + Math.sin(p.z * 11) * 2) * Math.sin(p.z * 15))}]); })();
    // staghorn: antlers
    F.stag = merge(Array.from({length: 9}, (_, i) => { const a = i / 9 * TAU + rr(-0.2, 0.2), lean = rr(0.3, 0.8), len = rr(0.6, 1.1), x = Math.sin(lean) * Math.cos(a) * len, z = Math.sin(lean) * Math.sin(a) * len;
      return [{g: tubeAlong([V(0, 0, 0), V(x * 0.5, len * 0.45, z * 0.5), V(x, Math.cos(lean) * len, z)], 0.06, 0.025, {n: 5, rings: 5}), col: (p) => C.setHSL(0.03 + p.y * 0.04, 0.5, 0.5 + p.y * 0.25)},
        {g: tubeAlong([V(x * 0.5, len * 0.45, z * 0.5), V(x * 0.7 + rr(-0.2, 0.2), len * 0.8, z * 0.7 + rr(-0.2, 0.2))], 0.04, 0.02, {n: 5, rings: 4}), col: (p) => C.setHSL(0.03 + p.y * 0.04, 0.5, 0.55 + p.y * 0.2)}]; }));
    // a sea fan: a flat net on one stalk
    F.fan = (() => { const g = new T.CircleGeometry(1, 22, 0, Math.PI); g.translate(0, 0.08, 0); const p = g.attributes.position; for(let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 3) * 0.06);
      return merge([{g, col: (pp) => C.setHSL(0.92, 0.6, 0.42 + 0.15 * Math.sin(pp.x * 40) * Math.sin(pp.y * 40))}, {g: new T.CylinderGeometry(0.03, 0.05, 0.2, 5), m: mtx(0, 0.1, 0), col: 0x7a2a3a}]); })();
    // an anemone: a cushion of swaying fingers
    F.anemone = merge([{g: new T.CylinderGeometry(0.5, 0.55, 0.25, 12), m: mtx(0, 0.12, 0), col: 0xc84a6a}, ...Array.from({length: 46}, (_, i) => { const a = i * 2.4, r = Math.sqrt(i / 46) * 0.48;
      return {g: tubeAlong([V(Math.cos(a) * r, 0.24, Math.sin(a) * r), V(Math.cos(a) * r * 1.4, 0.55, Math.sin(a) * r * 1.4), V(Math.cos(a) * r * 1.7, 0.75, Math.sin(a) * r * 1.7)], 0.035, 0.022, {n: 4, rings: 4}), col: (p) => C.setHSL(0.13, 0.6, 0.55 + p.y * 0.3), glow: (p) => p.y > 0.7 ? 0.6 : 0}; })]);
    // a barrel sponge and a tube sponge
    F.sponge = merge([{g: new T.CylinderGeometry(0.55, 0.38, 1, 12, 1, true), m: mtx(0, 0.5, 0), col: (p) => C.setHSL(0.06, 0.15, 0.78 + 0.1 * Math.sin(p.y * 30))}, {g: new T.CircleGeometry(0.5, 12), m: mtx(0, 0.97, 0, -Math.PI / 2), col: 0x3a2418}]);
    F.tubeSponge = merge(Array.from({length: 4}, (_, i) => ({g: new T.CylinderGeometry(0.12, 0.1, rr(0.7, 1.3), 8, 1, true), m: mtx(Math.cos(i * 1.6) * 0.15, 0.5, Math.sin(i * 1.6) * 0.15, rr(-0.2, 0.2), 0, rr(-0.2, 0.2)), col: (p) => C.setHSL(0.78, 0.15, 0.8)})));
    // a giant clam: two wavy shells and a blue-lipped mantle
    F.clam = merge([{g: SPH, m: mtx(0, 0.2, 0, 0, 0, 0, 0.6, 0.25, 0.35), col: 0xc8c0a8}, {g: SPH, m: mtx(0, 0.38, 0, 0, 0, 0, 0.55, 0.08, 0.22), col: (p) => C.setHSL(0.55 + 0.05 * Math.sin(p.x * 20), 0.9, 0.45 + 0.15 * hsh(Math.floor(p.x * 30), 0, Math.floor(p.z * 30))), glow: 0.25}]);
    // a rock
    F.rock = (() => { const g = new T.IcosahedronGeometry(1, 1); const p = g.attributes.position; for(let i = 0; i < p.count; i++){ const k = 0.8 + 0.35 * hsh(Math.round(p.getX(i) * 5), Math.round(p.getY(i) * 5), Math.round(p.getZ(i) * 5)); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k); } g.computeVertexNormals(); return merge([{g: g.index ? g : indexed(g), col: 0xffffff}]); })();
    // giant kelp: a stipe to the surface with blades all the way up (height 1; scaled to the depth)
    F.kelp = merge([{g: new T.CylinderGeometry(0.004, 0.008, 1, 4, 12, true), m: mtx(0, 0.5, 0), col: 0x6a5a20}, ...Array.from({length: 26}, (_, i) => { const y = 0.04 + i / 26 * 0.94, a = i * 2.3, l = 0.05 + 0.03 * Math.sin(i);
      return {g: fin([[0, 0], [l * 0.5, 0.012], [l, 0], [l * 0.5, -0.012]]), m: mtx(0, y, 0, rr(-0.3, 0.3), a, -0.5 + rr(-0.2, 0.2)), col: (p) => C.setHSL(0.13 + p.y * 0.03, 0.75, 0.28 + p.y * 0.12)}; }),
      {g: SPH_LO, m: mtx(0, 1.0, 0, 0, 0, 0, 0.03, 0.01, 0.03), col: 0x8a7a30}]);
    // a Christmas tree worm: two coloured spirals on a coral head
    F.xmas = merge([{g: CONE, m: mtx(-0.06, 0.12, 0, 0, 0, 0, 0.06, 0.22, 0.06), col: 0xff3060}, {g: CONE, m: mtx(0.06, 0.12, 0, 0, 0, 0, 0.06, 0.22, 0.06), col: 0xff3060}]);
    // a garden eel: a thin body standing out of the sand, head bent into the current
    F.eel = merge([{g: tubeAlong([V(0, -0.1, 0), V(0, 0.4, 0), V(0.05, 0.75, 0.02), V(0.15, 0.88, 0.05)], 0.025, 0.02, {n: 5, rings: 10}), col: (p) => hsh(0, Math.floor(p.y * 30), 0) > 0.5 ? C.set(0xf0ead0) : C.set(0x2a2620)}, {g: SPH_LO, m: mtx(0.16, 0.89, 0.05, 0, 0, 0, 0.03), col: 0xf0ead0}]);
    // a giant tube worm: a white stalk with a red plume; pulls in when you pass
    F.tube = merge([{g: new T.CylinderGeometry(0.06, 0.07, 1.6, 6, 1, true), m: mtx(0, 0.8, 0), col: 0xf0ece0}, {g: SPH, m: mtx(0, 1.68, 0, 0, 0, 0, 0.11, 0.18, 0.11), col: 0xe0202c, glow: 0.35}]);
    // a vent chimney: a lumpy black stack
    F.chimney = (() => { const parts = []; let y = 0; for(let i = 0; i < 6; i++){ const r = 1 - i * 0.12, h = 1; parts.push({g: new T.CylinderGeometry(r * 0.8, r, h, 8, 1), m: mtx(rr(-0.08, 0.08), y + h / 2, rr(-0.08, 0.08)), col: (p) => C.setHSL(0.06, 0.25, 0.08 + 0.06 * hsh(Math.floor(p.x * 9), Math.floor(p.y * 9), Math.floor(p.z * 9)))}); y += h; }
      parts.push({g: new T.CylinderGeometry(0.3, 0.32, 0.2, 8), m: mtx(0, y, 0), col: 0x1a1008, glow: 1}); return merge(parts); })();
    // a sea pen and a glass sponge for the deep plain
    F.glass = merge([{g: new T.CylinderGeometry(0.3, 0.12, 1, 10, 1, true), m: mtx(0, 0.5, 0), col: 0xd8e8f0, glow: 0.15}]);
    // seagrass
    F.grass = merge(Array.from({length: 12}, (_, i) => ({g: fin([[0, 0], [0.015, 0.5], [0, 1], [-0.015, 0.5]]), m: mtx(Math.cos(i * 2.4) * 0.3, 0, Math.sin(i * 2.4) * 0.3, rr(-0.15, 0.15), i, rr(-0.15, 0.15), 1, rr(0.6, 1.1), 1), col: (p) => C.setHSL(0.24, 0.6, 0.25 + p.y * 0.2)})));
    // golden kelp of the understory: a short stalk and a spray of broad ruffled blades (height 1)
    F.frond = merge([{g: new T.CylinderGeometry(0.02, 0.035, 0.45, 5, 1, true), m: mtx(0, 0.22, 0), col: 0x5a4418}, ...Array.from({length: 7}, (_, i) => ({g: fin([[0, 0], [0.16, 0.2], [0.11, 0.42], [0.15, 0.62], [0, 0.8], [-0.13, 0.6], [-0.09, 0.4], [-0.15, 0.18]]),
      m: mtx(Math.cos(i * 2.4) * 0.03, 0.38, Math.sin(i * 2.4) * 0.03, rr(0.35, 0.8), i * 2.4, rr(-0.2, 0.2), 1, rr(0.7, 1.1), 1, 'YXZ'), col: (p) => C.setHSL(0.115 + p.y * 0.02, 0.85, 0.36 + p.y * 0.2)}))]);
    // a bone-eating worm patch: red tufts
    F.boneWorm = merge(Array.from({length: 7}, (_, i) => ({g: SPH_LO, m: mtx(Math.cos(i * 2.4) * 0.12, 0.05, Math.sin(i * 2.4) * 0.12, 0, 0, 0, 0.05, 0.09, 0.05), col: 0xff3a3a, glow: 0.3})));
  }
  const FM = {
    coral: fieldMat({sway: 0, rough: 0.7}), soft: fieldMat({sway: 0.12, spd: 1.2, rough: 0.7}), anemone: fieldMat({sway: 0.18, spd: 1.8, glow: 0.4, glowC: 0x9fffd0}),
    kelp: fieldMat({sway: 0.07, sh: 1, spd: 0.45, rough: 0.6}), grass: fieldMat({sway: 0.25, spd: 1.4}),
    xmas: fieldMat({sway: 0, ret: [2.5, 9, 0.05], rough: 0.5}), eel: fieldMat({sway: 0.05, spd: 2, ret: [5, 16, 0.08]}), tube: fieldMat({sway: 0.08, sh: 1.7, spd: 1.5, ret: [4, 14, 0.25], glow: 0.6, glowC: 0xff3040}),
    rock: fieldMat({sway: 0, rough: 0.95, flat: true}), chimney: fieldMat({sway: 0, rough: 0.9, glow: 1.6, glowC: 0xff7020, flat: true}), glass: fieldMat({sway: 0, glow: 0.5, glowC: 0x9fc8ff, rough: 0.3}),
    boneWorm: fieldMat({sway: 0.02, glow: 0.5, glowC: 0xff4040})};

  return {B, F, FM, merge, fishGeo, prof, animalMat, fieldMat, jelly, jellyMat, combJelly, shoal, tubeAlong, body, fin, mtx, mesh, SPH, SPH_LO, CONE, hsh,
    make(k){ const b = B[k]; return mesh(b.geo, b.mat, b.len); },
    // a herd of one kind drawn as one object (they share their swimming); place them with setMatrixAt
    herd(k, n){ const b = B[k], m = new T.InstancedMesh(b.geo, b.mat, n); m.frustumCulled = false; m.userData.len = b.len; return m; }};
}
