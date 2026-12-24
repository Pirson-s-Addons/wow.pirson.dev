# The picture of every dungeon, raid and battleground of the addon, and of the two continents: the loading screen
# the game shows on the way in, without its frame and logo. In public/atlas/art/, by instance id (0 and 1 are the
# continents; battlegrounds by key): <id>.webp for the cards, <id>-wide.webp for the heads and the bosses,
# <id>-icon.webp for the lists.
# Usage: npm run atlas:art
import json
import sys
from pathlib import Path
from PIL import Image, ImageOps

sys.path.insert(0, str(Path(__file__).parent))  # run with python -I: the helpers next to this file
from wago import ROOT, table, texture

OUT = ROOT / "public" / "atlas" / "art"
addon = json.loads((ROOT / "src" / "data" / "atlas" / "addon.json").read_text())
screen_of = {m["ID"]: m["LoadingScreenID"] for m in table("Map")}
screens = {s["ID"]: s for s in table("LoadingScreens")}

todo = {b["key"]: b["art"] for b in addon["PvP"]["battlegrounds"]}
for i in [0, 1, *(d["instanceID"] for d in addon["Dungeons"] + addon["Raids"])]:
    s = screens[screen_of[str(i)]]
    todo[i] = int(s["MainImageFileDataID"]) or int(s["NarrowScreenFileDataID"])

for name, fdid in todo.items():
    img = texture(fdid).convert("RGB")
    w, h = img.size
    if w == h:  # the classic ones: 4:3 squeezed into a square, with a frame around and the game's logo on top
        img = img.crop((0, round(0.248 * h), w, round(0.803 * h)))
        img = img.resize((w, round(img.height * 0.75)), Image.Resampling.LANCZOS)
    else:  # Forever's: the picture between two empty bands
        img = img.crop((0, round(0.163 * h), w, round(0.837 * h)))
    for suffix, width in (("-wide", 1600), ("", 640)):
        img.resize((width, round(img.height * width / img.width)), Image.Resampling.LANCZOS).save(OUT / f"{name}{suffix}.webp", quality=78, method=6)
    ImageOps.fit(img, (96, 96), Image.Resampling.LANCZOS).save(OUT / f"{name}-icon.webp", quality=85, method=6)

print(f"{len(todo)} pictures -> {OUT}")
