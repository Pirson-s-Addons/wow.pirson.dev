// Picture of each addon, by slug: the one scripts/covers.py draws. For an addon that has none yet, its page's `cover`
// frontmatter or the first image of its English guide hosted here (badges and other external images are not covers).
import { existsSync } from 'node:fs';
import { getCollection } from 'astro:content';
import addons from '../data/addons.json';

const pages = await getCollection('docs', (e) => e.id.startsWith('addons/'));
const drawn = addons.filter((a) => existsSync(`public/covers/${a.id}.webp`)).map((a) => [a.slug, `/covers/${a.id}.webp`]);

export const covers: Record<string, string | undefined> = {
	...Object.fromEntries(pages.map((e) => [e.id.slice('addons/'.length), e.data.cover ?? e.body?.match(/!\[[^\]]*\]\((\/(?:images|media)\/[^)\s]+)/)?.[1]])),
	...Object.fromEntries(drawn),
};
