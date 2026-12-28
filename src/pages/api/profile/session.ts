// Close one of your own sessions (the list at /account/). The browser never gets the other sessions' tokens, only their ids.
import type { APIRoute } from 'astro';
import { db } from '../../../lib/db';

export const prerender = false;

export const POST: APIRoute = async ({ request, locals }) => {
	if (!locals.session) return new Response('Unauthorized', { status: 401 });
	const { id } = (await request.json().catch(() => ({}))) as { id?: unknown };
	const { rowCount } = await db.query('delete from session where id = $1 and "userId" = $2', [String(id ?? ''), locals.session.user.id]);
	return Response.json({ ok: true }, { status: rowCount ? 200 : 404 });
};
