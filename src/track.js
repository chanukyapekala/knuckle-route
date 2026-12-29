// Builds a point-to-point road from a stage definition. Deterministic per seed.
KR.SEG = 200;      // segment length, world units
KR.ROAD = 2000;    // half road width, world units
KR.buildTrack = st => {
  const R = KR.rng(st.seed), segs = [], ease = t => (1 - Math.cos(Math.PI * t)) / 2;
  let y = 0;
  const add = (enter, hold, leave, curve, dy) => {
    const n = enter + hold + leave, y0 = y;
    for (let i = 0; i < n; i++) {
      const c = i < enter ? curve * (i / enter) ** 2 : i < enter + hold ? curve : curve * ease(1 - (i - enter - hold) / leave);
      const y1 = y, y2 = y0 + dy * ease((i + 1) / n);
      segs.push({ i: segs.length, curve: c, y1, y2, props: [] });
      y = y2;
    }
  };
  add(20, 60, 20, 0, 0);
  if (st.route) {
    // Real road: turn rate (mrad per metre, one segment per metre) to curve units; ~50 m radius bends give ~4.5.
    const t = KR.ROUTES[st.route].turn, n = Math.min(t.length, st.segs);
    for (let i = 0; i < n; i += 40) {
      let c = 0; for (let j = i; j < i + 40 && j < n; j++) c += t[j]; c = Math.max(-6, Math.min(6, c / 40 * .225));
      const dy = (y > st.hill ? -1 : y < -st.hill ? 1 : R() < .5 ? -1 : 1) * st.hill * R() * .3;
      add(0, Math.min(40, n - i), 0, c, dy);
    }
  }
  while (!st.route && segs.length < st.segs) {
    const k = R(), dir = R() < .5 ? -1 : 1, len = 25 + Math.floor(R() * 45), c = dir * (1.2 + R() * (st.curve - 1.2));
    const back = y > st.hill * 2 ? -1 : y < -st.hill ? 1 : (R() < .5 ? -1 : 1);
    const dy = back * st.hill * (.4 + R() * .9);
    if (k < .22) add(20, len, 20, 0, dy);
    else if (k < .7) add(len, len, len, c, R() < .6 ? dy : 0);
    else if (k < .85) { add(len, len >> 1, len, c, 0); add(len, len >> 1, len, -c, dy * .5); }
    else for (let i = 0; i < 4; i++) add(9, 6, 9, 0, (i % 2 ? -1 : 1) * st.hill * .28);
  }
  const finish = segs.length;
  add(20, 460, 20, 0, 0);

  // Scenery. hit = half width of the solid part, in road half widths (0 means decoration)
  const HIT = { spruce: .07, spruceS: .07, birch: .06, birchA: .06, rock: .16, rockS: .16, cabin: .55, cabinS: .55, tower: .75, block: .75, block1: .75, block2: .75, shop: .6, barrier: .04, stop: .12, lamp: .05, reed: 0, chevron: .08, mooseSign: .04 };
  for (let i = 12; i < segs.length; i++) {
    const s = segs[i];
    if (R() < st.density) {
      let type = st.props[Math.floor(R() * st.props.length)]; if (type === 'block') type = ['block', 'block1', 'block2'][Math.floor(R() * 3)]; const side = R() < .5 ? -1 : 1;
      const big = type.startsWith('cabin') || type === 'tower' || type.startsWith('block') || type === 'shop';
      if (big && i % 6) continue;
      const fixed = type === 'lamp' || type === 'barrier' || type === 'stop', near = type === 'lamp' ? 1.18 : type === 'barrier' ? 1.32 : type === 'stop' ? 1.4 : big ? (st.city ? 2.1 : 2.6) : 1.35;
      s.props.push({ type, x: side * (near + (fixed ? 0 : R() ** 1.6 * (st.city ? 1.5 : 4))), size: .8 + R() * .5, hit: HIT[type] });
    }
    if (Math.abs(s.curve) > 2.4 && i % 9 === 0) s.props.push({ type: 'chevron', x: s.curve > 0 ? -1.22 : 1.22, size: 1, hit: HIT.chevron, flip: s.curve < 0 });
  }
  const moose = [];
  for (let m = 0; m < st.moose; m++) {
    const at = Math.floor(finish * (.12 + .8 * (m + R() * .6) / st.moose));
    moose.push({ z: at * KR.SEG, x: (R() < .5 ? -1 : 1) * 1.7, awake: false });
    if (segs[at - 90]) segs[at - 90].props.push({ type: 'mooseSign', x: 1.25, size: 1, hit: HIT.mooseSign });
  }
  const items = [];
  for (let i = 260; i < finish - 100; i += 260 + Math.floor(R() * 260)) {
    const k = R();
    items.push({ z: i * KR.SEG, x: (R() - .5) * 1.5, type: k < .3 ? 'stick' : k < .5 ? 'fish' : k < .72 ? 'wrench' : 'oil' });
  }
  return { segs, finish, finishZ: finish * KR.SEG, moose, items };
};
