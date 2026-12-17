// Image upload from the editor (admin only, middleware): stored as WebP (max 1600 px wide) in the database,
// since the container's disk is replaced on every deploy. Answers the Markdown-ready URL.
import type { APIRoute } from 'astro';
import { randomBytes } from 'node:crypto';
import sharp from 'sharp';
import { db } from '../../../lib/db';
import { MAX_UPLOAD } from '../../../lib/avatar';

export const prerender = false;

export const POST: APIRoute = async ({ request, locals }) => {
	const file = (await request.formData().catch(() => null))?.get('file');
	if (!(file instanceof File) || file.size === 0) return Response.json({ error: 'Falta la imagen' }, { status: 400 });
	if (file.size > MAX_UPLOAD) return Response.json({ error: 'La imagen pasa de 5 MB' }, { status: 413 });
	let webp: Buffer;
	try {
		// animated: true keeps GIF animations
		webp = await sharp(Buffer.from(await file.arrayBuffer()), { animated: true }).rotate().resize({ width: 1600, withoutEnlargement: true }).webp({ quality: 82 }).toBuffer();
	} catch {
		return Response.json({ error: 'No es una imagen válida' }, { status: 400 });
	}
	const id = randomBytes(9).toString('base64url');
	await db.query('insert into media (id, data, user_id) values ($1, $2, $3)', [id, webp, locals.session!.user.id]);
	return Response.json({ url: `/media/${id}.webp` });
};
