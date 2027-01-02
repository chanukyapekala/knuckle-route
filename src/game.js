// Race simulation. No drawing here. KR.G is the live race state, stepped at a fixed 60 Hz.
(() => {
  const { SEG, ROAD, clamp, lerp } = KR, DT = 1 / 60, PZ = 1000; // PZ: player distance ahead of camera
  KR.PZ = PZ;
  const snd = n => { if (KR.G && !KR.G.demo) KR.audio.play(n); };
  const rnd = (a, b) => a + Math.random() * (b - a);
  const segAt = z => KR.G.track.segs[clamp(Math.floor(z / SEG), 0, KR.G.track.segs.length - 1)];
  const ground = z => { const s = segAt(z); return lerp(s.y1, s.y2, clamp(z / SEG - s.i, 0, 1)); };
  KR.segAt = segAt; KR.ground = ground;

  const mkRider = (o) => ({ kind: 'rider', v: 0, push: 0, lean: 0, att: null, cd: rnd(1, 3), crash: null, inv: 0, weapon: null, uses: 0, hp: 100, max: 100, air: 0, lane: o.x, laneT: 0, ...o });

  KR.startRace = (idx, save, demo) => {
    const st = KR.STAGES[idx], up = save.up, track = KR.buildTrack(st), season = 1 + (save.season - 1) * .05;
    const riders = KR.RIVALS.map((r, i) => mkRider({ look: r, name: r.name, skill: r.skill, aggr: r.aggr, z: PZ + 2600 - i * 260 + 200, x: i % 2 ? .45 : -.05, hp: r.hp || 100, max: r.hp || 100, weapon: r.weapon || null, uses: 99 }));
    const player = mkRider({ look: save.look || KR.PLAYER_LOOK, name: 'You', isPlayer: true, z: PZ, x: .2, skill: 1, aggr: 0, bike: 100, nerve: .3, boost: 0, y: 0, vy: 0 });
    KR.G = {
      idx, st, track, riders: [player, ...riders], player, cars: [], fx: [], texts: [], demo: !!demo, t: 0, countdown: demo ? 0 : 3.6, state: 'race', shake: 0, sky: 0, spin: 0,
      vmax: 10200 + up.engine * 620, acc: 4200 + up.engine * 420, gripK: st.grip * (1 + up.tyres * .11), frameK: 1 - up.frame * .15, armourK: 1 - up.armour * .13,
      pace: st.pace * season, kos: 0, patrolT: 14, patrol: null, hold: 0, dropped: new Set(), endT: 0, place: 10, top: 0,
    };
    KR.sprites.build(st); KR.onStage && KR.onStage(st);
    player.y = ground(player.z);
    return KR.G;
  };
  const say = (txt, col = '#ffffff', big) => { const G = KR.G; if (G.demo) return; G.texts = G.texts.filter(t => t.t < .9).slice(-2); G.texts.push({ txt, col, big, t: 0 }); };
  const spark = (z, x, h, n, col, sp = 1) => { const G = KR.G; for (let i = 0; i < n && G.fx.length < 220; i++) G.fx.push({ z: z + rnd(-40, 40), x, h, vx: rnd(-.7, .7) * sp, vh: rnd(100, 900) * sp, vz: rnd(-800, 800), col, t: rnd(.3, .7), r: rnd(8, 26) }); };

  const crash = (r, why) => {
    const G = KR.G; if (r.crash || r.inv > 0) return;
    r.crash = { t: 0, dur: r.isPlayer ? 3 : 4 }; r.att = null; spark(r.z, r.x, 120, 26, '#ffb347', 1.4);
    if (r.isPlayer) {
      const hard = r.v / 12000; r.bike -= (10 + 16 * hard) * G.frameK; r.hp -= 12 * G.armourK; r.boost = 0; r.nerve = 0; G.shake = 1; snd('crash'); say(why || 'DOWN!', '#ffc81e', true);
      if (r.weapon) { r.weapon = null; }
      if (r.bike <= 0) { r.bike = 0; r.crash.dur = 99; end('wrecked'); }
    } else if (Math.abs(r.z - G.player.z) < 9000) snd('crash');
  };
  const knockout = (t, by) => {
    const G = KR.G; crash(t, 'KNOCKED OFF!');
    if (by && by.isPlayer) { G.kos++; by.nerve = 1; say(t.patrol ? 'PATROL DOWN' : t.name.toUpperCase() + ' IS DOWN  +75 €', '#7dff9a', true); }
  };
  const RANGE = .4;
  const attack = (r, side, type) => {
    if (r.att || r.crash || r.air > 60) return;
    const p = r.isPlayer; r.att = { side, type, t: 0, hitT: p ? .1 : .42, dur: p ? .32 : .68, done: false, ext: 0, wind: 0 };
    if (p) snd('swing');
  };
  const stepAttack = r => {
    const a = r.att, G = KR.G; if (!a) return; a.t += DT;
    a.ext = a.t < a.hitT ? (a.t / a.hitT) ** (r.isPlayer ? 1 : 5) : Math.max(0, 1 - (a.t - a.hitT) / (a.dur - a.hitT)); a.wind = a.t < a.hitT ? Math.sin(a.t / a.hitT * Math.PI) : 0;
    if (!a.done && a.t >= a.hitT) {
      a.done = true; const W = a.type === 'punch' && r.weapon ? KR.WEAPONS[r.weapon] : null, range = W ? W.range : RANGE;
      let best = null;
      for (const t of G.riders) { if (t === r || t.crash || t.inv > 0) continue; if (!r.isPlayer && !t.isPlayer) continue; const dx = (t.x - r.x) * a.side; if (dx > -.04 && dx < range && Math.abs(t.z - r.z) < 330 && (!best || dx < best.d)) best = { t, d: dx }; }
      if (best) {
        const t = best.t; let d = W ? W.dmg : a.type === 'kick' ? 11 : 15; d *= rnd(.85, 1.15);
        if (!r.isPlayer) d *= .62; if (t.isPlayer) d *= G.armourK;
        t.hp -= d; t.push += a.side * (a.type === 'kick' ? 2.3 : 1); t.v *= a.type === 'kick' ? .93 : .97; t.hurt = .25;
        spark(r.z, (r.x + t.x) / 2, 330, 8, '#fff2b0'); snd(W ? 'whack' : a.type); if (r.isPlayer || t.isPlayer) G.shake = Math.max(G.shake, .3);
        if (r.isPlayer) { r.nerve = Math.min(1, r.nerve + .12);
          if (a.type === 'punch' && !r.weapon && t.weapon && Math.random() < .6) { r.weapon = t.weapon; r.uses = KR.WEAPONS[t.weapon].uses; t.weapon = null; say('GRABBED THE ' + KR.WEAPONS[r.weapon].name.toUpperCase(), '#ffc81e'); snd('pick'); }
          else if (W && --r.uses <= 0) { say(W.name.toUpperCase() + ' BROKE'); r.weapon = null; } }
        if (t.hp <= 0) knockout(t, r);
      }
    }
    if (a.t >= a.dur) r.att = null;
  };
  const remount = r => {
    const G = KR.G, h = r.crash; r.crash = null; r.inv = r.isPlayer ? 2.5 : 1; r.v = r.isPlayer ? 1500 : 4500; r.x = clamp(r.x, -.8, .8); r.push = 0; r.lane = r.x;
    if (r.hp <= 0 || !r.isPlayer) r.hp = r.isPlayer ? 60 : r.max * .7;
  };
  const end = why => { const G = KR.G; if (G.state !== 'race') return; G.state = why; G.endT = 0; G.place = why === 'finish' ? 1 + G.riders.filter(r => !r.isPlayer && !r.patrol && r.z > G.player.z).length : 10; };

  // ---- player ----
  const player = (p, inp) => {
    const G = KR.G, prevZ = p.z;
    if (p.crash) {
      p.crash.t += DT; if (inp.tap && p.crash.dur < 90) p.crash.t += .13; p.v *= .965; p.z += p.v * DT; p.y = ground(p.z); p.air = 0; p.x = clamp(p.x + p.push * DT * .5, -2.4, 2.4);
      if (p.crash.t > p.crash.dur) remount(p); return;
    }
    const going = G.state === 'race' && G.countdown <= 0, pct = p.v / 11000, off = Math.abs(p.x) > 1.06, grounded = p.air < 30;
    if (inp.boost && p.nerve >= .98 && going && !p.boost) { p.boost = 2.4; p.nerve = 0; snd('boost'); say('FULL NERVE', '#ffc81e'); }
    p.boost = Math.max(0, p.boost - DT);
    const vmax = G.vmax * (p.boost ? 1.22 : 1) * (p.weapon ? .99 : 1);
    const thr = going ? inp.gas : 0; p.brake = inp.brake > 0 && going;
    if (thr && p.v < vmax && grounded) p.v += (G.acc * (p.boost ? 2 : 1)) * thr * (1 - .82 * (p.v / vmax) ** 2) * DT; else p.v -= (p.v > vmax ? 2600 : 1700) * DT;
    if (p.brake) p.v -= 9500 * inp.brake * DT;
    if (off && grounded && p.v > 3600) p.v -= 7000 * DT * (G.st.water ? 1.4 : 1);
    p.v = Math.max(0, p.v); if (going) G.top = Math.max(G.top, p.v);
    p.steer = lerp(p.steer || 0, going ? inp.steer : 0, .16);
    const s = segAt(p.z), air = grounded ? 1 : .15;
    if (p.slip > 0) p.slip -= DT;
    p.x += p.steer * DT * 1.75 * Math.min(1, pct * 1.6) * air * (p.slip > 0 ? .25 : 1) * (.55 + .45 * Math.min(1.25, G.gripK));
    p.x -= s.curve * pct * pct * DT * .235 / G.gripK * air;
    p.x += p.push * DT; p.push *= .9;
    if (off && grounded && p.v > 2500) { G.shake = Math.max(G.shake, .12); if (Math.random() < .4) spark(p.z - 60, p.x, 10, 1, G.st.snow ? '#ffffff' : '#9c8b6a'); }
    p.x = clamp(p.x, -2.5, 2.5);
    p.lean = lerp(p.lean, p.steer * .42 * Math.min(1, pct * 1.5) + (p.slip > 0 ? Math.sin(G.t * 30) * .2 : 0), .2);
    p.z += p.v * DT;
    // jumps: ride the ground unless the ground drops away faster than gravity pulls
    const g = ground(p.z), bal = p.y + p.vy * DT; p.vy -= 9000 * DT;
    if (bal > g + 4) { p.y = bal; p.jt = (p.jt || 0) + DT; } else {
      if (p.jt > .45) { G.shake = .5; spark(p.z, p.x, 20, 10, '#ffd28a'); p.nerve = Math.min(1, p.nerve + p.jt * .3); say('AIR ' + p.jt.toFixed(1) + ' s', '#9fe3ff'); }
      p.jt = 0; p.vy = lerp(p.vy, clamp((g - ground(p.z - 200)) / 200 * p.v, -6000, 6000), .5); p.y = g;
    }
    p.air = Math.max(0, p.y - g);
    if (inp.punch || inp.kick) {
      let side = inp.steer < -.2 ? -1 : inp.steer > .2 ? 1 : 1, bd = 9;
      for (const t of G.riders) if (t !== p && !t.crash && Math.abs(t.z - p.z) < 500) { const d = Math.abs(t.x - p.x); if (d < bd && d < .7) { bd = d; side = t.x < p.x ? -1 : 1; } }
      attack(p, side, inp.kick ? 'kick' : 'punch');
    }
    // roadside objects
    if (off && p.air < 250) for (let i = Math.floor(prevZ / SEG) + 1; i <= Math.floor(p.z / SEG); i++) for (const o of (G.track.segs[i] || s).props) if (o.hit && Math.abs(o.x - p.x) < o.hit * o.size + .04) { if (p.v > 2600) { crash(p, 'THAT WAS SOLID'); return; } p.v *= .3; p.x += p.x > 0 ? -.12 : .12; }
    for (const it of G.track.items) if (!it.got && it.z > prevZ - 80 && it.z <= p.z + 80 && Math.abs(it.x - p.x) < .17 && p.air < 120) {
      it.got = true;
      if (it.type === 'oil') { it.got = false; if (!(p.slip > 0) && p.v > 3000) { p.slip = .9; p.push += rnd(-.9, .9); say('OIL!', '#b9a8ff'); } }
      else if (it.type === 'wrench') { p.bike = Math.min(100, p.bike + 25); p.hp = Math.min(100, p.hp + 25); say('PATCHED UP', '#7dff9a'); snd('pick'); }
      else { p.weapon = it.type; p.uses = KR.WEAPONS[it.type].uses; say(KR.WEAPONS[it.type].name.toUpperCase(), '#ffc81e'); snd('pick'); }
    }
    p.hp = Math.min(100, p.hp + DT * .8);
    if (p.z >= G.track.finishZ) end('finish');
  };

  // ---- rivals and patrol ----
  const rival = r => {
    const G = KR.G, p = G.player;
    if (r.crash) { r.crash.t += DT; r.v *= .965; r.z += r.v * DT; if (r.crash.t > r.crash.dur) { if (r.patrol) { r.gone = true; G.patrol = null; G.patrolT = 26; } else remount(r); } return; }
    if (G.countdown > 0) return;
    const gap = p.z - r.z, near = Math.abs(gap) < 700;
    let tv = G.pace * r.skill;
    if (r.patrol) tv = gap > 0 ? Math.max(6000, p.v + 700 + Math.min(1600, gap * .3)) : p.v - 300;
    else { tv *= 1 + clamp(gap / 90000, -.09, .11); if (G.t < 6) tv *= .9; if (near && r.aggr > .5 && !p.crash && !r.busy) tv = lerp(tv, clamp(p.v + gap * 1.2, tv * .82, tv * 1.12), .75); }
    r.duel = near ? (r.duel || 0) + DT : 0; r.busy = r.duel > 9 && !r.patrol; // lose interest after a while so fights do not lock forever
    r.v += clamp(tv - r.v, -5200 * DT, 3900 * DT);
    if ((r.laneT -= DT) < 0) { r.laneT = rnd(1.5, 4); r.lane = rnd(-.35, .8); }
    let tx = r.lane;
    if ((near && (r.aggr > .35 || r.patrol)) && !p.crash && p.inv <= 0 && !r.busy) tx = p.x + (r.x < p.x ? -.27 : .27);
    for (const c of G.cars) { const d = c.z - r.z; if (d > -200 && d < (c.dir < 0 ? 6500 : 3000) && Math.abs(c.x - r.x) < .4) { tx = c.x + (c.x > 0 ? -.55 : .55); break; } }
    for (const m of G.track.moose) if (m.awake && m.z - r.z > 0 && m.z - r.z < 3500 && Math.abs(m.x - r.x) < .5) tx = r.x - m.dir * .6;
    const ox = r.x; r.x += clamp(tx - r.x, -.75 * DT, .75 * DT) + r.push * DT; r.push *= .9;
    if (Math.abs(r.x) > 1.12) { if (Math.abs(r.push) > .15) { knockout(r, r.lastBy === 'p' || near ? p : null); return; } r.x = clamp(r.x, -1.1, 1.1); }
    r.lean = lerp(r.lean, clamp((r.x - ox) / DT * .35 + segAt(r.z).curve * .035, -.4, .4), .12);
    r.z += r.v * DT; r.inv = Math.max(0, r.inv - DT); r.cd -= DT; if (r.hurt > 0) r.hurt -= DT;
    if (r.cd <= 0 && Math.abs(gap) < 260 && Math.abs(p.x - r.x) < .42 && !p.crash && p.inv <= 0 && G.state === 'race') { attack(r, p.x > r.x ? 1 : -1, Math.random() < .3 ? 'kick' : 'punch'); r.cd = rnd(1.1, 3) / Math.max(.3, r.aggr); }
  };

  const traffic = () => {
    const G = KR.G, p = G.player;
    G.cars = G.cars.filter(c => c.z > p.z - 6000 && c.z < p.z + 60000);
    if (G.t > 2 && G.cars.length < G.st.traffic && Math.random() < .06) {
      const dir = Math.random() < .55 ? -1 : 1, z = p.z + rnd(40000, 52000), x = (dir < 0 ? -1 : 1) * (Math.random() < .5 ? .28 : .74);
      if (z < G.track.finishZ - 3000 && !G.cars.some(c => Math.abs(c.z - z) < 3500)) { const k = Math.random(), big = G.st.tram && k < .14 ? 'tram' : G.st.city && k < .26 ? 'bus' : null, van = !big && k < .4, fr = dir < 0 ? 1 : 0;
        G.cars.push({ kind: 'car', dir, z, x: big === 'tram' ? (dir < 0 ? -.28 : .28) : x, v: (big ? .8 : 1) * (dir < 0 ? rnd(4200, 5600) : rnd(4300, 5800)), spr: big ? big + fr : (van ? 'van' : 'car') + Math.floor(Math.random() * KR.sprites.nCars) + fr, hw: big ? .24 : van ? .2 : .18 }); }
    }
    for (const c of G.cars) {
      c.z += c.v * c.dir * DT;
      for (const o of G.cars) if (o !== c && c.dir > 0 && o.dir > 0 && o.x === c.x && o.z > c.z && o.z - c.z < 1500) c.v = Math.min(c.v, o.v);
      for (const r of G.riders) {
        if (r.crash || r.inv > 0) continue; const rel = r.v - c.v * c.dir, dz = c.z - r.z, dx = Math.abs(c.x - r.x), reach = 230 + Math.abs(rel) * DT;
        if (Math.abs(dz) < reach && dx < c.hw + .035 && r.air < 420) {
          if (c.dir > 0 && rel < 2200) { r.v = Math.min(r.v, c.v * .85); r.z = Math.min(r.z, c.z - 240); if (r.isPlayer) { G.shake = .25; r.bike -= 2 * G.frameK; if (r.bike <= 0) crash(r); } }
          else { const push = r.push; crash(r, c.dir < 0 ? 'HEAD ON!' : 'REAR-ENDED IT'); if (!r.isPlayer && Math.abs(push) > .1 && Math.abs(p.z - r.z) < 900) { G.kos++; p.nerve = 1; say('INTO TRAFFIC!  +75 €', '#7dff9a', true); } }
        } else if (r.isPlayer && !c.near && Math.abs(dz) < reach && dx < .42 && p.v > 6000) { c.near = 1; p.nerve = Math.min(1, p.nerve + (c.dir < 0 ? .22 : .08)); if (c.dir < 0) { say('CLOSE ONE', '#9fe3ff'); snd('close'); } }
        if (r.isPlayer && c.dir < 0 && !c.honk && dz > 0 && dz < 7000 && dx < .25) { c.honk = 1; snd('horn'); }
      }
    }
  };
  const mooses = () => {
    const G = KR.G, p = G.player;
    for (const m of G.track.moose) {
      const d = m.z - p.z; if (!m.awake && d < 15000 && d > 0) { m.awake = true; m.dir = m.x > 0 ? -1 : 1; if (!G.demo) say('MOOSE!', '#ffc81e'); }
      if (!m.awake || d < -4000) continue; m.x += m.dir * DT * 1.05; m.f = Math.floor(G.t * 5) % 2;
      for (const r of G.riders) if (!r.crash && r.inv <= 0 && Math.abs(m.z - r.z) < 120 + r.v * DT && Math.abs(m.x - r.x) < .17 && r.air < 500) crash(r, 'MOOSE 1, YOU 0');
    }
  };
  const patrol = () => {
    const G = KR.G, p = G.player; if (!G.st.patrol || G.state !== 'race' || G.demo) return;
    if (!G.patrol && (G.patrolT -= DT) < 0 && p.z < G.track.finishZ - 60000) { G.patrol = mkRider({ look: KR.PATROL_LOOK, name: 'Patrol', patrol: true, x: -.5, z: p.z - 6000, v: p.v, skill: 1, aggr: .8, hp: 80, max: 80 }); G.riders.push(G.patrol); say('PATROL BEHIND YOU', '#7fb0ff', true); }
    const c = G.patrol; if (!c) return; if ((G.sirenT = (G.sirenT || 0) - DT) < 0) { G.sirenT = .62; if (Math.abs(c.z - p.z) < 9000) snd('siren'); }
    if (!c.crash && Math.abs(c.z - p.z) < 1400 && (p.crash ? p.crash.t > 1 : p.v < 1800 && p.inv <= 0)) G.hold += DT; else G.hold = Math.max(0, G.hold - DT * 2);
    if (G.hold > .9) end('busted');
  };

  KR.step = inp => {
    const G = KR.G; if (!G) return; const p = G.player;
    if (G.countdown > 0) { const a = Math.ceil(G.countdown); G.countdown -= DT; const b = Math.ceil(G.countdown); if (b !== a && b < 4) snd(b > 0 ? 'beep' : 'go'); } else G.t += DT;
    if (G.state !== 'race') { G.endT += DT; inp = { gas: 0, brake: G.state === 'busted' ? 1 : .12, steer: 0 }; }
    p.inv = Math.max(0, p.inv - DT); if (p.hurt > 0) p.hurt -= DT;
    const z0 = p.z; player(p, inp);
    for (const r of G.riders) if (!r.isPlayer) rival(r);
    G.riders = G.riders.filter(r => !r.gone); G.riders.forEach(stepAttack);
    for (let i = 0; i < G.riders.length; i++) for (let j = i + 1; j < G.riders.length; j++) { const a = G.riders[i], b = G.riders[j]; if (a.crash || b.crash) continue; const dx = a.x - b.x; if (Math.abs(a.z - b.z) < 200 && Math.abs(dx) < .13) { const k = (.13 - Math.abs(dx)) * .3 * (dx >= 0 ? 1 : -1); a.x += k; b.x -= k; } }
    traffic(); mooses(); patrol();
    const s = segAt(p.z); G.sky += s.curve * (p.z - z0) * .00035;
    for (const f of G.fx) { f.t -= DT; f.x += f.vx * DT; f.h += f.vh * DT; f.vh -= 2600 * DT; f.z += (f.vz + p.v * .55) * DT; } G.fx = G.fx.filter(f => f.t > 0 && f.h > -20);
    for (const t of G.texts) t.t += DT; G.texts = G.texts.filter(t => t.t < 1.7);
    G.shake = Math.max(0, G.shake - DT * 1.8);
    if (G.state === 'race') G.place = 1 + G.riders.filter(r => !r.isPlayer && !r.patrol && r.z > p.z).length;
  };

  // Simple autopilot, used behind the title screen and by the automated test.
  KR.autopilot = () => {
    const G = KR.G, p = G.player; let tx = .3;
    for (const c of G.cars) { const d = c.z - p.z; if (d > -300 && d < (c.dir < 0 ? 9000 : 4200) && Math.abs(c.x - tx) < .42) tx = c.x > 0 ? c.x - .52 : c.x + .52; }
    for (const m of G.track.moose) if (m.awake && m.z > p.z && m.z - p.z < 7000) tx = m.x + m.dir * .4 * ((m.z - p.z) / Math.max(3000, p.v)) > p.x ? -.7 : .7;
    const near = G.riders.find(r => !r.isPlayer && !r.crash && Math.abs(r.z - p.z) < 280 && Math.abs(r.x - p.x) < .4);
    const c = segAt(p.z + 2500).curve, fast = p.v > 11200 / Math.sqrt(1 + Math.max(0, Math.abs(c) - 3.6 * G.gripK) * .25);
    return { gas: fast ? 0 : 1, brake: 0, steer: clamp((tx - p.x) * 3.5 + c * .13, -1, 1), punch: !!near && Math.random() < .12, kick: !!near && Math.random() < .04, boost: p.nerve > .98 && Math.abs(c) < 1.5, tap: p.crash && Math.random() < .08 };
  };
})();
