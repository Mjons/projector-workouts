import {makeSpeedTrails} from './hyperdrive-trails.js';
/* Hyperdrive's LOOK: colours, light, sky, fog, materials and the extra polish (glow, speed blur, grading).
   hyperdrive.js (track, gameplay, set pieces) only READS the presets below and CALLS the three hooks at the bottom
   (dress once, tick every frame, render to take over the drawing), so anything here can change without touching the gameplay.
   Every hook runs inside try/catch: a mistake here logs "Hyperdrive look: ..." in the screen's connection log instead of stopping the ride.
   Colours are hex numbers. See cardio/HYPERDRIVE-ASTRA.md for what each section looks like and what's wanted.

   Phone budget: everything optional is off below kit.quality 2. At quality 2 the picture is drawn once into a float buffer,
   the bright parts are blurred at a quarter size and smaller (the glow), and one full-screen pass puts it together. */

// One preset per part of the lap; the game blends between them over ~300 m.
// top/hor: sky gradient (zenith, horizon). fog: fog colour, near/far in metres. sun: key light colour and intensity (sunI).
// ground: hemisphere light's ground colour; hemiI its intensity. exposure: renderer tone-mapping exposure.
export const SKY = {
  canyon:  {top: 0x1f5fb0, hor: 0xffd9a8, fog: 0xf0a878, near: 110, far: 1700, sun: 0xffe6c0, sunI: 2.5, ground: 0x7a4428, hemiI: 1.0, exposure: 1.05},
  drop:    {top: 0x487ac9, hor: 0xffdf9c, fog: 0xefbd90, near: 200, far: 3400, sun: 0xffda94, sunI: 2.4, ground: 0x3c4a2a, hemiI: 1.1, exposure: 1.08},
  jungle:  {top: 0x1c78b4, hor: 0xfff0c4, fog: 0xc2e4e2, near: 130, far: 1300, sun: 0xfff2d0, sunI: 2.3, ground: 0x2e5a2c, hemiI: 1.05, exposure: 1.05},
  hollow:  {top: 0x090727, hor: 0x212659, fog: 0x102343, near: 40,  far: 520,  sun: 0x7fe8ff, sunI: 0.6,  ground: 0x37174a, hemiI: 1.2,  exposure: 1.2},
  scrap:   {top: 0x24165a, hor: 0xff8f5e, fog: 0xb86a78, near: 90,  far: 1500, sun: 0xffb488, sunI: 2.1, ground: 0x4a2e3c, hemiI: 1.0, exposure: 1.08},
  storm:   {top: 0x502237, hor: 0xffb65a, fog: 0xe48238, near: 60,  far: 1000, sun: 0xffb46a, sunI: 1.5, ground: 0x5a3a20, hemiI: 1.0, exposure: 1.05},
  dusk:    {top: 0x15133f, hor: 0xf86a8c, fog: 0x7a4a78, near: 80,  far: 1300, sun: 0xff9a70, sunI: 1.4, ground: 0x2a1f2a, hemiI: 0.7, exposure: 1.1},
  hyper:   {top: 0x05030f, hor: 0x2a0a4a, fog: 0x170944, near: 200, far: 4000, sun: 0xb8a0ff, sunI: 1.0, ground: 0x100020, hemiI: 0.8, exposure: 1.1}
};

// Ground colours by terrain type (vertex colours on the streamed ground strips).
export const GROUND = {
  canyon: {band1: 0xb9502c, band2: 0xf0a060, dark: 0x7a3030, floor: 0xf2bd7c},
  jungle: {mud: 0x3a3a40, bank: 0x705a38, moss: 0x2a8a4a},
  scrap:  {sand: 0xb87a5c, scar: 0x543850, floor: 0x86605c},
  dune:   {sand: 0xec9a42, ripple: 0xa44725, floor: 0xc8955a}
};

// The ship's graffiti paint, one palette per machine: [base, then the colours sprayed over it].
export const SHIP = {
  bike: ['#170e39', '#ff2465', '#ffb02e', '#673bff', '#ff6a2a', '#ffefac'],
  row:  ['#061a40', '#21ffe2', '#ff4fae', '#3b7bff', '#baff4a', '#ffffff']
};

// Effects: booster flame colours (cool = cruising, hot = boosting), speed streaks, edge lights per terrain.
export const FX = {
  flameCool: 0xff7630, flameHot: 0x60edff, streak: 0xcfeaff, streakOpacity: 0.2,
  edge: {canyon: 0x72edff, jungle: 0xffb857, scrap: 0x49f5ff, dune: 0x88edff}
};

// Where the sun sits in each section's sky (x east, y up, z south), the colour of its disc and glow, how big and how strong.
// Each world has its own sun, low and ahead of you for most of that stretch; it dims between worlds and comes back in its new place.
// rim: how strongly it lights the edges of rocks, trees and wrecks that stand between you and it. night: stars and dusk-coloured clouds.
export const SUN = {
  canyon:  {dir: [0.62, 0.40, 0.67],   col: 0xffe9bf, size: 1.0, amt: 1.0, rim: 0.55, night: 0},
  drop:    {dir: [0.45, 0.24, 0.86],   col: 0xffc878, size: 1.5, amt: 1.0, rim: 0.8,  night: 0},
  river:   {dir: [0.10, 0.30, 0.95],   col: 0xfff0c0, size: 1.1, amt: 1.0, rim: 0.7,  night: 0},
  hollow:  {dir: [0, 1, 0],            col: 0x7fe8ff, size: 1.0, amt: 0.0, rim: 0.0,  night: 1},
  scrap:   {dir: [-0.75, 0.085, -0.66], col: 0xff6a30, size: 2.3, amt: 1.0, rim: 1.1, night: 0.6},
  dunes:   {dir: [-0.25, 0.16, -0.95], col: 0xff8a40, size: 2.0, amt: 0.7, rim: 0.7,  night: 0.15},
  shelter: {dir: [0.90, 0.07, -0.42],  col: 0xff5a40, size: 2.3, amt: 0.9, rim: 1.1, night: 0.8},
  hyper:   {dir: [0, 1, 0],            col: 0xb8a0ff, size: 1.0, amt: 0.0, rim: 0.3,  night: 1}
};

// The polish pass (quality 2 only). glow: how much of the blurred bright parts is added back; threshold: how bright a thing must be to glow.
// blur: how far the edges of the picture smear outward at full speed, and under boost. vignette: how much the corners darken.
export const POST = {glow: 0.85, threshold: 1.0, knee: 0.5, blur: 0.025, blurBoost: 0.055, vignette: 0.3, saturation: 1.1};

// How much brighter than "white" the lights are drawn when the glow is on, so they bloom.
const HOT = {edge: 3.2, lamp: 5, beacon: 6, shroom: 1.9, throat: 3.5};

// Keep the state with each course instance (one per scene).
const scenes = new WeakMap();
const noise = `
  float hdHash(vec2 p){
    vec3 a = fract(p.xyx * vec3(.1031, .1030, .0973));
    a += dot(a, a.yzx + 33.33);
    return fract((a.x + a.y) * a.z);
  }
  float hdNoise(vec2 p){
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3. - 2. * f);
    return mix(mix(hdHash(i), hdHash(i + vec2(1, 0)), f.x),
               mix(hdHash(i + vec2(0, 1)), hdHash(i + 1.), f.x), f.y);
  }
`;
const shared = `
  uniform float hdTime, hdNight, hdDetail, hdWarp, hdBoost, hdShade, hdWet, hdDune, hdStorm, hdWaterY, hdRim, hdSunAmt, hdSunSize;
  uniform vec3 hdSunDir, hdSunCol, hdFog, uHor, uTop;
  uniform vec4 hdPod;
  uniform vec3 hdForward;
  // Distance astern and sideways in the active ship's heading.
  vec2 hdTrack(vec3 point){
    vec2 v=point.xz-hdPod.xz;
    return vec2(-dot(v,hdForward.xz),abs(dot(v,vec2(-hdForward.z,hdForward.x))));
  }
`;

/* The sky: the course's two-colour gradient, plus haze at the horizon in the fog's colour (so far-off things melt into it),
   a sun with a hot disc and a wide glow, clouds lit from the sun's side, and stars when it is dark. */
function atmosphere(sky, uniforms){
  const m = sky?.material;
  if(!m?.uniforms?.uHor || !m.uniforms.uTop) return;
  Object.assign(m.uniforms, uniforms);
  m.vertexShader = `varying vec3 dir;
    void main(){
      dir = position;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
    }`;
  m.fragmentShader = noise + shared + `
    varying vec3 dir;
    void main(){
      vec3 d = normalize(dir);
      float up = max(d.y, 0.);
      vec3 c = mix(uHor, uTop, smoothstep(.0, .74, sqrt(up)));
      float ang = acos(clamp(dot(d, hdSunDir), -1., 1.));
      float cover = 0.;
      if(hdDetail > .5 && d.y > .012){
        vec2 p = d.xz * 2.5 / (.16 + d.y) + vec2(hdTime * .012, hdTime * .004);
        float n = .56 * hdNoise(p) + .29 * hdNoise(p * 2.13 + 7.) + .15 * hdNoise(p * 5.8);
        cover = smoothstep(.5, .66, n) * smoothstep(.012, .15, d.y) * (1. - hdWarp);   // no clouds out in space
        float thick = smoothstep(.56, .82, n);
        // by day: white tops warmed by the sun, sky-coloured underneath; at dusk: violet bodies, burning pink toward the sun
        vec3 day = mix(mix(vec3(1.), hdSunCol, .45) * (1.02 + .9 * exp(-ang * 3.)), mix(uTop, uHor, .5) * .85, thick * .7);
        vec3 eve = mix(mix(uTop, vec3(.42, .16, .5), .6) * 1.1, mix(hdSunCol, vec3(1., .45, .55), .5) * 1.25, exp(-ang * 1.7) * (1. - thick * .55));
        c = mix(c, mix(day, eve, hdNight), cover * .88);
      }
      if(hdNight > .03 && d.y > .02){
        vec2 sp = d.xz / (.35 + d.y) * 46.;
        vec2 cell = floor(sp), f = fract(sp) - .5;
        float rnd = hdHash(cell);
        vec2 off = (vec2(hdHash(cell + 3.1), hdHash(cell + 9.7)) - .5) * .6;
        float star = step(.84, rnd) * smoothstep(.1, .0, length(f - off));
        c += vec3(.75, .9, 1.) * star * hdNight * (1. - cover) * (.55 + .45 * sin(hdTime * 3. + rnd * 40.)) * smoothstep(.02, .3, d.y) * 1.8;
      }
      // the haze: below the horizon the sky is the fog itself
      c = mix(c, hdFog, (d.y < 0. ? 1. : exp(-d.y * 15.)) * .92);
      // the sun last, so it burns through the haze: a hot disc (bright enough to glow) inside a wide soft halo
      float rad = .034 * hdSunSize;
      float disc = 1. - smoothstep(rad * .9, rad, ang);
      float halo = exp(-ang * 10. / hdSunSize) * .6 + exp(-ang * 2.4) * .2;
      c += hdSunCol * hdSunAmt * smoothstep(-.06, .02, d.y) * (halo * (1. - cover * .5) + disc * 6. * (1. - cover * .85));
      gl_FragColor = vec4(c, 1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`;
  m.needsUpdate = true;
}

/* Add a little shader to one of the course's own materials, after its lighting and before its fog.
   The course's vertex colours, textures, lights and fog all stay. In the snippet: hdPos is the point in the object's own space,
   hdWorld in the world's, hdUV its texture coordinate; outgoingLight is the lit colour to change. */
function surface(mat, name, uniforms, body){
  if(!mat || mat.isShaderMaterial || !mat.isMaterial || mat.userData.hdLook) return;
  mat.userData.hdLook = name;
  const before = mat.onBeforeCompile, key = mat.customProgramCacheKey();
  mat.customProgramCacheKey = () => key + '-hyperdrive-' + name;
  mat.onBeforeCompile = function(shader, renderer){
    before.call(this, shader, renderer);
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = 'varying vec3 hdPos; varying vec3 hdWorld; varying vec2 hdUV;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>', `#include <begin_vertex>
      hdPos = position; hdUV = uv;
      vec4 hdW = vec4(transformed, 1.);
      #ifdef USE_INSTANCING
        hdW = instanceMatrix * hdW;
      #endif
      hdWorld = (modelMatrix * hdW).xyz;`);
    shader.fragmentShader = noise + shared.replace('uHor, uTop', 'hdHor, hdTop') + `
      varying vec3 hdPos; varying vec3 hdWorld; varying vec2 hdUV;
    ` + shader.fragmentShader.replace('#include <opaque_fragment>', body + '\n#include <opaque_fragment>');
  };
  mat.needsUpdate = true;
}

// For lit things that stand in the open: light from the sky on their tops, shade underneath,
// and a bright edge in the sun's colour when the sun is behind them (K: how strong, TINT: the edge's colour).
const sculpt = (K, tint = 'hdSunCol', fill = '0.') => `
  vec3 hdV = normalize(vViewPosition);
  float hdNdv = clamp(dot(normal, hdV), 0., 1.);
  vec3 hdSv = normalize((viewMatrix * vec4(hdSunDir, 0.)).xyz);
  float hdBack = smoothstep(-.35, .75, dot(hdSv, -hdV));
  vec3 hdWn = inverseTransformDirection(normal, viewMatrix);
  outgoingLight *= .74 + .3 * smoothstep(-.7, .6, hdWn.y);
  outgoingLight += ${tint} * pow(1. - hdNdv, 2.6) * hdBack * hdRim * ${K};
  outgoingLight += diffuseColor.rgb * mix(hdTop, hdHor, .65) * ${fill};
`;

const details = {
  /* The ground. On steep rock: layers of stone, each its own tone with a dark seam between, wandering a little.
     In the slot canyon (hdShade) the sun only reaches the upper walls: they blaze, the floor and the foot of the walls sit in cool shadow.
     On the flat: soft blotches a few metres across (fine grain would only flicker at this speed). */
  ground: `
    vec3 hdWn = inverseTransformDirection(normal, viewMatrix);
    float hdSteep = smoothstep(.22, .75, 1. - abs(hdWn.y));
    float hdYb = hdWorld.y * .31 + hdNoise(hdWorld.xz * .019) * 5.5 + hdNoise(hdWorld.xz * .09) * .8;
    float hdFb = fract(hdYb);
    float hdTone = hdHash(vec2(floor(hdYb), 7.3));
    float hdSeam = smoothstep(.40, .5, abs(hdFb - .5));
    outgoingLight *= mix(1., (.74 + .46 * hdTone) * (1. - .3 * hdSeam), hdSteep);
    float hdHgt = hdWorld.y - cameraPosition.y;
    // sunlight that finds its way down between the rocks above: patches laid along the sun's own direction, so the floor and the walls agree
    vec3 hdA = normalize(cross(hdSunDir, vec3(0., 1., 0.))), hdB = cross(hdSunDir, hdA);
    vec2 hdG = vec2(dot(hdWorld, hdA), dot(hdWorld, hdB));
    float hdGobo = smoothstep(.54, .68, hdNoise(hdG * .021) * .7 + hdNoise(hdG * .058 + 5.) * .3) * smoothstep(-.05, .3, dot(hdWn, hdSunDir)) * hdSunAmt;
    float hdLit = max(smoothstep(2., 30., hdHgt + 9. * hdNoise(hdWorld.xz * .028)), hdGobo * .9);
    // at the Drop the canyon's light stays up on the cliff; the valley far below has its own
    float hdSh = hdShade * mix(1., smoothstep(110., 150., hdWorld.y - hdWaterY), smoothstep(0., .2, hdWet));
    outgoingLight *= mix(vec3(1.), mix(vec3(.56, .5, .74), vec3(1.3, 1.14, .96), hdLit), hdSh);
    outgoingLight = mix(outgoingLight, dot(outgoingLight, vec3(.4, .4, .2)) * vec3(.74, .7, 1.2), .42 * (1. - hdLit) * hdSh);   // the shade leans violet under the blue sky
    outgoingLight += vec3(.6, .24, .07) * hdSh * hdSteep * (1. - hdLit) * smoothstep(-5., 14., hdHgt) * (.2 + .25 * hdTone);   // light thrown back by the sunlit wall opposite
    if(hdWet > .01){
      // the jungle: green climbs the banks from just above the waterline, the mud at the water's edge stays dark and wet,
      // and the canopy throws patches of shade across everything
      float hdAbove = hdWorld.y - hdWaterY;
      float hdGrow = smoothstep(.2, 1.6, hdAbove + (hdNoise(hdWorld.xz * .21) - .5) * .9) * hdWet * (1. - .85 * hdSteep) * smoothstep(150., 110., hdAbove);
      vec3 hdLeaf = mix(vec3(.06, .24, .06), vec3(.4, .55, .1), hdNoise(hdWorld.xz * .33));
      outgoingLight = mix(outgoingLight, hdLeaf * (dot(outgoingLight, vec3(.33)) * 2.4 + .22), hdGrow * .85);
      outgoingLight *= 1. - .45 * hdWet * (1. - smoothstep(-.1, .5, hdAbove));
      outgoingLight *= 1. - .4 * hdWet * smoothstep(.46, .62, hdNoise(hdWorld.xz * .05 + 3.)) * smoothstep(.3, .55, hdNoise(hdWorld.xz * .006));
      // seen from high up (the Drop): the shadows of clouds drift over the valley, and mist lies in its low ground
      float hdCamUp = smoothstep(8., 70., cameraPosition.y - hdWaterY) * hdWet;
      if(hdCamUp > .01){
        outgoingLight *= 1. - .32 * hdCamUp * smoothstep(.48, .68, hdNoise(hdWorld.xz * .0042 + hdTime * .012));
        float hdMist = exp(-max(hdAbove, 0.) * .05) * (1. - exp(-length(hdWorld - cameraPosition) * .0017));
        outgoingLight = mix(outgoingLight, mix(hdFog, hdHor, .5) * 1.05, hdMist * hdCamUp * .6);
      }
    }
    if(hdStorm > .01){
      // the dune storm: ribbons of sand blowing low across the ground
      vec2 hdWd = vec2(hdWorld.x * .8 + hdWorld.z * .6, hdWorld.z * .8 - hdWorld.x * .6);
      float hdBlow = hdNoise(vec2(hdWd.x * .035 - hdTime * 2.2, hdWd.y * .5)) * hdNoise(vec2(hdWd.x * .012 - hdTime * .9, hdWd.y * .11 + 4.));
      outgoingLight += hdFog * hdStorm * (1. - hdSteep) * smoothstep(.2, .5, hdBlow) * .5;
    }
    outgoingLight *= 1. + .1 * hdDune * (1. - hdSteep) * sin((hdWorld.x * .8 + hdWorld.z * .6) * .24 + hdNoise(hdWorld.xz * .03) * 7.);
    // The two engine jets scour the dry surface. Cut out the airborne drop.
    vec2 jet=hdTrack(hdWorld);
    float thrust=hdPod.w*(1.-hdWet)*(1.-hdSteep)*(1.-smoothstep(2.,6.,abs(hdWorld.y-hdPod.y)));
    if(jet.x>0. && jet.x<23. && thrust>.01){
      float groove=abs(jet.y-2.05-.042*jet.x);
      float wash=thrust*(1.-smoothstep(3.,23.,jet.x))*smoothstep(0.,2.,jet.x);
      outgoingLight*=1.-.48*wash*(1.-smoothstep(.16,.54,groove));
      outgoingLight+=mix(vec3(.8,.32,.08),vec3(.1,.78,1.),hdBoost)*wash*
        (1.-smoothstep(.05,.22,abs(groove-.62)))*(.3+.6*hdBoost);
    }
    if(hdDune > .01){
      // the low sun glances off the sand: a road of light toward it
      vec3 hdV = normalize(vViewPosition);
      vec3 hdSv = normalize((viewMatrix * vec4(hdSunDir, 0.)).xyz);
      vec3 hdN2 = normalize(mix(normal, normalize((viewMatrix * vec4(0., 1., 0., 0.)).xyz), .6));
      outgoingLight += hdSunCol * hdSunAmt * hdDune * (1. - hdSteep) * pow(max(dot(hdN2, normalize(hdSv + hdV)), 0.), 22.) * .55;
    }
    if(hdDetail > .5){
      float hdBlot = hdNoise(hdWorld.xz * .09) * .6 + hdNoise(hdWorld.xz * .23) * .4;
      outgoingLight *= mix(.84 + .32 * hdBlot, .93 + .14 * hdNoise(vec2(hdWorld.x + hdWorld.z, hdWorld.y * 3.) * .7), hdSteep);
    }
  `,
  /* The river: deep in the middle and turquoise by the banks, the sky lying on it where you look along it,
     a path of glitter toward the sun, flecks of foam riding the ripples and a line of it along each bank. */
  water: `
    vec3 hdV = normalize(vViewPosition);
    float hdNdv = clamp(dot(normal, hdV), 0., 1.);
    float hdAcross = abs(hdUV.x - .5) * 2.;
    vec2 hdP = hdWorld.xz;
    float hdR1 = hdNoise(hdP * .9 + vec2(hdTime * 1.3, hdTime * .7));
    float hdR2 = hdNoise(hdP * 2.3 - vec2(hdTime * 1.9, hdTime * 1.1));
    outgoingLight = outgoingLight * mix(vec3(.55, .85, .95), vec3(1.0, 1.35, 1.15), smoothstep(.2, .7, hdAcross)) + vec3(.0, .07, .085);
    outgoingLight = mix(outgoingLight, mix(hdHor, hdTop, .55), pow(1. - hdNdv, 5.) * .5);
    vec3 hdSv = normalize((viewMatrix * vec4(hdSunDir, 0.)).xyz);
    float hdR3 = hdNoise(hdP * 5.1 + vec2(hdTime * 2.3, -hdTime * 1.7));
    vec3 hdNn = normalize(normal + (viewMatrix * vec4(hdR1 + hdR3 * .6 - .8, 0., hdR2 + hdR3 * .6 - .8, 0.)).xyz * .34);
    float hdSpec = pow(max(dot(hdNn, normalize(hdSv + hdV)), 0.), 260.);
    // break the path into small glints that twinkle, and calm it right under the camera where a glint is a big patch
    hdSpec *= smoothstep(.42, .7, hdNoise(hdP * 13. + vec2(-hdTime * 3.1, hdTime * 2.7)));
    hdSpec *= .3 + .7 * smoothstep(8., 30., length(vViewPosition));
    outgoingLight += hdSunCol * hdSunAmt * min(hdSpec * 5., 1.8);
    vec2 wake=hdTrack(hdWorld);
    if(wake.x> -2. && wake.x<38. && abs(hdWorld.y-hdPod.y)<5.){
      float side=wake.y-2.15-(.23+.12*hdBoost)*wake.x+(hdR3-.5)*.88;
      float rim=1.-smoothstep(.05,.72,abs(side));
      float spray=smoothstep(.36,.69,hdR1)*(1.-smoothstep(.1,2.,abs(side+1.)));
      float k=smoothstep(-2.,1.,wake.x)*(1.-smoothstep(5.,38.,wake.x))*hdPod.w;
      outgoingLight+=vec3(.65,1.24,1.42)*k*(rim+.6*spray)*(.6+hdR2);
    }
    if(hdDetail > .5){
      vec2 hdF = vec2(hdUV.x * 44., hdUV.y * 40.);          // metres across the river, metres down it
      float hdLong = hdNoise(vec2(hdF.x * 1.3, hdF.y * .045 - hdTime * .5));
      float hdFine = hdNoise(vec2(hdF.x * 4.2, hdF.y * .15 + hdTime * .8));
      float hdBank = smoothstep(.6, .67, hdAcross + (hdR1 - .5) * .1);
      outgoingLight *= .8 + .4 * hdLong;
      outgoingLight *= 1. - .36 * smoothstep(.46, .62, hdNoise(hdP * .05 + 3.)) * smoothstep(.3, .55, hdNoise(hdP * .006));
      outgoingLight += vec3(.6, .92, .86) * (smoothstep(.78, .95, hdFine * .55 + hdLong * .45) * .3 + hdBank * .28);
    }
  `,
  rock: sculpt('.5'),
  stoneArch: sculpt('.6'),
  spire: sculpt('.8', 'hdSunCol', '.2'),
  barkOut: sculpt('.4'),
  trunk: sculpt('.35'),
  // leaves let the light through: a yellow-green edge when the sun is behind the tree
  crown: sculpt('.8', '(hdSunCol * vec3(.75, 1., .3))'),
  tank: sculpt('.9', 'hdSunCol', '.3'),
  rib: sculpt('1.4', 'hdSunCol', '.25'),
  junk: sculpt('.7', 'hdSunCol', '.25'),
  beam: sculpt('.5'),
  // far mountains: no fog of their own; their feet are lost in the haze and their peaks stand as dim, cool shapes against the sky
  mountain: `
    float hdUp = clamp(hdPos.y, 0., 1.);
    float hdSide = clamp(dot(outgoingLight, vec3(.3, .5, .2)) * 3.2, .45, 1.25);
    vec3 hdPeak = mix(hdTop, hdHor, .18) * hdSide;
    outgoingLight = mix(hdFog, hdPeak, smoothstep(-.12, .75, hdUp) * .78);
  `,
  // the Shelter's arches: a band of light along the inside of every ring, with a pulse that runs down the tunnel
  arch: sculpt('.6') + `
    float hdStrip = smoothstep(.1, .035, abs(hdUV.y - .5));
    float hdPulse = .6 + .4 * sin(hdTime * 7. - (hdWorld.x + hdWorld.z) * .045);
    outgoingLight += mix(vec3(1., .42, .1), vec3(1., .2, .5), hdPulse * hdPulse) * hdStrip * (1.2 + 3.2 * hdPulse * hdDetail);
  `,
  // the six-minute build's set pieces (not in the short sample; from the first draft, untested against the real materials)
  gate: `
    float angle = atan(hdPos.y, hdPos.x);
    float teeth = pow(.5 + .5 * cos(angle * 48. - hdTime * 2.), 8.);
    float wave = pow(.5 + .5 * cos(angle * 5. + hdTime * 3.), 3.);
    outgoingLight += mix(vec3(.04, .5, 1.), vec3(.98, .03, .53), wave) * (.36 + teeth * 2.4);
  `,
  falls: `
    vec2 stream = vec2(hdUV.x * 64., hdPos.y * .053 + hdTime * 2.3);
    float foam = hdNoise(stream) * .67 + hdNoise(stream * 2.7) * .33;
    outgoingLight = mix(outgoingLight, vec3(.16, .65, .85), .31) + vec3(.95, .97, 1.) * smoothstep(.31, .79, foam);
  `,
  // inside the hollow log (its uv: 4 round the log, 1 per 30 m along it): wood in deep blue shadow with its grain running along the log,
  // moss that glows in long patches, and thin threads of light between them, all breathing slowly
  bark: `
    vec2 hdB = vec2(hdUV.x * 6.5, hdUV.y * 1.3);
    float hdPatch = smoothstep(.56, .78, hdNoise(hdB * .55) * .6 + hdNoise(hdB * 1.7 + 3.) * .4);
    float hdGrain = hdNoise(vec2(hdUV.x * 40., hdUV.y * 2.));
    float hdThread = smoothstep(.05, .0, abs(hdNoise(vec2(hdUV.x * 9., hdUV.y * .9 + 7.)) - .5));
    float hdBeat = .6 + .4 * sin(hdTime * 1.3 - hdUV.y * 3.);
    outgoingLight = outgoingLight * vec3(.5, .5, .85) * (.7 + .6 * hdGrain) + vec3(.012, .01, .035);
    outgoingLight += mix(vec3(.02, .5, .42), vec3(.3, .12, .7), hdNoise(hdB * .3 + 9.)) * hdPatch * (.14 + .26 * hdNoise(hdB * 9.)) * (.7 + .3 * hdBeat);
    outgoingLight += vec3(.1, .8, .7) * hdThread * hdBeat * .26 * (1. - hdPatch);
  `,
  // the mushroom caps (half spheres, flat-coloured by the course): deep colour that brightens to the crown, a glowing edge and lip
  // as if lit from inside, pale spots, and a slow pulse that travels along the log
  shroom: `
    vec3 hdN = normalize(cross(dFdx(hdWorld), dFdy(hdWorld)));
    float hdF = 1. - abs(dot(hdN, normalize(cameraPosition - hdWorld)));
    float hdCap = clamp(hdPos.y, 0., 1.);
    float hdPulse = .78 + .22 * sin(hdTime * 1.6 + hdWorld.x * .21 + hdWorld.z * .17);
    vec3 hdBase = outgoingLight;
    outgoingLight = hdBase * (.2 + .5 * hdCap) * hdPulse + hdBase * (hdF * hdF * 1.1 + smoothstep(.22, .02, hdCap) * .9);
    outgoingLight += vec3(1., 1., .9) * smoothstep(.55, .75, hdNoise(hdPos.xz * 4.5 + hdWorld.xz * .05)) * hdCap * .2 * hdPulse;
  `,
  // the Leviathan (each segment is a ball, z along its body): armoured rings that darken toward the seam behind them,
  // a pitted hide, heat showing between the rings in a pulse that runs down the body, and the low sun on its edge
  worm: sculpt('.9') + `
    float hdPl = fract(hdPos.z * 2.5 + .08 * sin(atan(hdPos.y, hdPos.x) * 9.));
    outgoingLight *= (.5 + .5 * smoothstep(0., .35, hdPl)) * (.8 + .35 * hdNoise(hdPos.xy * 6. + hdPos.z * 3.));
    outgoingLight += vec3(1., .3, .04) * (smoothstep(.12, 0., hdPl) + smoothstep(.88, 1., hdPl)) * (.5 + .5 * sin(hdTime * 3. - hdPos.z * 4.)) * .7;
  `,
  // the ringed planet beyond the gate: cloud bands, and a thin bright atmosphere at its edge
  planet: `
    float hdBandP = hdNoise(vec2(hdPos.y * .024 + hdNoise(hdPos.xz * .004 + hdTime * .01) * .8, 3.));
    outgoingLight *= mix(vec3(.55, .5, 1.), vec3(1.25, .8, .95), hdBandP);
    outgoingLight += vec3(.5, .35, 1.) * pow(1. - clamp(dot(normal, normalize(vViewPosition)), 0., 1.), 2.5) * .9;
  `,
  // its rings (a flat disc from 520 to 820 m): many thin bands, one dark gap, fading out at both edges
  ring: `
    float hdRr = (length(hdPos.xy) - 520.) / 300.;
    diffuseColor.a *= (.3 + .7 * hdNoise(vec2(hdRr * 15., 1.))) * smoothstep(0., .06, hdRr) * smoothstep(1., .9, hdRr) * (1. - .85 * smoothstep(.05, 0., abs(hdRr - .56)));
    outgoingLight *= mix(vec3(.8, .7, 1.), vec3(1., .9, .8), hdNoise(vec2(hdRr * 5., 7.)));
  `
};

/* ---------- the polish pass: glow, speed blur at the edges, vignette ---------- */
function makePost(T, R){
  const ok = R.capabilities.isWebGL2 && (R.extensions.has('EXT_color_buffer_half_float') || R.extensions.has('EXT_color_buffer_float'));
  if(!ok) return null;
  const size = new T.Vector2(), cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new T.Mesh(new T.PlaneGeometry(2, 2)), stage = new T.Scene();
  quad.frustumCulled = false; stage.add(quad);
  const vert = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';
  const pass = (frag, uniforms, extra) => new T.ShaderMaterial(Object.assign({vertexShader: vert, fragmentShader: frag, uniforms, depthTest: false, depthWrite: false, toneMapped: false}, extra));
  const tgt = (w, h, o) => new T.WebGLRenderTarget(Math.max(2, w), Math.max(2, h), Object.assign({type: T.HalfFloatType, depthBuffer: false, minFilter: T.LinearFilter, magFilter: T.LinearFilter, generateMipmaps: false}, o));
  // the bright parts only, a quarter of the size
  const bright = pass(`varying vec2 vUv; uniform sampler2D tSrc; uniform vec2 uTexel; uniform float uThresh, uKnee;
    void main(){
      vec3 s = texture2D(tSrc, vUv + uTexel * vec2(-1., -1.)).rgb + texture2D(tSrc, vUv + uTexel * vec2(1., -1.)).rgb
             + texture2D(tSrc, vUv + uTexel * vec2(-1., 1.)).rgb + texture2D(tSrc, vUv + uTexel * vec2(1., 1.)).rgb;
      s = min(max(s * .25, vec3(0.)), vec3(14.));
      float b = max(s.r, max(s.g, s.b));
      float soft = clamp(b - uThresh + uKnee, 0., 2. * uKnee);
      soft = soft * soft / (4. * uKnee + .0001);
      gl_FragColor = vec4(s * max(soft, b - uThresh) / max(b, .0001), 1.);
    }`, {tSrc: {value: null}, uTexel: {value: new T.Vector2()}, uThresh: {value: 1}, uKnee: {value: 0.5}});
  // half the size again, and back up (added onto the level above)
  const tap = `varying vec2 vUv; uniform sampler2D tSrc; uniform vec2 uTexel; uniform float uGain;
    void main(){
      vec3 s = texture2D(tSrc, vUv + uTexel * vec2(-1., -1.)).rgb + texture2D(tSrc, vUv + uTexel * vec2(1., -1.)).rgb
             + texture2D(tSrc, vUv + uTexel * vec2(-1., 1.)).rgb + texture2D(tSrc, vUv + uTexel * vec2(1., 1.)).rgb;
      gl_FragColor = vec4(s * .25 * uGain, 1.);
    }`;
  const down = pass(tap, {tSrc: {value: null}, uTexel: {value: new T.Vector2()}, uGain: {value: 1}});
  const up = pass(tap, {tSrc: {value: null}, uTexel: {value: new T.Vector2()}, uGain: {value: 1}}, {blending: T.AdditiveBlending, transparent: true});
  // put together: the picture, smeared outward at the edges by speed, plus the glow; then the corners darken
  const final = pass(`varying vec2 vUv; uniform sampler2D tScene, tGlow; uniform float uGlow, uBlur, uVig, uSat, uAspect;
    void main(){
      vec2 d = vUv - vec2(.5, .52);
      float r2 = dot(d * vec2(uAspect, 1.), d * vec2(uAspect, 1.));
      vec3 col = min(max(texture2D(tScene, vUv).rgb, vec3(0.)), vec3(60.));
      float k = uBlur * smoothstep(.03, .42, r2);
      if(k > .0008){
        float j = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) - .5;
        col += texture2D(tScene, vUv - d * k * (.2 + j * .2)).rgb + texture2D(tScene, vUv - d * k * (.4 + j * .2)).rgb + texture2D(tScene, vUv - d * k * (.6 + j * .2)).rgb
             + texture2D(tScene, vUv - d * k * (.8 + j * .2)).rgb + texture2D(tScene, vUv - d * k * (1. + j * .2)).rgb;
        col /= 6.;
      }
      col += texture2D(tGlow, vUv).rgb * uGlow;
      col = mix(vec3(dot(col, vec3(.2126, .7152, .0722))), col, uSat);
      col *= 1. - uVig * smoothstep(.12, .85, r2);
      gl_FragColor = vec4(max(col, 0.), 1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`, {tScene: {value: null}, tGlow: {value: null}, uGlow: {value: 0.8}, uBlur: {value: 0}, uVig: {value: 0.3}, uSat: {value: 1.1}, uAspect: {value: 1.78}}, {toneMapped: true});
  let rt = null, lv = [];
  function fit(){
    R.getDrawingBufferSize(size); const w = size.x, h = size.y;
    if(rt && rt.width === w && rt.height === h) return;
    free();
    rt = tgt(w, h, {depthBuffer: true, samples: 4});
    lv = [4, 8, 16, 32].map(k => tgt(Math.round(w / k), Math.round(h / k)));
  }
  function free(){ if(rt){ rt.dispose(); rt = null; } lv.forEach(t => t.dispose()); lv = []; }
  function draw(mat, to){ quad.material = mat; R.setRenderTarget(to); R.render(stage, cam); }
  function render(scene, camera, o){
    fit();
    R.setRenderTarget(rt); R.clear(); R.render(scene, camera);
    bright.uniforms.tSrc.value = rt.texture; bright.uniforms.uTexel.value.set(1 / rt.width, 1 / rt.height); bright.uniforms.uThresh.value = o.threshold; bright.uniforms.uKnee.value = o.knee;
    draw(bright, lv[0]);
    for(let i = 1; i < lv.length; i++){ down.uniforms.tSrc.value = lv[i - 1].texture; down.uniforms.uTexel.value.set(1 / lv[i - 1].width, 1 / lv[i - 1].height); draw(down, lv[i]); }
    for(let i = lv.length - 1; i > 0; i--){ up.uniforms.tSrc.value = lv[i].texture; up.uniforms.uTexel.value.set(0.5 / lv[i].width, 0.5 / lv[i].height); up.uniforms.uGain.value = 1; draw(up, lv[i - 1]); }
    const f = final.uniforms; f.tScene.value = rt.texture; f.tGlow.value = lv[0].texture; f.uGlow.value = o.glow / lv.length; f.uBlur.value = o.blur; f.uVig.value = o.vignette; f.uSat.value = o.saturation; f.uAspect.value = rt.width / rt.height;
    draw(final, null);
  }
  return {render, free};
}

/* ---------- the hooks ---------- */
export function dress(ctx){
  const {T, R, scene, mats = {}, sets = {}, sky, fog} = ctx;
  if(scenes.has(scene)) return;
  const u = {hdTime: {value: 0}, hdNight: {value: 0}, hdDetail: {value: 1}, hdWarp: {value: 0}, hdBoost: {value: 0}, hdShade: {value: 0}, hdWet: {value: 0}, hdDune: {value: 0}, hdStorm: {value: 0}, hdWaterY: {value: -0.3}, hdRim: {value: 0.5},
    hdSunAmt: {value: 1}, hdSunSize: {value: 1}, hdSunDir: {value: new T.Vector3(...SUN.canyon.dir).normalize()}, hdSunCol: {value: new T.Color(SUN.canyon.col)},
    hdPod:{value:new T.Vector4()}, hdForward:{value:new T.Vector3()},
    hdFog: {value: fog ? fog.color : new T.Color(0x808080)}};
  // the sky's own two colours, shared with every dressed material (the water mirrors them, the mountains fade into them)
  const su = sky?.material?.uniforms;
  u.hdHor = su?.uHor || {value: new T.Color(0xffffff)}; u.hdTop = su?.uTop || {value: new T.Color(0x4080c0)};
  const state = {u, trails: makeSpeedTrails(T, scene), tunnel: warpLight(T, scene, u), post: null, postOn: false, sunKey: '', sunAmt: 1, blur: 0,
    lightDir: new T.Vector3(...SUN.canyon.dir).normalize(), tmp: new T.Vector3(), tmp2: new T.Vector3(), col: new T.Color(), base: {}, n: 0};
  scenes.set(scene, state);
  atmosphere(sky, u);
  exhaust(T, mats.flame, u, sets.plumes);
  warpTube(mats.warp);
  crags(T, sets.ridge?.children?.[0]);
  if(!mats.ring) mats.ring = sets.planet?.children?.find?.(c => c.geometry?.type === 'RingGeometry')?.material;
  for(const [name, body] of Object.entries(details)) surface(mats[name], name, u, body);
  if(mats.mountain) mats.mountain.fog = false;
  if(mats.hull?.isMeshStandardMaterial){ mats.hull.roughness = 0.32; mats.hull.metalness = 0.27; }
  if(mats.engine?.isMeshStandardMaterial) mats.engine.roughness = 0.31;
  // a mirror-smooth river turns the sun and the engine light into one hard white patch behind the ship:
  // soften its own highlight to a broad sheen and leave the sparkle to the glitter above
  if(mats.water?.isMeshStandardMaterial) mats.water.roughness = Math.max(mats.water.roughness, 0.46);
  mats.beacon = new T.MeshBasicMaterial({color: 0xff2a18});
  surface(mats.beacon, 'beacon', u, 'outgoingLight *= .12 + pow(.5 + .5 * sin(hdTime * 3.4 + hdWorld.x * .37 + hdWorld.z * .21), 8.);');
  state.beacon = {ball: new T.SphereGeometry(1, 10, 8), mast: new T.CylinderGeometry(0.12, 0.2, 1, 5), dark: new T.MeshBasicMaterial({color: 0x120c10})};
  // lights that should glow: remember their own colours, so tick can draw them hotter while the glow is on
  for(const k of Object.keys(HOT)) if(mats[k]?.color) state.base[k] = mats[k].color.clone();
  for(const p of sets.plumes || []) if(p.glow?.scale) p.glow.scale.multiplyScalar(0.6);
  // dust in the colour of the ground it is kicked up from
  const dust = sets.pools?.dust?.mat?.uniforms?.uCol; if(dust) state.dust = dust.value;
  // add ?glow=0 to the page's address to ride without the polish pass (to compare, or if a phone struggles with it)
  let glow = true; try{ glow = new URLSearchParams(location.search).get('glow') !== '0'; }catch(e){}
  try{ state.post = glow ? makePost(T, R) : null; }catch(e){ state.post = null; }
}

const STREAK = {canyon: 0xffe2c0, river: 0xd8ffee, scrap: 0xffc4dc, shelter: 0xffd29a, dunes: 0xffe0b0, hollow: 0x9ffff0, hyper: 0xd0c0ff};
const DUST = {canyon: 0xd9a07c, scrap: 0xc08a78, shelter: 0xb07a78, dunes: 0xf0b070, river: 0xdff4f0};

/* A split screen (two riders racing) calls tick once for each picture, with info.view (0, 1) and info.views (2).
   Each rider can be in a different part of the lap, so everything that eases toward "where you are" is kept apart for each picture. */
const VIEW_U = ['hdNight', 'hdShade', 'hdWet', 'hdDune', 'hdStorm', 'hdWaterY', 'hdRim', 'hdBoost', 'hdSunAmt', 'hdSunSize'];
function viewKeep(state, mats, i, put){
  const u = state.u, all = state.views || (state.views = []); let v = all[i];
  if(put){ if(!v) v = all[i] = {n: {}, sunDir: u.hdSunDir.value.clone(), sunCol: u.hdSunCol.value.clone(), lightDir: state.lightDir.clone(), dust: state.dust ? state.dust.clone() : null, streak: mats.streak?.color ? mats.streak.color.clone() : null};
    for(const k of VIEW_U) v.n[k] = u[k].value; v.sunDir.copy(u.hdSunDir.value); v.sunCol.copy(u.hdSunCol.value); v.lightDir.copy(state.lightDir); v.sunKey = state.sunKey; v.sunAmt = state.sunAmt; v.blur = state.blur;
    if(v.dust) v.dust.copy(state.dust); if(v.streak) v.streak.copy(mats.streak.color); return; }
  if(!v) return;
  for(const k of VIEW_U) u[k].value = v.n[k]; u.hdSunDir.value.copy(v.sunDir); u.hdSunCol.value.copy(v.sunCol); state.lightDir.copy(v.lightDir); state.sunKey = v.sunKey; state.sunAmt = v.sunAmt; state.blur = v.blur;
  if(v.dust) state.dust.copy(v.dust); if(v.streak) mats.streak.color.copy(v.streak);
}

export function tick(ctx, info){
  const state = scenes.get(ctx.scene);
  if(!state) return;
  const many = (info.views || 1) > 1, vi = info.view || 0;
  if(many) viewKeep(state, ctx.mats || {}, vi, false); else state.views = null;
  const {u, trails} = state, dt = Math.max(0, info.dt || 0), mats = ctx.mats || {}, ease = r => 1 - Math.exp(-dt * r);
  const q2 = ctx.kit.quality >= 2, sec = info.section, sp = SUN[sec] || SUN.canyon;
  u.hdDetail.value = q2 ? 1 : 0;
  u.hdTime.value = info.t;
  if(ctx.ship){
    const p=ctx.ship.position;
    u.hdPod.value.set(p.x,p.y,p.z,Math.min(1,info.speed/82));
    const f=u.hdForward.value.set(0,0,-1).applyQuaternion(ctx.ship.quaternion);
    f.y=0; f.normalize();
  }
  u.hdWarp.value = info.warp || 0;
  u.hdNight.value += (sp.night - u.hdNight.value) * ease(2.5);
  u.hdShade.value += ((sec === 'canyon' || sec === 'drop' ? 1 : 0) - u.hdShade.value) * ease(1.6);
  u.hdWet.value += ((sec === 'river' || sec === 'drop' || sec === 'hollow' ? 1 : 0) - u.hdWet.value) * ease(1.6);
  u.hdDune.value += ((sec === 'scrap' || sec === 'shelter' || sec === 'dunes' ? 1 : 0) - u.hdDune.value) * ease(1.6);
  u.hdStorm.value += ((sec === 'dunes' ? 1 : 0) - u.hdStorm.value) * ease(0.8);
  if(ctx.ship && sec === 'river') u.hdWaterY.value += (ctx.ship.position.y - 1.5 - u.hdWaterY.value) * ease(1.5);   // the ship hovers about 1.5 m over the water
  u.hdRim.value += (sp.rim - u.hdRim.value) * ease(2);
  u.hdBoost.value += ((info.boosting ? 1 : 0) - u.hdBoost.value) * ease(9);
  // the sun: when the world changes it dims, takes its new place while it can't be seen, and comes back
  const want = sp.dir.join();
  if(!state.sunKey){ state.sunKey = want; u.hdSunDir.value.set(...sp.dir).normalize(); }
  if(state.sunKey !== want){ const to = state.tmp2.set(...sp.dir).normalize(), near = u.hdSunDir.value.dot(to);
    if(near > 0.8 && sp.amt > 0){ u.hdSunDir.value.lerp(to, ease(0.9)).normalize(); state.sunAmt = Math.min(1, state.sunAmt + dt * 1.6); if(near > 0.9998){ state.sunKey = want; u.hdSunDir.value.copy(to); } }   // close by: it glides there
    else { state.sunAmt -= dt * 2.2; if(state.sunAmt <= 0){ state.sunAmt = 0; state.sunKey = want; u.hdSunDir.value.copy(to); } } }
  else state.sunAmt = Math.min(1, state.sunAmt + dt * 1.6);
  u.hdSunAmt.value = state.sunAmt * sp.amt;
  u.hdSunSize.value += (sp.size - u.hdSunSize.value) * ease(2);
  u.hdSunCol.value.lerp(state.col.set(sp.col), ease(2.5));
  // the key light comes from the sun's side (never lower than a third of the way up, so the ground stays lit), turning smoothly
  if(ctx.sun && ctx.ship){
    state.tmp.set(sp.dir[0], Math.max(sp.dir[1], 0.38), sp.dir[2]).normalize();
    state.lightDir.lerp(state.tmp, ease(1.4)).normalize();
    ctx.sun.position.copy(ctx.ship.position).addScaledVector(state.lightDir, 600);
  }
  // the sky's light on everything takes a little of the sky's own colour
  if(ctx.hemi && u.hdTop.value) ctx.hemi.color.setHex(0xcfe3ff).lerp(u.hdTop.value, 0.3 + 0.35 * u.hdNight.value).multiplyScalar(1 + 0.5 * u.hdNight.value);
  // the lights: hotter than white while the glow is on, their own colours when it is off
  state.postOn = q2 && !!state.post && !info.plain;   // plain: the course draws this picture itself (one half of a split screen), with no glow pass
  for(const k of Object.keys(state.base)) mats[k].color.copy(state.base[k]).multiplyScalar(state.postOn ? HOT[k] : 1);
  // a warning light on every wrecked tank, added to each strip of ground as it streams in
  if(state.beacon && mats.tank && (state.n = (state.n + 1) % 20) === 0) for(const g of ctx.scene.children) if(g.isGroup && !g.userData.hdBeacons){
    const tanks = g.children.find(c => c.isInstancedMesh && c.material === mats.tank); if(tanks){ g.userData.hdBeacons = 1; beacons(ctx.T, g, tanks, mats.beacon, state.beacon); } }
  if(state.dust && DUST[sec]) state.dust.lerp(state.col.set(DUST[sec]), ease(2));
  if(mats.streak?.color) mats.streak.color.lerp(state.col.set(STREAK[sec] || FX.streak), ease(2));
  if(!vi) for(const l of ctx.sets?.engLights || [ctx.sets?.engLight]) if(l) l.intensity *= 0.3;   // the course sets them afresh every frame (there are two ships)
  if(u.hdWarp.value > 0.3) for(const m of ctx.sets?.moons || []) m.visible = false;   // no pale moons hanging in the warp (the course shows them again each frame)
  // speed: the edges smear from about 500 km/h, more under boost; side-on shots from the cinematic camera don't
  let ahead = 1;
  if(ctx.cam && ctx.ship){ ctx.cam.getWorldDirection(state.tmp); ctx.ship.getWorldDirection(state.tmp2); ahead = Math.min(1, Math.max(0, (-state.tmp.dot(state.tmp2) - 0.5) / 0.4)); }   // 1 when the camera looks the way the ship flies
  const fast = Math.min(1, Math.max(0, ((info.speed || 0) - 60) / 90));
  state.blur += ((POST.blur * fast + (POST.blurBoost - POST.blur) * u.hdBoost.value) * ahead - state.blur) * ease(4);
  state.tunnel.visible = q2 && u.hdWarp.value > 0.005;
  trails.update(many ? dt / info.views : dt, (q2 && !info.plain ? 1 : 0) * ahead * Math.max(u.hdWarp.value, u.hdBoost.value * 0.85));
  if(many) viewKeep(state, ctx.mats || {}, vi, true);
}

// At full quality the look draws the frame itself (returns true); otherwise the course draws it the plain way.
export function render(ctx, info){
  const state = scenes.get(ctx.scene);
  if(!state || !state.post) return false;
  if(!state.postOn){ state.post.free(); return false; }
  state.post.render(ctx.scene, ctx.cam, {glow: POST.glow, threshold: POST.threshold, knee: POST.knee, blur: state.blur, vignette: POST.vignette, saturation: POST.saturation});
  // a few seconds after the last frame (the course was left), hand the buffers back
  if((state.f = ((state.f || 0) + 1) % 30) === 0){ clearTimeout(state.idle); state.idle = setTimeout(state.post.free, 4000); }
  return true;
}

// The boosters' flames. The nozzle shapes and the boost animation are the course's; this only colours them:
// a white-hot core, shock diamonds along the plume, amber when cruising and blue-white under boost.
function exhaust(T, mat, u, plumes){
  if(!mat?.isShaderMaterial || !mat.uniforms.uHot) return;
  Object.assign(mat.uniforms, u);
  // The course's plume is a cone that widens behind the nozzle. Where the plume meshes are handed over (sets.plumes),
  // each gets a flame shape instead: full width at the nozzle, tapering to a point, with a shorter core inside it.
  // The course still sets its length (the mesh's z scale), so cruising and boost stretch it as before.
  const flame = (rad, len, seg) => { const pts = []; for(let i = 0; i <= seg; i++){ const t = i / seg; pts.push(new T.Vector2(Math.max(0.002, rad * Math.pow(1 - t, 0.7) * (1 + 0.3 * Math.sin(t * Math.PI))), t * len)); }
    const g = new T.LatheGeometry(pts, 14); g.rotateX(Math.PI / 2); return g; };
  let taper = false;
  for(const p of plumes || []){ const m = p?.m; if(!m?.isMesh || m.material !== mat) continue;
    m.geometry.computeBoundingBox(); const r = Math.max(0.1, m.geometry.boundingBox.max.x);
    m.geometry.dispose(); m.geometry = flame(r * 0.92, 0.78, 10);
    const core = new T.Mesh(flame(r * 0.5, 0.5, 8), mat); core.renderOrder = m.renderOrder; m.add(core); taper = true; }
  if(taper){ mat.defines = Object.assign({}, mat.defines, {HD_TAPER: ''}); mat.side = T.DoubleSide; }
  mat.vertexShader = `varying vec2 plume; varying vec3 plumeN, plumeV;
    void main(){ plume = uv; vec4 mv = modelViewMatrix * vec4(position, 1.); plumeV = -mv.xyz; plumeN = normalMatrix * normal; gl_Position = projectionMatrix * mv; }`;
  mat.fragmentShader = `
    varying vec2 plume; varying vec3 plumeN, plumeV; uniform float hdTime, uHot;
    void main(){
      // a: 1 at the nozzle, 0 at the far end. face: 1 looking through the middle of the flame, 0 at its edge
      #ifdef HD_TAPER
        float a = clamp(1. - plume.y, 0., 1.);
        float body = smoothstep(0., .3, a) * (.2 + .8 * a);
      #else
        float a = clamp(plume.y, 0., 1.);
        float body = a * a * a * a;
      #endif
      float face = abs(dot(normalize(plumeN), normalize(plumeV)));
      float heat = smoothstep(.16, .85, uHot);
      float shock = pow(.5 + .5 * cos(a * 21. + sin(hdTime * 37.) * .4), 3.);
      vec3 outer = mix(vec3(1., .2, .03), vec3(.04, .2, 1.), heat);
      vec3 inner = mix(vec3(1., .75, .3), vec3(.22, .85, 1.), heat);
      vec3 col = mix(outer, inner, smoothstep(.2, .85, a) * (.45 + .55 * face)) * (1. + 1.3 * shock * a) + vec3(1.2) * pow(a, 6.) * (1. - .5 * heat);
      float flick = .88 + .12 * sin(hdTime * 60. + a * 20.);
      float near = smoothstep(2.2, 7., length(plumeV));      // nothing right in front of the lens
      body *= mix(1., .3 + .7 * a * a, heat);
      float through = mix(.3 + .7 * face, .08 + .92 * face * face, heat);
      gl_FragColor = vec4(col * mix(1.15, 1.05, heat), body * through * flick * near * mix(.6, .5, heat));
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`;
  mat.needsUpdate = true;
}

// A red warning light on a short mast on top of every wrecked tank, each blinking in its own time.
function beacons(T, group, tanks, lightMat, kit){
  const M = new T.Matrix4(), P = new T.Vector3(), Q = new T.Quaternion(), S = new T.Vector3(), D = new T.Object3D();
  const lights = new T.InstancedMesh(kit.ball, lightMat, tanks.count), masts = new T.InstancedMesh(kit.mast, kit.dark, tanks.count);   // instanced, so the course's strip clean-up leaves the shared shapes alone
  for(let i = 0; i < tanks.count; i++){ tanks.getMatrixAt(i, M); M.decompose(P, Q, S); const top = P.y + S.x, h = 3 + (i % 3);
    D.position.set(P.x, top + h, P.z); D.scale.setScalar(0.55); D.updateMatrix(); lights.setMatrixAt(i, D.matrix);
    D.position.set(P.x, top + h / 2 - 0.3, P.z); D.scale.set(1, h, 1); D.updateMatrix(); masts.setMatrixAt(i, D.matrix); }
  lights.frustumCulled = masts.frustumCulled = false; group.add(lights, masts);
}

// The far mountains: the course's are six-sided cones. Give them shoulders, ridges and an uneven skyline (same size, same places).
function crags(T, mesh){
  if(!mesh?.isMesh || !mesh.geometry?.attributes?.position) return;
  const g = new T.ConeGeometry(1, 1, 14, 6); g.translate(0, 0.5, 0);
  const p = g.attributes.position;
  for(let i = 0; i < p.count; i++){ const x = p.getX(i), y = p.getY(i), z = p.getZ(i), r = Math.hypot(x, z); if(r < 1e-4) continue;
    const a = Math.atan2(z, x), h = Math.min(1, Math.max(0, y));
    const k = (0.8 * Math.pow(1 - h, 1.5) + 0.2 * (1 - h)) * (1 + 0.24 * Math.sin(3 * a + 4 * h) + 0.14 * Math.sin(7 * a - 9 * h) + 0.08 * Math.sin(13 * a + 2 * h));
    p.setXYZ(i, Math.cos(a) * k, h * (1 + 0.07 * Math.sin(5 * a + 1)) , Math.sin(a) * k); }
  g.computeVertexNormals(); mesh.geometry.dispose(); mesh.geometry = g;
}

// The course's warp tube (its uv: 4 round the tunnel, 1 per 30 m along it; uS is how far you have flown, uA how far into the warp you are).
// Deep indigo and violet with streaks of electric blue and pink, a few of them white-hot down the middle, and rings of light rushing at you.
function warpTube(mat){
  if(!mat?.isShaderMaterial || !mat.uniforms?.uS || !mat.uniforms.uA || !mat.uniforms.uT) return;
  mat.fragmentShader = `uniform float uT, uA, uS; varying vec2 vU;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    void main(){
      float lx = vU.x * 7., lane = floor(lx), k = h(vec2(lane, 3.)), k2 = h(vec2(lane, 11.));
      float across = abs(fract(lx) - .5) * 2.;
      float v = fract(vU.y * (.25 + k * .5) - uS * (.6 + k));
      float streak = smoothstep(0., .05, v) * smoothstep(.6, .06, v);
      float body = streak * smoothstep(1., .25, across);
      float core = pow(streak, 5.) * smoothstep(.35, 0., across) * step(.55, k2);
      vec3 deep = mix(vec3(.04, .06, .5), vec3(.34, .05, .62), .5 + .5 * sin(vU.x * 1.5708 + uT * .35));
      vec3 hot = mix(vec3(.12, .62, 1.), vec3(1., .22, .78), smoothstep(.35, .65, k));
      float ring = pow(.5 + .5 * cos((vU.y * .5 - uS * 1.6) * 6.2832), 30.);
      vec3 c = deep * .5 + hot * body * .72 + vec3(1., .95, 1.) * core * 1.1 + mix(hot, vec3(1.), .4) * ring * .32;
      gl_FragColor = vec4(c, uA * (.38 + .62 * max(body, ring)));
    }`;
  mat.needsUpdate = true;
}

// The warp tunnel (six-minute build): broken, counter-rotating arcs of light around the edge of the picture.
// Depth testing leaves the cockpit, the racer and anything near in front. One pass, only during the warp.
function warpLight(T, scene, u){
  const m = new T.ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    vertexShader: `varying vec2 screen;
      void main(){
        screen = position.xy * vec2(projectionMatrix[1][1] / projectionMatrix[0][0], 1.);
        gl_Position = vec4(position.xy, .993, 1.);
      }`,
    fragmentShader: `varying vec2 screen;
      uniform float hdTime, hdWarp;
      void main(){
        float r = length(screen);
        float angle = atan(screen.y, screen.x);
        float depth = log(max(r, .08)) * 2.8 - hdTime * 2.5;
        float cut = sin(angle * 9. + depth * .6 + hdTime);
        float arc = abs(fract(depth + .072 * cut) - .5);
        float light = .008 / (.012 + arc);
        float spokes = pow(.5 + .5 * cos(angle * 72. + depth * .14), 14.);
        vec3 col = mix(vec3(.02, .52, 1.), vec3(.84, .014, .66), .5 + .5 * sin(angle * 3. - hdTime));
        float alpha = smoothstep(.2, .86, r) * hdWarp;
        gl_FragColor = vec4(col, alpha * (.13 + light * (.66 + .34 * cut) + spokes * .22));
        #include <colorspace_fragment>
      }`
  });
  const tunnel = new T.Mesh(new T.PlaneGeometry(2, 2), m);
  tunnel.visible = false;
  tunnel.frustumCulled = false;
  tunnel.renderOrder = 3;
  scene.add(tunnel);
  return tunnel;
}
