# Knuckle Route

An offline motorcycle combat racer. Five Nordic roads, nine rivals, no referees.
Plain JavaScript and canvas; no dependencies, no network, no asset files. All art, sound and music are generated in code.

## Play

Double-click `index.html`, or `dist/knuckle-route.html` (the same game in one file, handy to copy or share).

| Key | Action |
| --- | --- |
| ↑ ↓ or W S | Throttle, brake |
| ← → or A D | Steer |
| Space | Punch or swing a weapon; tap to get up faster after a fall |
| C | Kick |
| Shift | Spend a full Nerve bar on a speed burst |
| P or Esc | Pause |
| M | Sound on or off |

A standard gamepad works too. Finish in the top 4 to open the next road.
Progress is saved in the browser. `index.html` and the `dist` file may keep separate saves.

## Develop

    python3 build.py                 # rebuild dist/knuckle-route.html
    python3 test/smoke.py            # race every stage on autopilot (needs playwright)
