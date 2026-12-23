# Game icons as public/icons/<file data id>.webp (56x56, without their border), read from the client on this PC.
import io
import sys
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "scripts" / "atlas"))
from casc import file

ICONS = ROOT / "public" / "icons"
ICONS.mkdir(parents=True, exist_ok=True)


UNKNOWN = 134400  # the question mark


def icon(fid: int) -> int:
    out = ICONS / f"{fid}.webp"
    if not out.exists():
        try:
            art = file(fid)
        except (LookupError, AssertionError):  # the game downloads it only when it needs it: not on this PC
            print("icon not installed:", fid)
            return icon(UNKNOWN)
        Image.open(io.BytesIO(art)).convert("RGB").crop((4, 4, 60, 60)).save(out, quality=82, method=6)
    return fid
