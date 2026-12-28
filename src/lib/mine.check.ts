// Runs in the browser, on the dev server: await import('/src/lib/mine.check.ts')
import { COUNT, join, readFile, unknown } from './mine-read';
import { parse } from './tictactoe/history';

const same = (a: unknown, b: unknown, what: string) => {
	if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`mine: ${what}: ${JSON.stringify(a)}`);
};
const fails = (f: () => unknown) => {
	try {
		f();
		return false;
	} catch {
		return true;
	}
};

// Durotar (1411) is 5288 × 3525 yd: a thousandth is 5.3 × 3.5 yd. 201 is copper; 999999 and zone 1 the site does not know
const gr = readFile('GatherRadar.lua', `GatherRadarDB = { ["nodes"] = { ["ore"] = {
	[1411] = { [3560263000] = 201, [5000500000] = 201, [5010501000] = 201, [6000600000] = 999999 }, [1] = { [5000500000] = 201 } } },
	["names"] = { ["cobre"] = 201 } }`).gr!;
same(Object.keys(gr.nodes), ['1411'], 'zones');
same(Object.keys(gr.nodes['1411']), ['201'], 'resources');
same(COUNT.gr(gr), [3, 1], 'spots');
const left = await unknown(gr, async () => ({ 201: [356, 263] }));
same(left.nodes, { 1411: { 201: [500, 500] } }, 'the one the site has and the one beside another are left out');
same(join('gr', left, left), left, 'the same spots twice');
same((await unknown(gr, async () => ({ 201: [356, 263, 500, 500] }))).nodes, {}, 'nothing new');

const rg = readFile('RotationGuide.lua', `RotationGuideAccountDB = { ["chars"] = {
	["Uno - Reino"] = { ["class"] = "PRIEST", ["level"] = 23, ["custom"] = { [3] = { ["active"] = 1, ["profiles"] = {
		{ ["name"] = "Mía", ["rules"] = { { ["spell"] = 589, ["dur"] = 18, ["missing"] = true }, { ["spell"] = 8092, ["missing"] = { 1, 2 }, ["evil"] = "x" } } },
		{ ["name"] = "vacía", ["rules"] = {} } } } } },
	["Dos - Reino"] = { ["class"] = "TINKER", ["level"] = 9 } },
	["builds"] = { ["PRIEST"] = { { ["name"] = "Sombra", ["spec"] = 3, ["author"] = "Otra persona", ["order"] = { { 3, 15270, 5 }, { 3, 15268 } } } } } }`).rg!;
same(rg, {
	chars: { 'Uno - Reino': { cls: 'PRIEST', level: 23, rotations: [{ spec: 3, name: 'Mía', rules: [{ spell: 589, dur: 18, missing: true }, { spell: 8092, missing: [1, 2] }] }] } },
	builds: { PRIEST: [{ name: 'Sombra', spec: 3, order: [[3, 15270, 5]] }] },
}, 'rotations, without the author');
same(COUNT.rg(join('rg', rg, rg)), [1, 1, 1], 'rotations twice');

const file = `ATT_Data = { ["copper"] = true, ["history"] = { { ["date"] = "2026-12-03 13:45", ["rival"] = "Pepe, G", ["result"] = "W", ["gold"] = 150000 },
	{ ["date"] = "2026-12-03 13:45", ["rival"] = "Pepe, G", ["result"] = "W", ["gold"] = 150000 }, { ["date"] = "ayer", ["result"] = "W" } } }`;
const tt = readFile('AzerothTicTacToe.lua', file).tt!;
same(tt.length, 2, 'games');
const code = parse('ATT1:Uno:202612031345,W,150000,Pepe G').games;
same(join('tt', code, tt).length, 2, 'the same game by code and by file');
same(readFile('AzerothTicTacToe.lua', file.replace('["copper"] = true,', '')).tt![0].gold, 15e8, 'old files count gold');
same(readFile('AzerothTavernGames.lua', `ATG_Data = { ["history"] = { { ["date"] = "2026-12-03 13:45", ["game"] = "dice", ["rival"] = "A", ["result"] = "W" } } }`).tt, [], 'other games');

const dungeon = (first: number) => `DungeonQuestAtlasCharDB = { ["kills"] = { ["SFK"] = { ["Rethilgore"] = true } }, ["runLog"] = { { ["key"] = "SFK", ["first"] = ${first}, ["finished"] = ${first + 1900},
	["bosses"] = { ["Fenrus the Devourer"] = ${first} }, ["deaths"] = 2, ["xp"] = 900, ["money"] = 12345, ["party"] = { ["Otra persona"] = "MAGE" }, ["loot"] = { { ["who"] = "Otra persona" } } } } }`;
const path = '/WTF/Account/YO/Reino/Uno/SavedVariables/DungeonQuestAtlas.lua';
const dq = readFile(path, dungeon(1e9)).dq!;
same(dq, { 'Uno - Reino': { kills: { SFK: ['Rethilgore', 'Fenrus the Devourer'] }, runs: [{ key: 'SFK', at: 1e9, secs: 1900, done: true, bosses: 1, deaths: 2, xp: 900, money: 12345 }] } }, 'runs, without the group');
same(COUNT.dq(join('dq', dq, dq)), [2, 1], 'runs twice');
same(join('dq', dq, readFile(path, dungeon(2e9)).dq!)['Uno - Reino'].runs.map((r) => r.at), [2e9, 1e9], 'newest first');
same(Object.keys(readFile('DungeonQuestAtlas.lua', dungeon(1)).dq!), [''], 'a file on its own does not say whose it is');
same(readFile('DungeonQuestAtlas.lua', 'DungeonQuestAtlasDB = { ["scale"] = 1 }'), {}, 'the account file has nothing for us');
same(fails(() => readFile('x.lua', 'GatherRadarDB = { ["nodes"] = {')), true, 'a file cut short');
export default 'mine ok';
