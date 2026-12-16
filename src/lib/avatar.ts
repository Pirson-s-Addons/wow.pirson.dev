// Profile pictures: resized to 256×256 WebP and kept in the database (the container's disk is replaced on every deploy).
import sharp from 'sharp';
import { auth } from './auth';
import { db } from './db';

export const MAX_UPLOAD = 5 * 1024 * 1024;

export async function saveAvatar(userId: string, input: ArrayBuffer | Buffer, headers: Headers) {
	const webp = await sharp(Buffer.from(input as ArrayBuffer), { animated: false }).rotate().resize(256, 256, { fit: 'cover' }).webp({ quality: 82 }).toBuffer();
	await db.query('insert into avatar (user_id, data) values ($1, $2) on conflict (user_id) do update set data = $2, updated_at = now()', [userId, webp]);
	await auth.api.updateUser({ body: { image: `/api/avatar/${userId}?v=${Date.now()}` }, headers });
}

export async function removeAvatar(userId: string, headers: Headers) {
	await db.query('delete from avatar where user_id = $1', [userId]);
	await auth.api.updateUser({ body: { image: null }, headers });
}

// Download a provider's picture (only from the hosts we expect) and keep our own copy.
export async function fetchImage(url: string) {
	const host = new URL(url).hostname;
	if (!/(^|\.)(googleusercontent\.com|blizzard\.com|battle\.net)$/.test(host)) throw new Error(`unexpected image host ${host}`);
	const res = await fetch(url, { signal: AbortSignal.timeout(10_000) });
	if (!res.ok) throw new Error(`image ${res.status}`);
	const buf = await res.arrayBuffer();
	if (buf.byteLength > MAX_UPLOAD) throw new Error('image too large');
	return buf;
}
