// Azeroth in one piece, to move around in. Moving it: lib/map/view.ts; its picture: tiles.ts; what is on it: scene.ts.
// Only the zone in the middle has its resources, quests and services loaded and drawn. The view lives in the address (?at=x,y,zoom&node=…; ?zone=… opens a
// zone, ?go=map,x,y&as=name a point of it and ?route=id one of the shared routes), so it can be shared; the last one, the filters and the visitor's own marks stay in this browser.
import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import data from '../../data/gather.json';
import geo from '../../data/world-map.json';
import { between, check, DRAFT, encode, FEWEST, length, MAX, SPEED, type Shared } from '../../lib/farm';
import { get as saved } from '../../lib/mine';
import { plan, type XY } from '../../lib/route';
import { percent, tomtom } from '../../lib/waypoint';
import { FROM, GLYPHS, POINTS_FROM, Painter, QUEST_TINTS, QUEST_TYPES, TINTS, fromZone, inZone, rectOf, shapes, zoneAt, type Layer, type Mark, type QuestType, type Scene, type Shape } from '../../lib/map/scene';
import { Tiles } from '../../lib/map/tiles';
import { MapView, type View } from '../../lib/map/view';
import { T, TRADES, type Lang } from './WorldMap.text';
import './WorldMap.css';

type Kind = 'ore' | 'herb' | 'fish' | 'treasure';
type Names = [en: string, es: string];
interface Zone {
	name: Names;
	side: string;
	levels: [number, number] | null;
	count: Record<string, number>;
	doors: [key: string, x: number, y: number][];
	yards: [wide: number, high: number];
}
interface Node {
	kind: Kind;
	name: Names;
	skill: number;
	icon: number;
	loot: [item: number, percent: number][];
}
export interface Door {
	name: string;
	url: string;
	levels: [number, number];
}
type Quest = [name: string, url: string, level: number, note: string, type: QuestType];
interface Places {
	fly: [id: number, x: number, y: number, side: string, name: string][];
	hops: [from: number, to: number, yards: number][];
	ships: [x: number, y: number, x2: number, y2: number, seconds: number, kind: 'boat' | 'zeppelin', from: string, to: string][];
}
type Served = [what: string, x: number, y: number, side: string, name: string, trade: string];
type Town = [name: string, x: number, y: number];
type Pin = { x: number; y: number; name: string };
// the route on the map, in its zone's own measures (lib/farm.ts)
interface Way {
	map: string;
	name: string;
	note: string;
	nodes: number[]; // none on one drawn by hand: passes() says which it goes by
	stops: number[];
	planned?: boolean; // by the site, past what is shown: it goes when that changes
	drawn?: boolean; // by hand from nothing: each stop comes after the last one
	edit?: boolean; // a tap puts or takes a stop
	id?: string; // a shared one, and whose
	by?: string;
}
type Card =
	| { kind: 'mark'; x: number; y: number; mark: Mark }
	| { kind: 'node'; x: number; y: number; node: string; zone: string }
	| { kind: 'spot'; x: number; y: number; name: string };
interface Found {
	id: string;
	name: string;
	note: string;
	go: () => void;
}

const zones = data.zones as unknown as Record<string, Zone>;
const nodes = data.nodes as unknown as Record<string, Node>;
const items = data.items as unknown as Record<string, [en: string, es: string, icon: number]>;
const KINDS: Kind[] = ['ore', 'herb', 'treasure', 'fish'];
// each kind has its stretch of the colour wheel, shared out among its resources
const HUES: Record<Kind, [from: number, to: number]> = { ore: [8, 50], herb: [85, 165], treasure: [275, 335], fish: [190, 230] };
const LAYERS: Exclude<Layer, 'pin'>[] = ['quest', 'door', 'fly', 'ship', 'inn', 'bank', 'auction', 'stable', 'trainer', 'spirit'];
const SERVED: Record<string, Layer> = { i: 'inn', b: 'bank', a: 'auction', s: 'stable', t: 'trainer', h: 'spirit' };
const placed = Object.keys(nodes).filter((n) => Object.values(zones).some((z) => z.count[n]));
const total = (z: Zone) => Object.values(z.count).reduce((a, b) => a + b, 0);
const richest = (node: string) => Object.keys(zones).filter((z) => zones[z].count[node]).sort((a, b) => zones[b].count[node] - zones[a].count[node]);
const plain = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const COLOR: Record<string, string> = {};
for (const kind of KINDS) {
	const ids = placed.filter((n) => nodes[n].kind === kind);
	const [from, to] = HUES[kind];
	ids.forEach((n, i) => (COLOR[n] = `hsl(${Math.round(from + ((to - from) * (i + 0.5)) / ids.length)} 90% ${i % 2 ? 74 : 58}%)`));
}
const ICON = Object.fromEntries(placed.map((n) => [n, nodes[n].icon]));

// what stays in the browser; it may be full or blocked, and the map works all the same
const load = <V,>(key: string, or: V): V => {
	try {
		return (JSON.parse(localStorage.getItem(key) ?? 'null') as V) ?? or;
	} catch {
		return or;
	}
};
const save = (key: string, value: unknown) => {
	try {
		localStorage.setItem(key, JSON.stringify(value));
	} catch {}
};
const flip = <V,>(set: Set<V>, v: V, on: boolean) => {
	const next = new Set(set);
	on ? next.add(v) : next.delete(v);
	return next;
};
interface Kept {
	at?: View;
	off: string[];
	layers: Layer[];
	side: '' | 'A' | 'H';
	noQuests?: QuestType[]; // the types left out
}

// the game's colours: red is too much for you, grey is long behind you
function levelColor(levels: [number, number] | null, level: number) {
	if (!levels || !level) return '#f2c467';
	const [lo, hi] = levels;
	if (level < lo) return lo - level > 4 ? '#ff5147' : '#ff9a3d';
	return level <= hi ? '#ffe14a' : level - hi > 8 ? '#b4b4bd' : '#5fdc6a';
}

export default function WorldMap({ lang, doors, classes }: { lang: Lang; doors: Record<string, Door>; classes: Record<string, string> }) {
	const t = T[lang];
	const l = lang === 'es' ? 1 : 0;
	const [node, setNode] = useState('');
	const [off, setOff] = useState(() => new Set(placed.filter((n) => nodes[n].kind === 'fish')));
	const [layers, setLayers] = useState<Set<Layer>>(() => new Set(['quest', 'door', 'fly', 'ship']));
	const [noQuests, setNoQuests] = useState<Set<QuestType>>(() => new Set());
	const [side, setSide] = useState<Kept['side']>('');
	const [level, setLevel] = useState(0);
	const [pins, setPins] = useState<Pin[]>([]);
	const [places, setPlaces] = useState<Places | null>(null);
	const [served, setServed] = useState<Served[] | null>(null);
	const [towns, setTowns] = useState<Town[] | null>(null);
	const [points, setPoints] = useState<Record<string, Record<string, number[]>>>({}); // by zone, as they are visited
	const [mine, setMine] = useState<Record<string, Record<string, number[]>>>({}); // by zone, brought from Gather Radar
	const [quests, setQuests] = useState<Record<string, Mark[]>>({});
	const [here, setHere] = useState('');
	const [near, setNear] = useState(false); // near enough to see what is on the ground
	const [over, setOver] = useState('');
	const [hot, setHot] = useState('');
	const [tip, setTip] = useState<{ x: number; y: number; left: boolean; lines: string[] } | null>(null);
	const [card, setCard] = useState<Card | null>(null);
	const [route, setRoute] = useState<Way | null>(null);
	const [sending, setSending] = useState(false);
	const [said, setSaid] = useState('');
	const [failed, setFailed] = useState<string[]>([]); // what could not be fetched, until it can
	const [open, setOpen] = useState(false); // the panel on a phone
	const [ready, setReady] = useState(false);

	const root = useRef<HTMLDivElement>(null);
	const canvas = useRef<HTMLCanvasElement>(null);
	const panel = useRef<HTMLElement>(null);
	const box = useRef<HTMLDivElement>(null);
	const cross = useRef<HTMLElement>(null);
	const map = useRef<MapView>(null);
	const list = useRef<Shape[]>([]);
	const scene = useRef<Scene>(null!);

	// --- names ---
	// "Lakeshire, Redridge": the town is as the game's English client has it, the zone in the visitor's language
	const local = (name: string) => {
		const at = name.lastIndexOf(', ');
		const zone = at > 0 && Object.values(zones).find((z) => z.name[0].replace(/^The /, '').startsWith(name.slice(at + 2).replace(/^The /, '')));
		return zone ? `${name.slice(0, at)}, ${zone.name[l]}` : name;
	};
	const span = (z: [number, number] | null) => (z ? z.join('–') : '');

	// --- what is on the map ---
	const shown = useMemo(() => new Set(node ? [node] : placed.filter((n) => !off.has(n))), [node, off]);
	const area = near ? here : ''; // the zone whose things are loaded and drawn
	const gates = useMemo(() => {
		const out: Mark[] = [];
		for (const [id, z] of Object.entries(zones))
			for (const [key, px, py] of z.doors) {
				if (!doors[key]) continue;
				let [x, y] = fromZone(id, px, py);
				while (out.some((o) => Math.hypot(o.x - x, o.y - y) < 2.2)) x += 2.4; // the wings of one place, side by side
				out.push({ kind: 'door', x, y, name: doors[key].name, data: doors[key] });
			}
		return out;
	}, []);
	const marks = useMemo(() => {
		const mine = (m: Mark) => !side || (m.side !== 'A' && m.side !== 'H') || m.side === side;
		const all: Mark[] = [];
		const flights: Mark[] = [];
		const [x0, y0, x1, y1] = list.current.find((z) => z.id === area)?.box ?? [0, 0, 0, 0];
		for (const [what, x, y, s, name, trade] of served ?? []) if (x > x0 && x < x1 && y > y0 && y < y1) all.push({ kind: SERVED[what], x, y, side: s, name, data: trade });
		if (places) {
			for (const [x, y, x2, y2, seconds, kind, from, to] of places.ships) {
				all.push({ kind: 'ship', x, y, name: from, data: { to: [x2, y2], name: to, seconds, kind } });
				all.push({ kind: 'ship', x: x2, y: y2, name: to, data: { to: [x, y], name: from, seconds, kind } });
			}
			for (const [id, x, y, s, name] of places.fly) flights.push({ kind: 'fly', x, y, side: s, name, data: id });
		}
		// the quests on offer at your level and not long outgrown, of the types asked for
		const fit = (quests[area] ?? []).flatMap((m) => {
			const open = (m.data as Quest[]).filter((q) => !noQuests.has(q[4]) && (!level || (q[2] <= level && q[2] >= level - 12)));
			return open.length ? [{ ...m, data: open, types: QUEST_TYPES.filter((type) => open.some((q) => q[4] === type)) }] : [];
		});
		return [...all, ...fit, ...flights, ...gates].filter((m) => layers.has(m.kind) && mine(m)).concat(pins.map((p) => ({ kind: 'pin', ...p })));
	}, [places, served, quests, area, layers, noQuests, side, level, pins]);
	// the site's spots and yours together
	const withMine = (zone: string) => {
		const site = points[zone] ?? (zone && !total(zones[zone]) ? {} : undefined);
		return site && mine[zone] ? { ...site, ...Object.fromEntries(Object.entries(mine[zone]).map(([n, p]) => [n, [...(site[n] ?? []), ...p]])) } : site;
	};
	const ground = useMemo(() => withMine(area), [points, mine, area]);
	const count = (zone: string, n: string) => (zones[zone].count[n] ?? 0) + (mine[zone]?.[n]?.length ?? 0) / 2;
	const lines = useMemo((): Scene['lines'] => {
		if (card?.kind !== 'mark' || !places) return [];
		if (card.mark.kind === 'ship') return [[card.x, card.y, ...(card.mark.data as { to: [number, number] }).to]];
		if (card.mark.kind !== 'fly') return [];
		return hopsFrom(card.mark).map((f) => [card.x, card.y, f[1], f[2]]);
	}, [card, places]);
	function hopsFrom(m: Mark) {
		const to = new Set(places!.hops.filter((h) => h[0] === m.data).map((h) => h[1]));
		return places!.fly.filter((f) => to.has(f[0])).sort((a, b) => a[4].localeCompare(b[4]));
	}
	const labels = useMemo(
		() => Object.fromEntries(Object.entries(zones).map(([id, z]) => [id, node ? { name: z.name[l], levels: z.count[node] ? `× ${z.count[node]}` : '', color: '#fff' } : { name: z.name[l], levels: span(z.levels), color: levelColor(z.levels, level) }])),
		[level, node],
	);
	const suits = (z: string) => !!level && !!zones[z].levels && zones[z].levels![0] <= level && level <= zones[z].levels![1];
	const heat = useMemo(() => node ? Object.fromEntries(richest(node).map((z, _, all) => [z, zones[z].count[node] / zones[all[0]].count[node]])) : Object.fromEntries(Object.keys(zones).filter(suits).map((z) => [z, 0.4])), [node, level]);
	const trail = useMemo(() => route && Array.from({ length: route.stops.length / 2 }, (_, i) => fromZone(route.map, route.stops[i * 2] / 100, route.stops[i * 2 + 1] / 100)), [route]);
	scene.current = { labels, here: area, over, points: ground, mine: mine[area], nodes: shown, alone: !!node, heat, hot, color: COLOR, icon: ICON, marks, card, lines, route: trail };
	useEffect(() => map.current?.redraw());

	// --- the map itself, once ---
	const tapped = useRef(false); // the card comes from a tap on the map, not from a flight to it
	const stopAt = useRef<((px: number, py: number, reach: number) => void) | null>(null); // while a route is being changed
	const act = useRef({ tap: (_x: number, _y: number, _r: number) => {}, hover: (_x: number, _y: number) => {} });
	useEffect(() => {
		list.current = shapes();
		const kept = load<Kept | null>('pa-map', null);
		if (kept) {
			setOff(new Set(kept.off));
			setLayers(new Set(kept.layers));
			setSide(kept.side);
			setNoQuests(new Set(kept.noQuests));
		}
		const read = () => setMine(saved('gr')?.nodes ?? {});
		read();
		addEventListener('pa-mine', read); // the account's come after the page
		const mine = Number(localStorage.getItem('pa-level')) || 0;
		setLevel(mine);
		setPins(load<Pin[]>('pa-pins', []));

		const m: { current?: MapView } = {};
		const redraw = () => m.current?.redraw();
		const painter = new Painter(list.current, getComputedStyle(root.current!).getPropertyValue('--display') || 'serif', redraw);
		const tiles = new Tiles('/world/tiles', geo.tiles, 510 / 16, redraw);
		const wide = matchMedia('(min-width: 50.0625rem)');
		// measured when it changes, not every frame; the sheet of a phone counts as it is when closed
		const side = { w: panel.current!.offsetWidth, h: panel.current!.offsetHeight };
		const sized = new ResizeObserver(() => {
			const p = panel.current!;
			if (!p.hasAttribute('data-open')) Object.assign(side, { w: p.offsetWidth, h: p.offsetHeight });
			redraw();
		});
		sized.observe(panel.current!);
		const view = new MapView(canvas.current!, {
			size: geo.size as [number, number],
			max: 24, // half again over the picture: beyond, it is a blur
			covered: () => (wide.matches ? [side.w + 12, 0] : [0, side.h]),
			draw: (ctx, v) => {
				ctx.fillStyle = '#0d1420';
				ctx.fillRect(0, 0, v.w, v.h);
				tiles.draw(ctx, v);
				ctx.fillStyle = 'rgb(11 9 16 / 0.2)'; // the picture steps back, the marks come forward
				ctx.fillRect(0, 0, v.w, v.h);
				painter.draw(ctx, v, scene.current);
				const c = scene.current.card;
				if (c && box.current) {
					const [x, y] = v.px(c.x, c.y);
					box.current.style.setProperty('--x', `${Math.round(x)}px`);
					box.current.style.setProperty('--y', `${Math.round(y)}px`);
					box.current.toggleAttribute('data-below', y < box.current.offsetHeight + 40);
				}
			},
			rest: (v) => {
				cross.current!.style.translate = `calc(${view.cx}px - 50%) calc(${view.cy}px - 50%)`;
				setHere(zoneAt(list.current, v.x, v.y));
				setNear(v.s >= POINTS_FROM);
				setResting({ ...v });
			},
			tap: (...a) => act.current.tap(...a),
			hover: (...a) => act.current.hover(...a),
			leave: () => (setTip(null), setOver('')),
		});
		m.current = map.current = view;
		act.current.tap = (px, py, reach) => {
			if (stopAt.current) return stopAt.current(px, py, reach);
			tapped.current = true;
			const mark = painter.hit(px, py, reach);
			if (mark) return setCard({ kind: 'mark', x: mark.x, y: mark.y, mark });
			const p = painter.point(view, scene.current, px, py, reach);
			if (p) return setCard({ kind: 'node', ...p });
			const [x, y] = view.at(px, py);
			const zone = zoneAt(list.current, x, y);
			if (scene.current.card) return setCard(null);
			if (!zone) return;
			if (zone !== scene.current.here) return view.fly(viewOf(zone));
			setCard({ kind: 'spot', x, y, name: '' });
		};
		act.current.hover = (px, py) => {
			if (stopAt.current) return (canvas.current!.style.cursor = 'crosshair'), setTip(null), setOver('');
			const mark = painter.hit(px, py, 0);
			const p = mark ? null : painter.point(view, scene.current, px, py, 9);
			const [x, y] = view.at(px, py);
			const zone = zoneAt(list.current, x, y);
			canvas.current!.style.cursor = mark || p || (zone && zone !== scene.current.here) ? 'pointer' : '';
			setOver(zone !== scene.current.here && !mark ? zone : '');
			const at = p ?? mark;
			if (!at) return setTip(null);
			const [a, b] = view.px(at.x, at.y);
			const next = { x: a, y: b, left: a > view.w - 260, lines: p ? [nodes[p.node].name[l], inZone(p.zone, p.x, p.y).map(percent).join(', ')] : [titleOf(mark!), underOf(mark!)] };
			setTip((old) => (old && old.x === a && old.y === b && old.lines[0] === next.lines[0] ? old : next)); // the same one: nothing to render
		};

		// where to start: the address, the last visit, the zone for your level, or the whole world
		const q = new URLSearchParams(location.search);
		const n = placed.includes(q.get('node') ?? '') ? q.get('node')! : '';
		const at = (q.get('at') ?? '').split(',').map(Number);
		const zone = q.get('zone') ?? '';
		setNode(n);
		const [to, gx, gy] = (q.get('go') ?? '').split(',').map(Number); // a point someone links to: its zone's map and %
		if (rectOf(String(to)) && gx >= 0 && gx <= 100 && gy >= 0 && gy <= 100) {
			const [x, y] = fromZone(String(to), gx, gy);
			view.set({ x, y, s: 9 });
			setCard({ kind: 'spot', x, y, name: (q.get('as') ?? '').slice(0, 80) });
		} else if (at.length === 3 && at.every(Number.isFinite)) view.set({ x: at[0], y: at[1], s: at[2] });
		else if (rectOf(zone)) view.set(viewOf(zone));
		else if (n) view.set(viewOf(richest(n)[0]));
		else if (kept?.at) view.set(kept.at);
		else view.set(view.fit([0, 0, ...(geo.size as [number, number])], 1));
		// a route: one being made, kept in this browser, or a shared one
		const put = (r: Way) => {
			setRoute(r);
			setOff((o) => new Set([...o].filter((n) => !r.nodes.includes(+n)))); // what it goes by is seen, fish too
			if (at.length !== 3) view.set(viewOf(r.map));
		};
		const draft = q.has('draft') && load<Way | null>(DRAFT, null);
		const good = draft && zones[draft.map] && (draft.drawn || check(draft)) && draft;
		if (good) put({ ...good, map: String(good.map), note: good.note ?? '' });
		const id = q.get('route');
		if (id)
			fetch(`/api/routes?id=${encodeURIComponent(id)}`)
				.then((r) => r.json())
				.then(({ routes: [r] }: { routes: Shared[] }) => (r && zones[r.map] ? put({ ...r, map: String(r.map) }) : say(t.gone)))
				.catch(() => say(t.gone));
		setReady(true);

		get<Places>('/world/places.json', setPlaces);
		return () => (removeEventListener('pa-mine', read), sized.disconnect(), view.destroy());
	}, []);

	// --- what is fetched, when it is needed ---
	const asked = useRef(new Set<string>());
	const get = <V,>(url: string, set: (v: V) => void) => {
		if (asked.current.has(url)) return;
		asked.current.add(url);
		fetch(url)
			.then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
			.then((v) => (set(v), setFailed((f) => f.filter((u) => u !== url))))
			.catch(() => (setFailed((f) => [...f.filter((u) => u !== url), url]), setTimeout(() => (asked.current.delete(url), get(url, set)), 6000)));
	};
	useEffect(() => {
		if (area && total(zones[area]) && shown.size) get<Record<string, number[]>>(`/world/nodes/${area}.json`, (p) => setPoints((all) => ({ ...all, [area]: p })));
	}, [area, shown]);
	useEffect(() => {
		if (!area || !layers.has('quest')) return;
		get<[number, number, string, string, ...Quest[]][]>(`/world/quests/${lang}/${area}.json`, (givers) =>
			setQuests((all) => ({
				...all,
				[area]: givers.map(([px, py, s, name, ...list]) => {
					const [x, y] = fromZone(area, px, py);
					return { kind: 'quest', x, y, side: s, name, data: list };
				}),
			})),
		);
	}, [area, layers]);
	useEffect(() => {
		if (area && Object.values(SERVED).some((k) => layers.has(k))) get<Served[]>('/world/served.json', setServed);
	}, [area, layers]);

	// --- what is kept ---
	const [resting, setResting] = useState<View | null>(null);
	const own = !!route && !route.id && !route.planned; // the work of the visitor: it survives a reload and the sign-in
	useEffect(() => {
		if (!resting) return;
		const at = [resting.x.toFixed(1), resting.y.toFixed(1), resting.s.toFixed(2)].join(',');
		history.replaceState(history.state, '', `?at=${at}${node && `&node=${node}`}${route?.id ? `&route=${route.id}` : own ? '&draft=1' : ''}`);
	}, [resting, node, route?.id, own]);
	useEffect(() => {
		if (own) save(DRAFT, route);
	}, [route]);
	useEffect(() => {
		if (ready) save('pa-map', { at: resting ?? undefined, off: [...off], layers: [...layers], side, noQuests: [...noQuests] } satisfies Kept);
	}, [ready, resting, off, layers, side, noQuests]);
	const keepPins = (p: Pin[]) => (setPins(p), save('pa-pins', p));
	const levelTo = (n: number) => {
		n = Math.min(Math.max(Math.trunc(n) || 0, 0), 60);
		setLevel(n);
		if (n) save('pa-level', n); // the home's
	};

	useEffect(() => setRoute((r) => (r?.planned ? null : r)), [node, off]); // it was planned past what was on the map
	useEffect(() => {
		if (!card) return;
		const m = map.current!;
		if (tapped.current && phone() && m.px(card.x, card.y)[1] > m.h - box.current!.offsetHeight - 24) show(card.x, card.y, m.view.s);
		tapped.current = false;
		const esc = (e: KeyboardEvent) => e.key === 'Escape' && (setCard(null), canvas.current?.focus());
		addEventListener('keydown', esc);
		return () => removeEventListener('keydown', esc);
	}, [card]);

	// --- moving there ---
	const viewOf = (zone: string) => {
		const shape = list.current.find((z) => z.id === zone);
		const [x0, y0, x1, y1] = shape?.box ?? [0, 0, 0, 0];
		const v = map.current!.fit(shape ? [x0, y0, x1 - x0, y1 - y0] : rectOf(zone));
		return { ...v, s: Math.max(v.s, POINTS_FROM + 0.1) }; // a big zone on a phone does not fit, but its resources show
	};
	const flyTo = (zone: string) => (setOpen(false), setCard(null), map.current!.fly(viewOf(zone)));
	const flyMark = (mark: Mark, s = 9) => {
		setOpen(false);
		setCard({ kind: 'mark', x: mark.x, y: mark.y, mark });
		show(mark.x, mark.y, Math.max(s, FROM[mark.kind]));
	};
	// on a phone its card is a sheet over the lower part: the spot goes to what is left above
	const phone = () => !matchMedia('(min-width: 50.0625rem)').matches;
	const show = (x: number, y: number, s: number) => map.current!.fly({ x, y: y + (phone() ? (map.current!.h * 0.2) / s : 0), s });
	const look = (n: string) => {
		setNode(n);
		setCard(null);
		if (n && !(here && count(here, n))) flyTo(richest(n)[0]);
	};
	const everything = () => (look(''), canvas.current?.focus({ preventScroll: true })); // the button pressed goes away
	const toggle = (ids: string[], on: boolean) =>
		setOff((o) => {
			const next = new Set(o);
			for (const n of ids) on ? next.delete(n) : next.add(n);
			return next;
		});

	// --- texts of a mark ---
	const titleOf = (m: Mark) => (m.kind === 'pin' ? m.name || t.pin : local(m.name));
	const underOf = (m: Mark): string => {
		if (m.kind === 'door') return `${t.level} ${(m.data as Door).levels[0] === 60 ? 60 : span((m.data as Door).levels)}`;
		if (m.kind === 'quest') return `${t.quests((m.data as Quest[]).length)}: ${m.types!.map((type) => t.questType[type].toLowerCase()).join(' / ')}`;
		if (m.kind === 'trainer') return `${t.one.trainer}: ${classes[m.data as string] ?? TRADES[m.data as string]?.[l] ?? m.data}`;
		if (m.kind === 'ship') return t[(m.data as { kind: 'boat' | 'zeppelin' }).kind](local((m.data as { name: string }).name));
		return m.kind === 'pin' ? t.mine : t.one[m.kind];
	};

	// --- the search ---
	const [query, setQuery] = useState('');
	const [pick, setPick] = useState(0);
	const [asking, setAsking] = useState(false);
	const index = useMemo((): (Found & { key: string })[] => {
		const all: Found[] = [
			...Object.keys(zones).map((z) => ({ id: `z${z}`, name: zones[z].name[l], note: [t.zone, span(zones[z].levels)].filter(Boolean).join(' '), go: () => flyTo(z) })),
			...placed.map((n) => ({ id: `n${n}`, name: nodes[n].name[l], note: t.kinds[nodes[n].kind], go: () => (setNode(n), flyTo(richest(n)[0])) })),
			...gates.map((g, i) => ({ id: `d${i}`, name: g.name, note: t.layers.door, go: () => (setLayers((s) => new Set(s).add('door')), flyMark(g)) })),
			...(places?.fly ?? []).map((f) => ({ id: `f${f[0]}`, name: local(f[4]), note: t.layers.fly, go: () => (setLayers((s) => new Set(s).add('fly')), flyMark({ kind: 'fly', x: f[1], y: f[2], side: f[3], name: f[4], data: f[0] })) })),
			...(towns ?? []).map(([name, x, y]) => ({ id: `t${name}`, name, note: t.place, go: () => (setOpen(false), setCard({ kind: 'spot', x, y, name }), show(x, y, 10)) })),
		];
		return all.map((f) => ({ ...f, key: plain(f.name) }));
	}, [places, towns]);
	const found = useMemo(() => {
		const q = plain(query.trim());
		if (!q) return [];
		return index
			.flatMap((f) => {
				const at = f.key.indexOf(q);
				return at < 0 ? [] : [{ f, rank: at === 0 ? 0 : f.key[at - 1] === ' ' ? 1 : 2 }];
			})
			.sort((a, b) => a.rank - b.rank || a.f.name.length - b.f.name.length)
			.slice(0, 9)
			.map((r) => r.f);
	}, [query, index]);
	const choose = (f?: Found) => {
		if (!f) return;
		setQuery('');
		setAsking(false);
		f.go();
	};

	// --- a route past what is shown in the zone in the middle ---
	const zone = zones[area];
	const loaded = withMine(here);
	const counted = zone ? [...shown].reduce((sum, n) => sum + count(here, n), 0) : 0;
	const yours = zone ? [...shown].reduce((sum, n) => sum + (mine[here]?.[n]?.length ?? 0) / 2, 0) : 0;
	const makeRoute = () => {
		const [w, h] = zone!.yards;
		const at: XY[] = [];
		for (const n of shown) for (let i = 0, p = loaded![n] ?? []; i < p.length; i += 2) at.push([(p[i] / 1000) * w, (p[i + 1] / 1000) * h]);
		const r = plan(at);
		setRoute({ map: here, name: node ? nodes[node].name[l] : '', note: '', nodes: [...shown].filter((n) => loaded![n]?.length).slice(0, MAX.nodes).map(Number), stops: r.stops.flatMap(([x, y]) => [Math.round((x / w) * 10000), Math.round((y / h) * 10000)]), planned: true });
		map.current!.fly(viewOf(here));
	};
	const drawRoute = () => (setCard(null), setOpen(false), setRoute({ map: here, name: '', note: '', nodes: [], stops: [], drawn: true, edit: true }));
	// once changed it is the visitor's own, whoever made it
	const changeRoute = () => (setCard(null), setOpen(false), setRoute((r) => r && { ...r, id: undefined, by: undefined, planned: undefined, edit: true }));
	const endChange = () => (setOpen(true), setRoute((r) => (r?.stops.length ? { ...r, edit: false } : null)));
	const yards = route ? length(route.stops, zones[route.map].yards) : 0;
	const minutes = (speed: number) => Math.max(1, Math.round(yards / speed / 60));
	stopAt.current = route?.edit
		? (px, py, reach) => {
				const m = map.current!;
				const hit = trail!.findIndex(([x, y]) => Math.hypot(m.px(x, y)[0] - px, m.px(x, y)[1] - py) <= 10 + reach);
				if (hit >= 0) return setRoute({ ...route, stops: route.stops.toSpliced(hit * 2, 2) });
				const [x, y] = inZone(route.map, ...m.at(px, py)).map((n) => Math.round(n * 100));
				if (x < 0 || y < 0 || x > 10000 || y > 10000) return say(t.outside(zones[route.map].name[l]));
				if (route.stops.length >= MAX.stops * 2) return say(t.fullRoute(MAX.stops));
				setRoute({ ...route, stops: route.stops.toSpliced(route.drawn ? route.stops.length : between(route.stops, x, y, zones[route.map].yards) * 2, 0, x, y) });
			}
		: null;
	// what a route goes by: said by who planned it, or the shown resources with a spot 60 yards from one of its stops
	const passes = (r: Way) => {
		if (r.nodes.length) return r.nodes;
		const [w, h] = zones[r.map].yards;
		const spots = withMine(r.map) ?? {};
		const by = (n: string) => spots[n]?.some((x, i, p) => i % 2 === 0 && r.stops.some((a, j) => j % 2 === 0 && Math.hypot(((x * 10 - a) / 10000) * w, ((p[i + 1] * 10 - r.stops[j + 1]) / 10000) * h) <= 60));
		return [...shown].filter(by).slice(0, MAX.nodes).map(Number);
	};
	const farm = (r: Way) => ({ map: +r.map, nodes: passes(r), name: r.name || t.route, stops: r.stops });
	const publish = async (e: React.FormEvent) => {
		e.preventDefault();
		setSending(true);
		const a = await fetch('/api/routes', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ...farm(route!), note: route!.note }) }).catch(() => null);
		const p = lang === 'es' ? '/es' : '';
		if (a?.status === 401) {
			save(DRAFT, { ...route, planned: undefined });
			return location.assign(`${p}/login/?next=${encodeURIComponent(`${p}/tools/map/?draft=1`)}`);
		}
		const j = await a?.json().catch(() => null);
		if (a?.ok) {
			localStorage.removeItem(DRAFT);
			return location.assign(`${p}/tools/routes/?id=${j.id}`);
		}
		setSending(false);
		say(a?.status === 409 ? t.sameRoute : a?.status === 429 ? t.enoughRoutes : t.notSent, 6000);
	};

	const saying = useRef(0);
	const say = (text: string, ms = 2500) => {
		setSaid(text);
		clearTimeout(saying.current);
		saying.current = window.setTimeout(() => setSaid(''), ms);
	};
	const copy = async (text: string) => {
		const ok = await Promise.resolve().then(() => navigator.clipboard.writeText(text)).then(() => true, () => false);
		say(ok ? t.copied : t.copyFailed);
	};
	const way = (x: number, y: number, label: string) => {
		const z = zoneAt(list.current, x, y);
		if (!z) return '';
		const [a, b] = inZone(z, x, y);
		return tomtom({ mapID: +z, x: a, y: b, label });
	};
	const whole = () => (document.fullscreenElement ? document.exitFullscreen() : root.current!.requestFullscreen?.())?.catch(() => {});

	const info = node ? nodes[node] : undefined;
	const Glyph = ({ kind }: { kind: Layer }) => (
		<svg viewBox="0 0 24 24" aria-hidden="true"><path d={GLYPHS[kind]} fill={TINTS[kind]} fillRule="evenodd" /></svg>
	);
	const Dot = ({ type }: { type: QuestType }) => <svg className="wmap-dot" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11" fill={QUEST_TINTS[type]} /><path d={GLYPHS.quest} fill="#0b0910" transform="translate(2.4 2.4) scale(.8)" /></svg>;
	const forYou = Object.keys(zones).filter(suits).sort((a, b) => total(zones[b]) - total(zones[a])).slice(0, 6);

	const cardBody = () => {
		if (!card) return null;
		const z = zoneAt(list.current, card.x, card.y);
		const where = z ? `${zones[z].name[l]} ${inZone(z, card.x, card.y).map(percent).join(', ')}` : '';
		const mark = card.kind === 'mark' ? card.mark : null;
		const name = mark ? titleOf(mark) : card.kind === 'node' ? nodes[card.node].name[l] : (card as Pin).name || t.spot;
		const line = way(card.x, card.y, name);
		const ship = mark?.kind === 'ship' ? (mark.data as { to: [number, number]; name: string; seconds: number; kind: 'boat' | 'zeppelin' }) : null;
		return (
			<>
				<header>
					{card.kind === 'node' ? <img src={`/icons/${nodes[card.node].icon}.webp`} alt="" width="32" height="32" /> : <Glyph kind={mark?.kind ?? 'pin'} />}
					<div>
						<h2>{name}</h2>
						{mark && <p>{underOf(mark)}</p>}
						<p className="wmap-where">{where}</p>
					</div>
					<button type="button" className="wmap-x" onClick={() => setCard(null)} aria-label={t.close}>×</button>
				</header>
				{card.kind === 'node' && (
					<>
						{nodes[card.node].loot.length > 0 && <Loot of={nodes[card.node]} l={l} lang={lang} most={4} />}
						{node === card.node ? <button type="button" onClick={everything}>{t.back}</button> : <button type="button" onClick={() => look(card.node)}>{t.only}</button>}
					</>
				)}
				{mark?.kind === 'door' && <a className="wmap-go" href={(mark.data as Door).url}>{t.openDoor}</a>}
				{mark?.kind === 'quest' && (
					<ul className="wmap-quests">
						{(mark.data as Quest[]).map(([q, url, lvl, note, type]) => <li key={url}><Dot type={type} /><a href={url}>{q}</a><span>{lvl > 0 && `${t.level} ${lvl}. `}{t.questType[type]}{note && `: ${note}`}</span></li>)}
					</ul>
				)}
				{mark?.kind === 'fly' && places && (
					<>
						<h3>{t.fliesTo}</h3>
						<ul className="wmap-hops">
							{hopsFrom(mark).map((f) => <li key={f[0]}><button type="button" onClick={() => flyMark({ kind: 'fly', x: f[1], y: f[2], side: f[3], name: f[4], data: f[0] })}>{local(f[4])}</button></li>)}
						</ul>
					</>
				)}
				{ship && (
					<>
						<p>{t.trip(Math.round(ship.seconds / 60))}</p>
						<button type="button" className="wmap-go" onClick={() => flyMark({ kind: 'ship', x: ship.to[0], y: ship.to[1], name: ship.name, data: { ...ship, to: [card.x, card.y], name: mark!.name } })}>{t.across}</button>
					</>
				)}
				<div className="wmap-acts">
					{mark?.kind === 'pin' ? (
						<button type="button" onClick={() => (keepPins(pins.filter((p) => p.x !== mark.x || p.y !== mark.y)), setCard(null))}>{t.unpin}</button>
					) : (
						<form onSubmit={(e) => {
							e.preventDefault();
							const text = String(new FormData(e.currentTarget).get('name') ?? '').trim() || name;
							const pin = { x: card.x, y: card.y, name: text };
							keepPins([...pins.filter((p) => p.x !== card.x || p.y !== card.y), pin]);
							setCard({ kind: 'mark', x: card.x, y: card.y, mark: { kind: 'pin', ...pin } });
						}}>
							{card.kind === 'spot' && <input name="name" maxLength={60} placeholder={t.pinName} aria-label={t.pinName} defaultValue={card.name} />}
							<button type="submit">{t.keep}</button>
						</form>
					)}
					{line && <button type="button" onClick={() => copy(line)}>{t.copyWay}</button>}
				</div>
			</>
		);
	};

	return (
		<div className="wmap" ref={root}>
			<canvas ref={canvas} tabIndex={0} role="application" aria-label={t.map} aria-describedby="wmap-keys" />
			<p id="wmap-keys" hidden>{t.keys}</p>
			<i className="wmap-cross" ref={cross} aria-hidden="true" />
			{info && (
				<p className="wmap-only">
					<img src={`/icons/${info.icon}.webp`} alt="" width="28" height="28" />
					<span>{t.just} <b>{info.name[l]}</b></span>
					<button type="button" onClick={everything}>{t.all}</button>
				</p>
			)}
			{tip && !card && (
				<p className="wmap-tip" data-left={tip.left || undefined} style={{ left: tip.x, top: tip.y }} aria-hidden="true"><b>{tip.lines[0]}</b>{tip.lines[1]}</p>
			)}
			{card && <div className="wmap-card" ref={box} role="dialog" aria-label={t.about}>{cardBody()}</div>}

			<div className="wmap-tools">
				<button type="button" onClick={() => map.current!.zoom(1.8)} aria-label={t.zoomIn}>+</button>
				<button type="button" onClick={() => map.current!.zoom(1 / 1.8)} aria-label={t.zoomOut}>−</button>
				<button type="button" onClick={() => (setCard(null), map.current!.fly(map.current!.fit([0, 0, ...(geo.size as [number, number])], 1)))} aria-label={t.world} title={t.world}>
					<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Zm-9 9h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18" /></svg>
				</button>
				<button type="button" onClick={() => copy(location.href)} aria-label={t.share} title={t.share}>
					<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 14a4 4 0 0 0 6 0l4-4a4 4 0 0 0-6-6l-1 1M14 10a4 4 0 0 0-6 0l-4 4a4 4 0 0 0 6 6l1-1" /></svg>
				</button>
				<button type="button" className="wmap-full" onClick={whole} aria-label={t.full} title={t.full}>
					<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" /></svg>
				</button>
			</div>
			<p className="wmap-said" role="status">{said || (failed.length ? t.failed : '')}</p>

			<aside className="wmap-panel" ref={panel} data-open={open || undefined} aria-label={t.panel}>
				<div className="wmap-find">
					<input
						type="search" role="combobox" autoComplete="off" aria-label={t.search} placeholder={t.search} value={query}
						aria-expanded={asking && !!query.trim()} aria-controls="wmap-found" aria-autocomplete="list"
						aria-activedescendant={asking && found[pick] ? `wmap-${found[pick].id}` : undefined}
						onChange={(e) => (setQuery(e.target.value), setPick(0), setAsking(true))} onFocus={() => (setAsking(true), get<Town[]>('/world/towns.json', setTowns))} onBlur={() => setAsking(false)}
						onKeyDown={(e) => {
							const by = { ArrowDown: 1, ArrowUp: -1 }[e.key];
							if (by && found.length) (e.preventDefault(), setPick((pick + by + found.length) % found.length));
							else if (e.key === 'Enter') choose(found[pick]);
							else if (e.key === 'Escape') setQuery('');
						}}
					/>
					<ul id="wmap-found" role="listbox" aria-label={t.search} hidden={!asking || !query.trim()}>
						{found.map((f, i) => (
							<li key={f.id} id={`wmap-${f.id}`} role="option" aria-selected={i === pick} onPointerDown={(e) => e.preventDefault()} onClick={() => choose(f)}>{f.name}<span>{f.note}</span></li>
						))}
						{!found.length && <li role="option" aria-disabled="true" aria-selected="false">{t.nothing}</li>}
					</ul>
				</div>
				<div className="wmap-where-am">
					<div>
						<h2>{zone ? zone.name[l] : 'Azeroth'}</h2>
						<p role="status">
							{route?.edit ? `${t.tapStops} ${t.stops(route.stops.length / 2)}.` : !zone ? t.come : (
								<>
									{zone.levels && <b style={{ color: levelColor(zone.levels, level) }}>{t.level} {span(zone.levels)}</b>}
									{total(zone) || counted ? t.found(counted) : t.none}{yours > 0 && `. ${t.yours(yours)}`}
								</>
							)}
						</p>
					</div>
					<button type="button" className="wmap-more" aria-expanded={open} aria-controls="wmap-body" onClick={() => (route?.edit ? endChange() : setOpen(!open))}>{route?.edit ? t.done : open ? t.less : route ? t.route : t.more}</button>
				</div>

				<div className="wmap-body" id="wmap-body">
					{route ? (
						<section className="wmap-route">
							<h3>{route.name || t.route}: {zones[route.map].name[l]}</h3>
							{route.id && <p><a href={`${lang === 'es' ? '/es' : ''}/tools/routes/?id=${route.id}`}>{t.madeBy(route.by!)}</a></p>}
							<p>{t.stops(route.stops.length / 2)}, {yards.toLocaleString(lang)} {t.yards}. {t.times(minutes(SPEED.foot), minutes(SPEED.mount))} {t.straight}</p>
							{route.edit ? (
								<div className="wmap-acts"><button type="button" className="wmap-go" onClick={endChange}>{t.done}</button></div>
							) : (
								<>
									<div className="wmap-acts">
										{trail!.length >= FEWEST && <button type="button" className="wmap-go" onClick={() => copy(encode(farm(route)))}>{t.copyCode}</button>}
										<button type="button" onClick={() => copy(trail!.map((_, i) => tomtom({ mapID: +route.map, x: route.stops[i * 2] / 100, y: route.stops[i * 2 + 1] / 100, label: `${route.name || t.route} ${i + 1}` })).join('\n'))}>{t.copyRoute}</button>
										<button type="button" onClick={changeRoute}>{t.change}</button>
										<button type="button" onClick={() => setRoute(null)}>{t.clear}</button>
									</div>
									<p>{t.paste}</p>
									{!route.id && (trail!.length < FEWEST ? <p>{t.fewStops(FEWEST)}</p> : (
										<form className="wmap-publish" onSubmit={publish}>
											<h4>{t.publish}</h4>
											<label>{t.routeName}<input required minLength={3} maxLength={MAX.name} autoComplete="off" value={route.name} onChange={(e) => setRoute({ ...route, name: e.target.value })} /></label>
											<label>{t.routeNote}<textarea rows={3} maxLength={MAX.note} value={route.note} onChange={(e) => setRoute({ ...route, note: e.target.value })} /></label>
											<button type="submit" className="wmap-go" disabled={sending}>{sending ? t.sending : t.send}</button>
											<p>{t.account}</p>
										</form>
									))}
								</>
							)}
						</section>
					) : (
						zone && (
							<div className="wmap-acts">
								{(total(zone) > 0 || counted > 0) && <button type="button" className="wmap-go" onClick={makeRoute} disabled={!loaded || !counted}>{t.makeRoute}</button>}
								<button type="button" onClick={drawRoute}>{t.drawRoute}</button>
								<a className="wmap-link" href={`${lang === 'es' ? '/es' : ''}/tools/routes/?map=${here}`}>{t.routesHere}</a>
							</div>
						)
					)}

					{info && (
						<section>
							<h3 className="wmap-title"><img src={`/icons/${info.icon}.webp`} alt="" width="32" height="32" />{info.name[l]}</h3>
							<button type="button" onClick={everything}>{t.back}</button>
							{t.skill[info.kind] && <p>{t.skill[info.kind]}{info.skill > 0 && ` ${info.skill}`}</p>}
							{info.loot.length > 0 && <Loot of={info} l={l} lang={lang} />}
							<h4>{t.most}</h4>
							<ul className="wmap-most">
								{richest(node).slice(0, 8).map((z) => (
									<li key={z}><button type="button" aria-current={z === here || undefined} onClick={() => flyTo(z)}>{zones[z].name[l]} <small style={{ color: levelColor(zones[z].levels, level) }}>{span(zones[z].levels)}</small><span>{zones[z].count[node]}</span></button></li>
								))}
							</ul>
						</section>
					)}

					<section>
						<label className="wmap-level">{t.yourLevel}<input type="number" inputMode="numeric" min={1} max={60} placeholder="–" value={level || ''} onChange={(e) => levelTo(+e.target.value)} /></label>
						{forYou.length > 0 && (
							<p className="wmap-chips">{forYou.map((z) => <button key={z} type="button" onClick={() => flyTo(z)} onPointerEnter={() => setOver(z)} onPointerLeave={() => setOver('')}>{zones[z].name[l]}</button>)}</p>
						)}
						{!level && <p>{t.levelWhy}</p>}
						<div className="wmap-sides" role="group" aria-label={t.faction}>
							{(['', 'A', 'H'] as const).map((s) => <button key={s} type="button" aria-pressed={side === s} onClick={() => setSide(s)}>{t.sides[s || 'B']}</button>)}
						</div>
					</section>

					{pins.length > 0 && (
						<section>
							<h3>{t.pins}</h3>
							<ul className="wmap-most">
								{pins.map((p) => <li key={`${p.x},${p.y}`}><button type="button" onClick={() => flyMark({ kind: 'pin', ...p })}><Glyph kind="pin" />{p.name}</button></li>)}
							</ul>
							<button type="button" onClick={() => copy(pins.map((p) => way(p.x, p.y, p.name)).filter(Boolean).join('\n'))}>{t.copyPins}</button>
						</section>
					)}

					<section>
						<h3>{t.see}</h3>
						<div className="wmap-layers">
							{LAYERS.map((k) => (
								<Fragment key={k}>
									<label>
										<input type="checkbox" checked={layers.has(k)} onChange={(e) => setLayers(flip(layers, k, e.target.checked))} />
										<Glyph kind={k} />{t.layers[k]}
									</label>
									{k === 'quest' && layers.has(k) && (
										<div className="wmap-types" role="group" aria-label={t.layers.quest}>
											{QUEST_TYPES.map((type) => (
												<label key={type}>
													<input type="checkbox" checked={!noQuests.has(type)} onChange={(e) => setNoQuests(flip(noQuests, type, !e.target.checked))} />
													<Dot type={type} />{t.questTypes[type]}
												</label>
											))}
										</div>
									)}
								</Fragment>
							))}
						</div>
					</section>
					{!info && KINDS.map((kind) => {
						const ids = placed.filter((n) => nodes[n].kind === kind);
						const rows = zone ? ids.filter((n) => count(here, n)) : [];
						const on = ids.filter((n) => !off.has(n)).length;
						return (
							<fieldset key={kind} onPointerLeave={() => setHot('')}>
								<legend>
									<label>
										<input type="checkbox" checked={on > 0} ref={(el) => void (el && (el.indeterminate = on > 0 && on < ids.length))} onChange={() => toggle(ids, on < ids.length)} />
										{t.kinds[kind]}
									</label>
								</legend>
								{rows.map((n) => (
									<div key={n} className="wmap-row" onPointerEnter={() => setHot(n)}>
										<label>
											<input type="checkbox" checked={!off.has(n)} onChange={(e) => toggle([n], e.target.checked)} />
											<img src={`/icons/${nodes[n].icon}.webp`} alt="" width="22" height="22" loading="lazy" style={{ outlineColor: COLOR[n] }} />
											{nodes[n].name[l]}
											<span>{count(here, n)}</span>
										</label>
										<button type="button" onClick={() => look(n)} aria-label={t.onlyThis(nodes[n].name[l])} title={t.only}>
											<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10ZM12 2v5M12 17v5M2 12h5M17 12h5" /></svg>
										</button>
									</div>
								))}
							</fieldset>
						);
					})}
					<details className="wmap-note"><summary>{t.aboutData}</summary><p>{t.hint}</p><p>{t.own}</p><p>{t.credits}</p></details>
					<p><a href={`${lang === 'es' ? '/es' : ''}/tools/import/`}>{t.bring}</a></p>
				</div>
			</aside>
		</div>
	);
}

function Loot({ of, l, lang, most = 20 }: { of: Node; l: 0 | 1; lang: Lang; most?: number }) {
	return (
		<>
			<h4>{T[lang].gives}</h4>
			<ul className="wmap-loot">
				{of.loot.slice(0, most).map(([i, p]) => <li key={i}><img src={`/icons/${items[i][2]}.webp`} alt="" width="22" height="22" />{items[i][l]}<span>{p.toLocaleString(lang)} %</span></li>)}
			</ul>
		</>
	);
}
