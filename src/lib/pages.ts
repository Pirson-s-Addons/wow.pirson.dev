// Addon guides and blog posts kept in the database (table page) and edited at /admin/content/.
// Saving keeps a draft; publishing copies it to the published columns and asks Coolify for a deploy,
// whose build reads them (see content.config.ts). Server-only.
import { z } from 'astro/zod';
import addons from '../data/addons.json';
import { db } from './db';

export type Kind = 'addons' | 'blog';
export type PageData = Record<string, unknown> & { title: string };
export type Page = { id: string; data: PageData | null; body: string | null; draft: { data: PageData; body: string } | null; updated_at: Date; published_at: Date | null };

// id = content id: addons/<slug>, es/addons/<slug>, blog/<slug>, es/blog/<slug>
const ID = /^(es\/)?(addons|blog)\/[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const parseId = (id: string) => {
	const m = ID.exec(id);
	return m ? { lang: m[1] ? ('es' as const) : ('en' as const), kind: m[2] as Kind, slug: id.split('/').pop()! } : null;
};
export const pageUrl = (id: string) => `/${id}/`;

// What each kind of page may carry in its frontmatter; checked on save so a publish cannot break the build.
const text = (max: number) => z.string().trim().max(max);
const SCHEMA: Record<Kind, z.ZodType> = {
	addons: z.object({
		title: text(120).min(1),
		description: text(300).min(1),
		addon: z.enum(addons.map((a) => a.id) as [string, ...string[]]),
		cover: text(300).optional(),
		sidebar: z.object({ order: z.number().int().min(0).max(999) }).optional(),
	}),
	blog: z.object({
		title: text(120).min(1),
		description: text(300).min(1),
		date: z.string().regex(/^\d{4}-\d{2}-\d{2}/),
		authors: text(60).optional(),
		tags: z.array(text(40).min(1)).max(10).optional(),
		excerpt: text(400).optional(),
		draft: z.boolean().optional(),
	}),
};
export const MAX_BODY = 200_000;

export function validate(id: string, data: unknown, body: unknown) {
	const p = parseId(id);
	if (!p) return { error: 'Id de página no válido' };
	const r = SCHEMA[p.kind].safeParse(data);
	if (!r.success) return { error: r.error.issues.map((i) => `${i.path.join('.') || 'datos'}: ${i.message}`).join('; ') };
	if (typeof body !== 'string' || body.length > MAX_BODY) return { error: 'Contenido vacío o demasiado largo' };
	return { data: r.data as PageData, body };
}

export const slugify = (s: string) =>
	s
		.normalize('NFKD')
		.replace(/[\u0300-\u036f]/g, '')
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-|-$/g, '')
		.slice(0, 80);

export const listPages = async () =>
	(await db.query<Page>('select id, data, body, draft, updated_at, published_at from page order by id')).rows;

export const getPage = async (id: string) =>
	(await db.query<Page>('select id, data, body, draft, updated_at, published_at from page where id = $1', [id])).rows[0];

export const saveDraft = (id: string, data: PageData, body: string) =>
	db.query('insert into page (id, draft) values ($1, $2) on conflict (id) do update set draft = $2, updated_at = now()', [id, { data, body }]);

// The draft becomes the published copy (and a revision); returns false when there was nothing to publish.
export async function publish(id: string, userId: string) {
	const { rows } = await db.query<{ data: PageData; body: string }>(
		`update page set data = draft->'data', body = draft->>'body', draft = null, published_at = now(), updated_at = now()
		  where id = $1 and draft is not null returning data, body`,
		[id],
	);
	if (!rows[0]) return false;
	await db.query('insert into page_revision (page_id, data, body, user_id) values ($1, $2, $3, $4)', [id, rows[0].data, rows[0].body, userId]);
	return true;
}

export const discardDraft = (id: string) => db.query('update page set draft = null, updated_at = now() where id = $1', [id]);
// Only blog posts are deleted (an addon guide goes with its addon in addons.json); revisions stay.
export const deletePost = (id: string) => db.query("delete from page where id = $1 and id ~ '^(es/)?blog/'", [id]);

// This process started with the build that is live, so anything published after it is still on its way.
export const LIVE_SINCE = new Date();

// Ask Coolify to rebuild this app (the container sits on Coolify's network). Builds run one at a time,
// so a second publish during a build waits for it. Needs an API token with the deploy permission.
export async function deploy() {
	const token = process.env.COOLIFY_API_TOKEN;
	const uuid = process.env.COOLIFY_RESOURCE_UUID;
	if (!token || !uuid) return { ok: false, message: 'Falta COOLIFY_API_TOKEN en Coolify: guardado, pero sin desplegar.' };
	const res = await fetch(`http://coolify:8080/api/v1/deploy?uuid=${uuid}&force=false`, {
		headers: { authorization: `Bearer ${token}` },
		signal: AbortSignal.timeout(15_000),
	}).catch((e: Error) => ({ ok: false, status: 0, text: async () => e.message }));
	if (!res.ok) return { ok: false, message: `Coolify respondió ${res.status}: ${(await res.text()).slice(0, 200)}` };
	return { ok: true, message: 'Publicado: la web se está recompilando y lo mostrará en unos 3 minutos.' };
}
