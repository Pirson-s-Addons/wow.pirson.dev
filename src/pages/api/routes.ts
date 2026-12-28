// Farming routes shared by the users (src/lib/farm.ts). Anyone reads; a signed-in user publishes, votes and reports; the
// author deletes theirs and the staff hide any (/admin/routes/).
//   GET     ?map= &node= &mine=1 &sort=new &page=   40 at a time, the most voted first; ?id= for one
//   POST    { map, nodes, name, note, stops }       out at once
//   PUT     { id, vote: true } or { id, flag: 'why' }
//   DELETE  ?id=
import type { APIRoute } from 'astro';
import data from '../../data/gather.json';
import { db } from '../../lib/db';
import { isStaff } from '../../lib/admin';
import { check, length, MAX, type Shared } from '../../lib/farm';

export const prerender = false;

const PAGE = 40;
const A_DAY = 10;
const ID = /^\d{1,15}$/;
const zones = data.zones as unknown as Record<string, { yards: [number, number] }>;
const nodes = data.nodes as Record<string, unknown>;
const reply = (body: unknown, status = 200) => Response.json(body, { status, headers: { 'cache-control': 'no-store' } });
const no = (error: string, status: number) => reply({ error }, status);

export const GET: APIRoute = async ({ url, locals }) => {
	const q = url.searchParams;
	const me = locals.session?.user;
	const num = (k: string) => (ID.test(q.get(k) ?? '') ? q.get(k) : null);
	if (q.has('mine') && !me) return no('signin', 401);
	if (q.has('id') && !num('id')) return reply({ me: !!me, total: 0, routes: [] }); // not every route there is
	type Row = Omit<Shared, 'yards' | 'at'> & { at: Date; total: number };
	const { rows } = await db.query<Row>(
		`select r.id, r.map, r.nodes, r.name, r.note, r.stops, u.name as by, u.image, r.created_at as at, r.user_id = $1 as mine,
			count(*) over ()::int as total,
			(select count(*) from route_vote v where v.route_id = r.id)::int as votes,
			(select count(*) from comment c where c.page_id = 'route/' || r.id and c.deleted_at is null)::int as comments,
			exists (select 1 from route_vote v where v.route_id = r.id and v.user_id = $1) as voted
		   from route r join "user" u on u.id = r.user_id
		  where r.deleted_at is null and ($2::bigint is null or r.id = $2) and ($3::int is null or r.map = $3) and ($4::int is null or $4 = any(r.nodes))
		    and (not $5 or r.user_id = $1)
		  order by ${q.get('sort') === 'new' ? '' : 'votes desc, '}r.id desc limit ${PAGE} offset $6`,
		[me?.id ?? '', num('id'), num('map')?.slice(0, 8), num('node')?.slice(0, 8), q.has('mine'), Math.min(+(num('page') ?? 0), 1000) * PAGE],
	);
	return reply({
		me: !!me,
		total: rows[0]?.total ?? 0,
		routes: rows.map(({ total, ...r }: Row) => ({ ...r, yards: length(r.stops, zones[r.map]?.yards ?? [1, 1]) })),
	});
};

export const POST: APIRoute = async ({ request, locals }) => {
	const me = locals.session?.user;
	if (!me) return no('signin', 401);
	const f = (await request.json().catch(() => null)) as Record<string, unknown> | null;
	const route = f && check(f);
	const note = String(f?.note ?? '').trim();
	if (!route || !zones[route.map] || note.length > MAX.note) return no('route', 400);
	if (route.name.length < 3) return no('name', 400);
	const today = await db.query<{ n: number }>("select count(*)::int as n from route where user_id = $1 and created_at > now() - interval '1 day'", [me.id]);
	if (today.rows[0].n >= A_DAY) return no('slow', 429);
	const same = await db.query<{ id: string }>('select id from route where map = $1 and stops = $2 and deleted_at is null limit 1', [route.map, route.stops]);
	if (same.rows.length) return reply({ error: 'same', id: same.rows[0].id }, 409);
	const { rows } = await db.query<{ id: string }>('insert into route (user_id, map, name, note, nodes, stops) values ($1, $2, $3, $4, $5, $6) returning id', [
		me.id,
		route.map,
		route.name,
		note,
		route.nodes.filter((n) => nodes[n]), // the addon learns some the site does not know
		route.stops,
	]);
	return reply({ id: rows[0].id }, 201);
};

export const PUT: APIRoute = async ({ request, locals }) => {
	const me = locals.session?.user;
	if (!me) return no('signin', 401);
	const f = (await request.json().catch(() => null)) as { id?: string; vote?: boolean; flag?: string } | null;
	const id = String(f?.id ?? '');
	const route = ID.test(id) && (await db.query<{ user_id: string }>('select user_id from route where id = $1 and deleted_at is null', [id])).rows[0];
	if (!route) return no('route', 404);
	if (route.user_id === me.id) return no('own', 400);
	if (typeof f!.flag === 'string') {
		const reason = f!.flag.trim().slice(0, 300);
		if (!reason) return no('reason', 400);
		await db.query('insert into route_flag (route_id, user_id, reason) values ($1, $2, $3) on conflict (route_id, user_id) do update set reason = excluded.reason, ts = now()', [id, me.id, reason]);
		return reply({ ok: true });
	}
	if (f!.vote) await db.query('insert into route_vote (route_id, user_id) values ($1, $2) on conflict do nothing', [id, me.id]);
	else await db.query('delete from route_vote where route_id = $1 and user_id = $2', [id, me.id]);
	const { rows } = await db.query<{ votes: number }>('select count(*)::int as votes from route_vote where route_id = $1', [id]);
	return reply({ votes: rows[0].votes });
};

export const DELETE: APIRoute = async ({ url, locals }) => {
	const me = locals.session?.user;
	if (!me) return no('signin', 401);
	const id = url.searchParams.get('id') ?? '';
	if (!ID.test(id)) return no('route', 400);
	const r = await db.query('update route set deleted_at = now(), deleted_by = $2 where id = $1 and deleted_at is null and (user_id = $2 or $3)', [id, me.id, isStaff(me.role)]);
	return r.rowCount ? reply({ ok: true }) : no('route', 404);
};
