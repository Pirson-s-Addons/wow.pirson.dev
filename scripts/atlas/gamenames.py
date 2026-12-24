# The names the game itself has in each language and Wowhead's tooltips do not give: factions, zones, item sets
# and the words of standing, honor and rank, from the client's tables (wago.py). Only the ones the atlas shows -> src/data/atlas/gamenames.json
# Usage: python3 -I scripts/atlas/gamenames.py   (npm run atlas:gamenames)
import json
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))  # run with python -I: the helpers next to this file
from wago import ROOT, table

LOCALES = {"en": "enUS", "es": "esES", "de": "deDE", "fr": "frFR", "it": "itIT", "pt": "ptBR", "ru": "ruRU", "ko": "koKR", "zh": "zhCN", "tw": "zhTW"}
data = json.loads((ROOT / "src/data/atlas/addon.json").read_text())
factions = {r["id"] for r in data["Reputations"]}
sets = {s[0] for s in data["ItemSets"]}


def names(lang: str) -> dict:
    t = {k: {int(r["ID"]): r["Name_lang"] for r in table(k, LOCALES[lang])} for k in ("Faction", "UiMap", "ItemSet")}
    texts = {r["BaseTag"]: r["TagText_lang"] for r in table("GlobalStrings", LOCALES[lang])}
    return {
        "standing": {n: texts[f"FACTION_STANDING_LABEL{n}"] for n in range(4, 9)},
        "word": {k: texts[k.upper()] for k in ("honor", "rank")},
        "faction": {i: t["Faction"][i] for i in sorted(factions) if t["Faction"].get(i)},
        "map": dict(sorted((i, n) for i, n in t["UiMap"].items() if n and i in shown)),
        "set": {i: t["ItemSet"][i] for i in sorted(sets) if t["ItemSet"].get(i)},
    }


# the maps of the open world: the continents' children, and the new zones and cities beside them
shown = {int(r["ID"]) for r in table("UiMap") if r["Type"] in ("2", "3")} | {b["uiMap"] for b in data["PvP"]["battlegrounds"] if "uiMap" in b}
with ThreadPoolExecutor(4) as pool:
    out = dict(zip(LOCALES, pool.map(names, LOCALES)))
(ROOT / "src/data/atlas/gamenames.json").write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")) + "\n")
for lang, n in out.items():
    print(lang, {k: len(v) for k, v in n.items()})
