// The picture of the map, a pyramid of tiles (public/world/tiles, scripts/world/worldmap.py): only those in sight are
// fetched, at the detail the zoom needs once it settles; meanwhile the coarser one that is already here stands in.
import type { MapView } from './view';

export const PX = 510; // a tile's side
export class Tiles {
	private have: Map<number, Set<string>>;
	private kept = new Map<string, { img: ImageBitmap | null }>();
	private top: number;
	private zoom = 0;
	private later = 0;

	// tile = units a tile covers at the finest level
	constructor(private dir: string, tiles: Record<string, string[]>, private tile: number, private loaded: () => void) {
		this.have = new Map(Object.entries(tiles).map(([z, list]) => [+z, new Set(list)]));
		this.top = Math.max(...this.have.keys());
	}
	private get(z: number, x: number, y: number, fetch: boolean) {
		const key = `${z}/${x}_${y}`;
		const t = this.kept.get(key);
		if (t) {
			this.kept.delete(key); // to the end of the queue: the last one used is the last one dropped
			this.kept.set(key, t);
		} else if (fetch) {
			const wait = { img: null as ImageBitmap | null };
			this.kept.set(key, wait);
			// a bitmap is decoded off the main thread, so a new tile does not hold a frame up
			globalThis
				.fetch(`${this.dir}/${key}.webp`)
				.then((r) => (r.ok ? r.blob() : Promise.reject(r.status)))
				.then((b) => createImageBitmap(b))
				.then(
					(img) => (this.kept.get(key) === wait ? ((wait.img = img), this.loaded()) : img.close()),
					() => this.kept.delete(key), // asked again when next in sight
				);
			if (this.kept.size > 140) {
				const [old, tile] = this.kept.entries().next().value!;
				tile.img?.close();
				this.kept.delete(old);
			}
		}
		return t?.img ?? null;
	}
	draw(ctx: CanvasRenderingContext2D, map: MapView) {
		const fine = this.top + Math.ceil(Math.log2((map.view.s * map.dpr * this.tile) / PX) - 0.25);
		const z = Math.min(Math.max(fine, 0), this.top);
		const side = this.tile * 2 ** (this.top - z);
		// the levels a zoom goes through are not fetched, only the one it stops at
		const moving = this.zoom !== 0 && this.zoom !== map.view.s;
		this.zoom = map.view.s;
		clearTimeout(this.later);
		if (moving) this.later = window.setTimeout(this.loaded, 90);
		const [x0, y0] = map.at(0, 0);
		const [x1, y1] = map.at(map.w, map.h);
		for (let x = Math.max(0, Math.floor(x0 / side)); x * side < x1; x++) {
			for (let y = Math.max(0, Math.floor(y0 / side)); y * side < y1; y++) {
				if (!this.have.get(z)?.has(`${x}_${y}`)) continue; // open sea
				// whole device px, so that neighbours meet without a seam
				const snap = (v: number) => Math.round(v * map.dpr) / map.dpr;
				const [a, b] = map.px(x * side, y * side).map(snap);
				const [c, d] = map.px((x + 1) * side, (y + 1) * side).map(snap);
				const img = this.get(z, x, y, !moving);
				if (img) {
					ctx.drawImage(img, a, b, c - a, d - b);
					continue;
				}
				for (let up = 1; up <= z; up++) {
					const n = 2 ** up;
					const big = this.get(z - up, Math.floor(x / n), Math.floor(y / n), z - up === 0);
					if (!big) continue;
					ctx.drawImage(big, ((x % n) * PX) / n, ((y % n) * PX) / n, PX / n, PX / n, a, b, c - a, d - b);
					break;
				}
			}
		}
	}
}
