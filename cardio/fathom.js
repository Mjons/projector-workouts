/* Fathom: a ten-minute dive for the bike, the rower, or both together. Hyperdrive's craft and throttle, pointed at the real ocean.
   One or two: one rider (on either machine) has the glider to themselves. When the second machine starts up a second glider joins off the
   first one's wing, and when it stops the glider goes again; nothing else changes. The pair share one lap position (the duo pattern of
   Painted Worlds and Prism Duo: pairD, a tow line at the limit), the throttle and the boost run on the two efforts together, a chase is
   after whoever is behind, and each rider's logbook gets every species.
   The close look: in the cinematic view, a species that is new to a logbook gets the camera to itself for about four seconds while its
   card is up (spotted(key, target, size) and examStep below).
   One lap is one dive, about 14 km: a sunlit lagoon, the coral, a sardine run, a kelp forest, a court of cuttlefish, over the shelf edge
   and down the Wall, an underwater avalanche, the open Blue, the glowing dark, volcanic chimneys on the sea floor, a giant squid and a
   sperm whale, a whale fall, and then up behind the whale and out through the surface into the air, back down into the lagoon.
   The plan: Claude outputs/fathom-1-plan.md. The animals: ./fathom-life.js (every one a real species).
   The depth on the gauge is told, not built: the world drops about 300 m, the gauge reads 2400 at the bottom. The water's colour, the
   light and the animals say how deep you are. The sea floor is streamed in strips ahead of you, as on Hyperdrive. */
import {clamp, lerp, smooth, monotone, linear, makeTrack, particles, makeLaps, miniMap, director, lensPull} from './circuit.js';
import {makeLife, SPECIES as animals} from './fathom-life.js';
import {expedition} from './fathom-expedition.js';
import {archive, fieldGuide} from './fathom-field.js';
import {reefWall} from './fathom-wall.js';
import {bloom} from './fathom-plankton.js';
import {habitats} from './fathom-habitats.js';
const SPECIES = {...animals};
for(const [key,plate] of Object.entries(archive)) SPECIES[key]=plate.slice(2,4);
const LOGBOOK_TOTAL=Object.keys(SPECIES).filter(key=>!archive[key]?.[4]).length;

export default function fathom(kit){
  const {T, R, S, CARDIO, sfx} = kit;
  const TAU = Math.PI * 2, $ = id => document.getElementById(id);
  const mkRnd = seed => { let s = (seed * 9973 + 7) % 2147483647 || 1; return () => (s = (s * 16807) % 2147483647) / 2147483647; };
  const rnd = mkRnd(31), rr = (a, b) => a + rnd() * (b - a), pick = a => a[Math.floor(rnd() * a.length)];
  const log = m => CARDIO.log('Fathom: ' + m);
  const V = (x, y, z) => new T.Vector3(x, y, z);
  const hsh = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
  const vn = (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = hsh(i, j), b = hsh(i + 1, j), c = hsh(i, j + 1), d = hsh(i + 1, j + 1), su = u * u * (3 - 2 * u), sv = v * v * (3 - 2 * v); return lerp(lerp(a, b, su), lerp(c, d, su), sv); };
  const fbm = (x, y) => vn(x, y) * 0.55 + vn(x * 2.1, y * 2.1) * 0.3 + vn(x * 4.3, y * 4.3) * 0.15;
  const Q0 = new URLSearchParams(location.search);

  /* ---------- the lap: one turn out and down round the island, then back up its side ---------- */
  // the map's spiral (Claude outputs/fathom-map.mjs), with the island at the middle
  const R_KEYS = [[0, 62], [0.04, 80], [0.10, 128], [0.21, 180], [0.31, 228], [0.36, 262], [0.43, 310], [0.50, 352], [0.56, 384], [0.67, 408], [0.78, 420], [0.86, 408], [0.90, 390], [0.945, 250], [0.975, 140], [1, 62]];
  const PTS = []; for(let i = 0; i < 40; i++){ const u = i / 40, r = linear(R_KEYS)(u), a = (-0.36 + u) * TAU; PTS.push([Math.sin(a) * r, -Math.cos(a) * r]); }
  const LAP = 14000;
  const SECTORS = [
    {name: 'Sunlit Lagoon', from: 0, effort: 'Easy', color: '#7fe8d8', say: 'Easy: settle in'},
    {name: 'Coral Spread', from: 590, effort: 'Steady', color: '#ff8fa8'},
    {name: 'The Sardine Run', from: 1470, effort: 'Push', color: '#c8d4e0', say: 'Push: through the bait ball'},
    {name: 'Kelp Cathedral', from: 3000, effort: 'Steady', color: '#8fc43a'},
    {name: 'Cuttlefish Court', from: 4440, effort: 'Easy', color: '#e2b0ff', say: 'Easy: watch them talk'},
    {name: 'The Wall', from: 5100, effort: 'Steady', color: '#4aa0e8', say: 'Steady: over the edge'},
    {name: 'The Slide', from: 6060, effort: 'Sprint', color: '#d8b070', say: 'Sprint: the slope is coming down'},
    {name: 'The Blue', from: 6970, effort: 'Easy', color: '#3f7cff', say: 'Easy: listen'},
    {name: 'Lantern Drift', from: 7760, effort: 'Steady', color: '#39e0c0'},
    {name: 'Black Smokers', from: 9320, effort: 'Push', color: '#ff7a2e', say: 'Push: thread the chimneys'},
    {name: 'The Giant', from: 10850, effort: 'Sprint', color: '#ff3b4a', say: 'Sprint: it has seen you'},
    {name: 'Whale Fall', from: 11990, effort: 'Easy', color: '#b8a8d8'},
    {name: 'The Ascent', from: 12520, effort: 'Steady', color: '#ffd24d', say: 'Steady: stay in its wake'},
    {name: 'The Breach', from: 13320, effort: '', color: '#ffffff', dash: true, say: 'Hold on!'}
  ];
  const AT = {ball: [1900, 2250, 2620], lunge: 2440, octo: 3950, court: 4700, edge: 5150, slideEnd: 6970, whale: 7250, siph: 8380, angler: 9180, alarm: 10700, squid: 10920, sperm: 11500, fall: 12250, surface: 13345, splash: 13965};
  // the course's height (the craft swims along it), and the depth the gauge shows
  const HEIGHT = monotone([[0, -2.5], [560, -3.5], [700, -7], [1470, -14], [1700, -18], [3000, -22], [4440, -26], [5100, -28], [5180, -34], [6060, -105], [6970, -175], [7760, -185], [9320, -245], [10000, -290], [10850, -300], [11300, -306], [11990, -303], [12520, -300], [12600, -290], [13250, -20], [13320, -6], [13380, 2], [13480, 13], [13620, 19], [13760, 15], [13880, 6], [13965, 0], [14000, -2.5]]);
  const DEPTH = monotone([[0, 2], [590, 6], [1470, 18], [3000, 25], [4440, 30], [5100, 40], [6060, 120], [6970, 200], [7760, 260], [9320, 1000], [10850, 2400], [11990, 2400], [12520, 2300], [12700, 1900], [13000, 600], [13250, 40], [13345, 0], [14000, 0]]);
  // the water: slow in the gardens, fast in the crossings and the chases (a share of full speed)
  const FLOW = linear([[0, 0.5], [1440, 0.5], [1500, 1], [2970, 1], [3030, 0.75], [4410, 0.75], [4470, 0.5], [5070, 0.5], [5130, 0.75], [6030, 0.75], [6090, 1], [6940, 1], [7000, 0.5], [7730, 0.5], [7790, 0.75], [9290, 0.75], [9350, 1], [11960, 1], [12020, 0.5], [12490, 0.5], [12550, 1], [14000, 1]]);
  const track = makeTrack(T, {pts: PTS, lap: LAP, height: HEIGHT, half: () => 6});
  const {L, N} = track, wrap = track.wrap, K = track.k;
  const breach = s => s > AT.surface - 30 && s < AT.splash + 10;
  const BREACH_V = (L - SECTORS[13].from) / 35;   // the breach runs to its own clock: 35 s whatever you do

  /* the zones: each with its water and its sea floor; joins blend over B metres */
  const ZONES = [
    {id: 'lagoon', s0: 0, s1: 590, look: 'lagoon', floor: 'radial'},
    {id: 'coral', s0: 590, s1: 1470, look: 'coral', floor: 'reef'},
    {id: 'sardine', s0: 1470, s1: 3000, look: 'sardine', floor: 'deepsand'},
    {id: 'kelp', s0: 3000, s1: 4440, look: 'kelp', floor: 'rocky'},
    {id: 'court', s0: 4440, s1: 5100, look: 'court', floor: 'bowl'},
    {id: 'wall', s0: 5100, s1: 6060, look: 'wall', floor: 'wall'},
    {id: 'slide', s0: 6060, s1: 6970, look: 'slide', floor: 'slope'},
    {id: 'blue', s0: 6970, s1: 7760, look: 'blue', floor: 'none'},
    {id: 'lantern', s0: 7760, s1: 9320, look: 'lantern', floor: 'none'},
    {id: 'smokers', s0: 9320, s1: 10850, look: 'smokers', floor: 'vent'},
    {id: 'giant', s0: 10850, s1: 11990, look: 'giant', floor: 'trench'},
    {id: 'fall', s0: 11990, s1: 12520, look: 'fall', floor: 'plain'},
    {id: 'ascent1', s0: 12520, s1: 12820, look: 'lantern', floor: 'none'},
    {id: 'ascent2', s0: 12820, s1: 13080, look: 'blue', floor: 'none'},
    {id: 'ascent3', s0: 13080, s1: 13300, look: 'sardine', floor: 'none'},
    {id: 'breach', s0: 13300, s1: 14000, look: 'lagoon', floor: 'radial'}
  ];
  const zoneAt = s => { s = wrap(s); for(const z of ZONES) if(s < z.s1) return z; return ZONES[0]; };
  const B = 140, hardJoin = (a, b) => (a.id === 'slide' && b.id === 'blue');   // the slope ends at a drop
  let zwS = NaN, zwV = null;
  function zoneW(s){
    s = wrap(s); if(s === zwS) return zwV; zwS = s; const i = ZONES.indexOf(zoneAt(s)), q = ZONES[i], prev = ZONES[(i + ZONES.length - 1) % ZONES.length], next = ZONES[(i + 1) % ZONES.length], out = [[q, 1]];
    const d0 = s - q.s0, d1 = q.s1 - s;
    if(d0 < B && !hardJoin(prev, q)){ const f = 0.5 + 0.5 * d0 / B; out[0][1] = f; out.push([prev, 1 - f]); }
    if(d1 < B && !hardJoin(q, next)){ const g = 0.5 + 0.5 * d1 / B; out.forEach(o => { o[1] *= g; }); out.push([next, 1 - g]); }
    return (zwV = out);
  }
  // the racing line: a gentle weave, stronger through the kelp, none in open water and the air
  const Wl = new Float32Array(N + 1);
  for(let i = 0; i <= N; i++){ const s = i * L / N, k = 0.25 + smooth(3000, 3150, s) * (1 - smooth(4300, 4440, s)) * 0.9 + smooth(590, 700, s) * (1 - smooth(1400, 1470, s)) * 0.35;
    Wl[i] = 3.2 * k * Math.sin(s / 70 + Math.sin(s / 260) * 1.4) * smooth(0, 200, s) * (1 - smooth(5100, 5200, s) * (1 - smooth(9320, 9420, s))) * (1 - smooth(12520, 12620, s)); }
  const lineAt = s => { const f = wrap(s) * N / L, i = Math.min(N - 1, Math.floor(f)); return lerp(Wl[i], Wl[i + 1], f - i); };

  /* ---------- the island at the middle: the lagoon, the reef crest, the deep beyond ---------- */
  const rAt = s => { const p = track.at(s); return Math.hypot(p.x, p.z); };
  const R0 = rAt(0), R_ISL = R0 * 0.62, R_REEF = (rAt(700) + rAt(13760)) / 2;
  const rCross = [700, 13760];   // where the course crosses the reef crest (a channel through it there)
  function radial(x, z, o){
    const r = Math.hypot(x, z), n = fbm(x * 0.03, z * 0.03);
    let y = -5.6 + n * 1.2;
    y = lerp(y, 3 + (R_ISL - r) * 0.5, smooth(R_ISL + 70, R_ISL - 10, r));   // the beach and the island's foot
    const crest = smooth(70, 0, Math.abs(r - R_REEF)) * (1 - smooth(40, 14, Math.abs(o)) * smooth(140, 60, Math.min(...rCross.map(s => { const p = track.at(s); return Math.hypot(p.x - x, p.z - z); }))));
    y = lerp(y, -1.3 + n * 0.8, crest);
    if(r > R_REEF + 40) y -= (r - R_REEF - 40) * 0.22;   // the outer slope
    return Math.max(y, -70);
  }

  /* ---------- the sea floor's shape, zone by zone (y in the world) ---------- */
  const SHELF = -30;
  function floorOf(type, s, o, x, z){
    const h = HEIGHT(s), n = fbm(s * 0.02 + (o > 0 ? 40 : 0), Math.abs(o) * 0.05), a = Math.abs(o);
    switch(type){
      case 'radial': return radial(x, z, o);
      case 'reef': return h - 5.6 + n * 2.2 + Math.max(0, o) * 0.05 - Math.max(0, -o) * 0.09;
      case 'deepsand': return h - 21 + n * 3 + Math.max(0, o) * 0.06 - Math.max(0, -o) * 0.08;
      case 'rocky': return h - 14 + n * 5 + Math.max(0, a - 30) * 0.08;
      case 'bowl': return h - 5.5 + n * 1.4 + smooth(32, 58, a) * (9 + n * 4);
      case 'wall': return o > 9 ? Math.min(SHELF + n * 3, h + (o - 9) * 6 + n * 2)
        : h - 24 + 24*smooth(7.5,9,o) - Math.max(0,-o-9)*1.1 + n*3;
      case 'slope': return h - 3.6 + n * 1.4 + o * 0.16;
      case 'vent': return h - 7 + n * 3 + Math.max(0, a - 40) * 0.1;
      case 'trench': return a < 28 ? h - 70 + n * 6 : lerp(h - 70, h + 26 + n * 8, smooth(28, 62, a));
      case 'plain': return h - 5 + n * 0.7;
    }
    return null;
  }
  const floorAt = (s, o, x, z) => { let y = 0, w = 0; for(const [q, k] of zoneW(s)){ const f = floorOf(q.floor, wrap(s), o, x, z); if(f == null) continue; y += f * k; w += k; } return w > 0.01 ? y / w : null; };
  const HOT = (s, o) => { const z = zoneAt(s); if(z.id !== 'smokers') return 0; const r = Math.abs(fbm(s * 0.05, o * 0.08) - 0.5); return smooth(0.012, 0.0, r) * smooth(42, 18, Math.abs(o)) * smooth(9320, 9450, s) * (1 - smooth(10700, 10850, s)); };
  const CA = new T.Color(), CB = new T.Color(), CC = new T.Color();
  function floorCol(type, s, o, y, out){
    const n = fbm(s * 0.05 + 9, o * 0.09), a = Math.abs(o);
    switch(type){
      case 'radial': { const r = Math.hypot(...[track.at(s)].map(p => [p.x + p.rx * o, p.z + p.rz * o])[0]); out.set(0xeadfba).lerp(CA.set(0xd8c89a), n * 0.6); if(y > 0.2) out.lerp(CA.set(0xf2e6c0), 0.6); if(y < -8) out.lerp(CA.set(0x8a9a8c), smooth(-8, -30, y)); if(Math.abs(r - R_REEF) < 60) out.lerp(CA.set(0xc89088), 0.4 * n); break; }
      case 'reef': out.set(0xcfb69a).lerp(CA.set(0x7a9a58), smooth(0.55, 0.75, n) * 0.6).lerp(CA.set(0xe8d0c0), smooth(0.3, 0.1, n) * 0.5); break;
      case 'deepsand': out.set(0xb4aa90).lerp(CA.set(0x8a8270), n * 0.5); break;
      case 'rocky': out.set(0x4a463e).lerp(CA.set(0x9a5a6c), smooth(0.55, 0.72, n) * 0.7).lerp(CA.set(0x5a6a3a), smooth(0.35, 0.2, n) * 0.5); break;
      case 'bowl': out.set(0xd8caa2).lerp(CA.set(0x6a5e4e), smooth(28, 44, a)).lerp(CA.set(0x9a7aa8), smooth(0.62, 0.8, n) * smooth(30, 44, a) * 0.6); break;
      case 'wall': {
        const strata=fbm(s*.135,y*.31);
        out.set(0x101e37).lerp(CA.set(0x428382),smooth(.19,.78,strata));
        out.lerp(CA.set(0x844773),smooth(.53,.8,fbm(s*.038+2,y*.09)));
        break;
      }
      case 'slope': out.set(0x8a7a62).lerp(CA.set(0x6a5a48), n * 0.6); break;
      case 'vent': out.set(0x1e1b22).lerp(CA.set(0x3a2e2a), n * 0.5).lerp(CA.set(0xd8d0b0), smooth(0.7, 0.85, fbm(s * 0.2, o * 0.2)) * 0.35); break;
      case 'trench': out.set(0x2c2834).lerp(CA.set(0x4a3e48), n * 0.6); break;
      case 'plain': out.set(0x8a8a92).lerp(CA.set(0x6a6870), n * 0.5); break;
      default: out.set(0x444444);
    }
    return out;
  }

  /* ---------- the water's look, zone by zone (and the air at the breach) ---------- */
  // top: the light from above; hor: the water at eye level (also the fog); bot: below; sun: light from above; caus: ripples of light on the floor;
  // shaft: rays of light; lamp: your headlamps; glow: glowing life; snow: marine snow; far: how far you see
  const LOOK = {
    lagoon: {top: 0xa8ecf0, hor: 0x48c8d0, bot: 0x2a9aa2, sun: 2.4, hemi: 1.3, caus: 1, shaft: 0.7, lamp: 0, glow: 0, snow: 0.15, near: 6, far: 150},
    coral: {top: 0x90e0f4, hor: 0x33b0d0, bot: 0x146f96, sun: 2.2, hemi: 1.2, caus: 0.85, shaft: 0.8, lamp: 0, glow: 0, snow: 0.25, near: 5, far: 125},
    sardine: {top: 0x78ccf0, hor: 0x1f86c8, bot: 0x0a3a80, sun: 1.8, hemi: 1.05, caus: 0.4, shaft: 1, lamp: 0, glow: 0, snow: 0.35, near: 5, far: 115},
    kelp: {top: 0xd8dca0, hor: 0x3c8a78, bot: 0x143a44, sun: 1.7, hemi: 0.95, caus: 0.6, shaft: 1.2, lamp: 0, glow: 0, snow: 0.45, near: 4, far: 95},
    court: {top: 0x98dce0, hor: 0x3c98a8, bot: 0x184a68, sun: 1.5, hemi: 1.0, caus: 0.55, shaft: 0.7, lamp: 0, glow: 0, snow: 0.4, near: 5, far: 92},
    wall: {top: 0x78d0ff, hor: 0x1768b8, bot: 0x061e58, sun: 1.2, hemi: 0.85, caus: 0.2, shaft: 0.9, lamp: 0.1, glow: 0, snow: 0.55, near: 6, far: 130},
    slide: {top: 0x7aa8c0, hor: 0x2e5a7c, bot: 0x16304a, sun: 0.9, hemi: 0.95, caus: 0, shaft: 0.2, lamp: 0.5, glow: 0, snow: 0.9, near: 3, far: 75},
    blue: {top: 0x58a0ff, hor: 0x1648a8, bot: 0x051848, sun: 0.75, hemi: 0.7, caus: 0, shaft: 0.7, lamp: 0.25, glow: 0.05, snow: 0.6, near: 10, far: 175},
    lantern: {top: 0x2a3c90, hor: 0x0e1c56, bot: 0x060a2c, sun: 0.12, hemi: 0.42, caus: 0, shaft: 0, lamp: 1, glow: 1, snow: 1, near: 6, far: 95},
    smokers: {top: 0x2a2060, hor: 0x1a1240, bot: 0x0a0618, sun: 0.08, hemi: 0.4, caus: 0, shaft: 0, lamp: 1, glow: 0.6, snow: 0.9, near: 5, far: 85},
    giant: {top: 0x1c2468, hor: 0x0e1646, bot: 0x05081e, sun: 0.06, hemi: 0.38, caus: 0, shaft: 0, lamp: 1, glow: 0.7, snow: 1, near: 5, far: 88},
    fall: {top: 0x262e6a, hor: 0x161e4c, bot: 0x080c22, sun: 0.06, hemi: 0.42, caus: 0, shaft: 0, lamp: 1, glow: 0.6, snow: 0.9, near: 6, far: 92}
  };
  // the light at the surface, lap by lap: morning, a golden afternoon, night, dawn
  const TOD = [
    {name: 'Morning', sun: 1, tint: 0xffffff, sky: [0x3f8fe8, 0xcfe8ff], sunC: 0xfff4e0, lamp: 0, glow: 0, sunDir: [0.3, 0.8, -0.5]},
    {name: 'Afternoon', sun: 0.95, tint: 0xffe2a8, sky: [0x4a7ad8, 0xffd8a0], sunC: 0xffd090, lamp: 0, glow: 0, sunDir: [-0.6, 0.45, 0.4]},
    {name: 'Night', sun: 0.18, tint: 0x6a80d0, sky: [0x040a24, 0x1a2a5a], sunC: 0xb8c8ff, lamp: 0.85, glow: 0.8, sunDir: [0.2, 0.7, 0.6]},
    {name: 'Dawn', sun: 0.7, tint: 0xffb8c8, sky: [0x3a4aa0, 0xffa8a0], sunC: 0xffc0a0, lamp: 0.2, glow: 0.2, sunDir: [0.8, 0.25, -0.3]}
  ];
  let tod = TOD[0];
  // the weather on the surface, lap by lap: the first lap is flat calm, later ones may be choppy or raining. It reaches down as far as the light does:
  // chop: the waves (and how the rays and ripples of light flicker); rain: drops on the surface, a greyer light, rain on the breach; cloud: the sky's cover; shaft, caus, dim: the light below
  const WX = [
    {id: 'calm', say: 'Flat calm on top', chop: 0.6, rain: 0, cloud: 0.35, shaft: 1.15, caus: 1.1, dim: 1},
    {id: 'choppy', say: 'A wind on the surface', chop: 1.8, rain: 0, cloud: 0.6, shaft: 0.9, caus: 1.3, dim: 0.9},
    {id: 'rain', say: 'Rain on the surface', chop: 1.0, rain: 1, cloud: 1, shaft: 0.35, caus: 0.4, dim: 0.68}
  ];
  let wx = WX[0];
  function pickWx(n){ const q = WX.find(w => w.id === Q0.get('wx')); if(q) return q; if(n === 1) return WX[0]; let w; do w = WX[Math.floor(Math.random() * WX.length)]; while(w === wx && Math.random() < 0.6); return w; }
  // the cast: lap 1 meets the first cast; later laps draw each section's from a pool, so no two dives are the same. ?cast=coral:sharks,wall:whaleShark forces some
  const POOL = {lagoon: ['turtle', 'rays'], crabs: ['yes', 'no'], coral: ['manta', 'sharks', 'turtles'], sardine: ['dolphins', 'whalers'], octo: ['glide', 'jet', 'hunt'], wall: ['hammers', 'whaleShark'], blue: ['beside', 'below'], mola: ['yes', 'no'], fall: ['dumbos', 'sleeper'], myth: ['turtle', 'no', 'no']};
  const CAST_Q = Object.fromEntries(String(Q0.get('cast') || '').split(',').filter(Boolean).map(x => x.split(':')));
  let cast = {}, planned = 0;
  function pickCast(n){ const c = {}; for(const k in POOL){ const p = POOL[k]; let v = n === 1 ? p[0] : p[Math.floor(Math.random() * p.length)]; if(n > 1 && v === cast[k] && Math.random() < 0.25) v = p[(p.indexOf(v) + 1) % p.length]; if(CAST_Q[k] && p.includes(CAST_Q[k])) v = CAST_Q[k]; c[k] = v; } return c; }

  /* ---------- the scene, the light, the water around you ---------- */
  const scene = new T.Scene();
  const fog = new T.Fog(0x48c8d0, 6, 150); scene.fog = fog;
  const hemi = new T.HemisphereLight(0xc8fcff, 0x2a9aa2, 1.2); scene.add(hemi);
  const sun = new T.DirectionalLight(0xfff4e0, 2.2); scene.add(sun); scene.add(sun.target);
  // the shared clock and the craft's position, for everything that sways or pulls in as you pass
  const U = {uT: {value: 0}, uNear: {value: V(0, 999, 0)}, uCaus: {value: 1}, uSunC: {value: new T.Color(0xffffff)}, uTop: {value: new T.Color()}, uHor: {value: new T.Color()}, uBot: {value: new T.Color()}, uShaft: {value: 0}, uSnell: {value: 0}, uAir: {value: 0},
    uSkyTop: {value: new T.Color()}, uSkyHor: {value: new T.Color()}, uSunDir: {value: V(0.3, 0.8, -0.5).normalize()}, uRad: {value: new T.Vector4(R_ISL, R_REEF, 0, 0)}, uDay: {value: 1}, uChop: {value: 0.6}, uRain: {value: 0}, uCloud: {value: 0.35}, uCur: {value: V(0, 0, 0)}, uSurge: {value: V(0, 0, 0)}, uDrift: {value: V(0, 0, 0)}};
  U.uPressure={value:0};
  const life = makeLife(T, U);
  // the dome round the camera: underwater, brighter above and darker below, with rays of light and the bright window of the surface; in the air, the sky
  const dome = new T.Mesh(new T.SphereGeometry(3000, 32, 18), new T.ShaderMaterial({side: T.BackSide, depthWrite: false, fog: false, uniforms: U,
    vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform vec3 uTop, uHor, uBot, uSkyTop, uSkyHor, uSunC, uSunDir; uniform float uT, uShaft, uSnell, uAir, uDay, uChop, uRain, uCloud; varying vec3 vP;
      float h1(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      void main(){ vec3 d = normalize(vP); vec3 c;
        if(uAir > 0.5){ float y = max(d.y, 0.0); c = mix(uSkyHor, uSkyTop, pow(y, 0.5)); c = mix(c, vec3(0.5, 0.54, 0.6) * mix(0.15, 1.0, uDay), uRain * 0.75); float sd = max(0.0, dot(d, normalize(uSunDir))); c += uSunC * (pow(sd, 400.0) * 3.0 + pow(sd, 12.0) * 0.35) * (1.0 - uRain * 0.9);
          float cl = smoothstep(0.7 - uCloud * 0.45, 0.9 - uCloud * 0.3, sin(d.x * 9.0 + sin(d.z * 7.0)) * sin(d.z * 8.0 + d.x * 3.0) * 0.5 + 0.5) * smoothstep(0.02, 0.25, y) * (1.0 - smoothstep(0.5, 0.9, y)); c = mix(c, mix(vec3(1.0, 0.98, 0.96), vec3(0.6, 0.63, 0.68), uRain) * (0.75 + uSunC * 0.25) * mix(0.18, 1.0, uDay), cl * (0.55 + uCloud * 0.3) * mix(0.2, 1.0, uDay));
          if(d.y < 0.0) c = mix(uSkyHor, vec3(0.05, 0.25, 0.45), smoothstep(0.0, -0.15, d.y)); }
        else { float y = d.y; c = y > 0.0 ? mix(uHor, uTop, pow(y, 0.75)) : mix(uHor, uBot, smoothstep(0.0, 1.0, -y) * 0.75);
          float a = atan(d.z, d.x); float rays = pow(0.5 + 0.5 * sin(a * 19.0 + sin(a * 5.0 + uT * 0.21) * 2.5 + uT * 0.05), 5.0) * pow(0.5 + 0.5 * sin(a * 7.0 - uT * 0.13), 2.0);
          c += uTop * rays * (1.0 + uChop * 0.3 * sin(uT * 2.3 + a * 13.0)) * smoothstep(0.08, 0.55, y) * (1.0 - smoothstep(0.75, 0.98, y)) * 0.45 * uShaft;
          float win = smoothstep(0.72, 0.9, y); c = mix(c, uTop * (1.15 - uRain * 0.3 + (0.05 + 0.08 * uChop) * sin(d.x * 40.0 + uT * (0.8 + 0.5 * uChop)) * sin(d.z * 37.0 - uT * (0.8 + 0.5 * uChop))), win * uSnell); }
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`}));   // three.js hands the fog colour to shaders already in screen colours and adds it after tone mapping: the dome does the same, so fogged things melt into it
  dome.renderOrder = -2; dome.frustumCulled = false; scene.add(dome);
  // the surface: from below a bright rippling ceiling; from above the sea, turquoise in the lagoon, white on the reef, deep blue beyond
  const surfMat = new T.ShaderMaterial({side: T.DoubleSide, transparent: true, depthWrite: false, fog: true, uniforms: Object.assign(T.UniformsUtils.clone(T.UniformsLib.fog), U),
    vertexShader: `uniform float uT, uChop; varying vec3 vW;
      #include <fog_pars_vertex>
      void main(){ vec4 w = modelMatrix * vec4(position, 1.0); w.y += (sin(w.x * 0.21 + uT * 1.3) * 0.12 + sin(w.z * 0.17 - uT * 1.1) * 0.1) * (0.5 + uChop * 0.6) + uChop * uChop * 0.05 * sin(w.x * 0.9 + w.z * 0.7 + uT * 2.6); vW = w.xyz; vec4 mvPosition = viewMatrix * w; gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `uniform vec3 uTop, uHor, uSunC, uSunDir, uSkyHor; uniform float uT, uAir, uDay, uChop, uRain; uniform vec4 uRad; varying vec3 vW;
      #include <fog_pars_fragment>
      // rain on the water: each cell of the surface gets a drop now and then, a ring that spreads and fades
      float drops(vec2 p, float t){ vec2 cell = floor(p), f = fract(p) - 0.5; float h = fract(sin(dot(cell, vec2(12.9898, 78.233))) * 43758.5453), ph = fract(t * 1.1 + h); vec2 o = vec2(fract(h * 7.3), fract(h * 3.7)) - 0.5;
        return smoothstep(0.06, 0.0, abs(length(f - o * 0.5) - ph * 0.45)) * (1.0 - ph); }
      void main(){ float rip = sin(vW.x * 0.9 + sin(vW.z * 0.7 + uT) * 1.5 + uT * 1.7) * sin(vW.z * 0.8 - uT * 1.2 + sin(vW.x * 0.5) * 2.0);
        vec3 c; float a = 1.0;
        float rain = uRain > 0.01 ? (drops(vW.xz * 0.7, uT) + drops(vW.xz * 1.3 + 17.0, uT * 1.2)) * uRain : 0.0;
        if(uAir < 0.5){ c = uTop * (1.0 - uRain * 0.25 + 0.35 * rip * (0.6 + 0.4 * uChop)); float glint = pow(max(0.0, rip), 6.0); c += uSunC * glint * 0.6 * (1.0 - uRain * 0.7) + uTop * rain * 0.5; a = 0.92; }
        else { float r = length(vW.xz); vec3 lag = vec3(0.22, 0.82, 0.78), deep = vec3(0.03, 0.2, 0.45); c = mix(lag, deep, smoothstep(uRad.y + 20.0, uRad.y + 160.0, r));
          c = mix(c, vec3(0.55, 0.9, 0.82), smoothstep(uRad.x + 70.0, uRad.x + 10.0, r));
          float surf = smoothstep(16.0, 0.0, abs(r - uRad.y)) * (0.55 + 0.45 * sin(atan(vW.z, vW.x) * 60.0 + uT * 2.0)); c = mix(c, vec3(1.0), surf * 0.8);
          c *= (0.85 + 0.15 * rip) * mix(0.22, 1.0, uDay) * (1.0 - uRain * 0.3); c += uSunC * pow(max(0.0, rip), 10.0) * 0.5 * uDay * (1.0 - uRain * 0.8);
          c = mix(c, vec3(0.92) * mix(0.3, 1.0, uDay), smoothstep(0.7, 0.95, rip) * smoothstep(1.0, 1.8, uChop) * 0.55); c += vec3(0.5) * rain * 0.35 * mix(0.3, 1.0, uDay); a = 0.97; }
        gl_FragColor = vec4(c * 0.8, a);
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`});
  const surface = new T.Mesh(new T.PlaneGeometry(2600, 2600, 80, 80).rotateX(-Math.PI / 2), surfMat); surface.frustumCulled = false; surface.renderOrder = 3; scene.add(surface);
  // the island, seen when you burst out of the water: a green peak with a beach and palms
  const island = (() => { const g = new T.Group(), prof = []; for(let i = 0; i <= 24; i++){ const u = i / 24, r = R_ISL * (1 - u) + 4, y = -4 + 130 * Math.pow(u, 1.6) * (1 - 0.15 * Math.sin(u * 9)); prof.push(new T.Vector2(r, y)); }
    const geo = new T.LatheGeometry(prof, 48); const p = geo.attributes.position, col = []; for(let i = 0; i < p.count; i++){ const x = p.getX(i), y = p.getY(i), z = p.getZ(i), n = fbm(x * 0.02, z * 0.02); p.setX(i, x * (0.85 + n * 0.3)); p.setZ(i, z * (0.85 + n * 0.3)); p.setY(i, y + (y > 2 ? n * 14 : 0));
      const c = y < 2.5 ? CA.set(0xf0e2b8) : y < 90 ? CA.setHSL(0.27 + n * 0.06, 0.55, 0.22 + n * 0.12) : CA.set(0x6a6258); col.push(c.r, c.g, c.b); }
    geo.setAttribute('color', new T.Float32BufferAttribute(col, 3)); geo.computeVertexNormals(); g.add(new T.Mesh(geo, new T.MeshStandardMaterial({vertexColors: true, roughness: 0.9, flatShading: true})));
    const trunk = new T.CylinderGeometry(0.25, 0.4, 9, 5); trunk.translate(0, 4.5, 0); const crown = new T.ConeGeometry(4, 2.4, 7); crown.translate(0, 9.5, 0);
    const palms = new T.InstancedMesh(trunk, new T.MeshStandardMaterial({color: 0x7a5a38, roughness: 1}), 70), crowns = new T.InstancedMesh(crown, new T.MeshStandardMaterial({color: 0x2f7a2a, roughness: 0.8, flatShading: true}), 70), D = new T.Object3D();
    for(let i = 0; i < 70; i++){ const a = i / 70 * TAU + rr(-0.03, 0.03), r = R_ISL * rr(0.78, 0.92); D.position.set(Math.cos(a) * r, 1.5, Math.sin(a) * r); D.rotation.set(rr(-0.25, 0.25), rr(0, TAU), rr(-0.25, 0.25)); D.scale.setScalar(rr(0.8, 1.3)); D.updateMatrix(); palms.setMatrixAt(i, D.matrix); crowns.setMatrixAt(i, D.matrix); }
    g.add(palms, crowns); scene.add(g); return g; })();

  /* ---------- the sea floor: strips built ahead of you and dropped behind, as on Hyperdrive ---------- */
  const groundMat = new T.MeshStandardMaterial({vertexColors: true, flatShading: true, roughness: 0.95, metalness: 0});
  groundMat.onBeforeCompile = sh => { Object.assign(sh.uniforms, {uT: U.uT, uCaus: U.uCaus, uSunC: U.uSunC, uChop: U.uChop});
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aHot; varying float vHot; varying vec3 vWP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvHot = aHot; vWP = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      uniform float uT, uCaus, uChop; uniform vec3 uSunC; varying float vHot; varying vec3 vWP;
      float caus(vec2 p, float t){ vec2 q = p * 0.16; float c = 0.0; for(int i = 0; i < 3; i++){ q += vec2(sin(q.y * 1.3 + t * 0.55), cos(q.x * 1.1 - t * 0.47)); c += abs(sin(q.x + q.y)); } return pow(max(0.0, 1.0 - c / 3.0), 3.0) * 2.2; }`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vec3(1.0, 0.36, 0.08) * vHot * vHot * (1.3 + 0.4 * sin(uT * 2.0 + vWP.x * 0.3));')
      .replace('#include <opaque_fragment>', 'if(uCaus > 0.01) outgoingLight += diffuseColor.rgb * uSunC * caus(vWP.xz, uT * (0.7 + 0.35 * uChop)) * uCaus * 0.55;\n#include <opaque_fragment>'); };
  groundMat.customProgramCacheKey = () => 'fathom-ground';
  const O = [-520, -260, -160, -110, -80, -62, -48, -38, -30, -24, -19, -15, -12, -9.5, -7, -4.5, -2, 0];
  for(let i = O.length - 2; i >= 0; i--) O.push(-O[i]);
  // the Wall's face needs more columns close in, so the cliff is rock and not a smear
  const OW = [-520, -260, -160, -110, -80, -60, -44, -32, -22, -14, -9, -4, 0, 4, 7.5, ...Array.from({length:12},(_,i)=>7.625+i*.125), ...Array.from({length:20},(_,i)=>9.4+i*.4), 17, 19.5, 22.5, 26, 31, 38, 50, 70, 110, 180, 260, 520];
  const STEP = 5, CH = 500, NCH = Math.ceil(L / CH);
  const at3 = (s, o, up, out) => { const p = track.at(s, out || {}); p.x += p.rx * o; p.z += p.rz * o; p.y = HEIGHT(s) + (up || 0); return p; };
  const D = new T.Object3D(), Cc = new T.Color();
  function inst(geo, mat, list, g, colors){
    if(!list.length) return null; const m = new T.InstancedMesh(geo, mat, list.length);
    list.forEach((it, i) => { D.position.set(it.x, it.y, it.z); D.rotation.set(it.rx || 0, it.ry || 0, it.rz || 0, 'YXZ'); D.scale.set(it.sx, it.sy ?? it.sx, it.sz ?? it.sx); D.updateMatrix(); m.setMatrixAt(i, D.matrix); if(colors) m.setColorAt(i, it.c || Cc.set(0xffffff)); });
    if(colors && m.instanceColor) m.instanceColor.needsUpdate = true; m.frustumCulled = false; g.add(m); return m;
  }
  const F = life.F, FM = life.FM;
  const cliff=reefWall({T,life,track,at3,floorAt,groundMat,inst,mkRnd,fbm,smooth,low:kit.quality===0});
  function buildChunk(k){
    const s0 = k * CH, s1 = Math.min(L, s0 + CH), g = new T.Group(), R0r = mkRnd(k + 211), r = (a, b) => a + R0r() * (b - a), c = new T.Color(), q = {};
    const wallChunk=s1>5000&&s0<6200,reef=[];
    const pos = [], col = [], hot = [], idx = []; let vi = 0, prev = null;
    for(let s = s0; s <= s1 + 0.01; s += (wallChunk?2.5:STEP)){
      const ss = Math.min(s, L - 0.001), z = zoneAt(ss), w = zoneW(ss), none = w.reduce((t, [qq, kk]) => t + (qq.floor === 'none' ? kk : 0), 0);
      if(none > 0.45 || (z.id === 'breach' && ss > AT.surface - 40 && ss < AT.splash - 140)){ prev = null; continue; }
      const cols = w.some(([qq, kk]) => qq.floor === 'wall' && kk > 0.2) ? OW : O;
      track.at(ss, q); const base = vi;
      for(const o of cols){ const x = q.x + q.rx * o, zz = q.z + q.rz * o, y = floorAt(ss, o, x, zz) ?? HEIGHT(ss) - 300; const rock=cols===OW&&o>=7&&o<=24;
        const shift=rock?cliff.relief(ss,y,o):0;
        pos.push(x+shift*q.rx,y,zz+shift*q.rz);
        if(wallChunk)reef.push(ss,y,rock?smooth(7,8,o)*smooth(5060,5200,ss)*(1-smooth(5920,6080,ss)):0);
        let cr = 0, cg = 0, cb = 0, tw = 0; for(const [qq, kk] of w){ if(qq.floor === 'none') continue; floorCol(qq.floor, ss, o, y, c); cr += c.r * kk; cg += c.g * kk; cb += c.b * kk; tw += kk; } col.push(cr / tw, cg / tw, cb / tw); hot.push(HOT(ss, o)); vi++; }
      if(prev && prev.cols===cols) for(let ci = 0; ci < cols.length - 1; ci++){ const a = prev.base + ci, b = base + ci; idx.push(a, a + 1, b, a + 1, b + 1, b); }
      else if(prev){
        // Stitch the two different sampling grids at the shelf transitions.
        let i=0,j=0;
        while(i<prev.cols.length-1||j<cols.length-1){
          const a=prev.base+i,b=base+j;
          if((prev.cols[i+1]??Infinity)<(cols[j+1]??Infinity)){idx.push(a,a+1,b);i++}
          else {idx.push(a,b+1,b);j++}
        }
      }
      prev = {base, cols};
    }
    if(idx.length){ const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new T.Float32BufferAttribute(col, 3)); geo.setAttribute('aHot', new T.Float32BufferAttribute(hot, 1)); geo.setIndex(idx); geo.computeVertexNormals();
      if(wallChunk)geo.setAttribute('reef',new T.Float32BufferAttribute(reef,3));
      const m = new T.Mesh(geo, wallChunk?cliff.material:groundMat); m.frustumCulled = false; g.add(m); }
    // what grows and lives on the floor
    const L_ = {table: [], brain: [], stag: [], fan: [], anemone: [], sponge: [], tubeSponge: [], clam: [], rock: [], kelp: [], xmas: [], eel: [], tube: [], chimney: [], glass: [], grass: [], boneWorm: [], frond: []};
    const put = (key, s, o, sc, o2) => { const zz = zoneAt(s); const p = at3(s, o, 0, {}); const y = floorAt(s, o, p.x, p.z); if(y == null) return null; const it = Object.assign({x: p.x, y: y - 0.1, z: p.z, sx: sc, ry: r(0, TAU)}, o2 || {}); L_[key].push(it); return it; };
    const clear = (s, o, rad) => Math.abs(o - lineAt(s)) > rad;
    for(let s = s0; s < s1; s += 2){
      const z = zoneAt(s).id;
      if(z === 'lagoon' || (z === 'breach' && s > AT.splash - 140)){
        if(R0r() < 0.5){ const o = r(-60, 60); if(clear(s, o, 6)) put('grass', s, o, r(0.8, 1.6)); }
        if(s > 80 && s < 520 && R0r() < 0.9) for(let j = 0; j < 3; j++){ const o = r(-26, 26); if(clear(s, o, 2.5)) put('eel', s, o, r(0.7, 1.1), {ry: 0.6 + r(-0.2, 0.2)}); }
        if(R0r() < 0.08){ const o = r(-70, 70); if(clear(s, o, 8)) put(pick(['brain', 'stag', 'table']), s, o, r(0.8, 2), {c: c.setHSL(r(0, 1), 0.45, 0.6).clone()}); }
      }
      if(z === 'coral'){
        for(let j = 0; j < 3; j++){ const o = r(-75, 75); if(!clear(s, o, 7)) continue; const kind = pick(['table', 'brain', 'brain', 'stag', 'stag', 'fan', 'sponge', 'tubeSponge', 'anemone', 'clam']), sc = kind === 'table' ? r(1.2, 3.2) : kind === 'fan' ? r(1.2, 2.6) : kind === 'clam' ? r(0.6, 1.1) : kind === 'anemone' ? r(0.6, 1.2) : r(0.9, 2.4);
          const it = put(kind, s, o, sc, {c: kind === 'brain' ? c.setHSL(r(0.05, 0.2), 0.5, 0.62).clone() : kind === 'stag' ? c.setHSL(pick([0.0, 0.08, 0.6, 0.8]), 0.55, 0.62).clone() : kind === 'table' ? c.setHSL(r(0.05, 0.12), 0.3, 0.75).clone() : kind === 'fan' ? c.setHSL(pick([0.92, 0.98, 0.08]), 0.6, 0.6).clone() : kind === 'sponge' || kind === 'tubeSponge' ? c.setHSL(pick([0.02, 0.08, 0.13, 0.78, 0.85]), 0.7, 0.6).clone() : c.set(0xffffff).clone()});
          if(it && kind === 'brain' && R0r() < 0.7) for(let w = 0; w < 6; w++) L_.xmas.push({x: it.x + r(-0.6, 0.6) * sc, y: it.y + sc * 0.62 - 0.05, z: it.z + r(-0.6, 0.6) * sc, sx: r(0.25, 0.4), ry: r(0, TAU), c: c.setHSL(pick([0.0, 0.08, 0.15, 0.55, 0.75]), 0.9, 0.55).clone()}); }
        if(R0r() < 0.2){ const o = r(-80, 80); if(clear(s, o, 9)) put('rock', s, o, r(1.5, 4), {sy: r(1, 2.5), c: c.setHSL(0.08, 0.25, 0.5).clone()}); }
      }
      if(z === 'sardine' && R0r() < 0.05){ const o = r(-80, 80); put('rock', s, o, r(2, 6), {sy: r(1, 2), c: c.setHSL(0.1, 0.15, 0.45).clone()}); }
      if(z === 'kelp'){
        // the forest: stipes all the way to the surface, close either side of the line and through it where it weaves away
        for(let j = 0; j < 3; j++){ const o = r(-70, 70); if(!clear(s, o, 4.2)) continue; const p = at3(s, o, 0, {}), y = floorAt(s, o, p.x, p.z); if(y == null) continue; const ht = -0.4 - y;
          L_.kelp.push({x: p.x, y, z: p.z, sx: ht, ry: r(0, TAU), c: c.setHSL(0.1, 0.2, r(0.8, 1)).clone()}); }
        if(R0r() < 0.3){ const o = r(-60, 60); if(clear(s, o, 6)) put('rock', s, o, r(1.5, 4.5), {sy: r(0.8, 2), c: c.setHSL(pick([0.92, 0.95, 0.05, 0.08]), 0.32, r(0.34, 0.46)).clone()}); }   // rock crusted pink with coralline algae
        // under the giants: golden kelp on the rock, and a gully of cobbles below the line
        for(let j = 0; j < 4; j++){ const o = r(-50, 50); put('frond', s, o, r(1.8, 4.2), {c: c.setHSL(r(0.1, 0.13), 0.2, r(0.85, 1)).clone()}); }
        if(R0r() < 0.7){ const o = lineAt(s) + r(-8, 8); put('rock', s, o, r(0.4, 1), {sy: r(0.3, 0.6), c: c.setHSL(r(0.02, 0.1), 0.1, r(0.5, 0.7)).clone()}); }
      }
      if(z === 'court'){
        if(R0r() < 0.3){ const sd = R0r() < 0.5 ? -1 : 1, o = sd * r(36, 70); put('rock', s, o, r(2.5, 6), {sy: r(1, 2.2), c: c.setHSL(0.07, 0.15, 0.38).clone()}); }
        if(R0r() < 0.2){ const o = r(-30, 30); if(clear(s, o, 5)) put('grass', s, o, r(0.6, 1.2)); }
      }
      if(z === 'slide' && R0r() < 0.15){ const o = r(-60, 60); if(clear(s, o, 8)) put('rock', s, o, r(1, 3.5), {sy: r(0.6, 1.4), c: c.setHSL(0.08, 0.2, 0.4).clone()}); }
      if(z === 'smokers'){
        if(R0r() < 0.09){ const sd = R0r() < 0.5 ? -1 : 1, o = sd * r(9, 60); const it = put('chimney', s, o, r(2.2, 4.5), {sy: r(3, 7)}); if(it) it.smoke = 1; }
        if(R0r() < 0.5) for(let j = 0; j < 4; j++){ const o = r(-40, 40); if(clear(s, o, 4)) put('tube', s, o, r(0.8, 1.5)); }
        if(R0r() < 0.12){ const o = r(-60, 60); if(clear(s, o, 6)) put('rock', s, o, r(1.5, 4), {sy: r(0.6, 1.6), c: c.set(0x333038).clone()}); }
      }
      if(z === 'giant' && R0r() < 0.3){ const sd = R0r() < 0.5 ? -1 : 1, o = sd * r(30, 70); put('rock', s, o, r(3, 9), {sy: r(1, 3), c: c.set(0x3a3440).clone()}); }
      if(z === 'fall'){
        if(R0r() < 0.2){ const o = r(-50, 50); if(clear(s, o, 6)) put('glass', s, o, r(0.6, 1.4), {sy: r(0.8, 2.2)}); }
      }
    }
    if(wallChunk)cliff.populate(g,s0,s1);
    const coral = FM.coral, soft = FM.soft;
    inst(F.table, coral, L_.table, g, true); inst(F.brain, coral, L_.brain, g, true); inst(F.stag, coral, L_.stag, g, true); inst(F.fan, soft, L_.fan, g, true); inst(F.anemone, FM.anemone, L_.anemone, g, true);
    inst(F.sponge, coral, L_.sponge, g, true); inst(F.tubeSponge, coral, L_.tubeSponge, g, true); inst(F.clam, coral, L_.clam, g, true); inst(F.rock, FM.rock, L_.rock, g, true); inst(F.kelp, FM.kelp, L_.kelp, g, true); inst(F.frond, FM.grass, L_.frond, g, true);
    inst(F.xmas, FM.xmas, L_.xmas, g, true); inst(F.eel, FM.eel, L_.eel, g, true); inst(F.tube, FM.tube, L_.tube, g, true); inst(F.chimney, FM.chimney, L_.chimney, g, true); inst(F.glass, FM.glass, L_.glass, g, true); inst(F.grass, FM.grass, L_.grass, g, true);
    g.userData.smoke = L_.chimney.map(it => V(it.x, it.y + it.sy * 6, it.z));
    g.userData.anem = L_.anemone.map(it => V(it.x, it.y + it.sx * 0.8, it.z));
    scene.add(g); return g;
  }
  const chunks = new Map();
  function dropChunk(k){ const g = chunks.get(k); if(!g) return; scene.remove(g); g.traverse(o => { if(o.isInstancedMesh) o.dispose(); else if(o.isMesh) o.geometry.dispose(); }); chunks.delete(k); }
  function wanted(s){ const a = Math.floor((s - 300) / CH), b = Math.floor((s + 900) / CH), out = []; for(let k = a; k <= b; k++) out.push(((k % NCH) + NCH) % NCH); return out; }
  function stream(s, all){
    const want = wanted(s), set = new Set(want);
    for(const k of [...chunks.keys()]) if(!set.has(k)) dropChunk(k);
    let built = 0; for(const k of want){ if(chunks.has(k)) continue; if(!all && built) break; try{ chunks.set(k, buildChunk(k)); }catch(e){ log('Strip ' + k + ' failed: ' + e.message + ' · ' + String(e.stack || '').split('\n')[1]); chunks.set(k, new T.Group()); } built++; }
  }

  /* ---------- the craft: a glider with wings like a manta's; you ride on top, in an open cockpit. There are two of them: one rider has the first to
     themselves, on the line, exactly as before. With two riders the bike has the first and the rower flies the second (amber where the first is cyan) off its left wing ---------- */
  const mats = {
    hull: new T.MeshStandardMaterial({color: 0xe8f2f4, roughness: 0.35, metalness: 0.3}), dark: new T.MeshStandardMaterial({color: 0x123040, roughness: 0.5, metalness: 0.5}),
    wing: new T.MeshStandardMaterial({color: 0x1a6a80, roughness: 0.4, metalness: 0.25, side: T.DoubleSide}), glow: new T.MeshStandardMaterial({color: 0x081418, emissive: 0x40f0ff, emissiveIntensity: 2.2, roughness: 0.3}),
    lamp: new T.MeshBasicMaterial({color: 0xfff6d8})
  };
  const mats2 = Object.assign({}, mats, {wing: new T.MeshStandardMaterial({color: 0x8a4a26, roughness: 0.4, metalness: 0.25, side: T.DoubleSide}), glow: new T.MeshStandardMaterial({color: 0x181008, emissive: 0xffa540, emissiveIntensity: 2.2, roughness: 0.3})});
  const RIM = 0.62;
  function makeGlider(mats){
    const craft = new T.Group(), hull = new T.Group(); craft.add(hull); scene.add(craft);
    const body = new T.Group(); hull.add(body); body.scale.setScalar(0.72); body.position.y = 0.02;   // the glider's own parts, smaller than the rider's scale
    { const pr = []; for(let i = 0; i <= 18; i++){ const u = i / 18; pr.push(new T.Vector2(Math.max(0.02, Math.sin(Math.PI * Math.pow(u, 0.7)) * 0.95), (u - 0.5) * 5.4)); }
      const pod = new T.Mesh(new T.LatheGeometry(pr, 20), mats.hull); pod.rotation.x = -Math.PI / 2; pod.scale.set(1.05, 1, 0.6); hull.add(pod);
      const rim = new T.Mesh(new T.TorusGeometry(1, 0.09, 8, 28), mats.dark); rim.rotation.x = Math.PI / 2; rim.scale.set(0.72, 1.45, 1); rim.position.set(0, RIM - 0.02, 0.35); hull.add(rim);
      const hole = new T.Mesh(new T.CircleGeometry(1, 28), new T.MeshStandardMaterial({color: 0x06090c, roughness: 1})); hole.rotation.x = -Math.PI / 2; hole.scale.set(0.7, 1.42, 1); hole.position.set(0, RIM - 0.06, 0.35); hull.add(hole);
      const stripe = new T.Mesh(new T.TorusGeometry(1, 0.035, 6, 40), mats.glow); stripe.rotation.x = Math.PI / 2; stripe.scale.set(0.98, 2.55, 1); stripe.position.set(0, 0.05, 0); hull.add(stripe);
      for(const sd of [-1, 1]){ const l = new T.Mesh(new T.CircleGeometry(0.16, 14), mats.lamp); l.position.set(sd * 0.42, 0.05, -2.62); l.rotation.y = Math.PI; hull.add(l); }
      const tail = new T.Mesh(new T.ShapeGeometry(new T.Shape([new T.Vector2(0, 0), new T.Vector2(1.6, 0.25), new T.Vector2(1.7, 1.2), new T.Vector2(0.6, 0.15)])), mats.wing); tail.rotation.y = -Math.PI / 2; tail.position.set(0, 0.3, 1.6); body.add(tail); }
    // the wings beat in time with your legs or your strokes
    const wings = [-1, 1].map(sd => { const pivot = new T.Group(); pivot.position.set(sd * 0.85, 0.02, 0.2); body.add(pivot);
      const sh = new T.Shape([new T.Vector2(0, -1.6), new T.Vector2(1.6, -0.6), new T.Vector2(3.4, 0.5), new T.Vector2(3.6, 0.9), new T.Vector2(2.0, 1.1), new T.Vector2(0.4, 1.5), new T.Vector2(0, 1.3)]);
      const w = new T.Mesh(new T.ShapeGeometry(sh, 6), mats.wing); w.rotation.x = -Math.PI / 2; w.scale.x = sd; pivot.add(w);
      const edge = new T.Mesh(new T.BoxGeometry(3.6, 0.05, 0.08), mats.glow); edge.position.set(sd * 1.8, 0.01, -0.55); edge.rotation.y = sd * -0.55; pivot.add(edge);
      const jet = new T.Mesh(new T.CylinderGeometry(0.28, 0.34, 1.6, 14), mats.dark); jet.rotation.x = Math.PI / 2; jet.position.set(sd * 1.5, -0.25, 0.6); pivot.add(jet);
      const ring = new T.Mesh(new T.TorusGeometry(0.3, 0.05, 6, 18), mats.glow); ring.position.set(sd * 1.5, -0.25, 1.42); pivot.add(ring);
      return pivot; });
    return {craft, hull, body, wings, lane: '', machine: null, ph: 0, s: 0, lat: 0, roll: 0};
  }
  const G1 = makeGlider(mats), G2 = makeGlider(mats2); G2.craft.visible = false;
  const {craft, hull, body, wings} = G1;   // the first glider: the lights, the camera and the set pieces are all worked out from it
  // headlamps: a beam ahead and a soft light round the craft (always in the scene, so the count of lights never changes)
  const beam = new T.SpotLight(0xfff0d0, 0, 90, 0.5, 0.55, 1.1); beam.position.set(0, 0.4, -2.4); craft.add(beam); beam.target.position.set(0, -2, -30); craft.add(beam.target);
  const fill = new T.PointLight(0x9fe8ff, 0, 22, 1.6); fill.position.set(0, 2.2, 0.5); craft.add(fill);
  const RS = 1.3, MOUNT = {bike: {y: RIM - 1.04 * RS, z: 0.35, eye: V(0, 1.9, -0.32)}, row: {y: RIM - 0.6 * RS, z: 0.15}};
  // lane and machine are the first glider's: the only rider, or the bike when there are two
  let lane = '', machine = null, floatsWas = [], wheelWas = true;
  function mount(g, l){
    unmount(g); g.lane = l; const m = g.machine = l === 'bike' ? kit.bike : kit.boat; if(g === G1){ lane = l; machine = m; } if(!m) return;
    g.hull.add(m); m.position.set(0, MOUNT[l].y, MOUNT[l].z); m.rotation.set(0, 0, 0); m.quaternion.identity(); m.scale.setScalar(RS); m.visible = true;
    if(l === 'row'){ floatsWas = (kit.floats || []).map(f => f.visible); (kit.floats || []).forEach(f => { f.visible = false; }); if(kit.sternWheel){ wheelWas = kit.sternWheel.visible; kit.sternWheel.visible = false; } }
    log('Rider on the ' + l + (g === G2 ? ' (second glider)' : ''));
  }
  function unmount(g){
    const m = g.machine, was = g.lane; g.machine = null; g.lane = ''; if(g === G1){ machine = null; lane = ''; } if(!m) return;
    kit.scene.add(m); m.position.set(0, 0, 0); m.quaternion.identity(); m.rotation.set(0, 0, 0); m.scale.setScalar(1);
    if(was === 'row'){ (kit.floats || []).forEach((f, i) => { f.visible = floatsWas[i] !== false; }); if(kit.sternWheel) kit.sternWheel.visible = wheelWas; }
  }

  /* ---------- the duo: one lap position for the pair, as on Painted Worlds and Prism Duo. pairD is how far the bike is ahead of the rower: each sits half of it
     either side of the lap position, and at DMAX the one in front tows the other. With one rider none of this moves and the second glider is put away ---------- */
  const DUO_OFF = 4.4, DUO_WIDE = 6.8, DUO_UP = 2, DMAX = 14;   // the second glider flies to the left and above, wings overlapping the first's; where the water is too shallow to stack them it moves out to the side instead
  let two = false, pairD = 0, towing = false, towK = 0, towSaid = -99, duoLat = 0, duoUp = 0, duoShown = 0;
  const focus = V();   // what the camera frames: the one glider, or the middle of the two
  const gliders = () => two ? [G1, G2] : [G1];
  const rear = () => two && pairD > 0 ? G2 : G1;   // whoever is behind: the one a chase is after
  const tow = new T.Mesh(new T.CylinderGeometry(0.035, 0.035, 1, 6, 1, true), new T.MeshBasicMaterial({color: 0xcff8ff, transparent: true, opacity: 0, depthWrite: false})); tow.visible = false; tow.frustumCulled = false; scene.add(tow);

  /* ---------- particles: bubbles, glowing plankton, silt, smoke, spray; and the snow that is always falling ---------- */
  const bubbles = particles(T, scene, {n: 700, color: 0xe8fbff, soft: 0.5, drag: 0.6});
  const plankton = particles(T, scene, {n: 900, color: 0x48ffd8, soft: 0.8, drag: 1.2, add: true});
  const silt = particles(T, scene, {n: 1400, color: 0x7a6a58, soft: 0.95, drag: 0.4, order: 1});
  const smoke = particles(T, scene, {n: 700, color: 0x141018, soft: 0.95, drag: 0.3, order: 1});
  const ink = particles(T, scene, {n: 300, color: 0x0a0608, soft: 0.95, drag: 1.1, order: 1});
  const spray = particles(T, scene, {n: 900, color: 0xffffff, soft: 0.7, drag: 0.3});
  const eggs = particles(T, scene, {n: 600, color: 0xffa8c0, soft: 0.7, drag: 0.8});
  spray.gravity = 9;
  const pools = [bubbles, plankton, silt, smoke, ink, spray, eggs];
  // fields of points that travel with the camera: marine snow, and in the dark the lanternfish rising
  function drift(o){
    const n = o.n, pos = new Float32Array(n * 3), sd = new Float32Array(n); for(let i = 0; i < n * 3; i++) pos[i] = Math.random(); for(let i = 0; i < n; i++) sd[i] = Math.random();
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('aS', new T.BufferAttribute(sd, 1));
    const u = Object.assign(T.UniformsUtils.clone(T.UniformsLib.fog), {uT: U.uT, uCam: {value: V(0, 0, 0)}, uBox: {value: o.box}, uSize: {value: o.size}, uCol: {value: new T.Color(o.col)}, uA: {value: 0}, uRise: {value: o.rise || 0}, uScale: {value: 600}, uTw: {value: o.tw || 0}, uDrift: U.uDrift});
    const m = new T.ShaderMaterial({transparent: true, depthWrite: false, blending: o.add ? T.AdditiveBlending : T.NormalBlending, fog: true, uniforms: u,
      vertexShader: `attribute float aS; uniform float uT, uBox, uSize, uRise, uScale, uTw; uniform vec3 uCam, uDrift; varying float vA;
        #include <fog_pars_vertex>
        void main(){ vec3 p = position * uBox; p.y += uT * uRise * (0.6 + aS * 0.8); p.x += sin(uT * 0.3 + aS * 20.0) * 0.6; p += uDrift * (0.6 + aS * 0.8); p = mod(p - uCam + uBox * 0.5, uBox) + uCam - uBox * 0.5;
          vec4 mvPosition = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mvPosition; gl_PointSize = uSize * uScale / max(0.6, -mvPosition.z);
          vA = mix(1.0, 0.5 + 0.5 * sin(uT * (2.0 + aS * 5.0) + aS * 40.0), uTw);
          #include <fog_vertex>
        }`,
      fragmentShader: `uniform vec3 uCol; uniform float uA; varying float vA;
        #include <fog_pars_fragment>
        void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; float a = (1.0 - smoothstep(0.3, 1.0, d)) * uA * vA; if(a < 0.004) discard; float ff = smoothstep(fogNear, fogFar, vFogDepth);
          gl_FragColor = vec4(uCol * (${o.add ? '1.0 - ff' : '1.0'}), a * (1.0 - ff));
          #include <colorspace_fragment>
        }`});
    const pts = new T.Points(g, m); pts.frustumCulled = false; pts.renderOrder = 2; scene.add(pts); return {pts, u};
  }
  const bloomStep=bloom(T,scene,U,kit.quality===0);
  const snow = drift({n: 2600, box: 70, size: 0.05, col: 0xe8f0ff});
  const lanterns = drift({n: 2000, box: 110, size: 0.12, col: 0x7ff8ff, add: true, rise: 1.6, tw: 1});
  const deepStars = drift({n: 600, box: 120, size: 0.22, col: 0x6a8cff, add: true, tw: 1});
  // speed lines round the camera: faint in the crossings, a storm in the ascent
  const stk = [], stkMat = new T.MeshBasicMaterial({color: 0xe8f8ff, transparent: true, opacity: 0, depthWrite: false, fog: false});
  const streaks = new T.InstancedMesh(new T.BoxGeometry(0.025, 0.025, 1), stkMat, 90); streaks.frustumCulled = false; streaks.renderOrder = 6; scene.add(streaks);
  for(let i = 0; i < 90; i++) stk.push({s: rr(-10, 120), a: rr(0, TAU), r: rr(3, 10)});
  // rain in the air, when you burst out of the water on a rainy lap: streaks falling round the camera
  const RN = 500, rainPos = new Float32Array(RN * 6), rainD = Array.from({length: RN}, () => ({x: rr(-30, 30), y: rr(0, 30), z: rr(-30, 30), v: rr(14, 20)})), rainGeo = new T.BufferGeometry();
  rainGeo.setAttribute('position', new T.BufferAttribute(rainPos, 3)); const rainLines = new T.LineSegments(rainGeo, new T.LineBasicMaterial({color: 0xd8e2ec, transparent: true, opacity: 0.4, depthWrite: false}));
  rainLines.frustumCulled = false; rainLines.visible = false; scene.add(rainLines);

  /* ---------- the logbook: the species you have seen, kept for each rider ---------- */
  // one book for each rider, under their name, and both get the credit when two ride. A rider with no name of their own keeps the book the level always had
  const logName = l => { const n = S[l] && S[l].label; return !n || n === 'Bike' || n === 'Rower' ? 'You' : String(n); };
  const books = {};
  const bookOf = l => { const name = logName(l), k = 'fathom.log.' + name; if(!books[k]){ let set; try{ set = new Set(JSON.parse(localStorage.getItem(k) || '[]')); }catch(e){ set = new Set(); } books[k] = {k, name, set}; } return books[k]; };
  const ridersNow = () => { const a = ['bike', 'row'].filter(k => S[k] && S[k].who); return a.length ? a : [lane || 'row']; };
  const booksNow = () => [...new Set(ridersNow().map(bookOf))];
  const cardQ = [], seenLap = new Set();
  const guide=fieldGuide({T,life,R,spotted,queue:cardQ,seen:seenLap,scene,live:(k,t)=>habitatStep.view(k,t)||crewStep.view(k,t)||sceneView(k,t)});
  // target: the animal itself, for the close look in the cinematic view: an object, a herd (the one nearest you stands for it), a point, or a function that gives a point.
  // size: about how long it is, in metres (or how big the group is), to frame it by. No target: the card only.
  function spotted(key, tgt, size){
    if(!SPECIES[key] || seenLap.has(key)) return; seenLap.add(key);
    const bs = booksNow(), news = bs.filter(b => !b.set.has(key)), fresh = news.length > 0;
    for(const b of news){ b.set.add(key); try{ localStorage.setItem(b.k, JSON.stringify([...b.set])); }catch(e){} }
    cardQ.push({key, fresh, who: fresh && news.length < bs.length ? news[0].name : '', tgt: tgt || null, size: size || 0});
    if(fresh) sfx.play('fa-chime'); log('Spotted ' + SPECIES[key][0] + (fresh ? ' (new' + (news.length < bs.length ? ' for ' + news[0].name : '') + ')' : ''));
  }

  /* ---------- sounds ---------- */
  sfx.add('fa-chime', (p, tone) => { [1568, 2093, 2637, 3136].forEach((f, i) => tone({f, dur: 0.5, vol: 0.05, at: i * 0.06, type: 'sine'})); });
  sfx.add('fa-song', (p, tone) => { const b = 90 + Math.random() * 60; tone({f: b, f2: b * 1.9, dur: 2.6, vol: 0.16 * p.vol, a: 0.8, vib: 4, vibAmt: 0.02, lp: 900}); tone({f: b * 2.1, f2: b * 1.3, dur: 2.2, vol: 0.08 * p.vol, a: 0.6, at: 2.3, lp: 1200}); });
  sfx.add('fa-click', (p, tone, hiss) => { for(let i = 0; i < (p.n || 6); i++) hiss({type: 'highpass', f: 2500, dur: 0.025, vol: 0.32 * p.vol, at: i * (p.gap || 0.18), a: 0.002, pan: p.pan}); });
  sfx.add('fa-whistle', (p, tone) => { const f = 5200 + Math.random() * 2500; tone({f, f2: f * (Math.random() < 0.5 ? 1.5 : 0.7), dur: 0.35, vol: 0.035 * p.vol, pan: p.pan, vib: 14, vibAmt: 0.04}); });
  sfx.add('fa-bubble', (p, tone) => { for(let i = 0; i < 4; i++){ const f = 300 + Math.random() * 500; tone({f, f2: f * 2.2, dur: 0.07, vol: 0.05 * p.vol, at: i * 0.05, pan: p.pan}); } });
  sfx.add('fa-rumble', (p, tone, hiss) => { hiss({type: 'lowpass', f: 300, f2: 90, dur: 3, vol: 0.5 * p.vol, a: 0.4}); tone({f: 38, f2: 30, dur: 2.8, vol: 0.3 * p.vol, a: 0.5}); });
  sfx.add('fa-splash', (p, tone, hiss) => { hiss({type: 'lowpass', f: 3500, f2: 300, dur: 1.6, vol: 0.45 * p.vol, a: 0.01}); hiss({f: 900, f2: 200, q: 0.6, dur: 0.9, vol: 0.25 * p.vol, a: 0.02, at: 0.05}); });
  sfx.add('fa-alarm', (p, tone) => { for(let i = 0; i < 6; i++) tone({f: 1200, f2: 1600, dur: 0.12, vol: 0.05 * p.vol, at: i * 0.16, type: 'triangle'}); });
  sfx.add('fa-hiss', (p, tone, hiss) => { hiss({f: 1800, f2: 900, q: 0.5, dur: 1.4, vol: 0.12 * p.vol, a: 0.3, pan: p.pan}); });
  sfx.add('fa-surface', (p, tone, hiss) => { hiss({type: 'lowpass', f: 5000, f2: 800, dur: 1.2, vol: 0.5 * p.vol, a: 0.005}); tone({f: 200, f2: 900, dur: 0.4, vol: 0.12 * p.vol}); });

  sfx.add('fa-snap', (p, tone, hiss) => { hiss({type: 'highpass', f: 3000 + Math.random() * 3500, dur: 0.012, vol: 0.05 * p.vol, a: 0.001, pan: p.pan}); });
  sfx.add('fa-groan', (p, tone) => { const f = 120 + Math.random() * 60; tone({f, f2: f * 0.62, type: 'sawtooth', lp: 380, dur: 3.2, vol: 0.045 * p.vol, a: 1, vib: 2.5, vibAmt: 0.03, pan: p.pan}); });
  sfx.add('fa-twinkle', (p, tone) => { const f = 1800 + Math.random() * 1600; tone({f, dur: 1.4, vol: 0.012 * p.vol, a: 0.02, pan: p.pan}); tone({f: f * 1.5, dur: 1, vol: 0.006 * p.vol, at: 0.12, pan: p.pan}); });
  sfx.add('fa-bells', (p, tone) => { [196, 247, 294, 392, 294].forEach((f, i) => { tone({f, dur: 3.4, vol: 0.03 * p.vol, a: 0.006, at: i * 0.6, lp: 1400, pan: p.pan}); tone({f: f * 2.76, dur: 1.4, vol: 0.008 * p.vol, a: 0.004, at: i * 0.6, pan: p.pan}); }); });
  sfx.add('fa-creak', (p, tone, hiss) => { hiss({f: 500 + Math.random() * 300, f2: 380, q: 14, dur: 0.8, vol: 0.05 * p.vol, a: 0.2, pan: p.pan}); });

  /* ---------- speech lines ---------- */
  const LINES = {
    start: ['Breathe out. Here we go.', 'Water’s warm today.', 'Ten minutes, one dive.'],
    eels: ['They’re hiding from me!', 'Garden eels. They never leave home.'],
    turtle: ['Hello, turtle.', 'It’s looking right at me.'],
    reef: ['Look at all this colour.', 'It’s like flying over a city.'],
    manta: ['A manta at the car wash.', 'Six metres of manta. Wow.'],
    ball: ['Through the sardines!', 'So many fish!'],
    lunge: ['WHALE! Below!', 'It just swallowed half the ball!'],
    kelp: ['It’s a cathedral.', 'Light through the kelp. Gorgeous.'],
    lions: ['Sea lions! Show-offs.', 'They’re doing loops round me.'],
    octo: ['Octopus! Three hearts, that one.', 'Look at it unfold.'],
    court: ['They’re all talking at once.', 'Their colours are copying me!', 'That patch of sand just got up!'],
    courtHunt: ['It had tentacles hidden in there!', 'That crab never saw it coming.'],
    courtInk: ['It went white, then it was gone!', 'It left an ink copy of itself.'],
    edge: ['Over the edge…', 'That’s a long way down.'],
    slide: ['The slope’s moving!', 'Go go go!'],
    escaped: ['Out of the dust!', 'Made it.'],
    silted: ['Can’t see a thing!', 'Silted!'],
    blue: ['Nothing but blue.', 'Listen. Singing.'],
    whale: ['That’s… the biggest thing alive.', 'It took ages to go by.'],
    dark: ['Lights on.', 'Everything glows down here.'],
    siph: ['How long is that thing?', 'It’s a rope made of animals.'],
    angler: ['That light has teeth!', 'Don’t follow the light.'],
    vents: ['Black smoke from the sea floor.', 'It’s hot down here.'],
    alarm: ['What’s that flashing?', 'It’s calling something…'],
    squid: ['GIANT SQUID!', 'Those eyes!'],
    sperm: ['The whale! It came for the squid!', 'Saved by a sperm whale.'],
    inked: ['Ink everywhere!', 'It got me!'],
    fall: ['A whale skeleton…', 'One whale feeds this place for fifty years.'],
    up: ['Follow it up!', 'Stay in its wake!'],
    breach: ['AIR!', 'Look at the island!', 'We’re flying!'],
    lap: ['Again!', 'Back in the lagoon.'],
    rays: ['Eagle rays! Flying in formation.', 'Look at the spots on those rays.'],
    sharks: ['Reef sharks, having a nap.', 'Whitetips. They’re just resting.'],
    whalers: ['Sharks in the sardines!', 'They’re going right through the ball.'],
    octoJet: ['It jetted off!', 'Ink! Where did it go?'],
    whaleShark: ['A whale shark! Biggest fish in the sea.', 'Look at all those spots.'],
    mola: ['What IS that?', 'A sunfish. It’s all head!'],
    webOcto: ['Look at that web! Like an umbrella.', 'A red octopus, swimming like a jellyfish.'],
    deathStar: ['That starfish has about fifty arms!', 'Red dots on every tip. Are those eyes?'],
    myth: ['Is that… a city? On a turtle?', 'Lights. There are lights on its back!', 'Nobody is going to believe this.'],
    sleeper: ['Something big and slow down here.', 'A shark, at the bones.'],
    crabs: ['Crabs! Swimming!', 'A whole swarm of little crabs.'],
    turtles: ['Two turtles, dancing.', 'Loggerheads. Look at the heads on them.'],
    hunt: ['It’s hunting!', 'It threw itself over that rock like a net.'],
    rain: ['Hear the rain up top?', 'Rain on the surface.'],
    choppy: ['Bumpy up there today.', 'Feel the swell?'],
    tow: ['Hold on, I’ve got you.', 'Tow line’s tight. Catch up!']
  };
  const used = {};
  const say = (cat, delay) => { const l = LINES[cat]; if(!l) return; let i; do i = Math.floor(Math.random() * l.length); while(l.length > 1 && i === used[cat]); used[cat] = i; later(delay ?? 0.4, () => { try{ const a = ridersNow(); kit.CHAT.say(a[Math.floor(Math.random() * a.length)], l[i]); }catch(e){} }); };

  /* ---------- the animals and the set pieces ---------- */
  const actors = [], timers = [], spots = [], takes = [], leads = [];
  let clock = 0, lapNo = 1, cues = [], chase = null, heart = 0, said = new Set();
  const later = (sec, fn) => timers.push({at: clock + sec, fn});
  const act = fn => actors.push(fn);
  const spot = (o, r, secs) => { if(o) spots.push({o, r, until: clock + secs}); };
  const Fv = V(), Rv = V(), Uv = V(), M4 = new T.Matrix4(), WUP = V(0, 1, 0), P1 = V(), P2 = V(), Qa = {}, Qb = {};
  // the frame of the course at s: forward (with the slope), right, up
  function frameAt(s, roll, out){ const q = track.at(s, out || Qa); const s1 = HEIGHT(s + 2) - HEIGHT(s - 2); Fv.set(q.tx, s1 / 4, q.tz).normalize(); Rv.crossVectors(Fv, WUP).normalize(); Uv.crossVectors(Rv, Fv).normalize(); if(roll){ Rv.applyAxisAngle(Fv, roll); Uv.applyAxisAngle(Fv, roll); } return q; }
  // put something on the course at s, o metres to the right, up metres above the line, facing along it (dir -1: facing back), pitched and rolled
  function place(obj, s, o, up, dir = 1, pitch = 0, roll = 0, yaw = 0){
    const q = frameAt(s, roll, Qb); obj.position.set(q.x + q.rx * o, HEIGHT(s) + up, q.z + q.rz * o);
    P2.copy(Fv).multiplyScalar(-dir); if(yaw) P2.applyAxisAngle(Uv, yaw); if(pitch) P2.applyAxisAngle(Rv, pitch);
    P1.crossVectors(Uv, P2).normalize(); const up2 = V().crossVectors(P2, P1); M4.makeBasis(P1, up2, P2); obj.quaternion.setFromRotationMatrix(M4); return obj;
  }
  const VIS = len => len < 0.5 ? 2.4 : len < 1.6 ? 1.8 : len < 4 ? 1.35 : 1;   // small animals drawn larger than life, so they read on the big screen
  const make = k => { const m = life.make(k); m.scale.multiplyScalar(VIS(life.B[k].len)); scene.add(m); m.visible = false; return m; };
  // the cast, built once
  const turtle = make('greenTurtle'), manta = make('manta'), bryde = make('bryde'), octo = make('gpo'), blueWhale = make('blueWhale'), angler = make('angler'), squid = make('giantSquid'), sperm = make('spermWhale');
  const dolphins = life.herd('dolphin', 8), gannets = life.herd('gannet', 10), lions = life.herd('seaLion', 3), parrots = life.herd('parrotfish', 10), cuttles = life.herd('cuttle', 60), hammers = life.herd('hammerhead', 46), dumbos = life.herd('dumbo', 3), spinners = life.herd('spinner', 6), garis = life.herd('garibaldi', 14), clowns = life.herd('clownfish', 30), tangs = life.herd('tang', 60), chromis = life.herd('chromis', 120);
  const whaleShark = make('whaleShark'), mola = make('mola'), sleeper = make('sleeperShark'), octo2 = make('commonOcto'), myth = make('mythTurtle'), webOcto = make('webbedOcto'), deathStar = make('deathStar');
  const crabs = life.herd('swimCrab', 110), loggers = life.herd('loggerhead', 2);
  const pinnacle = new T.Mesh(life.F.rock, new T.MeshStandardMaterial({color: 0x6a4a52, roughness: 1, flatShading: true})); pinnacle.visible = false; scene.add(pinnacle);
  const rays = life.herd('eagleRay', 3), whitetips = life.herd('whitetip', 4), whalers = life.herd('copperShark', 8);
  [dolphins, gannets, lions, parrots, cuttles, hammers, dumbos, spinners, garis, clowns, tangs, chromis, rays, whitetips, whalers, crabs, loggers].forEach(h => { h.visible = false; scene.add(h); });
  const herdSet = (h, i, x, y, z, qt, sc) => { D.position.set(x, y, z); D.quaternion.copy(qt); D.scale.setScalar((sc ?? h.userData.len) * VIS(h.userData.len)); D.updateMatrix(); h.setMatrixAt(i, D.matrix); };
  const herdDone = h => { h.instanceMatrix.needsUpdate = true; };
  // the bait balls
  const BR = [10, 13, 9], balls = AT.ball.map((s, i) => { const m = life.shoal({n: kit.quality < 2 ? 1400 : 3000, r: BR[i], h: BR[i] * 0.65, speed: 3.2, size: 0.42, back: 0x2a4a78, belly: 0xe8f0f8}); m.visible = false; scene.add(m); return {m, s, r: BR[i]}; });
  const ballMats = balls.map(b => b.m.userData.u);
  // the hammerheads' school overhead and the drifting chains and jellies
  const combs = Array.from({length: 7}, () => { const m = life.combJelly(rr(0.5, 1.1)); m.visible = false; scene.add(m); return m; });
  const atolla = life.jelly({col: 0x8a1a2a, glow: 0x3ab8ff, spin: 7, size: 1.2, tent: 20, tlen: 1.4}); atolla.visible = false; scene.add(atolla);
  const salps = (() => { const g = new T.Group(), mat = life.jellyMat({col: 0x8ab8d0, glow: 0xffffff, k: 0.55}); for(let c = 0; c < 5; c++){ const ch = new T.Group(); for(let i = 0; i < 14; i++){ const m = new T.Mesh(new T.CylinderGeometry(0.28, 0.32, 0.9, 10, 1, true), mat); m.rotation.z = Math.PI / 2; m.position.set(i * 0.95, Math.sin(i * 0.5) * 0.3, 0); ch.add(m); } ch.userData.ph = rr(0, TAU); g.add(ch); } g.visible = false; scene.add(g); return g; })();
  // the giant siphonophore: a glowing rope forty metres long, a colony of clones
  const siph = (() => { const n = 160, geo = new T.SphereGeometry(0.16, 8, 6), m = new T.InstancedMesh(geo, new T.MeshBasicMaterial({color: 0xffffff, transparent: true, opacity: 0.9, blending: T.AdditiveBlending, depthWrite: false}), n); const c = new T.Color();
    for(let i = 0; i < n; i++){ c.setHSL(0.5 + 0.1 * Math.sin(i * 0.4), 0.9, 0.45 + 0.15 * (i % 3 === 0)); m.setColorAt(i, c); } m.frustumCulled = false; m.visible = false; scene.add(m); m.userData.n = n; return m; })();
  // the whale fall: a skeleton on the plain, ribs arching over the line
  const skeleton = (() => { const g = new T.Group(), mat = new T.MeshStandardMaterial({color: 0xd8d2c0, roughness: 0.8, emissive: 0x101418, side: T.DoubleSide}); const len = 34;
    const spine = new T.Mesh(life.tubeAlong([V(0, 0.6, -len / 2), V(0, 1.4, -len / 4), V(0, 1.6, 0), V(0, 1.2, len / 4), V(0, 0.4, len / 2)], 0.55, 0.2, {rings: 30, n: 8}), mat); g.add(spine);
    for(let i = 0; i < 13; i++){ const z = -len * 0.32 + i * 1.5, h = 8.5 - Math.abs(i - 5) * 0.45, w = 7 - Math.abs(i - 5) * 0.3;
      for(const sd of [-1, 1]){ const rib = new T.Mesh(life.tubeAlong([V(0, h, z), V(sd * w * 0.75, h * 0.95, z + 0.3), V(sd * w, h * 0.45, z + 0.6), V(sd * w * 0.92, 0.0, z + 0.9)], 0.2, 0.09, {rings: 12, n: 6}), mat); g.add(rib); } }
    const skull = new T.Mesh(new T.BoxGeometry(5, 3, 8), mat); skull.position.set(0, 1.5, -len / 2 - 3); skull.rotation.set(0.15, 0.2, 0.1); g.add(skull);
    const worms = new T.InstancedMesh(life.F.boneWorm, life.FM.boneWorm, 120); const DD = new T.Object3D(); for(let i = 0; i < 120; i++){ const onRib = i % 3 === 0, z = rr(-len / 2, len / 2); DD.position.set(onRib ? rr(-6.5, 6.5) : rr(-0.6, 0.6), onRib ? rr(0.05, 0.5) : rr(0.9, 1.8), z); DD.scale.setScalar(rr(0.25, 0.5)); DD.updateMatrix(); worms.setMatrixAt(i, DD.matrix); } worms.frustumCulled = false; g.add(worms);
    g.visible = false; scene.add(g); return g; })();
  // the avalanche: a wall of silt and rolling boulders
  const boulders = new T.InstancedMesh(life.F.rock, life.FM.rock, 14); boulders.frustumCulled = false; boulders.visible = false; scene.add(boulders);
  const bould = Array.from({length: 14}, () => ({o: rr(-16, 16), d: rr(-4, 8), sz: rr(0.7, 2), sp: rr(0.8, 2), a: rr(0, TAU)}));

  /* ---------- life between the set pieces, so the water never feels empty ---------- */
  // far off: big shapes at the edge of what you can see, crossing the open water. Never logged: too far to be sure what they are
  const farWhale = make('bryde'), farManta = make('manta'), farTurtle = make('greenTurtle'), farSharks = life.herd('copperShark', 6), farDolph = life.herd('dolphin', 7);
  [farSharks, farDolph].forEach(h => { h.visible = false; scene.add(h); });
  const FAR = {lagoon: ['turtle'], coral: ['turtle', 'manta'], sardine: ['sharks', 'dolphins', 'whale'], wall: ['manta', 'sharks', 'whale'], blue: ['whale', 'sharks', 'manta', 'dolphins'], ascent2: ['dolphins', 'whale'], ascent3: ['dolphins', 'sharks']};
  const FORM = Array.from({length: 7}, (_, i) => V(Math.sin(i * 2.4) * (2 + i * 0.6), Math.cos(i * 1.7) * 1.2, i * 2.2 - 6));   // a loose formation for a pod or a pack
  let far = null, farNext = 4;
  const Pa = V(), Pb = V(), farObj = k => k === 'whale' ? farWhale : k === 'manta' ? farManta : k === 'turtle' ? farTurtle : k === 'sharks' ? farSharks : farDolph;
  function farHide(){ [farWhale, farManta, farTurtle, farSharks, farDolph].forEach(o => { o.visible = false; }); far = null; }
  function farAt(f, t, out){ const ss = f.s + f.vs * t, p = at3(ss, f.o + f.vo * t, f.up + Math.sin(t * 0.2) * 1.5, Qa); return out.set(p.x, Math.min(-0.9, p.y), p.z); }
  function farStep(dt, s, zn){
    if(far){ const f = far; f.t += dt; const o = farObj(f.k); farAt(f, f.t, Pa); farAt(f, f.t - 0.3, Pb);
      if(f.k === 'sharks' || f.k === 'dolphins'){ const n = f.k === 'sharks' ? 6 : 7; for(let i = 0; i < n; i++){ D.position.copy(Pa); D.lookAt(Pb); D.updateMatrix(); P1.copy(FORM[i]).applyQuaternion(D.quaternion); D.position.add(P1); D.position.y += f.k === 'dolphins' ? Math.sin(f.t * 2 + i) * 0.8 : 0; D.scale.setScalar(o.userData.len * VIS(o.userData.len)); D.updateMatrix(); o.setMatrixAt(i, D.matrix); } herdDone(o); }
      else { o.position.copy(Pa); o.lookAt(Pb); }
      if(f.t > f.life || past(f.s + f.vs * f.t, s) > 40 || !FAR[zn.id]){ o.visible = false; far = null; farNext = clock + rr(4, 10); }
      return; }
    if(clock < farNext) return; const pool = FAR[zn.id]; if(!pool || chase || DEPTH(s) > 400){ farNext = clock + 3; return; }
    const k = pool[Math.floor(Math.random() * pool.length)], side = zn.id === 'wall' ? -1 : Math.random() < 0.5 ? -1 : 1, near = k === 'turtle' ? 0.55 : 1;   // the Wall's open water is on its left
    far = {k, t: 0, life: 32, s: s + rr(80, 130) * near, o: side * rr(30, 50) * near, up: k === 'whale' ? rr(-14, -6) : k === 'turtle' ? rr(2.5, 6) : rr(-6, 5), vs: rr(-4, 4), vo: -side * rr(1.2, 2.6) * near};
    farObj(k).visible = true; }

  // schools hanging in mid-water: four kinds, set along the sunlit open sections; some sit on your line and part round you as you swim through
  const SCHOOL = [
    {n: 700, r: 9, h: 5, speed: 1.4, size: 0.5, back: 0x3a4a5c, belly: 0xb8c8d8},   // jacks: big silver fish milling slowly
    {n: 900, r: 7, h: 3.5, speed: 2.4, size: 0.32, back: 0x2a3a52, belly: 0xb4c4d8, hollow: true},   // small silver fish in a ring
    {n: 500, r: 10, h: 3, speed: 0.8, size: 0.75, back: 0x4a5040, belly: 0xc4c8b4},   // barracuda: long, still, hanging in the current
    {n: 900, r: 6, h: 3, speed: 3, size: 0.2, back: 0x1a5a7a, belly: 0xa8e0f0}];   // fry: a glittering cloud
  const schools = SCHOOL.map(o => { const m = life.shoal(Object.assign({}, o, {n: kit.quality < 2 ? Math.round(o.n * 0.55) : o.n})); m.visible = false; scene.add(m); return m; });
  const SCH_ZONES = {coral: 2, sardine: 3, kelp: 2, court: 1, wall: 4, blue: 3, ascent2: 2, ascent3: 3}, schoolAt = [];
  { const r0 = mkRnd(77); for(const z of ZONES){ const n = SCH_ZONES[z.id] || 0; for(let i = 0; i < n; i++){ const s = z.s0 + (i + 0.3 + r0() * 0.4) / n * (z.s1 - z.s0), onLine = r0() < 0.4;
      schoolAt.push({s, k: Math.floor(r0() * 4), o: onLine ? null : (r0() < 0.5 ? -1 : 1) * (9 + r0() * 14), up: onLine ? r0() * 1.5 : -3 + r0() * 9}); } } }
  function schoolStep(s){
    schools.forEach((m, k) => { let best = null, bd = 1e9; for(const q of schoolAt){ if(q.k !== k) continue; const d = past(q.s, s) > -280 && past(q.s, s) < 60 ? Math.abs(past(q.s, s)) : 1e9; if(d < bd){ bd = d; best = q; } }
      m.visible = !!best && airK < 0.5; if(!best) return; const u = m.userData.u; const p = at3(best.s, best.o == null ? lineAt(best.s) : best.o, best.up, Qa); m.position.set(p.x, p.y, p.z);
      u.uHoleP.value.copy(craft.position).sub(m.position);
      u.uHole.value = 4.4+4.8*U.uPressure.value;
      u.uLight.value = clamp(look.sun / 2, 0.15, 1); }); }

  // in the dark: your wake glows, and pyrosomes, tubes of light, send a wave of light along themselves as you pass
  const PB = 40, PN = 8, pyro = new T.InstancedMesh(new T.SphereGeometry(0.2, 6, 4), new T.MeshBasicMaterial({color: 0xffffff, transparent: true, blending: T.AdditiveBlending, depthWrite: false}), PB * PN);
  pyro.frustumCulled = false; pyro.visible = false; scene.add(pyro); for(let i = 0; i < PB * PN; i++) pyro.setColorAt(i, Cc.set(0));
  const pyroAt = []; { const r0 = mkRnd(91); for(let s = 7820; s < 12900; s += 35 + r0() * 50){ const z = zoneAt(s).id; if(!['lantern', 'smokers', 'giant', 'fall', 'ascent1'].includes(z)) continue;
    pyroAt.push({s, o: (r0() < 0.5 ? -1 : 1) * (3.5 + r0() * 7), up: -1.5 + r0() * 5, len: 4 + r0() * 6, yaw: r0() * TAU, tilt: (r0() - 0.5) * 1.2, trig: -99}); } }
  const PC = new T.Color(0x5ad8ff), PQ = new T.Quaternion(), PE = new T.Euler();
  function glowStep(dt, s, pdt){
    const dark = look.lamp > 0.5 && airK < 0.5;
    if(dark && pdt)for(const g of gliders())if(g.craft.position.y < -1){ for(let k = 0; k < (boosting ? 6 : 4); k++){ const sd = k % 2 ? 1 : -1; g.body.localToWorld(P1.set(sd * 2.4, -0.25, 2.2)); plankton.add(P1.x + rr(-0.3, 0.3), P1.y + rr(-0.3, 0.3), P1.z + rr(-0.3, 0.3), rr(-0.4, 0.4), rr(-0.2, 0.3), rr(-0.4, 0.4), rr(1.8, 3.2), 0.22, 0.05, 0.9); } }
    pyro.visible = dark && pyroAt.length > 0; if(!pyro.visible) return;
    const near = pyroAt.filter(q => past(q.s, s) > -220 && past(q.s, s) < 40).slice(0, PN); let n = 0;
    for(const q of near){ const p = at3(q.s, q.o, q.up, Qa), dx = p.x - craft.position.x, dy = p.y - craft.position.y, dz = p.z - craft.position.z;
      if(dx * dx + dy * dy + dz * dz < 22 * 22 && clock - q.trig > 8){ q.trig = clock; if(!said.has('pyro')){ said.add('pyro'); spotted('pyrosome', V(p.x, p.y, p.z), 7); } }
      PE.set(q.tilt, q.yaw, 0); PQ.setFromEuler(PE); const front = (clock - q.trig) * 5;
      for(let i = 0; i < PB; i++){ const along = i / PB * q.len, a = i * 2.2; P1.set(Math.cos(a) * 0.6, Math.sin(a) * 0.6, along - q.len / 2).applyQuaternion(PQ);
        D.position.set(p.x + P1.x, p.y + P1.y, p.z + P1.z); D.rotation.set(0, 0, 0); D.scale.setScalar(1); D.updateMatrix(); pyro.setMatrixAt(n * PB + i, D.matrix);
        const lit = front > along ? Math.exp(-(front - along) * 0.25) : Math.exp(-Math.pow((along - front) / 0.5, 2)); pyro.setColorAt(n * PB + i, Cc.copy(PC).multiplyScalar(0.3 + 0.12 * Math.sin(clock * 1.5 + i) + 1.8 * lit)); }
      n++; }
    for(let i = n * PB; i < PN * PB; i++){ D.position.set(0, -9999, 0); D.updateMatrix(); pyro.setMatrixAt(i, D.matrix); }
    pyro.instanceMatrix.needsUpdate = true; pyro.instanceColor.needsUpdate = true; }

  /* ---------- the current: the water itself moves. Plants lean with it, motes and loose kelp leaves drift on it, moon jellies are carried by it ---------- */
  // k: how hard it runs; ang: which way, from the course's own direction (1.57: across, left to right; 3.1: against you); up: how much of it rises; surge: the waves' back-and-forth in the shallows
  const CUR = {lagoon: {k: 0.15, ang: 1.3, surge: 0.8}, coral: {k: 0.25, ang: 1.3, surge: 0.7}, sardine: {k: 0.9, ang: 2.2, surge: 0.15}, kelp: {k: 0.35, ang: 1.6, surge: 0.9}, court: {k: 0.2, ang: 1.2, surge: 0.5},
    wall: {k: 0.6, ang: 1.57, up: 0.8, surge: 0.1}, slide: {k: 0.8, ang: 0, surge: 0}, blue: {k: 0.3, ang: 1.8, surge: 0}, lantern: {k: 0.2, ang: 1.8, surge: 0}, smokers: {k: 0.3, ang: 1.2, up: 0.6, surge: 0},
    giant: {k: 0.5, ang: 2.9, surge: 0}, fall: {k: 0.1, ang: 1.5, surge: 0}, ascent1: {k: 0.4, ang: 1.5, surge: 0}, ascent2: {k: 0.4, ang: 1.5, surge: 0}, ascent3: {k: 0.4, ang: 1.5, surge: 0.3}, breach: {k: 0.15, ang: 1.3, surge: 0.8}};
  const curV = V(), surV = V();
  // loose leaves of kelp and weed tumbling past: most in the forest, a few wherever there is weed up-current
  const LEAF_N = 90, LEAFK = {kelp: 1, court: 0.45, coral: 0.25, sardine: 0.3, lagoon: 0.2, wall: 0.2}, LBOX = V(56, 14, 56);
  const leaves = new T.InstancedMesh(life.fin([[0, -0.3], [0.07, -0.12], [0.1, 0.1], [0, 0.34], [-0.09, 0.1], [-0.06, -0.12]]), new T.MeshStandardMaterial({color: 0xffffff, side: T.DoubleSide, roughness: 0.6}), LEAF_N);
  leaves.frustumCulled = false; leaves.visible = false; scene.add(leaves);
  const leafD = Array.from({length: LEAF_N}, (_, i) => { leaves.setColorAt(i, Cc.setHSL(pick([0.11, 0.12, 0.13, 0.2, 0.07]), 0.85, rr(0.45, 0.65))); return {x: Math.random(), y: Math.random(), z: Math.random(), f: rr(0.6, 1.4), sp: rr(0.4, 1.6), ph: rr(0, TAU), sc: rr(0.7, 1.8)}; });
  // moon jellies: smacks of them hanging in the open water, sliding sideways on the current
  const MOON_Z = ['sardine', 'court', 'wall', 'blue', 'ascent2', 'ascent3'], MOON_W = 420;
  const moons = (() => { const base = [0, 1, 2].map(i => life.jelly({col: 0xa8d0f0, glow: 0xffffff, size: 1, tent: 28, tlen: 0.45, k: 0.8, ph: i * 2.1})), r0 = mkRnd(63);
    return Array.from({length: 30}, (_, i) => { const b = base[i % 3], g = new T.Group(); g.add(new T.Mesh(b.children[0].geometry, b.userData.mat), new T.LineSegments(b.children[1].geometry, b.userData.mat)); g.visible = false; scene.add(g);
      return {g, ds: r0() * 150, o: (r0() - 0.5) * 44, up: -5 + r0() * 12, sz: 0.45 + r0() * 0.7, ph: r0() * TAU}; }); })();
  let moonLat = 0;
  function currentStep(dt, pdt, s, zn){
    // the current here, blended across the zones' joins, in the world's directions
    const q = track.at(s, Qb); let cx = 0, cy = 0, cz = 0, sg = 0, lat = 0;
    for(const [zz, w] of zoneW(s)){ const c = CUR[zz.id]; if(!c) continue; const ca = Math.cos(c.ang), sa = Math.sin(c.ang); cx += (q.tx * ca + q.rx * sa) * c.k * w; cz += (q.tz * ca + q.rz * sa) * c.k * w; cy += (c.up || 0) * c.k * w; sg += c.surge * w; lat += sa * c.k * w; }
    sg *= (0.5 + 0.5 * wxNow.chop) * (1 - smooth(20, 60, DEPTH(s))) * (1 - airK);   // a chop on top means more surge below; none in the deep
    const k = camInit ? Math.min(1, dt * 1.5) : 1; U.uCur.value.lerp(curV.set(cx, cy, cz), k); const cl = Math.hypot(cx, cz); U.uSurge.value.lerp(cl > 0.01 ? surV.set(cx / cl * sg, 0, cz / cl * sg) : surV.set(q.rx * sg, 0, q.rz * sg), k);
    U.uDrift.value.addScaledVector(U.uCur.value, pdt * 2.2).addScaledVector(U.uSurge.value, pdt * 1.4 * Math.cos(clock * 0.8)); moonLat += lat * pdt * 1.2;
    // the leaves
    let lk = 0; for(const [zz, w] of zoneW(s)) lk += (LEAFK[zz.id] || 0) * w; const n = Math.round(LEAF_N * lk * (1 - airK)); leaves.visible = n > 0;
    if(n > 0){ const c = cam.position, dr = U.uDrift.value; for(let i = 0; i < LEAF_N; i++){ const l = leafD[i]; if(i >= n){ D.position.set(0, -9999, 0); D.scale.setScalar(0.001); D.updateMatrix(); leaves.setMatrixAt(i, D.matrix); continue; }
        const wrp = (v, cc, b) => ((v - cc + b / 2) % b + b) % b + cc - b / 2; const y = wrp(l.y * LBOX.y + dr.y * l.f + Math.sin(clock * 0.5 * l.sp + l.ph) * 0.6, c.y, LBOX.y);
        D.position.set(wrp(l.x * LBOX.x + dr.x * l.f, c.x, LBOX.x), Math.min(-0.6, y), wrp(l.z * LBOX.z + dr.z * l.f, c.z, LBOX.z)); D.rotation.set(clock * l.sp + l.ph, clock * l.sp * 0.7, l.ph); D.scale.setScalar(l.sc); D.updateMatrix(); leaves.setMatrixAt(i, D.matrix); }
      leaves.instanceMatrix.needsUpdate = true; if(leaves.instanceColor) leaves.instanceColor.needsUpdate = true; }
    // the moon jellies: each smack sits a fixed way round the course; one in three stretches has none
    for(const m of moons){ const kk = Math.ceil((s - 50 - m.ds) / MOON_W), sj = kk * MOON_W + m.ds, on = sj < L && hsh(kk, 3) > 0.3 && MOON_Z.includes(zoneAt(sj).id) && airK < 0.5; m.g.visible = on; if(!on) continue;
      const o = ((m.o + moonLat + hsh(kk, 7) * 20 + 22) % 44 + 44) % 44 - 22, p = at3(sj, o, m.up + Math.sin(clock * 0.4 + m.ph) * 0.5, Qa); m.g.position.set(p.x, Math.min(-1.5, p.y), p.z); m.g.scale.setScalar(m.sz * 1.6); m.g.rotation.set(Math.sin(clock * 0.3 + m.ph) * 0.25, m.ph, Math.cos(clock * 0.25 + m.ph) * 0.25);
      if(!said.has('moon') && Math.abs(past(sj, s)) < 14 && Math.abs(o - lineAt(sj)) < 12){ said.add('moon'); spotted('moonJelly', m.g, m.sz * 3); } }
  }

  // the cast's hiding: a new ride or a new lap starts with an empty sea
  function clearScenes(){ courtShot=null;islandPhase=sharkPhase=-1; actors.length = 0; timers.length = 0; takes.length = 0; spots.length = 0; chase = null; heart = 0; threatHide();
    guide.reset();cardQ.length=0;cardT=0;exam=examWant=null;H.card?.classList.remove('show');
    [turtle, manta, bryde, octo, blueWhale, angler, squid, sperm, dolphins, gannets, lions, parrots, cuttles, hammers, dumbos, spinners, garis, clowns, tangs, chromis, atolla, salps, siph, skeleton, boulders, whaleShark, mola, sleeper, rays, whitetips, whalers, octo2, crabs, loggers, pinnacle, myth, webOcto, deathStar].forEach(o => { o.visible = false; });
    combs.forEach(c => { c.visible = false; }); balls.forEach(b => { b.m.visible = false; }); pools.forEach(p => p.clear()); cineDir.reset(); farHide(); farNext = clock + 4; }
  const threat = $('threat');
  const threatHide = () => { if(threat) threat.hidden = true; };
  const threatShow = (t, hot) => { if(!threat) return; threat.hidden = false; if(threat.textContent !== t) threat.textContent = t; threat.dataset.hot = hot ? '1' : '0'; };
  const riderS = () => laps.st.s;
  const ahead = (a, b) => track.ahead(a, b);
  const past = (a, b) => { const d = track.ahead(a, b); return d > L / 2 ? d - L : d; };   // how far b is past a, negative when b is still short of it

  // 1 · the lagoon: a turtle swims up and keeps you company
  function lagoonScene(){ say('start', 1.5); later(9, () => { spotted('gardenEel'); say('eels'); });
    if(cast.lagoon === 'rays') raysScene(); else turtleScene(); if(cast.crabs === 'yes') crabScene();
    // little reef fish round the coral heads, from here to the end of the coral
    reefFish(); }
  // a swarm of little swimming crabs paddling just under the surface, claws up; the ones in your way scuttle aside
  function crabScene(){ let t = 0; const sC = 440, tq = new T.Quaternion(), eu = new T.Euler(), r0 = mkRnd(53), cr = Array.from({length: 110}, () => ({ds: (r0() - 0.5) * 150, o: (r0() - 0.5) * 22, y: -0.35 - r0() * 2.6, ph: r0() * TAU, sp: 0.4 + r0() * 0.8, sc: 0.75 + r0() * 0.6}));
    crabs.count = 110; crabs.visible = true;
    act(dt => { t += dt; const s = riderS(), cp = craft.position;
      cr.forEach((c, i) => { const ss = sC + c.ds + Math.sin(t * 0.2 + c.ph) * 3, p = at3(ss, c.o + Math.sin(t * 0.3 * c.sp + c.ph) * 1.5, 0, Qa); let x = p.x, z = p.z, y = c.y + Math.sin(t * c.sp * 1.6 + c.ph) * 0.18;
        const dx = x - cp.x, dz = z - cp.z, d = Math.hypot(dx, dz), push = Math.max(0, 5 - d); if(push > 0 && cp.y > y - 3.5){ x += dx / (d + 0.01) * push; z += dz / (d + 0.01) * push; y = Math.min(-0.25, y + push * 0.15); }
        eu.set(-0.5 + Math.sin(t * c.sp + c.ph) * 0.25, c.ph + t * 0.25 * (i % 2 ? 1 : -1), Math.sin(t * 0.8 * c.sp + c.ph) * 0.25, 'YXZ'); tq.setFromEuler(eu); herdSet(crabs, i, x, y, z, tq, 0.24 * c.sc); });
      herdDone(crabs); if(past(sC - 85, s) > 0 && !said.has('crabs')){ said.add('crabs'); spotted('swimCrab', crabs, 2.5); say('crabs'); spot(crabs, 1, 10); kit.banner('Swimming crabs', 'A swarm under the surface', 'cute'); }
      if(s > 700 && s < 13000){ crabs.visible = false; return false; } }); }
  // another day in the lagoon: three spotted eagle rays fly past in a line, and the last drops to the sand to dig
  function raysScene(){ let t = 0; rays.visible = true; const tq = new T.Quaternion(), eu = new T.Euler(), s0 = 170; spot(rays, 2, 30);
    act(dt => { t += dt; const s = riderS(), k = smooth(0, 5, t), leave = smooth(20, 28, t);
      for(let i = 0; i < 3; i++){ const dig = i === 2 ? smooth(11, 15, t) : 0, ss = lerp(s0 + 50 + i * 4, s + 6 + i * 3.4, k) + leave * (10 + i * 6), o = -4.5 - i * 2.2 - leave * 10 + Math.sin(t * 0.3 + i) * 0.5;
        const p = at3(ss, o, 0, Qa), fl = floorAt(ss, o, p.x, p.z), y = lerp(p.y - 0.4 + Math.sin(t * 0.6 + i) * 0.4 - i * 0.5, (fl ?? p.y - 4) + 0.5, dig);
        frameAt(ss, 0, Qb); eu.set(-0.05 + dig * 0.2, track.yawOf(Qb.tx, Qb.tz) + 0.15 * (1 - k), Math.sin(t * 0.7 + i) * 0.12, 'YXZ'); tq.setFromEuler(eu); herdSet(rays, i, p.x, y, p.z, tq);
        if(dig > 0.9 && Math.random() < dt * 8) silt.add(p.x + rr(-0.5, 0.5), y - 0.3, p.z + rr(-0.5, 0.5), rr(-0.6, 0.6), rr(0.3, 1), rr(-0.6, 0.6), rr(2, 3), 0.4, 1.4, 0.5); }
      herdDone(rays); if(t > 3 && !said.has('rays')){ said.add('rays'); spotted('eagleRay', rays); say('rays'); }
      if(t > 32){ rays.visible = false; return false; } }); }
  // the lagoon's first cast: a turtle swims up and keeps you company
  function turtleScene(){
    let t = 0; const s0 = 120; turtle.visible = true; spot(turtle, 1.5, 30);
    act(dt => { t += dt; const s = riderS(), k = smooth(0, 4, t), leave = smooth(22, 30, t), ss = lerp(s0 + 40, s + 7, k) + leave * 12, o = 4.5 + leave * 12 + Math.sin(t * 0.4) * 0.6;
      place(turtle, ss, o, -0.6 + Math.sin(t * 0.7) * 0.3, 1, -0.05, Math.sin(t * 0.8) * 0.1, -0.25 * (1 - k));
      if(t > 3 && !said.has('turtle')){ said.add('turtle'); spotted('greenTurtle', turtle); say('turtle'); }
      if(t > 34){ turtle.visible = false; return false; } }); }
  function reefFish(){ tangs.visible = chromis.visible = clowns.visible = parrots.visible = true; let t = 0; const tq = new T.Quaternion(), eu = new T.Euler();
    act(dt => { t += dt; const s = riderS(); if(s > 1520 && s < 13000){ tangs.visible = chromis.visible = clowns.visible = parrots.visible = false; return false; }
      // clouds of chromis and tangs hang over the coral ahead of you; they swirl as you pass
      for(let i = 0; i < 120; i++){ const cl = Math.floor(i / 12), ss = (Math.floor((s + 40) / 60) * 60 + cl * 60 - 120), o = ((cl * 37) % 50) - 25 + (cl % 2 ? 12 : -12), a = i * 2.4 + t * (0.4 + (i % 5) * 0.05), rad = 2 + (i % 7) * 0.35;
        const p = at3(ss, o + Math.cos(a) * rad, -2.5 + Math.sin(i * 1.3) * 1.2, Qa); eu.set(0, -a, 0); tq.setFromEuler(eu); herdSet(chromis, i, p.x, p.y, p.z + Math.sin(a) * rad, tq); }
      for(let i = 0; i < 60; i++){ const cl = Math.floor(i / 6), ss = (Math.floor((s + 30) / 45) * 45 + cl * 45 - 90), o = ((cl * 53) % 60) - 30, a = i * 1.9 + t * 0.6 * (i % 2 ? 1 : -1), rad = 3 + (i % 4);
        const p = at3(ss, o + Math.cos(a) * rad, -3.5 + Math.sin(i) * 1.5, Qa); eu.set(0, -a + (i % 2 ? 0 : Math.PI), 0); tq.setFromEuler(eu); herdSet(tangs, i, p.x, p.y, p.z + Math.sin(a) * rad, tq); }
      // clownfish nest in the anemones near you
      let ci = 0; for(const g of chunks.values()) for(const an of g.userData.anem || []){ if(ci >= 30) break; for(let j = 0; j < 2 && ci < 30; j++, ci++){ const a = t * 2.3 + ci * 2.1; eu.set(0, -a, 0); tq.setFromEuler(eu); herdSet(clowns, ci, an.x + Math.cos(a) * 0.45, an.y + 0.15 + Math.sin(t * 3 + ci) * 0.1, an.z + Math.sin(a) * 0.45, tq); } }
      for(; ci < 30; ci++) herdSet(clowns, ci, 0, -999, 0, tq, 0.001);
      // parrotfish grazing along the reef, nose down
      for(let i = 0; i < 10; i++){ const ss = s + 20 + i * 14 - ((t * 2 + i * 7) % 30), o = (i % 2 ? 1 : -1) * (7 + (i * 5) % 14), p = at3(ss, o, -4 + Math.sin(t + i) * 0.3, Qa); frameAt(ss, 0, Qb); eu.set(0.35, track.yawOf(Qb.tx, Qb.tz) + (i % 3) - 1, 0, 'YXZ'); tq.setFromEuler(eu); herdSet(parrots, i, p.x, p.y, p.z, tq); }
      herdDone(chromis); herdDone(tangs); herdDone(clowns); herdDone(parrots);
      const z = zoneAt(s).id; if(z === 'coral' && !said.has('reef')){ said.add('reef'); spotted('coral'); later(4, () => spotted('xmasWorm')); later(8, () => spotted('clownfish', clowns, 2)); later(13, () => spotted('parrotfish', parrots, 2.5)); say('reef', 2); }
    }); }
  // 2 · the coral: a manta holds still at a cleaning station while small wrasse work over it
  // another day at the station: whitetip reef sharks, two resting on the sand, two cruising slowly past you the other way
  function sharksScene(){ let t = 0; whitetips.visible = true; const tq = new T.Quaternion(), eu = new T.Euler(), s0 = 1180; kit.banner('Whitetip reef sharks', 'Resting on the sand by day', 'cute');
    act(dt => { t += dt; const s = riderS();
      for(let i = 0; i < 4; i++){ let ss, o, y, yaw;
        if(i < 2){ ss = s0 + i * 8; o = 5.5 + i * 3; const p = at3(ss, o, 0, Qa), fl = floorAt(ss, o, p.x, p.z); y = (fl ?? p.y - 5) + 0.35; frameAt(ss, 0, Qb); yaw = track.yawOf(Qb.tx, Qb.tz) + 2.3 + i * 1.4; herdSet(whitetips, i, p.x, y, p.z, tq.setFromEuler(eu.set(0, yaw, 0, 'YXZ'))); }
        else { const j = i - 2; ss = s0 + 150 + j * 14 - t * 2.6; o = -3.5 - j * 3 + Math.sin(t * 0.5 + j) * 0.6; const p = at3(ss, o, -1.2 - j * 0.8 + Math.sin(t * 0.7 + j) * 0.3, Qa); frameAt(ss, 0, Qb); yaw = track.yawOf(Qb.tx, Qb.tz) + Math.PI; herdSet(whitetips, i, p.x, p.y, p.z, tq.setFromEuler(eu.set(0, yaw, 0, 'YXZ'))); } }
      herdDone(whitetips); if(ahead(s, s0) < 45 && !said.has('sharks')){ said.add('sharks'); spotted('whitetip', whitetips); say('sharks'); spot(whitetips, 1.5, 12); }
      if(past(s0 + 260, s) > 0 || t > 60){ whitetips.visible = false; return false; } }); }
  // another day: two loggerhead turtles circling each other in open water beside you, one over the other
  function turtlesScene(){ let t = 0, met = -1; const s0 = 1150, ctr = V(); loggers.visible = true;
    const ring = (c, a, k, out) => out.set(c.x + Math.cos(a) * 2.6, c.y + Math.sin(a * 0.5 + k) * 0.8 + k * 0.9, c.z + Math.sin(a) * 2.6);
    act(dt => { t += dt; const s = riderS(); if(met < 0 && ahead(s, s0) < 35) met = t; const m = met < 0 ? 0 : t - met, sc = met < 0 ? s0 : Math.max(s0, s + 11 - m * 1.8), c = at3(sc, 6.5, 1.5, Qa); ctr.set(c.x, c.y, c.z);
      for(let i = 0; i < 2; i++){ const a = t * 0.7 + i * Math.PI; ring(c, a, i, Pa); ring(c, a - 0.2, i, Pb); D.position.copy(Pa); D.lookAt(Pb); D.rotateZ(-0.45); D.scale.setScalar(1.1 * VIS(1.1) * (i ? 1 : 1.15)); D.updateMatrix(); loggers.setMatrixAt(i, D.matrix); }
      herdDone(loggers); if(met >= 0 && !said.has('logger')){ said.add('logger'); spotted('loggerhead', loggers, 3.5); say('turtles'); spot(loggers, 3, 12); kit.banner('Loggerhead turtles', 'Circling each other', 'cute'); takes.push({from: clock + 1.5, to: clock + 6.5, kind: 'whale', tgt: {position: ctr}}); }
      if((met >= 0 && m > 16) || (s > 1500 && s < 13000)){ loggers.visible = false; return false; } }); }
  function mantaScene(){ if(cast.coral === 'sharks') return sharksScene(); if(cast.coral === 'turtles') return turtlesScene(); let t = 0; const s0 = 1180; manta.visible = true; spot(manta, 5, 30); kit.banner('Cleaning station', 'A manta ray waits its turn', 'cute');
    act(dt => { t += dt; const s = riderS(), sm = Math.max(s0, s + 16 - Math.max(0, t - 2) * 4); place(manta, sm, 7, 2 + Math.sin(t * 0.5) * 0.4, -1, 0.08, Math.sin(t * 0.6) * 0.06, 0.4);
      if(s > s0 - 30 && !said.has('manta')){ said.add('manta'); spotted('manta', manta); say('manta'); }
      if(ahead(sm, s) > 60 && ahead(sm, s) < 2000){ manta.visible = false; return false; } }); }
  // 3 · the sardine run: three balls, dolphins herding them, gannets diving in from above, and a whale coming up through the last
  function sardineScene(){ kit.banner('The Sardine Run', 'Through the bait ball!', 'gold'); say('ball', 3);
    balls.forEach(b => { b.m.visible = true; const p = at3(b.s, 0, 0, Qa); b.m.position.set(p.x, p.y, p.z); });
    const sharksOn = cast.sardine === 'whalers', pk = sharksOn ? whalers : dolphins; pk.visible = gannets.visible = true; let t = 0, dive = Array.from({length: 10}, (_, i) => ({t: -i * 0.9 - rnd() * 2, s: 0, o: 0}));
    const tq = new T.Quaternion(), eu = new T.Euler();
    act(dt => { t += dt; const s = riderS();
      // the balls part round you
      balls.forEach((b, i) => { const u = ballMats[i]; P1.copy(craft.position).sub(b.m.position); u.uHoleP.value.copy(P1); u.uHole.value = 7; b.m.visible = Math.abs(ahead(s, b.s)) < 500 || ahead(b.s, s) < 120; if(ahead(b.s, s) < 40 && !b.seen){ b.seen = 1; spotted('sardine', b.m, 16); sfx.play('fa-bubble', {vol: 1.5}); } });
      // dolphins circle the ball ahead of you, then race you out
      const ball = balls.find(b => ahead(s, b.s) < 400 && ahead(s, b.s) > -60) || balls[2];
      for(let i = 0; i < 8; i++){ const a = t * 0.55 + i / 8 * TAU, rad = ball.r + 5 + Math.sin(t + i) * 2, cx = ball.m.position;
        const leadNow = s > 2660 && !sharksOn; let x, y, z;
        if(sharksOn){ // copper sharks circle low round the ball, and now and then one slashes in through it
          const dash = Math.pow(Math.max(0, Math.sin(t * 0.55 + i * 1.7)), 8), r2 = (ball.r + 4) * (1 - dash * 0.95); x = cx.x + Math.cos(a) * r2; z = cx.z + Math.sin(a) * r2; y = cx.y - 3 + Math.sin(a * 2 + i) * 3 + dash * 3; eu.set(0, -a - Math.PI, 0, 'YXZ'); }
        else if(!leadNow){ x = cx.x + Math.cos(a) * rad; z = cx.z + Math.sin(a) * rad; y = cx.y + Math.sin(a * 2 + i) * 6; eu.set(Math.cos(a * 2 + i) * 0.3, -a - Math.PI, 0, 'YXZ'); }
        else { const p = at3(s + 8 + i * 2.5, (i % 2 ? 1 : -1) * (2.5 + i * 0.6), 0.8 + Math.sin(t * 2 + i) * 0.8, Qa); x = p.x; y = p.y; z = p.z; frameAt(s, 0, Qb); eu.set(Math.sin(t * 2 + i) * 0.2, track.yawOf(Qb.tx, Qb.tz), 0, 'YXZ'); leads.push(p); }
        tq.setFromEuler(eu); herdSet(pk, i, x, y, z, tq); }
      herdDone(pk); if(t > 2 && !said.has('dolphin')){ said.add('dolphin'); if(sharksOn){ spotted('copperShark', pk); say('whalers', 2); } else { spotted('dolphin', pk); sfx.play('fa-whistle', {pan: -0.4}); } }
      if(!sharksOn && Math.random() < dt * 0.8) sfx.play('fa-whistle', {pan: rr(-0.8, 0.8), vol: 0.6});
      // gannets: down through the surface like arrows, trailing bubbles, then floating up
      dive.forEach((g, i) => { g.t += dt; if(g.t < 0){ herdSet(gannets, i, 0, -999, 0, tq, 0.001); return; } if(g.t > 4){ g.t = -rnd() * 1.5; g.s = s + rr(25, 70); g.o = rr(-14, 14); }
        if(!g.s){ g.s = s + rr(25, 70); g.o = rr(-14, 14); }
        const p = at3(g.s, g.o, 0, Qa), d = Math.min(1, g.t / 1.1); p.y = lerp(1, -15, 1 - Math.pow(1 - d, 2)) + (g.t > 1.1 ? (g.t - 1.1) * 3 : 0);
        eu.set(g.t < 1.1 ? Math.PI / 2 - 0.05 : -0.6, i, 0, 'YXZ'); tq.setFromEuler(eu); herdSet(gannets, i, p.x, p.y, p.z, tq, 0.95);
        if(g.t < 1.2 && p.y < 0) for(let k = 0; k < 2; k++) bubbles.add(p.x + rr(-0.2, 0.2), p.y + rr(0, 1), p.z + rr(-0.2, 0.2), 0, rr(0.5, 2), 0, rr(1, 2), 0.12, 0.25, 0.9); });
      herdDone(gannets); if(t > 4 && !said.has('gannet')){ said.add('gannet'); spotted('gannet', gannets, 3); }
      if(s > 3000 && ahead(3000, s) < 3000){ balls.forEach(b => { b.m.visible = false; }); pk.visible = gannets.visible = false; return false; } }); }
  // the lunge: a Bryde's whale comes up from below with its mouth open and takes the last ball
  // its rise is tied to how far you are from the last ball, so it breaks through the ball as you get there, however fast you are going
  function lungeScene(){ let t = 0, after = 0; bryde.visible = true; const u = bryde.material.userData.u, sB = AT.ball[2], r0 = ballMats[2].uR.value; kit.banner('Below you!', 'A Bryde’s whale', 'scary'); say('lunge', 0.8); spot(bryde, 10, 10); sfx.play('fa-rumble', {vol: 0.6});
    act(dt => { t += dt; const s = riderS(); if(ahead(sB, s) < 400) after += dt; const k = after > 0 ? Math.min(1, 0.85 + after * 0.1) : clamp((s - (sB - 170)) / 170, 0, 0.85);
      place(bryde, sB + 2 + k * 6, -3 + k * 2, lerp(-34, 6, smooth(0, 1, k)), 1, lerp(-1.2, -0.5, k), 0.25);
      u.uOpen.value = smooth(0.35, 0.7, k) * (1 - smooth(0.92, 1, k + after * 0.05)) * 0.16; ballMats[2].uR.value = r0 * (1 - smooth(0.7, 0.95, k) * 0.75);
      for(let i = 0; i < 4; i++) bubbles.add(bryde.position.x + rr(-3, 3), bryde.position.y + rr(-2, 4), bryde.position.z + rr(-3, 3), 0, rr(1, 3), 0, rr(1, 2.5), 0.2, 0.4, 0.8);
      if(t > 1.2 && !said.has('bryde')){ said.add('bryde'); spotted('bryde', bryde); }
      if(after > 6){ bryde.visible = false; ballMats[2].uR.value = r0; return false; } }); }
  // 4 · the kelp: sea lions corkscrew round you; a giant Pacific octopus glides beside you near the floor; garibaldi guard the rocks
  function kelpScene(){ kit.banner('Kelp Cathedral', 'A forest forty metres tall', 'cute'); say('kelp', 3); later(3, () => spotted('kelp'));
    lions.visible = true; garis.visible = true; let t = 0; const tq = new T.Quaternion(), eu = new T.Euler();
    act(dt => { t += dt; const s = riderS(), k = smooth(6, 10, t) * (1 - smooth(34, 40, t));
      for(let i = 0; i < 3; i++){ const a = t * (1.5 + i * 0.2) + i * 2.1, rad = 3.2 + i * 0.8, ss = s + 4 + i * 3 + Math.sin(t * 0.5 + i) * 2 + (1 - k) * 60;
        const p = at3(ss, lineAt(ss) + Math.cos(a) * rad, 1.4 + Math.sin(a) * rad, Qa); frameAt(ss, 0, Qb); eu.set(Math.sin(a) * 0.4, track.yawOf(Qb.tx, Qb.tz), a + Math.PI / 2, 'YXZ'); tq.setFromEuler(eu); herdSet(lions, i, p.x, p.y, p.z, tq); }
      herdDone(lions); if(k > 0.5 && !said.has('lions')){ said.add('lions'); spotted('seaLion', lions); say('lions'); spot(lions, 2, 8); }
      for(let i = 0; i < 14; i++){ const ss = Math.floor(s / 35) * 35 + (i % 7) * 35 - 50, o = (i < 7 ? 1 : -1) * (7 + (i * 3) % 8), pp = at3(ss, o, 0, Qa), y = floorAt(ss, o, pp.x, pp.z); if(y == null) continue;
        eu.set(0, t * 0.3 + i, 0); tq.setFromEuler(eu); herdSet(garis, i, pp.x + Math.sin(t + i) * 0.8, y + 1.2 + Math.sin(t * 1.3 + i) * 0.3, pp.z + Math.cos(t * 0.8 + i) * 0.8, tq); }
      herdDone(garis); if(t > 12 && !said.has('gari')){ said.add('gari'); spotted('garibaldi', garis, 2); }
      if(s > 4440){ lions.visible = garis.visible = false; return false; } }); }
  // another day: it sits on the rocks until you are close, then inks and jets off ahead, mantle first
  function octoJet(){ let t = 0, go = -1; octo.visible = true; const s0 = AT.octo + 40, o = 6;
    act(dt => { t += dt; const s = riderS(), p = at3(s0, o, 0, Qa), fl = floorAt(s0, o, p.x, p.z) ?? HEIGHT(s0) - 8;
      if(go < 0 && ahead(s, s0) < 30){ go = 0; kit.banner('Octopus!', 'Ink, and it’s gone', 'cute'); say('octoJet'); spotted('gpo', octo); spot(octo, 3, 6); sfx.play('fa-bubble', {vol: 1.6});
        for(let i = 0; i < 110; i++) ink.add(octo.position.x + rr(-1, 1), octo.position.y + rr(-0.5, 1), octo.position.z + rr(-1, 1), rr(-1.5, 1.5), rr(-0.3, 1.2), rr(-1.5, 1.5), rr(2.5, 4), 1, 3.5, 0.9); }
      if(go >= 0) go += dt; const j = go < 0 ? 0 : smooth(0, 2.2, go);
      place(octo, s0 + j * 45, o + j * 5, fl - HEIGHT(s0) + 1 + j * 7 + (go < 0 ? Math.sin(t) * 0.05 : 0), 1, go < 0 ? 0.25 : -0.5, 0, 0);
      if(go >= 0 && go < 1.2) for(let k = 0; k < 2; k++) bubbles.add(octo.position.x, octo.position.y, octo.position.z, rr(-0.4, 0.4), rr(0.5, 1.5), rr(-0.4, 0.4), rr(1, 2), 0.1, 0.2, 0.8);
      if(go > 5 || (go < 0 && past(s0, s) > 40)){ octo.visible = false; return false; } }); }
  // another day: a common octopus on a pinnacle beside the line; as you come up it flashes pale and throws its web over the rock
  function octoHunt(){ let t = 0, go = -1; const s0 = AT.octo + 50, o = lineAt(s0) + 5.5, top = -1.6; octo2.visible = pinnacle.visible = true; const u = octo2.material.userData.u;
    { const p = at3(s0, o, 0, Qa), fl = floorAt(s0, o, p.x, p.z) ?? p.y - 12, h = p.y + top - fl; pinnacle.position.set(p.x, fl + h / 2 - 0.4, p.z); pinnacle.scale.set(2.6, h / 2 + 0.6, 2.6); pinnacle.rotation.y = 1.1; }
    act(dt => { t += dt; const s = riderS(); if(go < 0 && ahead(s, s0) < 45){ go = 0; kit.banner('Common octopus', 'Hunting: it nets the rock with its arms', 'cute'); say('hunt', 0.6); spotted('commonOcto', octo2); spot(octo2, 2, 6); takes.push({from: clock + 0.2, to: clock + 4.5, kind: 'whale', tgt: octo2}); }
      if(go >= 0) go += dt; const j = go < 0 ? 0 : smooth(0.6, 1.1, go) * (1 - smooth(2.6, 3.4, go));   // the pounce: up off the rock, arms wide, and down over it
      const p = at3(s0, o, top + 0.25 + Math.sin(clamp((go - 0.3) / 0.8, 0, 1) * Math.PI) * 0.9, Qa), k = VIS(1.1) * 1.8;
      octo2.position.set(p.x, p.y, p.z); octo2.up.set(1, 0, 0); octo2.lookAt(p.x, p.y - 1, p.z); octo2.rotateZ(t * 0.2); octo2.scale.set(k * (1 + j * 0.7), k * (1 + j * 0.7), k * (1 - j * 0.35));
      if(go >= 0 && go < 0.1) u.uPulse.value += 3;
      if(past(s0, s) > 90){ octo2.visible = pinnacle.visible = false; return false; } }); }
  function octoScene(){ if(cast.octo === 'jet') return octoJet(); if(cast.octo === 'hunt') return octoHunt(); let t = 0; octo.visible = true; spot(octo, 3, 20); kit.banner('Giant Pacific octopus', 'Gliding beside you', 'cute');
    act(dt => { t += dt; const s = riderS(), ss = Math.max(AT.octo + t * 4, s + 3 - Math.max(0, t - 10) * 3), o = 7 + Math.sin(t * 0.3) * 0.8, p = at3(ss, o, 0, Qa), y = floorAt(ss, o, p.x, p.z) ?? HEIGHT(ss) - 10;
      place(octo, ss, o, y - HEIGHT(ss) + 3.5 + Math.sin(t * 0.6), 1, -0.15, Math.sin(t * 0.4) * 0.1, -0.2); if(t > 1.5 && !said.has('octo')){ said.add('octo'); spotted('gpo', octo); say('octo'); }
      if(t > 22){ octo.visible = false; return false; } }); }
  /* 5 · Cuttlefish Court. Sixty giant cuttlefish, and each stretch of the court shows something else they can do:
     hiders flat on the sand, sand-coloured and spiky, that take colour and rise as you come; the court itself, where a big male flares his arms beside a female and
     squares up to a rival, while a small male dressed as a female creeps in on her other side; hunters that shoot two hidden tentacles at a crab; and, beside your lane,
     ones that go white with two false eyes, then leave a blob of ink and jet off backward. The loose ones still roll their bands with your effort and copy your
     craft's colour. Each animal's mood goes to the chip through the herd's moodA (pattern from, pattern to, how far, moving bands) and moodB (skin spikes, arm flare,
     tentacle strike, flattening); see animalMat in fathom-life.js. */
  let cutK = 0, courtShot=null;
  const courtPos=V(),courtAim=V();
  // The portrait, the rivals and the strike follow the actual animated subjects.
  function frameCourt(c,p,y,q,scale,s){
    let k,caption;
    if(c.kind==='hide'&&c.hero&&s>=4540&&s<4610){
      k=(s-4540)/70;
      caption='Tiny pigment sacs called chromatophores expand to change the skin’s colour.';
      courtPos.set(1.65-k*.57,.91-.45*k,-.24-k*.36).multiplyScalar(scale);
      courtAim.set(0,0,0);
    }else if(c.kind==='guard'&&c.hero&&s>=4640&&s<4720){
      k=(s-4640)/80;
      caption='Watch the rivals flash stripes and spread their arms to look larger.';
      courtPos.set(-4.4+k*3.7,4.6-1.8*k,-6.4);
      courtAim.set(-1.95,-.18,-.55);
    }else if(c.kind==='hunt'&&c.crab===3&&s>=4755&&s<4825){
      k=(s-4755)/70;
      caption='Two long tentacles catch the crab. Eight shorter arms hold it close.';
      courtPos.set(6.2-1.6*k,2.5-1.7*k,-3.6+3*k);
      courtAim.set(0,0,-1.5);
    }else return;
    courtAim.applyQuaternion(q).add(p);courtPos.applyQuaternion(q).add(p);
    courtAim.y+=y-p.y;courtPos.y+=y-p.y;
    courtShot=caption;
  }
  function courtScene(){ kit.banner('Cuttlefish Court', 'Watch the patterns ripple across their skin', 'gold'); say('court', 4); cuttles.visible = true; let t = 0, huntSaid = 0, inkSaid = 0;
    const tq = new T.Quaternion(), eu = new T.Euler(), cu = cuttles.material.userData.u, mA = cuttles.userData.moodA, mB = cuttles.userData.moodB, pale = new T.Color(0xf4f4f0), cs = [], WS = VIS(cuttles.userData.len), HUNT_O = 7;
    const add = o => cs.push({ph:rr(0,TAU),sc:1.3,sd:o.o>0?1:-1,pa:1,pb:1,k:1,...o,up:o.up+1.45});
    for(let i = 0; i < 10; i++) add({kind: 'hide', hero:i===8, s: 4520 + i * 9 + rr(-2, 2), o: (i % 2 ? 1 : -1) * rr(2.4, 5.5), sc: rr(1.4, 1.8), hid: i % 3 ? 0 : 1, up: rr(-0.5, 1.6)});
    for(let g = 0; g < 6; g++){ const sd = g % 2 ? 1 : -1, s = 4612 + g * 24 + rr(-3, 3), o = sd * rr(4, 6.5), up = rr(0.2, 2.2), ph = rr(0, TAU);
      add({kind: 'her', s, o, up, sc: 1.4, ph}); add({kind: 'guard', hero:g===3, s: s + 0.3, o: o + sd * 2.2, up: up + 0.2, sc: 2, ph}); add({kind: 'rival', s: s - 0.5, o: o + sd * 6.5, up: up + 0.4, sc: 1.9, ph}); add({kind: 'sneak', s: s - 1, o: o - sd * 2.6, up: up - 0.6, sc: 1.15, ph, sd}); }
    for(let i = 0; i < 14; i++) add({kind: 'loose', s: 4600 + i * 11 + rr(-3, 3), o: (i % 2 ? -1 : 1) * rr(3, 12), up: rr(-1, 3), sc: 1.3 + (i % 5) * 0.14});
    for(let i = 0; i < 5; i++) add({kind: 'hunt', s: 4762 + i * 17, o: (i % 2 ? 1 : -1) * HUNT_O, up: 0.6 + (i % 3) * 0.4, sc: 1.8, go: -1, crab: i});
    for(let i = 0; i < 7; i++) add({kind: 'ink', s: 4905 + i * 13, o: (i % 2 ? 1 : -1) * rr(2.8, 5), up: rr(1.2, 2.8), sc: 1.6, go: -1, pa: 3, pb: 3});   // beside your lane, where the rider does not hide them
    const pat = (c, id) => { if(c.pb === id) return; if(c.k > 0.5) c.pa = c.pb; c.pb = id; c.k = 0; };   // take on a pattern: the skin gets there in a fifth of a second
    const turn = (a, b, k) => a + (((b - a) % TAU + TAU + Math.PI) % TAU - Math.PI) * k, CYCLE = [3, 2, 3, 1];
    crabs.count = 5; crabs.visible = true; spot(cuttles, 3, 40);
    act(dt => { courtShot=null;t += dt; const s = riderS(), cp = craft.position; cutK = lerp(cutK, 1, Math.min(1, dt * 0.5));
      cs.forEach((c, i) => { const come = -past(c.s, s), sd = c.sd;   // metres until you reach it
        let ss = c.s, o = c.o, up = c.up + Math.sin(t * 0.8 + c.ph) * 0.2, yaw = 0, pitch = 0, roll = Math.sin(t + c.ph) * 0.06, cloud = 0, spk = 0, flare = 0, strike = 0, flat = 0, faceR = 0, y = null;
        if(c.kind === 'hide'){ const show = smooth(30, 8, come); if(c.fl == null){ const q = at3(c.s, c.o, 0, Qa); c.fl = (floorAt(c.s, c.o, q.x, q.z) ?? q.y - 5.5) + 0.3; }
          pat(c, show < 0.35 ? c.hid : 3); spk = 1 - show; flat = 0.6 * (1 - show); cloud = show * 0.8; flare = show * 0.3; faceR = smooth(0.3, 1, show); y = lerp(c.fl, HEIGHT(c.s) + up, show); roll *= show; }
        else if(c.kind === 'her'){ pat(c, 1); spk = 0.35; }
        else if(c.kind === 'guard'){ pat(c, 3); cloud = 1; flare = 0.7 + 0.2 * Math.sin(t * 2.3 + c.ph); flat = 0.5; roll += sd * 0.22; }
        else if(c.kind === 'rival'){ pat(c, 3); cloud = 1; flare = 0.75 + 0.2 * Math.sin(t * 2 + c.ph + 2); flat = 0.5; roll -= sd * 0.22; o += sd * Math.sin(t * 0.9 + c.ph) * 1.1; }
        else if(c.kind === 'sneak'){ pat(c, 1); spk = 0.2; o += sd * 1.4 * (0.5 + 0.5 * Math.sin(t * 0.6 + c.ph)); }
        else if(c.kind === 'loose'){ const id = CYCLE[Math.floor(t * 0.4 + c.ph) % 4]; pat(c, id); cloud = id === 3 ? 0.8 : 0.25; faceR = smooth(60, 15, Math.abs(come)); flare = faceR * 0.35; spk = id === 1 ? 0.8 : 0; }
        else if(c.kind === 'hunt'){ const creep = smooth(50, 20, come); if(c.go < 0 && come < 17){ c.go = 0; if(!huntSaid++){ kit.banner('The strike', 'Two hidden tentacles, out and back in a blink', 'cute'); say('courtHunt', 0.5); } } if(c.go >= 0) c.go += dt;
          const g = c.crab===3 ? c.go*.62 : c.go;
          strike = g < 0 ? 0 : g < 0.12 ? g / 0.12 : g < 0.4 ? 1 : 1 - smooth(0.4, 0.95, g); pat(c, g > 0.95 ? 3 : 1); cloud = g > 0.95 ? 0.3 : creep * 0.7; flare = g > 0.95 ? 0 : creep * 0.4;
          o += sd * 1.2 * (1 - creep); roll = 0; up = c.up;
          // its crab: paddling on the spot until the clubs land, then hauled in to the arms
          const W = c.sc * WS, far = 1.13 * W, held = g >= 0.12, dist = held ? (0.378 + 0.75 * strike) * W : far, q = at3(c.s, sd * (HUNT_O - dist), c.up - 0.05 + (held ? 0 : Math.sin(t * 2.2 + c.ph) * 0.1), Qa);
          eu.set(-0.5, c.ph + (held ? 0 : t * 0.6), held ? 0.6 : Math.sin(t * 1.4 + c.ph) * 0.25, 'YXZ'); tq.setFromEuler(eu); herdSet(crabs, c.crab, q.x, q.y, q.z, tq, g > 0.9 ? 0.001 : 0.26); }
        else { const sc0 = smooth(32, 23, come); if(c.go < 0 && come < 9){ c.go = 0; const q = at3(c.s, c.o, c.up, Qa);
            for(let k = 0; k < 22; k++) ink.add(q.x + rr(-0.6, 0.6), q.y + rr(-0.4, 0.5), q.z + rr(-0.6, 0.6), rr(-0.35, 0.35), rr(-0.1, 0.4), rr(-0.35, 0.35), rr(3, 4.5), 0.9, 2.4, 0.9);
            if(!inkSaid++){ kit.banner('Ink and away', 'White with fright, then gone backward', 'cute'); say('courtInk', 0.5); sfx.play('fa-bubble', {vol: 1.2}); } }
          if(c.go >= 0) c.go += dt; const g = Math.max(0, c.go), j = 1 - Math.pow(1 - Math.min(1, g / 1.4), 2);
          pat(c, c.go > 3 ? 3 : c.go >= 0 ? 0 : sc0 > 0.3 ? 4 : 3); flat = c.go >= 0 ? 0 : sc0; flare = c.go >= 0 ? 0 : sc0 * 0.5; cloud = c.go < 0 ? (1 - sc0) * 0.7 : 0; faceR = 1; ss += j * 9; o += sd * j * 17; up += j * 4; roll *= 1 - sc0; pitch = c.go >= 0 ? -0.2 : -0.55 * sc0; }   // startled, it tips its back at you, so you get the false eyes
        const p = at3(ss, o, up, Qa), along = track.yawOf(p.tx, p.tz);
        if(c.kind === 'hide' && c.hero) yaw=along+sd*.9+faceR*.42;
        else if(c.kind === 'hunt') yaw = track.yawOf(-sd * p.rx, -sd * p.rz);
        else if(c.kind === 'her' || c.kind === 'guard' || c.kind === 'sneak') yaw = along + Math.PI - sd * 0.4 + Math.sin(t * 0.5 + c.ph) * 0.1;
        else if(c.kind === 'rival') yaw = along - sd * 0.4 + Math.sin(t * 0.5 + c.ph) * 0.1;
        else yaw = turn(along + sd * 0.9, Math.atan2(-(cp.x - p.x), -(cp.z - p.z)), faceR);
        c.k = Math.min(1, c.k + dt * 5); eu.set(pitch, yaw, roll, 'YXZ'); tq.setFromEuler(eu); herdSet(cuttles, i, p.x, y ?? p.y, p.z, tq, c.sc);
        frameCourt(c,p,y??p.y,tq,c.sc*WS,s);
        mA.setXYZW(i, c.pa, c.pb, c.k, cloud); mB.setXYZW(i, spk, flare, strike, flat); });
      mA.needsUpdate = mB.needsUpdate = true; herdDone(cuttles); herdDone(crabs); cu.uSkinC.value.lerpColors(pale, mats.glow.emissive, 0.5 + 0.5 * Math.sin(t * 0.3));
      if(t > 3 && !said.has('cuttle')){ said.add('cuttle'); spotted('cuttle', cuttles, 2.5); }
      if(s > 5150){ cuttles.visible = false; crabs.visible = false; crabs.count = 110; return false; } }); }
  // 6 · the Wall: hammerheads overhead, silhouettes against the light
  // another day on the Wall: a whale shark cruising along the open side; tuck in behind it and it pulls you along
  // Distance locks the pass to the Wall even when the riders have very different cadences.
  const passAt=5570,passLength=250;
  let sharkPhase=-1;
  function whaleSharkScene(){
    whaleShark.scale.setScalar(14);
    act(()=>{
      const s=riderS(),u=(s-passAt)/passLength;
      sharkPhase=u;
      if(u>1.46){whaleShark.visible=false;sharkPhase=-1;return false}
      whaleShark.visible=u>-.55;
      if(!whaleShark.visible)return;
      const arrival=smooth(-.55,.31,u),depart=smooth(.68,1.46,u);
      const sw=s+66*(1-arrival)+3-53*depart;
      const offset=10+8*(1-arrival)+18*depart;
      place(whaleShark,sw,lineAt(sw)-offset,2.6+4*(1-arrival)+7*depart+.43*Math.sin(clock*.53),
        1,.03+.09*depart,.08*Math.sin(clock*.46),.1*(1-arrival)+.31*depart);
      if(u>=0&&u<1&&!said.has('wshark')){
        said.add('wshark');spotted('whaleShark',whaleShark);say('whaleShark');
        kit.banner('Whale shark','Through a bloom of plankton','gold');
      }
    });
  }
  // Three cuts in shark-local metres. Keep the open-water side of the axis.
  function sharkShot(u){
    const q=whaleShark.quaternion,p=whaleShark.position;
    let fov;
    if(u<.33){
      const k=smooth(0,.33,u);
      cPos.set(-9+4*k,-4+4*k,-14+4*k);
      cLook.set(0,0,-1-3*k);fov=45;
    }else if(u<.64){
      const k=smooth(.33,.64,u);
      cPos.set(-5.4-.9*k,1.4+1.5*k,-8+6*k);
      cLook.set(0,.12,-6.1+3.7*k);fov=42;
    }else{
      const k=smooth(.64,1,u);
      cPos.set(-13-5*k,14+6*k,1+12*k);
      cLook.set(0,0,0);fov=47;
    }
    cPos.applyQuaternion(q).add(p);
    cLook.applyQuaternion(q).add(p);
    if(u>=.64)cLook.lerp(focus,.38);
    cUp.set(0,1,0);
    return fov;
  }
  function wallScene(){ kit.banner('The Wall', 'Over the edge of the shelf', 'cute'); say('edge', 1); later(5, () => spotted('seaFan')); whaleSharkScene(); if(cast.wall === 'whaleShark') return; hammers.visible = true; let t = 0; const tq = new T.Quaternion(), eu = new T.Euler();
    act(dt => { t += dt; const s = riderS(), base = AT.edge + 300;
      for(let i = 0; i < 46; i++){ const lane_ = (i * 7.3) % 46, ss = base + ((t * 1.2 + i * 9) % 420) - 120, o = -30 + lane_ * 1.2 + Math.sin(t * 0.3 + i) * 2, up = 14 + (i % 6) * 2.2;
        const p = at3(ss, o, up, Qa); frameAt(ss, 0, Qb); eu.set(0, track.yawOf(Qb.tx, Qb.tz) + Math.PI * 0.5, 0, 'YXZ'); tq.setFromEuler(eu); herdSet(hammers, i, p.x, p.y, p.z, tq, 3.2 * (0.85 + (i % 4) * 0.08)); }
      herdDone(hammers); if(s > base - 100 && !said.has('ham')){ said.add('ham'); spotted('hammerhead', hammers, 9); spot(hammers, 6, 10); }
      if(s > 6060){ hammers.visible = false; return false; } }); }
  // 7 · the Slide: the slope lets go behind you
  function slideScene(){ kit.banner('The slope is going!', 'Sprint: get clear', 'scary'); say('slide', 0.4); sfx.play('fa-rumble', {vol: 1.2}); shakeK = 0.8;
    chase = {kind: 'slide', name: 'Avalanche', gap: 20, until: AT.slideEnd, hitT: -9}; boulders.visible = true; takes.push({from: clock + 1, to: clock + 4.5, kind: 'back', d: 14}); }
  // 8 · the Blue: a blue whale passes, and takes its time
  function blueScene(){ kit.banner('The Blue', 'Listen…', 'cute'); say('blue', 4); sfx.play('fa-song', {vol: 1.2}); later(9, () => sfx.play('fa-song', {vol: 1})); later(19, () => sfx.play('fa-song'));
    let t = 0; blueWhale.visible = true; salps.visible = true; spot(blueWhale, 14, 30);
    const below = cast.blue === 'below'; if(cast.mola === 'yes') molaScene(); if(cast.myth === 'turtle') mythScene();
    act(dt => { t += dt; const s = riderS(), sw = AT.whale + t * 9.5, o = below ? -3 + Math.sin(t * 0.1) * 2 : -24 + Math.sin(t * 0.1) * 2;
      place(blueWhale, sw, o, below ? -17 + Math.sin(t * 0.2) * 1.5 : -4 + Math.sin(t * 0.2) * 1.5, 1, 0.02, below ? 0.15 : 0, 0); if(Math.abs(ahead(s, sw)) < 30 && !said.has('blueW')){ said.add('blueW'); spotted('blueWhale', blueWhale); say('whale', 3); takes.push({from: clock, to: clock + 7, kind: 'whale'}); }
      salps.children.forEach((c, i) => { const p = at3(s + 30 + i * 22, (i % 2 ? 1 : -1) * (6 + i * 2), 3 + i, Qa); c.position.set(p.x + Math.sin(t * 0.2 + c.userData.ph) * 3, p.y + Math.sin(t * 0.3 + i), p.z); c.rotation.set(0, t * 0.1 + i, Math.sin(t * 0.4 + i) * 0.3); });
      if(t > 6 && !said.has('salp')){ said.add('salp'); spotted('salp', salps.children[0], 6); }
      if(s > 7900 && s < 9000){ blueWhale.visible = salps.visible = false; return false; } }); }
  // some laps, a sunfish hangs in the blue, tipped on its side, sculling slowly; it drifts with you a while
  function molaScene(){ let t = 0, met = -1; const sM = AT.whale + 420; mola.visible = true;
    act(dt => { t += dt; const s = riderS(); if(met < 0 && ahead(s, sM) < 45) met = t; const ss = met < 0 ? sM : Math.max(sM, s + 10 - (t - met) * 2.2);
      // lying on its side as you find it; then it rights itself and swims over for a look at you, eye to eye
      const m = met < 0 ? 0 : t - met, close = smooth(2, 5, m) * (1 - smooth(10, 13, m));
      place(mola, met < 0 ? ss : lerp(ss, riderS() + 4.5, close), lerp(6, lineAt(riderS()) + 3.2, close), 1.2 + Math.sin(t * 0.4) * 0.3 + close * 0.4, 1, 0, (0.6 + Math.sin(t * 0.3) * 0.1) * (1 - close), lerp(0.3, 0.9, close));
      if(met >= 0 && m > 1 && !said.has('mola')){ said.add('mola'); spotted('mola', mola); say('mola'); spot(mola, 1.5, 8); kit.banner('Ocean sunfish', 'It has come over for a look at you', 'cute'); takes.push({from: clock + 3, to: clock + 8, kind: 'whale', tgt: mola}); }
      if(met >= 0 && t - met > 14){ mola.visible = false; return false; } if(s > 7900 && s < 9000){ mola.visible = false; return false; } }); }
  // A mythical sighting, intentionally outside the logbook. The cinema window
  // fits between the sea angel and jelly passenger even at different speeds.
  let islandPhase=-1;
  const islandCamera=(fp,cine)=>!fp&&!chase&&islandPhase>=0&&islandPhase<1&&
    (cine||(islandPhase>=.37&&islandPhase<.76));
  function mythScene(){
    let rang=-1;
    act(()=>{
      const s=riderS();
      if(s<7130)return;
      if(s>7690){myth.visible=false;islandPhase=-1;return false}
      myth.visible=true;
      islandPhase=(s-7320)/258;
      const sm=7440-(s-7320)*.15,near=sm-s;
      place(myth,sm,64+3*Math.sin(clock*.08),-15+Math.sin(clock*.21)*1.1,
        -1,.03,.034*Math.sin(clock*.24),-.18);
      if(!said.has('myth')&&near<125&&near>-150){
        said.add('myth');kit.banner('The island turtle','Sailors swore it was real','gold');
        say('myth',2.5);
      }
      if(said.has('myth')&&islandPhase<.72&&clock>rang){
        rang=clock+9;sfx.play('fa-bells',{vol:1,pan:.6});
      }
    });
  }
  function islandShot(u){
    // Work in the turtle's own frame so its banking and heave carry the lens.
    let fov;
    if(u<.18){
      const k=smooth(0,.18,u);
      cPos.set(66-22*k,35-13*k,-74+14*k);
      cLook.set(0,4,-5-11*k);
      fov=52-9*k;
    }else if(u<.37){
      const k=smooth(.18,.37,u);
      cLook.copy(myth.geometry.userData.eye).multiplyScalar(myth.scale.x);
      cPos.set(9-5.4*k,1.3-.76*k,-8+8.4*k).add(cLook);
      fov=42-5*k;
    }else if(u<.76){
      const k=(u-.37)/.39;
      // The fifth street is left open through the city. Bank toward the temple
      // between the two lantern towers, then lift clear of the far gate.
      const z=-21+39*k,plaza=Math.sin(k*Math.PI)**4;
      cPos.set(7.975,10.2+3.7*plaza+6*smooth(.66,1,k),z);
      cLook.set(7.975-10.8*plaza,10.1+2.7*plaza,z+8);
      fov=66;
    }else{
      const k=smooth(.76,1,u);
      cPos.set(46+8*k,36+4*k,41+117*k);
      cLook.set(0,3,-4);
      fov=53-6*k;
    }
    cPos.applyQuaternion(myth.quaternion).add(myth.position);
    cLook.applyQuaternion(myth.quaternion).add(myth.position);
    cUp.set(0,1,0);
    return fov;
  }
  // 9 · the dark: lights on; comb jellies, the siphonophore, the anglerfish
  let siphS = 0, angS = 0;
  function darkScene(){ siphS = 0; angS = 0; kit.banner('Lantern Drift', 'From here down, everything makes its own light', 'cute'); say('dark', 1); later(6, () => spotted('lanternfish'));
    let t = 0; combs.forEach(c => { c.visible = true; c.userData.s = riderS() + rr(40, 900); c.userData.o = rr(-9, 9); c.userData.up = rr(-3, 5); }); siph.visible = true; angler.visible = true;
    act(dt => { t += dt; const s = riderS();
      combs.forEach(c => { if(ahead(c.userData.s, s) > 20 && ahead(c.userData.s, s) < 600){ c.userData.s = s + rr(120, 300); c.userData.o = rr(-9, 9); } const p = at3(c.userData.s, c.userData.o, c.userData.up + Math.sin(t * 0.5 + c.userData.o), Qa); c.position.set(p.x, p.y, p.z); c.rotation.set(Math.sin(t * 0.3) * 0.3, t * 0.2, 0);
        if(!said.has('comb') && Math.abs(ahead(s, c.userData.s)) < 18){ said.add('comb'); spotted('combJelly', c, 1.6); } });
      // the siphonophore: a rope of light along the line, swaying
      { if(!siphS && ahead(s, AT.siph) < 60) siphS = s + 30; if(siphS) siphS += dt * Math.max(0, uS - 7); const n = siph.userData.n; siph.visible = !!siphS; if(siphS) for(let i = 0; i < n; i++){ const ss = siphS + i * 0.3, p = at3(ss, 6.5 + Math.sin(i * 0.05 + t * 0.4) * 1.2, 1.5 + Math.sin(i * 0.07 - t * 0.5) * 0.8, Qa); D.position.set(p.x, p.y, p.z); D.scale.setScalar(0.7 + 0.5 * (i % 4 === 0) + 0.2 * Math.sin(t * 3 - i * 0.3)); D.updateMatrix(); siph.setMatrixAt(i, D.matrix); } siph.instanceMatrix.needsUpdate = true;
        if(!said.has('siph') && siphS && past(siphS, s) > -25){ said.add('siph'); spotted('siphonophore', siph, 9); say('siph'); } }
      // the anglerfish: a light bobbing ahead, and behind it, teeth
      { if(!angS && ahead(s, AT.angler) < 60) angS = s + 26; if(angS) angS += dt * Math.max(0, uS - 5); angler.visible = !!angS && past(angS, s) < 30; if(angS) place(angler, angS, -1.2, 1.4 + Math.sin(t * 0.9) * 0.3, -1, 0.1, 0, 0.35);
        if(!said.has('angler') && angS && ahead(s, angS) < 22){ said.add('angler'); spotted('angler', angler); say('angler'); spot(angler, 1.2, 10); kit.banner('A light ahead…', 'Anglerfish', 'scary'); } }
      if((s > 9400 && s < 12000) || (siphS && past(siphS, s) > 80 && angS && past(angS, s) > 40)){ combs.forEach(c => { c.visible = false; }); siph.visible = false; angler.visible = false; return false; } }); }
  // 10 · the vents, and at their end the alarm jelly calls something bigger
  /* Two animals off the field camera's cards, so they are seen and not just read about: at the smokers, a deep-sea webbed octopus hangs beside your line on the
     right, pulsing its red umbrella; by the whale fall, a death star lies on the floor with its forty arms raised, a red eye on every tip. The camera turns
     to each as you pass, and the field camera films them when its picture is missing (sceneView). */
  // You pass at thirty-odd metres a second, so the octopus, once you reach it, swims along beside you for a dozen seconds (as the sunfish does) and then drops back.
  function webOctoScene(){ let t = 0, met = -1; const s0 = 10335; webOcto.visible = true;
    act(dt => { t += dt; const s = riderS(), d = past(s, s0); if(met < 0 && d > 0 && d < 60) met = t;
      const m = met < 0 ? 0 : t - met, close = smooth(1, 4, m) * (1 - smooth(11, 14, m)), ss = Math.max(s0 + t * 0.6, met < 0 ? -1e9 : s + 13 - m * 1.4);
      place(webOcto, ss, lerp(3.4, lineAt(s) + 2.8, close) + Math.sin(t * 0.3) * 0.4, 1.4 + Math.sin(t * 0.5) * 0.5 + close * 0.5, 1, 0.75, 0.2 * Math.sin(t * 0.4), -0.5);
      if(met >= 0 && m > 1 && !said.has('webOcto')){ said.add('webOcto'); spotted('redArms', webOcto, 2.6); say('webOcto', 1); spot(webOcto, 2.5, 9);
        kit.banner('Webbed octopus', 'It pulses its red web like a jellyfish', 'cute'); if(!(examWant && examWant.key === 'redArms')) takes.push({from: clock + 1, to: clock + 7, kind: 'whale', tgt: webOcto}); }
      if((met >= 0 && m > 17) || (met < 0 && d < -60)){ webOcto.visible = false; return false; } }); }
  function starScene(){ const s0 = 12330, o = lineAt(12330) + 3.2, p = at3(s0, o, 0, {}), fy = floorAt(s0, o, p.x, p.z); deathStar.visible = true;
    place(deathStar, s0, o, (fy == null ? HEIGHT(s0) - 5.4 : fy) - HEIGHT(s0) + 0.03, 1, 0, 0, 0.7);
    act(() => { const s = riderS(), d = past(s, s0);
      if(d < 60 && d > 0 && !said.has('deathStar')){ said.add('deathStar'); spotted('starArms', deathStar, 1.6); say('deathStar', 1); spot(deathStar, 2, 9);
        kit.banner('Death star', 'Forty arms raised, and a red eye on every tip', 'cute'); if(!(examWant && examWant.key === 'starArms')) takes.push({from: clock + 0.3, to: clock + 5, kind: 'whale', tgt: deathStar}); }
      if(d < -900){ deathStar.visible = false; return false; } }); }   // it stays a while behind you, for the field camera
  // In the cinematic view the star is small and you pass it fast, so as you come up to it the camera takes a macro shot of it, the way it does a habitat: low, circling, close in.
  const starView = {pos: V(), aim: V(), focus: 'starArms'};
  function starShot(s){ if(!deathStar.visible) return null; const u = (s - 12330 + 95) / 100; if(u < 0 || u > 1) return null;
    const a = 2.3 - u * 1.2, R = 1.9 - 0.6 * Math.sin(Math.PI * u);
    deathStar.localToWorld(starView.pos.set(Math.sin(a) * R, 0.2 + 0.45 * (1 - u), Math.cos(a) * R)); deathStar.localToWorld(starView.aim.set(0, 0.03, 0)); return starView; }
  const sv = {pos: V(), aim: V()};
  function sceneView(k, t){ const o = k === 'redArms' ? webOcto : k === 'starArms' ? deathStar : null; if(!o || !o.visible) return null; const a = 0.9 + 0.3 * Math.sin(t * 0.4);
    if(o === webOcto){ o.localToWorld(sv.pos.set(Math.sin(a) * 1.5, 0.45, 0.1 - Math.cos(a) * 1.5)); o.localToWorld(sv.aim.set(0, 0, 0.05)); }
    else { o.localToWorld(sv.pos.set(Math.sin(a) * 0.45, 0.32, Math.cos(a) * 0.45)); o.localToWorld(sv.aim.set(0, 0.04, 0)); }
    return sv; }
  function ventScene(){ kit.banner('Black Smokers', 'Volcanic chimneys on the sea floor', 'gold'); say('vents', 2); later(5, () => spotted('tubeWorm')); sfx.play('fa-hiss'); }
  function alarmScene(){ let t = 0; atolla.visible = true; const u = atolla.userData.mat.userData.u; spot(atolla, 2, 8); sfx.play('fa-alarm'); say('alarm', 0.5); kit.banner('The burglar alarm', 'An atolla jelly is calling for help', 'scary');
    let sj = riderS() + 40; act(dt => { t += dt; sj += dt * Math.max(0, uS - 6); const p = at3(sj, -3, 2 + Math.sin(t) * 0.3, Qa); atolla.position.set(p.x, p.y, p.z); u.uFlash.value = 0.5 + 0.5 * Math.sin(t * 9); u.uSpin.value = 7 + t * 2;
      if(t > 1.5 && !said.has('atolla')){ said.add('atolla'); spotted('atolla', atolla, 1.8); } if(t > 14){ atolla.visible = false; return false; } }); }
  // 11 · the Giant: a squid rises from the trench and comes after you; a sperm whale comes for the squid
  function squidScene(){ kit.banner('Something in the trench', 'Sprint: it has seen you', 'scary'); say('squid', 1.2); sfx.play('fa-rumble', {vol: 0.7}); squid.visible = true;
    chase = {kind: 'squid', name: 'Giant squid', gap: 22, until: AT.sperm + 60, hitT: -9, rise: 0}; takes.push({from: clock + 2.5, to: clock + 6, kind: 'back', tgt: squid, d: 9}); spot(squid, 8, 12); later(1.5, () => spotted('giantSquid', squid)); later(6, () => sfx.play('fa-click', {n: 8, gap: 0.3, vol: 0.5})); later(12, () => sfx.play('fa-click', {n: 10, gap: 0.2, vol: 0.8})); }
  function spermScene(){ let t = 0; sperm.visible = true; kit.banner('Sperm whale!', 'It dives this deep for giant squid', 'gold'); say('sperm', 1); sfx.play('fa-click', {n: 14, gap: 0.12, vol: 1.2}); spot(sperm, 9, 12);
    const fromS = riderS(); if(chase && chase.kind === 'squid'){ chase.saved = clock; } takes.push({from: clock + 2.4, to: clock + 6.5, kind: 'back', tgt: sperm, d: 10});
    act(dt => { t += dt; const s = riderS(), sq = chase && chase.kind === 'squid' ? s - chase.gap : fromS - 20 - t * 4;
      // it comes down out of the dark on your left and takes the squid; they roll away into the trench together
      const k = smooth(0, 3, t), fight = smooth(3, 4, t);
      if(t < 3) place(sperm, lerp(s + 30, sq + 4, k), lerp(-40, -6, k), lerp(30, 2, k), 1, lerp(0.7, 0.1, k), 0, -0.6 * (1 - k));
      else { const ss = s - 16 - (t - 3) * 9; place(sperm, ss, -10 - (t - 3) * 2, -2 - (t - 3) * 2.5, 1, 0.3, Math.sin(t) * 0.5, 0.3); place(squid, ss + 9, -10 - (t - 3) * 2, -4 - (t - 3) * 2.5, -1, 0.2, Math.sin(t * 1.3) * 0.6, 0); }
      if(t > 2 && !said.has('sperm')){ said.add('sperm'); spotted('spermWhale', sperm); }
      if(t > 16){ sperm.visible = false; squid.visible = false; return false; } }); }
  // 12 · the whale fall
  function fallScene(){ kit.banner('Whale fall', 'One whale feeds this place for fifty years', 'cute'); say('fall', 2); skeleton.visible = true; dumbos.visible = true; place(skeleton, AT.fall, 0, -5.2, 1, 0, 0, 0.15);
    let t = 0; const tq = new T.Quaternion(), eu = new T.Euler(); spot(skeleton, 12, 20); later(6, () => spotted('boneWorm', skeleton, 9)); const shk = cast.fall === 'sleeper'; sleeper.visible = shk;
    const ring = (a, out) => at3(AT.fall + Math.sin(a) * 13, Math.cos(a) * 11, -3.2 + Math.sin(a * 2) * 0.6, out);
    act(dt => { t += dt; const s = riderS();
      if(shk){ const a = t * 0.22, p = ring(a, Qa); sleeper.position.set(p.x, p.y, p.z); const b = ring(a - 0.05, Qb); sleeper.lookAt(b.x, b.y, b.z);
        if(ahead(s, AT.fall) < 50 && !said.has('sleeper')){ said.add('sleeper'); spotted('sleeperShark', sleeper); say('sleeper', 1.5); spot(sleeper, 3, 10); } }
      for(let i = 0; i < 3; i++){ const p = at3(Math.max(AT.fall - 80 + i * 40, s + 14 + i * 7 - t * 2), (i % 2 ? 1 : -1) * (3 + i), -0.5 + Math.sin(t * 0.8 + i) * 0.6, Qa); eu.set(0, t * 0.2 + i * 2, 0); tq.setFromEuler(eu); herdSet(dumbos, i, p.x, p.y, p.z, tq, 0.9); }
      herdDone(dumbos); if(!said.has('dumbo') && t > 2){ said.add('dumbo'); spotted('dumbo', dumbos, 2); spot(dumbos, 1, 6); }
      if(s > 12560 && s < 13000){ skeleton.visible = false; dumbos.visible = false; sleeper.visible = false; return false; } }); }
  // 13 · the ascent: follow the whale up; dolphins join for each three seconds you hold the pace
  let escort = 0, escortT = 0;
  function ascentScene(){ kit.banner('The Ascent', 'Stay in its wake', 'gold'); say('up', 0.5); sperm.visible = true; spinners.visible = true; escort = 0; escortT = 0; let t = 0; const tq = new T.Quaternion(), eu = new T.Euler();
    act(dt => { t += dt; const s = riderS(); if(s > 13360 || s < 12000){ return false; }
      place(sperm, s + 18 + Math.sin(t * 0.3) * 2, 0.5, 2.5, 1, 0, Math.sin(t * 0.4) * 0.1); leads.push(sperm.position);
      if(onPace) escortT += dt; const want = Math.min(6, Math.floor(escortT / 3)); if(want > escort){ escort = want; sfx.play('fa-whistle', {pan: rr(-0.6, 0.6)}); pop('DOLPHIN ' + escort + ' OF 6'); if(escort === 1) spotted('spinner', spinners); }
      for(let i = 0; i < 6; i++){ const on = i < escort, p = at3(s + (on ? 4 + i * 2.2 : -40), (i % 2 ? 1 : -1) * (3 + i * 0.7), 1 + Math.sin(t * 2.5 + i) * 0.8, Qa); frameAt(s, 0, Qb); eu.set(-Math.atan(0.4) + Math.sin(t * 2.5 + i) * 0.2, track.yawOf(Qb.tx, Qb.tz), 0, 'YXZ'); tq.setFromEuler(eu); herdSet(spinners, i, p.x, p.y, p.z, tq, on ? 1.9 : 0.001); }
      herdDone(spinners); }); }
  // 14 · the breach: out into the air beside the whale; dolphins leap; over the reef and down into the lagoon
  function breachScene(){ sperm.visible = spinners.visible = true; say('breach', 0.6); sfx.play('fa-surface'); kit.flash(0.6); takes.push({from: clock, to: clock + 34, kind: 'breach'}); let t = 0; const tq = new T.Quaternion(), eu = new T.Euler(), s0 = AT.surface, n = escort;
    for(let i = 0; i < 160; i++){ const p = craft.position; spray.add(p.x + rr(-3, 3), 0.2, p.z + rr(-3, 3), rr(-4, 4), rr(6, 16), rr(-4, 4), rr(1.2, 2.4), 0.3, 0.8, 0.9); }
    act(dt => { t += dt; const s = riderS();
      // the whale: up and out, a long arc, and down on its back
      const a = clamp(t / 6, 0, 1), sw = Math.max(s0 + 10 + t * 12, s + 12 - t * 2.5), wy = Math.sin(a * Math.PI) * 14 - 6 - Math.max(0, t - 6) * 6;
      place(sperm, sw, 16, wy - HEIGHT(sw), 1, lerp(-1.1, 1.2, a), a * 2.4, 0); if(t > 5.6 && t < 5.7 + dt){ sfx.play('fa-splash', {vol: 1.4}); for(let i = 0; i < 220; i++) spray.add(sperm.position.x + rr(-6, 6), 0.3, sperm.position.z + rr(-6, 6), rr(-6, 6), rr(8, 22), rr(-6, 6), rr(1.5, 3), 0.5, 1.4, 0.9); }
      if(t > 9) sperm.visible = false;
      // the escort leaps beside you
      for(let i = 0; i < 6; i++){ const on = i < Math.max(2, n), ph = (t * 0.7 + i * 0.37) % 1, ss = s + 6 + i * 3, p = at3(ss, (i % 2 ? 1 : -1) * (4 + i), 0, Qa); p.y = Math.sin(ph * Math.PI) * 6 - 1.5;
        frameAt(ss, 0, Qb); eu.set(-Math.cos(ph * Math.PI) * 1.0, track.yawOf(Qb.tx, Qb.tz), i % 2 ? t * 6 : 0, 'YXZ'); tq.setFromEuler(eu); herdSet(spinners, i, p.x, p.y, p.z, tq, on ? 1.9 : 0.001);
        if(on && Math.abs(p.y) < 0.3) for(let k = 0; k < 6; k++) spray.add(p.x, 0.1, p.z, rr(-2, 2), rr(3, 7), rr(-2, 2), rr(0.6, 1.2), 0.2, 0.4, 0.8); }
      herdDone(spinners);
      if(s > AT.splash - 1 || s < 200){ spinners.visible = false; return false; } }); }
  function splashDown(){ sfx.play('fa-splash'); kit.flash(0.35); for(let i = 0; i < 200; i++){ const p = craft.position; spray.add(p.x + rr(-3, 3), 0.2, p.z + rr(-3, 3), rr(-5, 5), rr(4, 12), rr(-5, 5), rr(1, 2), 0.3, 0.8, 0.9); bubbles.add(p.x + rr(-3, 3), rr(-3, -0.5), p.z + rr(-3, 3), rr(-1, 1), rr(1, 3), rr(-1, 1), rr(1, 2.5), 0.15, 0.3, 0.9); } say('lap', 1.5); }

  // the chase: whatever is behind you closes in unless you hold the sprint
  function chaseStep(dt, v){
    const c = chase; if(!c) return; const s = riderS() - (two ? Math.abs(pairD) / 2 : 0), hit = rear().craft.position;   // with two, it is after whoever is behind
    if(ahead(s, c.until) > 2000 || (c.saved && clock - c.saved > 2.5)){ chase = null; threatHide(); heart = 0; boulders.visible = false; if(c.kind === 'slide'){ kit.banner('Clear!', 'Out of the slide', 'gold'); say('escaped'); sfx.play('escape'); } return; }
    const vc = c.kind === 'slide' ? 34 : 30; c.gap += (v - vc) * dt * 0.6; c.gap = clamp(c.gap, 2, 60);
    if(c.gap < 4.5 && clock - c.hitT > 6){ c.hitT = clock; c.gap = 16; boost = 0; kit.flash(0.5); shakeK = 0.6;
      if(c.kind === 'slide'){ kit.banner('Silted!', 'Keep going', 'scary'); say('silted'); for(let i = 0; i < 160; i++) silt.add(hit.x + rr(-6, 6), hit.y + rr(-2, 4), hit.z + rr(-6, 6), rr(-2, 2), rr(-0.5, 1.5), rr(-2, 2), rr(2, 4), 2, 5, 0.85); }
      else { kit.banner('Inked!', 'Keep going', 'scary'); say('inked'); for(let i = 0; i < 120; i++) ink.add(hit.x + rr(-3, 3), hit.y + rr(-1, 3), hit.z + rr(-3, 3), rr(-2, 2), rr(-1, 1), rr(-2, 2), rr(2, 3.5), 1.5, 4, 0.9); } }
    if(!c.lookAt) c.lookAt = clock + 14; if(clock > c.lookAt){ c.lookAt = clock + 14; takes.push({from: clock, to: clock + 2.8, kind: 'back', tgt: c.kind === 'squid' ? squid : null, d: 9}); }
    heart = smooth(20, 4, c.gap); threatShow(c.name + ' ' + Math.round(c.gap) + ' m behind', c.gap < 8);
    const cs = s - c.gap;
    if(c.kind === 'slide'){ // a rolling wall of silt the width of the slope, boulders bouncing ahead of it
      for(let k = Math.floor(70 * dt * 10) ; k > 0; k--){ const p = at3(cs + rr(-4, 2), rr(-30, 30), rr(-4, 10), Qa); silt.add(p.x, p.y, p.z, rr(-2, 2), rr(0, 3), rr(-2, 2), rr(2.5, 4.5), rr(2, 4), rr(6, 10), 0.75); }
      bould.forEach((b, i) => { b.a += dt * b.sp * 3; const ss = cs + b.d + Math.abs(Math.sin(b.a)) * 2, p = at3(ss, b.o, 0, Qa), y = floorAt(ss, b.o, p.x, p.z) ?? p.y - 3; D.position.set(p.x, y + b.sz + Math.abs(Math.sin(b.a * 1.3)) * 2.5, p.z); D.rotation.set(b.a, b.a * 0.7, 0); D.scale.setScalar(b.sz); D.updateMatrix(); boulders.setMatrixAt(i, D.matrix); });
      boulders.instanceMatrix.needsUpdate = true; spots.length = Math.min(spots.length, 99); c.pos = at3(cs, 0, 2, {}); }
    if(c.kind === 'squid' && !c.saved){ c.rise = Math.min(1, c.rise + dt * 0.25); const ss = cs, wig = Math.sin(clock * 1.3) * 2;
      place(squid, ss, wig, lerp(-60, 0.5, smooth(0, 1, c.rise)), -1, lerp(-1.2, 0, c.rise), Math.sin(clock * 0.7) * 0.2, 0); c.pos = squid.position; }
  }

  /* ---------- laps, cues and the page ---------- */
  const MARKS = [{s: 300}, {s: 1180}, {s: AT.ball[1]}, {s: AT.octo}, {s: AT.court}, {s: 6200}, {s: AT.whale + 400}, {s: AT.angler}, {s: AT.alarm}, {s: 11200}, {s: AT.fall}, {s: AT.surface + 100}];
  const map = miniMap(track, SECTORS, MARKS, $('mmap'));
  let started = false, prevS = 0;
  const laps = makeLaps(kit, {id: 'fathom', name: 'Fathom', track, sectors: SECTORS, mapInfo: map.info, onStart: () => { started = true; boost = 0.35; boosting = false; uS = 0; planned = 0; planLap(laps.st.lap); }});
  laps.st.onLap = n => { lapAt = clock; planLap(n); };
  function planLap(n){
    lapNo = n; tod = TOD[(n - 1) % TOD.length]; said = new Set(); seenLap.clear(); clearScenes(); escort = 0;
    if(planned !== n){ planned = n; wx = pickWx(n); cast = pickCast(n); }
    // span: how far past its start a scene still makes sense, for a test link or a jump that lands part-way through
    cues = [{s: 10, fn: lagoonScene, span: 1500}, {s: 1000, fn: mantaScene, span: 250}, {s: 1480, fn: sardineScene, span: 1500}, {s: AT.lunge, fn: lungeScene, span: 60}, {s: 3010, fn: kelpScene, span: 1400}, {s: AT.octo - 60, fn: octoScene, span: 120}, {s: 4450, fn: courtScene, span: 650}, {s: 5110, fn: wallScene, span: 900},
      {s: 6062, fn: slideScene, span: 800}, {s: 6975, fn: blueScene, span: 700}, {s: 7770, fn: darkScene, span: 1500}, {s: 9330, fn: ventScene, span: 0}, {s: AT.alarm, fn: alarmScene, span: 100}, {s: 10150, fn: webOctoScene, span: 280}, {s: AT.squid, fn: squidScene, span: 500}, {s: AT.sperm, fn: spermScene, span: 60}, {s: 12000, fn: fallScene, span: 500},
      {s: 12150, fn: starScene, span: 260}, {s: 12525, fn: ascentScene, span: 780}, {s: AT.surface, fn: breachScene, span: 560}, {s: AT.splash, fn: splashDown, span: 0}].map(c => Object.assign(c, {done: false}));
    if(n > 1){ kit.banner(tod.name + ' dive', 'Lap ' + n + ' · ' + wx.say, 'cute'); if(wx.id !== 'calm') say(wx.id, 6); }
    log('Lap ' + n + ' · ' + tod.name + ' · ' + wx.id + ' · ' + Object.entries(cast).filter(([k, v]) => v !== POOL[k][0]).map(([k, v]) => k + ':' + v).join(' '));
  }
  // landing part-way round: the scenes behind you are done, and any still running where you land start now
  function seek(s){ for(const c of cues){ c.done = c.s <= s; if(c.done && s - c.s < c.span){ try{ c.fn(); }catch(e){ log('Cue error: ' + e.message); } } } }
  const passedC = (a, b, x) => { const da = track.ahead(a, x), db = track.ahead(a, b); return db < 300 && da > 0 && da <= db; };

  /* ---------- the HUD: depth, lap time, speed and boost, the logbook, a card for each animal you spot ---------- */
  const css = `
  #fth{position:fixed;inset:0;pointer-events:none;z-index:4;font-family:system-ui,-apple-system,sans-serif;color:#fff;text-shadow:0 1px 3px rgba(0,0,0,.55)}
  #fth small{display:block;font-size:clamp(.55rem,1.1vw,.8rem);letter-spacing:.14em;font-weight:800;opacity:.85}
  #fth .tl{position:absolute;left:2.2vw;top:calc(2.4vh + clamp(70px,13vh,120px))} #fth .tr{position:absolute;right:2.2vw;top:2.4vh;text-align:right}
  #fth .dp{font:italic 900 clamp(1.6rem,4.6vw,3.6rem)/.95 system-ui,sans-serif;letter-spacing:-.02em} #fth .dp i{font-size:.4em;font-style:normal;letter-spacing:.08em;margin-left:.15em}
  #fth .zn2{color:#8ff0ff} #fth .bk{margin-top:.8vh;color:#ffe48a}
  #fth:has(#fa-inset:not([hidden])) .tl{display:flex;align-items:center;gap:1vw;left:3vw;top:17vh}
  #fth:has(#fa-inset:not([hidden])) .dp{font-size:6.5vh}
  #fth:has(#fa-inset:not([hidden])) .bk{display:none}
  #fth .tm{font:italic 800 clamp(1rem,2.6vw,2rem)/1 system-ui,sans-serif}
  #fth .trk{position:relative;height:2px;background:rgba(255,255,255,.45);margin-top:.8vh;width:clamp(170px,26vw,380px);margin-left:auto} #fth .trk u{position:absolute;top:-4px;width:2px;height:10px;background:rgba(255,255,255,.7)} #fth .trk em{position:absolute;top:-6px;width:10px;height:10px;margin-left:-5px;background:#5ff0ff;transform:rotate(45deg)}
  #fth .bl{position:absolute;left:2.4vw;bottom:3vh} #fth .ef{font:italic 800 clamp(.9rem,2.2vw,1.6rem)/1.1 system-ui,sans-serif}
  #fth .br{position:absolute;right:2.4vw;bottom:3vh;text-align:right;width:clamp(140px,20vw,290px)} #fth .sp{font:italic 900 clamp(1.4rem,4vw,3rem)/.9 system-ui,sans-serif} #fth .sp i{font-size:.32em;font-style:normal;letter-spacing:.1em;margin-left:.3em}
  #fth .bar{height:clamp(4px,.7vh,8px);background:rgba(255,255,255,.18);border-radius:3px;margin-top:.6vh;overflow:hidden;transform:skewX(-20deg)} #fth .bar b{display:block;height:100%;width:0;background:linear-gradient(90deg,#1fb8c8,#8ff8ff)} #fth .on .bar b{background:linear-gradient(90deg,#8ff8ff,#fff)}
  #fth .card{position:absolute;right:2.4vw;top:32vh;width:clamp(200px,28vw,400px);padding:1.4vh 1.4vw;border-radius:12px;background:rgba(6,30,48,.72);border:1px solid rgba(143,240,255,.45);opacity:0;transform:translateX(30px);transition:opacity .4s,transform .4s;text-shadow:none}
  #fth .card.show{opacity:1;transform:none} #fth .card b{display:block;font:800 clamp(.95rem,2.3vw,1.6rem)/1.15 system-ui,sans-serif;margin:.3vh 0 .5vh} #fth .card span{display:block;font-size:clamp(.7rem,1.5vw,1rem);line-height:1.3;opacity:.9} #fth .card small{color:#8ff0ff} #fth .card .nw{color:#ffe48a}
  #fth .lesson{position:absolute;bottom:18vh;left:50%;transform:translateX(-50%);width:max-content;max-width:64vw;padding:.65em 1.1em;border-radius:9px;background:#021929dc;color:#f4fcff;font:600 clamp(13px,2.8vh,25px)/1.32 system-ui;text-align:center;text-shadow:none}
  #fth .pop{position:absolute;left:50%;bottom:16vh;transform:translateX(-50%);font:italic 800 clamp(.8rem,1.8vw,1.3rem)/1 system-ui,sans-serif;letter-spacing:.16em;opacity:0;transition:opacity .25s;white-space:nowrap}
  body.fth .col{display:none!important}
  body.ui-min #fth .tl small.bk,body.ui-min #fth .bl{display:none} body.ui-off.hq #fth{visibility:hidden}`;
  let cardKey=null, hud = null, H = {}, popT = 0, cardT = 0, hudAt = 0;
  function makeHud(){
    if(!$('fth-css')){ const st = document.createElement('style'); st.id = 'fth-css'; st.textContent = css; document.head.appendChild(st); }
    hud = document.createElement('div'); hud.id = 'fth';
    hud.innerHTML = '<div class="tl"><small>DEPTH</small><div class="dp">0<i>M</i></div><small class="zn2">SUNLIT ZONE</small><small class="bk">LOGBOOK 0 / ' + LOGBOOK_TOTAL + '</small></div>'
      + '<div class="tr"><small>LAP TIME</small><div class="tm">0:00</div><small class="bt">BEST LAP —</small><div class="trk">' + SECTORS.map(q => '<u style="left:' + (q.from / L * 100).toFixed(1) + '%"></u>').join('') + '<em></em></div></div>'
      + '<div class="bl"><small class="who">YOU</small><div class="ef"></div><small class="who2" style="margin-top:.7vh;display:none"></small><div class="ef ef2" style="display:none"></div></div><div class="br"><div class="sp">0<i>KM/H</i></div><div class="bar"><b></b></div><small class="bw" style="margin-top:.5vh">BOOST</small></div>'
      + '<div class="card"><small class="lb">SPOTTED</small><b></b><span></span></div><div class="pop"></div>';
    document.body.appendChild(hud);
    const lesson=document.createElement('div');lesson.className='lesson';lesson.hidden=true;hud.append(lesson);
    H = {lesson,dp: hud.querySelector('.dp'), zn: hud.querySelector('.zn2'), bk: hud.querySelector('.bk'), tm: hud.querySelector('.tm'), bt: hud.querySelector('.bt'), dot: hud.querySelector('.trk em'), who: hud.querySelector('.who'), ef: hud.querySelector('.ef'), who2: hud.querySelector('.who2'), ef2: hud.querySelector('.ef2'),
      sp: hud.querySelector('.sp'), bar: hud.querySelector('.bar b'), bw: hud.querySelector('.bw'), br: hud.querySelector('.br'), card: hud.querySelector('.card'), cl: hud.querySelector('.card .lb'), cn: hud.querySelector('.card b'), ct: hud.querySelector('.card span'), pop: hud.querySelector('.pop')};
  }
  function pop(t, sec){ if(!H.pop) return; H.pop.textContent = t; H.pop.style.opacity = '1'; popT = sec || 1.4; }
  const fmtT = t => Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0');
  function paintHud(dt, s, cad, focus){
    if(!hud) return; cardT -= dt;
    if(cardT <= 0 && H.card.classList.contains('show')) H.card.classList.remove('show');
    // Hold unrelated notices until the featured animal has had its camera pass.
    const next = focus ? cardQ.findIndex(c => c.key === focus) : 0;
    if(cardT < -0.6 && cardQ.length && next >= 0){
      const c = cardQ.splice(next,1)[0];
      H.cl.textContent = c.field ? 'EXPEDITION' : c.fresh ? (c.who ? 'NEW FOR ' + c.who.toUpperCase() : 'NEW IN YOUR LOGBOOK') : 'SPOTTED';
      H.cl.className = 'lb' + (c.fresh ? ' nw' : '');
      H.cn.textContent = SPECIES[c.key][0]; H.ct.textContent = SPECIES[c.key][1];
      H.card.classList.add('show'); cardT = 5.2;
      cardKey=c.key;guide.show(c);
      if(c.fresh && c.tgt) examWant = c;
    }
    if(popT > 0){ popT -= dt; if(popT <= 0) H.pop.style.opacity = '0'; }
    H.bar.style.width = Math.round(boost * 100) + '%'; H.br.classList.toggle('on', boosting); H.bw.textContent = boosting ? 'BOOSTING' : slipK > 0.3 ? 'SLIPSTREAM' : 'BOOST';
    if(clock - hudAt < 0.1) return; hudAt = clock; const st = laps.st;
    const d = Math.round(DEPTH(s)), air = breach(s) && craft.position.y > 0.2;
    H.dp.firstChild.nodeValue = air ? '0' : String(d); H.zn.textContent = air ? 'IN THE AIR' : d < 200 ? 'SUNLIT ZONE' : d < 1000 ? 'TWILIGHT ZONE' : 'MIDNIGHT ZONE';
    { const bs = booksNow(); H.bk.textContent = 'LOGBOOK ' + (bs.length > 1 ? bs.map(b => b.name.toUpperCase() + ' ' + b.set.size).join(' · ') : bs[0].set.size) + ' / ' + LOGBOOK_TOTAL; }
    H.tm.textContent = fmtT(st.lapT); H.bt.textContent = st.best ? 'BEST LAP ' + fmtT(st.best) : 'FIRST LAP'; H.dot.style.left = (s / L * 100).toFixed(2) + '%';
    H.sp.firstChild.nodeValue = String(Math.round(uS * 3.6));
    // who is riding: one line for one rider, as it always was; a line each for two
    const c = S.circ, seg = c && c.seg, rs = ridersNow(), duo = rs.length > 1;
    const nameOf = l => String((S[l] && S[l].label) || 'You').toUpperCase() + (l === 'bike' ? ' · BIKE' : ' · ROWER');
    const lineOf = l => { const row = l === 'row', word = row ? ' s/m' : ' rpm'; return (seg ? seg.n.toUpperCase() + (row && seg.spm ? ' · ' + seg.spm + word : '') + ' · ' : '') + (duo ? '' : 'you ') + Math.round((row ? S.row.spm : S.bike.rpm) || 0) + word; };
    H.who.textContent = nameOf(rs[0]); H.ef.textContent = lineOf(rs[0]);
    H.who2.style.display = H.ef2.style.display = duo ? '' : 'none'; if(duo){ H.who2.textContent = nameOf(rs[1]); H.ef2.textContent = lineOf(rs[1]); }
  }

  /* ---------- the camera ---------- */
  const cam = new T.PerspectiveCamera(60, 16 / 9, 0.15, 3200);
  const cPos = V(0, 0, 0), cLook = V(0, 0, 0), cUp = V(0, 1, 0), tPos = V(), tLook = V();
  const cineDir = director(T, Math.random);
  let camInit = false, fovNow = 60, latC = 0, hC = 0, shakeK = 0, shakeT = 0;
  /* The close look. In the cinematic view, when the card for a species that is new to a logbook comes up and the animal is there to be seen, the camera
     cuts to it for a few seconds: from your side of it, a little ahead and above, framed by its size, following it. It never starts in a chase, in a
     scripted take or in the air over the surface, and it gives way at once if a chase begins or the animal goes. */
  let exam = null, examWant = null; const Tg = V(), En = V(), Ep = V();
  const shown = o => { for(let q = o; q; q = q.parent) if(!q.visible) return false; return true; };
  function herdNear(h){ let best = -1, bd = 1e12; for(let i = 0; i < h.count; i++){ h.getMatrixAt(i, M4); const e = M4.elements, d = (e[12] - focus.x) ** 2 + (e[13] - focus.y) ** 2 + (e[14] - focus.z) ** 2; if(e[0] * e[0] + e[1] * e[1] + e[2] * e[2] > 1e-6 && d < bd){ bd = d; best = i; } } return best; }
  function examAt(x, out){
    const t = x.tgt; if(!t) return null;
    if(t.isVector3) return out.copy(t);
    if(typeof t === 'function'){ const q = t(); return q ? out.set(q.x, q.y, q.z) : null; }
    if(!shown(t)) return null;
    if(t.isInstancedMesh){ if(x.i == null) x.i = herdNear(t); if(x.i < 0) return null; t.getMatrixAt(x.i, M4); return out.setFromMatrixPosition(M4); }   // a herd: the one nearest you stands for all of them
    return t.getWorldPosition(out);
  }
  const examSize = x => x.size || (life.B[x.key] ? life.B[x.key].len * VIS(life.B[x.key].len) * (x.tgt && x.tgt.isInstancedMesh ? 2.2 : 1) : 2.5);
  function examStep(dt, s, tk){
    if(examWant){ const w = examWant; examWant = null;
      if(!exam && !chase && !tk && !(breach(s) && focus.y > -1)){ w.r = examSize(w); const q = examAt(w, Tg); if(q && q.distanceTo(focus) < 70 + w.r){ exam = w; w.from = clock; w.to = clock + 4.4; w.n = null; log('Close look: ' + SPECIES[w.key][0]); } } }
    const x = exam; if(!x) return false;
    const q = examAt(x, Tg); if(!q || clock > x.to || chase || q.distanceTo(focus) > 150 + x.r){ exam = null; return false; }
    const k = (clock - x.from) / (x.to - x.from), d = clamp(x.r * 1.1 + 1.6, 2.4, 34) * (1 - 0.12 * k), cut = !x.n;
    if(cut){ frameAt(s, 0); En.copy(focus).sub(Tg); const dist = En.length() || 1; En.divideScalar(dist);
      // you are behind the camera; if you are closer to it than the camera wants to be, the camera goes ahead of it instead and you are in the picture beside it
      if(dist > d + 5) En.multiplyScalar(0.8).addScaledVector(Fv, 0.45).addScaledVector(WUP, 0.22); else En.multiplyScalar(0.35).addScaledVector(Fv, 0.8).addScaledVector(WUP, 0.3);
      x.n = En.clone().normalize(); }
    // A short arc gives the live specimen depth as the camera closes in.
    Ep.copy(x.n).applyAxisAngle(WUP,.44*smooth(0,1,k)).multiplyScalar(d).add(Tg);
    for(const g of gliders()){ const gp = g.craft.position; if(Ep.distanceTo(gp) < 5){ Ep.sub(gp); if(Ep.lengthSq() < 0.01) Ep.set(0, 1, 0); Ep.setLength(5).add(gp); } }   // never inside a glider
    { const a = track.at(s, Qb), al = (Ep.x - a.x) * a.tx + (Ep.z - a.z) * a.tz, b = track.at(s + al, Qb), o = (Ep.x - b.x) * b.rx + (Ep.z - b.z) * b.rz, fl = floorAt(s + al, o, Ep.x, Ep.z); if(fl != null && Ep.y < fl + 1.3) Ep.y = fl + 1.3; }   // nor under the sea floor
    if(cut){ cPos.copy(Ep); cLook.copy(Tg); fovNow = 40; } else { cPos.lerp(Ep, Math.min(1, dt * 3)); cLook.lerp(Tg, Math.min(1, dt * 6)); }
    return true;
  }
  function camStep(dt, s, fp, cine, lat, roll, fpG,crew,habitat){
    let fov; shakeK = Math.max(0, shakeK - dt * 0.6);
    G1.hull.visible=G2.hull.visible=true;
    const tk = takes.find(k => clock >= k.from && clock < k.to), gap = two ? Math.abs(pairD) : 0;
    if(!cine && (exam || examWant)) exam = examWant = null;
    if(fp && fpG && fpG.machine){
      const eye = fpG.lane === 'row' && kit.boatEye ? P1.set(0, kit.boatEye.y + 0.05, lerp(0.05, kit.boatEye.z, 0.7) - 0.1) : P1.copy(MOUNT.bike.eye);
      fpG.machine.updateMatrixWorld(true); fpG.machine.localToWorld(eye); tPos.copy(eye); frameAt(fpG.s, fpG.roll); tLook.copy(tPos).addScaledVector(Fv, 30).addScaledVector(Uv, -2.5);
      cPos.copy(tPos); cLook.lerp(tLook, camInit ? Math.min(1, dt * 10) : 1); cUp.copy(Uv); fov = 74 + clamp(uS / 45, 0, 1) * 10;
    } else if(cine&&courtShot&&!chase){
      exam=examWant=null;
      G1.hull.visible=G2.hull.visible=tow.visible=false;
      cPos.copy(courtPos);cLook.copy(courtAim);cUp.set(0,1,0);fov=43;
    } else if(islandCamera(fp,cine)){
      exam=examWant=null;
      fov=islandShot(islandPhase);
    } else if(tk && !cine){
      const k = clock - tk.from;
      if(tk.kind === 'lunge'){ const a = at3(s + 10, -16, -12, Qa); tPos.set(a.x, a.y, a.z); tLook.copy(bryde.position).lerp(focus, 0.4); fov = 66; }
      else if(tk.kind === 'back'){ const tg = tk.tgt && tk.tgt.position ? tk.tgt.position : (chase && chase.pos) || focus;
        const reveal = tk.tgt===sperm || tk.tgt===squid ? smooth(0,2.5,k) : 0;
        const a = at3(s + (tk.d || 9) + 3*reveal, lineAt(s) + 2.4 + 3*reveal, 3.2 + reveal, Qa);
        tPos.set(a.x, a.y, a.z); tLook.copy(focus).lerp(tg, tk.tgt ? .28+.22*reveal : .5); fov = 64 + 6*reveal; }
      else if(tk.kind === 'whale'){ const arc=smooth(0,tk.to-tk.from,k), a = at3(s - 9 + arc*5, 7+arc*4, 2+arc*2.5, Qa); tPos.set(a.x, a.y, a.z); tLook.copy((tk.tgt || blueWhale).position).lerp(focus, .55-.25*arc); fov = 66-6*arc; }
      else if(tk.kind === 'breach'){ // from the side as you burst out; then high, the island below; then down to the splash
        // behind and to the left, so the whale, the dolphins and the island on your right are all in the picture; it rises with you and pulls back
        frameAt(s, 0); const up = smooth(0, 6, k) * (1 - smooth(20, 28, k)), a = at3(s - 7.5 - up * 5, -3 - up * 4, 0, Qa);
        const crest=smooth(0,1.45,k)*(1-smooth(6,12,k));
        tPos.set(a.x, Math.max(1.2, focus.y + 2.2 + up * 4 + crest*3), a.z); tLook.copy(focus).addScaledVector(Fv, 22).addScaledVector(Rv, 6 * up + 3.2*crest); tLook.y = Math.max(tLook.y, 0.5); fov = 62 + up * 6 + crest*9; }
      cPos.lerp(tPos, camInit ? Math.min(1, dt * 2.2) : 1); cLook.lerp(tLook, camInit ? Math.min(1, dt * 3) : 1); cUp.set(0, 1, 0);
    } else if(cine && sharkPhase>=0 && sharkPhase<1 && !chase){
      exam=examWant=null;
      if(sharkPhase>=.33&&sharkPhase<.64)G1.hull.visible=G2.hull.visible=tow.visible=false;
      fov=sharkShot(sharkPhase);
    } else if(cine && habitat && !chase){
      // Keep the macro shot. A simultaneous sighting still has its own inset.
      exam=examWant=null;
      G1.hull.visible=G2.hull.visible=tow.visible=false;
      cPos.copy(habitat.pos);cLook.copy(habitat.aim);cUp.set(0,1,0);fov=43;
    } else if(cine && examStep(dt, s, tk)){ fov = 40; cUp.set(0, 1, 0);
    } else if(cine && crew && !chase && !tk){
      // Drift past the camera housing on the outside of the gliders' path.
      // A forward wing can cross the lens. Keep the craft lights in the scene.
      G1.hull.visible=G2.hull.visible=tow.visible=false;
      const {g,side,phase,paper,diver}=crew;
      const a=.58+.66*phase,distance=diver?3.1:4.65;
      cPos.set(side*(paper ? .6 : distance)*Math.sin(a),.18*Math.cos(phase*Math.PI),paper?3.9:distance*Math.cos(a));
      cLook.set(0,0,diver?-.46:0);
      g.localToWorld(cPos);g.localToWorld(cLook);
      cUp.set(0,1,0);fov=43;
    } else if(cine){
      const o = {clock, dt, s, v: uS / 6, scale: 1.8 + (two ? 0.45 + gap * 0.02 : 0), narrow: zoneAt(s).id === 'kelp', sprint: boosting || !!chase, lift: 0.5,
        at: (ss, r, u, out) => { const p = track.at(ss, out || {}); const lt = lineAt(ss) + r + duoLat; p.x += p.rx * lt; p.z += p.rz * lt; p.y = HEIGHT(ss) + 0.8 + u + duoUp; return p; },   // round the middle of the pair
        chaser: chase && chase.pos ? chase.pos : null, orbit: clock - lapAt < 6, spots};
      const sh = cineDir.step(o); cPos.copy(sh.pos); cLook.copy(sh.look); fov = sh.fov; cUp.set(0, 1, 0);
    } else {
      // the chase: behind and above; closer and lower in slow water, so the animals fill the picture
      const slow = 1 - smooth(0.5, 1, FLOW(s)); frameAt(s, roll * 0.3); const back = lerp(7.4, 5.6, slow) + clamp(uS / 45, 0, 1) * 1.2 - (boosting ? 0.6 : 0) + (two ? 2.6 + gap * 0.5 : 0);   // further back and higher for two, more as they drift apart
      const high = two ? 1.1 + gap * 0.05 : 0; latC = camInit ? lerp(latC, lineAt(s - back) * 0.7 + lat * 0.3 + duoLat, Math.min(1, dt * 5)) : lat + duoLat; hC = camInit ? lerp(hC, focus.y + lerp(2.2, 1.6, slow) + high, Math.min(1, dt * 5)) : focus.y + 2 + high;
      const fq = track.at(s - back, Qb); tPos.set(fq.x + fq.rx * latC, hC, fq.z + fq.rz * latC); tLook.copy(focus).addScaledVector(Fv, 20).addScaledVector(Uv, 0.8);
      cPos.copy(tPos); cLook.copy(tLook); cUp.lerp(Uv, Math.min(1, dt * 4)).normalize(); fov = 60 + clamp(uS / 45, 0, 1) * 12 + (boosting ? 6 : 0);
    }
    if(!cine&&!fp&&!tk&&sharkPhase>=-.35&&sharkPhase<1.1){
      // Ease out over the open water so the gliders and shark share the frame.
      const weight=smooth(-.35,.25,sharkPhase)*(1-smooth(.69,1.1,sharkPhase));
      frameAt(s,0);
      tPos.copy(focus).addScaledVector(Fv,-17-gap*.4).addScaledVector(Rv,-3).addScaledVector(Uv,5);
      cPos.lerp(tPos,weight);
      tLook.copy(whaleShark.position).lerp(focus,.46);
      cLook.lerp(tLook,weight);
    }
    fov+=lensPull(cam,uS/36,paused()?0:dt,!camInit||fp||cine||!!tk);
    // keep the camera on its side of the surface: below it unless the craft is in the air
    const under = !(breach(s) && focus.y > -0.5); if(under && cPos.y > -0.45) cPos.y = -0.45;
    camInit = true; fovNow = lerp(fovNow, fov, Math.min(1, dt * 3));
    shakeT += dt; const sh = shakeK * 0.16 + (chase ? 0.02 : 0);
    cam.position.copy(cPos).add(P2.set(Math.sin(shakeT * 37) * sh, Math.sin(shakeT * 43 + 1) * sh, 0)); cam.up.copy(cUp); cam.lookAt(cLook); cam.fov = fovNow;
  }

  /* ---------- the sea's own sound, always there under the set pieces: the surface's wash, a reef's crackle, the deep's hum ---------- */
  const CRACKLE = {lagoon: 14, coral: 26, sardine: 6, kelp: 10, court: 16, wall: 5, breach: 10};   // snapping shrimp, clicks a second
  let bedAt = 0, snapAcc = 0, groanAt = 0, twinkAt = 0, creakAt = 0;
  function soundBed(dt, s, zn){
    if(!sfx.loop) return; const d = DEPTH(s), air = airK > 0.5, deepK = smooth(250, 900, d), surfK = air ? 1 : 1 - smooth(3, 30, d), ventK = zn.id === 'smokers' ? 1 : 0, night = tod.glow > 0.3 ? 1.4 : 1;
    snapAcc += (CRACKLE[zn.id] || 0) * night * (air ? 0 : 1) * dt; snapAcc = Math.min(snapAcc, 3); while(snapAcc > 1){ snapAcc -= 1; sfx.play('fa-snap', {pan: rr(-0.9, 0.9), vol: rr(0.3, 1)}); }
    if(clock - bedAt > 0.25){ bedAt = clock;
      sfx.loop('fa-wash', {f: 320 + wxNow.chop * 220 + (air ? 900 : 0), vol: (0.03 + wxNow.chop * 0.025) * surfK * (air ? 2 : 1), lfo: [0.11, 0.6], ease: 1});   // the swell overhead
      sfx.loop('fa-press', {f: 220, vol: 0.03 * deepK + 0.012 * (1 - surfK), ease: 2});   // the low hush of a lot of water
      sfx.loop('fa-hum', {src: 'sine', pitch: 98, f: 300, vol: 0.05 * deepK, lfo: [0.07, 0.5], ease: 2});
      sfx.loop('fa-hum2', {src: 'sine', pitch: 98.7, f: 300, vol: 0.035 * deepK, ease: 2});   // a touch off the first, so the two beat slowly
      sfx.loop('fa-vent', {type: 'bandpass', f: 180, q: 0.9, vol: 0.06 * ventK, lfo: [0.3, 0.4], ease: 1.5});
      sfx.rain(wxNow.rain * (air ? 1 : 0.7 * (1 - smooth(4, 40, d)))); }
    if(deepK > 0.5 && clock > groanAt){ groanAt = clock + rr(8, 16); sfx.play('fa-groan', {pan: rr(-0.8, 0.8), vol: deepK}); }
    if(look.glow > 0.5 && !air && clock > twinkAt){ twinkAt = clock + rr(2.5, 6); sfx.play('fa-twinkle', {pan: rr(-0.8, 0.8)}); }
    if(zn.id === 'kelp' && clock > creakAt){ creakAt = clock + rr(3, 7); sfx.play('fa-creak', {pan: rr(-0.8, 0.8)}); }
  }
  function bedOff(){ if(sfx.loop) for(const k of ['fa-wash', 'fa-press', 'fa-hum', 'fa-hum2', 'fa-vent']) sfx.loop(k, {vol: 0, ease: 0.3}); try{ sfx.rain(0); }catch(e){} }

  /* ---------- enter and leave ---------- */
  function enter(){ camInit = false; duoShown = 0; pairD = 0; exam = examWant = null; makeHud(); document.body.classList.add('fth'); stream(laps.st.s, true); planLap(laps.st.lap); log('Course open'); }
  function leave(){ bedOff(); unmount(G2); unmount(G1); G2.craft.visible = false; tow.visible = false; if(hud){ hud.remove(); hud = null; H = {}; } threatHide(); document.body.classList.remove('fth'); (kit.tags || []).forEach(t => { if(t) t.visible = true; }); S.circ = null; clearScenes(); }

  /* ---------- every frame ---------- */
  let uS = 0, boost = 0.35, boosting = false, vAvg = 0, slipK = 0, onPace = false, lapAt = -99, wingPh = 0, airK = 0, lastSurf = 0;
  const wxNow = Object.assign({}, WX[0]), look = {}, TMP = new T.Color(), Ctop = new T.Color(), Chor = new T.Color(), Cbot = new T.Color();
  const TS = Number(Q0.get('ts')) || 1;
  const paused = () => !!(S.ride && S.ride.pAt);
  // put a glider on the course at sg: off metres to the right of the line and up above it
  function fly(g, sg, off, up, t, ph){
    const lat = lineAt(sg) + off, dl = (lineAt(sg + 6) - lineAt(sg - 6)) / 12, curv = (() => { const a = track.at(sg - 30, Qb), ax = a.tx, az = a.tz, b = track.at(sg + 30, Qb); return ax * b.tz - az * b.tx; })();
    const roll = clamp(-dl * 2.2 - curv * 2 + Math.sin(t * 0.7 + ph) * 0.05, -0.5, 0.5);
    const q = frameAt(sg, roll); g.craft.position.set(q.x + q.rx * lat, HEIGHT(sg) + up + Math.sin(t * 1.3 + ph) * 0.12, q.z + q.rz * lat);
    M4.makeBasis(Rv, Uv, P2.copy(Fv).negate()); g.craft.quaternion.setFromRotationMatrix(M4); g.s = sg; g.lat = lat; g.roll = roll;
  }
  const crewStep = expedition({T,scene,life,at3,lineAt,kit});
  const habitatStep=habitats({T,life,scene,kit,at3,lineAt,floorAt,silt});
  function frame(dt){
    dt *= TS; clock += dt; const t = clock, pdt = paused() ? 0 : dt; U.uT.value = t;
    // who is riding: one rider has the first glider; with two the bike has it and the rower has the second
    const bOn = !!S.bike.who, rOn = !!S.row.who, l = bOn ? 'bike' : 'row'; two = bOn && rOn;
    if(G1.lane !== l || !G1.machine || G2.lane !== (two ? 'row' : '')){ unmount(G2); unmount(G1); mount(G1, l); if(two) mount(G2, 'row'); G2.craft.visible = two; }
    { const now = (bOn ? 1 : 0) | (rOn ? 2 : 0), was = duoShown; duoShown = now;   // someone joined, left, or moved to the other machine
      if(was && now && was !== now){ kit.flash(0.35); sfx.play('fa-bubble', {vol: 1.4}); if(now === 3) pairD = 0;
        kit.banner(now === 3 ? 'Two riders!' : was === 3 ? 'One glider' : 'Swap!', now === 3 ? 'A glider each · stay together' : now === 2 ? (was === 3 ? 'The rower dives on' : 'You’re on the rower now') : (was === 3 ? 'The bike dives on' : 'You’re on the bike now'), 'gold'); } }
    const Lr = S[l], inUse = k => k === l || (k === 'bike' ? bOn : rOn), vw = k => (inUse(k) && S.view && S.view[k]) || '';
    const fpB = vw('bike') === 'fp', fpR = !fpB && vw('row') === 'fp', fp = fpB || fpR, cine = !fp && (vw('bike') === 'cine' || vw('row') === 'cine');
    const fpG = fpB ? G1 : fpR ? (two ? G2 : G1) : null;
    const stB = inUse('bike') ? kit.bikeStep(pdt, fpB ? 1 : undefined) : null, stR = inUse('row') ? kit.rowStep(pdt, fpR ? 1 : undefined) : null, st = l === 'bike' ? stB : stR;
    try{ kit.dressTick(t); }catch(e){}
    // the throttle: effort, with a little weight; a surge over your recent pace burns the boost
    const vB = bOn ? Math.max(0, S.bike.v || 0) : 0, vR = rOn ? Math.max(0, S.row.v || 0) : 0, sNow = laps.st.s, flow = FLOW(sNow);
    const v = two ? (vB + vR) / 2 : Lr.who ? Math.max(0, Lr.v || 0) : 0;   // two riders: the pair's effort drives the glide and the boost
    // the gap between two: the harder worker pulls ahead, up to DMAX, and then tows the other
    if(two){ if(!paused() && !(laps.st.count > 0)) pairD += (vB - vR) * 3.4 * flow * dt; towing = Math.abs(pairD) >= DMAX; pairD = clamp(pairD, -DMAX, DMAX);
      if(towing && S.ride && clock - towSaid > 45){ towSaid = clock; kit.banner('Tow line!', pairD > 0 ? 'The bike is towing the rower · row to catch up' : 'The rower is towing the bike · pedal to catch up', 'cute'); say('tow', 1.2); } }
    else { towing = false; pairD = lerp(pairD, 0, Math.min(1, dt * 2)); }
    vAvg = vAvg ? lerp(vAvg, v, Math.min(1, dt / 12)) : v;
    const wantBoost = v > Math.max(2, vAvg * 1.16) && boost > 0.06;
    if(wantBoost && !boosting && boost > 0.2){ boosting = true; sfx.play('fa-bubble', {vol: 2}); }
    if(boosting && (!wantBoost || boost <= 0.01)) boosting = false;
    // slipstream: tucked in behind a dolphin or the whale fills the boost
    slipK = 0; for(const g of gliders()) for(const p of leads){ const gp = g.craft.position, dx = p.x - gp.x, dy = p.y - gp.y, dz = p.z - gp.z, along = dx * Fv.x + dy * Fv.y + dz * Fv.z, side = Math.hypot(dx - Fv.x * along, dy - Fv.y * along, dz - Fv.z * along); if(along > 2 && along < 16 && side < 4.5) slipK = 1; } leads.length = 0;
    if(!paused()){ if(boosting) boost = Math.max(0, boost - dt * 0.12); else boost = Math.min(1, boost + dt * (0.01 + 0.01 * clamp(v / 6, 0, 1) + slipK * 0.07)); }
    const base = v > 0.3 ? flow * (10 + 3.4 * v) : v * 20 * flow, target = breach(sNow) && sNow > SECTORS[13].from ? BREACH_V : base * (boosting ? 1.3 : 1);
    uS = paused() ? uS * Math.max(0, 1 - dt * 2) : lerp(uS, target, Math.min(1, dt * (target > uS ? 1.2 : 0.8)));
    onPace = !!(S.circ && S.circ.seg && v >= 6.5 * Math.pow(S.circ.seg.mult, 0.6) * 0.92);
    let before = prevS; laps.frame(dt, uS, two ? (S.bike.w || 0) + (S.row.w || 0) : Lr.w || 0); const s = laps.st.s, fresh = started; if(started){ started = false; before = s; }
    const jumped = !!laps.st.jumped || Math.min(track.ahead(prevS, s), track.ahead(s, prevS)) > 300; prevS = s; if(jumped) before = s; if((fresh || jumped) && s > 5){ clearScenes(); seek(s); }   // a jump: a test link, a new ride, or the remote's Next scene
    stream(s, jumped || !camInit);
    for(const chunk of chunks.values())if(chunk.userData.reefs){
      for(const {middle,group} of chunk.userData.reefs)group.visible=Math.abs(s-middle)<235;
    }
    for(const c of cues) if(!c.done && passedC(before, s, c.s)){ c.done = true; try{ c.fn(); }catch(e){ log('Cue error: ' + e.message + ' · ' + String(e.stack || '').split('\n')[1]); } }
    for(let i = timers.length - 1; i >= 0; i--) if(t >= timers[i].at){ const f = timers[i].fn; timers.splice(i, 1); try{ f(); }catch(e){ log('Timer error: ' + e.message); } }
    for(let i = actors.length - 1; i >= 0; i--){ let keep; try{ keep = actors[i](pdt); }catch(e){ keep = false; log('Scene error: ' + e.message + ' · ' + String(e.stack || '').split('\n')[1]); } if(keep === false) actors.splice(i, 1); }
    chaseStep(pdt, uS);
    // the craft: on the line, banked into the weave, pitched with the slope; it glides with a gentle roll. The second goes first here, so the course's frame is left as the first one's
    if(two){ const sR = s - pairD / 2, up = clamp(-HEIGHT(sR) - 2.4, 0, DUO_UP), off = -lerp(DUO_WIDE, DUO_OFF, up / DUO_UP); fly(G2, sR, off, up, t, 1.7);
      const gp = G2.craft.position, fl = floorAt(sR, G2.lat, gp.x, gp.z); if(fl != null && gp.y < fl + 1.1) gp.y = fl + 1.1;   // the floor is not flat out to the side
      duoLat = lerp(duoLat, off / 2, Math.min(1, dt * 3)); duoUp = lerp(duoUp, up / 2, Math.min(1, dt * 3)); }
    else { duoLat = lerp(duoLat, 0, Math.min(1, dt * 3)); duoUp = lerp(duoUp, 0, Math.min(1, dt * 3)); }
    fly(G1, s + (two ? pairD / 2 : 0), 0, 0, t, 0); const lat = G1.lat, roll = G1.roll;
    if(two) focus.copy(craft.position).add(G2.craft.position).multiplyScalar(0.5); else focus.copy(craft.position);
    // the tow line shows as the gap nears its limit
    towK = lerp(towK, two ? (towing ? 1 : smooth(DMAX - 4, DMAX, Math.abs(pairD)) * 0.45) : 0, Math.min(1, dt * 4)); tow.visible = towK > 0.02;
    if(tow.visible){ const lead = pairD > 0 ? G1 : G2, back = pairD > 0 ? G2 : G1; P1.copy(lead.craft.position).addScaledVector(Fv, -2.2); P2.copy(back.craft.position).addScaledVector(Fv, 2.3);
      tow.position.copy(P1).add(P2).multiplyScalar(0.5); const len = P1.distanceTo(P2) || 1; tow.scale.set(1, len, 1); tow.quaternion.setFromUnitVectors(WUP, P1.sub(P2).divideScalar(len)); tow.material.opacity = towK * 0.85; }
    U.uNear.value.copy(craft.position);
    const surge=clamp(uS/44+(boosting ? .36 : 0),0,1);
    U.uPressure.value=lerp(U.uPressure.value,surge,1-Math.exp(-pdt*5));
    if(pdt>0&&v>.5&&(st.rev||st.caught))U.uPressure.value=Math.min(1,U.uPressure.value+.28);
    // the wings beat with your legs or your strokes; each turn or stroke sends a pulse into the water
    for(const g of gliders()){ const row = g.lane === 'row', Lg = S[g.lane] || {}, cd = (row ? Lg.spm : Lg.rpm) || 0; g.ph += pdt * (cd / 60) * TAU * (row ? 1 : 0.5); const wa = Math.sin(g.ph) * clamp(cd / 30, 0, 1) * 0.22 + 0.04; g.wings[0].rotation.z = -wa; g.wings[1].rotation.z = wa; }
    const cad = l === 'bike' ? Lr.rpm || 0 : Lr.spm || 0;
    const pulse = (l === 'bike' ? st.rev : st.caught) && (two ? vB : v) > 0.5, pulse2 = two && stR && stR.caught && vR > 0.5;
    const zn = zoneAt(s);
    for(const cp of [pulse && craft.position, pulse2 && G2.craft.position]) if(cp && pdt){ cuttles.material.userData.u.uPulse.value += 1.6;
      if(look.lamp > 0.4 || (tod.glow > 0.3 && DEPTH(s) < 60)){ for(let i = 0; i < 36; i++){ const a = i / 36 * TAU, dx = Math.cos(a), dy = Math.sin(a); P1.copy(Rv).multiplyScalar(dx).addScaledVector(Uv, dy); plankton.add(cp.x + P1.x * 1.2, cp.y + 0.5 + P1.y * 1.2, cp.z + P1.z * 1.2, P1.x * 6 + Fv.x * uS * 0.5, P1.y * 6, P1.z * 6 + Fv.z * uS * 0.5, rr(0.9, 1.4), 0.12, 0.03, 0.9); } }
      else if(cp.y < -0.5){ for(let i = 0; i < 26; i++){ const a = i / 26 * TAU; P1.copy(Rv).multiplyScalar(Math.cos(a)).addScaledVector(Uv, Math.sin(a)); bubbles.add(cp.x + P1.x * 1.6, cp.y + 0.4 + P1.y * 1.2, cp.z + P1.z * 1.6, P1.x * 3, P1.y * 2 + 1, P1.z * 3, rr(1, 1.8), 0.12, 0.22, 0.75); } } }
    // bubbles from the two jets, more on boost
    for(const g of gliders()) if(pdt && g.craft.position.y < -0.4) for(let k = 0; k < (boosting ? 5 : 2); k++){ const sd = k % 2 ? 1 : -1; g.body.localToWorld(P1.set(sd * 2.4, -0.25, 1.9)); bubbles.add(P1.x, P1.y, P1.z, -Fv.x * 3 + rr(-0.5, 0.5), rr(0.6, 1.6), -Fv.z * 3 + rr(-0.5, 0.5), rr(1, 2), 0.08, 0.2, 0.7); }
    // the vents' smoke and the plankton glowing round you in the dark
    if(zn.id === 'smokers' && pdt) for(const g of chunks.values()) for(const sp of g.userData.smoke || []){ if(sp.distanceToSquared(craft.position) > 140 * 140) continue; if(Math.random() < 0.6) smoke.add(sp.x + rr(-0.5, 0.5), sp.y, sp.z + rr(-0.5, 0.5), rr(-0.4, 0.4), rr(2, 4), rr(-0.4, 0.4), rr(4, 7), rr(1, 2), rr(5, 9), 0.85); }
    if(tod.glow > 0.3 && zn.id === 'coral' && pdt && Math.random() < 0.7) for(let k = 0; k < 4; k++){ const p = at3(s + rr(-10, 40), rr(-20, 20), rr(-6, -3), Qa); eggs.add(p.x, p.y, p.z, rr(-0.2, 0.2), rr(0.4, 1), rr(-0.2, 0.2), rr(4, 7), 0.06, 0.06, 0.9); }   // at night the coral spawns: pink eggs rising like snow falling upward
    // the water's look: blend the zones, the light of the lap's time of day, and the air when the camera is above the surface
    { for(const k of ['sun', 'hemi', 'caus', 'shaft', 'lamp', 'glow', 'snow', 'near', 'far']) look[k] = 0; Ctop.setRGB(0, 0, 0); Chor.setRGB(0, 0, 0); Cbot.setRGB(0, 0, 0);
      for(const [zz, w] of zoneW(s)){ const p = LOOK[zz.look]; for(const k in look) look[k] += p[k] * w; TMP.setHex(p.top); Ctop.r += TMP.r * w; Ctop.g += TMP.g * w; Ctop.b += TMP.b * w; TMP.setHex(p.hor); Chor.r += TMP.r * w; Chor.g += TMP.g * w; Chor.b += TMP.b * w; TMP.setHex(p.bot); Cbot.r += TMP.r * w; Cbot.g += TMP.g * w; Cbot.b += TMP.b * w; }
      const shallow = 1 - smooth(60, 260, DEPTH(s)); TMP.setHex(tod.tint); const tk = lerp(1, tod.sun, shallow);
      for(const c of [Ctop, Chor, Cbot]){ c.lerp(c.clone().multiply(TMP), shallow); c.multiplyScalar(lerp(1, lerp(0.35, 1, tod.sun), shallow)); }
      look.sun *= tk; look.shaft *= tk; look.caus *= tk; look.lamp = Math.max(look.lamp, tod.lamp * shallow); look.glow = Math.max(look.glow, tod.glow * shallow);
      // the weather reaches down as far as the light does; a new lap's weather eases in
      for(const k of ['chop', 'rain', 'cloud', 'shaft', 'caus', 'dim']) wxNow[k] = camInit ? lerp(wxNow[k], wx[k], Math.min(1, dt * 0.4)) : wx[k];
      look.sun *= lerp(1, wxNow.dim, shallow); look.shaft *= lerp(1, wxNow.shaft, shallow); look.caus *= lerp(1, wxNow.caus, shallow); look.far *= 1 - wxNow.rain * 0.2 * shallow;
      for(const c of [Ctop, Chor, Cbot]){ const g = (c.r + c.g + c.b) / 3; c.lerp(TMP.setRGB(g, g, g), wxNow.rain * 0.35 * shallow); }
      U.uChop.value = wxNow.chop; U.uRain.value = wxNow.rain; U.uCloud.value = wxNow.cloud;
      if(chase && chase.kind === 'slide'){ Chor.lerp(TMP.setHex(0x3a4048), 0.5); look.far *= 0.75; }
      airK = lerp(airK, cam.position.y > 0.05 ? 1 : 0, cam.position.y > 0.05 ? 1 : 1);
      U.uAir.value = airK; U.uTop.value.copy(Ctop); U.uHor.value.copy(Chor); U.uBot.value.copy(Cbot); U.uShaft.value = look.shaft; U.uSnell.value = smooth(70, 4, DEPTH(s) + Math.max(0, -cam.position.y - craft.position.y * 0)) * (1 - airK);
      U.uDay.value = tod.sun; U.uSkyTop.value.setHex(tod.sky[0]); U.uSkyHor.value.setHex(tod.sky[1]); U.uSunC.value.setHex(tod.sunC); U.uSunDir.value.set(...tod.sunDir).normalize();
      if(airK > 0.5){ fog.color.setHex(tod.sky[1]).lerp(TMP.setHex(0xffffff), 0.15).lerp(TMP.setRGB(0.5, 0.53, 0.58).multiplyScalar(lerp(0.2, 1, tod.sun)), wxNow.rain * 0.6); fog.near = 250; fog.far = lerp(3000, 900, wxNow.rain); sun.intensity = (2.6 * tod.sun + 0.3) * (1 - wxNow.rain * 0.55); hemi.intensity = 1.2; hemi.color.setHex(tod.sky[0]).lerp(TMP.setHex(0xffffff), 0.5); hemi.groundColor.setHex(0x2a6a80); U.uCaus.value = 0; }
      else { fog.color.copy(Chor); fog.near = look.near; fog.far = look.far; sun.intensity = look.sun; hemi.intensity = look.hemi; hemi.color.copy(Ctop); hemi.groundColor.copy(Cbot); U.uCaus.value = look.caus * (1 - smooth(25, 45, DEPTH(s))); }
      sun.color.setHex(tod.sunC); sun.position.set(craft.position.x + tod.sunDir[0] * 200, craft.position.y + tod.sunDir[1] * 300, craft.position.z + tod.sunDir[2] * 200); sun.target.position.copy(craft.position);
      beam.intensity = look.lamp * 120 * (airK > 0.5 ? 0 : 1); fill.intensity = look.lamp * 6 * (airK > 0.5 ? 0 : 1); mats.lamp.color.setScalar(0.6 + look.lamp * 0.4);
      R.toneMappingExposure = airK > 0.5 ? 1.0 : 1.05 + look.lamp * 0.15;
      snow.u.uA.value = look.snow * 0.55 * (1 - airK); snow.u.uCam.value.copy(cam.position);
      lanterns.u.uA.value = (zn.id === 'lantern' || zn.id === 'ascent1' ? 1 : 0) * (1 - airK); lanterns.u.uCam.value.copy(cam.position); deepStars.u.uA.value = look.glow * 0.8 * (1 - airK); deepStars.u.uCam.value.copy(cam.position);
      ballMats.forEach(u => { u.uLight.value = clamp(look.sun / 2, 0.2, 1); });
      surface.position.set(cam.position.x, 0, cam.position.z); surface.visible = DEPTH(s) < 70 || airK > 0.5; island.visible = airK > 0.5 || DEPTH(s) < 12; }
    // the surface: crossing it, going up and coming down
    const above = craft.position.y > 0; if(above !== (lastSurf > 0) && breach(s)){ if(above) sfx.play('fa-surface'); } lastSurf = craft.position.y;
    pools.forEach(p => p.step(pdt));
    const crew=crewStep(s,t);
    guide.visit(s,cine,lapNo);
    const habitat = habitatStep(s,t,pdt,lapNo) || starShot(s);
    camStep(dt, s, fp, cine, lat, roll, fpG,crew,habitat);
    dome.position.copy(cam.position);
    try{ farStep(pdt, s, zn); schoolStep(s); glowStep(dt, s, pdt); currentStep(dt, pdt, s, zn); }catch(e){ if(!frame.err){ frame.err = 1; log('Ambient life error: ' + e.message); } }
    rainLines.visible = airK > 0.5 && wxNow.rain > 0.05;
    if(rainLines.visible){ const c = cam.position; rainD.forEach((d, i) => { d.y -= d.v * dt; if(d.y < 0){ d.y = rr(18, 30); d.x = rr(-30, 30); d.z = rr(-30, 30); } const x = c.x + d.x, z = c.z + d.z, k = i * 6;
      rainPos[k] = x; rainPos[k + 1] = d.y; rainPos[k + 2] = z; rainPos[k + 3] = x + 0.08; rainPos[k + 4] = d.y + 0.9; rainPos[k + 5] = z + 0.05; }); rainGeo.attributes.position.needsUpdate = true; rainLines.material.opacity = 0.4 * wxNow.rain; }
    try{ soundBed(dt, s, zn); }catch(e){}
    // speed lines: faint in the crossings, a storm in the ascent
    const ascentK = smooth(12560, 12700, s) * (1 - smooth(13250, 13330, s)), kS = clamp((uS - 30) / 25, 0, 1) * 0.35 + ascentK * 0.9 + (boosting ? 0.25 : 0); stkMat.opacity = Math.min(0.75, kS) * (1 - airK); streaks.visible = kS > 0.03 && airK < 0.5;
    if(streaks.visible){ const len = 1 + uS * 0.06 + ascentK * 8; cam.getWorldDirection(P2); P1.crossVectors(P2, WUP).normalize(); const up2 = V().crossVectors(P1, P2).normalize();
      stk.forEach((p, i) => { p.s -= uS * dt * (1 + ascentK * 2); if(p.s < -10){ p.s += 120; p.a = rr(0, TAU); p.r = rr(2.5, 10); }
        D.position.copy(cam.position).addScaledVector(P2, p.s).addScaledVector(P1, Math.cos(p.a) * p.r).addScaledVector(up2, Math.sin(p.a) * p.r * 0.7); D.rotation.set(0, 0, 0); D.lookAt(D.position.x + P2.x, D.position.y + P2.y, D.position.z + P2.z); D.scale.set(1, 1, len); D.updateMatrix(); streaks.setMatrixAt(i, D.matrix); }); streaks.instanceMatrix.needsUpdate = true; }
    sfx.heartbeat(heart, performance.now()); sfx.wind(airK > 0.5 ? 6 : Math.min(5, uS / 12));
    (kit.tags || []).forEach(tg => { if(tg) tg.visible = !S.noTags && !fp && !cine; });
    const filmingIsland=islandCamera(fp,cine);
    if(H.lesson){
      H.lesson.hidden=!courtShot;
      if(courtShot&&H.lesson.textContent!==courtShot)H.lesson.textContent=courtShot;
    }
    paintHud(pdt, s, cad, filmingIsland?'islandTurtle':courtShot?'cuttle':cine && (sharkPhase>=0 && sharkPhase<1 ? 'whaleShark' : habitat?.focus));
    // draw
    const w = R.domElement.clientWidth, h = R.domElement.clientHeight;
    if(R.domElement.width !== Math.round(w * R.getPixelRatio()) || R.domElement.height !== Math.round(h * R.getPixelRatio())) R.setSize(w, h, false);
    cam.aspect = w / h; cam.updateProjectionMatrix();
    const scale = R.domElement.height / (2 * Math.tan(cam.fov * Math.PI / 360)); pools.forEach(p => { p.mat.uniforms.uScale.value = scale; }); [snow, lanterns, deepStars].forEach(d => { d.u.uScale.value = scale; });
    const feeding=smooth(-.48,.08,sharkPhase)*(1-smooth(.91,1.38,sharkPhase));
    bloomStep(pdt,craft.position,two?G2.craft.position:null,pulse,pulse2,
      Math.min(1,Math.max(look.glow,look.lamp*.93,tod.glow*.82)),feeding,scale,airK);
    map.draw(s, t);
    R.setScissorTest(false); R.setViewport(0, 0, w, h); R.setClearColor(0x000000); R.clear();
    kit.weather?.(scene,cam,laps.st,dt,craft.position,uS,{at:at3,sun,floor:floorAt,boost:boosting,low:kit.quality===0,length:L,edge:S.circ?.sec?.left});
    R.render(scene, cam);
    guide.draw(hud,cine,exam||examWant||(sharkPhase>=0&&sharkPhase<1&&cardKey==='whaleShark'),cardT,w,h);
    R.setScissorTest(true);
    try{ kit.CHAT.tick(dt); kit.CHAT.mark({kind: fp ? 'fp' : 'chase', lane: fpR ? 'row' : l}, cam, 0, 0, w, h, h); kit.CHAT.place(); }catch(e){}
  }

  // a test link can start part-way round: s= and lap= in the address; meet= jumps to a set piece
  stream(0, true);
  log('Built: lap ' + L + ' m, island ' + Math.round(R_ISL) + ' m, reef ' + Math.round(R_REEF) + ' m, start ' + Math.round(R0) + ' m from the middle');
  return {enter, leave, frame, scene, track, laps, api: {cam, craft, life, chunks, U, AT, ZONES, look, get speed(){ return uS; }, get boost(){ return boost; }, set boost(v){ boost = v; }, get lane(){ return lane; }, get tod(){ return tod.name; }, book: l => [...bookOf(l || lane || 'row').set], spotted, gliders: [G1, G2], get two(){ return two; }, get pairD(){ return pairD; }, set pairD(x){ pairD = x; }, get exam(){ return exam; }, cardQ, planLap, zoneAt, HEIGHT, DEPTH, actors, get chase(){ return chase; }}};
}
