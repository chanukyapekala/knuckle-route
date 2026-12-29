// All sound is synthesised with WebAudio; there are no audio files.
KR.audio = (() => {
  let ac, master, eng, noiseBuf, musicGain, timer, step = 0, nextT = 0, pat, muted = false;
  const f = n => 440 * 2 ** ((n - 69) / 12);
  const init = () => {
    if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    ac = new C(); master = ac.createGain(); master.gain.value = muted ? 0 : .5; master.connect(ac.destination);
    noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const g = ac.createGain(), lp = ac.createBiquadFilter(), a = ac.createOscillator(), b = ac.createOscillator();
    g.gain.value = 0; lp.type = 'lowpass'; a.type = 'sawtooth'; b.type = 'square'; a.connect(lp); b.connect(lp); lp.connect(g); g.connect(master); a.start(); b.start();
    const w = ac.createBufferSource(), wg = ac.createGain(), wf = ac.createBiquadFilter();
    w.buffer = noiseBuf; w.loop = true; wf.type = 'bandpass'; wf.frequency.value = 900; wg.gain.value = 0; w.connect(wf); wf.connect(wg); wg.connect(master); w.start();
    eng = { g, lp, a, b, wg };
    musicGain = ac.createGain(); musicGain.gain.value = .32; musicGain.connect(master);
  };
  const burst = (t, dur, freq, vol, type = 'lowpass', out = master) => {
    const s = ac.createBufferSource(), g = ac.createGain(), fl = ac.createBiquadFilter();
    s.buffer = noiseBuf; fl.type = type; fl.frequency.value = freq;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur);
    s.connect(fl); fl.connect(g); g.connect(out); s.start(t, Math.random() * .4); s.stop(t + dur);
  };
  const tone = (t, dur, f0, f1, vol, type = 'square', out = master) => {
    const o = ac.createOscillator(), g = ac.createGain(); o.type = type;
    o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur);
    o.connect(g); g.connect(out); o.start(t); o.stop(t + dur);
  };
  const SFX = {
    punch: t => { burst(t, .12, 700, .9); tone(t, .1, 160, 60, .5, 'sine'); },
    kick: t => { burst(t, .16, 420, 1); tone(t, .14, 120, 45, .6, 'sine'); },
    whack: t => { burst(t, .09, 2600, .7, 'bandpass'); tone(t, .16, 420, 110, .4, 'triangle'); },
    swing: t => burst(t, .12, 1500, .18, 'bandpass'),
    crash: t => { burst(t, .9, 900, 1); burst(t + .05, .5, 3800, .5, 'highpass'); tone(t, .5, 140, 35, .7, 'sawtooth'); },
    pick: t => { tone(t, .08, 520, 540, .25); tone(t + .08, .14, 780, 800, .25); },
    close: t => tone(t, .16, 600, 1300, .16, 'triangle'),
    horn: t => { tone(t, .45, 392, 370, .14, 'sawtooth'); tone(t, .45, 494, 466, .14, 'sawtooth'); },
    boost: t => { burst(t, .7, 1800, .35, 'bandpass'); tone(t, .5, 140, 560, .2, 'sawtooth'); },
    beep: t => tone(t, .16, 440, 440, .3), go: t => tone(t, .5, 880, 880, .3),
    siren: t => { tone(t, .28, 620, 930, .1, 'triangle'); tone(t + .28, .28, 930, 620, .1, 'triangle'); },
    ui: t => tone(t, .05, 700, 640, .12, 'triangle'),
  };
  // Procedural riff: a random walk over a minor pentatonic scale, seeded per stage.
  const makePattern = seed => {
    const R = KR.rng(seed * 977), scale = [0, 3, 5, 7, 10, 12], root = 33 + Math.floor(R() * 6);
    const bass = [], lead = []; let i = 0, j = 3;
    for (let s = 0; s < 64; s++) {
      i = KR.clamp(i + Math.floor(R() * 3) - 1, 0, 4); j = KR.clamp(j + Math.floor(R() * 5) - 2, 0, 5);
      const shift = [0, 0, 5, 3][s >> 4];
      bass.push(s % 4 === 0 ? root + shift : R() < .72 ? root + shift + scale[i] : null);
      lead.push(s >= 32 && R() < .42 ? root + 36 + shift + scale[j] : null);
    }
    return { bass, lead, bpm: 138 + Math.floor(R() * 26) };
  };
  const tick = () => {
    if (!pat || !ac) return;
    const e = 30 / pat.bpm; // eighth note
    if (nextT < ac.currentTime - .5) nextT = ac.currentTime + .05;
    while (nextT < ac.currentTime + .15) {
      const s = step % 64, b = pat.bass[s], l = pat.lead[s];
      if (b) tone(nextT, e * .9, f(b), f(b), .34, 'sawtooth', musicGain);
      if (l) tone(nextT, e * 1.5, f(l), f(l) * .998, .16, 'square', musicGain);
      if (s % 4 === 0) tone(nextT, .12, 130, 42, .8, 'sine', musicGain);
      if (s % 4 === 2) burst(nextT, .13, 1900, .5, 'bandpass', musicGain);
      burst(nextT, .03, 7000, .16, 'highpass', musicGain);
      nextT += e; step++;
    }
  };
  return {
    init,
    play: n => { if (ac && !muted) SFX[n](ac.currentTime); },
    engine: (v, throttle, on, boost) => {
      if (!ac) return; const t = ac.currentTime;
      const gear = Math.min(5, Math.floor(v / 2100)), rpm = on ? .35 + .65 * ((v - gear * 2100) / 2100) : .2;
      const hz = 42 + Math.min(1.3, rpm) * 75 + gear * 9 + (boost ? 25 : 0);
      eng.a.frequency.setTargetAtTime(hz, t, .05); eng.b.frequency.setTargetAtTime(hz * .502, t, .05);
      eng.lp.frequency.setTargetAtTime(280 + rpm * 700 + throttle * 700, t, .08);
      eng.g.gain.setTargetAtTime(on ? .09 + throttle * .06 : 0, t, .08);
      eng.wg.gain.setTargetAtTime(on ? Math.min(.14, v / 90000) : 0, t, .1);
    },
    music: seed => { clearInterval(timer); pat = seed ? makePattern(seed) : null; step = 0; if (pat && ac) { nextT = ac.currentTime + .1; timer = setInterval(tick, 40); } },
    sleep: on => { if (!ac) return; clearInterval(timer); if (on) ac.suspend(); else { ac.resume(); if (pat) { nextT = ac.currentTime + .1; timer = setInterval(tick, 40); } } },
    toggle: () => { muted = !muted; if (master) master.gain.value = muted ? 0 : .5; return muted; },
    get muted() { return muted; },
  };
})();
