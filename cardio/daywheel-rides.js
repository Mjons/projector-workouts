// Each fairing is a single faceted mesh. Cross sections run nose to tail
// in the shared machine's coordinates, leaving the pedals and seat free.
export function daywheelRides(kit){
  const {T,bike,boat}=kit;
  const navy=0x101a36,white=0xedf8ff,steel=0x375477,blue=0x236bff,cyan=0x39faff,
    red=0xfc3659,orange=0xff692a,gold=0xffdb56;
  function build(row){
    const rig=new T.Group(),shell=[],lights=[],c=new T.Color();
    rig.name=row?'Sunfin':'Ion';
    const paint=row?red:blue,line=row?gold:cyan;
    // A mirrored pair of tapered rails can sweep outwards and roll up at the tip.
    function body(sign,sections,main,trim=line){
      let last;
      for(const [z,x,y,w,h] of sections){
        const points=[[1,0],[.86,.5],[.53,.93],[0,1],[-.53,.93],[-.86,.5],[-1,0],[-.7,-.82],[0,-1],[.7,-.82]]
          .map(([u,v])=>[sign*x+u*w,y+v*h,z]);
        if(last)for(let j=0;j<10;j++){
          const k=(j+1)%10;
          const mat=[trim,main,main,main,main,trim,steel,navy,navy,steel][j];
          const bucket=mat===trim?lights:shell;
          c.setHex(mat);
          for(const p of [last[j],last[k],points[k],last[j],points[k],points[j]])bucket.push(...p,c.r,c.g,c.b);
        }
        last=points;
      }
    }
    if(row){
      body(1,[[-2.93,0,.56,0,0],[-2.1,0,.44,.32,.2],[-1.38,0,.35,.65,.23],
        [-.63,0,.23,.85,.17],[1.45,0,.23,.81,.17],[1.97,0,.32,.55,.22],[2.1,0,.34,0,0]],navy);
      body(1,[[-2.42,0,.51,0,0],[-1.57,0,.68,.32,.41],[-1.3,0,.74,.3,.35],[-.97,0,.71,.14,.16],[-.85,0,.65,0,0]],steel);
    }else{
      body(1,[[-1.96,0,.51,0,0],[-1.38,0,.51,.27,.19],[-.78,0,.57,.34,.32],
        [-.42,0,.67,.17,.29],[.14,0,.61,.085,.24],[.45,0,.6,.15,.26],
        [.88,0,.6,.4,.29],[1.29,0,.61,.28,.21],[1.46,0,.65,0,0]],navy);
      body(1,[[-1.69,0,.59,0,0],[-.9,0,.87,.24,.17],[-.52,0,.97,.21,.12],[-.38,0,1,0,0]],white);
    }
    for(const side of [-1,1]){
      if(row){
        body(side,[[-2.92,.57,.48,0,0],[-2.3,.65,.34,.19,.18],[-1.54,.72,.25,.27,.28],
          [.65,.85,.22,.3,.29],[1.68,1.04,.34,.35,.38],[2.18,1.04,.43,.23,.25],[2.25,1.04,.43,0,0]],white);
        body(side,[[-1.68,.79,.42,0,0],[.82,1.01,.44,.16,.13],[1.78,1.22,.65,.16,.22],
          [2.5,1.52,1.27,0,0]],paint);
        body(side,[[-.58,.83,.34,0,0],[.75,1.12,.31,.49,.09],[1.58,1.79,.49,0,0]],orange);
      }else{
        body(side,[[-1.62,.19,.54,0,0],[-1.08,.35,.55,.16,.14],[-.56,.41,.52,.19,.15],
          [.44,.47,.36,.12,.095],[1.12,.57,.42,.24,.24],[1.58,.57,.46,.19,.19],[1.62,.57,.46,0,0]],white);
        body(side,[[.32,.36,.48,0,0],[.94,.58,.63,.19,.15],[1.68,.93,1.08,0,0]],blue);
        body(side,[[-.86,.26,.44,0,0],[-.66,.45,.43,.34,.09],[-.19,.98,.5,0,0]],paint);
      }
    }
    for(const data of [shell,lights]){
      const geo=new T.BufferGeometry(),buf=new T.InterleavedBuffer(new Float32Array(data),6);
      geo.setAttribute('position',new T.InterleavedBufferAttribute(buf,3,0));
      geo.setAttribute('color',new T.InterleavedBufferAttribute(buf,3,3));
      const options={vertexColors:true,side:T.DoubleSide};
      if(data===shell)geo.computeVertexNormals();
      rig.add(new T.Mesh(geo,data===shell?new T.MeshLambertMaterial(options):new T.MeshBasicMaterial(options)));
    }
    const exhaust=new T.Group(),nozzle=new T.CylinderGeometry(.25,.25,.23,16);
    const engine=new T.MeshBasicMaterial({color:navy}),rim=new T.MeshBasicMaterial({color:line});
    const flame=new T.ShaderMaterial({side:T.DoubleSide,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
      uniforms:{colour:{value:new T.Color(line)}},
      vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:`varying vec2 v;uniform vec3 colour;void main(){
        gl_FragColor=vec4(mix(colour,vec3(1.),pow(1.-v.y,8.)),.87*pow(1.-v.y,1.5));}`});
    const core=new T.MeshBasicMaterial({color:0xfffbee});
    for(const sign of [-1,1]){
      const x=sign*(row?1.04:.57),y=row?.43:.46,z=row?2.19:1.59,r=row?.24:.19;
      for(const m of [new T.Mesh(nozzle,engine),new T.Mesh(new T.TorusGeometry(r,.037,6,24),rim),new T.Mesh(new T.CircleGeometry(r*.74,20),core)]){
        m.position.set(x,y,z+.12);
        if(m.material===engine){m.rotation.x=Math.PI/2;m.scale.setScalar(r*4);m.position.z=z;}
        rig.add(m);
      }
      const plume=new T.Mesh(new T.ConeGeometry(r,1,14),flame);
      plume.rotation.x=Math.PI/2;plume.position.set(x,y,.5);exhaust.add(plume);
    }
    exhaust.position.z=row?2.32:1.72;rig.add(exhaust);
    return {rig,exhaust,boost:0};
  }
  const ion=build(false),fin=build(true),hidden=new Map();
  function mount(){
    bike.add(ion.rig);boat.add(fin.rig);
    for(const m of [...kit.wheels,...kit.floats,kit.sternWheel]){
      hidden.set(m,m.visible);m.visible=false;
    }
  }
  function unmount(){
    bike.remove(ion.rig);boat.remove(fin.rig);
    hidden.forEach((visible,m)=>{m.visible=visible});hidden.clear();
    ion.boost=fin.boost=0;
  }
  function fire(craft,speed,hit,dt){
    craft.boost=hit?1:craft.boost*Math.exp(-dt*3.3);
    craft.exhaust.scale.z=.26+Math.min(speed/7,1.8)+craft.boost*1.7;
  }
  return {mount,unmount,fire,ion,fin};
}
