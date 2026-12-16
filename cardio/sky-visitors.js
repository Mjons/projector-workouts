// One visitor per phase of Ember River. Local forward is -Z, up is +Y.
export function skyVisitors({T, ball, tube, spike, sculpt, shade, apex}){
  const pair = fn => [-1,1].map(fn);
  const group = () => new T.Group();
  const paint = new T.MeshStandardMaterial({vertexColors:true,roughness:0.55,emissive:0x101023});
  const glow = new T.MeshBasicMaterial({vertexColors:true});
  function add(parent, pieces, mat=paint){
    const mesh = sculpt([pieces],mat);
    mesh.castShadow = mesh.receiveShadow = false;
    parent.add(mesh);
    return mesh;
  }
  // Spark and mist motes share one point batch per visitor, with no per-frame allocations.
  function spray(root,color){
    const geo = new T.BufferGeometry();
    const points = new T.BufferAttribute(new Float32Array(144*3),3);
    geo.setAttribute('position',points);
    const mat = new T.PointsMaterial({color,size:0.76,transparent:true,
      opacity:0.86,depthWrite:false,blending:T.AdditiveBlending});
    mat.onBeforeCompile = shader=>{
      shader.fragmentShader = shader.fragmentShader.replace('#include <map_particle_fragment>',`
        #include <map_particle_fragment>
        diffuseColor.a *= 1.0-smoothstep(0.06,0.5,length(gl_PointCoord-0.5));
      `);
    };
    const m = new T.Points(geo,mat);
    m.frustumCulled = false;
    root.add(m);
    return points;
  }
  // A tapered, curved feather or flipper, with a ridge along the leading edge.
  function blade(start,end,width,bow,color){
    const a = new T.Vector3(...start), b = new T.Vector3(...end);
    const cross = new T.Vector3().subVectors(b,a).cross(new T.Vector3(0,1,0)).normalize();
    const geo = new T.SphereGeometry(1,10,10), p = geo.attributes.position;
    const v = new T.Vector3();
    for(let i=0;i<p.count;i++){
      const u = (1+p.getY(i))*0.5;
      v.lerpVectors(a,b,u).addScaledVector(cross,width*p.getX(i)*(1.3-u)+bow*u*(1-u));
      v.y += width*p.getZ(i)*0.24;
      p.setXYZ(i,v.x,v.y,v.z);
    }
    geo.computeVertexNormals();
    return {geo,pos:[0,0,0],scl:[1,1,1],col:color};
  }

  function phoenix(){
    const root = group();
    const embers = spray(root,0xff6810);
    const fire = new T.MeshStandardMaterial({vertexColors:true,roughness:0.66});
    fire.onBeforeCompile = shader=>{
      shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>',`
        #include <emissivemap_fragment>
        totalEmissiveRadiance += vColor.rgb*(0.46+0.54*pow(1.0-abs(normal.z),2.0));
      `);
    };
    const gold = 0xffc734, scarlet = 0xe82913;
    add(root,[ball(0,0,0,2.15,2.4,5.2,scarlet),
      tube([0,0,-2.2],[0,2.2,-5.3],1.88,1.14,0xff7315),
      ball(0,2.35,-5.85,1.32,1.4,1.85,0xff8921),
      tube([0,2.25,-7],[0,1.8,-9.4],0.84,0.04,gold),
      pair(s=>[ball(s*1.14,2.65,-6.41,0.24,0.29,0.43,0x3d1127),
        ball(s*1.32,2.7,-6.47,0.11,0.15,0.22,0xfff398),
        tube([s*0.66,3.11,-5.82],[s*1.58,5.55,-1.5],0.54,0.03,scarlet)]),
      tube([0,3.12,-6],[0,6.2,-2.6],0.66,0.04,gold),
      ball(0,-1.18,-2,1.82,1.52,3.14,0xffaf22)],fire);
    const wings = pair(s=>{
      const arm = group(), hand = group();
      root.add(arm); arm.add(hand);
      arm.position.set(1.35*s,0.5,-1.9);
      hand.position.set(8*s,1.2,0);
      add(arm,[ball(s*4,0.5,1.25,5.1,0.98,3.25,scarlet,[0,0,s*0.15]),
        Array.from({length:9},(_,i)=>blade([s*i,0.14*i,0],[s*(i+2),i*0.08,6+i*0.13],1.21,-s,i%2?0xff7214:gold)),
        tube([0,0,-1],[8*s,1.2,-1.6],0.79,0.49,gold)],fire);
      add(hand,[ball(s*2,0,1.5,3.7,0.69,3,0xff6410),
        Array.from({length:12},(_,i)=>{
          const k = i/11;
          return blade([s*(1-k),0,1.9*k-1],[s*(14-10*k),3-4*k,0.4+9*k],1.48,s*3,
            p=>shade(i%2?0xff4814:0xff9610,0xffed62,Math.abs(p.x)/13));
        })],fire);
      return {s,arm,hand};
    });
    const tails = Array.from({length:7},(_,i)=>{
      const k = i-3;
      const tail = add(root,blade([0,0,0],[k*2.25,-3,20-Math.abs(k)*3],1.18,2*k,
        p=>shade(i%2?scarlet:gold,0xff4311,p.z/17)),fire);
      tail.position.z = 2.4;
      return tail;
    });
    return {root,animate(t){
      const beat = t*3.7;
      wings.forEach(({s,arm,hand})=>{
        arm.rotation.z = s*(0.17+0.49*Math.sin(beat));
        hand.rotation.z = s*(0.09+0.42*Math.sin(beat-1.1));
      });
      tails.forEach((m,i)=>{m.rotation.x=0.16*Math.sin(t*3+i*0.64); m.rotation.y=0.12*Math.cos(t*2+i*0.4);});
      for(let i=0;i<embers.count;i++){
        const u = (t*0.78+i*0.618)%1, a = i*1.73+Math.sin(i*2);
        embers.setXYZ(i,Math.cos(a)*(4+u*5),Math.sin(a+u*2)*(1+u*4)-1+u*u*5,6+u*28);
      }
      embers.needsUpdate = true;
    }};
  }

  function whale(){
    const root = group();
    const mist = spray(root,0xc5ffff), stroke = {value:0};
    // Continuous body, from rounded snout to the narrow tail stock.
    const rings = [[-19,0.2],[-18,3.1],[-15,5],[-10,6.1],[-4,6.45],[1,5.9],[7,4.2],[13,2.15],[18,1.1],[20,0.72]];
    const geo = new T.PlaneGeometry(1,1,32,rings.length-1), p = geo.attributes.position;
    rings.forEach(([z,r],j)=>{
      for(let i=0;i<=32;i++){
        const a = Math.PI*2*i/32;
        p.setXYZ(j*33+i,r*Math.sin(a),r*Math.cos(a)*0.84,z);
      }
    });
    geo.computeVertexNormals();
    const skin = v=>shade(0xcbf5fd,0x2852a5,0.62+v.y*0.28);
    const hull = add(root,[{geo,pos:[0,0,0],scl:[1,1,1],col:skin},
      spike(0,3.65,5,1.1,5.8,2.5,0x3152ac,[0.68,0,0]),
      pair(s=>[ball(s*5.42,-0.6,-13,0.64,0.72,0.87,0x08172e),
        ball(s*5.91,-0.48,-13,0.24,0.32,0.4,0x83fbff),
        tube([s*5.25,-1.41,-13],[s*3.24,-1.07,-17.4],0.12,0.09,0x11234b),
        blade([0,0,18],[s*11,2.7,25],3.8,-s*5,0x4777c9)]),
      ball(0,0,-18.6,1.6,1.5,0.5,skin)],new T.MeshStandardMaterial({
        vertexColors:true,side:T.DoubleSide,roughness:0.5,emissive:0x142344}));
    const marks = add(root,pair(s=>Array.from({length:8},(_,i)=>{
      const [z,r] = rings[i+1];
      return ball(s*r*0.98,0.12*r,z,0.21,0.32,0.51,0x74faff);
    })),glow);
    const fins = pair(s=>{
      const m = add(root,blade([0,0,0],[s*10,-3.5,10],2.38,s*3,0x589cdb));
      m.position.set(4.8*s,-1.45,-7);
      return {m,s};
    });
    for(const m of [hull,marks]){
      m.material = m.material.clone();
      m.material.onBeforeCompile = shader=>{
        shader.uniforms.stroke = stroke;
        shader.vertexShader = 'uniform float stroke;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
          #include <begin_vertex>
          transformed.y += smoothstep(0.0,23.0,position.z)*4.1*sin(stroke-position.z*0.104);
        `);
      };
    }
    return {root,animate(t){
      stroke.value = t*2;
      fins.forEach(({m,s})=>m.rotation.z=s*(-0.25+0.32*Math.cos(t*1.8)));
      for(let i=0;i<mist.count;i++){
        const u = (t*0.72+i*0.618)%1, a = i*1.73+Math.sin(i*2);
        const h = 9+Math.sin(i*6.4)*2;
        mist.setXYZ(i,Math.cos(a)*u*u*4,4.6+h*u*(2-1.3*u),-10+u*(4+Math.sin(a)*4));
      }
      mist.needsUpdate = true;
    }};
  }

  function fleet(){
    const root = group();
    const ring = (r,y,w,col)=>({geo:new T.TorusGeometry(r,w,6,48),pos:[0,y,0],scl:[1,1,1],rot:[Math.PI/2,0,0],col});
    const metal = new T.MeshStandardMaterial({vertexColors:true,metalness:0.32,roughness:0.3,emissive:0x15112e});
    const hull = add(root,[ball(0,0,0,14,2.52,14,0x635d89),ball(0,1.55,0,6.8,3.4,6.8,0x2b4071),
      ball(0,-1.8,0,7.4,1.86,7.4,0x231d45),ring(10,1.35,0.64,0x433975)],metal);
    const lights = add(root,[ring(13.9,0,0.32,0x71fff5),ring(6.6,1.96,0.15,0xff77ff),
      ring(5.2,-3,0.49,0x00fff7),ball(0,-3.45,0,3.3,0.6,3.3,0xccffff),
      Array.from({length:24},(_,i)=>{
        const a = i*Math.PI/12;
        return ball(Math.cos(a)*11.4,-1.34,Math.sin(a)*11.4,0.58,0.34,0.58,i%3?0x88ffff:0xff5ded);
      })],glow);
    const beam = new T.Mesh(new T.CylinderGeometry(2.1,8,36,32,1,true),new T.ShaderMaterial({
      transparent:true,depthWrite:false,blending:T.AdditiveBlending,
      vertexShader:'varying float v; void main(){v=uv.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
      fragmentShader:'varying float v; void main(){gl_FragColor=vec4(0.14,0.93,1.0,0.38*v*v);}'
    }));
    beam.position.y = -21; root.add(beam);
    const ships = Array.from({length:8},(_,i)=>{
      const m = group();
      m.add(hull.clone(),lights.clone()); root.add(m);
      m.scale.setScalar(0.23+0.08*(i%3));
      return m;
    });
    return {root,animate(t){
      lights.rotation.y = t;
      ships.forEach((m,i)=>{
        const a = t*0.48+i*Math.PI/4;
        m.position.set(Math.cos(a)*30,Math.sin(a*3)*7-2,Math.sin(a)*29);
        m.rotation.set(Math.sin(a)*0.35,-a,Math.cos(a)*0.32);
      });
    }};
  }

  function migration(){
    const root = group(), clock = {value:0};
    const mat = new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,emissive:0x172036});
    mat.onBeforeCompile = shader=>{
      shader.uniforms.flightTime = clock;
      shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>',
        '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vColor.rgb*0.34;');
      shader.vertexShader = 'uniform float flightTime;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        float span = abs(position.x);
        float beat = flightTime*5.1+instanceMatrix[3].z*0.43;
        float angle = (0.12+0.52*sin(beat-span*0.24))*smoothstep(0.1,1.3,span);
        transformed.x *= cos(angle);
        transformed.y += span*sin(angle);
      `);
    };
    const wing = s=>{
      const shape = new T.Shape();
      [[0,0.81],[1.8,1.12],[4.9,-0.52],[3.7,-0.55],[1.8,-0.36],[0,-1.27]]
        .forEach(([x,y],i)=>i?shape.lineTo(x*s,y):shape.moveTo(x*s,y));
      return {geo:new T.ShapeGeometry(shape).rotateX(-Math.PI/2),pos:[0,0,0],scl:[1,1,1],
        col:p=>shade(0x67edf1,0x7945b7,Math.abs(p.x)/5)};
    };
    const bird = sculpt([ball(0,0,0,0.39,0.37,1.36,0x3587ad),
      tube([0,0,-0.8],[0,0.55,-1.72],0.24,0.22,0x4db0d2),
      tube([0,0.55,-1.72],[0,0.42,-3.24],0.22,0.018,0xffcc78),
      tube([0,0.55,-1.72],[0,1.06,-0.63],0.21,0.014,0xf76854),
      pair(s=>[wing(s),tube([0,0,-0.81],[1.8*s,0,-1.12],0.12,0.085,0x185d8d),
        tube([1.8*s,0,-1.12],[4.9*s,0,0.52],0.085,0.018,0x8efbff)])],mat);
    const flock = new T.InstancedMesh(bird.geometry,mat,42), pose = new T.Object3D();
    flock.frustumCulled = false; root.add(flock);
    return {root,animate(t){
      clock.value=t;
      for(let i=0;i<flock.count;i++){
        const row = Math.floor(i/7), col = i%7-3, phase = t+i*2.4;
        pose.position.set(col*9+Math.sin(phase)*2,(row-2.5)*3+Math.sin(phase*0.72)*3,
          row*9-29+Math.abs(col)*4+Math.cos(phase)*2);
        pose.scale.setScalar(0.65+0.16*Math.cos(i*3));
        pose.rotation.set(0.08*Math.cos(phase),0.16*Math.sin(phase),0.4*Math.sin(phase*0.7));
        pose.updateMatrix(); flock.setMatrixAt(i,pose.matrix);
      }
      flock.instanceMatrix.needsUpdate = true;
    }};
  }

  const visitors = [phoenix(),whale(),fleet(),migration()];
  const root = group();
  visitors.forEach(v=>root.add(v.root));
  root.visible = false;
  // Independent route: cross the coast ahead of the rider, run alongside the
  // volcano turn, then climb away before the carrier drops the boat.
  const path = new T.CatmullRomCurve3([
    [-310,46,60],[-277,24,-1],[-249,11,-58],[-235,8,-123],[-218,10,-171],
    [-182,7,-169],[-153,3,-155],[-124,1,-159],[-92,-3,-151],[-48,24,-138],[14,68,-118]
  ].map(([x,y,z])=>new T.Vector3(x,apex+y,z)));
  const direction = new T.Vector3();
  function update(phase,w,t){
    root.visible = w>0 && w<1;
    if(!root.visible) return;
    path.getPoint(w,root.position);
    path.getTangent(w,direction);
    root.position.y += phase===2 ? 5 : 1.4*Math.sin(t*1.75);
    root.rotation.set(Math.asin(direction.y)*0.55,Math.atan2(-direction.x,-direction.z),
      phase===2 ? 0.14*Math.sin(t) : 0.18*Math.sin(7*w),'YXZ');
    visitors.forEach((v,i)=>{v.root.visible=i===phase;});
    visitors[phase].animate(t);
  }
  return {root,update};
}
