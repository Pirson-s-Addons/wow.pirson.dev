// Live preview of the editor (admin only, middleware): the Markdown rendered with Astro's own processor
// (GitHub-flavoured, Shiki code). Close to the page, not identical: Starlight's code frames and asides only exist in the build.
import type { APIRoute } from 'astro';
import { createMarkdownProcessor } from '@astrojs/markdown-remark';
import { MAX_BODY } from '../../../lib/pages';

export const prerender = false;

const processor = createMarkdownProcessor({ shikiConfig: { theme: 'github-dark' } });

export const POST: APIRoute = async ({ request }) => {
	const body = await request.text();
	if (body.length > MAX_BODY) return new Response('Too long', { status: 413 });
	const { code } = await (await processor).render(body);
	return new Response(code, { headers: { 'content-type': 'text/html; charset=utf-8' } });
};
