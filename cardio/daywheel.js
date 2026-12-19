import {makeLaps,miniMap,clamp,smooth,lensPull} from './circuit.js';
import {ring,end,L,band,radius} from './daywheel-ring.js';
import {life} from './daywheel-life.js';
import {daywheelRides} from './daywheel-rides.js';

const sectors=[
  [0,'Morning Town','Easy','Easy: good morning'],
  [288,'Tramline','Push','Push: beat the tram'],
  [620,'Orchard Terraces','Steady','Steady: through the orchards'],
  [978,'Sky Lake','Steady','Steady: across the lake'],
  [1303,'Lantern Quarter','Steady','Steady: the old streets'],
  [1628,'Sunset Bridge','Steady','Steady: climb to the sunset'],
  [1921,'The Glass Mile','Easy','Easy: look left'],
  [2329,'Festival Row','Push','Push: the dragon is waking'],
  [2620,'Dragon Run','Sprint','Sprint: it wants to race'],
  [end,'The Spoke','Lift','Hold on']
].map(([from,name,effort,say],i)=>({from,name,effort,say,color:['#ffc777','#ff7750','#98df61','#44dafe','#ffa242','#fe7171','#8daaff','#ff84d8','#ff414b','#fff695'][i]}));

export default function daywheel(kit){
  const {T,R,S,bike,boat}=kit,scene=new T.Scene(),cam=new T.PerspectiveCamera(68,2,.12,6800);
  const world=ring(kit,scene),track=world.track,show=life(kit,scene,world);
  const map=miniMap(track,sectors,[288,1921,2620,end].map(s=>({s})),document.getElementById('mmap'));
  const TS=Number(new URLSearchParams(location.search).get('ts'))||1;
  let t=0,gap=0,phase=[],lap=0,under=false,last=-1,charge=0,hail=0,tram=0,rare='',caught=false,lead=22;
  const laps=makeLaps(kit,{id:'daywheel',name:'Daywheel',track,sectors,mapInfo:map.info,onStart:()=>plan(laps.st.lap,true)});
  const st=laps.st;
  function plan(n,reset=false){
    if(!reset&&lap===n)return;
    lap=n;phase=sectors.map((_,i)=>n<=3?n-1:((phase[i]??0)+1+Math.floor(Math.random()*2))%3);
    rare=n>=4&&Math.random()<.25?['whale','bear','rain'][Math.floor(Math.random()*3)]:'';
    gap=charge=hail=tram=0;lead=22;caught=false;under=n%2===0;last=-1;
    show.reset();
  }
  st.onLap=plan;plan(1);
  function chooseFork(n,id,side){
    if(n===lap&&id===1303&&st.s>=978&&st.s<1303&&['left','right'].includes(side))under=side==='right';
  }
  function go(s,n=lap){plan(n);st.s=track.wrap(s);st.lap=n;last=-1;gap=0;show.reset();}
  const originals=new Map(),rides=daywheelRides(kit);
  function enter(){
    rides.mount();
    for(const m of [bike,boat]){
      originals.set(m,{parent:m.parent,p:m.position.clone(),q:m.quaternion.clone(),visible:m.visible});
      scene.add(m);
    }
    plan(st.lap,true);
  }
  function leave(){
    rides.unmount();
    originals.forEach(({parent,p,q,visible},m)=>{(parent||kit.scene).add(m);m.position.copy(p);m.quaternion.copy(q);m.visible=visible;});
    originals.clear();S.circ=null;
    [...kit.bOwn,...kit.rOwn].forEach(m=>m.visible=!m.userData.off);
  }
  function move(dt){
    const {bike:b,row:r}=S,vb=b.who?b.v:0,vr=r.who?r.v:0;
    if(st.s>=end){gap=0;return (L-end)/44;}
    if(!b.who||!r.who){gap=0;return vb+vr;}
    const next=gap+(vb-vr)*dt;
    const excess=Math.max(0,Math.abs(next)-30);
    gap=clamp(next,-30,30);
    return (vb+vr+(dt?excess/dt:0))/2;
  }
  const up=new T.Vector3(),fwd=new T.Vector3(),right=new T.Vector3(1,0,0),look=new T.Vector3();
  function frame(dt){
    dt*=TS;
    const {bike:b,row:r}=S,step=S.ride?.pAt||S.ward?0:dt;
    t+=step;
    const row=!!r.who,cycle=!!b.who||!row,duo=cycle&&row;
    const fpB=cycle&&S.view?.bike==='fp',fpR=!fpB&&row&&S.view?.row==='fp',fp=fpB||fpR;
    const cine=!fp&&(S.view?.bike==='cine'||S.view?.row==='cine');
    const bs=kit.bikeStep(step,fpB?1:undefined),rs=kit.rowStep(step,fpR?1:undefined);kit.dressTick(t);
    const speed=move(st.count>0?0:step);
    laps.frame(dt,speed,(row?r.w:0)+(cycle?b.w:0));
    if(st.jumped){gap=0;last=-1;show.reset();}
    const s=st.s,i=laps.secOf(s),flight=s>=end,slot=S.circ;
    if(i===3){
      slot.fork={lap,id:1303,left:'Lantern Quarter',right:'Underdeck',side:under?'right':'left',metres:Math.ceil(1303-s)};
      if(under)slot.next=slot.skipTo='Underdeck';
    }
    if(i===4&&under){slot.here=slot.sec.name='Underdeck';slot.sec.say='Steady: over open space';}
    const active=step&&st.count<=0, target=speed>=kit.CARDIO.effortSpeed(220,100)-.05;
    if(i===9)slot.sec.say='The Spoke · '+Math.ceil((L-s)/6.5)+' s to sunrise';
    if(i!==last){
      if(i===1&&last===-1)tram=(s-288)/8.3;
      if(i===8&&last===-1){lead=22;caught=false;charge=0;}
      if(i===2&&last===1){kit.banner(tram<=40?'You beat the tram!':'All aboard!',slot.sec.name,'gold');kit.sfx.play('ding');}
      else if(rare==='bear'&&i===6)kit.banner('Boop!','A water bear at the glass','cute');
      else if(i===9)kit.banner('The Spoke',Math.floor(charge/3)+' of 4 rings charged','gold');
      else if(last>=0&&i)kit.banner(slot.sec.name,slot.sec.say,i===8?'scary':'cute');

      last=i;
    }
    if(active){
      if(i===1)tram+=step;
      if(i===6&&phase[6]===1&&s>=2070&&speed>=4.8&&hail<6){
        hail+=step;if(hail>=6){world.station.flash(7);kit.banner('ISS · Signal received','The crew waves back','gold');}
      }
      if(i===8){
        slot.sec.say='Sprint · '+Math.floor(charge/3)+'/4 rings · '+(caught?'Dragon alongside':Math.ceil(lead)+' m lead');
        if(target){const n=Math.floor(charge/3);charge=Math.min(12,charge+step);if(Math.floor(charge/3)>n){kit.sfx.play('chime');kit.banner('Spoke charged',Math.floor(charge/3)+' / 4','gold');}}
        lead=clamp(lead+(speed-9.6)*step,-34,28);
        if(lead<0&&!caught){caught=true;kit.banner('Over the top!','The dragon joins your side','cute');kit.sfx.play('ding');}
        if(caught)lead=Math.max(-34,lead-step*7);
      }
    }
    const spread=gap*(1-smooth(end-48,end,s)),base=world.path(s,under);
    const {a,p}=base;
    // Follow the ramp tangent so a descending chase camera stays above the deck.
    const height=d=>world.high(d)+(under?world.lower(d):0);
    const pitch=d=>Math.atan((height(d+1)-height(d-1))*.5);
    const yaw=d=>-Math.atan((world.rim(d+1)-world.rim(d-1))*.5);
    const orientation=new T.Euler(a+pitch(s),yaw(s),0,'XYZ');
    up.set(0,1,0).applyEuler(orientation);fwd.set(0,0,-1).applyEuler(orientation);
    right.crossVectors(fwd,up).normalize();
    const float=band(s,end,L,75);
    function position(m,x,off,h){
      const k=world.path(s+off,under);
      m.position.copy(k.p).addScaledVector(new T.Vector3(1,0,0),x).addScaledVector(up,h+float*Math.sin(t+x)*.55);
      m.rotation.set(k.a+pitch(s+off),yaw(s+off),float*.16*Math.sin(t*.75+x),'XYZ');
    }
    bike.visible=cycle;boat.visible=row;
    position(bike,-2.9,spread/2,.28+.055*Math.sin(t*2.6));position(boat,3.45,-spread/2,.07+Math.sin(t*2)*.05);
    kit.bOwn.forEach(m=>m.visible=!fpB&&!m.userData.off);kit.rOwn.forEach(m=>m.visible=!fpR&&!m.userData.off);
    rides.fire(rides.ion,flight?10:b.v,active&&b.v>.5&&bs.rev,step);
    rides.fire(rides.fin,flight?10:r.v,active&&r.v>.5&&rs.caught,step);
    const focus=duo?0:row?3.45:-2.9;
    const glass=band(s,1921,2329,63),peak=band(s,1628,1921,112);
    const reverse=band(s,2660,2780,30)*(1-smooth(3,12,Math.abs(spread)))*smooth(-5,7,lead);
    if(fp){
      const m=fpB?bike:boat;
      cam.position.copy(m.position).addScaledVector(up,fpB?1.95:kit.boatEye?.y||1.5).addScaledVector(fwd,fpB?-.4:-(kit.boatEye?.z||0));
      look.copy(cam.position).addScaledVector(fwd,14).addScaledVector(up,-.9);
    }else{
      const back=8.6+(duo?2.6+Math.abs(spread)*.65:0)+peak*6+float*14;
      const tight=band(s,1240,1690,54);
      const angle=glass*.87+reverse*2.92+(cine?.32*Math.sin(t*.21)*(1-tight):0)+float*.7;
      const panorama=band(s,1660,1830,73);
      cam.position.copy(p).addScaledVector(right,focus+Math.sin(angle)*back)
        .addScaledVector(fwd,-Math.cos(angle)*back)
        .addScaledVector(up,3.9+Math.abs(spread)*.11+peak*6+float*7+(cine?1.7:0))
        .addScaledVector(right,8*panorama);
      if(!flight){
        const behind=Math.max(0,s-Math.cos(angle)*back);
        const clearance=height(behind)+2.3-(radius-Math.hypot(cam.position.y,cam.position.z));
        if(clearance>0)cam.position.addScaledVector(up,clearance);
      }
      look.copy(p).addScaledVector(right,focus-4*Math.sin(angle)).addScaledVector(fwd,Math.cos(angle)*5).addScaledVector(up,1.35+reverse*2);
    }
    // A short look up the ring opens the skyline without losing either rider.
    if(!fp)look.addScaledVector(up,band(s,22,252,70)*2.1+band(s,978,1295,80)*2.6);
    // In the cinematic view the hub opens into a brief axial view of the whole city.
    const wide=cine?band(s,3025,3120,36):0;
    if(wide){
      cam.position.lerp(new T.Vector3(1060,0,0),wide);
      look.multiplyScalar(1-wide);
    }
    cam.up.copy(up);cam.lookAt(look);cam.fov=fp?77:64+glass*9+float*6+lensPull(cam,speed/9,step,!!st.jumped);
    const w=R.domElement.clientWidth,h=R.domElement.clientHeight;
    if(R.domElement.width!==Math.round(w*R.getPixelRatio())||R.domElement.height!==Math.round(h*R.getPixelRatio()))R.setSize(w,h,false);
    cam.aspect=w/h;cam.updateProjectionMatrix();cam.updateMatrixWorld();
    world.update(s,t,step,cam,phase[6],under);
    show.tick({s,t,phase,under,rare,lead,tram,charge,p,a,spread,rev:active&&cycle&&b.v>.5&&bs.rev,stroke:active&&row&&r.v>.5&&rs.caught});
    R.toneMappingExposure=1;R.setScissorTest(false);R.setViewport(0,0,w,h);R.clear();R.render(scene,cam);R.setScissorTest(true);
    map.draw(s,t);kit.CHAT.tick(dt);kit.CHAT.mark({kind:fp?'fp':'chase',lane:fpR?'row':'bike'},cam,0,0,w,h,h);kit.CHAT.place();
  }
  return {scene,enter,leave,frame,track,laps,api:{cam,world,go,chooseFork,get vers(){return phase},get pair(){return gap},get under(){return under},get charge(){return charge},get rare(){return rare},get lead(){return lead}}};
}
