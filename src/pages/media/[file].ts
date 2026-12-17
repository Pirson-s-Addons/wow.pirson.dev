// Images uploaded from the content editor (see api/admin/media.ts). Never change once stored, so cached for good.
import type { APIRoute } from 'astro';
import { db } from '../../lib/db';

export const prerender = false;

export const GET: APIRoute = async ({ params }) => {
	const id = params.file?.replace(/\.webp$/, '');
	const { rows } = await db.query<{ data: Buffer }>('select data from media where id = $1', [id]);
	if (!rows[0]) return new Response('Not found', { status: 404 });
	return new Response(new Uint8Array(rows[0].data), { headers: { 'content-type': 'image/webp', 'cache-control': 'public, max-age=31536000, immutable' } });
};
