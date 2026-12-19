import {landmarks} from './circuit-landmarks.js';
import {rareEncounters} from './rare-encounters.js';
import {lapScenery} from './lap-scenery.js';

// Each view has its own wind, light and moving foreground. World coordinates keep
// the field steady through camera cuts, banked bends and first-person views.
const clamp=x=>Math.min(1,Math.max(0,x));
const ease=x=>{x=clamp(x);return x*x*(3-2*x);};
const band=(x,a,b,w)=>ease((x-a)/w)*ease((b-x)/w);
const profiles={
  row:{colors:[0xffd48a,0x91e1ff,0xff6638,0x97ffce],cross:[314,438]},
  bike:{colors:[0x75eaff,0xcd80ff,0xff965c,0x5bffb3],cross:[1695,1910]},
  hyper:{colors:[0xffc36b,0x91e2ff,0xff7950,0xb7ffaf],cross:[9100,12600]},
  painted:{colors:[0xffbb62,0xffaa46,0xc4faff,0xff83ab],cross:[2030,2280]},
  fathom:{colors:[0x80faff,0x77aaff,0x50ffba,0xb998ff],cross:[7150,8000]}
};
export function makeWeather(T,S){
  const views=new WeakMap();
  // One roll per ride. The migration is exceptional once every twelve laps,
  // including a chance to see it during a single-lap workout.
  let start,seed;
  return function weather(scene,cam,st,dt,position,speed,options={}){
    if(start!==S.ride || seed===undefined){ start=S.ride; seed=Math.floor(Math.random()*120000); }
    let layer=views.get(scene);
    if(!layer){ layer=build(T,scene); views.set(scene,layer); }
    const key=({prismduo:'bike',duohd:'hyper',emberduo:'row'})[S.mode]||S.mode;
    if(!profiles[key])return;
    if(layer.failed)return;
    try{
      layer.step(key,S,cam,st,S.ride?.pAt?0:dt,position,speed,seed,options);
    }catch(error){
      layer.failed=true;
      layer.group.visible=false;
      console.error('Circuit scenery disabled for this course',error);
    }
  };
}

function build(T,scene){
  const group=new T.Group();
  group.name='Local weather';
  scene.add(group);
  const color=new T.Color(), target=new T.Color(), origin=new T.Vector3();
  const weather={t:{value:0},tint:{value:color},origin:{value:origin},wind:{value:new T.Vector3()},
    scale:{value:1},lengthK:{value:0},force:{value:0},strength:{value:0},brush:{value:0}};
  const seeds=[];
  for(let i=0;i<1000;i++) seeds.push(Math.random(),Math.random(),Math.random());
  const field=new T.InstancedBufferGeometry();
  field.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,0,1,0],3));
  field.setAttribute('seed',new T.InstancedBufferAttribute(new Float32Array(seeds),3));
  const motes=new T.Mesh(field,new T.ShaderMaterial({
    uniforms:weather,transparent:true,depthWrite:false,side:T.DoubleSide,toneMapped:false,
    vertexShader:`
      attribute vec3 seed;
      uniform vec3 origin,wind;
      uniform float t,scale,lengthK,force,strength,brush;
      varying float alpha;
      void main(){
        vec3 box=vec3(54.,27.,54.)*scale;
        vec3 drift=wind+vec3(sin(t+seed.x*60.),.45*cos(t+seed.z*50.),cos(t*.7+seed.y*30.));
        vec3 p=mod(seed*box+drift-origin+.5*box,box)-.5*box;
        float rangeK=length(p/box);
        float push=force*(1.-smoothstep(0.,6.*scale,length(p)));
        p+=normalize(p+.001)*push*3.5;
        vec4 v=viewMatrix*vec4(p+origin,1.);
        float size=(.02+.046*seed.y)*scale;
        vec2 dir=vec2(cos(t+seed.x*33.),sin(t+seed.x*33.));
        dir=normalize(mix(dir,vec2(.24,-1.),lengthK));
        v.xy+=size*(dir*position.y*(1.35+lengthK*8.+brush*2.)+vec2(dir.y,-dir.x)*position.x*(.52+.65*brush));
        alpha=strength*(.32+.66*seed.x)*(1.-smoothstep(.32,.5,rangeK))*smoothstep(1.8,5.,-v.z);
        gl_Position=projectionMatrix*v;
      }`,
    fragmentShader:`
      uniform vec3 tint; varying float alpha;
      void main(){
        gl_FragColor=vec4(tint,alpha);
        #include <colorspace_fragment>
      }`
  }));
  motes.frustumCulled=false; group.add(motes);

  // Wide translucent curtains stand in the scene behind the subjects. Their
  // edges travel independently to suggest shafts of light, mist or solar wind.
  const veil=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    uniforms:{...weather,sky:{value:0},sea:{value:0},intensity:{value:0}},
    transparent:true,depthWrite:false,side:T.DoubleSide,toneMapped:false,
    vertexShader:`
      varying vec2 v;
      void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`
      varying vec2 v; uniform float t,sky,sea,intensity,brush; uniform vec3 tint;
      void main(){
        float x=v.x*24.+t*.11;
        float bend=sin(x*.66)+.43*sin(x*1.42+t*.16);
        float d=v.y-.57-.05*bend;
        float ribbons=exp(-abs(d)*20.)*(.55+.45*sin(x*8.+d*4.));
        float beams=pow(.5+.5*sin(x*2.6+v.y*10.+sin(x*1.6)),4.)*smoothstep(.28,.84,v.y);
        float haze=exp(-abs(v.y-.46-.02*bend)*14.)*(.5+.4*sin(x*.87));
        float paint=sin(v.y*94.+bend*2.+sin(x*.6)+t*.6);
        float a=mix(haze*.55+beams*.54,ribbons+.32*beams,sky)+sea*.55*beams;
        a+=brush*haze*smoothstep(.37,.63,paint)*.64;
        a*=smoothstep(0.,.22,min(v.x,1.-v.x))*smoothstep(0.,.12,min(v.y,1.-v.y));
        gl_FragColor=vec4(tint,intensity*a);
        #include <colorspace_fragment>
      }`
  }));
  group.add(veil);
  const flock=migration(T,group);
  const encounter=rareEncounters(T,group);
  const trails=twins(T,group);
  const times=[0,0], phases=[0,0],pulses=[0,0],fronts=[0,0];
  const offsets=[new T.Vector3(),new T.Vector3()];
  const breeze=new T.Vector3();
  let animate, evolve;
  function step(key,S,cam,st,dt,pos,speed,seed,opt){
    const config=profiles[key], view=opt.view||0;
    const t=times[view]+=dt, s=st.s, lap=st.lap;
    animate??=landmarks(T,group,key,opt);
    animate(s,t,lap,opt);
    // Offset the special visitor by half a cycle from the mass migration.
    const sighting=encounter(S.mode,st,t,seed,opt);
    if(S.circ && !view)S.circ.sighting=sighting;
    const season=key==='row' && lap>3 ? (seed+lap*7+Math.floor(s/(opt.length||1)*4))%4 : (lap-1)%4;
    const rare=(seed+lap)%12===0;
    const sea=key==='fathom', space=key==='bike', fast=key==='hyper', paint=key==='painted';
    const rain=key==='row'&&s<210&&season===1 || fast&&s>7780&&s<13100&&season!==0;
    const dust=fast&&s>16800&&s<26600;
    const dark=sea&&s>6000&&s<13280;
    const inside=opt.enclosed||fast&&s>13200&&s<16800;
    const v=clamp(speed/(fast?118:sea?29:key==='row'?5:9));
    const swell=.5+.5*Math.sin(t*.17+seed+s*(fast?.0009:.012));
    const arrival=opt.edge==null?0:1-ease(opt.edge/(fast?300:sea?100:23));
    const front=fronts[view]=Math.max(arrival,fronts[view]-dt*.6);
    const together=opt.partner&&pos.distanceToSquared(opt.partner)<625?opt.link:0;
    target.set(rain?0xa1daff:dust?0xffad59:dark?0x40ffca:opt.frost?0x98faff:
      key==='row'&&s>240&&s<1040?0xff8140:config.colors[season]);
    if(times[view]===dt || opt.split) color.copy(target);
    else color.lerp(target,1-Math.exp(-dt*1.5));
    weather.t.value=t;
    origin.copy(pos);
    weather.scale.value=fast?2.6:sea?1.55:1;
    pulses[view]=opt.stroke?1:Math.max(0,pulses[view]-dt*1.8);
    weather.force.value=v+(opt.boost?1:0)+pulses[view];
    weather.brush.value=paint?1:0;
    // Integrate velocity so a weather change never teleports a long-running field.
    breeze.set(sea?.82:2.1+swell*2,rain?-15:sea?.36:space?.06:inside?.55:-1.35,space?2.4:.6);
    if(paint&&season===1)breeze.y=1.7;
    if(paint&&season===2)breeze.set(1.1,-2.6,.4);
    weather.wind.value.copy(offsets[view].addScaledVector(breeze,dt));
    weather.lengthK.value=rain?1:fast?.33:0;
    weather.strength.value=(opt.low?.56:.86)*(.48+.49*swell+.22*front+.21*together);
    field.instanceCount=Math.min(1000,Math.floor((opt.low?280:680)*(rain?1.4:1)*(.63+.16*season)));
    const u=veil.material.uniforms;
    u.sky.value=space||opt.frost?1:0; u.sea.value=sea?1:0;
    u.intensity.value=(inside?.08:.16+.14*swell+.14*front+.06*together)*(dark?.58:1);
    const depth=fast?155:sea?40:space?105:61;
    veil.quaternion.copy(cam.quaternion);
    veil.position.set(0,0,-depth).applyQuaternion(cam.quaternion).add(cam.position);
    veil.scale.set(depth*Math.max(1.6,cam.aspect*1.15),depth*1.25,1);
    // These palettes are rebuilt by the course each frame, before this pass.
    if(opt.palette){
      const u=opt.palette;
      u.uSky0.value.lerp(color,.065+.085*swell);
      u.uFog.value.lerp(color,.08+.09*front);
      u.uLit.value.lerp(color,.24);
      u.uWindOrigin.value.copy(pos);
      u.uGust.value=v;
    }
    if(opt.sun){
      opt.sun.intensity*=1-(rain?.41:dust?.22:.1)*swell;
      opt.sun.color.lerp(color,.16*swell);
    }
    if(space){
      opt.solar.intensity=2.2+.52*swell+.35*together;
      opt.solar.color.setHex(0xffe2b0).lerp(color,.31*swell);
    }
    const effort=clamp(v+.45*(opt.boost?1:0));
    phases[view]+=dt*(.9+effort*2.5);
    trails(pos,opt.partner,phases[view],together,effort);
    const [a,b]=config.cross;
    flock(key,(s-a)/(b-a),t,rare,season,opt.at,a,b,color,seed);
    if(key!=='row'){
      evolve??=lapScenery(T,group,key);
      evolve(scene,st,t,opt);
    }
  }
  return {step,group};
}

// A swept wing with a long tail. The outer panels flex about the shoulders.
// Underwater it swims as a ray. In orbit the same panels become rigid solar sails.
function migration(T,group){
  const points=[],colors=[];
  function tri(a,b,c,k){
    points.push(...a,...b,...c);
    colors.push(k,k,k);
  }
  const nose=[0,.12,1.45],spine=[0,.36,0],tail=[0,0,-1.15];
  for(const side of [-1,1]){
    const joint=[side,.03,.48],back=[side*.85,-.1,-.65],tip=[3.2*side,.22,-1.26];
    tri(nose,spine,joint,.4);tri(spine,joint,back,.22);tri(back,tail,spine,.32);
    tri(joint,tip,back,.12);tri(joint,tip,[side*1.8,.08,.12],1);
    tri(back,tail,[side*.19,0,-2.45],.6);
  }
  const geo=new T.InstancedBufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(points,3));
  geo.setAttribute('shade',new T.Float32BufferAttribute(colors,1));
  const flockSeeds=[];
  for(let i=0;i<41;i++) flockSeeds.push(i,Math.sin(i*44.3),Math.cos(i*17.83));
  geo.setAttribute('bird',new T.InstancedBufferAttribute(new Float32Array(flockSeeds),3));
  const u={clock:{value:0},span:{value:0},hue:{value:new T.Color()},flex:{value:0},alpha:{value:0},rare:{value:0}};
  const mesh=new T.Mesh(geo,new T.ShaderMaterial({
    uniforms:u,side:T.DoubleSide,transparent:true,depthWrite:false,toneMapped:false,
    vertexShader:`
      attribute float shade;attribute vec3 bird;
      varying float light;
      uniform float clock,span,flex,rare;
      void main(){
        float i=bird.x,phase=clock+bird.y*4.;
        vec3 p=position;
        float chief=1.-step(.5,i);
        p.y+=flex*(.6*sin(phase)*max(0.,abs(p.x)-.72)+.14*cos(phase)*p.z);
        p*=span*mix(.38+.1*bird.y,1.+rare*2.2,chief);
        p+=vec3(bird.y*(4.+i*.48),bird.z*2.1+sin(phase*.41),-i*1.16)*(1.-chief);
        light=shade;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      varying float light;uniform vec3 hue;uniform float alpha;
      void main(){
        gl_FragColor=vec4(mix(vec3(.009,.012,.058),hue,light*light),alpha);
        #include <colorspace_fragment>
      }`
  }));
  mesh.frustumCulled=false;group.add(mesh);
  return (key,x,t,rare,season,at,a,b,color,seed)=>{
    mesh.visible=x>0&&x<1;
    if(!mesh.visible) return;
    const fast=key==='hyper',sea=key==='fathom',space=key==='bike';
    const height=fast?5:sea?4:space?5:key==='painted'?9:7;
    const width=fast?86:sea?16:34;
    const side=(seed%2?1:-1)*(season%2?1:-1);
    const off=side*width*(1-2*x);
    const s=a+(b-a)*x+(fast?73:sea?34:38);
    const q=at(s,off,height+Math.sin(x*Math.PI)*3,{}), next=at(s+3,off-side*4,height,{});
    mesh.position.set(q.x,q.y,q.z); mesh.lookAt(next.x,next.y+Math.sin(x*Math.PI)*3,next.z);
    u.hue.value.copy(color);u.span.value=fast?2.5:sea?1.35:space?2:1.08;
    u.flex.value=space?0:sea?.49:1;
    u.clock.value=t*(sea?1.2:fast?4:2.6);u.rare.value=rare?1:0;
    u.alpha.value=band(x,0,1,.19)*.96;
    geo.instanceCount=rare?41:5+season*4;
  };
}

// Two strands twist around the line between nearby partners, leaving both
// silhouettes clear. In a race the strands flare only during a close pass.
function twins(T,group){
  const count=72,positions=new Float32Array(count*6),colors=new Float32Array(count*6);
  const geometry=new T.BufferGeometry();
  const attr=new T.BufferAttribute(positions,3);
  geometry.setAttribute('position',attr);
  for(let i=0;i<count*2;i++){
    colors.set(i%2?[1,.35,.12]:[.12,.86,1],i*3);
  }
  geometry.setAttribute('color',new T.BufferAttribute(colors,3));
  const points=new T.Points(geometry,new T.PointsMaterial({size:.145,transparent:true,depthWrite:false,vertexColors:true,blending:T.AdditiveBlending}));
  points.frustumCulled=false; group.add(points);
  return (pos,other,t,link,effort)=>{
    points.visible=!!other&&link>.02&&pos.distanceToSquared(other)<625;
    if(!points.visible) return;
    points.material.opacity=link*(.4+.56*effort);
    for(let i=0;i<count;i++){
      const k=(i/count+t*.11)%1, a=k*13-t*3, r=.44*Math.sin(k*Math.PI);
      for(let j=0;j<2;j++){
        const sign=j?1:-1;
        attr.setXYZ(i*2+j,pos.x+(other.x-pos.x)*k+sign*r*Math.cos(a),
          pos.y+(other.y-pos.y)*k+.45+sign*r*Math.sin(a),pos.z+(other.z-pos.z)*k+sign*r*Math.cos(a));
      }
    }
    attr.needsUpdate=true;
  };
}
