// Free ride: drive anywhere in a real city map (src/city_data.js, from OpenStreetMap), drawn in WebGL2.
// Map coordinates are metres: x east, n north. The GL world is x east, y up, z = -n.
KR.city = (() => {
  const D = KR.CITY, TAU = Math.PI * 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  let gl, prog, U = {}, world, models = {}, cv, hud, mini, miniCtx, built = false, night = false;
  let S = null; // state while riding

  // ---------- data ----------
  const unpack = a => { const p = [[a[0] / 2, a[1] / 2]]; for (let i = 2; i < a.length; i += 2) { const l = p[p.length - 1]; p.push([l[0] + a[i] / 2, l[1] + a[i + 1] / 2]); } return p; };
  const hash = (a, b) => { let h = (a * 374761393 + b * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  const ROADW = [15, 12, 10, 8, 9, 5], ROADY = [.09, .08, .07, .06, .04, .05];
  let roads, buildings, ground, segGrid, wallGrid, graph;
  const G = 16, key = (cx, cy) => cx * 65536 + cy;
  const gridAdd = (g, a, b, item) => {
    for (let cx = Math.floor(Math.min(a[0], b[0]) / G); cx <= Math.floor(Math.max(a[0], b[0]) / G); cx++)
      for (let cy = Math.floor(Math.min(a[1], b[1]) / G); cy <= Math.floor(Math.max(a[1], b[1]) / G); cy++) { const k = key(cx, cy); (g.get(k) || g.set(k, []).get(k)).push(item); }
  };
  const near = (g, x, n, r, f) => { for (let cx = Math.floor((x - r) / G); cx <= Math.floor((x + r) / G); cx++) for (let cy = Math.floor((n - r) / G); cy <= Math.floor((n + r) / G); cy++) { const l = g.get(key(cx, cy)); if (l) for (const it of l) f(it); } };
  const segDist = (x, n, a, b) => { const dx = b[0] - a[0], dn = b[1] - a[1], L = dx * dx + dn * dn || 1, t = clamp(((x - a[0]) * dx + (n - a[1]) * dn) / L, 0, 1), px = a[0] + dx * t, pn = a[1] + dn * t; return [Math.hypot(x - px, n - pn), px, pn, t]; };
  const groundAt = (x, n) => { const cx = Math.floor(x / D.cell), cy = Math.floor(n / D.cell); return cx < 0 || cy < 0 || cx >= D.gw || cy >= D.gh ? 1 : ground[cy * D.gw + cx]; };

  const load = () => {
    ground = new Uint8Array(D.gw * D.gh);
    D.ground.forEach((r, y) => { let x = 0; for (let i = 0; i < r.length; i += 2) { ground.fill(r[i], y * D.gw + x, y * D.gw + x + r[i + 1]); x += r[i + 1]; } });
    buildings = D.b.map(b => ({ h: b[0], p: unpack(b.slice(1)) }));
    roads = D.r.map(r => ({ c: r[0], name: D.n[r[1]], p: unpack(r.slice(2)) }));
    segGrid = new Map(); wallGrid = new Map();
    for (const r of roads) for (let i = 1; i < r.p.length; i++) gridAdd(segGrid, r.p[i - 1], r.p[i], { r, a: r.p[i - 1], b: r.p[i] });
    for (const b of buildings) if (b.h > 2.5) for (let i = 0; i < b.p.length; i++) gridAdd(wallGrid, b.p[i], b.p[(i + 1) % b.p.length], { a: b.p[i], b: b.p[(i + 1) % b.p.length] });
    const v = D.g.v, out = v.map(() => []);
    for (const [a, b, c, one] of D.g.e) { out[a].push({ to: b, c }); if (!one) out[b].push({ to: a, c }); }
    graph = { v, out, e: D.g.e.filter(e => out[e[0]].length) };
  };

  // ---------- geometry ----------
  // vertex: position 3, normal 3, colour 3, q 3 (u, v, kind). kind: 0 ground, 1 wall, 2+class road, 9 plain
  const mesh = () => ({ v: [], i: [], n: 0 });
  const vert = (m, x, y, n, nx, ny, nn, c, u, vv, k) => { m.v.push(x, y, -n, nx, ny, -nn, c[0], c[1], c[2], u, vv, k); return m.n++; };
  const triangulate = p => {
    let area = 0; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; area += a[0] * b[1] - b[0] * a[1]; }
    const idx = p.map((_, i) => i); if (area < 0) idx.reverse();
    const tris = [], cross = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    let guard = 0;
    while (idx.length > 3 && guard++ < 5000) {
      let found = false;
      for (let i = 0; i < idx.length; i++) {
        const i0 = idx[(i + idx.length - 1) % idx.length], i1 = idx[i], i2 = idx[(i + 1) % idx.length], a = p[i0], b = p[i1], c = p[i2];
        if (cross(a, b, c) <= 1e-9) continue;
        let inside = false;
        for (const j of idx) { if (j === i0 || j === i1 || j === i2) continue; const q = p[j]; if (cross(a, b, q) >= 0 && cross(b, c, q) >= 0 && cross(c, a, q) >= 0) { inside = true; break; } }
        if (inside) continue;
        tris.push(i0, i1, i2); idx.splice(i, 1); found = true; break;
      }
      if (!found) break;
    }
    if (idx.length >= 3) for (let i = 1; i < idx.length - 1; i++) tris.push(idx[0], idx[i], idx[i + 1]);
    return tris;
  };
  const hex = h => [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255];
  const WALLS = ['#d9c39a', '#e8dcc0', '#cfd3cf', '#c98f6b', '#e3cf8a', '#b9c4c9', '#efe9dc', '#a9b3a0', '#d7a98a'].map(hex);
  const ROOFS = ['#4a4f57', '#5b5148', '#3f6b5e', '#6a6f75'].map(hex);
  const ROADC = ['#3d4047', '#41444b', '#45484f', '#4a4d54', '#a9a294', '#55575c'].map(hex);

  const buildWorld = () => {
    const m = mesh(), P = (a, b, c) => m.i.push(a, b, c);
    // ground: one big quad; the shader colours it from the land use texture
    const g0 = -3000, gx = D.w + 3000, gn = D.h + 3000, z = [0, 0, 0];
    const q = [[g0, g0], [gx, g0], [gx, gn], [g0, gn]].map(([x, n]) => vert(m, x, 0, n, 0, 1, 0, z, 0, 0, 0));
    P(q[0], q[1], q[2]); P(q[0], q[2], q[3]);
    // streets
    for (const r of roads) {
      const w = ROADW[r.c] / 2, y = ROADY[r.c], col = ROADC[r.c], k = 2 + r.c; let u = 0;
      for (let i = 1; i < r.p.length; i++) {
        const a = r.p[i - 1], b = r.p[i], dx = b[0] - a[0], dn = b[1] - a[1], L = Math.hypot(dx, dn); if (L < .01) continue;
        const px = -dn / L * w, pn = dx / L * w;
        const v0 = vert(m, a[0] + px, y, a[1] + pn, 0, 1, 0, col, u, -1, k), v1 = vert(m, a[0] - px, y, a[1] - pn, 0, 1, 0, col, u, 1, k);
        const v2 = vert(m, b[0] + px, y, b[1] + pn, 0, 1, 0, col, u + L, -1, k), v3 = vert(m, b[0] - px, y, b[1] - pn, 0, 1, 0, col, u + L, 1, k);
        P(v0, v1, v2); P(v1, v3, v2); u += L;
      }
      for (let i = 0; i < r.p.length; i++) { // round joints at ends and bends, with no lane line
        if (i > 0 && i < r.p.length - 1) {
          const a = r.p[i - 1], b = r.p[i], c = r.p[i + 1], t1 = Math.atan2(b[1] - a[1], b[0] - a[0]), t2 = Math.atan2(c[1] - b[1], c[0] - b[0]);
          if (Math.abs(((t2 - t1 + 3 * Math.PI) % TAU) - Math.PI) < .15) continue;
        }
        const [x, n] = r.p[i], c0 = vert(m, x, y - .002, n, 0, 1, 0, col, 0, .5, k);
        const ring = []; for (let s = 0; s < 8; s++) ring.push(vert(m, x + Math.cos(s * TAU / 8) * w, y - .002, n + Math.sin(s * TAU / 8) * w, 0, 1, 0, col, 0, .5, k));
        for (let s = 0; s < 8; s++) P(c0, ring[s], ring[(s + 1) % 8]);
      }
    }
    // tram rails
    const steel = hex('#8d939b');
    for (const t of D.t) {
      const p = unpack(t);
      for (let i = 1; i < p.length; i++) {
        const a = p[i - 1], b = p[i], dx = b[0] - a[0], dn = b[1] - a[1], L = Math.hypot(dx, dn); if (L < .01) continue;
        for (const off of [-.72, .72]) {
          const ox = -dn / L, on = dx / L, w0 = off - .06, w1 = off + .06;
          const v0 = vert(m, a[0] + ox * w0, .11, a[1] + on * w0, 0, 1, 0, steel, 0, 0, 9), v1 = vert(m, a[0] + ox * w1, .11, a[1] + on * w1, 0, 1, 0, steel, 0, 0, 9);
          const v2 = vert(m, b[0] + ox * w0, .11, b[1] + on * w0, 0, 1, 0, steel, 0, 0, 9), v3 = vert(m, b[0] + ox * w1, .11, b[1] + on * w1, 0, 1, 0, steel, 0, 0, 9);
          P(v0, v1, v2); P(v1, v3, v2);
        }
      }
    }
    // buildings
    buildings.forEach((b, bi) => {
      const p = b.p, h = b.h, wall = WALLS[Math.floor(hash(bi, 1) * WALLS.length)], roof = ROOFS[Math.floor(hash(bi, 2) * ROOFS.length)];
      let u = 0;
      for (let i = 0; i < p.length; i++) {
        const a = p[i], c = p[(i + 1) % p.length], dx = c[0] - a[0], dn = c[1] - a[1], L = Math.hypot(dx, dn); if (L < .01) continue;
        const nx = dn / L, nn = -dx / L;
        const v0 = vert(m, a[0], 0, a[1], nx, 0, nn, wall, u, 0, 1), v1 = vert(m, c[0], 0, c[1], nx, 0, nn, wall, u + L, 0, 1);
        const v2 = vert(m, c[0], h, c[1], nx, 0, nn, wall, u + L, h, 1), v3 = vert(m, a[0], h, a[1], nx, 0, nn, wall, u, h, 1);
        P(v0, v1, v2); P(v0, v2, v3); u += L;
      }
      const base = m.n; for (const [x, n] of p) vert(m, x, h, n, 0, 1, 0, roof, 0, 0, 9);
      for (const t of triangulate(p)) m.i.push(base + t);
    });
    return upload(m);
  };

  const box = (m, x0, y0, z0, x1, y1, z1, c) => { // axis-aligned box in model space (x forward, y up, z left)
    const F = [[[1, 0, 0], [[x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1]]], [[-1, 0, 0], [[x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [x0, y0, z0]]],
      [[0, 1, 0], [[x0, y1, z0], [x0, y1, z1], [x1, y1, z1], [x1, y1, z0]]], [[0, -1, 0], [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]]],
      [[0, 0, 1], [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]]], [[0, 0, -1], [[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]]]];
    for (const [nrm, q] of F) { const s = q.map(([x, y, z]) => { m.v.push(x, y, z, ...nrm, ...c, 0, 0, 9); return m.n++; }); m.i.push(s[0], s[1], s[2], s[0], s[2], s[3]); }
  };
  // The player's bike and rider, in the colours and designs of the rider profile (KR.LOOKS).
  let bikeKey = '';
  const setLook = L => {
    const key = JSON.stringify(L); if (key === bikeKey) return; bikeKey = key;
    const bike = mesh(), dk = hex('#16181d'), tyre = hex('#0d0e10'), body = hex(L.bike), jacket = hex(L.jacket), helm = hex(L.helmet), trim = hex(L.trim || L.jacket);
    box(bike, .55, 0, -.06, 1.05, .5, .06, tyre); box(bike, -.95, 0, -.07, -.45, .5, .07, tyre);
    box(bike, -.6, .38, -.16, .75, .72, .16, body); box(bike, .55, .6, -.3, .7, .66, .3, dk); box(bike, -.75, .7, -.15, .05, .82, .15, dk);
    box(bike, -.45, .82, -.2, .15, 1.45, .2, jacket); box(bike, .05, 1.1, -.36, .55, 1.25, .36, jacket); box(bike, -.2, 1.45, -.15, .15, 1.75, .15, helm);
    box(bike, -.25, .4, -.28, .25, .85, -.18, hex('#2b2f36')); box(bike, -.25, .4, .18, .25, .85, .28, hex('#2b2f36')); box(bike, .1, 1.55, -.14, .17, 1.68, .14, hex('#26323d'));
    const hs = L.helmetStyle ?? 1, ss = L.suitStyle || 0, bs = L.bikeStyle || 0;
    if (hs === 1) box(bike, -.21, 1.5, -.035, .16, 1.76, .035, trim);
    if (hs === 2) for (const z of [-.08, .08]) box(bike, -.21, 1.5, z - .025, .16, 1.76, z + .025, trim);
    if (hs === 3) box(bike, -.21, 1.44, 0, .16, 1.76, .16, trim);
    if (ss === 1) box(bike, -.46, .9, -.04, -.44, 1.45, .04, trim);
    if (ss === 2) box(bike, -.46, 1.12, -.21, .16, 1.22, .21, trim);
    if (ss === 3) for (const z of [-1, 1]) box(bike, -.46, 1.24, z > 0 ? .02 : -.17, -.44, 1.31, z > 0 ? .17 : -.02, trim);
    if (bs === 1) box(bike, -.6, .72, -.04, .75, .735, .04, trim);
    if (bs === 2) for (const z of [-.09, .09]) box(bike, -.6, .72, z - .025, .75, .735, z + .025, trim);
    if (bs === 3) for (const z of [-1, 1]) { box(bike, -.8, .36, z > 0 ? .17 : -.36, -.3, .7, z > 0 ? .36 : -.17, hex(KR.mix(L.bike, '#000000', .45))); box(bike, -.81, .7, z > 0 ? .16 : -.37, -.29, .75, z > 0 ? .37 : -.16, trim); }
    if (models.bike) { gl.deleteVertexArray(models.bike.vao); gl.deleteBuffer(models.bike.vb); gl.deleteBuffer(models.bike.ib); }
    models.bike = upload(bike);
  };
  const buildModels = () => {
    const car = mesh(), tyre = hex('#0d0e10'), glass = hex('#26323d'), lamp = hex('#fffbe0'), tail = hex('#e0242b');
    box(car, -2.2, .25, -.9, 2.2, 1.0, .9, [1, 1, 1]); box(car, -1.2, 1.0, -.82, .9, 1.5, .82, glass);
    box(car, 2.18, .55, -.8, 2.24, .75, -.5, lamp); box(car, 2.18, .55, .5, 2.24, .75, .8, lamp); box(car, -2.24, .6, -.8, -2.18, .78, -.5, tail); box(car, -2.24, .6, .5, -2.18, .78, .8, tail);
    for (const [x, z] of [[1.4, -.92], [1.4, .78], [-1.4, -.92], [-1.4, .78]]) box(car, x - .35, 0, z, x + .35, .65, z + .14, tyre);
    models.car = upload(car);
  };

  const upload = m => {
    const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
    const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(m.v), gl.STATIC_DRAW);
    [3, 3, 3, 3].forEach((n, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 48, i * 12); });
    const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(m.i), gl.STATIC_DRAW);
    gl.bindVertexArray(null); return { vao, vb, ib, count: m.i.length, verts: m.n };
  };

  // ---------- shaders ----------
  const VS = `#version 300 es
  layout(location=0) in vec3 p; layout(location=1) in vec3 n; layout(location=2) in vec3 c; layout(location=3) in vec3 q;
  uniform mat4 vp, model; uniform vec3 tint; out vec3 wp, wn, col, uq;
  void main() { vec4 w = model * vec4(p, 1.); wp = w.xyz; wn = mat3(model) * n; col = c * tint; uq = q; gl_Position = vp * w; }`;
  const FS = `#version 300 es
  precision highp float; in vec3 wp, wn, col, uq; uniform vec3 cam, sun, fogc; uniform float night, time; uniform vec2 size; uniform sampler2D land; out vec4 o;
  float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  void main() {
    vec3 c = col, e = vec3(0.); int k = int(uq.z + .5);
    if (k == 0) {
      vec2 t = vec2(wp.x, -wp.z) / size; vec4 l = (t.x < 0. || t.y < 0. || t.x > 1. || t.y > 1.) ? vec4(0.) : texture(land, t);
      c = mix(vec3(.74, .72, .68), vec3(.43, .60, .32), smoothstep(.35, .65, l.g));
      float sea = smoothstep(.35, .65, max(l.r, l.b)); float wave = .03 * sin(wp.x * .15 + time * 1.3) * sin(-wp.z * .17 + time);
      c = mix(c, vec3(.17, .36, .52) + wave, sea);
    } else if (k == 1) {
      float fl = fract(uq.y / 3.3), cl = fract(uq.x / 3.2); vec2 id = floor(vec2(uq.x / 3.2, uq.y / 3.3));
      bool win = uq.y > 3.6 && fl > .3 && fl < .78 && cl > .22 && cl < .78;
      if (uq.y < 3.4 && cl > .12 && cl < .88 && uq.y > .3) { c = mix(vec3(.2, .24, .28), vec3(1., .86, .6), night); e = vec3(1., .82, .55) * .5 * night; }
      else if (win) { float lit = step(.55, h21(id + floor(wp.xz * .01))); c = mix(vec3(.30, .38, .46), vec3(.12, .14, .2), night); e = vec3(1., .85, .55) * lit * night; }
      if (fract(uq.y / 3.3) > .96) c *= .85;
    } else if (k >= 2 && k <= 7) {
      float a = abs(uq.y);
      if (a > .9 && uq.y != .5) c = mix(c, vec3(.62, .6, .56), .8);
      if (k <= 4 && a < .045 && fract(uq.x / 9.) < .5) c = vec3(.95, .93, .85);
      if (k <= 3 && abs(a - .5) < .025 && fract(uq.x / 4.) < .6) c = vec3(.85, .85, .82);
      c *= .94 + .06 * h21(floor(wp.xz * 2.));
    }
    vec3 nn = normalize(wn); if (dot(nn, cam - wp) < 0.) nn = -nn;
    float d = max(dot(nn, sun), 0.), amb = mix(.58, .2, night), dif = mix(.5, .12, night);
    vec3 lit = c * (amb + dif * d) + e;
    if (night > .5) lit += c * vec3(1., .8, .55) * .25 * smoothstep(60., 0., length(wp - cam));
    float f = smoothstep(120., mix(1100., 700., night), length(wp - cam));
    o = vec4(mix(lit, fogc, f), 1.);
  }`;
  const compile = () => {
    const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(x)); return x; };
    prog = gl.createProgram(); gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(prog));
    for (const u of ['vp', 'model', 'tint', 'cam', 'sun', 'fogc', 'night', 'time', 'size', 'land']) U[u] = gl.getUniformLocation(prog, u);
    // land use texture: r sea, g green, b inland water; linear filtering smooths the shore
    const px = new Uint8Array(D.gw * D.gh * 4);
    for (let i = 0; i < ground.length; i++) { const v = ground[i]; px[i * 4] = v === 0 ? 255 : 0; px[i * 4 + 1] = v === 2 ? 255 : 0; px[i * 4 + 2] = v === 3 ? 255 : 0; px[i * 4 + 3] = 255; }
    const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, D.gw, D.gh, 0, gl.RGBA, gl.UNSIGNED_BYTE, px);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  };

  // ---------- matrices (column-major) ----------
  const persp = (fy, as, n, f) => { const t = 1 / Math.tan(fy / 2); return [t / as, 0, 0, 0, 0, t, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, 2 * f * n / (n - f), 0]; };
  const look = (e, t) => {
    let z = [e[0] - t[0], e[1] - t[1], e[2] - t[2]], l = Math.hypot(...z); z = z.map(v => v / l);
    let x = [z[2], 0, -z[0]]; l = Math.hypot(...x) || 1; x = x.map(v => v / l); const y = [z[1] * x[2] - z[2] * x[1], z[2] * x[0] - z[0] * x[2], z[0] * x[1] - z[1] * x[0]];
    return [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -(x[0] * e[0] + x[1] * e[1] + x[2] * e[2]), -(y[0] * e[0] + y[1] * e[1] + y[2] * e[2]), -(z[0] * e[0] + z[1] * e[1] + z[2] * e[2]), 1];
  };
  const mul = (a, b) => { const o = new Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; };
  const place = (x, y, n, h, lean = 0) => { // model: forward +x turned to map heading h, then leaned about the forward axis
    const c = Math.cos(h), s = Math.sin(h), cl = Math.cos(lean), sl = Math.sin(lean);
    return [c, 0, -s, 0, s * sl, cl, c * sl, 0, s * cl, -sl, c * cl, 0, x, y, -n, 1];
  };
  const ID = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];

  // ---------- simulation ----------
  const spawnAt = () => {
    let best = null, bd = 1e9; const tx = 1410, tn = 1540; // Erottaja on Mannerheimintie
    for (const r of roads) if (r.c <= 1) for (let i = 1; i < r.p.length; i++) { const [d] = segDist(tx, tn, r.p[i - 1], r.p[i]); if (d < bd && (r.name === 'Mannerheimintie' || !best)) { bd = d; best = [r.p[i - 1], r.p[i]]; } }
    const [a, b] = best; return { x: (a[0] + b[0]) / 2, n: (a[1] + b[1]) / 2, h: Math.atan2(b[1] - a[1], b[0] - a[0]) };
  };
  const start = look => {
    const s = spawnAt(); setLook(look || KR.PLAYER_LOOK);
    S = { x: s.x, n: s.n, h: s.h, v: 0, lean: 0, cam: null, cars: [], bumps: 0, splash: 0, t: 0, msg: '', msgT: 0, street: '', shake: 0, last: s, km: 0, top: 0 };
    for (let i = 0; i < 70; i++) spawnCar(true);
  };
  const CARC = ['#c8402f', '#2f6fb0', '#d8d8d2', '#3e7d57', '#e0a526', '#5a5f6b', '#1d1f24', '#8a3b8f'].map(hex);
  const spawnCar = initial => {
    for (let k = 0; k < 40; k++) {
      const e = graph.e[Math.floor(Math.random() * graph.e.length)], A = graph.v[e[0]], d = Math.hypot(A[0] - S.x, A[1] - S.n);
      if (d < (initial ? 30 : 160) || d > 450) continue;
      const o = graph.out[e[0]].find(o => o.to === e[1]); if (!o) continue;
      S.cars.push({ from: e[0], to: e[1], t: 0, v: [14, 13, 11, 8][o.c] * (.8 + Math.random() * .3), c: o.c, col: CARC[Math.floor(Math.random() * CARC.length)], x: A[0], n: A[1], h: 0, wait: 0 });
      return;
    }
  };
  const carPos = c => {
    const A = graph.v[c.from], B = graph.v[c.to], dx = B[0] - A[0], dn = B[1] - A[1], L = Math.hypot(dx, dn) || 1, off = c.c <= 1 ? 2.8 : 1.9;
    c.len = L; c.h = Math.atan2(dn, dx); c.x = A[0] + dx / L * c.t + dn / L * off; c.n = A[1] + dn / L * c.t - dx / L * off;
  };
  const say = (m, t = 2.5) => { S.msg = m; S.msgT = t; };

  const step = (inp, dt) => {
    const s = S; s.t += dt; s.msgT -= dt; s.shake = Math.max(0, s.shake - dt * 2);
    // bike
    const top = inp.boostHeld ? 50 : 38, acc = inp.gas ? (s.v < 0 ? 18 : 9 * (1 - s.v / top)) : 0;
    s.v += acc * dt - (inp.brake ? (s.v > 0 ? 22 : 5) : 0) * dt - (s.v * .12 + Math.sign(s.v) * .6) * dt;
    if (!inp.gas && !inp.brake && Math.abs(s.v) < .4) s.v = 0;
    s.v = clamp(s.v, -6, top);
    const grip = clamp(1.9 - Math.abs(s.v) / 30, .55, 1.9), steer = -inp.steer * grip * clamp(Math.abs(s.v) / 6, 0, 1) * Math.sign(s.v || 1);
    s.h += steer * dt; s.lean += (clamp(steer * Math.abs(s.v) / 40, -.6, .6) - s.lean) * Math.min(1, dt * 8);
    for (let sub = 0; sub < 3; sub++) {
      s.x += Math.cos(s.h) * s.v * dt / 3; s.n += Math.sin(s.h) * s.v * dt / 3;
      near(wallGrid, s.x, s.n, 2, w => {
        const [d, px, pn] = segDist(s.x, s.n, w.a, w.b);
        if (d < .7) {
          const k = (.7 - d) / (d || 1); s.x += (s.x - px) * k; s.n += (s.n - pn) * k;
          // glancing: slide along the wall; head on: bounce back
          const tx = w.b[0] - w.a[0], tn = w.b[1] - w.a[1], tl = Math.hypot(tx, tn) || 1, along = (Math.cos(s.h) * tx + Math.sin(s.h) * tn) / tl;
          if (Math.abs(along) > .6) { s.h = Math.atan2(tn * Math.sign(along), tx * Math.sign(along)); s.v *= .97; }
          else { if (Math.abs(s.v) > 8) { s.bumps++; s.shake = .5; say('Ouch. That was a wall.'); KR.audio.play('crash'); } s.v = -Math.min(3, Math.abs(s.v) * .2) * Math.sign(s.v || 1); }
        }
      });
    }
    s.km += Math.abs(s.v) * dt / 1000; s.top = Math.max(s.top, Math.abs(s.v));
    if (s.x < 0 || s.n < 0 || s.x > D.w || s.n > D.h) { s.x = clamp(s.x, 0, D.w); s.n = clamp(s.n, 0, D.h); s.v *= .5; say('Edge of the map'); }
    if (groundAt(s.x, s.n) === 0 || groundAt(s.x, s.n) === 3) { s.splash++; say('Splash! Back on the street.', 3); s.x = s.last.x; s.n = s.last.n; s.h = s.last.h; s.v = 0; }
    // street name and last safe point
    let bd = 25, br = null; near(segGrid, s.x, s.n, 12, g => { const [d] = segDist(s.x, s.n, g.a, g.b); if (d < bd) { bd = d; br = g; } });
    if (br) { if (br.r.name) s.street = br.r.name; if (bd < ROADW[br.r.c] / 2 && Math.floor(s.t * 2) % 2 === 0) s.last = { x: s.x, n: s.n, h: s.h }; }
    // traffic
    for (const c of s.cars) {
      carPos(c);
      const fx = Math.cos(c.h), fn = Math.sin(c.h), rx = s.x - c.x, rn = s.n - c.n, ahead = rx * fx + rn * fn, side = Math.abs(rx * fn - rn * fx);
      const blocked = ahead > 0 && ahead < 12 && side < 2.2;
      c.t += (blocked ? 0 : c.v) * dt;
      if (Math.hypot(rx, rn) < 2.4) { // bump
        const k = 2.4 / (Math.hypot(rx, rn) || 1); s.x = c.x + rx * k; s.n = c.n + rn * k;
        if (Math.abs(s.v - c.v) > 6) { s.bumps++; s.shake = .6; say('Watch the traffic!'); KR.audio.play('crash'); } s.v *= .4;
      }
      if (c.t >= c.len) {
        const outs = graph.out[c.to].filter(o => o.to !== c.from), pick = (outs.length ? outs : graph.out[c.to]);
        if (!pick.length) { c.dead = true; continue; }
        const o = pick[Math.floor(Math.random() * pick.length)]; c.t -= c.len; c.from = c.to; c.to = o.to; c.c = o.c; c.v = [14, 13, 11, 8][o.c] * (.8 + Math.random() * .3);
      }
      if (Math.hypot(c.x - s.x, c.n - s.n) > 520) c.dead = true;
    }
    s.cars = s.cars.filter(c => !c.dead); while (s.cars.length < 70) { const n = s.cars.length; spawnCar(false); if (s.cars.length === n) break; }
    // chase camera, eased per simulation step so it does not depend on the frame rate
    const want = [s.x - Math.cos(s.h) * 7.5, 3.1 + Math.abs(s.v) * .02, s.n - Math.sin(s.h) * 7.5];
    s.cam = s.cam ? s.cam.map((v, i) => v + (want[i] - v) * (1 - Math.exp(-dt * 9))) : want;
    KR.audio.engine(Math.abs(s.v) * 3.6 * 60, inp.gas, true, inp.boostHeld);
  };

  // ---------- drawing ----------
  const resize = () => { const d = Math.min(1.5, devicePixelRatio || 1), w = Math.round(innerWidth * d), h = Math.round(innerHeight * d); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; } };
  const drawMini = () => {
    if (!mini) {
      mini = document.createElement('canvas'); const k = .12; mini.width = Math.ceil(D.w * k); mini.height = Math.ceil(D.h * k); const g = mini.getContext('2d');
      g.fillStyle = '#2b5b80'; g.fillRect(0, 0, mini.width, mini.height);
      for (let y = 0; y < D.gh; y++) for (let x = 0; x < D.gw; x++) { const v = ground[y * D.gw + x]; if (v === 1 || v === 2) { g.fillStyle = v === 2 ? '#5d8a46' : '#9b968c'; g.fillRect(x * D.cell * k, mini.height - (y + 1) * D.cell * k, D.cell * k + .6, D.cell * k + .6); } }
      g.fillStyle = '#c9c2b2'; for (const b of buildings) { g.beginPath(); b.p.forEach(([x, n], i) => i ? g.lineTo(x * k, mini.height - n * k) : g.moveTo(x * k, mini.height - n * k)); g.fill(); }
      g.lineCap = 'round'; for (const r of roads) if (r.c !== 5) { g.strokeStyle = r.c <= 1 ? '#ffd23c' : '#f4f1e8'; g.lineWidth = Math.max(1, ROADW[r.c] * k); g.beginPath(); r.p.forEach(([x, n], i) => i ? g.lineTo(x * k, mini.height - n * k) : g.moveTo(x * k, mini.height - n * k)); g.stroke(); }
      mini.k = k;
    }
    const c = miniCtx, R = 85, k = mini.k * 1.6; c.clearRect(0, 0, 190, 190); c.save(); c.beginPath(); c.arc(95, 95, R, 0, TAU); c.clip();
    c.fillStyle = '#2b5b80'; c.fillRect(0, 0, 190, 190);
    c.translate(95, 95); c.rotate(S.h - Math.PI / 2); c.scale(1.6, 1.6); c.drawImage(mini, -S.x * mini.k, -(mini.height - S.n * mini.k)); c.restore();
    c.fillStyle = '#ff4f4f'; c.beginPath(); c.moveTo(95, 85); c.lineTo(102, 102); c.lineTo(95, 98); c.lineTo(88, 102); c.fill();
    c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = 4; c.beginPath(); c.arc(95, 95, R, 0, TAU); c.stroke();
  };
  const render = () => {
    if (!S) return; resize(); const s = S;
    gl.viewport(0, 0, cv.width, cv.height);
    const sky = night ? [.04, .06, .13] : [.72, .82, .9]; gl.clearColor(...sky, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST);
    const fx = Math.cos(s.h), fn = Math.sin(s.h), sh = s.shake * (Math.random() - .5) * .4;
    if (!s.cam) s.cam = [s.x - fx * 7.5, 3.1, s.n - fn * 7.5];
    const eye = [s.cam[0] + sh, s.cam[1], -s.cam[2]], tgt = [s.x + fx * 8, 1.2, -(s.n + fn * 8)];
    const vp = mul(persp((62 + Math.abs(s.v) * .25) * Math.PI / 180, cv.width / cv.height, .3, 3000), look(eye, tgt));
    gl.useProgram(prog);
    gl.uniformMatrix4fv(U.vp, false, vp); gl.uniform3fv(U.cam, eye); gl.uniform3fv(U.sun, night ? [-.3, .5, -.2] : [.45, .78, .42]); gl.uniform3fv(U.fogc, sky);
    gl.uniform1f(U.night, night ? 1 : 0); gl.uniform1f(U.time, s.t); gl.uniform2f(U.size, D.gw * D.cell, D.gh * D.cell); gl.uniform1i(U.land, 0);
    gl.uniformMatrix4fv(U.model, false, ID); gl.uniform3f(U.tint, 1, 1, 1);
    gl.bindVertexArray(world.vao); gl.drawElements(gl.TRIANGLES, world.count, gl.UNSIGNED_INT, 0);
    gl.bindVertexArray(models.car.vao);
    for (const c of s.cars) { if (Math.hypot(c.x - s.x, c.n - s.n) > 700) continue; gl.uniformMatrix4fv(U.model, false, place(c.x, 0, c.n, c.h)); gl.uniform3fv(U.tint, c.col); gl.drawElements(gl.TRIANGLES, models.car.count, gl.UNSIGNED_INT, 0); }
    gl.bindVertexArray(models.bike.vao); gl.uniform3f(U.tint, 1, 1, 1);
    gl.uniformMatrix4fv(U.model, false, place(s.x, 0, s.n, s.h, s.lean)); gl.drawElements(gl.TRIANGLES, models.bike.count, gl.UNSIGNED_INT, 0);
    gl.bindVertexArray(null);
    hud.speed.textContent = Math.round(Math.abs(s.v) * 3.6); hud.street.textContent = s.street || D.name;
    hud.msg.textContent = s.msgT > 0 ? s.msg : ''; hud.km.textContent = s.km.toFixed(1) + ' km';
    drawMini();
  };

  // ---------- setup ----------
  const init = () => {
    if (built) return true;
    cv = document.createElement('canvas'); cv.id = 'city'; cv.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;display:none';
    document.body.insertBefore(cv, document.getElementById('ui'));
    gl = cv.getContext('webgl2', { antialias: true, powerPreference: 'low-power' });
    if (!gl) return false;
    load(); compile(); world = buildWorld(); buildModels();
    const h = document.createElement('div'); h.id = 'cityhud';
    h.style.cssText = 'position:fixed;inset:0;pointer-events:none;display:none;font:700 18px system-ui,sans-serif;color:#fff;text-shadow:0 2px 4px rgba(0,0,0,.6)';
    h.innerHTML = `<div style="position:absolute;left:24px;top:18px"><div data-k="street" style="font-size:26px"></div><div style="opacity:.8;font-size:14px">${D.name} · Esc menu · N day/night</div></div>
      <div style="position:absolute;right:28px;bottom:22px;text-align:right"><span data-k="speed" style="font-size:54px"></span> km/h<div data-k="km" style="font-size:14px;opacity:.8"></div></div>
      <div data-k="msg" style="position:absolute;left:0;right:0;top:38%;text-align:center;font-size:30px"></div>
      <canvas width="190" height="190" style="position:absolute;inset:auto auto 20px 20px;margin:0;width:190px;height:190px"></canvas>
      <div style="position:absolute;right:10px;top:8px;font-size:11px;opacity:.7">Map data © OpenStreetMap contributors</div>`;
    document.body.appendChild(h); hud = { el: h }; h.querySelectorAll('[data-k]').forEach(e => hud[e.dataset.k] = e); miniCtx = h.querySelector('canvas').getContext('2d');
    built = true; return true;
  };
  const show = on => { cv.style.display = hud.el.style.display = on ? 'block' : 'none'; };
  return {
    init, start, render, show,
    step: (inp, dt = 1 / 60) => step(inp, dt),
    toggleNight: () => { night = !night; },
    get state() { return S; },
    stats: () => ({ verts: world.verts, tris: world.count / 3, buildings: buildings.length, streets: roads.length }),
  };
})();
