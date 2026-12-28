// What drops in every dungeon and raid and what their quests give, for the loot page (Loot.astro): the places, and each item
// as [id, name, URL, quality, icon, type, slots, armour, classes, stats, place, who, chance, how many more ways].
import type { APIRoute } from 'astro';
import { LANGS, type Lang } from '../../lib/atlas/i18n';
import { addon, bossName, byLevel, dungeonName, href, itemName, lootChance, lootId, questName, raidName, tip, type Boss } from '../../lib/atlas/data';
import { gear } from '../../lib/atlas/gear';
import { itemIcon, itemType, quality } from '../../lib/atlas/view';

export const getStaticPaths = () => LANGS.map((lang) => ({ params: { lang } }));

export const GET: APIRoute = ({ params }) => {
	const lang = params.lang as Lang;
	const places = [
		...byLevel.map((d) => ({ name: dungeonName(lang, d), min: d.minLevel, max: d.maxLevel, bosses: addon.Bosses[d.key] ?? [], quests: d.quests })),
		...addon.Raids.map((r) => ({ name: raidName(lang, r), min: 60, max: 60, bosses: (r.bosses ?? []) as Boss[], quests: r.quests ?? [] })),
	];
	const from = new Map<number, [place: number, who: string, chance?: number][]>();
	const add = (id: number, way: [number, string, number?]) => from.set(id, [...(from.get(id) ?? []), way]);
	places.forEach((p, i) => {
		for (const b of p.bosses) for (const e of b.loot ?? []) add(lootId(e), [i, bossName(lang, b), lootChance(e)]);
		for (const id of p.quests) for (const item of [...(addon.Quests[id]?.choice ?? []), ...(addon.Quests[id]?.rewards ?? [])]) add(item, [i, questName(lang, id)]);
	});
	const items = [...from].flatMap(([id, ways]) => {
		const t = tip('en', `item:${id}`);
		if (!t?.n) return [];
		const g = gear(t.t ?? '');
		const [place, who, chance] = ways[0];
		return [[id, itemName(lang, id), href(lang, { kind: 'item', id }), quality(lang, id), itemIcon(id) ?? '', itemType(lang, id), g.slot, g.armor, g.use, g.stats, place, who, chance ?? 0, ways.length - 1]];
	});
	return new Response(JSON.stringify({ places: places.map((p) => [p.name, p.min, p.max]), items }), { headers: { 'Content-Type': 'application/json' } });
};
