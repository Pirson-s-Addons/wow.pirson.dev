// The site's PostgreSQL (LXC db, reachable only from the apps VM). Server-only.
import pg from 'pg';

export const db = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 10 });

// Our own tables, next to Better Auth's (user, session, account, verification). Idempotent: runs at startup.
const SCHEMA = `
create table if not exists event (
	id bigserial primary key,
	ts timestamptz not null default now(),
	type text not null,              -- pageview | leave | click
	path text not null,
	visitor text,                    -- random id kept in localStorage, only with consent
	visit text,                      -- one tab's browsing session, only with consent
	user_id text,
	data jsonb not null default '{}', -- referrer, title, ms on page, click x/y/target…
	ip inet,
	country text,
	city text,
	browser text,
	os text,
	device text
);
create index if not exists event_ts on event (ts);
create index if not exists event_path_type on event (path, type);
create index if not exists event_visit on event (visit, ts);
create index if not exists event_user on event (user_id, ts);

create table if not exists ip_ban (
	ip inet primary key,
	reason text,
	created_at timestamptz not null default now()
);

create table if not exists avatar (
	user_id text primary key references "user"(id) on delete cascade,
	data bytea not null,
	updated_at timestamptz not null default now()
);
-- one picture per source (custom upload, google, battlenet); the user's image points at the chosen one
alter table avatar add column if not exists kind text not null default 'custom';
do $$ begin
	if not exists (select 1 from pg_constraint where conname = 'avatar_user_kind') then
		alter table avatar drop constraint if exists avatar_pkey;
		alter table avatar add constraint avatar_user_kind primary key (user_id, kind);
	end if;
end $$;
`;

// Analytics are kept 13 months (privacy policy); trimmed at every start.
export const migrate = async () => {
	await db.query(SCHEMA);
	await db.query("delete from event where ts < now() - interval '13 months'");
};

// Banned IPs, refreshed every minute so the middleware does not query on every request.
let bans = new Set<string>();
let bansAt = 0;
export async function isBanned(ip: string | null) {
	if (!ip) return false;
	if (Date.now() - bansAt > 60_000) {
		bansAt = Date.now();
		bans = new Set((await db.query<{ ip: string }>('select host(ip) as ip from ip_ban')).rows.map((r) => r.ip));
	}
	return bans.has(ip);
}
export const forgetBans = () => (bansAt = 0);

// Cloudflare puts the visitor's real IP and location in these headers (behind the tunnel, the socket is cloudflared).
export const clientIp = (h: Headers) => h.get('cf-connecting-ip') ?? h.get('x-forwarded-for')?.split(',')[0].trim() ?? null;
