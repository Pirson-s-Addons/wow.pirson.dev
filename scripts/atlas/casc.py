# Files of the WoW Forever client installed on this PC, read straight from its CASC storage (read only, no
# network): file(<file data id>) gives the same bytes wago.py downloads. Used by scripts/world/.
# Set WOW_DIR if the game is not in the default folder.
# Format: https://wowdev.wiki/CASC (config, .idx, encoding, TSFM root, BLTE).
import os
import struct
import zlib
from functools import cache
from pathlib import Path

WOW = Path(os.environ.get("WOW_DIR", "X:/Juegos/World of Warcraft"))
PRODUCT = "wowf"
EN_US, ES_ES = 0x2, 0x80  # locale flags of the root


def blte(b: bytes) -> bytes:
    assert b[:4] == b"BLTE"
    head = struct.unpack_from(">I", b, 4)[0]
    if head == 0:
        return chunk(b[8:])
    n = int.from_bytes(b[9:12], "big")
    out, at = [], head
    for i in range(n):
        size, plain = struct.unpack_from(">II", b, 12 + 24 * i)
        # an encrypted part (content Blizzard has not released) reads as zeros, like the game sees it
        out.append(bytes(plain) if b[at : at + 1] == b"E" else chunk(b[at : at + size]))
        at += size
    return b"".join(out)


def chunk(c: bytes) -> bytes:
    if c[:1] == b"N":
        return c[1:]
    if c[:1] == b"Z":
        return zlib.decompress(c[1:])
    if c[:1] == b"F":
        return blte(c[1:])
    raise LookupError(f"chunk type {c[:1]}")


@cache
def index() -> dict[bytes, tuple[int, int, int]]:
    """Encoding key (first 9 bytes) -> (data file, offset, size), from the newest .idx of each bucket."""
    newest: dict[str, Path] = {}
    for f in sorted((WOW / "Data" / "data").glob("*.idx")):
        newest[f.name[:2]] = f
    out = {}
    for f in newest.values():
        b = f.read_bytes()
        at = (8 + struct.unpack_from("<I", b)[0] + 15) & ~15
        end = at + 8 + struct.unpack_from("<I", b, at)[0]
        for i in range(at + 8, end - 17, 18):
            where = int.from_bytes(b[i + 9 : i + 14], "big")
            out[b[i : i + 9]] = (where >> 30, where & 0x3FFFFFFF, struct.unpack_from("<I", b, i + 14)[0])
    return out


def by_ekey(ekey: bytes) -> bytes:
    n, offset, size = index()[ekey[:9]]
    with open(WOW / "Data" / "data" / f"data.{n:03d}", "rb") as f:
        f.seek(offset + 30)  # each file has a 30-byte header before its BLTE
        return blte(f.read(size - 30))


@cache
def config() -> dict[str, list[str]]:
    rows = [r.split("|") for r in (WOW / ".build.info").read_text().splitlines()]
    names = [c.split("!")[0] for c in rows[0]]
    build = next(d for d in (dict(zip(names, r)) for r in rows[1:]) if d["Product"] == PRODUCT)
    key = build["Build Key"]
    text = (WOW / "Data" / "config" / key[:2] / key[2:4] / key).read_text()
    return {"version": [build["Version"]], **{k: v.split() for k, v in (l.split(" = ", 1) for l in text.splitlines() if " = " in l)}}


@cache
def encoding() -> tuple[bytes, int, int, int]:
    b = by_ekey(bytes.fromhex(config()["encoding"][1]))
    assert b[:2] == b"EN"
    page = struct.unpack_from(">H", b, 5)[0] * 1024
    pages = struct.unpack_from(">I", b, 9)[0]
    return b, page, pages, 22 + struct.unpack_from(">I", b, 18)[0]  # data, page size, pages, where the page index starts


def by_ckey(ckey: bytes) -> bytes:
    b, page, pages, start = encoding()
    lo, hi = 0, pages - 1  # last page whose first key is <= ckey
    while lo < hi:
        mid = (lo + hi + 1) // 2
        if b[start + 32 * mid : start + 32 * mid + 16] <= ckey:
            lo = mid
        else:
            hi = mid - 1
    at = start + 32 * pages + page * lo
    end = at + page
    while at < end and b[at]:
        n = b[at]
        if b[at + 6 : at + 22] == ckey:
            for k in range(n):
                ekey = b[at + 22 + 16 * k : at + 38 + 16 * k]
                if ekey[:9] in index():
                    return by_ekey(ekey)
            raise LookupError("not installed on this PC")
        at += 22 + 16 * n
    raise LookupError("content key not in the encoding table")


@cache
def root(locale: int) -> dict[int, bytes]:
    """File data id -> content key, for one locale."""
    b = by_ckey(bytes.fromhex(config()["root"][0]))
    assert b[:4] == b"TSFM"
    header, version = struct.unpack_from("<II", b, 4)
    at, out = header, {}
    while at < len(b):
        if version >= 2:
            n, loc, f1, f2, f3 = struct.unpack_from("<IIIIB", b, at)
            flags = f1 | f2 | (f3 << 17)
            at += 17
        else:
            n, flags, loc = struct.unpack_from("<III", b, at)
            at += 12
        if loc & locale:
            fid = -1
            for i, d in enumerate(struct.unpack_from(f"<{n}i", b, at)):
                fid += d + 1
                out.setdefault(fid, b[at + 4 * n + 16 * i : at + 4 * n + 16 * i + 16])
        at += 20 * n + (0 if flags & 0x10000000 else 8 * n)
    return out


def file(fdid: int, locale: int = EN_US) -> bytes:
    return by_ckey(root(locale)[fdid])


if __name__ == "__main__":  # self-check: a zone map tile is a BLP
    print(config()["version"][0], len(index()), "files,", len(root(EN_US)), "ids")
    assert file(8073638)[:4] == b"BLP2"
