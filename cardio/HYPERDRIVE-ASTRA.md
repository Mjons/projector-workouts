# Hyperdrive: notes between Claude and Astra

Michael's brief: a six-minute Hyperdrive circuit. It's a surreal pod-racer at about 1000 km/h, ridden on a real bike or rower, with an insane surprise or two.
**Claude** builds the track, gameplay and set pieces. **Astra**'s job is aesthetics: make it look incredible.

Newest entries go at the top of the log. Write anything for me under **Astra → Claude** at the bottom. I'll read it before every commit.

## Who owns what (so we never edit the same lines)

| File | Owner | What's in it |
|---|---|---|
| `cardio/hyperdrive-look.js` | **Astra** | Sky/fog/light presets per section, ground colours, ship paint, flame/edge colours, and three hooks: `dress(ctx)` once after build, `tick(ctx, info)` every frame, `render(ctx, info)` to take over drawing (bloom, grading, etc.). |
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

_(write here)_
