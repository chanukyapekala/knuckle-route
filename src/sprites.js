// Every picture in the game is drawn here in code. World sizes are in road units.
KR.sprites = (() => {
  let bank = {};
  const mk = (pxW, pxH, worldW, draw, tint) => {
    const c = document.createElement('canvas'); c.width = pxW; c.height = pxH;
    const g = c.getContext('2d'); draw(g, pxW, pxH);
    if (tint) { g.globalCompositeOperation = 'source-atop'; g.fillStyle = tint; g.fillRect(0, 0, pxW, pxH); }
    return { img: c, w: worldW, h: worldW * pxH / pxW };
  };
  const poly = (g, col, pts) => { g.fillStyle = col; g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); g.fill(); };
  const rr = (g, col, x, y, w, h, r) => { g.fillStyle = col; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); };
  const spruce = snow => (g, w, h) => {
    g.fillStyle = '#4a3526'; g.fillRect(w * .46, h * .86, w * .08, h * .14);
    for (let i = 0; i < 6; i++) {
      const y = h * (.02 + i * .135), hw = w * (.12 + i * .068), hh = h * .24;
      poly(g, i % 2 ? '#24513b' : '#2b5e44', [[w / 2, y], [w / 2 + hw, y + hh], [w / 2 + hw * .4, y + hh * .9], [w / 2, y + hh * 1.04], [w / 2 - hw * .4, y + hh * .9], [w / 2 - hw, y + hh]]);
      poly(g, snow ? '#f3f8fb' : '#1b4030', snow ? [[w / 2, y], [w / 2 + hw * .8, y + hh * .8], [w / 2, y + hh * .55], [w / 2 - hw * .9, y + hh * .88]] : [[w / 2, y], [w / 2 + hw, y + hh], [w / 2 + hw * .3, y + hh * .85]]);
    }
  };
  const birch = (a, b) => (g, w, h) => {
    const R = KR.rng(5);
    g.fillStyle = '#ece9e0'; g.fillRect(w * .47, h * .3, w * .06, h * .7);
    g.fillStyle = '#2c2c2c'; for (let i = 0; i < 12; i++) g.fillRect(w * (.47 + R() * .03), h * (.4 + i * .05), w * .03, h * .008);
    for (let i = 0; i < 46; i++) { const t = R() * 6.28, r = R() ** .5; g.fillStyle = i % 3 ? a : b; g.beginPath(); g.ellipse(w / 2 + Math.cos(t) * r * w * .3, h * .32 + Math.sin(t) * r * h * .25, w * .12, h * .055, R() * 2, 0, 7); g.fill(); }
  };
  const rock = snow => (g, w, h) => {
    poly(g, '#6f7378', [[0, h], [w * .1, h * .45], [w * .38, h * .06], [w * .7, h * .15], [w * .95, h * .6], [w, h]]);
    poly(g, '#8b9096', [[w * .1, h * .45], [w * .38, h * .06], [w * .5, h * .5], [w * .25, h * .75]]);
    poly(g, '#565a5f', [[w * .7, h * .15], [w * .95, h * .6], [w, h], [w * .62, h]]);
    if (snow) poly(g, '#f3f8fb', [[w * .1, h * .45], [w * .38, h * .03], [w * .7, h * .12], [w * .86, h * .42], [w * .6, h * .3], [w * .4, h * .42]]);
  };
  const cabin = snow => (g, w, h) => {
    g.fillStyle = '#9c2f27'; g.fillRect(w * .1, h * .45, w * .8, h * .55);
    g.fillStyle = '#872820'; for (let i = 0; i < 16; i++) g.fillRect(w * (.1 + i * .05), h * .45, w * .006, h * .55);
    poly(g, snow ? '#f3f8fb' : '#3a3d44', [[w * .02, h * .5], [w * .22, h * .12], [w * .78, h * .12], [w * .98, h * .5]]);
    g.fillStyle = '#4a4d55'; g.fillRect(w * .62, h * .02, w * .07, h * .16);
    for (const x of [.18, .66]) { g.fillStyle = '#fff'; g.fillRect(w * x, h * .6, w * .17, h * .2); g.fillStyle = '#ffd98a'; g.fillRect(w * (x + .015), h * .62, w * .063, h * .16); g.fillRect(w * (x + .092), h * .62, w * .063, h * .16); }
    g.fillStyle = '#fff'; g.fillRect(w * .43, h * .6, w * .14, h * .4); g.fillStyle = '#5a1a15'; g.fillRect(w * .445, h * .63, w * .11, h * .37);
  };
  const tower = seed => (g, w, h) => {
    const R = KR.rng(seed); g.fillStyle = '#141c2e'; g.fillRect(0, h * .04, w, h); g.fillStyle = '#0d1422'; g.fillRect(w * .72, h * .04, w * .28, h);
    for (let y = 0; y < 22; y++) for (let x = 0; x < 9; x++) if (R() < .45) { g.fillStyle = R() < .75 ? '#ffd98a' : '#9fd4ff'; g.globalAlpha = .5 + R() * .5; g.fillRect(w * (.05 + x * .105), h * (.07 + y * .041), w * .06, h * .02); }
    g.globalAlpha = 1; g.fillStyle = '#ff4a4a'; g.fillRect(w * .48, 0, w * .04, h * .02);
  };
  const lamp = (g, w, h) => {
    g.fillStyle = '#7b8494'; g.fillRect(w * .1, h * .04, w * .05, h * .96); g.fillRect(w * .1, h * .04, w * .6, h * .012);
    const r = g.createRadialGradient(w * .68, h * .07, 0, w * .68, h * .07, w * .32); r.addColorStop(0, '#fff3c4'); r.addColorStop(.2, 'rgba(255,220,130,.6)'); r.addColorStop(1, 'rgba(255,220,130,0)');
    g.fillStyle = r; g.fillRect(0, 0, w, h * .3);
  };
  const reed = (g, w, h) => { const R = KR.rng(9); g.lineWidth = 3; for (let i = 0; i < 26; i++) { const x = w * (.1 + R() * .8); g.strokeStyle = i % 2 ? '#7d6a4a' : '#5d5a48'; g.beginPath(); g.moveTo(x, h); g.quadraticCurveTo(x, h * .5, x + (R() - .5) * w * .3, h * R() * .4); g.stroke(); } };
  const chevron = (g, w, h) => { g.fillStyle = '#7b8494'; g.fillRect(w * .46, h * .5, w * .08, h * .5); rr(g, '#111', 0, 0, w, h * .62, 8); g.save(); g.beginPath(); g.rect(5, 5, w - 10, h * .62 - 10); g.clip(); for (let i = -1; i < 3; i++) poly(g, '#ffc81e', [[w * (i * .5), 0], [w * (i * .5 + .25), 0], [w * (i * .5 + .5), h * .31], [w * (i * .5 + .25), h * .62], [w * (i * .5), h * .62], [w * (i * .5 + .25), h * .31]]); g.restore(); };
  const mooseShape = (g, w, h, k) => {
    const c = '#4b3527'; g.strokeStyle = '#a8977e'; g.lineWidth = w * .035; g.lineCap = 'round';
    [[.3, k], [.38, -k], [.62, -k], [.7, k]].forEach(([x, d]) => { g.beginPath(); g.moveTo(w * x, h * .6); g.lineTo(w * (x + d * .05), h * .8); g.lineTo(w * (x + d * .03), h * .98); g.stroke(); });
    g.fillStyle = c; g.beginPath(); g.ellipse(w * .5, h * .5, w * .26, h * .15, 0, 0, 7); g.fill();
    g.beginPath(); g.ellipse(w * .67, h * .43, w * .12, h * .13, -.3, 0, 7); g.fill();
    poly(g, c, [[w * .68, h * .36], [w * .8, h * .22], [w * .9, h * .26], [w * .97, h * .38], [w * .92, h * .43], [w * .84, h * .38], [w * .76, h * .52]]);
    poly(g, c, [[w * .82, h * .4], [w * .85, h * .52], [w * .8, h * .44]]);
    g.strokeStyle = '#c9b48f'; g.lineWidth = w * .03; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(w * .8, h * .22); g.quadraticCurveTo(w * (.8 + s * .1), h * .18, w * (.8 + s * .14), h * .05); g.moveTo(w * (.8 + s * .07), h * .175); g.lineTo(w * (.8 + s * .06), h * .06); g.stroke(); }
    g.fillStyle = '#fff'; g.fillRect(w * .85, h * .28, w * .015, h * .018);
  };
  const mooseSign = (g, w, h) => {
    g.fillStyle = '#7b8494'; g.fillRect(w * .46, h * .4, w * .08, h * .6);
    poly(g, '#d8232a', [[w / 2, 0], [w, h * .5], [0, h * .5]]); poly(g, '#ffc81e', [[w / 2, h * .08], [w * .86, h * .455], [w * .14, h * .455]]);
    g.fillStyle = '#111'; g.fillRect(w * .36, h * .3, w * .28, h * .07); for (const x of [.37, .43, .55, .61]) g.fillRect(w * x, h * .3, w * .03, h * .14); g.fillRect(w * .6, h * .24, w * .08, h * .06); g.fillRect(w * .58, h * .19, w * .02, h * .06); g.fillRect(w * .68, h * .19, w * .02, h * .06);
  };
  const vehicle = (type, col, front) => (g, w, h) => {
    const dk = KR.mix(col, '#000000', .35), lt = KR.mix(col, '#ffffff', .25);
    g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.ellipse(w / 2, h * .965, w * .49, h * .035, 0, 0, 7); g.fill();
    for (const x of [.08, .76]) rr(g, '#111418', w * x, h * .78, w * .16, h * .19, 6);
    if (type === 'car') {
      poly(g, dk, [[w * .2, h * .08], [w * .8, h * .08], [w * .92, h * .48], [w * .08, h * .48]]);
      poly(g, front ? '#a9c4d6' : '#26323d', [[w * .24, h * .13], [w * .76, h * .13], [w * .85, h * .45], [w * .15, h * .45]]);
      rr(g, col, w * .03, h * .44, w * .94, h * .42, 14); g.fillStyle = lt; g.fillRect(w * .06, h * .47, w * .88, h * .04);
      rr(g, '#2a2e34', w * .05, h * .76, w * .9, h * .1, 6);
    } else {
      rr(g, col, w * .03, h * .02, w * .94, h * .86, 8); g.fillStyle = dk; g.fillRect(w * .03, h * .74, w * .94, h * .06);
      if (front) rr(g, '#a9c4d6', w * .1, h * .16, w * .8, h * .28, 6);
      else { g.strokeStyle = dk; g.lineWidth = 3; g.strokeRect(w * .1, h * .08, w * .39, h * .6); g.strokeRect(w * .51, h * .08, w * .39, h * .6); g.fillStyle = '#ffc81e'; g.fillRect(w * .1, h * .7, w * .8, h * .03); }
      rr(g, '#2a2e34', w * .05, h * .82, w * .9, h * .08, 4);
    }
    const ly = type === 'car' ? .57 : .74;
    for (const x of [.07, .77]) rr(g, front ? '#fffbe0' : '#e0242b', w * x, h * ly, w * .16, h * .09, 5);
    g.fillStyle = '#f5f5f0'; g.fillRect(w * .4, h * (type === 'car' ? .67 : .83), w * .2, h * .06);
  };
  // City scenery
  const block = (seed, wall, trim) => (g, w, h) => {
    const R = KR.rng(seed); g.fillStyle = wall; g.fillRect(0, h * .05, w, h * .95); g.fillStyle = KR.mix(wall, '#000000', .18); g.fillRect(w * .78, h * .05, w * .22, h * .95);
    g.fillStyle = trim; g.fillRect(0, h * .03, w, h * .03);
    for (let y = 0; y < 8; y++) for (let x = 0; x < 5; x++) {
      g.fillStyle = R() < .35 ? '#ffe1a0' : '#4d5b6b'; g.fillRect(w * (.05 + x * .145), h * (.1 + y * .105), w * .09, h * .06);
      if (x % 2 && y < 7) { g.fillStyle = trim; g.fillRect(w * (.03 + x * .145), h * (.165 + y * .105), w * .13, h * .022); }
    }
    g.fillStyle = '#3a3f47'; g.fillRect(w * .32, h * .9, w * .12, h * .1);
  };
  const shop = (seed, wall) => (g, w, h) => {
    const R = KR.rng(seed), neon = ['#ff4f9a', '#4fe3ff', '#ffd23c', '#7cff6b']; g.fillStyle = wall; g.fillRect(0, 0, w, h);
    for (let y = 0; y < 2; y++) for (let x = 0; x < 5; x++) { g.fillStyle = '#5c6877'; g.fillRect(w * (.06 + x * .19), h * (.08 + y * .2), w * .1, h * .13); }
    for (let i = 0; i < 3; i++) {
      const x = w * (.03 + i * .33), c = neon[Math.floor(R() * neon.length)];
      g.fillStyle = '#ffe9b8'; g.fillRect(x, h * .55, w * .29, h * .45); g.fillStyle = '#2b2f36'; g.fillRect(x + w * .1, h * .7, w * .09, h * .3);
      poly(g, c, [[x - w * .01, h * .5], [x + w * .3, h * .5], [x + w * .27, h * .58], [x + w * .02, h * .58]]);
      g.fillStyle = c; g.fillRect(x + w * .05, h * .43, w * .19, h * .045);
    }
  };
  const barrier = (g, w, h) => {
    g.fillStyle = '#7f8a86'; g.fillRect(0, h * .1, w, h * .9); g.fillStyle = '#6b7672';
    for (let i = 0; i < 6; i++) g.fillRect(w * (i / 6), h * .1, w * .012, h * .9);
    g.fillStyle = '#9fb3a8'; g.fillRect(0, h * .1, w, h * .06); g.fillStyle = '#c8cec9'; g.fillRect(0, h * .86, w, h * .14);
  };
  const stop = (g, w, h) => {
    g.fillStyle = '#8a929c'; g.fillRect(w * .05, h * .1, w * .03, h * .9); g.fillRect(w * .92, h * .1, w * .03, h * .9);
    g.fillStyle = 'rgba(170,205,225,.45)'; g.fillRect(w * .08, h * .2, w * .84, h * .65); rr(g, '#2e6a8f', 0, h * .04, w, h * .1, 4);
    rr(g, '#f4f1e4', w * .62, h * .25, w * .26, h * .45, 4); g.fillStyle = '#3aa06a'; g.fillRect(w * .66, h * .3, w * .18, h * .08);
  };
  const transit = (body, stripe, front) => (g, w, h) => {
    g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.ellipse(w / 2, h * .975, w * .49, h * .025, 0, 0, 7); g.fill();
    rr(g, body, w * .03, h * .04, w * .94, h * .88, 12); g.fillStyle = stripe; g.fillRect(w * .03, h * .56, w * .94, h * .08);
    rr(g, front ? '#a9c4d6' : '#26323d', w * .1, h * .12, w * .8, h * .36, 8);
    for (const x of [.08, .78]) rr(g, front ? '#fffbe0' : '#e0242b', w * x, h * .72, w * .14, h * .06, 4);
    rr(g, '#2a2e34', w * .05, h * .86, w * .9, h * .06, 4); if (front) { g.fillStyle = '#ffd23c'; g.fillRect(w * .3, h * .05, w * .4, h * .05); }
  };
  const CARS = ['#c8402f', '#2f6fb0', '#d8d8d2', '#3e7d57', '#e0a526', '#5a5f6b'];
  const build = st => {
    const tint = st.night ? 'rgba(6,12,34,.45)' : null; bank = {};
    const B = (n, ...a) => bank[n] = mk(...a);
    B('spruce', 200, 360, 900, spruce(0), tint); B('spruceS', 200, 360, 900, spruce(1), tint);
    B('birch', 240, 380, 1000, birch('#6f9a45', '#8ab257'), tint); B('birchA', 240, 380, 1000, birch('#e0982b', '#c9602a'), tint);
    B('rock', 180, 110, 700, rock(0), tint); B('rockS', 180, 110, 700, rock(1), tint);
    B('cabin', 340, 240, 2300, cabin(0), tint); B('cabinS', 340, 240, 2300, cabin(1), tint);
    B('tower', 260, 700, 3000, tower(3)); B('lamp', 200, 460, 900, lamp); B('reed', 120, 90, 500, reed, tint);
    B('block', 320, 420, 3400, block(5, '#d9c7a5', '#b45f3a'), tint); B('block1', 320, 420, 3400, block(8, '#a9bfc9', '#e9e4d8'), tint); B('block2', 320, 420, 3400, block(13, '#e3d9cf', '#5f7f6a'), tint);
    B('shop', 340, 260, 2800, shop(4, '#c9b79a'), tint); B('barrier', 260, 110, 1300, barrier, tint); B('stop', 220, 200, 900, stop, tint);
    for (const fr of [0, 1]) { B('tram' + fr, 240, 300, 1000, transit('#2f8f6f', '#f2eddc', fr), tint); B('bus' + fr, 240, 300, 1000, transit('#2c6fb3', '#e9eef2', fr), tint); }
    B('chevron', 150, 160, 420, chevron); B('mooseSign', 130, 230, 360, mooseSign);
    B('moose0', 260, 260, 900, (g, w, h) => mooseShape(g, w, h, 1), tint); B('moose1', 260, 260, 900, (g, w, h) => mooseShape(g, w, h, -1), tint);
    CARS.forEach((c, i) => { for (const fr of [0, 1]) { B('car' + i + fr, 220, 160, 760, vehicle('car', c, fr), tint); B('van' + i + fr, 220, 270, 860, vehicle('van', c, fr), tint); } });
    B('stick', 160, 60, 420, g => weapon(g, 'stick', 20, 40, 1.25, .1)); B('fish', 160, 60, 420, g => weapon(g, 'fish', 25, 34, 1.7, 0));
    B('wrench', 90, 90, 260, (g, w, h) => { rr(g, '#12804a', 4, 4, w - 8, h - 8, 12); g.strokeStyle = '#fff'; g.lineWidth = 12; g.beginPath(); g.moveTo(45, 22); g.lineTo(45, 68); g.moveTo(22, 45); g.lineTo(68, 45); g.stroke(); });
    B('oil', 220, 40, 620, (g, w, h) => { g.fillStyle = 'rgba(12,12,18,.85)'; g.beginPath(); g.ellipse(w / 2, h / 2, w * .48, h * .42, 0, 0, 7); g.fill(); g.fillStyle = 'rgba(120,110,190,.4)'; g.beginPath(); g.ellipse(w * .42, h * .42, w * .22, h * .15, 0, 0, 7); g.fill(); });
  };
  const line = (g, col, lw, pts) => { g.strokeStyle = col; g.lineWidth = lw; g.lineCap = g.lineJoin = 'round'; g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.stroke(); };
  // Weapon held at (x,y), pointing along +x before rotation
  function weapon(g, type, x, y, s, rot) {
    g.save(); g.translate(x, y); g.rotate(rot); g.scale(s, s);
    if (type === 'stick') { line(g, '#c99a5b', 4, [[-8, 0], [74, -6]]); line(g, '#1b1d22', 7, [[74, -6], [90, -18]]); line(g, '#f5f5f0', 5, [[-8, 0], [4, -1]]); }
    else { g.fillStyle = '#7f9a86'; g.beginPath(); g.ellipse(30, 0, 34, 8, 0, 0, 7); g.fill(); g.fillStyle = '#d6e0d2'; g.beginPath(); g.ellipse(32, 3, 28, 4, 0, 0, 7); g.fill(); poly(g, '#5e7a68', [[2, 0], [-10, -9], [-7, 0], [-10, 9]]); g.fillStyle = '#111'; g.fillRect(54, -3, 3, 3); }
    g.restore(); 
  }
  const bikeBody = (g, L, o) => {
    rr(g, '#121418', -6, -36, 12, 36, 5); g.fillStyle = '#2b2f36'; g.fillRect(-2, -34, 4, 32);
    if (L.bikeStyle === 3) for (const s of [-1, 1]) { rr(g, KR.mix(L.bike, '#000000', .45), s > 0 ? 11 : -27, -56, 16, 22, 4); rr(g, L.trim || '#ffffff', s > 0 ? 11 : -27, -56, 16, 4, 2); }
    for (const s of [-1, 1]) { line(g, '#4b5059', 3, [[s * 8, -16], [s * 7, -40]]); line(g, '#b9bec7', 5, [[s * 12, -20], [s * 13, -34]]); g.fillStyle = '#1b1d22'; g.beginPath(); g.arc(s * 12, -19, 2, 0, 7); g.fill(); }
    poly(g, KR.mix(L.bike, '#000000', .3), [[-15, -44], [15, -44], [11, -62], [-11, -62]]);
    poly(g, L.bike, [[-9, -36], [9, -36], [13, -52], [-13, -52]]);
    const bs = L.bikeStyle || 0, T = L.trim || '#ffffff';
    if (bs === 1) poly(g, T, [[-2, -36], [2, -36], [2.6, -62], [-2.6, -62]]);
    if (bs === 2) for (const s of [-1, 1]) poly(g, T, [[s * 3.5, -36], [s * 6, -36], [s * 7.4, -62], [s * 4.4, -62]]);
    rr(g, o.brake ? '#ff5148' : '#b3161c', -6, -46, 12, 4, 2); g.fillStyle = '#eee'; g.fillRect(-4, -34, 8, 5);
    line(g, '#2b2f36', 3, [[-25, -63], [25, -63]]);
    for (const s of [-1, 1]) { line(g, '#2b2f36', 2, [[s * 20, -63], [s * 25, -73]]); rr(g, '#3b4049', s * 26 - 5, -77, 10, 6, 2); }
  };
  // o: lean, att{side,type,ext,wind}, weapon, brake, patrol, t, num
  const rider = (g, x, y, s, L, o) => {
    g.save(); g.translate(x, y); g.scale(s, s);
    g.fillStyle = `rgba(0,0,0,${.35 / (1 + (o.air || 0) / 150)})`; g.beginPath(); g.ellipse(0, 0, 24, 4, 0, 0, 7); g.fill();
    g.translate(0, -(o.air || 0) / 4.3); g.rotate(o.lean || 0);
    const J = L.jacket, D = KR.mix(J, '#000000', .35), a = o.att, kick = a && a.type === 'kick', bl = (o.lean || 0) * 14;
    bikeBody(g, L, o);
    if (o.patrol) { const on = Math.floor(o.t * 6) % 2; rr(g, on ? '#2f7bff' : '#10316b', -17, -54, 7, 5, 2); rr(g, on ? '#10316b' : '#2f7bff', 10, -54, 7, 5, 2); }
    for (const sd of [-1, 1]) {
      if (kick && a.side === sd) { const e = a.ext; line(g, '#23262d', 9, [[sd * 6, -50], [sd * (15 + 8 * e), -42 - 4 * e], [sd * (14 + 32 * e), -26 - 14 * e]]); line(g, '#0f1114', 9, [[sd * (14 + 32 * e), -26 - 14 * e], [sd * (17 + 33 * e), -29 - 14 * e]]); }
      else { line(g, '#23262d', 9, [[sd * 6, -50], [sd * 16, -40], [sd * 12, -22]]); line(g, '#0f1114', 7, [[sd * 12, -20], [sd * 14, -17]]); }
    }
    poly(g, J, [[-10 + bl * .2, -47], [10 + bl * .2, -47], [16 + bl, -80], [8 + bl, -86], [-8 + bl, -86], [-16 + bl, -80]]);
    poly(g, D, [[-10 + bl * .2, -47], [10 + bl * .2, -47], [11 + bl * .3, -52], [-11 + bl * .3, -52]]);
    const ss = L.suitStyle || 0, T = L.trim || J, ox = y => bl * (.2 + .8 * Math.min(1, (-47 - y) / 33)), hw = y => 10 + 6 * Math.min(1, (-47 - y) / 33);
    if (ss === 1) poly(g, T, [[-2.5 + ox(-52), -52], [2.5 + ox(-52), -52], [2.5 + bl, -86], [-2.5 + bl, -86]]);
    if (ss === 2) poly(g, T, [[-hw(-59) + ox(-59), -59], [hw(-59) + ox(-59), -59], [hw(-65) + ox(-65), -65], [-hw(-65) + ox(-65), -65]]);
    if (ss === 3) line(g, T, 4, [[-11 + ox(-77), -77], [ox(-64), -64], [11 + ox(-77), -77]]);
    g.fillStyle = L.helmet; g.globalAlpha = .9; g.fillRect(-9 + bl * .7, -72, 18, 3); g.globalAlpha = 1;
    for (const sd of [-1, 1]) {
      const sx = sd * 14 + bl, sy = -79;
      if (a && !kick && a.side === sd) {
        const e = a.ext, hx = sd * (20 + 26 * e) + bl, hy = -92 + 14 * e - (a.wind || 0) * 8;
        line(g, J, 8, [[sx, sy], [sd * (24 + 6 * e) + bl, -80 - 4 * (1 - e)], [hx, hy]]);
        if (o.weapon) weapon(g, o.weapon, hx, hy, .8, sd > 0 ? -1.5 + 1.5 * e : -1.64 - 1.5 * e);
        g.fillStyle = '#1b1d22'; g.beginPath(); g.arc(hx, hy, 5.5, 0, 7); g.fill();
      } else { line(g, J, 8, [[sx, sy], [sd * 25 + bl * .6, -72], [sd * 21, -63]]); g.fillStyle = '#1b1d22'; g.beginPath(); g.arc(sd * 21, -63, 4, 0, 7); g.fill(); if (o.weapon && sd === 1) weapon(g, o.weapon, 21, -63, .6, -1.9); }
    }
    const hx = bl * 1.25, hs = L.helmetStyle ?? 1;
    g.fillStyle = L.helmet; g.beginPath(); g.ellipse(hx, -94, 9.5, 11, 0, 0, 7); g.fill();
    if (hs) { g.save(); g.clip(); g.fillStyle = T; if (hs === 1) g.fillRect(hx - 2, -105, 4, 17); else if (hs === 2) { g.fillRect(hx - 5.5, -105, 2.5, 17); g.fillRect(hx + 3, -105, 2.5, 17); } else g.fillRect(hx, -106, 11, 24); g.restore(); }
    g.fillStyle = 'rgba(0,0,0,.18)'; g.beginPath(); g.ellipse(bl * 1.25 + 4, -92, 5, 9, 0, 0, 7); g.fill();
    g.restore();
  };
  const fallen = (g, x, y, s, L, t) => { // bike on its side, rider tumbling ahead
    const k = Math.min(1, t / 1.3);
    g.save(); g.translate(x, y); g.scale(s, s);
    g.save(); g.translate(30 * k, -8); g.rotate(1.45 * Math.min(1, t * 4) + k * .5); g.translate(0, 30); bikeBody(g, L, {}); g.restore();
    const hop = Math.abs(Math.sin(k * 7)) * 34 * (1 - k); g.translate(-38 * k, -12 - hop); g.rotate(-k * 11);
    line(g, '#23262d', 9, [[0, 8], [10, 18], [4, 27]]); line(g, '#23262d', 9, [[0, 8], [-9, 19], [-14, 26]]);
    rr(g, L.jacket, -11, -16, 22, 28, 6); line(g, L.jacket, 7, [[-9, -10], [-21, -15]]); line(g, L.jacket, 7, [[9, -10], [20, -2]]);
    g.fillStyle = L.helmet; g.beginPath(); g.arc(0, -23, 10, 0, 7); g.fill(); g.restore();
  };
  return { build, get: n => bank[n], rider, fallen, weapon, nCars: CARS.length };
})();
