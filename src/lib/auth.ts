// Accounts: Better Auth with email + password, Google and Battle.net, linkable to one user. Server-only.
import { betterAuth, type BetterAuthOptions } from 'better-auth';
import { createAuthMiddleware, isAPIError } from 'better-auth/api';
import { getMigrations } from 'better-auth/db/migration';
import { admin, captcha, genericOAuth } from 'better-auth/plugins';
import { adminAc, defaultAc, userAc } from 'better-auth/plugins/admin/access';
import { db, migrate } from './db';
import { langOf, sendMail, type Lang } from './mail';
import { startStatusPoll } from './reports';

const env = process.env;
const SITE = 'https://wow.pirson.dev';
const page = (lang: Lang, path: string) => `${SITE}${lang === 'es' ? '/es' : ''}${path}`;
// Security notice after any password change; a failed send must not undo the change, so it only logs.
const passwordChanged = (user: { email: string; name: string }, req?: Request) => {
	const lang = langOf(req?.headers.get('referer'), req?.url);
	sendMail('password', user.email, user.name, page(lang, '/forgot-password/'), lang).catch((e) => console.error('[mail] password notice', e));
};

// Placeholder email of a Battle.net sign-up (Battle.net shares no email); it can never receive mail.
export const PLACEHOLDER = '@battlenet.invalid';
export const hasRealEmail = (email: string) => !email.endsWith(PLACEHOLDER);

const options = {
	appName: "Pirson's Addons",
	baseURL: env.BETTER_AUTH_URL,
	secret: env.BETTER_AUTH_SECRET,
	database: db,
	emailAndPassword: {
		enabled: true,
		requireEmailVerification: true,
		minPasswordLength: 10,
		sendResetPassword: ({ user, url }) =>
			sendMail('reset', user.email, user.name, url),
		onPasswordReset: async ({ user }, req) => passwordChanged(user, req),
	},
	emailVerification: {
		sendOnSignUp: true,
		autoSignInAfterVerification: true,
		sendVerificationEmail: ({ user, url }) =>
			sendMail('verify', user.email, user.name, url),
		// Welcome once, on the first confirmation; a later change of email also lands here, so older accounts are skipped.
		afterEmailVerification: async (user, req) => {
			if (Date.now() - new Date(user.createdAt).getTime() > 86_400_000) return;
			const lang = langOf(req?.url, req?.headers.get('referer'));
			sendMail('welcome', user.email, user.name, page(lang, '/account/'), lang).catch((e) => console.error('[mail] welcome', e));
		},
	},
	hooks: {
		// change-password (profile form) and set-password (profile/password.ts) have no callback of their own
		after: createAuthMiddleware(async (ctx) => {
			if (ctx.path !== '/change-password' && ctx.path !== '/set-password') return;
			if (isAPIError(ctx.context.returned)) return;
			const user = ctx.context.newSession?.user ?? ctx.context.session?.user;
			if (user) passwordChanged(user, ctx.request);
		}),
	},
	// behind Cloudflare and Traefik: the visitor's address is in cf-connecting-ip (rate limits are per IP)
	advanced: { ipAddress: { ipAddressHeaders: ['cf-connecting-ip', 'x-forwarded-for'] } },
	socialProviders: {
		google: { clientId: env.GOOGLE_CLIENT_ID ?? '', clientSecret: env.GOOGLE_CLIENT_SECRET ?? '' },
	},
	account: {
		// Google proves the email, so a Google sign-in joins an existing account with that email.
		accountLinking: { enabled: true, trustedProviders: ['google', 'battlenet'], allowDifferentEmails: true },
	},
	user: {
		additionalFields: { battletag: { type: 'string', required: false, input: false } },
		// A Battle.net user's placeholder email is unverified, so it changes at once and the new one gets a confirmation link.
		changeEmail: { enabled: true, updateEmailWithoutVerification: true },
		deleteUser: { enabled: true },
	},
	plugins: [
		// role user | moderator | admin; banned users cannot sign in. Moderators list and ban, nothing else.
		admin({ ac: defaultAc, roles: { admin: adminAc, user: userAc, moderator: defaultAc.newRole({ user: ['list', 'get', 'ban'], session: ['list', 'revoke'] }) } }),
		genericOAuth({
			config: [
				{
					providerId: 'battlenet',
					name: 'Battle.net',
					clientId: env.BNET_CLIENT_ID ?? '',
					clientSecret: env.BNET_CLIENT_SECRET,
					authorizationUrl: 'https://oauth.battle.net/authorize',
					tokenUrl: 'https://oauth.battle.net/token',
					userInfoUrl: 'https://oauth.battle.net/userinfo',
					scopes: ['openid', 'wow.profile'],
					mapProfileToUser: (p) => ({
						name: String(p.battletag ?? 'Adventurer'),
						battletag: p.battletag ? String(p.battletag) : undefined,
						email: `${p.sub ?? p.id}${PLACEHOLDER}`,
						emailVerified: false,
					}),
				},
			],
		}),
		// Turnstile on the two forms that send emails; off until TURNSTILE_SECRET_KEY is set.
		...(env.TURNSTILE_SECRET_KEY
			? [captcha({ provider: 'cloudflare-turnstile', secretKey: env.TURNSTILE_SECRET_KEY, endpoints: ['/sign-up/email', '/request-password-reset'] })]
			: []),
	],
} satisfies BetterAuthOptions;

// Create or update Better Auth's tables, then ours (both only add what is missing). Once, on the first request:
// importing this module must not touch the database, since the build imports it too.
let ready: Promise<void> | undefined;
export const ensureDb = () =>
	(ready ??= (async () => {
		await (await getMigrations(options)).runMigrations();
		await migrate();
		startStatusPoll();
	})().catch((e) => {
		ready = undefined; // retry on the next request
		throw e;
	}));

export const auth = betterAuth(options);
export type Session = typeof auth.$Infer.Session;
