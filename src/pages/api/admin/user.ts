// Ban or unban an account (Better Auth's admin plugin: a banned user loses their sessions and cannot sign in),
// or change its role (admin only). A moderator cannot touch staff accounts.
import type { APIRoute } from 'astro';
import { auth } from '../../../lib/auth';
import { db } from '../../../lib/db';
import { isStaff } from '../../../lib/admin';

export const prerender = false;

const ROLES = ['user', 'moderator', 'admin'] as const;

export const POST: APIRoute = async ({ request, redirect, locals }) => {
	const f = await request.formData();
	const userId = String(f.get('userId') ?? '');
	const action = f.get('action');
	const headers = request.headers;
	const me = locals.session!.user;
	const target = (await db.query<{ role: string | null }>('select role from "user" where id = $1', [userId])).rows[0];
	if (!target || userId === me.id) return new Response('Not found', { status: 404 });
	if (me.role !== 'admin' && (isStaff(target.role) || action === 'role')) return new Response('Forbidden', { status: 403 });
	if (action === 'ban') await auth.api.banUser({ body: { userId, banReason: String(f.get('reason') ?? '').slice(0, 200) || undefined }, headers });
	else if (action === 'unban') await auth.api.unbanUser({ body: { userId }, headers });
	else if (action === 'role') {
		const role = ROLES.find((r) => r === f.get('role'));
		if (!role) return new Response('Bad role', { status: 400 });
		await auth.api.setRole({ body: { userId, role }, headers });
	}
	return redirect('/admin/users/');
};
