// Hide or restore a shared farming route (staff, middleware). Its reports are settled either way.
import type { APIRoute } from 'astro';
import { db, logStaff } from '../../../lib/db';

export const prerender = false;

export const POST: APIRoute = async ({ request, redirect, locals }) => {
	const f = await request.formData();
	const id = String(f.get('id') ?? '');
	const action = String(f.get('action') ?? '');
	if (!/^\d{1,15}$/.test(id) || !['hide', 'restore', 'fine'].includes(action)) return new Response('Bad request', { status: 400 });
	const me = locals.session!.user.id;
	if (action === 'hide') await db.query('update route set deleted_at = now(), deleted_by = $2 where id = $1', [id, me]);
	if (action === 'restore') await db.query('update route set deleted_at = null, deleted_by = null where id = $1', [id]);
	await db.query('delete from route_flag where route_id = $1', [id]);
	if (action !== 'fine') await logStaff(me, `route-${action}`, id);
	return redirect('/admin/routes/');
};
