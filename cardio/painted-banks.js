// Coordinates run along and across the road. Paint the stream directly on the
// terrain so the water follows the long descent without z-fighting.
export function paintBanks(T,P,track,field,geometry,AT,RY){
  const pos=geometry.attributes.position;
  const uv=new Float32Array(pos.count*2);
  for(let j=0;j<pos.count;j++){
    const i=Math.max(0,field.I[j]);
    const dx=pos.getX(j)-track.X[i], dz=pos.getZ(j)-track.Z[i];
    const along=dx*track.TX[i]+dz*track.TZ[i];
    uv[2*j]=(P.key==='boulevard' && i>track.N/2 ? i-track.N : i)*track.L/track.N+along;
    uv[2*j+1]=dz*track.TX[i]-dx*track.TZ[i];
    // Follow the deck's grade and camber between samples on steep descents.
    const across=uv[2*j+1], distance=Math.abs(across);
    if(i>0 && i<track.N-1 && distance<12 && Math.abs(along)<4){
      const slope=(track.Y[i+1]-track.Y[i-1])*track.N/(2*track.L);
      const weight=Math.min(1,(12-distance)/7);
      pos.setY(j,pos.getY(j)+(along*slope+RY[i]*across-.18)*weight);
    }
  }
  geometry.setAttribute('uv',new T.BufferAttribute(uv,2));
  geometry.computeVertexNormals();
  const ray=`
    vec2 m=vBank-uRayShadow;
    float wing=abs(m.y)/(4.5+.35*sin(uT*2.));
    float sil=1.-smoothstep(.65,1.,abs(m.x+wing*1.1)/(1.5*max(0.,1.-wing)+.08));
    sil*=1.-smoothstep(.87,1.,wing);
    sil=max(sil,1.-smoothstep(.74,1.,length(m/vec2(2.4,.83))));
    col=mix(col,vec3(.016,.008,.06),sil*.46);
  `;
  const strokes=`
    float s=vBank.x, x=vBank.y;
    float brush=sin(s*.18+x*.35)+.43*sin(s*.57-x*.24)+.19*sin(s*1.12+x*1.3);
    float fleck=sin(s*.53+x*.7+brush)*sin(x*1.56+brush);
    float shadow=smoothstep(.21,.29,brush+fleck*.39);
  `;
  if(P.key==='boulevard') return strokes+`
    float walk=smoothstep(4.,4.2,abs(x));
    vec2 tile=abs(fract(vec2(s*.24,x*.5))-.5);
    col=mix(vec3(.83,.34,.17),vec3(.28,.13,.27),walk);
    col+=vec3(.38,.20,.08)*smoothstep(.28,.42,sin(s*.3+x*.46))*(1.-smoothstep(14.,32.,abs(x)));
    col+=vec3(.24,.14,.11)*smoothstep(.46,.49,max(tile.x,tile.y))*walk;
    col=mix(col,vec3(1.,.79,.32),1.-smoothstep(.08,.15,abs(abs(x)-4.)));
    col=mix(col,base*.74,smoothstep(17.,34.,abs(x)));
    col=mix(col,uFog,smoothstep(75.,198.,length(vec2(x,min(0.,s)))));
  `+ray;
  if(P.key==='spires') return strokes+`
    float braid=abs(x+14.+4.*sin(s*.08)+brush*2.)-6.;
    col=mix(vec3(.35,.14,.23),vec3(.83,.42,.33),.28+.63*shadow);
    col=mix(col,vec3(.06,.27,.25),smoothstep(.28,.43,fleck+brush*.44));
    col=mix(col,vec3(.14,.68,.61)+.19*shadow,1.-smoothstep(-.5,.2,braid));
    col+=vec3(.65,.45,.27)*(1.-smoothstep(.05,.44,abs(braid)));
  `+ray;
  if(P.key==='impact') return strokes+`
    float rim=abs(sin(x*.19+brush)+.65*sin(s*.24))- .32;
    col=mix(vec3(.045,.018,.097),vec3(.19,.058,.135),shadow);
    col=mix(col,vec3(.047,.46,.64)+.18*shadow,1.-smoothstep(-.08,.0,rim));
    col+=vec3(.52,.74,.68)*(1.-smoothstep(.015,.092,abs(rim)));
    col+=vec3(.98,.23,.035)*smoothstep(.71,.85,fleck)*step(.16,rim);
    col=mix(col,base*.36,smoothstep(30.,85.,abs(x)));
  `+ray;
  if(P.key==='ember'||P.key==='grinner') return strokes+`
    float fissure=abs(sin(.27*x+.21*s+brush*.94)+.61*sin(.67*x-.14*s+fleck));
    float heat=sin(.36*s+.48*x-uT*1.4+brush);
    col=mix(vec3(.018,.006,.044),vec3(.14,.018,.065),shadow);
    col+=vec3(.38,.038,.007)*(1.-smoothstep(.0,.88,fissure));
    col=mix(col,vec3(1.,.19+.10*heat,.017),1.-smoothstep(.18,.23,fissure));
    col+=vec3(.42,.54,.12)*(1.-smoothstep(.015,.067,fissure))*(.73+.26*heat);
    col=mix(col,vec3(.105,.012,.046),smoothstep(22.,68.,abs(x))*.86);
  `+ray;
  if(P.key==='jungle') return strokes+`
    col=mix(vec3(.012,.014,.054),vec3(.019,.097,.118),shadow);
    col+=base*.16;
    float glow=smoothstep(.68,.77,fleck)*smoothstep(.0,.7,brush);
    col+=vec3(.015,.27,.21)*glow*(.77+.21*sin(s*.26+uT));
    col*=1.-.32*smoothstep(4.,11.,abs(x));
  `+ray;
  return strokes+`
    float d=s-${AT.pool.toFixed(1)};
    float pool=length(vec2(d*.75,x+27.))-21.;
    float river=abs(x+11.+3.2*sin(d*.082)+brush)-5.5;
    float bank=min(pool+brush,river+max(0.,abs(d)-107.)*.55);
    col=mix(base*.86,vec3(1.,.58,.17),.36+shadow*.25);
    col=mix(col,vec3(.17,.064,.109),.46*smoothstep(.42,.58,brush+.24*fleck));
    col=mix(col,vec3(.044,.117,.12),.69*(1.-smoothstep(1.,4.,abs(bank))));
    if(bank<.0){
      float curl=sin(s*.48+x*.37)+.6*sin(s*.83-x*.74);
      float wave=sin(x*2.35+2.*curl+brush+uT*.83);
      float foam=smoothstep(.81,.96,wave)*smoothstep(.24,.72,sin(s*1.1-uT*2.+x));
      float radius=min(length(vec2(d-10.,x+37.)),length(vec2(d+6.,x+14.))*2.);
      foam=max(foam,(1.-smoothstep(2.,10.,radius))*smoothstep(.65,.94,sin(radius*3.-uT*3.+brush)));
      col=mix(vec3(.016,.18,.217),vec3(.065,.46,.439),shadow*.6+.35);
      col+=vec3(.04,.10,.09)*smoothstep(.28,.5,wave)*smoothstep(-.1,.44,brush);
      col=mix(col,vec3(1.,.92,.62),max(foam, smoothstep(-.46,0.,bank)));
    }
  `+ray;
}

// One curved, folded blade with a fine central vein and a brighter painted edge.
function blade(T){
  const pos=[],colors=[],idx=[];
  for(let i=0;i<=7;i++){
    const u=i/7,w=Math.pow(Math.sin(u*Math.PI),.65)*(.14+.15*u);
    for(const [j,k] of [-1,-.87,-.055,.055,1].entries()){
      pos.push(.77*u*u-.16*w*Math.abs(k),u-.48*u**4,w*k);
      const c=[1.6,.53,1.42,.98,.78][j];
      colors.push(c,c,c);
      const a=i*5+j;
      if(i<7 && j<4) idx.push(a,a+1,a+5,a+5,a+1,a+6);
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  g.setIndex(idx);g.computeVertexNormals();return g;
}

export function terrainSampler(T,P,flatAt){
  const V=(...xyz)=>new T.Vector3(...xyz);
  // Sample the actual grid triangles so the small plants stay rooted on hills.
  const grid=P.ground.geometry.attributes.position;
  const cell=grid.getX(1)-grid.getX(0);
  let stride=1;
  while(stride<grid.count && grid.getZ(stride)===grid.getZ(0)) stride++;
  return (s,x,y=0)=>{
    const q=flatAt(s,x,{});
    const u=(q.x-grid.getX(0))/cell,v=(q.z-grid.getZ(0))/cell;
    const i=Math.floor(u)+stride*Math.floor(v), a=u%1,b=v%1;
    if(u<0 || u>=stride-1 || v<0 || i+stride+1>=grid.count) return V(q.x,P.groundY(s,x)+y,q.z);
    const h=a+b<1 ? grid.getY(i)*(1-a-b)+grid.getY(i+1)*a+grid.getY(i+stride)*b
      : grid.getY(i+stride+1)*(a+b-1)+grid.getY(i+1)*(1-b)+grid.getY(i+stride)*(1-a);
    return V(q.x,h+y,q.z);
  };
}

export function growBanks({T,P,look,flatAt,AT}){
  const night=P.key==='jungle';
  // A private seed keeps the gameplay and the other sections' scatter unchanged.
  let seed=night?341:987;
  const random=()=> (seed=seed*16807%2147483647)/2147483647;
  const range=(a,b)=>a+(b-a)*random();
  const pick=a=>a[Math.floor(random()*a.length)];
  const V=(...xyz)=>new T.Vector3(...xyz),tau=2*Math.PI;
  const masses=new T.DodecahedronGeometry(1,0), oval=new T.SphereGeometry(1,7,5);
  const stem=new T.CylinderGeometry(.72,1,1,6),leaf=blade(T);
  const lens=new T.SphereGeometry(1,9,5,0,tau,0,Math.PI*.55);
  const batches=new Map(),dummy=new T.Object3D(), up=V(0,1,0);
  const at=terrainSampler(T,P,flatAt);
  function add(geo,p,color,w,h=w,d=w,yaw=0,tilt=0){
    dummy.position.copy(p);dummy.scale.set(w,h,d);
    if(typeof yaw==='number') dummy.rotation.set(0,yaw,tilt,'YXZ');
    else dummy.quaternion.setFromUnitVectors(up,yaw);
    dummy.updateMatrix();
    if(!batches.has(geo)) batches.set(geo,[]);
    batches.get(geo).push([dummy.matrix.clone(),new T.Color(color)]);
  }
  function line(a,b,r,color){
    const delta=b.clone().sub(a);
    add(stem,a.clone().lerp(b,.5),color,r,delta.length()+r*.45,r,delta.normalize());
  }
  const greens=night?[0x125064,0x118583,0x165773,0x39b793,0x17435c]:[0x204654,0x36706b,0x638750,0x19404a,0x345568];
  const rock=night?[0x15132f,0x231939,0x141937]:[0x241d3e,0x30254d,0x302e4a];
  const lights=[0xff624b,0xffbd49,0xf03962];
  function fern(p,size,n=7){
    const a=random()*tau;
    for(let j=0;j<n;j++){
      const l=size*range(.55,1.15);
      add(leaf,p,pick(greens),l,l,l*range(.65,1.25),a+j*2.4,range(-.14,.72));
    }
  }
  function bloom(p,size){
    const col=pick(lights),yaw=random()*tau;
    let last=p;
    for(let j=1;j<=5;j++){
      const a=j*.58,r=(1-Math.cos(a))*.42*size;
      const tip=p.clone().add(V(Math.cos(yaw)*r,Math.sin(a)*.45*size+j*.15*size,Math.sin(yaw)*r));
      line(last,tip,size*.034,0xf56a46);
      if(j>=3) add(oval,tip,j===5?0xffdf7b:col,.1*size,.15*size,.1*size);
      last=tip;
    }
  }
  function cluster(p,size){
    const col=pick([0xff4366,0xff7254,0x2ee5c0,0xf04d99]);
    for(let i=0;i<4;i++){
      const h=size*(i===0?1:range(.35,.7)), r=h*range(.32,.55);
      const foot=p.clone().add(V(range(-.7,.7),0,range(-.7,.7)));
      const tip=foot.clone().add(V(h*range(-.24,.24),h,0));
      line(foot,tip,r*.16,0x6bb8a8);
      add(lens,tip,col,r,h*.31,r);
      add(oval,tip,0xffcb62,r*1.04,r*.125,r*1.04);
      for(let j=0;j<4;j++){
        const a=j*2.4;
        add(oval,tip.clone().add(V(r*.66*Math.cos(a),h*.228,r*.66*Math.sin(a))),0xffeda1,r*.14,r*.065,r*.14);
      }
    }
  }

  for(const side of [-1,1]){
    const sideAt=(s,r,y=0)=>at(s,side*r,y);
    // Clumps at the inside edge leave space for the manta, centred 8.5 m right.
    for(let s=P.sec.from+6;s<P.sec.to-5;s+=range(2.6,7)){
      const riverside=!night && side<0 && Math.abs(s-AT.pool)<106;
      const low=side>0||riverside;
      const p=sideAt(s,low?range(4.3,riverside?5.4:10):range(5.8,9),-.08);
      const size=low?range(.56,1.31):range(1.3,2.9);
      fern(p,size,5);
      if(random()<.41) bloom(p,size*1.15);
      if(night && random()<.4) cluster(p,size*.96);
    }
    for(let s=P.sec.from+7;s<P.sec.to-4;s+=range(6,14)){
      const clear=night?side<0 && Math.abs(s-AT.frog)<22:Math.abs(s-AT.pool)<(side<0?61:24);
      if(clear) continue;
      const d=side<0?range(10,14):range(19,25);
      const p=sideAt(s,d,-.7), size=range(2.6,5.8);
      add(masses,p,pick(rock),size,size*range(.6,1.32),size*.89,random()*tau,.14);
      const moss=p.clone().add(V(0,size*.62,0));
      add(masses,moss,pick(greens),size*.91,size*.27,size*.79,random()*tau);
      fern(moss,size*.83);
      bloom(moss,size*.9);
      if(night) cluster(sideAt(s+3,d-1,-.18),size);
    }
    if(night){
      for(let s=P.sec.from+12;s<P.sec.to-8;s+=range(12,23)){
        const r=side<0?range(13,21):range(21,27);
        if(side<0 && Math.abs(s-AT.frog)<17) continue;
        const base=sideAt(s,r,-2);
        const bend=sideAt(s+3,r+range(0,5),range(7,11));
        const top=sideAt(s+2,r*.65,range(16,24));
        line(base,bend,2.9,0x15213d);line(bend,top,2.25,0x19203c);
        for(let i=0;i<4;i++){
          const crown=top.clone().add(V(range(-6,6),range(-1,4),range(-5,5)));
          add(masses,crown,pick([0x10394a,0x132740,0x134754]),range(6,11),range(3,5),range(6,10));
          fern(crown,6);
        }
        // Dangling seed chains, short enough to leave a high central opening.
        for(let j=0;j<6;j++){
          const start=top.clone().add(V(range(-5,5),0,range(-4,4)));
          const end=start.clone().add(V(.7,-range(4,10),.6));
          line(start,end,.07,0x35857e);
          for(let k=1;k<=5;k++){
            const bead=start.clone().lerp(end,.33+k*.13);
            add(oval,bead,pick(lights),.16,.34,.16);
          }
        }
      }
    }else{
      // A second, hazier bank of stepped mesas beyond the herd.
      for(let s=P.sec.from;s<P.sec.to;s+=range(14,28)){
        const r=range(55,94),p=sideAt(s,r,-5);
        const h=range(13,40),w=range(9,23);
        add(masses,p,0x914457,w,h,w*1.35,.2);
        add(masses,p.clone().add(V(0,h*.72,0)),0xd86951,w*.86,h*.26,w*1.14);
      }
    }
  }
  if(!night){
    // Mossy ledges on both sides of the cascade and foam at the plunge line.
    const cliff=(x,y,z)=>P.rock.localToWorld(V(x,y,z));
    for(const side of [-1,1]){
      for(const y of [1,6,15,23]){
        const w=range(4,7), p=cliff(-2+side*(5+w*.7),y,6);
        add(masses,p,pick(rock),w,w*1.45,w,.4);
        const ledge=p.clone().add(V(0,w,0));
        add(masses,ledge,pick(greens),w,.34*w,w);
        fern(ledge,w);
        bloom(ledge,w*.8);
      }
    }
    for(let i=0;i<30;i++){
      const p=cliff(range(-7,3),range(.8,1.7),range(9.3,11));
      add(oval,p,pick([0xfff6be,0x91efde,0xc2fff6]),range(.6,2),range(.4,1.6),1);
    }
  }
  for(const [g,items] of batches){
    const leaves=g===leaf, lights=g===oval || g===lens;
    const mat=look.painted({flat:true,vc:leaves,living:lights||leaves,side:leaves?T.DoubleSide:T.FrontSide,emis:lights?.28:0,wind:leaves?.84:0});
    const mesh=new T.InstancedMesh(g,mat,items.length);
    items.forEach(([matrix,color],i)=>{mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,color);});
    P.g.add(mesh);
  }
}
