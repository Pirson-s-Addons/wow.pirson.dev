// Profile picture from a linked account (Google's picture, Battle.net's top character), or none.
import type { APIRoute } from 'astro';
import { auth } from '../../../lib/auth';
import { fetchImage, removeAvatar, saveAvatar } from '../../../lib/avatar';
import { characterAvatar } from '../../../lib/blizzard';

export const prerender = false;

export const POST: APIRoute = async ({ request, locals }) => {
	const user = locals.session?.user;
	if (!user) return new Response('Unauthorized', { status: 401 });
	const { source } = await request.json().catch(() => ({}));
	const headers = request.headers;
	try {
		if (source === 'none') await removeAvatar(user.id, headers);
		else if (source === 'google' || source === 'battlenet') {
			const { accessToken } = await auth.api.getAccessToken({ body: { providerId: source }, headers });
			let url: string | null = null;
			if (source === 'google') {
				const res = await fetch('https://openidconnect.googleapis.com/v1/userinfo', { headers: { authorization: `Bearer ${accessToken}` } });
				url = res.ok ? (await res.json()).picture?.replace(/=s\d+-c$/, '=s256-c') : null;
			} else url = await characterAvatar(accessToken);
			if (!url) return new Response(source === 'google' ? 'Google has no picture for you.' : 'No character found: they appear from level 10 after logging out.', { status: 404 });
			await saveAvatar(user.id, await fetchImage(url), headers);
		} else return new Response('Bad source', { status: 400 });
	} catch (e) {
		console.error('[photo]', e);
		return new Response(source === 'battlenet' ? 'Battle.net did not answer. Check "Community sites and apps" in your Blizzard privacy settings.' : 'Could not get the picture. Try signing in again.', { status: 502 });
	}
	return new Response(null, { status: 204 });
};
