import {radius,end,L,tau,band,hash} from './daywheel-ring.js';
import {smooth,clamp} from './circuit.js';
import {makeStarWhales} from './star-whale.js';

export function life(kit,scene,w){
  const {T}=kit,{at,rim,high,lower,dark,parcels}=w,circumference=radius*tau;
  // A roof with two slopes: a triangle one metre wide and high, one metre long.
  const gable=new T.BufferGeometry();
  gable.setAttribute('position',new T.Float32BufferAttribute([
    -.5,0,.5, .5,0,.5, 0,1,.5,  .5,0,-.5, -.5,0,-.5, 0,1,-.5,
    .5,0,.5, .5,0,-.5, 0,1,-.5,  .5,0,.5, 0,1,-.5, 0,1,.5,
    -.5,0,-.5, -.5,0,.5, 0,1,.5,  -.5,0,-.5, 0,1,.5, 0,1,-.5],3));
  gable.computeVertexNormals();
  const geo={box:new T.BoxGeometry(),ball:new T.SphereGeometry(1,8,5),leaf:new T.DodecahedronGeometry(),
    spike:new T.ConeGeometry(1,1,6),hoop:new T.TorusGeometry(1,.038,6,32),gable,
    tube:new T.CylinderGeometry(1,1,1,10),dome:new T.SphereGeometry(1,10,4,0,tau,0,Math.PI/2)};
  const obj=new T.Object3D(),color=new T.Color(),pool=new Map(),shade=new T.Color();
  // Two layers. '' holds what moves and is drawn again every frame. 'fixed' holds the town,
  // the trees and the street lamps, drawn again only when the riders reach the next block.
  let layer='';
  function put(type,pos,c,x,y=x,z=x,angle=0,turn=0,roll=0,lit=false){
    const key=layer+type+(lit?'lit':'');
    let mesh=pool.get(key);
    if(!mesh){
      const size=layer?(type==='box'?16384:type==='ball'?8192:2048):4096;
      mesh=new T.InstancedMesh(geo[type],lit?new T.MeshBasicMaterial():new T.MeshLambertMaterial(),size);
      mesh.frustumCulled=false;mesh.count=0;mesh.name='Daywheel '+key;mesh.userData={fixed:!!layer,size};
      pool.set(key,mesh);scene.add(mesh);
    }
    if(mesh.count>=mesh.userData.size)return;
    obj.position.copy(pos);obj.rotation.set(angle,turn,roll);obj.scale.set(x,y,z);obj.updateMatrix();
    mesh.setMatrixAt(mesh.count,obj.matrix);mesh.setColorAt(mesh.count++,color.setHex(c));
  }
  const box=(s,x,y,c,a,b,d,lit=false)=>put('box',at(s,x,y),c,a,b,d,s/radius,0,0,lit);
  const orb=(s,x,y,c,r,h=r,d=r,lit=false)=>put('ball',at(s,x,y),c,r,h,d,s/radius,0,0,lit);
  const amber=0xffb13e,mint=0x66ffec,rose=0xff4262,cream=0xffefbc;
  // A slightly different shade of the same paint: k is 0 to 1.
  const vary=(hex,k,amount=.08)=>shade.setHex(hex).offsetHSL((k-.5)*amount*.5,0,(k-.5)*amount*1.5).getHex();
  const pick=(list,k)=>list[Math.min(list.length-1,Math.floor(k*list.length))];
  // One point field for lantern haloes, floating pollen and solar dust.
  const lights=new T.BufferGeometry(), positions=new T.BufferAttribute(new Float32Array(4096*3),3);
  const shades=new T.BufferAttribute(new Float32Array(4096*3),3);
  lights.setAttribute('position',positions);lights.setAttribute('color',shades);
  const glints=new T.Points(lights,new T.ShaderMaterial({
    vertexColors:true,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`varying vec3 tint;void main(){
      vec4 p=modelViewMatrix*vec4(position,1.);tint=color;
      gl_PointSize=clamp(1200./max(1.,-p.z),1.,96.);gl_Position=projectionMatrix*p;}`,
    fragmentShader:`varying vec3 tint;void main(){
      float k=max(0.,1.-2.*length(gl_PointCoord-.5));
      gl_FragColor=vec4(tint,k*k*.55);}`
  }));
  scene.add(glints);glints.frustumCulled=false;
  let count=0,fixedGlows=0;
  function glow(pos,c){
    if(count>=4096)return;
    positions.setXYZ(count,pos.x,pos.y,pos.z);color.setHex(c);
    shades.setXYZ(count++,color.r,color.g,color.b);
  }
  const sin=Math.sin,cos=Math.cos;
  function hoop(d,x,y,r,c,flat=false,scale=1){
    put('hoop',at(d,x,y),c,r,r*scale,r,d/radius+(flat?Math.PI/2:0),0,0,true);
  }
  function person(d,x,y,c,wave=0){
    box(d,x,y+.48,0x243155,.42,.9,.34);
    box(d,x,y+1.1,c,.61,.74,.42);
    orb(d,x,y+1.74,0xffbe88,.32);
    orb(d,x,y+1.89,0x452844,.35,.24,.35);
    for(const sign of [-1,1])put('box',at(d,x+sign*.44,y+1.2+wave*.3),c,.18,.79,.23,d/radius,0,sign*(.4-wave*1.25));
  }
  function lamp(d,x,h,r,c){
    orb(d,x,h,c,r,r*1.23,r,true);
    glow(at(d,x,h),c);
    for(const k of [-1,1])box(d,x,h+k*r*1.12,0x6f2749,r,.2*r,r);
    box(d,x,h-r*1.55,amber,.14*r,.65*r,.14*r,true);
  }
  function sparks(d,x,h,n,k,c,size){
    for(let j=0;j<n;j++){
      const b=j*2.399,dist=size*k*(.62+.38*sin(j*13));
      orb(d+sin(j*7)*dist*.5,x+cos(b)*dist,h+sin(b)*dist-size*k*k*.52,c,size*.022*(1-k)+.04, size*.032,.09,true);
    }
  }

  /* ---------- the fixed scenery: every piece takes its shape, size and colours from its own place ---------- */
  const greens=[0x35ae71,0x96cf54,0x2f9a5d,0x6cc24a,0x4fb38a,0x7fbf3f],blossoms=[0xffa8c8,0xfff0f5,0xcfa8ff,0xffc9a8],
    maples=[0xdf5364,0xf08a3c,0xf2c14e,0xc7405c,0xff9fb0,0xe2703a],dusky=[0xc7486a,0xff8fc7,0x9a6bff,0x3bb5a0,0xdf5364],
    petals=[cream,rose,0xffd84a,0xb07cff,0x6fb7ff,0xff9a4a,0xffffff,0xff7ad9],doors=[0x5c4153,0x2f6f8f,0xb5483c,0x3f7a4a,0xf2c14e,0x7a4fa0],
    neon=[rose,mint,0xff7ad9,amber,0x7fe3ff,0xb48cff],fruits=[amber,0xe8413c,0xffe34d,0x8e5bd6,0xc9e265,0xff8a5c];
  function flowers(d,x,seed,n){
    const c1=pick(petals,hash(seed,71)),c2=pick(petals,hash(seed,72));
    for(let j=0;j<n;j++){
      const a=hash(seed,80+j)*tau,r=.3+hash(seed,90+j)*1.5,h=.55+hash(seed,100+j)*.5;
      box(d+r*cos(a),x+r*sin(a),h/2,0x459442,.06,h,.06);
      orb(d+r*cos(a),x+r*sin(a),h+.08,j%3?c1:c2,.17+.08*hash(seed,110+j));
    }
  }
  // zone: 'day', 'dusk' or 'night'. Seven kinds of tree, each at its own size and shade.
  function tree(d,x,y,zone,seed,size=1,only){
    const u=only??hash(seed,1),k=size*(.7+hash(seed,2)*.55),v=hash(seed,3),a=d/radius;
    const bark=zone==='night'?0x4a2a44:0x734030;
    if(zone==='night'){
      const c=vary(pick(dusky,hash(seed,4)),v);
      box(d,x,y+1.5*k,bark,.44,3*k,.44);
      put('leaf',at(d,x,y+3.5*k),c,1.9*k,2.2*k,1.9*k,a,v*3);
      if(u<.3)for(let j=0;j<5;j++){
        // A lantern tree: small lamps hang in the crown.
        const b=j*1.257+v*6,c2=pick([amber,cream,rose,0xff7ad9],hash(seed,20+j));
        orb(d+1.5*k*cos(b),x+1.5*k*sin(b),y+2.6*k+.5*sin(j*2),c2,.22,.3,.22,true);
        if(j<2)glow(at(d+1.5*k*cos(b),x+1.5*k*sin(b),y+2.6*k),c2);
      }
      return;
    }
    if(zone==='dusk'){
      const c=vary(pick(maples,hash(seed,4)),v);
      box(d,x,y+1.6*k,bark,.46,3.2*k,.46);
      put('leaf',at(d,x,y+3.9*k),c,2*k,2.3*k,2*k,a,v*3);
      if(u<.4)put('leaf',at(d+.9*k,x-.8*k,y+3*k),vary(c,hash(seed,5),.2),1.3*k,1.4*k,1.3*k,a,v*5);
      return;
    }
    if(u<.36){
      box(d,x,y+1.5*k,bark,.46,3*k,.46);
      put('leaf',at(d,x,y+3.85*k),vary(pick(greens,hash(seed,4)),v),1.9*k,2.3*k,1.9*k,a,v*3);
    }else if(u<.5){
      // A poplar: tall and narrow.
      box(d,x,y+1*k,bark,.38,2*k,.38);
      orb(d,x,y+4.3*k,vary(0x3f9d57,v),.95*k,3.2*k,.95*k);
    }else if(u<.64){
      // A fir: three tiers.
      box(d,x,y+.7*k,bark,.4,1.4*k,.4);
      for(let j=0;j<3;j++)put('spike',at(d,x,y+(2.2+j*1.45)*k),vary(j%2?0x2a8f6a:0x1f7a5a,v),(1.8-j*.42)*k,2.4*k,(1.8-j*.42)*k,a);
    }else if(u<.78){
      box(d,x,y+1.4*k,0x6a4636,.4,2.8*k,.4);
      put('leaf',at(d,x,y+3.6*k),vary(pick(blossoms,hash(seed,4)),v,.05),2*k,2*k,2*k,a,v*3);
      put('leaf',at(d+.8*k,x+.7*k,y+3*k),vary(pick(blossoms,hash(seed,5)),v,.05),1.2*k,1.2*k,1.2*k,a,v*4);
    }else if(u<.9){
      // A birch: pale trunk, two light crowns.
      box(d,x,y+1.9*k,0xe9e4d8,.3,3.8*k,.3);
      put('leaf',at(d,x,y+4.2*k),vary(0xb7e36a,v),1.4*k,1.7*k,1.4*k,a,v*3);
      put('leaf',at(d-.6*k,x+.5*k,y+3.2*k),vary(0xd9e25a,v),1.1*k,1.2*k,1.1*k,a,v*5);
    }else{
      // A bench under a street lamp.
      box(d,x,y+.45,0x8a5a44,.6,.12,2.2);box(d,x+.28*Math.sign(x),y+.8,0x8a5a44,.1,.6,2.2);
      box(d+1.8,x,y+2,0x4a5a78,.16,4,.16);orb(d+1.8,x,y+4.15,cream,.34,.4,.34,zone!=='day');
    }
  }
  function building(b,detail){
    const {s:d,x,h,w:bw,len,kind,night,roof,light,id}=b,side=x<0?-1:1,k=n=>hash(id,n),a=d/radius;
    const face=x-side*bw/2;   // the wall that looks at the road
    const dusk=.52*smooth(1290,1650,d)*(1-dark(d));
    const wall=night?b.wall:shade.setHex(b.wall).lerp(color.setHex(0xe77464),b.lantern?dusk*.35:dusk).getHex();
    const alt=pick(neon,k(30)),glass=night?light:pick([0x326590,0x3f7fa8,0x2a4f7a,0x58a6c8],k(31));
    // Bands of windows round a block. At night some floors are dark and some are another colour.
    const floors=(ds,dx,y0,y1,fw,fl,gap=3.5)=>{
      for(let j=y0+1.9;j<y1-.7;j+=gap){
        let c=glass;
        if(night){const u=hash(id,Math.round(j*7+ds*3+dx));if(u<.22)continue;if(u>.84)c=alt;}
        box(d+ds,x+dx,j,c,fw*.72,1.3,fl+.12,night);box(d+ds,x+dx,j,c,fw+.12,1.3,fl*.68,night);
      }
    };
    const zone=night?'night':b.lantern?'dusk':'day';
    if(kind==='park'){
      const u=k(10);
      if(u<.45){
        orb(d,x,.04,night?0x3a3468:0xe9dcc0,3.9,.07,4.9);orb(d,x,.07,night?0x3f6fd0:0x4fc3e8,3.3,.08,4.3,night);
        if(night)for(let j=0;j<6;j++)orb(d+4.4*cos(j*1.05),x+3.5*sin(j*1.05),.5,pick([amber,cream,rose],k(40+j)),.2,.26,.2,true);
      }else if(u<.75){
        put('tube',at(d,x,.3),0xe9dcc0,2.4,.6,2.4,a);put('tube',at(d,x,.5),night?0x3f6fd0:0x4fc3e8,2.1,.3,2.1,a,0,0,night);
        put('tube',at(d,x,1.2),0xe9dcc0,.35,1.6,.35,a);orb(d,x,2.2,0xc8f2ff,.5,.34,.5,true);
        for(let j=0;j<8;j++)orb(d+1.1*cos(j*.785),x+1.1*sin(j*.785),1.5+.3*(j%2),0xc8f2ff,.09,.2,.09,true);
        if(night)glow(at(d,x,2.2),0x7fe3ff);
      }else{
        // A playground: a climbing ring, a slide and a sandpit.
        put('hoop',at(d-2,x,1.6),pick(neon,k(41)),1.6,1.6,1.6,a,Math.PI/2,0,true);
        put('hoop',at(d-2,x+1.2,1.2),pick(neon,k(42)),1.2,1.2,1.2,a,Math.PI/2,0,true);
        put('box',at(d+2.4,x,1.1),pick(petals,k(43)),1,.14,3.6,a+.5,0,0);box(d+3.6,x,1.1,0x4a5a78,.2,2.2,.2);
        orb(d,x+2.6,.05,0xf3d9a0,1.8,.08,1.8);
      }
      const n=2+Math.floor(k(11)*3);
      for(let j=0;j<n;j++){
        const b2=j*tau/n+k(12)*6;
        tree(d+5.2*cos(b2),x+4.4*sin(b2),0,zone,id*8+j,.9);
      }
      if(detail&&!night)flowers(d+3*cos(k(13)*6),x+3*sin(k(13)*6),id,7);
      if(detail){box(d-4.6,x,.45,0x8a5a44,2,.12,.6);box(d-4.9,x,.8,0x8a5a44,2,.6,.1);}
      return;
    }
    if(kind==='house'){
      box(d,x,h/2,wall,bw,h,len);
      const rh=2.3+k(12)*2.3;
      if(k(11)<.42)put('gable',at(d,x,h),roof,len+1.3,rh,bw+1.3,a,Math.PI/2);
      else put('gable',at(d,x,h),roof,bw+1.3,rh,len+1.3,a);
      if(k(13)<.6)box(d+len*.24,x+bw*.22,h+rh*.55,0xad5943,1,rh+1,1);
      floors(0,0,0,h,bw,len,3.3);
      box(d+len*.22,face-side*.1,1.15,pick(doors,k(14)),.26,2.3,1.3);
      if(detail){
        box(d-len*.2,face-side*.3,1.1,0x8a5a44,.5,.3,len*.32);
        for(let j=0;j<4;j++)orb(d-len*.2+(j-1.5)*len*.08,face-side*.32,1.36,pick(petals,k(15+j%2)),.2);
        if(k(16)<.55)box(d,x-side*(bw/2+3.1),.5,vary(0x3f9d57,k(17)),.8,1,len*.9);
      }
      return;
    }
    if(kind==='villa'){
      const l1=len*.6,l2=len*.42,h2=h*.58,trim=pick([0xfff7ea,0xf2c14e,0xe45b49,0x258490],k(12));
      box(d-len*.2,x,h/2,wall,bw,h,l1);box(d-len*.2,x,h+.2,trim,bw+.9,.4,l1+.9);
      box(d+len*.3,x+side*bw*.1,h2/2,vary(wall,k(13),.12),bw*.74,h2,l2);box(d+len*.3,x+side*bw*.1,h2+.15,trim,bw*.74+.7,.3,l2+.7);
      floors(-len*.2,0,0,h,bw,l1,3.4);
      // A terrace with a parasol, and a pool on the road side.
      box(d+len*.3,x+side*bw*.1,h2+1.4,0x6a4636,.1,2.2,.1);
      put('spike',at(d+len*.3,x+side*bw*.1,h2+2.6),pick(petals,k(14)),1.9,.9,1.9,a);
      box(d+len*.1,x-side*(bw/2+3.4),.07,0xfff7ea,4.4,.14,6.4);box(d+len*.1,x-side*(bw/2+3.4),.1,0x49c8ee,3.6,.14,5.6);
      box(d-len*.2,face-side*.1,1.2,pick(doors,k(15)),.26,2.4,1.5);
      if(detail)tree(d-len*.45,x-side*(bw/2+2.6),0,'day',id,.75);
      return;
    }
    if(kind==='tower'){
      box(d,x,h/2,wall,bw,h,len);box(d,x,h+.2,roof,bw+.8,.5,len+.8);
      floors(0,0,0,h,bw,len,3.5);
      if(detail)for(let j=5.1;j<h-1;j+=3.5)box(d,face-side*.5,j,cream,1,.16,len*.62);
      const u=k(12);
      if(u<.36){
        for(const e of [-1,1])for(const f of [-1,1])box(d+e*.9,x+f*.9,h+1.2,0x4a5a78,.14,1.6,.14);
        put('tube',at(d,x,h+2.9),pick([0xc9d3e6,0xe98a6a,0x9eddd6],k(13)),1.5,2,1.5,a);
        put('spike',at(d,x,h+4.3),0x4a5a78,1.6,.8,1.6,a);
      }else if(u<.7){
        box(d,x,h+.55,0x5fae63,bw-.6,.2,len-.6);
        for(let j=0;j<3;j++)put('leaf',at(d+(j-1)*len*.28,x+(k(14+j)-.5)*bw*.5,h+1.3),vary(pick(greens,k(17+j)),k(20+j)),.9,1,.9,a);
      }else put('spike',at(d,x,h+2),roof,bw*.72,3.4,len*.72,a,Math.PI/4);
      box(d,face-side*.1,1.3,pick(doors,k(15)),.26,2.6,1.6);
      return;
    }
    if(kind==='dome'){
      const r=bw/2,cap=pick([0xf3f6ff,0x6fc7b0,0xf2c14e,0xe98a6a,0x8fb7ff],k(12));
      put('tube',at(d,x,h/2),wall,r,h,r,a);put('tube',at(d,x,h+.15),cap,r+.35,.3,r+.35,a);
      put('dome',at(d,x,h+.3),cap,r,r*(.75+k(13)*.4),r,a);
      orb(d,x,h+.3+r*(.75+k(13)*.4),0xf2c14e,.35,.6,.35);
      for(let j=0;j<4;j++)box(d+(r+.02)*cos(j*1.571),x+(r+.02)*sin(j*1.571),h*.55,glass,j%2?.2:1.2,h*.5,j%2?1.2:.2);
      box(d,face-side*.05,1.2,pick(doors,k(15)),.3,2.4,1.5);
      return;
    }
    if(kind==='shop'){
      const awn=pick([0xe45b49,0x258490,0xf2c14e,0x7a5ea8,0x4f8f5b,0xff7ad9],k(12)),lit=b.lantern;
      box(d,x,h/2,wall,bw,h,len);box(d,x,h+.2,vary(roof,k(13)),bw+.6,.4,len+.6);
      box(d,face-side*.25,h+1,awn,.3,1.3,len*.62,lit);
      box(d,face-side*.08,1.7,night?light:0x9fd8f0,.2,2.2,len*.7,lit);
      for(let j=0;j<5;j++)put('box',at(d-len/2+len*(j+.5)/5,face-side*1.3,3.15),j%2?0xfff7ea:awn,2.7,.14,len/5,a,0,side*.3);
      if(detail){
        box(d,face-side*1.9,.55,0x8a5a44,1.1,1.1,len*.5);
        for(let j=0;j<5;j++)orb(d+(j-2)*len*.1,face-side*1.9,1.3,pick(fruits,hash(id,50+j)),.3);
      }
      if(lit)glow(at(d,face-side*.4,h+1),awn);
      return;
    }
    if(kind==='canal'){
      // Two narrow houses side by side, each with its own height, colour and gable to the street.
      for(const q of [-1,1]){
        const n=q>0?40:60,l2=6.4+hash(id,n)*1.2,w2=7.5+hash(id,n+1)*3.5,h2=clamp(h+(hash(id,n+2)-.5)*6,7.5,16),dq=d+q*3.85;
        const c=shade.setHex(pick([0xf2a07c,0xe9c46a,0xf4d8b0,0xd98a8a,0xb9d3c2,0xf7b267,0xe7a6b8,0xfff0d6],hash(id,n+3))).lerp(color.setHex(0xe77464),dusk*.3).getHex();
        const f2=x-side*w2/2,rf=pick([0xe45b49,0x8a5a44,0x7a5ea8,0x258490,0xc94f6d],hash(id,n+4));
        box(dq,x,h2/2,c,w2,h2,l2);
        if(hash(id,n+5)<.72)put('gable',at(dq,x,h2),rf,l2+.5,2.4+hash(id,n+6)*2,w2+.5,a,Math.PI/2);
        else{box(dq,x,h2+.2,rf,w2+.5,.45,l2+.5);box(dq,f2,h2+.9,c,.5,1.4,l2*.6);box(dq,f2,h2+1.9,c,.5,.8,l2*.3);}
        for(let j=4.3;j<h2-.8;j+=3){
          const on=hash(id,n+10+Math.round(j))<.55;
          for(const e of [-1,1])box(dq+e*l2*.24,f2-side*.06,j,on?0xffd69c:0x5a4a6a,.2,1.7,l2*.26,on);
        }
        box(dq,f2-side*.08,1.3,pick(doors,hash(id,n+7)),.26,2.5,1.4);
        orb(dq+l2*.34,f2-side*.5,2.9,amber,.26,.34,.26,true);
        if(q>0)glow(at(dq+l2*.34,f2-side*.5,2.9),amber);
        if(detail&&hash(id,n+8)<.4)for(let j=0;j<4;j++)put('box',at(dq-l2/2+l2*(j+.5)/4,f2-side*1.1,3.1),j%2?0xfff7ea:rf,2.2,.13,l2/4,a,0,side*.3);
      }
      return;
    }
    // The night side.
    if(kind==='slab'){
      box(d,x,h/2,wall,bw,h,len);box(d,x,h+.2,roof,bw+1,.55,len+1);
      floors(0,0,0,h,bw,len,3.6);
      if(k(11)<.5)for(let j=-1;j<=1;j++)box(d,x+j*bw*.2,h*.5,wall,.45,h,len+.2);
      if(k(12)<.42){
        const c=pick(neon,k(13));
        for(const e of [-1,1])box(d+e*len*.25,x,h+1,0x2a2f5e,.2,1.4,.2);
        box(d,x,h+2.3,c,bw*.82,1.7,.45,true);glow(at(d,x,h+2.3),c);
      }else{box(d,x,h+2.6,0x8fa0d8,.14,4.6,.14);orb(d,x,h+5,rose,.3,.3,.3,true);glow(at(d,x,h+5),rose);}
      return;
    }
    if(kind==='stepped'){
      let y=0;
      for(const [f,part] of [[1,.5],[.74,.3],[.48,.2]]){
        const hh=h*part;
        box(d,x,y+hh/2,vary(wall,f,.1),bw*f,hh,len*f);floors(0,0,y,y+hh,bw*f,len*f,3.4);
        box(d,x,y+hh+.1,light,bw*f+.35,.2,len*f+.35,true);
        y+=hh;
      }
      orb(d,x,h+.9,alt,.42,.42,.42,true);glow(at(d,x,h+.9),alt);
      return;
    }
    if(kind==='spire'){
      const h1=h*.62,h2=h*.2;
      box(d,x,h1/2,wall,bw,h1,len);box(d,x,h1+h2/2,vary(wall,.9,.14),bw*.72,h2,len*.72);
      floors(0,0,0,h1,bw,len,3.4);floors(0,0,h1-.6,h1+h2,bw*.72,len*.72,3);
      box(d,x,h1+.1,light,bw+.3,.2,len+.3,true);
      put('spike',at(d,x,h1+h2+h*.19),roof,bw*.44,h*.38,len*.44,a,Math.PI/4);
      orb(d,x,h1+h2+h*.4,cream,.3,.3,.3,true);glow(at(d,x,h1+h2+h*.4),light);
      return;
    }
    if(kind==='pagoda'){
      const tiers=h>18?4:3,th=h/tiers,body=pick([0x7a2340,0x5a2a66,0x1f4f6a,0x6a3a2a],k(11));
      for(let j=0;j<tiers;j++){
        const f=1-.15*j,y=j*th;
        box(d,x,y+th/2,body,bw*f*.8,th,len*f*.8);
        box(d,x,y+th*.5,light,bw*f*.8+.12,1.25,len*f*.46,true);box(d,x,y+th*.5,light,bw*f*.46,1.25,len*f*.8+.12,true);
        box(d,x,y+th,roof,bw*f*1.28,.4,len*f*1.28);box(d,x,y+th-.32,amber,bw*f*1.08,.14,len*f*1.08,true);
      }
      put('spike',at(d,x,h+1.5),0xf2c14e,1,3,1,a,0,0,true);glow(at(d,x,h+2.6),amber);
      if(detail)for(const e of [-1,1]){
        const c=pick([amber,rose,cream],k(12+e));
        orb(d+e*len*.6,face-side*.7,th-.9,c,.3,.4,.3,true);
      }
    }
  }
  const pitch=circumference/Math.floor(circumference/8),lampPitch=12;
  let shown=[],fixedKey='';
  function fixed(sc,near,detail,under){
    // How far ahead a place is, going round the ring either way.
    const rel=d=>{let r=(d-sc)%circumference;if(r>circumference/2)r-=circumference;else if(r<-circumference/2)r+=circumference;return r;};
    shown=[];
    for(const b of parcels){
      const r=rel(b.s);
      if(r<-84||r>near+34)continue;
      building(b,detail&&r<136);
      if(b.kind!=='park')shown.push(b);
    }
    // The avenue: trees, benches, lamps and flower beds, no two alike.
    for(let i=Math.floor((sc-66)/pitch);i*pitch<sc+near+34;i++){
      const n=((i%Math.round(circumference/pitch))+Math.round(circumference/pitch))%Math.round(circumference/pitch),d0=n*pitch;
      if(d0>962&&d0<1303||d0>1620&&d0<2520)continue;
      for(const sign of [-1,1]){
        if(sign>0&&d0>245&&d0<642||sign<0&&d0<78)continue;
        const seed=n*2+(sign>0?1:0),d=d0+(hash(seed,7)-.5)*4.4,x=rim(d0)+sign*(11.6+hash(seed,8)*2.6);
        const zone=dark(d0)>.45?'night':d0>1303&&d0<1700?'dusk':'day';
        tree(d,x,0,zone,seed);
        if(rel(d0)<98&&(detail||n%2))flowers(d+2.2,x+sign*(hash(seed,9)-.3)*2.4,seed,detail?5+Math.floor(hash(seed,10)*6):4);
      }
    }
    // Sunrise gates at the start of each place.
    for(const d of [0,288,620,978,1303,1628,1921,2329,2620,2932]){
      const x=rim(d);
      hoop(d,x,0,9.3,amber);hoop(d+1,x,0,9.65,mint);
      for(let j=0;j<11;j++)orb(d,x+9.9*cos(j*.314),9.9*sin(j*.314),cream,.27,.27,.27,true);
    }
    // The tram stop and its rail.
    if(Math.abs(rel(300))<400){
      box(286,15,4,0x42678f,10,.45,20);
      for(const d of [277,295])box(d,16,2,0x324067,.4,4,.4);
      for(let d=290;d<620;d+=10){
        box(d,11,0,0x3d4056,4,.34,10);
        for(const x of [10,12])box(d,x,.23,cream,.16,.18,10,true);
      }
    }
    // Terraced groves. Each row grows its own fruit; some terraces hold hedges, beehives or a shed.
    if(sc>400&&sc<1040)for(let d=632;d<970;d+=18){
      if(d<sc-71||d>sc+near+32)continue;
      for(const sign of [-1,1])for(let j=0;j<3;j++){
        const x=sign*(20+j*14),y=j*3+1,id=d*8+j*2+(sign>0?1:0),k=n=>hash(id,n),u=k(1);
        box(d,x,y*.5,vary(0x689749,k(2),.1),14,y,18);
        if(u<.62){
          const fruit=pick(fruits,hash(d,j+3)),n=u<.3?1:2;
          for(let q=0;q<n;q++){
            const dq=d+(n>1?(q?4.6:-4.6):0)+(k(3+q)-.5)*2,xq=x+(k(5+q)-.5)*4,r=(n>1?2.9:4.1)*(.8+k(7+q)*.4);
            box(dq,xq,y+r*.5,0x713f32,.65,r,.65);
            orb(dq,xq,y+r*1.25,vary(0x399c52,k(9+q),.14),r,r*.86,r);
            if(detail||q===0)for(let e=0;e<6;e++)orb(dq+r*.78*cos(e*1.05+q),xq-sign*r*.72*(.6+.4*sin(e*2.1)),y+r*1.25+r*.5*sin(e*4),fruit,.4);
          }
        }else if(u<.8){
          for(let q=-2;q<=2;q++){
            box(d,x+q*2.5,y+.55,vary(0x3f8f4a,k(3+q+2),.12),1.1,1.1,16);
            if(detail)for(let e=0;e<4;e++)orb(d-6+e*4,x+q*2.5+.5,y+.9,k(10)<.5?0x8e5bd6:0xc9e265,.22);
          }
        }else if(u<.9){
          for(let q=0;q<4;q++){box(d-5+q*3.2,x,y+.6,pick([0xf2c14e,0xfff7ea,0x9eddd6],k(3+q)),1,1.2,1);box(d-5+q*3.2,x,y+1.3,0x8a5a44,1.2,.16,1.2);}
          tree(d+5,x,y,'day',id,.8,.7);
        }else{
          box(d,x,y+1.6,pick([0xc94f4a,0xf3d27a,0xbcd7f5],k(3)),5,3.2,7);put('gable',at(d,x,y+3.2),0x8a5a44,5.6,1.9,7.6,d/radius);
          box(d+4.6,x+2,y+.5,0xe9c46a,1.6,1,1.6);box(d+4.6,x+2,y+1.3,0xe9c46a,1.2,.6,1.2);
        }
      }
    }
    // The Lantern Quarter: strings of paper lamps over the street, and red footbridges.
    if(sc>1090&&sc<1690&&!under)for(let j=0;j<16;j++){
      const d=1316+j*20,set=[[amber,rose],[cream,amber],[rose,0xff7ad9],[amber,0xff8a3c]][j%4];
      if(j%4===2){box(d,0,7,0xa73c40,29,.95,4);box(d,0,8,amber,29,.26,4,true);}
      const sag=.1+.05*hash(j,3),r0=.4+.16*hash(j,4);
      for(let k=-6;k<=6;k++){
        const on=d<sc+82;
        lamp(d+.6*sin(k*2.1+j),1.6*k,8+k*k*sag,r0*(k%2?1:.78),on?set[(k+6)%2]:0xc74b47);
      }
    }
    // Sunset spans. The supporting arches fan out below the crossing.
    for(let j=0;j<15;j++){
      const d=1640+j*19,x=rim(d),y=high(d);
      for(const sign of [-1,1]){
        box(d,x+sign*8,y/2,0x593c6c,1.1,y+4,1.1);
        box(d,x+sign*8,y+2,amber,1.18,.31,1.18,true);
      }
    }
    // Festival Row and Dragon Run: three kinds of street lamp, bunting, and stalls.
    if(sc>2140&&sc<2950)for(let d=2340;d<2932;d+=lampPitch){
      if(d<sc-71||d>sc+near+32)continue;
      for(const side of [-1,1]){
        const seed=d*2+(side>0?1:0),x=rim(d)+side*(7.7+hash(seed,1)*.8),hh=4.5+hash(seed,2)*1.7,u=hash(seed,3);
        const c=pick([amber,rose,cream,0xff7ad9,amber,0xff8a3c],hash(seed,4));
        box(d,x,hh/2,0x732744,.24,hh,.24);
        if(u<.45)lamp(d,x,hh+.2,.66+hash(seed,5)*.3,c);
        else if(u<.75){
          box(d,x,hh,0x732744,2.2,.14,.14);
          for(const e of [-1,1])lamp(d,x+e*1,hh-.55,.42,e>0?c:pick([amber,rose,cream],hash(seed,6)));
        }else{
          box(d,x,hh+.35,c,.62,1.15,.62,true);glow(at(d,x,hh+.35),c);
          put('spike',at(d,x,hh+1.25),0x732744,.62,.6,.62,d/radius,Math.PI/4);box(d,x,hh-.3,0x732744,.74,.12,.74);
        }
      }
      if(d%48===36){
        // Bunting across the road.
        const x=rim(d);
        for(let j=-8;j<=8;j++)put('spike',at(d,x+j*.92,7.2+j*j*.022),pick(neon,hash(d,j+20)),.36,.8,.1,d/radius,0,Math.PI,true);
      }
      if(d<2620&&d%36===0){
        // A stall with a striped awning, paper lamps for sale and its keeper.
        const side=d%72?1:-1,x=rim(d)+side*15.2,awn=pick([0xb23a48,0x3e6fa8,0xb5653c,0x5a4aa8],hash(d,5));
        box(d,x,.6,0x5a2a44,2,1.2,4.6);
        for(const e of [-1,1])box(d+e*2.2,x,1.6,0x3a2444,.16,3.2,.16);
        for(let j=0;j<5;j++)put('box',at(d-2.3+4.6*(j+.5)/5,x-side*.3,3.25),j%2?cream:awn,3,.13,.92,d/radius,0,side*.22);
        for(let j=0;j<4;j++){const c=pick([amber,rose,cream,0xff7ad9],hash(d,10+j));orb(d-1.5+j,x-side*.6,1.5,c,.24,.32,.24,true);}
        glow(at(d,x-side*.6,1.6),amber);
        person(d,x+side*1.2,0,pick([rose,amber,mint],hash(d,6)));
      }
    }
  }

  let pedal=[],rings=[],whale,lastT=0;
  function reset(){pedal=[];rings=[];}
  function tick({s,t,phase,under,rare,lead,tram,charge,p,a,spread,rev,stroke}){
    const detail=kit.quality>1, near=detail?205:kit.quality===1?130:100;
    // The fixed scenery follows the riders round the ring, and is built for the landing during the flight.
    const arc=s<end?s:(s-end)/(L-end)<.5?end:0,sc=Math.floor(arc/32)*32,key=sc+'|'+under+'|'+kit.quality;
    const rebuilt=key!==fixedKey;
    if(rebuilt){
      fixedKey=key;count=0;layer='fixed';
      for(const m of pool.values())if(m.userData.fixed)m.count=0;
      fixed(sc,near,detail,under);
      layer='';fixedGlows=count;
    }
    count=fixedGlows;
    for(const m of pool.values())if(!m.userData.fixed)m.count=0;
    if(phase[6]===2&&s>=1921&&s<2329)for(const b of shown)glow(at(b.s,b.x,b.h),amber);
    if(s<310){
      for(let j=0;j<6;j++){
        const d=40+j*3.5;
        person(d,-14+3*sin(j*4),0,j%2?rose:mint,.5+.5*sin(t*4+j));
      }
      orb(49+8*cos(t*1.8),-14+3*sin(t*2),.48+5*Math.abs(sin(t*1.8)),amber,.49);
      if(phase[0]===1){
        for(let j=0;j<9;j++){
          const d=85+18*j,c=pick([0x794157,0x2f6f8f,0x4f8f5b,0xb5653c],hash(j,1));
          box(d,12,1,c,4,2,6);
          for(let k=0;k<6;k++)box(d+k-3,12,3,k%2?pick(petals,hash(j,2)):cream,5,.52,1);
          put('leaf',at(d,7*sin(t+j),17+sin(t+j*1.7)*3),pick(neon,hash(j,3)),1.9,3,.26,d/radius,0,.44);
        }
      }
      if(phase[0]===2){
        for(let j=0;j<38;j++)person(4+j*2,j%2?8:-8,0,pick([amber,rose,mint,cream,0x7fb7ff],hash(j,4)),sin(t*5+j));
        sparks(28,0,10,76,t%2/2,mint,14);
      }
    }
    const tramS=s<288?288:s<620?Math.min(635,288+tram*8.3):Math.min(778,635+(s-620)*1.4);
    const tramHeight=smooth(620,735,tramS)*38;
    for(let j=0;j<4;j++){
      const d=tramS-j*8.4;
      if(s>784)continue;
      box(d,11,tramHeight+2,0xe84442,3.5,3.3,8);
      box(d,11,tramHeight+2.34,0x153553,3.62,1.5,8.1);
      box(d,11,tramHeight+3.77,cream,3.6,.37,8.1);
      box(d,11,tramHeight+1.25,amber,3.65,.18,8.2,true);
      for(let k=-3;k<=3;k+=2){
        box(d+k,11,tramHeight+2.4,0xffd69c,3.68,1.14,1.5,true);
        if(phase[1]===2&&s<620)person(d+k,9.14,1.1,rose,sin(t*6+k));
      }
    }
    // Another tram circles the far side on its own elevated rail.
    for(let j=0;j<5;j++){
      const d=(t*12+1970-j*9)%(tau*radius);
      box(d,69,28,0xda4451,5,6,8.6);
      box(d,69,28.4,amber,5.2,2.4,8,true);
    }
    if(s>580&&s<680&&tram<40&&phase[1]===2)sparks(625,0,8,58,(t*.45)%1,rose,15);
    function wings(d,x,y,bird){
      if(!bird)person(d,x,y-1,amber);
      orb(d,x,y,cream,.27,.27,1);
      for(const sign of [-1,1])put('box',at(d,x+sign*1.25,y+.55*sin(t*4+d*.035)),bird?cream:mint,2.65,.13,.8,d/radius,0,sign*.52*sin(t*4+d*.035));
    }
    if(s<620&&s>260&&phase[1]===1||s>620&&s<970&&phase[2]===2||s>=1628&&s<1921&&phase[5]===1){
      for(let j=-4;j<=4;j++)wings(s+42-Math.abs(j)*4,j*4+5*sin(t*.5),s>1628?9:7+2*sin(j+t),s>620&&s<970);
    }
    // Sideways spray and bands of refracted light among the groves.
    if(s>420&&s<1020&&phase[2]===0)for(let d=632;d<970;d+=18){
      if(d<s-55||d>s+near||d%36!==20)continue;
      for(let j=0;j<26;j++){
        const u=(j/26+t*.55)%1;
        orb(d+3*u,14-28*u,35*u*(1-u),0x94efff,.11,.18,.1,true);
      }
      for(let j=0;j<4;j++)hoop(d,0,0,13+j*.45,[rose,amber,mint,0x9e91ff][j],false,.72);
    }
    if(phase[2]===1)for(let j=0;j<11;j++){
      const d=660+28*j,x=22*cos(j*4),y=14+(t*2+j*31)%115,size=.75+.5*hash(j,5);
      const c=pick([rose,0x37b7dc,0xf2c14e,0x8e5bd6,0xff8a3c,0x4fb38a],hash(j,6));
      orb(d,x,y,c,6*size,7.5*size,6*size);orb(d,x,y,j%3?cream:pick(neon,hash(j,7)),6.13*size,3.8*size,6.13*size);
      box(d,x,y-8*size,0x884532,2*size,2*size,2*size);
    }
    if(s>800&&s<1340)for(let j=0;j<12;j++){
      const d=990+j*26,x=(j%2?1:-1)*(16+18*(.5+.5*sin(j+t*.27))),size=.7+.7*hash(j,8);
      const hull=pick([0x914635,0x2f6f8f,0xf3f6ff,0x3f7a4a,0x5c4153],hash(j,9)),sail=pick([cream,rose,0xffd84a,0x7fe3ff,0xffffff,0xff8a3c],hash(j,10));
      orb(d,x,.4,hull,2*size,.8*size,4*size);box(d,x,5*size,cream,.13,10*size,.13);
      put('spike',at(d,x+1.5*size,5*size),sail,2.5*size,8*size,.25,d/radius,0,.31);
      if(hash(j,11)<.4)put('spike',at(d-1.6*size,x-1*size,3.6*size),sail,1.5*size,5*size,.2,d/radius,0,-.3);
      if(phase[3]===1){
        const u=(t*.37+j*.28)%1;
        orb(d,26*u-13,32*u*(1-u),pick([amber,0xff8a5c,0x7fe3ff],hash(j,12)),1.16,.52,.45);
        put('spike',at(d,26*u-14,32*u*(1-u)),rose,.62,1,.34,d/radius,0,-1.57);
      }
      if(phase[3]===2)for(let k=0;k<36;k++){
        const u=(k/36+t*.55)%1;
        orb(d+2*sin(t)*u,23*u-11,42*u*(1-u),k%2?mint:0xabefff,.18,.26,.24,true);
      }
    }
    if(s>1090&&s<1680){
      for(let j=0;j<16;j++){
        const d=1316+j*20;
        if(under){
          const y=lower(d);
          for(const side of [-1,1]){
            box(d,side*10,y+4,0x255573,2,14,3);
            box(d,side*8.9,y+3,pick([mint,amber,0x7fb7ff,rose],hash(j,13)),.2,7,.4,true);
            put('hoop',at(d,side*12,y+2),amber,5,5,5,d/radius,Math.PI/2,0,true);
            for(let k=0;k<6;k++){
              const b=k*tau/6+t*(.4+.5*hash(j,14))*(j%2?1:-1);
              put('box',at(d+2*cos(b),side*12,y+2+2*sin(b)),0x37abd2,.5,.74,4,d/radius+b);
            }
          }
          box(d,0,y+10,0x3a5a89,22,1,3);
        }else{
          if(j%4===2&&phase[4]===2)for(let k=-3;k<=3;k++){person(d,k*2,8,pick([rose,amber,mint],hash(j,k+20)),sin(t*7+k));orb(d-1,k*2,9,amber,.55);}
          if(phase[4]===1){
            const x=6.1+.24*sin(t+j);
            orb(d,x,.36,pick([0x6b3659,0x2f6f8f,0x8a5a44],hash(j,15)),.75,.52,3);lamp(d,x,1.73,.54,pick([rose,amber,cream],hash(j,16)));
          }
          if(phase[4]===2)sparks(d,0,9,11,(t*.26+j*.39)%1,0xff90bc,12);
        }
      }
    }
    if(s>1550&&s<1940){
      const dusk=band(s,1550,1940,110);
      for(let j=0;j<7;j++){
        const r=(26+j*1.35)*dusk;
        if(r>.1)hoop(2010,-7,80,r,j%2?0xff8349:amber);
      }
    }
    if(phase[5]===2){
      const x=87+18*cos(t*.2);
      orb(1850,x,44,0x9ba3c8,15,13,68);
      for(let j=0;j<9;j++)box(1826+j*7,x,45,j%2?amber:0x264167,32,11,6);
      for(const sign of [-1,1])orb(1788,x+sign*8,44,mint,4,4,12,true);
    }
    // The Dragon Run lanterns and fireworks stay visible across the wheel.
    for(let j=0;j<(phase[7]===1?46:220);j++){
      const d=2330+(j*43.79)%280,k=(t*.041+j*.618)%1;
      const x=rim(d)+sin(j*72)*32+4*sin(t*.61+j),h=8+k*k*138;
      const r=(.55+1.25*k)*(.7+.6*hash(j,17)),c=pick([amber,amber,rose,cream,0xff8a3c,0xff7ad9],hash(j,18));
      if(s>2170&&s<2710)lamp(d,x,h,r,c);
      else orb(d,x,h,c,r*1.7,r*2,r*1.7,true);
    }
    if(phase[7]>0)for(let j=0;j<6;j++)sparks(2350+46*j,38*sin(j*13),93+35*cos(j),48,(t*.33+j*.23)%1,[mint,rose,amber,0xb48cff,0x7fe3ff,cream][j],41);
    if(phase[7]===2&&s>2160&&s<2940)for(let d=2340;d<2620;d+=12){
      if(d<s-65||d>s+near)continue;
      for(const side of [-1,1]){
        const x=rim(d)+side*9.6;
        person(d,x,0,pick([rose,amber,mint,cream],hash(d,side+3)),sin(t*10+d));orb(d-1,x,.94,amber,.56);
      }
    }
    function dragon(gold){
      const side=gold?-1:1,run=clamp(s,2620,2932);
      const jump=phase[8]===2?smooth(2760,2820,run):0;
      const head=run-lead+54*jump;
      for(let j=0;j<28;j++){
        const d=head-(1-2*jump)*j*1.5;
        const h=6.8+sin(j*.48-t*3)*1.7+sin(jump*Math.PI)*9;
        const x=side*(4+5*sin(t*1.9-j*.31)),r=1.8-j*.052;
        const c=gold?0xffb421:0xff2942;
        glow(at(d,x,h),c);
        orb(d,x,h,j%3?c:0xff8424,r,r,1.35,true);
        put('spike',at(d,x,h+r),cream,r*.42,r*1.25,r*.38,d/radius,0,0,true);
        if(j===0){
          const face=1-2*jump;
          orb(d+face*1.7,x,h-.34,c,1.34,.86,1.43,true);
          box(d+face*2.55,x,h-.35,0x611539,2.3,.22,.85);
          for(const sign of [-1,1]){
            orb(d+face*1.16,x+sign*1.19,h+.53,cream,.62,.67,.6,true);
            orb(d+face*1.54,x+sign*1.29,h+.56,0x15162f,.31);
            put('spike',at(d,x+sign*1.32,h+1.9),amber,.47,2.6,.54,d/radius,0,-sign*.44,true);
            for(let k=0;k<12;k++)orb(d+face*(2+k*.15),x+sign*(1.1+k*.34),h+.73*sin(k*.49+t*3),cream,.12,.13,.14,true);
          }
        }
      }
    }
    dragon(false);if(phase[8]===1)dragon(true);
    if(lead<=0&&lead>-14)sparks(s,0,6,75,-lead/14,amber,12);
    // Four charge gates on the outgoing cable. Orbital motion through the hub.
    for(let j=0;j<4;j++){
      const h=110+126*j;
      put('hoop',at(end,0,h),charge>=(j+1)*3?amber:0x477ba8,14,14,14,end/radius+Math.PI/2,0,0,true);
    }
    if(s>=end){
      const v=(s-end)/(L-end);
      for(const x of [-3,3.5])put('hoop',p.clone().add(new T.Vector3(x,0,0)),mint,3,3,3,a+Math.PI/2,0,0,true);
      for(let j=0;j<40;j++){
        const angle=t*.38+j*2.4,h=90+j*13;
        if(phase[9]===2){
          const y=90+j*13, twist=angle-j*2.08;
          const pos=at(end,14*cos(twist),y);pos.y+=14*sin(twist);
          put('ball',pos,j%3?rose:amber,2.6,3,8,0,0,0,true);
          if(j===39)for(const sign of [-1,1]){
            const eye=pos.clone();eye.x+=sign*1.9;eye.y+=1;eye.z-=5;
            put('ball',eye,cream,1.2,1.2,1.2,0,0,0,true);
            eye.z-=.92;put('ball',eye,0x271137,.56);
            eye.z+=5;eye.y+=3;put('spike',eye,amber,1.1,4,1,0,0,-sign*.48,true);
          }
          glow(pos,amber);
        }
        else if(phase[9]===1){
          const x=16*cos(angle),size=.6+.9*hash(j,19);
          hoop(end+12,x,h,3*size,mint);
          put('hoop',at(end+12,x,h),0x78c8ff,3*size,3*size,3*size,end/radius,1,0,true);
          orb(end+12,x,h,pick([amber,rose,0xff8a5c,0x7fe3ff],hash(j,21)),1.4*size,.61*size,.47*size);
          put('spike',at(end+12,x-1.3*size,h),rose,.63*size,.91*size,.31*size,end/radius,0,-1.57);
        }else lamp(end+18*sin(angle),16*cos(angle),h,1+.8*hash(j,22),pick([amber,amber,rose,cream,0xff8a3c],hash(j,23)));
      }
      for(let j=0;j<42;j++){
        const b=j*2.399+t*.14;
        const pos=new T.Vector3(8*cos(j*5),26*cos(b),26*sin(b));
        put('ball',pos,j%2?amber:mint,.47,.86,.47,b,0,0,true);
        glow(pos,amber);
      }
      if(charge>=12&&v>.32&&v<.71)for(let j=0;j<5;j++)sparks(end,0,radius-40,44,(t*.56+j*.21)%1,j%2?mint:amber,42);
    }
    if(s<end){
      const shadow=(m,x,d,r)=>{
        if(!m.visible)return;
        const point=at(d,rim(d)+x,high(d)+(under?lower(d):0)+.046);
        put('ball',point,0x1e2c47,r,.025,1.54,d/radius);
      };
      shadow(kit.bike,-2.9,s+spread/2,.34);
    }
    if(Math.abs(spread)>29){
      const start=kit.bike.position,finish=kit.boat.position;
      for(let j=0;j<30;j++)put('ball',start.clone().lerp(finish,j/30),j%2?amber:mint,.095,.095,.19,a,0,0,true);
    }
    if(rev)pedal.push({s:s+spread/2,t});
    if(stroke)rings.push({s:s-spread/2,t});
    pedal=pedal.filter(q=>t-q.t<2.4);rings=rings.filter(q=>t-q.t<1.35);
    const height=d=>high(d)+(under?lower(d):0);
    for(const q of pedal)for(let j=0;j<8;j++){
      const d=q.s+(t-q.t)*34-j;
      if(d<end)box(d,rim(d)-5.62,height(d)+.1,mint,.5,.12,1,true);
    }
    for(const q of rings){
      const age=(t-q.t)/1.35,d=q.s;
      if(d>=end)continue;
      hoop(d,rim(d)+3.5,height(d)+.09,.18+age*3,mint,true,2.4);
    }
    if(s<end)for(let d=Math.floor(s/10)*10;d<s+95&&d<end;d+=10){
      const lit=rings.some(q=>Math.abs(q.s-d-(t-q.t)*12)<4);
      orb(d,rim(d)+6.66,height(d)+.21,lit?cream:0xea6a48,lit?.4:.22,.23,.23,true);
    }
    if(rare==='whale'&&!whale){
      whale=makeStarWhales({T,scene,earthPos:w.earth.group.position}).make(2);
      scene.add(whale.g);whale.g.scale.setScalar(3);
    }
    if(whale){
      whale.g.visible=rare==='whale'&&s>1850&&s<2330;
      if(whale.g.visible){
        whale.g.position.copy(at(s+38,-88,11+8*sin(t*.55)));
        whale.g.rotation.x=a;whale.update(t-lastT,t,1,1,.26);
      }
    }
    lastT=t;
    if(rare==='rain'&&s>625&&s<1303)for(let j=0;j<350;j++){
      box(s+j%54,15*sin(j*17),14-(t*15+j*1.618)%14,0xa3e2ff,.025,.4,.025,true);
    }
    if(rare==='bear'&&s>1860&&s<2340){
      const x=-69+3*cos(t*1.3);
      for(let j=0;j<5;j++){
        orb(s+18+j*2,x,5,0xb499f6,3,3,2.55);
        for(const side of [-1,1])orb(s+18+j*2,x+side*2.4,3,0xffb9de,.88,1.5,1);
      }
      for(const side of [-1,1])orb(s+16,x+side,5.5,0x172040,.45);
    }
    lights.setDrawRange(0,count);positions.needsUpdate=shades.needsUpdate=true;
    for(const m of pool.values()){
      m.visible=m.count>0;
      if(m.userData.fixed&&!rebuilt)continue;
      if(m.visible)for(const attr of [m.instanceMatrix,m.instanceColor]){
        attr.clearUpdateRanges?.();attr.addUpdateRange?.(0,m.count*attr.itemSize);attr.needsUpdate=true;
      }
    }
  }
  return {tick,reset};
}
