import {smooth} from './circuit.js';

export function makeCity({T,frame,beside,centre,radius,NOISE,END,glowTex}){
  const world=new T.Group(), time={value:0}, air={value:0};
  const V=(...p)=>new T.Vector3(...p);
  let seed=712;
  const rand=()=> (seed=seed*16807%2147483647)/2147483647;
  const cube=new T.BoxGeometry(), sphere=new T.SphereGeometry(1,24,12);
  const basic=color=>new T.MeshBasicMaterial({color});
  function add(parent,geo,mat,p,x=1,y=x,z=x){
    const m=new T.Mesh(geo,mat);
    m.position.copy(p); m.scale.set(x,y,z); parent.add(m); return m;
  }
  const vertexShader=`varying vec3 wp;
    void main(){
      wp=(modelMatrix*vec4(position,1.)).xyz;
      gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
    }`;
  function shell(r,sky,body){
    return add(world,new T.SphereGeometry(r,112,76),new T.ShaderMaterial({
      side:sky?T.BackSide:T.FrontSide,transparent:sky,depthWrite:!sky,
      uniforms:{time,air},vertexShader,
      fragmentShader:NOISE+`uniform float time,air; varying vec3 wp;
        void main(){
          vec3 ray=normalize(wp-cameraPosition);`+body+END
    }),sky?V():centre);
  }
  // A harbour of reflected signs, with long streaks broken up by ripples.
  shell(radius,false,`
    float ripple=noise(vec3(wp.x*.9,wp.z*2.,time*.52));
    float band=wp.z*.35-wp.x*.12+ripple*.64;
    float lum=pow(noise(vec3(band,wp.x*.023,1.)),3.);
    vec3 light=mix(vec3(.0,.85,1.),vec3(1.,.015,.33),smoothstep(.25,.72,noise(vec3(band*.24,2.,2.))));
    vec3 c=vec3(.009,.007,.065)+light*lum*(.46+ripple);
    gl_FragColor=vec4(mix(c,vec3(.36,.04,.32),air*smoothstep(26.,110.,distance(wp,cameraPosition))),1.);`);
  const sky=shell(132,true,`
    float h=max(0.,ray.y);
    vec3 c=mix(vec3(.94,.08,.28),vec3(.16,.016,.32),smoothstep(.0,.31,h));
    c=mix(c,vec3(.004,.003,.064),smoothstep(.2,.68,h));
    float d=distance(ray,normalize(vec3(1.,.24,.14)));
    c+=vec3(1.,.18,.04)*.044/(.03+d);
    float stripe=smoothstep(.15,.19,fract(h*62.));
    c=mix(c,vec3(1.8,.45+h*2.,.19), (1.-smoothstep(.151,.153,d))*max(stripe,step(.26,h)));
    c+=.13*fbm(ray*6.+time*.015)*vec3(.56,.06,.92);
    gl_FragColor=vec4(c,air);`);
  sky.renderOrder=.5;

  // Every tower gets a different window rhythm and a luminous roofline.
  const towers=[], accents=[], dummy=new T.Object3D();
  const palette=[0x52eaff,0xff418a,0xffad49,0x8361ff,0x26ffe1];
  function part(list,p,w,h,d,yaw,col){
    dummy.position.copy(p); dummy.scale.set(w,h,d); dummy.rotation.set(0,yaw,0);
    dummy.updateMatrix(); list.push([dummy.matrix.clone(),new T.Color(col)]);
  }
  function batch(items,mat){
    const m=new T.InstancedMesh(cube,mat,items.length);
    items.forEach(([matrix,col],i)=>{m.setMatrixAt(i,matrix);m.setColorAt(i,col);});
    world.add(m);
  }
  const facade=new T.ShaderMaterial({
    uniforms:{time},
    vertexShader:`varying vec3 wp,local,tint;
      void main(){
        wp=(instanceMatrix*vec4(position,1.)).xyz;
        local=position*vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
        tint=instanceColor;
        gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
      }`,
    fragmentShader:NOISE+`uniform float time; varying vec3 wp,local,tint;
      void main(){
        vec2 coord=vec2(local.x+local.z,wp.y)*vec2(.95,1.1);
        vec2 f=fract(coord);
        float room=hash(vec3(floor(coord),floor(tint.b*100.)));
        float window=step(.16,f.x)*step(.36,f.y)*step(.44,room);
        vec3 base=vec3(.011,.009,.046)+tint*.032;
        vec3 c=base+mix(tint,vec3(1.,.7,.45),step(.86,room))*window*room*.85;
        c+=tint*.32*step(.9,fract(coord.y*.17));
        float dist=distance(cameraPosition,wp);
        c=mix(c,vec3(.27,.038,.38),smoothstep(25.,142.,dist)*.92);
        gl_FragColor=vec4(c,1.);`+END
  });
  for(const sign of [-1,1]) for(let row=0;row<3;row++){
    for(let s=1672+rand()*10;s<1890;s+=11+rand()*8){
      const off=sign*(19+row*20+rand()*6),p=beside(s,off);
      // Keep the approaches and the liner's takeoff corridor open.
      if(sign===1 && row===0 && s>1754 && s<1830) continue;
      let nearest=Infinity;
      for(let u=1616;u<1932;u+=4){
        const q=frame(u);
        nearest=Math.min(nearest,Math.hypot(q.x-p.x,q.z-p.z));
      }
      if(nearest<15) continue;
      const w=7+rand()*6,h=13+rand()*26+row*5,yaw=rand()*.65;
      const col=palette[Math.floor(rand()*palette.length)];
      const at=y=>p.clone().add(V(0,y,0));
      part(towers,at(h*.5-2),w,h+4,w,yaw,col);
      part(towers,at(h+1),w*.71,3,w*.71,yaw,col);
      for(const y of [h,h-1.2,3]) part(accents,at(y),w+.14,.23,w+.14,yaw,col);
      if(rand()<.55){
        part(accents,at(h+4),.15,5,.15,yaw,col);
        part(accents,at(h+6.5),.5,.5,.5,yaw,0xff4662);
      }
    }
  }
  batch(towers,facade);
  batch(accents,basic(0xffffff));

  // Giant luminous travel posters painted directly onto the glass signs.
  for(const [i,s] of [1718,1747,1772,1815,1844].entries()){
    const sign=i%2?1:-1,p=beside(s,sign*12),q=frame(s);
    const c=document.createElement('canvas'); c.width=384;c.height=576;
    const g=c.getContext('2d'),col=['#30ffea','#ff58bc','#ffd369','#82a1ff','#3bffea'][i];
    g.fillStyle='#100934';g.fillRect(0,0,384,576);
    g.strokeStyle=col;g.lineWidth=9;g.strokeRect(6,6,372,564);
    g.shadowColor=col;g.shadowBlur=24;g.fillStyle=col;g.textAlign='center';
    g.font='bold 84px sans-serif'; g.fillText(['NOVA','LUX','ORBIT','VIA','SKY'][i],192,116);
    g.beginPath();g.arc(192,296,98,0,Math.PI*2);g.fill();
    g.strokeStyle='white';g.beginPath();g.ellipse(192,296,156,38,i%2?.53:-.53,0,Math.PI*2);g.stroke();
    g.font='bold 40px sans-serif';g.fillText(['PORT 07','NIGHTS','EXPRESS','STELLAR','FERRY'][i],192,513);
    const map=new T.CanvasTexture(c); map.colorSpace=T.SRGBColorSpace;
    const poster=add(world,new T.PlaneGeometry(8,12),new T.MeshBasicMaterial({map,side:T.DoubleSide}),p.add(V(0,10,0)));
    poster.lookAt(q.x-q.fx*18,p.y,q.z-q.fz*18);
  }

  // Four draw calls for the entire traffic stream.
  const traffic=[], transform=new T.Matrix4();
  const models=[
    [sphere,0x262256,0,0,1.7,.45,.83],
    [sphere,null,0,.06,1.75,.14,.86],
    [sphere,0x80d6ff,.25,.27,.91,.32,.62],
    [cube,null,-3,0,3.6,.055,.14]
  ].map(([geo,color,x,y,w,h,d])=>{
    const mesh=new T.InstancedMesh(geo,basic(color??0xffffff),48);
    mesh.frustumCulled=false;
    if(color===null) for(let i=0;i<48;i++) mesh.setColorAt(i,new T.Color(palette[i%5]));
    world.add(mesh);
    return {mesh,offset:new T.Matrix4().makeScale(w,h,d).setPosition(x,y,0)};
  });
  for(let i=0;i<48;i++){
    const q=frame(1704+i%8*19);
    const across=i%3===0, sign=i%2?1:-1;
    const yaw=-Math.atan2(across?q.rz:q.fz,across?q.rx:q.fx)+(sign<0?Math.PI:0);
    traffic.push({q,across,sign,i,pose:new T.Matrix4().makeRotationY(yaw)});
  }

  // The liner climbs past the rider, showing its windows and four engine bells.
  const liner=new T.Group(); world.add(liner);
  const hull=new T.MeshStandardMaterial({color:0xbac8ff,emissive:0x231047,metalness:.32});
  const glass=basic(0x191039), gold=basic(0xffbd59), blue=basic(0x50faff);
  add(liner,sphere,hull,V(),14,2.85,3.8);
  add(liner,sphere,glass,V(0,.42,0),14.1,1.18,3.98);
  add(liner,sphere,blue,V(0,-.42,0),14.2,.15,4);
  add(liner,sphere,gold,V(2,2,0),9,.62,2.9);
  const windows=new T.InstancedMesh(cube,gold,42);
  liner.add(windows);
  let wi=0;
  for(const side of [-1,1]){
    for(let j=-10;j<=10;j++) windows.setMatrixAt(wi++,transform.makeScale(.56,.42,.31).setPosition(j,.53,side*3.97*Math.sqrt(1-j*j/199)));
    add(liner,sphere,hull,V(-3,0,side*4),5,.54,4.8);
    for(const x of [-5,4]){
      const z=side*4;
      add(liner,sphere,glass,V(x,-1,z),2,1.36,1.65);
      add(liner,sphere,blue,V(x,-2,z),1.37,.45,1.36);
      const jet=new T.Sprite(new T.SpriteMaterial({map:glowTex,color:0x52dfff,blending:T.AdditiveBlending,depthWrite:false}));
      jet.position.set(x,-3,z); jet.scale.set(6,11,1); liner.add(jet);
    }
  }
  const port=beside(1806,22);
  add(world,new T.CylinderGeometry(13,13,4,32),glass,port);
  add(world,new T.CylinderGeometry(13.1,13.1,.3,32),gold,port.clone().add(V(0,1.8,0)));
  return {world,update(s,t,cam,diving){
    time.value=t;
    air.value=diving?smooth(1635,1694,s)*smooth(1917,1852,s):0;
    sky.visible=air.value>0; sky.position.copy(cam.position);
    const lift=smooth(1750,1818,s),fly=smooth(1790,1860,s);
    liner.position.copy(port).add(V(54*fly,6+lift*16+fly*23+.24*Math.sin(t),-lift*20-fly*7));
    liner.rotation.set(.12*lift,.65*lift-.48,.26*fly,'YXZ');
    const near=s>1480 && s<1980;
    for(const {mesh} of models) mesh.visible=near;
    if(!near) return;
    for(const {pose,q,across,sign,i} of traffic){
      const travel=((t*(8+i%6)+i*17)%80-40)*sign;
      const a=across?travel:sign*(7+i%4), b=across?0:travel;
      pose.setPosition(q.x+q.rx*a+q.fx*b,q.y+(across?10:4)+i%5*2.4,q.z+q.rz*a+q.fz*b);
      for(const {mesh,offset} of models) mesh.setMatrixAt(i,transform.multiplyMatrices(pose,offset));
    }
    for(const {mesh} of models) mesh.instanceMatrix.needsUpdate=true;
  }};
}
