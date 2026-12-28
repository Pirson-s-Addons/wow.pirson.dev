// Hide or restore a blog comment (staff, middleware).
import type { APIRoute } from 'astro';
import { db, logStaff } from '../../../lib/db';

export const prerender = false;

export const POST: APIRoute = async ({ request, redirect, locals }) => {
	const f = await request.formData();
	const id = String(f.get('id') ?? '');
	if (!/^\d+$/.test(id)) return new Response('Bad id', { status: 400 });
	if (f.get('action') !== 'hide' && f.get('action') !== 'restore') return new Response('Bad action', { status: 400 });
	if (f.get('action') === 'hide') await db.query('update comment set deleted_at = now(), deleted_by = $2 where id = $1', [id, locals.session!.user.id]);
	else await db.query('update comment set deleted_at = null, deleted_by = null where id = $1', [id]);
	await logStaff(locals.session!.user.id, `comment-${f.get('action')}`, id);
	return redirect('/admin/comments/');
};
