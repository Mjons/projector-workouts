import {terrainSampler} from './painted-banks.js';

// Scenery is local to each place. Keep the event random stream independent,
// and batch repeated shapes so detail along the shoulder costs few draw calls.
export function paintVista({T,P,look,flatAt,at3,AT}){
  const {key,sec}=P;
  if(key==='jungle'||key==='savanna') return;
  let seed=1337+sec.from;
  const rand=(a=0,b=1)=>a+(b-a)*(seed=seed*16807%2147483647)/2147483647;
  const pick=a=>a[Math.floor(rand(0,a.length))];
  const V=(...v)=>new T.Vector3(...v), up=V(0,1,0), tau=2*Math.PI;
  const shapes={
    stone:new T.DodecahedronGeometry(1), gem:new T.OctahedronGeometry(1),
    limb:new T.CylinderGeometry(.65,1,1,6), spark:new T.SphereGeometry(1,7,5),
    bud:new T.OctahedronGeometry(1),
    block:new T.BoxGeometry(1,1,1), ring:new T.TorusGeometry(1,.018,5,64)
  };
  const batches=new Map(), obj=new T.Object3D();
  function stamp(shape,pos,color,w,h=w,d=w,axis=0){
    obj.position.copy(pos);
    obj.scale.set(w,h,d);
    if(typeof axis==='number') obj.rotation.set(0,axis,0);
    else obj.quaternion.setFromUnitVectors(shape==='ring'?V(0,0,1):up,axis.clone().normalize());
    obj.updateMatrix();
    if(!batches.has(shape)) batches.set(shape,[]);
    batches.get(shape).push([obj.matrix.clone(),new T.Color(color)]);
  }
  const land=P.ground && key!=='lagoon' ? terrainSampler(T,P,flatAt) : (s,x,y=0)=>{
    const q=flatAt(s,x,{});
    return V(q.x,P.groundY(s,x)+y,q.z);
  };
  function air(s,x,y){
    const q=at3(s,x,y,{});
    return V(q.x,q.y,q.z);
  }
  function limb(a,b,r,c){
    const v=b.clone().sub(a);
    stamp('limb',a.clone().lerp(b,.5),c,r,v.length()+.45*r,r,v);
  }
  const offset=(p,x,y,z)=>p.clone().add(V(x,y,z));
  const ink=0x221330, gold=0xffc351;
  const sides=[-1,1];

  if(key==='boulevard'){
    // Gilded colonnades, pennants and flower beds under the street lamps.
    for(const side of sides){
      const x=side*18;
      for(let s=6;s<sec.to-8;s+=12){
        const p=land(s,x,-.4), top=land(s,x,8);
        limb(p,top,.53,0x36264e);
        limb(top,land(s+12,x,8),.43,0x542451);
        limb(land(s,x,6),land(s+2,x,8),.3,gold);
        limb(land(s,x,6),land(s-2,x,8),.3,gold);
        stamp('spark',top,gold,.78);
        for(let k=1;k<=5;k++){
          const h=8-1.1*Math.sin(k*Math.PI/6);
          const pennant=land(s+2*k,x,h);
          limb(land(s+2*k,x,8),pennant,.048,ink);
          stamp('bud',pennant,pick([0xff4c61,gold,0x43f2d0]),.47,.85,.47);
        }
        const bed=side<0?-7.6:15.5;
        const q=flatAt(s,bed,{});
        const angle=Math.atan2(q.tx,q.tz);
        stamp('block',land(s,bed,.22),0x332353,1.9,.86,7,angle);
        for(let j=0;j<9;j++){
          const v=land(s+rand(-3,3),bed+rand(-.5,.5),.8);
          stamp('stone',v,0x125464,.63,rand(.45,.8),.65);
          stamp('spark',offset(v,0,.62,0),pick([gold,0xff496f]),.23);
        }
      }
    }
  }

  if(key==='impact'||key==='lagoon'){
    const cold=key==='lagoon';
    const colors=cold?[0x4955ab,0x72dded,0xbba1ec,0x4773bc]:[0x251635,0x451f50,0x74285a];
    for(const side of sides) for(let s=sec.from+25;s<sec.to-21;s+=rand(12,26)){
      const x=side*rand(side<0?9:18,side<0?18:31);
      const size=rand(2,7);
      for(let j=-2;j<=2;j++){
        const p=land(s+j*1.6,x+rand(-2,2),-.7);
        const h=size*(j===0?1.55:rand(.4,1));
        const dir=V(rand(-.32,.32),1,rand(-.28,.28)).normalize();
        const core=p.clone().addScaledVector(dir,h*.43);
        stamp('gem',core,pick(colors),h*.33,h*.88,h*.38,dir);
        stamp('bud',core.clone().addScaledVector(dir,h*.53),cold?0xd5ffff:0xff702f,h*.19,h*.45,h*.21,dir);
        stamp('stone',p,cold?0xc1defb:ink,2.6,1.8,2);
      }
      if(!cold){
        for(let k=0;k<13;k++){
          const a=k*tau/13,r=rand(3.8,5.1);
          stamp('stone',land(s+Math.sin(a)*r,x+Math.cos(a)*r),ink,1.4,rand(.6,2),1.3);
        }
      }
    }
    if(!cold){
      const axis=P.right.clone().multiplyScalar(-.28).add(up).addScaledVector(P.fwd,.14);
      for(const r of [345,369,410]) stamp('ring',P.planet.position,r===369?0xe25464:gold,r,r,r,axis);
    }
  }

  if(key==='spires'){
    for(const side of sides) for(let s=sec.from+8;s<sec.to-10;s+=rand(9,16)){
      const x=side*rand(21,38), h=rand(5,22);
      const p=land(s,x,-1);
      stamp('stone',p,0x462b52,6,h,6);
      for(let j=0;j<5;j++){
        const shelf=offset(p,rand(-3,3),h*(.55+.08*j),rand(-3,3));
        const w=rand(3,6);
        stamp('stone',shelf,0x233d50,w,1.8,w);
        stamp('spark',offset(shelf,0,1,0),pick([0x51b493,0x90c36c]),w,.84,w);
        const tip=offset(shelf,0,rand(3,6),0);
        limb(shelf,tip,.16,0x184559);
        stamp('gem',tip,0xffc472,.48,1,.48);
      }
      for(let j=0;j<5;j++){
        const pad=land(s+rand(-6,6),side*rand(5.2,10),-.16);
        stamp('spark',pad,0x225964,1.3,.36,.92);
        for(let k=0;k<5;k++){
          const a=tau*k/5,dir=V(Math.cos(a),1,Math.sin(a));
          stamp('bud',pad.clone().addScaledVector(dir,.32),k%2?0xff627e:0xff9278,.24,.51,.24,dir);
        }
        stamp('spark',offset(pad,0,.48,0),gold,.19);
      }
    }
  }

  if(key==='ember'||key==='grinner'){
    const hot=key==='grinner';
    for(const side of sides) for(let s=sec.from+5;s<sec.to;s+=rand(9,16)){
      const x=side*rand(side<0?10:19,side<0?16:26);
      const base=land(s,x,-1), h=rand(16,28);
      let last=base;
      for(let j=1;j<=5;j++){
        const u=j/5;
        const next=land(s+3*u,x*(1-(hot ? .91 : .52)*u*u),h*Math.sin(u*1.44));
        limb(last,next,2.2*(1-.76*u),ink);
        const branch=offset(next,rand(-5,5),rand(2,7),rand(-6,6));
        limb(next,branch,.82*(1-.64*u),ink);
        if(hot){
          stamp('bud',offset(next,0,-1,0),0xff6b3e,.38,1.9,.38);
        }else{
          stamp('stone',branch,0x511837,5.5,2.5,4);
          stamp('stone',offset(branch,0,1.4,0),0xb73530,4.8,1.2,3.6);
          const fruit=offset(branch,0,-rand(3,6),0);
          limb(branch,fruit,.08,ink);
          stamp('spark',fruit,0x64eeb5,.48,.92,.48);
        }
        last=next;
      }
      for(let k=0;k<6;k++){
        const p=land(s+rand(-6,6),side*rand(5.4,10),-.35);
        const height=rand(.72,1.3);
        stamp('stone',p,0x281936,rand(.6,1.9),height,1.1);
        stamp('bud',offset(p,0,height*.88,0),hot?0xff3b35:gold,.17,rand(.3,.86),.17);
      }
    }
  }

  if(key==='clouds'){
    // Suspended gardens with trailing roots above the cloud layer.
    for(let s=sec.from+28;s<sec.to-15;s+=rand(24,36)){
      const x=pick(sides)*rand(25,49), y=rand(-6,16);
      const p=air(s,x,y), w=rand(5,10);
      stamp('gem',offset(p,0,-.61*w,0),0x512863,w,w,w);
      stamp('spark',p,0xffb974,w,.23*w,w);
      for(let j=0;j<7;j++){
        const a=j*tau/7, dx=Math.cos(a)*w*.67,dz=Math.sin(a)*w*.67;
        const root=offset(p,dx,0,dz),tip=offset(root,0,rand(4,11),0);
        limb(root,tip,.33,0x472854);
        stamp('stone',tip,pick([0xff615f,0xff97a5,0xbe3e72]),2.8,1.6,2.8);
        const bud=offset(root,0,-rand(6,17),0);
        limb(root,bud,.09,0x782c67);
        stamp('gem',bud,gold,.42,1.1,.42);
      }
    }
  }

  if(key==='forge'){
    // Concentric rings share the giant's tilted equatorial plane.
    const normal=up.clone().addScaledVector(P.right,.31).addScaledVector(P.fwd,.17).normalize();
    for(const r of [1070,1120,1230,1390]) stamp('ring',P.giant.position,r===1120?0xff6032:gold,r,r,r,normal);
    for(let j=0;j<410;j++){
      const s=rand(sec.from,sec.to), x=pick(sides)*rand(16,87);
      const p=air(s,x,Math.sin(s*.046)*14+rand(-5,5)+x*.21);
      const w=rand(.3,2.35);
      stamp('stone',p,pick([0x451e4e,0x812c4f,0x241439]),w,w*.73,w*1.32,rand(0,tau));
      stamp('spark',offset(p,0,.63*w,0),pick([gold,0xff512e]),w*.62,w*.17,w*.58);
    }
  }

  if(key==='beam'){
    // Constellations form a spiral around the ascent, in the road's own frame.
    for(let s=AT.crater+16;s<AT.top-6;s+=12){
      const q=at3(s,3,2,{}), r=19+5*Math.sin(s*.085);
      stamp('ring',V(q.x,q.y,q.z),pick([0x79eaff,0xf7a6ea,0xffdc94]),r,r,r,V(q.fx,q.fy,q.fz));
    }
    for(let i=0;i<300;i++){
      const s=rand(AT.crater+5,AT.land-12),a=s*.08+pick([0,2.09,4.19])+rand(-.22,.22);
      const r=rand(20,38),p=air(s,Math.sin(a)*r,Math.cos(a)*r);
      const q=at3(s,0,0,{});
      stamp('gem',p,pick([0x6dfaff,0xff8bae,gold,0xe5eaff]),.32,rand(.7,3.4),.32,V(q.fx,q.fy,q.fz));
    }
  }

  for(const [name,items] of batches){
    const bright=name==='spark'||name==='ring'||name==='bud';
    const flat=bright||name==='limb'||(name==='stone' && ['ember','grinner','forge'].includes(key));
    const mat=look.painted({flat,emis:bright ? .21 : 0,rim:.21,shadeMix:.2,fogK:name==='ring' ? .08 : 1});
    const mesh=new T.InstancedMesh(shapes[name],mat,items.length);
    items.forEach(([matrix,color],i)=>{mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,color);});
    P.g.add(mesh);
  }
}
