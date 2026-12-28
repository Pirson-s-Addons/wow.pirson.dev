// A farming route: a round trip past the resources of a zone. Drawn on the map or recorded in the game, shared at
// /tools/routes/ and carried to and from Gather Radar as one line (Core/Routes.lua reads and writes the same):
//   GR1:<map>:<resources, by comma>:<name>:<x>,<y>;<x>,<y>…   x and y in hundredths of a percent of the zone
export interface Farm {
	map: number;
	nodes: number[]; // GatherMate2 ids, as in gather.json
	name: string;
	stops: number[]; // x, y, x, y…, 0 to 10000
}
export const MAX = { stops: 150, nodes: 40, name: 60, note: 600 };
export const FEWEST = 3; // two stops are a line, not a route
export const DRAFT = 'pa-route'; // in localStorage: the route being made, on its way to the map (?draft) or past the sign-in
export const SPEED = { foot: 7, mount: 11.2 }; // yards a second; the mount is the 60 % one

/** What the code uses as separators, and the game's "|", stay out of a name. */
export const cleanName = (s: string) => s.replace(/[|:;\p{Cc}]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, MAX.name);

/** The route if it is a good one; what is wrong with it never matters to the caller. */
export function check(f: { map?: unknown; nodes?: unknown; name?: unknown; stops?: unknown }): Farm | null {
	const { map, nodes, stops } = f;
	const whole = (v: unknown, max: number): v is number => Number.isInteger(v) && (v as number) >= 0 && (v as number) <= max;
	if (!whole(map, 99999) || !Array.isArray(nodes) || !Array.isArray(stops) || typeof f.name !== 'string') return null;
	if (nodes.length > MAX.nodes || !nodes.every((n) => whole(n, 9999999))) return null;
	if (stops.length % 2 || stops.length < FEWEST * 2 || stops.length > MAX.stops * 2 || !stops.every((n) => whole(n, 10000))) return null;
	return { map, nodes: [...new Set(nodes)], name: cleanName(f.name), stops };
}

export const encode = (f: Farm) => {
	const at: string[] = [];
	for (let i = 0; i < f.stops.length; i += 2) at.push(`${f.stops[i]},${f.stops[i + 1]}`);
	return ['GR1', f.map, f.nodes.join(','), cleanName(f.name), at.join(';')].join(':');
};
export function decode(text: string): Farm | null {
	const m = /^GR1:(\d{1,5}):([\d,]*):([^:]*):([\d,;]+)$/.exec(text.trim());
	return m && check({ map: +m[1], nodes: m[2].split(',').filter(Boolean).map(Number), name: m[3], stops: m[4].split(';').filter(Boolean).flatMap((s) => (/^\d+,\d+$/.test(s) ? s.split(',').map(Number) : [NaN])) });
}

/** The whole loop in yards, last stop back to the first, in straight lines. */
export function length(stops: number[], [w, h]: readonly [number, number]) {
	let sum = 0;
	for (let i = 0, n = stops.length; i < n; i += 2) sum += Math.hypot(((stops[(i + 2) % n] - stops[i]) / 10000) * w, ((stops[(i + 3) % n] - stops[i + 1]) / 10000) * h);
	return Math.round(sum);
}
/** Where a new stop lengthens the loop least: the index it takes. */
export function between(stops: number[], x: number, y: number, [w, h]: readonly [number, number]) {
	const n = stops.length / 2;
	const far = (i: number, a: number, b: number) => Math.hypot(((stops[(i % n) * 2] - a) / 10000) * w, ((stops[(i % n) * 2 + 1] - b) / 10000) * h);
	let [best, least] = [n, Infinity];
	for (let i = 0; i < n; i++) {
		const more = far(i, x, y) + far(i + 1, x, y) - far(i, stops[((i + 1) % n) * 2], stops[((i + 1) % n) * 2 + 1]);
		if (more < least) [best, least] = [i + 1, more];
	}
	return best;
}

/** One of those on the site, as /api/routes gives it. */
export interface Shared extends Farm {
	id: string;
	note: string;
	yards: number;
	by: string;
	image: string | null;
	at: string;
	votes: number;
	comments: number;
	voted: boolean;
	mine: boolean;
}
