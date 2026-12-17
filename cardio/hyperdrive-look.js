/* Hyperdrive's LOOK: colours, light, sky, fog, materials and any extra polish (post-processing, glow, grading).
   Owner: Astra (aesthetics). hyperdrive.js (Claude: track, gameplay, set pieces) only READS these values and CALLS these hooks;
   it never edits this file, so you can change anything here without stepping on the gameplay work.
   Every hook runs inside try/catch: a mistake here logs "Hyperdrive look: ..." in the screen's connection log instead of stopping the ride.
   Colours are hex numbers. See cardio/HYPERDRIVE-ASTRA.md for what each section looks like and what's wanted. */

// One preset per part of the lap; the game blends between them over ~300 m.
// top/hor: sky gradient (zenith, horizon). fog: fog colour, near/far in metres. sun: key light colour and intensity (sunI).
// ground: hemisphere light's ground colour; hemiI its intensity. exposure: renderer tone-mapping exposure.
export const SKY = {
  canyon:  {top: 0x5d8fd6, hor: 0xf3c38c, fog: 0xe9b47c, near: 90,  far: 1600, sun: 0xffe2b8, sunI: 2.3, ground: 0x6b3f25, hemiI: 1.1, exposure: 1.05},
  drop:    {top: 0x4f86d8, hor: 0xffd6a0, fog: 0xd9c6a8, near: 200, far: 3400, sun: 0xffe6c0, sunI: 2.4, ground: 0x3c4a2a, hemiI: 1.1, exposure: 1.08},
  jungle:  {top: 0x6aa6dc, hor: 0xd8e8e0, fog: 0xa9c4bc, near: 120, far: 1250, sun: 0xfff6e0, sunI: 2.1, ground: 0x2e4a26, hemiI: 1.05, exposure: 1.05},
  hollow:  {top: 0x0b1a1c, hor: 0x123033, fog: 0x0d2629, near: 40,  far: 520,  sun: 0x7fe8ff, sunI: 0.6,  ground: 0x203a30, hemiI: 1.2,  exposure: 1.2},
  scrap:   {top: 0x2c2058, hor: 0xe6a07a, fog: 0x9b7a8c, near: 90,  far: 1500, sun: 0xffc49a, sunI: 1.6, ground: 0x3b2a30, hemiI: 0.9, exposure: 1.05},
  storm:   {top: 0x6b4a2c, hor: 0xd99a55, fog: 0xc4894a, near: 60,  far: 1000,  sun: 0xffb46a, sunI: 1.5, ground: 0x5a3a20, hemiI: 1.0, exposure: 1.05},
  dusk:    {top: 0x1d1540, hor: 0xd9806a, fog: 0x7a5a70, near: 80,  far: 1300, sun: 0xff9a70, sunI: 1.2, ground: 0x2a1f2a, hemiI: 0.75, exposure: 1.05},
  hyper:   {top: 0x05030f, hor: 0x2a0a4a, fog: 0x12052a, near: 200, far: 4000, sun: 0xb8a0ff, sunI: 1.0, ground: 0x100020, hemiI: 0.8, exposure: 1.1}
};

// Ground colours by terrain type (vertex colours on the streamed ground strips).
export const GROUND = {
  canyon: {band1: 0xb8693a, band2: 0xdc9c5c, dark: 0x8e4b2c, floor: 0xe9b47a},
  jungle: {mud: 0x4d4233, bank: 0x6b5436, moss: 0x386629},
  scrap:  {sand: 0x948070, scar: 0x544545, floor: 0x70615c},
  dune:   {sand: 0xd4a25e, ripple: 0xa8743c, floor: 0xc8955a}
};

// The ship's graffiti paint, one palette per machine: [base, then the colours sprayed over it].
export const SHIP = {
  bike: ['#2a1a3a', '#ff3e8a', '#ffb02e', '#7a2bff', '#ff6a2a', '#ffe14d'],
  row:  ['#13233a', '#1fe0d0', '#ff4fae', '#3b7bff', '#b6ff3b', '#ffffff']
};

// Effects: booster flame colours (cool = cruising, hot = boosting), speed streaks, edge lights per terrain.
export const FX = {
  flameCool: 0xffbf73, flameHot: 0xc4e4ff, streak: 0xffffff, streakOpacity: 0.6,
  edge: {canyon: 0xff8a3a, jungle: 0x58f0ff, scrap: 0xffb050, dune: 0xffd27a}
};

/* Called once after the world is built. ctx = {T, R, scene, cam, mats, sets, ship, sky, fog, hemi, sun, kit}
   mats: every shared material by name (ground, water, rock, trunk, crown, tank, rib, junk, arch, beam, lamp, edge, bark, shroom, worm, gate, warp, falls, ...).
   sets: the set pieces by name (falls, rainbow, tube, gate, warp, planet, worm, fireball, ...). */
export function dress(ctx){}

/* Called every frame, after the game has moved everything and before drawing.
   info = {t, dt, s (metres round the lap), section ('canyon', 'drop', 'river', 'hollow', 'scrap', 'dunes', 'shelter', 'hyper'), speed (m/s), kmh, boosting, warp (0-1), chase (the worm is after you)} */
export function tick(ctx, info){}

/* Draw the frame yourself (bloom, grading...): return true if you rendered, false to let the game do a plain R.render(scene, cam). */
export function render(ctx, info){ return false; }
