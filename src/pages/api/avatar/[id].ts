import type { APIRoute } from 'astro';
import { db } from '../../../lib/db';

export const prerender = false;

export const GET: APIRoute = async ({ params }) => {
	const { rows } = await db.query<{ data: Buffer }>('select data from avatar where user_id = $1', [params.id]);
	if (!rows[0]) return new Response('Not found', { status: 404 });
	// the URL carries ?v=<time of upload>, so it can be cached for good
	return new Response(new Uint8Array(rows[0].data), { headers: { 'content-type': 'image/webp', 'cache-control': 'public, max-age=31536000, immutable' } });
};
