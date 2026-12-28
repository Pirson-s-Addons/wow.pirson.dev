// The signed-in user's own game data (src/lib/mine.ts), one JSON per addon:
//   GET                      all of it: { gr: { at, data }, … }
//   PUT ?addon=gr&base=<at>  the JSON as the body; `base` is the version it replaces, or 409: another device saved first
//   DELETE ?addon=gr
import type { APIRoute } from 'astro';
import { db } from '../../lib/db';

export const prerender = false;

const MAX = 512 * 1024;
const LISTS = new Set(['tt']); // the rest are objects
const ADDONS = new Set(['ch', 'gr', 'rg', 'tt', 'dq']);
const no = (status: number) => new Response(null, { status, headers: { 'cache-control': 'no-store' } });
const yes = (body: unknown) => Response.json(body, { headers: { 'cache-control': 'no-store' } });

export const GET: APIRoute = async ({ locals }) => {
	const user = locals.session?.user;
	if (!user) return no(401);
	const { rows } = await db.query<{ addon: string; data: unknown; updated_at: Date }>('select addon, data, updated_at from game_data where user_id = $1', [user.id]);
	return yes(Object.fromEntries(rows.map((r) => [r.addon, { at: r.updated_at.toISOString(), data: r.data }])));
};

export const PUT: APIRoute = async ({ request, locals, url }) => {
	const user = locals.session?.user;
	if (!user) return no(401);
	const addon = url.searchParams.get('addon') ?? '';
	const base = url.searchParams.get('base') || null;
	if (!ADDONS.has(addon) || (base && Number.isNaN(Date.parse(base)))) return no(400);
	if (Number(request.headers.get('content-length')) > MAX) return no(413);
	const text = await request.text();
	if (Buffer.byteLength(text) > MAX) return no(413);
	let data: unknown;
	try {
		data = JSON.parse(text);
	} catch {
		return no(400);
	}
	if (typeof data !== 'object' || data === null || Array.isArray(data) !== LISTS.has(addon) || text.includes('\\u0000')) return no(400); // jsonb takes no \u0000
	const { rows } = await db.query<{ updated_at: Date }>(
		`insert into game_data (user_id, addon, data) values ($1, $2, $3)
		 on conflict (user_id, addon) do update set data = excluded.data, updated_at = excluded.updated_at
		 where game_data.updated_at = $4::timestamptz
		 returning updated_at`,
		[user.id, addon, text, base],
	);
	return rows.length ? yes({ at: rows[0].updated_at.toISOString() }) : no(409);
};

export const DELETE: APIRoute = async ({ locals, url }) => {
	const user = locals.session?.user;
	if (!user) return no(401);
	await db.query('delete from game_data where user_id = $1 and addon = $2', [user.id, url.searchParams.get('addon')]);
	return no(204);
};
