/* The International Space Station of Prism Run, going round the living Earth.
   Built here in code from its real layout, in metres: the 108 m truss with its eight solar wings and six roll-out arrays, the white radiators,
   the American, European and Japanese modules in front, the Russian ones behind, the Cupola, the robot arm and the ships docked to it.
   One mesh, one material: the solar cells, quilted blankets, metal panels and foil are drawn in the shader.
   It flies as the real one does: belly to the Earth, the truss across its path, the solar wings turning to follow the sun (the alpha joint
   on the truss, the beta joint on each wing; both are done in the vertex shader). One sun lights it; the Earth lights its underside;
   in the Earth's shadow it goes red, then dark, with only its windows lit.
   Not to scale with the Earth: at true size it would be 4 mm across here. "size" is its width in world units; "alt" is its height over the ground.
   makeStation({T, size, center, earthR, alt, period, normal, sunDir, at0}) gives
     {group, pos, size, radius, tris, uniforms, at0, day, hide(h), aim(angle, secs), flash(secs), update(dt, cam), axes(out), point(name, out), cupola, dispose()} */
export function makeStation({T, size, center, earthR, alt, period, normal, sunDir, at0}){
  const TAU = Math.PI * 2, YT = 5.2, SPAN = 109, V3 = (x, y, z) => new T.Vector3(x, y, z);
  /* ---------- the mesh builder ---------- */
  const P = [], N = [], UV = [], MA = [], JO = [];
  let mat = 0, tint = 1, jo = [0, 0, 0];
  const set = (m, t) => { mat = m; tint = t ?? 1; }, joint = (a, b, x) => { jo = [a || 0, b || 0, x || 0]; };
  const tv = V3(), tn = V3(), NM = new T.Matrix3();
  function vert(m, x, y, z, nx, ny, nz, u, v){ tv.set(x, y, z); tn.set(nx, ny, nz); if(m){ tv.applyMatrix4(m); tn.applyMatrix3(NM).normalize(); }
    P.push(tv.x, tv.y, tv.z); N.push(tn.x, tn.y, tn.z); UV.push(u, v); MA.push(mat, tint, 0); JO.push(jo[0], jo[1], jo[2]); }
  const use = m => { if(m) NM.getNormalMatrix(m); return m; };
  // a frame at p whose +y runs along d; roll turns it about that line
  const X = V3(), Y = V3(), Z = V3();
  function fr(px, py, pz, dx, dy, dz, roll){ Y.set(dx, dy, dz).normalize(); X.set(1, 0, 0); if(Math.abs(Y.x) > 0.9) X.set(0, 0, 1); Z.crossVectors(X, Y).normalize(); X.crossVectors(Y, Z).normalize();
    if(roll){ X.applyAxisAngle(Y, roll); Z.applyAxisAngle(Y, roll); } return new T.Matrix4().makeBasis(X, Y, Z).setPosition(px, py, pz); }
  // a flat four-cornered piece; corners anticlockwise seen from the front
  function quad(m, a, b, c, d, n, uv){ use(m); const q = [a, b, c, a, c, d], w = uv ? [uv[0], uv[1], uv[2], uv[0], uv[2], uv[3]] : null;
    for(let i = 0; i < 6; i++) vert(m, q[i][0], q[i][1], q[i][2], n[0], n[1], n[2], w ? w[i][0] : 0, w ? w[i][1] : 0); }
  // a box about (cx, cy, cz); the uv on every face is in metres
  function box(cx, cy, cz, sx, sy, sz, m){ const x = sx / 2, y = sy / 2, z = sz / 2; let M = null; if(m){ M = m.clone().multiply(new T.Matrix4().makeTranslation(cx, cy, cz)); cx = cy = cz = 0; }
    const f = (a, b, c, d, n, w, h) => quad(M, a, b, c, d, n, [[0, 0], [w, 0], [w, h], [0, h]]);
    f([cx - x, cy - y, cz + z], [cx + x, cy - y, cz + z], [cx + x, cy + y, cz + z], [cx - x, cy + y, cz + z], [0, 0, 1], sx, sy);
    f([cx + x, cy - y, cz - z], [cx - x, cy - y, cz - z], [cx - x, cy + y, cz - z], [cx + x, cy + y, cz - z], [0, 0, -1], sx, sy);
    f([cx + x, cy - y, cz + z], [cx + x, cy - y, cz - z], [cx + x, cy + y, cz - z], [cx + x, cy + y, cz + z], [1, 0, 0], sz, sy);
    f([cx - x, cy - y, cz - z], [cx - x, cy - y, cz + z], [cx - x, cy + y, cz + z], [cx - x, cy + y, cz - z], [-1, 0, 0], sz, sy);
    f([cx - x, cy + y, cz + z], [cx + x, cy + y, cz + z], [cx + x, cy + y, cz - z], [cx - x, cy + y, cz - z], [0, 1, 0], sx, sz);
    f([cx - x, cy - y, cz - z], [cx + x, cy - y, cz - z], [cx + x, cy - y, cz + z], [cx - x, cy - y, cz + z], [0, -1, 0], sx, sz); }
  // a body of revolution along the frame's +y: prof is [[y, r], ...]; the ends are closed
  function lathe(m, prof, seg, v0){ use(m); seg = seg || 20; const rm = Math.max(...prof.map(p => p[1]));
    for(let k = 0; k < prof.length - 1; k++){ const [y0, r0] = prof[k], [y1, r1] = prof[k + 1], dy = y1 - y0, sl = dy === 0 ? (r0 > r1 ? 1e3 : -1e3) : (r0 - r1) / dy, il = 1 / Math.hypot(1, sl);
      for(let i = 0; i < seg; i++){ const a0 = i / seg * TAU, a1 = (i + 1) / seg * TAU, c0 = Math.cos(a0), s0 = Math.sin(a0), c1 = Math.cos(a1), s1 = Math.sin(a1), u0 = i / seg * TAU * rm, u1 = (i + 1) / seg * TAU * rm, va = (v0 || 0) + y0, vb = (v0 || 0) + y1;
        const A = () => vert(m, c0 * r0, y0, s0 * r0, c0 * il, sl * il, s0 * il, u0, va), B = () => vert(m, c0 * r1, y1, s0 * r1, c0 * il, sl * il, s0 * il, u0, vb),
          C = () => vert(m, c1 * r1, y1, s1 * r1, c1 * il, sl * il, s1 * il, u1, vb), D = () => vert(m, c1 * r0, y0, s1 * r0, c1 * il, sl * il, s1 * il, u1, va);
        if(r1 > 0.001){ A(); B(); C(); } if(r0 > 0.001){ A(); C(); D(); } } }
    const cap = (y, r, s) => { if(r < 0.02) return; for(let i = 0; i < seg; i++){ const a0 = i / seg * TAU, a1 = (i + 1) / seg * TAU; const e = [[0, 0], [Math.cos(a0) * r, Math.sin(a0) * r], [Math.cos(a1) * r, Math.sin(a1) * r]]; if(s > 0) e.reverse();
      for(const q of e) vert(m, q[0], y, q[1], 0, s, 0, q[0] + rm, q[1] + rm); } };
    cap(prof[0][0], prof[0][1], -1); cap(prof[prof.length - 1][0], prof[prof.length - 1][1], 1); }
  // a strut between two points
  function strut(a, b, r, seg){ const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], l = Math.hypot(dx, dy, dz); const m = fr(a[0], a[1], a[2], dx, dy, dz); use(m); seg = seg || 4;
    for(let i = 0; i < seg; i++){ const a0 = (i + 0.5) / seg * TAU, a1 = (i + 1.5) / seg * TAU, c0 = Math.cos(a0), s0 = Math.sin(a0), c1 = Math.cos(a1), s1 = Math.sin(a1);
      vert(m, c0 * r, 0, s0 * r, c0, 0, s0, 0, 0); vert(m, c0 * r, l, s0 * r, c0, 0, s0, 0, l); vert(m, c1 * r, l, s1 * r, c1, 0, s1, 1, l);
      vert(m, c0 * r, 0, s0 * r, c0, 0, s0, 0, 0); vert(m, c1 * r, l, s1 * r, c1, 0, s1, 1, l); vert(m, c1 * r, 0, s1 * r, c1, 0, s1, 1, 0); } }
  // a flat panel in the frame m: across x (centred), along y from 0 to h, its front toward +z
  function panel(m, w, h, u0){ quad(m, [-w / 2, 0, 0], [w / 2, 0, 0], [w / 2, h, 0], [-w / 2, h, 0], [0, 0, 1], [[u0 || 0, 0], [(u0 || 0) + w, 0], [(u0 || 0) + w, h], [u0 || 0, h]]); }
  // a round flat piece (a window, a fan-shaped solar array), its front toward the frame's +y
  function disc(m, r, seg){ use(m); for(let i = 0; i < seg; i++){ const a0 = i / seg * TAU, a1 = (i + 1) / seg * TAU; vert(m, 0, 0, 0, 0, 1, 0, 0, 0); vert(m, Math.cos(a1) * r, 0, Math.sin(a1) * r, 0, 1, 0, (i + 1) / seg, r); vert(m, Math.cos(a0) * r, 0, Math.sin(a0) * r, 0, 1, 0, i / seg, r); } }
  // an open lattice along x from x0 to x1: four longerons, and a frame and four diagonals in every bay
  function lattice(x0, x1, hy, hz, bays, cy, cz, r){ cy = cy ?? YT; cz = cz || 0; r = r || 0.11; const c = [[hy, hz], [hy, -hz], [-hy, -hz], [-hy, hz]], L = (x1 - x0) / bays;
    for(const [y, z] of c) strut([x0, cy + y, cz + z], [x1, cy + y, cz + z], r * 1.25);
    for(let i = 0; i <= bays; i++){ const x = x0 + L * i; for(let k = 0; k < 4; k++){ const a = c[k], b = c[(k + 1) % 4]; strut([x, cy + a[0], cz + a[1]], [x, cy + b[0], cz + b[1]], r);
      if(i < bays){ const fl = (i + k) % 2; strut([x + (fl ? L : 0), cy + a[0], cz + a[1]], [x + (fl ? 0 : L), cy + b[0], cz + b[1]], r * 0.8); } } } }

  /* ---------- materials (the numbers are read in the fragment shader) ---------- */
  const WHITE = 0, CELL = 1, RAD = 2, METAL = 3, FOIL = 4, DARK = 5, GLASS = 6, RUS = 7, ROSA = 8, TRUSS = 9, RCELL = 10, SOY = 11, LAMP = 12;
  const points = {};

  /* ---------- the truss ---------- */
  joint();
  // the middle (S0) and the two segments that carry the big radiators (S1, P1), then the stubs up to the alpha joints (S3, P3)
  set(TRUSS, 0.62); box(0, YT, 0, 40.8, 2.5, 3.2);   // the closed core: boxes of gear, drawn in the shader
  set(TRUSS, 1); lattice(-23.2, 23.2, 1.75, 2.25, 20);
  set(WHITE, 0.95); box(0, YT - 1.9, -2.5, 46, 0.25, 0.5);   // the rail of the mobile transporter along the front
  set(TRUSS, 0.8); for(const sx of [-1, 1]){ box(sx * 1.3, 3.05, 1.5, 0.4, 1.9, 0.4); box(sx * 1.3, 3.05, -1.5, 0.4, 1.9, 0.4); }   // the struts down to Destiny
  for(const sx of [-1, 1]){
    // the alpha joint: a wheel on the truss; everything beyond it turns
    set(METAL, 0.9); lathe(fr(sx * 23.3, YT, 0, sx, 0, 0), [[0, 2.5], [0.25, 2.75], [0.95, 2.75], [1.2, 2.5]], 24); set(DARK); lathe(fr(sx * 23.55, YT, 0, sx, 0, 0), [[0, 2.78], [0.7, 2.78]], 24);
    // spare-part pallets above and below, and the tanks and boxes on the radiator segments
    set(WHITE, 0.9); box(sx * 20.6, YT + 3.3, 0.2, 3.6, 0.3, 4.6); box(sx * 20.6, YT - 3.3, -0.2, 3.6, 0.3, 4.6); box(sx * 20.6, YT + 2.4, 0, 0.4, 1.6, 0.4); box(sx * 20.6, YT - 2.4, 0, 0.4, 1.6, 0.4);
    const bits = [[19.6, 4.2, 1.2, 1.3, 1.5, 1.5, FOIL], [21.4, 4.1, -1.1, 1.5, 1.3, 1.6, WHITE], [21.2, 4.0, 1.4, 1.1, 1.1, 1.2, DARK], [19.8, 4.3, -1.2, 1.2, 1.6, 1.2, WHITE],
      [19.7, -4.1, 0.9, 1.4, 1.3, 1.8, WHITE], [21.5, -4.2, -0.6, 1.3, 1.5, 1.4, FOIL], [20.5, -4.0, -1.6, 1.0, 1.1, 1.0, DARK], [21.3, -4.0, 1.5, 1.2, 1.2, 1.2, WHITE]];
    for(const b of bits){ set(b[6], 0.9); box(sx * b[0], YT + b[1], b[2], b[3], b[4], b[5]); }
    set(WHITE, 1); lathe(fr(sx * 12.4, YT + 1.6, 1.0, sx, 0, 0), [[0, 0], [0.5, 0.75], [2.6, 0.75], [3.1, 0]], 12); lathe(fr(sx * 9.2, YT + 1.6, -0.8, sx, 0, 0), [[0, 0], [0.4, 0.6], [1.8, 0.6], [2.2, 0]], 12);   // ammonia and nitrogen tanks
    set(FOIL, 0.9); box(sx * 16.2, YT + 1.7, 0.6, 1.8, 1.0, 1.6); set(WHITE, 0.85); box(sx * 7.4, YT - 1.7, 1.0, 1.6, 0.9, 1.5); box(sx * 14.5, YT - 1.75, -0.7, 2.2, 1.0, 1.4);
    // the three big radiators on each side, folded like a screen, reaching aft
    for(let k = 0; k < 3; k++){ const x = sx * (9.7 + k * 3.75), m = new T.Matrix4().makeBasis(V3(-1, 0, 0), V3(0, 0, 1), V3(0, 1, 0)).setPosition(x, YT + 0.1, 3.0);
      set(RAD, 1); panel(m, 3.35, 22.6); set(TRUSS, 0.9); box(x, YT + 0.1, 2.7, 3.5, 0.5, 0.7); set(WHITE, 0.8); strut([x - 1.3, YT - 0.15, 3], [x - 1.3, YT - 0.15, 25.6], 0.07); strut([x + 1.3, YT - 0.15, 3], [x + 1.3, YT - 0.15, 25.6], 0.07); }
    set(TRUSS, 0.85); box(sx * 13.45, YT + 0.1, 2.5, 11.4, 1.1, 0.8);   // the beam the radiators hang from
  }
  // the particle detector (a big silver drum) on the starboard side, a spare pallet on the port side
  set(METAL, 1); lathe(fr(17.2, YT + 2.2, 0, 0, 1, 0), [[0, 1.5], [0.4, 1.9], [2.2, 1.9], [2.7, 1.2]], 10); set(WHITE, 0.9); box(17.2, YT + 5.1, 0, 2.2, 0.4, 2.2);
  set(WHITE, 0.9); box(-17.0, YT + 2.3, 0, 3.2, 0.3, 3.8); set(FOIL, 0.9); box(-17.5, YT + 3.0, 0.8, 1.3, 1.1, 1.4); set(DARK); box(-16.3, YT + 2.9, -0.9, 1.1, 0.9, 1.2);

  // beyond the alpha joints: the frames that carry the wings (S4, S5, S6 and P4, P5, P6)
  const WINGS = [];
  for(const sx of [-1, 1]){ joint(1, 0, 0);
    set(TRUSS, 1); lattice(sx * 24.5, sx * 51.2, 1.5, 1.5, 12);
    for(const wx of [31, 46.8]){ const x = sx * wx;
      set(TRUSS, 0.6); box(x, YT, 0, 5.4, 2.6, 2.6);   // the electronics box under each pair of wings
      set(WHITE, 0.95); box(x - 1.5, YT, 1.5, 1.6, 1.6, 0.5); box(x + 1.5, YT, 1.5, 1.6, 1.6, 0.5); box(x - 1.5, YT, -1.5, 1.6, 1.6, 0.5); box(x + 1.5, YT, -1.5, 1.6, 1.6, 0.5);   // batteries
      // its own small radiator, away from the sun
      const m = new T.Matrix4().makeBasis(V3(1, 0, 0), V3(0, 0, -1), V3(0, 1, 0)).setPosition(x + sx * 3.6, YT, -1.8); set(RAD, 1); panel(m, 3.3, 13.2); set(WHITE, 0.8); strut([x + sx * 3.6, YT - 0.2, -1.5], [x + sx * 3.6, YT - 0.2, -15], 0.08);
      for(const up of [1, -1]) WINGS.push({x, up, rosa: !(sx === 1 && wx > 40 && up === -1) && !(sx === -1 && wx > 40 && up === 1)}); } }
  // a solar wing: two blankets either side of a mast, 35 m long; six of the eight carry a newer roll-out array in front
  for(const w of WINGS){ joint(1, 1, w.x); const u = w.up, y0 = YT + u * 1.3;
    set(METAL, 0.9); lathe(fr(w.x, y0, 0, 0, u, 0), [[0, 0.75], [0.9, 0.75], [1.0, 0.5], [2.4, 0.5]], 10);   // the beta joint and the mast's canister
    set(TRUSS, 1.05); box(w.x, y0 + u * 19.2, 0, 0.42, 33.8, 0.42);   // the mast
    set(WHITE, 0.9); box(w.x, y0 + u * 2.7, 0, 11.6, 0.5, 0.6); box(w.x, y0 + u * 36.0, 0, 11.6, 0.3, 0.35);   // the boxes the blankets unfolded from, and the bar at the tip
    set(CELL, 1); for(const s of [-1, 1]){ const m = new T.Matrix4().makeBasis(V3(u, 0, 0), V3(0, u, 0), V3(0, 0, 1)).setPosition(w.x + s * 3.45, y0 + u * 3.0, 0); panel(m, 4.6, 32.9, s * u > 0 ? 5 : 0); }
    if(w.rosa){ const tip = 0.14, m = new T.Matrix4().makeBasis(V3(u, 0, 0), V3(0, u * Math.cos(tip), Math.sin(tip)), V3(0, -u * Math.sin(tip), Math.cos(tip))).setPosition(w.x, y0 + u * 4.2, 1.1);
      set(ROSA, 1); panel(m, 6.0, 18.6); set(WHITE, 0.9); for(const s of [-1, 1]) strut([w.x + s * 3.1, y0 + u * 4.2, 1.1], [w.x + s * 3.1, y0 + u * (4.2 + 18.6 * Math.cos(tip)), 1.1 + 18.6 * Math.sin(tip)], 0.11);
      box(w.x, y0 + u * 4.0, 1.0, 6.6, 0.45, 0.45); strut([w.x, y0 + u * 2.2, 0.3], [w.x, y0 + u * 4.0, 1.0], 0.12); } }
  joint();

  /* ---------- the modules ---------- */
  const AX = {z: [0, 0, 1], zn: [0, 0, -1], x: [1, 0, 0], xn: [-1, 0, 0], y: [0, 1, 0], yn: [0, -1, 0]};
  const mod = (x, y, z, ax, prof, m, t, seg) => { set(m, t); const d = AX[ax]; lathe(fr(x, y, z, d[0], d[1], d[2]), prof, seg || 22); };
  const can = (len, r, e) => [[0, r * 0.55], [e ?? 0.45, r], [len - (e ?? 0.45), r], [len, r * 0.55]];   // a module: a drum with coned ends
  // a window: a dark round pane that glows at night
  const pane = (x, y, z, dx, dy, dz, r) => { set(GLASS, 1); disc(fr(x, y, z, dx, dy, dz), r, 8); };
  // Destiny (the US lab) under the middle of the truss, Harmony in front of it, Unity behind
  mod(0, 0, -4.25, 'z', can(8.5, 2.15), METAL, 1); pane(0, -2.17, 0.5, 0, -1, 0, 0.3);
  mod(0, 0, -11.7, 'z', can(7.2, 2.2), METAL, 1.04); mod(0, 0, 4.55, 'z', can(5.5, 2.28), METAL, 0.97);
  // the docking adapters (dark cones) and the ships: a crew capsule on the front, a cargo one on top
  const dragon = (x, y, z, ax) => { mod(x, y, z, ax, [[0, 0.6], [0.5, 0.75], [3.6, 1.85], [4.4, 1.85]], WHITE, 1.08, 18); const d = AX[ax]; set(WHITE, 0.95); lathe(fr(x + d[0] * 4.4, y + d[1] * 4.4, z + d[2] * 4.4, d[0], d[1], d[2]), [[0, 1.85], [3.7, 1.85]], 18);
    set(ROSA, 1); const m = fr(x + d[0] * 4.45, y + d[1] * 4.45, z + d[2] * 4.45, d[0], d[1], d[2]); use(m); for(let i = 0; i < 9; i++){ const a0 = i / 18 * TAU, a1 = (i + 1) / 18 * TAU, r = 1.87, c0 = Math.cos(a0), s0 = Math.sin(a0), c1 = Math.cos(a1), s1 = Math.sin(a1);
      vert(m, c0 * r, 0, s0 * r, c0, 0, s0, 0, 0); vert(m, c0 * r, 3.6, s0 * r, c0, 0, s0, 0, 3.6); vert(m, c1 * r, 3.6, s1 * r, c1, 0, s1, 0.6, 3.6); vert(m, c0 * r, 0, s0 * r, c0, 0, s0, 0, 0); vert(m, c1 * r, 3.6, s1 * r, c1, 0, s1, 0.6, 3.6); vert(m, c1 * r, 0, s1 * r, c1, 0, s1, 0.6, 0); } };
  mod(0, 0, -11.7, 'zn', [[0, 1.25], [1.6, 0.85], [2.3, 0.85]], DARK, 1, 14); dragon(0, 0, -14.0, 'zn');
  mod(0, 2.1, -8.1, 'y', [[0, 1.25], [1.6, 0.85], [2.3, 0.85]], DARK, 1, 14); dragon(0, 4.4, -8.1, 'y');
  // Columbus to starboard, Kibo to port with its store room on top and its open-air porch at the end
  mod(2.1, 0, -8.1, 'x', can(7.0, 2.24), METAL, 1.02); set(WHITE, 0.9); box(9.6, 0.4, -8.1, 0.9, 1.6, 2.6); set(FOIL, 0.9); box(9.5, -1.2, -7.4, 0.8, 1.0, 1.2);
  mod(-2.1, 0, -8.1, 'xn', can(11.2, 2.2), METAL, 1.06); mod(-5.6, 2.0, -8.1, 'y', can(4.3, 2.15), METAL, 1.0); pane(-12.6, 0.5, -10.32, 0, 0, -1, 0.3); pane(-11.4, 0.5, -10.32, 0, 0, -1, 0.3);
  set(WHITE, 0.92); box(-16.4, -0.3, -9.6, 5.6, 0.9, 4.6); const porch = [[-14.6, 0.75, -10.6, 1.4, 1.2, 1.6, FOIL], [-16.4, 0.7, -10.9, 1.3, 1.1, 1.2, WHITE], [-18.1, 0.8, -10.4, 1.3, 1.3, 1.5, METAL], [-15.0, 0.7, -8.4, 1.5, 1.1, 1.4, WHITE], [-17.4, 0.75, -8.3, 1.6, 1.2, 1.3, FOIL], [-16.0, -1.3, -9.8, 1.6, 1.1, 1.5, DARK], [-18.0, -1.25, -9.0, 1.2, 1.0, 1.4, WHITE]];
  for(const b of porch){ set(b[6], 0.95); box(b[0], b[1], b[2], b[3], b[4], b[5]); }
  set(WHITE, 1); strut([-12.6, 2.1, -9.3], [-15.6, 4.6, -10.6], 0.16, 6); strut([-15.6, 4.6, -10.6], [-19.2, 2.2, -9.8], 0.14, 6);   // Kibo's own small arm
  // off Unity: the airlock to starboard with its gas tanks, Tranquility to port with the Cupola underneath, the inflated room and the store room
  mod(2.2, 0, 7.3, 'x', [[0, 1.3], [0.4, 2.0], [3.0, 2.0], [3.3, 1.0], [5.6, 1.0], [5.8, 0.6]], WHITE, 1.0, 18);
  for(const [dy, dz] of [[1.5, 1.6], [1.5, -1.6], [-1.5, 1.6], [-1.5, -1.6]]) mod(3.0, dy * 1.15, 7.3 + dz * 1.15, 'x', [[0, 0], [0.45, 0.6], [1.1, 0.6], [1.55, 0]], WHITE, 1.1, 10);
  mod(-2.2, 0, 7.3, 'xn', can(6.8, 2.24), METAL, 1.0);
  mod(-7.0, -2.15, 7.3, 'yn', [[0, 1.5], [0.5, 1.5], [1.4, 0.75]], METAL, 0.8, 6); { set(GLASS, 1); disc(fr(-7.0, -3.57, 7.3, 0, -1, 0), 0.72, 12);   // the Cupola: six windows round one
    for(let i = 0; i < 6; i++){ const a = (i + 0.5) / 6 * TAU, c = Math.cos(a), s = Math.sin(a), m = fr(-7.0 + c * 1.14, -3.02, 7.3 + s * 1.14, c * 0.77, -0.64, s * 0.77); disc(m, 0.42, 6); } }
  points.cupola = [-7.0, -3.7, 7.3];
  mod(-6.8, 0, 9.5, 'z', [[0, 0.8], [0.5, 1.6], [3.6, 1.6], [4.0, 0.9]], WHITE, 1.06, 16);   // the inflated room
  mod(-6.8, 0, 5.1, 'zn', can(6.6, 2.28), METAL, 1.03);   // the store room
  // the block on top of Unity with the dish
  set(WHITE, 0.82); box(0, 4.2, 7.3, 3.6, 3.8, 3.6); set(DARK); box(0, 4.6, 5.45, 1.6, 1.4, 0.2); set(FOIL, 0.9); box(-1.85, 4.4, 7.3, 0.2, 1.8, 1.8); set(FOIL, 0.9); box(1.2, 6.4, 7.6, 1.0, 0.6, 1.0); set(WHITE, 1); strut([-0.8, 6.1, 8.2], [-0.8, 9.6, 8.6], 0.14, 6); lathe(fr(-0.8, 9.6, 8.6, 0.2, 0.5, 0.85), [[0, 0.15], [0.35, 0.95], [0.4, 0.95]], 14);
  // a cargo ship under Unity, with its two round solar fans
  mod(0, -2.2, 7.3, 'yn', [[0, 0.7], [0.3, 1.53], [5.0, 1.53], [5.2, 1.3], [6.4, 1.3], [6.6, 0.7]], METAL, 1.1, 18);
  for(const s of [-1, 1]){ set(WHITE, 0.9); strut([s * 1.3, -8.0, 7.3], [s * 3.0, -8.2, 7.3], 0.08); set(CELL, 1); disc(fr(s * 4.9, -8.2, 7.3, 0, -0.3, -0.95), 1.9, 10); }

  /* ---------- the Russian half ---------- */
  mod(0, 0, 10.05, 'z', [[0, 1.25], [1.6, 0.85], [2.3, 0.85]], DARK, 1, 14);
  // Zarya, with its folded wings; Rassvet below it
  mod(0, 0, 12.3, 'z', [[0, 0.9], [0.5, 1.1], [1.5, 1.35], [2.3, 2.05], [9.6, 2.05], [10.2, 1.5], [12.2, 1.5], [12.6, 1.1]], RUS, 1.0);
  for(const s of [-1, 1]){ set(RCELL, 0.8); box(s * 3.9, 0, 17.6, 3.4, 0.25, 3.3); set(RUS, 0.8); strut([s * 2.0, 0, 17.6], [s * 2.3, 0, 17.6], 0.2); }
  mod(0, -1.9, 14.2, 'yn', [[0, 0.9], [0.5, 1.17], [5.2, 1.17], [5.8, 0.7]], RUS, 1.05, 16);
  // Zvezda: a ball of ports, a narrow work room, a wide one, and wings 30 m across
  mod(0, 0, 24.9, 'z', [[0, 0.6], [0.35, 1.0], [1.1, 1.1], [1.9, 1.0], [2.3, 0.75]], RUS, 1.0, 16);
  mod(0, 0, 27.2, 'z', [[0, 0.9], [0.3, 1.45], [3.6, 1.45], [4.4, 2.05], [8.6, 2.05], [9.0, 1.1], [10.6, 1.0]], RUS, 0.96);
  for(const s of [-1, 1]){ set(RUS, 0.8); strut([s * 2.0, 0, 33.6], [s * 3.2, 0, 33.6], 0.16); const m = new T.Matrix4().makeBasis(V3(0, 0.35, 0.94), V3(s, 0, 0), V3(0, 0.94 * s, -0.35 * s)).setPosition(s * 3.2, 0, 33.6); set(RCELL, 1); panel(m, 3.0, 11.8); }
  for(const [z, a] of [[28.3, 0.6], [29.6, 2.4], [32.8, 1.1], [34.3, 3.9], [33.5, 5.2]]){ const r = z < 31 ? 1.47 : 2.07; pane(Math.cos(a) * r, Math.sin(a) * r, z, Math.cos(a), Math.sin(a), 0, 0.17); }
  // a small module and a crew ship above, the big lab and the ball of ports below, and a cargo ship on the tail
  const soyuz = (x, y, z, ax) => { const d = AX[ax]; mod(x, y, z, ax, [[0, 0.4], [0.3, 0.9], [1.2, 1.1], [2.1, 0.9], [2.4, 0.6]], SOY, 1.0, 14); mod(x + d[0] * 2.4, y + d[1] * 2.4, z + d[2] * 2.4, ax, [[0, 0.6], [0.5, 0.95], [2.0, 1.1], [2.2, 1.1]], SOY, 1.15, 14);
    mod(x + d[0] * 4.6, y + d[1] * 4.6, z + d[2] * 4.6, ax, [[0, 1.1], [1.6, 1.1], [2.6, 1.36], [2.7, 0.9]], WHITE, 0.85, 14);
    const px = d[0] ? [0, 0, 1] : [1, 0, 0]; for(const s of [-1, 1]){ const c = [x + d[0] * 5.6 + px[0] * s * 1.1, y + d[1] * 5.6 + px[1] * s * 1.1, z + d[2] * 5.6 + px[2] * s * 1.1];
      const m = new T.Matrix4().makeBasis(V3(d[0], d[1], d[2]), V3(px[0] * s, px[1] * s, px[2] * s), V3().crossVectors(V3(d[0], d[1], d[2]), V3(px[0] * s, px[1] * s, px[2] * s))).setPosition(c[0], c[1], c[2]); set(RCELL, 1); panel(m, 1.4, 4.2); } };
  mod(0, 1.0, 26.0, 'y', [[0, 0.8], [0.4, 1.27], [3.6, 1.27], [4.0, 0.7]], RUS, 1.05, 14); soyuz(0, 5.0, 26.0, 'y');
  mod(0, -1.0, 26.0, 'yn', [[0, 0.9], [0.5, 1.45], [3.5, 1.45], [4.4, 2.05], [11.6, 2.05], [12.4, 1.2], [13.0, 1.0]], RUS, 1.02);
  for(const s of [-1, 1]){ set(RUS, 0.8); strut([s * 2.0, -10.6, 26.0], [s * 3.0, -10.6, 26.0], 0.15); const m = new T.Matrix4().makeBasis(V3(0, 0.5, 0.87), V3(s, 0, 0), V3(0, 0.87 * s, -0.5 * s)).setPosition(s * 3.0, -10.6, 26.0); set(RCELL, 1); panel(m, 2.6, 9.6); }
  set(WHITE, 1); strut([1.2, -6.0, 24.3], [3.4, -9.5, 22.2], 0.13, 6); strut([3.4, -9.5, 22.2], [1.4, -13.0, 23.6], 0.13, 6);   // the European arm on the lab
  mod(0, -14.0, 26.0, 'yn', [[0, 0.8], [0.5, 1.45], [1.65, 1.65], [2.8, 1.45], [3.3, 0.8]], RUS, 1.08, 16); soyuz(0, -17.3, 26.0, 'yn');
  soyuz(0, -7.7, 14.2, 'yn'); soyuz(0, 0, 37.8, 'z');

  /* ---------- the robot arm, standing on the front of the truss ---------- */
  set(WHITE, 0.95); box(4.6, YT - 1.7, -3.0, 2.2, 1.0, 1.4);
  { const a = [4.6, YT - 1.2, -3.6], b = [5.6, 11.4, -8.6], c = [1.5, 8.6, -14.8], d = [0.9, 6.8, -15.4]; set(WHITE, 1.05); strut(a, b, 0.19, 8); strut(b, c, 0.19, 8); strut(c, d, 0.16, 8);
    set(METAL, 0.9); for(const p of [a, b, c]) lathe(fr(p[0] - 0.4, p[1], p[2], 1, 0, 0), [[0, 0.32], [0.8, 0.32]], 8); set(DARK); lathe(fr(d[0], d[1], d[2], -0.3, -0.9, -0.3), [[0, 0.26], [0.6, 0.3]], 8); }
  // lamps for the hail: a white flash at each end of the truss and along the modules
  set(LAMP, 1); for(const p of [[-51.6, YT, 0], [51.6, YT, 0], [0, 0, -22.4], [0, 0, 45.2], [0, YT + 1.6, 0], [0, -2.5, -8.1], [-19.4, 0, -9.6], [0, -24.8, 26]]) box(p[0], p[1], p[2], 0.7, 0.7, 0.7);
  points.walk = [9.5, YT - 1.75, -2.3]; points.arm = [0.9, 6.8, -15.4];

  const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(P, 3)); geo.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); geo.setAttribute('uv', new T.Float32BufferAttribute(UV, 2));
  geo.setAttribute('aM', new T.Float32BufferAttribute(MA, 3)); geo.setAttribute('aJ', new T.Float32BufferAttribute(JO, 3)); geo.boundingSphere = new T.Sphere(V3(0, 0, 8), 68);
  const tris = P.length / 9;

  /* ---------- the material ---------- */
  const U = {uSun: {value: V3().copy(sunDir).normalize()}, uSunCol: {value: V3(1, 1, 1)}, uEarth: {value: V3(0, -1, 0)}, uShine: {value: 1}, uNight: {value: 0}, uFlash: {value: 0}, uAlpha: {value: 0}, uBeta: {value: 0}, uT: {value: 0}, uFill: {value: 1}};
  const mtl = new T.ShaderMaterial({uniforms: U, side: T.DoubleSide,
    vertexShader: `attribute vec3 aM; attribute vec3 aJ; uniform float uAlpha, uBeta; varying vec3 vN; varying vec3 vW; varying vec3 vP; varying vec2 vUv; varying vec3 vM;
      void main(){ vec3 p = position, n = normal; vP = position; vUv = uv; vM = aM;
        if(aJ.y > 0.5){ float c = cos(uBeta), s = sin(uBeta); p.x -= aJ.z; p.xz = vec2(p.x * c + p.z * s, -p.x * s + p.z * c); p.x += aJ.z; n.xz = vec2(n.x * c + n.z * s, -n.x * s + n.z * c); }
        if(aJ.x > 0.5){ float c = cos(uAlpha), s = sin(uAlpha); p.y -= ${YT.toFixed(2)}; p.yz = vec2(p.y * c - p.z * s, p.y * s + p.z * c); p.y += ${YT.toFixed(2)}; n.yz = vec2(n.y * c - n.z * s, n.y * s + n.z * c); }
        vN = normalize(mat3(modelMatrix) * n); vec4 w = modelMatrix * vec4(p, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform vec3 uSun, uSunCol, uEarth; uniform float uShine, uNight, uFlash, uT, uFill; varying vec3 vN; varying vec3 vW; varying vec3 vP; varying vec2 vUv; varying vec3 vM;
      float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), f.x), mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), f.x), f.y); }
      // a line at every whole number of x, w wide (in x), fading to its average when it gets finer than the pixels
      float ln(float x, float w){ float d = fwidth(x), f = abs(fract(x - 0.5) - 0.5), l = 1.0 - smoothstep(w, w + d * 1.5, f); return mix(l, min(1.0, 2.0 * w), smoothstep(0.3, 0.9, d)); }
      float grid(vec2 p, float w){ return max(ln(p.x, w), ln(p.y, w)); }
      void main(){ float id = floor(vM.x + 0.5), tint = vM.y; bool front = gl_FrontFacing; vec3 N = normalize(vN) * (front ? 1.0 : -1.0), L = normalize(uSun), V = normalize(cameraPosition - vW), E = normalize(uEarth);
        vec3 alb = vec3(0.5); float spec = 0.2, shin = 16.0, through = 0.0; vec3 glow = vec3(0.0), sc = vec3(1.0);
        if(id < 0.5){   // white cloth
          float q = grid(vUv / 0.9, 0.035); alb = vec3(0.6, 0.6, 0.58) * (1.0 - 0.28 * q) * (0.93 + 0.14 * vn(vUv * 2.3)); spec = 0.12; shin = 10.0; }
        else if(id < 1.5){   // the old solar wings: dark blue cells on the sun side, copper where the light comes through the back
          float cells = grid(vUv / vec2(0.575, 1.03), 0.045), fine = grid(vUv / vec2(0.19, 0.2575), 0.06), gap = ln(vUv.x / 2.3, 0.012);
          if(front){ alb = mix(vec3(0.016, 0.026, 0.075), vec3(0.2, 0.13, 0.06), max(cells * 0.4, fine * 0.14)) * (0.8 + 0.4 * h21(floor(vUv / vec2(0.575, 1.03)))); alb = mix(alb, vec3(0.3, 0.22, 0.12), gap); spec = 0.8; shin = 300.0; sc = vec3(0.75, 0.85, 1.0); }
          else { alb = vec3(0.46, 0.15, 0.022) * (1.0 - 0.5 * max(cells, fine * 0.5)) * (0.85 + 0.3 * h21(floor(vUv / vec2(0.575, 1.03)) + 7.0)); through = 1.0; spec = 0.5; shin = 14.0; sc = vec3(1.0, 0.7, 0.4); } }
        else if(id < 2.5){   // radiators: white, folded like a screen
          float k = vUv.y / 2.825, fold = mod(floor(k), 2.0) * 2.0 - 1.0; vec3 Tn = normalize(dFdx(vW) * dFdx(vUv.y) + dFdy(vW) * dFdy(vUv.y) + 1e-9); N = normalize(N + Tn * fold * 0.2 * (front ? 1.0 : -1.0));
          alb = vec3(0.66, 0.67, 0.67) * (1.0 - 0.45 * ln(k, 0.014)) * (1.0 - 0.1 * ln(vUv.x / 0.42, 0.06)) * (1.0 + 0.05 * fold); spec = 0.25; shin = 22.0; }
        else if(id < 3.5){   // bare metal modules: panels of shielding
          vec2 c = vUv / vec2(1.15, 1.3); float seam = grid(c, 0.014), r = h21(floor(c)); alb = vec3(0.42, 0.43, 0.45) * (0.93 + 0.12 * r) * (1.0 - 0.32 * seam) * (0.95 + 0.1 * vn(vUv * 5.0)); alb *= 1.0 + 0.5 * ln(vUv.y / 3.9 + 0.2, 0.05); spec = 0.7; shin = 26.0; }
        else if(id < 4.5){   // gold foil, crinkled
          vec2 e = vec2(vn(vUv * 9.0) - vn(vUv * 9.0 + vec2(0.31, 0.0)), vn(vUv * 9.0) - vn(vUv * 9.0 + vec2(0.0, 0.31))); N = normalize(N + (normalize(cross(N, vec3(0.3, 0.9, 0.2))) * e.x + normalize(cross(N, vec3(0.9, 0.1, 0.4))) * e.y) * 1.6);
          alb = vec3(0.62, 0.38, 0.07); spec = 1.3; shin = 20.0; sc = vec3(1.0, 0.75, 0.35); }
        else if(id < 5.5){ alb = vec3(0.03, 0.03, 0.035); spec = 0.5; shin = 50.0; }   // dark
        else if(id < 6.5){ alb = vec3(0.02, 0.025, 0.035); spec = 1.2; shin = 90.0; glow = vec3(1.0, 0.72, 0.38) * (0.12 + 1.5 * uNight + 3.0 * uFlash); }   // windows
        else if(id < 7.5){   // the Russian modules: grey-green cloth, patched
          float q = grid(vUv / 0.62, 0.03), r = h21(floor(vUv / vec2(1.86, 1.24))); alb = mix(vec3(0.47, 0.46, 0.4), vec3(0.34, 0.35, 0.29), step(0.75, r)) * (1.0 - 0.16 * q) * (0.82 + 0.36 * vn(vUv * 2.1)); alb *= 1.0 + 0.6 * ln(vUv.y / 2.9 + 0.3, 0.04); spec = 0.1; shin = 8.0; }
        else if(id < 8.5){   // the roll-out arrays: almost black in front, pale behind
          if(front){ alb = vec3(0.008, 0.012, 0.035) + vec3(0.05, 0.07, 0.12) * grid(vUv / vec2(1.0, 0.62), 0.03); spec = 0.9; shin = 300.0; sc = vec3(0.7, 0.8, 1.0); }
          else { alb = vec3(0.42, 0.43, 0.46) * (1.0 - 0.4 * grid(vUv / vec2(1.0, 0.62), 0.04)); spec = 0.3; } }
        else if(id < 9.5){   // the truss: white frames, and boxes of gear where it is closed
          vec2 c = vUv / vec2(1.7, 1.25); float r = h21(floor(c) + 3.0), r2 = h21(floor(c) + 11.0), edge = grid(c, 0.05);
          alb = mix(vec3(0.52), r2 > 0.5 ? vec3(0.07) : vec3(0.5, 0.31, 0.07), step(0.62, r) * step(tint, 0.78)) * (1.0 - 0.55 * edge * step(tint, 0.78)); spec = 0.3; shin = 14.0; }
        else if(id < 10.5){   // the Russian wings
          if(front){ alb = mix(vec3(0.015, 0.03, 0.11), vec3(0.2, 0.2, 0.22), grid(vUv / vec2(0.5, 0.74), 0.05)); spec = 0.8; shin = 300.0; sc = vec3(0.7, 0.8, 1.0); } else { alb = vec3(0.2, 0.2, 0.19) * (1.0 - 0.4 * grid(vUv / vec2(0.5, 0.74), 0.06)); } }
        else if(id < 11.5){ float q = grid(vUv / 0.5, 0.05); alb = vec3(0.1, 0.105, 0.085) * (1.0 - 0.3 * q) * (0.85 + 0.3 * vn(vUv * 4.0)); spec = 0.15; shin = 8.0; }   // the crew ships' dark blankets
        else { alb = vec3(0.3); glow = vec3(1.0, 0.97, 0.9) * (6.0 * uFlash + 0.05); }   // lamps
        alb *= tint;
        float nl = max(dot(N, L), 0.0), es = smoothstep(-0.55, 1.0, dot(N, E));
        vec3 H = normalize(L + V); float sp = pow(max(dot(N, H), 0.0), shin) * spec * step(0.0, dot(N, L));
        float fres = pow(1.0 - max(dot(N, V), 0.0), 4.0);
        vec3 c = alb * (uSunCol * nl * 1.45 + vec3(0.2, 0.27, 0.4) * es * uShine + vec3(0.006, 0.008, 0.014) * (0.4 + es) + vec3(0.045, 0.035, 0.07) * uFill * (0.25 + 0.75 * uSunCol.r)) + uSunCol * sc * sp;
        // the sun through the back of a solar wing: it glows like stained glass
        c += through * alb * uSunCol * max(dot(-N, L), 0.0) * 1.0;
        // the Earth mirrored in the shiny things
        c += vec3(0.1, 0.17, 0.3) * uShine * fres * step(0.6, spec) * smoothstep(-0.2, 0.6, dot(reflect(-V, N), E)) * 0.6;
        gl_FragColor = vec4(c + glow, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`});
  const mesh = new T.Mesh(geo, mtl), group = new T.Group(), body = new T.Group(); body.add(mesh); body.scale.setScalar(size / SPAN); group.add(body);
  // seen from far off it is a spark: the sun on a hectare of glass and foil
  const sparkTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.12, 'rgba(255,255,255,0.55)'); gr.addColorStop(0.35, 'rgba(255,255,255,0.12)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t; })();
  const spark = new T.Sprite(new T.SpriteMaterial({map: sparkTex, color: 0xfff4e0, transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false})); spark.scale.setScalar(size * 1.5); group.add(spark);

  /* ---------- the orbit ---------- */
  const R0 = earthR + alt, NN = V3().copy(normal).normalize(), A = V3(), B = V3(), vel = V3(), zen = V3(), xx = V3(), tmp = V3(), tmp2 = V3(), M4 = new T.Matrix4(), Qi = new T.Quaternion(), pos = group.position;
  if(Math.abs(NN.x) > 0.9) A.set(0, 1, 0).addScaledVector(NN, -NN.y).normalize(); else A.set(1, 0, 0).addScaledVector(NN, -NN.x).normalize(); B.crossVectors(NN, A).normalize();   // A to B is anticlockwise seen from the normal's tip: the way the Earth turns
  const O = {a: at0 || 0, rate: 1, target: null, eta: 0, clock: 0, day: 1, flash: 0, hidden: false};
  function place(){ const a = O.a; zen.copy(A).multiplyScalar(Math.cos(a)).addScaledVector(B, Math.sin(a)); vel.copy(A).multiplyScalar(-Math.sin(a)).addScaledVector(B, Math.cos(a)); pos.copy(center).addScaledVector(zen, R0);
    // x: starboard, along the truss; y: away from the Earth; z: aft
    tmp.copy(vel).negate(); xx.crossVectors(zen, tmp).normalize(); M4.makeBasis(xx, zen, tmp); body.quaternion.setFromRotationMatrix(M4); }
  place();
  /* ---------- the view from inside the Cupola: a frame to hold in front of the camera (the camera looks along its own -z) ---------- */
  const cupola = (() => { const p = [], c = [], g = new T.Group(); g.visible = false;
    const FRAME = [0.026, 0.028, 0.033], LIP = [0.13, 0.145, 0.17], SEAL = [0.2, 0.075, 0.04], BLUE = [0.03, 0.13, 0.42], GREY = [0.3, 0.3, 0.31], TAPE = [0.7, 0.3, 0.03];
    const pt = (v, col, k) => { p.push(v.x, v.y, v.z); const f = k ?? 1; c.push(col[0] * f, col[1] * f, col[2] * f); };
    const q4 = (a, b, cc, d, col, k) => { for(const v of [a, b, cc, a, cc, d]) pt(v, col, k); };
    const bx = (o, ax, ay, az, col) => { const cn = []; for(let i = 0; i < 8; i++) cn.push(o.clone().addScaledVector(ax, i & 1 ? 1 : -1).addScaledVector(ay, i & 2 ? 1 : -1).addScaledVector(az, i & 4 ? 1 : -1));
      for(const [a, b, cc, d, k] of [[0, 1, 3, 2, 0.7], [4, 5, 7, 6, 1], [0, 1, 5, 4, 0.8], [2, 3, 7, 6, 1.15], [0, 2, 6, 4, 0.9], [1, 3, 7, 5, 0.9]]) q4(cn[a], cn[b], cn[cc], cn[d], col, k); };
    const ZF = -1.5, ZN = -0.28, R1 = 1.16, R2 = 3.5, RW = 0.64, hexR = a => R1 * Math.cos(Math.PI / 6) / Math.cos((((a - Math.PI / 2) % (Math.PI / 3)) + Math.PI / 3) % (Math.PI / 3) - Math.PI / 6);
    // the far wall round the big round window, the window's rim and its seal
    for(let i = 0; i < 48; i++){ const a0 = i / 48 * TAU, a1 = (i + 1) / 48 * TAU, e = (a, r, z) => V3(Math.cos(a) * r, Math.sin(a) * r, z);
      q4(e(a0, RW, ZF), e(a1, RW, ZF), e(a1, hexR(a1), ZF), e(a0, hexR(a0), ZF), FRAME, 1.1); q4(e(a0, RW, ZF), e(a1, RW, ZF), e(a1, RW, ZF - 0.16), e(a0, RW, ZF - 0.16), LIP, 0.8 + 0.5 * Math.max(0, Math.sin(a0 + 0.6)));
      q4(e(a0, RW, ZF - 0.16), e(a1, RW, ZF - 0.16), e(a1, RW - 0.045, ZF - 0.16), e(a0, RW - 0.045, ZF - 0.16), SEAL); q4(e(a0, RW + 0.05, ZF + 0.004), e(a1, RW + 0.05, ZF + 0.004), e(a1, RW + 0.075, ZF + 0.004), e(a0, RW + 0.075, ZF + 0.004), GREY, 0.5); }
    for(let i = 0; i < 24; i++){ const a = (i + 0.5) / 24 * TAU, o = V3(Math.cos(a) * (RW + 0.14), Math.sin(a) * (RW + 0.14), ZF + 0.012); bx(o, V3(0.016, 0, 0), V3(0, 0.016, 0), V3(0, 0, 0.008), [0.2, 0.2, 0.21]); }
    // six sloping walls, a window in each
    for(let i = 0; i < 6; i++){ const a0 = Math.PI / 2 + i * Math.PI / 3, a1 = a0 + Math.PI / 3, v0 = V3(Math.cos(a0) * R1, Math.sin(a0) * R1, ZF), v1 = V3(Math.cos(a1) * R1, Math.sin(a1) * R1, ZF), w0 = V3(Math.cos(a0) * R2, Math.sin(a0) * R2, ZN), w1 = V3(Math.cos(a1) * R2, Math.sin(a1) * R2, ZN);
      const at = (u, t) => v0.clone().lerp(v1, u).lerp(w0.clone().lerp(w1, u), t), L = t => v0.clone().lerp(w0, t).distanceTo(v1.clone().lerp(w1, t)), mu = t => 0.115 / L(t), T0 = 0.085, T1 = 0.8;
      const nrm = V3().crossVectors(v1.clone().sub(v0), w0.clone().sub(v0)).normalize(); if(nrm.z < 0) nrm.negate(); const out = nrm.clone().multiplyScalar(-0.13), sh = 0.75 + 0.35 * Math.max(0, Math.sin(a0 + 1.2));
      const h00 = at(mu(T0), T0), h10 = at(1 - mu(T0), T0), h01 = at(mu(T1), T1), h11 = at(1 - mu(T1), T1);
      q4(at(0, 0), at(1, 0), h10, h00, FRAME, sh); q4(h01, h11, at(1, 1), at(0, 1), FRAME, sh * 0.6); q4(at(0, 0), h00, h01, at(0, 1), FRAME, sh * 0.85); q4(h10, at(1, 0), at(1, 1), h11, FRAME, sh * 0.85);
      const hs = [h00, h10, h11, h01]; for(let k = 0; k < 4; k++){ const a = hs[k], b = hs[(k + 1) % 4]; q4(a, b, b.clone().add(out), a.clone().add(out), LIP, 0.7 + 0.25 * k);
        const mid = h00.clone().add(h10).add(h11).add(h01).multiplyScalar(0.25), ia = a.clone().add(out).lerp(mid.clone().add(out), 0.035), ib = b.clone().add(out).lerp(mid.clone().add(out), 0.035); q4(a.clone().add(out), b.clone().add(out), ib, ia, SEAL); }
      // a rib up the middle of each mullion, and bolts' worth of tape here and there
      const m0 = v0.clone().add(nrm.clone().multiplyScalar(0.02)), m1 = w0.clone(), dir = m1.clone().sub(m0).normalize(), side = V3().crossVectors(dir, V3(0, 0, 1)).normalize();
      bx(m0.clone().lerp(m1, 0.5), dir.clone().multiplyScalar(m0.distanceTo(m1) / 2), side.clone().multiplyScalar(0.03), V3(0, 0, 0.035), GREY.map(x => x * 0.45));
      for(let b = 1; b < 9; b++) for(const sd of [-1, 1]) bx(m0.clone().lerp(m1, b / 9.5).addScaledVector(side, sd * 0.075).add(V3(0, 0, 0.012)), dir.clone().multiplyScalar(0.012), side.clone().multiplyScalar(0.012), V3(0, 0, 0.008), [0.17, 0.17, 0.18]);
      if(i % 2) bx(m0.clone().lerp(m1, 0.2 + 0.03 * i).add(V3(0, 0, 0.05)), dir.clone().multiplyScalar(0.035), side.clone().multiplyScalar(0.03), V3(0, 0, 0.008), TAPE); }
    // handrails low down, and a camera on an arm reaching in from the top right
    for(const sx of [-1, 1]){ const a = V3(sx * 1.25, -0.95, -1.18), b = V3(sx * 1.75, -1.3, -0.82), d = b.clone().sub(a).normalize(), sd = V3().crossVectors(d, V3(0, 0, 1)).normalize();
      bx(a.clone().lerp(b, 0.5).add(V3(0, 0, 0.12)), d.clone().multiplyScalar(0.34), sd.clone().multiplyScalar(0.022), V3(0, 0, 0.022), BLUE); bx(a.clone().add(V3(0, 0, 0.06)), d.clone().multiplyScalar(0.02), sd.clone().multiplyScalar(0.02), V3(0, 0, 0.07), GREY); bx(b.clone().add(V3(0, 0, 0.06)), d.clone().multiplyScalar(0.02), sd.clone().multiplyScalar(0.02), V3(0, 0, 0.07), GREY); }
    { const a = V3(2.3, 1.5, -0.6), b = V3(1.25, 0.82, -1.05), d = b.clone().sub(a).normalize(), sd = V3().crossVectors(d, V3(0, 0, 1)).normalize(), up = V3().crossVectors(sd, d);
      bx(a.clone().lerp(b, 0.5), d.clone().multiplyScalar(a.distanceTo(b) / 2), sd.clone().multiplyScalar(0.03), up.clone().multiplyScalar(0.03), GREY); bx(b, d.clone().multiplyScalar(0.16), sd.clone().multiplyScalar(0.1), up.clone().multiplyScalar(0.09), [0.02, 0.02, 0.022]); bx(b.clone().addScaledVector(d, 0.2), d.clone().multiplyScalar(0.06), sd.clone().multiplyScalar(0.06), up.clone().multiplyScalar(0.06), [0.07, 0.07, 0.08]); }
    const cg = new T.BufferGeometry(); cg.setAttribute('position', new T.Float32BufferAttribute(p, 3)); cg.setAttribute('color', new T.Float32BufferAttribute(c, 3)); cg.boundingSphere = new T.Sphere(V3(0, 0, -1), 6);
    const cm = new T.MeshBasicMaterial({vertexColors: true, side: T.DoubleSide}); const m = new T.Mesh(cg, cm); m.frustumCulled = false; g.add(m); g.userData.dispose = () => { cg.dispose(); cm.dispose(); }; return g; })();
  const PT = V3();
  const api = {group, pos, size, radius: size * 0.62, tris, uniforms: U, mesh, body, points, cupola,
    get at0(){ return O.a; }, set at0(v){ O.a = v; place(); },
    get day(){ return O.day; }, get angle(){ return ((O.a % TAU) + TAU) % TAU; },
    hide(h){ O.hidden = !!h; group.visible = !O.hidden; },
    // be at this place on the orbit (radians) in so many seconds, by hurrying or dawdling on the way
    aim(angle, secs){ const want = TAU / period * secs; let d = (((angle - O.a) % TAU) + TAU) % TAU; if(d < want * 0.3) d += TAU; O.target = O.a + d; O.eta = secs; },
    // the time left has changed (the rider sped up or eased off)
    eta(secs){ if(O.target != null) O.eta = secs; },
    flash(secs){ O.flash = Math.max(O.flash, secs || 3); },
    // where the orbit passes nearest to a world point, as an angle
    nearest(p){ tmp.copy(p).sub(center); return Math.atan2(tmp.dot(B), tmp.dot(A)); },
    // its own axes in the world: x along the truss (starboard), y away from the Earth, z aft
    axes(ox, oy, oz){ if(ox) ox.copy(xx); if(oy) oy.copy(zen); if(oz) oz.copy(vel).negate(); },
    // a named place on the station, in the world (cupola, walk, arm)
    point(name, out){ const p = points[name]; return out.set(p[0], p[1], p[2]).multiplyScalar(size / SPAN).applyQuaternion(body.quaternion).add(pos); },
    update(dt, cam){ O.clock += dt; if(O.target != null){ const left = O.target - O.a; if(left <= 0 || O.eta <= 0){ O.target = null; O.rate = 1; } else { O.rate = Math.min(3, Math.max(0.2, left / (TAU / period * Math.max(O.eta, 0.2)))); O.eta -= dt; } }
      O.a += TAU / period * dt * O.rate; place(); U.uT.value = O.clock;
      const L = U.uSun.value; tmp.copy(pos).sub(center); const al = tmp.dot(L);
      // in the Earth's shadow? The edge of it is a sunset: the light goes orange, then red, then out
      let day = 1; if(al < 0){ const d = tmp2.copy(tmp).addScaledVector(L, -al).length(); day = Math.min(1, Math.max(0, (d - earthR * 0.985) / (earthR * 0.07))); }
      O.day = day; const k = day * day * (3 - 2 * day); U.uSunCol.value.set(k, k * (0.25 + 0.75 * k), k * (0.05 + 0.95 * k * k));
      U.uNight.value = 1 - k; U.uEarth.value.copy(zen).negate(); const sh = zen.dot(L); U.uShine.value = Math.min(1, Math.max(0, (sh + 0.25) / 0.85));
      O.flash = Math.max(0, O.flash - dt); U.uFlash.value = O.flash > 0 ? (Math.sin(O.clock * 15) > 0.2 ? 1 : 0.08) * Math.min(1, O.flash * 2) : 0;
      // the wings follow the sun: the truss joint turns them about the truss, the wing joints tip them the rest of the way
      Qi.copy(body.quaternion).invert(); tmp.copy(L).applyQuaternion(Qi); U.uAlpha.value = Math.atan2(-tmp.y, tmp.z); U.uBeta.value = Math.max(-0.9, Math.min(0.9, Math.asin(Math.max(-1, Math.min(1, tmp.x)))));
      if(cam){ const d = cam.position.distanceTo(pos), far = Math.min(1, Math.max(0, (d - size * 5) / (size * 6))); spark.material.opacity = (0.16 + 0.5 * O.flash / (O.flash + 0.6)) * k * far; spark.material.color.setRGB(1, 0.5 + 0.46 * k, 0.3 + 0.58 * k); } },
    dispose(){ cupola.userData.dispose(); geo.dispose(); mtl.dispose(); sparkTex.dispose(); spark.material.dispose(); }};
  return api;
}
