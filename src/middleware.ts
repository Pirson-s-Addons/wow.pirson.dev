// Pages rendered per request (accounts, admin, APIs): banned IPs get a 403, the session is loaded, /admin is for staff (see lib/admin.ts)
// with two-step verification on. Static pages never run this: Cloudflare blocks banned IPs there (see lib/cloudflare.ts).
import { defineMiddleware } from 'astro:middleware';
import { auth, ensureDb } from './lib/auth';
import { clientIp, isBanned } from './lib/db';
import { allowed, isStaff } from './lib/admin';
import { pending } from './lib/second-factor';

export const onRequest = defineMiddleware(async (ctx, next) => {
	if (ctx.isPrerendered) return next();
	await ensureDb();
	const ip = clientIp(ctx.request.headers);
	if (await isBanned(ip)) return new Response('Forbidden', { status: 403 });
	ctx.locals.ip = ip;
	const path = ctx.url.pathname;
	// Better Auth reads its own session for its endpoints; other routes get it here.
	const session = path.startsWith('/api/auth/') ? null : await auth.api.getSession({ headers: ctx.request.headers });
	ctx.locals.codeMissing = pending(session);
	ctx.locals.session = ctx.locals.codeMissing ? null : session;
	if (path.startsWith('/admin') || path.startsWith('/api/admin/')) {
		const user = ctx.locals.session?.user;
		const ok = allowed(user?.role, path);
		if (!ok || !user?.twoFactorEnabled) {
			if (path.startsWith('/api/')) return new Response('Forbidden', { status: 403 });
			if (ok) return ctx.redirect('/es/account/?staff=1#two-step'); // the panel shows everybody's data: a password alone is not enough
			return ctx.redirect(isStaff(user?.role) ? '/admin/users/' : user ? '/es/account/' : '/es/login/?next=/admin/'); // a moderator's home is the user list
		}
	}
	return next();
});
