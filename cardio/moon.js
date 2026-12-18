/* The Moon of Prism Run: to scale beside the living Earth (0.2727 of its radius), going round it.
   The ball is drawn from two NASA Lunar Reconnaissance Orbiter maps (cardio/earth/moon-color.jpg and moon-relief.jpg, public domain, see CREDITS.txt):
   the colour of the ground, and the slope of the ground, so every crater wall catches or loses the sun and the relief is strongest along the
   line between day and night. The phase is real: one sun lights the Earth and the Moon. The same face is always turned to the Earth. The night
   side is lit faintly blue by the Earth. Should an orbit take it through the Earth's shadow, it turns copper red there.
   makeMoon({T, R, radius, center, dist, period, normal, sunDir, earthR, at0}) gives {group, radius, pos, loaded, hide(h), update(t, cam), dispose()}.
   The distance is not to scale: at the true 60 Earth radii it would be a dot. */
export function makeMoon({T, R, radius, center, dist, period, normal, sunDir, earthR, at0}){
  const TAU = Math.PI * 2, group = new T.Group(); group.visible = false;
  const base = new URL('./earth/', import.meta.url).href, load = new T.TextureLoader();
  let left = 2, loaded = false, hidden = false;
  const ready = tex => { try{ R.initTexture(tex); }catch(e){} if(--left === 0){ loaded = true; group.visible = !hidden; } };
  const col = load.load(base + 'moon-color.jpg', ready), rel = load.load(base + 'moon-relief.jpg', ready);
  col.colorSpace = T.SRGBColorSpace; rel.colorSpace = T.NoColorSpace; for(const t of [col, rel]){ t.wrapS = T.RepeatWrapping; t.anisotropy = 4; }
  const U = {uCol: {value: col}, uRel: {value: rel}, uSun: {value: new T.Vector3().copy(sunDir).normalize()}, uEarth: {value: new T.Vector3().copy(center)}, uEarthR: {value: earthR}, uShine: {value: 0.5}, uSat: {value: 2.3}};
  const mat = new T.ShaderMaterial({uniforms: U,
    vertexShader: `varying vec2 vUv; varying vec3 vN; varying vec3 vW; varying vec3 vE; varying vec3 vNo;
      void main(){ vUv = uv; vec3 n = normalize(position), e = cross(vec3(0.0, 1.0, 0.0), n); e = length(e) < 0.001 ? vec3(1.0, 0.0, 0.0) : normalize(e); mat3 m = mat3(modelMatrix);
        vN = normalize(m * n); vE = normalize(m * e); vNo = normalize(m * cross(n, e)); vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform sampler2D uCol, uRel; uniform vec3 uSun, uEarth; uniform float uEarthR, uShine, uSat; varying vec2 vUv; varying vec3 vN; varying vec3 vW; varying vec3 vE; varying vec3 vNo;
      void main(){ vec3 Ng = normalize(vN), L = normalize(uSun), V = normalize(cameraPosition - vW), tx = texture2D(uRel, vUv).rgb;
        // the slope of the ground tips the normal east and north; toward the poles the map is stretched, so the tip is eased there
        vec2 sl = clamp((tx.rg - 0.5) * 3.6, -0.92, 0.92) * smoothstep(1.0, 0.9, abs(vUv.y * 2.0 - 1.0)); sl *= min(1.0, 0.95 / max(length(sl), 0.001)); vec3 N = normalize(Ng * sqrt(max(0.05, 1.0 - dot(sl, sl))) + normalize(vE) * sl.x + normalize(vNo) * sl.y);
        vec3 alb = texture2D(uCol, vUv).rgb; float g = dot(alb, vec3(0.3, 0.59, 0.11)); alb = max(mix(vec3(g), alb, uSat), 0.0) * 1.3;   // the faint colours of the rock, brought out: rusty highlands, blue-grey seas of lava
        float mg = dot(Ng, L), m0 = max(dot(N, L), 0.0), mv = max(dot(N, V), 0.04);
        // moon dust sends light back the way it came, so the full Moon is as bright at the edge as in the middle; low ground goes dark first as the sun sets on it
        float lit = mix(m0, 2.0 * m0 / (m0 + mv), 0.4) * smoothstep(-0.03, 0.07, mg) * smoothstep(-0.02, 0.2, mg + (tx.b - 0.42) * 0.3);
        // through the Earth's shadow: dim and copper red
        vec3 re = vW - uEarth; float al = dot(re, L), um = al < 0.0 ? 1.0 - smoothstep(uEarthR * 0.82, uEarthR * 1.08, length(re - L * al)) : 0.0;
        vec3 sun = mix(vec3(1.12, 1.07, 1.0), vec3(0.34, 0.07, 0.025), um);
        // the night side: lit by the Earth, most when the Earth is full in the Moon's sky
        vec3 toE = normalize(uEarth - vW); float es = max(dot(Ng, toE), 0.0) * uShine * (1.0 - um);
        vec3 c = alb * (sun * lit * 1.5 + vec3(0.07, 0.11, 0.2) * es + 0.004);
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`});
  const ball = new T.Mesh(new T.SphereGeometry(radius, 96, 64), mat); group.add(ball);
  // a soft glow round the lit Moon
  const glowTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, 'rgba(255,255,255,0.9)'); gr.addColorStop(0.3, 'rgba(255,255,255,0.55)'); gr.addColorStop(0.42, 'rgba(255,255,255,0.2)'); gr.addColorStop(0.7, 'rgba(255,255,255,0.04)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t; })();
  const glow = new T.Sprite(new T.SpriteMaterial({map: glowTex, color: 0xcfe0ff, transparent: true, opacity: 0.2, blending: T.AdditiveBlending, depthWrite: false})); glow.scale.setScalar(radius * 6.2); group.add(glow);
  // the orbit: a circle round the Earth in the plane with this normal; the same way round as the Earth turns
  const N = new T.Vector3().copy(normal).normalize(), A = new T.Vector3(), B = new T.Vector3(), X = new T.Vector3(), Z = new T.Vector3(), M = new T.Matrix4(), tmp = new T.Vector3();
  A.set(1, 0, 0).addScaledVector(N, -N.x).normalize(); B.crossVectors(A, N).normalize();   // A, B span the plane; A to B is anticlockwise seen from the normal's side
  const pos = group.position;
  const O = {at0: at0 || 0};
  function place(t){ const a = O.at0 + TAU * t / period; pos.copy(center).addScaledVector(A, Math.cos(a) * dist).addScaledVector(B, -Math.sin(a) * dist);
    // local +x (the middle of the map, the near side) faces the Earth; north is the orbit's normal
    X.copy(center).sub(pos).normalize(); Z.crossVectors(X, N).normalize(); M.makeBasis(X, N, Z); ball.quaternion.setFromRotationMatrix(M); }
  place(0);
  return {group, radius, pos, uniforms: U, get at0(){ return O.at0; }, set at0(v){ O.at0 = v; },
    get loaded(){ return loaded; },
    hide(h){ hidden = !!h; group.visible = loaded && !hidden; },
    update(t, cam){ place(t); tmp.copy(center).sub(pos).normalize(); U.uShine.value = 0.5 - 0.5 * tmp.dot(U.uSun.value);
      if(cam){ tmp.copy(cam.position).sub(pos).normalize(); glow.material.opacity = 0.05 + 0.2 * Math.max(0, 0.5 + 0.5 * tmp.dot(U.uSun.value)); } },
    dispose(){ col.dispose(); rel.dispose(); glowTex.dispose(); mat.dispose(); ball.geometry.dispose(); glow.material.dispose(); }};
}
