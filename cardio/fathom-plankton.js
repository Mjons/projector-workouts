// One current-borne cloud. Wrap particles around the lens in world coordinates
// so a camera cut doesn't pull the bloom away from the gliders.
export function bloom(T,scene,U,low){
  const n=low?2100:5600, seeds=new Float32Array(n*3);
  for(let i=0;i<seeds.length;i++)seeds[i]=Math.random();
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.BufferAttribute(seeds,3));
  const a=new T.Vector4(),b=new T.Vector4(),tailA=new T.Vector3(),tailB=new T.Vector3();
  const uniforms={
    current:U.uDrift,headA:{value:a},headB:{value:b},tailA:{value:tailA},tailB:{value:tailB},
    time:{value:0},light:{value:0},feed:{value:0},scale:{value:1},power:U.uPressure
  };
  const mat=new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
      uniform vec3 current,tailA,tailB;
      uniform vec4 headA,headB;
      uniform float time,light,feed,scale,power;
      varying vec3 tint;
      varying float alpha;
      float wake(vec3 p, vec4 head, vec3 tail){
        vec3 axis=tail-head.xyz, d=p-head.xyz;
        float u=clamp(dot(d,axis)/max(.01,dot(axis,axis)),0.,1.);
        float r=length(d-axis*u);
        float radius=2.9+u*2.7+head.w*2.;
        float ripple=1.-smoothstep(0.,1.3,abs(r-radius*.74));
        return (1.-smoothstep(radius*.52,radius,r))*(1.-u*.86)*(.7+power*.5+head.w+ripple*.72);
      }
      void main(){
        float seed=fract(dot(position,vec3(17.3,23.7,11.1)));
        vec3 p=position*34.+current*(.65+seed*.45);
        p.y+=sin(time*.52+seed*38.)*.36+time*(.03+seed*.09);
        p.x+=sin(p.y*.57+time*.25)*.72;
        p=mod(p-cameraPosition+17.,34.)-17.+cameraPosition;
        float dist=distance(cameraPosition,p);
        float shoal=.5+.5*sin(p.y*.71+sin(p.x*.44)+p.z*.2-time*.4);
        float glow=light*max(wake(p,headA,tailA),wake(p,headB,tailB));
        float flash=.68+.32*sin(seed*66.+time*(1.6+seed*3.));
        float fade=smoothstep(.65,2.3,dist)*(1.-smoothstep(12.,17.,dist))*smoothstep(0.,1.,-p.y);
        alpha=fade*flash*((.042+.32*shoal*shoal+feed*.48)*(.5+seed)+glow);
        tint=mix(mix(vec3(.45,.93,.85),vec3(1.,.83,.41),seed),vec3(.04,.57,1.),light);
        tint=mix(tint,vec3(.19,1.,.82),min(1.,glow));
        vec4 mv=viewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*mv;
        gl_PointSize=clamp(scale*(.025+.075*seed+glow*.34+feed*.052)/max(1.,-mv.z),1.,26.);
      }`,
    fragmentShader:`
      varying vec3 tint;
      varying float alpha;
      void main(){
        vec2 xy=gl_PointCoord*2.-1.;
        float r=dot(xy,xy);
        if(r>1.)discard;
        float core=exp(-r*17.);
        gl_FragColor=vec4(tint+core*.34,clamp(alpha*(core+.36*(1.-r)*(1.-r)),0.,1.));
        #include <colorspace_fragment>
      }`});
  const points=new T.Points(geo,mat);
  points.frustumCulled=false;points.renderOrder=2;scene.add(points);
  function follow(head,tail,p,pulse,dt){
    if(tail.distanceToSquared(p)>28*28)tail.copy(p);
    tail.lerp(p,1-Math.exp(-dt*1.25));
    head.set(p.x,p.y,p.z,pulse&&dt?1:head.w*Math.exp(-dt*3.6));
  }
  return (dt,first,second,pulse,pulse2,light,feed,scale,air)=>{
    points.visible=air<.5;
    follow(a,tailA,first,pulse,dt);
    if(second)follow(b,tailB,second,pulse2,dt);
    else {b.copy(a);tailB.copy(tailA)}
    uniforms.time.value+=dt;
    uniforms.light.value=light;
    uniforms.feed.value=feed;
    uniforms.scale.value=scale;
  };
}
