// Pages rendered per request (accounts, admin, APIs): banned IPs get a 403, the session is loaded, /admin is for admins only.
// Static pages never run this: Cloudflare blocks banned IPs there (see lib/cloudflare.ts).
import { defineMiddleware } from 'astro:middleware';
import { auth, ensureDb } from './lib/auth';
import { clientIp, isBanned } from './lib/db';

export const onRequest = defineMiddleware(async (ctx, next) => {
	if (ctx.isPrerendered) return next();
	await ensureDb();
	const ip = clientIp(ctx.request.headers);
	if (await isBanned(ip)) return new Response('Forbidden', { status: 403 });
	ctx.locals.ip = ip;
	// Better Auth reads its own session for its endpoints; other routes get it here.
	ctx.locals.session = ctx.url.pathname.startsWith('/api/auth/') ? null : await auth.api.getSession({ headers: ctx.request.headers });
	const adminArea = ctx.url.pathname.startsWith('/admin') || ctx.url.pathname.startsWith('/api/admin/');
	if (adminArea && ctx.locals.session?.user.role !== 'admin') {
		return ctx.url.pathname.startsWith('/api/') ? new Response('Forbidden', { status: 403 }) : ctx.redirect('/login/');
	}
	return next();
});
