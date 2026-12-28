// Comments of a blog post or a shared route. Anyone reads; a signed-in user writes (one every 20 s); the author or staff hide one.
import type { APIRoute } from 'astro';
import { db } from '../../lib/db';
import { isStaff } from '../../lib/admin';

export const prerender = false;

const MAX = 2000;
const POST_ID = /^(es\/)?blog\/[a-z0-9-]+$|^route\/\d{1,15}$/;

export const GET: APIRoute = async ({ url, locals }) => {
	const page = url.searchParams.get('page') ?? '';
	if (!POST_ID.test(page)) return new Response('Bad page', { status: 400 });
	const me = locals.session?.user;
	const { rows } = await db.query<{ id: string; user_id: string; name: string; image: string | null; body: string; created_at: Date }>(
		`select c.id, c.user_id, u.name, u.image, c.body, c.created_at from comment c join "user" u on u.id = c.user_id
		  where c.page_id = $1 and c.deleted_at is null order by c.created_at`,
		[page],
	);
	return Response.json({
		me: me ? { name: me.name } : null,
		comments: rows.map((r) => ({
			id: r.id,
			name: r.name,
			image: r.image,
			body: r.body,
			at: r.created_at,
			canDelete: !!me && (me.id === r.user_id || isStaff(me.role)),
		})),
	});
};

export const POST: APIRoute = async ({ request, locals }) => {
	const me = locals.session?.user;
	if (!me) return Response.json({ error: 'signin' }, { status: 401 });
	const f = (await request.json().catch(() => null)) as { page?: string; body?: string } | null;
	const page = String(f?.page ?? '');
	const body = String(f?.body ?? '').trim();
	if (!body || body.length > MAX) return Response.json({ error: 'length' }, { status: 400 });
	const route = /^route\/(\d{1,15})$/.exec(page)?.[1];
	const post = route
		? await db.query('select 1 from route where id = $1 and deleted_at is null', [route])
		: await db.query("select 1 from page where id = $1 and body is not null and not coalesce((data->>'draft')::boolean, false)", [page]);
	if (!POST_ID.test(page) || !post.rowCount) return Response.json({ error: 'page' }, { status: 404 });
	const recent = await db.query("select 1 from comment where user_id = $1 and created_at > now() - interval '20 seconds'", [me.id]);
	if (recent.rowCount) return Response.json({ error: 'slow' }, { status: 429 });
	await db.query('insert into comment (page_id, user_id, body) values ($1, $2, $3)', [page, me.id, body]);
	return Response.json({ ok: true });
};

export const DELETE: APIRoute = async ({ url, locals }) => {
	const me = locals.session?.user;
	if (!me) return new Response('Unauthorized', { status: 401 });
	const id = url.searchParams.get('id') ?? '';
	if (!/^\d+$/.test(id)) return new Response('Bad id', { status: 400 });
	const r = await db.query('update comment set deleted_at = now(), deleted_by = $2 where id = $1 and deleted_at is null and (user_id = $2 or $3)', [
		id,
		me.id,
		isStaff(me.role),
	]);
	return r.rowCount ? Response.json({ ok: true }) : new Response('Not found', { status: 404 });
};
