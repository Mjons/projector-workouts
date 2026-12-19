/* Connect guide: step-by-step help for connecting the machines.
   The guide shows on the big screen (Cardio-Test.html), where the Bluetooth tap has to happen, and the cardio remote
   (Cardio-Remote.html) mirrors it, so the person holding the remote can read along and step through it.
   Each device is one entry in DEVICES: its steps, pictures, live check and "having trouble" answers. A fitness watch slots
   in as another entry once its heart rate is read (see Claude outputs/watch-and-basic-machine-plan.md).
   Screen: ConnectGuide.screen(api). Remote: ConnectGuide.remote(api). */
(() => {
'use strict';
const SEEN = 'cardio.guide';   // set once the guide has been finished or closed: the first-time card stops showing
const LS = {get(k){ try{ return localStorage.getItem(k); }catch(e){ return null; } }, set(k, v){ try{ localStorage.setItem(k, v); }catch(e){} }};
const esc = s => String(s).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'})[c]);

/* ---- pictures: plain drawings, so they read on a projector from across the room ---- */
const C = {ink: '#0b1220', body: '#1a2130', edge: '#3a4660', lcd: '#a9bda3', lcdInk: '#1d2b1d', amber: '#ffc44d', ok: '#74e0a4', bad: '#ff5a4a', muted: '#9ba8c0', text: '#f4f0e6'};
function pm5(mode){   // the rower's monitor. mode: wake (press any button) or menu (MENU, then Connect)
  const keys = [0, 1, 2, 3, 4].map(i => `<rect x="164" y="${38 + i * 16}" width="22" height="11" rx="3" fill="${mode === 'menu' && i === 2 ? C.amber + '" class="cg-hl' : '#2b3854'}"/>`).join('');
  const items = ['Just Row', 'Select Workout', 'Connect', 'More Options', 'Memory'];
  const lcd = mode === 'menu'
    ? items.map((t, i) => i === 2
        ? `<rect x="40" y="${36 + i * 16}" width="112" height="15" rx="2" fill="${C.lcdInk}"/><text x="46" y="${47 + i * 16}" font-size="11" font-weight="700" fill="${C.lcd}">${t}</text>`
        : `<text x="46" y="${47 + i * 16}" font-size="11" fill="${C.lcdInk}">${t}</text>`).join('')
    : `<text x="96" y="70" font-size="24" font-weight="800" text-anchor="middle" fill="${C.lcdInk}">0:00</text><text x="96" y="92" font-size="10" text-anchor="middle" fill="${C.lcdInk}">press any button</text>`;
  const btn = (x, label, hl) => `<rect x="${x}" y="128" width="40" height="22" rx="6" fill="${hl ? C.amber : '#2b3854'}"${hl ? ' class="cg-hl"' : ''}/><text x="${x + 20}" y="143" font-size="9" font-weight="800" text-anchor="middle" fill="${hl ? C.ink : C.text}">${label}</text>`;
  const wake = mode === 'wake' ? `<g class="cg-pulse" stroke="${C.amber}" stroke-width="3" fill="none"><circle cx="56" cy="139" r="19"/></g>` : '';
  return `<svg viewBox="0 0 220 170" aria-hidden="true">
    <rect x="20" y="6" width="180" height="158" rx="18" fill="${C.body}" stroke="${C.edge}" stroke-width="3"/>
    <text x="110" y="24" font-size="9" font-weight="700" letter-spacing="2" text-anchor="middle" fill="${C.muted}">PM5</text>
    <rect x="34" y="32" width="124" height="86" rx="5" fill="${C.lcd}"/>${lcd}${keys}
    ${btn(36, 'MENU', mode === 'menu')}${btn(82, 'UNITS')}${btn(128, 'DISPLAY')}${wake}
  </svg>`;
}
function crank(wake){   // the bike sensor: a pod on the pedal arm
  return `<svg viewBox="0 0 220 170" aria-hidden="true">
    <circle cx="80" cy="80" r="46" fill="none" stroke="${C.edge}" stroke-width="9" stroke-dasharray="5 4"/>
    <circle cx="80" cy="80" r="30" fill="${C.body}" stroke="${C.edge}" stroke-width="3"/>
    <line x1="80" y1="80" x2="168" y2="132" stroke="#5a6886" stroke-width="13" stroke-linecap="round"/>
    <rect x="160" y="124" width="44" height="16" rx="4" fill="#2b3854" stroke="${C.edge}" stroke-width="2" transform="rotate(30 182 132)"/>
    <circle cx="80" cy="80" r="7" fill="#5a6886"/>
    <g transform="rotate(30 128 104)"><rect x="112" y="94" width="32" height="20" rx="8" fill="${C.amber}" class="${wake ? '' : 'cg-hl'}"/>
      <circle cx="137" cy="104" r="3.2" fill="${wake ? C.ok : '#6b5418'}" class="${wake ? 'cg-blink' : ''}"/></g>
    ${wake ? `<path d="M 30 44 A 62 62 0 0 1 112 22" fill="none" stroke="${C.amber}" stroke-width="5" stroke-linecap="round" class="cg-pulse"/><path d="M 104 12 L 116 22 L 102 30" fill="none" stroke="${C.amber}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" class="cg-pulse"/>`
      : `<text x="128" y="72" font-size="12" font-weight="700" fill="${C.amber}">sensor</text><path d="M 132 76 L 130 92" stroke="${C.amber}" stroke-width="2.5"/>`}
  </svg>`;
}
function watch(mode){   // a watch on its strap. mode: share (the heart rate sharing switch, turned on) or beat (sharing: the heart and waves going out)
  const face = mode === 'share'
    ? `<text x="110" y="66" font-size="10" font-weight="700" text-anchor="middle" fill="${C.muted}">Share heart rate</text>
       <rect x="84" y="76" width="52" height="28" rx="14" fill="${C.ok}" class="cg-hl"/><circle cx="122" cy="90" r="10" fill="${C.text}"/>
       <text x="110" y="124" font-size="9" text-anchor="middle" fill="${C.muted}">Connected Fitness</text>`
    : `<text x="110" y="84" font-size="34" text-anchor="middle" fill="#ff5a7a" class="cg-pulse">♥</text>
       <text x="110" y="116" font-size="20" font-weight="800" text-anchor="middle" fill="${C.text}">72</text>`;
  const waves = mode === 'beat' ? `<g fill="none" stroke="${C.amber}" stroke-width="4" stroke-linecap="round" class="cg-pulse"><path d="M 176 62 A 34 34 0 0 1 176 112"/><path d="M 192 48 A 54 54 0 0 1 192 126"/></g>` : '';
  return `<svg viewBox="0 0 220 170" aria-hidden="true">
    <rect x="86" y="0" width="48" height="34" rx="8" fill="#2b3854"/><rect x="86" y="136" width="48" height="34" rx="8" fill="#2b3854"/>
    <circle cx="110" cy="85" r="58" fill="${C.body}" stroke="${C.edge}" stroke-width="5"/><circle cx="110" cy="85" r="49" fill="${C.ink}"/>
    <rect x="166" y="76" width="8" height="18" rx="3" fill="${C.edge}"/>${face}${waves}
  </svg>`;
}
function one(dev){   // a machine talks to one phone at a time
  const box = dev === 'hr'
    ? `<circle cx="40" cy="85" r="26" fill="${C.body}" stroke="${C.edge}" stroke-width="3"/><text x="40" y="94" font-size="22" text-anchor="middle" fill="#ff5a7a">♥</text><text x="40" y="128" font-size="10" font-weight="700" text-anchor="middle" fill="${C.muted}">watch</text>`
    : dev === 'row'
    ? `<rect x="10" y="56" width="58" height="58" rx="10" fill="${C.body}" stroke="${C.edge}" stroke-width="3"/><rect x="19" y="64" width="40" height="28" rx="3" fill="${C.lcd}"/><text x="39" y="106" font-size="9" font-weight="700" text-anchor="middle" fill="${C.muted}">PM5</text>`
    : `<g transform="rotate(30 40 85)"><rect x="18" y="73" width="44" height="24" rx="10" fill="${C.amber}"/></g><text x="40" y="124" font-size="10" font-weight="700" text-anchor="middle" fill="${C.muted}">sensor</text>`;
  const phone = (x, y, label, good) => `<rect x="${x}" y="${y}" width="40" height="66" rx="8" fill="${C.body}" stroke="${good ? C.ok : C.edge}" stroke-width="3"/><text x="${x + 20}" y="${y + 38}" font-size="8.5" font-weight="700" text-anchor="middle" fill="${good ? C.ok : C.muted}">${label}</text>`;
  return `<svg viewBox="0 0 220 170" aria-hidden="true">${box}
    <path d="M 72 78 L 148 40" stroke="${C.ok}" stroke-width="4" stroke-dasharray="7 5"/>${phone(152, 8, 'THIS', true)}
    <path d="M 72 96 L 148 126" stroke="${C.bad}" stroke-width="4" stroke-dasharray="7 5"/>${phone(152, 96, 'OTHER APP', false)}
    <g stroke="${C.bad}" stroke-width="6" stroke-linecap="round"><line x1="100" y1="98" x2="122" y2="120"/><line x1="122" y1="98" x2="100" y2="120"/></g>
  </svg>`;
}
function chooser(dev){   // the phone's Bluetooth list, with the right one picked
  const mine = dev === 'row' ? 'PM5 430…' : dev === 'hr' ? 'Pixel Watch…' : 'CADENCE…', others = dev === 'row' ? ['Living room TV', 'Earbuds'] : ['Earbuds', 'Kitchen speaker'];
  const row = (y, t, hl) => `<rect x="62" y="${y}" width="96" height="20" rx="4" fill="${hl ? C.amber : '#202a3e'}"${hl ? ' class="cg-hl"' : ''}/><text x="68" y="${y + 14}" font-size="10" font-weight="${hl ? 800 : 500}" fill="${hl ? C.ink : C.muted}">${t}</text>`;
  return `<svg viewBox="0 0 220 170" aria-hidden="true">
    <rect x="52" y="4" width="116" height="162" rx="14" fill="${C.body}" stroke="${C.edge}" stroke-width="3"/>
    <text x="62" y="28" font-size="10" font-weight="700" fill="${C.text}">Pair with this page?</text>
    ${row(38, mine, true)}${row(62, others[0])}${row(86, others[1])}
    <rect x="112" y="132" width="46" height="22" rx="11" fill="${C.amber}" class="cg-hl"/><text x="135" y="147" font-size="10" font-weight="800" text-anchor="middle" fill="${C.ink}">Pair</text>
    <text x="80" y="147" font-size="10" text-anchor="middle" fill="${C.muted}">Cancel</text>
  </svg>`;
}

/* ---- the guides ---- */
const DEVICES = {
  row: {name: 'Rower', long: 'Rowing machine (Concept2 PM5)', icon: '🚣', btn: 'Connect rower', unit: 'strokes a minute',
    steps: [
      {t: 'Wake the monitor', b: 'Press any button on the PM5, or take a stroke. Its screen lights up.', art: () => pm5('wake')},
      {t: 'Free it up', b: 'The PM5 talks to one thing at a time. Close ErgData and any other rowing app, on every phone nearby. If this phone has the PM5 in its Bluetooth settings, tap Forget there.', art: () => one('row')},
      {t: 'Open Connect', b: 'On the PM5, press MENU, then the button beside CONNECT. It now waits for a phone. (Older monitors: More Options, then Turn Wireless On.)', art: () => pm5('menu')},
      {go: true, t: 'Pick it on this phone', b: 'Tap the yellow button. A list opens: tap the one that starts with PM5, then Pair.', art: () => chooser('row')},
      {live: true, t: 'Take a few strokes', b: 'Row easy. When the number moves, you are connected.'}
    ],
    next: auto => auto ? 'Next time it connects by itself as soon as the PM5 wakes up.' : 'Next time: wake the PM5, open Connect on it, then tap Connect rower here.',
    trouble: [
      ['The PM5 isn’t in the list', 'Something else still has it: ErgData, another rowing app, or this page open in another tab. Close them, put the PM5 back on its Connect screen and try again. Still missing? Hold MENU for 5 seconds: the PM5 restarts and lets go of everything.'],
      ['It says “connecting” and never finishes', 'Hold MENU on the PM5 for 5 seconds to restart it. When its menu is back, open Connect and try again.'],
      ['The PM5 shows an error number', 'Two things tried to connect at once. Close ErgData and other rowing apps, hold MENU for 5 seconds, then connect from this page only.'],
      ['It connected, then dropped', 'The PM5 sleeps after a few minutes still. Take a stroke to wake it: this page reconnects by itself.']
    ]},
  bike: {name: 'Bike sensor', long: 'Exercise bike with a cadence sensor', icon: '🚴', btn: 'Connect bike sensor', unit: 'pedal turns a minute',
    steps: [
      {t: 'Find the sensor', b: 'A small pod on one pedal arm, held on with a band or a sticky pad. Some sit on a shoe instead.', art: () => crank(false)},
      {t: 'Wake it up', b: 'Turn the pedals a few times. A small light may blink. It goes back to sleep after a few minutes still.', art: () => crank(true)},
      {t: 'Free it up', b: 'A sensor talks to one app at a time. Close Zwift, Peloton, Wahoo or any other cycling app, and switch off a bike computer or watch that uses it. If this phone has it in its Bluetooth settings, tap Forget there.', art: () => one('bike')},
      {go: true, t: 'Pick it on this phone', b: 'Keep pedalling and tap the yellow button. A list opens: pick your sensor (often called CADENCE, or the maker’s name), then Pair.', art: () => chooser('bike')},
      {live: true, t: 'Pedal', b: 'When the number moves with your legs, you are connected.'}
    ],
    next: auto => auto ? 'Next time it connects by itself as soon as you pedal.' : 'Next time: pedal to wake it, then tap Connect bike sensor here.',
    trouble: [
      ['The sensor isn’t in the list', 'It only shows while awake: pedal while the list is open. Close other cycling apps and switch off bike computers. No light at all when you pedal? Its battery (usually a coin cell) may be flat.'],
      ['Connected, but the number stays at 0', 'Some sensors measure wheel speed instead of pedalling. It must sit on a pedal arm and be set to cadence: see its little manual (on many you take the battery out and put it back to switch).'],
      ['It connected, then dropped', 'Sensors sleep when the pedals stop. Pedal again: this page reconnects by itself.']
    ]},
  /* a watch or chest strap sharing its heart rate (the standard heart rate service). Pixel Watch steps from Google's support page
     (Connected Fitness, Pixel Watch 2 and newer); Garmin's from its manuals (Broadcast Heart Rate). Its heart line: cardio/heart-rate.js */
  hr: {name: 'Watch', long: 'Watch or heart rate strap', icon: '⌚', btn: 'Connect watch', unit: 'beats a minute',
    steps: [
      {t: 'Turn on heart rate sharing', b: 'Pixel Watch 2 or newer: swipe down from the clock face and tap Connected Fitness (or Settings, Connectivity, Share heart rate). Garmin: hold the top button, then Broadcast Heart Rate. A chest strap: wet the pads and put it on: it starts by itself.', art: () => watch('share')},
      {t: 'Keep it on and awake', b: 'Wear it snug on your wrist: it only shares while it can feel your pulse. Pixel Watch: in Connected Fitness, tap Allow more devices if you see it, then tap Connect on the watch: it waits for this phone. Garmin: leave the broadcast screen open.', art: () => watch('beat')},
      {t: 'Free it up', b: 'A watch may share with one thing at a time. Disconnect it from Zwift, Peloton, a gym machine or a bike computer it is linked to.', art: () => one('hr')},
      {go: true, t: 'Pick it on this phone', b: 'Tap the yellow button. A list opens: pick your watch (Pixel Watch, Forerunner, or the strap’s name; if a watch is there twice, pick the newest), then Pair. If the watch asks to allow it, say yes.', art: () => chooser('hr')},
      {live: true, t: 'Check the beat', b: 'Your heart rate shows here, and on your card during the ride. Give it a few seconds.'}
    ],
    next: auto => auto ? 'Next time, turn on sharing on the watch: it connects by itself.' : 'Next time: turn on sharing on the watch, then tap Connect watch here.',
    trouble: [
      ['The watch isn’t in the list', 'Sharing has to be on and the watch on your wrist; a Pixel Watch also needs Connect tapped in Connected Fitness. Close the list and tap Connect watch again: the second time it shows every nearby device. Pixel Watch 2 needs its 2025 update: look for Connected Fitness when you swipe down. An Apple Watch needs a sharing app (such as HeartCast). Samsung Galaxy Watches can’t share their heart rate: a chest strap works instead.'],
      ['Connected, but no number', 'Move the watch a finger’s width above the wrist bone and tighten it, or wet a chest strap’s pads. It only sends while it reads a pulse.'],
      ['It connected, then dropped', 'Some watches stop sharing when their screen times out. Turn sharing on again: this page reconnects by itself.'],
      ['The number jumps around', 'Wrist readings wobble with hard arm work, like rowing. A chest strap is steadier. The rides never ask you to reach a heart rate.']
    ]}
};
const IDS = Object.keys(DEVICES);
const ORDER = ['bike', 'row', 'hr'];   // the picker shows the bike first, as the bar does

/* ---- styles, added once to whichever page uses the guide ---- */
function css(text){ const s = document.createElement('style'); s.textContent = text; document.head.appendChild(s); }
const ANIM = `.cg-hl{animation:cgHl 1.1s ease-in-out infinite alternate}@keyframes cgHl{from{opacity:1}to{opacity:.45}}
.cg-pulse{animation:cgPulse 1.4s ease-in-out infinite}@keyframes cgPulse{0%,100%{opacity:.25}50%{opacity:1}}
.cg-blink{animation:cgBlink .9s steps(2,start) infinite}@keyframes cgBlink{to{visibility:hidden}}
@media (prefers-reduced-motion:reduce){.cg-hl,.cg-pulse,.cg-blink{animation:none}}`;

/* =====================================================================================================
   Big screen
   api: {bt(), auto, connect: {bike(), row()}, status(dev) -> {on, st, rate, speedOnly}, remembered(), riding(), demo(), log(s), pub()}
   ===================================================================================================== */
function screen(api){
  css(ANIM + `
#cg{position:fixed;inset:0;z-index:20;display:grid;place-items:center;padding:2vh 2vw;background:#05080fcc;backdrop-filter:blur(3px)}
#cg[hidden],#cg-hint[hidden]{display:none}
#cg .cg-box{width:min(96vw,1180px);max-height:96vh;max-height:96dvh;overflow:hidden;display:flex;flex-direction:column;gap:2vh;padding:clamp(12px,2.6vh,30px) clamp(14px,2.4vw,40px);border-radius:clamp(14px,3vh,28px);background:var(--ink);border:1px solid var(--line);box-shadow:0 20px 80px #000c}
#cg header,#cg footer{flex:none}
#cg .cg-scroll{flex:1 1 auto;min-height:0;overflow-y:auto;overscroll-behavior:contain}
#cg header{display:flex;align-items:center;justify-content:space-between;gap:12px;font:700 clamp(.75rem,min(2.8vh,3.4vw),1.3rem) var(--display);letter-spacing:.14em;text-transform:uppercase;color:var(--muted)}
#cg header b{color:var(--amber);font-weight:800}
#cg .cg-main{display:grid;grid-template-columns:minmax(0,.9fr) minmax(0,1.1fr);gap:clamp(12px,3vw,48px);align-items:center}
#cg .cg-main.one{grid-template-columns:1fr}
#cg .cg-art svg{display:block;width:100%;max-height:52vh;font-family:var(--display)}
#cg h2{margin:0 0 1.4vh;font:800 clamp(1.25rem,min(6.2vh,7vw),3.2rem)/1.02 var(--display);letter-spacing:.03em;text-transform:uppercase;color:var(--text)}
#cg p{margin:0 0 1.4vh;font:500 clamp(.95rem,min(3.9vh,4.4vw),1.75rem)/1.32 var(--body);color:var(--text)}
#cg p.cg-sm{font-size:clamp(.8rem,min(3vh,3.6vw),1.3rem);color:var(--muted)}
#cg p.cg-msg{padding:.5em .8em;border-radius:.6em;background:#3a2c10;border:1px solid var(--amber);color:#ffe2a0;font-size:clamp(.8rem,min(3.1vh,3.8vw),1.35rem)}
#cg button{min-height:clamp(44px,min(9vh,13vw),76px);padding:0 1.1em;border-radius:clamp(10px,2vh,18px);background:var(--raise);border:1px solid var(--line);color:var(--text);font:800 clamp(.85rem,min(3.4vh,4.2vw),1.6rem) var(--display);letter-spacing:.08em;text-transform:uppercase;line-height:1.1;cursor:pointer}
#cg button.pri{background:var(--amber);color:var(--ink);border-color:transparent}
#cg button:disabled{opacity:.45}
#cg #cg-go{width:100%;min-height:clamp(52px,min(12vh,16vw),96px);font-size:clamp(1rem,min(4.6vh,5.6vw),2.1rem);margin:.6vh 0 1.2vh}
#cg footer{display:flex;gap:clamp(8px,1.2vw,16px);align-items:center;flex-wrap:wrap}
#cg footer .sp{flex:1 1 auto}
#cg .cg-dots{display:flex;gap:.6vw}
#cg .cg-dots i{width:clamp(9px,2vh,16px);height:clamp(9px,2vh,16px);border-radius:50%;background:var(--line)}
#cg .cg-dots i.on{background:var(--amber)} #cg .cg-dots i.done{background:#6b5418}
#cg .cg-devs{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:clamp(10px,2vw,28px)}
#cg .cg-dev{display:grid;justify-items:center;gap:.6vh;min-height:clamp(110px,min(36vh,40vw),320px);padding:2vh 1vw;text-transform:none;letter-spacing:.02em}
#cg .cg-dev .ic{font-size:clamp(2rem,min(12vh,14vw),6rem);line-height:1}
#cg .cg-dev .nm{font:800 clamp(1rem,min(4.6vh,5.6vw),2.1rem) var(--display);text-transform:uppercase;letter-spacing:.06em}
#cg .cg-dev .sm{font:600 clamp(.75rem,min(2.8vh,3.6vw),1.25rem) var(--body);color:var(--muted);text-transform:none;letter-spacing:0}
#cg .cg-dev[data-on="1"]{border-color:var(--ok)} #cg .cg-dev[data-on="1"] .sm{color:var(--ok)}
#cg .cg-live{display:flex;align-items:baseline;gap:.4em;margin:1vh 0 2vh;font:800 clamp(3rem,min(20vh,24vw),10rem)/1 var(--display);color:var(--muted);flex-wrap:wrap;font-variant-numeric:tabular-nums}
#cg .cg-live small{font:700 clamp(.85rem,min(3.6vh,4.2vw),1.6rem) var(--display);letter-spacing:.1em;text-transform:uppercase}
#cg .cg-live.ok{color:var(--ok)}
#cg .cg-tr{display:grid;gap:1.4vh}
#cg .cg-tr details{border:1px solid var(--line);border-radius:14px;padding:1.2vh 1.2vw;background:var(--raise)}
#cg .cg-tr summary{cursor:pointer;font:800 clamp(.95rem,min(3.8vh,4.6vw),1.7rem) var(--display);letter-spacing:.04em;text-transform:uppercase}
#cg .cg-tr details p{margin:1vh 0 0}
@media (max-aspect-ratio:1/1),(max-width:620px){
  #cg .cg-main{grid-template-columns:1fr;gap:1.6vh}
  #cg .cg-art svg{max-height:24vh;margin:0 auto}
  #cg .cg-devs{grid-template-columns:1fr 1fr}
  #cg footer{gap:8px}
  #cg footer .sp{display:none}
  #cg footer button{flex:1 1 40%;padding:0 .6em}
  #cg .cg-dots{flex-basis:100%;justify-content:center;order:0}
  #cg footer [data-a="back"],#cg footer [data-a="steps"]{order:1} #cg footer [data-a="next"],#cg footer [data-a="pick"]{order:2} #cg footer [data-a="trouble"]{order:3} #cg footer [data-a="close"]{order:4}
}
#cg-hint{position:fixed;z-index:6;left:50%;top:50%;transform:translate(-50%,-50%);width:min(92vw,640px);display:grid;gap:1.6vh;padding:clamp(14px,3vh,28px);border-radius:clamp(14px,3vh,26px);background:color-mix(in srgb,var(--ink) 94%,transparent);border:1px solid var(--amber);box-shadow:0 14px 60px #000b;text-align:center}
#cg-hint b{font:800 clamp(1.1rem,5vh,2.4rem)/1.05 var(--display);letter-spacing:.04em;text-transform:uppercase;color:var(--amber)}
#cg-hint span{font:500 clamp(.85rem,3.3vh,1.4rem)/1.3 var(--body)}
#cg-hint div{display:flex;gap:10px;justify-content:center;flex-wrap:wrap}
#cg-hint button{min-height:clamp(40px,8vh,64px);padding:0 1.2em;border-radius:14px;background:var(--raise);border:1px solid var(--line);color:var(--text);font:800 clamp(.85rem,3.2vh,1.4rem) var(--display);letter-spacing:.08em;text-transform:uppercase;cursor:pointer}
#cg-hint button.pri{background:var(--amber);color:var(--ink);border-color:transparent}
`);
  const root = document.createElement('div'); root.id = 'cg'; root.hidden = true; root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true'); root.setAttribute('aria-labelledby', 'cg-h');
  const hint = document.createElement('div'); hint.id = 'cg-hint'; hint.hidden = true; hint.setAttribute('role', 'dialog'); hint.setAttribute('aria-label', 'Connect help');
  document.body.append(root, hint);
  { const bar = document.querySelector('.bar'), after = document.getElementById('b-hr') || document.getElementById('b-row');   // the bar's own way in
    const b = document.createElement('button'); b.id = 'b-help'; b.textContent = 'Connect help';
    b.addEventListener('click', () => G.open()); if(bar && after) after.after(b); else if(bar) bar.appendChild(b); }

  const st = {open: false, dev: '', i: 0, view: 'steps', msg: '', done: false, goodSince: 0, ver: 0};
  let hintWhy = '', hintUntil = 0, hintGone = false;
  const D = () => DEVICES[st.dev];
  const stepOf = () => D() ? D().steps[st.i] : null;
  const liveAt = d => DEVICES[d].steps.findIndex(s => s.live), goAt = d => DEVICES[d].steps.findIndex(s => s.go);
  const changed = () => { st.ver++; render(); try{ api.pub(); }catch(e){} };

  function render(){
    root.hidden = !st.open; if(!st.open) return;
    const d = D(), s = stepOf(), noBt = !api.bt();
    let head = 'Connect help', main = '', foot = '';
    if(noBt){
      main = `<div class="cg-main one"><div><h2 id="cg-h">This phone can’t connect machines</h2>
        <p>Connecting needs Bluetooth in the web browser: Chrome on an Android phone, or Chrome or Edge on a computer. iPhones and iPads can’t do it.</p>
        <p class="cg-sm">Open this page on an Android phone for the big screen, and the machines connect there. The remote in your hand can be any phone.</p></div></div>`;
      foot = `<span class="sp"></span><button class="pri" data-a="close">OK</button>`;
    } else if(!d){
      head = 'Connect help · <b>which machine?</b>';
      main = `<div><h2 id="cg-h">Which machine are you connecting?</h2><div class="cg-devs">` + ORDER.map(id => { const x = DEVICES[id], on = api.status(id).on;
        return `<button class="cg-dev" data-a="pick" data-d="${id}" data-on="${on ? 1 : 0}"><span class="ic">${x.icon}</span><span class="nm">${esc(x.name)}</span><span class="sm">${on ? 'Connected ✓' : esc(x.long)}</span></button>`; }).join('') + `</div></div>`;
      foot = `<span class="sp"></span><button data-a="close">Close</button>`;
    } else if(st.view === 'trouble'){
      head = `Connect help · <b>${esc(d.name)}</b> · having trouble`;
      main = `<div><h2 id="cg-h">What’s happening?</h2><div class="cg-tr">` + d.trouble.map(([q, a], k) => `<details name="cg-tr"${k === 0 ? ' open' : ''}><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('') +
        `</div><p class="cg-sm" style="margin-top:1.6vh">Still stuck? Tap Log on the bar, then Copy, and send it to whoever set this up.</p></div>`;
      foot = `<button data-a="steps">‹ Back to the steps</button><span class="sp"></span><button data-a="close">Close</button>`;
    } else if(st.done){
      const other = ORDER.find(id => id !== st.dev && !api.status(id).on);
      head = `Connect help · <b>${esc(d.name)}</b>`;
      main = `<div class="cg-main one"><div><h2 id="cg-h">${esc(d.name)} connected ✓</h2><div class="cg-live ok"><span id="cg-rate">${api.status(st.dev).rate}</span><small>${esc(d.unit)}</small></div>
        <p>${esc(d.next(api.auto))}</p></div></div>`;
      foot = (other ? `<button data-a="pick" data-d="${other}">Connect the ${esc(DEVICES[other].name.toLowerCase())} too</button>` : '') + `<span class="sp"></span><button class="pri" data-a="close">Done</button>`;
    } else {
      const n = d.steps.length;
      head = `Connect help · <b>${esc(d.name)}</b> · step ${st.i + 1} of ${n}`;
      let extra = '';
      if(s.go){ const x = api.status(st.dev);
        extra = `<button id="cg-go" class="pri">${x.on ? esc(d.name) + ' connected ✓' : x.st ? esc(d.name) + ': ' + esc(x.st) + '…' : esc(d.btn)}</button>` + (st.msg ? `<p class="cg-msg" id="cg-msg">${esc(st.msg)}</p>` : ''); }
      if(s.live){ const x = api.status(st.dev);
        extra = `<div class="cg-live" id="cg-livebox"><span id="cg-rate">${x.on ? x.rate : '–'}</span><small>${esc(d.unit)}</small></div><p class="cg-sm" id="cg-livenote">${x.on ? '' : 'Not connected yet. Go back a step and tap the yellow button.'}</p>`; }
      main = `<div class="cg-main${s.art ? '' : ' one'}">${s.art ? `<div class="cg-art">${s.art()}</div>` : ''}<div><h2 id="cg-h">${esc(s.t)}</h2><p>${esc(s.b)}</p>${extra}</div></div>`;
      foot = `<button data-a="back"${st.i === 0 ? ' disabled' : ''}>‹ Back</button><nav class="cg-dots" aria-hidden="true">${d.steps.map((_, k) => `<i class="${k === st.i ? 'on' : k < st.i ? 'done' : ''}"></i>`).join('')}</nav>
        <span class="sp"></span><button data-a="trouble">Having trouble?</button>` + (st.i < n - 1 ? `<button${s.go ? '' : ' class="pri"'} data-a="next">Next ›</button>` : '') + `<button data-a="close">Close</button>`;
    }
    root.innerHTML = `<div class="cg-box"><header><span>${head}</span></header><div class="cg-scroll">${main}</div><footer>${foot}</footer></div>`;
    const go = root.querySelector('#cg-go');
    if(go) go.addEventListener('click', () => { st.msg = ''; const m = root.querySelector('#cg-msg'); if(m) m.remove(); api.connect[st.dev](); });   /* the chooser opens straight from this tap */
    root.querySelectorAll('[data-a]').forEach(b => b.addEventListener('click', () => G.cmd({a: b.dataset.a, d: b.dataset.d})));
    const f = root.querySelector('footer .pri') || root.querySelector('#cg-go'); if(f && !root.contains(document.activeElement)) try{ f.focus({preventScroll: true}); }catch(e){}
  }

  /* live updates without redrawing (a redraw under a finger loses the tap) */
  function tick(){
    if(!st.open || !st.dev || st.view !== 'steps') { paintHint(); return; }
    const s = stepOf(), x = api.status(st.dev), now = performance.now();
    if(st.done){ const r = root.querySelector('#cg-rate'); if(r) r.textContent = x.on ? x.rate : '–'; return; }
    if(s.go){
      const g = root.querySelector('#cg-go'); if(g){ const t = x.on ? D().name + ' connected ✓' : x.st ? D().name + ': ' + x.st + '…' : D().btn; if(g.textContent !== t) g.textContent = t; }
      if(x.on){ st.i = liveAt(st.dev); st.goodSince = 0; changed(); }   /* connected: on to the live check */
      return;
    }
    if(s.live){
      const box = root.querySelector('#cg-livebox'), r = root.querySelector('#cg-rate'), nt = root.querySelector('#cg-livenote');
      if(r){ const t = x.on ? String(x.rate) : '–'; if(r.textContent !== t) r.textContent = t; }
      if(box) box.classList.toggle('ok', x.on && x.rate > 0);
      const say = !x.on ? 'Not connected yet. Go back a step and tap the yellow button.' : x.speedOnly ? 'The sensor is sending wheel speed, not pedalling. See “Having trouble?”.' : x.rate > 0 ? '' : 'Connected. Waiting for the number to move…';
      if(nt && nt.textContent !== say) nt.textContent = say;
      if(x.on && x.rate > 0){ if(!st.goodSince) st.goodSince = now; else if(now - st.goodSince > 1500){ st.done = true; LS.set(SEEN, '1'); api.log('Connect guide: ' + D().name + ' checked, ' + x.rate + ' ' + D().unit); changed(); } }
      else st.goodSince = 0;
    }
  }
  setInterval(tick, 250);

  /* the small card in the middle: the first visit, or a connect that just failed */
  function paintHint(){
    const now = Date.now(), anyOn = IDS.some(id => api.status(id).on);
    let why = '';
    if(!st.open && api.bt() && !api.demo() && !api.riding() && !anyOn){
      if(hintWhy === 'fail' && now < hintUntil) why = 'fail';
      else if(!hintGone && !LS.get(SEEN) && !api.remembered()) why = 'first';
    }
    if(why === hint.dataset.why && !hint.hidden === !!why) return;
    hint.dataset.why = why; hint.hidden = !why; if(!why) return;
    const lane = hintDev;
    hint.innerHTML = why === 'first'
      ? `<b>First time here?</b><span>We’ll walk you through connecting your bike sensor, rower or watch, one step at a time.</span><div><button class="pri" data-h="go">Show me how</button><button data-h="no">I know how</button></div>`
      : `<b>${esc(DEVICES[lane] ? DEVICES[lane].name : 'It')} didn’t connect</b><span>Want help? We’ll go through it step by step.</span><div><button class="pri" data-h="go">Show me how</button><button data-h="no">Not now</button></div>`;
    hint.querySelectorAll('[data-h]').forEach(b => b.addEventListener('click', () => {
      if(b.dataset.h === 'go'){ if(why === 'fail' && DEVICES[lane]) G.open(lane, true); else G.open(); }
      else { if(why === 'first'){ hintGone = true; LS.set(SEEN, '1'); } hintWhy = ''; }
      hint.hidden = true; hint.dataset.why = ''; }));
  }
  let hintDev = '';

  const G = {
    get isOpen(){ return st.open; },
    open(dev, trouble){ st.open = true; st.done = false; st.msg = ''; st.goodSince = 0; st.view = trouble ? 'trouble' : 'steps';
      st.dev = DEVICES[dev] ? dev : ''; st.i = 0;
      if(st.dev && !trouble && api.status(st.dev).on) st.i = liveAt(st.dev);
      hint.hidden = true; hint.dataset.why = ''; hintWhy = '';
      api.log('Connect guide opened' + (st.dev ? ' for the ' + D().name.toLowerCase() : '')); changed(); },
    close(){ if(!st.open) return; st.open = false; LS.set(SEEN, '1'); changed(); },
    cmd(m){ const a = m && m.a; if(!a) return;
      if(a === 'open') return G.open(m.d, false);
      if(!st.open) return;
      if(a === 'close') return G.close();
      if(a === 'pick' && DEVICES[m.d]){ st.dev = m.d; st.view = 'steps'; st.done = false; st.msg = ''; st.goodSince = 0; st.i = api.status(m.d).on ? liveAt(m.d) : 0; return changed(); }
      if(a === 'menu'){ st.dev = ''; st.view = 'steps'; st.done = false; return changed(); }
      if(!D()) return;
      if(a === 'next' && st.i < D().steps.length - 1){ st.i++; st.view = 'steps'; st.goodSince = 0; return changed(); }
      if(a === 'back'){ if(st.view !== 'steps' || st.done){ st.view = 'steps'; st.done = false; } else if(st.i > 0) st.i--; else st.dev = ''; st.goodSince = 0; return changed(); }
      if(a === 'step' && Number.isInteger(m.i) && m.i >= 0 && m.i < D().steps.length){ st.i = m.i; st.view = 'steps'; st.done = false; return changed(); }
      if(a === 'trouble'){ st.view = 'trouble'; return changed(); }
      if(a === 'steps'){ st.view = 'steps'; return changed(); } },
    /* a Connect tap that didn't work: the guide says so on its connect step, or offers itself */
    failed(lane, e){ if(!DEVICES[lane]) return; const picked = !(e && e.name === 'NotFoundError');
      const msg = picked ? 'It didn’t finish connecting. Wake it again and tap the yellow button once more, or see “Having trouble?”.' : 'No luck in the list? Check the steps before this one, or see “Having trouble?”.';
      if(st.open && st.dev === lane && stepOf() && stepOf().go){ st.msg = msg; changed(); return; }
      if(!st.open){ hintDev = lane; hintWhy = 'fail'; hintUntil = Date.now() + 25000; hint.dataset.why = ''; paintHint(); } },
    snap(){
      if(!st.open) return null;
      const d = D(), base = {v: st.ver, d: st.dev, nobt: !api.bt()};
      if(!d) return Object.assign(base, {devs: ORDER.map(id => [id, DEVICES[id].name, DEVICES[id].icon, api.status(id).on ? 1 : 0])});
      const s = d.steps[st.i], x = api.status(st.dev);
      return Object.assign(base, {nm: d.name, i: st.i, n: d.steps.length, t: s.t, b: s.b, go: !!s.go, live: !!s.live, btn: d.btn, on: !!x.on, rate: x.on ? x.rate : 0, unit: d.unit, msg: st.msg,
        done: st.done ? d.next(api.auto) : '', tr: st.view === 'trouble' ? d.trouble : null,
        other: st.done ? (ORDER.find(id => id !== st.dev && !api.status(id).on) || '') : ''});
    }
  };
  addEventListener('keydown', e => { if(st.open && e.key === 'Escape') G.close(); });
  setTimeout(paintHint, 2500);
  return G;
}

/* =====================================================================================================
   Remote: the same guide in your hand. The Bluetooth tap itself must happen on the big screen phone.
   api: {send(k, extra), st() -> the screen's latest state or null}
   ===================================================================================================== */
function remote(api){
  css(ANIM + `
#cgr{border-color:var(--amber)}
#cgr h2{color:var(--amber)}
#cgr h3{margin:0 0 6px;font:800 1.5rem/1.05 var(--display);letter-spacing:.04em;text-transform:uppercase}
#cgr p{margin:0 0 10px;font-size:1rem}
#cgr .cg-tap{padding:10px 12px;border-radius:12px;background:#3a2c10;border:1px solid var(--amber);color:#ffe2a0;font-weight:600}
#cgr .cg-live{font:800 2.6rem/1 var(--display);color:var(--muted);font-variant-numeric:tabular-nums;margin-bottom:8px}
#cgr .cg-live.ok{color:var(--ok)} #cgr .cg-live small{font:700 .9rem var(--display);letter-spacing:.1em;text-transform:uppercase;margin-left:.4em}
#cgr details{border:1px solid var(--line);border-radius:12px;padding:8px 10px;margin-bottom:8px;background:var(--raise)}
#cgr summary{font:700 1.02rem var(--display);letter-spacing:.04em;text-transform:uppercase;cursor:pointer}
#cgr details p{margin:6px 0 0}
#cgr .devs{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:10px}
#cgr .devs button{min-height:84px;display:grid;justify-items:center;gap:2px;text-transform:none;letter-spacing:.02em}
#cgr .devs button b{font-size:1.8rem;line-height:1} #cgr .devs button small{font:600 .8rem var(--body);color:var(--muted)}
#cgr .devs button[data-on="1"]{border-color:var(--ok)}
#cg-open{width:100%}
`);
  const sec = document.createElement('section'); sec.id = 'cgr'; sec.hidden = true; sec.setAttribute('aria-live', 'polite');
  const openB = document.createElement('button'); openB.id = 'cg-open'; openB.textContent = 'How to connect the machines';
  openB.addEventListener('click', () => api.send('guide', {a: 'open'}));
  const host = document.querySelector('#ui > div'), foot = document.getElementById('foot');
  if(host){ host.prepend(sec); if(foot) foot.before(openB); else host.appendChild(openB); }
  let sig = '';
  function paint(){
    const s = api.st(), g = s && s.gd;
    if(g && sig){ const lv = sec.querySelector('.cg-live'); if(lv){ const t = String(g.on ? g.rate : '–'); if(lv.firstChild.textContent !== t) lv.firstChild.textContent = t; lv.classList.toggle('ok', !!(g.on && g.rate > 0)); } }   /* the number moves without a redraw: a redraw under a finger loses the tap */
    const ns = g ? JSON.stringify(Object.assign({}, g, {rate: 0})) : ''; if(ns === sig) return; const was = !!sig; sig = ns;
    sec.hidden = !g; openB.hidden = !!g; if(!g) return;
    if(!was) try{ sec.scrollIntoView({block: 'start', behavior: 'smooth'}); }catch(e){}
    const btn = (a, t, pri, extra) => `<button data-a="${a}"${extra || ''}${pri ? ' style="background:var(--amber);color:var(--ink);border-color:transparent"' : ''}>${esc(t)}</button>`;
    let h = '';
    if(g.nobt) h = `<h2>Connect help</h2><h3>The big screen can’t connect machines</h3><p>Its browser has no Bluetooth. The big screen needs Chrome on an Android phone; iPhones and iPads can’t connect machines.</p><div class="row">${btn('close', 'OK')}</div>`;
    else if(!g.nm) h = `<h2>Connect help</h2><h3>Which machine?</h3><div class="devs">` + g.devs.map(([id, nm, ic, on]) => `<button data-a="pick" data-d="${id}" data-on="${on}"><b>${ic}</b>${esc(nm)}<small>${on ? 'connected ✓' : 'not connected'}</small></button>`).join('') + `</div><div class="row">${btn('close', 'Close')}</div>`;
    else if(g.tr) h = `<h2>Connect help · ${esc(g.nm)} · trouble</h2>` + g.tr.map(([q, a], k) => `<details name="cgr-tr"${k === 0 ? ' open' : ''}><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('') + `<div class="row">${btn('steps', '‹ Steps')}${btn('close', 'Close')}</div>`;
    else if(g.done) h = `<h2>Connect help · ${esc(g.nm)}</h2><h3>${esc(g.nm)} connected ✓</h3><div class="cg-live ok">${g.rate}<small>${esc(g.unit)}</small></div><p>${esc(g.done)}</p><div class="row">${g.other ? btn('pick', 'Connect the ' + (g.other === 'hr' ? 'watch' : g.other === 'row' ? 'rower' : 'bike sensor') + ' too', false, ` data-d="${g.other}"`) : ''}${btn('close', 'Done', true)}</div>`;
    else {
      h = `<h2>Connect help · ${esc(g.nm)} · step ${g.i + 1} of ${g.n}</h2><h3>${esc(g.go ? 'Pick it on the big screen phone' : g.t)}</h3>` + (g.go ? '' : `<p>${esc(g.b)}</p>`);   /* the connect step's own words say "the yellow button", which is on the big screen */
      if(g.go) h += g.on ? `<p class="cg-tap">${esc(g.nm)} connected ✓</p>` : `<p class="cg-tap">Now tap the yellow “${esc(g.btn)}” button on the big screen phone. The list only opens from a tap on that phone.</p>` + (g.msg ? `<p>${esc(g.msg)}</p>` : '');
      if(g.live) h += `<div class="cg-live${g.on && g.rate > 0 ? ' ok' : ''}">${g.on ? g.rate : '–'}<small>${esc(g.unit)}</small></div>`;
      h += `<div class="row">${btn('back', '‹ Back')}${g.i < g.n - 1 ? btn('next', 'Next ›', !g.go) : ''}</div><div class="row" style="margin-top:8px">${btn('trouble', 'Having trouble?')}${btn('close', 'Close')}</div>`;
    }
    sec.innerHTML = h;
    sec.querySelectorAll('[data-a]').forEach(b => b.addEventListener('click', () => api.send('guide', b.dataset.d ? {a: b.dataset.a, d: b.dataset.d} : {a: b.dataset.a})));
  }
  setInterval(paint, 250);
  return {paint};
}

window.ConnectGuide = {screen, remote, DEVICES};
})();
