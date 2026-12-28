// Two-step verification and the sign-in log, on top of Better Auth's twoFactor plugin. Server-only.
// That plugin only asks for the code after a password. Here a session of someone with two-step on is worth nothing
// until it passes the code, however it was opened (Google, Battle.net, a confirmation link): session.mfaAt.
import type { BetterAuthPlugin } from 'better-auth';
import { createAuthMiddleware, getSessionFromCtx, isAPIError } from 'better-auth/api';
import { clientIp, db, geo } from './db';

type Maybe = { user: { twoFactorEnabled?: boolean | null }; session: { mfaAt?: Date | null } } | null | undefined;
export const pending = (s: Maybe) => !!s?.user.twoFactorEnabled && !s.session.mfaAt;

const VERIFY = /^\/two-factor\/verify-(totp|backup-code)$/;
// What a session still waiting for its code may call (paths under /api/auth).
export const openToPending = (path: string) => VERIFY.test(path) || path === '/sign-out' || /^\/(sign-in|callback|oauth2\/callback)\//.test(path);

const METHODS: Record<string, string> = { '/sign-in/email': 'email', '/verify-email': 'link' };

// Must go after twoFactor() in the plugins: it reads the session that plugin leaves (none while the code is missing).
export const signInLog = {
	id: 'sign-in-log',
	schema: { session: { fields: { mfaAt: { type: 'date', required: false, input: false } } } },
	hooks: {
		after: [
			{
				matcher: () => true,
				handler: createAuthMiddleware(async (ctx) => {
					const path = ctx.path ?? '';
					const fresh = ctx.context.newSession?.session;
					const before = ctx.context.session?.session;
					const passed = VERIFY.test(path) && !isAPIError(ctx.context.returned);
					const id = fresh?.id ?? (passed ? (await getSessionFromCtx(ctx))?.session.id : undefined);
					if (!id) return;
					if (passed) await db.query('update session set "mfaAt" = now() where id = $1', [id]);

					// the same visit going on in another session (two-step turned on or off, password changed)
					if (before && before.id !== id && before.userId === fresh?.userId) return void (await db.query('update login set session_id = $2, mfa = mfa or $3 where session_id = $1', [before.id, id, passed]));
					if (before || !fresh) return void (passed && (await db.query('update login set mfa = true where session_id = $1', [id])));

					const h = ctx.headers ?? new Headers();
					const { country, city } = geo(h);
					// true: gave the code; false: was asked and has not given it; null: the account did not ask
					const mfa = passed || (ctx.context.newSession?.user.twoFactorEnabled ? false : null);
					const method = METHODS[path] ?? (passed ? 'email' : (ctx.params?.id ?? ctx.params?.providerId ?? ctx.body?.provider ?? 'unknown'));
					await db.query('insert into login (user_id, session_id, method, mfa, ip, country, city, ua) values ($1, $2, $3, $4, $5, $6, $7, $8)', [fresh.userId, id, method, mfa, clientIp(h), country, city, h.get('user-agent')?.slice(0, 400)]);
				}),
			},
		],
	},
} satisfies BetterAuthPlugin;

// The plugin counts wrong codes only while signing in with a password. For a session that waits for its code the same
// budget is kept here (10 wrong ones close the account's codes for 15 minutes), or they could be tried without end.
export async function verifyPending(userId: string, run: () => Promise<Response>) {
	const { rowCount } = await db.query('select 1 from "twoFactor" where "userId" = $1 and "lockedUntil" > now()', [userId]);
	if (rowCount) return Response.json({ code: 'ACCOUNT_TEMPORARILY_LOCKED' }, { status: 429 });
	const res = await run();
	if (res.ok) await db.query('update "twoFactor" set "failedVerificationCount" = 0, "lockedUntil" = null where "userId" = $1', [userId]);
	else if (res.status === 401)
		await db.query(
			`update "twoFactor" set "failedVerificationCount" = case when coalesce("failedVerificationCount", 0) >= 9 then 0 else coalesce("failedVerificationCount", 0) + 1 end,
			        "lockedUntil" = case when coalesce("failedVerificationCount", 0) >= 9 then now() + interval '15 minutes' end where "userId" = $1`,
			[userId],
		);
	return res;
}
