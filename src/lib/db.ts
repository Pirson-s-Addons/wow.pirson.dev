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
-- sign-ins: when, from where and how. Its user sees them at /account/ and the staff at /admin/logins/
create table if not exists login (
	id bigserial primary key,
	ts timestamptz not null default now(),
	user_id text not null references "user"(id) on delete cascade,
	session_id text,                 -- the session it opened, while it lasts
	method text not null,            -- email | google | battlenet | link (confirmation email) | unknown (older than this table)
	mfa boolean, -- two-step code: true given, false asked for and not given, null not asked
	ip inet,
	country text,
	city text,
	ua text
);
create index if not exists login_user on login (user_id, ts);
create index if not exists login_ip on login (ip, ts);
-- the sessions open the day this table was born, so the log does not start empty
insert into login (ts, user_id, session_id, method, ip, country, city, ua)
	select s."createdAt", s."userId", s.id, 'unknown', nullif(s."ipAddress", '')::inet, e.country, e.city, s."userAgent"
	  from session s left join lateral (select country, city from event where ip = nullif(s."ipAddress", '')::inet order by ts desc limit 1) e on true
	 where not exists (select 1 from login);
-- what the staff does in the panel: who banned whom, role changes, hidden comments, published pages…
create table if not exists staff_log (
	id bigserial primary key,
	ts timestamptz not null default now(),
	user_id text not null,
	action text not null,
	target text
);
-- what each user brought from the game or made in the tools (src/lib/mine.ts), one row an addon. updated_at is its version:
-- in milliseconds, as the browser sends it back
create table if not exists game_data (
	user_id text not null references "user"(id) on delete cascade,
	addon text not null,             -- gr | rg | tt | dq
	data jsonb not null,
	updated_at timestamptz not null default date_trunc('milliseconds', now()),
	primary key (user_id, addon)
);
-- farming routes the users share at /tools/routes/ (src/lib/farm.ts); staff hide them, as the comments. Their comments are
-- in the comment table, as page route/<id>
create table if not exists route (
	id bigserial primary key,
	user_id text not null references "user"(id) on delete cascade,
	map int not null,                -- the zone, as the game's map id
	name text not null,
	note text not null default '',
	nodes int[] not null,            -- what it gathers, as GatherMate2 ids
	stops int[] not null,            -- x, y, x, y… in hundredths of a percent of the zone
	created_at timestamptz not null default now(),
	deleted_at timestamptz,
	deleted_by text
);
create index if not exists route_map on route (map);
create index if not exists route_user on route (user_id, created_at);
create table if not exists route_vote (
	route_id bigint not null references route(id) on delete cascade,
	user_id text not null references "user"(id) on delete cascade,
	primary key (route_id, user_id)
);
create table if not exists route_flag (
	route_id bigint not null references route(id) on delete cascade,
	user_id text not null references "user"(id) on delete cascade,
	reason text not null,
	ts timestamptz not null default now(),
	primary key (route_id, user_id)
);
-- images uploaded from the editor, served at /media/<id>.webp
create table if not exists media (
	id text primary key,
	data bytea not null,
	user_id text,
	created_at timestamptz not null default now()
);
`;

// Analytics are kept 13 months and sign-ins 12 (privacy policy); trimmed at every start.
export const migrate = async () => {
	await db.query(SCHEMA);
	await db.query("delete from event where ts < now() - interval '13 months'");
	await db.query("delete from login where ts < now() - interval '12 months'");
	// shortcut: cities were saved with broken accents until 2026-12-28 (see geo below); drop this once it has run in production
	const { rows } = await db.query<{ city: string }>(String.raw`select distinct city from event where city ~ '[\u00c2-\u00f4][\u0080-\u00bf]'`);
	for (const { city } of rows) {
		const fixed = Buffer.from(city, 'latin1').toString('utf8');
		if (!fixed.includes('\ufffd')) await db.query('update event set city = $2 where city = $1', [city, fixed]);
	}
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
// The city comes in UTF-8, but Node reads header bytes as Latin-1.
export const geo = (h: Headers) => {
	const city = h.get('cf-ipcity');
	return { country: h.get('cf-ipcountry'), city: city && Buffer.from(city, 'latin1').toString('utf8') };
};

export const logStaff = (userId: string, action: string, target?: string | null) => db.query('insert into staff_log (user_id, action, target) values ($1, $2, $3)', [userId, action, target ?? null]);
