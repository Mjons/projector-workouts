import {smooth,particles} from './circuit.js';

// The haze and cloud decks belong to the globe. The rider flies through
// them on the way in and sees them recede in reverse on the climb out.
const colours = [
  [0x073a86,0x12ccbc,0x80eaff], [0x170f51,0xba277d,0xff80d8],
  [0x390d22,0xff5016,0xffab52], [0x143685,0x52dfea,0x92fcff],
  [0x803426,0xffb02d,0xffe995], [0x160944,0x854dc4,0xdd8dff]
];

export function makeAtmosphere({T,world,centre,radius,NOISE,END}){
  const time={value:0}, sea={value:new T.Color()}, land={value:new T.Color()}, tint={value:new T.Color()};
  const sphere=new T.SphereGeometry(1,96,64);
  function deck(height,outer){
    const opacity={value:1};
    const material=new T.ShaderMaterial({
      transparent:true, depthWrite:false,
      uniforms:{time,sea,land,tint,opacity,outer:{value:outer}},
      vertexShader:`varying vec3 vN,vWorld;
        void main(){
          vN=normal;
          vWorld=(modelMatrix*vec4(position,1.)).xyz;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
      fragmentShader:NOISE+`
        varying vec3 vN,vWorld;
        uniform float time,opacity;
        uniform bool outer;
        uniform vec3 sea,land,tint;
        void main(){
          vec3 n=normalize(vN);
          vec3 ray=normalize(cameraPosition-vWorld);
          float edge=1.-clamp(dot(n,ray),0.,1.);
          vec3 p=n*(outer?5.:20.)+vec3(time*.007,0.,0.)+land*17.;
          float field=fbm(p+noise(p*1.7));
          float bands=fbm(p*vec3(3.,6.,3.)+vec3(field*2.,0.,time*.012));
          float cloud=smoothstep(.34,.7,bands+.25*(field-.5));
          vec3 vapour=mix(tint*.47,vec3(1.2,1.1,1.05),cloud);
          vec3 c=vapour;
          float alpha=cloud*.82;
          if(outer){
            c=mix(sea,land,smoothstep(.4,.62,field));
            c=mix(c,vapour,cloud*.85);
            c*=.35+.7*max(0.,dot(n,normalize(vec3(-.8,.62,.38))));
            c+=tint*(.07+1.4*pow(edge,2.4));
            alpha=(1.-smoothstep(.61,1.,edge))*(.98+.2*edge);
          }
          gl_FragColor=vec4(c,alpha*opacity);`+END
    });
    const mesh=new T.Mesh(sphere,material);
    mesh.position.copy(centre);
    mesh.scale.setScalar(radius+height);
    // Behind the local sky (.5), including on the neighbouring globe.
    mesh.renderOrder=outer ? .4 : .35;
    world.add(mesh);
    return altitude=>{
      opacity.value=smooth(height,height+(outer?330:40),altitude);
      mesh.visible=opacity.value>0;
    };
  }
  const upper=deck(115,true), lower=deck(52,false);
  return {update(altitude,index,t){
    time.value=t;
    const palette=colours[index];
    sea.value.setHex(palette[0]); land.value.setHex(palette[1]); tint.value.setHex(palette[2]);
    upper(altitude); lower(altitude);
  }};
}

// Hot gas streams out toward the edge of the view. Keep the centre clear
// for both riders and the road, including in first person.
export function makeEntryHeat({T,scene,NOISE,END,pools}){
  const heat={value:0}, mist={value:0}, time={value:0}, tint={value:new T.Color()};
  const mat=new T.ShaderMaterial({
    transparent:true, depthTest:false, depthWrite:false,
    uniforms:{heat,mist,time,tint},
    vertexShader:`varying vec2 vP;
      void main(){vP=position.xy; gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:NOISE+`
      varying vec2 vP;
      uniform float heat,mist,time;
      uniform vec3 tint;
      void main(){
        float rim=max(abs(vP.x),abs(vP.y));
        vec3 c=mix(tint,vec3(1.),.65);
        float a=mist*(.34+.32*rim);
        if(heat>0. && rim>.57){
          vec2 dir=normalize(vP);
          float flow=length(vP)*3.5-time*4.5;
          float sparks=noise(vec3(dir*135.,flow*2.));
          float plume=fbm(vec3(dir*17.,flow+sparks*.3));
          float fire=smoothstep(.68,1.09,rim+plume*.57-.37);
          float glow=smoothstep(.57,1.,rim)*.33;
          float hot=fire+.64*smoothstep(.78,.94,sparks)*smoothstep(.61,.82,rim);
          vec3 flame=mix(vec3(1.45,.015,.001),vec3(2.,.34,.006),smoothstep(.24,.7,hot));
          flame+=vec3(1.,1.4,.63)*smoothstep(.75,1.,hot);
          float burn=heat*min(.96,glow+hot);
          a+=burn*(1.-a);
          c=mix(c,flame,burn/max(.001,a));
        }
        gl_FragColor=vec4(c,a);`+END
  });
  const veil=new T.Mesh(new T.PlaneGeometry(2,2),mat);
  veil.frustumCulled=false; veil.renderOrder=100;
  scene.add(veil);
  // Emit in vehicle space. World-space embers would be hundreds of metres
  // behind the bike before their first frame at the peak of the dive.
  function wake(width,y,z){
    const sparks=particles(T,scene,{n:120,color:0xff680b,add:true,soft:1,order:4});
    pools.push(sparks);
    return (vehicle,dt)=>{
      const p=sparks.pts;
      p.visible=heat.value>0 && !!vehicle?.visible;
      if(!p.visible){ sparks.clear(); return; }
      p.position.copy(vehicle.position);
      p.quaternion.copy(vehicle.quaternion);
      for(let i=0;i<Math.floor(dt*175+Math.random());i++){
        const side=Math.random()<.5 ? -1 : 1;
        sparks.add(width*side,y+.38*Math.random(),z,side*(1+Math.random()),Math.random()*1.6,
          8+Math.random()*6,.16+Math.random()*.19,.55,.035,.63*heat.value);
      }
    };
  }
  const wheels=wake(.35,.18,-.45), hull=wake(1.35,0,-1);
  return (route,s,dt,bike,ship)=>{
    const a=s-route.start;
    time.value+=dt;
    heat.value=route.active?smooth(51,62,a)*smooth(76,68,a):0;
    mist.value=route.active?smooth(67,74,a)*smooth(82,76,a):0;
    tint.value.setHex(colours[route.index][2]);
    veil.visible=heat.value+mist.value>0;
    wheels(bike,dt);
    hull(ship,dt);
  };
}
