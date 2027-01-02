#!/usr/bin/env python3
"""Loads the built file offline, races every stage on autopilot, tries rider profiles, checks for errors and network use.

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
    # A save from before rider profiles becomes the first rider
    page.evaluate("""localStorage.removeItem('knuckle-route-riders');
      localStorage.setItem('knuckle-route', JSON.stringify({cash: 1234, unlocked: 2, season: 1, best: {0: 2}, up: {engine: 2, tyres: 1, frame: 0, armour: 0}}))""")
    page.reload()
    page.wait_for_timeout(800)
    r = page.evaluate("({name: KR.ui.save.name, cash: KR.ui.save.cash, engine: KR.ui.save.up.engine, riders: KR.ui.profiles.length})")
    print("migrated", r)
    assert r == {"name": "Rider", "cash": 1234, "engine": 2, "riders": 1}, r
    assert page.locator("[data-a=ride]").count() == 1, "one rider should start on the title screen"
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
    # Every helmet, suit and bike design draws, in the race sprite and the free ride model
    page.evaluate("""() => { const g = document.createElement('canvas').getContext('2d');
      for (let h = 0; h < 4; h++) for (let s = 0; s < 4; s++) for (let b = 0; b < 4; b++) { const L = {...KR.PLAYER_LOOK, helmetStyle: h, suitStyle: s, bikeStyle: b};
        KR.sprites.rider(g, 60, 120, 1, L, {lean: .3, t: 1}); KR.sprites.fallen(g, 60, 120, 1, L, .5); }
      for (let b = 0; b < 4; b++) { KR.city.start({...KR.PLAYER_LOOK, helmetStyle: b, suitStyle: b, bikeStyle: b}); KR.city.render(); } }""")
    # Rider profiles, through the menus: make a rider and dress them. Typing M, S and W in the name must not reach the game keys.
    page.evaluate("KR.city.show(false); KR.ui.title()")
    for a in ("rider", "sw", "add"):
        page.click(f"[data-a={a}]")
    page.keyboard.type("Mika Swan")
    for v in ("helmet.3", "helmetStyle.3", "jacket.6", "suitStyle.2", "bike.4", "bikeStyle.3", "trim.1"):
        page.click(f"[data-a='set:{v}']")
    if shots:
        page.screenshot(path=str(shots / "rider-look.png"))
    page.click("[data-a=done]")
    r = page.evaluate("({name: KR.ui.save.name, look: KR.ui.save.look, riders: KR.ui.profiles.length, muted: KR.audio.muted, cash: KR.ui.save.cash})")
    print("new rider", r)
    assert r["name"] == "Mika Swan" and r["riders"] == 2 and not r["muted"] and r["cash"] == 0, r
    assert r["look"] == {"helmet": "#ffc81e", "helmetStyle": 3, "jacket": "#6b3fa0", "suitStyle": 2, "bike": "#f2c230", "bikeStyle": 3, "trim": "#16181d"}, r
    # A race goes into the history: run it on autopilot, then let the main loop show the results
    page.evaluate("KR.ui.race(0)")
    assert page.evaluate("KR.G.player.look === KR.ui.save.look"), "race does not use the rider's look"
    page.evaluate("() => { const G = KR.G; for (let i = 0; i < 60 * 500 && G.endT < 3; i++) KR.step(KR.autopilot()); }")
    page.wait_for_timeout(400)
    r = page.evaluate("({mode: KR.ui.mode, h: KR.ui.save.history[0], st: KR.ui.save.stats})")
    print("race logged", r["h"])
    assert r["mode"] == "menu" and r["h"]["kind"] == "race" and r["h"]["name"] == "Harbour Run" and r["h"]["secs"] > 10 and r["h"]["top"] > 50 and r["st"]["races"] == 1, r
    # A free ride goes into the history when its menu opens
    page.evaluate("KR.ui.title()")
    page.click("[data-a=city]")
    page.evaluate("() => { for (let i = 0; i < 60 * 15; i++) KR.city.step({gas: 1, brake: 0, steer: 0, boostHeld: 0}); }")
    page.keyboard.press("Escape")
    page.click("[data-a=q]")
    r = page.evaluate("({h: KR.ui.save.history[0], n: KR.ui.save.history.length, st: KR.ui.save.stats})")
    print("ride logged", r["h"])
    assert r["n"] == 2 and r["h"]["kind"] == "ride" and r["h"]["km"] > .1 and r["st"]["rides"] == 1 and abs(r["st"]["km"] - r["h"]["km"]) < .01, r
    page.click("[data-a=rider]")
    page.click("[data-a=hist]")
    assert page.locator("ol.log li").count() == 2
    if shots:
        page.screenshot(path=str(shots / "rider-history.png"))
    # Riders and their history survive a reload; switching and deleting riders works
    page.reload()
    page.wait_for_timeout(800)
    r = page.evaluate("({name: KR.ui.save.name, n: KR.ui.save.history.length, riders: KR.ui.profiles.map(p => p.name), head: document.querySelector('#ui h2').textContent})")
    assert r == {"name": "Mika Swan", "n": 2, "riders": ["Rider", "Mika Swan"], "head": "Who's riding?"}, r
    if shots:
        page.screenshot(path=str(shots / "whos-riding.png"))
    page.keyboard.press("Enter")  # the last rider is preselected
    assert page.evaluate("KR.ui.save.name") == "Mika Swan" and page.locator("[data-a=ride]").count() == 1
    for a in ("rider", "sw", "del", "del"):
        page.click(f"[data-a={a}]")
    r = page.evaluate("({name: KR.ui.save.name, cash: KR.ui.save.cash, riders: KR.ui.profiles.length})")
    print("after delete", r)
    assert r == {"name": "Rider", "cash": 1234, "riders": 1}, r
    assert not errors, errors
    assert not requests, requests
    print("OK: no errors, no network requests")
