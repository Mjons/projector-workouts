// Run with Playwright from the project root. Two isolated browser profiles,
// fake battery, fake cameras and a local message bridge. No public relays.
const {chromium}=require(process.env.PLAYWRIGHT_PATH||'playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
async function check(browser){
  const errors=[],pages=[];
  async function device(screen){
    const ctx=await browser.newContext({viewport:screen?{width:923,height:411}:{width:390,height:844}});
    await ctx.routeWebSocket(/.*/,ws=>ws.close());
    await ctx.route('**/*',r=>{
      const u=new URL(r.request().url()),f=u.pathname.slice(1);
      if(u.origin!=='http://localhost'||!/^((Cardio|Workout)-(Test|Remote|Screen)\.html|(power|workout-duo|move|cardio\/[\w-]+)\.(js|css))$/.test(f))return r.fulfill({status:204});
      if(!f.endsWith('.html'))return r.fulfill({path:f});
      return r.fulfill({contentType:'text/html',body:fs.readFileSync(f,'utf8')
        .replace('const Link = (() => {','window.mqtt=window.fake;const Link = (() => {')});
    });
    const page=await ctx.newPage();pages.push(page);
    page.setDefaultTimeout(6000);
    page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
    await page.exposeFunction('postToOther',(key,text)=>{
      for(const dest of pages)if(dest!==page&&!dest.isClosed())dest.evaluate(([k,v])=>window.deliver?.(k,v),[key,text]).catch(()=>{});
    });
    await page.addInitScript(()=>{
      window.__BROKERS=['local'];
      window.fake=window.mqtt={connect(){
        let topics=[];const h={};
        window.deliver=(k,v)=>{if(topics.includes(k))h.message?.(k,v,{})};
        setTimeout(()=>h.connect?.(),20);
        return {connected:true,on(k,fn){h[k]=fn},subscribe(ts,o,cb){topics=[].concat(ts);cb?.()},publish:window.postToOther};
      }};
      window.battery=Object.assign(new EventTarget(),{level:.8,charging:false});
      navigator.getBattery=async()=>battery;
      window.locks=0;
      Object.defineProperty(navigator,'wakeLock',{value:{request:async()=>{
        locks++;
        const lock=new EventTarget();
        lock.release=async()=>{locks--;lock.dispatchEvent(new Event('release'))};
        return lock;
      }}});
    });
    return page;
  }
  const screen=await device(true),phone=await device(false);
  const open=(p,f)=>p.goto('http://localhost/'+f+'.html#room=147258');
  await open(screen,'Workout-Screen');await screen.click('#arm-go');
  await open(phone,'Workout-Remote');
  await phone.waitForFunction(()=>window.__pw?.state().linked);
  await phone.waitForTimeout(650);
  for(const p of pages)if(await p.isVisible('.tour-skip'))await p.click('.tour-skip');
  await phone.click('#lk-set');
  await phone.click('.power-main button[value=on]');
  await screen.waitForFunction(()=>Power.on);
  assert(await screen.evaluate(()=>locks>0&&Power.q3d===0&&Power.fps===30));
  assert(await phone.evaluate(()=>Power.hear&&!Power.awake&&Power.dpr===1.5));
  await phone.click('#power-link');
  await phone.click('#bat-none');
  assert(await phone.evaluate(()=>Power.awake&&Power.fps===0&&Power.dpr===3));
  await phone.click('#bat-all');
  assert(await phone.evaluate(()=>!Power.hear&&document.getElementById('hear-note').textContent.includes('Off while')));
  await phone.click('#bat-big');
  await phone.click('input[name=plain]');
  await screen.waitForFunction(()=>Power.q3d===2);
  assert(await phone.evaluate(()=>Power.q3d===0));
  await phone.click('#bat-list input[name=on]');
  await screen.waitForFunction(()=>!Power.on);
  assert(await phone.evaluate(()=>Power.on));
  await phone.click('#bat-back');
  await phone.click('.power-main button[value=off]');
  assert.deepEqual(await phone.evaluate(()=>{
    const set=(level,charging)=>{Object.assign(battery,{level,charging});battery.dispatchEvent(new Event('levelchange'));return Power.on};
    const results=[set(.20,false),set(.19,false),set(.19,true),set(.18,false)];
    Power.apply({on:false});results.push(set(.17,false));
    Power.apply({on:true});results.push(set(.17,true));return results;
  }),[false,true,false,true,false,true]);
  console.log('Per-device and automatic settings passed');
  assert.deepEqual(await phone.evaluate(async()=>{
    const captured=[];
    navigator.mediaDevices.getUserMedia=async c=>{
      const track=Object.assign(new EventTarget(),{applyConstraints:async c=>captured.push(c.width.ideal)});
      captured.push([c.video.width.ideal,c.video.height.ideal,c.video.frameRate.ideal]);
      return {getVideoTracks:()=>[track]};
    };
    await Power.camera({width:{ideal:1280}},false,true);
    await Power.camera({width:{ideal:640}},true);
    Power.apply({on:false});
    return captured;
  }),[[640,480,15],[480,360,15],1280,640]);
  await phone.evaluate(()=>Power.apply({on:true}));
  if(await screen.isVisible('.tour-skip'))await screen.click('.tour-skip');
  await screen.click('#pv-go');
  await phone.waitForFunction(()=>__pw.state().view==='pad');
  await phone.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));
  await phone.waitForTimeout(400);
  assert.equal(await phone.evaluate(()=>locks),0);
  await phone.evaluate(()=>Power.apply({on:false}));
  await phone.waitForFunction(()=>locks>0);
  await phone.evaluate(()=>{
    const audio=new AudioContext();
    navigator.mediaDevices.getUserMedia=async()=>window.testMic=audio.createMediaStreamDestination().stream;
    window.Vosk={Model:class{
      on(k,fn){if(k==='load')queueMicrotask(()=>fn({result:true}))}
      terminate(){}
      KaldiRecognizer=class{setWords(){} on(){} remove(){} acceptWaveformFloat(){}}
    }};
    document.getElementById('pd-hear').click();
  });
  await phone.waitForFunction(()=>__pw.hear().on);
  await phone.evaluate(()=>Power.apply({on:true}));
  assert.equal(await phone.evaluate(()=>locks),0);
  assert(await phone.evaluate(()=>__pw.hear().want&&!__pw.hear().on&&testMic.getTracks().every(t=>t.readyState==='ended')));
  await phone.evaluate(()=>Power.apply({on:false}));
  await phone.waitForFunction(()=>__pw.hear().on);
  await phone.evaluate(()=>Power.apply({on:true}));
  await phone.reload();
  await phone.waitForFunction(()=>window.__pw?.state().view==='pad');
  assert(await phone.evaluate(()=>Power.on&&Power.packet().picks.hear));
  assert(await screen.evaluate(()=>!Power.on&&locks>0));
  console.log('Camera constraints, screen wake and pad recovery passed');
  await open(screen,'Cardio-Test');await open(phone,'Cardio-Remote');
  await phone.waitForFunction(()=>document.querySelector('#st-t').textContent==='Big screen linked');
  await phone.click('.power-main button[value=on]');
  await screen.waitForFunction(()=>Power.on);
  assert(await screen.evaluate(()=>Power.q3d===2&&!document.querySelector('.power-record').hidden));
  await phone.click('.power-main button[value=off]');
  await screen.waitForFunction(()=>!Power.on);
  assert.deepEqual(errors,[]);
  console.log('Cardio link and recording warning passed');
}
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  try{await check(browser)}finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
