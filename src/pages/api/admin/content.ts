// Editor actions on a guide or post (admin only, middleware): save a draft, publish it (and rebuild the site),
// discard the draft, delete a blog post, create a blog post, or just rebuild.
import type { APIRoute } from 'astro';
import { logStaff } from '../../../lib/db';
import { deletePost, deploy, discardDraft, getPage, parseId, publish, saveDraft, slugify, validate } from '../../../lib/pages';

export const prerender = false;

const json = (body: object, status = 200) => Response.json(body, { status });

export const POST: APIRoute = async ({ request, locals }) => {
	const f = (await request.json().catch(() => null)) as { action?: string; id?: string; data?: unknown; body?: unknown; lang?: string; title?: string } | null;
	if (!f) return json({ error: 'Petición no válida' }, 400);
	const userId = locals.session!.user.id;

	if (f.action === 'deploy') return json(await deploy());

	if (f.action === 'create') {
		const slug = slugify(String(f.title ?? ''));
		if (!slug) return json({ error: 'Pon un título' }, 400);
		const id = `${f.lang === 'es' ? 'es/' : ''}blog/${slug}`;
		if (await getPage(id)) return json({ error: 'Ya hay un post con ese título' }, 409);
		const data = { title: String(f.title).trim().slice(0, 120), description: '', date: new Date().toISOString().slice(0, 10), authors: 'pirson', draft: true };
		await saveDraft(id, data, '');
		return json({ id });
	}

	const id = String(f.id ?? '');
	if (!parseId(id)) return json({ error: 'Id de página no válido' }, 400);

	if (f.action === 'save' || f.action === 'publish') {
		const v = validate(id, f.data, f.body);
		if ('error' in v) return json({ error: v.error }, 400);
		await saveDraft(id, v.data, v.body);
		if (f.action === 'save') return json({ ok: true });
		await publish(id, userId);
		await logStaff(userId, 'publish', id);
		return json(await deploy());
	}
	if (f.action === 'discard') {
		await discardDraft(id);
		return json({ ok: true });
	}
	if (f.action === 'delete') {
		const page = await getPage(id);
		await deletePost(id);
		await logStaff(userId, 'delete-post', id);
		// a post that was never published is gone already; a published one disappears with the next build
		return json(page?.body != null ? await deploy() : { ok: true });
	}
	return json({ error: 'Acción desconocida' }, 400);
};
