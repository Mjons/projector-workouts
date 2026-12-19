// One room, two independent timelines. Only the screen owns the clocks.
window.createWorkoutDuo = function createWorkoutDuo(app){
  'use strict';
  const {screen,build,library,storage,figure,voice,publish,view,send,toast}=app;
  const colour=['#53e3c3','#ffab71'];
  const active=s=>s.k==='work'||s.k==='hold';
  const time=ms=>{const n=Math.max(0,Math.ceil(ms/1000));return Math.floor(n/60)+':'+String(n%60).padStart(2,'0')};
  const el=(tag,cls,text)=>{
    const node=document.createElement(tag);
    if(cls)node.className=cls;
    if(text!=null)node.textContent=text;
    return node;
  };
  const button=(label,action,cls)=>{
    const b=el('button',cls,label);b.type='button';b.onclick=action;return b;
  };
  const root=el('section','dw'),picker=el('dialog','dw dw-picker');
  root.id='v-duo';root.hidden=true;document.body.append(root,picker);
  const launch=document.getElementById('duo-open');
  launch.hidden=app.disabled;
  let session=null,selected=0,remote=null,panels=[],previous='',lastSave=0,lastPub=0;
  const state=()=>screen?session:remote;
  const on=()=>!!session;
  const controls=()=>state()?.lanes||[];
  const paused=()=>controls().every(l=>l.done||l.paused);
  const choices=()=>app.menu().filter(k=>library[k]&&!library[k].gone);
  function openPicker(){
    const keys=choices(),prefs=app.config(),chosen=app.key();
    const next=app.plan()[1]||app.logs().find(l=>l.who===2)?.key;
    const cards=[chosen,keys.includes(next)?next:keys.find(k=>k!==chosen)||chosen].map((key,i)=>({
      key,person:i+1,cfg:{equip:prefs.equip,wLen:prefs.wLen,sLen:prefs.sLen},speak:false
    }));
    const body=el('div','dw-cards'),warning=el('p','dw-warning'),start=button('Start both',begin,'dw-main');
    function render(){
      body.replaceChildren();
      const builds=[];
      for(const card of cards){
        const section=el('section','dw-card'),name=app.name(card.person),title=el('h3','',name);
        section.style.setProperty('--lane',colour[card.person-1]);
        section.append(title);body.append(section);
        function select(label,values,obj,k){
          const field=el('label','',label),select=el('select');
          for(const [v,text] of values)select.add(new Option(text,v));
          select.value=String(obj[k]);
          select.onchange=()=>{obj[k]=k==='speak'?select.value==='true':select.value;render()};
          field.append(select);section.append(field);
        }
        select('Routine',keys.map(k=>[k,library[k].title]),card,'key');
        const workout=library[card.key].type==='w';
        if(workout)select('Equipment',[['bw','Bodyweight'],['db','Dumbbells']],card.cfg,'equip');
        select('Length',workout?[['short','Short'],['std','Standard'],['long','Long']]:[['45','45 min'],['52','52 min'],['60','60 min']],card.cfg,workout?'wLen':'sLen');
        select('Coach',[['true','Exercise changes'],['false','Chimes only']],card,'speak');
        const b=build(card.key,{...prefs,...card.cfg,pl:'1'});
        builds.push(b);
        section.append(el('strong','',time(b.total*1000)+' total'));
      }
      const gear=(b,i)=>b.steps.filter(active).map(s=>{
        const text=s.name.toLowerCase(),items=[];
        if(/bench/.test(text))items.push('bench');
        if(/dumbbell|\bdb\b/.test(text)||cards[i].cfg.equip==='db'&&app.weighted(s.name))items.push('dumbbells');
        return {items,from:s.t0,to:s.t0+s.d};
      });
      const other=gear(builds[1],1),shared=new Set();
      for(const a of gear(builds[0],0))for(const b of other){
        if(a.from<b.to&&b.from<a.to)for(const item of a.items)if(b.items.includes(item))shared.add(item);
      }
      warning.textContent=shared.size?'You may need the same '+[...shared].join(' and ')+' at the same time.':'Both routines begin with 10 seconds to get ready.';
    }
    function begin(){
      const payload={duo:cards,cw:cards.map(c=>library[c.key].cw).filter(Boolean)};
      picker.close();
      if(screen){app.arm();startSession(cards)}
      else if(app.linked())send('start',payload);
      else app.playHere(payload);
    }
    picker.replaceChildren(el('h2','','Each your own'),body,warning);
    const actions=el('div','dw-actions');
    actions.append(button('Cancel',()=>picker.close()),button('Swap sides',()=>{cards.reverse();render()}),start);
    picker.append(actions);render();picker.showModal();
  }
  launch.onclick=openPicker;

  // Timing tones are independent of speech. A step token expires on any
  // change of exercise, including Back into the very same exercise.
  let pending=[],speaking=null,first=0,scheduled=false;
  const audioLog=[];
  function log(type,lane,extra={}){
    audioLog.push({type,person:lane.person,at:performance.now(),...extra});
    if(audioLog.length>600)audioLog.shift();
  }
  function chime(l,count=false){
    const s=l.steps[l.i],pitch=l.person===1?520:880,f=pitch*(count?.8:active(s)?1.32:1);
    if(count){app.tone(f,.11,.22,l.side)}
    else{
      // A change rings two rising notes, as loud as the solo work beep.
      app.tone(f,.16,.3,l.side);
      setTimeout(()=>app.tone(f*1.5,.32,.3,l.side),150);
    }
    log('chime',l,{i:l.i});
  }
  function cancel(l){
    pending=pending.filter(q=>q.l!==l);
    if(speaking){
      speaking.items=speaking.items.filter(q=>q.l!==l);
      if(!speaking.items.length){
        const old=speaking;speaking=null;
        if(old.node){old.node.stop();log('cancel',l)}
        drain();
      }
    }
  }
  function enqueue(l,due){
    if(!l.speak||!app.sound())return;
    pending.push({l,due,i:l.i,name:l.steps[l.i].name});
    if(!scheduled){scheduled=true;queueMicrotask(()=>{scheduled=false;drain()})}
  }
  const valid=q=>session&&!q.l.paused&&!q.l.done&&q.l.i===q.i&&performance.now()-q.due<=4000;
  async function drain(){
    if(speaking||!session)return;
    pending=pending.filter(valid);
    if(!pending.length)return;
    if(pending.length>1&&Math.abs(pending[0].due-pending[1].due)<60){
      pending.sort((a,b)=>Math.abs(a.l.side-first)-Math.abs(b.l.side-first));first=1-first;
    }
    const q=pending.shift(),line={items:[q],node:null};
    if(pending[0]?.name===q.name&&Math.abs(pending[0].due-q.due)<60)line.items.push(pending.shift());
    speaking=line;
    try{
      const buf=await voice.buffer(q.name+'.');
      if(speaking!==line)return;
      line.items=line.items.filter(valid);
      if(!buf||!line.items.length){speaking=null;drain();return}
      const l=line.items[0].l;
      line.node=app.play(buf,line.items.length>1?0:l.side? .7:-.7,()=>{
        if(speaking!==line)return;
        log('end',l,{name:q.name});speaking=null;drain();
      });
      log('start',l,{name:q.name,delay:performance.now()-q.due});
    }catch(e){if(speaking===line){speaking=null;drain()}}
  }
  function setupLane(card,side){
    const person=card.person,cfg={...app.config(),...app.clean(card.cfg),pl:'1'};
    const {steps,total}=build(card.key,cfg);
    return {person,side,key:card.key,name:app.name(person),title:library[card.key].title,
      speak:!!card.speak,steps,total:total*1000,i:0,elapsed:0,spent:0,remaining:steps[0].d*1000,
      duration:steps[0].d*1000,paused:false,done:false,got:[],lastMove:'',switchAt:0};
  }
  function startSession(cards){
    if(!screen||session||!app.canStart()||!Array.isArray(cards)||cards.length!==2||
       !cards.every(c=>c&&typeof c.key==='string'&&choices().includes(c.key)&&[1,2].includes(c.person))||
       cards[0].person===cards[1].person)return;
    const lanes=cards.map(setupLane);
    session={id:Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,9),lanes};
    activate();
  }
  function activate(){
    app.prepare();voice.stop();selected=0;previous='';first=0;
    const now=performance.now();
    for(const l of session.lanes)l.end=now+l.remaining;
    view();sync();requestAnimationFrame(loop);
  }
  function restore(){
    if(!screen||session||!app.canStart())return false;
    const saved=storage.get('pw.duo',null);
    if(!saved||saved.lanes?.length!==2||!saved.lanes.every(l=>l.steps?.[l.i]&&Number.isFinite(l.remaining)))return false;
    session=saved;
    for(const l of session.lanes){
      l.interrupted=!l.done&&(!l.paused||!!l.interrupted);
      l.paused=!l.done;l.celebrate=0;
    }
    activate();return true;
  }
  function save(){
    if(!session)return;
    storage.set('pw.duo',session.finished?null:session);lastSave=performance.now();
  }
  function snapshot(){
    return session.lanes.map(l=>{
      const s=l.steps[l.i],doing=active(s),work=l.steps.slice(l.i+1).find(active);
      const weight=app.weight(l,s);
      const side=s.sw&&l.spent>=l.duration/2?'R':s.side||'L';
      const switching=s.sw&&l.spent>=l.duration/2&&l.spent<l.duration/2+4000;
      return {person:l.person,name:l.name,title:l.title,i:l.i,done:l.done,paused:l.paused,remaining:Math.ceil(l.remaining),
        elapsed:Math.floor(l.elapsed),total:l.total,progress:l.done&&l.complete?1:Math.min(1,(s.t0*1000+Math.min(s.d*1000,l.spent))/l.total),
        phase:l.done?(l.complete?'Done':'Ended'):l.interrupted?'Interrupted':l.paused?'Paused':switching?'Switch sides':(s.am?'Rounds':s.lab)+(s.side?' · '+(side==='L'?'Left':'Right'):''),
        move:l.done?l.title:s.name,next:l.done?'':doing?s.nx:work?.name===s.name?work.nx:work?.name||'Finish',weight:l.done?'':weight,
        rep:!!(s.rp||s.dn)&&doing,ctx:l.done?'':s.ctx,cue:s.kit?s.kit.map(k=>k.n).join(' · '):s.cue,side,
        glow:!!speaking?.node&&speaking.items.some(q=>q.l===l)};
    });
  }
  function sync(){
    save();paint();lastPub=performance.now();publish();
  }
  function credit(l){
    const s=l.steps[l.i];
    if(active(s))l.got[l.i]=Math.max(l.got[l.i]||0,Math.min(s.d,l.spent/1000));
  }
  function finish(l,natural){
    if(l.done)return;
    credit(l);cancel(l);l.done=true;l.complete=natural;l.paused=false;
    l.celebrate=natural?performance.now():0;
    const pc=Math.round(app.workDone(l)*100);
    if(natural||l.elapsed>=.6*l.total)app.history({key:l.key,at:Date.now(),type:library[l.key].type,
      who:l.person,duo:session.id,full:natural,pc,ok:natural&&pc>=64?1:0,min:Math.max(1,Math.round(l.elapsed/60000))});
    if(session.lanes.every(x=>x.done)){
      session.finished=true;session.finale=performance.now();storage.set('pw.duo',null);
    }
  }
  function jump(l,i,now,auto=false){
    credit(l);cancel(l);
    if(i>=l.steps.length){finish(l,true);return}
    l.i=Math.max(0,i);const s=l.steps[l.i];
    l.duration=l.remaining=s.d*1000;l.end=now+l.duration;l.spent=0;
    const changed=active(s)&&l.lastMove!==s.name;
    if(l.i===0)l.lastMove='';
    else if(active(s)&&!l.paused)l.lastMove=s.name;
    if(!l.paused&&(!auto||l.end>performance.now())){
      chime(l);if(changed)enqueue(l,now);
    }
  }
  function advance(now){
    let changed=false;
    for(const l of session.lanes){
      if(l.paused||l.done)continue;
      while(!l.done){
        const rem=Math.min(l.remaining,Math.max(0,l.end-now)),delta=l.remaining-rem,before=Math.ceil(l.remaining/1000);
        l.elapsed+=delta;l.spent+=delta;l.remaining=rem;
        if(rem>0){
          if(before!==Math.ceil(rem/1000)&&rem<=3000&&l.duration>=6000)chime(l,true);
          break;
        }
        jump(l,l.i+1,l.end,true);changed=true;
      }
    }
    return changed;
  }
  let lastDraw=0;
  function loop(now){
    if(!session)return;
    if(advance(now))sync();
    else{
      if(now-lastDraw>=32){paint();lastDraw=now}
      if(now-lastSave>=1000)save();
      if(now-lastPub>=1000){publish();lastPub=now}
    }
    if(session.finished&&now-session.finale>9000){close();return}
    requestAnimationFrame(loop);
  }
  function close(){
    for(const l of session.lanes)cancel(l);
    session=null;storage.set('pw.duo',null);previous='';view();publish();
  }
  function command(c){
    if(!session||c.duoId!==session.id)return;
    const now=performance.now();advance(now);
    if(session.finished){if(c.t==='end')close();return}
    for(const l of session.lanes){
      if(l.done||c.ln!=null&&c.ln!==l.person)continue;
      if(c.t==='pause'){
        if(l.paused===!!c.p)continue;
        l.paused=!!c.p;l.interrupted=false;
        if(l.paused)cancel(l);
        else{
          l.end=now+l.remaining;
          const s=l.steps[l.i];
          if(active(s)&&s.name!==l.lastMove){l.lastMove=s.name;enqueue(l,now)}
        }
      }else if(c.t==='end')finish(l,false);
      else if(c.ln===l.person&&c.from===l.i){
        if(c.t==='ext'){l.remaining+=15000;l.duration+=15000;l.end+=15000}
        if(c.t==='next')jump(l,l.i+1,now);
        if(c.t==='back'){
          let j=l.i;
          if(!active(l.steps[j])||l.spent<=4000){j--;while(j>0&&!active(l.steps[j]))j--}
          jump(l,j,now);
        }
      }
    }
    sync();
  }
  function issue(t,l,extra={}){
    const msg={duoId:state().id,...extra};
    if(l)Object.assign(msg,{ln:l.person,from:l.i});
    if(screen)command({t,...msg});else if(app.linked())send(t,msg);else toast('Reconnecting to the big screen');
  }
  function lanePanel(l){
    const panel=el('article','dw-lane');
    panel.style.setProperty('--lane',colour[l.person-1]);
    // Static template. Routine and profile strings are inserted as text only.
    panel.innerHTML=`<header><strong></strong><span></span></header>
      <div class="dw-info"><small></small><h2></h2><div></div></div>
      <div class="dw-centre"><canvas></canvas><div class="dw-dial">
        <svg viewBox="0 0 110 110"><circle cx="55" cy="55" r="50"/><circle cx="55" cy="55" r="50" pathLength="100"/></svg>
        <b></b><small></small></div></div>
      <p></p><footer></footer><div class="dw-burst" aria-hidden="true"></div>`;
    const get=q=>panel.querySelector(q);
    const pause=button('',()=>issue('pause',l,{p:!l.paused}),'dw-lane-pause');
    const skip=button('Skip',()=>issue('next',l),'dw-lane-skip');
    get('header').append(skip,pause);
    get('strong').textContent=l.name;get('header span').textContent=l.title;
    for(let i=0;i<26;i++){
      const piece=el('i');piece.style.cssText='left:'+((i*37)%100)+'%;animation-delay:'+(i%7)*.07+'s;transform:rotate('+i*37+'deg)';
      get('.dw-burst').append(piece);
    }
    return {panel,cv:get('canvas'),phase:get('.dw-info small'),name:get('h2'),weight:get('.dw-info div'),
      arc:get('circle:last-child'),clock:get('b'),elapsed:get('.dw-dial small'),note:get('p'),next:get('footer'),pause,skip};
  }
  function confirmEnd(){
    const dialog=el('dialog','dw dw-end');
    dialog.append(el('h2','','End a routine?'));
    const finishButton=(name,l)=>button(name,()=>{dialog.close();issue('end',l)});
    controls().filter(l=>!l.done).forEach(l=>dialog.append(finishButton('End '+l.name,l)));
    if(controls().every(l=>!l.done))dialog.append(finishButton('End both'));
    dialog.append(button('Cancel',()=>dialog.close(),'dw-main'));
    dialog.onclose=()=>dialog.remove();document.body.append(dialog);dialog.showModal();
  }
  function stage(){
    root.replaceChildren();
    panels=session.lanes.map(lanePanel);
    const lanes=el('div','dw-lanes');
    lanes.append(...panels.map(p=>p.panel));
    const bar=el('div','dw-bar');
    bar.append(button('Pause both',toggle,'dw-main'),button('End',confirmEnd));
    root.append(lanes,bar);
  }
  function toggle(){issue('pause',null,{p:!paused()})}
  function pad(){
    root.replaceChildren();
    const tabs=el('div','dw-actions'),pauses=el('div','dw-actions');
    for(const l of controls()){
      const b=button(l.name,()=>{selected=l.person;paint()});
      b.style.setProperty('--lane',colour[l.person-1]);tabs.append(b);
      const pause=button('',()=>{const current=controls().find(x=>x.person===l.person);issue('pause',current,{p:!current.paused})});
      pause.style.setProperty('--lane',colour[l.person-1]);pauses.append(pause);
    }
    const title=el('div','dw-pad-title');
    title.innerHTML='<small></small><h2></h2><b></b><p></p><div></div>';
    const all=button('',toggle,'dw-main'),edits=el('div','dw-actions');
    for(const [name,cmd] of [['Back','back'],['Skip','next'],['+15 sec','ext']]){
      edits.append(button(name,()=>issue(cmd,controls().find(l=>l.person===selected))));
    }
    const endButton=button('End',confirmEnd);
    root.append(tabs,title,all,pauses,edits,endButton);
    const extra=app.padExtra?.();if(extra)root.append(extra);
    panels={tabs,title,all,pauses,edits};
  }
  function paintPad(){
    const {tabs,title,all,pauses,edits}=panels;
    const lanes=controls(),l=lanes.find(x=>x.person===selected)||lanes[0];selected=l.person;
    const lag=app.lag();
    const seconds=x=>time(x.done?x.elapsed:x.remaining-(x.paused?0:lag));
    title.style.setProperty('--lane',colour[l.person-1]);
    title.style.setProperty('--progress',l.progress*100+'%');
    lanes.forEach((x,i)=>{
      const b=tabs.children[i],pause=pauses.children[i];
      b.textContent=x.name+' · '+(x.done?x.phase:seconds(x));b.setAttribute('aria-pressed',String(x===l));
      pause.textContent=(x.done?x.phase:x.paused?'Resume':'Pause')+' '+x.name;pause.disabled=x.done;
    });
    title.children[0].textContent=l.phase+' · '+l.title;title.children[1].textContent=l.move;
    title.children[2].textContent=seconds(l);title.children[3].textContent=[l.ctx,l.weight].filter(Boolean).join(' · ');
    title.children[4].textContent=l.next?'Next · '+l.next:'';
    all.textContent=paused()?'Resume both':'Pause both';
    edits.children[1].textContent=l.rep?'Done':'Skip';
    for(const b of edits.children)b.disabled=l.done;
  }
  function paint(){
    const data=state();if(!data)return;
    const key=data.id+(data.finished?'-done':'');
    if(previous!==key){
      previous=key;root.className='dw '+(screen?'dw-stage':'dw-pad');
      if(data.finished){
        root.replaceChildren();const end=el('div','dw-finish');
        const together=data.lanes.every(l=>l.complete??l.phase==='Done');
        end.append(el('h2','',together?'Together, done!':'Session ended'));
        for(const l of data.lanes)end.append(el('p','',l.name+' · '+l.title+' · '+time(l.elapsed)));
        if(screen&&together)end.append(el('canvas'));
        end.append(button('Back to routines',()=>issue('end'),'dw-main'));root.append(end);
        document.querySelector('.dw-end[open]')?.close();
      }else if(screen)stage();else pad();
    }
    if(data.finished){
      const canvas=root.querySelector('canvas');
      if(canvas)figure.draw(canvas,'__done',(performance.now()-session.finale)/1000,{couple:true,act:'dance',still:matchMedia('(prefers-reduced-motion: reduce)').matches});
      return;
    }
    if(!screen){paintPad();return}
    const write=(node,text)=>{if(node.textContent!==text)node.textContent=text};
    write(root.querySelector('.dw-bar .dw-main'),paused()?'Resume both':'Pause both');
    snapshot().forEach((x,i)=>{
      const l=session.lanes[i],s=l.steps[l.i],p=panels[i];
      p.panel.classList.toggle('speaking',x.glow);p.panel.classList.toggle('paused',l.paused);
      p.panel.classList.toggle('complete',!!l.celebrate);
      write(p.phase,x.phase+(x.ctx?' · '+x.ctx:''));write(p.name,x.move);write(p.weight,x.weight||'');
      write(p.clock,time(x.done?x.elapsed:x.remaining));write(p.elapsed,x.done?'TOTAL':Math.floor(x.progress*100)+'%');
      p.arc.style.strokeDashoffset=100-x.progress*100;
      const tip=!active(s)&&l.spent>3500&&s.easy?'Easier · '+s.easy: x.cue;
      write(p.note,l.done?(l.complete?'Routine complete':'Routine ended'):tip||'');
      write(p.next,x.next?'Next · '+x.next:'');
      p.pause.hidden=l.done;write(p.pause,(l.paused?'Resume ':'Pause ')+l.name);
      p.skip.hidden=l.done;
      const action=x.rep?'Done':'Skip';
      if(p.skip.textContent!==action||!p.skip.hasAttribute('aria-label')){
        write(p.skip,action);p.skip.setAttribute('aria-label',action+' for '+l.name);
      }
      const fig=l.done?'__done':s.fig;
      const still=l.paused||l.done?[fig,l.i,l.spent,innerWidth,innerHeight,Power.dpr,devicePixelRatio].join('/'):'';
      if(still&&p.frozen===still)return;
      p.frozen=still;
      p.cv.style.visibility=figure.has(fig)&&figure.draw(p.cv,fig,l.done?0:l.spent/1000,{side:x.side,accent:colour[l.person-1],anat:!!(s.tg||s.ch)})?'visible':'hidden';
    });
  }
  function updateRemote(st){
    remote=st?{lanes:st.duo,id:st.duoId,finished:st.duo.every(l=>l.done)}:null;
    if(remote)paint();else previous='';
  }
  function voiceCommand(c){
    if(!state())return false;
    if(c==='pause'||c==='resume')issue('pause',null,{p:c==='pause'});
    else if(!screen)issue(c==='plus'?'ext':c==='skip'?'next':'back',controls().find(l=>l.person===selected));
    return true;
  }
  function packet(){return {duo:snapshot(),duoId:session.id,p:paused()?1:0,on:1,ttl:'Each your own',nm:'Two routines',i:session.lanes[0].i}}
  if(screen){
    const checkpoint=()=>{if(session&&!session.finished){advance(performance.now());save()}};
    window.addEventListener('pagehide',checkpoint);
    document.addEventListener('visibilitychange',()=>{if(document.hidden)checkpoint()});
  }
  return {on,restore,packet,command,startSession,updateRemote,toggle,voiceCommand,audioLog};
};
