// Profile pictures: one per source (an upload, Google's picture, the Battle.net character), resized to 256×256 WebP
// and kept in the database (the container's disk is replaced on every deploy). user.image points at the chosen one.
import sharp from 'sharp';
import { auth } from './auth';
import { battletagOf, characterAvatar } from './blizzard';
import { db } from './db';

export const MAX_UPLOAD = 5 * 1024 * 1024;
export { KINDS, chosen, pictureUrl, type Kind } from './picture';
import { allowedImageHost, chosen, pictureUrl, type Kind } from './picture';

export async function storePicture(userId: string, kind: Kind, input: ArrayBuffer | Buffer) {
	const webp = await sharp(Buffer.from(input as ArrayBuffer), { animated: false }).rotate().resize(256, 256, { fit: 'cover' }).webp({ quality: 82 }).toBuffer();
	const { rows } = await db.query<{ updated_at: Date }>(
		'insert into avatar (user_id, kind, data) values ($1, $2, $3) on conflict (user_id, kind) do update set data = $3, updated_at = now() returning updated_at',
		[userId, kind, webp],
	);
	return pictureUrl(userId, kind, rows[0].updated_at);
}

export const pictures = async (userId: string) =>
	new Map((await db.query<{ kind: Kind; updated_at: Date }>('select kind, updated_at from avatar where user_id = $1', [userId])).rows.map((r) => [r.kind, pictureUrl(userId, r.kind, r.updated_at)]));

export const setImage = (image: string | null, headers: Headers) => auth.api.updateUser({ body: { image }, headers });

// Download a provider's picture (only from the hosts we expect).
export async function fetchImage(url: string) {
	const host = new URL(url).hostname;
	if (!allowedImageHost(host)) throw new Error(`unexpected image host ${host}`);
	const res = await fetch(url, { signal: AbortSignal.timeout(10_000) });
	if (!res.ok) throw new Error(`image ${res.status}`);
	const buf = await res.arrayBuffer();
	if (buf.byteLength > MAX_UPLOAD) throw new Error('image too large');
	return buf;
}

// Google's picture or the top Battle.net character, with the user's own token; null when there is none.
// get-access-token wants Better Auth's own account id (it refreshes an expired token itself)
export async function tokenFor(provider: 'google' | 'battlenet', headers: Headers) {
	const account = (await auth.api.listUserAccounts({ headers })).find((a) => a.providerId === provider);
	return account ? (await auth.api.getAccessToken({ body: { accountId: account.id }, headers })).accessToken : null;
}

export async function providerPictureUrl(provider: 'google' | 'battlenet', headers: Headers) {
	const accessToken = await tokenFor(provider, headers);
	if (!accessToken) return null;
	if (provider === 'battlenet') return characterAvatar(accessToken);
	const res = await fetch('https://openidconnect.googleapis.com/v1/userinfo', { headers: { authorization: `Bearer ${accessToken}` }, signal: AbortSignal.timeout(10_000) });
	return res.ok ? (((await res.json()).picture as string | undefined)?.replace(/=s\d+-c$/, '=s256-c') ?? null) : null;
}

export async function importPicture(userId: string, provider: 'google' | 'battlenet', headers: Headers) {
	const url = await providerPictureUrl(provider, headers);
	return url ? storePicture(userId, provider, await fetchImage(url)) : null;
}

// The BattleTag of a Battle.net linked to an existing account (a Battle.net sign-up gets it at once,
// see mapProfileToUser in auth.ts). Once per process; the field is server-only, so it is written directly.
const triedTag = new Set<string>();
export async function ensureBattletag(user: { id: string; battletag?: string | null }, providers: Set<string>, headers: Headers) {
	if (user.battletag || !providers.has('battlenet') || triedTag.has(user.id)) return user.battletag ?? null;
	triedTag.add(user.id);
	try {
		const token = await tokenFor('battlenet', headers);
		const tag = token ? await battletagOf(token) : null;
		if (tag) await db.query('update "user" set battletag = $1 where id = $2', [tag, user.id]);
		return tag;
	} catch (e) {
		console.error('[avatar] battletag', e);
		return null;
	}
}

// Once per process and account: bring in the pictures of newly linked accounts (a character with no
// picture yet is not asked for again until the next deploy). The first one becomes the user's picture
// when they have none, or only Google's outside URL.
const tried = new Set<string>();
export async function importMissing(user: { id: string; image?: string | null }, providers: Set<string>, have: Map<Kind, string>, headers: Headers) {
	let image = user.image ?? null;
	for (const p of ['battlenet', 'google'] as const) {
		const key = `${user.id}:${p}`;
		if (!providers.has(p) || have.has(p) || tried.has(key)) continue;
		tried.add(key);
		try {
			const url = await importPicture(user.id, p, headers);
			if (!url) continue;
			have.set(p, url);
			if (chosen(image) === 'none' || chosen(image) === 'external') await setImage((image = url), headers);
		} catch (e) {
			console.error(`[avatar] import ${p}`, e);
		}
	}
	return image;
}
