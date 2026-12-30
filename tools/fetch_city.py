#!/usr/bin/env python3
"""Downloads one city area from OpenStreetMap once and bakes it into src/city_data.js.

Run only when changing the area: python3 tools/fetch_city.py. The game itself never goes online.
The raw download is cached in tools/.cache. Map data (c) OpenStreetMap contributors, ODbL.

Output, all in metres from the south-west corner (x east, y north), coordinates times 2 (0.5 m):
  ground: land use raster, run-length encoded rows (0 sea, 1 land, 2 green, 3 inland water)
  b: buildings [height_m, x0, y0, dx1, dy1, ...] (outer ring, deltas after the first point)
  r: streets [class, name index, x0, y0, dx1, dy1, ...]; n: street names
  t: tram lines, same shape as streets without class and name
  g: street graph for traffic, [[x, y], ...] nodes and [a, b, class] edges
"""
import json, math, urllib.parse, urllib.request
from collections import deque
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CACHE = ROOT / "tools" / ".cache" / "helsinki.json"
NAME = "Helsinki centre"
BBOX = (60.155, 24.915, 60.178, 24.965)  # south, west, north, east
CELL = 4                                 # raster metres

ROADS = {  # class: (OSM highway values, width m). Class order matters to the game.
    0: (("motorway", "trunk", "primary", "motorway_link", "trunk_link", "primary_link"), 15),
    1: (("secondary", "secondary_link"), 12),
    2: (("tertiary", "tertiary_link", "unclassified"), 10),
    3: (("residential", "living_street"), 8),
    4: (("pedestrian",), 9),
    5: (("service",), 5),
}
CLASS = {v: c for c, (vals, _) in ROADS.items() for v in vals}


def download():
    if CACHE.exists():
        return json.loads(CACHE.read_text())["elements"]
    s, w, n, e = BBOX
    b = f"({s},{w},{n},{e})"; big = f"({s - .015},{w - .02},{n + .017},{e + .02})"
    hw = "|".join(CLASS)
    q = (f'[out:json][timeout:90];(way["building"]{b};way["highway"~"^({hw})$"]{b};way["leisure"~"^(park|garden)$"]{b};'
         f'way["landuse"~"^(grass|forest)$"]{b};way["natural"~"^(coastline|water)$"]{big};relation["natural"="water"]{b};'
         f'way["railway"="tram"]{b};);out geom;')
    req = urllib.request.Request("https://overpass-api.de/api/interpreter", data=("data=" + urllib.parse.quote(q)).encode(),
                                 headers={"User-Agent": "knuckle-route-build"})
    with urllib.request.urlopen(req, timeout=180) as r:
        raw = r.read()
    CACHE.parent.mkdir(parents=True, exist_ok=True); CACHE.write_bytes(raw)
    return json.loads(raw)["elements"]


lat0, lon0 = BBOX[0], BBOX[1]
KX = 111320 * math.cos(math.radians((BBOX[0] + BBOX[2]) / 2)); KY = 110574
W = (BBOX[3] - BBOX[1]) * KX; H = (BBOX[2] - BBOX[0]) * KY
xy = lambda g: ((g["lon"] - lon0) * KX, (g["lat"] - lat0) * KY)


def height(t):
    for k in ("height", "building:height"):
        try: return max(3, min(120, float(t[k].split()[0].replace(",", "."))))
        except (KeyError, ValueError): pass
    try: return max(3, min(120, float(t["building:levels"]) * 3.3 + 1.5))
    except (KeyError, ValueError): pass
    b = t.get("building", "")
    if b in ("shed", "garage", "garages", "kiosk", "roof", "hut", "carport"): return 3.5
    if b in ("church", "cathedral"): return 30
    return 19  # typical central Helsinki block


def pack(pts):
    q = [(round(x * 2), round(y * 2)) for x, y in pts]
    out = [q[0][0], q[0][1]]
    for (ax, ay), (bx, by) in zip(q, q[1:]):
        if (ax, ay) != (bx, by): out += [bx - ax, by - ay]
    return out


def raster(els):
    gw, gh = math.ceil(W / CELL), math.ceil(H / CELL)
    grid = bytearray([1]) * (gw * gh)

    def cell(x, y): return int(x // CELL), int(y // CELL)

    def line(a, b, val, g):  # mark cells along a segment
        n = int(max(abs(b[0] - a[0]), abs(b[1] - a[1])) / (CELL / 2)) + 1
        for i in range(n + 1):
            cx, cy = cell(a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n)
            if 0 <= cx < gw and 0 <= cy < gh: g[cy * gw + cx] = val

    def fill_poly(pts, val):  # scanline fill of one ring
        ys = [p[1] for p in pts]
        for cy in range(max(0, int(min(ys) // CELL)), min(gh, int(max(ys) // CELL) + 1)):
            yc = (cy + .5) * CELL; xs = []
            for (x1, y1), (x2, y2) in zip(pts, pts[1:] + pts[:1]):
                if (y1 <= yc) != (y2 <= yc): xs.append(x1 + (yc - y1) * (x2 - x1) / (y2 - y1))
            xs.sort()
            for a, b in zip(xs[::2], xs[1::2]):
                for cx in range(max(0, int(a // CELL)), min(gw, int(b // CELL) + 1)): grid[cy * gw + cx] = val

    # Land: within ~24 m of a building or street. OSM has no coastline around Helsinki's inner
    # harbours, so a coastline flood fill leaks into the city; this rule follows the shore closely.
    land, dq = bytearray(gw * gh), deque()
    for e in els:
        t = e.get("tags", {})
        if e["type"] != "way" or not ("building" in t or t.get("highway")): continue
        p = [xy(g) for g in e["geometry"]]
        for a, b in zip(p, p[1:]): line(a, b, 1, land)
    for i, v in enumerate(land):
        if v: dq.append((i % gw, i // gw, 0))
    while dq:
        x, y, d = dq.popleft()
        if d >= 6: continue
        for nx, ny in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
            if 0 <= nx < gw and 0 <= ny < gh and not land[ny * gw + nx]: land[ny * gw + nx] = 1; dq.append((nx, ny, d + 1))
    for i, v in enumerate(land): grid[i] = 1 if v else 0
    # courtyards: small sea patches that do not reach the map edge are land
    seen = bytearray(gw * gh)
    for i in range(gw * gh):
        if grid[i] or seen[i]: continue
        comp, edge, dq = [], False, deque([i]); seen[i] = 1
        while dq:
            j = dq.popleft(); comp.append(j); x, y = j % gw, j // gw
            edge |= x in (0, gw - 1) or y in (0, gh - 1)
            for nx, ny in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
                k = ny * gw + nx
                if 0 <= nx < gw and 0 <= ny < gh and not grid[k] and not seen[k]: seen[k] = 1; dq.append(k)
        if not edge and len(comp) < 2500:
            for j in comp: grid[j] = 1
    for e in els:
        t = e.get("tags", {})
        if e["type"] != "way" or t.get("natural") == "coastline": continue
        if t.get("leisure") in ("park", "garden") or t.get("landuse") in ("grass", "forest"): fill_poly([xy(g) for g in e["geometry"]], 2)
    for e in els:
        t = e.get("tags", {})
        if t.get("natural") == "water":
            rings = [e["geometry"]] if e["type"] == "way" else [m["geometry"] for m in e.get("members", []) if m.get("role") == "outer" and "geometry" in m]
            for r in rings: fill_poly([xy(g) for g in r], 3)
    rle = []
    for y in range(gh):
        row, x, s = grid[y * gw:(y + 1) * gw], 0, []
        while x < gw:
            v, n = row[x], 1
            while x + n < gw and row[x + n] == v: n += 1
            s += [v, n]; x += n
        rle.append(s)
    return gw, gh, rle


els = download()
gw, gh, rle = raster(els)
inside = lambda p: -50 < p[0] < W + 50 and -50 < p[1] < H + 50
buildings, roads, trams, names = [], [], [], {}
nodes, edges, nid = [], [], {}
for e in els:
    if e["type"] != "way": continue
    t, pts = e.get("tags", {}), [xy(g) for g in e["geometry"]]
    if not any(inside(p) for p in pts): continue
    if "building" in t and len(pts) > 3:
        if pts[0] == pts[-1]: pts = pts[:-1]
        buildings.append([round(height(t))] + pack(pts))
    elif t.get("highway") in CLASS:
        c = CLASS[t["highway"]]; nm = t.get("name", "")
        roads.append([c, names.setdefault(nm, len(names))] + pack(pts))
        if c <= 3:  # drivable for traffic
            ids = []
            for n, p in zip(e["nodes"], pts):
                if n not in nid: nid[n] = len(nodes); nodes.append([round(p[0]), round(p[1])])
                ids.append(nid[n])
            one = t.get("oneway") in ("yes", "1")
            for a, b in zip(ids, ids[1:]): edges.append([a, b, c, 1 if one else 0])
    elif t.get("railway") == "tram":
        trams.append(pack(pts))

data = {"name": NAME, "w": round(W), "h": round(H), "cell": CELL, "gw": gw, "gh": gh, "ground": rle,
        "b": buildings, "r": roads, "n": list(names), "t": trams, "g": {"v": nodes, "e": edges}}
js = "// Generated by tools/fetch_city.py. Map data (c) OpenStreetMap contributors, ODbL.\n"
js += "KR.CITY = " + json.dumps(data, separators=(",", ":"), ensure_ascii=False) + ";\n"
(ROOT / "src" / "city_data.js").write_text(js, encoding="utf-8")
sea = sum(r[i + 1] for r in rle for i in range(0, len(r), 2) if r[i] == 0) / (gw * gh)
print(f"{NAME}: {W:.0f} x {H:.0f} m, {len(buildings)} buildings, {len(roads)} streets, {len(trams)} tram ways, "
      f"{len(nodes)} graph nodes, sea {sea:.0%}, {len(js) // 1024} KB")
