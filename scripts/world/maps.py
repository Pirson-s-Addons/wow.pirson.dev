# The zone maps of WoW Forever, fully explored, for the resource map: public/world/<uiMapID>.webp (1002x668, the
# size the game draws them at). The art comes from the client installed on this PC (scripts/atlas/casc.py); which
# texture goes where, from Addons_WoW/AzerothMapsGPS/Data/Maps.lua (made from the client's own tables).
# Usage: npm run world:maps            (only what is missing)
#        npm run world:maps -- 1411    (these maps, rebuilt)
import io
import os
import re
import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "scripts" / "atlas"))  # run with python -I: the helpers live there
from casc import file

ADDONS = Path(os.environ.get("ADDONS_DIR", ROOT.parent / "Addons_WoW"))
OUT = ROOT / "public" / "world"
W, H = 1002, 668


def layouts() -> dict[int, str]:
    text = (ADDONS / "AzerothMapsGPS" / "Data" / "Maps.lua").read_text(encoding="utf-8")
    zones = re.finditer(r"\n  \[(\d+)\] = \{ name = \"[^\"]*\", type = 3, (.*?)\n  \},", text, re.S)
    return {int(m[1]): m[2] + "\n" for m in zones if m[1] != "2665"}  # 2665: Zephras Isle again, as one texture


def compose(body: str, parts=("tiles", "overlays")) -> Image.Image:
    """The base first, then the areas the player uncovers ({fileID, x, y, w, h, texW, texH})."""
    img = Image.new("RGBA", (W, H))
    for part in parts:
        found = re.search(rf"\n    {part} = \{{(.*?)\}},?\n", body, re.S)
        for t in re.findall(r"\{(\d+(?:,-?\d+){6})\}", found[1] if found else ""):
            fid, x, y, w, h, _, _ = map(int, t.split(","))
            tex = Image.open(io.BytesIO(file(fid))).convert("RGBA")
            img.alpha_composite(tex.crop((0, 0, min(w, tex.width, W - x), min(h, tex.height, H - y))), (x, y))
    return img


def save(job: tuple[int, str]) -> None:
    compose(job[1]).convert("RGB").save(OUT / f"{job[0]}.webp", quality=80, method=6)


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    only = {int(a) for a in sys.argv[1:]}
    jobs = [(i, b) for i, b in layouts().items() if (i in only if only else not (OUT / f"{i}.webp").exists())]
    with ProcessPoolExecutor(max_workers=6) as pool:
        list(pool.map(save, jobs))
    print(len(jobs), "maps written,", len(layouts()), "zones")
