// Choose which picture to show: battlenet | google | custom (one already kept, or brought in now), or none.
// refresh: true downloads the provider's picture again (a new main character, a new Google photo).
import type { APIRoute } from 'astro';
import { importPicture, pictures, setImage } from '../../../lib/avatar';

export const prerender = false;

export const POST: APIRoute = async ({ request, locals }) => {
	const user = locals.session?.user;
	if (!user) return new Response('Unauthorized', { status: 401 });
	const { source, refresh } = await request.json().catch(() => ({}));
	const headers = request.headers;
	if (source === 'none') return (await setImage(null, headers), new Response(null, { status: 204 }));
	if (source !== 'battlenet' && source !== 'google' && source !== 'custom') return new Response('Bad source', { status: 400 });
	let url = refresh ? undefined : (await pictures(user.id)).get(source);
	if (!url && source !== 'custom') {
		try {
			url = (await importPicture(user.id, source, headers)) ?? undefined;
		} catch (e) {
			console.error('[photo]', e);
			return new Response(source === 'battlenet' ? 'BNET_DOWN' : 'GOOGLE_DOWN', { status: 424 }); // not 502: Cloudflare swaps a 502's body for its own page. Profile.astro words the codes
		}
	}
	if (!url) return new Response(source === 'google' ? 'NO_GOOGLE_PICTURE' : source === 'battlenet' ? 'NO_CHARACTER' : 'NO_UPLOAD', { status: 404 });
	await setImage(url, headers);
	return new Response(null, { status: 204 });
};
