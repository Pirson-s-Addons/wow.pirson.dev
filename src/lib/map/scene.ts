// What the world map paints over its picture (tiles.ts), and what is under a point of it. Places are in units.
import geo from '../../data/world-map.json';
import world from '../../data/world.json';
import type { MapView } from './view';

export type Layer = 'quest' | 'door' | 'fly' | 'ship' | 'inn' | 'bank' | 'auction' | 'stable' | 'trainer' | 'spirit' | 'pin';
export interface Mark {
	kind: Layer;
	x: number;
	y: number;
	name: string;
	side?: string; // A, H; anything else is for both
	data?: unknown;
	types?: QuestType[]; // a quest giver's
}
export interface Shape {
	id: string;
	path: Path2D; // in outline px, as world.json has it
	origin: [number, number];
	area: number;
	middle: [number, number];
	box: [x0: number, y0: number, x1: number, y1: number];
}
export interface Scene {
	labels: Record<string, { name: string; levels: string; color: string }>;
	here: string; // the zone in the middle, once near enough
	over: string; // the zone under the pointer, or in the results
	points: Record<string, number[]> | undefined; // the resources of `here`, the only ones there are
	mine: Record<string, number[]> | undefined; // those of them the visitor brought from the game
	nodes: Set<string>;
	alone: boolean; // one resource only
	heat: Record<string, number>; // how gold each zone is, 0 to 1: how much it has of the one resource, or suits your level
	hot: string;
	color: Record<string, string>;
	icon: Record<string, number>;
	marks: Mark[];
	card: { x: number; y: number } | null;
	lines: [number, number, number, number][];
	route: [number, number][] | null;
}

// 24 x 24; also the panel's icons
export const GLYPHS: Record<Layer, string> = {
	quest: 'M10 3h4l-.8 11h-2.4ZM10 17h4v4h-4Z',
	door: 'M4 21V11a8 8 0 0 1 16 0v10h-4v-9a4 4 0 0 0-8 0v9Z',
	fly: 'M2 6c7 0 12 1 20 4-3 1-5 1-7 1 2 1 3 2 5 2-3 2-6 2-9 1 0 2-1 4-4 5 1-3 0-5-2-7-2-1-3-4-3-6Z',
	ship: 'M11 2h2v3l6 8h-6v2h9l-3 6H5l-3-6h9v-2H5l6-8Z',
	inn: 'M2 5h2v8h15a3 3 0 0 1 3 3v4h-2v-3H4v3H2ZM6 8h7a4 4 0 0 1 4 4H6Z',
	bank: 'm12 2 10 5v2H2V7ZM4 11h3v6H4ZM10.5 11h3v6h-3ZM17 11h3v6h-3ZM2 19h20v3H2Z',
	auction: 'm12 2 7 7-5 5-7-7ZM9 11l3 3-7 7-3-3ZM13 19h9v3h-9Z',
	stable: 'M12 12c3 0 6 3 6 6s-3 3-6 2c-3 1-6 1-6-2s3-6 6-6ZM2 11a2 2 0 1 0 4 0 2 2 0 1 0-4 0ZM7 6a2 2 0 1 0 4 0 2 2 0 1 0-4 0ZM13 6a2 2 0 1 0 4 0 2 2 0 1 0-4 0ZM18 11a2 2 0 1 0 4 0 2 2 0 1 0-4 0Z',
	trainer: 'M2 5c4-1 7 0 9 2v14c-2-2-5-3-9-2ZM22 5c-4-1-7 0-9 2v14c2-2 5-3 9-2Z',
	spirit: 'M12 2c4 0 7 3 7 8v12l-3-2-4 2-4-2-3 2V10c0-5 3-8 7-8Z',
	pin: 'M12 2a7 7 0 0 1 7 7c0 5-7 13-7 13S5 14 5 9a7 7 0 0 1 7-7Z',
};
// What the quests are for (questType in lib/atlas/data.ts). Checked to tell apart with every kind of colour blindness.
export type QuestType = 'dungeon' | 'class' | 'pet' | 'event' | 'rep';
export const QUEST_TINTS: Record<QuestType, string> = { dungeon: '#b45cff', class: '#5eb4e7', pet: '#3fe04a', event: '#f76e43', rep: '#ffefb0' };
export const QUEST_TYPES = Object.keys(QUEST_TINTS) as QuestType[];
export const TINTS: Record<Layer, string> = {
	quest: '#ffd84a', door: '#c79bff', fly: '#8fe0a0', ship: '#7cc8ff', inn: '#ffb27a', bank: '#f2c467',
	auction: '#f2c467', stable: '#d8b48a', trainer: '#b7c4ff', spirit: '#dfe6ee', pin: '#ff7b8a',
};
// from what zoom (px a unit) each one shows
export const FROM: Record<Layer, number> = { door: 0, fly: 2.6, ship: 0, quest: 3.2, pin: 0, inn: 4, bank: 6, auction: 6, stable: 6, trainer: 9, spirit: 4 };
export const POINTS_FROM = 3.2;
const coins = (scene: Scene) => (scene.alone ? 5 : 11); // from here the dots are the resources' icons

const K = geo.k;
const rects = geo.zones as unknown as Record<string, [number, number, number, number]>;
const outlines = world.zones as unknown as Record<string, { side: 'kalimdor' | 'eastern'; d: string }>;
export const rectOf = (zone: string) => rects[zone];
export const inZone = (zone: string, x: number, y: number): [number, number] => {
	const [a, b, w, h] = rects[zone];
	return [((x - a) / w) * 100, ((y - b) / h) * 100];
};
export const fromZone = (zone: string, x: number, y: number): [number, number] => {
	const [a, b, w, h] = rects[zone];
	return [a + (x / 100) * w, b + (y / 100) * h];
};

// browser only: Path2D
export function shapes(): Shape[] {
	return Object.entries(outlines)
		.filter(([id]) => rects[id])
		.map(([id, { side, d }]) => {
			const origin = geo.origin[side] as [number, number];
			const n = d.match(/-?\d+(?:\.\d+)?/g)!.map(Number);
			const [xs, ys] = [n.filter((_, i) => !(i % 2)), n.filter((_, i) => i % 2)];
			const box: Shape['box'] = [origin[0] + Math.min(...xs) / K, origin[1] + Math.min(...ys) / K, origin[0] + Math.max(...xs) / K, origin[1] + Math.max(...ys) / K];
			return { id, path: new Path2D(d), origin, box, area: (box[2] - box[0]) * (box[3] - box[1]), middle: [(box[0] + box[2]) / 2, (box[1] + box[3]) / 2] as [number, number] };
		})
		.sort((a, b) => a.area - b.area); // a city before the zone round it
}
let probe: CanvasRenderingContext2D;
export function zoneAt(list: Shape[], x: number, y: number): string {
	probe ??= document.createElement('canvas').getContext('2d')!;
	return list.find((z) => x >= z.box[0] && x <= z.box[2] && y >= z.box[1] && y <= z.box[3] && probe.isPointInPath(z.path, (x - z.origin[0]) * K, (y - z.origin[1]) * K, 'evenodd'))?.id ?? '';
}

export class Painter {
	hits: { x: number; y: number; r: number; mark: Mark }[] = [];
	private sprites = new Map<string, HTMLCanvasElement>();
	private glyphs = Object.fromEntries(Object.entries(GLYPHS).map(([k, d]) => [k, new Path2D(d)])) as Record<Layer, Path2D>;

	constructor(private shapes: Shape[], private font: string, private loaded: () => void) {}

	private sprite(key: string, size: number, dpr: number, paint: (c: CanvasRenderingContext2D) => void) {
		key += `@${dpr}`;
		let s = this.sprites.get(key);
		if (!s) {
			s = document.createElement('canvas');
			s.width = s.height = Math.ceil(size * dpr);
			const c = s.getContext('2d')!;
			c.scale(dpr, dpr);
			c.translate(size / 2, size / 2);
			paint(c);
			this.sprites.set(key, s);
		}
		return s;
	}
	private disc(c: CanvasRenderingContext2D, r: number, fill: string) {
		c.beginPath();
		c.arc(0, 0, r, 0, 7);
		c.fillStyle = fill;
		c.fill();
	}
	private dot(node: string, color: string, r: number, dpr: number) {
		return this.sprite(`${node}${color}${r}`, r * 2 + 4, dpr, (c) => (this.disc(c, r + 1.5, '#0b0910'), this.disc(c, r, color)));
	}
	private images = new Map<number, HTMLImageElement>();
	private coin(node: string, color: string, icon: number, dpr: number) {
		let img = this.images.get(icon);
		if (!img) {
			img = new Image();
			this.images.set(icon, img);
			img.src = `/icons/${icon}.webp`;
			img.decode().then(() => ((this.layer = null), this.loaded()), () => {});
		}
		if (!img.complete || !img.naturalWidth) return null;
		return this.sprite(`${node}${color}+`, 28, dpr, (c) => {
			this.disc(c, 13, '#0b0910');
			this.disc(c, 12, color);
			c.beginPath();
			c.arc(0, 0, 10, 0, 7);
			c.clip();
			c.drawImage(img!, -11, -11, 22, 22);
		});
	}
	private badge({ kind, side, types = [] }: Mark, dpr: number) {
		const rim = side === 'A' ? '#4f8dff' : side === 'H' ? '#ff5147' : types.length ? '#0b0910' : TINTS[kind];
		return this.sprite(kind + rim + types, 28, dpr, (c) => {
			this.disc(c, 13.5, '#0b0910');
			this.disc(c, 12.5, rim);
			this.disc(c, 10.5, '#17131f');
			// the quests are the filled ones, with a slice for each type the giver has
			types.forEach((type, i) => {
				c.beginPath();
				c.moveTo(0, 0);
				c.arc(0, 0, rim === '#0b0910' ? 12 : 9.5, (i / types.length - 0.25) * 2 * Math.PI, ((i + 1) / types.length - 0.25) * 2 * Math.PI);
				c.fillStyle = QUEST_TINTS[type];
				c.fill();
			});
			c.scale(0.62, 0.62);
			c.translate(-12, -12);
			c.fillStyle = types.length ? '#0b0910' : TINTS[kind];
			c.fill(this.glyphs[kind], 'evenodd');
		});
	}
	private put(ctx: CanvasRenderingContext2D, img: HTMLCanvasElement, x: number, y: number, dpr: number, big = 1) {
		const size = (img.width / dpr) * big;
		ctx.drawImage(img, x - size / 2, y - size / 2, size, size);
	}

	draw(ctx: CanvasRenderingContext2D, map: MapView, scene: Scene) {
		const { s } = map.view;
		const { dpr } = map;
		this.hits = [];
		this.outlines(ctx, map, scene);
		this.lines(ctx, map, scene);
		this.points(ctx, map, scene);
		if (scene.route) this.route(ctx, map, scene.route);
		const small = s < 2.6 ? 0.6 : s < 7 ? 0.8 : 1; // from afar the names matter more
		for (const mark of scene.marks) {
			if (s < FROM[mark.kind]) continue;
			const [x, y] = map.px(mark.x, mark.y);
			if (x < -14 || y < -14 || x > map.w + 14 || y > map.h + 14) continue;
			this.put(ctx, this.badge(mark, dpr), x, y, dpr, small);
			this.hits.push({ x, y, r: 13 * small, mark });
		}
		this.names(ctx, map, scene);
		if (scene.card) {
			const [x, y] = map.px(scene.card.x, scene.card.y);
			ctx.beginPath();
			ctx.arc(x, y, 17, 0, 7);
			ctx.lineWidth = 3;
			ctx.strokeStyle = '#fff';
			ctx.stroke();
		}
	}
	hit(px: number, py: number, reach: number): Mark | null {
		let best: Mark | null = null;
		let near = Infinity;
		for (const h of this.hits) {
			const d = Math.hypot(h.x - px, h.y - py);
			if (d <= near && d < Math.max(h.r, reach)) [best, near] = [h.mark, d]; // <=: the one on top
		}
		return best;
	}
	// the resource under a point
	point(map: MapView, scene: Scene, px: number, py: number, reach: number) {
		if (!scene.points || !scene.here) return null;
		let best = Math.max(reach, map.view.s >= coins(scene) ? 12 : 6);
		let hit: { zone: string; node: string; x: number; y: number } | null = null;
		const [a, b, w, h] = rects[scene.here];
		const [ux, uy] = map.at(px, py);
		for (const node of scene.nodes) {
			const p = scene.points[node] ?? [];
			for (let i = 0; i < p.length; i += 2) {
				const [x, y] = [a + (p[i] / 1000) * w, b + (p[i + 1] / 1000) * h];
				const d = Math.hypot(x - ux, y - uy) * map.view.s;
				if (d < best) [best, hit] = [d, { zone: scene.here, node, x, y }];
			}
		}
		return hit;
	}

	private outlines(ctx: CanvasRenderingContext2D, map: MapView, scene: Scene) {
		const { s, x, y } = map.view;
		const [ox, oy] = map.px(x, y);
		for (const z of this.shapes) {
			const strong = z.id === scene.over;
			const here = z.id === scene.here;
			if (!strong && !here && s > 9) continue;
			const k = s / K;
			ctx.save();
			ctx.translate(ox + (z.origin[0] - x) * s, oy + (z.origin[1] - y) * s);
			ctx.scale(k, k);
			ctx.lineWidth = (strong || here ? 2 : 1) / k;
			ctx.lineJoin = 'round';
			ctx.strokeStyle = strong ? '#ffe3a1' : here ? 'rgb(242 196 103 / 0.75)' : 'rgb(11 9 16 / 0.45)';
			const heat = s < POINTS_FROM || (scene.alone && !here) ? (scene.heat[z.id] ?? 0) : 0;
			if (heat || (strong && !here)) {
				ctx.fillStyle = `rgb(255 200 90 / ${0.14 * +strong + 0.5 * heat})`;
				ctx.fill(z.path, 'evenodd');
			}
			ctx.stroke(z.path);
			ctx.restore();
		}
	}
	private lines(ctx: CanvasRenderingContext2D, map: MapView, scene: Scene) {
		ctx.save();
		ctx.lineCap = 'round';
		for (const ship of [true, false]) {
			ctx.beginPath();
			// the ships' lines are for the world seen from afar: close in, dashes thousands of px long cost a lot and say nothing
			if (ship && map.view.s > POINTS_FROM) continue;
			const all = ship ? scene.marks.filter((m) => m.kind === 'ship').map((m) => [m.x, m.y, ...(m.data as { to: [number, number] }).to]) : scene.lines;
			for (const [a, b, c, d] of all) {
				const [p, q] = [map.px(a, b), map.px(c, d)];
				ctx.moveTo(...p);
				// a slight bend, so that two lines between neighbours tell apart
				ctx.quadraticCurveTo((p[0] + q[0]) / 2 + (q[1] - p[1]) * 0.08, (p[1] + q[1]) / 2 - (q[0] - p[0]) * 0.08, ...q);
			}
			ctx.setLineDash(ship ? [2, 7] : []);
			ctx.lineWidth = 2;
			ctx.strokeStyle = ship ? `rgb(124 200 255 / ${map.view.s < 2.6 ? 0.28 : 0.6})` : 'rgb(143 224 160 / 0.9)';
			ctx.stroke();
		}
		ctx.restore();
	}
	// The resources are painted once on a layer a bit wider than the view, and moving the map only moves the layer: a
	// thousand icons a frame is too much for a laptop. A zoom stretches it until it stops, or until it would look bad.
	private layer: { canvas: HTMLCanvasElement; points: unknown; nodes: unknown; hot: string; dpr: number; s: number; at: [number, number]; w: number; h: number } | null = null;
	private zoom = 0;
	private points(ctx: CanvasRenderingContext2D, map: MapView, scene: Scene) {
		const { s } = map.view;
		const { dpr } = map;
		const moving = this.zoom !== s; // when it stops, the tiles ask for one more frame
		this.zoom = s;
		if (!scene.points || !scene.here) return;
		const pad = Math.round(Math.max(map.w, map.h) * 0.12);
		let l = this.layer;
		const same = l && l.points === scene.points && l.nodes === scene.nodes && l.hot === scene.hot && l.dpr === dpr && l.w === map.w + pad * 2 && l.h === map.h + pad * 2;
		const [x, y] = same ? map.px(...l!.at) : [0, 0];
		const k = same ? s / l!.s : 0;
		const covers = x <= 0 && y <= 0 && x + (l?.w ?? 0) * k >= map.w && y + (l?.h ?? 0) * k >= map.h;
		if (!same || (k === 1 ? !covers : !moving || k > 1.5 || k < 0.67)) {
			const canvas = l?.canvas ?? document.createElement('canvas');
			l = this.layer = { canvas, points: scene.points, nodes: scene.nodes, hot: scene.hot, dpr, s, at: map.at(-pad, -pad), w: map.w + pad * 2, h: map.h + pad * 2 };
			canvas.width = Math.round(l.w * dpr); // clears it too
			canvas.height = Math.round(l.h * dpr);
			const c = canvas.getContext('2d')!;
			c.scale(dpr, dpr);
			this.icons(c, l.at, l.w, l.h, s, dpr, scene);
		}
		const [px, py] = map.px(...l!.at).map((v) => Math.round(v * dpr) / dpr);
		ctx.drawImage(l!.canvas, px, py, (l!.w * s) / l!.s, (l!.h * s) / l!.s);
	}
	private icons(c: CanvasRenderingContext2D, at: [number, number], wide: number, high: number, s: number, dpr: number, scene: Scene) {
		const r = s < 4.5 ? 2.6 : 3.6;
		const [a, b, w, h] = rects[scene.here];
		const [x0, y0] = [(a - at[0]) * s, (b - at[1]) * s];
		for (const node of scene.nodes) {
			const p = scene.points![node];
			if (!p) continue;
			const img = (s >= coins(scene) && this.coin(node, scene.color[node], scene.icon[node], dpr)) || this.dot(node, scene.color[node], r, dpr);
			c.globalAlpha = scene.hot && scene.hot !== node && scene.nodes.has(scene.hot) ? 0.15 : 1;
			for (let i = 0; i < p.length; i += 2) {
				const [x, y] = [x0 + (p[i] / 1000) * w * s, y0 + (p[i + 1] / 1000) * h * s];
				if (x > -14 && y > -14 && x < wide + 14 && y < high + 14) this.put(c, img, x, y, dpr, s >= coins(scene) && s < 16 ? 0.75 : 1);
			}
			const own = scene.mine?.[node] ?? [];
			c.beginPath();
			for (let i = 0; i < own.length; i += 2) {
				const [x, y] = [x0 + (own[i] / 1000) * w * s, y0 + (own[i + 1] / 1000) * h * s];
				const ring = s >= coins(scene) ? (s < 16 ? 10 : 13) : r + 2;
				c.moveTo(x + ring, y);
				c.arc(x, y, ring, 0, 7);
			}
			c.lineWidth = 2;
			c.strokeStyle = '#fff';
			c.stroke();
		}
	}
	private route(ctx: CanvasRenderingContext2D, map: MapView, route: [number, number][]) {
		const at = route.map(([x, y]) => map.px(x, y));
		ctx.beginPath();
		at.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
		ctx.closePath();
		ctx.lineJoin = 'round';
		for (const [w, c] of [[5, 'rgb(11 9 16 / 0.7)'], [2.5, '#fff']] as const) {
			ctx.lineWidth = w;
			ctx.strokeStyle = c;
			ctx.stroke();
		}
		ctx.font = '700 11px sans-serif';
		ctx.textAlign = 'center';
		ctx.textBaseline = 'middle';
		at.forEach(([x, y], i) => {
			if (i && map.view.s < 4) return; // from afar, only where it starts
			ctx.beginPath();
			ctx.arc(x, y, 10, 0, 7);
			ctx.fillStyle = '#fff';
			ctx.fill();
			ctx.fillStyle = '#14121c';
			ctx.fillText(String(i + 1), x, y + 0.5);
		});
	}
	private names(ctx: CanvasRenderingContext2D, map: MapView, scene: Scene) {
		const { s } = map.view;
		if (s > 7) return; // from here on the panel says where you are
		ctx.textAlign = 'center';
		ctx.textBaseline = 'middle';
		ctx.lineJoin = 'round';
		const taken: number[][] = [];
		const size = Math.min(22, 11 + s * 2.6);
		for (const z of [...this.shapes].reverse()) {
			const label = scene.labels[z.id];
			const [x, y] = map.px(...z.middle);
			ctx.font = `${size}px ${this.font}`;
			const w = ctx.measureText(label.name).width / 2 + 4;
			const box = [x - w, y - size * 0.7, x + w, y + size * (label.levels ? 1.5 : 0.7)];
			if (box[2] < 0 || box[3] < 0 || box[0] > map.w || box[1] > map.h) continue;
			if (z.id !== scene.over && taken.some((t) => t[0] < box[2] && t[2] > box[0] && t[1] < box[3] && t[3] > box[1])) continue;
			taken.push(box);
			ctx.strokeStyle = 'rgb(11 9 16 / 0.85)';
			ctx.lineWidth = 4;
			ctx.fillStyle = z.id === scene.over ? '#fff' : '#ffedc4';
			ctx.strokeText(label.name, x, y);
			ctx.fillText(label.name, x, y);
			if (label.levels) {
				ctx.font = `700 ${size * 0.68}px sans-serif`;
				ctx.fillStyle = label.color;
				ctx.strokeText(label.levels, x, y + size);
				ctx.fillText(label.levels, x, y + size);
			}
		}
	}
}
