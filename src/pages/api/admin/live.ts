// The live view's data (admin only, see middleware.ts), polled every few seconds by /admin/live/.
import type { APIRoute } from 'astro';
import { db } from '../../../lib/db';
import { online } from '../../../lib/live';

export const prerender = false;

export const GET: APIRoute = async () => {
	const [minutes, feed, anon] = await Promise.all([
		// page views per minute, last 30 minutes, with or without consent
		db.query<{ m: number; n: number }>(
			`select (extract(epoch from now() - date_trunc('minute', ts)) / 60)::int as m, count(*)::int as n
			   from event where type = 'pageview' and ts > now() - interval '30 minutes' group by 1`,
		),
		db.query(
			`select ts, type, path, country, city, device, browser, data->>'text' as text, (visitor is null) as anon
			   from event where type in ('pageview', 'click') and ts > now() - interval '1 hour' order by ts desc limit 30`,
		),
		db.query<{ n: number }>(`select count(*)::int as n from event where type = 'pageview' and visitor is null and ts > now() - interval '5 minutes'`),
	]);
	const perMinute = Array.from({ length: 30 }, (_, i) => minutes.rows.find((r) => r.m === 29 - i)?.n ?? 0); // oldest first
	return Response.json({ now: Date.now(), online: online(), anon5: anon.rows[0].n, perMinute, feed: feed.rows }, { headers: { 'cache-control': 'no-store' } });
};
