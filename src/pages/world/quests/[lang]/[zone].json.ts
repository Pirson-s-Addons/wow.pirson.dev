// Who gives the atlas's quests in a zone and where, for the world map: [x, y, side, giver, [name, url, level, note]…]
import type { APIRoute } from 'astro';
import { addon, dungeonName, dungeonOfQuest, href, name, questName } from '../../../../lib/atlas/data';
import { className } from '../../../../lib/atlas/i18n';
import gather from '../../../../data/gather.json';

export const prerender = true;
export const getStaticPaths = () => ['en', 'es'].flatMap((lang) => Object.keys(gather.zones).map((zone) => ({ params: { lang, zone } })));

// quest and the place that gives it, by zone
const byZone = new Map<string, [id: string, place: string][]>();
for (const [id, q] of Object.entries(addon.Quests)) {
	if (q.unavailable) continue;
	for (const key of q.starts ?? []) {
		const p = addon.Places[key];
		if (!p?.mapID || p.inside || p.x === undefined || p.y === undefined) continue;
		const zone = String(p.mapID);
		byZone.set(zone, [...(byZone.get(zone) ?? []), [id, key]]);
	}
}

export const GET: APIRoute = ({ params }) => {
	const lang = params.lang as 'en' | 'es';
	const givers = new Map<string, unknown[]>();
	for (const [id, key] of byZone.get(params.zone!) ?? []) {
		const [q, p] = [addon.Quests[id], addon.Places[key]];
		if (!givers.has(key)) givers.set(key, [p.x, p.y, (p as { faction?: string }).faction?.[0] ?? 'B', name(lang, key, p.name)]);
		const where = (dungeonOfQuest.get(+id) ?? []).map((d) => dungeonName(lang, d));
		const note = where[0] ?? q.classes?.map((c) => className(lang, c)).join(', ') ?? '';
		givers.get(key)!.push([questName(lang, id), href(lang, { kind: 'quest', id: +id }), q.minLevel ?? q.level ?? 0, note]);
	}
	return Response.json([...givers.values()]);
};
