// The published versions of an addon, newest first, for the bug form: GET ?addon=<catalog id> -> ["5.01", "5.00", …], from its
// GitHub releases. Kept an hour: GitHub answers 60 questions an hour without a key. When it does not answer, the last list it
// gave, or the version of the last build (also for Azeroth AI, whose repo is private).
import type { APIRoute } from 'astro';
import addons from '../../data/addons.json';

export const prerender = false;

const kept = new Map<string, { at: number; list: string[] }>();

export const GET: APIRoute = async ({ url }) => {
	const a = addons.find((x) => x.id === url.searchParams.get('addon'));
	if (!a) return Response.json([], { status: 404 });
	let hit = kept.get(a.id);
	if (a.repo && (!hit || Date.now() - hit.at > 3_600_000)) {
		try {
			// shortcut: the newest 100 releases, ask for more pages when an addon has more
			const res = await fetch(`https://api.github.com/repos/Pirson-s-Addons/${a.repo}/releases?per_page=100`, { signal: AbortSignal.timeout(8000) });
			if (!res.ok) throw new Error(`GitHub ${res.status}`);
			const list = ((await res.json()) as { tag_name: string }[]).map((r) => r.tag_name.replace(/^v/i, ''));
			if (list.length) kept.set(a.id, (hit = { at: Date.now(), list }));
		} catch (e) {
			console.error('[versions]', a.repo, e);
		}
	}
	return Response.json(hit?.list ?? [a.version].filter(Boolean), { headers: { 'cache-control': 'public, max-age=300' } });
};
