// Rotation Guide's share code, the same as the addon's Core/Custom.lua (Encode/Decode), so a code made here
// imports in game unchanged and a code from the game opens here:
//   RG1:PRIEST:3:My rotation:589,dur=18,missing=y;8092;15407
// version : class : spec (1-3) : profile name : rules split by ";", each "spellID,key=value,..." (keys sorted).
// scripts/rotations/check.ts compares both against the addon's Lua.

export type Value = number | boolean | string | number[];
export type Rule = { spell: number; [key: string]: Value };
export type DecodeError = 'empty' | 'long' | 'format' | 'many' | 'rule';
export type Decoded = { class: string; spec: number; name: string; rules: Rule[] } | { error: DecodeError; rule?: number };

// n number, b yes/no, s text (on), l yes or a list of ids (missing)
export const TYPES: Record<string, 'n' | 'b' | 's' | 'l'> = {
	aura: 'n', dur: 'n', max: 'n', has: 'n', hasStacks: 'n', stacksBelow: 'n',
	cp: 'n', aoe: 'n', form: 'n', notForm: 'n', ifUnknown: 'n',
	on: 's', missing: 'l',
	single: 'b', melee: 'b', stealth: 'b', lowMana: 'b', ooc: 'b',
	elite: 'b', noPet: 'b', group: 'b', noImbue: 'b',
};

// Lua's limits count bytes, not characters
const MAX_TEXT = 8000, MAX_RULES = 80, MAX_NAME = 64;
const bytes = (s: string) => new TextEncoder().encode(s).length;
// Lua's %s: no Unicode spaces
const trim = (s: string) => s.replace(/^[ \t\n\v\f\r]+|[ \t\n\v\f\r]+$/g, '');

export const cleanName = (name: string) => trim(name.replace(/[|:;\r\n]/g, ''));

const encodeValue = (v: Value) => (v === true ? 'y' : v === false ? 'n' : Array.isArray(v) ? v.join('/') : String(v));

export function encode(cls: string, spec: number, name: string, rules: Rule[]): string {
	const parts = rules.map((rule) => {
		const keys = Object.keys(rule).filter((k) => Object.hasOwn(TYPES, k)).sort();
		return [String(rule.spell), ...keys.map((k) => `${k}=${encodeValue(rule[k])}`)].join(',');
	});
	return `RG1:${cls}:${spec}:${cleanName(name)}:${parts.join(';')}`;
}

// ids and durations: sensible numbers >= 0 (no nan, inf or negatives)
const num = (text: string) => {
	if (!/^\d+\.?\d*$/.test(text)) return undefined;
	const v = Number(text);
	return v < 1e8 ? v : undefined;
};

function decodeValue(kind: string, text: string): Value | undefined {
	if (kind === 'n') return num(text);
	if (kind === 'b') return text === 'y' ? true : text === 'n' ? false : undefined;
	if (kind === 's') return text === 'player' || text === 'target' ? text : undefined;
	if (text === 'y') return true;
	const list: number[] = [];
	for (const id of text.split('/').filter(Boolean)) {
		const v = num(id);
		if (v === undefined) return undefined;
		list.push(v);
	}
	return list.length ? list : undefined;
}

export function decode(input: string): Decoded {
	const text = trim(input ?? '');
	if (text === '') return { error: 'empty' };
	if (bytes(text) > MAX_TEXT) return { error: 'long' };
	const m = text.match(/^RG1:([A-Z]+):([123]):([^:]*):([\s\S]+)$/);
	if (!m || bytes(m[3]) > MAX_NAME) return { error: 'format' };
	// spaces only count in the name (line breaks slip in when pasting)
	const body = m[4].replace(/[ \t\n\v\f\r]+/g, '');
	const rules: Rule[] = [];
	for (const chunk of body.split(';').filter(Boolean)) {
		if (rules.length >= MAX_RULES) return { error: 'many' };
		const index = rules.length + 1;
		const fields = chunk.split(',').filter(Boolean);
		const spell = num(fields[0] ?? ''); // the addon keeps a rule with no spell for ",,"; this refuses it
		if (spell === undefined) return { error: 'rule', rule: index };
		const rule: Rule = { spell };
		for (const field of fields.slice(1)) {
			const f = field.match(/^([A-Za-z]+)=([\s\S]+)$/);
			const kind = f && Object.hasOwn(TYPES, f[1]) ? TYPES[f[1]] : undefined;
			const v = kind && decodeValue(kind, f![2]);
			if (v === undefined) return { error: 'rule', rule: index };
			rule[f![1]] = v;
		}
		rules.push(rule);
	}
	if (!rules.length) return { error: 'format' };
	return { class: m[1], spec: Number(m[2]), name: cleanName(m[3].replace(/[ \t\n\v\f\r]+/g, ' ')), rules };
}
