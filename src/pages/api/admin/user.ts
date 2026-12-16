// Ban or unban an account (Better Auth's admin plugin: a banned user loses their sessions and cannot sign in).
import type { APIRoute } from 'astro';
import { auth } from '../../../lib/auth';

export const prerender = false;

export const POST: APIRoute = async ({ request, redirect }) => {
	const f = await request.formData();
	const userId = String(f.get('userId') ?? '');
	const headers = request.headers;
	if (f.get('action') === 'ban') await auth.api.banUser({ body: { userId, banReason: String(f.get('reason') ?? '').slice(0, 200) || undefined }, headers });
	else if (f.get('action') === 'unban') await auth.api.unbanUser({ body: { userId }, headers });
	return redirect('/admin/users/');
};
