# Knuckle Route: notes for Claude Code

Original offline bike combat racer. Vanilla JS, classic scripts, global namespace `KR`.

## Rules
- Must run from `file://` by double-click: no ES modules, fetch, CDN links, web fonts or asset files.
- Keep it original: own names, characters, art and music. Do not add content copied from other games.
- After changing anything in `src/` or `index.html`, run `python3 build.py` and commit `dist/` with it.
- Then run `python3 test/smoke.py`. It asserts no errors and no network requests, and prints results per stage.

## Layout (load order)
- `src/data.js`: stages, rivals, weapons, upgrades, prizes. Balance here first.
- `src/track.js`: seeded track generator (segments, scenery, moose, pickups).
- `src/audio.js`: WebAudio engine, effects, procedural music.
- `src/sprites.js`: all artwork, drawn to canvas; riders are drawn live, the rest is pre-rendered per stage.
- `src/game.js`: simulation only, fixed 60 Hz. `KR.startRace`, `KR.step(input)`, `KR.autopilot()`.
- `src/render.js`: pseudo-3D road, sprites, HUD. Logical height 540, width varies.
- `src/ui.js`: input, menus, saving (localStorage key `knuckle-route`), main loop.

## Units
- `z`: world units along the road; 200 per segment; km/h shown = v / 60.
- `x`: in road half widths; -1 and 1 are the road edges. Traffic drives on the right; x < 0 is oncoming.
- `player.z` is `KR.PZ` ahead of the camera.
