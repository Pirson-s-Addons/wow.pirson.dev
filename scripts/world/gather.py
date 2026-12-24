# Where every resource of WoW Forever can appear, for the world map (src/components/tools/WorldMap.tsx):
#   public/world/nodes/<uiMapID>.json  {node id: [x, y, x, y...]}, in tenths of a percent of the zone's map
#   src/data/gather.json               zones, nodes (names, skill, what they give) and items (names, icon)
#   public/icons/<file id>.webp        the icons of those items
# Sources: GatherRadar/GatherRadar_Data/Forever (points from GatherMate2_Data/Wowhead and AzerothCore), its node catalogue, the loot of
# ProfessionReagents/Data/Forever, the entrances and levels of HandyNotes_DungeonRaidLocations-Forever, and names and
# icons from the client on this PC (scripts/atlas/db2.py).
# Usage: npm run world:gather
import json
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))  # run with python -I: the helpers next to this file
from maps import ADDONS, OUT, ROOT
from casc import EN_US, ES_ES
from db2 import item_names, rows
from icons import icon

SAME = 15  # yards: two nodes of a kind closer than this are one, as in the addon
GR = ADDONS / "GatherRadar"
PINS = ADDONS / "HandyNotes_DungeonRaidLocations-Forever" / "Data"
read = lambda p: p.read_text(encoding="utf-8")

# --- the addon's catalogue ---
nodes = {}
core = read(GR / "Core" / "Nodes.lua") + read(GR / "Data" / "NodesForever.lua")
for kind, body in re.findall(r'\n(?:ns\.AddNodes|Add)\("(\w+)", \{(.*?)\n\}\)', core, re.S):
    for i, name, item, skill in re.findall(r'\{ (\d+), "([^"]+)"(?:, (\d+|nil))?(?:, (\d+))? \}', body):
        nodes[int(i)] = {"kind": kind, "en": name, "item": int(item) if item.isdigit() else 0, "skill": int(skill or 0)}
spanish = dict(re.findall(r'\[(\d+)\] = "([^"]+)"', re.search(r"\n    esES = \{(.*?)\n    \}", read(GR / "Data" / "NodeNames.lua"), re.S)[1]))
spanish.setdefault("90207", "Trozo de ámbar")  # not in that list, and its first loot (copper ore) would name it
loot = {}
for f in ("Mining", "Herbalism", "Treasure"):
    for name, body in re.findall(r'nodes\["([^"]+)"\] = \{(.*)\}', read(ADDONS / "ProfessionReagents" / "Data" / "Forever" / f"{f}.lua")):
        loot[name] = [(int(i), float(p)) for i, p in re.findall(r"\{ (\d+), ([\d.]+), \d+, \d+, ", body)]

# --- the points ---
bounds = {int(i): [float(x) for x in b.split(",")] for i, b in re.findall(r"\n  \[(\d+)\] = \{ name[^\n]*\n    bounds = \{([^}]*)\}", read(ADDONS / "AzerothMapsGPS" / "Data" / "Maps.lua"))}
points: dict[int, dict[int, list]] = {}
raw = 0
for f in ("Ore", "Herb", "Treasure", "Fish", "Learned"):
    zone = 0
    for line in read(GR / "GatherRadar_Data" / "Forever" / f"{f}.lua").splitlines():
        if m := re.fullmatch(r"\s*\[(\d{3,4})\] = \{", line):
            zone = int(m[1])
        elif (m := re.fullmatch(r"\s*\[(\d+)\] = (\d+),", line)) and int(m[2]) in nodes:
            coord, node = int(m[1]), int(m[2])
            x, y = coord // 1000000 / 100, coord % 1000000 // 100 / 100
            raw += 1
            x0, y0, x1, y1 = bounds[zone]
            wide, high = (y1 - y0) / 100, (x1 - x0) / 100  # yards a percent
            mine = points.setdefault(zone, {}).setdefault(node, [])
            if all(((x - a) * wide) ** 2 + ((y - b) * high) ** 2 > SAME * SAME for a, b in mine):
                mine.append((x, y))

# --- names, levels, entrances ---
en, es = rows("UiMap", EN_US), rows("UiMap", ES_ES)
levels = {int(z): [int(a), int(b)] for z, a, b in re.findall(r"\[(\d+)\] = \{ (\d+), (\d+) \}", read(PINS / "ZoneLevels.lua"))}
doors: dict[int, list] = {}
for line in re.sub(r"\n        ", " ", read(PINS / "Entrances.lua")).splitlines():
    if key := re.search(r'\{ key = "(\w+)"', line):
        for z, x, y in re.findall(r"mapID = (\d+), x = ([\d.]+), y = ([\d.]+)", line):
            doors.setdefault(int(z), []).append([key[1], float(x), float(y)])

# those with points, and Forever's own (90xxx): nobody has published where they are, but players import theirs
used = sorted({n for z in points.values() for n in z} | {n for n in nodes if n > 90000})
for n in used:
    v = nodes[n]
    v["loot"] = loot.get(v["en"], [])[:6]
    v["item"] = v["item"] or (v["loot"][0][0] if v["loot"] and v["kind"] in ("ore", "herb") else 0)
want = {i for n in used for i, _ in nodes[n]["loot"]} | {nodes[n]["item"] for n in used if nodes[n]["item"]}
names = {l: item_names(l) for l in (EN_US, ES_ES)}
icon_of = {i: r.u(7) for i, r in rows("Item").items() if i in want}
KIND_ICON = {"treasure": 132594, "fish": 133889, "ore": 134579, "herb": 133939}
items = {i: [names[EN_US].get(i, ""), names[ES_ES].get(i, ""), icon(icon_of[i])] for i in sorted(want) if icon_of.get(i)}
out_nodes = {}
for n in used:
    v = nodes[n]
    it = items.get(v["item"])
    out_nodes[n] = {
        "kind": v["kind"],
        "name": [v["en"], spanish.get(str(n)) or (it[1] if it else v["en"])],
        "skill": v["skill"],
        "icon": it[2] if it else icon(KIND_ICON[v["kind"]]),
        "loot": [[i, p] for i, p in v["loot"] if i in items],
    }
zones = {}
(OUT / "nodes").mkdir(parents=True, exist_ok=True)
for z in sorted({*points, *doors, *(int(f.stem) for f in OUT.glob("[12]*.webp"))} - {1414, 1415}):  # not the continents
    has = points.get(z, {})
    zones[z] = {
        "name": [en[z].s(0), es[z].s(0)],
        "side": {0: "eastern", 1: "kalimdor"}.get(int(re.search(rf"\n  \[{z}\] = .*?continent = (-?\d+)", read(ADDONS / "AzerothMapsGPS" / "Data" / "Maps.lua"))[1]), "isle"),
        "levels": levels.get(z),
        "count": {n: len(p) for n, p in sorted(has.items())},
        "doors": doors.get(z, []),
        "yards": [round(bounds[z][3] - bounds[z][1]), round(bounds[z][2] - bounds[z][0])],
    }
    flat = {n: [round(v * 10) for xy in p for v in xy] for n, p in sorted(has.items())}
    (OUT / "nodes" / f"{z}.json").write_text(json.dumps(flat, separators=(",", ":")), encoding="utf-8")
out = ROOT / "src" / "data" / "gather.json"
out.write_text(json.dumps({"zones": zones, "nodes": out_nodes, "items": items}, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")

total = sum(sum(z["count"].values()) for z in zones.values())
assert len(used) > 50 and total > 5000 and all(all(v["name"]) for v in out_nodes.values())
print(f"{raw} points, {total} after joining the ones within {SAME} yards; {len(zones)} zones, {len(used)} nodes, {len(items)} items; {out.stat().st_size // 1024} KB; biggest zone {max(f.stat().st_size for f in (OUT / 'nodes').glob('*.json')) // 1024} KB")
print("same name in both languages:", [v["name"][0] for v in out_nodes.values() if v["name"][0] == v["name"][1]])
