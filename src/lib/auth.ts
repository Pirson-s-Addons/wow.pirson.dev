// Accounts: Better Auth with email + password, Google and Battle.net, linkable to one user. Server-only.
import { betterAuth, type BetterAuthOptions } from 'better-auth';
import { getMigrations } from 'better-auth/db/migration';
import { admin, genericOAuth } from 'better-auth/plugins';
import { db, migrate } from './db';
import { sendMail } from './mail';

const env = process.env;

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
			sendMail(user.email, 'Reset your password · Restablece tu contraseña', 'Open this link to choose a new password (valid for 1 hour). Abre este enlace para elegir una contraseña nueva (válido 1 hora).', url),
	},
	emailVerification: {
		sendOnSignUp: true,
		autoSignInAfterVerification: true,
		sendVerificationEmail: ({ user, url }) =>
			sendMail(user.email, 'Confirm your email · Confirma tu correo', 'Open this link to confirm your email. Abre este enlace para confirmar tu correo.', url),
	},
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
		admin(), // role (user | admin), banned users cannot sign in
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
	],
} satisfies BetterAuthOptions;

// Create or update Better Auth's tables, then ours (both only add what is missing). Once, on the first request:
// importing this module must not touch the database, since the build imports it too.
let ready: Promise<void> | undefined;
export const ensureDb = () =>
	(ready ??= (async () => {
		await (await getMigrations(options)).runMigrations();
		await migrate();
	})().catch((e) => {
		ready = undefined; // retry on the next request
		throw e;
	}));

export const auth = betterAuth(options);
export type Session = typeof auth.$Infer.Session;
