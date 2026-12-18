/* Two of Prism Run's planets, drawn in their shaders (no pictures to load).
   makeGasGiant: the ringed planet of Ring Dive. Belts and pale zones that slide past each other at different speeds, curled where they meet,
   thin streaks inside each band, three oval storms, dusky poles, a soft edge of air, lightning on the night side (uFlash), and the shadow of
   the rings lying across the globe. Its rings are hundreds of ringlets with two gaps, tan inside and icy outside; the planet's shadow falls
   across them, and they ripple when a moon goes through (uWave).
   makeIceWorld: the frozen moon under the Aurora Climb. Bright plains, darker broken country with a rusty stain, long cracks at three sizes,
   and the sea underneath glowing through the widest cracks, most of all on the night side.
   Both are lit from one direction given in the world (sunDir). */
const GL_NOISE = `
  float h31(vec3 p){ p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
  float n3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(h31(i), h31(i + vec3(1, 0, 0)), f.x), mix(h31(i + vec3(0, 1, 0)), h31(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(h31(i + vec3(0, 0, 1)), h31(i + vec3(1, 0, 1)), f.x), mix(h31(i + vec3(0, 1, 1)), h31(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
  float fbm(vec3 p){ return 0.5 * n3(p) + 0.27 * n3(p * 2.07 + 7.3) + 0.15 * n3(p * 4.2 + 2.1) + 0.08 * n3(p * 8.6 + 5.7); }
  float fbm2(vec3 p){ return 0.62 * n3(p) + 0.38 * n3(p * 2.3 + 4.1); }`;
const END = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}';
const VS = 'varying vec3 vP; varying vec3 vN; varying vec3 vW; void main(){ vP = position; vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }';

export function makeGasGiant({T, radius, ringIn, ringOut, gap, sunDir, quat}){
  const sunL = new T.Vector3().copy(sunDir).normalize().applyQuaternion(new T.Quaternion().copy(quat).invert());   // the sun as the planet sees it (y is its pole)
  const f = x => x.toFixed(2);
  // how much ring there is at r from the middle: ringlets, a thin dusky inner ring, the wide gap and a narrow one
  const RING = `float h11(float x){ return fract(sin(x * 127.1) * 43758.5453); } float n1(float x){ float i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(h11(i), h11(i + 1.0), f); }
    float ringD(float r){ float x = (r - ${f(ringIn)}) / ${f(ringOut - ringIn)}; if(x < 0.0 || x > 1.0) return 0.0;
      float d = 0.58 + 0.42 * sin(x * 37.0) * sin(x * 91.0 + 1.3); d *= 0.55 + 0.45 * n1(x * 150.0); d *= 0.75 + 0.25 * n1(x * 520.0);
      d *= smoothstep(0.0, 0.03, x) * (1.0 - smoothstep(0.94, 1.0, x)) * mix(0.3, 1.0, smoothstep(0.02, 0.2, x));
      d *= 1.0 - 0.94 * smoothstep(${f(gap[0])}, ${f(gap[0] + 2)}, r) * (1.0 - smoothstep(${f(gap[1] - 2)}, ${f(gap[1])}, r));
      d *= 1.0 - 0.85 * smoothstep(0.765, 0.772, x) * (1.0 - smoothstep(0.79, 0.797, x));
      return clamp(d * 1.15, 0.0, 1.0); }`;
  const U = {uT: {value: 0}, uSun: {value: new T.Vector3().copy(sunDir).normalize()}, uSunL: {value: sunL}, uFlash: {value: 0}};
  const globe = new T.Mesh(new T.SphereGeometry(radius, 96, 64), new T.ShaderMaterial({uniforms: U, vertexShader: VS,
    fragmentShader: GL_NOISE + RING + `uniform float uT, uFlash; uniform vec3 uSun, uSunL; varying vec3 vP; varying vec3 vN; varying vec3 vW;
      vec3 ry(vec3 p, float a){ float c = cos(a), s = sin(a); return vec3(p.x * c + p.z * s, p.y, -p.x * s + p.z * c); }
      // an oval storm at (longitude, sine of latitude): how deep inside it this point is, and the angle round its middle
      vec2 storm(vec3 p, float lon0, float y0, float size){ float dl = mod(atan(p.z, p.x) - lon0 + 3.14159, 6.28318) - 3.14159, dx = dl * sqrt(max(0.0, 1.0 - p.y * p.y)) / (size * 1.9), dy = (p.y - y0) / size; return vec2(1.0 - smoothstep(0.55, 1.0, length(vec2(dx, dy))), atan(dy, dx) + length(vec2(dx, dy)) * 5.0); }
      void main(){ vec3 p = normalize(vP), N = normalize(vN), L = normalize(uSun), V = normalize(cameraPosition - vW); float y = p.y;
        float w = fbm2(vec3(p.x * 1.6, y * 4.0, p.z * 1.6)) - 0.5, bc = y * 7.0 + 1.6 * sin(y * 5.3 + 0.7) + w * 0.7;          // the bands: no two the same width, bent a little
        vec3 q = ry(p, uT * 0.012 * cos(bc * 3.14159) + uT * 0.004);                                   // each band drifts its own way
        float fine = fbm(vec3(q.x * 5.0, y * 44.0, q.z * 5.0)), curl = fbm(vec3(q.x * 13.0 + w * 4.0, y * 26.0 + fine * 2.0, q.z * 13.0));
        float b = 0.5 + 0.5 * sin(bc * 3.14159 + (fine - 0.5) * 1.6 + (curl - 0.5) * 0.9), edge = 1.0 - abs(2.0 * b - 1.0);
        float tone = n3(vec3(floor(bc * 0.5 + 0.25) * 7.3, 1.0, 2.0)), tone2 = n3(vec3(floor(bc * 0.5 + 0.75) * 3.9, 5.0, 1.0));           // each belt and each zone has its own colour
        vec3 belt = mix(mix(vec3(0.02, 0.14, 0.15), vec3(0.16, 0.2, 0.09), tone), mix(vec3(0.07, 0.36, 0.29), vec3(0.34, 0.4, 0.2), tone), fine);
        vec3 zone = mix(mix(vec3(0.42, 0.6, 0.4), vec3(0.62, 0.56, 0.36), tone2), mix(vec3(0.74, 0.8, 0.6), vec3(0.84, 0.76, 0.56), tone2), curl);
        vec3 col = mix(belt, zone, smoothstep(0.3, 0.7, b)) * (0.72 + 0.56 * fine);
        col = mix(col, vec3(0.92, 0.6, 0.26), smoothstep(0.5, 0.78, curl) * edge * 0.55);              // amber where belts and zones churn together
        col = mix(col, vec3(0.03, 0.24, 0.3), smoothstep(0.45, 0.72, fine) * (1.0 - edge) * smoothstep(0.5, 0.2, b) * 0.6);   // blue-green streaks in the belts
        // storms: one great amber oval and two pale ones, each with a spiral inside
        vec2 s1 = storm(q, 0.6, -0.36, 0.13), s2 = storm(q, 3.4, 0.3, 0.06), s3 = storm(q, -1.9, 0.52, 0.045);
        col = mix(col, mix(vec3(0.85, 0.36, 0.14), vec3(1.0, 0.78, 0.5), 0.5 + 0.5 * sin(s1.y - uT * 0.25)), s1.x * 0.92);
        col = mix(col, mix(vec3(0.95, 0.95, 0.82), vec3(0.6, 0.8, 0.6), 0.5 + 0.5 * sin(s2.y - uT * 0.3)), s2.x * 0.85);
        col = mix(col, mix(vec3(0.95, 0.95, 0.82), vec3(0.5, 0.75, 0.7), 0.5 + 0.5 * sin(s3.y - uT * 0.3)), s3.x * 0.85);
        col = mix(col, vec3(0.03, 0.13, 0.2) * (0.7 + 0.6 * curl), smoothstep(0.72, 0.95, abs(y)));    // dusky poles
        // light: a soft line between day and night, darker toward the edge, and the shadow of the rings
        float d = dot(N, L), day = smoothstep(-0.12, 0.75, d), nv = max(dot(N, V), 0.0), sh = 0.0;
        if(abs(uSunL.y) > 0.001){ float t = -vP.y / uSunL.y; if(t > 0.0) sh = ringD(length(vP.xz + uSunL.xz * t)); }
        col *= (0.035 + 1.05 * day * (1.0 - 0.72 * sh)) * (0.55 + 0.45 * pow(nv, 0.45)) * mix(vec3(1.0, 0.74, 0.5), vec3(1.0), smoothstep(0.0, 0.5, d));
        col += vec3(0.3, 0.9, 0.62) * pow(1.0 - nv, 3.5) * (0.06 + 0.5 * day);                          // the air at the edge
        // lightning: cloud tops lit from inside on the night side
        float bolt = smoothstep(0.78, 0.9, n3(vP * 0.08 + vec3(floor(uT * 7.0)))) * (1.0 - smoothstep(0.0, 0.25, d)) * uFlash; col += vec3(0.7, 0.85, 1.0) * bolt * 1.6;
        gl_FragColor = vec4(col, 1.0);` + END}));
  const ringU = {uT: U.uT, uWave: {value: 0}, uSunL: U.uSunL};
  const rings = new T.Mesh(new T.RingGeometry(ringIn, ringOut, 220, 2), new T.ShaderMaterial({transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: ringU,
    vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: RING + `uniform float uT, uWave; uniform vec3 uSunL; varying vec2 vP;
      void main(){ float r = length(vP), w = uWave * sin(r * 0.09 - uT * 2.2) * 2.0, d = ringD(r + w), x = (r - ${f(ringIn)}) / ${f(ringOut - ringIn)}; if(d < 0.004) discard;
        vec3 col = mix(vec3(0.66, 0.52, 0.36), vec3(0.98, 0.93, 0.76), smoothstep(0.05, 0.4, x)); col = mix(col, vec3(0.72, 0.9, 0.84), smoothstep(0.55, 1.0, x)); col *= 0.62 + 0.5 * d + uWave * 0.12 * sin(r * 0.09 - uT * 2.2);
        // the planet's shadow lies across them
        vec3 p = vec3(vP.x, 0.0, -vP.y); float al = dot(p, uSunL), sh = al < 0.0 ? 1.0 - smoothstep(${f(radius * 0.97)}, ${f(radius * 1.04)}, length(p - uSunL * al)) : 0.0; col *= 1.0 - 0.88 * sh;
        // grains of ice catch the light
        col += vec3(1.0) * step(0.992, h11(floor(vP.x * 1.7) * 13.1 + floor(vP.y * 1.7) * 71.7 + floor(uT * 2.0) * 3.3)) * 0.5 * d * (1.0 - sh);
        gl_FragColor = vec4(col, min(1.0, d * 1.05));` + END}));
  rings.rotation.x = -Math.PI / 2; rings.renderOrder = 1;
  return {globe, rings, U, ringU};
}

export function makeIceWorld({T, radius, sunDir}){
  const U = {uT: {value: 0}, uSun: {value: new T.Vector3().copy(sunDir).normalize()}};
  const mesh = new T.Mesh(new T.SphereGeometry(radius, 96, 64), new T.ShaderMaterial({uniforms: U, vertexShader: VS,
    fragmentShader: GL_NOISE + `uniform float uT; uniform vec3 uSun; varying vec3 vP; varying vec3 vN; varying vec3 vW;
      float ridge(vec3 p, float e){ return pow(1.0 - abs(2.0 * n3(p) - 1.0), e); }
      void main(){ vec3 p = normalize(vP), N = normalize(vN), L = normalize(uSun), V = normalize(cameraPosition - vW);
        float a = fbm(p * 2.2), b = fbm(p * 6.0 + 3.0), broken = smoothstep(0.5, 0.64, fbm2(p * 1.4 + 9.0));
        vec3 col = mix(vec3(0.16, 0.36, 0.6), vec3(0.6, 0.74, 0.84), smoothstep(0.28, 0.72, a));                      // the plains: blue ice, whiter where it is fresh
        col = mix(col, mix(vec3(0.05, 0.14, 0.32), vec3(0.36, 0.19, 0.13), b), broken * 0.9);                        // broken country, stained rusty
        col *= 0.78 + 0.44 * fbm2(p * 26.0);                                                                        // the grain of the ice
        // cracks: three families of long lines that cross each other (each runs round its own axis, and each has its own part of the globe),
        // a net of smaller ones, hair cracks in the broken country
        vec3 wp = p + 0.3 * (vec3(n3(p * 1.7 + 1.0), n3(p * 1.7 + 5.0), n3(p * 1.7 + 9.0)) - 0.5);
        float l1 = ridge(vec3(dot(wp, vec3(0.62, 0.7, 0.35)) * 3.4, dot(wp, vec3(-0.75, 0.66, 0.0)) * 0.7, dot(wp, vec3(-0.23, -0.27, 0.93)) * 0.7), 9.0) * smoothstep(0.3, 0.55, n3(p * 1.2 + 11.0));
        float l2 = ridge(vec3(dot(wp, vec3(-0.5, 0.35, 0.79)) * 4.3 + 3.0, dot(wp, vec3(0.86, 0.3, 0.41)) * 0.8, dot(wp, vec3(-0.1, 0.89, -0.45)) * 0.8), 9.0) * smoothstep(0.3, 0.55, n3(p * 1.2 + 23.0));
        float l3 = ridge(vec3(dot(wp, vec3(0.15, -0.6, 0.78)) * 5.6 + 6.0, dot(wp, vec3(0.98, 0.17, -0.06)) * 0.9, dot(wp, vec3(-0.1, 0.78, 0.62)) * 0.9), 9.0) * smoothstep(0.3, 0.55, n3(p * 1.2 + 37.0));
        float c1 = max(l1, l2), c2 = max(l3, ridge(wp * 6.0 + 4.0, 11.0) * 0.7), c3 = ridge(wp * 15.0 + 8.0, 9.0) * (0.25 + 0.75 * broken);
        float crack = clamp(c1 + c2 * 0.8 + c3 * 0.5, 0.0, 1.0);
        col = mix(col, vec3(0.16, 0.06, 0.045), smoothstep(0.15, 0.7, crack) * 0.9);                                                          // dark, rusty lines
        col = mix(col, vec3(0.8, 0.88, 0.94), smoothstep(0.03, 0.12, c1) * (1.0 - smoothstep(0.12, 0.3, c1)) * 0.45);   // a bright ridge either side of the big ones
        col = mix(col, vec3(0.8, 0.86, 0.92), smoothstep(0.78, 0.96, abs(p.y)) * 0.6);                               // frost at the poles
        float d = dot(N, L), day = smoothstep(-0.1, 0.7, d), nv = max(dot(N, V), 0.0);
        vec3 lit = col * (0.03 + 0.56 * day) * mix(vec3(1.0, 0.8, 0.62), vec3(1.0), smoothstep(0.0, 0.45, d));
        lit += vec3(1.0, 0.97, 0.9) * pow(max(dot(N, normalize(L + V)), 0.0), 46.0) * 0.55 * day * (1.0 - crack);   // sun on smooth ice
        // the sea below shines up through the widest cracks; you see it best on the night side
        float glow = (pow(c1, 2.6) + pow(c2, 3.4) * 0.5) * (0.6 + 0.4 * sin(uT * 0.7 + a * 22.0));
        lit += vec3(0.08, 0.85, 1.0) * glow * (0.3 + 0.9 * (1.0 - day));
        lit += vec3(0.35, 0.75, 1.0) * pow(1.0 - nv, 4.0) * (0.08 + 0.5 * day);                                      // a breath of air at the edge
        gl_FragColor = vec4(lit, 1.0);` + END}));
  return {mesh, U};
}
