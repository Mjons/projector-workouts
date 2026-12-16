import {smooth} from './circuit.js';

export function makeEden({T,frame,beside,centre,radius,NOISE,END,glowTex}){
  const world = new T.Group();
  const up=new T.Vector3(0,1,0);
  let seed = 671;
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const tau = Math.PI * 2;
  const time = {value:0}, air = {value:0};
  const shadows=Array.from({length:17},()=>new T.Vector3(0,0,1));
  function shell(size,side,fragment){
    const material = new T.ShaderMaterial({
      side, transparent: side === T.BackSide, depthWrite: side === T.FrontSide,
      uniforms:{time,air,centre:{value:centre},shadows:{value:shadows}},
      vertexShader:`varying vec3 wp;
        void main(){ wp=(modelMatrix*vec4(position,1.)).xyz;
          gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.); }`,
      fragmentShader:NOISE+`varying vec3 wp; uniform float time,air;
        const vec3 sunDir=vec3(.907,.26,-.33);
        uniform vec3 shadows[17],centre;
        const vec3 haze=vec3(.38,.74,.85);
        void main(){vec3 ray=normalize(wp-cameraPosition);`+fragment+END
    });
    const m = new T.Mesh(new T.SphereGeometry(size,128,88),material);
    world.add(m);
    return m;
  }
  const ocean = shell(radius,T.FrontSide,`
    vec3 normal=normalize(wp-centre);
    float reef=fbm(wp*.065);
    float ripple=noise(vec3(wp.x*.65+time*.52,wp.z*1.8,time*.26));
    float foam=1.-smoothstep(.01,.06,abs(ripple-.57));
    float grazing=pow(1.-max(0.,dot(normal,-ray)),4.);
    vec3 water=mix(vec3(.001,.032,.19),vec3(.003,.71,.49),smoothstep(.25,.7,reef));
    water+=vec3(.12,.34,.36)*foam*(.12+reef*.48);
    float glint=dot(reflect(ray,normalize(normal+vec3(ripple-.5,0.,reef-.5)*.21)),sunDir);
    water+=vec3(1.,.82,.4)*pow(max(glint,0.),180.)*1.3;
    water=mix(water,haze,grazing*.31);
    if(air>.0){
      for(int i=0;i<17;i++){
        vec2 delta=(wp.xz-shadows[i].xy)/shadows[i].z;
        if(i<8) delta.y*=1.65;
        water*=.35+.65*smoothstep(.0,1.,dot(delta,delta));
      }
    }
    water=mix(water,haze,air*smoothstep(30.,115.,distance(wp,cameraPosition)));
    gl_FragColor=vec4(water,1.);`);
  ocean.position.copy(centre);
  const sky = shell(116,T.BackSide,`
    float h=max(ray.y,0.);
    vec3 sky=mix(vec3(.96,.56,.39),vec3(.015,.39,.95),smoothstep(0.,.25,h));
    sky=mix(sky,vec3(.04,.055,.46),smoothstep(.25,.88,h));
    float d=distance(ray,sunDir);
    sky+=vec3(1.,.5,.18)*(.053/(d+.035)+3.*(1.-smoothstep(.068,.07,d)));
    float clouds=fbm(vec3(ray.xz*2.3/(.24+h)+time*.01,h*4.));
    sky=mix(sky,vec3(1.5,1.18,1.05),smoothstep(.53,.74,clouds)*smoothstep(.0,.16,h)*.86);
    gl_FragColor=vec4(sky,air);`);
  sky.renderOrder = 0.5;

  // Batch the island gardens by shape. Mist softens the far cliffs.
  const rock = new T.DodecahedronGeometry(1,0), ball = new T.SphereGeometry(1,10,7);
  const stem = new T.CylinderGeometry(.72,1,1,8);
  const leaf = new T.BufferGeometry();
  const verts = [];
  for(let i=0;i<=8;i++){
    const u=i/8, w=Math.sin(Math.PI*u);
    for(const k of [-1,0,1]) verts.push(u,.32*w-.19*u-.08*w*Math.abs(k),k*w*.19);
  }
  const faces=[];
  for(let i=0;i<24;i+=3) for(let j=i;j<i+2;j++) faces.push(j,j+1,j+3,j+1,j+4,j+3);
  leaf.setAttribute('position',new T.Float32BufferAttribute(verts,3));
  leaf.setIndex(faces); leaf.computeVertexNormals();
  const batches=new Map(), dummy=new T.Object3D();
  function plant(shape,p,col,x,y,z,yaw=0,tilt=0){
    dummy.position.copy(p); dummy.rotation.set(0,yaw,tilt,'YXZ'); dummy.scale.set(x,y,z); dummy.updateMatrix();
    if(!batches.has(shape)) batches.set(shape,[]);
    batches.get(shape).push([dummy.matrix.clone(),new T.Color(col)]);
  }
  const shift = (p,x,y,z) => p.clone().add(new T.Vector3(x,y,z));
  function palm(p,h){
    const lean = random()*.55-.275;
    plant(stem,shift(p,0,h*.47,0),0x804060,h*.046,h*1.1,h*.046,0,lean);
    const crown=shift(p,-Math.sin(lean)*h*.5,h*.96,0);
    for(let i=0;i<12;i++){
      const k=h*(.55+.38*random());
      plant(leaf,crown,[0x069d88,0x23d891,0xb6ef54,0x078f90][i%4],k,k,k,i*2.4,i*.078-.29);
    }
    for(let i=0;i<5;i++) plant(ball,shift(crown,.12*h*Math.cos(i*1.26),-.08*h,.12*h*Math.sin(i*1.26)),0xff743b,h*.056,h*.1,h*.056);
  }
  const falls=[];
  let shadowIndex=8;
  function island(p,r,h,floating){
    shadows[shadowIndex++].set(p.x-h*.24,p.z,r*1.55);
    const deck = shift(p,0,h,0);
    plant(rock,shift(deck,0,-r*.55,0),0x383566,r,r*.84,r);
    plant(rock,shift(deck,0,-r*.13,0),0x087568,r*1.06,r*.42,r*1.06);
    plant(rock,deck,0x91df51,r,r*.34,r);
    for(let i=0;i<13;i++){
      const a=i*2.4, c=Math.cos(a), sn=Math.sin(a), b=shift(deck,c*r*.71,r*.22,sn*r*.71);
      plant(rock,b,i%2?0x13af75:0x57c848,r*.36,r*(.14+random()*.25),r*.32);
      if(i%4===0) palm(b,r*(.76+random()*.88));
      for(let j=0;j<6;j++) plant(leaf,b,i%3?0xff4982:0xffb62b,r*.42,r*.51,r*.5,j*1.05,j*.17);
    }
    if(floating){
      const lip=shift(deck,-r*.92,0,0);
      const fall=new T.Mesh(new T.CylinderGeometry(r*.22,r*.32,h,18,1,true),new T.ShaderMaterial({
        uniforms:{time},side:T.DoubleSide,transparent:true,depthWrite:false,
        vertexShader:'varying vec2 v; void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader:NOISE+`varying vec2 v;uniform float time; void main(){
          float stream=noise(vec3(v.x*45.,v.y*4.+time*4.,0.));
          gl_FragColor=vec4(mix(vec3(.05,.63,.94),vec3(1.4),stream),(.46+stream*.54)*smoothstep(.0,.22,v.y));`+END
      }));
      fall.position.copy(lip); fall.position.y-=h*.5; world.add(fall);
      falls.push(shift(lip,0,-h,0));
    }
  }
  for(const sign of [-1,1]){
    for(let i=0;i<22;i++){
      const p=beside(1670+i*11,sign*(54+random()*34)), h=12+random()*33;
      plant(rock,p,0x346397,15,h,17,random()*tau);
      plant(rock,shift(p,0,h*.34,0),0x22767d,14,h*.74,16,random()*tau);
    }
  }
  for(const [s,off,r,h] of [[1693,-23,9,18],[1718,27,8,1],[1740,-32,11,2],[1750,34,9,24],[1786,26,7,1],[1812,-26,8,20],[1838,19,7,1],[1854,-19,7,1],[1865,32,11,22]]){
    island(beside(s,off),r,h,h>5);
  }
  function batch(shape,n){
    const mat = new T.MeshLambertMaterial({side:T.DoubleSide,emissive:0x100d20});
    mat.onBeforeCompile = shader => {
      shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>',`
        outgoingLight=mix(outgoingLight,vec3(.12,.41,.67),smoothstep(22.,121.,length(vViewPosition))*.86);
        #include <opaque_fragment>`);
    };
    const m = new T.InstancedMesh(shape,mat,n);
    world.add(m);
    return m;
  }
  for(const [shape,items] of batches){
    const m=batch(shape,items.length);
    items.forEach(([matrix,c],i)=>{m.setMatrixAt(i,matrix);m.setColorAt(i,c);});
  }
  batches.clear();

  // A family of sail-backed grazers wading in the same direction as the rider.
  // Keep their progress tied to distance so even a slow ride catches the calves.
  const herd = batch(ball,640), color = new T.Color();
  herd.frustumCulled=false;
  const family=[[1715,12,1.05],[1732,-13,1.46],[1741,-8,.67],[1750,11,1.24],[1762,15,.76],[1771,-12,1.5],[1786,-9,.82],[1792,11,1.13]];
  const local = new T.Object3D(), axis = new T.Vector3(), mid = new T.Vector3();
  const headPivot = new T.Object3D();
  let count=0;
  function oval(c,x,y,z,a,b,d,angle=0){
    dummy.position.set(x,y,z); dummy.scale.set(a,b,d);
    if(angle===null) dummy.quaternion.setFromUnitVectors(up,axis.normalize());
    else dummy.rotation.set(0,0,angle);
    dummy.updateMatrix(); dummy.matrix.premultiply(local.matrix);
    herd.setMatrixAt(count,dummy.matrix); herd.setColorAt(count++,color.set(c));
  }
  function link(c,a,b,r){
    axis.subVectors(b,a); mid.lerpVectors(a,b,.5);
    oval(c,mid.x,mid.y,mid.z,r,axis.length()*.56+r*.76,r,null);
  }
  function migrate(s,t){
    count=0;
    family.forEach(([base,off,k],i)=>{
      const at=base+Math.max(0,Math.min(180,s-1680))*.34;
      const p=beside(at,off), q=frame(at), phase=t*2.35+i*4;
      shadows[i].set(p.x-.5*k,p.z,3.7*k);
      local.position.copy(p); local.rotation.y=-Math.atan2(q.fz,q.fx);
      local.scale.setScalar(k); local.updateMatrix();
      const skin=i%2?0x277bb0:0x129c92, gold=0xffb538, belly=0xffdfa2;
      const y=2.65+.1*Math.cos(phase*2);
      oval(skin,0,y,0,2.42,1.41,1.25);
      oval(belly,.12,y-.59,0,2.11,.96,1.11);
      for(let j=0;j<4;j++){
        const a=(j%2?1:-1)*1.24, z=j<2?-.74:.74, step=phase+Math.PI*(j%2)+ (j<2?0:Math.PI);
        const hip=new T.Vector3(a,y,z), knee=new T.Vector3(a+.35*Math.sin(step)-a*.18,1.18,z);
        const foot=new T.Vector3(a+.77*Math.sin(step),-.38+.59*Math.max(0,Math.cos(step)),z);
        link(skin,hip,knee,.55); link(skin,knee,foot,.4);
        oval(0xb1fff8,foot.x,.06,z,.77,.08,.55);
      }
      for(let j=0;j<9;j++){
        oval(skin,-1.65-j*.55,y-.13*j+.47*Math.sin(j*.43+phase*.6),0,1.07,.79-j*.076,.8-j*.08,.23-.2*Math.cos(j*.43+phase*.6));
        oval(j%2?gold:0xff5467,1.5-j*.55,y+1.18-.049*(j-2)**2,0,.35,1.05-j*.09,.16,.42);
        for(const sign of [-1,1]) oval(gold,1.5-j*.39,y+.46+.23*Math.sin(j),sign*(1.15-.068*(j-4)**2),.14,.2,.1);
      }
      // As we catch up, the closer animals look back over the inside shoulder.
      const turn=Math.sign(off)*smooth(32,7,at-s)*smooth(-14,2,at-s);
      let last=new T.Vector3(1.23,y+.28,0);
      for(let j=1;j<=8;j++){
        const a=j/8, next=new T.Vector3(1.23+2.2*a+.26*Math.sin(a*6+phase*.45)-a*a*Math.abs(turn),y+.28+4.2*a-a*a*Math.abs(turn),-a*a*turn*1.4);
        link(skin,last,next,.91-.51*a); last=next;
      }
      headPivot.position.copy(last); headPivot.rotation.y=turn*1.98;
      headPivot.updateMatrix(); local.matrix.multiply(headPivot.matrix);
      oval(skin,.25,0,0,.93,.71,.67);
      oval(belly,.92,-.2,0,.7,.42,.57);
      for(const sign of [-1,1]){
        oval(0xff6271,-.45,.48,sign*.34,.27,.83,.15,.84);
        oval(0xfff7cb,.44,.12,sign*.59,.25,.25,.12);
        oval(0x161339,.49,.12,sign*.67,.16,.18,.08);
        oval(0xffffff,.54,.18,sign*.74,.054,.054,.04);
      }
    });
    herd.count=count; herd.instanceMatrix.needsUpdate=true; herd.instanceColor.needsUpdate=true;
  }

  const mist = new T.SpriteMaterial({map:glowTex,color:0xfff6ea,transparent:true,depthWrite:false,opacity:.42});
  function puff(p,size){
    const m=new T.Sprite(mist); m.position.copy(p); m.scale.set(size,size*.6,1); world.add(m);
    return m;
  }
  for(const s of [1665,1885]) for(let i=0;i<48;i++){
    const p=beside(s+random()*36-18,(random()-.5)*140);
    p.y=-24+random()*8;
    puff(p,22+random()*27);
  }
  const spray=falls.flatMap(p=>Array.from({length:6},()=>puff(shift(p,random()*5-2.5,1,random()*5-2.5),9)));
  const pollen=[];
  for(let i=0;i<900;i++){
    const p=beside(1690+random()*175,random()*52-26);
    pollen.push(p.x,p.y+random()*13,p.z);
  }
  const seeds=new T.BufferGeometry();
  seeds.setAttribute('position',new T.Float32BufferAttribute(pollen,3));
  const motes=new T.Points(seeds,new T.PointsMaterial({color:0xffed94,size:.45,map:glowTex,transparent:true,depthWrite:false,blending:T.AdditiveBlending}));
  world.add(motes);
  return {world,update(s,t,cam,diving){
    time.value=t;
    air.value=diving ? smooth(1638,1695,s)*smooth(1915,1857,s) : 0;
    sky.visible=air.value>0;
    sky.position.copy(cam.position);
    herd.visible=s>1450 && s<1980;
    if(herd.visible) migrate(s,t);
    spray.forEach((m,i)=>{m.position.y=falls[Math.floor(i/6)].y+1.2+Math.sin(t*2+i);});
    motes.position.y=Math.sin(t*.8);
    motes.position.z=Math.sin(t*.4)*2;
  }};
}
