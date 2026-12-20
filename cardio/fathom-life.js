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
  cuttle: ['Giant cuttlefish', 'Watch the skin ripple. A cuttlefish can change both its colour and its texture.'],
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

export function makeLife(T, U){
  const TAU = Math.PI * 2, V = (x, y, z) => new T.Vector3(x, y, z), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, rr = (a, b) => a + rnd() * (b - a);
  const C = new T.Color(), C2 = new T.Color(), C3 = new T.Color(), M = new T.Matrix4(), NM = new T.Matrix3(), Q = new T.Quaternion(), E = new T.Euler(), P = V(0, 0, 0), N = V(0, 0, 0), S = V(1, 1, 1);
  const mtx = (x, y, z, rx, ry, rz, sx, sy, sz, ord) => new T.Matrix4().compose(V(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx || 0, ry || 0, rz || 0, ord || 'XYZ')), V(sx ?? 1, sy ?? sx ?? 1, sz ?? sx ?? 1));
  // a fin made flat in x-y, laid level (x out to the side, its -y toward the tail), mirrored to the left for sd = -1 and drooped down by droop
  const side = (sd, x, y, z, droop = 0, yaw = 0) => mtx(sd * x, y, z, -Math.PI / 2, sd * yaw, -sd * droop, sd, 1, 1, 'ZYX');

  /* ---------- shapes ---------- */
  // a body round the z axis: r(u) its radius, w(u) and h(u) stretch it sideways and up, dy(u) lifts it; u runs 0 at the nose to 1 at the tail
  // more for the detailed animals: hb(u) a different stretch for the underside, e(u) squares the section off (below 1) or pinches it (above 1),
  // mod(p, u, a, sin a, cos a) moves a point after all that, us(t) packs the rings toward one end, cap closes both ends
  function bodyPt(o, u, a, out, lift = 0){
    const r = Math.max(0.0005, o.r(u)) + lift, ca = Math.cos(a), sa = Math.sin(a), e = o.e ? o.e(u) : 1, kx = e === 1 ? ca : Math.sign(ca) * Math.pow(Math.abs(ca), e), ky = e === 1 ? sa : Math.sign(sa) * Math.pow(Math.abs(sa), e);
    out[0] = kx * r * (o.w ? o.w(u) : 1); out[1] = ky * r * (sa < 0 && o.hb ? o.hb(u) : o.h ? o.h(u) : 1) + (o.dy ? o.dy(u) : 0); out[2] = u - 0.5; if(o.mod) o.mod(out, u, a, sa, ca); return out;
  }
  function body(o){
    const n = o.n || 14, rings = o.rings || 26, pos = [], idx = [], p = [0, 0, 0];
    for(let i = 0; i < rings; i++){ const t = i / (rings - 1), u = o.us ? o.us(t) : t; for(let j = 0; j < n; j++){ bodyPt(o, u, j / n * TAU, p); pos.push(p[0], p[1], p[2]); } }
    for(let i = 0; i < rings - 1; i++) for(let j = 0; j < n; j++){ const a = i * n + j, b = i * n + (j + 1) % n, c = a + n, d = b + n; idx.push(a, b, c, b, d, c); }   // faces point outward, so a colour that asks "is this the back or the belly" gets the right answer
    if(o.cap) for(const end of [0, 1]){ const i0 = end ? (rings - 1) * n : 0, c = pos.length / 3; let x = 0, y = 0; for(let j = 0; j < n; j++){ x += pos[(i0 + j) * 3]; y += pos[(i0 + j) * 3 + 1]; }
      const rr0 = Math.hypot(pos[i0 * 3] - x / n, pos[i0 * 3 + 1] - y / n); pos.push(x / n, y / n, pos[i0 * 3 + 2] + (end ? 0.5 : -0.5) * rr0);
      for(let j = 0; j < n; j++){ const a = i0 + j, b = i0 + (j + 1) % n; if(end) idx.push(c, a, b); else idx.push(c, b, a); } }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
  }
  const onBody = (o, u, a, lift) => { const p = bodyPt(o, u, a, [0, 0, 0], lift); return V(p[0], p[1], p[2]); };
  // the angle round a body at which its right side is at height y
  const aAtY = (o, u, y) => { const dy = o.dy ? o.dy(u) : 0; return Math.asin(clamp((y - dy) / (Math.max(0.0005, o.r(u)) * (y < dy && o.hb ? o.hb(u) : o.h ? o.h(u) : 1)), -1, 1)); };
  // a flat fin from 2D points (x, y), made in the x-y plane; turn it into place with a matrix
  function fin(pts){ const sh = new T.Shape(); pts.forEach((p, i) => i ? sh.lineTo(p[0], p[1]) : sh.moveTo(p[0], p[1])); const g = new T.ShapeGeometry(sh); return g; }
  // a solid fin, made in the x-y plane like fin(): le and te are its front and back outlines as [x, y] keys from the root to the tip, and a smooth curve runs through them.
  // It is thickest behind its rounded front edge and thins to the back edge and to the tip. th: thickness at the root, tip: the share of that left at the tip,
  // curl: bends the tip out of its plane, cap: closes a tip whose two outlines do not meet
  function fin3(le, te, o = {}){
    const ns = o.n || 12, nc = o.nc || 10, th = o.th ?? 0.02, tip = o.tip ?? 0.1, pos = [], idx = [];
    const cl = new T.SplineCurve(le.map(p => new T.Vector2(p[0], p[1]))), ct = new T.SplineCurve(te.map(p => new T.Vector2(p[0], p[1])));
    for(let i = 0; i < ns; i++){ const s = i / (ns - 1), a = cl.getPoint(s), b = ct.getPoint(s), tk = th * (tip + (1 - tip) * Math.pow(1 - s, 0.7)), cz = (o.curl || 0) * s * s;
      for(let j = 0; j < nc; j++){ const ang = j / nc * TAU, c = 0.5 + 0.5 * Math.cos(ang); pos.push(b.x + (a.x - b.x) * c, b.y + (a.y - b.y) * c, cz + Math.sin(ang) * tk * (0.4 + 0.6 * c)); } }
    const a0 = cl.getPoint(0.3), b0 = ct.getPoint(0.3), m0 = cl.getPoint(0).add(ct.getPoint(0)), m1 = cl.getPoint(1).add(ct.getPoint(1)), out = (m1.x - m0.x) * (a0.y - b0.y) - (m1.y - m0.y) * (a0.x - b0.x) > 0;
    const tri = (a, b, c) => out ? idx.push(a, b, c) : idx.push(a, c, b);
    for(let i = 0; i < ns - 1; i++) for(let j = 0; j < nc; j++){ const a = i * nc + j, b = i * nc + (j + 1) % nc, c = a + nc, d = b + nc; tri(a, b, c); tri(b, d, c); }
    if(o.cap){ const i0 = (ns - 1) * nc, c = pos.length / 3, a = cl.getPoint(1), b = ct.getPoint(1), sp = m1.sub(m0).normalize().multiplyScalar(th * tip * 0.6); pos.push((a.x + b.x) / 2 + sp.x, (a.y + b.y) / 2 + sp.y, o.curl || 0); for(let j = 0; j < nc; j++) tri(i0 + j, i0 + (j + 1) % nc, c); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
  }
  // a tapered tube along points; arm: its number, so the chip can curl it (t runs 0 at the root to 1 at the tip)
  function tubeAlong(pts, r0, r1, o = {}){
    const curve = new T.CatmullRomCurve3(pts), rings = o.rings || 14, n = o.n || 6, pos = [], idx = [], bend = [];
    const fr = curve.computeFrenetFrames(rings - 1, false);
    for(let i = 0; i < rings; i++){ const u = i / (rings - 1), c = curve.getPointAt(u), r = r0 + (r1 - r0) * Math.pow(u, o.pw || 1), nn = fr.normals[i], bb = fr.binormals[i];
      for(let j = 0; j < n; j++){ const a = j / n * TAU, ca = Math.cos(a) * r, sa = Math.sin(a) * r; pos.push(c.x + nn.x * ca + bb.x * sa, c.y + nn.y * ca + bb.y * sa, c.z + nn.z * ca + bb.z * sa); bend.push(o.arm != null ? Math.max(0.001, u) : 0, o.arm != null ? o.arm : 0); } }
    for(let i = 0; i < rings - 1; i++) for(let j = 0; j < n; j++){ const a = i * n + j, b = i * n + (j + 1) % n, c = a + n, d = b + n; idx.push(a, b, c, b, d, c); }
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
      const m = p.m || M.identity(), flip = m.determinant() < 0; NM.getNormalMatrix(m); const gp = p.g.attributes.position, gn = p.g.attributes.normal, gb = p.g.attributes.aBend, gi = p.g.index, fc = typeof p.col === 'function', fg = typeof p.glow === 'function';
      if(!fc) C.set(p.col ?? 0xffffff);
      for(let i = 0; i < gp.count; i++){
        P.fromBufferAttribute(gp, i).applyMatrix4(m); if(gn) N.fromBufferAttribute(gn, i).applyMatrix3(NM).normalize(); else N.set(0, 1, 0);
        if(fc) C.copy(p.col(P, N));
        const k = (vo + i) * 3; pos[k] = P.x; pos[k + 1] = P.y; pos[k + 2] = P.z; nor[k] = N.x; nor[k + 1] = N.y; nor[k + 2] = N.z; col[k] = C.r; col[k + 1] = C.g; col[k + 2] = C.b;
        if(gb){ bend[(vo + i) * 2] = gb.getX(i); bend[(vo + i) * 2 + 1] = gb.getY(i); } else if(p.bend){ const b = p.bend(P, i); bend[(vo + i) * 2] = b[0]; bend[(vo + i) * 2 + 1] = b[1]; }
        glow[vo + i] = fg ? p.glow(P) : (p.glow || 0);
      }
      for(let i = 0; i < gi.count; i += 3){ idx[io + i] = gi.getX(i) + vo; idx[io + i + 1] = gi.getX(i + (flip ? 2 : 1)) + vo; idx[io + i + 2] = gi.getX(i + (flip ? 1 : 2)) + vo; }   // a mirrored part (a left fin) would otherwise face inward and be lit from the wrong side
      vo += gp.count; io += gi.count;
    }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('normal', new T.BufferAttribute(nor, 3)); g.setAttribute('color', new T.BufferAttribute(col, 3));
    g.setAttribute('aBend', new T.BufferAttribute(bend, 2)); g.setAttribute('aGlow', new T.BufferAttribute(glow, 1)); g.setIndex(new T.BufferAttribute(idx, 1)); g.computeBoundingSphere(); return g;
  }
  function indexed(g){ const n = g.attributes.position.count, a = []; for(let i = 0; i < n; i++) a.push(i); g.setIndex(a); return g; }

  /* ---------- the animal material: swims, flaps, curls, glows and changes colour on the chip ---------- */
  // swim: [amplitude, waves along the body, speed, axis (0 side to side like a fish, 1 up and down like a whale)]
  // flap: [amplitude, speed, where the wing starts (|x|)], arms: [amplitude, speed, curl], skin: [strength, speed, bands per unit, glow]
  // cuttle: the cuttlefish's skin. Each animal then has a mood, per animal in a herd (herd() below) or uMoodA/uMoodB for one on its own:
  //   A = [pattern it is leaving, pattern it is taking on, how far along, passing bands], B = [skin spikes, arm flare, tentacle strike, flattened]
  //   patterns: 0 sand, 1 mottle, 2 bold blocks, 3 the male's display, 4 startled (paper white, two false eyes)
  function animalMat(o = {}){
    const u = {uT: U.uT, uPh: {value: o.ph || 0}, uSwim: {value: new T.Vector4(...(o.swim || [0, 1, 0, 0]))}, uFlap: {value: new T.Vector4(...(o.flap || [0, 0, 0, 0]))},
      uArm: {value: new T.Vector4(...(o.arms || [0, 0, 0, 0]))}, uGlow: {value: o.glow ?? 0}, uGlowC: {value: new T.Color(o.glowC ?? 0x66ffee)},
      uSkin: {value: new T.Vector4(...(o.skin || [0, 0, 0, 0]))}, uSkinC: {value: new T.Color(o.skinC ?? 0xffffff)}, uPulse: {value: 0}, uOpen: {value: 0}};
    if(o.cuttle){ u.uMoodA = {value: new T.Vector4(1, 3, 1, 0.7)}; u.uMoodB = {value: new T.Vector4(0, 0.3, 0, 0)}; }
    const m = new T.MeshStandardMaterial({vertexColors: true, roughness: o.rough ?? 0.55, metalness: o.metal ?? 0.05, side: T.DoubleSide, transparent: !!o.opacity, opacity: o.opacity ?? 1, depthWrite: !o.opacity});
    m.userData.u = u; if(o.cuttle) m.defines = Object.assign(m.defines || {}, {CUTTLE: 1}); if(o.irid) m.defines = Object.assign(m.defines || {}, {IRID: 1});
    m.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, u);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
        attribute vec2 aBend; attribute float aGlow; uniform float uT, uPh, uOpen; uniform vec4 uSwim, uFlap, uArm; varying float vGlow; varying vec3 vL;
        #ifdef CUTTLE
          #ifdef USE_INSTANCING
            attribute vec4 aMoodA; attribute vec4 aMoodB;
          #else
            uniform vec4 uMoodA; uniform vec4 uMoodB;
          #endif
          varying vec4 vMoodA; varying float vPh;
        #endif`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>
        vL = transformed; vGlow = aGlow;
        float iph = uPh;
        #ifdef USE_INSTANCING
          iph += instanceMatrix[3].x * 0.37 + instanceMatrix[3].z * 0.23;
        #endif
        #ifdef CUTTLE
          #ifdef USE_INSTANCING
            vec4 mA = aMoodA, mB = aMoodB;
          #else
            vec4 mA = uMoodA, mB = uMoodB;
          #endif
          vMoodA = mA; vPh = iph;
        #endif
        float kk = transformed.z + 0.5;
        float wv = sin(kk * uSwim.y * 6.2832 - uT * uSwim.z + iph) * uSwim.x * smoothstep(0.08, 1.0, kk) * (0.25 + kk);
        if(uSwim.w < 0.5) transformed.x += wv; else transformed.y += wv;
        float ax = abs(transformed.x) - uFlap.z;
        if(uFlap.x > 0.0 && ax > 0.0) transformed.y += sin(uT * uFlap.y + iph - ax * 1.2) * uFlap.x * ax;
        if(aBend.x > 0.0){
          float a = aBend.y, t = aBend.x;
          float curl = uArm.z;
          #ifdef CUTTLE
            curl += mB.y * 0.16;   // arms flared: spread wide
            if(a >= 40.0){ transformed.y -= (1.0 - mB.x) * t; }   // a spike of skin, pulled flat unless raised
            else if(a >= 30.0){ transformed.z -= mB.z * t * 0.75; transformed.x *= 1.0 - 0.6 * mB.z * t; }   // a feeding tentacle, shot forward
            else
          #endif
          if(a >= 60.0){ transformed.y += (0.5 + 0.5 * sin(uT * uArm.y + iph + (a - 60.0) * 0.6283 - t * 2.0)) * uArm.x * t * t; }   // a sea star's arm, lifting and curling in its own time
          else if(a >= 50.0){ float ph = uT * uArm.y + iph, pu = (0.75 * sin(ph - t * 1.6) + 0.25 * sin(2.0 * ph - t * 3.2)) * uArm.x * t * t; transformed.xy += normalize(transformed.xy + vec2(0.0001)) * pu; transformed.z += abs(pu) * 0.3; }   // a webbed octopus's umbrella, pulsing
          else if(a >= 20.0){ transformed.y += sin(transformed.z * 46.0 - uT * 9.0 + iph) * 0.014 * t; }   // a cuttlefish's fin, rippling
          else if(a >= 10.0){ transformed.y -= uOpen * t * 0.5; }   // a jaw: opens downward
          else { float c = sin(uT * uArm.y + iph + a * 1.9 - t * 4.0) * uArm.x * t * t + curl * t * t; transformed.x += c * cos(a * 0.7854); transformed.y += c * sin(a * 0.7854); }
        }
        #ifdef CUTTLE
          transformed.y *= 1.0 - 0.3 * mB.w; transformed.x *= 1.0 + 0.12 * mB.w;   // startled, it flattens itself to look bigger
        #endif`);
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
        uniform float uT, uGlow, uPulse; uniform vec3 uGlowC, uSkinC; uniform vec4 uSkin; varying float vGlow; varying vec3 vL;
        #ifdef CUTTLE
          varying vec4 vMoodA; varying float vPh;
          float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
          float vnz(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), f.x), mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), f.x), f.y); }
          float fbm2(vec2 p){ return vnz(p) * 0.55 + vnz(p * 2.3 + 7.1) * 0.3 + vnz(p * 5.1 + 3.3) * 0.15; }
          vec3 cuttleRaw(float id, vec3 L){ vec2 q = L.xz; float m = fbm2(q * 22.0), m2 = fbm2(q * 60.0 + 11.0);
            if(id < 0.5) return mix(vec3(0.84, 0.77, 0.61), vec3(0.67, 0.59, 0.45), m2 * 0.7);   // sand: plain, finely speckled
            if(id < 1.5) return mix(vec3(0.76, 0.66, 0.5), vec3(0.3, 0.2, 0.14), smoothstep(0.42, 0.6, m)) * (0.85 + 0.3 * m2);   // mottle: small light and dark blotches
            if(id < 2.5){ vec2 w = q + (vec2(vnz(q * 34.0), vnz(q * 34.0 + 5.0)) - 0.5) * 0.035;   // bold blocks that break up its outline: a white square on the back, a white bar across the head, a white tail end
              float sq = (1.0 - smoothstep(0.055, 0.085, abs(w.x))) * (1.0 - smoothstep(0.07, 0.1, abs(w.y - 0.1))), bar = 1.0 - smoothstep(0.024, 0.044, abs(w.y + 0.24)), tip = smoothstep(0.39, 0.44, w.y);
              return mix(mix(vec3(0.22, 0.14, 0.1), vec3(0.46, 0.33, 0.22), m), vec3(0.94, 0.91, 0.84), max(max(sq, bar), tip)); }
            if(id < 3.5){ float w = sin(L.z * 120.0 + sin(L.x * 30.0) * 2.4 + m * 5.0);   // the male's display: deep red-purple crossed by pale wavy lines
              return mix(mix(vec3(0.38, 0.1, 0.26), vec3(0.6, 0.22, 0.18), m), vec3(0.93, 0.9, 0.98), smoothstep(0.6, 0.92, w) * 0.9); }
            float spots = 1.0 - smoothstep(0.024, 0.034, length(vec2(abs(L.x) - 0.075, L.z - 0.3)));
            return mix(vec3(0.97, 0.96, 0.93), vec3(0.1), spots); }   // startled: paper white, two black false eyes at the back
          vec3 cuttlePat(float id, vec3 L){ return pow(cuttleRaw(id, L), vec3(2.2)); }
        #endif`)
        .replace('#include <color_fragment>', `#include <color_fragment>
        ${o.whaleShark ? `        // Wrap the pattern around the flank before deformation. Filter thin bars at distance.
        float axial=vL.z+.5;
        float angle=atan(abs(vL.x)+.0001,vL.y*1.35);
        vec2 tile=vec2(axial*32.+sin(angle*3.)*.13,angle*3.65);
        tile.x+=min(axial-.18,0.)*18.;
        vec2 cell=floor(tile), local=fract(tile)-.5;
        vec2 jitter=fract(sin(vec2(dot(cell,vec2(17.7,89.4)),dot(cell,vec2(75.8,29.2))))*4375.);
        float aa=min(.4,max(fwidth(tile.x),fwidth(tile.y))*.48);
        float radius=.12+.079*jitter.y;
        float spot=1.-smoothstep(radius-aa,radius+aa+.018,length(local+(jitter-.5)*.43));
        float stripe=(1.-smoothstep(.017,.052+aa,.5-abs(local.x)))*smoothstep(.15,.32,axial)*.43;
        float mask=smoothstep(.035,.1,vColor.b)*(1.-smoothstep(.35,.64,vColor.b))*(1.-smoothstep(1.49,1.89,angle));
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.88,.93,.86),mask*max(spot,stripe)*.91);` : ''}
        float skinM = 0.0;
        #ifdef CUTTLE
        if(vGlow > 0.01){
          vec3 pc = mix(cuttlePat(vMoodA.x, vL), cuttlePat(vMoodA.y, vL), vMoodA.z);
          pc *= 1.0 - 0.62 * smoothstep(0.35, 0.9, sin(vL.z * 13.0 - abs(vL.x) * 9.0 + uT * 4.5 + vPh)) * vMoodA.w;   // passing clouds: dark bands rolling forward over the body
          skinM = smoothstep(0.25, 0.95, sin(vL.z * uSkin.z * 6.2832 + vL.x * 3.0 - uT * uSkin.y - uPulse)) * uSkin.x * vMoodA.w * 0.5; pc = mix(pc, uSkinC, skinM);   // and bright ones that answer the rider
          float fr = pow(1.0 - abs(dot(normalize(vNormal), normalize(vViewPosition))), 2.5); pc += vec3(0.08, 0.42, 0.55) * fr * (vGlow > 0.9 ? 0.22 : 0.6);   // the shimmer of the mirror cells under the pigment
          float startled = (vMoodA.x > 3.5 ? 1.0 - vMoodA.z : 0.0) + (vMoodA.y > 3.5 ? vMoodA.z : 0.0);
          diffuseColor.rgb = vGlow > 0.9 ? mix(pc, vec3(0.93, 0.88, 0.82), vColor.r) : vGlow > 0.4 ? mix(vColor.rgb, pc, vGlow) : mix(vColor.rgb, vec3(0.02), startled);   // skin; the fin; the fin's edge, a dark outline when startled
        }
        #else
        float gW = vGlow; vec3 irE = vec3(0.0);
        #ifdef IRID
        if(vGlow > 0.2 && vGlow < 0.6){ gW = 0.0; float fr = pow(1.0 - abs(dot(normalize(vNormal), normalize(vViewPosition))), 2.0);
          vec3 ir = 0.5 + 0.5 * cos(6.2832 * (vec3(0.0, 0.33, 0.67) + fr * 1.2 + vL.x * 4.0 + vL.z * 3.0 - uT * 0.12)); float sw = 0.5 + 0.5 * sin(vL.z * 16.0 + vL.x * 9.0 - uT * 1.1);
          diffuseColor.rgb = mix(diffuseColor.rgb, ir * 0.85, 0.08 + 0.35 * fr); irE = (diffuseColor.rgb * 0.25 + ir * 0.12) * (0.3 + 1.2 * fr + 0.8 * sw * sw * sw); }
        #endif
        if(uSkin.x > 0.0){ float b = sin(vL.z * uSkin.z * 6.2832 + vL.x * 3.0 - uT * uSkin.y - uPulse); skinM = smoothstep(0.25, 0.95, b) * uSkin.x * (1.0 - step(0.05, vGlow)); diffuseColor.rgb = mix(diffuseColor.rgb, uSkinC, skinM); }
        #endif`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        #ifdef CUTTLE
          totalEmissiveRadiance += uGlowC * vGlow * uGlow + uSkinC * skinM * uSkin.w;
        #else
          totalEmissiveRadiance += uGlowC * gW * uGlow + uSkinC * skinM * uSkin.w + irE;
        #endif`);
    };
    m.customProgramCacheKey = () => 'fathom-animal' + (o.whaleShark ? 'w' : '') + (o.opacity ? 't' : '') + (o.cuttle ? 'c' : '') + (o.irid ? 'i' : '');
    return m;
  }
  const mesh = (geo, mat, len) => { const me = new T.Mesh(geo, mat); me.scale.setScalar(len); me.frustumCulled = false; return me; };
  // colour helpers: back to belly, with a stripe or spots
  const counter = (back, belly, edge = 0) => (p, n) => C2.set(belly).lerp(C.set(back), smooth(-0.35 + edge, 0.25 + edge, n.y + p.y * 2.5));
  const hsh = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
  // soft blotches (0..1), and the same with finer blotches laid over the coarse ones
  const vn = (x, y, z) => { const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z); let fx = x - xi, fy = y - yi, fz = z - zi; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy); fz = fz * fz * (3 - 2 * fz);
    const h = (a, b, c) => hsh(xi + a, yi + b, zi + c), l = (a, b, t) => a + (b - a) * t;
    return l(l(l(h(0, 0, 0), h(1, 0, 0), fx), l(h(0, 1, 0), h(1, 1, 0), fx), fy), l(l(h(0, 0, 1), h(1, 0, 1), fx), l(h(0, 1, 1), h(1, 1, 1), fx), fy), fz); };
  const fbm = (x, y, z) => vn(x, y, z) * 0.55 + vn(x * 2.3 + 9.1, y * 2.3 + 4.7, z * 2.3 + 1.3) * 0.3 + vn(x * 5.1 + 3.3, y * 5.1 + 8.2, z * 5.1 + 6.6) * 0.15;
  // scales: 0 on the line between two scales, rising toward 1 in the middle of one
  const cells = (x, y, z) => { const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z); let f1 = 9, f2 = 9;
    for(let a = -1; a < 2; a++) for(let b = -1; b < 2; b++) for(let c = -1; c < 2; c++){ const X = xi + a, Y = yi + b, Z = zi + c, dx = X + hsh(X, Y, Z) - x, dy = Y + hsh(Y, Z, X + 7) - y, dz = Z + hsh(Z, X, Y + 13) - z, d = dx * dx + dy * dy + dz * dz;
      if(d < f1){ f2 = f1; f1 = d; } else if(d < f2) f2 = d; }
    return Math.sqrt(f2) - Math.sqrt(f1); };
  // an outline through keys [u, r] with no flat spots at the keys (prof, below, levels off at each key, which shows as lumps on a big animal)
  const curve = keys => { const n = keys.length, m = keys.map((k, i) => { const a = keys[Math.max(0, i - 1)], b = keys[Math.min(n - 1, i + 1)]; return (b[1] - a[1]) / (b[0] - a[0]); });
    return u => { if(u <= keys[0][0]) return keys[0][1]; for(let i = 0; i < n - 1; i++){ const a = keys[i], b = keys[i + 1]; if(u <= b[0]){ const h = b[0] - a[0], t = (u - a[0]) / h, t2 = t * t, t3 = t2 * t;
      return (2 * t3 - 3 * t2 + 1) * a[1] + (t3 - 2 * t2 + t) * h * m[i] + (-2 * t3 + 3 * t2) * b[1] + (t3 - t2) * h * m[i + 1]; } } return keys[n - 1][1]; }; };
  // an eye at (x, y, z), r across: a dark lid, a ring of iris, a pupil and a glint, looking out along d
  const eyeParts = (x, y, z, r, o = {}) => { const d = V(o.d ? o.d[0] : Math.sign(x) || 1, o.d ? o.d[1] : 0.1, o.d ? o.d[2] : -0.15).normalize(), at = (k, s, c, up = 0) => ({g: s > 0.9 && !o.lo ? SPH : SPH_LO, m: mtx(x + d.x * r * k, y + d.y * r * k + up * r, z + d.z * r * k - up * r, 0, 0, 0, r * s), col: c});
    const e = [at(0, 1.25, o.lid ?? 0x0e1012), at(0.5, 0.95, o.iris ?? 0x4a3420), at(1, 0.55, 0x050506)]; if(!o.lo) e.push(at(1.42, 0.17, 0xffffff, 0.32)); return e; };
  // a thin dark line laid on a body's skin through [u, angle] points: a mouth, a gill slit, a groove
  const lineOn = (o, pts, r, col, lift = 0.0006, m, lo) => ({g: tubeAlong(pts.map(([u, a]) => { const v = onBody(o, u, a, lift); return m ? v.applyMatrix4(m) : v; }), r, r * 0.6, lo ? {rings: 6, n: 3} : {rings: Math.max(6, pts.length * 3), n: 4}), col});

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
  /* A sea turtle. The shell is a dome with the real pattern of plates: five down the middle, four down each side and a rim of small ones, with dark seams between them
     and pale streaks fanning out across each plate. The skin is dark scales with pale lines between them.
     t: {shell: [hue, saturation, lightness], ray: the streaks, skin: the scales, seam: the lines between scales, under: the underside, head: its size, rear: how pointed the back of the shell is} */
  function turtleGeo(t){
    const cz = -0.02, Rx = 0.385, Rf = 0.44, Rr = 0.54, H = 0.15, IN = 0.83, hs = t.head || 1;
    const rim = th => { const c = Math.cos(th), s = Math.sin(th), Rz = c > 0 ? Rf : Rr, pw = c > 0 ? 2.3 : t.rear || 1.75; return Math.pow(Math.pow(Math.abs(c) / Rz, pw) + Math.pow(Math.abs(s) / Rx, pw), -1 / pw); };   // the shell's outline: th = 0 at the front
    const rhoAt = (x, z) => { const dz = cz - z, d = Math.hypot(x, dz); return d < 1e-6 ? 0 : d / rim(Math.atan2(x, dz)); };
    const topY = (x, z) => H * Math.pow(Math.max(0, 1 - Math.pow(rhoAt(x, z), 2.3)), 0.62);
    const dome = (hgt, pw, q, NR, NT) => { const pos = [0, hgt, cz], idx = [];
      for(let i = 1; i <= NR; i++){ const rho = 1 - Math.pow(1 - i / NR, 1.6); for(let j = 0; j < NT; j++){ const th = j / NT * TAU, R = rim(th) * rho; pos.push(R * Math.sin(th), hgt * Math.pow(Math.max(0, 1 - Math.pow(rho, pw)), q), cz - R * Math.cos(th)); } }
      const up = hgt > 0, tri = (a, b, c) => up ? idx.push(a, c, b) : idx.push(a, b, c);
      for(let j = 0; j < NT; j++) tri(0, 1 + j, 1 + (j + 1) % NT);
      for(let i = 0; i < NR - 1; i++) for(let j = 0; j < NT; j++){ const a = 1 + i * NT + j, b = 1 + i * NT + (j + 1) % NT, c = a + NT, d = b + NT; tri(a, c, b); tri(b, c, d); }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g; };
    // the plates: [kind (0 down the middle, 1 at the side, 2 on the rim), which one]
    const zf = cz - IN * Rf, zr = cz + IN * Rr, L5 = (zr - zf) / 5, frac = v => v - Math.floor(v), vw = z => 0.07 + 0.045 * (1 - Math.abs(2 * frac((z - zf) / L5) - 1));
    const plate = (x, z) => { const ax = Math.abs(x); if(rhoAt(x, z) > IN) return [2, Math.floor(Math.atan2(ax, cz - z) / Math.PI * 13)]; const k = (z - zf) / L5;
      return ax < vw(z) ? [0, clamp(Math.floor(k), 0, 4)] : [1, clamp(Math.floor(k - 0.5 - (ax - 0.115) * 0.3 / L5), 0, 3)]; };
    const shellCol = p => { const [kind, id] = plate(p.x, p.z), h = hsh(kind * 7 + id, kind && p.x > 0 ? 3 : 1, 5); let cx = 0, c2 = zf + (id + 0.5) * L5; if(kind === 1){ cx = Math.sign(p.x) * 0.23; c2 = zf + (id + 1) * L5 + 0.03; }
      const ang = Math.atan2(p.x - cx, p.z - c2), dist = Math.hypot(p.x - cx, p.z - c2), ray = kind === 2 ? fbm(p.x * 26, 1, p.z * 26) : fbm(Math.cos(ang) * 2.4 + id * 9, Math.sin(ang) * 2.4 + kind * 5, dist * 5);
      if(t.rainbow) return C.setHSL((t.shell[0] + id * 0.137 + kind * 0.31 + (kind && p.x > 0 ? 0.5 : 0) + h * 0.06) % 1, t.shell[1], t.shell[2] * (0.8 + h * 0.4)).lerp(C2.set(t.ray), smooth(0.5, 0.72, ray) * 0.5);
      return C.setHSL(t.shell[0] + h * 0.025, t.shell[1], t.shell[2] * (0.7 + h * 0.55)).lerp(C2.set(t.ray), smooth(0.5, 0.72, ray) * 0.6); };
    const seam = (pts, r = 0.0042) => ({g: tubeAlong(pts.map(([x, z]) => V(x, topY(x, z) + 0.001, z)), r, r, {rings: Math.max(5, pts.length * 3), n: 4}), col: t.seamC ?? 0x130e08});
    const seams = [];
    for(const sd of [-1, 1]){ seams.push(seam(Array.from({length: 11}, (_, j) => [sd * (0.07 + (j % 2 ? 0.045 : 0)), zf + j * L5 / 2])));   // the edge of the middle row: a zigzag
      for(let k = 0; k < 5; k++){ const zm = zf + (k + 0.5) * L5, pts = []; for(let s = 0; s < 60; s++){ const ax = 0.115 + s * 0.006, z = zm + (ax - 0.115) * 0.3; pts.push([sd * ax, z]); if(rhoAt(ax, z) >= IN) break; }
        seams.push(seam([pts[0], pts[pts.length >> 1], pts[pts.length - 1]])); }
      for(let j = 0; j < 13; j++){ const th = sd * (j + 0.5) / 13 * Math.PI, R = rim(th), q = k => [R * k * Math.sin(th), cz - R * k * Math.cos(th)]; seams.push(seam([q(IN), q(0.91), q(0.985)], 0.0035)); } }
    for(let k = 1; k < 5; k++){ const z = zf + k * L5; seams.push(seam([[-0.07, z], [0, z - 0.008], [0.07, z]])); }
    seams.push(seam(Array.from({length: 73}, (_, j) => { const th = j / 72 * TAU, R = rim(th) * IN; return [R * Math.sin(th), cz - R * Math.cos(th)]; })));
    // skin: dark scales, pale between them, plain and pale underneath
    const scaly = sc => (p, n) => { const e = cells(p.x * sc, p.y * sc, p.z * sc); return n.y < -0.3 ? C.set(t.under).lerp(C2.set(t.skin), smooth(0.3, 0.7, e) * 0.3) : C.set(t.seam).lerp(C2.set(t.skin), smooth(0.02, 0.11, e)).multiplyScalar(0.8 + 0.4 * fbm(p.x * sc * 0.6, p.y * sc * 0.6, p.z * sc * 0.6)); };
    // head and neck: a blunt beak, a flat crown, big dark eyes
    const ho = {r: curve([[0, 0.022], [0.05, 0.043], [0.18, 0.064], [0.36, 0.073], [0.52, 0.068], [0.68, 0.058], [1, 0.056]]), w: u => 0.98 - 0.06 * smooth(0.5, 0.75, u), h: u => 0.86 + 0.1 * smooth(0.1, 0.4, u), hb: () => 0.8,
      dy: u => 0.016 * (1 - smooth(0, 0.7, u)), us: v => Math.pow(v, 1.15), n: 30, rings: 40, cap: true}, hm = mtx(0, 0.008, -0.56, 0.04, 0, 0, hs, hs, 0.32 * (0.75 + 0.25 * hs));
    const onHead = (u, a, lift) => onBody(ho, u, a, lift).applyMatrix4(hm);
    const parts = [{g: dome(H, 2.3, 0.62, 20, 96), col: shellCol, glow: t.shellGlow || 0}, ...seams, {g: dome(-0.058, 2.5, 0.5, 8, 48), col: p => C.set(t.under).multiplyScalar(0.86 + 0.2 * fbm(p.x * 9, 3, p.z * 9))},
      {g: body(ho), m: hm, col: scaly(30)},
      ...[-1, 1].flatMap(sd => { const e = onHead(0.27, sd > 0 ? 0.42 : Math.PI - 0.42, -0.004), nn = onHead(0.025, sd > 0 ? 1.0 : Math.PI - 1.0, 0.0005);
        return [...eyeParts(e.x, e.y, e.z, 0.013 * hs, {d: [sd, 0.12, -0.35], iris: t.rainbow ? 0xd78a31 : 0x140d08, lid: t.skin}), {g: SPH_LO, m: mtx(nn.x, nn.y, nn.z, 0, 0, 0, 0.0035 * hs), col: 0x0a0806},
          lineOn(ho, [[0.004, -0.25], [0.07, -0.36], [0.18, -0.42], [0.3, -0.34]].map(([u, a]) => [u, sd > 0 ? a : Math.PI - a]), 0.0019, 0x17110a, 0.0006, hm)]; }),
      // front flippers: long wings, a narrow arm widening to a blade and curving back to a point
      ...[-1, 1].map(sd => ({g: fin3([[0, 0.055], [0.14, 0.085], [0.3, 0.062], [0.46, -0.02], [0.58, -0.14], [0.62, -0.225]], [[0, -0.05], [0.12, -0.068], [0.26, -0.1], [0.4, -0.142], [0.54, -0.195], [0.62, -0.225]], {th: 0.034, tip: 0.18, n: 34, nc: 18}),
        m: side(sd, 0.25, -0.012, -0.27, 0.1), col: scaly(24)})),
      // back flippers: short paddles turned to trail behind
      ...[-1, 1].map(sd => ({g: fin3([[0, 0.04], [0.09, 0.02], [0.17, -0.06], [0.2, -0.17], [0.19, -0.235]], [[0, -0.045], [0.05, -0.1], [0.1, -0.17], [0.15, -0.22], [0.19, -0.235]], {th: 0.024, tip: 0.2, n: 18, nc: 12}),
        m: side(sd, 0.17, -0.015, 0.36, 0.12), col: scaly(28)})),
      {g: CONE, m: mtx(0, -0.014, 0.555, Math.PI / 2, 0, 0, 0.022, 0.13, 0.016), col: t.skin}];
    if(t.extras) parts.push(...t.extras({topY, cz, Rx, Rf, Rr, H}));
    const geo=merge(parts);
    geo.userData.eye=onHead(.27,.42,-.004);
    return geo;
  }
  def('greenTurtle', 1.1, turtleGeo({shell: [0.085, 0.5, 0.15], ray: 0xb8904a, skin: 0x3a2e1c, seam: 0xd8c690, under: 0xe9dba6}), animalMat({flap: [0.38, 2.2, 0.4, 0], rough: 0.6}));
  /* The island turtle, out of the old sailors' stories: a sea turtle fifty-odd metres long whose shell is a mosaic of every colour, shimmering as it turns,
     with gold between the plates, and on its back a small walled city: houses with bright roofs and lit windows, a stepped temple with a gold dome and a spire
     in the middle, four slim towers with lanterns round the square, and gardens of coral between the streets. The camera flies above the rooftops. */
  { const BOX = new T.BoxGeometry(1, 1, 1), ROOF = new T.ConeGeometry(0.75, 1, 4).rotateY(Math.PI / 4), CYL = new T.CylinderGeometry(1, 1, 1, 8), HALF = new T.SphereGeometry(1, 14, 7, 0, TAU, 0, Math.PI / 2);
    const WALLS = [0xf2ead8, 0xe8d2b4, 0xd8e4ea, 0xf0d8d0, 0xe0e8d0], ROOFS = [0xe0503a, 0x2aa8a0, 0xe8b030, 0x4a70d0, 0xd04a8a, 0xf08030], CORAL = [0xff7a8a, 0xffa040, 0xb070ff, 0x40d0c0, 0xffd060];
    const city = ({topY, cz}) => { const parts = [], ex = 0.255, ez = 0.315, gnd = (x, z, w, d) => Math.min(topY(x - w, z - d), topY(x + w, z - d), topY(x - w, z + d), topY(x + w, z + d)) - 0.004;
      const lit = (x, y, z, w, h, yaw) => ({g: BOX, m: mtx(x, y, z, 0, yaw, 0, w, h, 0.0016), col: 0xffe2a0, glow: 1});
      // the houses, on a loose grid; a square in the middle, streets every third row, a garden where a house is missing
      for(let i = -8; i <= 8; i++) for(let j = -10; j <= 10; j++){ const x = i * 0.029 + (hsh(i, j, 1) - 0.5) * 0.008, z = cz + j * 0.029 + (hsh(i, j, 2) - 0.5) * 0.008, e = (x / ex) ** 2 + ((z - cz) / ez) ** 2;
        if(e > 0.86 || Math.hypot(x, (z - cz) * 0.8) < 0.07 || j % 3 === 0 || i === 0 || i === 5) continue;
        const hh = hsh(i, j, 3); if(hh < 0.22){ const k = 1 + Math.floor(hsh(i, j, 4) * 3); for(let c = 0; c < k; c++){ const cx = x + (hsh(i, c, 5) - 0.5) * 0.016, czz = z + (hsh(j, c, 6) - 0.5) * 0.016, r = 0.004 + 0.004 * hsh(c, i, j);
            parts.push({g: SPH_LO, m: mtx(cx, topY(cx, czz) + r * 0.6, czz, 0, 0, 0, r, r * 1.5, r), col: CORAL[Math.floor(hsh(i + c, j, 7) * CORAL.length)]}); } continue; }
        const w = 0.009 + 0.004 * hsh(i, j, 8), d = 0.008 + 0.004 * hsh(i, j, 9), h = (0.016 + 0.014 * hsh(i, j, 10)) * (1 + 1.4 * (1 - e)), yaw = (hsh(i, j, 11) - 0.5) * 0.3, b = gnd(x, z, w, d), top = topY(x, z) + h;
        parts.push({g: BOX, m: mtx(x, (b + top) / 2, z, 0, yaw, 0, w * 2, top - b, d * 2), col: WALLS[Math.floor(hsh(i, j, 12) * WALLS.length)]},
          {g: ROOF, m: mtx(x, top + h * 0.17, z, 0, yaw, 0, w * 2.15, h * 0.34, d * 2.15), col: ROOFS[Math.floor(hsh(i, j, 13) * ROOFS.length)]});
        for(const sd of [-1, 1]) if(hsh(i, j, 14 + sd) > 0.35){ const fx = Math.sin(yaw) * sd * (d + 0.0008), fz = Math.cos(yaw) * sd * (d + 0.0008); parts.push(lit(x + fx, top - h * 0.45, z + fz, w * 0.5, h * 0.3, yaw)); }
        if(i===4||i===6){
          // Window pairs and gold cornices along the lamp-lit route.
          const side=i===4?1:-1;
          parts.push({g:BOX,m:mtx(x,top-.001,z,0,yaw,0,w*2.12,.002,d*2.12),col:0xe5a653,glow:.1});
          for(const dz of [-.48,.48])for(const level of [.29,.65]){
            const dx=side*(w+.0007);
            parts.push(lit(x+dx*Math.cos(yaw)+dz*d*Math.sin(yaw),top-level*h,
              z-dx*Math.sin(yaw)+dz*d*Math.cos(yaw),d*.36,h*.18,yaw+Math.PI/2));
          }
        }
      }
      // Lamps mark the newly opened street through the city.
      for(let i=-8;i<=7;i+=2)for(const side of [-1,1]){
        const x=.145+side*.013,z=cz+i*.027,b=topY(x,z);
        parts.push({g:CYL,m:mtx(x,b+.009,z,0,0,0,.0016,.021,.0016),col:0xd6973a},
          {g:SPH_LO,m:mtx(x,b+.021,z,0,0,0,.0033,.005,.0033),col:0xffec98,glow:.95});
      }
      // the temple: three tiers, a gold dome, a spire with a light on top
      const g0 = topY(0, cz) - 0.004; let y = g0; [[0.11, 0.034], [0.078, 0.032], [0.052, 0.03]].forEach(([w, h], k) => { parts.push({g: BOX, m: mtx(0, y + h / 2, cz, 0, 0, 0, w, h, w * 1.1), col: k === 1 ? 0xf6f0e0 : 0xe8dcc0});
        for(const a of [0, 1, 2, 3]) parts.push(lit(Math.sin(a * Math.PI / 2) * (w / 2 + 0.0008), y + h * 0.5, cz + Math.cos(a * Math.PI / 2) * (w * 0.55 + 0.0008), w * 0.3, h * 0.35, a * Math.PI / 2)); y += h; });
      parts.push({g: HALF, m: mtx(0, y, cz, 0, 0, 0, 0.024, 0.034, 0.024), col: 0xf0c040, glow: 0.28}, {g: CONE, m: mtx(0, y + 0.06, cz, 0, 0, 0, 0.005, 0.07, 0.005), col: 0xf0c040, glow: 0.7}, {g: SPH_LO, m: mtx(0, y + 0.097, cz, 0, 0, 0, 0.006), col: 0xfff0c0, glow: 1});
      for(let i=0;i<12;i++){
        const a=i*TAU/12;
        const rib=Array.from({length:8},(_,j)=>{
          const theta=j*Math.PI/14,r=.0242*Math.cos(theta);
          return V(r*Math.sin(a),y+.0343*Math.sin(theta),cz+r*Math.cos(a));
        });
        parts.push({g:tubeAlong(rib,.00085,.0004,{rings:9,n:4}),col:0xffde92,glow:.85});
      }
      // four towers round the square
      for(let k = 0; k < 4; k++){ const a = Math.PI / 4 + k * Math.PI / 2, x = Math.sin(a) * 0.085, z = cz + Math.cos(a) * 0.1, b = topY(x, z) - 0.004, h = 0.1;
        parts.push({g: CYL, m: mtx(x, b + h / 2, z, 0, 0, 0, 0.006, h, 0.006), col: 0xf4ecdc}, {g: CYL, m: mtx(x, b + h * 0.82, z, 0, 0, 0, 0.0085, 0.006, 0.0085), col: 0xe8b030},
          {g: SPH_LO, m: mtx(x, b + h + 0.005, z, 0, 0, 0, 0.0055), col: 0xffe6a8, glow: 1}, {g: CONE, m: mtx(x, b + h + 0.016, z, 0, 0, 0, 0.005, 0.014, 0.005), col: 0x2aa8a0}); }
      // the city wall, with a tower at every turn
      const ring = Array.from({length: 49}, (_, k) => { const a = k / 48 * TAU, x = Math.sin(a) * ex * 0.97, z = cz + Math.cos(a) * ez * 0.97; return V(x, topY(x, z) + 0.004, z); });
      parts.push({g: tubeAlong(ring, 0.004, 0.004, {rings: 96, n: 5}), col: 0xd8ccb0});
      for(let k = 0; k < 10; k++){ const p = ring[Math.round(k * 4.8)]; parts.push({g: CYL, m: mtx(p.x, p.y + 0.004, p.z, 0, 0, 0, 0.007, 0.02, 0.007), col: 0xe0d4b8}, {g: ROOF, m: mtx(p.x, p.y + 0.019, p.z, 0, 0, 0, 0.016, 0.012, 0.016), col: 0xe0503a}); }
      return parts; };
    def('mythTurtle', 55, turtleGeo({shell: [0.55, 0.85, 0.5], rainbow: true, ray: 0xfff2d0, seamC: 0xe8c060, shellGlow: 0.4, skin: 0x1e4a5a, seam: 0x9ee0d0, under: 0xe8dcc0, extras: city}),
      animalMat({flap: [0.3, 0.55, 0.4, 0], irid: true, glow: 2.4, glowC: 0xffc870, rough: 0.35, metal: 0.25})); }
  /* A manta: a real wing with thickness, thick over the body and thin at the tips. The mouth is a wide slot at the very front between two paddles (the head fins it
     funnels plankton with); the back is near black with pale shoulder bars, the belly white with dark spots and five gill slits each side. One unit is the wingspan. */
  def('manta', 5.5, (() => {
    const lead = a => -0.205 + 0.215 * Math.pow(Math.max(0, a - 0.13) / 0.87, 1.18) + 0.06 * Math.pow(a, 6), trail = a => 0.245 - 0.175 * Math.pow(a, 0.55);
    const thick = a => 0.012 + 0.06 * Math.pow(1 - a, 1.6) + 0.045 * Math.exp(-Math.pow(a / 0.14, 2)), pf = (c, a) => Math.pow(Math.sin(Math.PI * Math.pow(c, 0.62 - 0.12 * smooth(0.16, 0.1, a))), 0.9);
    const yAt = (x, z, top) => { const a = Math.min(1, Math.abs(x) * 2), l = lead(a), c = clamp((z - l) / Math.max(1e-4, trail(a) - l), 0, 1); return (top ? 0.62 : -0.38) * thick(a) * pf(c, a) - 0.02 * a * a; };
    const NS = 97, NC = 40, pos = [], idx = [];
    for(let i = 0; i < NS; i++){ const s = -1 + 2 * i / (NS - 1), a = Math.abs(s), l = lead(a), tr = trail(a), T0 = thick(a);
      for(let j = 0; j < NC; j++){ const ang = j / NC * TAU, c = 0.5 - 0.5 * Math.cos(ang); let z = l + c * (tr - l);
        if(a < 0.115 && c < 0.035) z += 0.016 * (1 - c / 0.035) * smooth(0.115, 0.09, a);   // the mouth: a slot set back into the front of the head
        pos.push(s * 0.5, (Math.sin(ang) >= 0 ? 0.62 : -0.38) * T0 * pf(c, a) - 0.02 * a * a, z); } }
    for(let i = 0; i < NS - 1; i++) for(let j = 0; j < NC; j++){ const a = i * NC + j, b = i * NC + (j + 1) % NC, c = a + NC, d = b + NC; idx.push(a, b, c, b, d, c); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    const wing = (p, n) => { const a = Math.min(1, Math.abs(p.x) * 2), d = p.z - lead(a), m = fbm(p.x * 14, 2, p.z * 14);
      if(a < 0.108 && d < 0.011) return C.set(0x0b0c0e);   // inside the mouth
      if(n.y > -0.12){ C.setHSL(0.6, 0.1, 0.055 + 0.035 * m);   // the back, and the pale bars across the shoulders that are different on every manta
        const bar = smooth(0.035, 0.055, d + (m - 0.5) * 0.03) * (1 - smooth(0, 0.03, d - 0.12 + 0.1 * a + (m - 0.5) * 0.03)) * smooth(0.05, 0.1, a) * (1 - smooth(0.36, 0.52, a));
        return C.lerp(C2.set(0xc4ccd2), bar * 0.85).lerp(C2.set(0x8a949c), smooth(0.86, 1, a) * 0.3); }
      return C.set(0xf3f3ee).lerp(C2.set(0x5c646c), smooth(0.035, 0, trail(a) - p.z) * smooth(0.15, 0.4, a) * 0.8).multiplyScalar(0.94 + 0.08 * m); };   // the belly: white, grey along the back edge of each wing
    return merge([{g, col: wing},
      // the head fins, unrolled: dark outside, white inside, curling in toward the mouth
      ...[-1, 1].map(sd => ({g: fin3([[0, 0.022], [0.05, 0.02], [0.095, 0.006], [0.115, -0.014]], [[0, -0.034], [0.045, -0.042], [0.088, -0.036], [0.115, -0.014]], {th: 0.013, n: 12, curl: -0.035}),
        m: mtx(sd * 0.078, -0.002, -0.172, 0, Math.PI / 2, 0, 1, 1, sd), col: (p, n) => n.x * sd > 0.1 ? C.set(0x121418) : C.set(0xeeeeea)})),
      ...[-1, 1].flatMap(sd => eyeParts(sd * 0.095, 0.003, -0.194, 0.0075, {d: [sd * 0.75, 0.05, -0.65], iris: 0x2a2620})),
      ...[-1, 1].flatMap(sd => [0, 1, 2, 3, 4].map(i => { const z0 = -0.105 + i * 0.03, x0 = 0.03 + i * 0.003, x1 = 0.105 - i * 0.012;
        return {g: tubeAlong([0, 0.5, 1].map(k => { const x = sd * (x0 + (x1 - x0) * k), z = z0 + 0.012 * Math.sin(k * Math.PI) + 0.01 * k; return V(x, yAt(x, z, false) - 0.0006, z); }), 0.0022, 0.0012, {rings: 8, n: 4}), col: 0x2a2e34}; })),
      ...Array.from({length: 16}, (_, i) => { const x = (hsh(i, 1, 0) - 0.5) * 0.22, z = 0.04 + hsh(i, 2, 0) * 0.16, r = 0.005 + 0.008 * hsh(i, 3, 0); return {g: SPH_LO, m: mtx(x, yAt(x, z, false) - 0.0003, z, 0, 0, 0, r, 0.0014, r * 1.25), col: 0x30343a}; }),
      {g: fin3([[-0.022, -0.002], [-0.004, 0.02], [0.016, 0.028]], [[0.02, -0.002], [0.02, 0.012], [0.016, 0.028]], {th: 0.006, n: 6, nc: 6}), m: mtx(0, yAt(0, 0.2, true), 0.2, 0, -Math.PI / 2, 0), col: 0x121418},
      ...[-1, 1].map(sd => ({g: SPH_LO, m: mtx(sd * 0.028, -0.012, 0.243, 0, 0, 0, 0.02, 0.005, 0.03), col: 0xdcdcd6})),
      {g: tubeAlong([V(0, 0, 0.22), V(0, 0, 0.45), V(0, 0.008, 0.62), V(0, 0.012, 0.76)], 0.009, 0.0015, {rings: 14, n: 6}), col: 0x101214}]); })(),
    animalMat({flap: [0.55, 1.6, 0.1, 0], rough: 0.5}));
  /* The common dolphin: a long beak with a crease where the forehead (the melon) begins, a curved back fin, a tail stock that is tall and narrow like a keel,
     and the hourglass on its side: tan in front of the back fin, grey behind it, under a dark cape that dips to a point. */
  { const o = {r: curve([[0, 0.009], [0.012, 0.014], [0.05, 0.018], [0.088, 0.023], [0.105, 0.038], [0.13, 0.057], [0.18, 0.078], [0.27, 0.094], [0.4, 0.1], [0.55, 0.089], [0.7, 0.06], [0.85, 0.031], [0.95, 0.018], [1, 0.013]]),
      w: u => 0.95 - 0.42 * smooth(0.6, 0.93, u), h: u => 0.8 + 0.2 * smooth(0.06, 0.12, u) + 0.4 * smooth(0.62, 0.9, u), hb: u => 0.75 + 0.2 * smooth(0.06, 0.14, u) + 0.4 * smooth(0.62, 0.9, u),
      dy: u => -0.022 * (1 - smooth(0.02, 0.17, u)), us: t => Math.pow(t, 1.25), n: 28, rings: 64, cap: true};
    const dark = 0x27303c, mouthY = u => -0.0225 + 0.012 * smooth(0.085, 0.135, u), eyeU = 0.142, E = onBody(o, eyeU, aAtY(o, eyeU, -0.004), -0.002), PF = onBody(o, 0.27, -0.7), topY = u => o.r(u) * o.h(u) + o.dy(u);
    const skin = (p, n) => { const u = p.z + 0.5, ny = n.y, wob = (fbm(p.z * 22, p.y * 22, 3) - 0.5) * 0.12;
      const cape = smooth(-0.07, 0.07, ny - (0.42 - 0.62 * Math.exp(-Math.pow((u - 0.47) / 0.13, 2)) + 0.25 * smooth(0.62, 0.9, u)) + wob), side = smooth(-0.1, 0.1, ny + 0.5 - 0.2 * smooth(0.5, 0.85, u) + wob);
      C.set(0xf4f2ea).lerp(C2.set(0xd6b068).lerp(C3.set(0xa4afb8), smooth(0.43, 0.53, u)), side).lerp(C2.set(dark), Math.max(cape, smooth(0.84, 0.95, u) * smooth(-0.6, -0.2, ny)));
      const ed = Math.hypot(Math.abs(p.x) - E.x, p.y - E.y, p.z - E.z); let k = 1 - smooth(0.012, 0.024, ed);   // the dark patch round the eye
      if(u < eyeU && u > 0.08) k = Math.max(k, (1 - smooth(0.003, 0.008, Math.abs(p.y - mouthY(u) - 0.007))) * 0.85);   // the line from the eye to the beak
      if(u < 0.1 && ny > 0.1) k = Math.max(k, 0.8);   // the top of the beak
      if(u > 0.1 && u < 0.27) k = Math.max(k, (1 - smooth(0.004, 0.01, Math.abs(p.y + 0.03 + 0.028 * (u - 0.1) / 0.17))) * 0.55);   // the stripe from the flipper to the jaw
      return C.lerp(C2.set(dark), k); };
    def('dolphin', 2.2, merge([{g: body(o), col: skin},
      {g: fin3([[-0.07, -0.012], [-0.035, 0.035], [0.008, 0.075], [0.052, 0.1], [0.086, 0.106]], [[0.068, -0.012], [0.054, 0.02], [0.05, 0.055], [0.062, 0.086], [0.086, 0.106]], {th: 0.016, n: 14}), m: mtx(0, topY(0.46), -0.04, 0, -Math.PI / 2, 0),
        col: p => C.set(dark).lerp(C2.set(0x7d8894), (1 - smooth(0, 0.03, Math.hypot(p.z + 0.03, (p.y - 0.135) * 0.6))) * 0.6)},
      ...[-1, 1].map(sd => ({g: fin3([[0, 0.03], [0.05, 0.02], [0.1, -0.02], [0.135, -0.075], [0.14, -0.105]], [[0, -0.035], [0.04, -0.045], [0.085, -0.07], [0.12, -0.098], [0.14, -0.105]], {th: 0.014, n: 12}), m: side(sd, PF.x - 0.012, PF.y, PF.z, 0.55), col: dark})),
      ...[-1, 1].map(sd => ({g: fin3([[0, 0.045], [0.04, 0.035], [0.085, 0], [0.115, -0.04], [0.125, -0.07]], [[0, -0.03], [0.025, -0.047], [0.07, -0.058], [0.105, -0.066], [0.125, -0.07]], {th: 0.012, n: 12}), m: side(sd, 0, 0, 0.47), col: dark})),
      ...[-1, 1].map(sd => lineOn(o, [0.006, 0.03, 0.06, 0.09, 0.112, 0.13].map(u => { const a = aAtY(o, u, mouthY(u)); return [u, sd > 0 ? a : Math.PI - a]; }), 0.0016, 0x10141a)),
      ...[-1, 1].flatMap(sd => eyeParts(sd * E.x, E.y, E.z, 0.0085, {d: [sd, 0.05, -0.25], iris: 0x2a1c12})),
      {g: SPH_LO, m: mtx(0, topY(0.185) - 0.001, -0.315, 0, 0, 0, 0.008, 0.003, 0.006), col: 0x0c0e12}]),
      animalMat({swim: [0.05, 0.8, 7, 1], rough: 0.3, metal: 0.1})); }
  def('spinner', 1.9, B.dolphin.geo, animalMat({swim: [0.05, 0.8, 7.5, 1], rough: 0.3, metal: 0.1}));
  def('gannet', 0.95, merge([{g: body({r: prof([[0, 0.005], [0.12, 0.05], [0.3, 0.1], [0.6, 0.1], [1, 0.02]]), w: () => 1, n: 10, rings: 16}), col: (p) => p.z < -0.3 ? C.set(0xf0d070) : C.set(0xf8f8f4)},
    ...[-1, 1].map(sd => ({g: fin([[0, 0.12], [0.32, -0.45], [0.24, -0.62], [0, -0.22]]), m: side(sd, 0.05, 0.02, -0.05, 0.1), col: (p) => p.z > 0.38 ? C.set(0x1a1a1a) : C.set(0xf8f8f4)})),
    {g: CONE, m: mtx(0, 0, -0.56, -Math.PI / 2, 0, 0, 0.03, 0.14, 0.03), col: 0x8a9aa8}]), animalMat({rough: 0.6}));
  def('bryde', 14, fishGeo({r: prof([[0, 0.02], [0.05, 0.06], [0.2, 0.085], [0.45, 0.085], [0.8, 0.03], [1, 0.012]]), w: () => 0.95, h: u => u < 0.25 ? 0.85 : 1, tail: 'fluke', tailSize: 0.12, dorsal: [0.68, 0.035, 0.05], pecs: [0.25, 0.08, 0.6, 0.3], eyes: [0.08, 0.007, -0.1],
    col: (p, n) => { const grooves = n.y < -0.2 && p.z < 0.05 ? 0.12 * (0.5 + 0.5 * Math.sin(Math.atan2(p.y, p.x) * 60)) : 0; return C.set(0xe8e4dc).lerp(C2.set(0x2c3038), smooth(-0.3, 0.2, n.y)).multiplyScalar(1 - grooves); }, finCol: 0x2c3038,
    extras: [{g: body({r: prof([[0, 0.01], [0.3, 0.06], [1, 0.04]]), w: () => 1.2, h: () => 0.5, n: 10, rings: 8}), m: mtx(0, -0.045, -0.37, 0, 0, 0, 1, 1, 0.26), col: 0xf0ece4, bend: (p) => [smooth(-0.24, -0.5, p.z), 10]}]}),
    animalMat({swim: [0.025, 0.7, 2.5, 1], rough: 0.4}));
  /* The California sea lion: a dog-like head with a pointed muzzle, whiskers and small ear flaps, a thick neck and chest, long front flippers it flies with,
     and two hind flippers trailing behind where a fish would have a tail. */
  { const o = {r: curve([[0, 0.012], [0.012, 0.022], [0.04, 0.031], [0.075, 0.05], [0.11, 0.055], [0.16, 0.054], [0.24, 0.072], [0.36, 0.1], [0.46, 0.105], [0.6, 0.088], [0.75, 0.056], [0.88, 0.034], [1, 0.022]]),
      w: u => 0.86 + 0.1 * smooth(0.03, 0.09, u) + 0.2 * smooth(0.86, 1, u), h: u => 0.78 + 0.24 * smooth(0.04, 0.09, u) - 0.25 * smooth(0.86, 1, u), hb: u => 0.88 - 0.2 * smooth(0.86, 1, u),
      dy: u => 0.012 * (1 - smooth(0.08, 0.32, u)), us: t => Math.pow(t, 1.25), n: 28, rings: 64, cap: true};
    const flip = 0x211812, PF = onBody(o, 0.37, -0.75), E = onBody(o, 0.08, 0.36, -0.004), EAR = onBody(o, 0.12, 0.3, -0.002);
    const coat = (p, n) => C.set(0x7c5838).lerp(C2.set(0x3e2819), smooth(-0.3, 0.5, n.y)).lerp(C2.set(0x9a7650), smooth(-0.44, -0.47, p.z) * 0.5).multiplyScalar(0.88 + 0.24 * fbm(p.x * 30, p.y * 30, p.z * 18));   // darker along the back, a paler muzzle
    def('seaLion', 2.1, merge([{g: body(o), col: coat},
      {g: SPH, m: mtx(0, o.dy(0) + 0.004, -0.499, 0, 0, 0, 0.012, 0.009, 0.008), col: 0x120e0c},
      ...[-1, 1].flatMap(sd => { const A = a => sd > 0 ? a : Math.PI - a;
        return [lineOn(o, [[0.004, -0.55], [0.03, -0.38], [0.06, -0.32], [0.085, -0.38]].map(([u, a]) => [u, A(a)]), 0.0011, 0x1a120c),
          ...eyeParts(sd * E.x, E.y, E.z, 0.008, {d: [sd * 0.8, 0.2, -0.5], iris: 0x1c120a, lid: 0x2a1c12}),
          {g: CONE, m: mtx(sd * (EAR.x + 0.002), EAR.y, EAR.z + 0.012, Math.PI / 2 - 0.25, 0, 0, 0.006, 0.032, 0.004), col: 0x3a2618},
          ...[0, 1, 2, 3, 4].map(k => { const P0 = onBody(o, 0.026 + 0.004 * k, A(-0.12 - 0.1 * k), -0.001); return {g: tubeAlong([P0, V(P0.x + sd * 0.03, P0.y - 0.004 - 0.002 * k, P0.z + 0.02), V(P0.x + sd * 0.05, P0.y - 0.014 - 0.005 * k, P0.z + 0.052)], 0.0008, 0.0003, {rings: 5, n: 3}), col: 0xe8e0d0}; }),
          {g: fin3([[0, 0.04], [0.07, 0.035], [0.15, 0.005], [0.23, -0.06], [0.29, -0.14], [0.3, -0.175]], [[0, -0.05], [0.06, -0.065], [0.13, -0.09], [0.2, -0.125], [0.27, -0.165], [0.3, -0.175]], {th: 0.022, n: 16}), m: side(sd, PF.x - 0.012, PF.y, PF.z, 0.5), col: flip},
          {g: fin3([[0.022, 0.02], [0.04, -0.06], [0.075, -0.15], [0.1, -0.22]], [[-0.004, 0.02], [0.004, -0.07], [0.02, -0.16], [0.045, -0.235]], {th: 0.008, tip: 0.6, n: 12, nc: 12, cap: true}), m: side(sd, 0.002, o.dy(1), 0.475, 0.12), col: flip}]; })]),
      animalMat({swim: [0.06, 0.8, 6, 1], flap: [0.22, 2.4, 0.125, 0], rough: 0.32, metal: 0.1})); }
  // the giant Pacific octopus: a soft head, and eight long arms that curl as it glides
  def('gpo', 3.2, merge([{g: SPH, m: mtx(0, 0.02, -0.28, 0, 0, 0, 0.09, 0.08, 0.13), col: (p) => C.setHSL(0.02, 0.62, 0.32 + 0.12 * hsh(Math.floor(p.x * 90), Math.floor(p.y * 90), Math.floor(p.z * 90)))},
    {g: SPH, m: mtx(0, 0.0, -0.17, 0, 0, 0, 0.07, 0.06, 0.06), col: 0x9a3020}, ...[-1, 1].map(sd => ({g: SPH_LO, m: mtx(sd * 0.05, 0.03, -0.16, 0, 0, 0, 0.016), col: 0xe0c060})),
    ...Array.from({length: 8}, (_, i) => { const a = i / 8 * TAU, sx = Math.cos(a) * 0.05, sy = Math.sin(a) * 0.035;
      return {g: tubeAlong([V(sx, sy, -0.14), V(sx * 1.6, sy * 1.4, 0.05), V(sx * 1.3, sy * 1.2, 0.3), V(sx * 0.8, sy * 0.6, 0.62)], 0.022, 0.002, {arm: i, rings: 16}), col: (p) => C.setHSL(0.02, 0.6, 0.36 + (p.y < sy ? 0.2 : 0))}; })]),
    animalMat({arms: [0.06, 2.2, 0.02], rough: 0.45}));
  /* The giant cuttlefish. A shield of a body with a fin rippling all the way round it, a wide head with W-shaped pupils under heavy lids, eight arms held in a cone
     (the lowest pair broad), two feeding tentacles kept hidden among them, and skin that can stand up in spikes. Its colours are not painted here: on skin, the "colour"
     below only says how much a spot is pale underside, and the material draws one of five patterns over it (sand, mottle, bold blocks, the male's display, startled white
     with false eyes). Glow marks what the patterns reach: 1 skin, 0.6 the fin, 0.2 the fin's pale edge. */
  { const mo = {r: curve([[0, 0.085], [0.06, 0.118], [0.25, 0.142], [0.55, 0.142], [0.8, 0.106], [0.94, 0.055], [1, 0.014]]), w: () => 1.35, h: () => 0.74, hb: () => 0.5,
      mod: (p, u, a, sa) => { if(sa > 0.2 && u < 0.12) p[2] -= 0.035 * (1 - u / 0.12) * smooth(0.2, 0.95, sa); }, n: 22, rings: 34, cap: true}, mm = mtx(0, 0, 0.14, 0, 0, 0, 1, 1, 0.72);   // the mantle; its top edge reaches forward over the head
    const ho = {r: curve([[0, 0.072], [0.3, 0.1], [0.7, 0.108], [1, 0.092]]), w: () => 1.3, h: () => 0.72, hb: () => 0.75, n: 18, rings: 9, cap: true}, hm = mtx(0, 0, -0.25, 0, 0, 0, 1, 1, 0.19);
    const SKIN = (p, n) => C.setRGB(smooth(0.1, -0.5, n.y), 0, 0);
    const finG = (sd, t0, t1) => { const NF = 36, NK = 3, pos = [], bend = [], idx = [];
      for(let i = 0; i <= NF; i++){ const u = 0.03 + 0.955 * i / NF, P = onBody(mo, u, 0).applyMatrix4(mm), wd = 0.01 + 0.042 * Math.pow(Math.sin(Math.PI * Math.min(1, u * 1.02)), 0.6);
        for(let k = 0; k < NK; k++){ const t = t0 + (t1 - t0) * k / (NK - 1); pos.push(sd * (P.x - 0.006 + wd * t), P.y - 0.004, P.z); bend.push(t, 20); } }
      for(let i = 0; i < NF; i++) for(let k = 0; k < NK - 1; k++){ const a = i * NK + k, b = a + 1, c = a + NK, d = c + 1; if(sd > 0) idx.push(a, c, b, b, c, d); else idx.push(a, b, c, b, d, c); }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('aBend', new T.Float32BufferAttribute(bend, 2)); g.setIndex(idx); g.computeVertexNormals(); return g; };
    // spikes of skin: flat until the animal raises them (the height above the skin rides along, so the chip can pull each one down)
    const spike = (P, hgt, wd) => ({g: CONE, m: mtx(P.x, P.y + hgt / 2 - 0.003, P.z, 0, 0, 0, wd, hgt, wd), col: SKIN, glow: 1, bend: p => [Math.max(0, p.y - P.y + 0.003), 40]});
    const spikes = []; [0.14, 0.28, 0.42, 0.56, 0.7, 0.84].forEach((u, i) => [0.72, 1.12, Math.PI / 2, Math.PI - 1.12, Math.PI - 0.72].forEach((a, j) => { const h = hsh(i, j, 3);
      spikes.push(spike(onBody(mo, clamp(u + (h - 0.5) * 0.08, 0.05, 0.92), a + (hsh(j, i, 8) - 0.5) * 0.2).applyMatrix4(mm), 0.018 + 0.02 * h, 0.008 + 0.004 * h)); }));
    def('cuttle', 0.9, merge([{g: body(mo), m: mm, col: SKIN, glow: 1}, {g: body(ho), m: hm, col: SKIN, glow: 1}, ...spikes,
      ...[-1, 1].flatMap(sd => [{g: finG(sd, 0, 0.8), col: 0xd9ccd0, glow: 0.6}, {g: finG(sd, 0.8, 1), col: 0xcfe6ff, glow: 0.2}]),
      ...[-1, 1].flatMap(sd => { const ex = sd * 0.128, ey = 0.02, ez = -0.25, er = 0.03;
        const W = [[-0.018, 0.006], [-0.009, -0.007], [0, 0.004], [0.009, -0.007], [0.018, 0.006]].map(([z, y]) => V(ex + sd * (Math.sqrt(Math.max(0, er * er - z * z - y * y)) + 0.001), ey + y, ez + z));
        return [{g: SPH_LO, m: mtx(sd * 0.108, 0.014, -0.25, 0, 0, 0, 0.036, 0.034, 0.044), col: SKIN, glow: 1},   // the bulge the eye sits in
          {g: SPH, m: mtx(ex, ey, ez, 0, 0, 0, er), col: 0xc8b468}, {g: tubeAlong(W, 0.004, 0.004, {rings: 14, n: 5}), col: 0x050505},   // the eye, and its pupil: a W
          {g: SPH_LO, m: mtx(sd * 0.122, 0.043, -0.25, 0, 0, sd * -0.4, 0.036, 0.014, 0.04), col: SKIN, glow: 1},   // a heavy lid
          spike(V(sd * 0.1, 0.05, -0.28), 0.03, 0.008), spike(V(sd * 0.105, 0.05, -0.232), 0.026, 0.007),
          // a feeding tentacle: a short stub at rest, shot out to more than the body's length when it strikes
          {g: tubeAlong([V(sd * 0.016, -0.012, -0.33), V(sd * 0.014, -0.012, -0.35), V(sd * 0.012, -0.012, -0.375)], 0.011, 0.009, {arm: 30, rings: 8, n: 5}), col: 0xe8d8d0},
          {g: SPH_LO, m: mtx(sd * 0.012, -0.012, -0.378, 0, 0, 0, 0.017, 0.014, 0.03), col: 0xf0e4dc, bend: () => [1, 30]}]; }),
      ...Array.from({length: 8}, (_, i) => { const a = (i + 0.5) / 8 * TAU, ca = Math.cos(a), sa = Math.sin(a), r0 = sa < -0.5 ? 0.038 : sa > 0.5 ? 0.026 : 0.031;
        return {g: tubeAlong([V(ca * 0.078, sa * 0.042 - 0.004, -0.325), V(ca * 0.064, sa * 0.038 - 0.008, -0.4), V(ca * 0.04, sa * 0.026 - 0.012, -0.47), V(ca * 0.014, sa * 0.011 - 0.016, -0.53)], r0, 0.004, {arm: i + 0.5, rings: 10, n: 6, pw: 0.8}), col: SKIN, glow: 1}; }),
      {g: CONE, m: mtx(0, -0.07, -0.2, -Math.PI / 2 - 0.3, 0, 0, 0.022, 0.07, 0.018), col: SKIN, glow: 1}]),   // the funnel it jets from
      animalMat({cuttle: true, arms: [0.01, 1.5, 0], skin: [0.85, 5, 2.2, 0.35], skinC: 0xf0f0f0, rough: 0.5})); B.cuttle.mood = true; }
  /* The scalloped hammerhead: the head is a wing, its front edge notched, with an eye and a nostril at each end; the mouth is underneath. Five gill slits,
     a tall back fin, and a tail whose top lobe is far longer than the bottom one. */
  { const o = {r: curve([[0, 0.03], [0.04, 0.046], [0.1, 0.058], [0.2, 0.072], [0.32, 0.078], [0.5, 0.066], [0.7, 0.042], [0.86, 0.022], [1, 0.012]]),
      w: u => 1.5 - 0.62 * smooth(0, 0.15, u) - 0.1 * smooth(0.55, 0.9, u), h: u => 0.5 + 0.52 * smooth(0, 0.17, u) + 0.12 * smooth(0.6, 0.9, u), hb: u => 0.5 + 0.42 * smooth(0, 0.17, u) + 0.12 * smooth(0.6, 0.9, u),
      dy: u => 0.03 * Math.pow(smooth(0.8, 1, u), 1.5), us: t => Math.pow(t, 1.15), n: 18, rings: 44, cap: true};
    const back = 0x70766a, belly = 0xf0eee6, skin = (p, n) => C.set(belly).lerp(C2.set(back), smooth(-0.32, 0, n.y + (fbm(p.x * 16, p.y * 16, p.z * 16) - 0.5) * 0.25)).multiplyScalar(0.9 + 0.2 * fbm(p.x * 40, p.y * 40, p.z * 40));
    const finC = p => C.set(back).multiplyScalar(0.78 + 0.2 * fbm(p.x * 30, p.y * 30, p.z * 30)), PF = onBody(o, 0.235, -0.6), small = [[[-0.022, -0.004], [-0.005, 0.02], [0.018, 0.03], [0.045, 0.012]], [[0.02, -0.004], [0.024, 0.004], [0.034, 0.006], [0.045, 0.012]]];
    def('hammerhead', 3.2, merge([{g: body(o), col: skin},
      ...[-1, 1].map(sd => ({g: fin3([[0, 0.04], [0.016, 0.046], [0.042, 0.047], [0.062, 0.041], [0.082, 0.04], [0.108, 0.027], [0.13, 0.006]], [[0, -0.045], [0.03, -0.04], [0.07, -0.034], [0.105, -0.032], [0.125, -0.03], [0.134, -0.022]], {th: 0.026, tip: 0.5, n: 14, nc: 12, cap: true}),
        m: side(sd, 0, 0, -0.455), col: skin})),
      ...[-1, 1].flatMap(sd => [...eyeParts(sd * 0.134, 0, -0.447, 0.008, {d: [sd, 0, -0.15], iris: 0xb9b27a, lo: true}), {g: SPH_LO, m: mtx(sd * 0.112, 0, -0.48, 0, 0, 0, 0.007, 0.0025, 0.003), col: 0x15171a}]),
      {g: tubeAlong([-1, -0.6, -0.2, 0.2, 0.6, 1].map(k => { const u = 0.058 + 0.03 * k * k, x = k * 0.034; return onBody(o, u, -Math.acos(clamp(x / (o.r(u) * o.w(u)), -1, 1)), 0.0008); }), 0.0022, 0.0022, {rings: 14, n: 4}), col: 0x1a1c20},
      ...[-1, 1].flatMap(sd => [0, 1, 2, 3, 4].map(i => lineOn(o, [-0.8, -0.5, -0.2, 0.08].map((a, j) => [0.19 + i * 0.015 + j * 0.003, sd > 0 ? a : Math.PI - a]), 0.0013, 0x23272a, 0.0006, null, true))),
      {g: fin3([[-0.05, -0.01], [-0.022, 0.05], [0.01, 0.1], [0.04, 0.138]], [[0.046, -0.01], [0.034, 0.03], [0.03, 0.075], [0.034, 0.115], [0.04, 0.138]], {th: 0.016, n: 12}), m: mtx(0, 0.079, -0.165, 0, -Math.PI / 2, 0), col: finC},
      {g: fin3(small[0], small[1], {th: 0.006, n: 8, nc: 6}), m: mtx(0, 0.044, 0.2, 0, -Math.PI / 2, 0), col: finC}, {g: fin3(small[0], small[1], {th: 0.006, n: 8, nc: 6}), m: mtx(0, -0.04, 0.21, 0, -Math.PI / 2, 0, 1, -1, 1), col: belly},
      ...[-1, 1].map(sd => ({g: fin3([[0, 0.02], [0.03, 0.005], [0.045, -0.025]], [[0, -0.02], [0.02, -0.028], [0.045, -0.025]], {th: 0.006, n: 6, nc: 6}), m: side(sd, 0.02, -0.05, 0.06, 0.8), col: belly})),
      ...[-1, 1].map(sd => ({g: fin3([[0, 0.035], [0.05, 0.02], [0.1, -0.025], [0.13, -0.075]], [[0, -0.04], [0.045, -0.05], [0.095, -0.06], [0.13, -0.075]], {th: 0.014, n: 10}), m: side(sd, PF.x - 0.012, PF.y, PF.z, 0.35),
        col: (p, n) => n.y > -0.2 ? finC(p) : C.set(belly).lerp(C2.set(0x3a4040), smooth(0.12, 0.2, Math.abs(p.x)))})),   // the flippers are pale underneath with dusky tips
      {g: fin3([[-0.04, 0.008], [0.03, 0.07], [0.1, 0.16], [0.165, 0.245]], [[0.02, -0.008], [0.06, 0.048], [0.1, 0.122], [0.126, 0.186], [0.15, 0.2], [0.165, 0.245]], {th: 0.012, n: 14}), m: mtx(0, 0.02, 0.46, 0, -Math.PI / 2, 0), col: finC},
      {g: fin3([[-0.03, -0.004], [0.012, -0.04], [0.04, -0.08], [0.052, -0.1]], [[0.03, 0], [0.038, -0.03], [0.048, -0.07], [0.052, -0.1]], {th: 0.012, n: 8}), m: mtx(0, 0.02, 0.46, 0, -Math.PI / 2, 0), col: finC}]),
      animalMat({swim: [0.05, 0.9, 4.5, 0], rough: 0.5})); }
  /* The blue whale: a broad flat head, a third of it throat. The lower jaw is wider than the upper and wraps round it, a ridge runs down the middle of the head
     to a splash guard in front of the two blowholes, and dozens of grooves run from the chin to the navel so the throat can balloon when it feeds.
     Long narrow flippers, a tiny back fin far down the back, and skin mottled like marble. */
  { const o = {r: curve([[0, 0.016], [0.015, 0.03], [0.07, 0.047], [0.18, 0.062], [0.36, 0.068], [0.52, 0.062], [0.68, 0.043], [0.82, 0.024], [0.93, 0.013], [1, 0.009]]),
      w: u => 1.1 - 0.52 * smooth(0.64, 0.92, u), h: u => 0.6 + 0.4 * smooth(0.02, 0.32, u) + 0.45 * smooth(0.68, 0.92, u), hb: u => 1.05 + 0.45 * smooth(0.68, 0.92, u),
      mod: (p, u, a, sa) => { if(sa > 0 && u < 0.26){ const k = 1 - smooth(0.18, 0.26, u); p[0] *= 1 - 0.2 * smooth(0.02, 0.32, sa) * k;   // the upper jaw, narrower than the lower
        p[1] += 0.0035 * Math.exp(-Math.pow(p[0] / 0.006, 2)) * k * smooth(0, 0.03, u) + 0.007 * Math.exp(-Math.pow((u - 0.186) / 0.016, 2) - Math.pow(p[0] / 0.014, 2)); } },   // the ridge, and the splash guard
      us: t => Math.pow(t, 1.12), n: 44, rings: 110, cap: true};
    const blue = 0x56738c, topY = u => o.r(u) * o.h(u), E = onBody(o, 0.215, -0.1, -0.0015), PF = onBody(o, 0.245, -0.65), N = 30;
    const skin = (p, n) => { const m = fbm(p.x * 34, p.y * 34, p.z * 34), m2 = fbm(p.x * 90 + 5, p.y * 90, p.z * 90);
      return C.set(blue).lerp(C2.set(0x8ea4b6), smooth(0.1, -0.7, n.y) * 0.7).lerp(C2.set(0xb4c4d0), smooth(0.46, 0.72, m) * 0.6 * smooth(0.12, 0.3, p.z + 0.5)).multiplyScalar(0.9 + 0.2 * m2); };   // paler underneath; pale blotches, fewer on the head
    const finC = (p, n) => C.set(blue).multiplyScalar(0.8 + 0.25 * fbm(p.x * 40, p.y * 40, p.z * 40)).lerp(C2.set(0xb8c6d0), n.y < -0.3 ? 0.55 : 0);
    def('blueWhale', 26, merge([{g: body(o), col: skin},
      ...Array.from({length: N}, (_, j) => { const f = j / (N - 1) - 0.5, a = -Math.PI / 2 + f * 2.5, end = 0.56 - 0.5 * Math.abs(f); return lineOn(o, Array.from({length: 9}, (_, i) => [0.012 + (end - 0.012) * i / 8, a]), 0.0009, 0x2a3c50, 0.0002); }),
      ...[-1, 1].flatMap(sd => [lineOn(o, [[0.004, 0.05], [0.05, 0.05], [0.1, 0.04], [0.15, 0], [0.19, -0.12], [0.208, -0.3]].map(([u, a]) => [u, sd > 0 ? a : Math.PI - a]), 0.0012, 0x1c2836),
        ...eyeParts(sd * E.x, E.y, E.z, 0.0042, {d: [sd, 0, -0.1], iris: 0x1a1612}), {g: SPH_LO, m: mtx(sd * 0.004, topY(0.202) + 0.001, -0.298, 0, 0, 0, 0.0025, 0.0012, 0.006), col: 0x0c1016},
        {g: fin3([[0, 0.022], [0.04, 0.02], [0.09, -0.01], [0.125, -0.05], [0.135, -0.075]], [[0, -0.022], [0.04, -0.03], [0.085, -0.048], [0.12, -0.066], [0.135, -0.075]], {th: 0.01, n: 12}), m: side(sd, PF.x - 0.006, PF.y, PF.z, 0.45), col: finC},
        {g: fin3([[0, 0.04], [0.035, 0.034], [0.075, 0.012], [0.105, -0.018], [0.118, -0.04]], [[0, -0.022], [0.02, -0.032], [0.06, -0.036], [0.1, -0.038], [0.118, -0.04]], {th: 0.008, n: 12}), m: side(sd, 0, 0, 0.47), col: finC}]),
      {g: fin3([[-0.016, -0.002], [-0.004, 0.008], [0.012, 0.013]], [[0.014, -0.002], [0.012, 0.005], [0.012, 0.013]], {th: 0.004, n: 6, nc: 6}), m: mtx(0, topY(0.755), 0.255, 0, -Math.PI / 2, 0), col: finC}]),
      animalMat({swim: [0.02, 0.6, 1.5, 1], rough: 0.5})); }
  /* The sperm whale: a box of a head a third of its length, blunt in front, with a narrow rod of a lower jaw underneath lined with teeth. The blowhole is an S-shaped
     slit at the front of the head, on the left. Behind the head the skin is wrinkled like a prune; a low hump and a row of knuckles run down the back to wide,
     straight-edged flukes. Short paddle flippers. Dark grey-brown, white about the mouth, pale rings and scratches on the head from squid suckers and beaks. */
  { const R = 0.09, wrinkle = (u, a) => 0.0065 * Math.sin(u * 430 + 2.6 * vn(a * 2.2, u * 18, 1.7)) * smooth(0.34, 0.42, u) * (1 - smooth(0.82, 0.94, u));
    const o = {r: curve([[0, R * 0.6], [0.012, R * 0.85], [0.05, R * 0.97], [0.18, R], [0.3, R * 0.98], [0.37, R * 0.88], [0.5, R * 0.78], [0.64, R * 0.6], [0.78, R * 0.37], [0.9, R * 0.19], [1, R * 0.1]]),
      w: u => 0.8 + 0.1 * smooth(0.3, 0.45, u) - 0.26 * smooth(0.7, 0.95, u), h: u => 1.18 - 0.18 * smooth(0.28, 0.42, u) + 0.2 * smooth(0.75, 0.95, u), hb: u => 1.04 - 0.12 * smooth(0.28, 0.42, u) + 0.3 * smooth(0.75, 0.95, u),
      e: u => 0.6 + 0.4 * smooth(0.2, 0.38, u),   // the head is squared off
      mod: (p, u, a, sa, ca) => { const s = 1 + wrinkle(u, a) / R * 0.5; p[0] *= s; p[1] *= s;
        if(sa > 0){ const top = Math.exp(-Math.pow(ca / 0.3, 2)); let k = 0.32 * Math.exp(-Math.pow((u - 0.6) / 0.03, 2)); for(let i = 0; i < 6; i++) k += 0.1 * (1 - i * 0.12) * Math.exp(-Math.pow((u - 0.67 - i * 0.034) / 0.008, 2)); p[1] += R * k * top; } },
      us: t => Math.pow(t, 1.05), n: 40, rings: 170, cap: true};
    const E = onBody(o, 0.31, -0.42), PF = onBody(o, 0.37, -0.7), dark = 0x45424a;
    const ring = p => { if(p.z > -0.16) return 0; const s = 0.022, x = p.x / s, y = p.y / s, z = p.z / s, xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z); if(hsh(xi, yi, zi + 5) < 0.55) return 0;
      const dx = x - xi - 0.5, dy = y - yi - 0.5, dz = z - zi - 0.5, d = Math.sqrt(dx * dx + dy * dy + dz * dz); return smooth(0.06, 0.0, Math.abs(d - 0.22)); };
    const skin = (p, n) => { const u = p.z + 0.5, a = Math.atan2(p.y, p.x), wr = wrinkle(u, a) / 0.0065;
      C.set(dark).lerp(C2.set(0x6c6872), smooth(0.1, -0.7, n.y) * 0.45).multiplyScalar((0.9 + 0.16 * fbm(p.x * 30, p.y * 30, p.z * 30)) * (1 - 0.13 * Math.max(0, -wr)));
      if(p.y < -0.06 && p.z < -0.1 && Math.abs(p.x) < 0.034) C.lerp(C2.set(0xdcd8d0), smooth(0.034, 0.02, Math.abs(p.x)) * smooth(-0.1, -0.16, p.z));   // white about the mouth
      return C.lerp(C2.set(0xc8c6c2), ring(p) * 0.75); };
    const jaw = {r: curve([[0, 0.0045], [0.08, 0.009], [0.5, 0.0115], [1, 0.015]]), w: () => 1.25, h: () => 0.6, n: 12, rings: 18, cap: true}, jawB = p => [smooth(-0.14, -0.47, p.z), 10];
    const scratch = Array.from({length: 9}, (_, i) => { const sd = i % 2 ? 1 : -1, u0 = 0.04 + 0.22 * hsh(i, 2, 9), a0 = 0.2 + 1.1 * hsh(i, 5, 1), du = 0.02 + 0.03 * hsh(i, 7, 3);
      return lineOn(o, [0, 1, 2, 3].map(j => [u0 + du * j / 3, sd > 0 ? a0 + 0.12 * j * (hsh(i, 1, 1) - 0.5) : Math.PI - a0 - 0.12 * j * (hsh(i, 1, 1) - 0.5)]), 0.0011, 0xbcb8b2, 0.0004, null, true); });
    def('spermWhale', 16, merge([{g: body(o), col: skin}, ...scratch,
      {g: body(jaw), m: mtx(0, -0.088, -0.31, 0, 0, 0, 1, 1, 0.32), col: 0xd6d2ca, bend: jawB},
      ...[-1, 1].flatMap(sd => Array.from({length: 11}, (_, i) => ({g: CONE, m: mtx(sd * 0.0075, -0.0835, -0.455 + i * 0.019, 0, 0, 0, 0.0018, 0.005, 0.0018), col: 0xf2eee4, bend: jawB}))),
      lineOn(o, [[0.006, Math.PI / 2 + 0.4], [0.012, Math.PI / 2 + 0.3], [0.017, Math.PI / 2 + 0.38], [0.023, Math.PI / 2 + 0.28]], 0.0014, 0x16161a),   // the blowhole, on the left
      ...[-1, 1].flatMap(sd => [...eyeParts(sd * E.x, E.y, E.z, 0.0042, {d: [sd, 0, -0.1], iris: 0x241c16, lo: true}),
        {g: fin3([[0, 0.022], [0.03, 0.02], [0.055, 0.006], [0.066, -0.014]], [[0, -0.02], [0.03, -0.025], [0.055, -0.024], [0.066, -0.014]], {th: 0.009, n: 10, cap: true}), m: side(sd, PF.x - 0.004, PF.y, PF.z, 0.55), col: dark},
        {g: fin3([[0, 0.034], [0.04, 0.03], [0.085, 0.012], [0.12, -0.016], [0.13, -0.036]], [[0, -0.018], [0.03, -0.026], [0.07, -0.03], [0.11, -0.033], [0.13, -0.036]], {th: 0.009, n: 12}), m: side(sd, 0, 0, 0.475), col: (p, n) => C.set(dark).multiplyScalar(0.85 + 0.2 * fbm(p.x * 40, p.y * 40, p.z * 40))}])]),
      animalMat({swim: [0.022, 0.6, 2.2, 1], rough: 0.65})); }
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
  /* The dumbo octopus: a soft bell of a body with a fin like an ear on each side, big dark eyes, and eight arms joined almost to their tips by a web,
     so it opens like an umbrella; between the arms the web's edge dips in. A row of suckers runs down the inside of each arm, with fine cirri beside them.
     Pale pink and see-through-looking, deeper rose towards the web's edge and inside it. The ears flap and the web's edge breathes (arm codes 2 and 6). */
  { const top = 0.31, mb = -0.1, R0 = 0.222, drop = 0.34, reach = th => 0.84 + 0.16 * Math.pow(Math.abs(Math.cos(th * 4)), 3);
    const wR = v => R0 - 0.006 + 0.16 * Math.pow(v, 1.25) - 0.02 * v * v, wY = v => mb + 0.03 - drop * v, tAt = y => Math.max(0.001, Math.pow(clamp((mb + 0.03 - y) / drop, 0, 1), 1.6) * 0.75);
    const webB = p => [tAt(p.y), 6], bell = {r: curve([[0, 0.002], [0.05, 0.11], [0.18, 0.19], [0.4, 0.225], [0.62, 0.23], [0.82, 0.228], [1, R0]]), h: () => 0.92, n: 28, rings: 22};
    const web = (() => { const NA = 64, NV = 12, pos = [], idx = [];
      for(let i = 0; i <= NV; i++) for(let j = 0; j < NA; j++){ const th = j / NA * TAU, v = i / NV * reach(th); pos.push(Math.cos(th) * wR(v), wY(v), Math.sin(th) * wR(v)); }
      for(let i = 0; i < NV; i++) for(let j = 0; j < NA; j++){ const a = i * NA + j, b = i * NA + (j + 1) % NA, c = a + NA, d = b + NA; idx.push(a, b, c, b, d, c); }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g; })();
    const pink = (p, l) => C.setHSL(0.975, 0.58, l).multiplyScalar(0.92 + 0.16 * fbm(p.x * 14, p.y * 14, p.z * 14));
    const webC = (p, n) => { const v = clamp((mb + 0.03 - p.y) / drop, 0, 1), out = (n.x * p.x + n.z * p.z) > 0; return out ? pink(p, 0.72 - 0.2 * v) : C.setHSL(0.97, 0.5, 0.5 - 0.12 * v); };
    const arm = th => [0, 0.15, 0.32, 0.5, 0.68, 0.84, 1].map(v => V(Math.cos(th) * (wR(v) - 0.028), wY(v) + 0.004, Math.sin(th) * (wR(v) - 0.028)));
    const noBend = g => { g.deleteAttribute('aBend'); return g; };
    def('dumbo', 0.6, merge([{g: body(bell), m: mtx(0, (top + mb) / 2, 0, Math.PI / 2, 0, 0, 1, 1, top - mb), col: (p, n) => pink(p, 0.66 + 0.1 * p.y - 0.06 * smooth(0.2, -0.6, n.y))},
      {g: web, col: webC, bend: webB},
      {g: SPH, m: mtx(0, mb + 0.03, 0, 0, 0, 0, R0 * 0.94, 0.03, R0 * 0.94), col: (p, n) => pink(p, 0.6)}, {g: SPH_LO, m: mtx(0, mb - 0.008, 0, 0, 0, 0, 0.018, 0.006, 0.018), col: 0x5a2030},   // the underside, and the mouth in the middle of it
      ...Array.from({length: 8}, (_, i) => { const th = i / 8 * TAU, A = arm(th), inward = V(-Math.cos(th), 0, -Math.sin(th));
        return [{g: noBend(tubeAlong(A, 0.02, 0.006, {rings: 14, n: 6})), col: p => pink(p, 0.56), bend: webB},
          ...[0.24, 0.38, 0.52, 0.66, 0.8].flatMap((v, j) => { const P0 = V(Math.cos(th) * (wR(v) - 0.046), wY(v) + 0.004, Math.sin(th) * (wR(v) - 0.046)), s = 0.011 - j * 0.0012;
            return [{g: SPH_LO, m: mtx(P0.x, P0.y, P0.z, 0, 0, 0, s, s * 0.8, s), col: 0xf8e4e0, bend: webB},
              ...[-1, 1].map(sd => { const Q0 = P0.clone().add(V(-Math.sin(th) * sd * 0.014, -0.004, Math.cos(th) * sd * 0.014)).addScaledVector(inward, 0.006);
                return {g: CONE, m: new T.Matrix4().compose(Q0, new T.Quaternion().setFromUnitVectors(V(0, 1, 0), inward.clone().add(V(0, -0.3, 0)).normalize()), V(0.0022, 0.016, 0.0022)), col: 0xeec4c8, bend: webB}; })]; })]; }),
      ...[-1, 1].flatMap(sd => [...eyeParts(sd * 0.19, 0.0, -0.095, 0.046, {d: [sd * 0.75, 0.05, -0.62], iris: 0x2a1018, lid: 0xd88c98}),
        {g: fin3([[0, 0.04], [0.06, 0.075], [0.13, 0.085], [0.19, 0.05], [0.215, 0]], [[0, -0.04], [0.06, -0.07], [0.13, -0.08], [0.19, -0.05], [0.215, 0]], {th: 0.016, n: 14, nc: 8, tip: 0.3}),
          m: side(sd, 0.15, 0.17, 0.02, -0.3), col: (p, n) => pink(p, 0.7 - 0.14 * smooth(0.22, 0.36, Math.abs(p.x))), bend: p => [clamp((Math.abs(p.x) - 0.18) / 0.17, 0.001, 1), 2]}])]),
      animalMat({arms: [0.07, 2.2, 0], rough: 0.42})); }
  /* A deep-sea webbed octopus, the one on the field camera's card: crimson and a little see-through, a bulbous mantle that pales to blue-grey at its tip,
     small eyes, and eight thick arms joined almost to their tips by a deep web whose edge dips between them. A frill of fine cirri runs down both sides of each arm,
     with a row of pale suckers inside. It swims like a jellyfish: the whole umbrella closes and opens (bend code 50). Mantle forward, arms trailing. */
  { const KEYS = [[0, 0.085, 0], [0.18, 0.2, 0.08], [0.36, 0.32, 0.2], [0.56, 0.4, 0.34], [0.76, 0.43, 0.47], [0.9, 0.48, 0.55], [1, 0.56, 0.58]];
    const rC = curve(KEYS.map(k => [k[0], k[1]])), zC = curve(KEYS.map(k => [k[0], k[2]])), at = (t, th, dr = 0) => V(Math.cos(th) * (rC(t) + dr), Math.sin(th) * (rC(t) + dr), zC(t));
    const tAt = p => clamp(p.z / 0.58, 0.001, 1), pulse = p => [tAt(p), 50];
    const red = (p, l) => C.setHSL(0.995, 0.88, l * 0.7).multiplyScalar(0.88 + 0.24 * fbm(p.x * 18, p.y * 18, p.z * 18));
    // the web: round the arm crown and back, its edge scalloped between the arms
    const web = (() => { const NA = 96, NT = 16, pos = [], idx = [];
      for(let i = 0; i <= NT; i++) for(let j = 0; j < NA; j++){ const th = j / NA * TAU, q = th / (Math.PI / 4) % 1, d = Math.abs(q - 0.5) * 2, edge = 0.68 + 0.26 * Math.pow(d, 0.8), P = at(i / NT * edge, th); pos.push(P.x, P.y, P.z); }
      for(let i = 0; i < NT; i++) for(let j = 0; j < NA; j++){ const a = i * NA + j, b = i * NA + (j + 1) % NA, c = a + NA, d = b + NA; idx.push(a, c, b, b, c, d); }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g; })();
    const webC = (p, n) => { const t = tAt(p), out = n.x * p.x + n.y * p.y > 0; return out ? red(p, 0.36 + 0.08 * t) : C.setHSL(0.98, 0.7, 0.26 + 0.1 * t).lerp(C2.set(0x9a6a90), 0.15); };
    const mant = {r: curve([[0, 0.03], [0.07, 0.1], [0.25, 0.145], [0.5, 0.15], [0.75, 0.13], [0.9, 0.105], [1, 0.09]]), w: () => 0.94, h: () => 1.04, n: 26, rings: 30, cap: true};
    const noBend = g => { g.deleteAttribute('aBend'); return g; };
    def('webbedOcto', 1.8, merge([
      {g: body(mant), m: mtx(0, 0, -0.27, 0, 0, 0, 1, 1, 0.46), col: p => red(p, 0.42 + 0.06 * Math.sin(p.z * 40)).lerp(C2.set(0x7080c0), smooth(-0.3, -0.5, p.z) * 0.9), glow: 0.5},
      {g: SPH, m: mtx(0, 0, -0.03, 0, 0, 0, 0.1, 0.095, 0.08), col: p => red(p, 0.4), glow: 0.5},
      ...[-1, 1].flatMap(sd => eyeParts(sd * 0.088, 0.03, -0.05, 0.022, {d: [sd, 0.25, -0.2], iris: 0x1a0c10, lid: 0xb03040})),
      {g: web, col: webC, bend: pulse, glow: 0.4},
      ...Array.from({length: 8}, (_, i) => { const th = i / 8 * TAU, pts = Array.from({length: 9}, (_, k) => at(k / 8, th, 0.012)), inn = V(-Math.cos(th), -Math.sin(th), 0), sd = V(-Math.sin(th), Math.cos(th), 0);
        return [{g: noBend(tubeAlong(pts, 0.05, 0.011, {rings: 24, n: 7})), col: p => red(p, 0.4), bend: pulse, glow: 0.45},
          // cirri down both edges of the arm, and suckers on the inside
          ...Array.from({length: 17}, (_, k) => { const t = 0.12 + k * 0.05, P = at(t, th, 0.012), r = 0.03 * (1 - 0.7 * t);
            return [-1, 1].map(e => { const dir = sd.clone().multiplyScalar(e).addScaledVector(inn, 0.5).normalize();
              return {g: CONE, m: new T.Matrix4().compose(P.clone().addScaledVector(sd, e * r).addScaledVector(inn, r * 0.4), new T.Quaternion().setFromUnitVectors(V(0, 1, 0), dir), V(0.007, 0.04 * (1 - 0.5 * t), 0.007)), col: 0xe8889a, bend: pulse}; }); }),
          ...Array.from({length: 12}, (_, k) => { const t = 0.15 + k * 0.065, P = at(t, th, -0.012), r = 0.012 * (1 - 0.6 * t); return {g: SPH_LO, m: mtx(P.x, P.y, P.z, 0, 0, 0, r, r, r * 0.6), col: 0xf4d2d0, bend: pulse}; })]; })]),
      animalMat({arms: [0.06, 1.1, 0], rough: 0.32, glow: 0.45, glowC: 0xff4058})); }
  /* The death star (Labidiaster), the field camera's sea star: a small orange disc with forty-odd long, thin arms banded orange and cream, furred with tiny pincers,
     each ending in a red eyespot. It lies on the floor with many arms raised and curling, waiting to snatch krill; underneath, two rows of tube feet down every arm.
     Each arm lifts and curls in its own time (bend code 60 to 70: the fraction after 60 is the arm's phase). One unit is its span; it lies in x-z, y up. */
  { const NARM = 42, disc = 0.075;
    const band = (t, k) => { const b = smooth(0.25, 0.75, 0.5 + 0.5 * Math.sin(t * 34 + k)); return C.setHSL(0.045 + 0.02 * hsh(k, 3, 1), 0.85, 0.5).lerp(C2.set(0xf6e2c8), b * 0.55 * smooth(0.05, 0.2, t)); };
    def('deathStar', 1.4, merge([{g: SPH, m: mtx(0, 0.02, 0, 0, 0, 0, disc * 1.2, 0.034, disc * 1.2), col: p => C.setHSL(0.04, 0.8, 0.46 + 0.12 * fbm(p.x * 60, 3, p.z * 60)), glow: 0.05},
      {g: SPH_LO, m: mtx(0.03, 0.05, 0.02, 0, 0, 0, 0.012, 0.005, 0.012), col: 0xf8d8a0},   // the sieve plate
      ...Array.from({length: NARM}, (_, k) => { const th = k / NARM * TAU + 0.04 * Math.sin(k * 7), L = 0.4 + 0.06 * hsh(k, 1, 2), lift = hsh(k, 2, 3), code = 60 + (k * 2.39) % 10;
        const c = Math.cos(th), s = Math.sin(th), at = (r, y) => V(c * r, y, s * r), up = 0.02 + 0.14 * lift, curl = lift > 0.45;
        const pts = [at(disc * 0.8, 0.02), at(disc + L * 0.25, 0.014), at(disc + L * 0.55, 0.014 + up * 0.25), at(disc + L * 0.8, 0.02 + up * 0.75), curl ? at(disc + L * 0.88, 0.04 + up * 1.15) : at(disc + L, 0.02 + up), ...(curl ? [at(disc + L * 0.8, 0.05 + up * 1.3)] : [])];
        const bend = p => [clamp((Math.hypot(p.x, p.z) - disc) / L, 0.001, 1), code], arm = tubeAlong(pts, 0.016, 0.004, {rings: 18, n: 5}); arm.deleteAttribute('aBend');
        const tip = pts[pts.length - 1];
        return [{g: arm, col: (p, n) => band(clamp((Math.hypot(p.x, p.z) - disc) / L, 0, 1), k), bend, glow: 0.04},
          {g: SPH_LO, m: mtx(tip.x, tip.y, tip.z, 0, 0, 0, 0.0065), col: 0xff2a20, glow: 1, bend},   // the eyespot
          ...Array.from({length: 8}, (_, j) => { const r = disc + L * (0.08 + j * 0.085); return [-1, 1].map(e => ({g: CONE, m: mtx(c * r - s * e * 0.005, 0.006, s * r + c * e * 0.005, Math.PI, 0, 0, 0.0025, 0.014, 0.0025), col: 0xffe4c8, bend})); })]; })]),
      animalMat({arms: [0.06, 0.9, 0], rough: 0.6, glow: 1.6, glowC: 0xff3020})); }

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
  /* The sharks of the reef, the sardine run, the Wall and the whale fall (whitetip, copper, whale shark, sleeper): one plan with settings, built like the hammerhead.
     A torpedo body whose snout runs from blunt (snout 0) to pointed (1), five gill slits, eyes, nostrils and a curved mouth underneath, two back fins, pelvic and
     anal fins, swept pectorals, and a tail whose top lobe is the longer one. All sizes are shares of the body's length.
     o: R (girth), snout, w (width against height), d1 and d2 [u, height] (the back fins), anal [u, height] or none, pel [u, size], pec [u, length, sweep],
     tail [height of the top lobe, the bottom lobe's share of it], eye [u, angle round the body, size], gill [u, from angle, to angle, width], mouth (u, or none),
     body (overrides for the body: r, w, h, mod...), back, belly, tip (a colour) and tips {d1, d2, cu, cl, pec: how much of each fin's tip}, band (the pale flank band
     of a copper shark), spots (dark freckles), skin (a colour function that replaces the plain back-over-belly), extras (more parts). */
  const DORS = [[[-0.36, -0.07], [-0.16, 0.36], [0.07, 0.72], [0.29, 1]], [[0.33, -0.07], [0.25, 0.22], [0.22, 0.54], [0.25, 0.83], [0.29, 1]]];
  const SMALL = [[[-0.73, -0.13], [-0.17, 0.67], [0.6, 1], [1.5, 0.4]], [[0.67, -0.13], [0.8, 0.13], [1.13, 0.2], [1.5, 0.4]]];
  const PEC = [[[0, 0.27], [0.38, 0.15], [0.77, -0.19], [1, -0.58]], [[0, -0.31], [0.35, -0.38], [0.73, -0.46], [1, -0.58]]];
  const PEL = [[[0, 0.44], [0.67, 0.11], [1, -0.56]], [[0, -0.44], [0.44, -0.62], [1, -0.56]]];
  const UPL = [[[-0.16, 0.03], [0.12, 0.29], [0.41, 0.65], [0.67, 1]], [[0.08, -0.03], [0.24, 0.2], [0.41, 0.5], [0.51, 0.76], [0.61, 0.82], [0.67, 1]]];
  const LOL = [[[-0.3, -0.04], [0.12, -0.4], [0.4, -0.8], [0.52, -1]], [[0.3, 0], [0.38, -0.3], [0.48, -0.7], [0.52, -1]]];
  const sc = (pts, kx, ky = kx) => pts.map(([x, y]) => [x * kx, y * ky]);
  function sharkGeo(o){
    const R = o.R ?? 0.072, sn = o.snout ?? 0.5, wd = o.w ?? 0.9, k = R / 0.078;
    const b = Object.assign({r: curve([[0, R * (0.12 + 0.2 * (1 - sn))], [0.025, R * (0.56 - 0.2 * sn)], [0.07, R * (0.8 - 0.14 * sn)], [0.14, R * 0.92], [0.24, R * 0.99], [0.34, R], [0.48, R * 0.88], [0.62, R * 0.66], [0.76, R * 0.42], [0.88, R * 0.25], [1, R * 0.15]]),
      w: u => wd + 0.14 * (1 - smooth(0, 0.16, u)) - 0.14 * smooth(0.7, 0.95, u), h: u => 0.84 + 0.12 * smooth(0.05, 0.3, u) + 0.18 * smooth(0.72, 0.96, u), hb: u => 0.72 + 0.14 * smooth(0.05, 0.3, u) + 0.22 * smooth(0.72, 0.96, u),
      dy: u => R * 0.14 * Math.pow(smooth(0.8, 1, u), 1.5), us: t => Math.pow(t, 1.1), n: 20, rings: 46, cap: true}, o.body || {});
    const topY = u => b.r(u) * (b.h ? b.h(u) : 1) + (b.dy ? b.dy(u) : 0), botY = u => -b.r(u) * (b.hb ? b.hb(u) : b.h ? b.h(u) : 1) + (b.dy ? b.dy(u) : 0);
    const back = o.back, belly = o.belly ?? 0xeeece4, tips = o.tips || {}, band = o.band ? z => 0.3 * Math.exp(-Math.pow((z - 0.1) / 0.13, 2)) : () => 0;
    const freckle = p => { if(!o.spots) return 0; const s = 1 / 0.016, x = p.x * s, y = p.y * s, z = p.z * s, xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
      if(hsh(xi, yi + 3, zi) < 0.72) return 0; const dx = x - xi - 0.5, dy = y - yi - 0.5, dz = z - zi - 0.5; return smooth(0.2, 0.12, Math.sqrt(dx * dx + dy * dy + dz * dz)); };
    const skin = o.skin || ((p, n) => { const m = fbm(p.x * 16 / k, p.y * 16 / k, p.z * 16);
      C.set(belly).lerp(C2.set(back), smooth(-0.34, 0.02, n.y - band(p.z) + (m - 0.5) * 0.22));
      if(n.y > -0.25) C.multiplyScalar(1 - 0.45 * freckle(p));
      return C.multiplyScalar(0.9 + 0.2 * fbm(p.x * 40 / k, p.y * 40 / k, p.z * 40)); });
    // a fin's colour: the back's, darker or lighter at its tip; under a pectoral the belly's
    const finC = (tipK, tipAt) => (p, n) => { C.set(back).multiplyScalar(0.8 + 0.2 * fbm(p.x * 30 / k, p.y * 30 / k, p.z * 30)); if(o.tip && tipK) C.lerp(C2.set(o.tip), tipK * tipAt(p)); return C; };
    const [u1, h1] = o.d1, [u2, h2] = o.d2, PF = onBody(b, o.pec[0], -0.62), pl = o.pec[1], sw = o.pec[2] ?? 1, [th, lr] = o.tail, t0 = topY(u1) - 0.12 * h1, ty = b.dy ? b.dy(0.97) : 0;
    const E = onBody(b, o.eye[0], o.eye[1]), G = o.gill || [0.19, -0.8, 0.1, 1];
    const parts = [{g: body(b), col: skin},
      // the first back fin, the second, and the anal fin underneath
      {g: fin3(sc(DORS[0], h1), sc(DORS[1], h1), {th: 0.11 * h1, n: 12}), m: mtx(0, t0, u1 - 0.5, 0, -Math.PI / 2, 0), col: finC(tips.d1, p => smooth(t0 + 0.5 * h1, t0 + 0.72 * h1, p.y))},
      {g: fin3(sc(SMALL[0], h2), sc(SMALL[1], h2), {th: 0.12 * h2, n: 8, nc: 6}), m: mtx(0, topY(u2) - 0.15 * h2, u2 - 0.5, 0, -Math.PI / 2, 0), col: finC(tips.d2, p => smooth(topY(u2) + 0.35 * h2, topY(u2) + 0.6 * h2, p.y))},
      o.anal ? {g: fin3(sc(SMALL[0], o.anal[1]), sc(SMALL[1], o.anal[1]), {th: 0.12 * o.anal[1], n: 8, nc: 6}), m: mtx(0, botY(o.anal[0]) + 0.15 * o.anal[1], o.anal[0] - 0.5, 0, -Math.PI / 2, 0, 1, -1, 1), col: finC(0, () => 0)} : null,
      // pelvic fins, and the long pectorals: the back's colour above, the belly's beneath, tips as asked
      ...[-1, 1].map(sd => { const PP = onBody(b, o.pel[0], -0.9); return {g: fin3(sc(PEL[0], o.pel[1]), sc(PEL[1], o.pel[1]), {th: 0.14 * o.pel[1], n: 6, nc: 6}), m: side(sd, PP.x - 0.004, PP.y, PP.z, 0.7), col: (p, n) => n.y > 0 ? finC(0, () => 0)(p, n) : C.set(belly)}; }),
      ...[-1, 1].map(sd => ({g: fin3(sc(PEC[0], pl, pl * (o.pec[3] ?? 1)), sc(PEC[1], pl, pl * (o.pec[3] ?? 1)).map(([x, y], i, a) => [x, y]), {th: 0.11 * pl, n: 12, curl: 0}), m: side(sd, PF.x - 0.012 * k, PF.y, PF.z, 0.3 + 0.15 * (1 - sw)),
        col: (p, n) => { const tk = smooth(PF.x + 0.6 * pl, PF.x + 0.92 * pl, Math.abs(p.x)); if(n.y > -0.2) return finC(tips.pec, () => tk)(p, n); return C.set(belly).lerp(C2.set(o.tip && tips.pec ? o.tip : back), tk * 0.8); }})),
      // the tail: the top lobe, then the bottom one
      {g: fin3(sc(UPL[0], th), sc(UPL[1], th), {th: 0.06 * th, n: 14}), m: mtx(0, ty, 0.47, 0, -Math.PI / 2, 0), col: finC(tips.cu, p => smooth(ty + 0.62 * th, ty + 0.85 * th, p.y))},
      {g: fin3(sc(LOL[0], th * lr), sc(LOL[1], th * lr), {th: 0.06 * th * lr, n: 9}), m: mtx(0, ty, 0.47, 0, -Math.PI / 2, 0), col: finC(tips.cl, p => smooth(ty - 0.6 * th * lr, ty - 0.9 * th * lr, p.y))},
      // eyes, nostrils, gill slits and the mouth
      ...[-1, 1].flatMap(sd => eyeParts(sd * E.x, E.y, E.z, o.eye[2], {d: [sd, 0.1, -0.3], iris: o.iris ?? 0x9a9466, lo: true})),
      ...[-1, 1].map(sd => { const Nn = onBody(b, 0.03, -0.75); return {g: SPH_LO, m: mtx(sd * Nn.x * 0.8, Nn.y - 0.001, Nn.z, 0, sd * 0.4, 0, 0.0055 * k, 0.0022 * k, 0.003 * k), col: 0x141618}; }),
      ...[-1, 1].flatMap(sd => [0, 1, 2, 3, 4].map(i => lineOn(b, Array.from({length: 4}, (_, j) => { const a = G[1] + (G[2] - G[1]) * j / 3; return [G[0] + i * 0.014 * (G[3] ?? 1) + j * 0.003 * (G[3] ?? 1), sd > 0 ? a : Math.PI - a]; }), 0.0012 * k * (G[3] ?? 1), 0x202428, 0.0006, null, true))),
      o.mouth ? {g: tubeAlong([-1, -0.6, -0.2, 0.2, 0.6, 1].map(q => { const u = o.mouth + 0.032 * q * q, x = q * b.r(o.mouth) * (b.w ? b.w(o.mouth) : 1) * 0.62; return onBody(b, u, -Math.acos(clamp(x / (b.r(u) * (b.w ? b.w(u) : 1)), -1, 1)), 0.0008); }), 0.0024 * k, 0.0024 * k, {rings: 14, n: 4}), col: 0x1a1c20} : null,
      ...(o.extras ? o.extras(b) : [])];
    return merge(parts);
  }
  // the whitetip reef shark: slim, with a short, broad, blunt snout; grey-brown with a few dark freckles, and bright white tips on the first back fin and the top of the tail
  def('whitetip', 1.6, sharkGeo({R: 0.066, snout: 0.12, w: 0.94, d1: [0.4, 0.1], d2: [0.68, 0.038], anal: [0.71, 0.03], pel: [0.57, 0.045], pec: [0.25, 0.11, 0.8], tail: [0.19, 0.42],
    eye: [0.075, 0.22, 0.0075], back: 0x6d6a62, belly: 0xece9e2, tip: 0xf8f8f4, tips: {d1: 1, d2: 0.5, cu: 1}, spots: true, mouth: 0.075}), animalMat({swim: [0.06, 0.9, 4, 0], rough: 0.5}));
  // the copper shark (bronze whaler): a long pointed snout, bronze above with a metallic sheen, a pale band running forward along the flank, dusky fin tips
  def('copperShark', 2.8, sharkGeo({R: 0.072, snout: 0.75, d1: [0.34, 0.1], d2: [0.69, 0.024], anal: [0.71, 0.026], pel: [0.56, 0.05], pec: [0.25, 0.155, 1], tail: [0.22, 0.44],
    eye: [0.085, 0.2, 0.0068], back: 0x8c6c40, belly: 0xf0ebe0, tip: 0x2c2a28, tips: {pec: 0.7, cl: 0.6, d1: 0.3}, band: true, mouth: 0.095}), animalMat({swim: [0.05, 0.9, 5, 0], rough: 0.38, metal: 0.18}));
  // the Pacific sleeper shark: heavy and round, a short rounded snout, tiny eyes, two small low back fins of the same size, no anal fin, and a short tail
  // whose bottom lobe is nearly as big as the top one. Dark grey-brown all over, faintly mottled.
  def('sleeperShark', 4.5, sharkGeo({R: 0.1, snout: 0.02, w: 0.96, d1: [0.5, 0.03], d2: [0.68, 0.03], pel: [0.6, 0.04], pec: [0.23, 0.065, 0.4, 0.6], tail: [0.12, 0.78],
    eye: [0.07, 0.18, 0.004], iris: 0x6a7a7c, back: 0x3a3632, belly: 0x55504a, mouth: 0.07, gill: [0.19, -0.5, 0.2, 0.8],
    skin: (p, n) => C.set(0x57514b).lerp(C2.set(0x34302c), smooth(-0.5, 0.1, n.y)).multiplyScalar(0.78 + 0.34 * fbm(p.x * 22, p.y * 22, p.z * 22) * (0.8 + 0.4 * fbm(p.x * 70, p.y * 70, p.z * 70)))}),
    animalMat({swim: [0.03, 0.9, 1.2, 0], rough: 0.8}));
  /* The whale shark: a wide, flat head with the mouth right across the front, tiny eyes behind its corners, long gill slits, three ridges along each side of the back,
     and a big crescent tail. Dark blue-grey above with a "starry chessboard" of pale spots between thin pale stripes, smaller and closer spots on the head; white below. */
  { const R = 0.085, ridge = (u, a) => { let k = 0; for(const r0 of [0.5, 0.95, 1.38]) for(const sd of [-1, 1]) k += Math.exp(-Math.pow((a - Math.PI / 2 - sd * r0) / 0.055, 2)) * (r0 > 1.3 ? 0.7 : 1);
        return k * smooth(0.14, 0.24, u) * (1 - smooth(0.62, 0.86, u)); };
    const skin = (p,n) => C.set(0xe8ecea).lerp(C2.set(0x385870).multiplyScalar(.88+.26*fbm(p.x*30,p.y*30,p.z*30)),smooth(-.42,-.1,n.y));
    def('whaleShark', 10, sharkGeo({R, w: 1, d1: [0.46, 0.08], d2: [0.7, 0.028], anal: [0.73, 0.024], pel: [0.58, 0.045], pec: [0.25, 0.16, 0.7], tail: [0.22, 0.62],
      eye: [0.045, -0.12, 0.0042], iris: 0x2a2420, gill: [0.155, -1.0, 0.7, 1.3], skin, back: 0x34495c, belly: 0xe8ecea,
      body: {r: curve([[0, R * 0.5], [0.02, R * 0.72], [0.07, R * 0.86], [0.16, R * 0.97], [0.3, R], [0.46, R * 0.9], [0.6, R * 0.72], [0.75, R * 0.46], [0.88, R * 0.26], [1, R * 0.15]]),
        w: u => 1.05 + 0.5 * (1 - smooth(0, 0.22, u)) - 0.16 * smooth(0.7, 0.95, u), h: u => 0.6 + 0.36 * smooth(0, 0.28, u) + 0.2 * smooth(0.72, 0.96, u), hb: u => 0.56 + 0.3 * smooth(0, 0.28, u) + 0.24 * smooth(0.72, 0.96, u),
        mod: (p, u, a, sa, ca) => { const k = ridge(u, a) * R * 0.05; p[0] += ca * k; p[1] += sa * k; }, n: 72, rings: 120},
      extras: b => [{g: SPH, m: mtx(0, -R * 0.12, -0.5 + 0.012, 0, 0, 0, b.r(0.02) * b.w(0.02) * 0.92, R * 0.075, R * 0.3), col: 0x14181e},   // the mouth, right across the front
        {g: SPH_LO, m: mtx(0, -R * 0.12, -0.5 + 0.006, 0, 0, 0, b.r(0.02) * b.w(0.02) * 0.98, R * 0.11, R * 0.2), col: 0xc8d0d4}]}),   // its pale lips
      animalMat({whaleShark:true, swim: [0.045, 0.8, 1.6, 0], rough: 0.46})); }
  // the ocean sunfish: all head and no tail, a tall fin above and below that it sculls side to side
  def('mola', 2.7, fishGeo({r: prof([[0, 0.1], [0.08, 0.27], [0.45, 0.34], [0.8, 0.27], [1, 0.14]]), w: () => 0.3, h: () => 1.15, tail: 'round', tailSize: 0.1, dorsal: [0.72, 0.55, 0.2], anal: [0.72, 0.55, 0.2], pecs: [0.34, 0.09], eyes: [0.13, 0.042, 0.3], rings: 40, n: 22,
    col: (p, n) => { const blot = hsh(Math.floor(p.y * 7 + p.z * 3), 2, Math.floor(p.z * 8)) > 0.62 ? 1 : 0, speck = hsh(Math.floor(p.y * 40), 5, Math.floor(p.z * 40)) > 0.9 ? 1 : 0, rib = 0.5 + 0.5 * Math.sin(p.y * 90 + p.z * 20);
      return C.setHSL(0.6, 0.22, 0.42 - smooth(0, 0.6, n.y) * 0.1 + rib * 0.04 * smooth(0, 0.3, p.z)).lerp(C2.set(0xc8d4dc), Math.min(1, blot * 0.6 + speck * 0.7)).lerp(C2.set(0xe8eef2), smooth(-0.1, -0.38, p.y) * 0.6); }, finCol: 0x5a6a7c,
    extras: [{g: SPH, m: mtx(0, -0.045, -0.5, 0, 0, 0, 0.02, 0.028, 0.03), col: 0xe8c8c0}, {g: SPH_LO, m: mtx(0, -0.045, -0.515, 0, 0, 0, 0.012, 0.016, 0.02), col: 0x3a2a2a}]}),
    animalMat({swim: [0.03, 1, 1.6, 0], rough: 0.6}));

  // a swimming crab: a wide flat shell, claws held up, and hind legs that end in paddles
  def('swimCrab', 0.14, merge([{g: SPH, m: mtx(0, 0, 0, 0, 0, 0, 0.5, 0.13, 0.32), col: (p, n) => n.y > -0.2 ? C.setHSL(0.06 + 0.02 * hsh(Math.floor(p.x * 30), 0, Math.floor(p.z * 30)), 0.95, 0.52) : C.set(0xf6ead2)},
    ...[-1, 1].map(sd => ({g: SPH_LO, m: mtx(sd * 0.16, 0.12, -0.3, 0, 0, 0, 0.05), col: 0x0a0a0a})),
    ...[-1, 1].flatMap((sd, k) => [{g: tubeAlong([V(sd * 0.4, 0, -0.2), V(sd * 0.62, 0.08, -0.5), V(sd * 0.5, 0.3, -0.72)], 0.06, 0.05, {arm: k * 4, rings: 8, n: 5}), col: 0xf08a28},
      {g: CONE, m: mtx(sd * 0.47, 0.42, -0.8, -0.6, 0, sd * 0.2, 0.05, 0.26, 0.05), col: 0xd85a18}]),
    ...[-1, 1].flatMap((sd, k) => [0, 1, 2].map(j => ({g: tubeAlong([V(sd * 0.42, -0.02, -0.02 + j * 0.13), V(sd * 0.75, 0.02, 0.1 + j * 0.2), V(sd * 0.82, -0.3, 0.2 + j * 0.25)], 0.03, 0.008, {arm: k * 4 + j + 1, rings: 8, n: 4}), col: 0xe89a48}))),
    ...[-1, 1].map(sd => ({g: fin([[0, -0.05], [0.3, -0.12], [0.42, 0], [0.3, 0.12], [0, 0.05]]), m: side(sd, 0.4, -0.02, 0.3, 0.5, -0.5), col: 0xf0a860}))]),
    animalMat({arms: [0.08, 7, 0.02], rough: 0.5}));
  // the loggerhead: the same build as the green turtle with a far bigger, blockier head, a red-brown shell that narrows more toward the back, and yellowish skin
  def('loggerhead', 1.1, turtleGeo({shell: [0.045, 0.6, 0.15], ray: 0xa8643a, skin: 0x6e4420, seam: 0xe2c478, under: 0xe6cf8a, head: 1.38, rear: 1.5}), animalMat({flap: [0.38, 1.8, 0.4, 0], rough: 0.65}));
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
      sh.uniforms.uPressure=U.uPressure;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
        attribute float aGlow; uniform float uT, uSway, uSH, uSpd, uPressure; uniform vec3 uNear, uRet, uCur, uSurge; varying float vGlow;`)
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
        mvPosition.xyz += curOff;
        // Reeds bend around the hull while their roots stay fixed.
        if(uSway>0. && uPressure>.01){
          vec3 away=mvPosition.xyz-uNear;
          float k=(1.-smoothstep(2.,14.,length(away)))*uPressure*smoothstep(0.,.38,hh);
          mvPosition.xz+=away.xz/max(1.,length(away.xz))*k*min(2.6,iscl*.34);
          vGlow+=k*.7;
        }
        mvPosition = modelViewMatrix * mvPosition; gl_Position = projectionMatrix * mvPosition;`);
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
    // an animal with moods (the cuttlefish) gets a mood for each one in the herd: set them in userData.moodA and moodB (four numbers each, see animalMat) and mark them needsUpdate
    herd(k, n){ const b = B[k]; let geo = b.geo, A = null, Bm = null;
      if(b.mood){ geo = b.geo.clone(); A = new T.InstancedBufferAttribute(new Float32Array(n * 4), 4); Bm = new T.InstancedBufferAttribute(new Float32Array(n * 4), 4); for(let i = 0; i < n; i++) A.setXYZW(i, 1, 1, 1, 0); geo.setAttribute('aMoodA', A); geo.setAttribute('aMoodB', Bm); }
      const m = new T.InstancedMesh(geo, b.mat, n); m.frustumCulled = false; m.userData.len = b.len; if(A){ m.userData.moodA = A; m.userData.moodB = Bm; } return m; }};
}
