// The signed-in user's characters, from Battle.net: { characters: Pc[] }. Nothing is kept here; the browser puts them with
// the ones it has (src/components/tools/Characters.tsx) and those go to the account like the rest (api/data.ts).
import type { APIRoute } from 'astro';
import { tokenFor } from '../../lib/avatar';
import { characters } from '../../lib/blizzard';

export const prerender = false;

const say = (body: unknown, status = 200) => Response.json(body, { status, headers: { 'cache-control': 'no-store' } });

export const GET: APIRoute = async ({ request, locals }) => {
	if (!locals.session?.user) return say({ error: 'SIGNED_OUT' }, 401);
	try {
		const token = await tokenFor('battlenet', request.headers);
		if (!token) return say({ error: 'NOT_LINKED' }, 404);
		return say({ characters: await characters(token) });
	} catch (e) {
		console.error('[characters]', e);
		return say({ error: 'BNET_DOWN' }, 424); // not 502: Cloudflare swaps its body for its own page
	}
};
