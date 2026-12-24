// The talent calculator's rules, and Rotation Guide's builds as text, the same as the addon's Core/Builds.lua: a build
// made here imports in game, and one shared in the game's chat (or a link of Wowhead's calculator) opens here.
// A build is a list of points in the order they are spent, one a level from level 10.
// node src/lib/rotations/talents.test.ts, and npm run rotations:check against the addon's Lua.
export interface Talent {
	id: number;
	max: number;
	row: number;
	col: number;
	icon: number;
	name: string;
	text: string; // {10|20|30} is one value a rank
	need: number; // index in its tree of the talent it needs full, or -1
}
export type Point = [tree: number, talent: number];
export type Step = [tree: number, spell: number, rank: number]; // the addon's own shape: tree 1-3, rank once done
export const POINTS = 51;
export const FIRST_LEVEL = 10;
export const PER_ROW = 5;

export const ranksOf = (trees: Talent[][], points: Point[]) => {
	const ranks = trees.map((t) => t.map(() => 0));
	for (const [t, i] of points) ranks[t][i]++;
	return ranks;
};
export const sum = (n: number[]) => n.reduce((a, b) => a + b, 0);
export const mainTree = (trees: Talent[][], points: Point[]) => {
	const spent = ranksOf(trees, points).map(sum);
	return spent.indexOf(Math.max(...spent));
};

// Why the next point cannot go there: full, no points left, points missing in its tree, or the talent it needs
export type Lock = { why: 'max' | 'points' } | { why: 'row'; left: number } | { why: 'need'; talent: number };
export function lock(trees: Talent[][], ranks: number[][], t: number, i: number): Lock | null {
	const x = trees[t][i];
	if (ranks[t][i] >= x.max) return { why: 'max' };
	const left = x.row * PER_ROW - sum(ranks[t].filter((_, k) => trees[t][k].row < x.row));
	if (left > 0) return { why: 'row', left };
	if (x.need >= 0 && ranks[t][x.need] < trees[t][x.need].max) return { why: 'need', talent: x.need };
	return sum(ranks.map(sum)) >= POINTS ? { why: 'points' } : null;
}

// The same points in an order the game allows, moving as few as possible; null when there is none
export function settle(trees: Talent[][], points: Point[]): Point[] | null {
	const left = points.slice();
	const ranks = trees.map((t) => t.map(() => 0));
	const out: Point[] = [];
	while (left.length) {
		const k = left.findIndex(([t, i]) => !lock(trees, ranks, t, i));
		if (k < 0) return null;
		const [p] = left.splice(k, 1);
		ranks[p[0]][p[1]]++;
		out.push(p);
	}
	return out;
}
// One more point, after the first `at` ones; null when the game does not allow it there
export function add(trees: Talent[][], points: Point[], t: number, i: number, at = points.length): Point[] | null {
	if (points.length >= POINTS || ranksOf(trees, points)[t][i] >= trees[t][i].max || lock(trees, ranksOf(trees, points.slice(0, at)), t, i)) return null;
	return points.toSpliced(at, 0, [t, i]);
}
// One point less in a talent; null when others hang from it
export function remove(trees: Talent[][], points: Point[], t: number, i: number): Point[] | null {
	const at = points.findLastIndex((p) => p[0] === t && p[1] === i);
	return at < 0 ? null : settle(trees, points.toSpliced(at, 1));
}

export function toSteps(trees: Talent[][], points: Point[]): Step[] {
	const ranks = trees.map((t) => t.map(() => 0));
	const out: Step[] = [];
	for (const [t, i] of points) {
		const rank = ++ranks[t][i];
		const last = out.at(-1);
		if (last?.[0] === t + 1 && last[1] === trees[t][i].id) last[2] = rank;
		else out.push([t + 1, trees[t][i].id, rank]);
	}
	return out;
}
export function fromSteps(trees: Talent[][], steps: Step[]): Point[] {
	const ranks = trees.map((t) => t.map(() => 0));
	return steps.flatMap(([tree, spell, rank]) => {
		const t = tree - 1;
		const i = trees[t].findIndex((x) => x.id === spell);
		const n = rank - ranks[t][i];
		ranks[t][i] = rank;
		return Array.from({ length: n }, (): Point => [t, i]);
	});
}

// --- Wowhead's link: points a tree ("0532-05-") and, after "/", the order: a digit picks the tree, a small letter is
// one point in that talent and a capital all it has left
const PREFIX = 'vgakgd';
const ONE = 'abcdefghjkmnpqrstvwzxyilou468-~!';
const REST = 'ABCDEFGHJKMNPQRSTVWZXYILOU579_^.';

export function toWowhead(trees: Talent[][], points: Point[]): string {
	const ranks = ranksOf(trees, points);
	const got = trees.map((t) => t.map(() => 0));
	let hash = '';
	let tree = -1;
	for (const [t1, id, rank] of toSteps(trees, points)) {
		const t = t1 - 1;
		const i = trees[t].findIndex((x) => x.id === id);
		const n = rank - got[t][i];
		got[t][i] = rank;
		if (tree !== t) hash += tree = t;
		hash += n > 1 && rank === ranks[t][i] ? REST[i] : ONE[i].repeat(n);
	}
	const text = ranks.map((r) => r.join('').replace(/0+$/, '')).join('-').replace(/-+$/, '');
	return `${PREFIX}${text}_t0/${hash}`;
}

export function fromWowhead(trees: Talent[][], body: string): Point[] | null {
	const m = body.match(/^vgakgd([\d-]*)(?:_t[^/]*\/?(\S*))?$/);
	if (!m) return null;
	const parts = m[1].split('-');
	if (parts.length > 3) return null;
	const ranks = trees.map((t, k) => t.map((_, i) => +(parts[k]?.[i] ?? 0)));
	if (parts.some((p, k) => p.length > trees[k].length) || ranks.some((r, t) => r.some((n, i) => n > trees[t][i].max))) return null;
	const points: Point[] = [];
	if (m[2]) {
		const got = trees.map((t) => t.map(() => 0));
		let t = -1;
		for (const ch of m[2]) {
			if ('012'.includes(ch)) {
				t = +ch;
				continue;
			}
			let i = ONE.indexOf(ch);
			let n = 1;
			if (i < 0) {
				i = REST.indexOf(ch);
				if (i < 0 || t < 0) return null;
				n = ranks[t][i] - got[t][i];
			}
			if (t < 0 || i >= trees[t].length || !(n >= 1)) return null;
			got[t][i] += n;
			for (let k = 0; k < n; k++) points.push([t, i]);
		}
		if (got.some((r, k) => r.some((n, i) => n !== ranks[k][i]))) return null;
	} else {
		// no order in the link: the tree with most points first, row by row
		const order = [0, 1, 2].sort((a, b) => sum(ranks[b]) - sum(ranks[a]) || a - b);
		for (const t of order) ranks[t].forEach((n, i) => { for (let k = 0; k < n; k++) points.push([t, i]); });
	}
	return points.length && points.length <= POINTS ? points : null;
}

// --- what goes to the game's chat and what can be pasted here
const cleanName = (s: string) => s.trim().replace(/[|[\]\n]/g, '').slice(0, 40);
export function shareText(cls: string, spec: number, name: string, body: string): string {
	const code = `RG:${cls.toLowerCase()}:${spec}:${body}`;
	const text = (n: string) => `[RotationGuide: ${n} - wow.pirson.dev] ${code}`;
	let n = cleanName(name) || 'Build';
	const bytes = (s: string) => new TextEncoder().encode(s).length;
	while (bytes(text(n)) > 255 && n.length > 1) n = n.slice(0, -1);
	return text(n);
}
// The chat's message, a RG: code or a link of Wowhead's calculator (or ours): its class, tree, name and body
export function parse(text: string): { cls: string; spec?: number; name?: string; body: string } | null {
	const name = text.match(/\[RotationGuide: (.+) - ([^\]]+)\]/)?.[1];
	const code = text.match(/RG:([a-zA-Z]+):(\d):(\S+)/);
	if (code) return { cls: code[1].toUpperCase(), spec: '123'.includes(code[2]) ? +code[2] : undefined, name, body: code[3] };
	const link = text.match(/talent-calc\/([a-zA-Z]+)\/(\S+)/);
	return link && { cls: link[1].toUpperCase(), name, body: link[2] };
}

// A talent's text cut at its values: [plain, values, plain, values…]
export const pieces = (text: string) => text.split(/\{([^}]*)\}/).map((p, k) => (k % 2 ? p.split('|') : p));
