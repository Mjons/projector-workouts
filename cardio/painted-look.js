/* Painted Worlds: the look. The calendar pages (kerz.zip) are painted in flat colour: each shape has two or three tones and no gradient,
   shadows turn purple or navy, light turns warm, the edge facing the light carries a hard bright rim, and lit forms carry short light dashes.
   Far things are flat silhouettes, lighter with distance. Skies are smooth gradients with big flat discs, rings and four-point sparkles, all on printed grain.
   Everything here works from one set of palette uniforms that the course blends from place to place each frame. Colours are given as on the page (sRGB)
   and drawn without tone mapping, so they come out as painted. */

/* The places' palettes. sky0: overhead, sky1: the horizon, fog: the haze far things fade into, shade: what shadows turn toward, lit: what light turns toward,
   rim: the bright edge, sun: the disc, sunDir: where it sits [azimuth, elevation in degrees], ring: its halo, cloud: flat cloud bands in the sky,
   far: the three silhouette rings (near to far), stars: sparkles in the sky (0..1), fogNear/fogFar in metres. */
export const PALETTES = {
  boulevard: {sky0: '#3b1d3e', sky1: '#ff5d32', fog: '#e9673e', shade: '#33357e', lit: '#ffd77e', rim: '#ffe48e', sun: '#ff4b2b', sunDir: [8, 9], sunSize: 0.42, ring: '#ff8a4a', cloud: '#5a1e3c', far: ['#3c2a66', '#6e2f5c', '#a83f4a'], stars: 0.2, fogNear: 60, fogFar: 620, disc: 0.55},
  impact:    {sky0: '#191232', sky1: '#6e2c4e', fog: '#592848', shade: '#2a1f52', lit: '#ff9c3c', rim: '#ffd15c', sun: '#ff8a2a', sunDir: [-40, 22], sunSize: 0.2, ring: '#ff6a2a', cloud: '#3a1a3c', far: ['#3a2348', '#55294f', '#7d3549'], stars: 1, fogNear: 50, fogFar: 520, disc: 1},
  spires:    {sky0: '#b88496', sky1: '#f5c6a2', fog: '#dba3a3', shade: '#2c3553', lit: '#f5dc96', rim: '#ff925e', sun: '#fff2c8', sunDir: [-20, 14], sunSize: 0.12, ring: '#ffe0b0', cloud: '#c98a8e', far: ['#a47088', '#c08e9c', '#d9aeab'], stars: 0, fogNear: 70, fogFar: 700, disc: 0.4},
  jungle:    {sky0: '#16314a', sky1: '#2f5c58', fog: '#2c5652', shade: '#1b1d44', lit: '#ffbc52', rim: '#ff7040', sun: '#d8ffe8', sunDir: [30, 40], sunSize: 0.08, ring: '#7affd0', cloud: '#1f4048', far: ['#1d3a46', '#244a4e', '#2f5d58'], stars: 0.6, fogNear: 30, fogFar: 330, disc: 0.7},
  clouds:    {sky0: '#1d3a6e', sky1: '#86c2dc', fog: '#f27e8e', shade: '#3c2a6e', lit: '#ffd8a8', rim: '#ffe27a', sun: '#fff4dc', sunDir: [25, 30], sunSize: 0.3, ring: '#ffd0a0', cloud: '#f2627e', far: ['#e9506e', '#f07a8c', '#f6a8a8'], stars: 0.3, fogNear: 80, fogFar: 800, disc: 0.9},
  forge:     {sky0: '#1a1236', sky1: '#5a2444', fog: '#3a1a40', shade: '#2a183c', lit: '#ffb24c', rim: '#ffe27a', sun: '#ffd84a', sunDir: [0, 4], sunSize: 0.05, ring: '#ff5a2a', cloud: '#2a1230', far: ['#2a1230', '#3a1838', '#4a1e3a'], stars: 1, fogNear: 300, fogFar: 2600, disc: 1},
  savanna:   {sky0: '#8ed3c2', sky1: '#f7e2a2', fog: '#f3c47e', shade: '#3c2a5c', lit: '#ffe6a6', rim: '#ffd67e', sun: '#fff6d6', sunDir: [-30, 24], sunSize: 0.16, ring: '#fff0c0', cloud: '#d8f0e0', far: ['#ee9e4e', '#f3b666', '#f7cf8c'], stars: 0, fogNear: 80, fogFar: 760, disc: 0.35},
  ember:     {sky0: '#3c0e1c', sky1: '#ff6c2c', fog: '#e2532c', shade: '#2c1032', lit: '#ff9e4c', rim: '#ffd45e', sun: '#ff3a2a', sunDir: [10, 12], sunSize: 0.24, ring: '#ff7a3a', cloud: '#5a1424', far: ['#5c1428', '#962a2c', '#cc4a2c'], stars: 0, fogNear: 40, fogFar: 420, disc: 0.5},
  grinner:   {sky0: '#2c0816', sky1: '#ff5222', fog: '#c8401f', shade: '#260c2c', lit: '#ff9a44', rim: '#ffd45e', sun: '#ff2a1a', sunDir: [-10, 10], sunSize: 0.28, ring: '#ff6a2a', cloud: '#4a0e1c', far: ['#4a0e20', '#801e24', '#b83a26'], stars: 0, fogNear: 36, fogFar: 380, disc: 0.5},
  // the one cold place (the right-hand road at the jungle fork): periwinkle over a white-gold horizon, lilac shade, white rims
  lagoon:    {sky0: '#4a5cb0', sky1: '#ffe9d0', fog: '#d6def2', shade: '#5a5aa8', lit: '#fff6e8', rim: '#ffffff', sun: '#fff4d8', sunDir: [-35, 12], sunSize: 0.18, ring: '#ffd0e0', cloud: '#e8dcf4', far: ['#9aa8dc', '#b4bfe6', '#ccd4f0'], stars: 0.35, fogNear: 90, fogFar: 1000, disc: 1},
  beam:      {sky0: '#251a56', sky1: '#a35c98', fog: '#5e4288', shade: '#2c2866', lit: '#7ad8ff', rim: '#ff5a7a', sun: '#ff9a3a', sunDir: [140, 30], sunSize: 0.06, ring: '#ff5a2a', cloud: '#4a3a86', far: ['#3c3276', '#4a3c84', '#5c4892'], stars: 1, fogNear: 200, fogFar: 2400, disc: 1}
};

export function makeLook(T){
  const C = h => new T.Color(h);
  const U = {   // shared by every painted material: pass these objects on, never copies of them
    uWindOrigin:{value:new T.Vector3()},uGust:{value:0},
    uMantaWind:{value:new T.Vector3(0,-999,0)},
    uRowBloom:{value:new T.Vector4(0,0,0,-99)},uBikeBloom:{value:new T.Vector4(0,0,0,-99)},uBloomTime:{value:0},
    uShade: {value: C('#33357e')}, uLit: {value: C('#ffd77e')}, uRim: {value: C('#ffe48e')}, uFog: {value: C('#e9673e')},
    uSky0: {value: C('#3b1d3e')}, uSky1: {value: C('#ff5d32')}, uSun: {value: C('#ff4b2b')}, uRing: {value: C('#ff8a4a')}, uCloud: {value: C('#5a1e3c')},
    uLitDir: {value: new T.Vector3(0.3, 0.8, 0.5).normalize()}, uSunDir: {value: new T.Vector3(0, 0.2, -1).normalize()}, uSunSize: {value: 0.3}, uStars: {value: 0},
    uFogNear: {value: 60}, uFogFar: {value: 600}, uCurtain: {value: 0}, uCam: {value: new T.Vector3()}, uT: {value: 0}, uGrain: {value: 1},
    uDiscDir: {value: new T.Vector3(0.2, 0.55, -0.8).normalize()}, uDiscSize: {value: 0.12}, uDiscK: {value: 1}, uDiscBurst: {value: 0}, uDiscRing: {value: 0}, uFlash: {value: 0}
  };
  // a hash with no visible pattern (the simple fract-of-big-numbers kind draws diagonal stripes on a screen grid)
  const GRAIN = `float pgHash(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }`;
  const FOG = `
    vec3 pgFog(vec3 col, vec3 wp){ float d = length(uCam - wp); float f = smoothstep(uFogNear, uFogFar, d); f = max(f * f * (3.0 - 2.0 * f), uCurtain * smoothstep(6.0, 26.0, d)); return mix(col, uFog, clamp(f, 0.0, 1.0)); }`;
  const PARS = `uniform vec3 uShade, uLit, uRim, uFog, uLitDir, uCam; uniform float uFogNear, uFogFar, uCurtain, uT, uGrain, uFlash;`;
  /* The painted surface. o: color (multiplies vertex colours), vc (use vertex colours), rim (strength of the bright edge), dash (light dashes on lit forms),
     emis (glows in its own colour), bands (2 or 3 tones), side, flat (no light at all: a pure silhouette), alpha, shadeMix (how far shadows turn to the shade colour). */
  function painted(o = {}){
    const u = Object.assign({}, U, {uColor: {value: new T.Color(o.color ?? 0xffffff)}, uRimK: {value: o.rim ?? 1}, uDash: {value: o.dash ?? 0}, uEmis: {value: o.emis ?? 0},
      uShadeMix: {value: o.shadeMix ?? 0.55}, uAlpha: {value: o.alpha ?? 1}, uFlat: {value: o.flat ? 1 : 0}, uFogK: {value: o.fogK ?? 1}, uWind: {value: o.wind ?? 0}});
    const m = new T.ShaderMaterial({
      uniforms: u, vertexColors: !!o.vc, side: o.side ?? T.FrontSide, transparent: (o.alpha ?? 1) < 1 || !!o.transparent, depthWrite: o.depthWrite ?? ((o.alpha ?? 1) >= 1), toneMapped: false,
      vertexShader: `uniform vec3 uColor; uniform float uWind, uT; varying vec3 vN; varying vec3 vW; varying vec3 vC;
        uniform vec3 uWindOrigin, uMantaWind; uniform float uGust;
        ${o.living || o.cloud ? `
          uniform vec4 uRowBloom, uBikeBloom;
          uniform float uBloomTime;
          float ripple(vec4 wave,vec3 world){
            float age=uBloomTime-wave.w;
            float crest=abs(length(world-wave.xyz)-age*26.);
            return (1.-smoothstep(.6,3.6,crest))*(1.-smoothstep(.47,1.12,age));
          }` : ''}
        ${o.bank ? 'varying vec2 vBank;' : ''}
        void main(){
          ${o.bank ? 'vBank=uv;' : ''}
          #ifdef USE_INSTANCING
            mat4 m = modelMatrix * instanceMatrix;
          #else
            mat4 m = modelMatrix;
          #endif
          vec3 p = position;
          vec4 w = m * vec4(p, 1.0);
          ${o.cloud ? `
            // Displace the near face of the cloud, leaving the far bank anchored.
            vec3 a=w.xyz-uWindOrigin,b=w.xyz-uMantaWind;
            vec3 away=dot(a,a)<dot(b,b)?a:b;
            float pulse=max(ripple(uRowBloom,w.xyz),ripple(uBikeBloom,w.xyz));
            float cut=(uGust+.34*pulse)*(1.-smoothstep(3.,17.,length(away)));
            w.xz+=away.xz*.48*cut;
            w.y-=1.9*cut;
          ` : ''}
          if(uWind>0.){
            vec2 away=w.xz-uWindOrigin.xz;
            vec2 wing=w.xz-uMantaWind.xz;
            if(abs(w.y-uMantaWind.y)<8. && dot(wing,wing)<dot(away,away))away=wing;
            float gust=uGust*(1.-smoothstep(2.,10.,length(away)))*clamp(p.y,0.,1.);
            w.xz+=away*(.29*gust);
            w.y-=gust*.16;
          }
          if(uWind > 0.0){ float h = max(0.0, p.y); w.x += sin(uT * 1.3 + w.z * 0.05) * uWind * h * h * 0.01; w.z += cos(uT * 1.1 + w.x * 0.05) * uWind * h * h * 0.008; }
          vW = w.xyz; vN = normalize(mat3(m) * normal); vC = uColor;
          #ifdef USE_COLOR
            vC *= color;
          #endif
          #ifdef USE_INSTANCING_COLOR
            vC *= instanceColor;
          #endif
          ${o.living ? `
            vec3 base=(m*vec4(0.,0.,0.,1.)).xyz;
            float row=ripple(uRowBloom,base), bike=ripple(uBikeBloom,base);
            vC+=row*vec3(.04,.56,.51)+bike*vec3(.68,.24,.045);
            w.y+=max(row,bike)*max(0.,p.y)*.31;
            vW=w.xyz;
          ` : ''}
          gl_Position = projectionMatrix * viewMatrix * w;
        }`,
      fragmentShader: PARS + GRAIN + FOG + `
        ${o.bank ? 'varying vec2 vBank; uniform vec2 uRayShadow;' : ''}
        uniform float uRimK, uDash, uEmis, uShadeMix, uAlpha, uFlat, uFogK; varying vec3 vN; varying vec3 vW; varying vec3 vC;
        void main(){
          vec3 base = vC, col;
          if(uFlat > 0.5) col = base;
          else {
            vec3 n = normalize(vN); if(!gl_FrontFacing) n = -n;
            vec3 V = normalize(uCam - vW);
            float d = dot(n, uLitDir);
            float b1 = smoothstep(-0.14, -0.08, d), b2 = smoothstep(0.46, 0.52, d);
            vec3 sh = mix(base * 0.62, uShade, uShadeMix) ;
            vec3 hi = mix(base, uLit, 0.28) * 1.1 + 0.02;
            col = mix(sh, mix(base, hi, b2), b1);
            // the rim: a hard band on the edge, on the side the light comes from (and a softer one in the shade)
            float fr = 1.0 - max(dot(n, V), 0.0);
            float side = smoothstep(-0.35, 0.2, d);
            float rim = smoothstep(0.6, 0.66, fr) * mix(0.35, 1.0, side) * uRimK;
            col = mix(col, uRim * mix(0.75, 1.15, side), clamp(rim, 0.0, 1.0));
            // light dashes along lit forms: short strokes that follow the height of the form
            if(uDash > 0.0){ float c = fract(vW.y * 0.9 + sin(vW.x * 0.11) * 0.6 + sin(vW.z * 0.13) * 0.6);
              float line = smoothstep(0.0, 0.05, c) * (1.0 - smoothstep(0.09, 0.14, c));
              float seg = step(0.42, pgHash(floor(vec2(vW.x + vW.z, vW.y * 0.9 + 3.0) * vec2(0.45, 1.0))));
              float near = smoothstep(95.0, 45.0, length(uCam - vW));   // far off the strokes would be thinner than a pixel and shimmer
              col = mix(col, hi * 1.18 + 0.05, line * seg * b1 * uDash * near * smoothstep(0.93, 0.75, abs(n.y))); }   // on the sides of forms, not on flat ground
          }
          col += base * uEmis;
          ${o.facade ? `
            if(abs(normalize(vN).y)<.5){
              vec2 grid=vec2(dot(vW.xz,normalize(vec2(-vN.z,vN.x)))*.61,vW.y*.45);
              vec2 pane=abs(fract(grid)-.5);
              float lit=pgHash(floor(grid));
              float windowMask=(1.-smoothstep(.26,.31,pane.x))*(1.-smoothstep(.28,.32,pane.y));
              col=mix(vec3(.026,.028,.14),vec3(.13,.055,.21),smoothstep(2.,18.,vW.y));
              col+=vec3(.28,.065,.05)*step(.46,pane.y);
              col=mix(col,lit<.35 ? vec3(.07,.12,.26) : mix(vec3(1.,.29,.1),vec3(1.,.86,.44),lit),windowMask);
            }
          ` : ''}
          ${o.bank || ''}
          col = mix(col, pgFog(col, vW), uFogK);
          col += uFlash;
          col += (pgHash(gl_FragCoord.xy + floor(uT * 12.0) * 17.0) - 0.5) * 0.03 * uGrain;
          gl_FragColor = vec4(col, uAlpha);
          #include <colorspace_fragment>
        }`
    });
    m.userData.u = u; return m;
  }

  /* The sky: a gradient from the horizon up, flat cloud bands, a disc with a ring and a halo, four-point sparkles,
     and the great yellow-green disc that hangs over every place (the landmark; the finale flies to it). */
  const skyMat = new T.ShaderMaterial({side: T.BackSide, depthWrite: false, depthTest: false, toneMapped: false, fog: false,
    uniforms: Object.assign({}, U),
    vertexShader: 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p.xyww; }',
    fragmentShader: `uniform vec3 uSky0, uSky1, uSun, uRing, uCloud, uRim, uFog, uSunDir, uDiscDir; uniform float uSunSize, uStars, uT, uDiscSize, uDiscK, uDiscBurst, uDiscRing, uCurtain, uFlash, uGrain; varying vec3 vD;
      ${GRAIN}
      float h3(vec3 p){ p = fract(p * 0.3183099 + vec3(0.71, 0.113, 0.419)); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      float n2(vec2 x){ vec2 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); float a = h3(vec3(i, 1.0)), b = h3(vec3(i + vec2(1.0, 0.0), 1.0)), c = h3(vec3(i + vec2(0.0, 1.0), 1.0)), d = h3(vec3(i + 1.0, 1.0)); return mix(mix(a, b, f.x), mix(c, d, f.x), f.y); }
      float sparkle(vec3 d, float sc, float th){ vec3 p = d * sc, i = floor(p); float h = h3(i); if(h < th) return 0.0;
        vec3 c = i + 0.5 + (vec3(h3(i + 3.1), h3(i + 7.7), h3(i + 1.9)) - 0.5) * 0.4; vec3 q = p - c;
        vec3 ax = normalize(cross(d, vec3(0.0, 1.0, 0.0))), ay = cross(ax, d); float x = abs(dot(q, ax)), y = abs(dot(q, ay));
        float k = (h - th) / (1.0 - th); float cross4 = max(smoothstep(0.05, 0.0, y) * smoothstep(0.42 * k + 0.08, 0.0, x), smoothstep(0.05, 0.0, x) * smoothstep(0.42 * k + 0.08, 0.0, y));
        return max(cross4, smoothstep(0.09, 0.03, length(vec2(x, y)))) * (0.45 + 0.55 * k); }
      void main(){
        vec3 d = normalize(vD); float el = d.y;
        vec3 col = mix(uSky1, uSky0, smoothstep(-0.02, 0.62, el));
        col = mix(col, uFog, smoothstep(0.12, -0.08, el) * 0.7);   // the haze at the horizon meets the far land
        // flat cloud bands, darker than the sky, with a lit lower edge
        float az = atan(d.x, d.z)+uT*.008;
        float bn = n2(vec2(az * 5.0, el * 16.0)) * 0.7 + n2(vec2(az * 13.0, el * 40.0)) * 0.3;
        float band = smoothstep(0.58, 0.62, bn) * smoothstep(0.02, 0.1, el) * smoothstep(0.45, 0.2, el);
        float lip = smoothstep(0.58, 0.62, n2(vec2(az * 5.0, (el + 0.012) * 16.0)) * 0.7 + n2(vec2(az * 13.0, (el + 0.012) * 40.0)) * 0.3);
        col = mix(col, mix(uRim, uCloud, lip), band * 0.85);
        // the sun: a flat disc, a thin ring round it and a soft halo
        float sa = acos(clamp(dot(d, uSunDir), -1.0, 1.0));
        col = mix(col, uRing, smoothstep(uSunSize * 3.0, 0.0, sa) * 0.35);
        col = mix(col, uRing, smoothstep(0.012, 0.0, abs(sa - uSunSize * 1.18)) * 0.8);
        col = mix(col, uSun, smoothstep(uSunSize + 0.006, uSunSize, sa));
        // the great disc: yellow at the heart, green round it, a lumpy edge, and a jet straight out of it
        vec3 dd = normalize(uDiscDir); vec3 ax = normalize(cross(dd, vec3(0.0, 1.0, 0.0))), ay = cross(ax, dd);
        float dz = dot(d, dd);
        if(dz > 0.0){ vec2 q = vec2(dot(d, ax), dot(d, ay)) / max(uDiscSize, 0.001); q.y *= 2.1; float r = length(q), an = atan(q.y, q.x);
          float edge = 1.0 + (n2(vec2(an * 3.0, uT * 0.05)) - 0.5) * 0.25;
          float swirl = fract(r * 4.0 - an * 0.35 + uT * 0.04);
          vec3 dc = mix(vec3(0.98, 0.94, 0.2), vec3(0.42, 0.78, 0.28), smoothstep(0.25, 0.8, r));
          dc = mix(dc, dc * 1.2 + 0.08, smoothstep(0.0, 0.04, swirl) * (1.0 - smoothstep(0.08, 0.13, swirl)) * 0.6);
          float out1 = smoothstep(edge * 1.04, edge, r), out2 = smoothstep(edge * 1.32, edge * 1.24, r) * (1.0 - out1);
          // at the top of the Sky Beam the disc bursts: flat rays turning slowly behind it, and a ripple of light going out
          if(uDiscBurst > 0.001){ float rays = smoothstep(0.46, 0.5, abs(fract(an * 1.9099 + uT * 0.035) - 0.5) * 2.0 * 0.5 + 0.25), reach = 1.0 + 3.4 * uDiscBurst;
            col = mix(col, mix(vec3(0.99, 0.88, 0.34), vec3(0.4, 0.82, 0.56), smoothstep(1.1, reach, r)), rays * smoothstep(reach, 1.0, r) * 0.5 * uDiscBurst * uDiscK);
            float rr0 = 1.15 + 2.7 * uDiscRing; col = mix(col, vec3(1.0, 0.97, 0.8), smoothstep(0.1, 0.03, abs(r - rr0)) * (1.0 - uDiscRing) * step(0.001, uDiscRing) * 0.85 * uDiscK); }
          col = mix(col, vec3(0.22, 0.55, 0.62), out2 * 0.7 * uDiscK);
          col = mix(col, dc, out1 * uDiscK);
          col = mix(col, vec3(1.0, 0.25, 0.2), smoothstep(0.08, 0.04, r) * uDiscK);
          vec2 jq = vec2(dot(d, ax), dot(d, ay)) / max(uDiscSize, 0.001); float jet = smoothstep(0.05, 0.0, abs(jq.x + jq.y * 0.12)) * smoothstep(0.0, 0.1, -jq.y) * smoothstep(3.5, 0.5, -jq.y);
          col = mix(col, vec3(1.0, 0.95, 0.82), jet * 0.85 * uDiscK); }
        // sparkles
        float st = sparkle(d, 60.0, 0.975) + sparkle(d, 130.0, 0.985) * 0.8;
        col = mix(col, vec3(1.0, 0.96, 0.9), st * uStars * smoothstep(-0.05, 0.2, el));
        // Broken dry-brush edges sweep over the horizon between palettes.
        if(uCurtain > .001){
          float stroke = el*36. + 1.6*sin(az*3.+uT*.22) + .4*sin(az*11.);
          float ink = smoothstep(.16,.84,fract(stroke)) * n2(vec2(floor(stroke),az*7.));
          float wash = uCurtain*(1.-uCurtain);
          col = mix(col, uFog, uCurtain*.92);
          col = mix(col, uRim, wash*ink*1.35);
        }
        col += uFlash;
        col += (pgHash(gl_FragCoord.xy + floor(uT * 12.0) * 17.0) - 0.5) * 0.028 * uGrain;
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }`});
  const sky = new T.Mesh(new T.SphereGeometry(3000, 48, 24), skyMat); sky.frustumCulled = false; sky.renderOrder = -10;

  /* far silhouettes: a ring of flat shapes round a place, its top drawn by a profile (spires, mesas, jungle, city...). Lighter with distance comes from the colour. */
  function silhouette(radius, colour, top, seed){
    const n = 220, pos = [], idx = [];
    for(let i = 0; i <= n; i++){ const a = i / n * Math.PI * 2, h = top(a, seed); const x = Math.sin(a) * radius, z = Math.cos(a) * radius; pos.push(x, -80, z, x, h, z); if(i < n){ const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
    const m = new T.Mesh(g, new T.ShaderMaterial({side: T.DoubleSide, toneMapped: false, depthWrite: false, uniforms: Object.assign({}, U, {uC: {value: new T.Color(colour)}}),
      vertexShader: 'varying float vY; void main(){ vY = position.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform vec3 uC, uFog; uniform float uCurtain, uT, uGrain, uFlash; varying float vY; ${GRAIN}
        void main(){ vec3 col = mix(uC, uFog, uCurtain * 0.95); col += uFlash; col += (pgHash(gl_FragCoord.xy + floor(uT * 12.0) * 17.0) - 0.5) * 0.028 * uGrain; gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
        }`}));
    m.frustumCulled = false; m.renderOrder = -5; m.userData.colour = m.material.uniforms.uC.value; return m;
  }

  /* Profiles for the silhouette tops. h(a): height in metres at angle a. */
  const hs = (x) => { const s = Math.sin(x * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
  const vn = (x) => { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return hs(i) * (1 - u) + hs(i + 1) * u; };
  const PROFILES = {
    city: (a, s) => { const k = Math.floor(a * 60 + s * 7); const b = hs(k); return 40 + b * 90 + (b > 0.85 ? 80 : 0); },
    rocks: (a, s) => 60 + vn(a * 9 + s) * 120 + vn(a * 31 + s) * 30,
    spires: (a, s) => { const k = a * 26 + s; const f = k - Math.floor(k); const b = hs(Math.floor(k)); return 50 + vn(a * 5 + s) * 60 + Math.max(0, 1 - Math.abs(f - 0.5) * (5 + b * 6)) * (60 + b * 110); },
    jungle: (a, s) => 70 + Math.abs(Math.sin(a * 22 + s)) * 50 + vn(a * 14 + s) * 60,
    clouds: (a, s) => 30 + Math.abs(Math.sin(a * 11 + s)) * 90 + Math.abs(Math.sin(a * 29 + s * 2)) * 40,
    mesas: (a, s) => { const v = vn(a * 7 + s); return 40 + (v > 0.55 ? 140 + vn(a * 40) * 20 : v * 70); },
    forest: (a, s) => { const k = a * 70 + s; const f = k - Math.floor(k); return 60 + vn(a * 6 + s) * 40 + (f < 0.18 ? 90 + hs(Math.floor(k)) * 120 : 0); },
    flat: () => -20
  };
  return {U, painted, sky, skyMat, silhouette, PROFILES};
}

/* Blend two palettes into the shared uniforms (k from a to b). */
export function applyPalette(T, U, a, b, k, tmp){
  const set = (u, x, y) => { u.value.set(x); if(y !== x){ tmp.set(y); u.value.lerp(tmp, k); } };
  const lin = (x, y) => x + (y - x) * k;
  set(U.uShade, a.shade, b.shade); set(U.uLit, a.lit, b.lit); set(U.uRim, a.rim, b.rim); set(U.uFog, a.fog, b.fog);
  set(U.uSky0, a.sky0, b.sky0); set(U.uSky1, a.sky1, b.sky1); set(U.uSun, a.sun, b.sun); set(U.uRing, a.ring, b.ring); set(U.uCloud, a.cloud, b.cloud);
  U.uStars.value = lin(a.stars, b.stars); U.uFogNear.value = lin(a.fogNear, b.fogNear); U.uFogFar.value = lin(a.fogFar, b.fogFar); U.uSunSize.value = lin(a.sunSize, b.sunSize);
  const az = lin(a.sunDir[0], b.sunDir[0]) * Math.PI / 180, el = lin(a.sunDir[1], b.sunDir[1]) * Math.PI / 180;
  return {az, el, disc: lin(a.disc, b.disc)};
}
