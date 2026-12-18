// Local ride highlights. Copy just the rendered canvas, before WebGL clears it.
// No recording, storage permission, network request or camera input is involved.
export function rideAlbum(){
  let start=null, shots=[], last=-Infinity, previous='', shown=null, sector='', entered=0, retry=0;
  const preview=document.createElement('canvas'), ctx=preview.getContext('2d');
  const sample=document.createElement('canvas');
  sample.width=40;sample.height=24;
  const thumb=sample.getContext('2d',{willReadFrequently:true});
  function detail(){
    // Reject frames filled with fog, empty sky or a cut through the ground.
    thumb.drawImage(preview,0,0,40,24);
    const bytes=thumb.getImageData(0,0,40,24).data;
    let edges=0;
    for(let y=3;y<21;y++)for(let x=4;x<36;x++){
      const i=(y*40+x)*4;
      let change=0;
      for(let j=i;j<i+3;j++)change+=Math.abs(bytes[j]-bytes[j-4])+Math.abs(bytes[j]-bytes[j-160]);
      if(change>86)edges++;
    }
    return edges;
  }
  const shelf=document.createElement('aside');
  shelf.setAttribute('aria-label','Ride highlights');
  shelf.hidden=true;
  shelf.style.cssText='position:fixed;z-index:45;left:50%;bottom:6%;transform:translateX(-50%);max-width:84vw;padding:14px;border-radius:18px;background:#09142bf2;color:white;box-shadow:0 10px 50px #0007;font:600 14px system-ui';
  document.body.append(shelf);
  function display(){
    const title=document.createElement('strong'), close=document.createElement('button'), photos=document.createElement('div');
    shelf.style.width=Math.min(920,Math.max(365,shots.length*204))+'px';
    title.textContent='Ride highlights · Select to save';
    close.textContent='Close';
    close.style.cssText='float:right;border:0;border-radius:10px;background:#31415b;color:white;padding:4px 12px;cursor:pointer';
    close.onclick=()=>{shelf.hidden=true;};
    photos.style.cssText='display:flex;gap:10px;margin-top:12px;overflow:auto';
    for(const shot of shots){
      const link=document.createElement('a'), img=document.createElement('img');
      link.style.cssText='flex:1 0 100px;min-width:0;max-width:350px;color:#c2edf4;text-decoration:none;font-size:13px';
      link.href=shot.url;
      link.download=shot.name.replace(/[^a-z0-9]+/gi,'-')+'.jpg';
      img.src=shot.url;
      img.alt=shot.name;
      img.style.cssText='display:block;width:100%;height:min(20vh,135px);object-fit:cover;border-radius:9px;margin-bottom:6px';
      link.append(img,shot.name);
      photos.append(link);
    }
    shelf.replaceChildren(close,title,photos);
    shelf.hidden=false;
  }
  return (S,cv)=>{
    const c=S.circ;
    if(S.mode==='duo'){shelf.hidden=true;start=null;return;}
    if(!S.ride){
      if(!S.result || S.result.until<performance.now()) shelf.hidden=true;
      else if(shown!==S.result && shots.length && start!==null){ shown=S.result; display(); }
      start=null;
      return;
    }
    if(start!==S.ride.t0){
      start=S.ride.t0; shots=[]; last=-Infinity; previous=''; sector=''; retry=0; shelf.hidden=true; shelf.replaceChildren();
    }
    if(!ctx || !c?.stats || S.ride.pAt || c.count>0 || !cv.width || !cv.height) return;
    const time=c.stats.time, place=c.sec.name, key=c.lap+'-'+place;
    const special=c.sighting&&!shots.some(shot=>shot.sighting===c.sighting && shot.lap===c.lap);
    if(key!==sector){ sector=key; entered=previous ? time : 0; }
    // Let the camera clear the entrance fog and finish framing the new scene.
    if(!special && (time<4 || time<retry || time-entered<3 || time-last<12 || (key===previous && time-last<55) || c.sec.left<8)) return;
    preview.width=Math.min(1280,cv.width);
    preview.height=Math.round(preview.width*cv.height/cv.width);
    ctx.drawImage(cv,0,0,preview.width,preview.height);
    if(!special&&thumb&&detail()<42){retry=time+3;return;}
    last=time; previous=key;
    const shot={name:(special?c.sighting:place)+' · Lap '+c.lap,url:preview.toDataURL('image/jpeg',.88),
      sighting:special?c.sighting:null,lap:c.lap};
    // Keep the start and spread the other frames over the length of a ride.
    shot.time=time;
    shots.push(shot);
    if(shots.length>5){
      let index=shots.findIndex((shot,i)=>i>0&&i<shots.length-1&&!shot.sighting);
      if(index<0)index=shots.findIndex(shot=>!shot.sighting);
      if(index<0)index=0;
      for(let i=1;index>0&&index<shots.length-1&&i<shots.length-1;i++)
        if(!shots[i].sighting&&shots[i+1].time-shots[i-1].time<shots[index+1].time-shots[index-1].time) index=i;
      shots.splice(index,1);
    }
  };
}
