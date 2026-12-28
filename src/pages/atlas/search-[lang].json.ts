// The search index of each language, read by the search page and the "Go to" box (src/lib/find.ts):
// [name, URL, type, note, icon, quality]. The note is what the row says at its right: a level, or a word when the
// name does not tell what it is. Types: s section, t tool, d dungeon, r raid, b boss, k class, z zone, p reputation,
// e event, a addon, q quest, c chain, i item. Items without a translation keep their English name and page.
// Icons: Wowhead file names (items) or a path of ours.
import type { APIRoute } from 'astro';
import { className, CLASS_KEYS, LANGS, T2, T3, type Lang, type Section } from '../../lib/atlas/i18n';
import { addon, bossName, bossPages, chains, allItems, eventQuests, factionName, href, dungeonName, L, mapName, raidName, eventName, questName, itemName } from '../../lib/atlas/data';
import { bookIcon, classIcon, eventIcon, icon, itemIcon, portrait, quality } from '../../lib/atlas/view';
import { href as site } from '../../lib/i18n';
import { tools } from '../../lib/tools';
import addons from '../../data/addons.json';
import world from '../../data/world-map.json';

export const getStaticPaths = () => LANGS.map((lang) => ({ params: { lang } }));

type Row = [name: string, url: string, type: string, note?: string | number | null, icon?: string | null, quality?: number];
export const GET: APIRoute = ({ params }) => {
	const lang = params.lang as Lang;
	const quest = '/atlas/ui/quest-available.webp';
	const t = T3[lang];
	const sections: [string, Extract<Section, 'raids' | 'events' | 'tiers' | 'reputations' | 'classes' | 'collection' | 'pvp' | 'tutorials' | 'quests' | 'loot' | 'runs'>, string][] = [
		[L(lang, 'TAB_RAIDS'), 'raids', 'inv_misc_head_dragon_01'], [t.classes, 'classes', 'inv_misc_book_09'], [L(lang, 'LOOT_SETS'), 'tiers', 'inv_chest_plate16'],
		[L(lang, 'TAB_QUESTS'), 'quests', 'inv_misc_note_02'], [L(lang, 'LOOT'), 'loot', 'inv_misc_bag_10'], [L(lang, 'RUN_HISTORY'), 'runs', 'inv_misc_pocketwatch_01'],
		[L(lang, 'TAB_COLLECT'), 'collection', 'ability_mount_ridinghorse'], [T2[lang].reputations, 'reputations', 'achievement_reputation_01'], [L(lang, 'TAB_PVP'), 'pvp', 'inv_bannerpvp_02'],
		[T2[lang].events, 'events', 'inv_misc_gift_01'], [t.tutorials, 'tutorials', 'inv_misc_book_07'],
	];
	const zones = Object.keys(world.zones).filter((id) => mapName(lang, +id));
	const rows: Row[] = [
		['Dungeon Quest Atlas', href(lang, { kind: 'start' }), 's', null, '/atlas/art/logo_dqa.webp'],
		[L(lang, 'TAB_DUNGEONS'), href(lang, { kind: 'dungeons' }), 's', null, 'spell_arcane_teleportironforge'],
		...sections.map(([n, kind, pic]): Row => [n, href(lang, { kind }), 's', null, pic]),
		...tools(lang).filter((k) => k.key !== 'atlas').map((k): Row => [k.key === 'map' ? t.worldMap : k.name, k.url, 't', t.tools, k.icon]),
		// the class tools exist in English and Spanish only
		...tools(lang).filter((k) => k.key === 'talents' || k.key === 'rotations').flatMap((k) => CLASS_KEYS.map((cls): Row => [`${k.name}: ${className(lang === 'es' ? 'es' : 'en', cls)}`, `${k.url}${cls.toLowerCase()}/`, 't', t.tools, classIcon(cls)])),
		...addon.Dungeons.map((d): Row => [dungeonName(lang, d), href(lang, { kind: 'dungeon', d }), 'd', d.minLevel, bookIcon(d.key)]),
		...addon.Raids.map((r): Row => [raidName(lang, r), href(lang, { kind: 'raid', r }), 'r', L(lang, 'TAB_RAIDS'), '/atlas/ui/lfg-raid.webp']),
		...bossPages().map((p): Row => [bossName(lang, p.b), href(lang, p), 'b', 'd' in p ? dungeonName(lang, p.d) : raidName(lang, p.r), portrait(p.b)]),
		...CLASS_KEYS.map((cls): Row => [className(lang, cls), href(lang, { kind: 'class', cls }), 'k', t.classes, classIcon(cls)]),
		...zones.map((id): Row => [mapName(lang, +id), `${site(lang, 'tools/map')}?zone=${id}`, 'z', t.worldMap, '/icons/134269.webp']),
		...addon.Reputations.map((r): Row => [factionName(lang, r), href(lang, { kind: 'reputation', r }), 'p', T2[lang].reputations, icon(r.icons?.[0] ?? 'achievement_reputation_01', 'large')]),
		...addon.EventList.filter((e) => eventQuests(e).length).map((e): Row => [eventName(lang, e), href(lang, { kind: 'event', e }), 'e', T2[lang].events, eventIcon(e)]),
		...addons.map((a): Row => [a.name, site(lang, `addons/${a.slug}`), 'a', 'Addon', `/logos/${a.id}.webp`]),
		...Object.entries(addon.Quests).map(([id, q]): Row => [questName(lang, id), href(lang, { kind: 'quest', id: +id }), 'q', q.level, quest]),
		...chains.map((steps): Row => [questName(lang, steps.at(-1)!), href(lang, { kind: 'chain', steps }), 'c', L(lang, 'CHAIN_PART'), quest]),
		...allItems.map((id): Row => [itemName(lang, id), href(lang, { kind: 'item', id }), 'i', null, itemIcon(id), quality(lang, id)]),
	];
	return new Response(JSON.stringify(rows), { headers: { 'Content-Type': 'application/json' } });
};
