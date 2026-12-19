// Device preferences stay outside shared workout configuration and account backups.
window.Power = (() => {
  'use strict';
  // key, phone impact, projector impact, label, trade-off, default
  const options = [
    ['sleep',5,0,'Let the screen sleep','Wake the remote before using its controls.',true],
    ['plain',0,5,'Plain 3D','Less scenery detail, no shadows or smoothing. Applies when a circuit opens.',true],
    ['fps',3,4,'Limit motion to 30 fps','Figures and circuits move a little less smoothly.',true],
    ['cam',4,3,'Smaller camera picture','Softer video during calls and form checks.',true],
    ['hear',3,0,'Stop listening for commands','Use the buttons for workout controls.',false],
    ['pixels',2,3,'Fewer pixels','Softer figures and 3D scenery.',true],
    ['glass',1,1,'No glass or glow','Plain panels without blur or pulsing effects.',true],
    ['tick',1,0,'Fewer background checks','The remote checks less often when idle.',true]
  ];
  const read=(key,d)=>{try{return JSON.parse(localStorage.getItem(key))??d}catch{return d}};
  const write=(key,v)=>{try{localStorage.setItem(key,JSON.stringify(v))}catch{}};
  const picks={auto:true};
  for(const [key,,,,,initial] of options)picks[key]=initial;
  function copy(dst,src){
    for(const k of Object.keys(picks))if(typeof src?.[k]==='boolean')dst[k]=src[k];
  }
  copy(picks,read('pw.saveP',{}));
  let on=!!read('pw.save',false), mode=read('pw.saveMode','manual'), battery=null, warned=false;
  let app={}, target=1, page, mark, msg, last='', disabled=false;
  const use=k=>!disabled&&on&&picks[k];
  const packet=()=>({on,picks:{...picks},supported:!!battery});
  const linked=()=>{
    const state=app.peer?.();
    return typeof state?.on==='boolean'&&state.picks&&typeof state.picks==='object'?state:null;
  };
  const rows=i=>options.filter(o=>o[i]).sort((a,b)=>b[i]-a[i]);
  const summary=(i,p)=>{
    const all=rows(i), chosen=all.filter(o=>p[o[0]]);
    const weight=list=>list.reduce((sum,o)=>sum+o[i],0);
    const ratio=weight(chosen)/weight(all);
    return {ratio,count:chosen.length+' of '+all.length+' savings',label:!ratio?'None selected':ratio<.35?'Saves a little':ratio<.7?'Saves some':'Saves a lot'};
  };
  function notice(text){
    if(app.toast)return app.toast(text);
    msg.hidden=false;msg.textContent=text;clearTimeout(notice.timer);
    notice.timer=setTimeout(()=>msg.hidden=true,4200);
  }
  function refresh(){
    if(!mark)return;
    document.body.classList.toggle('save',!!use('glass'));
    mark.hidden=!on;
    const other=linked();
    for(const b of document.querySelectorAll('.power-main button')){
      const mixed=other&&other.on!==on;
      b.setAttribute('aria-pressed',String(!mixed&&on===(b.value==='on')));
    }
    for(const n of document.querySelectorAll('.power-state'))n.textContent=other&&other.on!==on?'Devices differ':'';
    const info=document.getElementById('power-info');
    if(info){
      const s=summary(app.screen?2:1,picks);
      info.textContent=s.count+' · '+s.label;
    }
    for(const n of document.querySelectorAll('.power-record'))n.hidden=!(other?.on??on);
    if(page?.open)render();
  }
  function commit(){
    write('pw.save',on);write('pw.saveP',picks);write('pw.saveMode',mode);
    refresh();app.change?.();
  }
  function check(){
    if(!battery)return false;
    const low=battery.level<.20&&!battery.charging;
    if(!low&&mode==='override'){mode='manual';write('pw.saveMode',mode)}
    if(mode==='auto'&&(battery.charging||!picks.auto)){
      mode='manual';on=false;commit();return true;
    }
    if(low&&picks.auto&&!on&&mode!=='override'){
      mode='auto';on=true;commit();
      notice('Battery at '+Math.round(battery.level*100)+'%. Battery saver is on.');
      return true;
    }
    return false;
  }
  function warning(active){
    if(!active)warned=false;
    else if(battery?.charging)return;
    else if(!app.screen&&!warned&&battery?.level<.15){
      warned=true;notice('Battery below 15%. Plug in your phone when you can.');
    }
  }
  function apply(change){
    if(!change||disabled)return;
    if(change.picks){
      const auto=picks.auto;copy(picks,change.picks);
      if(!auto&&picks.auto&&mode==='override')mode='manual';
    }
    if(typeof change.on==='boolean'){
      on=change.on;mode=on?'manual':'override';
    }
    if(!check())commit();
  }
  function edit(change){
    if(target===2&&!app.screen){if(linked())app.send(change)}
    else apply(change);
  }
  function main(){
    const line=document.createElement('div');
    line.className='power-main';
    line.innerHTML='<div>Battery saver<small class="power-state"></small></div><div role="group" aria-label="Battery saver"><button type="button" value="off">Off</button><button type="button" value="on">On</button></div>';
    for(const b of line.querySelectorAll('button')){
      b.setAttribute('aria-pressed',String(on===(b.value==='on')));
      b.onclick=()=>{
        const change={on:b.value==='on'};
        if(linked())app.send(change);
        apply(change);
      };
    }
    return line;
  }
  function render(){
    const other=linked();
    if(!other)target=1;
    const state=target===1||app.screen?packet():other;
    const s=summary(target,state.picks);
    const find=id=>page.querySelector('#bat-'+id);
    find('big').disabled=!other;
    find('big').setAttribute('aria-pressed',String(target===2));
    find('phone').setAttribute('aria-pressed',String(target===1));
    find('hint').textContent=other?'Change each device independently.':'Link the big screen to change its settings.';
    find('score').textContent=s.count+' · '+s.label;
    find('bar').value=s.ratio;
    const list=find('list');
    if(list.dataset.target!==String(target)){
      list.dataset.target=target;
      list.replaceChildren();
      function row(k,title,detail,score){
        const label=document.createElement('label');
        const dots=score?'<span aria-label="Estimated impact '+score+' out of 5">'+'●'.repeat(score)+'○'.repeat(5-score)+'</span>':'';
        label.innerHTML='<div><b>'+title+'</b>'+dots+'<small>'+detail+'</small></div><input type="checkbox" role="switch">';
        const input=label.lastElementChild;input.name=k;
        input.onchange=()=>edit(k==='on'?{on:input.checked}:{picks:{[k]:input.checked}});
        list.append(label);
      }
      row('on','Battery saver','Use the selections below.');
      for(const o of rows(target))row(o[0],o[3],o[4],o[target]);
      row('auto','Turn on automatically','');
    }
    for(const b of list.querySelectorAll('input')){
      b.checked=b.name==='on'?state.on:state.picks[b.name];
      if(b.name==='auto'){
        b.disabled=!state.supported;
        b.parentNode.querySelector('small').textContent=state.supported?'Below 20% while unplugged.':'This browser does not report battery level.';
      }
    }
  }
  function advanced(line){
    const link=document.createElement('button');
    link.type='button';link.id='power-link';
    link.innerHTML='<div>Advanced battery settings<small id="power-info"></small></div><span>›</span>';
    line.after(link);
    page=document.createElement('dialog');page.id='pg-bat';
    page.setAttribute('aria-label','Advanced battery settings');
    page.innerHTML=`<section><header><h2>Battery saver</h2><button id="bat-back">Done</button></header>
      <div class="bat-pair"><button id="bat-phone">This phone</button><button id="bat-big">Big screen</button></div>
      <small id="bat-hint"></small><b id="bat-score"></b><progress id="bat-bar" max="1"></progress>
      <div id="bat-list"></div><div class="bat-pair"><button id="bat-all">Pick all</button><button id="bat-none">Pick none</button></div>
      <p>Impact scores are estimates. Lowering your phone’s brightness can also save power.</p></section>`;
    document.body.append(page);
    link.onclick=()=>{target=1;page.showModal();render();page.scrollTop=0};
    const bind=(id,cb)=>page.querySelector('#bat-'+id).onclick=cb;
    bind('back',()=>page.close());
    bind('phone',()=>{target=1;render()});bind('big',()=>{target=2;render()});
    for(const v of [true,false])bind(v?'all':'none',()=>edit({picks:Object.fromEntries(rows(target).map(o=>[o[0],v]))}));
  }
  function mount(config){
    app=config;disabled=!!config.disabled;
    if(disabled)return;
    const line=main();
    app.anchor?.after(line);
    if(app.peer&&!app.cardio)advanced(line);
    mark=document.createElement('div');mark.id='power-mark';mark.title='Battery saver on';
    mark.setAttribute('role','img');mark.setAttribute('aria-label',mark.title);
    msg=document.createElement('div');msg.id='power-message';msg.setAttribute('role','status');msg.hidden=true;
    document.body.append(mark,msg);refresh();
    if(navigator.getBattery)navigator.getBattery().then(b=>{
      battery=b;
      const update=()=>{if(!check()){refresh();app.publish?.()}};
      b.addEventListener('levelchange',update);b.addEventListener('chargingchange',update);update();
    }).catch(()=>{});
  }
  function sync(active){
    warning(active);
    const sig=JSON.stringify(linked());
    if(sig!==last){last=sig;refresh()}
  }
  // A deadline per drawing loop avoids drift on 60, 90 and 120 Hz displays.
  function limiter(){
    let due=0,rate=0;
    return (now,hz)=>{
      if(!hz){rate=0;return true}
      if(rate!==hz){due=now;rate=hz}
      if(now+0.5<due)return false;
      const period=1000/hz;
      due=now-due>=period?now+period:due+period;
      return true;
    };
  }
  const tracks=new Map();
  function constraints(normal,form){
    if(!use('cam'))return normal;
    return {...normal,width:{ideal:form?640:480},height:{ideal:form?480:360},frameRate:{ideal:15,max:15}};
  }
  function track(stream,normal,form=false){
    for(const t of tracks.keys())if(t.readyState==='ended')tracks.delete(t);
    for(const t of stream.getVideoTracks()){
      tracks.set(t,{normal,form,saving:!!use('cam')});
      t.addEventListener('ended',()=>tracks.delete(t),{once:true});
    }
    return stream;
  }
  function camera(normal,audio,form=false){
    const saving=!!use('cam');
    return navigator.mediaDevices.getUserMedia({audio,video:constraints(normal,form)}).then(s=>{
      track(s,normal,form);
      if(saving!==!!use('cam')){
        for(const t of s.getVideoTracks())tracks.get(t).saving=saving;
        updateCamera();
      }
      return s;
    });
  }
  function updateCamera(){
    for(const [t,c] of tracks){
      if(t.readyState==='ended')tracks.delete(t);
      else if(c.saving!==!!use('cam')&&t.applyConstraints){
        c.saving=!!use('cam');
        t.applyConstraints(constraints(c.normal,c.form)).catch(()=>{c.saving=null});
      }
    }
  }
  return {mount,main,packet,apply,sync,limiter,camera,track,updateCamera,notice,
    get on(){return on&&!disabled},get fps(){return use('fps')?30:0},get dpr(){return use('pixels')?1.5:3},
    get q3d(){return use('plain')?0:2},get awake(){return !use('sleep')},
    get cam(){return use('cam')},get glass(){return !use('glass')},get hear(){return !use('hear')},get tick(){return use('tick')?250:100}
  };
})();
