// Small helpers the Atlas pages share: icons, money, quest text and item tooltips from Wowhead, places.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { INTRO, LANG, T2, className, fmt, wow, type Lang } from './i18n';
import { addon, allItems, bossLevel, bossName, chainOf, name, tip, zoneName, itemName, itemSource, href, dungeonName, dungeonOfQuest, eventName, factionName, gameWord, hasPage, L, mapName, numberSteps, professionName, questName, raceName, raidName, raidOfQuest, sourceHref, standing, type Boss, type Collectible, type Dungeon, type GameEvent } from './data';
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
		.replace(/&nbsp;/g, ' ')
		.replace(/&quot;/g, '"')
		.replace(/&#39;|&apos;/g, "'")
		.replace(/&lt;/g, '<')
		.replace(/&gt;/g, '>')
		.replace(/&amp;/g, '&');

// The quest tooltip: a header table (name, level), then another with the objective and " - thing x N" lines. A quest not
// translated yet may have the header alone: the English text then.
export function questText(lang: Lang, id: number) {
	const body = [lang, 'en' as const].map((l) => tip(l, `quest:${id}`)?.t?.split('</table><table>')[1]).find(Boolean) ?? '';
	const [objective, rest = ''] = body.split('<span class="q">');
	const coins = rest.replace(/<span class="money(\w)\w+">(\d+)<\/span>/g, ' $2$1');
	// its price has its own line when the addon knows it
	const needs = [...text(coins).matchAll(/^\s*-\s*(.+)$/gm)].map((m) => m[1].trim()).filter((n) => !(addon.Quests[id]?.cost && /:(\s*\d+[gsc])+$/.test(n)));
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

// Who or what starts or ends a quest ("npc:ID", "object:ID", "item:ID" or "name:Text"): its name, its face and where it is.
// home: the quest's dungeon or raid, for what is inside it without saying of which.
export type Spot = { name: string; href?: string; pic: string; face: boolean; where: string; whereHref?: string; coords: string; point?: Point };
export function place(lang: Lang, key: string, home = ''): Spot {
	const p = addon.Places[key] ?? {};
	const id = p.itemID ?? p.npcID ?? p.objectID;
	const label = id ? name(lang, `${p.itemID ? 'item' : p.npcID ? 'npc' : 'object'}:${id}`, p.name) : (p.name ?? key);
	const display = p.npcID && addon.NpcDisplays[p.npcID];
	const drop = p.itemID && !p.mapID ? itemSource(p.itemID) : undefined;
	const inside = p.dungeon ? [...addon.Dungeons.map((d) => [d.key, dungeonName(lang, d)]), ...addon.Raids.map((r) => [r.key, raidName(lang, r)])].find(([k]) => k === p.dungeon)![1] : home;
	const where = p.mapID ? [mapName(lang, p.mapID), p.under && L(lang, 'UNDERGROUND')].filter(Boolean).join(', ')
		: drop ? bossName(lang, drop.boss)
		: p.from ? place(lang, p.from, home).name
		: p.inside && inside ? L(lang, 'INSIDE').replace('%s', inside)
		: zoneName(lang, key) || L(lang, 'PLACE_UNKNOWN');
	return {
		name: label,
		href: p.itemID && hasPage(p.itemID) ? href(lang, { kind: 'item', id: p.itemID }) : undefined,
		pic: display ? portrait({ name: label, display }) : icon(p.itemID ? itemIcon(p.itemID) : p.npcID ? 'achievement_reputation_01' : 'inv_misc_note_01', 'large'),
		face: !!display,
		where,
		whereHref: drop && sourceHref(lang, drop),
		coords: p.mapID && p.x != null ? `${p.x}, ${p.y}` : '',
		// a map point to copy for the game (CopyMenu)
		point: p.mapID && p.x != null && p.y != null ? { label, mapID: p.mapID, x: p.x, y: p.y } : undefined,
	};
}

export const num = (lang: Lang, n: number) => n.toLocaleString(LANG[lang].html);
// the addon's reasons ("only while you have…") follow a status there; here each one is a sentence
const sentence = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
// the reputation the game asks for, from the points it takes: neutral, friendly, honored, revered, exalted
const STANDINGS = [0, 3000, 9000, 21000, 42000];
const RACES = { Alliance: ['Human', 'Dwarf', 'NightElf', 'Gnome', 'Skyborne'], Horde: ['Orc', 'Scourge', 'Tauren', 'Troll', 'Skyborne'] };
// What it takes to get a quest besides its level and class: another quest in the log, a profession, a reputation, a race
export function asks(lang: Lang, id: number): string[] {
	const q = addon.Quests[id];
	const out: string[] = [];
	if (q.with) out.push(sentence(wow(L(lang, 'BLOCKED_WITH'), questName(lang, q.with))));
	if (q.profession) out.push(wow(gameWord(lang, 'skill'), professionName(lang, q.profession), q.skill ?? 1));
	if (q.rep) {
		const [f, from, below] = q.rep;
		const who = factionName(lang, { id: f });
		if (from !== false) {
			const n = STANDINGS.findLastIndex((s) => from >= s);
			const extra = from - STANDINGS[n];
			out.push(wow(gameWord(lang, 'rep'), who, standing(lang, n + 4) + (extra ? ` (${num(lang, extra)}/${num(lang, STANDINGS[n + 1] - STANDINGS[n])})` : '')));
		}
		if (below) out.push(sentence(wow(L(lang, 'BLOCKED_REP_MAX'), num(lang, below), who)));
	}
	if (q.notRaces) {
		const all = q.faction === 'Alliance' || q.faction === 'Horde' ? RACES[q.faction] : [...new Set([...RACES.Alliance, ...RACES.Horde])];
		out.push(wow(gameWord(lang, 'races'), all.filter((r) => !q.notRaces!.includes(r)).map((r) => raceName(lang, r)).join(', ')));
	}
	return out;
}
// The quests to turn in before this one: all of them, and of an inner list, any. The ones that share a name (one per class or
// book) are told once.
export const before = (lang: Lang, id: number) =>
	(addon.Quests[id].needs ?? [])
		.map((n) => [n].flat().filter((x) => addon.Quests[x]).filter((x, i, all) => all.findIndex((y) => questName(lang, y) === questName(lang, x)) === i))
		.filter((n) => n.length);
// "Level 57, available from 54"
export const questLevels = (lang: Lang, id: number) => {
	const { level, minLevel } = addon.Quests[id];
	return !level ? (minLevel ? wow(L(lang, 'REQUIRES_LEVEL'), minLevel) : '') : minLevel && minLevel < level ? wow(L(lang, 'QUEST_LEVELS'), level, minLevel) : wow(L(lang, 'COL_LEVEL'), level);
};
export const questHomeName = (lang: Lang, id: number) => {
	const [d, r] = [dungeonOfQuest.get(id)?.[0], raidOfQuest(id)];
	return d ? dungeonName(lang, d) : r ? raidName(lang, r) : '';
};
// Where a quest is picked up (Core/QuestStatus.lua QuestPickup): inside the dungeon, with someone or from what a boss drops, or outside
export const insideQuest = (id: number) => {
	const p = addon.Places[addon.Quests[id].starts?.[0] ?? ''];
	return !!p && !p.mapID && (!!p.inside || !!(p.itemID && itemSource(p.itemID)?.dungeon));
};

export const itemCount = (lang: Lang, n: number) => (n === 1 ? L(lang, 'ITEM_ONE') : wow(L(lang, 'LOOT_RESULTS'), n));
// the line under a boss: level, how it comes (rare, summoned, optional, for one side only) and how much it drops
export const bossInfo = (lang: Lang, b: Boss) =>
	[
		b.level && wow(L(lang, 'COL_LEVEL'), bossLevel(b)!),
		b.kind === 'rare' && L(lang, 'RARE'),
		b.summon ? L(lang, 'BOSS_SUMMONED') : b.optional && L(lang, 'BOSS_OPTIONAL'),
		b.faction && L(lang, `BOSS_${b.faction.toUpperCase()}_ONLY`),
		b.loot?.length && itemCount(lang, b.loot.length),
	].filter(Boolean).join(', ');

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
export const portrait = (b: { name: string; display?: number; kind?: string; npcID?: number }) => {
	if (b.display && pub(`atlas/portraits/${b.display}.webp`)) return `/atlas/portraits/${b.display}.webp`;
	if (b.display) return `https://wow.zamimg.com/modelviewer/live/webthumbs/npc/${b.display % 256}/${b.display}.webp`;
	const i = { trash: 'inv_misc_bone_humanskull_01', object: 'inv_box_01', recipes: 'inv_scroll_05' }[b.kind ?? ''];
	return icon(i ?? (b.npcID ? 'inv_misc_bone_humanskull_01' : 'inv_misc_questionmark'), 'large');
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
	const qs = d.quests.filter((id) => addon.Quests[id]);
	// the faction split, only when every quest belongs to one side
	const only = (f: string) => qs.filter((id) => addon.Quests[id].faction === f).length;
	const a = only('Alliance');
	const h = only('Horde');
	let s1 = fmt(t.kind[d.isForever ? 1 : 0], dungeonName(lang, d), `${d.minLevel}-${d.maxLevel}`);
	if (d.faction === 'Alliance') s1 += t.only[0];
	if (d.faction === 'Horde') s1 += t.only[1];
	let s2 = bosses.length ? fmt(t.bosses, bosses.length, bossName(lang, bosses[0]), bossName(lang, bosses.at(-1)!), qs.length) : '';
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
	const chains = qs.filter((id) => (numberSteps(chainOf(id) ?? []).number.get(id) ?? 0) > 1).length;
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

// what a season brings, still without names (UI/Journeys.lua)
export const upcoming = (lang: Lang, { raids, dungeons }: (typeof addon.Upcoming)[number]) =>
	[typeof raids[0] === 'number' ? wow(L(lang, 'JOURNEY_NEW_RAIDS'), raids.length, raids.join(' / ')) : L(lang, 'JOURNEY_REVAMP_RAIDS'), wow(L(lang, 'JOURNEY_NEW_DUNGEONS'), dungeons)];

// The picture of each section, in the sections' bar and over its pages
export const SECTION_ICON = {
	start: 'inv_misc_rune_01', dungeons: 'spell_arcane_teleportironforge', raids: 'inv_misc_head_dragon_01', quests: 'inv_misc_note_02', loot: 'inv_misc_bag_10', collection: 'ability_mount_ridinghorse',
	character: 'inv_misc_head_human_01', classes: 'inv_misc_book_11', tiers: 'inv_chest_plate16', events: 'inv_misc_ticket_tarot_madness', journeys: 'achievement_reputation_01', pvp: 'inv_bannerpvp_02',
	runs: 'inv_misc_pocketwatch_01', tutorials: 'inv_misc_questionmark', search: 'inv_misc_spyglass_03',
};
export const sectionIcon = (key: keyof typeof SECTION_ICON) => icon(SECTION_ICON[key], 'large');
export const levelWord = (lang: Lang) => L(lang, 'COL_LEVELS');
