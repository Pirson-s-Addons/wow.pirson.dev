// Analytics events from the tracker (components/Tracker.astro), sent with sendBeacon as text/plain JSON.
import type { APIRoute } from 'astro';
import { db } from '../../lib/db';
import { touch } from '../../lib/live';
import { isBot, parseUA } from '../../lib/ua';

export const prerender = false;

const TYPES = new Set(['pageview', 'leave', 'click', 'ping']); // ping: still on the page, feeds the live view only
const ID = /^[a-z0-9]{8,32}$/;
const ok = () => new Response(null, { status: 204 });

// At most 120 events a minute per IP; more is a script, not a reader.
const hits = new Map<string, number>();
setInterval(() => hits.clear(), 60_000).unref();

export const POST: APIRoute = async ({ request, locals }) => {
	const ua = request.headers.get('user-agent') ?? '';
	const ip = locals.ip;
	if (isBot(ua) || locals.session?.user.role === 'admin') return ok(); // the admin's own visits would skew the figures
	const n = (hits.get(ip ?? '') ?? 0) + 1;
	hits.set(ip ?? '', n);
	if (n > 120) return new Response(null, { status: 429 });

	const raw = await request.text();
	if (raw.length > 4096) return new Response(null, { status: 413 });
	let e: { t?: unknown; p?: unknown; v?: unknown; s?: unknown; d?: unknown };
	try {
		e = JSON.parse(raw);
	} catch {
		return new Response(null, { status: 400 });
	}
	if (typeof e.t !== 'string' || !TYPES.has(e.t) || typeof e.p !== 'string' || !e.p.startsWith('/') || e.p.length > 300) return new Response(null, { status: 400 });
	// Without consent the tracker sends no ids, and only the anonymous page view is kept.
	const visitor = typeof e.v === 'string' && ID.test(e.v) ? e.v : null;
	const visit = typeof e.s === 'string' && ID.test(e.s) ? e.s : null;
	if (!visitor && e.t !== 'pageview') return ok();
	const data = (e.d && typeof e.d === 'object' ? e.d : {}) as Record<string, unknown>;

	const h = request.headers;
	const { browser, os, device } = parseUA(ua);
	const cityRaw = h.get('cf-ipcity');
	const city = cityRaw ? decodeURIComponent(cityRaw) : null;
	const country = h.get('cf-ipcountry');
	const user = visitor ? (locals.session?.user.id ?? null) : null;
	if (visit) touch(visit, e.t, { path: e.p, title: typeof data.title === 'string' ? data.title.slice(0, 120) : undefined, country, city, browser, os, device, user: visitor ? (locals.session?.user.name ?? null) : null });
	if (e.t === 'ping') return ok();
	await db.query(
		'insert into event (type, path, visitor, visit, user_id, data, ip, country, city, browser, os, device) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)',
		[e.t, e.p, visitor, visit, user, data, ip, country, city, browser, os, device],
	);
	return ok();
};
