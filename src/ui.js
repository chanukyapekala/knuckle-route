// Input, menus, saving and the main loop.
(() => {
  const $ = document.getElementById('ui'), fresh = () => ({ cash: 0, unlocked: 0, season: 1, best: {}, up: { engine: 0, tyres: 0, frame: 0, armour: 0 } });
  let save = fresh(); try { const s = JSON.parse(localStorage.getItem('knuckle-route')); if (s && s.up) save = { ...fresh(), ...s, up: { ...fresh().up, ...s.up } }; } catch (e) {}
  const store = () => { try { localStorage.setItem('knuckle-route', JSON.stringify(save)); } catch (e) {} };
  const keys = {}, hit = {}; let mode = 'menu', back = null;
  const ACT = { ArrowUp: 'gas', KeyW: 'gas', ArrowDown: 'brake', KeyS: 'brake', ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', Space: 'punch', KeyJ: 'punch', KeyC: 'kick', KeyK: 'kick', ShiftLeft: 'boost', ShiftRight: 'boost', KeyL: 'boost' };
  const mute = () => { const m = KR.audio.toggle(); document.querySelectorAll('[data-a=mute]').forEach(b => b.textContent = m ? 'Sound: off' : 'Sound: on'); };
  addEventListener('keydown', e => {
    if (e.metaKey || e.ctrlKey || e.altKey) return; KR.audio.init();
    if (e.code === 'KeyM' && !e.repeat) return mute();
    if (mode === 'city' && !e.repeat && e.code === 'KeyN') return KR.city.toggleNight();
    if (mode === 'race' || mode === 'city') { if ((e.code === 'Escape' || e.code === 'KeyP') && !e.repeat) return mode === 'city' ? cityMenu() : pause(); const a = ACT[e.code]; if (a) { e.preventDefault(); if (!e.repeat) hit[a] = 1; keys[a] = 1; } return; }
    if (e.code === 'Escape' && back) return back();
    const b = [...$.querySelectorAll('button:not(:disabled)')], d = { ArrowDown: 1, ArrowRight: 1, KeyS: 1, ArrowUp: -1, ArrowLeft: -1, KeyW: -1 }[e.code];
    if (d && b.length) { e.preventDefault(); b[(b.indexOf(document.activeElement) + d + b.length) % b.length].focus(); KR.audio.play('ui'); }
  });
  addEventListener('keyup', e => { const a = ACT[e.code]; if (a) keys[a] = 0; });
  addEventListener('blur', () => { for (const k in keys) keys[k] = 0; if (mode === 'race') pause(); if (mode === 'city') cityMenu(); });
  let padPrev = {};
  const input = () => {
    const i = { gas: keys.gas ? 1 : 0, brake: keys.brake ? 1 : 0, steer: (keys.r ? 1 : 0) - (keys.l ? 1 : 0), punch: hit.punch, kick: hit.kick, boost: hit.boost, boostHeld: keys.boost ? 1 : 0, tap: hit.punch };
    const pad = navigator.getGamepads && [...navigator.getGamepads()].find(p => p && p.mapping === 'standard');
    if (pad) { const B = n => pad.buttons[n].value, E = n => { const v = B(n) > .5, r = v && !padPrev[n]; padPrev[n] = v; return r; }; i.gas = Math.max(i.gas, B(7)); i.brake = Math.max(i.brake, B(6)); if (Math.abs(pad.axes[0]) > .15) i.steer = pad.axes[0]; if (E(2) || padPrev.x) { i.punch = i.tap = 1; } if (E(1)) i.kick = 1; if (E(0)) i.boost = 1; if (E(9)) mode === 'city' ? cityMenu() : pause(); if (B(0) > .5) i.boostHeld = 1; }
    for (const k in hit) hit[k] = 0; return i;
  };
  const show = (html, acts, onBack) => { $.innerHTML = html; $.className = 'on'; back = onBack || null; $.querySelectorAll('button').forEach(b => b.onclick = () => { KR.audio.init(); KR.audio.play('ui'); const [a, v] = b.dataset.a.split(':'); (a === 'mute' ? mute : acts[a])(v); }); const f = $.querySelector('button.first:not(:disabled)') || $.querySelector('button:not(:disabled)'); if (f) f.focus(); };
  const sound = () => `<button data-a="mute">${KR.audio.muted ? 'Sound: off' : 'Sound: on'}</button>`;
  // City stages are open from the start; the countryside roads still unlock in order.
  const locked = i => i > save.unlocked && !KR.STAGES[i].city, firstCity = KR.STAGES.findIndex(s => s.city);
  const demo = () => { if (!KR.G || !KR.G.demo) KR.startRace(save.unlocked < firstCity ? firstCity + Math.floor(Math.random() * (KR.STAGES.length - firstCity)) : save.unlocked % KR.STAGES.length, save, true); mode = 'menu'; KR.audio.engine(0, 0, false); KR.audio.music(0); };
  const title = () => { demo(); show(`<div class="gantry"><h1>Knuckle Route</h1><p>Ten roads. Ten bikes. No referees.</p></div>
    <nav><button class="first go" data-a="ride">Ride</button><button data-a="city">Free ride: Helsinki</button><button data-a="garage">Garage</button><button data-a="help">Controls</button>${sound()}</nav><p style="position:fixed;bottom:6px;right:10px;margin:0;font-size:12px;opacity:.7">City roads: map data © OpenStreetMap contributors</p>`, { ride: stages, city: freeRide, garage: () => garage(title), help }); };
  // Free ride: the real city map in 3D (src/city.js)
  const freeRide = () => {
    if (!KR.city.init()) return show('<section class="sign small"><h2>Free ride</h2><p>This needs WebGL 2, which this browser does not offer.</p><nav><button class="first" data-a="b">Back</button></nav></section>', { b: title }, title);
    KR.G = null; KR.city.start(); KR.city.show(true); $.className = ''; $.innerHTML = ''; back = null; mode = 'city'; for (const k in hit) hit[k] = 0;
    if (document.activeElement) document.activeElement.blur(); KR.audio.music(0);
  };
  const cityMenu = () => {
    mode = 'cityPause'; KR.audio.engine(0, 0, false);
    const res = () => { $.className = ''; $.innerHTML = ''; back = null; mode = 'city'; for (const k in hit) hit[k] = 0; };
    show(`<section class="sign small"><h2>Free ride</h2><nav><button class="first go" data-a="r">Ride on</button><button data-a="n">Day / night</button><button data-a="s">Back to the start</button>${sound()}<button data-a="q">Quit to menu</button></nav></section>`,
      { r: res, n: () => { KR.city.toggleNight(); KR.city.render(); }, s: () => { KR.city.start(); res(); }, q: () => { KR.city.show(false); mode = 'menu'; title(); } }, res);
  };
  const help = () => show(`<section class="sign"><h2>Controls</h2><dl>
    <dt>↑ ↓ or W S</dt><dd>Throttle and brake</dd><dt>← → or A D</dt><dd>Steer</dd><dt>Space</dt><dd>Punch or swing; also gets you up faster after a fall</dd><dt>C</dt><dd>Kick; shove rivals into traffic or off the road</dd><dt>Shift</dt><dd>Spend a full Nerve bar on a burst of speed</dd><dt>P or Esc</dt><dd>Pause</dd><dt>M</dt><dd>Sound on or off</dd></dl>
    <p>Nerve fills when you land hits, catch air, or slip past oncoming cars. A yellow ! means a punch is coming; steer away. Finish in the top ${KR.QUALIFY} to open the next road.</p>
    <p>Gamepad: triggers for throttle and brake, stick to steer, X punch, B kick, A nerve.</p><nav class="row"><button data-a="b">Back</button></nav></section>`, { b: title }, title);
  const stages = () => { demo(); show(`<section class="sign"><header><h2>Pick a road</h2><b>${save.cash} €${save.season > 1 ? ' · Season ' + save.season : ''}</b></header><ol>${KR.STAGES.map((s, i) => `<li><button class="${i === save.unlocked ? 'first' : ''}" data-a="go:${i}" ${locked(i) ? 'disabled' : ''}><i>${s.road}</i><span><strong>${s.name}</strong><small>${locked(i) ? 'Finish top ' + KR.QUALIFY + ' on ' + KR.STAGES[i - 1].name : s.blurb}</small></span><em>${save.best[i] ? 'Best: ' + save.best[i] : (s.route ? (Math.min(KR.ROUTES[s.route].m, s.segs) / 1000).toFixed(1) : (s.segs * KR.SEG / 60000).toFixed(0)) + ' km'}</em></button></li>`).join('')}</ol>
    <nav class="row"><button data-a="g">Garage</button><button data-a="b">Back</button></nav></section>`, { go: i => race(+i), g: () => garage(stages), b: title }, title); };
  const garage = from => { const draw = foc => { show(`<section class="sign"><header><h2>Garage</h2><b>${save.cash} €</b></header><ol>${Object.entries(KR.UPGRADES).map(([k, u]) => { const l = save.up[k], c = KR.upCost(l); return `<li><button class="${foc === k ? 'first' : ''}" data-a="buy:${k}" ${l >= KR.UP_MAX || save.cash < c ? 'disabled' : ''}><i class="pips">${'●'.repeat(l)}${'○'.repeat(KR.UP_MAX - l)}</i><span><strong>${u.name}</strong><small>${u.desc}</small></span><em>${l >= KR.UP_MAX ? 'Maxed' : c + ' €'}</em></button></li>`; }).join('')}</ol><nav class="row"><button data-a="b">Back</button></nav></section>`, { buy: k => { const c = KR.upCost(save.up[k]); if (save.cash < c) return; save.cash -= c; save.up[k]++; store(); KR.audio.play('pick'); draw(k); }, b: from }, from); }; draw(); };
  const race = i => { KR.startRace(i, save); $.className = ''; $.innerHTML = ''; back = null; mode = 'race'; for (const k in hit) hit[k] = 0; if (document.activeElement) document.activeElement.blur(); KR.audio.music(KR.STAGES[i].seed); };
  const pause = () => { mode = 'pause'; KR.audio.engine(0, 0, false); const res = () => { $.className = ''; $.innerHTML = ''; back = null; mode = 'race'; for (const k in hit) hit[k] = 0; }; show(`<section class="sign small"><h2>Paused</h2><nav><button class="first go" data-a="r">Resume</button><button data-a="again">Restart race</button>${sound()}<button data-a="q">Quit to menu</button></nav></section>`, { r: res, again: () => race(KR.G.idx), q: () => { KR.G = null; title(); } }, res); };
  const results = () => {
    const G = KR.G, fin = G.state === 'finish', ok = fin && G.place <= KR.QUALIFY, mul = 1 + G.idx * .25, prize = fin ? Math.round(KR.PRIZES[G.place - 1] * mul) : 0, ko = G.kos * 75, cost = Math.min(save.cash + prize + ko, Math.round((100 - G.player.bike) * 2) + (G.state === 'busted' ? 300 : 0)), last = G.idx === KR.STAGES.length - 1;
    save.cash += prize + ko - cost; if (fin) save.best[G.idx] = Math.min(save.best[G.idx] || 99, G.place); const won = ok && last;
    if (ok && !last) save.unlocked = Math.max(save.unlocked, G.idx + 1); if (won) save.season++; store();
    mode = 'menu'; KR.audio.engine(0, 0, false); KR.audio.music(0);
    const head = won ? 'You own the route' : ok ? 'Qualified' : fin ? 'Not quite' : G.state === 'busted' ? 'Busted' : 'Bike wrecked';
    show(`<section class="sign small"><h2>${head}</h2><dl><dt>Place</dt><dd>${fin ? G.place + ' of 10' : 'Did not finish'}</dd><dt>Prize</dt><dd>${prize} €</dd><dt>Takedowns</dt><dd>${G.kos} (${ko} €)</dd><dt>${G.state === 'busted' ? 'Fine and repairs' : 'Repairs'}</dt><dd>−${cost} €</dd><dt>Cash</dt><dd><b>${save.cash} €</b></dd></dl>
      <p>${won ? 'Season ' + save.season + ' is open; the same roads, faster riders.' : ok ? KR.STAGES[G.idx + 1].name + ' is open.' : 'You need the top ' + KR.QUALIFY + ' to open the next road.'}</p><nav>${ok && !last ? '<button class="first go" data-a="next">Next road</button>' : ''}<button class="${ok ? '' : 'first go'}" data-a="again">Race again</button><button data-a="g">Garage</button><button data-a="s">Roads</button></nav></section>`, { next: () => race(G.idx + 1), again: () => race(G.idx), g: () => garage(stages), s: stages }, stages);
  };
  let last = 0, acc = 0, edge = null, dirty = true;
  addEventListener('resize', () => { dirty = true; });
  document.addEventListener('visibilitychange', () => { if (document.hidden && mode === 'race') pause(); if (document.hidden && mode === 'city') cityMenu(); KR.audio.sleep(document.hidden); last = 0; dirty = true; });
  const frame = t => {
    requestAnimationFrame(frame); acc += Math.min(.1, (t - last) / 1000 || 0); last = t;
    if (mode === 'city' || mode === 'cityPause') {
      if (mode === 'city') while (acc >= 1 / 60) { acc -= 1 / 60; KR.city.step(input()); dirty = true; } else acc = 0;
      if (dirty) { dirty = false; KR.city.render(); } return;
    }
    if (mode !== 'pause' && KR.G) while (acc >= 1 / 60) {
      acc -= 1 / 60; dirty = true; const G = KR.G, inp = mode === 'race' ? input() : KR.autopilot(); if (mode === 'pause') break;
      KR.step(inp); if (mode === 'race') { KR.audio.engine(G.player.crash ? 0 : G.player.v, inp.gas, G.state === 'race' && !G.player.crash, G.player.boost > 0); if (G.endT > 3) { results(); break; } }
      else if (G.demo && G.endT > 2) KR.startRace(G.idx, save, true);
    } else acc = 0;
    if (dirty) { dirty = false; KR.render(); }
  };
  KR.ui = { get mode() { return mode; }, race, title, stages, garage, get save() { return save; } };
  title(); requestAnimationFrame(frame);
})();
