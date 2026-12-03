// Default rotations and heals of Rotation Guide, by class and spec, to src/data/rotations/addon.json, and
// each spell's name (en, es) and icon from Wowhead Forever to src/data/rotations/spells.json (cached:
// only new spell IDs are fetched).
// Usage: npm run rotations:extract
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import assert from 'node:assert/strict';
import { loadAddon } from './lua.mjs';

const { lua, version } = await loadAddon();
let ns;
try {
	// spec tables -> plain JSON in Lua (missing can be true or a list of ids)
	await lua.doString(`
		local function rules(list)
			local out = {}
			for i, r in ipairs(list) do
				local o = {}
				for k, v in pairs(r) do o[k] = v end
				out[i] = o
			end
			return out
		end
		__out = { rotations = {}, heals = {}, types = __ns.Custom.TYPES }
		for class, specs in pairs(__ns.Rotations) do
			__out.rotations[class] = {}
			for i, s in ipairs(specs) do __out.rotations[class][i] = { name = s.name, rules = rules(s.rules) } end
			__out.heals[class] = rules(__ns.Heals[class] or {})
		end
	`);
	ns = JSON.parse(JSON.stringify(lua.global.get('__out')));
} finally {
	lua.global.close();
}
assert.equal(Object.keys(ns.rotations).length, 9, 'expected 9 classes');

const DATA = new URL('../../src/data/rotations/', import.meta.url);
mkdirSync(DATA, { recursive: true });
writeFileSync(new URL('addon.json', DATA), JSON.stringify({ version, ...ns }) + '\n');

// --- spell names and icons ---
const ids = new Set();
const walk = (v, k) => {
	if (Array.isArray(v)) return v.forEach((x) => walk(x, k));
	if (v && typeof v === 'object') return Object.entries(v).forEach(([kk, x]) => walk(x, kk));
	if (typeof v === 'number' && ['spell', 'aura', 'has', 'ifUnknown', 'missing'].includes(k)) ids.add(v);
};
walk(ns.rotations);
walk(ns.heals);

const file = new URL('spells.json', DATA);
const cache = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {};
const tip = async (id, locale) => {
	for (let i = 0; i < 4; i++) {
		const res = await fetch(`https://nether.wowhead.com/forever/tooltip/spell/${id}?locale=${locale}`).catch(() => null);
		if (res?.status === 404) return null;
		if (res?.ok) {
			const j = await res.json();
			return j.error ? null : j;
		}
		await new Promise((r) => setTimeout(r, 2000 * (i + 1)));
	}
};
const untranslated = (n) => !n || /^\[.*\]$/.test(n);
const todo = [...ids].filter((id) => !cache[id]?.en);
for (let i = 0; i < todo.length; i += 8) {
	await Promise.all(
		todo.slice(i, i + 8).map(async (id) => {
			const [en, es] = await Promise.all([tip(id, 0), tip(id, 6)]);
			if (!en) return console.warn(`spell ${id}: not on Wowhead Forever`);
			cache[id] = { en: en.name, ...(!untranslated(es?.name) && { es: es.name }), i: en.icon };
		}),
	);
}
const kept = Object.fromEntries(Object.entries(cache).filter(([id]) => ids.has(+id)).sort((a, b) => a[0] - b[0]));
writeFileSync(file, JSON.stringify(kept) + '\n');
console.log(`RG ${version}: ${Object.keys(ns.rotations).length} classes, ${ids.size} spells (${todo.length} fetched, ${ids.size - Object.keys(kept).length} without data)`);
