// Clicks grouped by the thing that was clicked, for /admin/clicks/. No imports: the page's script uses it too.
export type Click = { q: string | null; el: string; text: string | null; href: string | null; rx: number | null; ry: number | null; x: number | null; y: number | null; w: number | null };
export type Target = { q: string | null; el: string; text: string; href: string | null; n: number; points: [number, number][]; old: [number, number] | null };

// The same thing clicked by many is one target, most clicked first. Clicks from before 2026-12-28 carry no point inside
// the element (rx, ry): they count, and `old` (share of the width, pixels from the top) helps to tell two equal links apart.
export function targets(clicks: Click[]): Target[] {
	const map = new Map<string, Target>();
	for (const c of clicks) {
		const text = c.text ?? '';
		const key = [c.el, c.href ?? '', text || c.q].join('\n');
		let t = map.get(key);
		if (!t) map.set(key, (t = { q: c.q, el: c.el, text, href: c.href, n: 0, points: [], old: null }));
		t.n++;
		t.q ??= c.q;
		if (c.rx != null && c.ry != null) t.points.push([c.rx, c.ry]);
		else if (c.x != null && c.y != null) t.old ??= [c.x, c.y];
	}
	return [...map.values()].sort((a, b) => b.n - a.n);
}

const KINDS: Record<string, string> = { a: 'Enlace', button: 'Botón', summary: 'Desplegable', select: 'Desplegable', input: 'Campo', textarea: 'Campo', label: 'Campo', img: 'Imagen', video: 'Vídeo', canvas: 'Mapa o juego' };
export const kind = (el: string) => KINDS[el.split('#')[0].toLowerCase()] ?? 'Zona sin enlace';
// clicked, but nothing happens there: a hint that people expect something
export const isDead = (el: string) => ['Zona sin enlace', 'Imagen'].includes(kind(el));

const norm = (s: string) => s.trim().replace(/\s+/g, ' ').slice(0, 60);

// The element of a target in the page as it is now, or null when it is no longer there.
export function find(doc: Document, t: Target): Element | null {
	const [tag, id] = t.el.toLowerCase().split('#');
	const fits = (e: Element | null) => !!e && e.localName === tag && (t.href === null || e.getAttribute('href') === t.href);
	try {
		const e = t.q ? doc.querySelector(t.q) : null;
		if (fits(e)) return e;
	} catch {} // a selector that does not parse: anybody can send one
	const byId = id ? doc.getElementById(t.el.slice(tag.length + 1)) : null;
	if (fits(byId)) return byId;
	if (isDead(t.el) || !/^[a-z][a-z0-9-]*$/.test(tag)) return null; // a plain box with the same text says nothing
	const named = (e: Element) => [e.getAttribute('aria-label'), (e as HTMLElement).innerText?.trim().split('\n')[0], e.textContent].some((v) => v && norm(v) === t.text);
	const all = [...doc.getElementsByTagName(tag)].filter((e) => fits(e) && (t.href !== null || named(e)));
	const same = all.filter(named);
	const from = same.length ? same : all;
	if (from.length < 2 || !t.old) return from.find((e) => e.getClientRects().length) ?? from[0] ?? null;
	const [x, y] = [t.old[0] * doc.documentElement.scrollWidth, t.old[1]];
	const far = (e: Element) => { const r = e.getBoundingClientRect(); return r.width ? Math.hypot(r.left + r.width / 2 - x, r.top + (doc.defaultView?.scrollY ?? 0) + r.height / 2 - y) : Infinity; };
	return from.reduce((a, b) => (far(b) < far(a) ? b : a));
}
