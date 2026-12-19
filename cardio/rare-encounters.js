// Each crossing has a short, photographable interval between its entry and exit.
// Progress is measured along the route so the scene waits if the rider stops.
const events={
  row:       ['The Caldera Crown',  14,120,  26,'serpent'],
  emberduo:  ['Twin Tides',         14,120,  31,'twins'],
  bike:      ['The Star Foundry', 1080,1320, 63,'foundry'],
  prismduo:  ['Fleet of the Dawn',1080,1320, 54,'sails'],
  painted:   ['The Sky Koi',     1380,1620, 48,'koi'],
  hyper:     ['The Iron Strider',18460,19800,128,'walker'],
  duohd:     ['The Sunliner',   18000,20400,155,'liner'],
  fathom:    ['The Glass Queen', 8090,8690, 29,'bell']
};

// ?rare=1 shows the visitor on every lap (for testing; &s= starts the ride just before it).
const FORCE=typeof location!=='undefined'&&/[?&]rare=1(&|$)/.test(location.search);
const tau=Math.PI*2, {sin,cos}=Math;
const ink=0x111531,teal=0x165471,mint=0x63ffe2,gold=0xffc04c,ivory=0xffefbf,red=0xff4939;
const smooth=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x);};

export function rareEncounters(T,parent){
  // Build only on a sighting. The same buffers serve both views in a race.
  let show;
  return (mode,st,t,seed,opt)=>{
    const e=events[mode],eligible=e&&(FORCE||(seed+st.lap)%12===6);
    const u=eligible?(st.s-e[1])/(e[2]-e[1]):-1;
    if(u<=0||u>=1){if(show)show.root.visible=false;return null;}
    show??=makeStage(T,parent);
    show.draw(e[4],u,t,st.s,e[3],opt);
    return u>.43&&u<.61?e[0]:null;
  };
}

function makeStage(T,parent){
  const root=new T.Group(), dummy=new T.Object3D(), tint=new T.Color();
  root.name='Rare encounter';
  parent.add(root);
  const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
  const up=V(0,1,0),face=V(0,0,1),xAxis=V(),yAxis=V(),zAxis=V(),basis=new T.Matrix4();
  const meshes=[];
  function batch(geometry,capacity){
    const mesh=new T.InstancedMesh(geometry,new T.MeshBasicMaterial({toneMapped:false}),capacity);
    mesh.frustumCulled=false;
    mesh.count=0;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    root.add(mesh);meshes.push(mesh);
    return mesh;
  }
  const oval=batch(new T.SphereGeometry(1,12,8),208);
  const gem=batch(new T.OctahedronGeometry(1),170);
  const rod=batch(new T.CylinderGeometry(.75,1,1,7),280);
  const halo=batch(new T.TorusGeometry(1,.025,5,52),48);
  const block=batch(new T.BoxGeometry(),96);
  const add=(p,x,y,z)=>V(p.x+x,p.y+y,p.z+z);
  function put(mesh,p,c,w,h=w,d=w,axis){
    if(mesh.count>=mesh.instanceMatrix.count)return;
    dummy.position.copy(p);
    dummy.scale.set(w,h,d);
    if(axis)dummy.quaternion.setFromUnitVectors(mesh===halo?face:up,axis.normalize());
    else dummy.quaternion.identity();
    dummy.updateMatrix();
    mesh.setMatrixAt(mesh.count,dummy.matrix);
    mesh.setColorAt(mesh.count++,tint.set(c));
  }
  function line(a,b,c,r){
    const dir=b.clone().sub(a);
    put(rod,a,c,r,dir.length()+r*.36,r,dir);
  }
  function eye(p,r){
    put(oval,p,gold,r);
    put(oval,add(p,0,0,.55*r),ink,.64*r);
    put(oval,add(p,-.19*r,.24*r,r),ivory,.21*r);
  }

  function serpent(u,t,side,k){
    const rise=smooth(u*3)*smooth((1-u)*3);
    const x=side*(8-2.5*sin(u*Math.PI)), h=k*(6.8+.55*sin(t*1.5))*rise;
    const head=V(x,h-1,1.8*cos(t*.83));
    let last=head;
    for(let j=1;j<=25;j++){
      const f=j/25, r=k*(1-.68*f);
      const p=V(x+side*(3*sin(f*6)+7*f),h*(1-f*2.4)+Math.max(0,f-.44)*(h*2.55)-1+2.25*sin(f*14-t*1.6)*rise,head.z-22*f);
      line(last,p,teal,r);
      put(oval,p,j%3?teal:0x218785,r,r,r);
      put(gem,add(p,side*r*.8,r*.55,0),j%3?mint:gold,r*.46,r*1.24,r*.42,V(side,.9,0));
      last=p;
    }
    put(oval,head,ink,1.7*k,1.26*k,1.85*k);
    put(oval,add(head,0,-.48*k,1.13*k),mint,1.34*k,.54*k,1.2*k);
    for(const sign of [-1,1]){
      eye(add(head,sign*1.12*k,.18*k,1.07*k),.44*k);
      for(let i=0;i<4;i++){
        const a=add(head,sign*.88*k,.6*k,-i*.46*k);
        const tip=add(a,sign*k*(1+i*.44),k*(2.35-i*.42),-1.3*k);
        line(a,tip,i%2?mint:gold,.29*k);
        put(gem,tip,ivory,.2*k,.48*k,.2*k);
      }
    }
    for(let j=0;j<3;j++){
      const a=(t*.35+j/3)%1;
      put(halo,V(x+side*2,.08,-3),j%2?mint:ivory,1+4*a,1+4*a,.8,up);
    }
    for(let i=0;i<32;i++){
      const f=(t*.83+i*.35)%1;
      put(gem,V(x+side*2+cos(i*2.4)*f*4,7*f*(1-f),-3+sin(i*2.4)*f*4),mint,.09,.23,.09);
    }
  }

  function koi(u,t){
    const head=V((u-.5)*48,7.3+sin(u*tau)*2,3);
    const center=i=>add(head,-i*.95,1.65*sin(i*.22-t*1.2),-i*.38+1.6*sin(i*.38-t*1.7));
    for(let i=0;i<=20;i++){
      const p=center(i),r=1.25+2.65*sin(.36+Math.PI*i/21);
      put(oval,p,i<3||i>14?red:ivory,2.1,r,r*.82);
      if(i>1){
        put(gem,add(p,0,r*.87,0),gold,1.6,1.5,.26);
        for(let j=-1;j<=1;j++){
          const y=j*r*.43;
          put(oval,add(p,0,y,r*(j?.71:.82)),sin(i*.66+j*2)>.1?red:gold,.68,.54,.19);
        }
      }
    }
    const p=center(0);
    eye(add(p,.61,.52,1.88),.71);
    for(const sign of [-1,1]){
      const tip=add(center(20),-5,sign*(4+sin(t*2)),1);
      for(let j=0;j<5;j++)line(center(19),add(tip,j*.25,-sign*j*.61,0),j%2?gold:red,.58);
      let last=add(p,1.4,-.54,sign*.73);
      for(let j=1;j<=10;j++){
        const q=add(p,1.4+j*.42,-.54+sin(j*.52+t)*j*.17,sign*(.73+j*.24));
        line(last,q,gold,.092);last=q;
      }
    }
    const fin=center(6);
    for(let j=0;j<9;j++)line(add(fin,0,-.9,2),add(fin,-6+j*.56,-3.8-j*.24,4+sin(t*2)*1.3),j%2?gold:red,.38);
  }

  function bell(u,t){
    const pulse=.5+.5*sin(t*1.65), p=V(4-18*u,7.6+pulse*1.5,-1);
    const r=6.2+1.4*pulse;
    put(oval,p,0x30266b,r,3.3,r);
    put(oval,add(p,0,-1.4,0),0x9744ad,r*.93,2,r*.93);
    for(let i=0;i<20;i++){
      const a=i*tau/20,c=i%2?mint:0xff8fc3;
      const rim=add(p,r*cos(a),-.81,r*sin(a));
      put(oval,rim,c,.7,.37,.7);
      let last=rim;
      for(let j=1;j<=11;j++){
        const q=add(rim,.95*sin(t*1.52+a+j*.56)*j*.16,-j*(.68+.22*sin(a*3)),.75*cos(t+a+j*.48));
        line(last,q,j%5?0x597be0:c,.084);
        if(j%3===0)put(oval,q,c,.13,.28,.13);
        last=q;
      }
      for(let j=1;j<=5;j++){
        const b=j*.285;
        put(oval,add(p,r*cos(a)*cos(b),3.36*sin(b),r*sin(a)*cos(b)),c,.16,.13,.16);
      }
    }
    for(let i=0;i<5;i++)put(halo,add(p,0,-1.1+i*.68,0),i%2?mint:0xff92ec,r*(1-i*.034),r*(1-i*.034),r,up);
  }

  function foundry(u,t){
    const p=V((u-.5)*48,13+sin(t*.54),0);
    put(oval,p,ivory,4.9);
    for(let j=0;j<3;j++){
      const angle=t*(j%2?-.36:.26)+j*1.4, r=9+j*3.2;
      const axis=V(.68*cos(angle),.68*sin(angle),.74).normalize();
      const x=axis.clone().cross(up).normalize(), y=axis.clone().cross(x);
      for(const [d,c] of [[0,teal],[.92,j%2?gold:mint]])put(halo,p,c,r+d,r+d,r,axis);
      for(let i=0;i<12;i++){
        const a=i*tau/12+angle;
        const q=p.clone().addScaledVector(x,r*cos(a)).addScaledVector(y,r*sin(a));
        put(block,q,ink,2.2,2.1,2.1,axis);
        put(oval,q.clone().addScaledVector(axis,1.23),j%2?gold:mint,.44);
        if(i%4===0)line(q,p,0xff9743,.12);
      }
    }
  }

  function ships(u,t,liner){
    for(let i=0;i<(liner?5:9);i++){
      const sign=i%2?1:-1,k=Math.ceil(i/2);
      const size=(liner?3:1)*(i?.43:1);
      const p=V((u-.5)*(liner?200:43)+sign*k*size*17,(liner?34:10)+size*(sin(t+i)+k*2.7),-k*size*9);
      const at=(x,y,z)=>add(p,x*size,y*size,z*size);
      if(liner){
        put(oval,p,0x452156,19*size,4.9*size,5*size);
        put(oval,at(0,.68,0),0xd35245,18.7*size,4.6*size,4.97*size);
        put(block,at(0,-5,0),ink,21*size,2.2*size,3.7*size);
        for(let j=-3;j<=3;j++){
          const radius=(5.4-j*j*.21)*size;
          put(halo,at(j*4,0,0),gold,radius,radius,radius,V(1,0,0));
        }
        for(let j=-7;j<=7;j++)put(block,at(j*1.3,-4.95,1.9),j%3?gold:mint,.82*size,.51*size,.1*size);
        put(gem,at(-17,1,0),red,3*size,7*size,.7*size);
        for(const side of [-1,1]){
          const q=at(-6,-5.7,side*3);
          put(halo,q,mint,3*size,3*size,3*size);
          for(let j=0;j<3;j++){
            const a=t*6+j*tau/3;
            line(q,add(q,cos(a)*size*2.8,sin(a)*size*2.8,0),gold,.26*size);
          }
        }
      }else{
        put(gem,p,ivory,size*1.2,size*2,size*5);
        put(halo,p,mint,3*size,3*size,3*size);
        for(let j=0;j<6;j++){
          const a=t*.56+j*tau/6+i;
          const q=at(7*cos(a),7*sin(a),-2);
          line(p,q,teal,.28*size);
          put(gem,q,j%2?gold:0xfa5574,2.7*size,5.2*size,.38*size,V(cos(a),sin(a),-.28));
          put(oval,at(11*cos(a),11*sin(a),-3),ivory,.48*size);
        }
      }
    }
  }

  function walker(u,t,a,opt){
    const p=V(125*(u-.5)+160*(smooth((u-.7)/.3)-smooth((.3-u)/.3)),31+1.7*sin(t*3),0);
    put(oval,p,ink,24,9,12);
    put(oval,add(p,0,4,0),0x9b3933,25,8,13);
    for(let i=-3;i<=3;i++)put(block,add(p,i*5,3,12.5),gold,3.9,1.2,1);
    for(const side of [-1,1]){
      for(let j=-1;j<=1;j++){
        const phase=t*1.5+j*2+(side<0?Math.PI:0);
        const hip=add(p,j*12,-3,side*7);
        const knee=add(p,j*19+cos(phase)*5,-9,side*19);
        const foot=V(p.x+j*24+cos(phase)*9,0,side*24);
        foot.y=opt.floor(a-foot.z,foot.x)-root.position.y-1.5+Math.max(0,sin(phase))*6;
        line(hip,knee,teal,3.6);line(knee,foot,ink,3.1);
        put(oval,knee,red,4);put(oval,add(knee,0,0,side*3),gold,2);
        put(block,foot,ink,11,6,8);
      }
    }
    put(gem,add(p,20,0,2),teal,11,7,11);
    eye(add(p,22,1,10),3);
    for(let i=0;i<3;i++){
      const q=add(p,-15+i*5,14,0);
      line(q,add(q,0,-9,0),ink,1.7);
      for(let j=0;j<8;j++){
        const f=(t*.31+j/8)%1;
        put(oval,add(q,-f*15,20*f,0),0x613455,(1-f)*4);
      }
    }
  }

  function draw(kind,u,t,s,lead,opt){
    root.visible=true;
    for(const m of meshes)m.count=0;
    const a=s+lead;
    const q=opt.at(a,0,0,{}), dx=opt.at(a,1,0,{}), dy=opt.at(a,0,1,{});
    root.position.set(q.x,q.y,q.z);
    xAxis.set(dx.x-q.x,dx.y-q.y,dx.z-q.z).normalize();
    yAxis.set(dy.x-q.x,dy.y-q.y,dy.z-q.z).normalize();
    zAxis.crossVectors(xAxis,yAxis).normalize();
    root.quaternion.setFromRotationMatrix(basis.makeBasis(xAxis,yAxis,zAxis));
    // Come in from beyond the frame. Keep feet on land and ripples on the lake.
    const entry=1-smooth(u*3.5), exit=1-smooth((1-u)*3.5);
    if(kind==='serpent'||kind==='twins'){
      root.position.y-=6*(entry+exit);
    }else if(kind==='bell'){
      root.position.addScaledVector(yAxis,21*(entry-exit));
    }else if(kind!=='walker'){
      root.position.addScaledVector(xAxis,(exit-entry)*lead*2.8);
    }
    if(kind==='serpent'||kind==='twins'){
      serpent(u,t,-1,kind==='twins'?.93:1.16);
      if(kind==='twins')serpent(u,t+1.8,1,.77);
    }else if(kind==='koi')koi(u,t);
    else if(kind==='bell')bell(u,t);
    else if(kind==='foundry')foundry(u,t);
    else if(kind==='walker')walker(u,t,a,opt);
    else ships(u,t,kind==='liner');
    for(const m of meshes){
      m.visible=m.count>0;
      if(!m.visible)continue;
      m.instanceMatrix.needsUpdate=true;
      m.instanceColor.needsUpdate=true;
    }
  }
  return {root,draw};
}
