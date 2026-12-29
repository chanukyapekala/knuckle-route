// Draws KR.G to the canvas: sky, road, sprites, HUD. Logical height is always 540.
(() => {
  const { SEG, ROAD, clamp, lerp, mix } = KR, H = 540, K = 480, DRAW = 230, HZ = .45;
  const cv = document.getElementById('c'), g = cv.getContext('2d'); let W = 960, cols, hills, stars, flakes = [];
  const FONT = '"DIN Condensed","DIN Alternate","Avenir Next Condensed","Bahnschrift","Arial Narrow","Roboto Condensed",Arial,sans-serif';
  const fit = () => { const a = clamp(innerWidth / innerHeight, 1, 2.4), d = Math.min(1.5, devicePixelRatio || 1); W = Math.round(H * a); const h = Math.min(810, innerHeight * d), k = h / H; cv.width = W * k; cv.height = h; g.setTransform(k, 0, 0, k, 0, 0); };
  addEventListener('resize', fit); fit();
  KR.onStage = st => {
    const P = st.pal; cols = [];
    for (let n = 0; n < DRAW; n++) { const f = 1 - Math.exp(-((n / DRAW * (st.night ? 2.3 : 1.75)) ** 2)), m = c => mix(c, P.fog, f); cols.push([0, 1].map(k => ({ grass: m(P.grass[k]), road: m(P.road[k]), sh: m(P.shoulder), line: m(P.line), red: m(st.snow ? '#d8232a' : P.shoulder) }))); }
    const R = KR.rng(st.seed);
    hills = [0, 1, 2].map(l => { const ph = [R() * 9, R() * 9, R() * 9]; return Array.from({ length: 241 }, (_, i) => { const a = i / 240 * Math.PI * 2; return (Math.sin(a * (2 + l) + ph[0]) + .6 * Math.sin(a * (5 + l * 2) + ph[1]) + .35 * Math.sin(a * (13 + l * 6) + ph[2]) + 1.9) / 3.8; }); });
    stars = Array.from({ length: 130 }, () => [R(), R() * .8, R()]); flakes = Array.from({ length: 90 }, () => [Math.random(), Math.random(), Math.random()]);
  };
  const quad = (c, x1, y1, w1, x2, y2, w2) => { g.fillStyle = c; g.beginPath(); g.moveTo(x1 - w1, y1); g.lineTo(x2 - w2, y2); g.lineTo(x2 + w2, y2); g.lineTo(x1 + w1, y1); g.fill(); };
  const sky = (G, hy) => {
    const st = G.st, P = st.pal, gr = g.createLinearGradient(0, 0, 0, hy + 30); P.sky.forEach((c, i) => gr.addColorStop([0, .62, 1][i], c)); g.fillStyle = gr; g.fillRect(0, 0, W, H);
    if (st.night) { g.fillStyle = '#fff'; for (const s of stars) { g.globalAlpha = .3 + s[2] * .6; g.fillRect(((s[0] * 1.4 - G.sky * .05) % 1 + 1) % 1 * W, s[1] * hy, 1.5, 1.5); } g.globalAlpha = 1; }
    if (P.sun) { const x = W * P.sunX - Math.sin(G.sky * .12) * 160, y = hy - 74, r = g.createRadialGradient(x, y, 4, x, y, 170); r.addColorStop(0, P.sun); r.addColorStop(.17, P.sun); r.addColorStop(.2, P.sun + '66'); r.addColorStop(1, P.sun + '00'); g.fillStyle = r; g.fillRect(x - 170, y - 170, 340, 340); }
    hills.forEach((hl, l) => {
      const amp = [105, 66, 34][l], off = G.sky * [.6, 1.1, 1.9][l] * 6; g.fillStyle = P.hills[l]; g.beginPath(); g.moveTo(0, H);
      for (let x = 0; x <= W + 12; x += 12) { const u = ((x / 12 + off) % 240 + 240) % 240, i = Math.floor(u), v = lerp(hl[i], hl[i + 1], u - i); let y = hy + 8 - v * amp; if (st.night && l === 2) y = hy + 4 - Math.round(v * 7) * 6; g.lineTo(x, y); }
      g.lineTo(W, H); g.fill();
    });
    g.fillStyle = cols[DRAW - 1][0].grass; g.fillRect(0, hy + 6, W, H);
  };
  let fov = .84;
  KR.render = () => {
    const G = KR.G; if (!G) return; const p = G.player, segs = G.track.segs, st = G.st;
    fov = lerp(fov, p.boost > 0 ? .7 : .84, .08);
    const sh = G.shake * 9, camZ = p.z - KR.PZ, camX = p.x * ROAD * .9, camY = KR.ground(p.z) + 850 + p.air * .55, slope = (KR.ground(p.z + 1500) - KR.ground(p.z)) / 1500;
    const hy = clamp(H * HZ - slope * 70, 150, 330);
    g.save(); g.translate((Math.random() - .5) * sh, (Math.random() - .5) * sh); sky(G, hy);
    const pr = (y, z, x) => { const d = z - camZ, s = fov / d; return { s, x: W / 2 + s * x * K, y: hy + s * (camY - y) * K * .82, w: s * ROAD * K }; };
    const base = Math.max(0, Math.floor(camZ / SEG)); let x = 0, dx = -(segs[base].curve * (camZ / SEG - base)), maxy = H + 40; const vis = [], road = [];
    // bend the view around the player so the bike always sits on its own bit of road
    let ox = 0, odx = dx; for (let n = 0; n < KR.PZ / SEG; n++) { ox += odx; odx += (segs[base + n] || segs[base]).curve; }
    for (let n = 0; n < DRAW && base + n < segs.length; n++) {
      const s = segs[base + n], z1 = Math.max(s.i * SEG, camZ + 260), z2 = (s.i + 1) * SEG; const a = z2 > camZ + 270 && pr(s.y1, z1, x - camX - ox), b = a && pr(s.y2, z2, x + dx - camX - ox); x += dx; dx += s.curve;
      if (!a) continue; vis.push({ s, a, b, z1, clip: maxy, n });
      if (b.y >= a.y || b.y >= maxy) continue;
      road.push(vis[vis.length - 1]); maxy = b.y;
    }
    // far to near, so each nearer strip covers the seam of the one behind it
    for (let q = road.length - 1; q >= 0; q--) {
      const { s, a, b, n } = road[q], alt = Math.floor(s.i / 4) % 2, c = cols[n][alt], y2 = b.y - .6;
      g.fillStyle = c.grass; g.fillRect(-20, y2, W + 40, a.y - y2);
      if (st.water && a.w > 6) quad(mix(c.sh, '#4d5a52', .4), a.x, a.y, a.w * 1.7, b.x, y2, b.w * 1.7);
      quad(alt ? c.sh : c.red, a.x, a.y, a.w * 1.1, b.x, y2, b.w * 1.1); quad(c.road, a.x, a.y, a.w, b.x, y2, b.w);
      if (n < 150) {
        for (const e of [-.955, .955]) quad(c.line, a.x + a.w * e, a.y, a.w * .014, b.x + b.w * e, y2, b.w * .014);
        if (s.i % 6 < 3) { for (const e of [-.5, .5]) quad(c.line, a.x + a.w * e, a.y, a.w * .009, b.x + b.w * e, y2, b.w * .009); }
        for (const e of [-.018, .018]) quad(st.snow ? c.line : mix('#ffc81e', st.pal.fog, Math.min(1, n / 150)), a.x + a.w * e, a.y, a.w * .009, b.x + b.w * e, y2, b.w * .009);
      }
      if (s.i >= G.track.finish && s.i < G.track.finish + 4) for (let q = 0; q < 12; q++) { const e = -1 + (q + .5) / 6; quad((q + s.i) % 2 ? '#fff' : '#111', a.x + a.w * e, a.y, a.w / 12, b.x + b.w * e, y2, b.w / 12); }
    }
    // bucket moving things by segment, then paint far to near
    const bk = {}, put = (z, o) => { const i = Math.floor(z / SEG); (bk[i] = bk[i] || []).push([z, o]); };
    for (const c of G.cars) put(c.z, c); for (const r of G.riders) put(r.z, r);
    for (const m of G.track.moose) if (m.awake) put(m.z, { kind: 'moose', m }); for (const i of G.track.items) if (!i.got) put(i.z, { kind: 'item', i }); for (const f of G.fx) put(f.z, { kind: 'fx', f });
    const spr = (im, sx, sy, sc, clip, size = 1, flip) => { const w = im.w * sc * K * size, h = im.h * sc * K * size; if (w < 1 || sx + w / 2 < 0 || sx - w / 2 > W) return; let v = h; if (sy > clip) v = h - (sy - clip); if (v <= 0) return; if (flip) { g.save(); g.translate(sx, 0); g.scale(-1, 1); g.translate(-sx, 0); } g.drawImage(im.img, 0, 0, im.img.width, im.img.height * v / h, sx - w / 2, sy - h, w, v); if (flip) g.restore(); };
    for (let q = vis.length - 1; q >= 0; q--) {
      const { s, a, b, clip, n, z1 } = vis[q]; g.globalAlpha = clamp((DRAW - n) / 28, 0, 1);
      if (s.i === G.track.finish) { const w = a.w * 1.25, h = a.w * .95, y = Math.min(a.y, 9999); if (a.y - h < clip) { g.fillStyle = '#9aa3ad'; for (const e of [-1, 1]) g.fillRect(a.x + e * w - w * .02, y - h, w * .04, Math.max(0, Math.min(h, clip - y + h))); g.fillStyle = '#0b4ea2'; g.fillRect(a.x - w, y - h, w * 2, h * .3); g.strokeStyle = '#fff'; g.lineWidth = Math.max(1, w * .012); g.strokeRect(a.x - w * .97, y - h * .98, w * 1.94, h * .26); g.fillStyle = '#fff'; g.font = `700 ${h * .24}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('FINISH', a.x, y - h * .84); } }
      for (const o of s.props) spr(KR.sprites.get(o.type), a.x + a.s * o.x * ROAD * K, a.y, a.s, clip, o.size, o.flip);
      const L = bk[s.i]; if (L) for (const [z, o] of L.sort((u, v) => v[0] - u[0])) {
        const sc = fov / Math.max(200, z - camZ), t = a.s === b.s ? 0 : clamp((sc - a.s) / (b.s - a.s), 0, 1), cx = lerp(a.x, b.x, t), cy = lerp(a.y, b.y, t), X = u => cx + sc * u * ROAD * K;
        if (o.kind === 'car') { const im = KR.sprites.get(o.spr), sx = X(o.x); spr(im, sx, cy, sc, clip); if (o.dir < 0 && (st.night || st.snow) && cy < clip + 5) { const r = sc * K * 420; g.globalCompositeOperation = 'lighter'; for (const e of [-1, 1]) { const lx = sx + e * sc * K * 260, ly = cy - sc * K * 210, gr = g.createRadialGradient(lx, ly, 0, lx, ly, r); gr.addColorStop(0, 'rgba(255,240,190,.75)'); gr.addColorStop(1, 'rgba(255,240,190,0)'); g.fillStyle = gr; g.fillRect(lx - r, ly - r, r * 2, r * 2); } g.globalCompositeOperation = 'source-over'; } }
        else if (o.kind === 'moose') spr(KR.sprites.get('moose' + (o.m.f || 0)), X(o.m.x), cy, sc, clip, 1, o.m.dir < 0);
        else if (o.kind === 'item') spr(KR.sprites.get(o.i.type), X(o.i.x), cy, sc, clip);
        else if (o.kind === 'fx') { g.fillStyle = o.f.col; const r = sc * K * o.f.r; g.fillRect(X(o.f.x) - r, cy - sc * K * o.f.h - r, r * 2, r * 2); }
        else {
          const sz = sc * K * 4.3; if (cy - sz * 110 > clip && !o.isPlayer) continue; const clipIt = cy > clip && !o.isPlayer;
          if (clipIt) { g.save(); g.beginPath(); g.rect(0, 0, W, clip); g.clip(); }
          if (o.inv > 0 && o.isPlayer) g.globalAlpha = Math.floor(G.t * 14) % 2 ? .45 : 1;
          if (o.crash) KR.sprites.fallen(g, X(o.x), cy, sz, o.look, o.crash.t);
          else { KR.sprites.rider(g, X(o.x), cy, sz, o.look, { lean: o.lean, att: o.att, weapon: o.weapon, brake: o.brake, patrol: o.patrol, t: G.t, air: o.air });
            const near = !o.isPlayer && Math.abs(o.z - p.z) < 1600; if (near) { const bw = 46, tx = X(o.x), ty = cy - sz * 116; g.fillStyle = 'rgba(0,0,0,.55)'; g.fillRect(tx - bw / 2 - 1, ty - 1, bw + 2, 6); g.fillStyle = o.hurt > 0 ? '#fff' : '#ff5148'; g.fillRect(tx - bw / 2, ty, bw * Math.max(0, o.hp / o.max), 4); if (o.att && !o.att.done) { g.fillStyle = '#ffc81e'; g.font = `700 26px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillText('!', tx, ty - 6); } } }
          if (clipIt) g.restore(); g.globalAlpha = 1;
        }
      }
    }
    g.globalAlpha = 1;
    if (st.snow) { g.fillStyle = '#fff'; for (const f of flakes) { const d = .4 + f[2]; f[1] += .003 * d + p.v * 3e-7; f[0] += .0012 * d; if (f[1] > 1) { f[1] = 0; f[0] = Math.random(); } const u = (f[0] % 1) * W, r = 1 + f[2] * 2.2; g.globalAlpha = .75; g.fillRect(u, f[1] * H, r, r * (1 + p.v / 4000)); } g.globalAlpha = 1; }
    if (p.v > 9000 || p.boost > 0) { const m = p.boost > 0 ? 34 : 9; g.strokeStyle = 'rgba(255,255,255,.28)'; g.lineWidth = 1.5; g.beginPath(); for (let i = 0; i < m; i++) { const a = Math.random() * 6.28, r = 300 + Math.random() * 260, c = Math.cos(a), s = Math.sin(a); g.moveTo(W / 2 + c * r, hy + s * r); g.lineTo(W / 2 + c * (r + 70), hy + s * (r + 70)); } g.stroke(); }
    if (p.hurt > 0) { g.fillStyle = `rgba(216,35,42,${p.hurt})`; g.fillRect(-20, -20, W + 40, H + 40); }
    g.restore(); if (!G.demo) hud(G);
  };
  const T = (s, x, y, size, col = '#fff', al = 'left', w = 700) => { g.font = `${w} ${size}px ${FONT}`; g.textAlign = al; g.textBaseline = 'alphabetic'; g.lineWidth = Math.max(2, size * .12); g.lineJoin = 'round'; g.strokeStyle = 'rgba(10,14,22,.75)'; g.strokeText(s, x, y); g.fillStyle = col; g.fillText(s, x, y); };
  const plate = (x, y, w, h, c = '#0b4ea2') => { g.fillStyle = c; g.beginPath(); g.roundRect(x, y, w, h, 7); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.roundRect(x + 4, y + 4, w - 8, h - 8, 4); g.stroke(); };
  const PT = (s, x, y, size, col, al) => { g.font = `700 ${size}px ${FONT}`; g.textAlign = al || 'left'; g.textBaseline = 'alphabetic'; g.fillStyle = col || '#fff'; g.fillText(s, x, y); };
  const bar = (x, y, w, v, col, name) => { PT(name, x, y - 5, 15, '#fff'); g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(x, y, w, 9); g.fillStyle = col; g.fillRect(x, y, w * clamp(v, 0, 1), 9); };
  const hud = G => {
    const p = G.player;
    plate(16, 16, 136, 74); PT(String(G.place), 32, 74, 58); PT('/10', 32 + g.measureText(String(G.place)).width + 5, 74, 25);
    const ahead = G.riders.filter(r => !r.isPlayer && !r.patrol && r.z > p.z).sort((a, b) => a.z - b.z)[0];
    if (ahead) { T('Next: ' + ahead.name, 164, 42, 20); T(Math.round((ahead.z - p.z) / 60) + ' m', 164, 66, 20, '#ffc81e'); }
    const pw = Math.min(300, W * .32), px = W - pw - 26, k = clamp(p.z / G.track.finishZ, 0, 1); g.fillStyle = 'rgba(10,14,22,.6)'; g.fillRect(px, 38, pw, 5);
    for (const r of G.riders) if (!r.isPlayer) { g.fillStyle = r.patrol ? '#4d8dff' : '#fff'; g.fillRect(px + pw * clamp(r.z / G.track.finishZ, 0, 1) - 1, 34, 3, 13); } g.fillStyle = '#ffc81e'; g.beginPath(); g.arc(px + pw * k, 40, 7, 0, 7); g.fill();
    T(G.st.road, px, 28, 17); T(((1 - k) * G.track.finishZ / 60000).toFixed(1) + ' km', px + pw, 28, 17, '#fff', 'right');
    plate(16, H - 104, 206, 88); bar(32, H - 72, 80, p.hp / 100, p.hp < 30 ? '#ff5148' : '#7dff9a', 'Rider'); bar(126, H - 72, 80, p.bike / 100, p.bike < 30 ? '#ff5148' : '#7dff9a', 'Bike');
    const full = p.nerve >= .98; bar(32, H - 36, 174, p.boost > 0 ? p.boost / 2.4 : p.nerve, full || p.boost ? '#ffc81e' : '#cfe0ff', full ? 'Nerve full: press Shift' : 'Nerve');
    if (p.weapon) T(KR.WEAPONS[p.weapon].name + ' ×' + p.uses, 18, H - 114, 20, '#ffc81e');
    plate(W - 176, H - 88, 160, 72, p.boost > 0 ? '#d8232a' : '#0b4ea2'); PT(Math.round(p.v / 60), W - 74, H - 34, 50, '#fff', 'right'); PT('km/h', W - 68, H - 34, 17);
    if (p.crash && p.crash.dur < 90 && G.state === 'race') { T('Tap Space to get up faster', W / 2, H - 130, 26, '#fff', 'center'); g.fillStyle = 'rgba(10,14,22,.6)'; g.fillRect(W / 2 - 90, H - 118, 180, 8); g.fillStyle = '#ffc81e'; g.fillRect(W / 2 - 90, H - 118, 180 * clamp(p.crash.t / p.crash.dur, 0, 1), 8); }
    if (G.hold > 0 && G.state === 'race') T('PATROL HAS YOU', W / 2, H - 160, 30, '#7fb0ff', 'center');
    G.texts.forEach((t, i) => { g.globalAlpha = clamp((1.7 - t.t) * 3, 0, 1); T(t.txt, W / 2, 128 + i * 40, t.big ? 42 : 30, t.col, 'center'); }); g.globalAlpha = 1;
    if (G.countdown > 0) { const n = Math.ceil(G.countdown); T(n > 3 ? G.st.name : String(n), W / 2, 210, n > 3 ? 64 : 110, '#fff', 'center'); } else if (G.t < .9 && G.state === 'race') T('GO', W / 2, 210, 110, '#7dff9a', 'center');
    if (G.state !== 'race') T({ finish: 'FINISHED ' + G.place + ['', 'ST', 'ND', 'RD'][G.place < 4 ? G.place : 0] + (G.place > 3 ? 'TH' : ''), busted: 'BUSTED', wrecked: 'BIKE WRECKED' }[G.state], W / 2, 230, 84, G.state === 'finish' ? '#fff' : '#ffc81e', 'center');
  };
})();
