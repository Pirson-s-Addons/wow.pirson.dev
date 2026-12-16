// Who is on the site right now. In memory only (one server process), fed by the tracker's events
// and its 30 s ping, which only consenting visitors send. Nothing here is written to the database.
export type Here = { path: string; title: string; since: number; last: number; country: string | null; city: string | null; browser: string; os: string; device: string; user: string | null };

const STALE = 75_000; // two missed pings
const here = new Map<string, Here>();

export function touch(visit: string, type: string, h: Omit<Here, 'since' | 'last' | 'title'> & { title?: string }, now = Date.now()) {
	if (type === 'leave') return void here.delete(visit); // tab hidden or closed; a ping brings it back
	const prev = here.get(visit);
	const same = prev?.path === h.path;
	here.set(visit, { ...h, title: h.title ?? (same ? prev.title : ''), since: same ? prev.since : now, last: now });
}

export function online(now = Date.now()) {
	for (const [k, v] of here) if (now - v.last > STALE) here.delete(k);
	return [...here.values()].sort((a, b) => a.since - b.since);
}
