# Knuckle Route

An offline motorcycle combat racer. Ten Nordic roads, nine rivals, no referees. Five are real city roads in Helsinki, Espoo, Vantaa and Tampere.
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
## Riders

Pick **Rider** on the title screen to make up to eight riders, for example one per person at home. Each rider has their own name, helmet, suit and bike (colours, designs and a trim colour), plus their own cash, upgrades and open roads. They also keep a history of their drives: every finished or wrecked race with place, time, takedowns, top speed and cash, and every free ride with distance, time and top speed. The rider page shows the totals, and the road list shows each rider's best place and time. With two or more riders, the game opens on **Who's riding?**, with the last rider already picked.

Progress is saved in the browser. `index.html` and the `dist` file may keep separate saves. A save from before riders existed becomes the first rider.

## Develop

    python3 build.py                 # rebuild dist/knuckle-route.html
    python3 test/smoke.py            # race every stage on autopilot (needs playwright)

## Free ride: Helsinki

Ride anywhere in central Helsinki (about 2.8 × 2.5 km, from Kamppi to Katajanokka and Kaivopuisto) in 3D. The buildings, their heights, the streets, tram lines, parks and the shoreline come from OpenStreetMap; `tools/fetch_city.py` baked them into `src/city_data.js` once, so it stays offline. Traffic drives the real street network. Esc opens the menu, N switches day and night. Needs WebGL 2.

## City roads

The bends of the five city stages follow the real roads (Mannerheimintie, Länsiväylä, Kehä I, Kehä III, Hervannan valtaväylä). `tools/fetch_routes.py` downloaded them once from OpenStreetMap and baked them into `src/routes.js`; the game itself stays offline. Traffic, scenery and hills are simulated.

Map data © OpenStreetMap contributors, available under the Open Database Licence (ODbL).

## Mac app

`tools/mac_app.sh` builds `Knuckle Route.app`, a native window around the game with its own icon, and installs it in `~/Applications` and on the Desktop. Quit the app first, then run it again after any change to refresh both copies. Pass folders to install elsewhere: `tools/mac_app.sh ~/Games`. It needs only the Xcode command line tools.
