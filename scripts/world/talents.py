# The talent trees of WoW Forever and the spells of the rotations, from the client on this PC (scripts/atlas/db2.py):
#   src/data/talents/<CLASS>.json    per tree, in the addon's (and Wowhead's) order: spell, ranks, row, column,
#                                    icon, name, text and the talent it needs. In a text, {10|20|30} is one value a rank.
#   src/data/rotations/spells.json   names and icon of every spell the rotations use
#   public/icons/<file id>.webp      their icons
# Which talent is in which tree comes from Rotation Guide (src/data/rotations/addon.json: npm run rotations:extract).
# Usage: npm run world:talents
import json
import re
import sys
from collections import Counter, defaultdict
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))  # run with python -I: the helpers next to this file
from maps import ROOT
from casc import EN_US, ES_ES
from db2 import inline, rows
from icons import icon

addon = json.loads((ROOT / "src" / "data" / "rotations" / "addon.json").read_text(encoding="utf-8"))
names = {l: rows("SpellName", l) for l in (EN_US, ES_ES)}
texts = {l: rows("Spell", l) for l in (EN_US, ES_ES)}
misc = {r.parent: r for r in rows("SpellMisc").values()}
durations = {i: r.i(0) / 1000 for i, r in rows("SpellDuration").items()}
radius = {i: r.f(0) for i, r in rows("SpellRadius").items()}
aura = {r.parent: r for r in rows("SpellAuraOptions").values()}
effects: dict[int, dict[int, object]] = defaultdict(dict)
for r in rows("SpellEffect").values():
    effects[r.parent][r.u(2)] = r

node, entry, definition = rows("TraitNode"), rows("TraitNodeEntry"), rows("TraitDefinition")
curve = defaultdict(dict)
for r in rows("CurvePoint").values():
    curve[r.u(3)][round(r.f(0, 0))] = r.f(0, 1)
by_rank = defaultdict(dict)  # definition -> effect -> {rank: value}
for r in rows("TraitDefinitionEffectPoints").values():
    by_rank[r.i(1)][r.i(2)] = curve[r.i(4)]
# spell -> [(tree of the client, node, ranks, definition)]
placed = defaultdict(list)
for r in rows("TraitNodeXTraitNodeEntry").values():
    e = entry[r.i(2)]
    placed[definition[e.i(1)].i(4)].append((node[r.i(1)].i(1), r.i(1), e.i(2), e.i(1)))
needs = defaultdict(set)
for r in rows("TraitEdge").values():
    a, b = node[r.i(2)], node[r.i(3)]
    if a.i(3) < b.i(3) or a.i(3) == b.i(3) and r.i(4) == 2:
        needs[r.i(3)].add(r.i(2))


def number(v: float, decimals: int | None = None) -> str:
    v = abs(v)
    return f"{v:.{decimals}f}" if decimals is not None else f"{round(v, 2):g}"


class Text:
    """A spell's text for one rank: the client's $tokens turned into numbers."""

    def __init__(self, spell: int, rank: int, ranks: dict, locale: int):
        self.spell, self.rank, self.ranks, self.locale, self.last = spell, rank, ranks, locale, 1.0

    def points(self, spell: int, k: int) -> float:
        if spell == self.spell and k in self.ranks:
            c = self.ranks[k]
            return c.get(self.rank, c[max(c)])
        return effects[spell][k].f(22)

    def value(self, spell: int, kind: str, k: int) -> float:
        kind = kind.lower()
        if kind in "smw":
            return self.points(spell, k)
        if kind == "d":
            return durations[misc[spell].u(3)]
        if kind == "t":
            return effects[spell][k].u(6) / 1000
        if kind == "o":
            return round(self.points(spell, k) * durations[misc[spell].u(3)] / (effects[spell][k].u(6) / 1000))
        if kind == "u":
            return aura[spell].i(1)
        if kind == "n":
            return aura[spell].i(4)
        if kind == "h":
            return aura[spell].i(3)
        if kind == "a":
            return radius[effects[spell][k].i(26) or effects[spell][k].i(26, 1)]
        if kind == "x":
            return effects[spell][k].u(9)
        raise KeyError(kind)

    TOKEN = re.compile(r"\$(?:([/*])(\d+);)?(\d+)?([a-zA-Z])(\d)?(?![a-zA-Z])")

    def token(self, m: re.Match) -> float:
        op, by, spell, kind, k = m.groups()
        v = self.value(int(spell or self.spell), kind, int(k or 1) - 1)
        return v / int(by) if op == "/" else v * int(by) if op == "*" else v

    def expression(self, m: re.Match) -> str:
        # what depends on the character's gear counts as zero; the level is the last one
        e = re.sub(r"\$(?:SP\w*|sp\w*|rap|ap|AP|RAP|bh|bc|mws)\b", "0", m[1])
        e = self.TOKEN.sub(lambda t: repr(self.token(t)), re.sub(r"\$pl\b", "60", e))
        assert re.fullmatch(r"[\d.eE+\-*/() ]+", e), e
        self.last = abs(eval(e))  # digits and operators only, checked above
        return number(self.last, int(m[2]) if m[2] else None)

    def plain(self, m: re.Match) -> str:
        v = self.token(m)
        self.last = abs(v)
        if m[4] == "d":
            unit = ("min", v / 60) if v >= 120 or v == 60 else ("s" if self.locale == ES_ES else "sec", v)
            return f"{number(unit[1])} {unit[0]}"
        return number(v)

    def run(self, s: str) -> str:
        s = re.sub(r"\|c[0-9a-f]{8}|\|r|\r", "", s, flags=re.I)
        # another spell's text inside this one
        s = re.sub(r"\$@spell(?:tooltip|desc)(\d+)", lambda m: Text(int(m[1]), 1, {}, self.locale).run(inline(texts[self.locale][int(m[1])], 1)), s)
        if "$proccooldown" in s:
            s = s.replace("$proccooldown", number(aura[self.spell].i(2) / 1000))
        s = re.sub(r"\$\?[^\[]*\[([^\]]*)\]\[([^\]]*)\]", r"\2", s)  # conditions: the text without the other spell
        out, at = "", 0
        step = re.compile(r"\$\{([^}]*)\}(?:\.(\d))?|" + self.TOKEN.pattern + r"|\$[lL]([^:;]*):([^;]*);")
        for m in step.finditer(s):
            out += s[at : m.start()]
            at = m.end()
            if m[0].startswith("${"):
                out += self.expression(re.match(r"\$\{([^}]*)\}(?:\.(\d))?", m[0]))
            elif m[0][1:2] in "lL" and ":" in m[0]:
                out += m[8] if self.last == 1 else m[9]
            else:
                out += self.plain(self.TOKEN.match(m[0]))
        return re.sub(r"\s*\n\s*", "\n", out + s[at:]).strip()


def per_rank(spell: int, ranks: int, table: dict, locale: int) -> str:
    """One text for all ranks: where the numbers differ, {a|b|c}."""
    source = inline(texts[locale][spell], 1)
    all_ = [re.split(r"(\d+(?:\.\d+)?)", Text(spell, r, table, locale).run(source)) for r in range(1, ranks + 1)]
    if any(len(a) != len(all_[0]) for a in all_):  # singular and plural mixed: the last rank's words
        all_ = [a if len(a) == len(all_[-1]) else all_[-1] for a in all_]
    out = ""
    for i, parts in enumerate(zip(*all_)):
        out += parts[-1] if len(set(parts)) == 1 or i % 2 == 0 else "{" + "|".join(parts) + "}"
    return out


OUT = ROOT / "src" / "data" / "talents"
OUT.mkdir(parents=True, exist_ok=True)
total, plain = 0, []
for cls, trees in addon["trees"].items():
    # the client keeps old test trees around: the class's is the one with all its talents
    tree = Counter(p[0] for t in trees for s, _ in t for p in placed[s]).most_common(1)[0][0]
    at = {s: next(p for p in placed[s] if p[0] == tree) for t in trees for s, _ in t}
    spell_of = {p[1]: s for s, p in at.items()}
    top = min(node[p[1]].i(3) for p in at.values())
    out = []
    for t in trees:
        left = min(node[at[s][1]].i(2) for s, _ in t)
        order = {s: i for i, (s, _) in enumerate(t)}
        rows_ = []
        for s, ranks in t:
            _, n, _, d = at[s]
            r, c = round((node[n].i(3) - top) / 600), round((node[n].i(2) - left) / 600)
            text = []
            for l in (EN_US, ES_ES):
                try:
                    text.append(per_rank(s, ranks, by_rank[d], l))
                except (KeyError, ZeroDivisionError, AssertionError) as e:
                    plain.append((cls, names[EN_US][s].s(0), repr(e)))
                    text.append("")
            if any("$" in x for x in text):  # a token this script does not know: no text rather than a broken one
                plain.append((cls, names[EN_US][s].s(0), text[0]))
                text = ["", ""]
            need = [order[spell_of[a]] for a in needs[n] if spell_of.get(a) in order]
            rows_.append([s, ranks, r, c, icon(misc[s].u(10)), names[EN_US][s].s(0), names[ES_ES][s].s(0), *text, need[0] if need else -1])
        assert [(x[2], x[3]) for x in rows_] == sorted((x[2], x[3]) for x in rows_), (cls, "order")
        assert max(x[3] for x in rows_) <= 3 and max(x[2] for x in rows_) == 6, cls
        out.append(rows_)
        total += len(rows_)
    (OUT / f"{cls}.json").write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")

# --- spells of the rotations ---
ids = set()


def walk(v, key=""):
    if isinstance(v, dict):
        for k, x in v.items():
            walk(x, k)
    elif isinstance(v, list):
        for x in v:
            walk(x, key)
    elif isinstance(v, int) and not isinstance(v, bool) and key in ("spell", "aura", "has", "ifUnknown", "missing"):
        ids.add(v)


walk(addon["rotations"])
walk(addon["heals"])
ids |= {int(i) for i in re.findall(r"\{(\d+)\}", json.dumps(addon["guide"]))}
spells = {s: {"en": names[EN_US][s].s(0), "es": names[ES_ES][s].s(0), "i": icon(misc[s].u(10)) if s in misc else 134400} for s in sorted(ids) if s in names[EN_US]}
(ROOT / "src" / "data" / "rotations" / "spells.json").write_text(json.dumps(spells, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")

print(total, "talents;", sum(len(x) for x in needs.values()), "links;", len(spells), "rotation spells, missing", sorted(ids - set(spells)))
print("without text:", plain)
print({f.stem: f.stat().st_size // 1024 for f in OUT.glob("*.json")}, "KB")
