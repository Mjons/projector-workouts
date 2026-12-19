// Keep every shard tied to a metre on the road, including the planet forks.
// Two travelling waves can meet in the same crystal. The overlap turns it gold.
export function prismChimes(T,scene,at,lapLength){
  const rings=8,spacing=11, petals=5;
  const shards=new T.InstancedMesh(new T.OctahedronGeometry(1),
    new T.MeshBasicMaterial({toneMapped:false}),rings*2*petals);
  shards.name='Resonant crystals';
  shards.frustumCulled=false;
  shards.instanceMatrix.setUsage(T.DynamicDrawUsage);
  scene.add(shards);
  const obj=new T.Object3D(),up=new T.Vector3(0,1,0),direction=new T.Vector3();
  const tint=new T.Color(),cold=new T.Color(0x66faff),warm=new T.Color(0xff74cf),both=new T.Color(0xffe68e);
  const sample={},tip={}, waves=[];
  let clock=0;
  function hit(s,row){
    waves.push({s,time:clock,row});
  }
  function resonance(s,row){
    let power=0;
    for(const w of waves){
      if(row!==w.row)continue;
      const age=clock-w.time;
      const delta=s-w.s;
      const distance=delta-Math.round(delta/lapLength)*lapLength;
      const d=(distance-4-age*32)/6;
      power=Math.max(power,Math.max(0,1-d*d)*(1-.23*age));
    }
    return power;
  }
  function tick(dt,s,duo,hide,low){
    clock+=dt;
    while(waves.length && clock-waves[0].time>2.25)waves.shift();
    if(hide){shards.visible=false;waves.length=0;return;}
    shards.visible=true;
    let n=0;
    const first=Math.floor(s/spacing)-1;
    for(let i=first;i<first+(low?6:rings);i++){
      const a=i*spacing,ds=a-s;
      if(a<0||a>=lapLength-18||ds< -10)continue;
      const fade=Math.min(1,(ds+10)/7,Math.max(0,((low?43:65)-ds)/16));
      const pedal=resonance(a,false),row=resonance(a,true);
      for(let side=-1;side<=1;side+=2){
        const x=side*((duo&&side>0?11:6.6)+.7*Math.sin(a));
        const power=Math.min(1,pedal+row);
        const y=1.5+1.25*Math.sin(a*.27)+power*1.06;
        at(a,x,y,sample);
        for(let j=0;j<petals;j++){
          const spread=(j-2)*(.16+.4*power);
          const h=.52+.21*Math.cos(j*1.2+a)+.85*power;
          at(a+.46*Math.sin(spread),x+Math.sin(spread)*side,y+Math.cos(spread),tip);
          direction.set(tip.x-sample.x,tip.y-sample.y,tip.z-sample.z).normalize();
          obj.position.set(sample.x,sample.y,sample.z).addScaledVector(direction,h*.55);
          obj.quaternion.setFromUnitVectors(up,direction);
          obj.scale.set(.105+.07*power,h*.62,.12).multiplyScalar(fade);
          obj.updateMatrix();
          tint.setHSL((.55+.13*Math.sin(a*.07+j*.2)),.82,.41+.09*Math.cos(j));
          tint.lerp(cold,pedal).lerp(warm,row).lerp(both,Math.min(row,pedal));
          shards.setMatrixAt(n,obj.matrix);shards.setColorAt(n++,tint);
        }
      }
    }
    shards.count=n;
    shards.instanceMatrix.needsUpdate=true;
    if(n)shards.instanceColor.needsUpdate=true;
  }
  return {tick,hit,resonance};
}
