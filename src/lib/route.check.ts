// Runs in the browser, on the dev server: await import('/src/lib/route.check.ts')
import { plan, type XY } from './route';
import { tomtom } from './waypoint';

const ok = (yes: boolean, what: string) => {
	if (!yes) throw new Error(`route: ${what}`);
};
ok(plan([]).stops.length === 0 && plan([]).yards === 0, 'no points');
ok(plan([[5, 5]]).yards === 0, 'one point');
// the corners of a square, given crossed: the way round is its side × 4
ok(Math.abs(plan([[0, 0], [1000, 1000], [1000, 0], [0, 1000]]).yards - 4000) < 1e-6, 'square');
// points on a circle, shuffled: the way round is the polygon
const ring = Array.from({ length: 40 }, (_, i): XY => [Math.cos((i * 7 * Math.PI) / 20) * 2000, Math.sin((i * 7 * Math.PI) / 20) * 2000]);
ok(Math.abs(plan(ring).yards - 40 * 2 * 2000 * Math.sin(Math.PI / 40)) < 1e-6, 'ring');
ok(plan([[0, 0], [10, 0], [1000, 0]]).stops.length === 2, 'close points are one stop');
const many = Array.from({ length: 1500 }, (_, i): XY => [(i * 7919) % 6000, (i * 104729) % 4000]);
const t = performance.now();
const big = plan(many);
ok(big.stops.length <= 60 && big.stops.length > 30, `up to 60 stops, not ${big.stops.length}`);
ok(tomtom({ mapID: 1411, x: 50.94, y: 7, label: 'Copper Vein' }) === '/way #1411 50.9 7.0 Copper Vein', 'tomtom');
export default `route ok, 1500 points in ${Math.round(performance.now() - t)} ms`;
