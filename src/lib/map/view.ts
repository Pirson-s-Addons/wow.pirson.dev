// A map to move around on a canvas: drag with inertia, wheel and pinch zoom to the pointer, keys, flights to a place.
// It knows nothing of what is drawn: the picture's tiles are in tiles.ts, the rest in components/tools/WorldMap.tsx.
// Places are in "units" of the picture (scripts/world/worldmap.py); s = CSS px a unit.
export interface View {
	x: number;
	y: number;
	s: number;
}
export interface Options {
	size: [wide: number, high: number];
	max: number; // the closest zoom
	covered: () => [left: number, bottom: number]; // px of the canvas under a panel: the middle is that of what is in sight
	draw: (ctx: CanvasRenderingContext2D, map: MapView) => void;
	rest: (view: View) => void; // it has stopped moving
	tap: (px: number, py: number, reach: number) => void;
	hover: (px: number, py: number) => void;
	leave: () => void;
}
type Move = (dt: number, now: number) => boolean; // a step of an animation; false when it is over

const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (v: number, a: number, b: number) => Math.min(Math.max(v, a), b);

export class MapView {
	view: View;
	w = 0;
	h = 0;
	dpr = 1;
	private ctx: CanvasRenderingContext2D;
	private move: Move | null = null;
	private frame = 0;
	private last = 0;
	private moved = false;
	private off = new AbortController();

	constructor(private canvas: HTMLCanvasElement, private o: Options) {
		this.ctx = canvas.getContext('2d', { alpha: false })!;
		this.view = { x: o.size[0] / 2, y: o.size[1] / 2, s: 1 };
		const watch = new ResizeObserver(() => this.resize());
		watch.observe(canvas);
		this.off.signal.addEventListener('abort', () => watch.disconnect());
		this.resize();
		this.listen();
	}
	destroy() {
		this.off.abort();
		cancelAnimationFrame(this.frame);
	}

	// --- places and px ---
	get cx() {
		return (this.w + this.o.covered()[0]) / 2;
	}
	get cy() {
		return (this.h - this.o.covered()[1]) / 2;
	}
	private get free(): [number, number] {
		const [left, bottom] = this.o.covered();
		return [this.w - left, this.h - bottom];
	}
	px = (x: number, y: number): [number, number] => [(x - this.view.x) * this.view.s + this.cx, (y - this.view.y) * this.view.s + this.cy];
	at = (px: number, py: number): [number, number] => [(px - this.cx) / this.view.s + this.view.x, (py - this.cy) / this.view.s + this.view.y];
	get min() {
		return Math.min(this.free[0] / this.o.size[0], this.free[1] / this.o.size[1]) * 0.95;
	}
	// the view that has all of a rectangle in sight
	fit([x, y, w, h]: number[], margin = 0.92): View {
		return this.hold({ x: x + w / 2, y: y + h / 2, s: Math.min(this.free[0] / w, this.free[1] / h) * margin });
	}
	private hold(v: View): View {
		return { x: clamp(v.x, 0, this.o.size[0]), y: clamp(v.y, 0, this.o.size[1]), s: clamp(v.s, this.min, this.o.max) };
	}

	// --- drawing: once a frame at most, and only when something changed ---
	redraw = () => {
		this.frame ||= requestAnimationFrame(this.step);
	};
	private step = (now: number) => {
		this.frame = 0;
		const dt = Math.min(now - this.last, 50);
		this.last = now;
		if (this.move && !this.move(dt, now)) this.move = null;
		this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
		this.o.draw(this.ctx, this);
		if (this.move) this.redraw();
		else if (this.moved && !this.fingers.size) {
			this.moved = false;
			this.o.rest(this.view);
		}
	};
	private resize() {
		const { clientWidth: w, clientHeight: h } = this.canvas;
		if (!w || !h) return;
		[this.w, this.h, this.dpr] = [w, h, Math.min(devicePixelRatio || 1, 2)];
		this.canvas.width = Math.round(w * this.dpr);
		this.canvas.height = Math.round(h * this.dpr);
		this.view = this.hold(this.view);
		this.redraw();
	}
	private go(move: Move) {
		this.move = move;
		this.moved = true;
		this.last = performance.now();
		this.redraw();
	}
	set(v: View) {
		this.view = this.hold(v);
		this.move = null;
		this.moved = true;
		this.redraw();
	}
	private zoomAt(s: number, px: number, py: number) {
		const [x, y] = this.at(px, py);
		s = clamp(s, this.min, this.o.max);
		this.view = this.hold({ s, x: x - (px - this.cx) / s, y: y - (py - this.cy) / s });
	}
	// eases to a zoom around a point; another call before it gets there moves the goal
	private goal = 0;
	zoom(by: number, px = this.cx, py = this.cy) {
		const from = this.move === this.easing ? this.goal : this.view.s;
		this.goal = clamp(from * by, this.min, this.o.max);
		this.spot = [px, py];
		if (still()) {
			this.zoomAt(this.goal, px, py);
			this.set(this.view);
		} else this.go(this.easing);
	}
	private spot: [number, number] = [0, 0];
	private easing: Move = (dt) => {
		const far = Math.log(this.goal / this.view.s);
		const there = Math.abs(far) < 0.002;
		this.zoomAt(there ? this.goal : this.view.s * Math.exp(far * (1 - Math.exp(-dt / 70))), ...this.spot);
		return !there;
	};
	// flies there: out, across and in (van Wijk and Nuij's smooth zoom, as in d3.interpolateZoom)
	fly(to: View) {
		const b = this.hold(to);
		const a = this.view;
		if (still() || !this.w) return this.set(b);
		const rho = 1.3;
		const [w0, w1] = [this.w / a.s, this.w / b.s];
		const [dx, dy] = [b.x - a.x, b.y - a.y];
		const d = Math.hypot(dx, dy);
		let at: (t: number) => View;
		let length: number;
		if (d < 1e-3) {
			length = Math.abs(Math.log(w1 / w0)) / rho;
			at = (t) => ({ x: b.x, y: b.y, s: a.s * (b.s / a.s) ** t });
		} else {
			const r = (w: number, sign: number) => {
				const k = (w1 * w1 - w0 * w0 + sign * rho ** 4 * d * d) / (2 * w * rho * rho * d);
				return Math.log(Math.sqrt(k * k + 1) - k);
			};
			const [r0, r1] = [r(w0, 1), r(w1, -1)];
			length = (r1 - r0) / rho;
			at = (t) => {
				const u = (w0 / (rho * rho * d)) * (Math.cosh(r0) * Math.tanh(rho * t * length + r0) - Math.sinh(r0));
				return { x: a.x + u * dx, y: a.y + u * dy, s: a.s * (Math.cosh(rho * t * length + r0) / Math.cosh(r0)) };
			};
		}
		const time = clamp(length * 420, 250, 1800);
		const t0 = performance.now();
		this.go((_, now) => {
			const t = clamp((now - t0) / time, 0, 1);
			this.view = t === 1 ? b : at(t * t * (3 - 2 * t));
			return t < 1;
		});
	}

	// --- pointers, wheel and keys ---
	private fingers = new Map<number, { x: number; y: number }>();
	private listen() {
		const on = <K extends keyof HTMLElementEventMap>(type: K, fn: (e: HTMLElementEventMap[K]) => void) =>
			this.canvas.addEventListener(type, fn as EventListener, { signal: this.off.signal, passive: false });
		const here = (e: MouseEvent) => {
			const box = this.canvas.getBoundingClientRect();
			return { x: e.clientX - box.left, y: e.clientY - box.top };
		};
		let start = { x: 0, y: 0 };
		let dragged = false;
		let speed: [number, number] = [0, 0];
		let when = 0;
		let tapped = { at: 0, x: 0, y: 0 };

		on('pointerdown', (e) => {
			if (e.button) return;
			this.canvas.setPointerCapture(e.pointerId);
			const p = here(e);
			this.fingers.set(e.pointerId, p);
			this.move = null;
			if (this.fingers.size === 1) [start, dragged, speed, when] = [p, false, [0, 0], e.timeStamp];
			else dragged = true;
		});
		on('pointermove', (e) => {
			const p = here(e);
			const was = this.fingers.get(e.pointerId);
			if (!was) return this.o.hover(p.x, p.y);
			if (e.pointerType === 'mouse' && !(e.buttons & 1)) return; // not this drag's
			if (!dragged && Math.hypot(p.x - start.x, p.y - start.y) < (e.pointerType === 'mouse' ? 4 : 9)) return;
			if (!dragged) this.o.leave();
			dragged = true;
			const others = [...this.fingers].filter(([id]) => id !== e.pointerId).map(([, q]) => q);
			this.fingers.set(e.pointerId, p);
			this.moved = true;
			if (others.length) {
				// two fingers: the ground stays under both
				const q = others[0];
				const mid = (a: typeof p) => [(a.x + q.x) / 2, (a.y + q.y) / 2] as const;
				const [m0, m1] = [mid(was), mid(p)];
				this.view = { ...this.view, x: this.view.x - (m1[0] - m0[0]) / this.view.s, y: this.view.y - (m1[1] - m0[1]) / this.view.s };
				this.zoomAt((this.view.s * Math.hypot(p.x - q.x, p.y - q.y)) / Math.max(1, Math.hypot(was.x - q.x, was.y - q.y)), ...m1);
			} else {
				const [dx, dy] = [p.x - was.x, p.y - was.y];
				this.view = this.hold({ ...this.view, x: this.view.x - dx / this.view.s, y: this.view.y - dy / this.view.s });
				const dt = Math.max(1, e.timeStamp - when);
				const k = Math.min(1, dt / 40);
				speed = [speed[0] * (1 - k) + (dx / dt) * k, speed[1] * (1 - k) + (dy / dt) * k];
				when = e.timeStamp;
			}
			this.redraw();
		});
		const up = (e: PointerEvent) => {
			if (!this.fingers.delete(e.pointerId) || this.fingers.size) return;
			const p = here(e);
			if (!dragged && e.type === 'pointerup') {
				const twice = e.timeStamp - tapped.at < 300 && Math.hypot(p.x - tapped.x, p.y - tapped.y) < 24;
				tapped = { at: twice ? 0 : e.timeStamp, ...p };
				if (twice) this.zoom(2.2, p.x, p.y);
				else this.o.tap(p.x, p.y, e.pointerType === 'mouse' ? 9 : 20);
				return;
			}
			let [vx, vy] = speed;
			if (e.timeStamp - when > 60 || Math.hypot(vx, vy) < 0.05 || still()) return this.redraw();
			this.go((dt) => {
				this.view = this.hold({ ...this.view, x: this.view.x - (vx * dt) / this.view.s, y: this.view.y - (vy * dt) / this.view.s });
				const k = Math.exp(-dt / 260);
				[vx, vy] = [vx * k, vy * k];
				return Math.hypot(vx, vy) > 0.02;
			});
		};
		on('pointerup', up);
		on('pointercancel', up);
		on('pointerleave', () => this.o.leave());
		on('wheel', (e) => {
			e.preventDefault();
			const p = here(e);
			const lines = e.deltaMode === 1 ? 18 : e.deltaMode === 2 ? 300 : 1;
			// a trackpad's pinch comes as a wheel with ctrl, in smaller steps
			this.zoom(Math.exp(-clamp(e.deltaY * lines, -240, 240) * (e.ctrlKey ? 0.01 : 0.0022)), p.x, p.y);
		});
		on('keydown', (e) => {
			if (e.ctrlKey || e.metaKey || e.altKey) return;
			const by = 140 / this.view.s;
			const keys: Record<string, () => void> = {
				ArrowLeft: () => this.pan(-by, 0),
				ArrowRight: () => this.pan(by, 0),
				ArrowUp: () => this.pan(0, -by),
				ArrowDown: () => this.pan(0, by),
				'+': () => this.zoom(1.6),
				'=': () => this.zoom(1.6),
				'-': () => this.zoom(1 / 1.6),
				Enter: () => this.o.tap(this.cx, this.cy, 24),
			};
			if (!keys[e.key]) return;
			e.preventDefault();
			keys[e.key]();
		});
	}
	private pan(dx: number, dy: number) {
		const to = this.hold({ ...this.view, x: this.view.x + dx, y: this.view.y + dy });
		if (still()) return this.set(to);
		this.go((dt) => {
			const k = 1 - Math.exp(-dt / 60);
			this.view = { ...this.view, x: this.view.x + (to.x - this.view.x) * k, y: this.view.y + (to.y - this.view.y) * k };
			return Math.hypot(to.x - this.view.x, to.y - this.view.y) * this.view.s > 0.5;
		});
	}
}
