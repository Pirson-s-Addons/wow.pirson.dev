// What the atlas knows of the visitor: their level (the home's slider, or the character brought with tools/import) and the
// faction they chose, kept in the browser. Whoever shows them listens to the window's `pa-me` event.
export type Side = 'Both' | 'Alliance' | 'Horde';
export const MAX = 60;
export const DEFAULT = 20; // the home's, until they say theirs

export const level = () => {
	const n = Number(localStorage.getItem('pa-level'));
	return n >= 1 && n <= MAX ? n : DEFAULT;
};
export const side = () => (localStorage.getItem('pa-side') ?? 'Both') as Side;
const save = (key: string, value: string) => {
	localStorage.setItem(key, value);
	dispatchEvent(new Event('pa-me'));
};
export const setLevel = (n: number) => save('pa-level', String(n));
export const setSide = (s: Side) => save('pa-side', s);
export const isFor = (whose: string | undefined, s: Side) => s === 'Both' || !whose || whose === 'Both' || whose === s;
// of [both, Alliance, Horde], the one that is theirs
export const ofSide = <T,>(all: T[], s: Side) => all[['Both', 'Alliance', 'Horde'].indexOf(s)];

// UI/Plan.lua DungeonGroup and DungeonFit
export type Group = 'now' | 'later' | 'past';
export const group = (min: number, max: number, at: number): Group => (min > at ? 'later' : max < at ? 'past' : 'now');
export const fit = (min: number, max: number, at: number) => {
	const g = group(min, max, at);
	if (g !== 'now') return g === 'later' ? 'FIT_FROM' : 'FIT_PAST';
	const n = max > min ? (at - min) / (max - min) : 1;
	return at >= MAX || (n >= 0.25 && n < 0.8) ? 'FIT_YOURS' : n < 0.25 ? 'FIT_HARD' : 'FIT_EASY';
};

// What turning in a dungeon's quests gives at a level, and the level it leaves you at (Core/QuestStatus.lua PredictXP)
export type Gain = [level: number, xp: number, side: string]; // by level: A, H or B
const TO_NEXT = [
	400, 900, 1400, 2100, 2800, 3600, 4500, 5400, 6500, 7600, 8800, 10100, 11400, 12900, 14400, 16000, 17700, 19400, 21300, 23200, 25200, 27300, 29400, 31700, 34000, 36400, 38900, 41400, 44300, 47400,
	50800, 54500, 58600, 62800, 67100, 71600, 76100, 80800, 85700, 90700, 95800, 101000, 106300, 111800, 117500, 123200, 129100, 135100, 141200, 147500, 153900, 160400, 167100, 173900, 180800, 187900,
	195000, 202300, 209800,
];
const scaled = (xp: number, quest: number, at: number) => (at - quest <= 5 ? xp : Math.round((xp * ([0.8, 0.6, 0.4, 0.2][at - quest - 6] ?? 0.1)) / 5) * 5);
export function gain(quests: Gain[], from: number, s: Side): { xp: number; level: number } {
	// both: the side that gets the most
	if (s === 'Both') return [gain(quests, from, 'Alliance'), gain(quests, from, 'Horde')].sort((a, b) => b.xp - a.xp)[0];
	let [at, total, bar] = [from, 0, 0];
	for (const [lv, xp, whose] of quests) {
		if (whose !== 'B' && whose !== s[0]) continue;
		const n = scaled(xp, lv, at);
		total += n;
		bar += n;
		while (at < MAX && bar >= TO_NEXT[at - 1]) bar -= TO_NEXT[at++ - 1];
	}
	return { xp: total, level: at };
}
export const pack = (quests: Gain[]) => quests.map((q) => q.join(':')).join(' ');
export const unpack = (s: string) => (s ? s.split(' ').map((q) => q.split(':')).map(([lv, xp, whose]): Gain => [+lv, +xp, whose]) : []);
