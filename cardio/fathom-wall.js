// The shelf is steep enough that depth is a more useful coordinate than
// horizontal distance. Use the same displacement for the rock and its colonies.
export function reefWall({T,life,track,at3,floorAt,groundMat,inst,mkRnd,fbm,smooth,low}){
  function relief(s,y,o){
    const edge=smooth(5100,5250,s)*(1-smooth(5920,6060,s));
    const band=smooth(7,8,o)*(1-smooth(17,24,o));
    return edge*band*((fbm(s*.094,y*.16)-.5)*3.3+.38*Math.sin(y*1.58+Math.sin(s*.25)));
  }

  // A tiny repeating grain map, sampled at two scales along the rock strata.
  const rng=mkRnd(813),data=new Uint8Array(128*128*4);
  for(let i=0;i<data.length;i++)data[i]=rng()*256;
  const grain=new T.DataTexture(data,128,128);
  grain.wrapS=grain.wrapT=T.RepeatWrapping;
  grain.generateMipmaps=true;grain.minFilter=T.LinearMipmapLinearFilter;
  grain.magFilter=T.LinearFilter;grain.needsUpdate=true;
  const material=groundMat.clone();
  material.customProgramCacheKey=()=>'fathom-reef-wall';
  material.onBeforeCompile=sh=>{
    groundMat.onBeforeCompile(sh);
    sh.uniforms.grain={value:grain};
    sh.vertexShader='attribute vec3 reef; varying vec3 vReef;\n'+sh.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nvReef=reef;');
    sh.fragmentShader='uniform sampler2D grain; varying vec3 vReef;\n'+sh.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      vec2 uvRock=vReef.xy;
      uvRock.y+=.52*sin(uvRock.x*.44)+.29*sin(uvRock.x*.82+uvRock.y*.53);
      vec3 fleck=texture2D(grain,uvRock*vec2(.023,.047)).rgb;
      vec3 chip=texture2D(grain,uvRock*vec2(.006,.014)+fleck.xy*.003).rgb;
      float vein=smoothstep(.72,.95,chip.r*.76+fleck.g*.24);
      vec3 shale=diffuseColor.rgb*(.32+chip.b*.98+fleck.r*.56);
      shale=mix(shale,vec3(.46,.116,.16),vein*.82);
      diffuseColor.rgb=mix(diffuseColor.rgb,shale,vReef.z);`)
      .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
        totalEmissiveRadiance+=diffuseColor.rgb*vReef.z*vec3(.24,.33,.40);`);
  };

  // Tapering branches with open water between them, all shared by one batch.
  let branches;
  function fan(){
    const parts=[],random=mkRnd(96);
    function sprout(p,a,len,r,depth){
      const q=p.clone().add(new T.Vector3(Math.sin(a)*len,Math.cos(a)*len,(random()-.5)*len*.31));
      const mid=p.clone().lerp(q,.53);mid.x+=(random()-.5)*len*.31;
      parts.push({g:life.tubeAlong([p,mid,q],r,r*.62,{n:4,rings:3}),
        col:depth>2?0xa05d69:depth?0xffc7b3:0xfff6dc,glow:depth?0:.45});
      if(depth)for(const d of [-1,1])sprout(q,a*.76+d*(.27+.35*random()),len*(.6+random()*.24),r*.68,depth-1);
    }
    for(let i=-2;i<=2;i++)sprout(new T.Vector3(),i*.54,.37,.039,low?2:3);
    return life.merge(parts);
  }
  const soft=life.fieldMat({sway:.064,spd:1.35,glow:.42,glowC:0xff9562});
  const hard=life.fieldMat({sway:0});
  const basalt=life.fieldMat({sway:0,flat:true});
  for(const m of [soft,hard,basalt]){
    const base=m.onBeforeCompile;
    m.customProgramCacheKey=()=>m===basalt?'fathom-reef-rock':'fathom-reef-colonies';
    m.onBeforeCompile=sh=>{
      base(sh);
      sh.fragmentShader=sh.fragmentShader.replace('#include <emissivemap_fragment>',
        '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*'+(m===basalt?'.38':'.52')+';');
    };
  }
  function populate(g,start,end){
    if(start>=6060||end<=5100)return;
    branches??=fan();
    const random=mkRnd(start+423),range=(a,b)=>a+(b-a)*random();
    const color=list=>new T.Color(list[Math.floor(random()*list.length)]);
    const groups=new Map();
    g.userData.reefs=[];
    // Partition each terrain chunk into short sections for fog-distance culling.
    const stone=[0x284656,0x365565,0x575076,0x276067,0x493558];
    const palette=[[0xff784e,0xff4373,0xffaf56],[0xec569c,0xff685d,0xc684ff],[0xffb337,0xff623a,0xff598e]];
    for(let s=Math.max(start,5120);s<Math.min(end,6030);s+=low?5:3.5){
      const middle=Math.floor(s/100)*100+50;
      if(!groups.has(middle))groups.set(middle,{rock:[],fans:[],sponges:[],plates:[],twigs:[]});
      const {rock,fans,sponges,plates,twigs}=groups.get(middle);
      const reef=palette[Math.floor((s-5100)/95)%3];
      for(let j=0;j<3;j++){
        const d=s+range(0,2.6),o=j===0?range(8.5,9.14):j===1?range(9.2,10.55):range(10.7,13.6);
        const p=at3(d,o,0),h=floorAt(d,o,p.x,p.z);
        const yaw=track.yawOf(p.tx,p.tz),face=o+relief(d,h,o);
        const wide=range(1.15,2.25),high=range(.5,1.58);
        function grow(list,out,up,along,size,c,opts){
          list.push({x:p.x+p.rx*(face-o-out)+p.tx*along,y:h+up,z:p.z+p.rz*(face-o-out)+p.tz*along,
            sx:size,ry:yaw,c,...opts});
        }
        grow(rock,-.48,0,0,wide+.52,color(stone),{sy:high*1.39,sz:range(2.4,4.6),rx:range(-.24,.24)});
        const lip=wide*.64;
        if(random()<.48)grow(fans,lip,high*.48,0,range(1.5,3.15),color(reef),
          {ry:yaw+range(-.85,.85),rz:range(.41,1.05)});
        if(random()<.56)grow(sponges,lip,high*.44,range(-1.4,1.4),range(.81,1.85),
          color([0xffbb40,0xc985ff,0xf95676,0x65ffda]),{rz:range(.52,1.18)});
        if(random()<.32)grow(twigs,lip,high*.55,-.8,range(.6,1.35),color(reef),{rz:.67});
        if(random()<.42)for(let k=0;k<3;k++)
          grow(plates,lip+.34,high*.23-k*.33,k*.41,range(.57,1.22),color([0xff9163,0xffc081,0xed6684]),{rz:.23,sy:.52});
      }
    }
    for(const [middle,{rock,fans,sponges,plates,twigs}] of groups){
      const group=new T.Group();
      g.add(group);g.userData.reefs.push({middle,group});
      for(const [geo,mat,list] of [[life.F.rock,basalt,rock],[branches,soft,fans],
      [life.F.tubeSponge,hard,sponges],[life.F.table,hard,plates],[life.F.stag,hard,twigs]]){
        const batch=inst(geo,mat,list,group,true);
        if(batch)batch.frustumCulled=true;
      }
    }
  }
  return {relief,material,populate};
}
