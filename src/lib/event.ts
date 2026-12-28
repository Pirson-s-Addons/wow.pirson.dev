// What an analytics event may carry. Anybody can post to /api/collect: only the known fields pass, each with its type and
// size, or one odd value (a time that is not a number) would break the panel's queries for everybody.
import { safeNext } from './next.ts';

export const isPath = (p: unknown): p is string => typeof p === 'string' && p.length <= 300 && safeNext(p, '') === p;

const text = (max: number) => (v: unknown) => (typeof v === 'string' && v ? v.slice(0, max) : undefined);
const number = (max: number, whole = true) => (v: unknown) => (typeof v === 'number' && v >= 0 && v <= max ? (whole ? Math.round(v) : v) : undefined);
const w = number(20_000);

const FIELDS: Record<string, Record<string, (v: unknown) => string | number | undefined>> = {
	pageview: { ref: text(500), from: text(300), title: text(200), lang: text(20), w },
	leave: { ms: number(86_400_000) },
	// x: share of the page's width; y: pixels from its top; q: where the element is (see Tracker.astro); rx, ry: point inside it
	click: { x: number(1, false), y: number(1_000_000), w, el: text(80), text: text(60), href: text(500), q: text(400), rx: number(1, false), ry: number(1, false) },
	ping: {},
};

export function clean(type: string, d: unknown) {
	const from = (d && typeof d === 'object' ? d : {}) as Record<string, unknown>;
	return Object.fromEntries(Object.entries(FIELDS[type] ?? {}).flatMap(([k, read]) => { const v = read(from[k]); return v === undefined ? [] : [[k, v]]; }));
}
