// What the visitor brings from the game (tools/import) or makes here: their characters (ch), their own spots (gr), rotations
// and builds (rg), tic-tac-toe games (tt), beaten bosses and dungeon runs (dq). It lives in the browser and, signed in, in the account too
// (/api/data). The copy of the account comes after the page: whoever shows this listens to the window's `pa-mine` event.
import type { Rule } from './rotations/code';
import type { Step } from './rotations/talents';
import type { Game } from './tictactoe/history';

export interface Own { name: string; spec: number; order: Step[] }
export interface Character { cls: string; level: number; rotations: { spec: number; name: string; rules: Rule[] }[] }
export interface Run { key: string; at: number; secs: number; done: boolean; bosses: number; deaths: number; xp: number; money: number }
// What the addons (Core/Share.lua) or Battle.net know of a character. Money in copper, times in seconds, `seen` in Unix time.
export interface Pc {
	name: string;
	level: number;
	seen: number;
	game: 'forever' | 'era' | 'tbc' | 'mists' | 'other';
	surname?: string;
	realm?: string;
	class?: string; // WARRIOR…
	race?: string; // Human, Scourge…
	female?: boolean;
	faction?: string; // Alliance, Horde
	zone?: string; // in the language of the game
	xp?: number;
	xpMax?: number;
	rested?: number;
	money?: number;
	ilvl?: number;
	quests?: number; // how many done
	skills?: Record<string, [now: number, max: number]>; // by skill line
	played?: number;
	playedLevel?: number;
	levels?: Record<string, number>; // played when it got to each
}
export interface Mine {
	ch: Record<string, Pc>; // by pcKey (mine-read.ts)
	gr: { nodes: Record<string, Record<string, number[]>> }; // by zone and resource: x, y, x, y… in thousandths, as in public/world/nodes
	rg: { chars?: Record<string, Character>; builds?: Record<string, Own[]> }; // by "Name - Realm"; by class
	tt: Game[];
	dq: Record<string, { kills: Record<string, string[]>; runs: Run[] }>; // by "Name - Realm": bosses by dungeon, newest run first
}
export type Addon = keyof Mine;
export const KEYS: Record<Addon, string> = { ch: 'pa-mine-ch', gr: 'pa-mine-gr', rg: 'pa-mine-rg', tt: 'att-history', dq: 'pa-mine-dq' };
export const ADDONS = Object.keys(KEYS) as Addon[];

const read = (key: string) => {
	try {
		return JSON.parse(localStorage.getItem(key) ?? 'null');
	} catch {
		return null;
	}
};
export const get = <A extends Addon>(a: A): Mine[A] | null => read(KEYS[a]);

// whose copy this is, and for each addon the account's version it comes from; `dirty` is what the account lacks
type Marks = { user?: string } & { [A in Addon]?: { at?: string; dirty?: boolean } };
const marks = (): Marks => read('pa-mine') ?? {};
const mark = (more: Marks) => localStorage.setItem('pa-mine', JSON.stringify({ ...marks(), ...more }));
const isDirty = (a: Addon) => localStorage.getItem(KEYS[a]) !== null && (marks()[a]?.dirty ?? true);
const changed = () => dispatchEvent(new Event('pa-mine'));

export const signedIn = () => !!marks().user;
/** Is all of it in the account? */
export const kept = () => signedIn() && !ADDONS.some(isDirty);

// one at a time, in every tab: each write to the account names the version it replaces
const turn = <T,>(f: () => Promise<T>): Promise<T> => navigator.locks.request('pa-mine', f) as Promise<T>;

async function send(a: Addon) {
	const text = localStorage.getItem(KEYS[a]);
	const r = await fetch(`/api/data?addon=${a}&base=${encodeURIComponent(marks()[a]?.at ?? '')}`, { method: 'PUT', headers: { 'content-type': 'application/json' }, body: text }).catch(() => null);
	if (r?.ok) mark({ [a]: { at: (await r.json()).at, dirty: localStorage.getItem(KEYS[a]) !== text } }); // changed again on its way: still to send
	return r?.status;
}

async function pull(user: string) {
	const r = await fetch('/api/data').catch(() => null);
	if (!r?.ok) return false;
	const theirs = (await r.json()) as { [A in Addon]?: { at: string; data: Mine[A] } };
	if ((marks().user ?? user) !== user) wipe(); // somebody else's, left in this browser
	mark({ user });
	for (const a of ADDONS) {
		const there = theirs[a];
		const news = there && (there.at !== marks()[a]?.at || get(a) === null);
		if (isDirty(a)) {
			// changed here and there: both are kept
			if (news) localStorage.setItem(KEYS[a], JSON.stringify((await import('./mine-read')).join(a, there.data, get(a)!)));
			mark({ [a]: { at: there?.at, dirty: true } });
			await send(a);
		} else if (news) {
			localStorage.setItem(KEYS[a], JSON.stringify(there.data));
			mark({ [a]: { at: there.at, dirty: false } });
		} else if (!there) {
			localStorage.removeItem(KEYS[a]); // deleted from another browser
			mark({ [a]: undefined });
		}
	}
	changed();
	return true;
}

/** Saves it here and, signed in, in the account. Throws when the browser has no room for it. */
export async function put<A extends Addon>(a: A, data: Mine[A]) {
	localStorage.setItem(KEYS[a], JSON.stringify(data));
	mark({ [a]: { at: marks()[a]?.at, dirty: true } });
	changed();
	const { user } = marks();
	if (!user) return;
	await turn(async () => ((await send(a)) === 409 ? pull(user) : true));
	changed(); // and now it is in the account
}

/** Deletes it here and in the account. False when the account could not be reached: nothing is deleted then. */
export async function drop(a: Addon) {
	return turn(async () => {
		if (signedIn() && !(await fetch(`/api/data?addon=${a}`, { method: 'DELETE' }).catch(() => null))?.ok) return false;
		localStorage.removeItem(KEYS[a]);
		mark({ [a]: undefined });
		changed();
		return true;
	});
}

/** Deletes the copy in this browser. */
export function wipe() {
	for (const key of [...Object.values(KEYS), 'pa-mine']) localStorage.removeItem(key);
}

/** On every page, signed in: brings the account's copy, once a tab. */
export async function sync(user: string) {
	if (sessionStorage.getItem('pa-synced') === user) return;
	if (await turn(() => pull(user))) sessionStorage.setItem('pa-synced', user);
}

/** Before signing out: what is pending goes to the account and the copy here is deleted, unless it could not be sent. */
export async function leave(user: string) {
	await turn(async () => {
		if ((await pull(user)) && kept()) wipe();
	}).catch(() => {});
	sessionStorage.removeItem('pa-synced');
}
