// Cover image of each addon: the page's `cover` frontmatter, else the first image of its English guide hosted here
// (badges and other external images are not covers).
import { getCollection } from 'astro:content';

const pages = await getCollection('docs', (e) => e.id.startsWith('addons/'));

export const covers: Record<string, string | undefined> = Object.fromEntries(
	pages.map((e) => [e.id.slice('addons/'.length), e.data.cover ?? e.body?.match(/!\[[^\]]*\]\((\/(?:images|media)\/[^)\s]+)/)?.[1]]),
);
