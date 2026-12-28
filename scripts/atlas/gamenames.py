# The names the game itself has in each language and Wowhead's tooltips do not give: factions, zones, item sets, races,
# professions, what a quest asks for and the words of standing, honor and rank, from the client's tables (wago.py). Only the ones the atlas shows -> src/data/atlas/gamenames.json
# Usage: python3 -I scripts/atlas/gamenames.py   (npm run atlas:gamenames)
import json
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))  # run with python -I: the helpers next to this file
from wago import ROOT, table

LOCALES = {"en": "enUS", "es": "esES", "de": "deDE", "fr": "frFR", "it": "itIT", "pt": "ptBR", "ru": "ruRU", "ko": "koKR", "zh": "zhCN", "tw": "zhTW"}
data = json.loads((ROOT / "src/data/atlas/addon.json").read_text())
quests = data["Quests"].values()
factions = {r["id"] for r in data["Reputations"]} | {q[k][0] for q in quests for k in ("rep", "repGain") if k in q}
sets = {s[0] for s in data["ItemSets"]}
# the tier sets, which the addon has by their English name: the first of the client's with it (one per role shares the name)
tiers = {s["name"] for t in [*data["TierSets"], data["RaidTier"]] for c in t.values() if isinstance(c, list) for s in c if isinstance(s, dict)}
ids = {r["Name_lang"]: int(r["ID"]) for r in reversed(table("ItemSet"))}
races = {r["ClientFileString"]: r["ID"] for r in reversed(table("ChrRaces"))}
asked = sorted({x for q in quests for x in q.get("notRaces", [])})
slots = [r[0] for r in data["Reals"]["rewards"] if r[0].startswith("INVTYPE_")]  # what the Undermine Reals buy
# the loot page's filters: the character's slots and what an item gives (UI/LootPage.lua, UI/LootSearch.lua)
slots += [f"{s}SLOT" for s in "HEAD NECK SHOULDER BACK CHEST WRIST HANDS WAIST LEGS FEET FINGER0 TRINKET0 MAINHAND SECONDARYHAND RANGED".split()]
stats = [f"ITEM_MOD_{s}_SHORT" for s in "STAMINA STRENGTH AGILITY INTELLECT SPIRIT ATTACK_POWER SPELL_POWER CRIT_RATING HIT_RATING DEFENSE_SKILL_RATING DODGE_RATING PARRY_RATING BLOCK_RATING".split()] + [f"RESISTANCE{n}_NAME" for n in range(2, 7)]
# Core/QuestStatus.lua PROFESSIONS
LINES = {"MINING": 186, "BLACKSMITHING": 164, "LEATHERWORKING": 165, "TAILORING": 197, "ALCHEMY": 171, "ENGINEERING": 202, "ENCHANTING": 333, "SKINNING": 393, "HERBALISM": 182, "COOKING": 185}


def names(lang: str) -> dict:
    t = {k: {int(r["ID"]): r["Name_lang"] for r in table(k, LOCALES[lang])} for k in ("Faction", "UiMap", "ItemSet")}
    # the lowercase name is the race's alone: the Skyborne's other one adds their order, one per faction
    race = {r["ID"]: r["Name_lowercase_lang"] for r in table("ChrRaces", LOCALES[lang])}
    line = {int(r["ID"]): r["DisplayName_lang"] for r in table("SkillLine", LOCALES[lang])}
    texts = {r["BaseTag"]: r["TagText_lang"] for r in table("GlobalStrings", LOCALES[lang])}
    return {
        "standing": {n: texts[f"FACTION_STANDING_LABEL{n}"] for n in range(4, 9)},
        "word": {k: texts[tag] for k, tag in {"honor": "HONOR", "rank": "RANK", "races": "ITEM_RACES_ALLOWED", "rep": "ITEM_REQ_REPUTATION", "skill": "ITEM_MIN_SKILL"}.items()} | {k: texts[k] for k in slots} | {k: texts[k][:1].upper() + texts[k][1:] for k in stats},
        "race": {r: race[races[r]][:1].upper() + race[races[r]][1:] for r in asked},
        "profession": {k: line[n] for k, n in LINES.items()},
        "tier": {n: t["ItemSet"][ids[n]] for n in sorted(tiers) if t["ItemSet"].get(ids.get(n))},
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
