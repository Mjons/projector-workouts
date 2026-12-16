import {smooth, lerp} from './circuit.js';
import {makeEden} from './eden-prime.js';
import {makeCity} from './neon-city.js';
import {makeInferno,makeFrostfall} from './fire-and-ice.js';
import {makeSunspire,makeMoonbloom} from './sun-and-moon.js';

// In riding order, two destinations per lap.
export const planets=[
  ['Eden Prime','Dive into the cloud sea',makeEden],
  ['Neon Metropolis','Into the skyline',makeCity],
  ['Inferno','Through the caldera',makeInferno],
  ['Frostfall','Across the glass sea',makeFrostfall],
  ['Sunspire','Follow the solar sails',makeSunspire],
  ['Moonbloom','Into the lantern forest',makeMoonbloom]
];

// The surface routes use the same distance markers and curved planet.
export function makeDive({T, scene, orbitalFrame, road, NOISE, END, glowTex},first=false){
  // The scenes are choreographed on the original fork's distance scale.
  const start = 1616, end = 1932, offset=first?1488:0, radius = 360;
  const centre = first?new T.Vector3(-35,-407,-18):new T.Vector3(305,-407,292);
  const orbit=(s,q)=>orbitalFrame(s-offset,q);
  const sea = (x,z) => centre.y + Math.sqrt(radius ** 2 - (x-centre.x)**2 - (z-centre.z)**2);
  const world = new T.Group();
  scene.add(world);
  const depth = s => smooth(start,1709,s) * smooth(end,1850,s);
  function point(s){
    const q = orbit(s), k = depth(s);
    const offset = (31 + 8*Math.sin((s-1690)*0.048)) * smooth(start,1695,s) * smooth(end,1854,s);
    const x = q.x + q.rx*offset, z = q.z + q.rz*offset;
    return new T.Vector3(x, lerp(q.y, sea(x,z)+1.85, k), z);
  }
  const up = new T.Vector3(0,1,0);
  function frame(s, q = {}){
    if(s <= start || s >= end) return orbit(s,q);
    const p = point(s), f = point(s+0.25).sub(point(s-0.25)).normalize();
    const bank = 0.19 * Math.sin((s-1690)*0.048) * depth(s);
    const r = f.clone().cross(up).normalize().applyAxisAngle(f,bank);
    const u = r.clone().cross(f);
    return Object.assign(q,{s,x:p.x,y:p.y,z:p.z,fx:f.x,fy:f.y,fz:f.z,rx:r.x,ry:r.y,rz:r.z,ux:u.x,uy:u.y,uz:u.z});
  }
  function beside(s,off){
    const q = frame(s), x = q.x+q.rx*off, z = q.z+q.rz*off;
    return new T.Vector3(x,sea(x,z),z);
  }
  const pos = [], distance = [], side = [], index = [];
  for(let s=start;s<=end;s++){
    const q = frame(s), i = distance.length;
    for(const k of [-1,1]){
      const width = k*(4.2-1.3*depth(s));
      pos.push(q.x+q.rx*width,q.y+q.ry*width,q.z+q.rz*width);
      distance.push(s-offset); side.push(k);
    }
    if(s<end) index.push(i,i+1,i+2,i+1,i+3,i+2);
  }
  const ribbon = new T.BufferGeometry();
  ribbon.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  ribbon.setAttribute('aS',new T.Float32BufferAttribute(distance,1));
  ribbon.setAttribute('aU',new T.Float32BufferAttribute(side,1));
  ribbon.setIndex(index);
  const laneMat=road.material.clone();
  laneMat.uniforms={...road.material.uniforms,uFork:{value:0}};
  const lane = new T.Mesh(ribbon, laneMat);
  lane.renderOrder = 2;
  world.add(lane);
  const kit={T,frame,beside,centre,radius,NOISE,END,glowTex};
  const routes=planets.filter((_,i)=>i%2===(first?0:1)).map(([, ,build])=>build(kit));
  routes.forEach(p=>world.add(p.world));
  return {start:start-offset,end:end-offset,active:false,index:0,
    frame(s,q){const f=frame(s+offset,q);f.s=s;return f;},
    update(s,t,cam){
      const selection=Math.floor(this.index/2);
      laneMat.uniforms.uFork.value=this.active ? 0 : 1;
      routes.forEach((p,i)=>{p.world.visible=i===selection;});
      routes[selection].update(s+offset,t,cam,this.active);
  }};
}
