// The search of the whole site: the rows of /atlas/search-<lang>.json, found by any of their words. Used by the search
// page and by the "Go to" box of every page.
export type Row = { name: string; key: string; url: string; type: string; note?: string | number; icon?: string; q?: number };
type Raw = [name: string, url: string, type: string, note?: string | number | null, icon?: string | null, quality?: number];

export const QUALITY = ['#9d9d9d', '#ffffff', '#1eff00', '#3d9bff', '#c27bff', '#ff8f1f', '#e6cc80', '#e6cc80'];
// places first (sections, tools, dungeons, raids, bosses, classes, zones, reputations, events, addons), then quests, chains, items
const ORDER = 'stdrbkzpeaqci';
// lower case, no Latin accents: "Prisión" finds "prision"
export const fold = (s: string) => s.normalize('NFKD').replace(/(\p{Script=Latin})\p{M}+/gu, '$1').toLowerCase();

export const unpack = (data: Raw[]): Row[] => data.map(([name, url, type, note, icon, q]) => ({ name, key: fold(name), url, type, note: note ?? undefined, icon: icon ?? undefined, q }));

export function find(rows: Row[], query: string, most: number): Row[] {
	const words = fold(query).split(/\s+/).filter(Boolean);
	if (!words.length) return [];
	const whole = words.join(' ');
	// the exact name, names that start with it, names with a word that does, the rest
	const rank = (r: Row) => (r.key === whole ? 0 : r.key.startsWith(whole) ? 1 : r.key.includes(` ${whole}`) ? 2 : 3);
	return rows
		.filter((r) => words.every((w) => r.key.includes(w)))
		.map((r) => ({ r, n: rank(r) }))
		.sort((a, b) => a.n - b.n || ORDER.indexOf(a.r.type) - ORDER.indexOf(b.r.type) || a.r.name.length - b.r.name.length)
		.slice(0, most)
		.map(({ r }) => r);
}
export const picture = (r: Row) => (r.icon?.includes('/') ? r.icon : `https://wow.zamimg.com/images/wow/icons/large/${r.icon ?? 'inv_misc_questionmark'}.jpg`);
