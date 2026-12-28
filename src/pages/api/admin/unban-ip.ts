import type { APIRoute } from 'astro';
import { db, forgetBans, logStaff } from '../../../lib/db';
import { edgeUnban } from '../../../lib/cloudflare';

export const prerender = false;

export const POST: APIRoute = async ({ request, redirect, locals }) => {
	const ip = String((await request.formData()).get('ip') ?? '').trim();
	await db.query('delete from ip_ban where ip = $1::inet', [ip]).catch(() => {});
	forgetBans();
	await logStaff(locals.session!.user.id, 'unban-ip', ip);
	await edgeUnban(ip).catch(() => {});
	return redirect('/admin/bans/?msg=' + encodeURIComponent(`${ip} desbaneada.`));
};
