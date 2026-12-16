import type { APIRoute } from 'astro';
import { isIP } from 'node:net';
import { db, forgetBans } from '../../../lib/db';
import { edgeBan } from '../../../lib/cloudflare';

export const prerender = false;

// Admin only (middleware). A plain form post: back to the bans page with a message.
export const POST: APIRoute = async ({ request, locals, redirect }) => {
	const f = await request.formData();
	const ip = String(f.get('ip') ?? '').trim();
	const reason = String(f.get('reason') ?? '').trim().slice(0, 200) || null;
	if (!isIP(ip)) return redirect('/admin/bans/?msg=' + encodeURIComponent(`«${ip}» no es una IP válida.`));
	if (ip === locals.ip) return redirect('/admin/bans/?msg=' + encodeURIComponent('Esa es tu propia IP: no la baneo.'));
	await db.query('insert into ip_ban (ip, reason) values ($1, $2) on conflict (ip) do update set reason = $2', [ip, reason]);
	forgetBans();
	const atEdge = await edgeBan(ip, reason ?? 'baneada desde el admin').catch(() => false);
	return redirect('/admin/bans/?msg=' + encodeURIComponent(`${ip} baneada${atEdge ? ' (también en Cloudflare)' : ''}.`));
};
