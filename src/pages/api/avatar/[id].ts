import type { APIRoute } from 'astro';
import { db } from '../../../lib/db';
import { KINDS } from '../../../lib/picture';

export const prerender = false;

export const GET: APIRoute = async ({ params, url }) => {
	const k = url.searchParams.get('k') ?? 'custom';
	if (!(KINDS as readonly string[]).includes(k)) return new Response('Not found', { status: 404 });
	const { rows } = await db.query<{ data: Buffer }>('select data from avatar where user_id = $1 and kind = $2', [params.id, k]);
	if (!rows[0]) return new Response('Not found', { status: 404 });
	// the URL carries ?v=<time of upload>, so it can be cached for good
	return new Response(new Uint8Array(rows[0].data), { headers: { 'content-type': 'image/webp', 'cache-control': 'public, max-age=31536000, immutable' } });
};
