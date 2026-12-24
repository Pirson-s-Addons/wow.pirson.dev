# Azeroth in one piece at full detail, for the resource map (src/components/tools/WorldMap.tsx):
#   public/world/tiles/<z>/<x>_<y>.webp  the picture, 510 px a tile; each level doubles the one before
#   public/world/{places,served,towns}.json  flights and ships; services; place names (each asked for when needed)
#   src/data/world-map.json              where every zone's map falls on it, and the tiles there are
# Sources: AzerothMapsGPS (Atlas: the seamless map, stitched by OpenMap's jigrobbulus from Blizzard's art; Data: bounds,
# flights, ships, NPCs, names), and public/world (Orgrimmar and Zephras Isle, which the seamless map does not have).
# Unit: a pixel of the game's Azeroth map, 16 px of the picture. The empty sea between the continents is cut short.
# Usage: npm run world:tiles   (after world:maps and world:data; needs no game client)
import json
import os
import re
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
from PIL import Image, ImageChops, ImageStat

ROOT = Path(__file__).resolve().parents[2]
ADDONS = Path(os.environ.get("ADDONS_DIR", ROOT.parent / "Addons_WoW"))
GPS = ADDONS / "AzerothMapsGPS"
OUT = ROOT / "public" / "world"
W, H, PX, STEP = 1002, 668, 16, 510
TILE = STEP / PX  # units a tile
K = 64 / STEP * PX  # px a unit in public/world/{kalimdor,eastern}.webp and in world.json's outlines
MID, LEFT, TOP, GAP = 16, 2, 2, 7  # tiles: first of the eastern half, empty columns and rows cut, sea cut
ISLE, ISLE_CONT, ORGRIMMAR = 2521, 2991, 1454
read = lambda p: p.read_text(encoding="utf-8")

shift = lambda east: ((LEFT + (GAP if east else 0)) * TILE, TOP * TILE)
place = lambda i, j: (i - LEFT - (GAP if i >= MID else 0), j - TOP)

text = read(GPS / "Data" / "Maps.lua")
bounds = {int(i): (int(c), [float(x) for x in b.split(",")]) for i, c, b in re.findall(r"\n  \[(\d+)\] = \{ name = \"[^\"]*\", type = 3, parent = \d+, continent = (-?\d+)[^\n]*\n    bounds = \{([^}]*)\}", text)}
frames = {int(c): [float(x) for x in v.split(",")] for c, v in re.findall(r"\[(\d)\] = \{ (-[\d., -]+) \}", re.search(r"worldFrames = \{(.*)\},\n", text)[1])}
sources = {place(*map(int, f.stem.split("_"))): f for f in (GPS / "Atlas" / "img" / "Textures" / "MapZones").glob("*.blp")}
world = json.loads(read(ROOT / "src" / "data" / "world.json"))


def unit(cont: int, north: float, west: float) -> tuple[float, float]:
    """A spot of the game's world, in units of the picture."""
    if cont == ISLE_CONT:
        x0, y0, x1, y1 = bounds[ISLE][1]
        x, y, w, h = isle
        return x + (y1 - west) / (y1 - y0) * w, y + (x1 - north) / (x1 - x0) * h
    f = frames[cont]
    dx, dy = shift(cont == 0)
    return (f[4] + (f[3] - west) / (f[3] - f[1]) * (f[6] - f[4])) * W - dx, (f[5] + (f[2] - north) / (f[2] - f[0]) * (f[7] - f[5])) * H - dy


def rect(zone: int) -> list[float]:
    if zone == ISLE:
        return isle
    c, (x0, y0, x1, y1) = bounds[zone]
    (ax, ay), (bx, by) = unit(c, x1, y1), unit(c, x0, y0)
    return [ax, ay, bx - ax, by - ay]


# where the outlines' origin falls: world.json has every entrance in outline px, and the addon in the zone's own %
def origins() -> dict[str, list[float]]:
    pins = re.sub(r"\n        ", " ", read(ADDONS / "HandyNotes_DungeonRaidLocations-Forever" / "Data" / "Entrances.lua"))
    found: dict[str, list] = {}
    for key, z, x, y in re.findall(r'\{ key = "(\w+)", .*?mapID = (\d+), x = ([\d.]+), y = ([\d.]+)', pins):
        if key in world["entrances"] and int(z) != ISLE:
            e = world["entrances"][key]
            rx, ry, rw, rh = rect(int(z))
            found.setdefault(e["side"], []).append((rx + rw * float(x) / 100 - e["x"] / K, ry + rh * float(y) / 100 - e["y"] / K))
    out = {}
    for side, v in found.items():
        for axis in (0, 1):
            a = sorted(p[axis] for p in v)
            assert a[-1] - a[0] < 1.2, (side, a)  # rounded to an outline px, half a unit
        out[side] = [round(sorted(p[axis] for p in v)[len(v) // 2], 2) for axis in (0, 1)]
    return out


def find_isle() -> tuple[list[float], Image.Image]:
    """Zephras Isle as the home's picture has it (cut out, small): where, and its own map cut out the same way, in full."""
    ox, oy = origin["kalimdor"]
    n = list(map(int, re.findall(r"-?\d+", world["zones"][str(ISLE)]["d"])))
    box = (min(n[::2]) - 3, min(n[1::2]) - 3, max(n[::2]) + 3, max(n[1::2]) + 3)
    small = Image.open(OUT / "kalimdor.webp").convert("RGBA").crop(box)
    x0, y0, x1, y1 = bounds[ISLE][1]
    f = frames[1]
    k = (y1 - y0) / (f[3] - f[1]) * (f[6] - f[4]) * K  # px of the small picture a px of the isle's map
    own = Image.open(OUT / f"{ISLE}.webp").convert("RGB")
    size = (round(W * k), round(H * k))
    tiny, mask = own.resize(size, Image.LANCZOS), small.getchannel("A").point(lambda a: 255 if a > 200 else 0)
    best = min(
        (sum(ImageStat.Stat(ImageChops.difference(small.convert("RGB"), tiny.crop((dx, dy, dx + small.width, dy + small.height))), mask).mean), dx, dy)
        for dx in range(-6, size[0] - small.width + 7) for dy in range(-6, size[1] - small.height + 7))
    print("Zephras Isle found, difference", round(best[0] / 3, 1), "of 255")
    assert best[0] / 3 < 20
    r = [ox + (box[0] - best[1]) / K, oy + (box[1] - best[2]) / K, size[0] / K, size[1] / K]
    full = Image.new("L", size)
    full.paste(small.getchannel("A"), (best[1], best[2]))
    art = own.resize((round(r[2] * PX), round(r[3] * PX)), Image.LANCZOS)
    art.putalpha(full.resize(art.size, Image.BICUBIC))
    return r, art


origin = origins()
isle = [0.0] * 4
isle, isle_art = find_isle()


def patches() -> list[tuple[Image.Image, int, int]]:
    """Under the tiles: Orgrimmar's own map, without its parchment frame, and the isle."""
    x, y, w, h = rect(ORGRIMMAR)
    city = Image.open(OUT / f"{ORGRIMMAR}.webp").convert("RGBA").crop((30, 30, 972, 638))
    city = city.resize((round(w * 942 / W * PX), round(h * 608 / H * PX)), Image.LANCZOS)
    return [(city, round((x + w * 30 / W) * PX), round((y + h * 30 / H) * PX)), (isle_art, round(isle[0] * PX), round(isle[1] * PX))]


under = patches()


def full(at: tuple[int, int]) -> tuple[tuple[int, int], Image.Image]:
    x, y = at
    img = Image.new("RGBA", (STEP, STEP))
    for art, ax, ay in under:
        img.paste(art, (ax - x * STEP, ay - y * STEP))
    if at in sources:
        img.alpha_composite(Image.open(sources[at]).convert("RGBA").crop((1, 1, 511, 511)))
    save(img, TOP_Z, x, y)
    return at, img.resize((STEP // 2, STEP // 2), Image.LANCZOS)


def save(img: Image.Image, z: int, x: int, y: int) -> None:
    img.save(OUT / "tiles" / str(z) / f"{x}_{y}.webp", quality=80, method=4)


def touched() -> set[tuple[int, int]]:
    more = {(x, y) for art, ax, ay in under for x in range(ax // STEP, (ax + art.width) // STEP + 1) for y in range(ay // STEP, (ay + art.height) // STEP + 1)
            if art.crop((x * STEP - ax, y * STEP - ay, (x + 1) * STEP - ax, (y + 1) * STEP - ay)).getchannel("A").getbbox()}
    return set(sources) | more


tiles = touched()
COLS, ROWS = max(x for x, _ in tiles) + 1, max(y for _, y in tiles) + 1
TOP_Z = 4


def pyramid() -> dict[int, list[str]]:
    for z in range(TOP_Z + 1):
        (OUT / "tiles" / str(z)).mkdir(parents=True, exist_ok=True)
        for f in (OUT / "tiles" / str(z)).glob("*.webp"):
            f.unlink()
    have = {TOP_Z: sorted(tiles)}
    half = STEP // 2
    big = Image.new("RGBA", (COLS * half, ROWS * half))
    with ProcessPoolExecutor(max_workers=6) as pool:
        for (x, y), img in pool.map(full, have[TOP_Z], chunksize=8):
            big.paste(img, (x * half, y * half))
    for z in range(TOP_Z - 1, -1, -1):
        have[z] = []
        for x in range(-(-big.width // STEP)):
            for y in range(-(-big.height // STEP)):
                part = big.crop((x * STEP, y * STEP, (x + 1) * STEP, (y + 1) * STEP))
                if part.getchannel("A").getbbox():
                    save(part, z, x, y)
                    have[z].append((x, y))
        big = big.resize((big.width // 2, big.height // 2), Image.LANCZOS)
    return {z: [f"{x}_{y}" for x, y in v] for z, v in have.items()}


def places() -> dict:
    r1 = lambda c, a, b: [round(v, 1) for v in unit(c, a, b)]
    inside = lambda c: c in (0, 1, ISLE_CONT)
    # by continent: {kind, north, west, name, ...}; 1 = flight master (id, side), 2 = town, 3 = other place
    fly, towns = [], {}
    cont = 0
    for line in read(GPS / "Data" / "Pois.lua").split("\n  [\"")[0].splitlines():
        if m := re.fullmatch(r"  \[(\d+)\] = \{", line):
            cont = int(m[1])
        if not inside(cont):
            continue
        for kind, a, b, name, rest in re.findall(r'\{(\d),(-?[\d.]+),(-?[\d.]+),"((?:[^"\\]|\\.)*)"((?:,[^{}]*)?)\}', line):
            at = r1(cont, float(a), float(b))
            if not (0 <= at[0] <= COLS * TILE and 0 <= at[1] <= ROWS * TILE):
                continue
            if kind == "1":
                n, side = rest[1:].split(",")[:2]
                fly.append([int(n), *at, side.strip('"'), name])
            else:
                towns.setdefault(name, at)
    ids = {f[0] for f in fly}
    hops = [[int(a), int(b), int(y)] for a, b, y in re.findall(r"\{ (\d+), (\d+), (\d+) \}", read(GPS / "Data" / "Flights.lua")) if int(a) in ids and int(b) in ids]
    ships = [[*r1(int(c), float(a), float(b)), *r1(int(d), float(e), float(f)), int(s), kind, x, y]
             for c, a, b, d, e, f, s, kind, x, y in re.findall(r'\{ (\d+), (-?[\d.]+), (-?[\d.]+), (\d+), (-?[\d.]+), (-?[\d.]+), (\d+), "(boat|zeppelin)", "([^"]+)", "([^"]+)"', read(GPS / "Data" / "Transports.lua"))]
    # services: i inn, b bank, a auctioneer, s stable, t trainer (of what), h spirit healer
    served = []
    for line in read(GPS / "Data" / "Npcs.lua").splitlines():
        v = line.split("|")
        if len(v) != 7 or not v[0].isdigit():
            continue
        what = next((c for c in "ibasth" if c in v[3]), None)
        if not what or (what == "t" and not v[4]):
            continue
        for spot in v[6].split(";"):
            c, a, b, *_ = spot.split()
            c = 0 if c == "10001" else int(c)  # Undercity, under Lordaeron, in the continent's own coordinates
            if inside(c):
                at = r1(c, float(a), float(b))
                if 0 <= at[0] <= COLS * TILE and 0 <= at[1] <= ROWS * TILE:
                    served.append([what, *at, v[5], v[1], v[4]])
    return {"fly": fly, "hops": hops, "ships": ships, "served": served, "towns": [[n, *at] for n, at in sorted(towns.items())]}


if __name__ == "__main__":
    have = pyramid()
    p = places()
    for file, v in (("places", {k: p[k] for k in ("fly", "hops", "ships")}), ("served", p["served"]), ("towns", p["towns"])):
        (OUT / f"{file}.json").write_text(json.dumps(v, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    gather = json.loads(read(ROOT / "src" / "data" / "gather.json"))["zones"]
    out = {"size": [round(COLS * TILE, 2), round(ROWS * TILE, 2)], "k": round(K, 5), "origin": origin,
           "zones": {z: [round(v, 3) for v in rect(int(z))] for z in gather}, "tiles": have}
    (ROOT / "src" / "data" / "world-map.json").write_text(json.dumps(out, separators=(",", ":")) + "\n", encoding="utf-8")
    assert len(p["fly"]) > 50 and len(p["ships"]) >= 11 and len(p["hops"]) > 200, {k: len(v) for k, v in p.items()}
    size = sum(f.stat().st_size for f in (OUT / "tiles").rglob("*.webp")) // 1024
    print(out["size"], "units;", {z: len(v) for z, v in have.items()}, "tiles,", size, "KB;", {k: len(v) for k, v in p.items()})
