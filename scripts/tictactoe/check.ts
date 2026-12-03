// Self-check of the web Tic-Tac-Toe. Usage: npm run ttt:check (TTT_DIR, default ../Addons/AzerothTicTacToe)
// 1) the TS rival picks the same set of best moves as the addon's Core/AI.lua on random positions;
// 2) the ATT1 history import parses, rejects bad input and merges without duplicates.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { LuaFactory } from 'wasmoon';
import { aiMove, apply, moves, winner, type Board, type Cell } from '../../src/lib/tictactoe/ai.ts';
import { merge, parse } from '../../src/lib/tictactoe/history.ts';

const dir = process.env.TTT_DIR ?? '../Addons/AzerothTicTacToe';
const lua = await new LuaFactory().createEngine();
await lua.doString(`__ns = {}; assert(load(${JSON.stringify(readFileSync(`${dir}/Core/AI.lua`, 'utf8'))}, "@AI.lua"))("AzerothTicTacToe", __ns)
ADJ = { {2,4,5}, {1,3,5}, {2,5,6}, {1,5,7}, {1,2,3,4,6,7,8,9}, {3,5,9}, {4,5,8}, {5,7,9}, {5,6,8} }
for i, l in ipairs(ADJ) do local s = {} for _, j in ipairs(l) do s[j] = true end ADJ[i] = s end
-- every move tied for best, no slip, as "from>to" (from 0 when placing), 0-based, sorted
function bestSet(cells, me, rival)
  local b = {} for i = 1, 9 do local c = cells:sub(i, i) b[i] = c == "H" and "Horde" or c == "A" and "Alliance" or "" end
  local n, out = nil, {}
  local probe = function(k) if k then n = k return 1 end return 0.99 end
  __ns.AIMove(b, me, rival, ADJ, 3, probe)
  for k = 1, n do
    local f, t = __ns.AIMove(b, me, rival, ADJ, 3, function(x) if x then return k end return 0.99 end)
    out[#out + 1] = (f and f - 1 or -1) .. ">" .. (t - 1)
  end
  table.sort(out)
  return table.concat(out, " ")
end`);
const bestLua = lua.global.get('bestSet') as (cells: string, me: string, rival: string) => string;

function bestTs(b: Board, me: Cell, rival: Cell) {
	let n = 0;
	aiMove(b, me, rival, () => 0.99, (k) => ((n = k), 0));
	const out = Array.from({ length: n }, (_, k) => aiMove(b, me, rival, () => 0.99, () => k)!).map((m) => `${m.from ?? -1}>${m.to}`);
	return out.sort().join(' ');
}

let seed = 7;
const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);
let positions = 0;
for (let game = 0; game < 40; game++) {
	const b: Board = Array(9).fill('');
	let turn: Cell = 'Horde', other: Cell = 'Alliance';
	for (let ply = 0; ply < 14 && !winner(b); ply++) {
		const cells = b.map((c) => (c ? c[0] : '.')).join('');
		assert.equal(bestTs(b, turn, other), bestLua(cells, turn, other), `best moves differ at ${cells} (${turn})`);
		positions++;
		const ms = moves(b, turn);
		apply(b, turn, ms[Math.floor(rnd() * ms.length)]);
		[turn, other] = [other, turn];
	}
}
lua.global.close();

// The addon's own Tests/ai.lua cases
const B = (h: number[], a: number[]): Board => Array.from({ length: 9 }, (_, i) => (h.includes(i + 1) ? 'Horde' : a.includes(i + 1) ? 'Alliance' : ''));
assert.deepEqual(aiMove(B([1, 2], [4, 5]), 'Alliance', 'Horde', () => 0.99, () => 0), { to: 5 });
assert.deepEqual(aiMove(B([1, 2], [5]), 'Alliance', 'Horde', () => 0.99, () => 0), { to: 2 });
assert.deepEqual(aiMove(B([4, 5, 8], [1, 2, 6]), 'Alliance', 'Horde', () => 0, () => 0), { from: 5, to: 2 });

// History import
const s = 'ATT1:Caudillo Jr:202612031345,W,10000,Azeroth AI;202612031350,L,0,Pepe Gómez;202612031350,L,0,Pepe Gómez';
const { character, games } = parse(s);
assert.equal(character, 'Caudillo Jr');
assert.deepEqual(games[0], { date: '2026-12-03 13:45', rival: 'Azeroth AI', result: 'W', gold: 10000, source: 'game', character: 'Caudillo Jr' });
assert.equal(parse('ATT1:Solo:').games.length, 0);
for (const [bad, code] of [['', 'empty'], ['RG1:x', 'format'], ['ATT1:A:2026120313,W,0,x', 'record'], ['ATT1:A:202613031345,W,0,x', 'record'], ['ATT1:A:202612031345,X,0,x', 'record'], ['ATT1:' + 'x'.repeat(200_001), 'long']])
	assert.throws(() => parse(bad), { message: code });
const once = merge([], games);
assert.equal(once.added, 3);
assert.equal(merge(once.history, games).added, 0); // re-import adds nothing, both same-minute games kept
console.log(`ok (${positions} positions match the Lua AI)`);
