// What Rotation Guide knows, by class and talent tree, to src/data/rotations/addon.json: the default rotations
// and heals, how to play each tree (en, es), the reasons, the talent builds and the talents of each tree in Wowhead's order.
// Names and icons come after, from the client: npm run world:talents.
// Usage: npm run rotations:extract
import { readFileSync, writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { loadAddon, DIR } from './lua.mjs';

const { lua, version } = await loadAddon();
let out;
try {
	await lua.doString(`
		local function copy(v)
			if type(v) ~= 'table' then return v end
			local o = {}
			for k, x in pairs(v) do o[k] = copy(x) end
			return o
		end
		__out = { rotations = {}, heals = {}, guide = copy(__ns.GuideText), builds = {}, trees = copy(__ns.TalentTrees) }
		for class, specs in pairs(__ns.Rotations) do
			__out.rotations[class] = {}
			for i, s in ipairs(specs) do __out.rotations[class][i] = { name = s.name, solo = s.solo, rules = copy(s.rules) } end
			__out.heals[class] = copy(__ns.Heals[class] or {})
			__out.builds[class] = {}
			for i, list in ipairs(__ns.Talents[class]) do __out.builds[class][i] = copy(list) end
		end
	`);
	out = JSON.parse(JSON.stringify(lua.global.get('__out')));
} finally {
	lua.global.close();
}
assert.equal(Object.keys(out.rotations).length, 9, 'expected 9 classes');
for (const c of Object.keys(out.rotations)) assert.ok(out.builds[c].length === 3 && out.trees[c].length === 3 && out.guide[c].length === 3, c);

// from the addon's locales [en, es]: the builds' names and why a spell goes where it goes (Core/Guide.lua, Explain)
const words = (prefix) => {
	const found = {};
	for (const [l, file] of [[0, 'enUS'], [1, 'esES']])
		for (const [, key, text] of readFileSync(`${DIR}/Locales/${file}.lua`, 'utf8').matchAll(new RegExp(`^L\\.${prefix}_(\\w+) = "((?:[^"\\\\]|\\\\.)*)"`, 'gm'))) (found[key] ??= [])[l] = text;
	return found;
};
const labels = words('BUILD');
out.why = words('WHY');
assert.ok(Object.values(out.why).every((w) => w[0] && w[1]) && out.why.ALWAYS, 'a reason without a translation');
for (const c of Object.values(out.builds))
	for (const list of c)
		for (const b of list) {
			assert.ok(labels[b.name]?.[0] && labels[b.name][1], `no label for ${b.name}`);
			b.name = labels[b.name];
		}

writeFileSync(new URL('../../src/data/rotations/addon.json', import.meta.url), JSON.stringify({ version, ...out }) + '\n');
console.log(`Rotation Guide ${version}: ${Object.values(out.rotations).flat().length} rotations, ${Object.values(out.builds).flat(2).length} builds`);
