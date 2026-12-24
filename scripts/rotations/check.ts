// The web's rotations and talents (src/lib/rotations/) against the addon's own Lua:
//   code.ts     Core/Custom.lua: every default rotation encodes to the same text and decodes back, and a set of good
//               and broken codes decode the same way in both
//   engine.ts   Core/Engine.lua and Core/Guide.lua: the next spell in thousands of random fights, the reasons, the bars
//   talents.ts  Core/Builds.lua: every build's link, the text for the chat, and broken links
// Usage: npm run rotations:check
import assert from 'node:assert/strict';
import { encode, decode, type Rule } from '../../src/lib/rotations/code.ts';
import * as engine from '../../src/lib/rotations/engine.ts';
import * as talents from '../../src/lib/rotations/talents.ts';
import { loadAddon } from './lua.mjs';
import data from '../../src/data/rotations/addon.json' with { type: 'json' };

const { lua } = await loadAddon(['Core/Guide.lua', 'Core/Builds.lua']);
await lua.doString(`
	__codes = {}
	for class, specs in pairs(__ns.Rotations) do
		for i, s in ipairs(specs) do __codes[class .. i] = __ns.Custom.Encode(class, i, s.name, s.rules) end
	end
	function __decode(text)
		local class, spec, rules, name = __ns.Custom.Decode(text)
		if not class then return { error = spec, rule = rules } end
		local out = {}
		for i, r in ipairs(rules) do out[i] = r end
		return { class = class, spec = spec, name = name, rules = out }
	end
`);
const luaCodes = lua.global.get('__codes');
const luaDecode = (text: string) => JSON.parse(JSON.stringify(lua.global.get('__decode')(text)));

const codes: string[] = [];
for (const [cls, specs] of Object.entries(data.rotations)) {
	specs.forEach((s, i) => {
		const rules = s.rules as Rule[];
		const web = encode(cls, i + 1, s.name, rules);
		assert.equal(web, luaCodes[cls + (i + 1)], `${cls} ${s.name}`);
		const back = decode(web);
		assert.ok(!('error' in back), `${cls} ${s.name}: ${JSON.stringify(back)}`);
		assert.deepEqual(back.rules, rules, `${cls} ${s.name} round trip`);
		codes.push(web);
	});
}

const cases = [
	...codes,
	'', '   ', 'x'.repeat(8001), 'RG1:MAGE:4:x:1', 'RG1:mage:1:x:1', 'RG2:MAGE:1:x:1', 'RG1:MAGE:1:x:',
	'RG1:MAGE:1:' + 'é'.repeat(33) + ':1', 'RG1:MAGE:1:' + 'é'.repeat(32) + ':1',
	'RG1:MAGE:1:  My | rot\tname  :133', ' \nRG1:MAGE:2:a:133, dur = 5 ;\n116;;\n',
	'RG1:MAGE:1:x:' + Array(80).fill('1').join(';'), 'RG1:MAGE:1:x:' + Array(81).fill('1').join(';'),
	'RG1:MAGE:1:x:abc', 'RG1:MAGE:1:x:1;2,dur=-1', 'RG1:MAGE:1:x:1,dur=1.5', 'RG1:MAGE:1:x:1,dur=5.',
	'RG1:MAGE:1:x:1,dur=.5', 'RG1:MAGE:1:x:1,dur=100000000', 'RG1:MAGE:1:x:1,on=focus', 'RG1:MAGE:1:x:1,on=player',
	'RG1:MAGE:1:x:1,missing=980/603', 'RG1:MAGE:1:x:1,missing=980//603', 'RG1:MAGE:1:x:1,missing=n',
	'RG1:MAGE:1:x:1,elite=y,group=n', 'RG1:MAGE:1:x:1,elite=yes', 'RG1:MAGE:1:x:1,spell=3', 'RG1:MAGE:1:x:1,foo=1',
	'RG1:MAGE:1:x:1,constructor=1', 'RG1:MAGE:1:x:1,dur', 'RG1:MAGE:1:x:1:2', 'RG1:MAGE:1:a:b:1',
];
for (const c of cases) assert.deepEqual(decode(c), luaDecode(c), JSON.stringify(c).slice(0, 80));
// the addon keeps a rule without a spell here; the web refuses it
assert.deepEqual(decode('RG1:MAGE:1:x:1;,,'), { error: 'rule', rule: 2 });

// --- the engine, in random fights. Fixed seed: a failure comes back
let seed = 7;
const random = () => ((seed = (seed * 48271) % 2147483647) - 1) / 2147483646;
await lua.doString(`
	__ns.L = setmetatable({}, { __index = function(_, k) return __why[k] or k end })
	__ns.State = { NameOf = function(id) return '#' .. id end }
	local function has(list, id) for _, x in ipairs(list) do if x == id then return true end end return false end
	function __next(class, spec, s)
		local S = {
			Known = function(id) return not has(s.unknown, id) and id or nil end,
			Ready = function(id) return not has(s.busy, id) end,
			AuraActive = function(id, unit) return s.auras[unit .. ':' .. id] ~= nil end,
			Stacks = function(id, unit) return s.auras[unit .. ':' .. id] or 0 end,
			Form = function() return s.form end, Stealthed = function() return s.stealth end,
			Targets = function() return s.enemies end, InMelee = function() return s.melee end,
			ComboPoints = function() return s.cp end, LowMana = function() return s.lowMana end,
			InCombat = function() return s.combat end, HasEnemy = function() return s.combat end,
			Elite = function() return s.elite end, HasPet = function() return s.pet end,
			InGroup = function() return s.group end, WeaponImbued = function() return s.imbued end,
			TotemSlot = function() end,
		}
		local rules = __ns.Rotations[class][spec].rules
		local id, rule = __ns.Engine.Next(rules, S)
		for i, r in ipairs(rules) do if r == rule then return i end end
		return 0
	end
	function __explain(class, spec, i) return __ns.Guide.Explain(__ns.Rotations[class][spec].rules[i]) end
	function __bars(class, spec, unknown)
		__ns.State.Known = function(id) return not has(unknown, id) and id or nil end
		return __ns.Guide.Bars(__ns.Rotations[class][spec].rules, __ns.Heals[class])
	end
	function __build(class, order) return __ns.Builds.ToWowhead(class, order) end
	-- 1.13 stops with an error, instead of refusing it, when the order names a talent past the end of its tree
	function __read(class, body)
		local ok, order = pcall(__ns.Builds.FromWowhead, class, body)
		return ok and order or false
	end
	function __share(class, spec, name, order)
		return __ns.Builds.ShareText(class, { spec = spec, name = name, author = 'wow.pirson.dev', order = order })
	end
	function __parse(text) return __ns.Builds.Parse(text) or false end
`);
lua.global.set('__why', Object.fromEntries(Object.entries(data.why).map(([k, w]) => [`WHY_${k}`, w[1]])));
const call = (f: string, ...a: unknown[]) => JSON.parse(JSON.stringify(lua.global.get(f)(...a)));
const why = Object.fromEntries(Object.entries(data.why).map(([k, w]) => [k, w[1]]));
let fights = 0;
const answers = new Set<string>();
for (const [cls, specs] of Object.entries(data.rotations))
	specs.forEach((spec, n) => {
		const rules = spec.rules as Rule[];
		const heals = (data.heals as unknown as Record<string, Rule[]>)[cls];
		rules.forEach((r, i) => assert.equal(engine.explain(r, why, (id) => `#${id}`), call('__explain', cls, n + 1, i + 1)));
		const spells = [...new Set(rules.flatMap((r) => [r.spell, ...(r.ifUnknown ? [r.ifUnknown as number] : [])]))];
		const auras = [...new Set(rules.flatMap((r) => [engine.auraKey(r), ...(Array.isArray(r.missing) ? r.missing.map((id) => `${r.on ?? 'target'}:${id}`) : []), ...(r.has ? [`player:${r.has}`] : [])]))];
		const formsHere = [0, ...new Set(rules.flatMap((r) => [r.form, r.notForm].filter((f) => f !== undefined) as number[]))];
		for (let k = 0; k < 150; k++) {
			const some = <X,>(list: X[], p: number) => list.filter(() => random() < p);
			const yes = (p = 0.5) => random() < p;
			const unknown = some(spells, 0.2);
			const s: engine.Situation = {
				combat: yes(0.8), enemies: 1 + Math.floor(random() * 5), elite: yes(), melee: yes(), group: yes(), lowMana: yes(0.2), pet: yes(), stealth: yes(0.2),
				imbued: yes(), racial: true, cp: Math.floor(random() * 6), form: formsHere[Math.floor(random() * formsHere.length)],
				auras: Object.fromEntries(some(auras, 0.4).map((a) => [a, 1 + Math.floor(random() * 5)])), busy: some(spells, 0.5),
			};
			const known = (id: number) => !unknown.includes(id);
			const at = engine.next(rules, s, known);
			assert.equal(at + 1, call('__next', cls, n + 1, { ...s, unknown }), `${cls} ${spec.name} ${JSON.stringify({ ...s, unknown })}`);
			answers.add(`${cls}${n}:${at}`);
			fights++;
			if (k < 5) {
				const lists = call('__bars', cls, n + 1, unknown) as { form: number | false; bars: number[][] }[];
				const mine = engine.forms(rules, heals).map((form) => ({ form: form ?? false, bars: engine.bars(rules, heals, known, form) })).filter((g) => g.bars.length);
				assert.deepEqual(mine, lists, `${cls} ${spec.name} bars`);
			}
		}
	});

// --- the builds
const trees = Object.fromEntries(await Promise.all(Object.keys(data.builds).map(async (cls) => {
	const json = (await import(`../../src/data/talents/${cls}.json`, { with: { type: 'json' } })).default as (string | number)[][][];
	return [cls, json.map((t) => t.map(([id, max, row, col, icon, , , , , need]) => ({ id, max, row, col, icon, name: '', text: '', need })))];
}))) as unknown as Record<string, talents.Talent[][]>;
let builds = 0;
for (const [cls, specs] of Object.entries(data.builds))
	specs.forEach((list, n) =>
		list.forEach((b) => {
			const steps = b.order as talents.Step[];
			const points = talents.fromSteps(trees[cls], steps);
			assert.deepEqual(talents.settle(trees[cls], points), points, `${cls} ${b.name[0]}: the game would not allow this order`);
			const body = talents.toWowhead(trees[cls], points);
			assert.equal(body, call('__build', cls, steps), `${cls} ${b.name[0]}`);
			assert.deepEqual(talents.fromWowhead(trees[cls], body), points);
			assert.equal(talents.shareText(cls, n + 1, b.name[1], body), call('__share', cls, n + 1, b.name[1].slice(0, 40), steps));
			const read = call('__parse', talents.shareText(cls, n + 1, b.name[1], body));
			assert.ok(read && read.class === cls && read.spec === n + 1, `${cls} ${b.name[1]}: the game cannot read it`);
			for (const t of [body.replace(/\/.*/, ''), body.replace('_t0', '_t5_l58'), body.slice(0, -1), body + 'z', body.replace(/\d/, '9'), body.toLowerCase(), `${body}\n`]) {
				const web = talents.fromWowhead(trees[cls], t);
				assert.deepEqual(web ? talents.toSteps(trees[cls], web) : false, call('__read', cls, t), `${cls} ${t}`);
			}
			builds++;
		}),
	);
lua.global.close();
console.log(`ok: ${codes.length} default rotations, ${cases.length} codes, ${fights} fights (${answers.size} different answers) and ${builds} builds match the addon`);
