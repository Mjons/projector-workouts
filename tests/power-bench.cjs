// Run from the project root with Playwright installed. Example quick smoke run:
// node tests/power-bench.cjs 5 off,on
// Defaults: 300 seconds per sample. TaskDuration is renderer main-thread time,
// not device energy. Sleeping screens, live cameras and microphones need hardware.
const {chromium}=require(process.env.PLAYWRIGHT_PATH||'playwright');
const fs=require('node:fs');
const assert=require('node:assert/strict');
const seconds=Number(process.argv[2]||300);
const keys=['sleep','plain','fps','pixels','glass','cam','hear','tick'];
const cases=(process.argv[3]||'off,on,'+keys.join(',')).split(',');
const three='https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js';
async function measure(browser,scene,setting){
  const cardio=scene==='circuit';
  const ctx=await browser.newContext({viewport:{width:923,height:411},deviceScaleFactor:2.6});
  try{
    // Do not go to a public relay or touch a real account.
    await ctx.routeWebSocket(/.*/,ws=>ws.close());
    await ctx.route('**/*',r=>{
      const u=new URL(r.request().url()),file=u.pathname.slice(1);
      if(u.href===three)return process.env.THREE_FILE?r.fulfill({path:process.env.THREE_FILE,contentType:'text/javascript',headers:{'Access-Control-Allow-Origin':'*'}}):r.continue();
      if(u.origin!=='http://localhost'||!/^((Cardio-Test|Workout-Screen)\.html|(power|workout-duo|move)\.(js|css)|cardio\/[\w./-]+)$/.test(file)||!fs.existsSync(file))return r.fulfill({status:204});
      if(!file.endsWith('.html'))return r.fulfill({path:file});
      const body=fs.readFileSync(file,'utf8')
        .replace('const Link = (() => {','window.__BROKERS=[];const Link = (() => {')
        .replace("const cv = E['st-cv']; let name","window.framesDrawn++;const cv = E['st-cv']; let name")
        .replace('try{ draw(now); }','try{ draw(now); window.framesDrawn++; }')
        .replace('built[f] = c;', 'built[f] = c;window.courseReady=true;');
      return r.fulfill({contentType:'text/html',body});
    });
    const page=await ctx.newPage(),errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.addInitScript(({setting,keys})=>{
      window.framesDrawn=0;window.__BROKERS=[];
      localStorage.setItem('pw.save',JSON.stringify(setting!=='off'));
      const picks={auto:false};
      if(!['off','on'].includes(setting))for(const key of keys)picks[key]=key===setting;
      localStorage.setItem('pw.saveP',JSON.stringify(picks));
    },{setting,keys});
    await page.goto('http://localhost/'+(cardio?'Cardio-Test.html?mode=painted&demo=1':'Workout-Screen.html'));
    if(cardio){
      await page.waitForFunction(()=>window.courseReady,null,{timeout:45000});
      await page.evaluate(()=>{if(!CARDIO.state.ride)CARDIO.startRide()});
    }else{
      await page.locator('#arm-go').click();
      if(await page.locator('.tour-skip').isVisible())await page.locator('.tour-skip').first().click();
      await page.locator('#pv-go').click();
    }
    await page.waitForFunction(()=>window.framesDrawn>=3);
    const cdp=await ctx.newCDPSession(page);
    await cdp.send('Performance.enable');
    const get=async()=>Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(m=>[m.name,m.value]));
    const start=await get(),before=await page.evaluate(()=>window.framesDrawn);
    await page.waitForTimeout(seconds*1000);
    const after=await page.evaluate(()=>window.framesDrawn),end=await get();
    const duration=end.Timestamp-start.Timestamp,task=end.TaskDuration-start.TaskDuration;
    assert.deepEqual(errors,[]);assert(after>before);
    console.log(JSON.stringify({scene,setting,seconds:+duration.toFixed(2),frames:after-before,fps:+((after-before)/duration).toFixed(2),mainThreadSeconds:+task.toFixed(3),
      quality:cardio?await page.evaluate(()=>CARDIO.world.quality):undefined}));
    if(!cardio){
      await page.keyboard.press('Space');
      await page.waitForTimeout(180);
      const count=await page.evaluate(()=>window.framesDrawn);
      await page.waitForTimeout(400);
      assert.equal(await page.evaluate(()=>window.framesDrawn),count,'Paused figure kept drawing');
    }
    return task/duration;
  }finally{await ctx.close()}
}
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--enable-unsafe-swiftshader']});
  try{
    for(const scene of ['workout','circuit']){
      const results={};
      for(const key of cases){
        assert(['on','off',...keys].includes(key));
        results[key]=await measure(browser,scene,key);
      }
      if(results.off&&results.on)console.log(scene,'main-thread reduction %',Math.round(100*(1-results.on/results.off)));
    }
  }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
