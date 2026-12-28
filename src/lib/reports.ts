// Bug reports and suggestions sent from the addon guides: each becomes a post in its Discord forum (same template
// as the forum's pinned guide), the sender gets an email, and another one when the staff sets a status tag. Server-only.
import addons from '../data/addons.json';
import { db } from './db';
import { discord, forum, forumPosts, forgetPosts, tagKey, threadUrl, type Message, type Thread } from './discord';
import { sendMail, type Lang } from './mail';
import { rank, words } from './similar';

export type ReportKind = 'bug' | 'idea';
export const channelOf = (kind: ReportKind) => (kind === 'bug' ? process.env.DISCORD_BUGS_CHANNEL : process.env.DISCORD_IDEAS_CHANNEL);

export const GAMES = ['Retail', 'Classic', 'WoW Forever'] as const;
export const CLIENTS = ['enUS', 'enGB', 'esES', 'esMX', 'deDE', 'frFR', 'itIT', 'ptBR', 'ruRU', 'koKR', 'zhCN', 'zhTW'] as const;
// Tags only the staff sets: never offered as a category, and what the status email reports.
const STATUS = new Set(['voting', 'planned', 'in progress', 'released', 'declined', 'confirmed', 'fixed', 'investigating', 'need info', 'not a bug', 'wont fix', 'duplicate']);
const NEW_ADDON = 'new';

// Fields of each form and their maximum length; required ones are checked on the server too.
export const FIELDS = {
	bug: { addon: 40, title: 90, version: 40, game: 20, client: 8, happens: 800, expected: 400, steps: 800, lua: 4000, media: 300 },
	idea: { addon: 40, title: 90, game: 20, problem: 800, idea: 1000, example: 300, category: 40 },
} as const;
const REQUIRED = { bug: ['addon', 'title', 'version', 'game', 'client', 'happens', 'expected', 'steps'], idea: ['addon', 'title', 'game', 'problem', 'idea'] };

const LABELS = {
	en: {
		bug: { addon: 'Addon & version', game: 'Game & language', happens: 'What happens', expected: 'What you expected', steps: 'Steps to reproduce', lua: 'Lua error (BugSack/BugGrabber)', media: 'Screenshot / video' },
		idea: { addon: 'Addon (or "new addon")', game: 'Game', problem: 'What problem does it solve', idea: 'Your idea', example: 'Example / mockup' },
		from: 'Sent from wow.pirson.dev by',
		newAddon: 'New addon',
	},
	es: {
		bug: { addon: 'Addon y versión', game: 'Juego e idioma', happens: 'Qué pasa', expected: 'Qué esperabas', steps: 'Pasos para reproducirlo', lua: 'Error de Lua (BugSack/BugGrabber)', media: 'Captura / vídeo' },
		idea: { addon: 'Addon (o "addon nuevo")', game: 'Juego', problem: 'Qué problema resuelve', idea: 'Tu idea', example: 'Ejemplo / boceto' },
		from: 'Enviado desde wow.pirson.dev por',
		newAddon: 'Addon nuevo',
	},
};

export type Fields = Record<string, string>;

export function validate(kind: ReportKind, raw: Record<string, unknown>) {
	const f: Fields = {};
	for (const [k, max] of Object.entries(FIELDS[kind])) {
		const v = String(raw[k] ?? '').replace(/\r\n/g, '\n').trim(); // a form sends every line break as two characters
		if (v.length > max) return { error: `${k}: too long` };
		if (v) f[k] = v;
	}
	const missing = REQUIRED[kind].find((k) => !f[k]);
	if (missing) return { error: `${missing}: required` };
	if (f.addon !== NEW_ADDON && !addons.some((a) => a.id === f.addon)) return { error: 'addon: unknown' };
	if (!(GAMES as readonly string[]).includes(f.game)) return { error: 'game: unknown' };
	if (kind === 'bug' && !(CLIENTS as readonly string[]).includes(f.client)) return { error: 'client: unknown' };
	for (const k of ['media', 'example'])
		if (f[k] && !/^https?:\/\/\S+$/.test(f[k])) return { error: `${k}: must be a link` };
	return { fields: f };
}

const addonName = (id: string, lang: Lang) => (id === NEW_ADDON ? LABELS[lang].newAddon : (addons.find((a) => a.id === id)?.name ?? id));
export const postTitle = (kind: ReportKind, f: Fields, lang: Lang) => `[${addonName(f.addon, lang)}] ${f.title}`.slice(0, 100);

// The forum template, filled in. Discord caps a message at 2000 characters: the Lua error gets what is left.
export function postContent(kind: ReportKind, f: Fields, lang: Lang, author: string) {
	const L = LABELS[lang];
	const line = (label: string, v?: string) => (v ? `**${label}:** ${v}\n` : '');
	const head =
		kind === 'bug'
			? line(L.bug.addon, `${addonName(f.addon, lang)} ${f.version}`) +
				line(L.bug.game, `${f.game} · ${f.client}`) +
				line(L.bug.happens, f.happens) +
				line(L.bug.expected, f.expected) +
				line(L.bug.steps, f.steps) +
				line(L.bug.media, f.media && `<${f.media}>`)
			: line(L.idea.addon, addonName(f.addon, lang)) + line(L.idea.game, f.game) + line(L.idea.problem, f.problem) + line(L.idea.idea, f.idea) + line(L.idea.example, f.example && `<${f.example}>`);
	const foot = `\n-# ${L.from} ${author}`;
	let lua = '';
	if (f.lua) {
		const room = 2000 - head.length - foot.length - `**${L.bug.lua}:**\n\`\`\`lua\n\n\`\`\`\n`.length - 1;
		const body = f.lua.replace(/```/g, "'''");
		lua = `**${L.bug.lua}:**\n\`\`\`lua\n${body.length > room ? body.slice(0, room - 1) + '…' : body}\n\`\`\`\n`;
	}
	return (head + lua + foot).slice(0, 2000);
}

// Tags to put on a new post: the game, Lua error when there is one, and the idea's category, matched by name.
async function tagsFor(channel: string, kind: ReportKind, f: Fields) {
	const { available_tags } = await forum(channel);
	const want = new Set([tagKey(f.game), ...(kind === 'bug' && f.lua ? ['lua error'] : []), ...(f.category ? [tagKey(f.category)] : [])]);
	return available_tags.filter((t) => want.has(tagKey(t.name))).slice(0, 5).map((t) => t.id);
}

// Categories an idea can pick: the forum's tags that are not a game, Lua error or a status.
export async function categories() {
	const channel = channelOf('idea');
	if (!channel) return [];
	const skip = new Set([...GAMES.map(tagKey), 'lua error', ...STATUS]);
	return (await forum(channel)).available_tags.filter((t) => !skip.has(tagKey(t.name))).map((t) => t.name);
}

export async function similar(kind: ReportKind, title: string, addon: string, lang: Lang) {
	const channel = channelOf(kind);
	if (!channel || words(title).size === 0) return [];
	return rank(await forumPosts(channel), title, addonName(addon, lang)).map((t) => ({ name: t.name, url: threadUrl(t), replies: Math.max(0, (t.message_count ?? 1) - 1) }));
}

export async function createReport(kind: ReportKind, f: Fields, lang: Lang, user: { id: string; name: string; email: string }, shots: Buffer[]) {
	const channel = channelOf(kind)!;
	const title = postTitle(kind, f, lang);
	const thread = await discord<Thread>(`/channels/${channel}/threads`, {
		method: 'POST',
		body: {
			name: title,
			applied_tags: await tagsFor(channel, kind, f),
			message: { content: postContent(kind, f, lang, user.name), allowed_mentions: { parse: [] } },
		},
		files: shots.map((data, i) => ({ name: `${lang === 'es' ? 'captura' : 'screenshot'}-${i + 1}.webp`, data: new Uint8Array(data) })),
	});
	forgetPosts(channel);
	await db.query('insert into report (kind, user_id, lang, title, thread_id, guild_id, tags) values ($1, $2, $3, $4, $5, $6, $7)', [
		kind,
		user.id,
		lang,
		title,
		thread.id,
		thread.guild_id,
		thread.applied_tags ?? [],
	]);
	const url = threadUrl(thread);
	sendMail('report', user.email, user.name, url, lang, { title }).catch((e) => console.error('[mail] report', e));
	return url;
}

// Every ten minutes: a status tag newly set on a post emails its sender, quoting the server owner's latest answer.
// The update only succeeds for the process that saw the old tags, so two containers during a deploy send one email.
const owners = new Map<string, string>();
async function ownerOf(guild: string) {
	if (!owners.has(guild)) owners.set(guild, (await discord<{ owner_id: string }>(`/guilds/${guild}`)).owner_id);
	return owners.get(guild)!;
}
export async function checkStatuses() {
	const { rows } = await db.query<{ id: string; kind: ReportKind; lang: Lang; title: string; thread_id: string; guild_id: string; tags: string[]; email: string; name: string }>(
		`select r.id, r.kind, r.lang, r.title, r.thread_id, r.guild_id, r.tags, u.email, u.name
		   from report r join "user" u on u.id = r.user_id where r.created_at > now() - interval '180 days'`,
	);
	for (const r of rows) {
		try {
			const t = await discord<Thread>(`/channels/${r.thread_id}`);
			const now = t.applied_tags ?? [];
			if (now.length === r.tags.length && now.every((x) => r.tags.includes(x))) continue;
			const claimed = await db.query('update report set tags = $2 where id = $1 and tags = $3', [r.id, now, r.tags]);
			if (!claimed.rowCount) continue;
			const { available_tags } = await forum(t.parent_id);
			const added = available_tags.filter((x) => now.includes(x.id) && !r.tags.includes(x.id) && STATUS.has(tagKey(x.name)));
			if (!added.length) continue;
			const owner = await ownerOf(r.guild_id);
			const answer = (await discord<Message[]>(`/channels/${r.thread_id}/messages?limit=50`)).find((m) => m.author.id === owner && m.content.trim());
			await sendMail('status', r.email, r.name, threadUrl(t), r.lang, {
				title: r.title,
				status: added.map((x) => x.name).join(', '),
				...(answer && { quote: answer.content.slice(0, 1500) }),
			});
		} catch (e) {
			// a post deleted in Discord is not followed any more
			if (String(e).includes('Discord 404')) await db.query('delete from report where id = $1', [r.id]);
			else console.error('[reports] status of', r.thread_id, e);
		}
	}
}
let polling = false;
export function startStatusPoll() {
	if (polling || !process.env.DISCORD_BOT_TOKEN) return;
	polling = true;
	setInterval(() => checkStatuses().catch((e) => console.error('[reports] poll', e)), 600_000).unref();
}
