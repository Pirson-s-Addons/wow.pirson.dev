// Port of the addon's rival (AzerothTicTacToe/Core/AI.lua), kept line for line so it plays the same:
// minimax with alpha-beta to DEPTH moves, pieces move once all 3 are down, a 20 % slip that never
// throws away a win. scripts/tictactoe/check.ts plays it against the Lua original.
export type Cell = '' | 'Horde' | 'Alliance';
export type Board = Cell[]; // 9 cells, index 0..8 (the Lua uses 1..9)
export type Move = { from?: number; to: number };

const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
const DEPTH = 4;
const WIN = 100;
const MISTAKE = 0.2;
export const PIECES = 3;

// ADJACENT of Core/AzerothTicTacToe.lua, 0-based
export const ADJACENT: number[][] = [[1, 3, 4], [0, 2, 4], [1, 4, 5], [0, 4, 6], [0, 1, 2, 3, 5, 6, 7, 8], [2, 4, 8], [3, 4, 7], [4, 6, 8], [4, 5, 7]];

export function winner(b: Board): Cell | undefined {
	for (const [x, y, z] of LINES) if (b[x] !== '' && b[x] === b[y] && b[x] === b[z]) return b[x];
}

export function moves(b: Board, who: Cell): Move[] {
	const count = b.filter((c) => c === who).length;
	const list: Move[] = [];
	for (let to = 0; to < 9; to++) {
		if (b[to] !== '') continue;
		if (count < PIECES) list.push({ to });
		else for (const from of ADJACENT[to]) if (b[from] === who) list.push({ from, to });
	}
	return list;
}

export function apply(b: Board, who: Cell, m: Move) {
	if (m.from !== undefined) b[m.from] = '';
	b[m.to] = who;
}

function undo(b: Board, who: Cell, m: Move) {
	b[m.to] = '';
	if (m.from !== undefined) b[m.from] = who;
}

function heuristic(b: Board, me: Cell, rival: Cell) {
	let score = 0;
	for (const l of LINES) {
		let mine = 0, theirs = 0, empty = 0;
		for (const i of l) b[i] === me ? mine++ : b[i] === rival ? theirs++ : empty++;
		if (empty === 1 && mine === 2) score += 3;
		if (empty === 1 && theirs === 2) score -= 3;
	}
	if (b[4] === me) score += 1;
	else if (b[4] === rival) score -= 1;
	return score;
}

function search(b: Board, me: Cell, rival: Cell, turn: Cell, depth: number, alpha: number, beta: number): number {
	const w = winner(b);
	if (w === me) return WIN + depth;
	if (w === rival) return -WIN - depth;
	if (depth === 0) return heuristic(b, me, rival);
	const ms = moves(b, turn);
	if (!ms.length) return 0;
	const mine = turn === me;
	const other = mine ? rival : me;
	let best = mine ? -Infinity : Infinity;
	for (const m of ms) {
		apply(b, turn, m);
		const s = search(b, me, rival, other, depth - 1, alpha, beta);
		undo(b, turn, m);
		if (mine) {
			best = Math.max(best, s);
			alpha = Math.max(alpha, best);
		} else {
			best = Math.min(best, s);
			beta = Math.min(beta, best);
		}
		if (alpha >= beta) break;
	}
	return best;
}

// random() in [0,1) decides the slip; pick(n) chooses 0..n-1 among equally good moves.
export function aiMove(board: Board, me: Cell, rival: Cell, random = Math.random, pick = (n: number) => Math.floor(random() * n)): Move | undefined {
	const b = [...board];
	const ms = moves(b, me);
	if (!ms.length) return;
	const scores: number[] = [];
	let bestScore = -Infinity;
	let best: Move[] = [];
	ms.forEach((m, i) => {
		apply(b, me, m);
		scores[i] = search(b, me, rival, rival, DEPTH - 1, -Infinity, Infinity);
		undo(b, me, m);
		if (scores[i] > bestScore) [bestScore, best] = [scores[i], [m]];
		else if (scores[i] === bestScore) best.push(m);
	});
	if (bestScore < WIN + DEPTH - 1 && random() < MISTAKE) {
		const safe = ms.filter((_, i) => scores[i] > -WIN - (DEPTH - 2));
		if (safe.length) best = safe;
	}
	return best[pick(best.length)];
}
