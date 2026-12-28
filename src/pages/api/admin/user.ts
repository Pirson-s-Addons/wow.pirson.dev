// What the staff can do to an account: ban or unban it (Better Auth's admin plugin: a banned user loses their sessions and
// cannot sign in), close its sessions and, admins only, change its role or turn off its two-step verification (lost phone).
// A moderator cannot touch staff accounts.
import type { APIRoute } from 'astro';
import { auth, securityNotice } from '../../../lib/auth';
import { db, logStaff } from '../../../lib/db';
import { isStaff } from '../../../lib/admin';

export const prerender = false;

const ROLES = ['user', 'moderator', 'admin'] as const;
const ADMIN_ONLY = ['role', 'two-step-off'];

export const POST: APIRoute = async ({ request, redirect, locals }) => {
	const f = await request.formData();
	const userId = String(f.get('userId') ?? '');
	const action = String(f.get('action') ?? '');
	const headers = request.headers;
	const me = locals.session!.user;
	const target = (await db.query<{ role: string | null; name: string; email: string }>('select role, name, email from "user" where id = $1', [userId])).rows[0];
	if (!target || userId === me.id) return new Response('Not found', { status: 404 });
	if (me.role !== 'admin' && (isStaff(target.role) || ADMIN_ONLY.includes(action))) return new Response('Forbidden', { status: 403 });
	let detail = '';
	if (action === 'ban') {
		detail = String(f.get('reason') ?? '').slice(0, 200);
		await auth.api.banUser({ body: { userId, banReason: detail || undefined }, headers });
	} else if (action === 'unban') await auth.api.unbanUser({ body: { userId }, headers });
	else if (action === 'close-sessions') await db.query('delete from session where "userId" = $1', [userId]);
	else if (action === 'two-step-off') {
		await db.query('delete from "twoFactor" where "userId" = $1', [userId]);
		await db.query('update "user" set "twoFactorEnabled" = false where id = $1', [userId]);
		securityNotice('twoStepOff', target, request);
	} else if (action === 'role') {
		const role = ROLES.find((r) => r === f.get('role'));
		if (!role) return new Response('Bad role', { status: 400 });
		detail = role;
		await auth.api.setRole({ body: { userId, role }, headers });
	} else return new Response('Bad action', { status: 400 });
	await logStaff(me.id, action, detail ? `${target.name}: ${detail}` : target.name);
	return redirect(`/admin/users/${userId}/`);
};
