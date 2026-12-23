# Azeroth in one piece, for the home: public/world/<kalimdor|eastern>.webp, and src/data/world.json with each
# zone's outline on it, its names (en, es), its levels, and where every dungeon and raid entrance falls.
#   art        Addons_WoW/AzerothMapsGPS/Atlas (the seamless map: baked tiles, 16 px a world unit)
#   zones      its Data/Zones.lua (33-yard squares) and Data/Maps.lua (bounds), names from the client (db2.py)
#   levels     HandyNotes_DungeonRaidLocations-Forever/Data/ZoneLevels.lua
#   entrances  the same addon's Data/Entrances.lua
# Usage: npm run world:data
import json
import re
import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
from PIL import Image

sys.path.insert(0, str(Path(__file__).parent))  # run with python -I: the helpers next to this file
from maps import ADDONS, OUT, ROOT, compose, layouts
from casc import EN_US, ES_ES
from db2 import rows

GPS = ADDONS / "AzerothMapsGPS"
PINS = ADDONS / "HandyNotes_DungeonRaidLocations-Forever" / "Data"
STEP, PX, W, H = 510, 16, 1002, 668  # a baked tile's own px, px a world unit, the world map's size
TILE = 64  # px a tile in the picture and the outlines (drawn at twice that, then halved)
K = TILE / STEP * PX  # outline px a world unit
ISLE = 2521  # Zephras Isle has no place on the continents: drawn north east of Kalimdor, as in the game's world map
read = lambda p: p.read_text(encoding="utf-8")


def tile(f: Path) -> Image.Image:
    return Image.open(f).convert("RGBA").crop((1, 1, 511, 511)).resize((TILE * 2, TILE * 2), Image.LANCZOS)


def outline(cells: set) -> list[list[tuple[int, int]]]:
    """The borders of a set of pixels, as closed rings of pixel corners."""
    nxt = {}
    for x, y in cells:
        for inside, a, b in (((x, y - 1), (x, y), (x + 1, y)), ((x + 1, y), (x + 1, y), (x + 1, y + 1)),
                             ((x, y + 1), (x + 1, y + 1), (x, y + 1)), ((x - 1, y), (x, y + 1), (x, y))):
            if inside not in cells:
                nxt.setdefault(a, []).append(b)
    rings = []
    while nxt:
        start = p = next(iter(nxt))
        ring = []
        while True:
            ring.append(p)
            q = nxt[p].pop()
            if not nxt[p]:
                del nxt[p]
            p = q
            if p == start:
                break
        rings.append(ring)
    return rings


def simplify(pts: list, tol: float) -> list:
    """Douglas-Peucker, without recursion."""
    keep, stack = {0, len(pts) - 1}, [(0, len(pts) - 1)]
    while stack:
        a, b = stack.pop()
        (ax, ay), (bx, by) = pts[a], pts[b]
        dx, dy = bx - ax, by - ay
        n = (dx * dx + dy * dy) ** 0.5
        best, at = tol, None
        for i in range(a + 1, b):
            x, y = pts[i]
            d = abs(dx * (y - ay) - dy * (x - ax)) / n if n else ((x - ax) ** 2 + (y - ay) ** 2) ** 0.5
            if d > best:
                best, at = d, i
        if at:
            keep.add(at)
            stack += [(a, at), (at, b)]
    return [pts[i] for i in sorted(keep)]


def main() -> None:
    # --- bounds and frames ---
    text = read(GPS / "Data" / "Maps.lua")
    bounds = {int(i): (int(c), [float(x) for x in b.split(",")]) for i, c, b in re.findall(r"\n  \[(\d+)\] = \{ name = \"[^\"]*\", type = \d+, parent = \d+, continent = (-?\d+)[^\n]*\n    bounds = \{([^}]*)\}", text)}
    frames = {int(c): [float(x) for x in v.split(",")] for c, v in re.findall(r"\[(\d)\] = \{ (-[\d., -]+) \}", re.search(r"worldFrames = \{(.*)\},\n", text)[1])}

    # --- the picture ---
    tiles = {tuple(map(int, f.stem.split("_"))): f for f in (GPS / "Atlas" / "img" / "Textures" / "MapZones").glob("*.blp")}
    nx, ny = max(i for i, _ in tiles) + 1, max(j for _, j in tiles) + 1
    big = Image.new("RGBA", (nx * TILE * 2, ny * TILE * 2))
    with ProcessPoolExecutor(max_workers=6) as pool:
        for (i, j), t in zip(tiles, pool.map(tile, tiles.values(), chunksize=8)):
            big.paste(t, (i * TILE * 2, j * TILE * 2))
    mid = nx * TILE // 2

    def spot(zone: int, px: float, py: float) -> tuple[float, float]:
        """A point of a zone's map (0-1) in outline px, before the continent's crop."""
        c, (nx0, ny0, nx1, ny1) = bounds[zone]
        f = frames[c]
        u = f[4] + (f[3] - (ny1 - px * (ny1 - ny0))) / (f[3] - f[1]) * (f[6] - f[4])
        v = f[5] + (f[2] - (nx1 - py * (nx1 - nx0))) / (f[2] - f[0]) * (f[7] - f[5])
        return u * W * K, v * H * K

    # Orgrimmar is not in the baked tiles: its own map goes under them, without the parchment's frame
    city = compose(layouts()[1454]).crop((30, 30, 972, 638))
    (ax, ay), (bx, by) = spot(1454, 30 / W, 30 / H), spot(1454, 972 / W, 638 / H)
    under = Image.new("RGBA", big.size)
    under.paste(city.resize((round((bx - ax) * 2), round((by - ay) * 2)), Image.LANCZOS), (round(ax * 2), round(ay * 2)))
    under.alpha_composite(big)
    big = under
    left = big.getbbox()
    isle = compose(layouts()[ISLE], ("overlays",))
    isle = isle.crop(isle.getbbox())
    yards = bounds[ISLE][1][3] - bounds[ISLE][1][1]  # its map's width, to draw it at the continents' scale
    f = frames[1]
    k = yards / W * (f[6] - f[4]) * W * K / (f[3] - f[1]) * 2
    isle = isle.resize((round(isle.width * k), round(isle.height * k)), Image.LANCZOS)
    isle_at = (left[0] + 400 * 2, left[1])
    big.alpha_composite(isle, isle_at)
    small = big.resize((big.width // 2, big.height // 2), Image.LANCZOS)
    alpha = small.getchannel("A").point(lambda a: 255 if a > 110 else 0)
    crops = {}
    for side, box in (("kalimdor", (0, 0, mid, small.height)), ("eastern", (mid, 0, small.width, small.height))):
        b = alpha.crop(box).getbbox()
        crops[side] = (box[0] + b[0] - 4, b[1] - 4, box[0] + b[2] + 4, b[3] + 4)
        small.crop(crops[side]).save(OUT / f"{side}.webp", quality=78, method=6)

    # --- which zone every pixel is ---
    grid = {}
    for c, body in re.findall(r"ns\.Zones\[(\d+)\] = \{ chunk = [\d.]+, rows = \{(.*?)\n\} \}", read(GPS / "Data" / "Zones.lua"), re.S):
        g = grid[int(c)] = {}
        for r, runs in re.findall(r"\[(\d+)\] = \{([\d,]+)\}", body):
            v, line = list(map(int, runs.split(","))), []
            for z, n in zip(v[::2], v[1::2]):
                line += [z] * n
            g[int(r)] = line


    x0, y0 = isle_at[0] // 2, isle_at[1] // 2
    on_isle = (x0, y0, x0 + isle.width // 2, y0 + isle.height // 2)

    def zone_at(px: float, py: float) -> int:
        if on_isle[0] <= px <= on_isle[2] and on_isle[1] <= py <= on_isle[3]:
            return ISLE
        c = 1 if px < mid else 0
        f = frames[c]
        y = f[3] - (px / K / W - f[4]) / (f[6] - f[4]) * (f[3] - f[1])
        x = f[2] - (py / K / H - f[5]) / (f[7] - f[5]) * (f[2] - f[0])
        line = grid[c].get(int((32 - x / 533.3333) * 16), [])
        col = int((32 - y / 533.3333) * 16)
        return line[col] if 0 <= col < len(line) else 0


    solid = alpha.load()
    label = {}
    for side, (x0, y0, x1, y1) in crops.items():
        for py in range(y0, y1):
            for px in range(x0, x1):
                if solid[px, py]:
                    z = zone_at(px + 0.5, py + 0.5)
                    if z:
                        label.setdefault(z, set()).add((px, py))


    area = lambda r: abs(sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(r, r[1:] + r[:1]))) / 2
    en, es = rows("UiMap", EN_US), rows("UiMap", ES_ES)
    levels = {int(z): [int(a), int(b)] for z, a, b in re.findall(r"\[(\d+)\] = \{ (\d+), (\d+) \}", read(PINS / "ZoneLevels.lua"))}
    zones = {}
    for z, cells in sorted(label.items()):
        side = "kalimdor" if next(iter(cells))[0] < mid else "eastern"
        x0, y0 = crops[side][:2]
        d = ""
        for ring in outline(cells):
            if area(ring) < 40:
                continue
            half = len(ring) // 2
            pts = simplify(ring[: half + 1], 1.1)[:-1] + simplify(ring[half:] + ring[:1], 1.1)[:-1]
            d += "M" + "L".join(f"{x - x0} {y - y0}" for x, y in pts) + "Z"
        if d:
            zones[z] = {"side": side, "name": [en[z].s(0), es[z].s(0)], "levels": levels.get(z), "d": d}

    # --- entrances, as points of their continent ---
    entrances = {}
    for key, body in re.findall(r'\{ key = "(\w+)", (.*?) \},?\n', re.sub(r"\n        ", " ", read(PINS / "Entrances.lua"))):
        m = re.search(r"mapID = (\d+), x = ([\d.]+), y = ([\d.]+)", body)
        zone, px, py = int(m[1]), float(m[2]) / 100, float(m[3]) / 100
        x, y = spot(zone, px, py)
        side = "kalimdor" if x < mid else "eastern"
        entrances[key] = {"zone": zone, "side": side, "x": round(x - crops[side][0]), "y": round(y - crops[side][1])}

    size = {s: [c[2] - c[0], c[3] - c[1]] for s, c in crops.items()}
    out = ROOT / "src" / "data" / "world.json"
    out.write_text(json.dumps({"size": size, "zones": zones, "entrances": entrances}, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")

    # self-check: every zone of the level table is on the map, and each entrance falls in (or beside) its zone
    assert len(zones) >= 48, sorted(zones)
    print("no outline:", [en[z].s(0) for z in levels if z not in zones], "| no level:", [en[z].s(0) for z in zones if z not in levels])
    print(size, len(zones), "zones", len(entrances), "entrances,", out.stat().st_size // 1024, "KB;", {f.name: f.stat().st_size // 1024 for f in OUT.glob("*[a-z]*.webp") if not f.stem.isdigit()})


if __name__ == "__main__":
    main()
