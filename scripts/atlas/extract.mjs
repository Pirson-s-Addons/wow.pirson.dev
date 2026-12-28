// Runs the Dungeon Quest Atlas locale and data files (Locales/*.lua, Data/*.lua, in TOC order) in a Lua VM
// and writes what they build in the addon's namespace to src/data/atlas/addon.json, and the addon's own
// texts in the site's languages to src/data/atlas/locales.json. The addon repo is read from DQA_DIR
// (default: ../DungeonQuestAtlas next to this repo).
// Usage: npm run atlas:extract
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import assert from 'node:assert/strict';
import { LuaFactory } from 'wasmoon';

const DIR = resolve(process.env.DQA_DIR ?? new URL('../../../DungeonQuestAtlas', import.meta.url).pathname);
const toc = readFileSync(`${DIR}/DungeonQuestAtlas.toc`, 'utf8');
const files = toc.split(/\r?\n/).filter((l) => /^(Locales|Data)[\\/].+\.lua$/.test(l.trim())).map((l) => l.trim().replace(/\\/g, '/'));
const version = toc.match(/^## Version:\s*(.+)$/m)?.[1].trim();
assert.ok(files.length && version, 'no Data files or version in the TOC');

const lua = await new LuaFactory().createEngine();
try {
	lua.global.set('GetLocale', () => 'enUS');
	// Every data file starts with `local _, ns = ...`; run each as a chunk with the same ns table.
	await lua.doString('__ns = {}');
	for (const f of files) {
		const src = readFileSync(`${DIR}/${f}`, 'utf8');
		await lua.doString(`assert(load(${JSON.stringify(src)}, "@${f}"))("DungeonQuestAtlas", __ns)`);
		// the addon keeps only the player's language: here, every one
		if (f === 'Locales/enUS.lua')
			await lua.doString('__ns.NewLocale = function(...) local t = {} for _, c in ipairs({ ... }) do __ns.LOCALES[c] = t end return t end');
	}
	// the Undermine Reals live in the addon's code: the vendor and what it sells in its page, who drops them in the run log,
	// which needs the game to load; up to its first call to it, that is all it says
	for (const f of ['UI/Reals.lua', 'Core/RunLog.lua'])
		await lua.doString(`
			local own = setmetatable({}, { __index = function(_, k) return __ns[k] end })
			pcall(assert(load(${JSON.stringify(readFileSync(`${DIR}/${f}`, 'utf8'))}, "@${f}")), "DungeonQuestAtlas", own)
			__ns.Reals = __ns.Reals or {}
			for k, name in pairs({ vendor = "REAL_VENDOR", rewards = "RealRewards", item = "REAL_ITEM", none = "REAL_NONE", worth = "REAL_WORTH" }) do
				__ns.Reals[k] = __ns.Reals[k] or rawget(own, name)
			end`);
	// Lua tables -> JSON in Lua itself: wasmoon's own conversion can't tell arrays from maps or keep integer keys.
	await lua.doString(`
		local function enc(v)
			local t = type(v)
			if t == "table" then
				local n, isArr = #v, true
				for k in pairs(v) do if type(k) ~= "number" or k < 1 or k > n or k % 1 ~= 0 then isArr = false break end end
				local out = {}
				if isArr then
					for i = 1, n do out[i] = enc(v[i]) end
					return "[" .. table.concat(out, ",") .. "]"
				end
				for k, x in pairs(v) do
					if type(x) ~= "function" then out[#out + 1] = string.format("%q", tostring(k)) .. ":" .. enc(x) end
				end
				return "{" .. table.concat(out, ",") .. "}"
			elseif t == "string" then
				return (string.format("%q", v):gsub("\\\\\\n", "\\\\n"))
			elseif t == "number" then
				return (v ~= v or v == math.huge or v == -math.huge) and "null" or (v % 1 == 0 and string.format("%d", v) or tostring(v))
			elseif t == "boolean" then
				return tostring(v)
			end
			return "null"
		end
		__json = enc(__ns)
	`);
	const ns = JSON.parse(lua.global.get('__json'));
	for (const k of ['Dungeons', 'Quests', 'Bosses', 'Places', 'Maps', 'Raids', 'EventList', 'Reputations', 'TierSets', 'Chains']) {
		assert.ok(ns[k], `ns.${k} missing`);
	}
	for (const k of ['vendor', 'rewards', 'item', 'none', 'worth']) assert.ok(ns.Reals[k], `ns.Reals.${k} missing`);
	// bosses the addon has no model for yet: their display ids, read from each one's Wowhead page (2026-12-24)
	const DISPLAYS = {
		9499: 8652, 16042: 14308, 16059: 15981, 16080: 15997, 16097: 16000, 16101: 16018, 250034: 2424, 255391: 7914, 261974: 143035, 262297: 143122,
		262716: 17273, 264172: 144022, 269151: 6829,
	};
	for (const b of [...Object.values(ns.Bosses).flat(), ...ns.Raids.flatMap((r) => r.bosses ?? [])]) b.display ??= DISPLAYS[b.npcID ?? b.members?.[0].npcID];
	// Deathless Marrow and Primeval Elemental are nearly all particles, which a .glb cannot hold: no model rather than a loose piece
	for (const b of ns.Bosses.DROWNED) if ([146027, 147563].includes(b.display)) delete b.display;
	// the site's languages (src/lib/atlas/i18n.ts) by addon locale; English is the base the others fill
	const { L, LOCALES, ...data } = ns;
	const codes = { en: 'enUS', es: 'esES', de: 'deDE', fr: 'frFR', it: 'itIT', pt: 'ptBR', ru: 'ruRU', ko: 'koKR', zh: 'zhCN', tw: 'zhTW' };
	const texts = Object.fromEntries(Object.entries(codes).map(([lang, code]) => [lang, lang === 'en' ? L : LOCALES[code]]));
	for (const [lang, t] of Object.entries(texts)) assert.ok(t && Object.keys(t).length > 100, `no addon texts for ${lang}`);
	mkdirSync(new URL('../../src/data/atlas/', import.meta.url), { recursive: true });
	writeFileSync(new URL('../../src/data/atlas/addon.json', import.meta.url), JSON.stringify({ version, ...data }) + '\n');
	writeFileSync(new URL('../../src/data/atlas/locales.json', import.meta.url), JSON.stringify(texts) + '\n');
	console.log(`DQA ${version}: ${ns.Dungeons.length} dungeons, ${Object.keys(ns.Quests).length} quests, ${Object.keys(ns.Bosses).length} boss lists`);
} finally {
	lua.global.close();
}
