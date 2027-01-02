// Input, menus, rider profiles and their drive history, saving, and the main loop.
(() => {
  const $ = document.getElementById('ui');
  // ---- riders: each profile has its own name, look, cash, upgrades, open roads and drive history ----
  // Saved in localStorage 'knuckle-route-riders' as { cur: id, riders: [...] }. The single save from before profiles
  // ('knuckle-route') becomes the first rider on the first run, and is left where it was.
  const KEY = 'knuckle-route-riders', OLD = 'knuckle-route', COLOURS = ['helmet', 'jacket', 'bike', 'trim'], STYLES = ['helmetStyle', 'suitStyle', 'bikeStyle'];
  const fresh = () => ({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 7), name: 'Rider', made: Date.now(), look: { ...KR.PLAYER_LOOK }, cash: 0, unlocked: 0, season: 1, best: {}, bestT: {},
    up: { engine: 0, tyres: 0, frame: 0, armour: 0 }, stats: { races: 0, wins: 0, podiums: 0, kos: 0, raceSecs: 0, rides: 0, km: 0, rideSecs: 0 }, history: [] });
  const norm = r => {
    const f = fresh(), o = { ...f, ...r, look: { ...f.look, ...r.look }, up: { ...f.up, ...r.up }, stats: { ...f.stats, ...r.stats }, best: { ...r.best }, bestT: { ...r.bestT }, history: Array.isArray(r.history) ? r.history.slice(0, KR.HISTORY_MAX) : [] };
    for (const k of COLOURS) if (!/^#[0-9a-f]{6}$/i.test(o.look[k])) o.look[k] = f.look[k];
    for (const k of STYLES) if (!(o.look[k] >= 0 && o.look[k] < KR.LOOKS[k].length)) o.look[k] = f.look[k];
    o.name = String(o.name || 'Rider').slice(0, 16); return o;
  };
  const read = k => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } };
  const db = (() => {
    const d = read(KEY) || {}, list = Array.isArray(d.riders) ? d.riders.filter(r => r && typeof r === 'object') : [];
    if (!list.length) { const old = read(OLD); list.push(old && old.up ? { ...old, name: 'Rider' } : {}); }
    return { cur: d.cur, riders: list.map(norm) };
  })();
  let save = db.riders.find(r => r.id === db.cur) || db.riders[0];
  const store = () => { db.cur = save.id; try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) {} };
  store();
  const esc = t => String(t).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  const clock = s => { s = Math.round(s); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  const nth = n => n + (n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');
  const one = a => a[Math.floor(Math.random() * a.length)];
  const randomLook = () => ({ ...Object.fromEntries(COLOURS.map(k => [k, one(KR.LOOKS[k])[0]])), ...Object.fromEntries(STYLES.map(k => [k, Math.floor(Math.random() * KR.LOOKS[k].length)])) });
  const log = e => { save.history.unshift(e); if (save.history.length > KR.HISTORY_MAX) save.history.length = KR.HISTORY_MAX; };
  // The free ride in progress. Its entry is written whenever the ride menu opens (Esc, losing focus, closing the page), so a ride is never lost.
  let ride = null;
  const logRide = () => {
    const s = KR.city.state; if (!ride || !s || s.km < .05) return;
    const st = save.stats; if (!ride.e) { ride.e = { at: ride.at, kind: 'ride' }; log(ride.e); st.rides++; }
    st.km += s.km - ride.km; st.rideSecs += s.t - ride.secs; ride.km = s.km; ride.secs = s.t;
    Object.assign(ride.e, { km: +s.km.toFixed(2), secs: Math.round(s.t), top: Math.round(s.top * 3.6), bumps: s.bumps, splash: s.splash }); store();
  };
  const newRide = () => { ride = { at: Date.now(), km: 0, secs: 0, e: null }; };

  const keys = {}, hit = {}; let mode = 'menu', back = null;
  const ACT = { ArrowUp: 'gas', KeyW: 'gas', ArrowDown: 'brake', KeyS: 'brake', ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', Space: 'punch', KeyJ: 'punch', KeyC: 'kick', KeyK: 'kick', ShiftLeft: 'boost', ShiftRight: 'boost', KeyL: 'boost' };
  const mute = () => { const m = KR.audio.toggle(); document.querySelectorAll('[data-a=mute]').forEach(b => b.textContent = m ? 'Sound: off' : 'Sound: on'); };
  addEventListener('keydown', e => {
    if (e.metaKey || e.ctrlKey || e.altKey) return; KR.audio.init();
    if (e.target.tagName === 'INPUT') { // typing a name: keep the game keys out of it
      if (e.code === 'Enter' || e.code === 'ArrowDown') { e.preventDefault(); const f = $.querySelector('.pick .sel'); f ? f.focus() : e.target.blur(); } else if (e.code === 'Escape') e.target.blur();
      return;
    }
    if (e.code === 'KeyM' && !e.repeat) return mute();
    if (mode === 'city' && !e.repeat && e.code === 'KeyN') return KR.city.toggleNight();
    if (mode === 'race' || mode === 'city') { if ((e.code === 'Escape' || e.code === 'KeyP') && !e.repeat) return mode === 'city' ? cityMenu() : pause(); const a = ACT[e.code]; if (a) { e.preventDefault(); if (!e.repeat) hit[a] = 1; keys[a] = 1; } return; }
    if (e.code === 'Escape' && back) return back();
    const b = [...$.querySelectorAll('button:not(:disabled)')], d = { ArrowDown: 1, ArrowRight: 1, KeyS: 1, ArrowUp: -1, ArrowLeft: -1, KeyW: -1 }[e.code];
    // In the look editor, up and down jump between rows of swatches; left and right step through a row
    const row = document.activeElement && document.activeElement.closest('.pick');
    if (d && row && /Up|Down|KeyW|KeyS/.test(e.code)) {
      const rows = [...$.querySelectorAll('.looks input, .pick, .sign > nav')], t = rows[rows.indexOf(row) + d];
      if (t) { e.preventDefault(); (t.matches('input') ? t : t.querySelector('.sel') || t.querySelector('button:not(:disabled)')).focus(); KR.audio.play('ui'); return; }
    }
    if (d && b.length) { e.preventDefault(); b[(b.indexOf(document.activeElement) + d + b.length) % b.length].focus(); KR.audio.play('ui'); }
  });
  addEventListener('keyup', e => { const a = ACT[e.code]; if (a) keys[a] = 0; });
  addEventListener('blur', () => { for (const k in keys) keys[k] = 0; if (mode === 'race') pause(); if (mode === 'city') cityMenu(); });
  addEventListener('pagehide', () => { if (mode === 'city') logRide(); });
  let padPrev = {};
  const input = () => {
    const i = { gas: keys.gas ? 1 : 0, brake: keys.brake ? 1 : 0, steer: (keys.r ? 1 : 0) - (keys.l ? 1 : 0), punch: hit.punch, kick: hit.kick, boost: hit.boost, boostHeld: keys.boost ? 1 : 0, tap: hit.punch };
    const pad = navigator.getGamepads && [...navigator.getGamepads()].find(p => p && p.mapping === 'standard');
    if (pad) { const B = n => pad.buttons[n].value, E = n => { const v = B(n) > .5, r = v && !padPrev[n]; padPrev[n] = v; return r; }; i.gas = Math.max(i.gas, B(7)); i.brake = Math.max(i.brake, B(6)); if (Math.abs(pad.axes[0]) > .15) i.steer = pad.axes[0]; if (E(2) || padPrev.x) { i.punch = i.tap = 1; } if (E(1)) i.kick = 1; if (E(0)) i.boost = 1; if (E(9)) mode === 'city' ? cityMenu() : pause(); if (B(0) > .5) i.boostHeld = 1; }
    for (const k in hit) hit[k] = 0; return i;
  };
  // The rider preview: the rider sprite from behind, swaying gently, redrawn until its screen closes
  const preview = () => {
    const cv = $.querySelector('canvas.preview'); if (!cv) return;
    const g = cv.getContext('2d'), t0 = performance.now(), k = (cv.height - 40) / 110;
    const draw = t => { if (!cv.isConnected) return; const s = (t - t0) / 1000; g.clearRect(0, 0, cv.width, cv.height); KR.sprites.rider(g, cv.width / 2, cv.height - 18, k, save.look, { lean: Math.sin(s * 1.4) * .2, t: s }); requestAnimationFrame(draw); };
    requestAnimationFrame(draw);
  };
  const show = (html, acts, onBack) => { $.innerHTML = html; $.className = 'on'; back = onBack || null; $.querySelectorAll('button').forEach(b => b.onclick = () => { KR.audio.init(); KR.audio.play('ui'); const [a, v] = b.dataset.a.split(':'); (a === 'mute' ? mute : acts[a])(v); }); const f = $.querySelector('button.first:not(:disabled)') || $.querySelector('button:not(:disabled)'); if (f) f.focus(); preview(); };
  const sound = () => `<button data-a="mute">${KR.audio.muted ? 'Sound: off' : 'Sound: on'}</button>`;
  // City stages are open from the start; the countryside roads still unlock in order.
  const locked = i => i > save.unlocked && !KR.STAGES[i].city, firstCity = KR.STAGES.findIndex(s => s.city);
  const demo = () => { if (!KR.G || !KR.G.demo) KR.startRace(save.unlocked < firstCity ? firstCity + Math.floor(Math.random() * (KR.STAGES.length - firstCity)) : save.unlocked % KR.STAGES.length, save, true); mode = 'menu'; KR.audio.engine(0, 0, false); KR.audio.music(0); };
  const title = () => { demo(); show(`<div class="gantry"><h1>Knuckle Route</h1><p>Ten roads. Ten bikes. No referees.</p></div>
    <nav><button class="first go" data-a="ride">Ride</button><button data-a="city">Free ride: Helsinki</button><button data-a="garage">Garage</button><button data-a="rider">Rider: ${esc(save.name)}</button><button data-a="help">Controls</button>${sound()}</nav><p style="position:fixed;bottom:6px;right:10px;margin:0;font-size:12px;opacity:.7">City roads: map data © OpenStreetMap contributors</p>`, { ride: stages, city: freeRide, garage: () => garage(title), rider: profile, help }); };
  // ---- rider screens ----
  const hours = s => s >= 3600 ? Math.floor(s / 3600) + ' h ' + Math.floor(s % 3600 / 60) + ' min' : Math.round(s / 60) + ' min';
  const profile = () => {
    demo(); const st = save.stats;
    show(`<section class="sign"><header><h2>${esc(save.name)}</h2><b>${save.cash} €${save.season > 1 ? ' · Season ' + save.season : ''}</b></header>
      <div class="rider"><canvas class="preview" width="360" height="440"></canvas><dl>
      <dt>Races</dt><dd>${st.races}</dd><dt>Wins</dt><dd>${st.wins}</dd><dt>Podiums</dt><dd>${st.podiums}</dd><dt>Takedowns</dt><dd>${st.kos}</dd>
      <dt>Free ride</dt><dd>${st.km.toFixed(1)} km in ${st.rides} ride${st.rides === 1 ? '' : 's'}</dd><dt>On the bike</dt><dd>${hours(st.raceSecs + st.rideSecs)}</dd>
      <dt>Riding since</dt><dd>${new Date(save.made).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}</dd></dl></div>
      <nav class="row"><button class="first" data-a="look">Change look</button><button data-a="hist">History</button><button data-a="sw">Switch rider</button><button data-a="b">Back</button></nav></section>`,
    { look: () => editor(profile), hist: () => drives(0), sw: riders, b: title }, title);
  };
  const chip = L => `<i class="chip">${[L.helmet, L.jacket, L.bike].map(c => `<b style="background:${c}"></b>`).join('')}</i>`;
  // One button per rider; em says what the right column shows for each
  const riderList = em => `<ol>${db.riders.map(r => `<li><button class="${r === save ? 'first' : ''}" data-a="pick:${r.id}">${chip(r.look)}<span><strong>${esc(r.name)}</strong><small>Season ${r.season} · ${r.cash} € · ${r.stats.races + r.stats.rides} drives</small></span><em>${em(r)}</em></button></li>`).join('')}</ol>`;
  const full = () => db.riders.length >= KR.MAX_RIDERS;
  const pickRider = (id, then) => { save = db.riders.find(r => r.id === id) || save; store(); KR.G = null; then(); };
  const addRider = then => { if (full()) return; save = norm({ name: 'Rider ' + (db.riders.length + 1), look: randomLook() }); db.riders.push(save); store(); KR.G = null; editor(then, true); };
  // At launch, with two or more riders: pick who is riding. The last rider is preselected, so Enter goes straight on.
  const who = () => {
    demo(); const last = r => r.history[0] ? 'Last drive ' + new Date(r.history[0].at).toLocaleDateString(undefined, { day: 'numeric', month: 'short' }) : 'No drives yet';
    show(`<section class="sign"><header><h2>Who's riding?</h2></header>${riderList(last)}
      <nav class="row"><button data-a="add" ${full() ? 'disabled' : ''}>New rider</button></nav></section>`,
    { pick: id => pickRider(id, title), add: () => addRider(title) }, title);
  };
  const riders = () => {
    demo();
    show(`<section class="sign"><header><h2>Riders</h2><b>${db.riders.length} of ${KR.MAX_RIDERS}</b></header>${riderList(r => r === save ? 'Riding' : '')}
      <nav class="row"><button data-a="add" ${full() ? 'disabled' : ''}>New rider</button><button data-a="del" ${db.riders.length < 2 ? 'disabled' : ''}>Delete ${esc(save.name)}</button><button data-a="b">Back</button></nav></section>`,
    { pick: id => pickRider(id, profile), add: () => addRider(profile),
      del: () => show(`<section class="sign small"><h2>Delete ${esc(save.name)}?</h2><p>Their cash, upgrades, open roads and all ${save.stats.races + save.stats.rides} drives go with them. This cannot be undone.</p>
        <nav><button class="first" data-a="keep">Keep ${esc(save.name)}</button><button data-a="del">Delete</button></nav></section>`,
        { keep: riders, del: () => { db.riders = db.riders.filter(r => r !== save); save = db.riders[0]; store(); KR.G = null; riders(); } }, riders),
      b: profile }, profile);
  };
  const PART = { helmet: 'Helmet', jacket: 'Suit', bike: 'Bike', trim: 'Stripes' };
  const editor = (from, isNew) => {
    const L = save.look, X = KR.LOOKS;
    const sw = (k, foc) => X[k].map(([c, n], i) => `<button class="sw${L[k] === c ? ' sel' : ''}${foc === k + '.' + i ? ' first' : ''}" style="background:${c}" data-a="set:${k}.${i}" title="${n}" aria-label="${PART[k]}: ${n}"></button>`).join('');
    const ds = (k, foc) => X[k].map((n, i) => `<button class="ds${L[k] === i ? ' sel' : ''}${foc === k + '.' + i ? ' first' : ''}" data-a="set:${k}.${i}">${n}</button>`).join('');
    const draw = foc => {
      show(`<section class="sign"><header><h2>${isNew ? 'New rider' : 'Change look'}</h2></header><div class="rider"><canvas class="preview" width="360" height="440"></canvas><div class="looks">
        <label>Name <input data-k="name" maxlength="16" value="${esc(save.name)}" autocomplete="off" spellcheck="false"></label>
        <h3>Helmet</h3><div class="pick">${sw('helmet', foc)}</div><div class="pick">${ds('helmetStyle', foc)}</div>
        <h3>Suit</h3><div class="pick">${sw('jacket', foc)}</div><div class="pick">${ds('suitStyle', foc)}</div>
        <h3>Bike</h3><div class="pick">${sw('bike', foc)}</div><div class="pick">${ds('bikeStyle', foc)}</div>
        <h3>Stripes and trim</h3><div class="pick">${sw('trim', foc)}</div></div></div>
        <nav class="row"><button class="${foc ? '' : 'first '}go" data-a="done">Done</button><button class="${foc === 'rnd' ? 'first' : ''}" data-a="rnd">Surprise me</button></nav></section>`,
      { set: v => { const [k, i] = v.split('.'); L[k] = STYLES.includes(k) ? +i : X[k][i][0]; store(); draw(v); }, rnd: () => { Object.assign(L, randomLook()); store(); draw('rnd'); }, done: from }, from);
      const inp = $.querySelector('input[data-k=name]');
      inp.oninput = () => { const v = inp.value.trim(); if (v) { save.name = v.slice(0, 16); store(); } };
      if (isNew && !foc) { inp.focus(); inp.select(); }
    };
    draw();
  };
  const drives = (page, foc) => {
    const H = save.history, N = 8, pages = Math.max(1, Math.ceil(H.length / N)), total = save.stats.races + save.stats.rides; page = Math.max(0, Math.min(page, pages - 1));
    const row = e => {
      const d = new Date(e.at), when = d.toLocaleDateString(undefined, { day: 'numeric', month: 'short' }) + '<br>' + d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
      const [what, how, cash] = e.kind === 'ride'
        ? ['Free ride: Helsinki', `${e.km.toFixed(1)} km · ${clock(e.secs)} · top ${e.top} km/h${e.bumps ? ` · ${e.bumps} wall${e.bumps === 1 ? '' : 's'}` : ''}${e.splash ? ` · ${e.splash}× in the sea` : ''}`, '']
        : [esc(e.name) + (e.season > 1 ? ' · Season ' + e.season : ''), `${e.result === 'finish' ? nth(e.place) + ' of 10' : e.result === 'busted' ? 'Busted' : 'Bike wrecked'} · ${clock(e.secs)} · ${e.kos} takedown${e.kos === 1 ? '' : 's'} · top ${e.top} km/h`, (e.cash < 0 ? '−' : '+') + Math.abs(e.cash) + ' €'];
      return `<li><i>${when}</i><span><strong>${what}</strong><small>${how}</small></span><em>${cash}</em></li>`;
    };
    show(`<section class="sign"><header><h2>History</h2><b>${esc(save.name)}</b></header>
      ${H.length ? `<ol class="log">${H.slice(page * N, page * N + N).map(row).join('')}</ol><p>Drives ${page * N + 1} to ${Math.min(H.length, page * N + N)} of ${H.length}, newest first.${total > H.length ? ` The ${KR.HISTORY_MAX} latest are kept; the totals count all ${total}.` : ''}</p>`
        : '<p>No drives yet. Race a road or take a free ride and it shows up here.</p>'}
      <nav class="row"><button data-a="newer" class="${foc === 'newer' ? 'first' : ''}" ${page ? '' : 'disabled'}>Newer</button><button data-a="older" class="${foc === 'older' ? 'first' : ''}" ${page < pages - 1 ? '' : 'disabled'}>Older</button><button class="${foc ? '' : 'first'}" data-a="b">Back</button></nav></section>`,
    { newer: () => drives(page - 1, 'newer'), older: () => drives(page + 1, 'older'), b: profile }, profile);
  };
  // Free ride: the real city map in 3D (src/city.js)
  const freeRide = () => {
    if (!KR.city.init()) return show('<section class="sign small"><h2>Free ride</h2><p>This needs WebGL 2, which this browser does not offer.</p><nav><button class="first" data-a="b">Back</button></nav></section>', { b: title }, title);
    KR.G = null; KR.city.start(save.look); newRide(); KR.city.show(true); $.className = ''; $.innerHTML = ''; back = null; mode = 'city'; for (const k in hit) hit[k] = 0;
    if (document.activeElement) document.activeElement.blur(); KR.audio.music(0);
  };
  const cityMenu = () => {
    mode = 'cityPause'; KR.audio.engine(0, 0, false); logRide();
    const res = () => { $.className = ''; $.innerHTML = ''; back = null; mode = 'city'; for (const k in hit) hit[k] = 0; };
    show(`<section class="sign small"><h2>Free ride</h2><nav><button class="first go" data-a="r">Ride on</button><button data-a="n">Day / night</button><button data-a="s">Back to the start</button>${sound()}<button data-a="q">Quit to menu</button></nav></section>`,
      { r: res, n: () => { KR.city.toggleNight(); KR.city.render(); }, s: () => { KR.city.start(save.look); newRide(); res(); }, q: () => { ride = null; KR.city.show(false); mode = 'menu'; title(); } }, res);
  };
  const help = () => show(`<section class="sign"><h2>Controls</h2><dl>
    <dt>↑ ↓ or W S</dt><dd>Throttle and brake</dd><dt>← → or A D</dt><dd>Steer</dd><dt>Space</dt><dd>Punch or swing; also gets you up faster after a fall</dd><dt>C</dt><dd>Kick; shove rivals into traffic or off the road</dd><dt>Shift</dt><dd>Spend a full Nerve bar on a burst of speed</dd><dt>P or Esc</dt><dd>Pause</dd><dt>M</dt><dd>Sound on or off</dd></dl>
    <p>Nerve fills when you land hits, catch air, or slip past oncoming cars. A yellow ! means a punch is coming; steer away. Finish in the top ${KR.QUALIFY} to open the next road.</p>
    <p>Gamepad: triggers for throttle and brake, stick to steer, X punch, B kick, A nerve.</p><nav class="row"><button data-a="b">Back</button></nav></section>`, { b: title }, title);
  const stages = () => { demo(); show(`<section class="sign"><header><h2>Pick a road</h2><b>${save.cash} €${save.season > 1 ? ' · Season ' + save.season : ''}</b></header><ol>${KR.STAGES.map((s, i) => `<li><button class="${i === save.unlocked ? 'first' : ''}" data-a="go:${i}" ${locked(i) ? 'disabled' : ''}><i>${s.road}</i><span><strong>${s.name}</strong><small>${locked(i) ? 'Finish top ' + KR.QUALIFY + ' on ' + KR.STAGES[i - 1].name : s.blurb}</small></span><em>${save.best[i] ? 'Best: ' + nth(save.best[i]) + (save.bestT[i] ? ' · ' + clock(save.bestT[i]) : '') : (s.route ? (Math.min(KR.ROUTES[s.route].m, s.segs) / 1000).toFixed(1) : (s.segs * KR.SEG / 60000).toFixed(0)) + ' km'}</em></button></li>`).join('')}</ol>
    <nav class="row"><button data-a="g">Garage</button><button data-a="b">Back</button></nav></section>`, { go: i => race(+i), g: () => garage(stages), b: title }, title); };
  const garage = from => { const draw = foc => { show(`<section class="sign"><header><h2>Garage</h2><b>${save.cash} €</b></header><ol>${Object.entries(KR.UPGRADES).map(([k, u]) => { const l = save.up[k], c = KR.upCost(l); return `<li><button class="${foc === k ? 'first' : ''}" data-a="buy:${k}" ${l >= KR.UP_MAX || save.cash < c ? 'disabled' : ''}><i class="pips">${'●'.repeat(l)}${'○'.repeat(KR.UP_MAX - l)}</i><span><strong>${u.name}</strong><small>${u.desc}</small></span><em>${l >= KR.UP_MAX ? 'Maxed' : c + ' €'}</em></button></li>`; }).join('')}</ol><nav class="row"><button data-a="b">Back</button></nav></section>`, { buy: k => { const c = KR.upCost(save.up[k]); if (save.cash < c) return; save.cash -= c; save.up[k]++; store(); KR.audio.play('pick'); draw(k); }, b: from }, from); }; draw(); };
  const race = i => { KR.startRace(i, save); $.className = ''; $.innerHTML = ''; back = null; mode = 'race'; for (const k in hit) hit[k] = 0; if (document.activeElement) document.activeElement.blur(); KR.audio.music(KR.STAGES[i].seed); };
  const pause = () => { mode = 'pause'; KR.audio.engine(0, 0, false); const res = () => { $.className = ''; $.innerHTML = ''; back = null; mode = 'race'; for (const k in hit) hit[k] = 0; }; show(`<section class="sign small"><h2>Paused</h2><nav><button class="first go" data-a="r">Resume</button><button data-a="again">Restart race</button>${sound()}<button data-a="q">Quit to menu</button></nav></section>`, { r: res, again: () => race(KR.G.idx), q: () => { KR.G = null; title(); } }, res); };
  const results = () => {
    const G = KR.G, fin = G.state === 'finish', ok = fin && G.place <= KR.QUALIFY, mul = 1 + G.idx * .25, prize = fin ? Math.round(KR.PRIZES[G.place - 1] * mul) : 0, ko = G.kos * 75, cost = Math.min(save.cash + prize + ko, Math.round((100 - G.player.bike) * 2) + (G.state === 'busted' ? 300 : 0)), last = G.idx === KR.STAGES.length - 1;
    // the race goes into the rider's history; G.t keeps counting after the end, G.endT counts only the time since
    const secs = G.t - G.endT, pb = fin && !(save.bestT[G.idx] <= secs), st = save.stats;
    st.races++; st.kos += G.kos; st.raceSecs += secs; if (fin && G.place === 1) st.wins++; if (fin && G.place <= 3) st.podiums++; if (pb) save.bestT[G.idx] = Math.round(secs * 10) / 10;
    log({ at: Date.now(), kind: 'race', stage: G.idx, name: G.st.name, result: G.state, place: fin ? G.place : 0, secs: Math.round(secs * 10) / 10, kos: G.kos, cash: prize + ko - cost, top: Math.round(G.top / 60), season: save.season });
    save.cash += prize + ko - cost; if (fin) save.best[G.idx] = Math.min(save.best[G.idx] || 99, G.place); const won = ok && last;
    if (ok && !last) save.unlocked = Math.max(save.unlocked, G.idx + 1); if (won) save.season++; store();
    mode = 'menu'; KR.audio.engine(0, 0, false); KR.audio.music(0);
    const head = won ? 'You own the route' : ok ? 'Qualified' : fin ? 'Not quite' : G.state === 'busted' ? 'Busted' : 'Bike wrecked';
    show(`<section class="sign small"><h2>${head}</h2><dl><dt>Place</dt><dd>${fin ? G.place + ' of 10' : 'Did not finish'}</dd>${fin ? `<dt>Time</dt><dd>${clock(secs)}${pb ? ' · <b>Best time</b>' : ''}</dd>` : ''}<dt>Prize</dt><dd>${prize} €</dd><dt>Takedowns</dt><dd>${G.kos} (${ko} €)</dd><dt>${G.state === 'busted' ? 'Fine and repairs' : 'Repairs'}</dt><dd>−${cost} €</dd><dt>Cash</dt><dd><b>${save.cash} €</b></dd></dl>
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
  KR.ui = { get mode() { return mode; }, race, title, stages, garage, profile, riders, drives, who, get save() { return save; }, get profiles() { return db.riders; } };
  db.riders.length > 1 ? who() : title(); requestAnimationFrame(frame);
})();
