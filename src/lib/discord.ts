// Discord REST with the site's bot (DISCORD_BOT_TOKEN): the bug-reports and suggestions forums. Server-only.
// The bot needs View Channel, Send Messages, Create Posts, Attach Files and Read Message History on both forums,
// and the Message Content intent (to quote the staff's answer in the status email).
const API = 'https://discord.com/api/v10';

export type Tag = { id: string; name: string; emoji_name?: string | null };
export type Thread = { id: string; name: string; parent_id: string; guild_id: string; applied_tags?: string[]; message_count?: number; thread_metadata?: { archived: boolean; archive_timestamp: string } };
export type Message = { id: string; content: string; author: { id: string; bot?: boolean }; timestamp: string };

export const enabled = () => !!process.env.DISCORD_BOT_TOKEN;

export async function discord<T>(path: string, init?: { method?: string; body?: object; files?: { name: string; data: Uint8Array<ArrayBuffer> }[] }): Promise<T> {
	let body: string | FormData | undefined = init?.body && JSON.stringify(init.body);
	if (init?.files?.length) {
		const form = new FormData();
		form.set('payload_json', body ?? '{}');
		init.files.forEach((f, i) => form.set(`files[${i}]`, new Blob([f.data]), f.name));
		body = form;
	}
	for (let attempt = 0; ; attempt++) {
		const res = await fetch(API + path, {
			method: init?.method ?? 'GET',
			// with files, fetch writes the content type itself (it carries the boundary)
			headers: { authorization: `Bot ${process.env.DISCORD_BOT_TOKEN}`, ...(typeof body === 'string' && { 'content-type': 'application/json' }), 'user-agent': 'DiscordBot (https://wow.pirson.dev, 1)' },
			body,
			signal: AbortSignal.timeout(init?.files?.length ? 60_000 : 15_000),
		});
		// rate limited: wait what Discord asks, twice at most
		if (res.status === 429 && attempt < 2) {
			const { retry_after } = (await res.json()) as { retry_after: number };
			await new Promise((r) => setTimeout(r, Math.min(retry_after, 10) * 1000));
			continue;
		}
		if (!res.ok) throw new Error(`Discord ${res.status} ${path}: ${(await res.text()).slice(0, 300)}`);
		return (await res.json()) as T;
	}
}

export const threadUrl = (t: { guild_id: string; id: string }) => `https://discord.com/channels/${t.guild_id}/${t.id}`;

// A forum's tags and guild, cached for ten minutes (they change only when the server's owner edits them).
const forums = new Map<string, { at: number; data: { guild_id: string; available_tags: Tag[] } }>();
export async function forum(id: string) {
	const hit = forums.get(id);
	if (hit && Date.now() - hit.at < 600_000) return hit.data;
	const data = await discord<{ guild_id: string; available_tags: Tag[] }>(`/channels/${id}`);
	forums.set(id, { at: Date.now(), data });
	return data;
}

// Every post of a forum, open and archived (the newest 200 archived), cached for five minutes.
const posts = new Map<string, { at: number; list: Thread[] }>();
export async function forumPosts(id: string) {
	const hit = posts.get(id);
	if (hit && Date.now() - hit.at < 300_000) return hit.list;
	const { guild_id } = await forum(id);
	const active = (await discord<{ threads: Thread[] }>(`/guilds/${guild_id}/threads/active`)).threads.filter((t) => t.parent_id === id);
	const archived: Thread[] = [];
	let before: string | undefined;
	for (let page = 0; page < 2; page++) {
		const r = await discord<{ threads: Thread[]; has_more: boolean }>(`/channels/${id}/threads/archived/public?limit=100${before ? `&before=${encodeURIComponent(before)}` : ''}`);
		archived.push(...r.threads);
		if (!r.has_more || !r.threads.length) break;
		before = r.threads.at(-1)!.thread_metadata!.archive_timestamp;
	}
	const list = [...active, ...archived];
	posts.set(id, { at: Date.now(), list });
	return list;
}
export const forgetPosts = (id: string) => posts.delete(id);

// Tag name without its emoji and case, so "🚀 Released" in Discord matches "released" here.
export const tagKey = (name: string) => name.replace(/[^\p{L}\p{N} &]/gu, '').trim().toLowerCase();
