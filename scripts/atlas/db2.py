# Game tables (.db2, format WDC5) of the client installed on this PC, on top of casc.py:
#   rows("UiMap", locale) -> {id: Row}, and Row.i(field, element=0), Row.f(...) and Row.s(field) read a column by
# its position in https://github.com/wowdev/WoWDBDefs (without the ID when it is not inline, nor the relation).
# Format: https://wowdev.wiki/DB2
import struct
from casc import EN_US, file


# file data ids of the tables used here (the root of the client only knows them by number)
ID = {
    "UiMap": 1957206, "Item": 841626, "ItemSparse": 1572924, "SpellName": 1990283, "Spell": 1140089,
    "SpellMisc": 1003144, "SpellEffect": 1140088, "SpellDuration": 1137828, "SpellAuraOptions": 1139952, "SpellRadius": 1134584,
    "CurvePoint": 892586, "TraitNode": 4420297, "TraitNodeEntry": 4420298, "TraitNodeXTraitNodeEntry": 4420304,
    "TraitDefinition": 4420327, "TraitDefinitionEffectPoints": 4536895, "TraitEdge": 4420308,
}


class Table:
    def __init__(self, b: bytes):
        assert b[:4] == b"WDC5", b[:4]
        self.b = b
        h = struct.unpack_from("<9IHH7I", b, 136)
        (self.count, _, self.size, _, _, self.layout, _, _, _, self.flags, self.id_index,
         total, _, _, storage, common, pallet, sections) = h
        at = 136 + struct.calcsize("<9IHH7I")
        secs = [struct.unpack_from("<Q8I", b, at + 40 * i) for i in range(sections)]
        at += 40 * sections
        self.structure = [struct.unpack_from("<hH", b, at + 4 * i) for i in range(total)]
        at += 4 * total
        self.storage = [struct.unpack_from("<HHIIIII", b, at + 24 * i) for i in range(storage // 24)]
        at += storage
        # palette and common values of each field, one after another
        self.pallet, self.common = [], []
        p, c = at, at + pallet
        for f in self.storage:
            kind, extra = f[3], f[2]
            self.pallet.append(p if kind in (3, 4) else 0)
            self.common.append(dict(struct.iter_unpack("<II", b[c : c + extra])) if kind == 2 else {})
            p += extra if kind in (3, 4) else 0
            c += extra if kind == 2 else 0
        self.rows: dict[int, Row] = {}
        before = strings = 0
        total_records = sum(s[2] for s in secs)
        for key, offset, n, str_size, records_end, id_size, rel_size, map_count, copies in secs:
            blank = key and not any(b[offset : offset + 64])  # encrypted and no key: zeros
            if self.flags & 1:
                at, starts = records_end, None
            else:
                at = offset + n * self.size + str_size
            ids = struct.unpack_from(f"<{id_size // 4}I", b, at)
            at += id_size
            copy = [struct.unpack_from("<II", b, at + 8 * i) for i in range(copies)]
            at += 8 * copies
            offsets = [struct.unpack_from("<IH", b, at + 6 * i) for i in range(map_count)]
            at += 6 * map_count
            relation = {}
            if rel_size:
                m = struct.unpack_from("<I", b, at)[0]
                relation = {i: v for v, i in struct.iter_unpack("<II", b[at + 12 : at + 12 + 8 * m])}
                at += rel_size
            if self.flags & 1:
                ids = struct.unpack_from(f"<{map_count}I", b, at) if map_count else ids
            if not blank:
                for i in range(n):
                    start = offsets[i][0] if self.flags & 1 else offset + i * self.size
                    # a string is stored as its distance from the field itself, with all records in one block
                    shift = strings + (offset + n * self.size) - (offset + i * self.size) - (total_records - before - i) * self.size - strings
                    row = Row(self, start, shift, relation.get(i))
                    rid = ids[i] if ids else row.i(self.id_index)
                    row.id = rid
                    self.rows[rid] = row
                for new, old in copy:
                    if old in self.rows:
                        self.rows[new] = self.rows[old]
            before += n
            strings += str_size


class Row:
    __slots__ = ("t", "at", "shift", "parent", "id")

    def __init__(self, t: Table, at: int, shift: int, parent: int | None):
        self.t, self.at, self.shift, self.parent, self.id = t, at, shift, parent, None

    def bits(self, start: int, n: int) -> int:
        a = self.at + start // 8
        return (int.from_bytes(self.t.b[a : a + 12], "little") >> (start % 8)) & ((1 << n) - 1)

    def raw(self, field: int, k: int = 0) -> tuple[int, int]:
        off, size, extra, kind, v1, v2, v3 = self.t.storage[field]
        if kind == 0:  # plain; arrays are elements of the field's own width
            width = 32 - self.t.structure[field][0]
            return self.bits(off + k * width, width), width
        if kind in (1, 5):
            return self.bits(off, size), size
        if kind == 2:
            return self.t.common[field].get(self.id, v1), 32
        i = self.bits(off, size)
        at = self.t.pallet[field] + 4 * (i * v3 + k if kind == 4 else i)
        return struct.unpack_from("<I", self.t.b, at)[0], 32

    def u(self, field: int, k: int = 0) -> int:
        return self.raw(field, k)[0]

    def i(self, field: int, k: int = 0) -> int:
        v, n = self.raw(field, k)
        return v - (1 << n) if n >= 8 and v >> (n - 1) else v

    def f(self, field: int, k: int = 0) -> float:
        return struct.unpack("<f", struct.pack("<I", self.raw(field, k)[0]))[0]

    def s(self, field: int, k: int = 0) -> str:
        value = self.u(field, k)
        if not value:
            return ""
        at = self.at + self.t.storage[field][0] // 8 + 4 * k + value + self.shift
        return self.t.b[at : self.t.b.index(b"\0", at)].decode("utf-8", "replace")


def rows(table: str, locale: int = EN_US) -> dict[int, Row]:
    return Table(file(ID[table], locale)).rows


def inline(row: Row, n: int) -> str:
    """The nth string of a table that keeps its texts inside each record (ItemSparse, Spell)."""
    at = row.at
    for _ in range(n):
        at = row.t.b.index(b"\0", at) + 1
    return row.t.b[at : row.t.b.index(b"\0", at)].decode("utf-8", "replace")


def item_names(locale: int = EN_US) -> dict[int, str]:
    return {i: inline(r, 4) for i, r in rows("ItemSparse", locale).items()}


if __name__ == "__main__":  # self-check: Durotar's name in the map table
    maps = rows("UiMap")
    assert maps[1411].s(0) == "Durotar", maps[1411].s(0)
    print(len(maps), "maps;", [maps[i].s(0) for i in (947, 1413, 2548)])
