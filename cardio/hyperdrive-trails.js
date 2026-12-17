// Thin streaks of light that fly outward past the sides of the picture under boost (and in the warp).
// Drawn straight onto the screen in one pass: no camera, renderer or course state changes.
// They start outside the middle of the picture, so the rider and the road ahead stay clear.
// Feed a strength from 0 to 1 and the frame's seconds: trails.update(dt, strength).
export function makeSpeedTrails(T, scene, {cool = 0x7fe9ff, warm = 0xffb66a} = {}){
  const geometry = new T.InstancedBufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, -1, 1, 0, 1, 1, 0], 3));
  geometry.setIndex([0, 1, 2, 2, 1, 3]);
  const count = 72, seeds = new Float32Array(count * 4);
  // angles spread evenly (golden angle), the rest scattered so whole rings never pass at once
  for(let i = 0; i < count; i++) seeds.set([i * 2.399963, (i * 0.754878) % 1, (i * 0.56984) % 1, (i * 0.41421) % 1], 4 * i);
  geometry.instanceCount = count;
  geometry.setAttribute('seed', new T.InstancedBufferAttribute(seeds, 4));
  const power = {value: 0}, travel = {value: 0};
  const material = new T.ShaderMaterial({
    transparent: true, depthTest: false, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, fog: false,
    uniforms: {power, travel, cool: {value: new T.Color(cool)}, warm: {value: new T.Color(warm)}},
    vertexShader: `
      attribute vec4 seed;
      uniform float power, travel;
      varying vec2 strip;
      varying float strength, accent;
      void main(){
        float aspect = projectionMatrix[1][1] / projectionMatrix[0][0];
        vec2 dir = vec2(cos(seed.x), sin(seed.x));
        float u = fract(seed.y + travel * mix(.7, 1.3, seed.z));
        // distances in half-heights of the screen: the top and bottom edges are at 1, the sides at about 1.8
        float r0 = mix(.82, 2.1, u * u);
        float len = (.04 + .2 * power) * (.5 + seed.w) * (.5 + 1.2 * u);
        float r = r0 + len * position.y;
        vec2 p = dir * r + vec2(-dir.y, dir.x) * (.0018 + .0022 * seed.z) * (.6 + u) * position.x;
        gl_Position = vec4(p / vec2(aspect, 1.), 0., 1.);
        strip = position.xy;
        strength = power * smoothstep(.82, 1.05, r0) * smoothstep(0., .25, power - seed.w * .6);
        accent = step(.8, seed.z);
      }`,
    fragmentShader: `
      uniform vec3 cool, warm;
      varying vec2 strip;
      varying float strength, accent;
      void main(){
        float core = exp(-6. * strip.x * strip.x);
        float taper = smoothstep(0., .5, strip.y) * (1. - smoothstep(.85, 1., strip.y));
        gl_FragColor = vec4(mix(cool, warm, accent) * 1.5, core * taper * strength * .55);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const trails = new T.Mesh(geometry, material);
  trails.name = 'Hyperdrive peripheral trails';
  trails.frustumCulled = false;
  trails.renderOrder = 20;
  trails.visible = false;
  scene.add(trails);
  return {
    update(dt, intensity){
      const target = Math.max(0, Math.min(1, intensity));
      power.value += (target - power.value) * (1 - Math.exp(-dt * 5));
      trails.visible = power.value > 0.01;
      if(trails.visible) travel.value += dt * (0.5 + power.value * 1.1);
    },
    dispose(){
      scene.remove(trails);
      geometry.dispose();
      material.dispose();
    }
  };
}
