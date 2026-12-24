import {smooth} from './circuit.js';

export const makeInferno = kit => landscape(kit,false);
export const makeFrostfall = kit => landscape(kit,true);

function landscape({T,frame,beside,centre,radius,NOISE,END,glowTex},ice){
  const world=new T.Group(), V=(...v)=>new T.Vector3(...v);
  const time={value:0}, air={value:0}, eruption={value:0};
  const uniforms={time,air,eruption,centre:{value:centre}};
  let seed=ice?981:371;
  const random=()=> (seed=seed*16807%2147483647)/2147483647;
  const basic=color=>new T.MeshBasicMaterial({color});
  function place(geo,material,p,parent=world){
    const m=new T.Mesh(geo,material);
    m.position.copy(p); parent.add(m); return m;
  }
  const shellVertex=`varying vec3 wp;
    void main(){
      wp=(modelMatrix*vec4(position,1.)).xyz;
      gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
    }`;
  function shell(sky,body){
    const mat=new T.ShaderMaterial({
      uniforms,vertexShader:shellVertex,side:sky?T.BackSide:T.FrontSide,
      transparent:sky||ice,depthWrite:!sky&&!ice,
      fragmentShader:NOISE+`
        varying vec3 wp;
        uniform float time,air,eruption;
        uniform vec3 centre;
        void main(){
          vec3 ray=normalize(wp-cameraPosition);
          float dist=distance(cameraPosition,wp);
          float h=max(ray.y,0.);`+body+END
    });
    const obj=place(new T.SphereGeometry(sky?126:radius,128,88),mat,sky?V():centre);
    obj.renderOrder=sky ? .5 : ice ? .7 : 0;
    return obj;
  }
  const sky=shell(true,ice?`
    vec3 c=mix(vec3(.48,.47,.96),vec3(.019,.044,.21),smoothstep(.0,.34,h));
    c=mix(c,vec3(.004,.003,.055),smoothstep(.33,.68,h));
    float angle=atan(ray.z,ray.x);
    for(int i=0;i<3;i++){
      float a=angle+float(i)*1.7;
      float base=.21+float(i)*.12+.09*sin(a*4.+time*.26)+.046*sin(a*11.-time*.41);
      float y=h-base;
      float rays=noise(vec3(a*74.,time*.44,float(i)));
      float veil=smoothstep(-.035,.018,y)*exp(-max(y,0.)*8.);
      c+=mix(vec3(.01,1.3,.74),vec3(.62,.04,1.),smoothstep(.0,.18,y)+.15*float(i))*veil*(.25+rays);
    }
    float moon=distance(ray,normalize(vec3(1.,.24,-.26)));
    c+=vec3(.5,.85,1.)*(.018/(moon+.02)+1.-smoothstep(.077,.08,moon));
    c+=step(.997,hash(floor(ray*165.)))*smoothstep(.15,.6,h);
    c=mix(vec3(.001,.006,.04),c,smoothstep(-25.,2.,distance(wp,centre)-${radius.toFixed(1)}));
    gl_FragColor=vec4(c,air);`:`
    float ash=fbm(ray*6.+vec3(time*.026,0.,0.));
    vec3 c=mix(vec3(1.45,.26,.018),vec3(.065,.004,.052),smoothstep(.02,.54,h+ash*.29));
    c*=.4+ash;
    float sun=distance(ray,normalize(vec3(1.,.27,.26)));
    c+=vec3(1.,.24,.026)*(.056/(sun+.012)+1.-smoothstep(.11,.114,sun));
    c+=vec3(.54,.047,.002)*eruption*(1.-h);
    gl_FragColor=vec4(c,air);`);
  if(ice) place(new T.SphereGeometry(radius-25,88,64),basic(0x031238),centre);
  const surface=shell(false,ice?`
    float vein=noise(vec3(wp.xz*.28,1.));
    float frost=smoothstep(.49,.88,fbm(wp*.16));
    float crack=1.-smoothstep(.002,.012,abs(vein-.54));
    float glancing=1.-max(0.,dot(normalize(wp-centre),-ray));
    vec3 c=mix(vec3(.004,.15,.37),vec3(.067,.87,.92),vein);
    c+=vec3(.45,.79,1.)*(frost+.58*crack);
    float a=.25+.55*pow(glancing,3.)+.45*frost+.36*crack;
    a=mix(a,1.,smoothstep(15.,40.,dist));
    gl_FragColor=vec4(c,mix(.98,min(a,1.),air));`:`
    vec3 p=vec3(wp.xz*.24,time*.078);
    float rock=fbm(p+noise(p*1.7));
    float molten=smoothstep(.39,.6,rock);
    float rim=1.-smoothstep(.0,.055,abs(rock-.5));
    vec3 c=mix(vec3(.045,.003,.011),vec3(1.38,.055,.001),molten);
    c+=vec3(1.25,.39,.022)*(rim+.8*smoothstep(.61,.77,rock));
    c=mix(c,vec3(.62,.054,.006),air*smoothstep(42.,115.,dist));
    gl_FragColor=vec4(c,1.);`);

  // Faceted cliff clusters, with a clear corridor around the curved branch.
  const shards=[], dummy=new T.Object3D();
  function shard(p,r,h,lean,colour){
    dummy.position.copy(p); dummy.rotation.set(0,random()*6.28,lean,'YXZ');
    dummy.scale.set(r,h,r);dummy.updateMatrix();
    shards.push([dummy.matrix.clone(),new T.Color(colour)]);
  }
  const heights=ice?[0x72cfff,0x5489ff,0xb4fff4]:[0x44213a,0x241331,0x722035];
  for(const sign of [-1,1]) for(let row=0;row<2;row++){
    for(let s=1664;s<1888;s+=row?7:5){
      const off=sign*(row?40+random()*24:14+random()*8);
      if(!row && (ice?s>1750 && s<1820: s>1720 && s<1814)) continue;
      const p=beside(s,off), r=row?6+random()*9:2+random()*4;
      const h=row?15+random()*29:3+random()*12;
      shard(p,r,h,(random()-.5)*.44,heights[Math.floor(random()*3)]);
      if(ice) shard(p.clone().add(V(1,0,-2)),r*.4,h*1.25,.36,0x95ffff);
    }
  }
  const pillar=new T.CylinderGeometry(ice?.07:.8,1.22,1,ice?5:7,1,false);
  pillar.translate(0,.38,0);
  const cliffMat=new T.ShaderMaterial({
    uniforms,defines:{FROST:ice?1:0},
    vertexShader:`varying vec3 tint,wp; varying float height;
      void main(){
        wp=(instanceMatrix*vec4(position,1.)).xyz;
        height=position.y; tint=instanceColor;
        gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
      }`,
    fragmentShader:`varying vec3 tint,wp; varying float height;
      void main(){
        vec3 n=normalize(cross(dFdx(wp),dFdy(wp)));
        float light=.5+.5*dot(n,normalize(vec3(-.3,.35,.8)));
        float haze=smoothstep(20.,118.,distance(wp,cameraPosition));
        #if FROST
          vec3 c=tint*(.12+light*light*.92)*(.44+height);
          c+=vec3(.09,.36,.5)*pow(1.-abs(dot(n,normalize(cameraPosition-wp))),3.);
          c=mix(c,vec3(.32,.3,.78),haze);
        #else
          vec3 c=tint*(.24+light);
          c+=vec3(.92,.044,.002)*exp(-max(height,0.)*14.)*(.4+light);
          c=mix(c,vec3(.54,.062,.023),haze*.8);
        #endif
        gl_FragColor=vec4(c,1.);`+END
  });
  const cliffs=new T.InstancedMesh(pillar,cliffMat,shards.length);
  shards.forEach(([m,col],i)=>{cliffs.setMatrixAt(i,m);cliffs.setColorAt(i,col);});
  world.add(cliffs);

  const dust=new T.BufferGeometry(), coords=[];
  for(let i=0;i<1700;i++){
    const p=beside(1670+random()*210,random()*60-30);
    coords.push(p.x,p.y+random()*34,p.z);
  }
  dust.setAttribute('position',new T.Float32BufferAttribute(coords,3));
  const particles=new T.Points(dust,new T.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`uniform float time; varying float glow;
      void main(){
        vec3 p=position;
        float speed=1.+fract(p.x)*2.;
        p.y+=mod(time*speed*${ice?'-1.':'1.'}+p.z,23.)-11.5;
        p.z+=sin(p.y*.32+time)*1.4;
        vec4 v=viewMatrix*vec4(p,1.);
        glow=smoothstep(.5,4.,-v.z)*(.5+.4*sin(time*speed+p.z));
        gl_Position=projectionMatrix*v; gl_PointSize=clamp(88./max(1.,-v.z),1.,9.);
      }`,
    fragmentShader:`varying float glow;void main(){
      float strength=1.-smoothstep(.08,.5,length(gl_PointCoord-.5));
      gl_FragColor=vec4(${ice?'1.,1.,1.':'1.,.59,.06'},strength*glow);}`
  }));
  world.add(particles);
  const animate=ice?glacier():caldera();
  return {world,update(s,t,cam,skyOpacity){
    time.value=t;
    air.value=skyOpacity;
    if(ice) surface.renderOrder=skyOpacity>0 ? .7 : .3;
    sky.position.copy(cam.position);sky.visible=air.value>0;
    particles.visible=air.value>0;
    eruption.value=smooth(1730,1742,s)*smooth(1810,1770,s);
    animate(s,t);
  }};

  function glacier(){
    const glass=new T.MeshStandardMaterial({color:0x8aefff,emissive:0x1953aa,roughness:.16,metalness:.23,flatShading:true});
    const bright=basic(0xc3ffff);
    // Walk the road's normal around a vaulted arch, with descending icicles.
    for(const s of [1717,1840]){
      const q=frame(s), arch=new T.Group();
      arch.position.set(q.x,q.y-2,q.z);arch.rotation.y=-Math.atan2(q.rz,q.rx);
      world.add(arch);
      for(let i=0;i<17;i++){
        const a=i*Math.PI/16, x=Math.cos(a)*13,y=Math.sin(a)*17;
        const rock=place(new T.DodecahedronGeometry(1,0),glass,V(x,y,0),arch);
        rock.scale.set(3.1,3.4,3.2);rock.rotation.z=a;
        const length=1+random()*5;
        place(new T.ConeGeometry(.48,length,5),bright,V(x,y-length*.5,-2),arch).rotation.z=Math.PI;
      }
    }
    const falls=[];
    for(const [s,off] of [[1739,-19],[1823,21]]){
      const p=beside(s,off);
      for(let i=0;i<18;i++){
        const h=18+Math.cos(i*.46)*1.6;
        falls.push([new T.Matrix4().makeScale(.48,h,.57).setPosition(p.x+Math.sin(i*.4)*1.2,p.y+h*.5,p.z+i*.62-5),new T.Color(i%3?0x5eb3ff:0xd0ffff)]);
      }
    }
    const cascade=new T.InstancedMesh(new T.CylinderGeometry(1,.6,1,6),basic(0xffffff),falls.length);
    falls.forEach(([m,c],i)=>{cascade.setMatrixAt(i,m);cascade.setColorAt(i,c);});
    world.add(cascade);

    // A ray's flexible wing beats travel from the shoulders to the wing tips.
    const ray=new T.Group();world.add(ray);
    const wing=new T.PlaneGeometry(2,2,64,24);
    const mat=new T.ShaderMaterial({
      uniforms,side:T.DoubleSide,
      vertexShader:`uniform float time;varying vec2 st;
        void main(){
          st=position.xy;
          float w=abs(st.x);
          float wave=sin(time*1.6-w*3.4-st.y*.82);
          float chord=pow(1.-w,.68);
          vec3 p=vec3(7.*st.y*chord-6.*w*w,2.2*wave*w+1.4*chord*(1.-st.y*st.y),16.*st.x);
          gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
        }`,
      fragmentShader:`varying vec2 st; uniform float time;
        void main(){
          float x=abs(st.x);
          float veins=pow(.5+.5*cos(st.y*23.+x*12.-time*1.4),9.);
          float spots=1.-smoothstep(.09,.17,length(fract(vec2(x*13.,st.y*6.+x*2.))-.5));
          vec3 c=mix(vec3(.045,.014,.29),vec3(.36,.028,.64),x);
          c+=vec3(.04,1.6,1.8)*(veins*.43+spots+smoothstep(.86,1.,abs(st.y)));
          gl_FragColor=vec4(c,1.);`+END
    });
    place(wing,mat,V(),ray).frustumCulled=false;
    const orb=new T.SphereGeometry(1,16,10), skin=basic(0x5630bd), light=basic(0x57fff9);
    place(orb,skin,V(1,.2,0),ray).scale.set(7,1.9,3.4);
    for(const sign of [-1,1]){
      place(orb,light,V(5,1.4,sign*1.85),ray).scale.set(.86,.51,.67);
      place(orb,skin,V(7,.22,sign*2.3),ray).scale.set(3,.61,.62);
    }
    const tail=Array.from({length:22},(_,i)=>{
      const m=place(orb,i%3?skin:light,V(-5-i,0,0),ray);
      m.scale.set(1.65,1-i*.039,1-i*.039);
      return m;
    });
    return (s,t)=>{
      const progress=smooth(1712,1832,s);
      const p=beside(1803-23*progress,44-59*progress);
      ray.position.copy(p);ray.position.y-=4.5;
      ray.rotation.set(.04*Math.sin(t),1.92,.04);
      ray.visible=s>1680 && s<1900;
      tail.forEach((m,i)=>{
        m.position.z=Math.sin(t*1.8-i*.27)*i*.12;
        m.rotation.y=-Math.atan(.0324*i*Math.cos(t*1.8-i*.27));
        m.position.y=Math.sin(t-i*.28)*.58;
      });
    };
  }

  function caldera(){
    const lava=basic(0xff7411), hot=basic(0xffe458);
    const basalt=new T.MeshStandardMaterial({color:0x3d1634,emissive:0x280516,flatShading:true});
    const mouths=[];
    for(const [s,off,h,r] of [[1724,-32,23,17],[1787,26,19,17],[1827,-28,28,20],[1868,34,22,19]]){
      const base=beside(s,off), summit=base.clone().add(V(0,h,0));
      mouths.push(summit);
      place(new T.CylinderGeometry(r*.24,r,h+3,15),basalt,base.clone().add(V(0,(h-3)/2,0)));
      place(new T.CylinderGeometry(r*.26,r*.24,1,20),hot,summit);
      const glow=new T.Sprite(new T.SpriteMaterial({map:glowTex,color:0xff6912,depthWrite:false,blending:T.AdditiveBlending}));
      glow.position.copy(summit);glow.scale.set(32,23,1);world.add(glow);
      for(let i=0;i<9;i++){
        const a=i*6.283/9, points=[];
        for(let j=0;j<=6;j++){
          const k=j/6,b=a+Math.sin(i+j*2)*.065;
          points.push(base.clone().add(V(Math.cos(b)*r*(.25+k*.77),h-(h+3)*k,Math.sin(b)*r*(.25+k*.77))));
        }
        place(new T.TubeGeometry(new T.CatmullRomCurve3(points),20,.18+random()*.32,5),lava,V());
      }
    }
    const ejecta=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),basic(0xffffff),384);
    ejecta.frustumCulled=false;world.add(ejecta);
    const pieces=Array.from({length:ejecta.count},(_,i)=>{
      ejecta.setColorAt(i,new T.Color([0xff3000,0xff9e14,0xffed72][i%3]));
      const a=random()*Math.PI*2;
      return {p:mouths[i%4],dx:Math.cos(a),dz:Math.sin(a),delay:random(),speed:.22+random()*.22,h:7+random()*16};
    });

    // A horned serpent arcs out of the lava and dives beneath it again.
    const orb=new T.SphereGeometry(1,14,10), thorn=new T.ConeGeometry(1,1,7);
    const head=new T.Group();world.add(head);
    place(orb,basalt,V(),head).scale.set(3.6,2.6,2.5);
    place(orb,basalt,V(2.7,-.73,0),head).scale.set(2.8,1.28,2.12);
    place(orb,lava,V(2.74,-1.19,0),head).scale.set(2.76,.32,2.18);
    for(const sign of [-1,1]){
      const horn=place(thorn,hot,V(-2.2,2,sign*1.43),head);
      horn.scale.set(.85,4.6,.85);horn.rotation.z=.92;
      place(orb,hot,V(1.75,.64,sign*2.06),head).scale.set(1,.62,.48);
      place(orb,basalt,V(2,.64,sign*2.45),head).scale.set(.13,.46,.16);
      place(orb,lava,V(4.6,.04,sign*.84),head).scale.set(.43,.32,.42);
    }
    const segments=Array.from({length:26},(_,i)=>{
      const group=new T.Group(),r=2.48-i*.079;
      place(orb,basalt,V(),group).scale.set(r*1.25,r,r);
      place(orb,lava,V(-.45,0,0),group).scale.set(r*.65,r*1.04,r*1.04);
      place(thorn,i%3?lava:hot,V(0,r,0),group).scale.set(r*.48,r*1.6,r*.46);
      world.add(group);return group;
    });
    const q=frame(1788);
    function pose(obj,u,t){
      const x=19*Math.sin(u), y=13*Math.cos(u);
      obj.position.set(q.x+q.rx*x,q.y-2+y,q.z+q.rz*x);
      obj.rotation.set(.09*Math.sin(t+u),-Math.atan2(q.rz,q.rx),Math.atan2(-13*Math.sin(u),19*Math.cos(u)),'YXZ');
      obj.visible=y>-6 && u>-2.1 && u<2.1;
    }
    return (s,t)=>{
      const phase=-2.3+6.9*smooth(1700,1810,s);
      pose(head,phase,t);
      segments.forEach((m,i)=>pose(m,phase-(i+1)*.091,t));
      ejecta.visible=s>1450 && s<1960;
      if(!ejecta.visible) return;
      pieces.forEach(({p,dx,dz,delay,speed,h},i)=>{
        const u=(delay+t*speed)%1, boost=.32+eruption.value*.94;
        dummy.position.set(p.x+dx*u*23,p.y+boost*h*4*u*(1-u)-u*u*20,p.z+dz*u*23);
        dummy.scale.set(.29,.4+u*.45,.29);dummy.rotation.set(t+i,u,t);
        dummy.updateMatrix();ejecta.setMatrixAt(i,dummy.matrix);
      });
      ejecta.instanceMatrix.needsUpdate=true;
    };
  }
}
