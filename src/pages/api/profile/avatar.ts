import type { APIRoute } from 'astro';
import { MAX_UPLOAD, saveAvatar } from '../../../lib/avatar';

export const prerender = false;

export const POST: APIRoute = async ({ request, locals }) => {
	const user = locals.session?.user;
	if (!user) return new Response('Unauthorized', { status: 401 });
	const file = (await request.formData()).get('file');
	if (!(file instanceof File) || !file.type.startsWith('image/')) return new Response('Not an image', { status: 400 });
	if (file.size > MAX_UPLOAD) return new Response('Max 5 MB', { status: 413 });
	try {
		await saveAvatar(user.id, await file.arrayBuffer(), request.headers);
	} catch {
		return new Response('Unreadable image', { status: 400 });
	}
	return new Response(null, { status: 204 });
};
