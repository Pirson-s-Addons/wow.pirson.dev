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

-- Addon guides and blog posts, edited at /admin/content/. The build reads the published copy (data, body; null
-- until first published); draft holds unpublished edits as {data, body}.
create table if not exists page (
	id text primary key,             -- content id: addons/<slug>, es/blog/<slug>…
	data jsonb,
	body text,
	draft jsonb,
	updated_at timestamptz not null default now(),
	published_at timestamptz
);
-- every published version, so an edit can be undone by hand (the pages no longer live in git)
create table if not exists page_revision (
	id bigserial primary key,
	page_id text not null,
	data jsonb not null,
	body text not null,
	user_id text,
	ts timestamptz not null default now()
);
-- comments on blog posts; staff hide them (deleted_at) rather than erase, so a ban can be justified later
create table if not exists comment (
	id bigserial primary key,
	page_id text not null,           -- content id of the post: blog/<slug>, es/blog/<slug>
	user_id text not null references "user"(id) on delete cascade,
	body text not null,
	created_at timestamptz not null default now(),
	deleted_at timestamptz,
	deleted_by text
);
create index if not exists comment_page on comment (page_id, created_at);
-- bug reports and suggestions sent from the guides, each a post in a Discord forum; tags = its tags when last seen
create table if not exists report (
	id bigserial primary key,
	kind text not null,              -- bug | idea
	user_id text not null references "user"(id) on delete cascade,
	lang text not null,
	title text not null,
	thread_id text not null,
	guild_id text not null,
	tags text[] not null default '{}',
	created_at timestamptz not null default now()
);
create index if not exists report_user on report (user_id, created_at);
-- images uploaded from the editor, served at /media/<id>.webp
create table if not exists media (
	id text primary key,
	data bytea not null,
	user_id text,
	created_at timestamptz not null default now()
);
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
