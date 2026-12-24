// Rotation Guide's priority engine, the same as the addon's Core/Engine.lua: the first rule whose spell you know, is
// ready and meets its conditions wins. Here the state of the fight is a plain object (Situation) instead of the game.
// Also Core/Guide.lua's Explain and Bars, and the questions of the trainer. npm run rotations:check compares it all
// with the addon's Lua.
import type { Rule } from './code';

export interface Situation {
	combat: boolean;
	enemies: number;
	elite: boolean;
	melee: boolean;
	group: boolean;
	lowMana: boolean;
	pet: boolean;
	stealth: boolean;
	imbued: boolean;
	racial: boolean; // your race has the racial of the list
	cp: number;
	form: number;
	auras: Record<string, number>; // "player:id" or "target:id" -> stacks
	busy: number[]; // spells that are not ready
}
export const CALM: Situation = {
	combat: true, enemies: 1, elite: false, melee: true, group: false, lowMana: false, pet: true, stealth: false,
	imbued: false, racial: false, cp: 0, form: 0, auras: {}, busy: [],
};
export type Known = (spell: number) => boolean;

// Racials: only of some races (Core/Guide.lua)
export const RACIAL = new Set([20572, 20554, 20594, 1259799, 1259823, 10797, 9035, 13908, 18137, 2652, 1277324]);
// Forms a cast puts you in: cat, bear, moonkin (Core/Guide.lua, FORM_SPELL)
export const FORM_SPELL: Record<number, number> = { 1: 768, 5: 5487, 31: 24858 };

export const auraKey = (r: Rule) => `${r.on ?? 'target'}:${r.aura ?? r.spell}`;
const keys = (r: Rule) => (Array.isArray(r.missing) ? r.missing.map((id) => `${r.on ?? 'target'}:${id}`) : [auraKey(r)]);

export type Fail =
	| 'ooc' | 'combat' | 'unknown' | 'racial' | 'busy' | 'elite' | 'noPet' | 'group' | 'solo' | 'noImbue' | 'form' | 'notForm'
	| 'stealth' | 'single' | 'aoe' | 'melee' | 'ranged' | 'cp' | 'lowMana' | 'ifUnknown' | 'missing' | 'has' | 'stacks';

// The first condition a rule does not meet, or null when it can be used now
export function fails(r: Rule, s: Situation, known: Known): Fail | null {
	if (RACIAL.has(r.spell) && !s.racial) return 'racial';
	if (!known(r.spell)) return 'unknown';
	if (r.ooc ? s.combat : !s.combat) return r.ooc ? 'ooc' : 'combat';
	if (s.busy.includes(r.spell)) return 'busy';
	if (r.elite && !s.elite) return 'elite';
	if (r.noPet && s.pet) return 'noPet';
	if (r.group !== undefined && s.group !== r.group) return r.group ? 'group' : 'solo';
	if (r.noImbue && s.imbued) return 'noImbue';
	if (r.form !== undefined && s.form !== r.form) return 'form';
	if (r.notForm !== undefined && s.form === r.notForm) return 'notForm';
	if (r.stealth && !s.stealth) return 'stealth';
	if (r.single && s.enemies >= 2) return 'single';
	if (r.aoe && s.enemies < (r.aoe as number)) return 'aoe';
	if (r.melee !== undefined && s.melee !== r.melee) return r.melee ? 'melee' : 'ranged';
	if (r.cp && s.cp < (r.cp as number)) return 'cp';
	if (r.lowMana && !s.lowMana) return 'lowMana';
	if (r.ifUnknown && known(r.ifUnknown as number)) return 'ifUnknown';
	if (r.missing && keys(r).some((k) => s.auras[k])) return 'missing';
	if (r.has && !s.auras[`player:${r.has}`]) return 'has';
	if (r.hasStacks && (s.auras[`player:${r.has}`] ?? 0) < (r.hasStacks as number)) return 'has';
	if (r.stacksBelow && (s.auras[auraKey(r)] ?? 0) >= (r.stacksBelow as number)) return 'stacks';
	return null;
}
export const next = (rules: Rule[], s: Situation, known: Known) => rules.findIndex((r) => !fails(r, s, known));

// Never usable, whatever happens in the fight: a talent you do not have, a racial, a spell another one replaces
export const usable = (r: Rule, s: Situation, known: Known) =>
	known(r.spell) && (s.racial || !RACIAL.has(r.spell)) && !(r.ifUnknown && known(r.ifUnknown as number)) && (!r.has || known(r.has as number));

// Why a spell goes there, one sentence a condition. `why` are the addon's own texts in the reader's language.
export function explain(r: Rule, why: Record<string, string>, name: (id: number) => string): string {
	const out: string[] = [];
	const add = (key: string, ...a: (string | number)[]) => out.push(a.reduce<string>((t, v) => t.replace(/%[sd]/, String(v)), why[key]));
	if (r.stealth) add('STEALTH');
	if (r.ooc) add('OOC');
	if (r.notForm) add('STANCE');
	if (r.missing) {
		add(r.on === 'player' ? 'BUFF' : 'DEBUFF');
		if (Array.isArray(r.missing) && r.missing.length > 1) add('ONE_OF');
	}
	if (r.stacksBelow) add('STACKS', r.stacksBelow as number);
	if (r.has) r.hasStacks ? add('PROC_STACKS', name(r.has as number), r.hasStacks as number) : add('PROC', name(r.has as number));
	if (r.cp) add('CP', r.cp as number);
	if (r.aoe) add('AOE', r.aoe as number);
	if (r.single) add('SINGLE');
	if (r.melee !== undefined) add(r.melee ? 'MELEE' : 'RANGED');
	if (r.elite) add('ELITE');
	if (r.lowMana) add('LOWMANA');
	if (r.group !== undefined) add(r.group ? 'GROUP' : 'SOLO');
	if (r.noPet) add('NOPET');
	if (r.noImbue) add('IMBUE');
	if (r.ifUnknown) add('UNTIL', name(r.ifUnknown as number));
	return out.length ? out.join(' ') : why.ALWAYS;
}

// 1 rotation, 2 cooldowns, 3 area, 4 preparation, 5 mana (6: when you are low on health)
const kind = (r: Rule) => (r.elite ? 2 : r.aoe ? 3 : r.ooc || (r.missing && r.on === 'player') ? 4 : r.lowMana ? 5 : 1);
// Bear and dire bear share the bar; undefined: any form
const formKey = (r: Rule) => (r.form === 8 ? 5 : (r.form as number | undefined));

// The forms of a rotation, the ones for fighting first; [undefined] when it has none
export function forms(rules: Rule[], heals: Rule[] = []): (number | undefined)[] {
	const all = [...rules, ...heals];
	const found = [...all.filter((r) => !r.ooc), ...all].map(formKey).filter((f) => f !== undefined);
	return found.length ? [...new Set(found)] : [undefined];
}

// What to put on the action bars in a form: bar 1 is the rotation in order of priority, the rest follows by twelves
const SLOTS = 12;
export function bars(rules: Rule[], heals: Rule[], known: Known, form?: number): number[][] {
	const best = new Map<number, number>();
	for (const [r, k] of [...rules.map((r) => [r, kind(r)] as const), ...heals.map((r) => [r, 6] as const)]) {
		const f = formKey(r);
		if ((f !== undefined && f !== form) || (r.ifUnknown && known(r.ifUnknown as number)) || !known(r.spell)) continue;
		best.set(r.spell, Math.min(best.get(r.spell) ?? 9, k));
	}
	const list = [...best].sort((a, b) => a[1] - b[1]).map(([id]) => id);
	if (!list.length) return [];
	const core = [...best.values()].filter((k) => k === 1).length;
	const first = Math.min(core || list.length, SLOTS);
	const out = [list.slice(0, first)];
	for (let i = first; i < list.length; i += SLOTS) out.push(list.slice(i, i + SLOTS));
	return out;
}

// After pressing the spell of a rule: what it leaves behind. No clock: a spell without an effect stays not ready.
export function cast(rules: Rule[], at: number, s: Situation): Situation {
	const r = rules[at];
	const auras = { ...s.auras };
	const after: Situation = { ...s, auras, stealth: false };
	if (r.has) delete auras[`player:${r.has}`];
	if (r.cp) after.cp = 0;
	if (r.lowMana) after.lowMana = false;
	if (r.noPet) after.pet = true;
	if (r.noImbue) after.imbued = true;
	const form = r.notForm ?? Object.keys(FORM_SPELL).find((f) => FORM_SPELL[+f] === r.spell);
	if (form !== undefined) after.form = Number(form);
	if (Array.isArray(r.missing)) auras[`${r.on ?? 'target'}:${r.missing.includes(r.spell) ? r.spell : r.missing[0]}`] = 1;
	else if (r.missing || r.aura || r.stacksBelow) auras[auraKey(r)] = Math.min((auras[auraKey(r)] ?? 0) + 1, (r.max as number) ?? 1);
	else if (form === undefined && !r.noPet && !r.noImbue) after.busy = [...s.busy, r.spell];
	return after;
}

// A question for the trainer: a random fight and the rule to press. Tries several and keeps one whose spell has not
// been asked lately, so the spells that need a rare moment come up too.
export function question(rules: Rule[], known: Known, form: number, recent: number[], random = Math.random): { s: Situation; at: number } | null {
	const list = rules.filter((r) => !r.ooc && usable(r, CALM, known) && (r.form === undefined || r.form === form));
	const last = list.at(-1);
	const chance = (p: number) => random() < p;
	const pick = <X,>(x: X[]) => x[Math.floor(random() * x.length)];
	const counts = [1, 1, ...new Set(list.flatMap((r) => (r.aoe ? [r.aoe as number] : [])))];
	const stance = list.find((r) => r.notForm !== undefined)?.notForm as number | undefined;
	let found: { s: Situation; at: number; asked: number } | null = null;
	for (let i = 0; i < 24; i++) {
		const auras: Record<string, number> = {};
		for (const r of list) {
			if (r.has && chance(0.3)) auras[`player:${r.has}`] = (r.hasStacks as number) ?? 1;
			if (r.missing && chance(0.55)) auras[pick(keys(r))] = 1;
			if (r.stacksBelow) auras[auraKey(r)] = Math.floor(random() * ((r.stacksBelow as number) + 1));
		}
		for (const k in auras) if (!auras[k]) delete auras[k];
		const stealth = list.some((r) => r.stealth) && chance(0.15);
		const s: Situation = {
			...CALM, auras, stealth, enemies: pick(counts), elite: chance(0.4), melee: stealth || chance(0.7), group: chance(0.5),
			lowMana: chance(0.12), pet: chance(0.85), cp: Math.floor(random() * 6), form: stance !== undefined && chance(0.9) ? stance : form,
			busy: [...new Set(list.filter((r) => r.spell !== last?.spell && !r.missing && !r.stacksBelow && chance(0.45)).map((r) => r.spell))],
		};
		const at = next(rules, s, known);
		if (at < 0) continue;
		const asked = recent.lastIndexOf(rules[at].spell) + 1;
		if (!found || asked < found.asked) found = { s, at, asked };
		if (!asked) break;
	}
	return found && { s: found.s, at: found.at };
}
