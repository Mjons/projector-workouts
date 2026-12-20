// Small wildlife tableaux anchored to the terrain, with a short moving camera
// for each. Build the next site only on approach and share each mesh across laps.
export function habitats({T,life,scene,kit,at3,lineAt,floorAt,silt}){
  const V=(...v)=>new T.Vector3(...v),pi=Math.PI,tau=pi*2;
  const {merge,mtx,SPH,SPH_LO,CONE,tubeAlong}=life;
  const oval=(col,x,y,z,a,b,c,rx=0,ry=0,rz=0)=>({g:SPH,m:mtx(x,y,z,rx,ry,rz,a,b,c),col});
  const tube=(col,r,d,...points)=>({g:tubeAlong(points.map(p=>V(...p)),r,d,{n:7,rings:14}),col});
  const skin=new T.MeshPhongMaterial({vertexColors:true,side:T.DoubleSide,shininess:19,emissive:0x06131c});
  const lit=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide});
  function form(parent,parts,material=skin){
    const m=new T.Mesh(merge(parts),material);parent.add(m);return m;
  }
  const scratch=new T.Object3D();
  function school(parent,geometry,material,count){
    const mesh=new T.InstancedMesh(geometry,material,count);
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);mesh.frustumCulled=false;parent.add(mesh);return mesh;
  }
  function instance(m,i,x,y,z,a,b,c,rx=0,ry=0,rz=0){
    scratch.position.set(x,y,z);scratch.rotation.set(rx,ry,rz,'YXZ');scratch.scale.set(a,b,c);
    scratch.updateMatrix();m.setMatrixAt(i,scratch.matrix);
  }
  function grazing(g){
    const grey=0x849fa7,parts=[
      oval(grey,0,0,0,.62,.65,1.43),oval(0xaec3bf,0,-.25,-.37,.53,.44,.91),
      oval(grey,0,-.12,-1.12,.48,.48,.56),oval(0x516575,0,-.34,-1.48,.42,.31,.29),
      oval(0x8b9ea3,0,-.53,-1.5,.36,.13,.24),
      tube(grey,.42,.12,[0,0,.66],[0,.04,1.45],[0,.24,1.91])];
    for(const side of [-1,1]){
      parts.push(oval(0x112032,side*.33,-.06,-1.45,.053,.055,.057),
        oval(0xb2e2ef,side*.35,-.042,-1.49,.015,.015,.015),
        oval(0x102535,side*.134,-.215,-1.733,.046,.036,.018),
        oval(0x617885,side*.57,-.29,-.34,.16,.093,.5,0,side*.57),
        oval(grey,side*.29,.22,1.99,.43,.055,.18,0,-side*.43));
    }
    // A striped remora lies along the back, facing the same way as its host.
    parts.push(oval(0x1e3b46,.1,.62,-.12,.095,.064,.48),
      oval(0xc6e8e4,.1,.673,-.2,.053,.022,.34),
      oval(0x3c6070,.1,.62,.36,.018,.092,.083));
    const adult=form(g,parts),calf=adult.clone();g.add(calf);calf.scale.setScalar(.54);
    const nose=V();let dust=0;
    return (t,dt)=>{
      adult.rotation.x=.12+.12*Math.sin(t*1.9);
      adult.position.set(0,.93+.19*Math.sin(t*1.9),.55*Math.cos(t*.88));
      calf.position.set(-1.38,1.26+.15*Math.cos(t*1.6),.95+.52*Math.sin(t*.94));calf.rotation.set(.1,.34*Math.sin(t*.81),.15);
      dust+=dt*(kit.quality?19:7);
      adult.localToWorld(nose.set(0,-.5,-1.61));
      while(dust>=1){dust--;silt.add(nose.x,nose.y,nose.z,Math.sin(t*34)*.34,.22,.25,1.75,.12,.7,.38)}
    };
  }
  function bubbleNet(g){
    const whale=life.make('bryde');
    // Long, pale pectorals distinguish this pair from the earlier surface lunge.
    for(const d of [-1,1]){
      const fin=form(whale,[oval(0xdcedf1,d*.146,-.035,-.055,.04,.012,.166,.15,d*.77)]);
      fin.rotation.z=-d*.19;
    }
    const mate=whale.clone();g.add(whale,mate);
    const fish=school(g,merge([
      {g:SPH_LO,m:mtx(0,0,0,0,0,0,.066,.105,.37),col:0x97cde2},
      {g:CONE,m:mtx(0,0,.35,-pi/2,0,0,.018,.2,.12),col:0xb9e2ff}
    ]),skin,340);
    const beads=school(g,SPH_LO,new T.MeshBasicMaterial({color:0xb6f6ff,transparent:true,opacity:.65,depthWrite:false}),600);
    return t=>{
      for(const [i,m] of [whale,mate].entries()){
        const a=t*.44+i*pi,r=10+1.7*Math.cos(a*2);
        m.position.set(r*Math.cos(a),-2.4+2.5*Math.sin(2*a),r*Math.sin(a));
        m.rotation.set(.35*Math.cos(2*a),-a+pi,.24,'YXZ');
      }
      fish.count=kit.quality===0?105:kit.quality===1?205:340;
      for(let i=0;i<fish.count;i++){
        const a=i*2.4+t*1.22,y=Math.sin(i*31.7+t*.9)*2.25;
        const r=(1.3+3.6*(i*.613%1))*(1-.06*y*y)*(1+.14*Math.sin(t*2));
        instance(fish,i,Math.cos(a)*r,y,Math.sin(a)*r,1,1,1,.18*Math.sin(a),-a+pi,.4*Math.cos(t*3+i));
      }
      beads.count=kit.quality===0?160:kit.quality===1?340:600;
      for(let i=0;i<beads.count;i++){
        const h=(i*.618+t*.14)%1,a=i*2.39996+t*.44-3*h,r=8.9-4.1*h+.38*Math.sin(i*72),k=.033+.098*(i*.331%1);
        instance(beads,i,r*Math.cos(a),h*13-6,r*Math.sin(a),k,k,k);
      }
      fish.instanceMatrix.needsUpdate=beads.instanceMatrix.needsUpdate=true;
    };
  }
  function hatGarden(g){
    const parts=[oval(0x46284f,0,0,0,.41,.335,.41)];
    for(let i=0;i<164;i++){
      const y=i/164,a=i*2.4,d=Math.sqrt(1-y*y),n=V(d*Math.sin(a),y,d*Math.cos(a));
      const m=new T.Matrix4().compose(n.clone().multiplyScalar(.42),new T.Quaternion().setFromUnitVectors(V(0,1,0),n),V(.024,.44+.1*Math.sin(i),.024));
      parts.push({g:CONE,col:i%4?0x422945:0xb5708b,m});
    }
    for(let i=-7;i<=7;i++){
      const a=i*.132;parts.push(oval(i%2?0xffbd78:0xffdbb0,Math.sin(a)*.18,.594,Math.cos(a)*.18,.036,.067,.255,.16,a));
    }
    const urchin=form(g,parts);urchin.position.y=.27;
    for(let i=0;i<11;i++){
      const a=i*2.4,q=urchin.clone(),r=1.25+i*.16;
      q.position.set(Math.cos(a)*r,.17,Math.sin(a)*r);q.scale.setScalar(.47+i*.025);q.rotation.y=a;g.add(q);
    }
    return t=>{urchin.rotation.z=.063*Math.sin(1.6*t);urchin.rotation.y=.33*Math.sin(.46*t)};
  }
  function seahorses(g){
    const amber=0xffb034,parts=[oval(amber,0,.22,0,.154,.29,.13),
      tube(amber,.12,.086,[0,.28,0],[-.115,.55,0],[-.064,.74,0],[.055,.8,0]),
      oval(amber,.075,.78,0,.152,.101,.097),
      tube(0xffcd5f,.06,.038,[.15,.755,0],[.245,.72,0],[.353,.71,0]),
      tube(amber,.093,.012,[0,.06,0],[-.094,-.19,0],[.09,-.4,0],[.24,-.315,0],[.174,-.218,0],[.105,-.278,0]),
      oval(0xffe097,-.161,.31,0,.073,.113,.02)];
    for(let i=0;i<10;i++)parts.push(oval(0xf67727,-.141,.12+i*.067,0,.042,.026,.027));
    for(const d of [-1,1])parts.push(oval(0x153133,.12,.82,d*.089,.039,.039,.026),oval(0xfff7db,.13,.83,d*.11,.011,.011,.011));
    const m=form(g,parts,skin),partner=m.clone();g.add(partner);
    const grass=[];for(let i=0;i<17;i++){
      const x=(i-8)*.23,z=-.52-.9*Math.sin(i*2.7)**2;
      grass.push(tube(i%2?0x69b98c:0xb2b751,.05,.005,[x,-.2,z],[x+.25,.55,z],[x-.2,1.23,z],[x+.19,2+Math.cos(i)*.67,z]));
    }
    form(g,grass);
    return t=>{
      for(const [i,h] of [m,partner].entries()){
        const d=i?-1:1;h.position.set(-d*(.55+.137*Math.cos(t*1.5)),.71+.11*Math.sin(t*1.65+i),0);
        h.rotation.set(0,i*pi+.24*Math.sin(t),d*.16*Math.cos(t*1.3));
      }
    };
  }
  function angels(g){
    const core=form(g,[oval(0xff7826,0,.16,0,.11,.22,.11),oval(0xffc351,0,-.02,0,.067,.21,.077),
      ...[-1,1].map(d=>oval(0xff702a,d*.075,.37,0,.034,.1,.036,0,0,-d*.24))],lit);
    const pearl=new T.MeshPhongMaterial({color:0xccefff,emissive:0x285d88,transparent:true,opacity:.46,depthWrite:false,shininess:65});
    const mantle=new T.Mesh(SPH,pearl);mantle.scale.set(.167,.48,.175);core.add(mantle);
    for(const side of [-1,1]){
      const wing=new T.Group(),blade=new T.Mesh(SPH,pearl);blade.scale.set(.22,.132,.042);
      blade.position.x=side*.205;wing.position.set(side*.075,.097,0);wing.add(blade);core.add(wing);
    }
    const flock=[core];for(let i=1;i<13;i++){const m=core.clone();g.add(m);flock.push(m)}
    return t=>flock.forEach((m,i)=>{
      m.visible=kit.quality>0||i<5;if(!m.visible)return;
      const a=i*2.4+t*.21,r=i?1.35+i*.19:0;
      m.position.set(Math.sin(a)*r,Math.cos(a)*r+.14*Math.sin(t*2+i),i?-1-i*.22:0);
      m.rotation.z=.25*Math.cos(t+i);
      m.children[1].rotation.z=.85*Math.sin(t*4+i);
      m.children[2].rotation.z=-m.children[1].rotation.z;
    });
  }
  function spongeGarden(g){
    const sponge=new T.LatheGeometry([[.2,0],[.51,.29],[.6,1.3],[.44,1.72],[.315,1.74],[.27,1.3],[.1,.86]].map(p=>new T.Vector2(...p)),18);
    const stem=new T.Mesh(sponge,new T.MeshPhongMaterial({color:0xcafafa,emissive:0x46667c,side:T.DoubleSide}));
    g.add(stem);
    for(let i=0;i<12;i++){
      const a=i*2.4,p=stem.clone(),r=1.57+.28*i;
      p.position.set(Math.cos(a)*r,-.28,Math.sin(a)*r-2);p.scale.setScalar(.48+i*.058);p.rotation.z=.16*Math.sin(i);g.add(p);
    }
    const spider=form(g,[oval(0xe68618,0,0,0,.046,.086,.054)],lit);
    for(let i=0;i<8;i++){
      const a=(i%4-1.5)*.64+(i<4?0:pi);
      const leg=form(spider,[tube(0xffbf44,.018,.006,[0,0,0],[.23,.02,.16],[.39,.03,.09],[.48,.07,-.19])],lit);
      leg.rotation.z=a;
    }
    return t=>{
      spider.position.set(.15*Math.sin(t*.83),.96+.22*Math.sin(t),.57);
      spider.children.forEach((leg,i)=>leg.rotation.y=.16*Math.sin(3*t+pi*i));
    };
  }
  // Bathyphysa conifera. The float, digestive bodies and trailing filaments
  // share a stem. Animate the soft tissue in the vertex shader in one draw.
  function spaghetti(g){
    const n=kit.quality?52:32,parts=[],time={value:0};
    const tint=[0x84f9cc,0x76baff,0xc1f5ad,0x94e8fc,0xa9b4ff];
    const core=[oval(0xffd681,0,1.96,0,.48,.91,.45),oval(0xfff9c6,0,2.95,0,.24,.37,.27)];
    for(let i=0;i<n;i++){
      const a=i*2.39996,h=1.14+2.1*i/n,r=.87+.95*(i*.618%1);
      const p=(radius,y,twist)=>V(Math.cos(a+twist)*radius,y,Math.sin(a+twist)*radius);
      const y=h-.85+1.6*Math.sin(i*7.41);
      const end=p(r,y,.55),tip=end.clone().add(V(.06*Math.sin(a),-.11,.03));
      parts.push({g:tubeAlong([p(.19,h,0),p(.53,h+.13,.01),p(.8*r,y+.24,.29),end,tip],.138,.047,{rings:19,n:8,arm:i+.1}),col:tint[i%5]});
      parts.push(oval(0xba6ae6,tip.x,tip.y,tip.z,.057,.074,.057));
      const bulb=p(.46,h,0);
      core.push(oval(i%3?0xffb344:0xfff8ba,bulb.x,h,bulb.z,.14,.24,.14));
      if(i%2===0){
        const thread=[];
        for(let j=0;j<=32;j++){
          const v=j/32,q=p(.36+v*(.68+i%5*.13),1.55-v*(4.95-i%6*.23),v*.67);
          q.x+=.055*Math.sin(j*1.54+i);q.z+=.05*Math.cos(j*1.54+i);thread.push(q);
        }
        parts.push({g:tubeAlong(thread,.027,.009,{rings:52,n:4,arm:i+.1}),col:i%4?0xb695ff:0x77bbff});
      }
    }
    const membrane=new T.ShaderMaterial({
      uniforms:{clock:time},vertexColors:true,transparent:true,depthWrite:false,
      vertexShader:`
        uniform float clock; varying vec3 pigment; varying float edge;
        void main(){
          vec3 p=position;
          float k=smoothstep(.25,1.6,length(p.xz))+.9*smoothstep(0.,3.,-p.y);
          p.x+=k*.14*sin(clock*1.17+p.y*2.+p.z);
          p.z+=k*.16*cos(clock*.87+p.x*1.8+p.y);
          p.y+=.084*k*sin(clock*1.55+p.z*2.);
          pigment=color; vec4 mv=modelViewMatrix*vec4(p,1.);
          edge=pow(clamp(1.-abs(dot(normalize(normalMatrix*normal),normalize(-mv.xyz))),0.,1.),2.);
          gl_Position=projectionMatrix*mv;
        }`,
      fragmentShader:`
        varying vec3 pigment; varying float edge;
        void main(){
          gl_FragColor=vec4(pigment*(.55+edge*.62)+vec3(.1,.18,.32)*edge,.47+edge*.36);
          #include <colorspace_fragment>
        }`
    });
    form(g,core,lit);
    const colony=form(g,parts,membrane);
    colony.geometry.computeBoundingBox();
    const b=colony.geometry.boundingBox;
    g.scale.setScalar(7/(b.max.y-b.min.y));
    return t=>{time.value=t;g.rotation.y=.35*t;g.rotation.z=.13*Math.sin(t*.63)};
  }
  function hunters(g){
    const C=new T.Color(),fish=life.fishGeo({
      r:life.prof([[0,.035],[.09,.137],[.29,.143],[.82,.046],[1,.017]]),w:()=>.53,
      tailSize:.19,eyes:[.11,.026,.03],pecs:[.22,.12],anal:[.66,.045,.39],
      col:p=>C.set(p.y>.057?0x09aba6:p.y>-.042?0xc2e938:0xffd331),finCol:0xffc314,
      extras:[{g:life.fin([[-.44,.09],[-.38,.21],[-.19,.19],[.41,.054],[.41,.016],[-.21,.095]]),
        m:mtx(0,0,0,0,-pi/2,0),col:0x1482de}]});
    const mahi=school(g,fish,life.animalMat({swim:[.064,.91,9,0]}),3);
    const bait=school(g,life.fishGeo({r:u=>.014+.105*Math.sin(pi*u),w:()=>.6,n:6,rings:7,
      col:p=>C.set(p.y>.04?0x26619b:0xd2faff),finCol:0x91d8ea}),skin,224);
    return t=>{
      const wave=t*.68;
      for(let i=0;i<3;i++){
        const a=wave+i*tau/3;
        instance(mahi,i,2.4*Math.sin(a),.61*Math.cos(2*a+i),1.1*Math.cos(a),1.68,1.68,1.68,0,a-pi/2,.17*Math.sin(a));
      }
      for(let i=0;i<bait.count;i++){
        const a=i*2.4-t*1.45,y=2*i/bait.count-1,r=(.72+.62*(i%13)/13)*Math.sqrt(1-y*y);
        const x=r*Math.sin(a),z=r*Math.cos(a);
        const gap=Math.max(0,1-Math.abs(x-2.4*Math.sin(wave)))*.54;
        instance(bait,i,x,y+(y<0?-gap:gap),z,.21,.21,.21,.16*Math.cos(a),a+pi/2,.32*Math.sin(a*3));
      }
      mahi.instanceMatrix.needsUpdate=bait.instanceMatrix.needsUpdate=true;
    };
  }
  function gathering(g){
    form(g,[oval(0x48372e,0,-.19,0,2.8,1.47,2.8)]);
    const crabs=school(g,life.B.swimCrab.geo,skin,96);
    const squid=school(g,life.B.giantSquid.geo,skin,5);
    return t=>{
      for(let i=0;i<crabs.count;i++){
        const a=i*2.4+.037*Math.sin(t*2+i),u=(i+.5)/crabs.count,r=2.78*Math.sqrt(u);
        const size=.39+.08*Math.sin(i*8);
        instance(crabs,i,r*Math.sin(a),1.47*Math.sqrt(1-u)-.154+.016*Math.sin(i+11*t),r*Math.cos(a),
          size,size,size,Math.atan(.52*Math.sqrt(u/(1-u))),a);
      }
      for(let i=0;i<5;i++){
        const a=i*1.26+t*.37;
        instance(squid,i,2*Math.sin(a),2.04+.31*Math.sin(a*4),1.36*Math.cos(a),1.56,1.56,1.56,.22*Math.sin(3*a),a-pi/2);
      }
      crabs.instanceMatrix.needsUpdate=squid.instanceMatrix.needsUpdate=true;
    };
  }
  function pod(g){
    const C=new T.Color(),black=0x081628,white=0xe3ffff;
    const geo=life.fishGeo({r:life.prof([[0,.025],[.046,.077],[.16,.118],[.34,.134],[.62,.102],[.9,.038],[1,.022]]),
      tail:'fluke',tailSize:.17,eyes:[.105,.009,0],n:48,rings:64,
      col:p=>C.set(p.y<-.059+.047*Math.cos((p.z+.55)*8)&&p.z<.33?white:black),finCol:black,
      extras:[{g:life.fin([[-.18,.104],[-.099,.207],[-.035,.37],[-.03,.185],[.025,.093]]),
        m:mtx(0,0,0,0,-pi/2,0),col:black},
        ...[-1,1].flatMap(d=>[oval(white,d*.109,.034,-.322,.014,.024,.063,-.24),
          oval(black,d*.162,-.117,-.167,.052,.127,.062,.66,0,d*.62),
          oval(0x3e5461,d*.084,.077,.049,.018,.028,.065,.19)])]});
    const orcaSkin=life.animalMat({swim:[.043,.8,2.9,1]});
    orcaSkin.emissive.set(0x091827);
    const whales=school(g,geo,orcaSkin,3);
    return t=>{
      for(let i=0;i<3;i++){
        const a=t*.64+i*1.9,size=[6.4,3.1,5.2][i];
        instance(whales,i,[.6,-2.1,4.2][i]+1.06*Math.sin(a),[.18,-1.51,2.36][i]+.48*Math.sin(a*2),
          [0,1,-4][i]+.68*Math.cos(a),size,size,size,.14*Math.cos(2*a),-pi/2-.29+.19*Math.sin(a),.23*Math.cos(a));
      }
      whales.instanceMatrix.needsUpdate=true;
    };
  }
  function passenger(g){
    const bell=life.jelly({col:0x152c60,glow:0x25a8ed,k:.39,spin:2,tent:29,tlen:.85});
    g.add(bell);
    const C=new T.Color(),fish=new T.Mesh(life.fishGeo({r:u=>.039+.175*Math.sin(pi*Math.pow(u,.73)),
      w:()=>.5,tail:'round',eyes:[.17,.049],dorsal:[.42,.115,.59],pecs:[.33,.18],
      col:p=>C.set(Math.abs(p.y)<.033?0xfa5470:p.y<0?0xffed9d:0xff9320),finCol:0xffbd32}),lit);
    fish.scale.setScalar(.72);
    const shoal=[-1,1,-1].map((d,i)=>{
      const j=bell.clone();j.scale.setScalar(.45+i*.12);
      j.position.set(d*(2.3+i*.51),0,-1-i);g.add(j);return j;
    });
    bell.add(fish);
    return t=>{
      bell.position.set(.39+.19*Math.sin(.8*t),.1*Math.sin(t*2),0);
      bell.rotation.z=.15*Math.sin(t);
      fish.position.set(.22*Math.sin(2*t),.225+.055*Math.sin(t*3),.21);
      fish.rotation.set(.09*Math.sin(t*3),-1.56+.47*Math.cos(t*2)+.12*Math.sin(12*t),0);
      shoal.forEach((j,i)=>j.position.y=.81*Math.sin(t*.68+i*3));
    };
  }
  const sites=[
    [128,7,grazing,5.7,1.15],[2140,-9,hunters,4.8,0,"mahiHunt"],[2770,-14,bubbleNet,25,0],
    [3250,7,hatGarden,2.9,.55],[3770,8,gathering,4.8,1.2,"crabGathering"],[4190,-8,seahorses,2.8,.99],
    [5190,-16,pod,10.8,0,"orcaPod"],[7310,9,angels,2.46,0],[7700,-23,passenger,2.72,0,"jellyRider"],[9520,9,spaghetti,10.8,.24],[10030,-9,spongeGarden,2.49,1.03]
  ];
  let current=null;
  const cache=new Map(),pos=V(),aim=V();
  function step(s,t,dt,lap){
    const slot=sites.find(a=>s>=a[0]-230&&s<a[0]+105);
    if(current&&current.slot!==slot){current.g.visible=false;current=null}
    if(!slot)return;
    const [at,side,make,dist,level]=slot;
    if(!current){
      if(!cache.has(slot)){
        const g=new T.Group(),o=lineAt(at)+side,p=at3(at,o,0);
        const floor=floorAt(at,o,p.x,p.z);
        g.position.set(p.x,[bubbleNet,angels,spaghetti,hunters,pod,passenger].includes(make)?p.y:floor??p.y-5,p.z);
        g.rotation.y=Math.atan2(p.tx,p.tz);
        if(make===grazing)g.rotation.y+=1.2;
        scene.add(g);cache.set(slot,{slot,g,move:make(g)});
      }
      current=cache.get(slot);current.g.visible=true;
    }
    const u=(s-at+112)/114;
    current.g.visible=s>at-145;
    if(current.g.visible)current.move(t,dt);
    if(u<0||u>1)return;
    const a=(lap%2?1:-1)*(u-.5)*.84+(make===grazing?2.44:0);
    const high=make===bubbleNet?.47:make===gathering?.41:make===hatGarden?.43:.12;
    // Ease from a wide establishing shot to eye level, then let the subject recede.
    const approach=Math.sin(pi*u),range=dist*(1.16-.21*approach);
    pos.set(range*Math.sin(a),level+range*(high+.16*(1-u)-.06*approach),range*Math.cos(a));
    aim.set(0,level,0);
    if(make===spaghetti){pos.add(current.g.position);aim.add(current.g.position)}
    else {current.g.localToWorld(pos);current.g.localToWorld(aim)}
    return {pos,aim,focus:slot[5]};
  }
  // for the field camera, when its picture is missing: the same animals from another side, slowly circling, while their site is in the water
  const KEYS=new Map([[grazing,'dugong'],[hunters,'mahiHunt'],[bubbleNet,'humpback'],[hatGarden,'hatUrchin'],[gathering,'crabGathering'],[seahorses,'seahorse'],
    [pod,'orcaPod'],[angels,'seaAngel'],[passenger,'jellyRider'],[spaghetti,'flyingSpaghetti'],[spongeGarden,'glassSponge']]);
  const view={pos:V(),aim:V()};
  step.view=(key,t)=>{
    const slot=sites.find(a=>KEYS.get(a[2])===key),c=slot&&cache.get(slot);
    if(!c||!c.g.visible)return null;
    const [,,make,dist,level]=slot,a=1.9+.25*Math.sin(t*.3)+(make===grazing?2.44:make===angels?Math.PI:0),d=dist*.7;
    view.pos.set(d*Math.sin(a),level+d*.22,d*Math.cos(a));view.aim.set(0,level,0);
    if(make===spaghetti){view.pos.add(c.g.position);view.aim.add(c.g.position)}
    else {c.g.localToWorld(view.pos);c.g.localToWorld(view.aim)}
    return view;
  };
  return step;
}
