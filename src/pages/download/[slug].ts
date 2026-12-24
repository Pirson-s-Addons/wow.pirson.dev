// The newest version of an addon as a zip: /download/<slug>/ sends the browser to the file of its last GitHub release. The
// packager leaves the file's name, which has the version in it, in release.json.
import type { APIRoute } from 'astro';
import addons from '../../data/addons.json';

export const prerender = false;

export const GET: APIRoute = async ({ params, redirect }) => {
	const repo = addons.find((a) => a.slug === params.slug)?.repo;
	if (!repo) return new Response(null, { status: 404 });
	const latest = `https://github.com/Pirson-s-Addons/${repo}/releases/latest`;
	try {
		const res = await fetch(`${latest}/download/release.json`, { signal: AbortSignal.timeout(8000) });
		return redirect(`${latest}/download/${encodeURIComponent((await res.json()).releases[0].filename)}`);
	} catch {
		return redirect(latest); // the release's page, which has the zip
	}
};
