// Reads what the addons leave in WTF/…/SavedVariables, or put in their code (share.ts), and puts it together with what was
// already here. All in the browser.
// Nobody else's name is taken: not the group's, nor who won the loot, nor who wrote a build.
import gather from '../data/gather.json';
import { isTable, list, parseLua, type Lua, type LuaTable } from './lua';
import { decode, encode, type Rule } from './rotations/code';
import { merge, type Game, type Result } from './tictactoe/history';
import type { Addon, Character, Mine, Own, Pc, Run } from './mine';

// every addon of ours keeps the characters
export const FILES =
	/^(Azeroth(AI|MapsGPS|TicTacToe|TavernGames)|ChocolateXPBar|ClassFramesForever|DRTrackerForever|DungeonQuestAtlas|EmojiReact|ForeverUnitFrames|GatherRadar|HandyNotes_(DungeonRaidLocations|Trove)|HealthBarTextForever|LootARangClassic|MapFixForever|MarkWheel|MillHelper|MoveExtraActionButton|ProfessionReagents|ProspectHelper|RGBCursor|RotationGuide|SealTimersForever|TransmogOutfitsForever|VendorItemFilter|WoWTranslator)\b[^/]*\.lua$/i;
const CLASSES = /^(WARRIOR|PALADIN|HUNTER|ROGUE|PRIEST|SHAMAN|MAGE|WARLOCK|DRUID)$/;
const CLOSE = 15; // yards: nearer than this it is the same spot
const zones = gather.zones as unknown as Record<string, { count: Record<string, number>; yards: [number, number] }>;
const known = new Set(Object.values(zones).flatMap((z) => Object.keys(z.count)));

const num = (v: Lua | undefined) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
const text = (v: Lua | undefined, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const each = (v: Lua | undefined) => (isTable(v) ? Object.entries(v) : []);

/** `points` and those of `more` that are not next to one of them. */
function add(points: number[], more: number[], [w, h]: [number, number]) {
	const out = [...points];
	for (let i = 0; i < more.length; i += 2) {
		let same = false;
		for (let j = 0; j < out.length && !same; j += 2) same = Math.hypot(((out[j] - more[i]) / 1000) * w, ((out[j + 1] - more[i + 1]) / 1000) * h) < CLOSE;
		if (!same) out.push(more[i], more[i + 1]);
	}
	return out;
}

// GatherRadarDB.nodes[kind][map][xxxxyyyy00] = resource, as GatherMate2
function spots(db: LuaTable): Mine['gr'] {
	const nodes: Mine['gr']['nodes'] = {};
	for (const [, maps] of each(db.nodes))
		for (const [map, at] of each(maps)) {
			if (!Object.hasOwn(zones, map)) continue;
			for (const [coord, id] of each(at)) {
				// shortcut: resources the site has no name or picture for (Forever's own, learned by the addon) are left out,
				// until gather.json has them
				if (!known.has(String(id))) continue;
				const x = Math.floor(+coord / 1e6) / 10, y = Math.floor((+coord % 1e6) / 100) / 10;
				if (x >= 0 && x <= 1000 && y >= 0 && y <= 1000) ((nodes[map] ??= {})[String(id)] ??= []).push(Math.round(x), Math.round(y));
			}
		}
	return { nodes };
}

/** Only the spots the site's own map does not have. */
export async function unknown(gr: Mine['gr'], site = (map: string): Promise<Record<string, number[]>> => fetch(`/world/nodes/${map}.json`).then((r) => (r.ok ? r.json() : Promise.reject(new Error('site'))))): Promise<Mine['gr']> {
	const nodes: Mine['gr']['nodes'] = {};
	await Promise.all(
		Object.entries(gr.nodes).map(async ([map, own]) => {
			const here = Object.keys(zones[map].count).length ? await site(map) : {};
			for (const [id, points] of Object.entries(own)) {
				const there = here[id] ?? [];
				const left = add(there, points, zones[map].yards).slice(there.length);
				if (left.length) (nodes[map] ??= {})[id] = left;
			}
		}),
	);
	return { nodes };
}

// RotationGuideAccountDB.chars["Name - Realm"] = { class, level, custom = { [tree] = { profiles = { { name, rules } } } } }
// and .builds[class] = { { name, spec, order = { { tree, spell, rank } } } }
function rotations(db: LuaTable): Mine['rg'] {
	const chars: Record<string, Character> = {};
	for (const [name, c] of each(db.chars)) {
		if (!isTable(c) || !CLASSES.test(String(c.class))) continue;
		const cls = String(c.class);
		const own: Character['rotations'] = [];
		for (const [spec, s] of each(c.custom))
			for (const p of isTable(s) ? list(s.profiles) : []) {
				if (!isTable(p)) continue;
				const rules = list(p.rules).filter(isTable).map((r) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, isTable(v) ? list(v) : v])) as Rule);
				const d = decode(encode(cls, +spec, text(p.name, 64), rules)); // the share code already checks every field
				if ('rules' in d) own.push({ spec: d.spec, name: d.name, rules: d.rules });
			}
		chars[name.slice(0, 80)] = { cls, level: num(c.level), rotations: own };
	}
	const builds: Record<string, Own[]> = {};
	for (const [cls, all] of each(db.builds)) {
		if (!CLASSES.test(cls)) continue;
		for (const b of list(all)) {
			if (!isTable(b)) continue;
			const order = list(b.order).map((s) => list(s).map(num) as Own['order'][number]).filter((s) => s.length === 3);
			if (order.length && [1, 2, 3].includes(num(b.spec))) (builds[cls] ??= []).push({ name: text(b.name, 40) || cls, spec: num(b.spec), order });
		}
	}
	return { chars, builds };
}

// ATT_Data.history = { { date = "YYYY-MM-DD HH:MM", rival, result, gold } }; from 2.00 on ATG_Data, with other games too
function games(db: LuaTable, old: boolean): Game[] {
	const coin = old && !db.copper ? 10_000 : 1; // before 1.0x it was gold, not copper
	return list(db.history).filter(isTable).flatMap((g): Game[] => {
		const date = text(g.date, 16), rival = text(g.rival, 48).replace(/[,;:]/g, '') || '?', result = String(g.result); // the rival as the export code writes it, so a game that came both ways is one
		if ((g.game ?? 'ttt') !== 'ttt' || !/^\d{4}-\d\d-\d\d \d\d:\d\d$/.test(date) || !/^[WLD]$/.test(result)) return [];
		return [{ date, rival, result: result as Result, gold: Math.floor(num(g.gold)) * coin, source: 'game' }];
	});
}

// DungeonQuestAtlasCharDB: kills[dungeon][boss] = true, and runLog = { { key, first, bosses = { [boss] = when }, … } }
function runs(db: LuaTable): Mine['dq'][string] {
	const kills: Record<string, Set<string>> = {};
	const beat = (key: string, bosses: Lua | undefined) => {
		for (const [boss, yes] of each(bosses)) if (yes) (kills[key] ??= new Set()).add(boss.slice(0, 80));
	};
	for (const [key, bosses] of each(db.kills)) beat(key, bosses);
	const log = list(db.runLog).filter(isTable).flatMap((r): Run[] => {
		const key = text(r.key, 40), at = num(r.first) || num(r.started);
		if (!key || !at) return [];
		beat(key, r.bosses);
		const end = num(r.finished) || num(r.last) || at;
		return [{ key, at, secs: Math.max(0, end - at), done: !!r.finished, bosses: each(r.bosses).length, deaths: num(r.deaths), xp: num(r.xp), money: num(r.money) }];
	});
	return { kills: Object.fromEntries(Object.entries(kills).map(([k, v]) => [k, [...v]])), runs: log };
}

const GAMES: [upTo: number, Pc['game']][] = [[16000, 'era'], [17000, 'forever'], [20000, 'era'], [30000, 'tbc'], [50000, 'other'], [60000, 'mists']]; // by build: 16001 is 1.60.1
const gameOf = (build: number) => GAMES.find(([n]) => build < n)?.[1] ?? 'other';
export const pcName = (c: Pick<Pc, 'name' | 'surname'>) => (c.surname ? `${c.name} ${c.surname}` : c.name);
/** Whose data it is: in Forever there are no realms, and nobody else has the whole name. */
export const pcKey = (c: Pc) => [pcName(c).toLowerCase(), c.game, ...(c.game === 'forever' ? [] : [(c.realm ?? '').toLowerCase()])].join('|');

// <any of our tables>.pirsonCharacters["Name Surname - Realm"] = { … } (Core/Share.lua says which fields)
function people(all: Lua | undefined): Mine['ch'] {
	const out: Mine['ch'] = {};
	for (const [, c] of each(all)) {
		if (!isTable(c)) continue;
		const pc: Pc = { name: text(c.name, 40), level: num(c.level), seen: num(c.seen), game: gameOf(num(c.build)) };
		if (!pc.name || !pc.seen || pc.level < 1 || pc.level > 100) continue;
		for (const k of ['surname', 'realm', 'class', 'race', 'faction', 'zone'] as const) if (text(c[k], 60)) pc[k] = text(c[k], 60);
		for (const k of ['xp', 'xpMax', 'rested', 'money', 'ilvl', 'quests', 'played', 'playedLevel'] as const) if (typeof c[k] === 'number' && num(c[k]) >= 0) pc[k] = num(c[k]);
		if (c.female === true) pc.female = true;
		const skills = each(c.skills).flatMap(([id, s]) => (/^\d{1,5}$/.test(id) && isTable(s) ? [[id, [num(s[1]), num(s[2])]] as const] : []));
		if (skills.length) pc.skills = Object.fromEntries(skills) as Pc['skills'];
		const levels = each(c.levels).filter(([lv, at]) => +lv >= 1 && +lv <= 100 && num(at) > 0);
		if (levels.length) pc.levels = Object.fromEntries(levels) as Pc['levels'];
		out[pcKey(pc)] = pc;
	}
	return out;
}

/** What a file has for the site, by addon. `path` gives the character's name: …/<realm>/<character>/SavedVariables/<file>. */
export const readFile = (path: string, src: string) => readTables(path, parseLua(src));

/** The same of a code: `addons` are the tables, and the characters come apart. */
export function readTables(path: string, g: LuaTable, characters?: Lua): Partial<Mine> {
	const out: Partial<Mine> = {};
	const ch = [characters, ...Object.values(g).map((v) => (isTable(v) ? v.pirsonCharacters : undefined))].map(people).reduce(JOIN.ch);
	if (Object.keys(ch).length) out.ch = ch;
	if (isTable(g.GatherRadarDB)) out.gr = spots(g.GatherRadarDB);
	if (isTable(g.RotationGuideAccountDB)) out.rg = rotations(g.RotationGuideAccountDB);
	if (isTable(g.ATT_Data)) out.tt = games(g.ATT_Data, true);
	if (isTable(g.ATG_Data)) out.tt = games(g.ATG_Data, false);
	if (isTable(g.DungeonQuestAtlasCharDB)) {
		const at = /(?:([^/]+)\/)?([^/]+)\/SavedVariables\/[^/]+$/.exec(path);
		out.dq = { [at ? [at[2], at[1]].filter(Boolean).join(' - ') : '']: runs(g.DungeonQuestAtlasCharDB) };
	}
	return out;
}

const JOIN: { [A in Addon]: (old: Mine[A], more: Mine[A]) => Mine[A] } = {
	// the one seen last, with what only the other says: Battle.net does not know the hours, nor the addon what it had not seen
	ch: (old, more) => {
		const out = { ...old };
		for (const [key, c] of Object.entries(more)) {
			const o = old[key];
			if (!o) {
				out[key] = c;
				continue;
			}
			const [now, { xp, xpMax, rested, playedLevel, ...before }] = c.seen >= o.seen ? [c, o] : [o, c];
			const levels = { ...c.levels, ...o.levels };
			// what is of a level is no use on another
			out[key] = { ...before, ...(before.level === now.level && { xp, xpMax, rested, playedLevel }), ...now, ...(Object.keys(levels).length && { levels }) };
		}
		return out;
	},
	gr: (old, more) => {
		const nodes = structuredClone(old.nodes);
		for (const [map, own] of Object.entries(more.nodes)) for (const [id, points] of Object.entries(own)) (nodes[map] ??= {})[id] = add(nodes[map][id] ?? [], points, zones[map].yards);
		return { nodes };
	},
	rg: (old, more) => {
		const builds = { ...old.builds };
		for (const [cls, all] of Object.entries(more.builds ?? {})) builds[cls] = [...(builds[cls] ?? []).filter((b) => !all.some((n) => n.name === b.name && n.spec === b.spec)), ...all];
		return { chars: { ...old.chars, ...more.chars }, builds };
	},
	tt: (old, more) => merge(old, more).history,
	dq: (old, more) => {
		const out = { ...old };
		for (const [who, c] of Object.entries(more)) {
			const o = old[who] ?? { kills: {}, runs: [] };
			const kills = { ...o.kills };
			for (const [key, all] of Object.entries(c.kills)) kills[key] = [...new Set([...(kills[key] ?? []), ...all])];
			out[who] = { kills, runs: [...c.runs, ...o.runs.filter((r) => !c.runs.some((n) => n.at === r.at))].sort((a, b) => b.at - a.at) };
		}
		return out;
	},
};
/** Both together; where they say different things of the same build, character or run, `more` wins. */
export const join = <A extends Addon>(a: A, old: Mine[A] | null | undefined, more: Mine[A]): Mine[A] => (old ? JOIN[a](old, more) : more);

/** How much there is, in the order the page says it. */
export const COUNT: { [A in Addon]: (d: Mine[A]) => number[] } = {
	ch: (d) => [Object.keys(d).length, Math.round(Object.values(d).reduce((n, c) => n + (c.played ?? 0), 0) / 3600)],
	gr: (d) => [Object.values(d.nodes).flatMap((z) => Object.values(z)).reduce((n, p) => n + p.length / 2, 0), Object.keys(d.nodes).length],
	rg: (d) => [Object.keys(d.chars ?? {}).length, Object.values(d.chars ?? {}).reduce((n, c) => n + c.rotations.length, 0), Object.values(d.builds ?? {}).flat().length],
	tt: (d) => [d.length, d.filter((g) => g.result === 'W').length],
	dq: (d) => [new Set(Object.values(d).flatMap((c) => Object.entries(c.kills).flatMap(([k, all]) => all.map((b) => `${k}/${b}`)))).size, Object.values(d).reduce((n, c) => n + c.runs.length, 0)],
};
