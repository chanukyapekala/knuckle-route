#!/usr/bin/env python3
"""Fetches real road shapes once from OpenStreetMap (Overpass API) and bakes them into src/routes.js.

Run only when changing routes: python3 tools/fetch_routes.py. The game itself never goes online.
Responses are cached in tools/.cache so reruns do not hit the server.
Road data (c) OpenStreetMap contributors, ODbL.
"""
import heapq, json, math, time, urllib.parse, urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CACHE = ROOT / "tools" / ".cache"

# name: (OSM road name regex, bbox south,west,north,east, start hint lat,lon).
# The path follows only ways with that name, honouring one-way carriageways, from the node
# nearest the hint to the reachable node farthest from it.
ROUTES = {
    "mannerheimintie": ("^Mannerheimintie$", (60.166, 24.900, 60.200, 24.945), (60.1685, 24.9410)),
    "lansivayla":      ("^Länsiväylä$", (60.150, 24.790, 60.170, 24.915), (60.1625, 24.9130)),
    "kehaI":           ("^Kehä I$", (60.205, 24.790, 60.245, 24.960), (60.2190, 24.8000)),
    "kehaIII":         ("^Kehä III$", (60.270, 24.850, 60.310, 25.060), (60.2770, 24.8500)),
    "tampere":         ("^Hervannan valtaväylä$", (61.440, 23.770, 61.500, 23.870), (61.4950, 23.7800)),
}
STEP = 1.0  # metres per game segment (KR.SEG = 200 world units, about 0.93 m at the km/h scale)


def overpass(name, rx, bb):
    f = CACHE / f"{name}.json"
    if f.exists():
        return json.loads(f.read_text())
    q = f'[out:json][timeout:25];way["highway"]["name"~"{rx}"]({bb[0]},{bb[1]},{bb[2]},{bb[3]});out geom;'
    req = urllib.request.Request("https://overpass-api.de/api/interpreter",
                                 data=("data=" + urllib.parse.quote(q)).encode(),
                                 headers={"User-Agent": "knuckle-route-build"})
    for wait in (0, 20, 60):
        time.sleep(wait)
        try:
            with urllib.request.urlopen(req, timeout=60) as r:
                ways = json.load(r)["elements"]
            break
        except urllib.error.HTTPError as e:
            if e.code != 429 or wait == 60:
                raise
    CACHE.mkdir(exist_ok=True)
    f.write_text(json.dumps(ways))
    time.sleep(5)
    return ways


def road_path(ways, hint):
    pos, adj = {}, {}
    for w in ways:
        tags = w.get("tags", {})
        one = tags.get("oneway") in ("yes", "1") or tags.get("highway", "").endswith("motorway")
        for n, g in zip(w["nodes"], w["geometry"]):
            pos[n] = (g["lat"], g["lon"])
        for u, v in zip(w["nodes"], w["nodes"][1:]):
            adj.setdefault(u, []).append(v)
            if not one:
                adj.setdefault(v, []).append(u)

    def d(u, v):
        (a1, o1), (a2, o2) = pos[u], pos[v]
        return math.hypot((a2 - a1) * 111320, (o2 - o1) * 111320 * math.cos(math.radians(a1)))

    k = lambda n: (pos[n][0] - hint[0]) ** 2 + ((pos[n][1] - hint[1]) * .5) ** 2

    def search(src):
        dist, prev, pq = {src: 0}, {}, [(0, src)]
        while pq:
            du, u = heapq.heappop(pq)
            if du > dist[u]:
                continue
            for v in adj.get(u, []):
                nd = du + d(u, v)
                if nd < dist.get(v, 1e18):
                    dist[v], prev[v] = nd, u
                    heapq.heappush(pq, (nd, v))
        return max(dist, key=k), prev

    # the nearest node may sit at the end of the opposite carriageway: try a few, keep the farthest reach
    src, (dst, prev) = max(((s, search(s)) for s in sorted(adj, key=k)[:40]), key=lambda r: k(r[1][0]))
    path = [dst]
    while path[-1] != src:
        path.append(prev[path[-1]])
    return [pos[n] for n in reversed(path)]  # (lat, lon)


def to_xy(pts):
    lat0, R = math.radians(pts[0][0]), 6371000
    return [(math.radians(lon) * R * math.cos(lat0), math.radians(lat) * R) for lat, lon in pts]


def resample(xy, step):
    out, carry = [xy[0]], 0.0
    for (x0, y0), (x1, y1) in zip(xy, xy[1:]):
        d = math.hypot(x1 - x0, y1 - y0)
        if not d:
            continue
        t = step - carry
        while t <= d:
            out.append((x0 + (x1 - x0) * t / d, y0 + (y1 - y0) * t / d))
            t += step
        carry = d - (t - step)
    return out


def headings(p, smooth=12):
    h = [math.atan2(b[1] - a[1], b[0] - a[0]) for a, b in zip(p, p[1:])]
    for i in range(1, len(h)):
        while h[i] - h[i - 1] > math.pi: h[i] -= 2 * math.pi
        while h[i] - h[i - 1] < -math.pi: h[i] += 2 * math.pi
    return [sum(h[max(0, i - smooth): i + smooth + 1]) / len(h[max(0, i - smooth): i + smooth + 1]) for i in range(len(h))]


out = {}
for name, (rx, bb, hint) in ROUTES.items():
    p = resample(to_xy(road_path(overpass(name, rx, bb), hint)), STEP)
    h = headings(p)
    turn = [-(h[i + 1] - h[i]) / STEP for i in range(len(h) - 1)]  # left (CCW) negative
    out[name] = {"m": len(turn), "turn": [round(t * 1000) for t in turn]}
    print(f"{name}: {len(turn)} m, max turn {max(map(abs, turn)):.3f} rad/m")

js = "// Generated by tools/fetch_routes.py. Road shapes (c) OpenStreetMap contributors, ODbL.\n"
js += "// turn: heading change per metre in milliradians; positive bends right.\n"
js += "KR.ROUTES = " + json.dumps(out, separators=(",", ":")) + ";\n"
(ROOT / "src" / "routes.js").write_text(js)
print("wrote src/routes.js", len(js) // 1024, "KB")
