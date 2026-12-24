// Local landmarks. Each section draws only while it is near this camera.
// Reuse low-poly geometry across every instance and both split-screen views.
export function landmarks(T,parent,key,opt){
  const V=(...p)=>new T.Vector3(...p), tau=2*Math.PI;
  const geo={stone:new T.DodecahedronGeometry(),box:new T.BoxGeometry(),post:new T.CylinderGeometry(.87,1,1,10),
    ring:new T.TorusGeometry(1,.051,6,48),light:new T.OctahedronGeometry()};
  const object=new T.Object3D(),up=V(0,1,0),normal=V(0,0,1),paint=new T.Color();
  const entries=[];
  function section(from,to,draw){
    const root=new T.Group(),pool=new Map();
    parent.add(root);
    function stamp(type,pos,color,w,h=w,d=w,axis=up){
      let bin=pool.get(type);
      if(!bin){
        const lit=type==='light'||type==='ring';
        const material=lit?new T.MeshBasicMaterial({toneMapped:false}):new T.MeshStandardMaterial({roughness:.78});
        const mesh=new T.InstancedMesh(geo[type],material,512);
        mesh.frustumCulled=false;
        root.add(mesh);
        bin={mesh,n:0};
        pool.set(type,bin);
      }
      object.position.copy(pos);
      object.scale.set(w,h,d);
      object.quaternion.setFromUnitVectors(type==='ring'?normal:up,axis);
      object.updateMatrix();
      bin.mesh.setMatrixAt(bin.n,object.matrix);
      bin.mesh.setColorAt(bin.n++,paint.set(color));
    }
    function line(a,b,r,c){
      const axis=b.clone().sub(a);
      stamp('post',a.clone().lerp(b,.5),c,r,axis.length(),r,axis.normalize());
    }
    entries.push((s,t,lap,view)=>{
      root.visible=s>=from&&s<=to;
      if(!root.visible)return;
      for(const b of pool.values()) b.n=0;
      draw(s,t,lap,stamp,line,view);
      for(const {mesh,n} of pool.values()){
        mesh.count=n;
        mesh.instanceMatrix.needsUpdate=true;
        mesh.instanceColor.needsUpdate=true;
      }
    });
  }
  const at=(s,x,y=0)=>{const p=opt.at(s,x,y,{});return V(p.x,p.y,p.z);};
  const floor=(s,x)=>{const p=at(s,x);p.y=opt.floor(s,x,p.x,p.z);return p;};
  const lift=(p,y)=>p.clone().addScaledVector(up,y);
  const ink=0x24314a,orange=0xff8542,ice=0x75faff;

  if(key==='hyper'){
    // Water reeds bend in a pressure wave beside each passing pod.
    section(8780,13200,(s,t,lap,stamp,line,view)=>{
      const force=view.boost?1:.62;
      for(let a=Math.floor((s-12)/6)*6;a<s+135;a+=6){
        for(const side of [-1,1]){
          const x=side*(12.8+Math.sin(a*.3));
          const base=floor(a,x);
          const pressure=Math.max(0,1-Math.abs(s-a)/32)*force;
          for(let i=0;i<4;i++){
            const stem=base.clone(); stem.z+=i*.48;
            const tip=lift(stem,2.7+.9*Math.sin(a+i)-pressure);
            const outward=at(a,side).sub(at(a,0)).normalize();
            tip.addScaledVector(outward,pressure*3+.52*Math.sin(t*2+i)+i*.29);
            line(stem,tip,.115,0x238064);
            if(i%2===0)stamp('light',tip,0xffbb5e,.21,.54,.21,tip.clone().sub(stem).normalize());
          }
        }
      }
    });
    // Excavators rotate on a cantilever above the scrapyard.
    section(15900,21700,(s,t,lap,stamp,line)=>{
      for(let i=0;i<6;i++){
        const a=17450+i*730, side=i%2?1:-1;
        if(a-s>1300 || a-s< -170)continue;
        const base=floor(a,side*42), hub=at(a,side*26,19);
        const right=at(a,1).sub(at(a,0)).normalize();
        const forward=at(a+1,0).sub(at(a-1,0)).setY(0).normalize();
        for(const j of [-1,1]){
          const foot=base.clone().addScaledVector(forward,j*10);
          line(foot,hub,2.1,ink);
          stamp('stone',foot,0x57394c,7,5,7);
        }
        const tip=at(a,side*2,34);
        line(hub,tip,1.3,orange);
        line(tip,lift(base,9),.38,ink);
        const hook=lift(tip,-9-5*Math.sin(t*.75+i));
        line(tip,hook,.21,ink);
        stamp('stone',hook,0x4f374d,4.4,3.2,4);
        stamp('ring',hub,orange,14,14,14,forward);
        stamp('ring',hub,ice,5,5,5,forward);
        for(let j=0;j<12;j++){
          const angle=tau*j/12+t*side*(.28+Math.min(lap,3)*.06);
          const p=hub.clone().addScaledVector(right,14*Math.cos(angle)).addScaledVector(up,14*Math.sin(angle));
          line(hub,p,.55,ink);
          stamp('box',p,0x956650,3.6,3.5,3.5);
          stamp('light',p.clone().addScaledVector(forward,-2.5),0xffd179,1.1);
        }
      }
    });
    // Gravel breaks loose ahead of the pod, then kicks out toward the banks.
    section(3860,7350,(s,t,lap,stamp)=>{
      for(let i=0;i<62;i++){
        const a=3950+i*54, x=a-s;
        if(x>260||x< -60)continue;
        const k=Math.max(0,Math.min(1,(205-x)/184)),side=i%2?1:-1;
        for(let j=0;j<6;j++){
          const p=at(a+j*1.8,side*(12-6*k+j+Math.max(0,-x)*.32),Math.max(.28,23*(1-k*k))+Math.abs(Math.sin(t*5+j))*.8);
          stamp('stone',p,0x925047,.4+j*.19,.57,.76);
        }
      }
    });
  }

  if(key==='fathom'){
    // Broken colonnades with coral shelves just below the cuttlefish court.
    section(4340,5090,(s,t,lap,stamp,line)=>{
      for(let i=0;i<23;i++){
        const a=4520+21*i;
        if(a-s>145||a-s< -40)continue;
        for(const side of [-1,1]){
          // Clear the cuttlefish portrait, courtship and hunting lanes.
          const x=side*(17+3*Math.sin(i*.66)),p=floor(a,x);
          const h=5.2+Math.sin(i*9+side)*2.1;
          stamp('stone',p,0x306462,3,1.6,3);
          for(let j=0;j<2;j++){
            const foot=floor(a+j*6,x);
            line(foot,lift(foot,h),.9,0x537c72);
            for(const k of [1,h-.35,h])stamp('post',lift(foot,k),0x749481,1.25,.38,1.25);
            for(let k=0;k<4;k++){
              const q=lift(foot,h*.45+k*.57);
              q.x+=Math.sin(k*3)*.82;
              stamp('stone',q,k%2?0x9d4657:0xe38970,1.38,.23,1.06);
            }
          }
          if(i%3){
            line(lift(p,h+.6),lift(floor(a+6,x),h+.6),1.03,0x598982);
            const crest=lift(floor(a+3,x),h+.84);
            stamp('ring',crest,0x6bc8b9,1.42,1.42,1.42,at(a,1).sub(at(a,0)).normalize());
          }
        }
      }
    });
    section(7760,9380,(s,t,lap,stamp)=>{
      for(let i=0;i<170;i++){
        const d=7800+i*9-s;
        if(d< -22||d>110)continue;
        const a=i*1.82+t*.26;
        for(let j=0;j<12;j++){
          const p=at(s+d+j*.72,Math.cos(a+j*.13)*9,Math.sin(a+j*.13)*7);
          const light=Math.max(0,1-Math.abs(d+j*.72-10)/19);
          stamp('light',p,light>.4?ice:0x2756a7,.07+light*.27);
        }
      }
    });
  }

  if(key==='bike'){
    // Lit settlements follow the local tangent of the selected surface route.
    for(const start of [128,1616]){
      section(start,start+316,(s,t,lap,stamp,line,view)=>{
        if(!view.diving)return;
        const palette=[0x61ffc6,0xfc68d8,0xff8736,0xa0f5ff,0xffca42,0xad7cff];
        const beacon=palette[view.destination]||ice;
        for(let i=0;i<14;i++){
          // Keep all beacons on the surface between touchdown and launch.
          const a=start+96+i*10;
          if(a<s-20||a>s+125)continue;
          const x=(i%2?1:-1)*(34+13*Math.cos(i*6.3+i));
          const p=at(a,x,0),dir=at(a,x,1).sub(p).normalize();
          const h=9+5*Math.sin(i*7.8);
          const top=p.clone().addScaledVector(dir,h);
          line(p.clone().addScaledVector(dir,-10),top,2.9,0x383557);
          stamp('stone',top,0x414571,3.6,2.2,3.6,dir);
          stamp('ring',top,beacon,3.7,3.7,3.7,dir);
          for(let j=1;j<4;j++)stamp('ring',top.clone().addScaledVector(dir,-2.4*j),beacon,2.91,2.91,2.91,dir);
          const tip=top.clone().addScaledVector(dir,4);
          line(top,tip,.23,ink);
          stamp('light',tip,beacon,.56,.96,.56,dir);
        }
      });
    }
    // An orbital dry dock and two moving welding heads just beyond the start.
    section(0,145,(s,t,lap,stamp,line)=>{
      const p=at(104,-34,9), right=at(104,1).sub(at(104,0)).normalize();
      const axis=at(105,0).sub(at(104,0)).normalize();
      const top=axis.clone().cross(right).normalize();
      line(p.clone().addScaledVector(axis,-29),p.clone().addScaledVector(axis,29),5,0x604980);
      for(let i=-3;i<=3;i++){
        const hub=p.clone().addScaledVector(axis,i*8);
        stamp('ring',hub,i%2?0x7e80fb:ice,11,11,11,axis);
        for(let j=0;j<6;j++){
          const radial=right.clone().multiplyScalar(Math.cos(j*tau/6)).addScaledVector(top,Math.sin(j*tau/6));
          const q=hub.clone().addScaledVector(radial,11);
          line(q,q.clone().addScaledVector(axis,8),.56,ink);
          stamp('box',q,0x33468e,2,2,2);
        }
      }
      for(const sign of [-1,1]){
        const p1=p.clone().addScaledVector(axis,23*Math.sin(t*.42)).addScaledVector(right,sign*10);
        const p2=p1.clone().addScaledVector(right,-sign*5);
        line(p1,p2,.62,orange);
        for(let i=0;i<17;i++){
          const j=(t*2+i*.177)%1;
          stamp('light',p2.clone().addScaledVector(top,Math.sin(i)*j*3).addScaledVector(axis,j*4),i%2?ice:orange,.31*(1-j));
        }
      }
    });
  }
  if(key==='row'){
    // On eruption laps a section of the gorge breaks away into the lava.
    section(130,297,(s,t,lap,stamp)=>{
      if(lap<3)return;
      for(let i=0;i<36;i++){
        const a=216+i*1.87, side=i%2?1:-1;
        const k=Math.min(1,Math.max(0,(s-a+39)/28));
        if(k<=0||k>=1)continue;
        const p=at(a,side*(11-7*k),15-17*k*k);
        const r=(1.1+.6*Math.sin(i))*Math.min(1,k*6,(1-k)*6);
        stamp('stone',p,0x391e2e,r,r*.7,r);
        for(let j=0;j<5;j++){
          const q=lift(p,r*(1+j*.52));
          q.z+=Math.sin(i+j)*r;
          stamp('light',q,j%2?0xffb134:0xff4626,r*.21);
        }
      }
    });
  }
  return (s,t,lap,view)=>{for(const update of entries)update(s,t,lap,view);};
}
