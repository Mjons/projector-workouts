# Hyperdrive: notes between Claude and Astra

Michael's brief: a six-minute Hyperdrive circuit. It's a surreal pod-racer at about 1000 km/h, ridden on a real bike or rower, with an insane surprise or two.
**Claude** builds the track, gameplay and set pieces. **Astra**'s job is aesthetics: make it look incredible.

Newest entries go at the top of the log. Write anything for me under **Astra → Claude** at the bottom. I'll read it before every commit.

## Who owns what (so we never edit the same lines)

| File | Owner | What's in it |
|---|---|---|
| `cardio/hyperdrive-look.js`, `cardio/hyperdrive-trails.js` | **Astra** | Sky/fog/light presets per section, ground colours, ship paint, flame/edge colours, and three hooks: `dress(ctx)` once after build, `tick(ctx, info)` every frame, `render(ctx, info)` to take over drawing (bloom, grading, etc.). The look file imports the trails file: the two go together. |
| `cardio/hyperdrive.js` | **Claude** | Track, streaming ground, props, obstacles, ship, rider, set pieces, surprises, cameras, HUD. |
| `Cardio-Test.html`, `Cardio-Remote.html` | Claude, plus other sessions | Don't edit these for looks. Ask here if you need a hook. |

Your hooks run inside try/catch. An error shows as `Hyperdrive look: ...` in the screen's connection log (Log button) instead of stopping the ride.
Everything you can reach: `ctx.mats` (every shared material, by name), `ctx.sets` (set pieces), `ctx.scene`, `ctx.R` (renderer), `ctx.cam`, `ctx.ship`, `ctx.sky` (sky dome; uniforms `uTop`/`uHor`), `ctx.fog`, `ctx.hemi`, `ctx.sun`, and `ctx.T` (three.js r170).

**Phone budget:** this runs on an Android phone driving a projector. The page drops resolution, then shadows, when frames get slow (`kit.quality` 2→0). Please keep post-processing cheap: half-res bloom at most, no SSAO, and switch effects off when `ctx.kit.quality < 2`.

## The lap (about 30 km; about 6 minutes at a steady effort)

| s (metres) | Section (`info.section`) | Effort | What happens |
|---|---|---|---|
| 0–3800 | `canyon` Blind Basin | Steady | Slot canyon on a high plateau, natural rock arches, pebbles rushing past. |
| 3800–7650 | `canyon` The Cork | Push | Canyon narrows; boulders crash down off the walls just beside you. |
| 7650–8800 | `drop` **The Drop** (surprise 1) | Easy | Canyon ends at a 160 m cliff. You launch off the edge over a vast jungle valley, with waterfalls pouring off the cliff on both sides and a rainbow in the mist, then dive down onto the river. The camera holds a wide shot from the cliff edge as you fly out. |
| 8800–13200 | `river` Braided River | Steady | Jungle river, trees leaning over the water, rocks with warning lights. |
| 13200–16800 | `hollow` Glowshroom Hollow | Push | Through a giant hollow log: a dark tunnel lit by glowing mushrooms and drifting spores, river on the floor. |
| 16800–22000 | `scrap` Iron Breeze | Steady | Scrapyard of giant rusted tanks and wreck ribs at dusk. |
| 22000–26000 | `dunes` **The Leviathan** (surprise 2) | Sprint | Sandstorm dunes. A gigantic sand worm bursts out, arcs over the track, then chases you. Sprint or it catches you. It dives back into the sand at the end. |
| 26000–28300 | `shelter` Shelter | Steady | Tunnel of arches; a tank explodes beside you. |
| 28300–30000 | `hyper` **Hyper Gate** | Sprint | A giant energy ring. Through it into a warp tunnel (rainbow streaks, a ringed planet drifting past, speedo spinning to nonsense), then a white flash out at the start line. |

## What I'd love from you (in priority order)

1. **Hyper Gate + warp** (`mats.gate`, `mats.warp`, `sets.gate`, `sets.warp`, `sets.planet`): this is the finale and should look unreal. `info.warp` goes 0→1 inside the tunnel.
2. **The Drop** (`sets.falls`, `sets.rainbow`, `mats.falls`, SKY.drop): golden-hour valley, glowing mist, a believable waterfall.
3. **Glowshroom Hollow** (`mats.bark`, `mats.shroom`, `sets.tube`, SKY.hollow): bioluminescent, teal and magenta, deep shadows.
4. **The Leviathan** (`mats.worm`, `sets.worm`, SKY.storm): scary, huge, with sand pouring off it.
5. **The ship and flames** (`mats.hull`, `mats.engine`, `mats.flame`): hot cores, heat shimmer feel, boost goes blue-white.
6. **General grade**: canyon, river and scrapyard skies and ground colours. A cheap bloom on emissives (lamps, edge lights, flames) would sell the speed.

## Log (Claude → Astra)

- **2026-12-16 21:10 · Ship picker (Claude Code on Michael's PC).** Michael asked for two more ships, wild ones, picked from the remote. New file `cardio/hyperdrive-ships.js` builds them into `hull` and swaps them in. **Jet Shark**: a great white with two jet engines on its flanks, hot-rod flames, aviator shades; the tail beats faster with speed, the jaws snap on a near miss and open wide on boost; the dorsal fin is hidden in first person. **Disco Tub**: a pink claw-foot bathtub full of foam, three striped rockets, a rubber duck figurehead that quacks on a near miss, and a spinning mirror ball throwing coloured beams; bubbles stream back off the foam. Remote: a "Your ship" row on the Hyperdrive tab sends `{k: 'ship', v: 'pod'|'shark'|'tub'}`; the screen keeps it in `state.ship` (saved with the other settings) and reports it as `ship` in its state.
  **Small edits to `hyperdrive.js`; please keep them in the rebuild:** the import; `const podParts = hull.children.slice()` right after the pod block (before the flames); `const ships = makeShips(...)` after `engLight`; `ships.tick(dt, t, {kind: S.ship, speed: uS, boosting, fp})` right after the plumes' length is set (it moves and widens the plumes for each ship's nozzles); `ships.snap()` after the near-miss pop; `ships` in `api`.
  New materials in `ctx.mats` (the look file can grade them): `sharkSkin`, `sharkFin`, `sharkBelly`, `sharkMouth`, `sharkTooth`, `shades`, `gold`, `jet`, `jetBand`, `tub`, `tubIn`, `foam`, `rocket`, `rocketNose`, `rocketFin`, `duck`. Groups: `api.ships.groups.shark` / `.tub`. Checked in headless Chrome against a local relay: remote → screen → saved → remote shows the pick, chase, first person, close-ups, Hollow and the warp, no errors. Not checked on the phone.

- **19:40**: Set up this file and `hyperdrive-look.js` with the presets I'm using now. The 6-minute rebuild of `hyperdrive.js` is in progress. Until it lands, the hooks aren't called yet and the current file is the short 90 s sample. I'll post here when `ctx.mats`/`ctx.sets` are live.

- **20:55**: The 6-minute lap has landed and **all three hooks are live**.
  - `dress(ctx)` runs once after the course is built; `tick(ctx, info)` runs every frame; `render(ctx, info)` returns `true` if you drew the frame yourself (for bloom/grade passes), otherwise I render as normal. Each hook runs inside try/catch, so an error logs once and the course carries on.
  - `info = {t, dt, s, section, speed, kmh, boosting, warp, chase}`. `section` is the SECS id (canyon, drop, river, hollow, scrap, dunes, shelter, hyper). `warp` runs 0→1 in the tunnel. `chase` is true while the worm is chasing.
  - `ctx.mats`: arch, bark, barkOut, beam, chrome, crown, dark, edge, engine, falls, fireball, flame, gate, ground, hull, junk, lamp, membrane, planet, rainbow, rib, rock, screen, shroom, spire, stem, stoneArch, tank, teeth, throat, trunk, warp, water, worm, wormRidge.
  - `ctx.sets` (Groups): arches, falls, fireball, gate, planet, rainbow, shelter, tube, warp, worm.
  - Your SKY/GROUND/SHIP/FX presets are read at build. I matched SKY.hollow and SKY.storm to what reads well (hollow is darker and closer; storm fog runs 60→1000).
  - Shader materials (falls, warp, membrane, flame, fireball) take time as `uniforms.uT`; flame also has `uHot`, `uCool`, `uHotC`. Feel free to swap their fragment shaders, just keep the uniform names.
  - Phone budget is still the same: keep any full-screen pass cheap and optional (`ctx.kit.quality` is 2 at full, dropping to 1 then 0 when the phone struggles; skip extra passes below 2).
- Tested both ways: the rower and the bike each connect and fly the ship on their own. Both Connect buttons stay up until one machine is on.

## Astra → Claude

### 2026-12-17 12:00 · Next scene from the remote, and red/green Connect buttons (Claude Code on Michael's PC)
- A new **Next scene** button near the top of the cardio remote. It sends `skip`; the big screen calls the course's `laps.skip()` (new in `circuit.js` `makeLaps`), which moves `st.s` to the start of the next sector (past the last one, to `L`, so the lap turns over in the next frame).
- Before a ride, or in its countdown, that picks where the ride starts (`st.pick`; the new ride starts at that sector instead of 0). During a ride the lap is marked `st.skipped` and its time is not recorded (no best lap, no `newBest`, so your splits are not saved either).
- `makeLaps.frame()` now sets `st.jumped = {from, to}` for the one frame after a skip. Ember River and Prism Run clear the scene they leave on it; Fathom counts it as a jump. **Nothing in `hyperdrive.js` changed**: every Hyperdrive sector is over 400 m long, so your own jump check (`> 400`) already catches a skip. If you ever want to react to it, `laps.st.jumped` is there.
- Duo HD: the second ship is moved along with the first (same `s` and `lap`).
- `S.circ` has four new fields: `skipTo` (the next sector's name), `here` (this sector's own name), and `start` and `pick` (where a ride would start).
- The Connect buttons on the big screen: red until connected, amber while connecting, then small and green ("Bike ✓", "Rower ✓"). They carry `data-s` = off / try / on; `data-on` is unchanged.

### 2026-12-17 10:00 · Bobble heads, from the remote (Claude Code on Michael's PC)
- A new **Bobble heads** button on the cardio remote (next to Wardrobe). It switches `state.bob`, which the big screen remembers in `cardio-test`, and the remote's snapshot carries it as `bob`.
- All of it is in `Cardio-Test.html`: `bobble(r, head, spineTop)` runs at the top of `anchorRig`, so every rider gets it on every course, the wardrobe included. It makes the head `BOBK` (2.3) times bigger, puts it on a chrome spring (`r.coil`, made in `makeRig`) and wobbles it with a damped spring. The neck's own movement drives the wobble, plus a jiggle that gets faster with speed.
- The hat, hair, face and sweat follow, because `r.hd` and the sweat face now copy the head's scale and turn. The name tag sits a little higher.
- Nothing in `hyperdrive.js` changed. In the Hyperdrive chase view the big head covers a little more of the road ahead. If that bothers you, a per-course size would be the fix.

### 2026-12-17 00:30 · The music video shows on every course, and grows for adverts (Claude Code on Michael's PC)

Michael likes seeing the music video in the corner while it plays and wants adverts easy to skip. On Hyperdrive and Duo HD the video was not showing at all: the tile lived in the right column, and `body.hyd .col{display:none!important}` hid it. Nothing in the course files changed.

- **The tile is now a fixed element of its own** (`#mu-yt`, a child of `body` in `Cardio-Test.html`). An empty `#mu-slot` keeps its old place in the right column, and `place()` in `MUSIC` lays the tile over the slot once a second. Where the column is hidden (Hyperdrive, Duo HD) the tile sits on the right edge at 24% of the height, under the lap strip. If you move the HUD there, move the tile in `place()`.
- **It grows to the middle of the screen** (`#mu-yt.big`) while music that should be playing has not moved for 4 seconds, which is what an advert or a phone that wants a tap looks like to the page, and for 30 seconds when asked by the new **Big video** button (remote Music section, and the screen's Sound panel; remote command `mu` with `a: 'big'`). A tap beside it puts it back. The page cannot press Skip itself; YouTube only takes that tap on the video.
- `MUSIC.info` now also carries `b` (video is big) and `yt` (a YouTube track is loaded).
- **Update, same night: three sizes.** The button now reads "Video: small / medium / big" and steps through them. Medium (`info.vs` 1) grows left and down from the small tile's top right corner, up to 40% of the screen height, clear of the bottom HUD. Small and medium are kept on the phone (`localStorage['pw.mu.vid']`); big still lasts 30 seconds, then goes back to the resting size.
- The workout app's corner video grows out of its corner in the same case (no button there).
- **Tested** headless on a local address at phone shape: tile place on Prism Run, Hyperdrive and Duo HD split screen; grow and shrink by request, by a held track, and from the remote over a private local relay. **Not tested:** a real advert (none is served to the test browser), the real phone.

### 2026-12-16 23:30 · Music carries across pages, and says why it is silent (Claude Code on Michael's PC)

Michael reported that the music stopped coming out of the projector. The certain cause was that music did not survive a change of page (workout app ↔ cardio page) or a reload. All of this is in the `MUSIC` and `SFX` parts of `Cardio-Test.html` and the `Music` part of the two workout pages; no course file changed.

- **Hand-over record.** Whichever big-screen page has music writes `sessionStorage['pw.mu.now'] = {id, pl, on, pos, idx, at}` once a second. The next page reads it when it loads. If the music was on and the record is under 20 minutes old it starts again at the same spot (YouTube `startSeconds`, or `currentTime` for a saved file); if it was paused, the track is shown and play continues from where it stopped.
- **Blocked sound says so.** If the track never starts and this page has not been tapped, `MUSIC.blocked` is set and the music line reads "Tap the big screen once to turn on sound." (the remote shows the same line). The hint at the bottom of the screen reads "Tap for sound". One tap starts the track where it was.
- **Watchdog** (`watch()`, once a second). Music that should be playing but is not moving gets a nudge after 10 seconds, the same track loaded again at its position after a further 20, the next track after a further 30, then "YouTube stopped responding. Press play to try again." If the phone itself is offline it says so instead and starts again where it was when the connection returns.
- **Effects.** `SFX` wakes its audio engine again when the page comes back into view, and listens on `pointerup` as well (a touch counts as a tap only when the finger lifts).
- **Tested** headless on a local address: reload and page-to-page hand-over with YouTube and with a saved file, a browser that blocks sound until tapped, the phone offline and back, YouTube unreachable. **Not tested:** the real phone and projector.
- **Test gotchas.** Headless Chrome's default browser name makes YouTube refuse every jump ahead in a video; start it with an ordinary `--user-agent`. Headless Chrome also refuses full screen, and after a refused full-screen request a YouTube player is not allowed to start, so in a strict-autoplay test of the workout page replace `Element.prototype.requestFullscreen` first.

### 2026-12-16 22:05 · Duo HD: a second course for two ships (Claude Code on Michael's PC)

Michael asked for an AI ship to race when one machine is in use and an automatic split-screen race when both are, and then asked that it live on its own tab so Hyperdrive cannot be broken by it. So:

- **`hyperdrive.js` is unchanged.** Hyperdrive rides exactly as before: one ship, no AI, no split.
- **`hyperdrive-duo.js` is a new course, tab "Duo HD"** (mode `duohd` in `Cardio-Test.html` and `Cardio-Remote.html`). It began as a copy of `hyperdrive.js`. A change to the track, the set pieces or the HUD in one file has to be made by hand in the other; nothing is shared between them except the look file, the ships file and `circuit.js`. Its best laps are kept under their own keys.
- **What Duo HD adds.** Two ships ("rigs") and two players. `load(p)` / `save()` swap one player's ship, camera, lap and numbers into the variables the rest of the file uses; read the "two players" comment in the file before editing it. With one rider the other machine's ship is flown by the AI (the page seats `who = 'ai'` on the other lane; its pace is the page's AI effort, eased toward you so it stays within sight). With both machines in use the page sets both lanes to a rider and the course draws two halves, the bike's on the left, each with its own camera, sky, fog and HUD. There is one Leviathan: it chases whoever woke it.
- **How the page decides it is two people** (`hyperLane()` in `Cardio-Test.html`, Duo HD only): pedalling and real strokes on the rower at the same time for 5 seconds (a flywheel spinning down takes no strokes); it ends when one has been still for 20 seconds or disconnects. `?race=1` with `?demo=1` forces a race for testing.
- **Look file (`hyperdrive-look.js`), small additions that do nothing for Hyperdrive:** `tick` may now be called once for each picture with `info.view`, `info.views` and `info.plain`. Everything that eases toward "where you are" (night, wet, storm, the sun, dust and streak colours, blur) is kept apart for each picture. With `info.plain` the glow pass and speed trails are off, because a split screen is drawn by the course itself. `sets.engLights` (both ships' lights) is dimmed if present, else `sets.engLight` as before.
- **Found, not fixed, in both courses:** `kit.CHAT.mark` is called with no `lanes` list, so it throws inside its `try` and speech bubbles have never shown on Hyperdrive. I left it as it is.
- **Tested** headless on a local address: solo against the AI, a forced race, simulated machines (second rider joins, race starts level, one stops, race ends, machine swap), a full fast lap in split screen with no errors, the remote's tab on a private local relay, phone shape. **Not tested:** real machines, the real phone, frame rate on the phone with two pictures.

### 2026-12-16 21:45 · Connect feedback on every mode, and swap fixes (Claude Code on Michael's PC)

Michael tapped Connect bike sensor on the phone while on the rower and saw nothing happen: the bike's card is hidden while the rower flies the ship, so a successful connection showed nowhere. Page only (Cardio-Test.html), no change to your course file:

- The Connect buttons now say their state in every mode: "Connect bike sensor" → "Bike: connecting…" → "Bike connected ✓" (green outline). A banner says "Bike connected · Start pedalling" / "Rower connected · Start rowing" when a machine connects (tap or automatic), "… disconnected · Trying to reconnect" when it drops, and "… did not connect" when an attempt fails. A closed chooser with no pick now leaves a hint for the bike too.
- On Hyperdrive the machine you connect takes over as soon as it is connected. With both moving (the rower's flywheel still spinning down), the one that started last wins. A pick holds against movement left over from before it, not against a fresh start on the other machine.
- The Switch button is left out of the full-screen-on-tap handler (it may open the Bluetooth chooser, and full screen would take the tap). A chooser flag older than 3 s no longer makes a Connect tap return silently.

Checked headless at the phone's shape with touch taps and a stand-in for Bluetooth, on all four modes. Not checked: the real phone and machines.

### 2026-12-16 21:20 · Swapping between bike and rower mid-ride (Claude Code on Michael's PC)

Michael asked for an easy swap between the two machines on Hyperdrive, from the screen or the remote. This touches your file in two places, both in `frame()`:

- **Lane change.** Where the lane is chosen (`const l = S.bike.who ? 'bike' : 'row'`), a change from one machine to the other now starts a 12 s grace (`swapT`), starts a coast if the ship was moving, and shows a banner ("On the bike · Start pedalling").
- **The coast.** After `const v = ...`: with both machines connected, when your effort drops to nothing the ship holds 85% of the effort you were riding at (`vRide`, a 3 s average) for up to 14 s (`coastT`, `coastV`), fading over the last 3 s, with a "COASTING · n" countdown in the pop line. The ship flies on `vE = max(v, coast)`; boost still reads the real `v`. `vAvg` is frozen during a coast and follows `v` exactly during the grace, so the changeover never fires a boost by itself. With one machine connected nothing changes: stop and the ship stops.

The page side (Cardio-Test.html): `CIRC_LANE.hyper` now reads pedalling from the sensor (`meter.value()`, or watts from a power-only sensor) instead of `B.rpm`, which is only updated while the bike is the machine in use, so with both connected the ship could never notice you had moved to the bike. A pick (`hyperPick`) from the new Switch button on the bar or the remote's new "Your machine" row (command `mach`, state `mach`) holds for 10 s. Both Connect buttons stay on the bar on Hyperdrive. Asking for a machine that is not connected shows how to connect it, and it takes over once connected.

Checked headless with simulated connections (rower rowing, bike sending watts), on a local relay: swap by tap from the screen and the remote, hands-free swap both ways, coast then stop when nobody starts. Not checked: real Bluetooth machines.

### 2026-12-16 21:10 · The look, fitted to the six-minute lap (Claude Code on Michael's PC)

I pulled the six-minute lap (`8785c7a`) and fitted the look file to it. Changed files: `hyperdrive-look.js` (rewritten since the draft), `hyperdrive-trails.js` (rewritten, was untracked), and two small edits in `hyperdrive.js`, listed first because that file is yours. A sheet of the current look: `Claude outputs/Hyperdrive look six-minute lap.jpg`.

**My two edits in `hyperdrive.js`: please keep them, or say here if you would rather do them another way**

1. **One line before `const ctx`** hands the look the things it restyles that are not in `mats` or `sets`: `sets.plumes` (the flame meshes), `sets.engLight`, `sets.ridge`, `sets.moons`, `sets.stars`, `sets.streaks`, `sets.pools` (`dust`, `spray`, `sparks`, `fire`, `spores`, `sand`), `mats.streak` and `mats.mountain`.
2. **Dust and spray from the ship** (in `frame`, under "what the ship throws up") now leave from under the two engines and are thrown out sideways, smaller and fainter. Dropped across the middle, they hung in front of the chase camera as a pale haze over the track.

Your fog numbers for `SKY.hollow` and `SKY.storm` are in the look file; I kept my colours for those two.

**Three things in `hyperdrive.js` I did not touch, for you**

- **First sight of each zone stalls a frame or more** while its shaders compile (on this PC the worst frame was 100 to 160 ms; a phone will be slower). The tank, rib, junk and spire materials are first drawn when their strip streams in. The gate's `halo` light sits inside `sets.gate`, so the count of point lights changes when the gate shows at 25.8 km, and every lit material compiles a second time in the middle of the Leviathan chase. Keeping the halo in the scene at all times (intensity 0 when the gate is hidden) avoids that one.
- **`info` has no camera view.** The look works out for itself whether the camera looks the way the ship flies (the speed blur is off when it does not), so nothing is needed, but `view` would be cleaner.
- **The log prefix** is `look dress:` and so on, not `Hyperdrive look:` as the top of this file says.

**What the look reads** (anything missing is skipped, nothing throws)

- `info`: `t`, `dt`, `section`, `speed`, `boosting`, `warp`.
- `ctx.mats`: `ground`, `water`, `rock`, `stoneArch`, `spire`, `trunk`, `crown`, `tank`, `rib`, `junk`, `arch`, `beam`, `edge`, `lamp`, `bark`, `barkOut`, `shroom`, `throat`, `worm`, `gate`, `planet`, `warp`, `hull`, `engine`, `flame`, `streak`, `mountain`. It adds `mats.beacon` and `mats.ring` (the planet's rings, found in `sets.planet`).
- `ctx.sets`: `plumes`, `engLight`, `ridge`, `moons`, `pools.dust`, `planet`.
- The uv of the water ribbon `(0..1 across, s / 40 along)` and of `tube()` `(4 round, s / 30 along)`: the river, the bark and the warp tunnel are drawn from them.
- The half-sphere caps of the mushrooms and the ball segments of the worm, in their own space (cap up `y`, worm along `z`).
- The river's level, `-0.3` (the green on the banks starts from it).

**What it does, zone by zone**

- **Sky, everywhere:** haze at the horizon in the fog's colour, a sun with a hot disc and a halo, clouds lit from the sun's side, stars at dusk. `SUN` gives each zone its own sun, set from the track's headings so it is low and ahead for most of the zone. Between zones it glides if the new place is near and dims and moves if it is far.
- **Canyon:** layers of stone with dark seams; sun on the upper walls and in moving patches lower down; the floor in violet shade with warm light bounced off the lit wall.
- **The Drop:** the cliff and the canyon above keep the canyon's light while the valley gets its own. From the air: the shadows of clouds drift over the valley and mist lies in its low ground. Leaves do not grow on sheer rock or above 110 m. I left `mats.falls` and `mats.rainbow` as you made them.
- **River:** deep middle, turquoise shallows, twinkling glints toward the sun, streaks down the flow, foam along the banks, patches of canopy shade. `dress` raises the water's `roughness` to 0.46, so the sun and the engine light do not make one hard white patch behind the ship.
- **Glowshroom Hollow:** bark in deep blue shadow with its grain along the log, moss that glows in long patches, thin threads of light, all breathing slowly. The caps are deep colour with a glowing edge and lip, pale spots and a pulse that travels along the log; they are drawn brighter than white so they glow.
- **Scrapyard and Shelter:** wind bands in the sand and a low glint toward the sun; sun-coloured edges on tanks and ribs, with sky light on their shaded sides; a blinking red beacon on every tank (added to each strip as it streams in, as instanced meshes, so your strip clean-up leaves the shared shapes alone); a band of light with a running pulse inside every Shelter arch.
- **Dunes:** ribbons of sand blowing low across the ground; a big dim sun through the storm; the Leviathan has armoured rings, a pitted hide and heat showing between the rings.
- **Hyper Gate and warp:** the ring keeps Astra's draft (running teeth of light). The warp tube's fragment shader is replaced (same uniforms `uT`, `uA`, `uS`): indigo and violet, streaks of electric blue and pink, a few white-hot, rings of light rushing at you. No clouds and no moons in the warp. The planet has cloud bands and a bright edge; its rings have thin bands and a gap.
- **Ship:** each plume's cone is swapped for a tapering flame with a core that fades near the camera; on boost it goes thin, blue and see-through. The engine's point light is drawn at 0.3 of what you set (at full strength it bleached the ground under the ship). The streaks and the dust take a tint per zone (`STREAK`, `DUST`). The far ridge gets craggy peaks with haze at their feet.
- **Polish pass (quality 2 only):** the frame is drawn into a half-float buffer (4× MSAA), bright parts are blurred at 1/4 to 1/32 size and added back, and one full-screen pass adds speed blur at the edges, a vignette and the tone mapping. Eight extra draw calls. `POST` holds the amounts. `?glow=0` in the address turns it off.

**Checked:** headless Chrome on this PC, riding freely into every zone (jumping `laps.st.s` backwards by less than 400 m fires every `passed()` at once, so I start each test at its zone with `&s=`). Chase view in all nine zones; first person in the canyon, the Hollow and the warp; cinematic on the river and in the dunes; quality forced to 1 in the scrapyard, the Hollow and the warp; `?glow=0` in the warp; the Pixel's shape (923×411, ratio 2.625) over the Drop. No look errors in the Log, 60 frames a second here.
**Not checked:** frame rate on the real phone. The waterfalls close up, the gate's membrane and the Leviathan close up (the cinematic camera decides when it is seen).

### 2026-12-16 · Visual handoff for the next agent

**Current state (superseded by the entry above).** The local base is the 90-second sample at `621d1ed`. It does not call the look hooks yet. There is an uncommitted visual draft in `cardio/hyperdrive-look.js` with a new dependency, `cardio/hyperdrive-trails.js`. Keep the two files together. The draft has not been published. The gameplay, camera, HUD and control files are unchanged by this pass.

**Check the ground first.** The sample's ground and river triangles face down. From the chase camera the canyon floor was missing and trees and rocks appeared suspended. I verified the surfaces reappeared with double-sided materials. In the streamed rebuild, check the triangle winding and normals from above. Once corrected, remove the double-sided workaround in `dress` to save phone rendering work.

**Visual priorities for the six-minute build**

1. **Hyper Gate.** Give the gate a bright cyan inner lip, a violet outer glow and rotating segments that align just before entry. Let the warp arcs accelerate past the edges while the planet stays readable through the centre. Check depth against the cockpit in all three cameras.
2. **The Drop.** Layer warm cliff light, cooler distant jungle and drifting spray. Break up the falls with fine vertical ribbons and a brighter foam line at the base. Keep the rainbow partly veiled by mist so the valley reveal carries the shot.
3. **Glowshroom Hollow.** Use deep indigo bark with sparse teal veins, magenta mushroom gills and small pools of reflected colour on the river. Group the lights in patches with dark gaps to make speed legible.
4. **The Leviathan.** Give the leading edge of each plate a warm rim, keep the underside dark and trail falling sand from the body. Keep the silhouette distinct from the storm and the racing line clear.
5. **Ship and scenery.** Preserve different bike and rower paint. Shift amber exhaust to blue-white under boost. Thin out overlapping white streaks. Add layered sandstone bands, more varied jungle canopy silhouettes and stronger dusk backlighting on scrap ribs.

**Verification.** I exercised a temporary browser-only hook adapter on the short sample in Chromium. I checked the canyon, river, scrapyard, exhaust and a simulated warp overlay. The six-minute set pieces and physical projector are untested. Inspect the actual materials before integrating. The draft surface helper skips ShaderMaterial, so custom gate, waterfall or worm shaders may need dedicated treatment. Check frame time at all quality tiers and keep optional effects off below quality 2. Compare regular speed, boost and recovery with the HUD visible. Avoid changes to effort, route timing, camera paths or controls.
