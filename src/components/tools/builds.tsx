// What the talent calculator and the rotations share: the chosen tree and build (in the URL, so a link brings them
// back), the visitor's own builds, and small pieces.
import { useEffect, useMemo, useRef, useState } from 'react';
import type { ClassData } from '../../lib/rotations/data';
import { get, put, type Mine, type Own } from '../../lib/mine';
import { fromSteps, fromWowhead, mainTree, ranksOf, settle, sum, toWowhead, type Point } from '../../lib/rotations/talents';

export const icon = (id: number | string) => (typeof id === 'string' ? id : `/icons/${id}.webp`);
export const spellIcon = (data: ClassData, id: number) => icon(data.spells[id]?.[1] ?? 134400);
export const spellName = (data: ClassData, id: number) => data.spells[id]?.[0] ?? `#${id}`;
export const same = (a: Point[], b: Point[]) => a.length === b.length && a.every((p, k) => p[0] === b[k][0] && p[1] === b[k][1]);
export const toolUrl = (lang: string, tool: string, slug: string, query: string) => `${lang === 'es' ? '/es' : ''}/tools/${tool}/${slug}/${query}`;

// `build` is the number of one of the addon's, or null: the visitor's points
export type Chosen = { spec: number; build: number | null; points: Point[] };

export function useBuilds(data: ClassData) {
	const official = useMemo(() => data.specs.map((s) => s.builds.map((b) => fromSteps(data.trees, b.steps))), [data]);
	const [now, setNow] = useState<Chosen>({ spec: 0, build: 0, points: official[0][0] });
	const [mine, setMine] = useState<Mine['rg']>({});
	const ready = useRef(false);

	// the page is static: what the link asks for comes after the first render
	useEffect(() => {
		const q = new URLSearchParams(location.search);
		const s = Number(q.get('s')) - 1;
		const spec = data.specs[s] ? s : 0;
		const b = Number(q.get('b')) - 1;
		const read = q.has('t') ? fromWowhead(data.trees, q.get('t')!) : null;
		const points = q.get('t') === '' ? [] : read && settle(data.trees, read);
		if (points) setNow({ spec: data.specs[s] ? s : mainTree(data.trees, points), build: null, points });
		else {
			const build = official[spec][b] ? b : 0;
			setNow({ spec, build, points: official[spec][build] });
		}
		ready.current = true;
	}, [data]);
	useEffect(() => {
		const read = () => setMine(get('rg') ?? {});
		read();
		addEventListener('pa-mine', read); // the account's come after the page
		return () => removeEventListener('pa-mine', read);
	}, []);
	const own = (mine.builds?.[data.cls] ?? []).filter((x) => data.specs[x.spec - 1] && Array.isArray(x.order));
	// the ones made in the game, of any of your characters of this class
	const played = Object.entries(mine.chars ?? {}).flatMap(([who, c]) => (c.cls === data.cls ? c.rotations.map((r) => ({ ...r, who })) : []));

	const query = `?s=${now.spec + 1}&${now.build === null ? `t=${now.points.length ? toWowhead(data.trees, now.points) : ''}` : `b=${now.build + 1}`}`;
	useEffect(() => {
		if (ready.current) history.replaceState(history.state, '', query + location.hash);
	}, [query]);

	const save = (list: Own[]) => void put('rg', { ...mine, builds: { ...mine.builds, [data.cls]: list } });
	const ranks = useMemo(() => ranksOf(data.trees, now.points), [data, now.points]);
	return {
		...now, ranks, own, played, save, query, official,
		choose: (spec: number, build: number) => setNow({ spec, build, points: official[spec][build] }),
		// back at one of the addon's builds, by undoing or by opening its code: it is that build again
		set: (points: Point[], spec?: number) =>
			setNow((n) => {
				const at = spec ?? n.spec;
				const build = official[at].findIndex((b) => same(b, points));
				return { spec: at, build: build < 0 ? null : build, points };
			}),
	};
}

// The spells and effects a build does not have: talents without points
export const knownWith = (data: ClassData, ranks: number[][]) => (id: number) => {
	const at = data.talentOf[id];
	return !at || ranks[at[0]][at[1]] > 0;
};
export const split = (ranks: number[][]) => ranks.map(sum).join('/');

export async function copy(text: string) {
	try {
		await navigator.clipboard.writeText(text);
		return true;
	} catch {
		return false;
	}
}
