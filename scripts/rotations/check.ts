// The web's share code (src/lib/rotations/code.ts) against the addon's own Lua (Core/Custom.lua):
// every default rotation encodes to the same text and decodes back, and a set of good and broken
// codes decode the same way in both. Usage: npm run rotations:check
import assert from 'node:assert/strict';
import { encode, decode, type Rule } from '../../src/lib/rotations/code.ts';
import { loadAddon } from './lua.mjs';
import data from '../../src/data/rotations/addon.json' with { type: 'json' };

const { lua } = await loadAddon();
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
lua.global.close();
console.log(`ok: ${codes.length} default rotations, ${cases.length} codes match the addon`);
