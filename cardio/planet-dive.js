import {smooth, lerp, clamp} from './circuit.js';
import {makeAtmosphere} from './planet-entry.js';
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
  const start = 1616, end = 1932, offset=first?1488:0, radius = 1020;
  const shift = first ? new T.Vector3(-600,-2900,-940) : new T.Vector3(-320,-2900,1120);
  const centre = new T.Vector3(first?-35:305,-radius,first?-18:292).add(shift);
  const orbit=(s,q)=>orbitalFrame(s-offset,q);
  const sea = (x,z) => centre.y + Math.sqrt(radius ** 2 - (x-centre.x)**2 - (z-centre.z)**2);
  const world = new T.Group();
  scene.add(world);
  // Fifth-order takeoff and braking. The road can cover kilometres in
  // 93 lap metres but still rolls gently off the lip and onto the sea.
  function depth(s){
    const t = clamp(Math.min((s-start)/93,(end-s)/82),0,1);
    const x = Math.min(t,1-t);
    const k = x**5 * (126 + x*(-420 + x*(540 + x*(-315 + 70*x))));
    return t<.5 ? k : 1-k;
  }
  function point(s, surface){
    const q = orbit(s), k = surface ? 1 : depth(s);
    const off = (31 + 8*Math.sin((s-1690)*0.048)) * smooth(start,1695,s) * smooth(end,1854,s);
    const x = q.x + q.rx*off, z = q.z + q.rz*off;
    // Finish the sideways travel above the skyline, clear of the towers.
    const lateral=k+(1-k)*k**6;
    return new T.Vector3(x+shift.x*lateral, lerp(q.y, sea(x+shift.x,z+shift.z)+1.85, k), z+shift.z*lateral);
  }
  const up = new T.Vector3(0,1,0);
  function frame(s, q = {}, surface=false){
    if(s <= start || s >= end) return orbit(s,q);
    const p = point(s,surface), f = point(s+.25,surface).sub(point(s-.25,surface)).normalize();
    // Carry the orbital right vector through the steep pitch. Using global
    // up here would roll the rider sideways as the road turns down.
    const o = orbit(s), dir = new T.Vector3(o.fx,o.fy,o.fz);
    const r = new T.Vector3(o.rx,o.ry,o.rz).applyQuaternion(new T.Quaternion().setFromUnitVectors(dir,f));
    const bank = .19 * Math.sin((s-1690)*.048);
    const level = f.clone().cross(up).normalize().applyAxisAngle(f,bank);
    r.lerp(level, surface ? 1 : smooth(.7,.12,Math.abs(f.y))*smooth(.5,1,depth(s))).normalize();
    const u = r.clone().cross(f);
    return Object.assign(q,{s,x:p.x,y:p.y,z:p.z,fx:f.x,fy:f.y,fz:f.z,rx:r.x,ry:r.y,rz:r.z,ux:u.x,uy:u.y,uz:u.z});
  }
  // Scenery beyond the landing strip stays on the ground during the dive.
  const ground = s => frame(s,{},true);
  function beside(s,off){
    const q = ground(s), x = q.x+q.rx*off, z = q.z+q.rz*off;
    return new T.Vector3(x,sea(x,z),z);
  }
  const pos = [], distance = [], side = [], index = [], metres = [], arc = [0];
  let previous;
  for(let s=start;s<=end;s++){
    const q = frame(s), i = distance.length;
    if(previous) arc.push(arc.at(-1)+Math.hypot(q.x-previous.x,q.y-previous.y,q.z-previous.z));
    previous=q;
    for(const k of [-1,1]){
      const width = k*(4.2-1.3*depth(s));
      pos.push(q.x+q.rx*width,q.y+q.ry*width,q.z+q.rz*width);
      distance.push(s-offset); side.push(k); metres.push(arc.at(-1));
    }
    if(s<end) index.push(i,i+1,i+2,i+1,i+3,i+2);
  }
  const ribbon = new T.BufferGeometry();
  ribbon.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  ribbon.setAttribute('aS',new T.Float32BufferAttribute(distance,1));
  ribbon.setAttribute('aU',new T.Float32BufferAttribute(side,1));
  ribbon.setAttribute('aMetres',new T.Float32BufferAttribute(metres,1));
  ribbon.setIndex(index);
  const laneMat=road.material.clone();
  laneMat.defines.DIVE_LANE=1;
  laneMat.uniforms={...road.material.uniforms,uFork:{value:0}};
  const lane = new T.Mesh(ribbon, laneMat);
  lane.renderOrder = 2;
  world.add(lane);
  const atmosphere=makeAtmosphere({T,world,centre,radius,NOISE,END});
  const kit={T,frame:ground,beside,centre,radius,NOISE,END,glowTex};
  const routes=planets.filter((_,i)=>i%2===(first?0:1)).map(([, ,build])=>build(kit));
  routes.forEach(p=>world.add(p.world));
  return {start:start-offset,end:end-offset,active:false,index:0,
    frame(s,q){const f=frame(s+offset,q);f.s=s;return f;},
    // Convert a real separation (Duo tow or speed streak) to a lap marker.
    along(s,d){
      const x=s-this.start, i=Math.floor(x);
      const target=(x<=0 ? x : x>=arc.length-1 ? arc.at(-1)+s-this.end : lerp(arc[i],arc[i+1],x-i))+d;
      if(target<=0) return this.start+target;
      if(target>=arc.at(-1)) return this.end+target-arc.at(-1);
      let lo=0, hi=arc.length-1;
      while(hi-lo>1){
        const mid=(lo+hi)>>1;
        if(arc[mid]<target) lo=mid; else hi=mid;
      }
      return this.start+lo+(target-arc[lo])/(arc[hi]-arc[lo]);
    },
    boost(s){
      const a=s-this.start,b=this.end-s;
      return this.active ? smooth(0,18,a)*smooth(84,54,a)+smooth(0,16,b)*smooth(74,47,b) : 0;
    },
    update(s,t,cam){
      const selection=Math.floor(this.index/2);
      lane.visible=this.active;
      routes.forEach((p,i)=>{p.world.visible=i===selection;});
      const altitude=cam.position.distanceTo(centre)-radius;
      const air=this.active?smooth(116,30,altitude):0;
      atmosphere.update(altitude,this.index,t);
      routes[selection].update(s+offset,t,cam,air);
  }};
}
