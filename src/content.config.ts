import { defineCollection } from 'astro:content';
import type { Loader } from 'astro/loaders';
import { z } from 'astro/zod';
import pg from 'pg';
import { docsLoader, i18nLoader } from '@astrojs/starlight/loaders';
import { docsSchema, i18nSchema } from '@astrojs/starlight/schema';
import { blogSchema } from 'starlight-blog/schema';
import { withGalleries } from './lib/gallery';

// The home and the install guide stay as files (they are mostly components); addon guides and blog posts
// come from the database (table page, edited at /admin/content/). Published copies only: a build is a publish.
function pagesLoader(): Loader {
	const files = docsLoader();
	return {
		name: 'docs-files-and-db',
		load: async (ctx) => {
			await files.load(ctx);
			const url = process.env.DATABASE_URL;
			if (!url) {
				// a production build without pages would publish a site with no guides: fail, the old one stays up
				if (import.meta.env.PROD) throw new Error('DATABASE_URL is needed to build: addon guides and blog posts live in the database');
				ctx.logger.warn('DATABASE_URL missing: addon guides and blog posts are not loaded');
				return;
			}
			const client = new pg.Client({ connectionString: url });
			await client.connect();
			try {
				const { rows } = await client.query<{ id: string; data: Record<string, unknown>; body: string; published_at: Date }>(
					'select id, data, body, published_at from page where body is not null',
				);
				for (const r of rows) {
					const raw = {
						...r.data,
						...(typeof r.data.date === 'string' && { date: new Date(r.data.date) }),
						lastUpdated: r.published_at,
						editUrl: `https://wow.pirson.dev/admin/content/edit/?id=${encodeURIComponent(r.id)}`,
					};
					// where the file would be: Starlight's sidebar and starlight-blog place entries by it, and its
					// Markdown plugins (:::caution boxes, heading links) only run on files of the docs folder
					const filePath = `src/content/docs/${r.id}.md`;
					const rendered = await ctx.renderMarkdown(r.body, { fileURL: new URL(filePath, ctx.config.root) });
					if (r.data.addon) rendered.html = withGalleries(rendered.html, r.id.startsWith('es/'));
					ctx.store.set({
						id: r.id,
						data: await ctx.parseData({ id: r.id, data: raw }),
						body: r.body,
						filePath,
						rendered,
						digest: ctx.generateDigest(JSON.stringify(r)),
					});
				}
			} finally {
				await client.end();
			}
		},
	};
}

export const collections = {
	// Spanish for starlight-blog's words (it has no Spanish of its own)
	i18n: defineCollection({ loader: i18nLoader(), schema: i18nSchema({ extend: z.object({}).catchall(z.string()) }) }),
	docs: defineCollection({
		loader: pagesLoader(),
		schema: docsSchema({
			extend: (context) =>
				blogSchema(context).extend({
					// Addon pages: the catalog id (src/data/addons.json) that PageTitle uses for logo, clients and downloads.
					addon: z.string().optional(),
					// Addon pages: image for the header and the home cards (default: the first image of the guide).
					cover: z.string().optional(),
				}),
		}),
	}),
};
