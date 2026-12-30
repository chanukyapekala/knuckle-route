#!/usr/bin/env python3
"""Loads the built file offline, races every stage on autopilot, checks for errors and network use.

Needs: pip install playwright && playwright install chromium
Run:   python3 build.py && python3 test/smoke.py [screenshot_dir]
"""
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright

game = (Path(__file__).parent.parent / "dist" / "knuckle-route.html").resolve().as_uri()
shots = Path(sys.argv[1]) if len(sys.argv) > 1 else None
SIM = """([i, up]) => {
  const s = {season: 1, up: {engine: up, tyres: up, frame: up, armour: up}};
  const G = KR.startRace(i, s); let steps = 0, falls = 0, was = false, air = 0, hits = 0;
  while (G.endT < .1 && steps < 60 * 400) { KR.step(KR.autopilot()); steps++; const c = !!G.player.crash; if (c && !was) falls++; was = c; air = Math.max(air, G.player.air);
    if (!isFinite(G.player.x + G.player.z + G.player.v)) throw Error('NaN state'); }
  return {stage: G.st.name, state: G.state, place: G.place, secs: Math.round(steps / 60), falls, kos: G.kos, hp: Math.round(G.player.hp), bike: Math.round(G.player.bike), air: Math.round(air)};
}"""
with sync_playwright() as p:
    page = p.chromium.launch(args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"]).new_page(viewport={"width": 1280, "height": 720})
    errors, requests = [], []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
    page.on("request", lambda r: requests.append(r.url) if not r.url.startswith(("file:", "data:")) else None)
    page.goto(game)
    page.wait_for_timeout(800)
    for up in (0, 2):
        for i in range(page.evaluate("KR.STAGES.length")):
            r = page.evaluate(SIM, [i, up])
            print(f"upgrades={up}", r)
            assert r["state"] in ("finish", "wrecked", "busted"), r
    # Free ride: build the 3D city, ride for 20 s along Mannerheimintie, draw a few frames
    assert page.evaluate("KR.city.init()"), "WebGL 2 unavailable"
    page.evaluate("KR.city.start(); KR.city.show(true)")
    r = page.evaluate("""() => { for (let i = 0; i < 60 * 20; i++) { KR.city.step({gas: 1, brake: 0, steer: 0, boostHeld: 0}); if (i % 300 === 0) KR.city.render(); }
      const s = KR.city.state; if (!isFinite(s.x + s.n + s.v + s.h)) throw Error('NaN city state');
      return {street: s.street, km: +s.km.toFixed(2), kmh: Math.round(s.v * 3.6), bumps: s.bumps, splash: s.splash, cars: s.cars.length, ...KR.city.stats()}; }""")
    print("free ride", r)
    assert r["cars"] > 20 and r["km"] > .1, r
    if shots:
        page.screenshot(path=str(shots / "free-ride.png"))
    assert not errors, errors
    assert not requests, requests
    print("OK: no errors, no network requests")
