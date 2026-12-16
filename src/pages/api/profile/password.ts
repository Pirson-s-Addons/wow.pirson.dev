// First password for an account created with Google or Battle.net (Better Auth only offers this server-side).
import type { APIRoute } from 'astro';
import { auth, hasRealEmail } from '../../../lib/auth';

export const prerender = false;

export const POST: APIRoute = async ({ request, locals }) => {
	const user = locals.session?.user;
	if (!user) return new Response('Unauthorized', { status: 401 });
	// a password needs an email to sign in with and to recover it
	if (!hasRealEmail(user.email) || !user.emailVerified) return Response.json({ code: 'EMAIL_NOT_VERIFIED' }, { status: 400 });
	const { password } = await request.json().catch(() => ({}));
	if (typeof password !== 'string' || password.length < 10 || password.length > 128) return Response.json({ code: 'PASSWORD_TOO_SHORT' }, { status: 400 });
	try {
		await auth.api.setPassword({ body: { newPassword: password }, headers: request.headers });
	} catch (e) {
		return Response.json({ message: (e as Error).message }, { status: 400 }); // e.g. a password already exists
	}
	return Response.json({ ok: true });
};
