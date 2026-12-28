// The Atlas model: the addon's data (src/data/atlas/addon.json) with the names of each language
// (src/data/atlas/wowhead/<lang>.json), and the URL of every page in every language.
// Read with fs at build time: the files are too big to bundle as modules.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { LANGS, LANG, T, className, CLASS_KEYS, slug, type Lang, type Section } from './i18n';
import { AREA, PRIZE_TICKET } from './area.mjs';
import type { Gain } from './me';

const DIR = join(process.cwd(), 'src/data/atlas');
const read = (f: string) => JSON.parse(readFileSync(join(DIR, f), 'utf8'));

type Tip = { n: string | null; q?: number; i?: string; t?: string; z?: number | null; src?: string } | null;
type Loot = [number, number?] | { 1: number; 2?: number; quest?: boolean; probable?: boolean; mobs?: string; all?: boolean; from?: unknown };
export type Boss = {
	name: string; npcID?: number; members?: { name: string; npcID: number }[]; level?: number; kind?: string; loot?: Loot[]; faction?: 'Alliance' | 'Horde'; display?: number;
	optional?: boolean; summon?: { text: string; items?: number[] };
};
// each field is explained at the top of the addon's Data/Quests.lua
export type Quest = {
	name: string; level?: number; minLevel?: number; faction?: string; classes?: string[]; notRaces?: string[]; profession?: string; skill?: number;
	rep?: [faction: number, from: number | false, below?: number]; event?: string; breadcrumb?: boolean; repeatable?: boolean;
	needs?: (number | number[])[]; with?: number; alt?: number[];
	need?: [number, number][]; cost?: number; provided?: number[];
	choice?: number[]; rewards?: number[]; counts?: Record<string, number>; rewardSpell?: number; currency?: [id: number, count: number]; prize?: number;
	xp?: number; money?: number; repGain?: [faction: number, gain: number]; warn?: string; warnArgs?: (string | number)[]; starts?: string[]; ends?: string[];
	chain?: number[]; // ours: the first of the addon's chains that has it
};
type Place = {
	name?: string; npcID?: number; objectID?: number; itemID?: number; from?: string; faction?: 'Alliance' | 'Horde';
	mapID?: number; x?: number; y?: number; under?: boolean; inside?: boolean; dungeon?: string;
};
export type Raid = {
	key: string; name: string; size: number; isForever?: boolean; unlock?: string; season?: string; instanceID: number;
	names?: Record<string, string>; bosses?: Boss[]; entrance?: { mapID: number; x: number; y: number };
	attunement?: { item: number; warning: string; Alliance?: number[]; Horde?: number[] };
	quests?: number[];
	gate?: { faction: number; standing: number; friendly: number; bosses: number[]; shards: number[]; statuette: number; quest: number; brooch: number; broochQuest: number };
};
export type GameEvent = {
	key: string; names: Record<string, string>; quests: number[]; item?: number; hours?: number; monthly?: boolean;
	yearly?: [number, number, number]; dates?: [string, string][];
};
type Vendor = { name: string; mapID: number; x: number; y: number; npcID?: number };
// a class has one set per role: { CLASS = { { name, role, piece1, piece2, … }, … } }
type ClassSet = { name: string; role?: 'TANK' | 'HEALER' | 'MELEE' | 'CASTER'; [piece: number]: number };
type TierSet = { key: string; tier: string; pieceQuest?: number[]; quests?: Record<'Alliance' | 'Horde', Record<string, number[]>> };
type RaidTier = { key: string; tokens: number[][]; group: Record<string, number> };
export type Reputation = {
	id: number; name: string; group: string; zone?: string; mapID?: number; side?: 'Alliance' | 'Horde'; rewards?: number; raid?: string; dungeon?: string; icons?: string[]; pvp?: boolean;
	vendor?: Vendor; items?: Record<string, number[]>; quests?: [id: number, gain: number, level: number, side?: string | false, repeats?: boolean][];
};
export type ItemSet = [id: number, name: string, ...pieces: number[]];
export type Collectible = { id: number; cat: 'mount' | 'pet' | 'toy' | 'useful'; level?: number; faction?: 'Alliance' | 'Horde'; display?: number; src: [kind: string, ...rest: any[]][] };
export type Legendary = { id: number; name: string; text: string; classes: string[]; raid: string; steps: { 1: string; item?: number; raid?: string; boss?: string; zone?: number; zoneName?: boolean; place?: { mapID: number; x: number; y: number }; icon?: string }[] };
type Price = [item: number, honor?: number, mark?: number, marks?: number];
export type Battleground = { key: string; name: string; uiMap?: number; levels: string; size: string } & Record<'Alliance' | 'Horde', { faction: number; vendor: Vendor; supplies: [number, number][] } & Record<string, number[][]>>;
type Honor = {
	marks: number[];
	ranks: Record<'Alliance' | 'Horde', Record<string, Price[]>>;
	weapons: Record<'Alliance' | 'Horde', Price[]>;
	sets: Record<'Alliance' | 'Horde', Record<string, [name: string, ...pieces: [slot: number, rare: number, epic: number][]][]>>;
	slotCost: Record<string, [honor: number, mark: number, marks: number]>;
	seals: Record<string, [seal: number, rank: number, honor: number]>;
	vendors: Record<'Alliance' | 'Horde', Vendor>;
};
export type Dungeon = {
	instanceID: number; key: string; name: string; minLevel: number; maxLevel: number; isForever: boolean; faction: string; quests: number[];
	names?: Record<string, string>; entrance?: { mapID: number; x: number; y: number };
};

export const addon = read('addon.json') as {
	version: string;
	Dungeons: Dungeon[];
	Quests: Record<string, Quest>;
	Chains: number[][];
	Bosses: Record<string, Boss[]>;
	Places: Record<string, Place>;
	Maps: Record<string, { id: number | string; pins?: [number, number, number][] }[]>;
	Raids: Raid[];
	EventList: GameEvent[];
	EventByKey: Record<string, GameEvent>;
	TierSets: TierSet[];
	Reputations: Reputation[];
	RaidTier: RaidTier;
	ItemSets: ItemSet[];
	Collectibles: Collectible[];
	Legendaries: Legendary[];
	PvP: { battlegrounds: Battleground[]; honor: Honor };
	MapMarks: Record<string, unknown>;
	MapQuests: Record<string, (([x: number, y: number, name: string, ...quests: ([id: number, ...what: string[]] | Record<string, unknown>)[]][]) | Record<string, never>)[]>;
	Upcoming: { season: string; dungeons: number; raids: (number | 'revamp' | 'new')[] }[];
	ItemPlaces: Record<string, { mapID: number; x: number; y: number }>;
	NpcDisplays: Record<string, number>;
	BossEncounters: Record<string, string | string[]>;
	QuestShare: Record<string, boolean>;
	Reals: { item: number; vendor: Required<Vendor> & { display: number }; rewards: [title: string, cost: number, ...items: [id: number, classes?: string][]][]; none: Record<string, Record<string, boolean>>; worth: Record<string, number> };
};
// A quest in several chains (their branches, one per faction or class) shows the first (Core/QuestStatus.lua IndexChains)
for (const chain of addon.Chains) for (const id of chain) addon.Quests[id].chain ??= chain;
export const texts = read('locales.json') as Record<Lang, Record<string, string>>;
const gameNames = read('gamenames.json') as Record<Lang, Record<'faction' | 'map' | 'set' | 'tier' | 'race' | 'profession' | 'standing' | 'word', Record<string, string>>>;
const tips = Object.fromEntries(LANGS.map((l) => [l, read(`wowhead/${l}.json`)])) as Record<Lang, Record<string, Tip>>;

// a text of the addon in this language, English if it lacks it
export const L = (lang: Lang, key: string) => texts[lang][key] ?? texts.en[key] ?? key;
const ADDON_CODE: Record<Lang, string> = { en: 'enUS', es: 'esES', de: 'deDE', fr: 'frFR', it: 'itIT', pt: 'ptBR', ru: 'ruRU', ko: 'koKR', zh: 'zhCN', tw: 'zhTW' };

export const tip = (lang: Lang, key: string) => tips[lang][key] ?? null;
// translated in this language (not the English fallback)
export const has = (lang: Lang, key: string) => !!tips[lang][key]?.n;
export const name = (lang: Lang, key: string, fallback?: string) => tips[lang][key]?.n ?? tips.en[key]?.n ?? fallback ?? key;
export const questName = (lang: Lang, id: number | string) =>
	name(lang, `quest:${id}`, addon.Quests[id]?.name ?? L(lang, 'QUEST_FALLBACK').replace('%d', String(id)));
export const itemName = (lang: Lang, id: number | string) => name(lang, `item:${id}`, `#${id}`);
export const zoneName = (lang: Lang, key: string) => {
	const z = tips.en[key]?.z;
	return z ? name(lang, `zone:${z}`, '') : '';
};

// names of the game's own tables (scripts/atlas/gamenames.py)
export const factionName = (lang: Lang, r: { id: number; name?: string }) => gameNames[lang].faction[r.id] ?? r.name ?? '';
export const mapName = (lang: Lang, id: number) => gameNames[lang].map[id] ?? gameNames.en.map[id] ?? '';
export const setName = (lang: Lang, s: ItemSet) => gameNames[lang].set[s[0]] ?? s[1];
// a tier set by its English name, as the addon has them
export const tierName = (lang: Lang, n: string) => gameNames[lang].tier[n] ?? n;
export const raceName = (lang: Lang, r: string) => gameNames[lang].race[r];
export const professionName = (lang: Lang, p: string) => gameNames[lang].profession[p] ?? p;
export const standing = (lang: Lang, n: number | string) => gameNames[lang].standing[n] ?? '';
export const gameWord = (lang: Lang, k: string) => gameNames[lang].word[k];
const mapIds = new Map(Object.entries(gameNames.en.map).map(([id, n]) => [n, +id]));
export const repZone = (lang: Lang, r: Reputation) => {
	const id = r.mapID ?? mapIds.get(r.zone ?? '');
	return id ? mapName(lang, id) : (r.zone ?? '');
};

export const dungeonName = (lang: Lang, d: Dungeon) => {
	if (lang === 'en') return d.name;
	const own = d.names?.[ADDON_CODE[lang]];
	if (own) return own;
	const zone = name(lang, `zone:${(AREA as Record<string, number>)[d.key]}`, d.name);
	const wing = T[lang].wings[d.key];
	return wing ? `${zone} (${wing})` : zone;
};

export const raidName = (lang: Lang, r: Raid) =>
	lang === 'en' ? r.name : (r.names?.[ADDON_CODE[lang]] ?? name(lang, `zone:${(AREA as Record<string, number>)[r.key]}`, r.name));
export const eventName = (lang: Lang, e: GameEvent) => e.names[ADDON_CODE[lang]] ?? e.names.enUS ?? e.key;
export const eventQuests = (e: GameEvent) => e.quests.filter((id) => addon.Quests[id]);

// --- chains: one page per last step (the longest chain that ends there; the branches of each faction or class that end
// in the same quest share it), named after that step ---
export const chains = (() => {
	const byEnd = new Map<number, number[]>();
	for (const c of addon.Chains) if (c.length > (byEnd.get(c.at(-1)!)?.length ?? 1)) byEnd.set(c.at(-1)!, c);
	// a chain that ends in a step of a longer one is part of it
	const all = [...byEnd.values()];
	return all.filter((c) => !all.some((o) => o.length > c.length && o.includes(c.at(-1)!)));
})();
export const chainOf = (id: number) => {
	const c = addon.Quests[id]?.chain;
	return c && c.length > 1 ? c : undefined;
};
// the last step of the chain page that holds these steps: their own, or the longer chain they are part of
const chainEnd = (steps: number[]) => {
	const end = steps.at(-1)!;
	return (chains.find((c) => c.at(-1) === end) ?? chains.find((c) => c.includes(end)) ?? steps).at(-1)!;
};
// The steps' numbers (Core/QuestStatus.lua NumberSteps): the optional ones that only lead to the next have none, and
// the ones that count as each other share theirs. With a single step left there is nothing to number.
export function numberSteps(steps: number[]) {
	const number = new Map<number, number>();
	let total = 0;
	for (const id of steps) {
		const q = addon.Quests[id];
		if (q.breadcrumb) continue;
		number.set(id, q.alt?.map((other) => number.get(other)).find(Boolean) ?? ++total);
	}
	return { number: total > 1 ? number : new Map<number, number>(), total };
}

// --- where each quest and item appears ---
export const dungeonOfQuest = new Map<number, Dungeon[]>();
for (const d of addon.Dungeons) for (const id of d.quests) dungeonOfQuest.set(id, [...(dungeonOfQuest.get(id) ?? []), d]);
export const raidOfQuest = (id: number) => addon.Raids.find((r) => r.quests?.includes(id));

export const byLevel = [...addon.Dungeons].sort((a, b) => a.minLevel - b.minLevel || a.maxLevel - b.maxLevel);
// what turning in a dungeon's quests can give: no class's own and no repeatable ones
export const dungeonGain = (d: Dungeon): Gain[] =>
	d.quests.map((id) => addon.Quests[id]).filter((q) => q?.xp && !q.classes && !q.repeatable).sort((a, b) => (a.level ?? 0) - (b.level ?? 0)).map((q) => [q.level ?? 0, q.xp!, (q.faction ?? 'Both')[0]]);
// how many quests it has for both sides, for the Alliance and for the Horde
export const questCounts = (d: Dungeon) => ['Both', 'Alliance', 'Horde'].map((s) => d.quests.filter((id) => s === 'Both' || [s, 'Both', undefined].includes(addon.Quests[id]?.faction)).length);

// where an item drops: a boss of a dungeon or of a raid
export type Source = { dungeon?: Dungeon; raid?: Raid; boss: Boss; chance?: number; quest?: boolean };
export const itemDrops = new Map<number, Source[]>();
export const itemRewards = new Map<number, number[]>();
export const itemNeeded = new Map<number, number[]>();
export const itemProvided = new Map<number, number[]>();
export const lootId = (e: Loot) => (Array.isArray(e) ? e[0] : e[1]);
export const lootChance = (e: Loot) => (Array.isArray(e) ? e[1] : e[2]);
const push = <K, V>(m: Map<K, V[]>, k: K, v: V) => m.set(k, [...(m.get(k) ?? []), v]);
for (const d of addon.Dungeons) {
	for (const boss of addon.Bosses[d.key] ?? []) {
		for (const e of boss.loot ?? []) push(itemDrops, lootId(e), { dungeon: d, boss, chance: lootChance(e), quest: !Array.isArray(e) && !!e.quest });
	}
}
for (const raid of addon.Raids) {
	for (const boss of raid.bosses ?? []) {
		for (const e of boss.loot ?? []) push(itemDrops, lootId(e), { raid, boss, chance: lootChance(e) });
	}
}
for (const [id, q] of Object.entries(addon.Quests)) {
	for (const i of [...(q.rewards ?? []), ...(q.choice ?? []), ...(q.currency ? [PRIZE_TICKET] : [])]) push(itemRewards, i, +id);
	for (const [i] of q.need ?? []) push(itemNeeded, i, +id);
	for (const i of q.provided ?? []) push(itemProvided, i, +id);
}

// who drops an item, a boss before the trash (UI/Items.lua BossDrop)
export const itemSource = (id: number) => {
	const all = itemDrops.get(id) ?? [];
	return all.find((s) => s.boss.kind !== 'trash') ?? all[0];
};

// the other ways to an item: a reputation's quartermaster, a set it belongs to, the collection, the Undermine Reals
export const itemReps = new Map<number, { r: Reputation; standing: string }[]>();
for (const r of addon.Reputations) for (const [n, ids] of Object.entries(r.items ?? {})) for (const id of ids) push(itemReps, id, { r, standing: n });
export const itemSets = new Map<number, ItemSet[]>();
for (const s of addon.ItemSets) for (const id of s.slice(2) as number[]) push(itemSets, id, s);
export const itemReals = new Map(addon.Reals.rewards.flatMap(([, cost, ...items]) => items.map(([id]) => [id, cost] as const)));
export const questReps = new Map<number, { r: Reputation; gain: number }[]>();
for (const r of addon.Reputations) for (const [id, gain] of r.quests ?? []) push(questReps, id, { r, gain });

// --- what a quest is for: the one type that says most about it, for the world map ---
// the addon says which quests give a class its mount only for the epic paladin ones
const CLASS_MOUNTS = [3631, 4487, 4488, 4489, 4490, 7631, 94971];
const prizes = new Map<number, number[]>([...CLASS_MOUNTS, ...Object.keys(addon.Quests).map(Number).filter((id) => addon.Quests[id].rewardSpell)].map((id) => [id, []]));
for (const c of addon.Collectibles) for (const [from, id] of c.src) if (from === 'quest' || from === 'chain') push(prizes, id, c.id);
export type QuestType = 'dungeon' | 'class' | 'pet' | 'event' | 'rep';
/** Its type and what it is about: the dungeon, the class, the mount… The steps before a mount or a dungeon count as theirs. */
export function questType(lang: Lang, id: number): { type: QuestType; about: string } {
	const q = addon.Quests[id];
	const chain = q.chain ?? [id];
	const ahead = chain.slice(chain.indexOf(id)); // it and the steps after it
	const classes = q.classes?.map((c) => className(lang, c)) ?? [];
	const prize = ahead.find((s) => prizes.has(s));
	if (prize) return { type: 'pet', about: [...classes, ...prizes.get(prize)!.map((item) => itemName(lang, item))].join(', ') };
	if (q.event) return { type: 'event', about: eventName(lang, addon.EventByKey[q.event]) };
	const inside = (s: number) => dungeonOfQuest.get(s)?.map((d) => dungeonName(lang, d)) ?? (raidOfQuest(s) ? [raidName(lang, raidOfQuest(s)!)] : []);
	if (classes.length) return { type: 'class', about: [...classes, ...inside(id)].join(', ') };
	const to = (steps: number[]) => steps.map(inside).find((d) => d.length)?.join(', ');
	const rep = questReps.get(id);
	if (rep && !to(ahead)) return { type: 'rep', about: factionName(lang, rep[0].r) };
	return { type: 'dungeon', about: to(ahead) ?? to(chain) ?? '' };
}

// the quests of one class alone (a set's quests are for several), chain by chain from the lowest level; the optional
// ones at the front of a chain go first (UI/ClassQuests.lua)
export const classQuests = Object.fromEntries(
	CLASS_KEYS.map((cls) => {
		const key = (id: number) => {
			const chain = addon.Quests[id].chain ?? [id];
			const at = chain.indexOf(id);
			return [Math.min(...chain.map((s) => addon.Quests[s].minLevel ?? 99)), chain.at(-1)!, chain.slice(0, at + 1).every((s) => addon.Quests[s].breadcrumb) ? -99 : at - chain.length, id];
		};
		const ids = Object.keys(addon.Quests).map(Number).filter((id) => addon.Quests[id].classes?.length === 1 && addon.Quests[id].classes![0] === cls);
		return [cls, ids.map((id) => [id, key(id)] as const).sort(([, a], [, b]) => a.map((v, i) => v - b[i]).find(Boolean) ?? 0).map(([id]) => id)];
	}),
) as Record<string, number[]>;

// a boss's name; trash and recipe lists are not bosses (no page of their own)
export const bossName = (lang: Lang, b: Boss) => (b.kind === 'trash' ? L(lang, 'TRASH') : b.kind === 'recipes' ? L(lang, 'RECIPES') : b.npcID ? name(lang, `npc:${b.npcID}`, b.name) : b.name);
// the data gives a range as "20,21"
export const bossLevel = (b: Boss) => b.level && String(b.level).replace(',', '-');
// its opening day has come (at build time; the site is rebuilt every day)
export const isOpen = (r: Raid) => !!r.unlock && Date.parse(r.unlock) <= Date.now();
export const isBoss = (b: Boss) => !b.kind || b.kind === 'rare';
export const sourceName = (lang: Lang, s: Source) => (s.dungeon ? dungeonName(lang, s.dungeon) : raidName(lang, s.raid!));
// where a source is told: the boss's own page, or its row in the dungeon's list when it has none (trash, chests)
export const sourceHref = (lang: Lang, { dungeon: d, raid: r, boss: b }: Source) =>
	isBoss(b) ? href(lang, d ? { kind: 'boss', d, b } : { kind: 'boss', r, b }) : `${href(lang, d ? { kind: 'dungeon', d } : { kind: 'raid', r: r! })}#boss-${((d ? addon.Bosses[d.key] : r!.bosses) ?? []).indexOf(b) + 1}`;
// The bosses of a dungeon that give Undermine Reals and how many each (Core/RunLog.lua RealBosses): from level 52 on and
// the Sunken Temple, the ones the game counts as an encounter, but for the addon's exceptions
const encounters = new Set(Object.values(addon.BossEncounters).flat());
export const realBosses = (d: Dungeon) =>
	d.minLevel >= 52 || d.key === 'ST'
		? (addon.Bosses[d.key] ?? []).filter((b) => !b.kind && encounters.has(b.name) && !addon.Reals.none[d.key]?.[b.name] && !b.members).map((b) => ({ b, n: addon.Reals.worth[b.name] ?? 1 }))
		: [];
export const bossPages = () => [
	...addon.Dungeons.flatMap((d) => (addon.Bosses[d.key] ?? []).filter(isBoss).map((b) => ({ kind: 'boss', d, b }) as const)),
	...addon.Raids.flatMap((r) => (r.bosses ?? []).filter(isBoss).map((b) => ({ kind: 'boss', r, b }) as const)),
];

// --- pages: kind, id and URL in each language ---
export type Page =
	| { kind: 'start' }
	| { kind: 'dungeons' }
	| { kind: 'dungeon'; d: Dungeon }
	| { kind: 'quest'; id: number }
	| { kind: 'item'; id: number }
	| { kind: 'chain'; steps: number[] }
	| { kind: 'raid'; r: Raid }
	| { kind: 'boss'; d?: Dungeon; r?: Raid; b: Boss }
	| { kind: 'event'; e: GameEvent }
	| { kind: 'tiers' }
	| { kind: 'reputations' }
	| { kind: 'search' }
	| { kind: 'raids' }
	| { kind: 'events' }
	| { kind: 'tutorials' }
	| { kind: 'classes' }
	| { kind: 'class'; cls: string }
	| { kind: 'collection' }
	| { kind: 'pvp' }
	| { kind: 'quests' }
	| { kind: 'loot' }
	| { kind: 'runs' }
	| { kind: 'reputation'; r: Reputation };

const base = (lang: Lang, section?: Section) => '/' + [lang === 'en' ? '' : lang, section && LANG[lang].sections[section]].filter(Boolean).join('/');
const at = (lang: Lang, section: Section, s: string) => `${base(lang, section)}/${s}/`;

// the URL of a page in a language, or null when it has none there (an item without a translation lives
// only in English)
export function url(lang: Lang, p: Page): string | null {
	switch (p.kind) {
		case 'dungeon':
			return at(lang, 'dungeons', slug(dungeonName(lang, p.d)));
		case 'quest':
			return at(lang, 'quests', `${p.id}-${slug(questName(lang, p.id))}`);
		case 'item':
			if (lang !== 'en' && !has(lang, `item:${p.id}`)) return null;
			return at(lang, 'items', `${p.id}-${slug(itemName(lang, p.id))}`);
		case 'chain': {
			const end = chainEnd(p.steps);
			return at(lang, 'chains', `${end}-${slug(questName(lang, end))}`);
		}
		case 'raid':
			return at(lang, 'raids', slug(raidName(lang, p.r)));
		case 'boss': {
			// under its dungeon or raid: /es/mazmorras/las-minas-de-la-muerte/rhahkzor/
			const home = url(lang, p.d ? { kind: 'dungeon', d: p.d } : { kind: 'raid', r: p.r! })!;
			return `${home}${slug(bossName(lang, p.b))}/`;
		}
		case 'event':
			return at(lang, 'events', slug(eventName(lang, p.e)));
		case 'tiers':
		case 'reputations':
		case 'search':
		case 'raids':
		case 'events':
		case 'tutorials':
		case 'classes':
		case 'collection':
		case 'pvp':
		case 'start':
		case 'dungeons':
		case 'quests':
		case 'loot':
		case 'runs':
			return base(lang, p.kind) + '/';
		case 'class':
			return at(lang, 'classes', slug(className(lang, p.cls)));
		case 'reputation':
			return at(lang, 'reputations', slug(factionName(lang, p.r)));
	}
}
// link to a page: the language's own, or the English one
export const href = (lang: Lang, p: Page) => url(lang, p) ?? url('en', p)!;

// a tier's sets, class by class: each with its role, if the class has more than one, and its pieces in order
export const tierPieces = (set: TierSet | RaidTier) =>
	Object.entries(set)
		.filter(([k]) => CLASS_KEYS.includes(k))
		.flatMap(([cls, sets]) => (sets as unknown as ClassSet[]).map((s) => ({ cls, name: s.name, role: s.role, items: [1, 2, 3, 4, 5, 6, 7, 8].map((i) => s[i]).filter(Boolean) })));
const tierItems = [...addon.TierSets, addon.RaidTier].flatMap((s) => tierPieces(s).flatMap((c) => c.items));
// the pieces of a battleground's reputation by standing: each row is one piece at several levels
export const pvpRows = (side: Battleground['Alliance']) => (['5', '6', '7', '8'] as const).map((n) => [n, side[n] ?? []] as const).filter(([, rows]) => rows.length);
const honor = addon.PvP.honor;
const pvpItems = [
	...honor.marks,
	...addon.PvP.battlegrounds.flatMap((b) => [b.Alliance, b.Horde].flatMap((s) => [...pvpRows(s).flatMap(([, rows]) => rows.flatMap((r) => r.filter((_, i) => i % 2 === 0))), ...s.supplies.map(([id]) => id)])),
	...(['Alliance', 'Horde'] as const).flatMap((s) => [
		...[...Object.values(honor.ranks[s]).flat(), ...honor.weapons[s]].map(([id]) => id),
		...Object.values(honor.sets[s]).flatMap((sets) => sets.flatMap(([, ...pieces]) => pieces.flatMap(([, rare, epic]) => [rare, epic]))),
	]),
	...Object.values(honor.seals).map(([id]) => id),
];
export const allItems = [
	...new Set([
		...itemDrops.keys(), ...itemRewards.keys(), ...itemNeeded.keys(), ...itemProvided.keys(), ...tierItems, ...itemReps.keys(), ...itemSets.keys(), ...pvpItems,
		...itemReals.keys(), ...Object.values(addon.Bosses).flatMap((l) => l.flatMap((b) => b.summon?.items ?? [])), ...addon.RaidTier.tokens.flat(), ...addon.Collectibles.map((c) => c.id),
		...addon.Legendaries.flatMap((l) => [l.id, ...l.steps.flatMap((s) => s.item ?? [])]),
	]),
].filter((id) => tips.en[`item:${id}`]?.n);
const paged = new Set(allItems);
export const hasPage = (item: number) => paged.has(item);

export function pages(): { lang: Lang; path: string; page: Page }[] {
	const list: Page[] = [
		{ kind: 'start' },
		{ kind: 'dungeons' },
		...addon.Dungeons.map((d) => ({ kind: 'dungeon', d }) as const),
		...Object.keys(addon.Quests).map((id) => ({ kind: 'quest', id: +id }) as const),
		...allItems.map((id) => ({ kind: 'item', id }) as const),
		...chains.map((steps) => ({ kind: 'chain', steps }) as const),
		...addon.Raids.map((r) => ({ kind: 'raid', r }) as const),
		...bossPages(),
		...addon.EventList.filter((e) => eventQuests(e).length).map((e) => ({ kind: 'event', e }) as const),
		{ kind: 'tiers' },
		{ kind: 'reputations' },
		{ kind: 'search' },
		{ kind: 'raids' },
		{ kind: 'events' },
		{ kind: 'tutorials' },
		{ kind: 'classes' },
		...CLASS_KEYS.map((cls) => ({ kind: 'class', cls }) as const),
		{ kind: 'collection' },
		{ kind: 'pvp' },
		{ kind: 'quests' },
		{ kind: 'loot' },
		{ kind: 'runs' },
		...addon.Reputations.map((r) => ({ kind: 'reputation', r }) as const),
	];
	const out = [];
	for (const page of list) {
		for (const lang of LANGS) {
			const u = url(lang, page);
			if (u) out.push({ lang, path: u.slice(1, -1), page });
		}
	}
	return out;
}
