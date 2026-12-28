#!/usr/bin/env python3
"""Pictures of the addons: public/covers/<id>.webp, one look for all (cards at /addons/ and "More addons").

Original game art behind (public/atlas/art), a light in the colour of the addon's quality, and its logo, read from
the addon's own folder next to this repo (never written there). A new addon needs a line in ART.

Usage: python3 scripts/covers.py [id ...]        (needs Pillow)
"""
import json, sys
from pathlib import Path
from PIL import Image, ImageChops, ImageDraw, ImageEnhance, ImageFilter, ImageStat

HERE = Path(__file__).resolve().parent.parent
W, H = 800, 500
# addon: (art, where to look at in it, 0 left to 1 right)
ART = {
	'dq': ('209', 0.62),   # an ancient gate between torches
	'wt': ('AV', 0.5),     # a dwarf and an orc face to face
	'hn': ('2970', 0.35),  # the way into a dungeon
	'hb': ('229', 0.3),    # an orc warlord
	'st': ('189', 0.6),    # the Scarlet cathedral
	'gr': ('43', 0.35),    # caverns full of herbs
	'rq': ('3052', 0.4),
	'tk': ('90', 0.5),     # lightning
	'dr': ('WSG', 0.5),    # Horde against Alliance
	'mf': ('0', 0.5),      # the continent from above
	'rg': ('249', 0.8),    # a dragon to fight
	'cg': ('2959', 0.6),
	'er': ('2981', 0.6),   # a town
	'ph': ('389', 0.5),    # molten rock
	'vf': ('36', 0.5),     # a ship loaded with goods
	'mh': ('349', 0.4),    # glowing plants
	'ea': ('47', 0.5),
	'pr': ('3001', 0.6),   # a mine
	'ai': ('48', 0.6),     # blue magic
	'lg': ('2999', 0.6),   # a way out
	'tt': ('3065', 0.5),   # a hall with lamps
	'lr': ('2998', 0.6),
	'cx': ('DI', 0.6),     # all in brown
	'to': ('429', 0.3),
}


def logo_of(addon):
	folder = HERE.parent / (addon.get('repo') or addon['name'].replace(' ', '')) / 'img'
	found = [Image.open(f).convert('RGBA') for f in folder.glob('*logo*.tga')]
	return max(found, key=lambda i: i.width, default=None)


def cover(addon):
	art, x = ART[addon['id']]
	im = Image.open(HERE / f'public/atlas/art/{art}-wide.webp').convert('RGB')
	h = im.height
	w = round(h * W / H)
	left = round((im.width - w) * x)
	im = im.crop((left, 0, left + w, h)).resize((W, H), Image.LANCZOS)
	# back: a touch out of focus, as dark in every picture and darker towards the edges, so the logo is what is seen first
	im = im.filter(ImageFilter.GaussianBlur(1.6))
	im = ImageEnhance.Brightness(im).enhance(min(1.3, 66 / ImageStat.Stat(im.convert('L')).mean[0]))
	edge = Image.new('L', (W, H), 90)
	ImageDraw.Draw(edge).ellipse((-W * 0.1, -H * 0.25, W * 1.1, H * 1.25), fill=255)
	im = ImageChops.multiply(im, edge.filter(ImageFilter.GaussianBlur(90)).convert('RGB'))
	logo = logo_of(addon)
	if logo is None:
		print(f"{addon['id']}: no logo in ../{addon.get('repo')}/img, only the scene")
		return im
	size, cx, cy = 430, W // 2, H // 2
	r = size // 2
	glow = Image.new('L', (W, H), 0)
	ImageDraw.Draw(glow).ellipse((cx - r - 14, cy - r - 14, cx + r + 14, cy + r + 14), fill=140)
	light = Image.composite(Image.new('RGB', (W, H), addon['color']), Image.new('RGB', (W, H)), glow.filter(ImageFilter.GaussianBlur(38)))
	im = ImageChops.screen(im, light)
	logo = logo.resize((size, size), Image.LANCZOS)
	shadow = Image.new('L', (W, H), 0)
	shadow.paste(logo.getchannel('A'), (cx - r, cy - r + 10))
	im = Image.composite(Image.new('RGB', (W, H)), im, shadow.filter(ImageFilter.GaussianBlur(14)).point(lambda v: round(v * 0.75)))
	im.paste(logo, (cx - r, cy - r), logo)
	return im


out = HERE / 'public/covers'
out.mkdir(exist_ok=True)
for a in json.loads((HERE / 'src/data/addons.json').read_text()):
	if not sys.argv[1:] or a['id'] in sys.argv[1:]:
		cover(a).save(out / f"{a['id']}.webp", quality=84, method=6)
