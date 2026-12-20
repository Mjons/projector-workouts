// Fathom's camera crew. +Z is the optical axis, +Y is the top of the housing.
// Reuse the course's geometry merger. Only fins, propellers and bubbles move separately.
export function expedition({T,scene,life,at3,lineAt,kit}){
  const V=(...a)=>new T.Vector3(...a), group=()=>new T.Group();
  const sphere=new T.SphereGeometry(1,16,10), box=new T.BoxGeometry(), tube=new T.CylinderGeometry(1,1,1,12);
  const steel=0x98becb, black=0x101d30, ink=0x273f55, gold=0xffb32f, lime=0xc7f04a, ice=0x95ffff, glass=0x1685ad;
  const parts=[], up=V(0,1,0);
  const add=(g,c,m)=>parts.push({g,col:c,m});
  const oval=(c,x,y,z,w,h,d)=>add(sphere,c,life.mtx(x,y,z,0,0,0,w,h,d));
  const block=(c,x,y,z,w,h,d,rx=0,ry=0,rz=0)=>add(box,c,life.mtx(x,y,z,rx,ry,rz,w,h,d));
  function rod(c,r,...v){
    const a=V(...v.slice(0,3)), b=V(...v.slice(3)), axis=b.clone().sub(a);
    add(tube,c,new T.Matrix4().compose(a.lerp(b,.5),new T.Quaternion().setFromUnitVectors(up,axis.clone().normalize()),V(r,axis.length(),r)));
  }
  const paint=new T.MeshBasicMaterial({vertexColors:true});
  function batch(parent){
    const g=life.merge(parts.splice(0)), color=g.attributes.color,n=g.attributes.normal;
    for(let i=0;i<n.count;i++){
      const k=.57+.35*n.getY(i)+.17*n.getX(i)+.10*n.getZ(i);
      color.setXYZ(i,color.getX(i)*k,color.getY(i)*k,color.getZ(i)*k+.012);
    }
    const m=new T.Mesh(g,paint);parent.add(m);return m;
  }
  const beamGeo=new T.CylinderGeometry(1,.035,1,20,1,true);
  const beamMat=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:'varying float h; void main(){h=uv.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'varying float h; void main(){gl_FragColor=vec4(.35,.83,1.,.28*pow(max(0.,1.-h),2.));}'});
  function lamp(parent,x,y,z,r,length){
    rod(black,r,x,y,z-.22,x,y,z);
    oval(0xffffff,x,y,z,r*.9,r*.9,.026);
    const beam=new T.Mesh(beamGeo,beamMat);beam.rotation.x=Math.PI/2;beam.position.set(x,y,z+length/2);
    beam.scale.set(length*.17,length,length*.17);parent.add(beam);
  }
  function camera(z,r){
    block(black,0,0,z,r*2.7,r*1.72,.3);
    for(const [i,c] of [steel,black,glass,black].entries())rod(c,r*(1-.15*i),0,0,z+.10+i*.045,0,0,z+.16+i*.045);
    oval(ice,-r*.18,r*.23,z+.31,r*.13,r*.09,.018);
    oval(0xff502c,r,r*.49,z+.17,.028,.028,.025);
  }
  function diver(){
    const g=group();
    oval(black,0,.04,-.44,.285,.19,.49);
    oval(ink,0,.035,.075,.20,.215,.22);
    oval(black,0,.078,.24,.226,.115,.083);
    oval(glass,0,.08,.267,.206,.091,.078);
    rod(steel,.017,-.15,.12,.33,.12,.12,.33);
    oval(black,0,-.048,.29,.08,.075,.055);
    for(const side of [-1,1]){
      const x=side*.115;
      rod(steel,.104,x,.254,-.84,x,.254,-.13);
      for(const z of [-.84,-.13])oval(gold,x,.254,z,.104,.104,.104);
      for(const z of [-.67,-.29])rod(black,.113,x,.254,z,x,.254,z+.055);
      rod(black,.095,side*.19,.03,-.15,side*.395,-.18,.12);
      rod(ink,.08,side*.395,-.18,.12,side*.32,-.03,.51);
      oval(gold,side*.385,-.165,.14,.098,.098,.098);
      rod(steel,.022,side*.32,-.14,.56,side*.32,.14,.56);
      rod(black,.028,side*.32,.11,.56,side*.54,.34,.58);
      rod(black,.028,side*.54,.34,.58,side*.43,.53,.64);
      oval(black,side*.32,-.03,.55,.078,.09,.072);
      lamp(g,side*.43,.515,.76,.088,2.8);
    }
    add(new T.TubeGeometry(new T.CatmullRomCurve3([V(.11,.27,-.15),V(.36,.24,.02),V(.32,-.1,.27),V(0,-.05,.32)]),14,.022,6),black);
    camera(.59,.18);batch(g);
    const legs=[];
    for(const side of [-1,1]){
      const hip=group();g.add(hip);hip.position.set(side*.13,.03,-.74);
      rod(black,.103,0,0,0,side*.068,0,-.47);oval(ink,side*.068,0,-.47,.102,.11,.11);batch(hip);
      const knee=group();hip.add(knee);knee.position.set(side*.068,0,-.47);
      rod(black,.077,0,0,0,0,0,-.48);block(gold,0,0,-.74,.23,.044,.58);
      for(const e of [-1,1])block(ink,e*.10,.015,-.74,.025,.046,.56);
      batch(knee);legs.push({hip,knee,side});
    }
    const bubbles=new T.InstancedMesh(sphere,new T.MeshBasicMaterial({color:0xbbfaff,transparent:true,opacity:.52,depthWrite:false}),15);
    bubbles.frustumCulled=false;g.add(bubbles);
    const mat=new T.Matrix4();
    return {g,move(t){
      for(const {hip,knee,side} of legs){
        hip.rotation.x=.24*Math.sin(t*3.3)*side;
        knee.rotation.x=.38+.34*Math.sin(t*3.3-.95)*side;
      }
      bubbles.visible=kit.quality>0;
      if(bubbles.visible)for(let i=0;i<15;i++){
        const h=(t*.7+i*.414)%1,r=(1-h)*(.017+.026*(i%3));
        mat.makeScale(r,r,r).setPosition(.24+h*.24*Math.cos(i*3),.15+2.8*h,.12-h*.4);bubbles.setMatrixAt(i,mat);
      }
      bubbles.instanceMatrix.needsUpdate=true;
    }};
  }
  function argonaut(){
    const g=group(),rotors=[];
    oval(gold,0,.23,0,.92,.52,1.04);
    oval(ink,0,.21,.59,.63,.46,.65);
    oval(glass,0,.235,.63,.58,.42,.66);
    oval(ice,-.22,.415,1.164,.14,.054,.05);
    block(black,0,-.33,0,1.41,.42,1.51);
    for(const side of [-1,1]){
      const x=side*.84;
      rod(lime,.2,x,.48,-.96,x,.48,.92);
      for(const z of [-.83,.79]){
        rod(steel,.048,x,-.75,z,x,.56,z);
        rod(black,.055,-.83,-.65,z,.83,-.65,z);
      }
      rod(steel,.065,x,-.75,-1,x,-.75,1.2);
      rod(ink,.29,side*1.03,-.07,-.62,side*1.03,-.07,.13);
      const arm=side*.51;
      rod(gold,.065,arm,-.35,.68,arm,-.57,1.28);
      rod(steel,.052,arm,-.57,1.28,arm,-.32,1.65);
      for(const e of [-1,1])rod(ink,.027,arm,-.32,1.65,arm+e*.09,-.29,1.86);
      lamp(g,x,.47,1.04,.15,5);
    }
    camera(.90,.23);batch(g);
    for(const side of [-1,1]){
      for(let i=0;i<3;i++)block(steel,0,0,0,.08,.47,.025,0,0,i*Math.PI/3);
      const rotor=batch(g);rotor.position.set(side*1.03,-.07,.15);rotors.push(rotor);
    }
    return {g,move(t){rotors.forEach((r,i)=>r.rotation.z=t*(i?-8:8))}};
  }
  // A small flotilla of paper nautiluses. A ribbed, coiled eggcase and short,
  // individually curled arms distinguish them from the octopuses on the reef.
  function paper(){
    const shell=new T.Group(),swimmers=[];
    oval(0xf3dcb8,0,0,0,.29,.265,.13);
    oval(0xd06748,.21,-.14,0,.18,.104,.122);
    for(const side of [-1,1]){
      for(let i=0;i<33;i++){
        const a=i*.163-.55, x=Math.cos(a), y=Math.sin(a);
        rod(0xfff7dc,.009,.045*x,.045*y,.13*side,.28*x,.26*y,.03*side);
      }
      for(let i=1;i<=44;i++){
        const v=j=>{const a=j*.25,r=.012+.008*a;return [Math.cos(a)*r,Math.sin(a)*r,side*.138]};
        rod(0xffbd8d,.01,...v(i-1),...v(i));
      }
      oval(0xffce77,.30,-.108,.102*side,.052,.052,.03);
      oval(black,.31,-.108,.123*side,.032,.032,.015);
    }
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4;
      const points=[V(.31,-.16,0),V(.42,-.18+.064*Math.sin(a),.085*Math.cos(a)),
        V(.52,-.21+.14*Math.sin(a),.135*Math.cos(a)),V(.59+.06*Math.sin(i*2),-.15+.17*Math.sin(a),.12*Math.cos(a))];
      add(new T.TubeGeometry(new T.CatmullRomCurve3(points),10,.014,5),i%2?0xffb080:0xfd7259);
    }
    const head=batch(shell);swimmers.push(head);
    for(let i=1;i<4;i++){const copy=head.clone();copy.scale.setScalar(.58+.1*i);shell.add(copy);swimmers.push(copy)}
    shell.name='Paper argonauts';scene.add(shell);shell.visible=false;
    return {g:shell,move(t){
      swimmers.forEach((a,i)=>{
        const phase=t*2+i*3.9;
        a.position.set((i-1.5)*1.28,.5*Math.sin(phase*.52),.55*Math.cos(phase*.6));
        a.rotation.set(.25*Math.cos(phase),.34*Math.sin(phase*.6),.25*Math.sin(phase));
      });
    }};
  }
  const film=diver(),sub=argonaut(),paperGroup=paper();
  film.g.name='Scuba camera operator';sub.g.name='Argonaut survey sub';
  film.g.scale.setScalar(1.78);sub.g.scale.setScalar(1.36);
  for(const a of [film,sub]){scene.add(a.g);a.g.visible=false}
  // Move alongside briefly, then let the rider overtake. Stay clear of both wings.
  const sites=[[115,film,-1],[360,paperGroup,1],[810,film,1],[1820,film,-1],[3480,film,1],[4530,film,-1],
    [4810,paperGroup,-1],[7450,paperGroup,1],
    [5550,sub,1],[7140,sub,-1],[7970,sub,1],[8900,sub,-1],[9730,sub,1],[10470,sub,-1],[12060,sub,1],[12820,sub,-1]];
  const aim=V();
  return function step(s,t){
    film.g.visible=sub.g.visible=paperGroup.g.visible=false;
    for(const [start,actor,side] of sites){
      const u=(s-start)/200;
      if(u<0||u>=1)continue;
      const along=5+36*Math.pow(1-u,6)-45*Math.pow(u,6);
      const d=s+along,offset=side*(8.3+Math.sin(t*.73)*.65);
      const p=at3(d,lineAt(d)+offset,(s<350?.4:1.46)+.32*Math.sin(t*1.6));
      const q=at3(s+1,lineAt(s),.22*Math.sin(t));
      actor.g.visible=true;actor.g.position.set(p.x,p.y,p.z);
      actor.g.lookAt(aim.set(q.x,q.y,q.z));actor.g.rotateZ(Math.sin(t*.97)*.08);
      if(actor===paperGroup)actor.g.rotateY(-side*.9);
      actor.move(t);
      if(u>.20&&u<.76)return {g:actor.g,side,phase:(u-.20)/.56,paper:actor===paperGroup,diver:actor===film};
      break;
    }
  };
}
