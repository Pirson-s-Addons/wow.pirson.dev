import type { APIRoute } from 'astro';
import { isIP } from 'node:net';
import { db, forgetBans, logStaff } from '../../../lib/db';
import { edgeBan } from '../../../lib/cloudflare';

export const prerender = false;

// Staff only (middleware). A plain form post: back to the bans page with a message.
export const POST: APIRoute = async ({ request, locals, redirect }) => {
	const f = await request.formData();
	const ip = String(f.get('ip') ?? '').trim();
	const reason = String(f.get('reason') ?? '').trim().slice(0, 200) || null;
	if (!isIP(ip)) return redirect('/admin/bans/?msg=' + encodeURIComponent(`«${ip}» no es una IP válida.`));
	if (ip === locals.ip) return redirect('/admin/bans/?msg=' + encodeURIComponent('Esa es tu propia IP: no la baneo.'));
	const staffIp = await db.query(
		`select 1 from session s join "user" u on u.id = s."userId" where s."ipAddress" = $1 and u.role in ('admin', 'moderator') limit 1`,
		[ip],
	);
	if (locals.session!.user.role !== 'admin' && staffIp.rowCount)
		return redirect('/admin/bans/?msg=' + encodeURIComponent('Esa IP es de alguien del equipo: solo un admin puede banearla.'));
	await db.query('insert into ip_ban (ip, reason) values ($1, $2) on conflict (ip) do update set reason = $2', [ip, reason]);
	forgetBans();
	await logStaff(locals.session!.user.id, 'ban-ip', reason ? `${ip} (${reason})` : ip);
	const atEdge = await edgeBan(ip, reason ?? 'baneada desde el admin').catch(() => false);
	return redirect('/admin/bans/?msg=' + encodeURIComponent(`${ip} baneada${atEdge ? ' (también en Cloudflare)' : ''}.`));
};
