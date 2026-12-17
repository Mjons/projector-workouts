/* Hyperdrive: the ships you can fly, picked from the remote (Ship: Pod racer, Jet Shark, Disco Tub).
   The pod is built by hyperdrive.js; this file builds the other two into the same hull group and swaps them in.
   Hull space: x to the right, y up, z backwards (the nose points at -z). You sit at about y 0.62, z 0.35, so each ship keeps a seat there
   and hides your legs and the machine under it. The three flame plumes belong to hyperdrive.js; each ship says where its nozzles are
   (or hides a plume it has no nozzle for), and the course still sets their length every frame.
     Jet Shark: a great white with two jet engines strapped to its flanks, hot-rod flames down its sides and aviator sunglasses.
       The tail beats faster the faster you go; the jaws snap on every near miss and gape when you boost.
     Disco Tub: a pink claw-foot bathtub full of foam, three striped rockets, a rubber duck figurehead and a mirror ball on a chrome
       pipe that spins and throws coloured light. Bubbles stream off the foam, and the duck quacks on a near miss. */
export const SHIPS = ['pod', 'shark', 'tub'];
export const SHIP_NAMES = {pod: 'Pod racer', shark: 'Jet Shark', tub: 'Disco Tub'};

export function makeShips(T, hull, plumes, podParts, o){
  const TAU = Math.PI * 2, V = (x, y, z) => new T.Vector3(x, y, z), sfx = o.sfx;
  let seed = 4242; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, rr = (a, b) => a + rnd() * (b - a);
  const std = (p) => new T.MeshStandardMaterial(p);
  const canvasTex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t; };
  const add = (g, geo, mat, x, y, z) => { const m = new T.Mesh(geo, mat); m.position.set(x || 0, y || 0, z || 0); g.add(m); return m; };
  const finShape = pts => { const s = new T.Shape(); pts.forEach(([x, y], i) => i ? s.lineTo(x, y) : s.moveTo(x, y)); s.closePath(); return s; };
  const fin = (pts, depth, mat) => { const g = new T.ExtrudeGeometry(finShape(pts), {depth, bevelEnabled: true, bevelThickness: depth * 0.35, bevelSize: 0.04, bevelSegments: 2, curveSegments: 6}); g.translate(0, 0, -depth / 2); return new T.Mesh(g, mat); };
  const mats = o.mats || {};

  /* where each ship's three plumes sit: [x, y, z, width vs the pod's plume] or null (no nozzle there) */
  const POD = plumes.map(p => [p.m.position.x, p.m.position.y, p.m.position.z, 1]);
  const ship = {pod: {g: null, plumes: POD}};

  /* ================= the Jet Shark ================= */
  { const g = new T.Group(); g.name = 'shark';
    // the skin: slate on top, white belly, gills, old scars and hot-rod flames licking back from the jaw
    const skin = canvasTex(1024, 512, (x, W, H) => {
      x.fillStyle = '#f2f0ea'; x.fillRect(0, 0, W, H);
      // u runs round the body (0 and 1 on the back, 0.5 under the belly); v runs from the snout (top of the canvas) to the tail
      const back = (y) => 0.27 + 0.03 * Math.sin(y / H * 22) + 0.02 * Math.sin(y / H * 57);
      const grd = x.createLinearGradient(0, 0, 0, H); grd.addColorStop(0, '#4d5f73'); grd.addColorStop(1, '#3a4656'); x.fillStyle = grd;
      for(const side of [0, 1]){ x.beginPath(); x.moveTo(side * W, 0); for(let y = 0; y <= H; y += 8){ const b = back(y) * W; x.lineTo(side ? W - b : b, y); } x.lineTo(side * W, H); x.closePath(); x.fill(); }
      // flames on both flanks (u 0.25 and 0.75), from behind the jaw back along the body
      for(const cx of [0.25, 0.75]){ for(const [col, sc] of [['#ff3b10', 1], ['#ff9a1a', 0.72], ['#ffe14a', 0.42]]){ x.fillStyle = col; x.beginPath();
        const y0 = H * 0.12, hw = W * 0.085 * sc; x.moveTo(cx * W - hw, y0); x.quadraticCurveTo(cx * W, y0 - H * 0.05 * sc, cx * W + hw, y0);
        const tips = 5; for(let i = 0; i <= tips; i++){ const fx = cx * W + hw - (i / tips) * hw * 2, len = H * (0.22 + 0.16 * ((i * 7) % 3) / 2) * (0.7 + 0.3 * sc);
          x.quadraticCurveTo(fx + hw * 0.25, y0 + len * 0.6, fx - hw * 0.1, y0 + len); x.quadraticCurveTo(fx - hw * 0.25, y0 + len * 0.55, fx - hw * 0.2, y0 + len * 0.3); }
        x.closePath(); x.fill(); } }
      // gill slits just behind the head, and a few scars
      x.strokeStyle = 'rgba(20,26,34,.85)'; x.lineCap = 'round'; x.lineWidth = 7;
      for(const cx of [0.2, 0.8]) for(let i = 0; i < 5; i++){ const y = H * (0.25 + i * 0.03); x.beginPath(); x.moveTo(cx * W - 24, y - 14); x.quadraticCurveTo(cx * W, y + 6, cx * W + 24, y - 14); x.stroke(); }
      x.strokeStyle = 'rgba(235,230,220,.55)'; x.lineWidth = 3;
      for(let i = 0; i < 9; i++){ const sx = rr(0.05, 0.95) * W, sy = rr(0.3, 0.85) * H; x.beginPath(); x.moveTo(sx, sy); x.lineTo(sx + rr(-40, 40), sy + rr(10, 40)); x.stroke(); }
    });
    skin.wrapS = T.RepeatWrapping;
    mats.sharkSkin = std({map: skin, roughness: 0.42, metalness: 0.08});
    mats.sharkFin = std({color: 0x435468, roughness: 0.45, metalness: 0.08});
    mats.sharkMouth = std({color: 0x5a0d18, roughness: 0.7, emissive: 0x240006});
    mats.sharkTooth = std({color: 0xfffaf0, roughness: 0.25, metalness: 0.05});
    mats.shades = std({color: 0x0b0b16, roughness: 0.06, metalness: 0.95, emissive: 0x3a0f68, emissiveIntensity: 0.6});
    mats.gold = std({color: 0xffc23a, roughness: 0.22, metalness: 1.0, emissive: 0x3a2200});
    mats.sharkBelly = std({color: 0xeeeae2, roughness: 0.45});
    mats.jet = std({color: 0xa7b0bd, roughness: 0.3, metalness: 0.55}); mats.jetBand = std({color: 0xff2a3a, roughness: 0.3, metalness: 0.3, emissive: 0x3a0006});
    // the body: a lathe from the tail (z +3.2) to the snout (z -5); u is along the body
    const R = [[0, .16], [.1, .3], [.2, .48], [.3, .66], [.4, .82], [.5, .94], [.6, 1], [.7, .98], [.8, .9], [.87, .76], [.93, .56], [.97, .34], [1, .04]];
    const Z0 = 3.2, ZL = 8.2, prof = R.map(([u, r]) => new T.Vector2(Math.max(0.02, r), (u - 0.5) * ZL));
    const bodyG = new T.LatheGeometry(prof, 28); const body = new T.Mesh(bodyG, mats.sharkSkin);
    body.rotation.x = -Math.PI / 2; body.scale.set(1.05, 1, 0.85); body.position.set(0, 0, Z0 - ZL / 2); g.add(body);
    // a saddle where you sit: a dark seat well with a gold rim, like the pod's cockpit
    const rim = add(g, new T.TorusGeometry(1, 0.07, 8, 28), mats.gold, 0, 0.6, 0.35); rim.rotation.x = Math.PI / 2; rim.scale.set(0.62, 1.25, 1);
    const well = add(g, new T.CircleGeometry(1, 28), std({color: 0x07080c, roughness: 1}), 0, 0.57, 0.35); well.rotation.x = -Math.PI / 2; well.scale.set(0.6, 1.22, 1);
    // the dorsal fin in front of you, swept back like a handlebar
    const dor = fin([[0, 0], [1.7, 0], [1.35, 0.25], [0.55, 0.95], [0.2, 0.8]], 0.12, mats.sharkFin); dor.rotation.y = Math.PI / 2; dor.position.set(0, 0.62, -0.35); g.add(dor);
    // pectoral fins: long, swept, angled down; they flap a little
    const pecs = [-1, 1].map(sd => { const p = new T.Group(); p.position.set(sd * 0.82, -0.3, -1.9); g.add(p);
      const f = fin([[0, 0], [0.9, 0], [1.9, 1.1], [1.6, 1.2], [0.25, 0.55]], 0.08, mats.sharkFin); f.rotation.set(-Math.PI / 2, 0, -Math.PI / 2); f.scale.set(1, sd, 1); p.add(f);
      p.rotation.z = sd * -0.42; return p; });
    // the tail: a short stalk and a big crescent fin that beats side to side
    const tail = new T.Group(); tail.position.set(0, 0.05, 2.9); g.add(tail);
    add(tail, new T.CylinderGeometry(0.14, 0.2, 1.1, 12), mats.sharkFin, 0, 0, 0.4).rotation.x = Math.PI / 2;
    const cf = fin([[0, 0.1], [0.55, -0.05], [1.3, 1.45], [1.0, 1.4], [0.45, 0.45], [0.35, 0.2], [0.9, -0.85], [0.6, -0.8], [0, -0.1]], 0.1, mats.sharkFin);
    cf.rotation.y = -Math.PI / 2; cf.position.set(0, 0, 0.85); tail.add(cf);
    const dor2 = fin([[0, 0], [0.55, 0], [0.5, 0.35], [0.15, 0.3]], 0.06, mats.sharkFin); dor2.rotation.y = Math.PI / 2; dor2.position.set(0, 0.28, 2.6); g.add(dor2);
    // the head: eyes under aviator shades, and a mouth of teeth underneath
    const shades = new T.Group(); g.add(shades);
    for(const sd of [-1, 1]){
      add(g, new T.SphereGeometry(0.09, 10, 8), mats.shades, sd * 0.74, 0.2, -3.9);
      const lens = add(shades, new T.SphereGeometry(1, 16, 10), mats.shades, sd * 0.79, 0.27, -3.92); lens.scale.set(0.07, 0.2, 0.3); lens.rotation.y = sd * 0.35;
      const fr = add(shades, new T.TorusGeometry(1, 0.08, 6, 20), mats.gold, sd * 0.8, 0.27, -3.92); fr.rotation.y = Math.PI / 2 + sd * 0.35; fr.scale.set(0.31, 0.21, 0.5);
    }
    const bridge = add(shades, new T.TorusGeometry(0.78, 0.025, 6, 24, Math.PI * 0.62), mats.gold, 0, -0.04, -3.92); bridge.rotation.z = Math.PI * 0.19;
    for(const sd of [-1, 1]){ const arm = add(shades, new T.CylinderGeometry(0.02, 0.02, 1.0, 6), mats.gold, sd * 0.93, 0.33, -3.42); arm.rotation.x = Math.PI / 2; }
    add(g, new T.SphereGeometry(1, 18, 10), mats.sharkMouth, 0, -0.62, -3.95).scale.set(0.5, 0.14, 0.58);
    const toothG = new T.ConeGeometry(0.055, 0.2, 6);
    const arc = (n, fn) => { for(let i = 0; i < n; i++){ const a = -1.25 + 2.5 * i / (n - 1); fn(Math.sin(a) * 0.46, -3.95 - Math.cos(a) * 0.52, a); } };
    arc(11, (tx, tz) => { const t = add(g, toothG, mats.sharkTooth, tx, -0.62, tz); t.rotation.x = Math.PI; });
    const jaw = new T.Group(); jaw.position.set(0, -0.66, -3.3); g.add(jaw);
    add(jaw, new T.SphereGeometry(1, 18, 10), mats.sharkBelly, 0, -0.1, -0.62).scale.set(0.5, 0.12, 0.62);
    arc(10, (tx, tz) => { add(jaw, toothG, mats.sharkTooth, tx * 0.94, 0.04, tz + 3.3 + 0.03); });
    // two jet engines strapped to the flanks, with fans you can see spinning
    const fans = [];
    for(const sd of [-1, 1]){ const e = new T.Group(); e.position.set(sd * 1.55, -0.12, 0.55); g.add(e);
      add(e, new T.CylinderGeometry(0.4, 0.46, 3.4, 20), mats.jet, 0, 0, 0).rotation.x = Math.PI / 2;
      for(const bz of [-1.15, 0.9]) add(e, new T.TorusGeometry(0.46, 0.06, 6, 22), mats.jetBand, 0, 0, bz);
      const lip = add(e, new T.TorusGeometry(0.47, 0.07, 8, 22), mats.dark || std({color: 0x1a1d26}), 0, 0, -1.72);
      const fan = new T.Group(); fan.position.z = -1.6; e.add(fan); fans.push(fan);
      add(fan, new T.CircleGeometry(0.42, 20), std({color: 0x111318, roughness: 0.6}), 0, 0, 0.02).rotation.y = Math.PI;
      for(let i = 0; i < 9; i++){ const b = add(fan, new T.BoxGeometry(0.06, 0.4, 0.02), mats.chrome, 0, 0, 0); b.rotation.z = i / 9 * TAU; b.translateY(0.2); b.rotation.y = 0.5; }
      add(fan, new T.SphereGeometry(0.12, 10, 8), mats.gold, 0, 0, -0.02);
      add(e, new T.CylinderGeometry(0.32, 0.42, 0.5, 18, 1, true), mats.dark || mats.chrome, 0, 0, 1.9).rotation.x = Math.PI / 2;
      for(const sz of [-0.9, 0.8]){ const st = add(e, new T.BoxGeometry(0.75, 0.12, 0.35), mats.dark || mats.chrome, -sd * 0.55, 0.1, sz); st.rotation.z = sd * 0.2; }
      lip.rotation.y = 0;
    }
    const anim = {tail, pecs, jaw, fans, dor, gape: 0, snapT: 0, phase: 0};
    ship.shark = {g, anim, plumes: [null, [-1.55, -0.12, 2.72, 1.15], [1.55, -0.12, 2.72, 1.15]]};
    hull.add(g); g.visible = false; }

  /* ================= the Disco Tub ================= */
  { const g = new T.Group(); g.name = 'tub';
    mats.tub = std({color: 0xff4fb4, roughness: 0.16, metalness: 0.35, emissive: 0x2a0018});
    mats.tubIn = std({color: 0xfff6fb, roughness: 0.2, metalness: 0.05, side: T.DoubleSide});
    mats.gold = mats.gold || std({color: 0xffc23a, roughness: 0.22, metalness: 1.0, emissive: 0x3a2200});
    mats.foam = std({color: 0xffffff, roughness: 0.9, emissive: 0x6a7f90, emissiveIntensity: 0.35});
    // the tub: a lathe bowl, stretched long; outside pink, inside enamel white, a gold roll-top rim
    const out = [[0.02, -0.58], [0.55, -0.6], [0.86, -0.46], [0.98, -0.1], [1.04, 0.3], [1.08, 0.5]].map(([r, y]) => new T.Vector2(r, y));
    const tub = add(g, new T.LatheGeometry(out, 32), mats.tub, 0, 0, 0.15); tub.scale.set(1, 1, 2);
    const inner = add(g, new T.LatheGeometry([[0.98, 0.5], [0.94, 0.3]].map(([r, y]) => new T.Vector2(r, y)), 32), mats.tubIn, 0, 0, 0.15); inner.scale.set(1, 1, 2);
    const lip = add(g, new T.TorusGeometry(1.04, 0.07, 8, 40), mats.gold, 0, 0.52, 0.15); lip.rotation.x = Math.PI / 2; lip.scale.set(1, 2, 1);
    // the foam: a lid of bubbles, with heaps of it around you
    const foamTex = canvasTex(256, 512, (x, W, H) => { x.fillStyle = '#e8f3ff'; x.fillRect(0, 0, W, H);
      for(let i = 0; i < 380; i++){ const r = rr(4, 22); x.fillStyle = `rgba(${rr(200, 255) | 0},${rr(225, 255) | 0},255,${rr(0.4, 0.9)})`; x.beginPath(); x.arc(rr(0, W), rr(0, H), r, 0, TAU); x.fill();
        x.strokeStyle = 'rgba(160,190,230,.5)'; x.lineWidth = 1.5; x.stroke(); } });
    const lid = add(g, new T.CircleGeometry(0.97, 32), std({map: foamTex, roughness: 0.85, emissive: 0x4a5c6c, emissiveIntensity: 0.5}), 0, 0.4, 0.15); lid.rotation.x = -Math.PI / 2; lid.scale.set(1, 2, 1);
    const blobG = new T.IcosahedronGeometry(1, 1);
    for(let i = 0; i < 16; i++){ const a = rr(0, TAU), rad = rr(0.45, 0.85); const b = add(g, blobG, mats.foam, Math.cos(a) * rad, 0.46 + rr(0, 0.1), 0.15 + Math.sin(a) * rad * 1.8); b.scale.setScalar(rr(0.14, 0.3)); }
    // four golden lion's-paw feet
    for(const fx of [-0.62, 0.62]) for(const fz of [-1.25, 1.5]){ const f = new T.Group(); f.position.set(fx, -0.62, fz); g.add(f);
      add(f, new T.CylinderGeometry(0.1, 0.14, 0.32, 10), mats.gold, 0, 0.05, 0); add(f, new T.SphereGeometry(0.17, 12, 8), mats.gold, 0, -0.16, 0);
      for(let k = 0; k < 3; k++){ const c = add(f, new T.ConeGeometry(0.05, 0.18, 6), mats.gold, (k - 1) * 0.1, -0.24, -0.13); c.rotation.x = -1.2; } }
    // three candy-striped rockets: one either side, a fat one off the back
    const stripes = canvasTex(64, 256, (x, W, H) => { for(let i = 0; i < 8; i++){ x.fillStyle = i % 2 ? '#fff4e6' : '#ff2a3a'; x.fillRect(0, i * H / 8, W, H / 8); }
      x.fillStyle = '#ffd23a'; x.fillRect(0, H * 0.46, W, H * 0.05); });
    mats.rocket = std({map: stripes, roughness: 0.3, metalness: 0.2});
    mats.rocketNose = std({color: 0xffd23a, roughness: 0.2, metalness: 0.8, emissive: 0x2a1800});
    mats.rocketFin = std({color: 0x18c6ff, roughness: 0.3, metalness: 0.5, emissive: 0x00243a});
    const rocket = (x, y, z, len, rad) => { const r = new T.Group(); r.position.set(x, y, z); g.add(r);
      add(r, new T.CylinderGeometry(rad, rad, len, 20), mats.rocket, 0, 0, 0).rotation.x = Math.PI / 2;
      add(r, new T.ConeGeometry(rad, rad * 2.4, 20), mats.rocketNose, 0, 0, -len / 2 - rad * 1.2).rotation.x = -Math.PI / 2;
      add(r, new T.CylinderGeometry(rad * 0.7, rad * 0.95, rad * 0.8, 18, 1, true), mats.dark || mats.rocketNose, 0, 0, len / 2 + rad * 0.4).rotation.x = Math.PI / 2;
      for(let k = 0; k < 3; k++){ const f = fin([[0, 0], [rad * 2.2, 0], [rad * 2.6, rad * 1.6], [rad * 1.6, rad * 1.6]], 0.05, mats.rocketFin); const a = k / 3 * TAU + Math.PI / 2;
        const fg = new T.Group(); fg.rotation.z = a; fg.position.z = len / 2 - rad * 2.2; r.add(fg); f.rotation.y = -Math.PI / 2; f.position.set(0, rad * 0.95, 0); fg.add(f); }
      return r; };
    const rk = [rocket(-1.42, 0.02, 0.45, 3.2, 0.36), rocket(1.42, 0.02, 0.45, 3.2, 0.36), rocket(0, -0.12, 2.6, 1.6, 0.46)];
    for(const sd of [-1, 1]) for(const sz of [-0.5, 1.3]){ const st = add(g, new T.BoxGeometry(0.5, 0.1, 0.22), mats.gold, sd * 1.15, 0.02, sz); st.rotation.z = sd * 0.1; }
    // the rubber duck figurehead
    const duck = new T.Group(); duck.position.set(0, 0.5, -1.82); g.add(duck);
    mats.duck = std({color: 0xffd21a, roughness: 0.35, emissive: 0x3a2a00}); const beakM = std({color: 0xff7a12, roughness: 0.35}), eyeM = std({color: 0x050505, roughness: 0.1});
    add(duck, new T.SphereGeometry(0.42, 18, 12), mats.duck, 0, 0.3, 0).scale.set(1, 0.78, 1.18);
    add(duck, new T.SphereGeometry(0.25, 16, 12), mats.duck, 0, 0.78, -0.22);
    add(duck, new T.ConeGeometry(0.06, 0.25, 4), mats.duck, 0, 0.42, 0.5).rotation.x = -2.2;   /* the tail flick */
    const beak = add(duck, new T.SphereGeometry(0.13, 12, 8), beakM, 0, 0.73, -0.46); beak.scale.set(1.1, 0.42, 1.25);
    for(const sd of [-1, 1]){ add(duck, new T.SphereGeometry(0.045, 8, 6), eyeM, sd * 0.13, 0.86, -0.4); }
    // the mirror ball on a chrome riser, throwing coloured beams
    const pipe = new T.CatmullRomCurve3([V(0, 0.45, 1.95), V(0, 1.6, 2.15), V(0, 2.75, 1.7), V(0, 3.05, 0.95), V(0, 2.95, 0.5)]);
    add(g, new T.TubeGeometry(pipe, 32, 0.05, 8, false), mats.chrome || mats.gold, 0, 0, 0);
    add(g, new T.CylinderGeometry(0.012, 0.012, 0.25, 4), mats.chrome || mats.gold, 0, 2.82, 0.5);
    const tiles = canvasTex(256, 128, (x, W, H) => { const pal = ['#ffffff', '#e8ecff', '#cfd6ff', '#ff4fb4', '#36e7ff', '#ffe14a', '#7dff6a', '#b06aff'];
      for(let i = 0; i < 32; i++) for(let j = 0; j < 16; j++){ x.fillStyle = rnd() < 0.62 ? pal[(rnd() * 3) | 0] : pal[3 + ((rnd() * 5) | 0)]; x.fillRect(i * 8 + 0.5, j * 8 + 0.5, 7, 7); } });
    const ballM = std({map: tiles, emissiveMap: tiles, emissive: 0xffffff, emissiveIntensity: 0.9, metalness: 0.6, roughness: 0.2, flatShading: true});
    const ball = add(g, new T.SphereGeometry(0.4, 20, 12), ballM, 0, 2.45, 0.5);
    const beamM = new T.ShaderMaterial({transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, fog: false,
      uniforms: {uC: {value: new T.Color(1, 1, 1)}, uA: {value: 0.22}},
      vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'uniform vec3 uC; uniform float uA; varying vec2 vU; void main(){ float a = clamp(vU.y, 0.0, 1.0); a = a * a; gl_FragColor = vec4(uC * a * uA, a * uA); }'});
    const beamG = new T.ConeGeometry(0.55, 4.2, 12, 1, true); beamG.translate(0, -2.1, 0);   /* apex at the ball, opening away from it */
    const beams = new T.Group(); beams.position.copy(ball.position); g.add(beams);
    const BEAM_C = [0xff3bd0, 0x29e6ff, 0xffe14a, 0x6bff5a, 0xa46bff];
    BEAM_C.forEach((c, i) => { const m = beamM.clone(); m.uniforms.uC.value = new T.Color(c); const b = new T.Mesh(beamG, m); b.renderOrder = 7;
      const arm = new T.Group(); arm.rotation.y = i / BEAM_C.length * TAU; arm.add(b); b.rotation.set(0, 0, 0.95 + (i % 2) * 0.25); beams.add(arm); });
    // bubbles drifting up off the foam and away behind you
    const bubM = std({color: 0xcff4ff, roughness: 0.05, metalness: 0.4, transparent: true, opacity: 0.45, emissive: 0x35507a, emissiveIntensity: 0.6, depthWrite: false});
    const bubG = new T.SphereGeometry(1, 10, 8), bubbles = [];
    for(let i = 0; i < 18; i++){ const b = add(g, bubG, bubM, 0, 0, 0); b.renderOrder = 4; const st = {m: b}; bubbles.push(st); }
    const resetBub = (st, fresh) => { st.m.position.set(rr(-0.8, 0.8), 0.5, 0.15 + rr(-1.6, 1.6)); st.vy = rr(0.8, 2.2); st.vz = rr(2, 5); st.vx = rr(-0.8, 0.8); st.r = rr(0.06, 0.16); st.age = fresh ? rr(0, 2) : 0; };
    bubbles.forEach(b => resetBub(b, true));
    const anim = {ball, ballM, beams, duck, rockets: rk, bubbles, resetBub, quackT: 0};
    ship.tub = {g, anim, plumes: [[0, -0.12, 3.77, 1.15], [-1.42, 0.02, 2.33, 0.95], [1.42, 0.02, 2.33, 0.95]]};
    hull.add(g); g.visible = false; }

  /* ================= switching and moving ================= */
  const widths = [1, 1, 1];
  let kind = 'pod';
  function set(k){
    if(!ship[k]) k = 'pod'; if(k === kind) return; kind = k;
    for(const p of podParts) p.visible = k === 'pod';
    for(const id of SHIPS) if(ship[id].g) ship[id].g.visible = id === k;
    ship[k].plumes.forEach((q, i) => { const p = plumes[i]; if(!p) return; const on = !!q; p.m.visible = on; if(p.glow) p.glow.visible = on; if(!on) return;
      p.m.position.set(q[0], q[1], q[2]); if(p.glow){ p.glow.position.set(q[0], q[1], q[2] - 0.05); p.glow.scale.multiplyScalar(q[3] / widths[i]); } widths[i] = q[3]; });
  }
  function snap(){
    if(kind === 'shark') ship.shark.anim.snapT = 0.45;
    if(kind === 'tub'){ const a = ship.tub.anim; a.quackT = 0.5; if(sfx) try{ sfx.play('quack', {n: 2, vol: 0.8}); }catch(e){} }
  }
  // every frame, after the course has set the plumes' length: widen them for this ship's nozzles and move the ship's parts
  function tick(dt, t, info){
    set(info.kind || 'pod');
    plumes.forEach((p, i) => { if(widths[i] !== 1){ p.m.scale.x *= widths[i]; p.m.scale.y *= widths[i]; } });
    const sp = Math.max(0, info.speed || 0), boosting = !!info.boosting;
    if(kind === 'shark'){ const a = ship.shark.anim;
      a.phase += dt * (2.2 + Math.min(sp, 300) / 28) * (boosting ? 1.4 : 1);
      a.tail.rotation.y = Math.sin(a.phase) * 0.38; a.tail.position.x = Math.sin(a.phase - 0.6) * 0.06;
      a.pecs.forEach((p, i) => { p.rotation.x = Math.sin(t * 1.7 + i) * 0.06; });
      a.snapT = Math.max(0, a.snapT - dt);
      const want = a.snapT > 0 ? (a.snapT > 0.3 ? 0.62 : 0) : boosting ? 0.42 : 0.05 + 0.04 * Math.sin(t * 2.3);
      a.gape += (want - a.gape) * Math.min(1, dt * (a.snapT > 0 ? 22 : 6)); a.jaw.rotation.x = -a.gape;
      for(const f of a.fans) f.rotation.z += dt * (6 + sp * 0.4);
      a.dor.visible = !info.fp;   /* in first person the fin would sit right in front of your eyes */
    } else if(kind === 'tub'){ const a = ship.tub.anim;
      a.ball.rotation.y += dt * (1.6 + (boosting ? 3 : 0)); a.beams.rotation.y += dt * (1.1 + (boosting ? 2.4 : 0));
      const beat = 0.5 + 0.5 * Math.sin(t * TAU * 2.1); a.ballM.emissiveIntensity = 0.6 + beat * (boosting ? 1.4 : 0.8);
      a.beams.children.forEach((arm, i) => { const m = arm.children[0].material; m.uniforms.uA.value = (0.1 + 0.16 * (0.5 + 0.5 * Math.sin(t * 5 + i * 1.7))) * (boosting ? 1.6 : 1); });
      a.quackT = Math.max(0, a.quackT - dt); const q = a.quackT > 0 ? Math.sin(a.quackT * 40) * 0.25 : 0;
      a.duck.rotation.set(Math.sin(t * 2.4) * 0.08 + q, Math.sin(t * 1.3) * 0.12, Math.sin(t * 3.1) * 0.06); a.duck.position.y = 0.5 + Math.abs(Math.sin(t * 2.4)) * 0.05;
      a.rockets.forEach((r, i) => { r.rotation.z = Math.sin(t * 31 + i * 2) * 0.012 * (1 + (boosting ? 1 : 0)); });
      for(const b of a.bubbles){ b.age += dt; const p = b.m.position; p.y += b.vy * dt; p.z += b.vz * dt * (1 + sp / 120); p.x += b.vx * dt;
        const s = b.r * Math.min(1, b.age * 3) * (1 + Math.min(b.age, 1.5) * 0.3); b.m.scale.setScalar(s);
        if(p.y > 3.4 || p.z > 3.6) a.resetBub(b, false); }   /* gone before they reach the chase camera, 7 m behind */
    }
  }
  return {set, snap, tick, get kind(){ return kind; }, groups: {shark: ship.shark.g, tub: ship.tub.g}};
}
