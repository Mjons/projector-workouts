// The first pass keeps the original landscape. The other three are staged
// in metres along the route so that the rider can pass and look back at them.
const skies = {
  painted: [null, [0x451e68,0xff9148,0xffda84], [0x121848,0x537bbd,0xbffaff], [0x177e9c,0xffc5ca,0xff87ad]],
  hyper: [null, [0x5b3293,0xff9245,0xffce89], [0x101736,0x455484,0x98ddff], [0x08768a,0x96ffd4,0xfff3ac]]
};
const ease = x => { x=Math.min(1,Math.max(0,x)); return x*x*(3-2*x); };
const tau=2*Math.PI;

export function lapScenery(T,parent,key){
  const race=key==='hyper', reef=key==='fathom', orbit=key==='bike';
  const batches=new Map(), obj=new T.Object3D(), tint=new T.Color(), point={};
  const shapes={
    gem:()=>new T.OctahedronGeometry(),
    globe:()=>new T.SphereGeometry(1,12,8),
    ring:()=>new T.TorusGeometry(1,.045,5,36),
    drum:()=>new T.CylinderGeometry(.86,1,2,10)
  };
  let x,y,z,size,cosYaw,sinYaw,yaw;
  function draw(type,color,a,b,c,w,h=w,d=w,rx=0,ry=0,rz=0){
    let mesh=batches.get(type);
    if(!mesh){
      const geo=shapes[type](), normal=geo.attributes.normal, shades=[];
      for(let j=0;j<normal.count;j++){
        const k=.7+.25*normal.getY(j)-.16*normal.getX(j);
        shades.push(k,k,.14+.86*k);
      }
      geo.setAttribute('color',new T.Float32BufferAttribute(shades,3));
      mesh=new T.InstancedMesh(geo,new T.MeshBasicMaterial({toneMapped:false,vertexColors:true}),256);
      mesh.name='Lap scenery '+type;
      mesh.count=0; mesh.frustumCulled=false;
      batches.set(type,mesh); parent.add(mesh);
    }
    obj.position.set(x+(a*cosYaw+c*sinYaw)*size,y+b*size,z+(c*cosYaw-a*sinYaw)*size);
    obj.scale.set(w*size,h*size,d*size);
    obj.rotation.set(rx,ry+yaw,rz,'YXZ');
    obj.updateMatrix();
    mesh.setMatrixAt(mesh.count,obj.matrix);
    mesh.setColorAt(mesh.count++,tint.setHex(color));
  }
  function print(phase,t,i){
    if(phase===1){ // silk lanterns
      draw('drum',i%3?0xff5536:0xff9b30,0,0,0,.68,.84,.68);
      draw('drum',0xffe68b,0,0,0,.72,.42,.72);
      for(const sign of [-1,1])draw('drum',0x582346,0,sign*.86,0,.53,.08,.53);
      draw('gem',0xffc249,.1*Math.sin(t),-1.32,0,.11,.51,.11,0,0,.2*Math.sin(t));
    }else{
      const ice=phase===2;
      for(let j=0;j<6;j++){
        const a=t*.23+j*tau/6, cs=Math.cos(a),sn=Math.sin(a);
        draw(ice?'gem':'globe',ice?0xabeaff:j%2?0xff789e:0xffd4cb,cs*.62,sn*.62,.23*sn,
          .64,ice?.12:.31,.13,0,0,a);
        if(ice)draw('gem',0xeaffff,cs*1.04,sn*1.04,.23*sn,.12,.24,.12,0,0,a);
      }
      draw('globe',ice?0xffffff:0xffb92b,0,0,0,.32);
    }
  }
  function space(phase,t,i){
    if(phase===1){ // comets with two tapering tails
      draw('gem',0xebfeff,0,0,0,.59,.65,.59,t,t*.6);
      for(let j=0;j<9;j++){
        const r=.41-j*.04;
        draw('globe',j<3?0x88faff:0x767bff,j*.59,j*.27,j*.36,.66,r,r,0,-.55,.39);
        draw('gem',0xddaaff,j*.41,j*.33,j*.4,r*.58);
      }
    }else if(phase===2){
      draw('globe',0x100a25,0,0,0,1.52);
      for(let j=0;j<3;j++)draw('ring',[0xfff4ab,0xff7524,0xe93263][j],0,0,0,1.59+j*.49,1.59+j*.49,.82,1.12+j*.12,.35*Math.sin(t*.18),0);
    }else{
      draw('globe',0xffffcb,0,0,0,.29);
      for(let j=0;j<24;j++){
        const r=.24+j*.078,a=t*.28+j*.48+(j%2)*Math.PI;
        draw('globe',j<7?0xffdbc1:j<15?0x72ffec:0x8481ff,r*Math.cos(a),r*.6*Math.sin(a),r*.8*Math.sin(a),.22-j*.006);
      }
    }
  }
  function desert(phase,t,i){
    if(phase===1){
      const c=[0xff4b47,0xffa828,0x29b8c0][i%3];
      draw('globe',c,0,0,0,1,1.22,1);
      draw('globe',0xffefb4,0,0,0,1.02,.71,1.02);
      draw('globe',c,0,0,0,1.04,.34,1.04);
      draw('drum',0x613044,0,-1.51,0,.21,.19,.21);
      draw('gem',0xffe963,0,-1.24,0,.11,.25,.11);
    }else if(phase===2){
      // Suspended storm cells with slowly pulsing electric filaments.
      for(let j=-2;j<=2;j++)draw('globe',j%2?0x343267:0x514377,j*.84,.24*Math.cos(j),.6*Math.sin(j),1.18,.77,1.03);
      for(let j=0;j<6;j++)draw('gem',Math.sin(t*1.7)>.35?0xf5ffff:0x839aff,.21,-.75-j*.53,0,.085,.52,.085,0,0,j%2?.66:-.66);
    }else{
      draw('drum',0x275170,0,0,0,.91,.19,.91);
      draw('globe',0xc0ffec,0,.18,0,.54,.38,.54);
      draw('ring',0xffef82,0,0,0,1.13,1.13,1,Math.PI*.5);
      for(const sign of [-1,1])draw('gem',0xffdf68,sign*1.33,0,0,1.18,.13,.62,0,0,sign*.22);
      draw('gem',0x65fffa,0,-.46,0,.24,.52+.12*Math.sin(t*4),.24);
    }
  }
  function ocean(phase,t){
    if(phase===1){
      const r=.82+.12*Math.cos(t*2);
      draw('globe',0xff8961,0,0,0,r,.56,r);
      draw('ring',0xffeb98,0,-.16,0,r,r,r,Math.PI/2);
      for(let j=0;j<5;j++)draw('gem',0xffcf85,(j-2)*.23,-.91,.22*Math.sin(j),.053,.78,.053,.18*Math.sin(t+j),0,.22*Math.sin(t+j*.6));
    }else if(phase===2){
      for(let j=0;j<16;j++){
        const a=t*1.35+j*.62;
        draw('globe',j%3?0x27efde:0xb7a3ff,.38*Math.cos(a),1.2-j*.16,.38*Math.sin(a),.13,.18,.13);
      }
    }else{
      for(let j=0;j<14;j++){
        const a=j*.56+t*.21,r=.09+j*.054;
        draw('globe',j%2?0xff93ae:0xffefb5,r*Math.cos(a),r*Math.sin(a),0,.14+j*.011);
      }
    }
  }
  return (scene,st,t,opt)=>{
    const phase=(st.lap-1)%4, s=st.s;
    const spacing=race?140:reef?15:orbit?65:23;
    const fade=ease((opt.length-s)/spacing);
    const active=phase!==0 && !(race && (s>=28300 || s>=13200&&s<16800) || orbit && (opt.diving||opt.away||s>=3000) || reef && s>13250);
    for(const mesh of batches.values()){mesh.visible=false; mesh.count=0;}
    if(orbit)scene.backgroundIntensity=active?[1,.7,.32,1.42][phase]:1;
    if(!active)return;
    if(skies[key]){
      const [top,hor,light]=skies[key][phase], u=opt.palette||opt.sky;
      const blend=(v,c,k)=>v.value.lerp(tint.setHex(c),k*fade);
      blend(race?u.uTop:u.uSky0,top,.68);
      blend(race?u.uHor:u.uSky1,hor,.53);
      if(race){
        scene.fog.color.lerp(tint.setHex(hor),.34*fade);
        opt.sun.color.lerp(tint.setHex(light),.54*fade);
        opt.sun.intensity*=1-(phase===2?.48:.12)*fade;
      }else{
        blend(u.uFog,hor,.29); blend(u.uRim,light,.66); blend(u.uLit,light,.44);
        blend(u.uSun,light,.78); blend(u.uRing,hor,.75); blend(u.uShade,top,.31);
        if(phase===2){
          u.uStars.value+=(1-u.uStars.value)*fade;
          u.uSunSize.value*=1-.48*fade;
          blend(u.uCloud,top,.64);
          blend(u.uSky1,top,.51);
          blend(u.uFog,top,.37);
        }
      }
    }
    const range=opt.low?5:8;
    for(let i=Math.floor(s/spacing);i<=Math.floor(s/spacing)+range;i++){
      const dist=(i+.43+.23*Math.sin(i*31))*spacing, ahead=(dist-s)/spacing;
      if(dist>=opt.length || ahead<=0 || ahead>=range || reef&&dist>=13250 ||
         race&&(dist>=28300||dist>=13200&&dist<16800) || orbit&&dist>=3000)continue;
      const time=t+i*13.73, drift=Math.sin(time*.53);
      const side=(i%2?1:-1)*(1+.32*Math.sin(i*7.5));
      const p=opt.at(dist,side*(race?79:reef?10:orbit?44:10),
        (race?60:reef?2:orbit?22:6.8)*(1+.30*Math.cos(i*14)+.14*drift),point);
      yaw=Math.atan2(p.fx??p.tx,p.fz??p.tz)+.24*drift;
      cosYaw=Math.cos(yaw);sinYaw=Math.sin(yaw);
      x=p.x;y=reef?Math.min(-2.5,p.y):p.y;z=p.z;
      size=(race?14:reef?1.5:orbit?6:1.48)*(1+.27*Math.sin(i*5))*ease(ahead)*ease((range-ahead)/1.65)*fade;
      if(orbit)space(phase,time,i);
      else if(reef)ocean(phase,time);
      else if(race)desert(phase,time,i);
      else {
        print(phase,time,i);
        if(!opt.low && i%3!==1){
          x+=cosYaw*size*2.1; z-=sinYaw*size*2.1; y+=size*(1.32+.45*drift);
          size*=.56;
          print(phase,time+1,i+1);
        }
      }
    }
    for(const mesh of batches.values())if(mesh.count){
      mesh.visible=true; mesh.instanceColor.needsUpdate=true; mesh.instanceMatrix.needsUpdate=true;
    }
  };
}
