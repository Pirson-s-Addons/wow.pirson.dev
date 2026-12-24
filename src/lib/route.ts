// A round trip past every point of a zone, for the resource map. Points are in yards; so is the length.
export type XY = [x: number, y: number];
export interface Route {
	stops: XY[];
	yards: number; // the whole loop, last stop back to the first, in straight lines
}

const far = (a: XY, b: XY) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const loop = (s: XY[]) => s.reduce((sum, p, i) => sum + far(p, s[(i + 1) % s.length]), 0);

// one stop for the points within reach of each other: the reach grows until there are few enough stops
function stopsOf(points: XY[], max: number, reach: number): XY[] {
	const groups: XY[][] = [];
	for (const p of points) {
		const near = groups.find((g) => far(g[0], p) <= reach);
		if (near) near.push(p);
		else groups.push([p]);
	}
	if (groups.length > max) return stopsOf(points, max, reach * 1.15);
	return groups.map((g) => [g.reduce((s, p) => s + p[0], 0) / g.length, g.reduce((s, p) => s + p[1], 0) / g.length]);
}

// nearest neighbour from every stop, each improved with 2-opt; the shortest wins. At most 60 stops, so it is quick.
export function plan(points: XY[], max = 60, reach = 40): Route {
	const stops = stopsOf(points, max, reach);
	let best: Route = { stops, yards: loop(stops) };
	for (let start = 0; start < stops.length; start++) {
		const left = stops.slice();
		const way = left.splice(start, 1);
		while (left.length) {
			const at = way[way.length - 1];
			let next = 0;
			for (let i = 1; i < left.length; i++) if (far(at, left[i]) < far(at, left[next])) next = i;
			way.push(...left.splice(next, 1));
		}
		for (let better = true; better; ) {
			better = false;
			for (let i = 0; i < way.length - 1; i++)
				for (let j = i + 1; j < way.length; j++) {
					const [a, b, c, d] = [way[i], way[i + 1], way[j], way[(j + 1) % way.length]];
					if (far(a, c) + far(b, d) < far(a, b) + far(c, d) - 1e-6) {
						way.splice(i + 1, j - i, ...way.slice(i + 1, j + 1).reverse());
						better = true;
					}
				}
		}
		const yards = loop(way);
		if (yards < best.yards) best = { stops: way, yards };
	}
	return best;
}
