// Accounts: Better Auth with Battle.net (OAuth2) as the only sign-in for now. Server-only.
import { betterAuth, type BetterAuthOptions } from 'better-auth';
import { getMigrations } from 'better-auth/db/migration';
import { genericOAuth } from 'better-auth/plugins';
import pg from 'pg';

const env = process.env;

const options = {
	baseURL: env.BETTER_AUTH_URL,
	secret: env.BETTER_AUTH_SECRET,
	database: new pg.Pool({ connectionString: env.DATABASE_URL }),
	plugins: [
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
					// Battle.net gives no email, only { sub, id, battletag }; Better Auth needs one, so a placeholder that can never receive mail.
					mapProfileToUser: (p) => ({
						name: String(p.battletag ?? 'Adventurer'),
						email: `${p.sub ?? p.id}@battlenet.invalid`,
						emailVerified: false,
					}),
					// Keep the BattleTag current: players can change it.
					overrideUserInfo: true,
				},
			],
		}),
	],
} satisfies BetterAuthOptions;

// Create or update the user/session/account/verification tables at startup (only adds what is missing).
if (env.DATABASE_URL) await (await getMigrations(options)).runMigrations();

export const auth = betterAuth(options);
