import {smooth} from './circuit.js';

export const makeSunspire=kit=>build(kit,false);
export const makeMoonbloom=kit=>build(kit,true);

function build({T,frame,beside,centre,radius,NOISE,END,glowTex},night){
  const world=new T.Group(), V=(...v)=>new T.Vector3(...v), tau=2*Math.PI;
  const time={value:0}, air={value:0}, pulse={value:0};
  let seed=night?5421:282;
  const rand=()=> (seed=seed*16807%2147483647)/2147483647;
  const basic=color=>new T.MeshBasicMaterial({color});
  function mesh(parent,geo,mat,p,x=1,y=x,z=x){
    const m=new T.Mesh(geo,mat);
    m.position.copy(p);m.scale.set(x,y,z);parent.add(m);return m;
  }
  function shell(sky,body){
    const mat=new T.ShaderMaterial({
      uniforms:{time,air,pulse},side:sky?T.BackSide:T.FrontSide,
      transparent:sky,depthWrite:!sky,
      vertexShader:`varying vec3 wp;
        void main(){wp=(modelMatrix*vec4(position,1.)).xyz;
          gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);}`,
      fragmentShader:NOISE+`varying vec3 wp; uniform float air,time,pulse;
        void main(){
          vec3 ray=normalize(wp-cameraPosition);
          float h=max(ray.y,0.);
          float dist=distance(cameraPosition,wp);`+body+END
    });
    const m=mesh(world,new T.SphereGeometry(sky?128:radius,112,76),mat,sky?V():centre);
    if(sky) m.renderOrder=.5;
    return m;
  }
  const sky=shell(true,night?`
    vec3 c=mix(vec3(.32,.085,.5),vec3(.006,.003,.053),smoothstep(.0,.54,h));
    float cloud=fbm(ray*4.+time*.012);
    c+=vec3(.23,.02,.3)*smoothstep(.4,.74,cloud);
    c+=step(.996,hash(floor(ray*235.)))*(.6+h);
    float moon=distance(ray,normalize(vec3(1.,.31,.11)));
    c+=vec3(.32,.9,1.)*(.024/(moon+.018)+1.-smoothstep(.101,.104,moon));
    gl_FragColor=vec4(c,air);`:`
    vec3 c=mix(vec3(1.5,.62,.22),vec3(.04,.4,.59),smoothstep(.0,.48,h));
    float cloud=fbm(ray*vec3(4.,18.,4.)+vec3(time*.03,0.,0.));
    c=mix(c,vec3(1.4,.86,.5),smoothstep(.49,.78,cloud)*.67);
    float d=distance(ray,normalize(vec3(-.82,.25,.52)));
    c+=vec3(1.,.54,.08)*(.05/(d+.015)+1.-smoothstep(.126,.132,d));
    c=mix(c,vec3(.22,.071,.13),1.-smoothstep(.11,.114,d));
    gl_FragColor=vec4(c,air);`);
  shell(false,night?`
    float vein=fbm(wp*.23+time*.016);
    float rim=exp(-abs(vein-.52)*90.);
    float ring=exp(-abs(dist-9.-pulse*32.)*.45);
    vec3 c=mix(vec3(.014,.005,.086),vec3(.023,.14,.21),vein);
    c+=vec3(.025,.76,.63)*rim*(.22+.64*pulse+.36*sin(wp.x*.23+time));
    c+=vec3(.34,.01,.42)*ring*pulse;
    gl_FragColor=vec4(mix(c,vec3(.21,.052,.32),smoothstep(35.,116.,dist)*air),1.);`:`
    float dune=fbm(wp*.055);
    float sand=sin(1.8*wp.x+3.*wp.z+dune*26.+time*.28);
    vec3 c=mix(vec3(.46,.092,.034),vec3(1.25,.66,.19),smoothstep(.23,.72,dune));
    c*=.88+.12*sand;
    gl_FragColor=vec4(mix(c,vec3(1.,.46,.13),air*smoothstep(23.,108.,dist)),1.);`);

  // Group static scenery by geometry. Each instance keeps its own colour.
  const batches=new Map(), dummy=new T.Object3D();
  const orb=new T.SphereGeometry(1,14,9), box=new T.BoxGeometry();
  const prism=new T.OctahedronGeometry(), block=new T.CylinderGeometry(.71,1,1,7);
  function add(geo,p,col,x,y,z,rot=0,lean=0,lit=false){
    dummy.position.copy(p); dummy.rotation.set(0,rot,lean,'YXZ');dummy.scale.set(x,y,z);dummy.updateMatrix();
    if(!batches.has(geo)) batches.set(geo,[[],[]]);
    batches.get(geo)[lit?1:0].push([dummy.matrix.clone(),new T.Color(col)]);
  }
  const above=(p,h)=>p.clone().add(V(0,h,0));
  const animations=[];
  if(night) grove(); else ruins();
  for(const [geo,groups] of batches) groups.forEach((items,lit)=>{
    if(!items.length) return;
    const mat=lit?basic(0xffffff):new T.MeshLambertMaterial({emissive:night?0x130832:0x371020,flatShading:true});
    mat.customProgramCacheKey=()=>night?'moon-haze':'sun-haze';
    mat.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
        outgoingLight=mix(outgoingLight,${night?'vec3(.19,.034,.31)':'vec3(.98,.39,.16)'},smoothstep(21.,124.,1./gl_FragCoord.w)*.84);
        #include <opaque_fragment>`);
    };
    const inst=new T.InstancedMesh(geo,mat,items.length);
    items.forEach(([m,c],i)=>{inst.setMatrixAt(i,m);inst.setColorAt(i,c);});
    world.add(inst);
  });
  batches.clear();

  const dots=[];
  for(let i=0;i<1400;i++){
    const p=beside(1670+rand()*210,rand()*60-30);
    dots.push(p.x,p.y+rand()*19,p.z);
  }
  const moteGeo=new T.BufferGeometry();
  moteGeo.setAttribute('position',new T.Float32BufferAttribute(dots,3));
  const motes=new T.Points(moteGeo,new T.PointsMaterial({size:night?.55:.31,map:glowTex,transparent:true,
    depthWrite:false,blending:T.AdditiveBlending,color:night?0xffea65:0xffd87e}));
  world.add(motes);
  return {world,update(s,t,cam,diving){
    time.value=t;
    air.value=diving?smooth(1634,1695,s)*smooth(1915,1858,s):0;
    sky.position.copy(cam.position);sky.visible=air.value>0;
    pulse.value=smooth(1734,1777,s)*smooth(1832,1791,s);
    motes.visible=air.value>0;
    motes.position.set(Math.sin(t*.7)*2,Math.sin(t)*1.5,Math.cos(t*.57)*3);
    for(const animate of animations) animate(s,t);
  }};

  function ruins(){
    const gold=0xffdf61, teal=0x21f5f5, bronze=0x944129;
    const cap=new T.ConeGeometry(1,1,4);
    for(const side of [-1,1]){
      for(let i=0;i<21;i++){
        const p=beside(1670+i*11,side*(37+rand()*27)), h=10+rand()*22;
        const r=8+rand()*8;
        add(block,above(p,h*.4),bronze,r,h,r);
        add(block,above(p,h*.91),0xf69048,r*.77,h*.1,r*.77);
        add(block,above(p,h*1.05),0xd26032,r*.58,h*.21,r*.58);
      }
      for(const s of [1698,1731,1762,1795,1824,1850]){
        const p=beside(s,side*(11+rand()*6)),h=10+rand()*11;
        const q=frame(s), yaw=-Math.atan2(q.rz,q.rx);
        add(box,above(p,h*.46),0xd57036,4,h,4,yaw);
        add(box,above(p,1.3),bronze,6,3,6,yaw);
        add(box,above(p,h),0x652535,5.1,2,5.1,yaw);
        for(const y of [3,h-1,h+1]) add(box,above(p,y),gold,5.3,.24,5.3,yaw,0,true);
        add(cap,above(p,h+3),0xffb42f,3.6,4,3.6,yaw+.785);
        const face=p.clone().add(V(-side*q.rx*2.1,0,-side*q.rz*2.1));
        for(let j=0;j<3;j++) add(prism,above(face,4+j*1.65),teal,.21,.75,.52,yaw,0,true);
      }
    }
    // Nested sun dials turn above the road and open into a corridor of light.
    const gate=new T.Group(), q=frame(1770);
    gate.position.copy(beside(1770,0));gate.rotation.y=-Math.atan2(q.rz,q.rx);world.add(gate);
    const wheels=[];
    for(let i=0;i<3;i++){
      const ring=new T.Group(), r=9+i*1.65;gate.add(ring);wheels.push(ring);
      mesh(ring,new T.TorusGeometry(r,.53,8,56),basic(0x79303b),V());
      mesh(ring,new T.TorusGeometry(r,.18,6,56),basic(i===1?teal:gold),V(0,0,.52));
      for(let j=0;j<16;j++){
        const a=j*tau/16;
        const gem=mesh(ring,prism,basic(i===1?gold:teal),V(Math.cos(a)*r,Math.sin(a)*r,.56),.63,1.07,.4);
        gem.rotation.z=a+Math.PI/2;
      }
    }
    animations.push((s,t)=>wheels.forEach((w,i)=>{
      w.rotation.z=(i===1?-1:1)*(t*.17+pulse.value*1.2);
      w.position.z=(i-1)*(1+4*pulse.value);
    }));
    // Suspended temple terraces drifting above the canyon.
    for(let i=0;i<6;i++){
      const p=beside(1708+i*27,(i%2?1:-1)*26), temple=new T.Group();
      world.add(temple);
      mesh(temple,new T.ConeGeometry(7,9,4),basic(0x763139),V(0,-4,0)).rotation.z=Math.PI;
      mesh(temple,box,basic(gold),V(),10,.65,10);
      mesh(temple,cap,basic(0xf48926),V(0,4,0),7,8,7);
      mesh(temple,prism,basic(teal),V(0,-10,0),1,2,1);
      animations.push((s,t)=>{temple.position.copy(p);temple.position.y+=25+Math.sin(t*.65+i)*2;temple.rotation.y=t*.12+i;});
    }
    const sail=new T.BufferGeometry();
    sail.setAttribute('position',new T.Float32BufferAttribute([0,0,0, 0,6,0, 1,2,2, 0,0,6],3));
    sail.setIndex([0,1,2,1,3,2,2,3,0]);
    for(let i=0;i<7;i++){
      const boat=new T.Group();world.add(boat);
      const size=i===0?1.5:.58+rand()*.45;
      boat.scale.setScalar(size);
      mesh(boat,orb,basic(0x592039),V(),4,.65,1);
      mesh(boat,orb,basic(teal),V(0,-.32,0),4.2,.18,1.05);
      mesh(boat,box,basic(gold),V(0,3,0),.13,7,.13);
      for(const sign of [-1,1]){
        const wing=mesh(boat,sail,new T.MeshBasicMaterial({color:sign>0?0xff6040:0xffed9d,side:T.DoubleSide}),V());
        wing.scale.z=sign;
      }
      animations.push((s,t)=>{
        const u=smooth(1686,1850,s);
        const station=i?1696+i*21+u*36:1746+u*85;
        const side=i?(i%2?1:-1)*(10+5*Math.sin(t*.45+i)):19-39*u;
        const f=frame(station);
        boat.position.copy(beside(station,side));boat.position.y+=(i?11+i%3*5:9)+Math.sin(t+i);
        boat.rotation.set(.19*Math.sin(t+i),-Math.atan2(f.fz,f.fx)+.4,.06,'YXZ');
      });
    }
  }

  function grove(){
    const cap=new T.SphereGeometry(1,20,8,0,tau,0,Math.PI/2);
    const colours=[0xfe528f,0x8e54ff,0x158cd4,0xe755d7];
    const lamps=[0xffc371,0xf2aaff,0x4bfff5,0xff97db];
    for(const sign of [-1,1]){
      for(let i=0;i<52;i++){
        const row=i%3, s=1670+i*4;
        const p=beside(s,sign*(12+row*14+rand()*6));
        const h=5+row*7+rand()*9,r=Math.min(h*.51,7+row*2);
        const idx=Math.floor(rand()*4),crown=above(p,h);
        add(block,above(p,h*.43),0x555492,r*.2,h,r*.2);
        add(cap,crown,colours[idx],r,r*.62,r);
        add(orb,crown,lamps[idx],r*1.018,r*.092,r,0,0,true);
        add(orb,above(crown,-r*.15),0x6cb6fa,r*.54,r*.18,r*.54);
        for(let j=0;j<11;j++){
          const a=tau*j/11, d=.26+.65*rand();
          const spot=crown.clone().add(V(r*d*Math.cos(a),r*.62*Math.sqrt(1-d*d),r*d*Math.sin(a)));
          add(orb,spot,lamps[idx],r*.11,r*.074,r*.11,0,0,true);
          if(row===0 && j%2===0){
            const end=crown.clone().add(V(.79*r*Math.cos(a),0,.79*r*Math.sin(a))),len=r*(.24+.62*rand());
            add(block,above(end,-len*.5),lamps[idx],.026,len,.026,0,0,true);
            add(orb,above(end,-len),lamps[idx],.18,.37,.18,0,0,true);
          }
        }
      }
      for(let i=0;i<82;i++){
        const p=beside(1680+rand()*184,sign*(5+rand()*8));
        const h=.32+rand()*1.65;
        add(block,above(p,h*.5),0x0aa28d,.05,h,.05);
        for(let j=0;j<5;j++) add(orb,above(p,h),i%2?0x30ffd4:0xff77ab,.14,.58,.14,j*tau/5,1,true);
        add(orb,above(p,h+.21),0xffeb87,.25,.25,.25,0,0,true);
      }
    }

    // Each pair of scalloped wings folds around the thorax. Draw the eye spots,
    // veins and luminous margins in wing coordinates so they follow the beat.
    const wing=new T.PlaneGeometry(1,1,32,24);
    const wingMat=new T.ShaderMaterial({
      uniforms:{time,pulse},side:T.DoubleSide,
      vertexShader:`varying vec2 st;uniform float time;
        void main(){
          st=uv;
          float u=uv.x,v=uv.y;
          float span=sin(3.14159*v);
          float edge=.74+.24*v+.09*cos(v*10.)+.026*sin(v*38.);
          vec3 p=vec3((v-.5)*(1.4+4.2*u)+.28*u,.36*u*u*sin(time*3.+v*4.),u*edge*(2.6+1.6*span));
          gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
        }`,
      fragmentShader:`varying vec2 st;uniform float pulse;
        void main(){
          float u=st.x,v=st.y;
          vec3 c=mix(vec3(.035,.005,.13),vec3(.28,.027,.89),u);
          c=mix(c,vec3(.02,1.28,1.18),smoothstep(.56,.92,u));
          float veins=pow(.5+.5*cos(46.*v+u*4.),18.);
          c*=1.-.72*veins;
          float eye=min(distance(st,vec2(.64,.71)),distance(st,vec2(.58,.26))*1.32);
          c=mix(c,vec3(1.45,.44,.08),1.-smoothstep(.125,.14,eye));
          c=mix(c,vec3(.03,.003,.13),1.-smoothstep(.086,.097,eye));
          c+=vec3(.66,1.2,1.5)*(1.-smoothstep(.025,.047,eye));
          c=mix(c,vec3(.88,.09,.67),smoothstep(.93,.97,u));
          gl_FragColor=vec4(c*(1.+pulse*.42),1.);`+END
    });
    const bodyMat=basic(0x331048), eyeMat=basic(0xffea78);
    for(let i=0;i<12;i++){
      const moth=new T.Group();world.add(moth);
      const size=i?.22+rand()*.34:1.48;
      moth.scale.setScalar(size);
      mesh(moth,orb,bodyMat,V(),1.72,.38,.35);
      mesh(moth,orb,bodyMat,V(1.18,0,0),.56,.51,.49);
      const wings=[];
      for(const sign of [-1,1]){
        const panel=mesh(moth,wing,wingMat,V(),1,1,sign);
        panel.frustumCulled=false;
        wings.push(panel);
        mesh(moth,orb,eyeMat,V(1.38,.11,sign*.39),.21,.22,.14);
        const feeler=mesh(moth,block,bodyMat,V(1.72,.64,sign*.43),.038,1.42,.038);
        feeler.rotation.set(sign*.44,0,-.75);
        mesh(moth,orb,eyeMat,V(2.22,1.09,sign*.68),.098);
      }
      animations.push((s,t)=>{
        const u=smooth(1690,1833,s);
        const station=i?1696+i*12+u*30:1743+u*84;
        const f=frame(station);
        const off=i?Math.sin(i*12.9+t*.6)*9:8*Math.cos(u*5.2)+4*pulse.value;
        moth.position.copy(beside(station,off));
        moth.position.y+=(i?5+i%4*3:8+11*smooth(1785,1824,s))+Math.sin(t*1.2+i);
        moth.rotation.set(.23*Math.cos(t+i),-Math.atan2(f.fz,f.fx)+.31*Math.sin(t*.83+i),.35,'YXZ');
        const beat=.37+.83*Math.sin(t*(i?4.9:2.56)+i);
        wings.forEach(m=>{m.rotation.x=-m.scale.z*(i?beat:beat*(1-.55*pulse.value));});
      });
    }
  }
}
