// Localized names and tooltips for every item, quest, NPC, object and dungeon in src/data/atlas/addon.json,
// from Wowhead Forever's tooltip API, cached in src/data/atlas/wowhead/<lang>.json. Only what is not in
// the cache yet is fetched, so a new addon release asks for its new IDs only.
// Wowhead is only asked from Chrome: this script opens a local page and that page makes the requests.
// Usage: npm run atlas:names, then open http://127.0.0.1:4399 in Chrome and leave it open until it says it is done
//        (LANGS=es,de to limit; REFRESH=1 to fetch everything again)
import { createServer } from 'node:http';
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import assert from 'node:assert/strict';

// Wowhead locale ids; esES and esMX share one Spanish
export const LOCALES = { en: 0, es: 6, de: 3, fr: 2, it: 9, pt: 8, ru: 7, ko: 1, zh: 4, tw: 10 };

import { AREA, PRIZE_TICKET } from '../../src/lib/atlas/area.mjs';

const DATA = new URL('../../src/data/atlas/', import.meta.url);
const d = JSON.parse(readFileSync(new URL('addon.json', DATA), 'utf8'));

// --- every entity the site shows ---
const ids = { item: new Set(), quest: new Set(), npc: new Set(), object: new Set(), zone: new Set(), spell: new Set() };
const add = (type, id) => id && ids[type].add(String(id));
const first = (e) => (Array.isArray(e) ? e[0] : e?.['1'] ?? e); // { id, flag = x } comes out as an object
for (const bosses of Object.values(d.Bosses)) {
	for (const b of bosses) {
		add('npc', b.npcID);
		for (const e of [...(b.loot ?? []), ...(b.summon?.items ?? [])]) add('item', first(e));
	}
}
for (const [id, q] of Object.entries(d.Quests)) {
	add('quest', id);
	for (const k of ['rewards', 'choice', 'provided']) for (const e of q[k] ?? []) add('item', first(e));
	for (const e of q.need ?? []) add('item', first(e));
	add('spell', q.rewardSpell);
}
add('item', PRIZE_TICKET); // what the Darkmoon Faire's quests pay in (their only currency)
for (const [key, p] of Object.entries(d.Places)) {
	const [type, id] = key.split(':');
	if (type in ids) add(type, id);
	add('npc', p.npcID);
	add('object', p.objectID);
	add('item', p.itemID);
}
add('npc', d.Reals.vendor.npcID);
add('item', d.Reals.item);
for (const [, , ...items] of d.Reals.rewards) for (const [id] of items) add('item', id);
for (const r of d.Reputations) add('npc', r.vendor?.npcID);
for (const id of Object.keys(d.ItemPlaces ?? {})) add('item', id);
// a set is { CLASS = { { piece1..piece8, name, role }, … }, pieceQuest = {...} }: only the class tables hold items
for (const set of [...d.TierSets, d.RaidTier]) {
	for (const [cls, own] of Object.entries(set)) {
		if (/^[A-Z]+$/.test(cls)) for (const pieces of own) for (let i = 1; i <= 8; i++) add('item', pieces[i]);
	}
}
for (const dg of d.Dungeons) add('zone', AREA[dg.key]);
for (const r of d.Raids) {
	add('zone', AREA[r.key]);
	for (const b of r.bosses ?? []) {
		add('npc', b.npcID);
		for (const e of b.loot ?? []) add('item', first(e));
	}
	add('item', r.attunement?.item);
}
for (const ev of d.EventList) add('item', ev.item);
for (const id of d.RaidTier.tokens.flat()) add('item', id);
for (const [, , ...pieces] of d.ItemSets) for (const id of pieces) add('item', id);
for (const l of d.Legendaries) for (const id of [l.id, ...l.steps.map((s) => s.item)]) add('item', id);
// (their quests: only the ones of the atlas have a page; the other 2,800 are counted, not named)
for (const r of d.Reputations) for (const id of Object.values(r.items ?? {}).flat()) add('item', id);
for (const c of d.Collectibles) {
	add('item', c.id);
	for (const [kind, id, scheme] of c.src) {
		if (kind === 'drop' || kind === 'npc') add('npc', id);
		if (kind === 'quest' || kind === 'chain') add('quest', id);
		if (kind === 'container') add('item', id);
		if (kind === 'prof') add('item', scheme);
	}
}
// PvP: every list there is of [item, level or price, …]; only the first number of a price is an item, and its mark
for (const bg of d.PvP.battlegrounds) {
	for (const side of [bg.Alliance, bg.Horde]) {
		for (const [k, rows] of Object.entries(side)) {
			if (/^\d$/.test(k)) for (const row of rows) for (let i = 0; i < row.length; i += 2) add('item', row[i]);
			if (k === 'supplies') for (const row of rows) add('item', row[0]);
		}
	}
}
{
	const h = d.PvP.honor;
	for (const id of [...h.marks, ...Object.values(h.seals).map(([seal]) => seal)]) add('item', id);
	for (const side of ['Alliance', 'Horde']) {
		for (const [id] of [...Object.values(h.ranks[side]).flat(), ...h.weapons[side]]) add('item', id);
		// a Premier set: [name, [slot, rare, epic], …]
		for (const [, ...pieces] of Object.values(h.sets[side]).flat()) for (const [, ...both] of pieces) for (const id of both) add('item', id);
	}
}

// --- Chrome's side: the page takes one address at a time in each of its four loops and sends back the answer ---
const PORT = 4399;
const jobs = new Map(); // address -> what waits for its answer
const queue = [];
const free = []; // loops with nothing to ask yet
const send = (res, body, type = 'text/plain') => res.writeHead(200, { 'Content-Type': type }).end(body);
const page = `<!doctype html><meta charset="utf-8"><title>Names from Wowhead</title><h1>Asking Wowhead…</h1><p>0</p><script>
let n = 0;
const loop = async () => {
	for (;;) {
		const url = await fetch('/next').then((r) => r.text(), () => '');
		if (!url) return (document.querySelector('h1').textContent = 'Done: you can close this tab');
		const [status, body] = await fetch(url).then(async (r) => [r.status, await r.text()], () => [0, '']);
		await fetch('/answer', { method: 'POST', body: JSON.stringify({ url, status, body }) });
		document.querySelector('p').textContent = ++n;
	}
};
for (let i = 0; i < 4; i++) loop();
</script>`;
const server = createServer(async (req, res) => {
	// only that page: another site open in the browser must not write into the cache
	if (req.headers.host !== `127.0.0.1:${PORT}` || (req.headers.origin && req.headers.origin !== `http://127.0.0.1:${PORT}`)) return res.writeHead(403).end();
	if (req.url === '/next') {
		res.on('close', () => free.includes(res) && free.splice(free.indexOf(res), 1)); // the page was closed while it waited
		return queue.length ? hand(res, queue.shift()) : free.push(res);
	}
	if (req.url !== '/answer') return send(res, page, 'text/html');
	let body = '';
	for await (const part of req) body += part;
	const a = JSON.parse(body);
	jobs.get(a.url)?.(a);
	jobs.delete(a.url);
	send(res, 'ok');
}).listen(PORT, '127.0.0.1', () => console.log(`open http://127.0.0.1:${PORT} in Chrome`));
// a request the page took and never answered (its tab was closed) goes back to the queue
const hand = (res, url) => {
	send(res, url);
	setTimeout(() => jobs.has(url) && queue.push(url), 60_000).unref();
};
const ask = (url) =>
	new Promise((done) => {
		jobs.set(url, done);
		const res = free.shift();
		res ? hand(res, url) : queue.push(url);
	});

// --- fetch ---
// (one Russian item comes with its quotes escaped twice)
const strip = (html) => html.replace(/<!--.*?-->/gs, '').replace(/&amp;(?=quot;)/g, '&').replace(/\s+/g, ' ').trim();
// one tooltip: its JSON, null if Wowhead doesn't have it, undefined if it didn't answer
const tip = async (env, type, id, locale) => {
	for (let i = 0; i < 4; i++) {
		const { status, body } = await ask(`https://nether.wowhead.com/${env}/tooltip/${type}/${id}?locale=${locale}`);
		if (status === 404) return null;
		if (status === 200) {
			const j = JSON.parse(body);
			return j.error ? null : j;
		}
		await new Promise((r) => setTimeout(r, 2000 * (i + 1)));
	}
	console.warn(`${env} ${type}/${id} locale ${locale}: no answer, retried on the next run`);
};
// "[Name]" is Wowhead's mark for "not translated yet"
const untranslated = (name) => /^\[.*\]$/.test(name);
const get = async (type, id, locale) => {
	const j = await tip('forever', type, id, locale);
	// not in Forever yet (raid loot still from Classic): the whole Classic tooltip
	if (j === null && type === 'item') {
		const c = await tip('classic', type, id, locale);
		return c && !untranslated(c.name) ? { n: c.name, q: c.quality, i: c.icon, t: strip(c.tooltip ?? ''), src: 'classic' } : c && null;
	}
	if (!j) return j;
	const z = type === 'npc' || type === 'object' ? { z: j.map?.zone ?? null } : {}; // zone, for "where"
	if (!untranslated(j.name)) return { n: j.name, q: j.quality, i: j.icon, t: strip(j.tooltip ?? ''), ...z };
	// Forever lacks many translations that Wowhead Classic has: only the name comes from there, since
	// Forever changed some stats and qualities; the page shows the English Forever tooltip
	const c = type === 'zone' ? null : await tip('classic', type, id, locale);
	const n = c && !untranslated(c.name) ? c.name : null;
	return { n, q: j.quality, i: j.icon, ...(n && { src: 'classic' }), ...z };
};

const langs = process.env.LANGS ? process.env.LANGS.split(',') : Object.keys(LOCALES);
mkdirSync(new URL('wowhead/', DATA), { recursive: true });
for (const lang of langs) {
	assert.ok(lang in LOCALES, `unknown lang ${lang}`);
	const file = new URL(`wowhead/${lang}.json`, DATA);
	const cache = existsSync(file) && !process.env.REFRESH ? JSON.parse(readFileSync(file, 'utf8')) : {};
	const todo = Object.entries(ids).flatMap(([type, set]) => [...set].map((id) => `${type}:${id}`)).filter(
		// untranslated ones are asked again each run; NPCs and objects cached before zones were kept, once more
		(k) => !(k in cache) || cache[k] === null || !cache[k].n || (/^(npc|object):/.test(k) && !('z' in cache[k])),
	);
	// keeps only what the addon still uses, so removed IDs drop out of the cache
	const wanted = new Set(Object.entries(ids).flatMap(([type, set]) => [...set].map((id) => `${type}:${id}`)));
	const save = () =>
		writeFileSync(file, JSON.stringify(Object.fromEntries(Object.entries(cache).filter(([k]) => wanted.has(k)).sort())) + '\n');
	let done = 0;
	// 4 at a time: polite to Wowhead, about 1,000 per minute
	const keys = [...todo];
	await Promise.all(
		Array.from({ length: 4 }, async () => {
			for (let key; (key = keys.shift()); ) {
				const [type, id] = key.split(':');
				const v = await get(type, id, LOCALES[lang]);
				if (v !== undefined) cache[key] = v;
				if (++done % 250 === 0) {
					save();
					console.log(`${lang}: ${done}/${todo.length}`);
				}
			}
		}),
	);
	// the zones where the NPCs and objects stand, for their names in this language
	const zones = [...new Set(Object.values(cache).map((v) => v?.z).filter(Boolean))].map((z) => `zone:${z}`).filter((k) => !cache[k]?.n);
	for (const k of zones) {
		wanted.add(k);
		const v = await get('zone', k.slice(5), LOCALES[lang]);
		if (v !== undefined) cache[k] = v;
	}
	save();
	const failed = todo.filter((k) => !(k in cache)).length;
	if (failed) console.warn(`${lang}: ${failed} not answered`);
	const missing = Object.entries(cache).filter(([, v]) => !v?.n).length;
	console.log(`${lang}: ${Object.keys(cache).length} cached (${todo.length} new), ${missing} without a name in this language`);
}
for (const res of free) send(res, ''); // the page's loops end
server.close();
