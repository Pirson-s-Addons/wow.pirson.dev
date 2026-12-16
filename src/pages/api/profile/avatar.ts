// Upload of the user's own picture: kept as their "custom" picture and shown at once.
import type { APIRoute } from 'astro';
import { MAX_UPLOAD, setImage, storePicture } from '../../../lib/avatar';

export const prerender = false;

export const POST: APIRoute = async ({ request, locals }) => {
	const user = locals.session?.user;
	if (!user) return new Response('Unauthorized', { status: 401 });
	const file = (await request.formData()).get('file');
	if (!(file instanceof File) || !file.type.startsWith('image/')) return new Response('Not an image', { status: 400 });
	if (file.size > MAX_UPLOAD) return new Response('Max 5 MB', { status: 413 });
	let url: string;
	try {
		url = await storePicture(user.id, 'custom', await file.arrayBuffer());
	} catch {
		return new Response('Unreadable image', { status: 400 });
	}
	await setImage(url, request.headers);
	return new Response(null, { status: 204 });
};
