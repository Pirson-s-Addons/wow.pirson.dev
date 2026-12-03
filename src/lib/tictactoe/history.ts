// Game history: web games and the ones imported from the addon (`/ttt export`). Format in docs/att-export.md:
//   ATT1:<character>:<YYYYMMDDHHMM>,<W|L|D>,<gold in copper>,<rival>;<…next game>
// shortcut: kept in localStorage only, until accounts exist and it moves to the server (docs/att-export.md).
export type Result = 'W' | 'L' | 'D';
export type Game = { date: string; rival: string; result: Result; gold: number; source: 'web' | 'game'; character?: string };

export const KEY = 'att-history';
const MAX = 200_000; // characters; the addon keeps every game, about 30 per KB

const RECORD = /^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2}),([WLD]),(\d{1,12}),([^,;:]{1,48})$/;

export function parse(text: string): { character: string; games: Game[] } {
	const s = text.trim();
	if (!s) throw new Error('empty');
	if (s.length > MAX) throw new Error('long');
	const m = /^ATT1:([^:;,]{1,48}):(.*)$/s.exec(s);
	if (!m) throw new Error('format');
	const character = m[1].trim();
	const games = m[2]
		? m[2].split(';').map((rec) => {
				const r = RECORD.exec(rec);
				if (!r) throw new Error('record');
				const [, y, mo, d, h, mi, result, gold, rival] = r;
				if (+mo < 1 || +mo > 12 || +d < 1 || +d > 31 || +h > 23 || +mi > 59) throw new Error('record');
				return { date: `${y}-${mo}-${d} ${h}:${mi}`, rival: rival.trim(), result: result as Result, gold: +gold, source: 'game' as const, character };
			})
		: [];
	return { character, games };
}

const key = (g: Game) => [g.source, g.character ?? '', g.date, g.rival, g.result, g.gold].join('|');

// Re-importing the same string adds nothing; two real games with the same minute, rival and result are both kept.
export function merge(history: Game[], incoming: Game[]): { history: Game[]; added: number } {
	const have = new Map<string, number>();
	for (const g of history) have.set(key(g), (have.get(key(g)) ?? 0) + 1);
	const add: Game[] = [];
	for (const g of incoming) {
		const n = have.get(key(g)) ?? 0;
		if (n > 0) have.set(key(g), n - 1);
		else add.push(g);
	}
	return { history: [...history, ...add].sort((a, b) => a.date.localeCompare(b.date)), added: add.length };
}

export function load(): Game[] {
	try {
		const v = JSON.parse(localStorage.getItem(KEY) ?? '[]');
		return Array.isArray(v) ? v : [];
	} catch {
		return [];
	}
}

export const save = (h: Game[]) => localStorage.setItem(KEY, JSON.stringify(h));
