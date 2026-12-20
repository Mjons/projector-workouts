import {surveyPlates} from './fathom-surveys.js';
// Archive stills supplied with the dive. File names are the original capture times.
// Keep ambiguous subjects descriptive rather than assign an unsupported species.
export const archive = {
  ...surveyPlates,
  flyingSpaghetti:[9408,'210736','Flying Spaghetti Monster','This 7 m colony is made of tiny animals called zooids. Some catch prey, others digest it.'],
  paperArgonaut:[420,81,'Mini argonaut','Follow the chain of tiny shells, then look above the camera for a passenger.',false,'193626'],
  mahiHunt:[2070,90,'Mahi-mahi','Watch the silver school split around the yellow tails.'],
  crabGathering:[3700,85,'Crab gathering','Look for squid hovering above the moving carpet of crabs.'],
  orcaPod:[5120,87,'Orcas','Follow the white eye patches to pick out each whale in the pod.'],
  jellyRider:[7630,83,'Jellyfish passenger','Look inside the bell for a tiny fish keeping pace with its host.'],
  surveyRig:[5510,'193457','Argonaut survey rig','The camera rides below the frame, between the two skids.',true],
  blanket:[7450,'193300','Blanket octopus','Follow the golden edge of the web as it folds around the arms.'],
  larva:[7810,'193312','Larval fish','Trace the fine filaments trailing behind the transparent body.'],
  plankton:[8130,'193332','Plankton bloom','Look for the tiny bells suspended among the chains of light.'],
  pinkColony:[8520,'193417','Pink colony','Look closely at the repeating fringe beneath the blue canopy.'],
  spiral:[8830,'193430','Spiral of light','A ribbon of orange curls through a cloud of finer threads.'],
  glassSquid:[9120,'193358','Transparent squid','Look through the mantle to the speckled tissue inside.',false,93],
  subLight:[9670,'193236','Argonaut at depth','The overhead lamp picks out particles drifting across the instruments.',true],
  redArms:[10310,'193216','Webbed octopus','Look for the thin membrane stretched between the arms.'],
  starArms:[12310,'193546','Sea star','Watch the curling arm tips, then look underneath for rows of tiny feet.',false,'193521']
};
// Extra angles for live sightings share their existing discovery cards.
const sideViews={cuttle:[0,84,'Cuttlefish'],bryde:[0,88,'Rorqual lunge'],mola:[0,89,'Ocean sunfish'],combJelly:[0,91,'Comb jelly']};
const alternate={flyingSpaghetti:82,blanket:92};
const plates=Object.entries(archive).sort((a,b)=>a[1][0]-b[1][0]);
const url=id=>new URL('./fathom-plates/'+(typeof id==='number'?'library-'+id+'.jpg':id+'.png'),import.meta.url).href;
export function fieldGuide({T,life,R,spotted,queue,seen,scene,live}){
  const detail=new T.Scene(), camera=new T.OrthographicCamera(-1,1,1,-1,.01,20);
  // The translucent jelly shaders read Three's linear fog uniforms even in the insert.
  detail.fog=new T.Fog(0x041a2b,18,20);
  camera.position.set(0,0,6);
  const sun=new T.DirectionalLight(0xfff0d8,2.1),rim=new T.DirectionalLight(0x5acbff,3);
  sun.position.set(-4,5,4);rim.position.set(3,1,-3);
  detail.add(sun,rim,new T.HemisphereLight(0xddecff,0x4278ad,1.38));
  const pivot=new T.Group();detail.add(pivot);
  const diffuse=new T.MeshPhongMaterial({vertexColors:true,side:T.DoubleSide,shininess:18});
  const fields={gardenEel:'eel',coral:'stag',seaFan:'fan',kelp:'kelp',tubeWorm:'tube',boneWorm:'boneWorm',xmasWorm:'xmas'};
  const models=new Map();
  function specimen(key){
    if(models.has(key))return models.get(key);
    const geo=life.B[key]?.geo||life.F[fields[key]];
    let model;
    if(geo){
      model=new T.Mesh(geo,diffuse);
      if(life.B[key])model.rotation.y=1.32;
      if(key==='gardenEel'){
        const school=new T.Group();school.add(model);
        for(const side of [-1,1]){
          const eel=model.clone();eel.position.set(side*.34,0,-.21);eel.scale.setScalar(side===1?.7:.84);school.add(eel);
        }
        model=school;
      }
    }else if(key==='sardine'||key==='lanternfish'){
      const body=new T.Group(),parts=[],lit=key==='lanternfish';
      const dot=(x,y,z,r,c)=>parts.push({g:life.SPH_LO,m:life.mtx(x,y,z,0,0,0,r,r,r),col:c});
      parts.push({g:life.SPH,m:life.mtx(0,0,0,0,0,0,.62,.145,.14),col:lit?0x43709d:0xa8ddeb});
      for(const sign of [-1,1])parts.push({g:life.CONE,m:life.mtx(.68,.075*sign,0,0,0,sign*1.05,.095,.38,.035),col:0x56819f});
      dot(-.43,.04,.1,.068,0xe9f9ff);dot(-.43,.04,.146,.045,0x00111a);
      if(lit)for(let i=0;i<10;i++)dot(i*.077-.35,-.065,.121,.022,0x95ffec);
      body.add(new T.Mesh(life.merge(parts),diffuse));model=body;
    }else if(key==='combJelly')model=life.combJelly(1);
    else if(['moonJelly','atolla'].includes(key))model=life.jelly({size:1,col:key==='atolla'?0xe23251:0x8bbff4,glow:0x92eaff,tent:16,tlen:1.4});
    else if(['salp','pyrosome','siphonophore'].includes(key)){
      model=new T.Group();
      const geo=new T.SphereGeometry(1,14,10),mat=new T.MeshPhongMaterial({transparent:true,opacity:.58,color:0x97eaff,emissive:0x16609a});
      for(let i=0;i<22;i++){
        const m=new T.Mesh(geo,mat);m.position.set((i-11)*.19,Math.sin(i*.38)*.34,0);
        m.scale.set(.19,key==='siphonophore'?.34:.2,.22);model.add(m);
      }
    }
    if(!model)return null;
    const bounds=new T.Box3().setFromObject(model),size=bounds.getSize(new T.Vector3());
    model.position.sub(bounds.getCenter(new T.Vector3()));
    const holder=new T.Group();holder.add(model);holder.userData.size=size;
    models.set(key,holder);return holder;
  }
  // Keep the DOM frame and the WebGL specimen viewport aligned.
  const inset={left:3,top:33.6,width:25.2,height:30.8};
  let current=null,screen=null,photo=null,lastId='',preload=null,active=null;
  function prepare(plate){
    const images=new Map(),failed=new Set();
    for(const id of [plate[1],plate[5]].filter(Boolean)){
      const img=new Image();
      img.alt=plate[2];
      img.style.cssText='display:block;width:100%;height:100%;object-fit:contain;background:#010611';
      img.src=url(id);
      // A late decode can only update its own sighting, never the visible frame.
      img.decode().then(()=>images.set(id,img)).catch(()=>failed.add(id));
    }
    return {plate,images,failed};
  }
  function attach(hud){
    if(screen?.parentNode===hud)return;
    screen=document.createElement('div');screen.id='fa-inset';
    screen.style.cssText=`position:absolute;left:${inset.left}vw;top:${inset.top}vh;width:${inset.width}vw;height:${inset.height}vh;box-sizing:border-box;border:1px solid #a1f8ffae;border-radius:8px;box-shadow:0 6px 22px #0006;overflow:hidden;pointer-events:none`;
    photo=document.createElement('img');
    const title=document.createElement('b');
    title.style.cssText='position:absolute;top:0;left:0;right:0;padding:.85vh .7vw 2vh;font:800 clamp(8px,2vh,14px) system-ui;color:#91fced;letter-spacing:.12em;background:linear-gradient(#001321cc,transparent)';
    screen.append(photo,title);hud.append(screen);lastId='';
  }
  let dive=1;
  function view(key){
    const plate=archive[key]||sideViews[key];
    if(key==='rightWhale'&&dive%2===0)return [...plate.slice(0,5),86];
    if(alternate[key]&&dive%2===0)return [plate[0],alternate[key],plate[2]];
    return plate;
  }
  function visit(s,cine,lap){
    dive=lap;
    if(!cine)return;
    for(const [key,[at,,,,,,turn,count]] of plates){
      if(count&&(lap-1)%count!==turn)continue;
      if(seen.has(key)||s<at-175||s>at+135)continue;
      const plate=view(key);
      if(preload?.plate[1]!==plate[1]||preload.plate[5]!==plate[5])preload=prepare(plate);
      if(s<at)break;
      if(archive[key][4]){seen.add(key);queue.push({key,field:true})}
      else spotted(key);
      break;
    }
  }
  function show(card){
    current=card;
    const plate=view(card.key);
    active=plate && (preload?.plate[1]===plate[1] && preload.plate[5]===plate[5] ? preload : prepare(plate));
  }
  function reset(){current=null;screen?.remove();screen=photo=preload=active=null;pivot.clear()}
  const fcam=new T.PerspectiveCamera(46,1,.1,3200);
  function liveView(c,time,w,h){
    let v=null;try{v=scene&&live?.(c.key,time)}catch(e){}
    if(!v)return false;
    if(lastId!=='live:'+c.key){lastId='live:'+c.key;photo.style.display='none';screen.lastChild.textContent=c.field?'●  SURVEY CAM':'●  FIELD CAMERA'}
    const width=Math.round(w*inset.width/100),height=Math.round(h*inset.height/100);
    const left=Math.round(w*inset.left/100),bottom=Math.round(h*(100-inset.top-inset.height)/100);
    fcam.aspect=width/height;fcam.updateProjectionMatrix();fcam.position.copy(v.pos);fcam.lookAt(v.aim);
    R.setScissorTest(true);R.setScissor(left,bottom,width,height);R.setViewport(left,bottom,width,height);
    R.setClearColor(0x041a2b);R.clear();R.render(scene,fcam);
    R.setClearColor(0);R.setViewport(0,0,w,h);R.setScissor(0,0,w,h);
    return true;
  }
  function draw(hud,cine,exam,time,w,h){
    const c=current,plate=active?.plate;
    if(!cine||!c||time<.35||(!c.fresh&&!plate)||(exam&&(!sideViews[c.key]||time>2.65))||!hud||document.body.matches('.ui-off.hq')||
       (!plate&&c.from!=null&&time<1.4)){if(screen)screen.hidden=true;return}
    attach(hud);
    screen.hidden=false;
    if(plate){
      const preferred=time<2.65&&plate[5]?plate[5]:plate[1];
      const id=active.images.has(preferred)?preferred:active.images.has(plate[1])?plate[1]:plate[5];
      const ready=active.images.get(id);
      // no picture to be had (the plates are not published online): film the subject live instead, where the course has it
      if(!ready){if(![plate[1],plate[5]].filter(Boolean).every(i=>active.failed.has(i))||!liveView(c,time,w,h))screen.hidden=true;return}
      if(photo!==ready||lastId!==id){
        photo.replaceWith(ready);photo=ready;photo.style.display='block';lastId=id;
        screen.lastChild.textContent=c.field?'●  SURVEY CAM':typeof id==='number'?'●  FIELD CAMERA'+(plate[5]?'    '+(id===plate[1]?'01':'02')+' / 02':''):id===plate[5]?'●  MACRO DETAIL':'●  FIELD CAMERA';
      }
      return;
    }
    const model=specimen(c.key);
    if(!model){screen.hidden=true;return}
    if(pivot.children[0]!==model)pivot.clear().add(model);
    if(lastId!==c.key){lastId=c.key;photo.style.display='none';screen.lastChild.textContent='●  LOGBOOK VIEW'}
    const width=Math.round(w*inset.width/100),height=Math.round(h*inset.height/100),aspect=width/height;
    const left=Math.round(w*inset.left/100),bottom=Math.round(h*(100-inset.top-inset.height)/100);
    const size=model.userData.size;
    pivot.scale.setScalar(1.52/Math.max(size.x/aspect,size.y,size.z*.52,.001));
    pivot.rotation.set(.08*Math.sin(time),.29*Math.sin(time*1.1),-.04);
    camera.left=-aspect;camera.right=aspect;camera.updateProjectionMatrix();
    R.setScissorTest(true);R.setScissor(left,bottom,width,height);
    R.setViewport(left,bottom,width,height);
    R.setClearColor(0x041a2b);R.clear();R.render(detail,camera);
    R.setClearColor(0);R.setViewport(0,0,w,h);R.setScissor(0,0,w,h);
  }
  return {visit,show,draw,reset};
}
