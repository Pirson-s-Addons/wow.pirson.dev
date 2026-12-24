// Small helpers the Atlas pages share: icons, money, quest text and item tooltips from Wowhead, places.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { INTRO, LANG, T2, className, fmt, wow, type Lang } from './i18n';
import { addon, allItems, name, tip, zoneName, itemName, href, dungeonName, eventName, factionName, hasPage, L, mapName, questName, raidName, standing, type Collectible, type Dungeon, type GameEvent } from './data';
import type { Point } from '../waypoint';
import { learn, say, type Book } from './phrases';
export { QUALITY } from '../find';

// shortcut: icons are hotlinked from Wowhead's CDN; self-host them under public/ if it ever blocks hotlinks
export const icon = (file: string | undefined, size: 'small' | 'medium' | 'large' = 'medium') =>
	`https://wow.zamimg.com/images/wow/icons/${size}/${file ?? 'inv_misc_questionmark'}.jpg`;

export const money = (copper: number) => {
	const g = Math.floor(copper / 10000);
	const s = Math.floor((copper % 10000) / 100);
	const c = copper % 100;
	return [g && `${g}g`, s && `${s}s`, c && `${c}c`].filter(Boolean).join(' ');
};

const text = (html: string) =>
	html
		.replace(/<br\s*\/?>/gi, '\n')
		.replace(/<[^>]+>/g, '')
		.replace(/&quot;/g, '"')
		.replace(/&#39;|&apos;/g, "'")
		.replace(/&lt;/g, '<')
		.replace(/&gt;/g, '>')
		.replace(/&amp;/g, '&');

// The quest tooltip: a header table (name, level), then the objective and " - thing x N" lines
export function questText(lang: Lang, id: number) {
	const t = tip(lang, `quest:${id}`)?.t ?? tip('en', `quest:${id}`)?.t;
	if (!t) return { objective: '', needs: [] as string[] };
	const body = t.split('</table>').slice(2).join('') || t;
	const [objective, rest = ''] = body.split('<span class="q">');
	const needs = [...text(rest).matchAll(/^\s*-\s*(.+)$/gm)].map((m) => m[1].trim());
	return { objective: text(objective).trim(), needs };
}

// An item's tooltip; one that is not translated yet, in the words of those that are
const books = new Map<Lang, Book>();
function itemTip(lang: Lang, id: number) {
	const en = tip('en', `item:${id}`)?.t ?? '';
	const own = tip(lang, `item:${id}`)?.t;
	if (own || lang === 'en') return own ?? en;
	const book = books.get(lang) ?? learn(allItems.map((i) => [tip('en', `item:${i}`)?.t ?? '', tip(lang, `item:${i}`)?.t ?? '']));
	books.set(lang, book);
	return say(book, en);
}

// Wowhead's item tooltip HTML, reduced to an allowlist of plain tags with Wowhead's quality and colour
// classes; anything else (attributes, links, scripts) is dropped. It comes from a third party.
const KEEP = new Set(['table', 'tr', 'td', 'th', 'b', 'span', 'br', 'div', 'small']);
export function tooltipHtml(lang: Lang, id: number) {
	return itemTip(lang, id)
		.replace(/<(script|style)[\s\S]*?<\/\1>/gi, '')
		// Wowhead's own lines ("Dropped by", "Drop Chance"): not in the game's tooltip
		.replace(/<div class="whtt-extra[^"]*">[\s\S]*?<\/div>/g, '')
		.replace(/<(\/?)([a-z0-9]+)([^>]*)>/gi, (_, close: string, tag: string, attrs: string) => {
			tag = tag.toLowerCase();
			if (!KEEP.has(tag)) return '';
			if (close) return `</${tag}>`;
			const cls = attrs.match(/class="([\w -]+)"/)?.[1];
			return cls ? `<${tag} class="${cls}">` : `<${tag}>`;
		});
}

// Who or what starts or ends a quest: "npc:ID", "object:ID", "item:ID" or "name:Text"
export function place(lang: Lang, key: string) {
	const p = addon.Places[key];
	const [type, id] = key.split(':');
	if (type === 'item') return { name: itemName(lang, id), href: hasPage(+id) ? href(lang, { kind: 'item', id: +id }) : undefined, where: '', point: undefined };
	const label = type === 'name' ? id : name(lang, key, p?.name);
	const where = p?.inside ? '' : [p?.mapID ? mapName(lang, p.mapID) : zoneName(lang, key), p?.x != null && `${p.x}, ${p.y}`].filter(Boolean).join(' ');
	// a map point to copy for the game (CopyMenu): only places outside the dungeon have coordinates
	const point = p && !p.inside && p.mapID && p.x != null && p.y != null ? { label, mapID: p.mapID, x: p.x, y: p.y } : undefined;
	return { name: label, href: undefined, where, point };
}

export const quality = (lang: Lang, id: number) => tip(lang, `item:${id}`)?.q ?? tip('en', `item:${id}`)?.q ?? 1;
export const itemIcon = (id: number) => tip('en', `item:${id}`)?.i;

// A dungeon's picture: its card art (the Forever ones) or its first map floor
const pub = (f: string) => existsSync(join(process.cwd(), 'public', f));
const UI = '/atlas/ui/';
// The Journal file names per dungeon key (UI/Journal.lua): wings share their dungeon's art
const EJ: Record<string, string> = {
	SM_GY: 'SM', SM_LIB: 'SM', SM_ARM: 'SM', SM_CATH: 'SM', DM_E: 'DIREMAUL', DM_W: 'DIREMAUL', DM_N: 'DIREMAUL',
	STRAT_LIVE: 'STRAT', STRAT_UD: 'STRAT',
};
const ej = (key: string) => EJ[key] ?? key;
// The picture of a dungeon, a raid, a battleground or a continent ('0', '1'): the game's loading screen
// (scripts/atlas/art.py)
const instance = new Map([...addon.Dungeons, ...addon.Raids].map((d) => [d.key, d.instanceID]));
export const art = (key: string, size: '' | '-wide' | '-icon' = '') => `/atlas/art/${instance.get(key) ?? key}${size}.webp`;
// a dungeon's icon: the group finder's, else its picture
export const bookIcon = (key: string) => (pub(`${UI}icon-${ej(key)}.webp`) ? `${UI}icon-${ej(key)}.webp` : art(key, '-icon'));
// an event's icon: the calendar's, else the item it gives
export const eventIcon = (e: { key: string; item?: number }) => (pub(`${UI}event-icon-${e.key}.webp`) ? `${UI}event-icon-${e.key}.webp` : icon(e.item ? itemIcon(e.item) : undefined, 'large'));
// when an event runs: the dates of the one on now, or the next ("9–14 February"); `at` puts them in order
export function eventWhen(lang: Lang, e: GameEvent) {
	const now = Date.now();
	const year = new Date().getFullYear();
	const { yearly, hours = 0 } = e;
	const runs = yearly
		? [year - 1, year, year + 1].map((y) => +new Date(y, yearly[0] - 1, yearly[1], yearly[2])).map((start) => [start, start + hours * 36e5])
		: (e.dates ?? []).map((d) => d.map((day) => +new Date(day)));
	const run = runs.find(([, end]) => end > now) ?? runs.at(-1);
	return {
		at: run?.[0] ?? (e.monthly ? now : Infinity),
		text: run ? new Intl.DateTimeFormat(LANG[lang].html, { day: 'numeric', month: 'long' }).formatRange(run[0], run[1]) : e.monthly ? fmt(T2[lang].monthly, Math.round(hours / 24)) : '',
	};
}

// Bosses: the Journal's creature picture (128x64) when the game has one; the round portrait is
// Wowhead's thumbnail of the boss's model (display id), else a fitting icon as in the addon
const portraits = JSON.parse(readFileSync(join(process.cwd(), 'src/data/atlas/portraits.json'), 'utf8')) as Record<string, string>;
export const creature = (b: { name: string }) => (portraits[b.name] ? `${UI}${portraits[b.name]}.webp` : undefined);
export const portrait = (b: { name: string; display?: number; kind?: string }) => {
	if (b.display && pub(`atlas/portraits/${b.display}.webp`)) return `/atlas/portraits/${b.display}.webp`;
	if (b.display) return `https://wow.zamimg.com/modelviewer/live/webthumbs/npc/${b.display % 256}/${b.display}.webp`;
	const i = { trash: 'inv_misc_bone_humanskull_01', object: 'inv_box_01', recipes: 'inv_scroll_05' }[b.kind ?? ''];
	return icon(i ?? 'inv_misc_questionmark', 'large');
};

// The camera for a boss's model: aimed at the centre of its Stand pose, back far enough for its largest side,
// so a dragon and a gnome fill the stage alike (frames.json, from models.py)
const frames: Record<string, number[]> = pub('../src/data/atlas/frames.json') ? JSON.parse(readFileSync(join(process.cwd(), 'src/data/atlas/frames.json'), 'utf8')) : {};
export function camera3d(b: { display?: number }) {
	const f = frames[b.display ?? 0];
	if (!f) return {};
	const [x, y, z, w, h, d] = f;
	// seen from the front (the model does not turn by itself): the same share of the stage for every boss,
	// 30° high field of view, a stage about 1.8 times wider than high, a little air around it
	const t = Math.tan((15 * Math.PI) / 180);
	const far = Math.max(h / t, w / (t * 1.8)) * 1.12 + d;
	return { 'camera-target': `${x}m ${y}m ${z}m`, 'camera-orbit': `0deg 80deg ${far.toFixed(2)}m`, 'field-of-view': '30deg', 'min-camera-orbit': `auto auto ${(far * 0.35).toFixed(2)}m`, 'max-camera-orbit': `auto auto ${(far * 1.6).toFixed(2)}m` };
}
// The boss's model in 3D (scripts/atlas/models.py), when it was converted
export const model3d = (b: { display?: number }) => (b.display && pub(`atlas/models/npc-${b.display}.glb`) ? `/atlas/models/npc-${b.display}.glb` : undefined);

// The slot and type line of an item ("Two-Hand, Axe"), from its tooltip
export function itemType(lang: Lang, id: number) {
	const m = itemTip(lang, id).match(/<table width="100%"><tr><td>([^<]*)<\/td><th>(?:<span[^>]*>)?([^<]*)/);
	return m ? [m[1], m[2]].filter(Boolean).join(', ') : '';
}

// The intro paragraph of a dungeon, from its data: kind and levels, bosses and quests, the best quest
// reward and how many quests need a chain first. Returns text pieces and links for the page to render.
export function intro(lang: Lang, d: Dungeon) {
	const t = INTRO[lang];
	const end = lang === 'zh' || lang === 'tw' ? '。' : '. ';
	const bosses = (addon.Bosses[d.key] ?? []).filter((b) => !b.kind);
	const bossName = (b: { npcID?: number; name: string }) => (b.npcID ? name(lang, `npc:${b.npcID}`, b.name) : b.name);
	const qs = d.quests.filter((id) => addon.Quests[id]);
	// the faction split, only when every quest belongs to one side
	const only = (f: string) => qs.filter((id) => addon.Quests[id].faction === f).length;
	const a = only('Alliance');
	const h = only('Horde');
	let s1 = fmt(t.kind[d.isForever ? 1 : 0], dungeonName(lang, d), `${d.minLevel}-${d.maxLevel}`);
	if (d.faction === 'Alliance') s1 += t.only[0];
	if (d.faction === 'Horde') s1 += t.only[1];
	let s2 = bosses.length ? fmt(t.bosses, bosses.length, bossName(bosses[0]), bossName(bosses.at(-1)!), qs.length) : '';
	if (s2 && a && h && a + h === qs.length) s2 += fmt(t.split, a, h);
	// the best reward: highest quality, then highest item level in its tooltip
	let best: { item: number; quest: number; score: number } | undefined;
	for (const id of qs) {
		const q = addon.Quests[id];
		for (const item of [...(q.choice ?? []), ...(q.rewards ?? [])]) {
			const ilvl = Number((tip('en', `item:${item}`)?.t ?? '').match(/Item Level (\d+)/)?.[1] ?? 0);
			const score = quality(lang, item) * 1000 + ilvl;
			if (!best || score > best.score) best = { item, quest: id, score };
		}
	}
	const chains = qs.filter((id) => Array.isArray(addon.Quests[id].chain) && (addon.Quests[id].chain as number[]).indexOf(id) > 0).length;
	return { lead: s1 + end + (s2 ? s2 + end : ''), best, bestText: t.best, chains: chains ? fmt(t.chains, chains) : '' };
}

export const classIcon = (cls: string) => icon(`classicon_${cls.toLowerCase()}`, 'large');

// How to get something of the collection, one line per way: a text of the addon, what fills it (with its link) and,
// when it is a place of the world, the points to copy or see on the map
type Arg = string | number | { t: string; href?: string };
export type Way = { text: string; args: Arg[]; points: Point[] };
export function ways(lang: Lang, c: Collectible): Way[] {
	const item = (id: number): Arg => ({ t: itemName(lang, id), href: hasPage(id) ? href(lang, { kind: 'item', id }) : undefined });
	const quest = (id: number): Arg => ({ t: questName(lang, id), href: addon.Quests[id] ? href(lang, { kind: 'quest', id }) : undefined });
	const spots = (label: string, mapID: number | undefined, at: [number, number][]): Point[] => (mapID ? at.map(([x, y]) => ({ label, mapID, x, y })) : []);
	return c.src.flatMap(([kind, a, b, map, ...at]): Way[] => {
		const line = (key: string, ...args: Arg[]) => [{ text: L(lang, key), args, points: [] as Point[] }];
		switch (kind) {
			case 'quest': return line('COL_SRC_QUEST', quest(a));
			case 'chain': return line('COL_SRC_CHAIN', quest(a));
			case 'drop':
			case 'npc': {
				const who = name(lang, `npc:${a}`, b);
				const where = map ? ` (${mapName(lang, map)})` : '';
				return [{ text: L(lang, kind === 'drop' ? 'COL_SRC_DROP' : 'COL_SRC_NPC') + where, args: [who], points: spots(who, map, at) }];
			}
			case 'worlddrop': return line('COL_SRC_WORLD', a);
			case 'raredrop': return line('COL_SRC_RAREDROP');
			case 'prof': return line('COL_SRC_PROF', L(lang, 'COL_SUB_CRAFT'), a, item(b));
			case 'craft': return line('COL_SRC_CRAFT');
			case 'container': return line('COL_SRC_CONTAINER', item(a));
			case 'legacy': return line('COL_SRC_LEGACY', a);
			case 'store': return line('COL_SRC_STORE');
			case 'promo': return line('COL_SRC_PROMO');
			case 'note': return line(a);
			case 'zone': return line('COL_SRC_ZONE', mapName(lang, a));
			case 'spots': {
				const all = c.src.find(([k]) => k === 'spots')!.slice(2) as [number, number][];
				return [{ text: L(lang, 'COL_SRC_SPOTS'), args: [all.length, mapName(lang, a)], points: spots(itemName(lang, c.id), a, all) }];
			}
			case 'event': {
				const e = addon.EventList.find((x) => x.key === a)!;
				return line('COL_SRC_EVENT', { t: eventName(lang, e), href: href(lang, { kind: 'event', e }) });
			}
			case 'dungeon': {
				const d = addon.Dungeons.find((x) => x.key === a)!;
				return line('COL_SRC_DUNGEON', { t: dungeonName(lang, d), href: href(lang, { kind: 'dungeon', d }) });
			}
			case 'raid': {
				const r = addon.Raids.find((x) => x.key === a)!;
				return line('COL_SRC_RAID', { t: raidName(lang, r), href: href(lang, { kind: 'raid', r }) });
			}
			case 'rep': {
				const r = addon.Reputations.find((x) => x.id === a);
				return r ? line('COL_SRC_REP', { t: factionName(lang, r), href: href(lang, { kind: 'reputation', r }) }, standing(lang, b)) : [];
			}
			case 'class': return line('COL_SRC_CLASS', className(lang, a));
			default: return [];
		}
	});
}

// a raid announced without a name: by its size, or as a new or remade one
export const upcomingRaid = (lang: Lang, r: number | 'revamp' | 'new') => (typeof r === 'number' ? L(lang, 'RAID_UPCOMING_SIZE').replace('%d', String(r)) : L(lang, r === 'revamp' ? 'RAID_UPCOMING_REVAMP' : 'RAID_UPCOMING_NEW'));

// The picture of each section, in the sections' bar and over its page
export const SECTION_ICON = {
	dungeons: 'spell_arcane_teleportironforge', raids: 'inv_misc_head_dragon_01', classes: 'inv_misc_book_11', tiers: 'inv_chest_plate16', collection: 'ability_mount_ridinghorse',
	events: 'inv_misc_ticket_tarot_madness', journeys: 'inv_misc_note_02', pvp: 'inv_bannerpvp_02', tutorials: 'inv_misc_book_09', search: 'inv_misc_spyglass_03',
};
export const sectionIcon = (key: keyof typeof SECTION_ICON) => icon(SECTION_ICON[key], 'large');
// "Level", without the colon of the game's text: the number goes right after it
export const levelWord = (lang: Lang) => wow(L(lang, 'LEVEL')).replace(/\s*[:：]\s*$/, '');
