// Bug reports and suggestions from the addon guides.
// GET ?kind=&title=&addon=&lang=  -> similar posts already in the forum (and the idea categories)
// POST {kind, lang, ...fields}    -> creates the Discord post and emails the sender; signed in with a confirmed email.
import type { APIRoute } from 'astro';
import { db } from '../../lib/db';
import { hasRealEmail } from '../../lib/auth';
import { enabled } from '../../lib/discord';
import { categories, channelOf, createReport, similar, validate, type ReportKind } from '../../lib/reports';

export const prerender = false;

const kindOf = (v: unknown): ReportKind | null => (v === 'bug' || v === 'idea' ? v : null);
const langOf = (v: unknown) => (v === 'es' ? 'es' : 'en');

export const GET: APIRoute = async ({ url }) => {
	const kind = kindOf(url.searchParams.get('kind'));
	if (!kind || !enabled() || !channelOf(kind)) return Response.json({ similar: [], categories: [] });
	const title = (url.searchParams.get('title') ?? '').slice(0, 90);
	const [found, cats] = await Promise.all([
		similar(kind, title, url.searchParams.get('addon') ?? '', langOf(url.searchParams.get('lang'))),
		kind === 'idea' && url.searchParams.has('categories') ? categories() : [],
	]).catch((e) => (console.error('[reports] search', e), [[], []]));
	return Response.json({ similar: found, categories: cats }, { headers: { 'cache-control': 'private, max-age=60' } });
};

export const POST: APIRoute = async ({ request, locals }) => {
	const user = locals.session?.user;
	if (!user) return Response.json({ error: 'signin' }, { status: 401 });
	if (!hasRealEmail(user.email) || !user.emailVerified) return Response.json({ error: 'email' }, { status: 403 });
	const raw = (await request.json().catch(() => null)) as Record<string, unknown> | null;
	const kind = kindOf(raw?.kind);
	if (!raw || !kind) return Response.json({ error: 'kind' }, { status: 400 });
	if (!enabled() || !channelOf(kind)) return Response.json({ error: 'off' }, { status: 503 });
	const v = validate(kind, raw);
	if ('error' in v) return Response.json({ error: v.error }, { status: 400 });
	// five posts an hour per account keeps the forum readable
	const recent = await db.query("select count(*)::int as n from report where user_id = $1 and created_at > now() - interval '1 hour'", [user.id]);
	if (recent.rows[0].n >= 5) return Response.json({ error: 'slow' }, { status: 429 });
	try {
		const url = await createReport(kind, v.fields, langOf(raw.lang), user);
		return Response.json({ ok: true, url });
	} catch (e) {
		console.error('[reports] create', e);
		return Response.json({ error: 'discord' }, { status: 502 });
	}
};
