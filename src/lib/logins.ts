// Queries over the sign-in log for the panel. A moderator never sees the staff's.
import { db } from './db';

export type SignIn = { ts: Date; user_id: string; name: string; country: string | null; city: string | null; ip: string | null; ua: string | null; method: string; mfa: boolean | null; open: boolean; new_country: boolean; sharing: number };

// `where` is ours, never the reader's text: that goes in args. Aliases: l (login), u (user).
export const signIns = async (amAdmin: boolean, where: string, args: unknown[], limit = 300) =>
	(
		await db.query<SignIn>(
			`select l.ts, l.user_id, u.name, l.country, l.city, host(l.ip) as ip, l.ua, l.method, l.mfa, s.id is not null as open,
			        l.country is not null
			          and not exists (select 1 from login b where b.user_id = l.user_id and b.country = l.country and b.ts < l.ts)
			          and exists (select 1 from login b where b.user_id = l.user_id and b.country is not null and b.ts < l.ts) as new_country,
			        (select count(distinct b.user_id)::int from login b where b.ip = l.ip) as sharing
			   from login l join "user" u on u.id = l.user_id left join session s on s.id = l.session_id and s."expiresAt" > now()
			  where ${where} and ${visible(amAdmin)} order by l.ts desc limit ${limit}`,
			args,
		)
	).rows;

export const visible = (amAdmin: boolean) => (amAdmin ? 'true' : `coalesce(u.role, 'user') not in ('admin', 'moderator')`);
