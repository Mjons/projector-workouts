# Rules for building solo levels

These rules come from the three solo levels that already exist: **Ember River** (rower), **Prism Run** (bike) and **Hyperdrive** (either machine). Read this file before you plan or build a new level. Each rule says which level it comes from, so you can open that level's code and see it working.

A level is a one-player cardio course on its own tab. The rider laps it as often as they like, and their real effort on the bike or rower moves them round.

---

## 1. What the three levels do today

### The lap, sector by sector

The times below assume the rider holds each sector's target effort. Speed comes from effort compared with the rider's own level (see rule 2.1), so these times are the same for every rider.

**Ember River**: 1220 m, 3.3 min

| Sector | Effort | Time | Main moment |
|---|---|---|---|
| Caldera Lake | Easy | 29 s | Pterosaurs, the start arch |
| Steam Gorge | Steady | 21 s | White-out where water meets lava |
| Longneck Ford | Steady | 35 s | Row under a wading giant |
| Firefall | **Push** | 23 s | Lava rapids, then over the falls |
| The Tube | Steady | 28 s | Dark tunnel lit by your strokes |
| Rex Run | **Sprint** | 16 s | T-rex chase, or the eruption |
| Geyser Basin | Easy | 22 s | Each stroke pumps the geyser |
| Sky Ride | (fixed) | 22 s | **Finale:** the geyser fires you up and a pterosaur carries you home |

**Prism Run**: 3130 m, 8.0 min

| Sector | Effort | Time | Main moment |
|---|---|---|---|
| Dock | Easy | 46 s | Station, lap sign, fireworks on a best lap |
| Solar Skim | **Push** | 51 s | Flares over the road (or the early fork down to a planet) |
| Comet Alley | Steady | 65 s | Comet, crystal asteroid |
| Aurora Climb | Steady | 52 s | Climb to the bridge |
| Ring Dive | Steady | 45 s | Corkscrew through the rings |
| Nebula Garden | Easy | 51 s | Jellyfish (or the second fork down to a planet) |
| Whale Deep | Easy | 62 s | **Calm peak:** star whales beside a glass road |
| Meteor Storm | **Push** | 45 s | Meteors, chasing you on lap 3 |
| Slingshot | **Sprint** | 28 s | **Hard peak:** round the black hole |
| Warp Gate | Steady | 35 s | **Finale:** the warp back to the start |

**Hyperdrive**: 30 km, about 5.4 min (the ship's speed is 22 + 9.5 × effort speed, so this is approximate)

| Sector | Effort | Time | Main moment |
|---|---|---|---|
| Blind Basin | Steady | 45 s | Slot canyon |
| The Cork | **Push** | 38 s | Rocks fall off the walls |
| The Drop | Easy | 17 s | **Calm peak:** off a 160 m cliff over the jungle |
| Braided River | Steady | 53 s | Jungle river |
| Glowshroom Hollow | **Push** | 36 s | Glowing tunnel inside a log |
| Iron Breeze | Steady | 62 s | Scrapyard at dusk |
| The Leviathan | **Sprint** | 33 s | **Hard peak:** the sand worm chases you |
| Shelter | Steady | 27 s | Tunnel of arches |
| Hyper Gate | **Sprint** | 14 s | **Finale:** the warp back to the start |

### Share of the lap at each effort

| Level | Easy | Steady | Push | Sprint | Fixed ride |
|---|---|---|---|---|---|
| Ember River | 26% | 43% | 12% | 8% | 11% |
| Prism Run | 33% | 41% | 20% | 6% | 0% |
| Hyperdrive | **5%** | 58% | 23% | **14%** | 0% |

### Where the peaks fall (as a share of the lap)

| | Warm-up | First push | Calm peak | Main sprint | Finale |
|---|---|---|---|---|---|
| Ember River | 0–15% | 42–55% | (Longneck Ford, 23–42%) | **70–77%** | 89–100% |
| Prism Run | 0–10% | 10–20% | 64–77% | **86–93%** | 93–100% |
| Hyperdrive | **none** | 14–26% | 26–31% | **78–87%** | 96–100% |

### What works, and what to fix

**Works in all three**
- The main sprint falls 70–90% of the way round the lap.
- Each lap ends with a big ride back to the start line: the Sky Ride, the warp and the Hyper Gate. It hides the point where the loop joins, and it feels like a reward.
- The hard sectors have something chasing you (T-rex, meteors, flare, sand worm). The easy sectors have something to look at (whales, the Drop, the longnecks).
- Every effort has a reason in the world, said on screen: "Push: keep her straight", "Sprint: it is right behind you".
- Nothing can go wrong. Getting caught means you get singed, lose some boost or get a speech bubble. The ride carries on.

**Gaps found in the review**
- **Hyperdrive has no warm-up.** The lap opens at Steady, and only 17 s of a 5.4-minute lap is Easy. It ends with two sprints 27 s apart. It is the hardest lap of the three by a wide margin.
- **Hyperdrive is the same on every lap.** Ember River and Prism Run change their set pieces from lap to lap. Hyperdrive does not.
- **Ember River's lap is 3.3 minutes.** The user asked for at least 15 minutes. The plan is in `Claude outputs/plans/to-review/ember-river-15-plan.md`, and its step 2 is not built yet.
- **Ember River's push and sprint are short** (23 s and 16 s). They are fine as intervals, but short for the set pieces they carry.

---

## 2. Effort rules

### 2.1 Plan the lap in seconds, then turn it into metres

Speed is worked out from effort compared with the rider's own level (80, 110, 150, 200 or 260 W). So a lap takes the same time for every rider, and you never plan around actual watts. Plan each sector's length in seconds at its target effort, then multiply by the speed:

| Effort | × the rider's level | Speed on the circuits | Hyperdrive ship |
|---|---|---|---|
| Easy | 0.6 | 4.8 m/s | about 67 m/s |
| Steady | 1.0 | 6.5 m/s | about 84 m/s |
| Push | 1.5 | 8.3 m/s | about 101 m/s |
| Sprint | 2.2 | 10.4 m/s | about 121 m/s, 164 m/s on boost |

The source is `SPEED` and `effortSpeed` in `Cardio-Test.html` (speed = 6.5 × (watts ÷ level)^0.6) and `EFFORT` in `circuit.js`. The ship speed comes from the throttle in `hyperdrive.js`. Once the lap can be ridden, time each sector in demo mode and adjust the lengths.

### 2.2 The shape of a lap

Use this as the template. Ember River and Prism Run follow it, and Hyperdrive should.

| Part of the lap | Effort | How long | What goes here |
|---|---|---|---|
| 0–10% · Arrival | Easy | 30–90 s | The start line, the lap sign, a gentle set piece. It is also the recovery from last lap's sprint. |
| 10–30% · First push | Push | 25–50 s | Something to get through: an obstacle, falling rocks, a flare. |
| 30–60% · The journey | Steady | Blocks of 30–65 s | Features of the course itself (tunnel, corkscrew, bridge, ford). The fork goes here. |
| 55–75% · Calm peak | Easy | 45–120 s | The most beautiful thing on the lap: something to look at, not run from. |
| 75–90% · The climax | Push into Sprint | Sprint 15–30 s; hard part 75 s at most | Something chasing you. The heartbeat sound and the warning bar. |
| 90–100% · Finale | Steady, Easy or fixed time | 20–45 s | The ride back to the start line. The lap line is at its end. |

### 2.3 Effort shares

- Easy 25–35%, Steady 40–50%, Push 12–20%, Sprint 6–10%, fixed-time rides 10% at most.
- A sprint lasts 15–30 s. A push lasts 25–50 s.
- After a sprint, give at least as long again at Easy or on a fixed-time ride before the next hard effort. Hyperdrive's two sprints 27 s apart break this rule. Don't copy it.
- One push and one sprint per lap on a lap of up to 8 minutes. On a lap of 10–15 minutes, repeat the journey, calm peak and climax: two pushes and two sprints, as in the Ember River 15-minute plan.

### 2.4 Lap length

- The user asks for long laps: Prism Run at 8 minutes, Hyperdrive at 6 and Ember River at 15. The 3-minute default was turned down. **Plan new levels at 6–15 minutes.**
- On a lap of 10 minutes or more, a story that builds over several laps (Ember River's volcano: quiet, rumbling, eruption, aftermath) must play out *within one lap*. Otherwise most rides never see the eruption.

### 2.5 Telling the rider the effort

- Every sector has `name`, `from`, `effort`, `color` and, where useful, `say`. `say` gives the reason for the effort in a few words: "Push: skim the sun", "Easy: look around".
- When a lap's version changes the danger, change the line as well. Prism Run's `planLap` does this: "Sprint: race your echo", "Push: outrun the meteors".
- A fixed-time ride has `effort: ''` and `dash: true`. Strokes and pedalling during it still count toward distance and watts.
- The "Just ride" switch (`S.tgt === false`) hides the targets. The level must still make sense without them.

### 2.6 Hitting the target earns more show and never blocks the ride

- Prism Run's Warp Gate lights one ring for every 3 s you hold your pace on the way in. Four rings give the full light show, but the gate opens whatever you do.
- Hyperdrive gives boost for near misses. A surge over your recent pace burns the boost.
- Rewards add to the show. A missed target never stops, fails or slows the ride beyond the effort itself.

---

## 3. Peak rules (the WOW moments)

### 3.1 Three kinds of peak on every lap

1. **The calm peak**, in an Easy sector: the most beautiful thing on the lap, made to be looked at. Examples: Whale Deep, The Drop.
2. **The hard peak**, in the sprint: something chases you, with the warning bar ("Rex 15 m behind") and the heartbeat. Examples: Rex Run, Slingshot, The Leviathan.
3. **The finale**: the ride back to the start line, which is a spectacle in its own right and ends on the lap line. Examples: the Sky Ride, the Warp Gate, the Hyper Gate.

Add one landmark you can see from anywhere on the lap (the volcano, the sun and the black hole), so the rider knows where they are without the map.

### 3.2 How often things happen

- Something new on screen at least every 60 s. In Prism Run every sector of 45–65 s has its own set piece.
- A headline moment every 2–3 minutes. In Hyperdrive: The Drop at 1.5 min, The Leviathan at 4.2, the gate at 5.2.
- Small surprises that are not tied to a place (shooting stars, a saucer, a pterosaur overhead) fill the gaps between set pieces.

### 3.3 Each set piece belongs to a place

- The whales are always in Whale Deep. The rider learns the lap and looks forward to each part.
- The mini map marks each set piece (`MARKS`), and the marker pulses as the rider comes up to it.

### 3.4 Laps stay fresh

Pick one of these two patterns:

- **Build-up** (Prism Run, `planLap`): lap 1 is the tour, lap 2 things wake up, lap 3 is the full show. From lap 4, each sector picks a version at random, never the same as last lap. Rare versions turn up 20–30% of the time (`vers.double`, `vers.fish`, `vers.wrong`).
- **Mood cycle** (Ember River, `ph = (n - 1) % 4`): the whole world moves through phases, and each sector has a version for each phase.

Every level needs one of these. A level that is the same every lap (Hyperdrive today) wears thin by the third lap.

### 3.5 Your effort moves the world

Ember River throws sparks and sends a ring of light down the tunnel on each stroke. Prism Run sends a pulse of light along the road on each turn of the pedals. Hyperdrive burns flames and boost. Every new level needs at least one effect like this that runs all the time and reacts to the rider straight away.

### 3.6 Forks: let the rider choose

- The user likes choices. Prism Run has two forks a lap, each going down to a planet, and the Ember River plan has a jungle way and a fire way.
- The phone remote shows Left and Right buttons that name the fork they belong to, so a late tap can't steer the wrong one (`S.circ.fork`, `chooseFork(lap, id, side)`).
- If the rider makes no choice, there is a default: the way not taken last lap, or a set order for laps 1–3.
- Both ways are about the same length and have the same effort pattern, so lap times stay comparable.
- The big screen names where you are going and counts down to the fork.
- A fork can be a reward for staying on. Prism Run's black hole opens on lap 3 only: fork right in the Slingshot, fall through, and the first three sectors of the next lap are ridden in another universe (`other-side.js`). The distances and efforts match the sectors it replaces. A second place like this must sit beyond the camera's far plane, and everything that follows the road (camera look-ahead, shared lap scenery) has to be told which side the rider is on.

### 3.7 The camera shows each peak

- Pass every set piece to the cinematic director with `spot(obj, size, seconds)`. It cuts to each one once.
- Give it `chaser` during a chase (a pursuit shot that breaks away after 12 s), `narrow` in tunnels (close shots only) and `orbit` at the lap line.
- The level's own camera moves ("takes") override the director for the finale and the big moments. First person always stays available.

---

## 4. The world must hold up

- **Nothing clips.** The Sky Ride was rebuilt because the boat flew through the crater wall. Work out every flight path from the height of the ground under the whole route, and keep it clear of that ground.
- **Bright skies.** The picture goes to a projector in a room that is not dark. A mostly black picture looks washed out. Check every dark sector (tunnels, night) in the real room.
- **Large additive sprites and streaks near the camera turn the picture white.** Keep them small, away from the chase camera (about 7 m behind the rider), and off the middle of the frame.
- **Clamp before `pow()` in shaders.** A slightly negative value gives NaN, which the glow pass spreads as black pixels with a white halo.
- **A material with vertex colours but no colour attribute draws black.**
- **The first sight of a new area can stall** while its shaders compile. Build materials early, and keep the number of lights the same all the time (set a light's intensity to 0 instead of hiding it).
- **The rider matches the Duo ride.** Pose with `kit.bikeStep(dt)` / `kit.rowStep(dt)`, which default to 1.2× from outside. Pass `1` in first person. Strain and sweat come for free.
- **Never add children to `kit.bike` after the face group.** Prism Run's ghost copies the bike by child order, so a new child breaks it.
- **The phone is the limit.** It is a Pixel 10, so test at 923×411. Build creatures a little at a time after loading. Only the sector you are in runs its set piece. Turn post effects off when `kit.quality < 2`. Stream big worlds in strips or tiles (Hyperdrive builds the ground a few km ahead and drops it behind).

---

## 5. How a level is built

### 5.1 Plan before code

1. Write a plan in `Claude outputs/plans/to-review/` before any code: the idea, a sector table (effort, length, time on target, set piece), the peaks per lap, and a map drawn as SVG (see `Claude outputs/plans/archive/solo-circuits-maps.mjs`).
2. End the plan with the open decisions, each with a default. The user often answers "defaults".
3. Check the plan's effort pattern against section 2 before showing it.

### 5.2 Files and hooks

- One file per level in `cardio/`, loaded only when its tab opens. It is `export default function (kit)` and returns `{enter, leave, frame, scene, track, laps, api}`.
- Build on `circuit.js`: `makeTrack` (the loop, sampled every metre), `makeLaps` (laps, sectors, best laps per rider and course), `miniMap`, `director`, `particles` and `chaseCam`.
- Register the level in `FILES` inside `CIRC` in `Cardio-Test.html`, and add a tab in both `Cardio-Test.html` and `Cardio-Remote.html` (`data-mode`).
- Set pieces are cues at a distance round the lap (`{s, fn}`), fired by `passed(a, b, s)`. A backward jump of under 400 m fires every cue at once, so test from a start point instead.
- Expose test hooks on `api`: `go(s, lap)`, `vers` and the set pieces.

### 5.3 Don't break a level that works

- A big new variant of a working level gets its own tab and file (Duo HD sits beside Hyperdrive). The user's words: "i dont want to brake hyperdrive".
- Other sessions (cloud Claude, Codex, Astra) may be editing the same files. Make small, exact edits. Write a dated entry in the level's notes file if it has one (`HYPERDRIVE-ASTRA.md`). Run `git fetch` before committing.
- Commit and push only when the user asks.

### 5.4 Original work only

Every level is its own world with its own name, layout and set pieces. Prism Run is a road of light, not a copy of a known kart racing track. Don't recreate a specific game's track, characters or look.

### 5.5 Testing without a machine

- `Cardio-Test.html?demo=1&mode=<tab>&s=<metres>&lap=<n>` starts anywhere on any lap. `&ts=3` runs course time faster, `&cine=b|r` turns on the cinematic camera, and `&view=b|r` gives first person.
- Use headless Chrome with GPU flags and a local relay. Never link test pages through the public MQTT relays.
- Check each set piece in chase, first person and cinematic views, at quality 1 and 2, in the Pixel's shape.
- Read errors in the page's Log: `Cue error:`, `Scene error:`, `Course error:`.

---

## 6. Checklist for a new level

- [ ] Lap of 6–15 minutes, planned in seconds at target effort.
- [ ] Opens Easy for at least 30 s.
- [ ] Effort shares within the ranges in 2.3. Sprints 15–30 s, with recovery after each.
- [ ] Main sprint between 70% and 90% of the lap.
- [ ] A calm peak, a hard peak with a chaser, and a finale that ends on the lap line.
- [ ] A landmark seen from everywhere.
- [ ] Something new every 60 s; a headline moment every 2–3 minutes.
- [ ] Laps change: either a build-up with random versions and rare ones, or a mood cycle that fits within the ride.
- [ ] An effect that reacts to every stroke or pedal turn.
- [ ] A fork with remote buttons and a default, if the level suits one.
- [ ] Every effort has a `say` line that gives its reason.
- [ ] Nothing can go wrong; hitting the target only adds show.
- [ ] Nothing clips; skies are bright; nothing big and additive sits near the camera.
- [ ] Own file and own tab; registered in the screen and the remote; original.
- [ ] Tested headless in every camera view and at both quality levels, at 923×411.
