import type { APIRoute } from 'astro';
import { auth } from '../../../lib/auth';
import { openToPending, pending, verifyPending } from '../../../lib/second-factor';

export const prerender = false;

// Every Better Auth endpoint: /api/auth/sign-in/social, /api/auth/callback/battlenet, /api/auth/sign-out…
export const ALL: APIRoute = async ({ request, params }) => {
	const path = `/${params.all ?? ''}`;
	// The panel goes through /api/admin/*, with its own rules (a moderator cannot touch the staff); this door would skip them.
	if (path.startsWith('/admin/')) return new Response('Not found', { status: 404 });
	const session = await auth.api.getSession({ headers: request.headers });
	if (!pending(session)) return auth.handler(request);
	// signed in, but the two-step code is missing: to the rest of the site there is no session yet
	if (path === '/get-session') return Response.json(null);
	if (!openToPending(path)) return Response.json({ code: 'TWO_FACTOR_REQUIRED' }, { status: 403 });
	return path.startsWith('/two-factor/') ? verifyPending(session!.user.id, () => auth.handler(request)) : auth.handler(request);
};
