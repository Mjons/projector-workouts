import {smooth,clamp} from './circuit.js';
import {makeEarth} from './living-earth.js';
import {makeMoon} from './moon.js';
import {makeStation} from './space-station.js';

export const end=2932, L=3218, tau=Math.PI*2, radius=end/(tau*.75), circumference=radius*tau;
export const band=(s,a,b,w)=>smooth(a,a+w,s)*(1-smooth(b-w,b,s));
// The same number for the same place every time, so the far picture and the near town agree.
export const hash=(a,b=0)=>{
  let h=(Math.imul(Math.round(a),73856093)^Math.imul(Math.round(b),19349663))>>>0;
  h=Math.imul(h^h>>>15,0x85ebca6b)>>>0;h=Math.imul(h^h>>>13,0xc2b2ae35)>>>0;
  return ((h^h>>>16)>>>0)/4294967296;
};
const dayWalls=[0xffdcc1,0xfff1cb,0x9eddd6,0xf7b7a3,0xcfe3a8,0xf3d27a,0xbcd7f5,0xe9c4e6,0xfff7ea,0xf2a98a],
  dayRoofs=[0xe45b49,0x258490,0xe4a04b,0x7a5ea8,0x4f8f5b,0xc94f6d,0x3d6fb0,0x8a5a44],
  duskWalls=[0xf2a07c,0xe9c46a,0xf4d8b0,0xd98a8a,0xb9d3c2,0xf7b267,0xe7a6b8,0xfff0d6],
  nightWalls=[0x343472,0x44316a,0x205775,0x2a2f5e,0x4a2b5f,0x1f4a66,0x3b2a70],
  nightRoofs=[0x844885,0xa8456b,0x3e6fa8,0xb5653c,0x5a4aa8,0xb23a48],
  nightLights=[0xffb13e,0xffdfaf,0x7fe3ff,0xff8fc7,0xfff1b8];
const pick=(list,k)=>list[Math.min(list.length-1,Math.floor(k*list.length))];
export function ring(kit,scene){
  const {T,R}=kit, V=(...p)=>new T.Vector3(...p);
  function at(s,x=0,y=0){
    const a=s/radius,r=radius-y;
    return V(x,-r*Math.cos(a),-r*Math.sin(a));
  }
  const rim=s=>-51*band(s,1650,2520,270);
  const high=s=>36*band(s,1628,1921,145);
  const lower=s=>-23*band(s,1303,1628,72);
  const dark=s=>smooth(1450,1840,s)*(1-smooth(3550,circumference,s));
  // One coordinate system for the scenery, sky, movement and side-on map.
  function path(s,under=false){
    if(s<end)return {p:at(s,rim(s),high(s)+(under?lower(s):0)),a:s/radius};
    const k=clamp((s-end)/(L-end),0,1);
    const a=tau*(.75+.25*smooth(.31,.69,k)), climb=smooth(0,.44,k)-smooth(.56,1,k);
    return {p:at(a*radius,0,climb*(radius-19)),a};
  }
  const track={L,wrap:s=>(s%L+L)%L,ahead:(s,t)=>(t-s+L)%L,
    at(s){const {p}=path(s);const tangent=path(Math.min(L,s+.5)).p.sub(path(Math.max(0,s-.5)).p).normalize();
      return {x:p.z,z:-p.y,tx:tangent.z,tz:-tangent.y,rx:tangent.y,rz:tangent.z}}};
  let seed=531;
  const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  const sun=new T.DirectionalLight(0xffe4aa,2),fill=new T.AmbientLight(0xfff5ef,1.4);
  scene.add(sun,fill);
  const center=V(-1570,-30,1050),sunDir=V(.85,.48,-.25).normalize();
  const earth=makeEarth({T,R,radius:1160,quality:()=>kit.quality});
  earth.group.position.copy(center);earth.face(-32,25,center.clone().negate().normalize());
  const moon=makeMoon({T,R,radius:155,center,dist:1890,period:220,normal:V(.75,0,-.66).normalize(),sunDir,earthR:1160,at0:0});
  const station=makeStation({T,size:96,center,earthR:1160,alt:300,period:158,normal:V(.43,0,.90).normalize(),sunDir,at0:0});
  scene.add(earth.group,moon.group,station.group);
  const corona=new T.Mesh(new T.RingGeometry(1,1.13,128),new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,uniforms:{power:{value:0}},
    vertexShader:'varying float r; void main(){r=length(position.xy);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'varying float r;uniform float power;void main(){float k=exp(-24.*(r-1.));gl_FragColor=vec4(1.,.31+.65*k,.16+.42*k,k*power);}'
  }));scene.add(corona);
  // A fixed sun beyond the open side, with local light scattered by the glass.
  const glow=document.createElement('canvas');glow.width=glow.height=256;
  const brush=glow.getContext('2d'),halo=brush.createRadialGradient(128,128,0,128,128,128);
  for(const [k,c] of [[0,'#fffef1'],[.095,'#fffacf'],[.1,'#ffdf8c'],[.14,'#ffb54fae'],[.38,'#ff762e51'],[1,'#ff552000']])halo.addColorStop(k,c);
  brush.fillStyle=halo;brush.fillRect(0,0,256,256);
  const sunrise=new T.Sprite(new T.SpriteMaterial({map:new T.CanvasTexture(glow),transparent:true,depthWrite:false,blending:T.AdditiveBlending}));
  sunrise.scale.set(2900,2900,1);sunrise.position.set(950,600,-2620);scene.add(sunrise);
  const stars=[],colors=[];
  for(let i=0;i<9400;i++){
    const a=rand()*tau,b=i%3?rand()*2-1:.45*Math.sin(a*2)+(rand()+rand()-1)*.3;
    const h=Math.sqrt(1-b*b);stars.push(4300*h*Math.cos(a),4300*b,4300*h*Math.sin(a));
    const k=.18+rand()**3;colors.push(k*.75,k*.85,k);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(stars,3));g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  scene.add(new T.Points(g,new T.PointsMaterial({size:1.6,sizeAttenuation:false,vertexColors:true})));
  const dome=new T.Mesh(new T.SphereGeometry(5500,32,16),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,
    vertexShader:'varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec3 v;
      void main(){vec3 d=normalize(v);float f=d.y+.35*sin(d.z*5.+d.x*2.);
        float mist=exp(-abs(f)*4.)*(.55+.3*sin(d.z*17.+sin(24.*d.y)));
        float dawn=pow(max(0.,dot(d,normalize(vec3(.34,.3,-1.)))),3.);
        float filaments=sin(21.*f+sin(12.*d.z)+.3*sin(62.*d.y));
        vec3 c=vec3(.016,.03,.108)+mist*vec3(.17,.08,.27)+vec3(.03,.14,.24)*pow(max(0.,d.x),3.);
        c+=dawn*mix(vec3(.21,.33,.52),vec3(.83,.28,.18),exp(-abs(d.y-.28)*5.));
        c+=vec3(.11,.18,.29)*mist*filaments*filaments;
        gl_FragColor=vec4(c,1.);}`}));
  dome.renderOrder=-10;scene.add(dome);
  const basic=(color,opacity=1)=>new T.MeshBasicMaterial({color,side:T.DoubleSide,transparent:opacity<1,opacity,depthWrite:opacity===1});
  function strip(a,b,left,right,y,mat,step=4){
    const p=[],uv=[],idx=[],n=Math.ceil((b-a)/step);
    for(let i=0;i<=n;i++){
      const s=a+(b-a)*i/n;
      for(const [j,x] of [left,right].entries()){
        const v=at(s,typeof x==='function'?x(s):x,y(s,j));p.push(v.x,v.y,v.z);uv.push(j,i/n);
      }
      const k=i*2;if(i)idx.push(k-2,k-1,k,k,k-1,k+1);
    }
    const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(p,3));
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(idx);
    const m=new T.Mesh(geo,mat);scene.add(m);return m;
  }
  // Paint the far town once. Near blocks use the same footprints and colours.
  const canvas=document.createElement('canvas');canvas.width=512;canvas.height=4096;
  const ctx=canvas.getContext('2d'),sc=4096/circumference;
  ctx.translate(256,4096);ctx.scale(4,-sc);
  const parcels=[];
  for(let s=0;s<circumference;s+=4){
    ctx.fillStyle=s>978&&s<1303?'#208ead':s>620&&s<=978?'#86b44d':s<620?'#78bb72':s<1700?'#b47468':s>3550?'#565080':'#232b59';
    ctx.fillRect(-64,s,128,5);
    if(s>978&&s<1303)continue;
    for(const side of [-1,1]){
      if(s>1620&&s<2520&&side<0)continue;
      if(s%16===0)for(let i=0;i<3;i++){
        const x=side*(23+15*i+rand()*3),night=dark(s)>.45;
        if((s<144&&side<0&&i===0)||(s>620&&s<978))continue;
        let h=5+rand()*(night?27:12)+i*4;
        rand();
        // Every plot draws its own kind of building, footprint and colours.
        const id=s*8+i*2+(side>0?1:0),k=n=>hash(id,n),lantern=s>=1290&&s<1640&&!night;
        const u=k(1);
        const kind=night?(u<.3?'slab':u<.54?'stepped':u<.68?'spire':u<.87?'pagoda':'park')
          :lantern?(u<.56?'canal':u<.72?'shop':u<.86?'house':'park')
          :(u<.33?'house':u<.47?'villa':u<.6?(i?'tower':'house'):u<.67?'dome':u<.8?(i<2?'shop':'house'):'park');
        if(kind==='tower')h=13+k(2)*11+i*3;
        else if(kind==='house')h=5+k(2)*4.5;
        else if(kind==='villa')h=6.5+k(2)*4;
        else if(kind==='shop')h=4.2+k(2)*1.2;
        else if(kind==='dome')h=4.5+k(2)*2.5;
        else if(kind==='canal')h=8.5+k(2)*6;
        else if(kind==='pagoda')h=13+k(2)*9+i*3;
        else if(kind==='spire')h=Math.max(h,17+k(2)*8);
        const wide=kind==='canal'?12:kind==='tower'||kind==='spire'?7+k(3)*2:kind==='dome'?8.5+k(3)*3:8+k(3)*4;
        const len=kind==='tower'||kind==='spire'?7.5+k(4)*2.5:kind==='dome'?wide:9+k(4)*4;
        const wall=pick(night?nightWalls:lantern?duskWalls:dayWalls,k(5)),roof=pick(night?nightRoofs:dayRoofs,k(6));
        parcels.push({s:s+(k(7)-.5)*3,x:x+side*(k(8)-.3)*2.4,h,w:wide,len,kind,wall,roof,night,lantern,
          light:pick(nightLights,k(9)),id,row:i});
      }
      ctx.fillStyle=dark(s)>.5?'#ffac56':'#367251';ctx.fillRect(side*13,s,1.3,2);
    }
  }
  const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;
  // Bake tree canopies, long shadows, garden paths and night windows into the atlas.
  const css=c=>'#'+c.toString(16).padStart(6,'0');
  // Garden plots, paths and squares between the houses, so the far side is not a grid.
  for(let d=0;d<circumference;d+=16){
    if(d>965&&d<1303)continue;
    const night=dark(d)>.45;
    for(const side of [-1,1]){
      if(d>1620&&d<2520&&side<0)continue;
      const k=n=>hash(d*4+side,40+n);
      if(d>620&&d<978){
        // Orchard rows and the odd field of another crop.
        ctx.fillStyle=k(0)<.2?'#c9b458':k(0)<.35?'#5f9a45':'#7fae4a';ctx.fillRect(side*14,d-8,side*50,16);
        ctx.fillStyle='#3f8a4c';
        for(let j=0;j<3;j++)for(let e=-6;e<8;e+=5){ctx.beginPath();ctx.arc(side*(20+j*14),d+e,2.4,0,tau);ctx.fill();}
        continue;
      }
      ctx.fillStyle=night?'rgba(255,190,110,.20)':'rgba(255,244,214,.55)';
      ctx.fillRect(side*30.2,d-8,1.1,16);ctx.fillRect(side*45.6,d-8,1.1,16);
      if(k(1)<.3)ctx.fillRect(side*15,d+(k(2)-.5)*10,side*47,1.2);
      if(k(3)<.16){
        ctx.fillStyle=night?'#3a3468':k(4)<.5?'#e9d3a6':'#d7b98f';
        ctx.fillRect(side*(31.5+(k(5)<.5?0:15.3)),d-7,side*13,14);
      }
    }
  }
  for(const {x,s,h,w,len,night,roof,kind,light,id} of parcels){
    if(kind==='park'){
      ctx.fillStyle=night?'#274a5a':'#5fae63';ctx.beginPath();ctx.ellipse(x,s,6,7,0,0,tau);ctx.fill();
      ctx.fillStyle=night?'#4d7fd0':'#58c8e8';ctx.beginPath();ctx.ellipse(x+1,s-1,2.6,3.4,0,0,tau);ctx.fill();
      ctx.fillStyle=night?'#ffb65c':'#2f8d55';
      for(let j=0;j<4;j++){ctx.beginPath();ctx.arc(x+4.2*Math.cos(j*1.9+id),s+5*Math.sin(j*1.9+id),1.5,0,tau);ctx.fill();}
      continue;
    }
    const a=w/2,b=len/2;
    ctx.fillStyle='rgba(17,24,60,.27)';ctx.fillRect(x-a-1,s-b,w+2,len+h*.36);
    ctx.fillStyle=css(roof);ctx.fillRect(x-a,s-b,w,len);
    if(kind==='dome'){ctx.fillStyle=night?'#8fa0d8':'#f3f6ff';ctx.beginPath();ctx.ellipse(x,s,a*.8,b*.8,0,0,tau);ctx.fill();}
    if(kind==='villa'){ctx.fillStyle='#58c8e8';ctx.fillRect(x+a*.2,s+b*.25,a*.7,b*.7);}
    if(kind==='stepped'||kind==='pagoda'){ctx.fillStyle=css(light);ctx.fillRect(x-a*.45,s-b*.45,w*.45,len*.45);}
    ctx.fillStyle=night?css(light):'#ffc797';ctx.fillRect(x-a,s-b,w,1.3);
    for(let i=0;i<4;i++){
      if(night&&hash(id,60+i)<.3)continue;
      ctx.fillStyle=night?css(light):'#86c49d';ctx.fillRect(x-a,s+i*2-b+1,1.5,1.2);
    }
  }
  for(let d=0;d<circumference;d+=8){
    if(d>965&&d<1303||d>1620&&d<2520)continue;
    for(const side of [-1,1]){
      ctx.fillStyle='rgba(22,35,73,.29)';
      ctx.beginPath();ctx.ellipse(side*11, d+1, 2.1, 3,0,0,tau);ctx.fill();
      if(dark(d)>.5){ctx.fillStyle='#ffae44';ctx.fillRect(side*9,d,1.4,1.4);}
    }
  }
  const land=basic(0xffffff);land.map=tex;
  // Lawns are mottled, mown in stripes and dotted with small flowers close to the riders.
  const ground=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
      {
        vec2 m=vec2((vMapUv.x-.5)*128.,vMapUv.y*${circumference.toFixed(2)});
        vec2 cell=floor(m/7.),f=fract(m/7.);f=f*f*(3.-2.*f);
        #define DW(p) fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453)
        float n=mix(mix(DW(cell),DW(cell+vec2(1.,0.)),f.x),mix(DW(cell+vec2(0.,1.)),DW(cell+vec2(1.,1.)),f.x),f.y);
        float grass=smoothstep(.02,.12,diffuseColor.g-max(diffuseColor.r,diffuseColor.b));
        float stripe=step(.5,fract(m.x/5.2+.5*step(.5,fract(m.y/46.))));
        diffuseColor.rgb*=.9+.2*n+grass*(stripe-.5)*.07;
        float px=fwidth(m.y);
        vec2 dot2=floor(m*1.6);
        float r=DW(dot2+3.7);
        float bloom=step(.965,r)*grass*(1.-smoothstep(.06,.3,px))*step(length(fract(m*1.6)-.5),.33);
        diffuseColor.rgb=mix(diffuseColor.rgb,r>.99?vec3(1.,.55,.7):r>.978?vec3(1.,.9,.35):vec3(1.),bloom*.85);
      }`);
  };
  land.onBeforeCompile=ground;
  for(const [a,b] of [[0,1303],[1628,1760],[2329,circumference]]){const m=land.clone();m.map=tex;m.onBeforeCompile=ground;strip(a,b,-64,64,()=>-.36,m);}
  // Continuous UVs on separated portions of the same atlas.
  for(const m of scene.children.filter(o=>o.material?.map===tex)){
    const uv=m.geometry.attributes.uv,pos=m.geometry.attributes.position;
    for(let i=0;i<uv.count;i++){
      let a=Math.atan2(-pos.getZ(i),-pos.getY(i));if(a<0)a+=tau;uv.setY(i,a/tau);
    }
  }
  for(const [a,b,x,z] of [[1303,1628,-64,-6],[1303,1628,7,64],[1760,2329,9,64]]){
    const panel=strip(a,b,x,z,()=>-.36,land);
    const uv=panel.geometry.attributes.uv;
    for(let i=0;i<uv.count;i++)uv.setXY(i,((i%2?z:x)+64)/128,(a+(b-a)*uv.getY(i))/circumference);
  }
  const deck=basic(0x34426b),pale=basic(0xffebc1),glass=basic(0x51d7ff,.24);
  for(const side of [-1,1]){
    strip(0,circumference,side*64,side*64,(s,j)=>j*13,glass);
    if(side>0)strip(0,circumference,67,71,()=>24.95,basic(0x9da2cf));
    for(const h of [0,13])strip(0,circumference,side*64,side*64,(s,j)=>h+j*.18,basic(0x64dbff));
  }
  // The channel shimmers in local metres rather than stretching at the bends.
  const water=new T.ShaderMaterial({side:T.DoubleSide,transparent:true,depthWrite:false,uniforms:{time:{value:0},night:{value:0},boat:{value:V()},heading:{value:V()}},
    vertexShader:'varying vec3 p; void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}',
    fragmentShader:`varying vec3 p;uniform float time,night;uniform vec3 boat,heading;
      void main(){float u=p.x, v=p.y+p.z*.73;
        float f=sin(v*3.+time*2.+sin(u*2.))+sin(v*7.-time+sin(u*3.));
        vec3 c=mix(vec3(.035,.66,.77),vec3(.07,.22,.52),night);
        float aft=dot(boat-p,heading);
        float wake=abs(abs(boat.x-p.x)-.53-.15*aft-.09*f);
        float foam=(1.-smoothstep(.04,.27,wake))*smoothstep(.2,1.5,aft)*(1.-smoothstep(3.,17.,aft));
        float gleam=pow(.5+.5*sin(u*2.+.19*f),6.)*smoothstep(-.5,1.,f);
        c+=vec3(.46,.31,.16)*gleam+vec3(.61,.76,.72)*foam;
        gl_FragColor=vec4(c+vec3(.52,.38,.26)*smoothstep(1.32,2.,f),.78);}`});
  strip(978,1303,-64,64,()=>-.18,water);

  const asphalt=new T.ShaderMaterial({side:T.DoubleSide,
    vertexShader:'varying vec2 v;varying vec3 p;void main(){v=uv;p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}',
    fragmentShader:`varying vec2 v;varying vec3 p;
      void main(){
        float d=abs(v.x-.5)*2.,m=atan(-p.z,-p.y)*622.18;
        float shine=.5+.5*sin(m*.14+v.x*3.);
        vec3 c=mix(vec3(.16,.20,.34),vec3(.30,.38,.51),shine*.38+.32*d);
        c+=vec3(.05,.21,.24)*smoothstep(.77,1.,d);
        c+=vec3(.54,.62,.58)*step(.80,d)*step(d,.84)*step(.52,fract(m*.16));
        gl_FragColor=vec4(c,1.);
      }`});
  let upper,basement;
  function lanes(a,b,height,clear){
    const first=scene.children.length;
    const off=x=>s=>rim(s)+x;
    strip(a,b,off(-6),off(.1),height,clear?glass:asphalt);

    strip(a,b,off(.1),off(7),s=>height(s)-.055,water);
    for(const x of [-6,-5.55,-.45,0,6.9]){
      strip(a,b,off(x),off(x+.13),s=>height(s)+.025,x===0?basic(0xffab3d):pale);
    }
    for(const x of [-6,7])strip(a,b,off(x),off(x),(s,j)=>height(s)-.48+j*.48,deck);
    if(a===1303){if(clear)basement=scene.children.slice(first);else upper=scene.children.slice(first);}
  }
  lanes(0,1303,high,false);lanes(1303,1628,high,false);lanes(1303,1628,lower,true);
  lanes(1628,1921,high,false);lanes(1921,2329,high,true);lanes(2329,circumference,high,false);
  // Small hub with an open centre and four fine suspension cables.
  for(let i=0;i<4;i++){
    const a=i*tau/4;
    const cable=new T.Mesh(new T.CylinderGeometry(.45,.45,radius,6),basic(0x9fcaff));
    cable.position.copy(at(a*radius,-11,radius*.5));cable.rotation.x=a;scene.add(cable);
  }
  for(const x of [-14,14]){
    const hub=new T.Mesh(new T.TorusGeometry(29,2,8,48),basic(0xffc066));
    hub.rotation.y=Math.PI/2;hub.position.x=x;scene.add(hub);
  }
  function update(s,t,dt,cam,phase,under){
    water.uniforms.boat.value.copy(kit.boat.position);
    water.uniforms.heading.value.set(0,0,-1).applyQuaternion(kit.boat.quaternion).multiplyScalar(kit.boat.visible&&kit.S.row.v>.5?1:0);
    const night=dark(s),eclipse=phase===2?band(s,1921,2329,70):0;
    fill.intensity=1.42-.28*night;fill.color.setHex(0xfff6e4).lerp(new T.Color(0xabbaff),night);
    sun.position.set(-400,-Math.sin(s/radius)*300+300*Math.cos(s/radius),400*Math.cos(s/radius)+300*Math.sin(s/radius));
    sun.color.setHex(0xfff1cd).lerp(new T.Color(0xff7738),.77*(band(s,1303,1921,250)+1-smooth(0,360,s)));
    sun.intensity=2.1-night*.92;water.uniforms.time.value=t;water.uniforms.night.value=night;
    upper.forEach(m=>m.visible=!under);basement.forEach(m=>m.visible=under);
    sunDir.set(.85,.48,-.25).normalize().lerp(center.clone().sub(cam.position).normalize(),eclipse).normalize();
    earth.update(t,t*.033,sunDir,cam);
    // One lunar orbit and three ISS passes per circuit. Phase both to the
    // Glass Mile so the view survives pauses, changes of pace and scene skips.
    const orbit=tau*(s-2120)/L;
    moon.update(220*(orbit+.33)/tau,cam);
    station.at0=3*orbit+.36-tau*dt/158;
    station.update(dt,cam);
    corona.visible=eclipse>0;
    if(eclipse>0){
      const d=center.distanceTo(cam.position),r=earth.radius;
      corona.scale.setScalar(r*d/Math.sqrt(d*d-r*r));corona.position.copy(center);
      corona.lookAt(cam.position);corona.material.uniforms.power.value=eclipse;
    }
  }
  return {at,track,path,high,lower,rim,dark,rand,hash,parcels,update,earth,moon,station};
}
