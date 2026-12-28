// Blizzard's profile API with the signed-in user's Battle.net token.
import type { Pc } from './mine';

const REGION = process.env.BNET_REGION ?? 'eu';
const NAMESPACE = process.env.BNET_NAMESPACE ?? `profile-forever-${REGION}`;
const API = `https://${REGION}.api.blizzard.com`;

type Named = { id?: number; type?: string; name?: string };
type Char = { name?: string; level?: number; realm?: { slug?: string; name?: string }; character?: { href?: string }; playable_class?: Named; playable_race?: Named; gender?: Named; faction?: Named };

const get = async (url: string, token: string) => {
	const res = await fetch(url, { headers: { authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(10_000) });
	if (!res.ok) throw new Error(`Blizzard ${res.status} ${new URL(url).pathname}`);
	return res.json();
};

// The account's BattleTag (name#1234), from Battle.net's OpenID userinfo.
export async function battletagOf(token: string) {
	const res = await fetch('https://oauth.battle.net/userinfo', { headers: { authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(10_000) });
	if (!res.ok) throw new Error(`Battle.net userinfo ${res.status}`);
	const tag = (await res.json()).battletag;
	return typeof tag === 'string' && tag ? tag : null;
}

// The character's own API address: Blizzard's link when it gives one (it carries the right namespace),
// else built from realm and name. Exported for the test.
export function characterUrl(c: Char) {
	if (c.character?.href) return c.character.href;
	if (c.realm?.slug && c.name) return `${API}/profile/wow/character/${c.realm.slug}/${encodeURIComponent(c.name.toLowerCase())}?namespace=${NAMESPACE}`;
	return null;
}

// The account's characters: from level 10, after logging out once.
async function list(token: string): Promise<Char[]> {
	const profile = await get(`${API}/profile/user/wow?namespace=${NAMESPACE}`, token);
	return (profile.wow_accounts ?? []).flatMap((a: { characters?: Char[] }) => a.characters ?? []);
}

// Blizzard's numbers, as the game's own names
const CLASSES: Record<number, string> = { 1: 'WARRIOR', 2: 'PALADIN', 3: 'HUNTER', 4: 'ROGUE', 5: 'PRIEST', 7: 'SHAMAN', 8: 'MAGE', 9: 'WARLOCK', 11: 'DRUID' };
const RACES: Record<number, string> = { 1: 'Human', 2: 'Orc', 3: 'Dwarf', 4: 'NightElf', 5: 'Scourge', 6: 'Tauren', 7: 'Gnome', 8: 'Troll' };
type Sheet = { last_login_timestamp?: number; experience?: number; equipped_item_level?: number };

/** One of them as the site keeps it (Pc in mine.ts). `sheet` is its own page, when it answered. Exported for the test. */
export function toPc(c: Char, sheet: Sheet = {}): Pc | null {
	// "Ann-Smith" or "Ann Smith": the name and the surname
	const [name, ...rest] = (c.name ?? '').split(/[-\s]+/);
	if (!name || !c.level) return null;
	const side = c.faction?.type?.toLowerCase();
	const pc: Pc = { name, level: c.level, seen: Math.floor((sheet.last_login_timestamp ?? 0) / 1000), game: 'forever' };
	if (rest.length) pc.surname = rest.join(' ');
	if (CLASSES[c.playable_class?.id ?? 0]) pc.class = CLASSES[c.playable_class!.id!];
	if (RACES[c.playable_race?.id ?? 0]) pc.race = RACES[c.playable_race!.id!];
	if (side === 'alliance' || side === 'horde') pc.faction = side === 'horde' ? 'Horde' : 'Alliance';
	if (c.gender?.type === 'FEMALE') pc.female = true;
	if (sheet.experience) pc.xp = sheet.experience;
	if (sheet.equipped_item_level) pc.ilvl = sheet.equipped_item_level;
	return pc;
}

/** The account's characters, the highest levels first. */
export async function characters(token: string): Promise<Pc[]> {
	// shortcut: 50 at most and without professions nor gear; the undocumented Forever API has them apart, look with a real account
	const chars = (await list(token)).sort((a, b) => (b.level ?? 0) - (a.level ?? 0)).slice(0, 50);
	const all = await Promise.all(chars.map(async (c) => {
		const url = characterUrl(c);
		return toPc(c, url ? await get(url, token).catch(() => undefined) : undefined);
	}));
	return all.filter((c) => c !== null);
}

// Avatar of the account's highest-level character (characters appear from level 10, after logging out once).
export async function characterAvatar(token: string) {
	const chars = await list(token);
	const best = chars.filter(characterUrl).sort((a, b) => (b.level ?? 0) - (a.level ?? 0))[0];
	if (!best) {
		if (chars.length) console.warn('[blizzard] characters without an address, keys:', Object.keys(chars[0]));
		return null;
	}
	const url = new URL(characterUrl(best)!);
	url.pathname += '/character-media';
	const media = await get(url.toString(), token);
	const assets = (media.assets as { key: string; value: string }[] | undefined) ?? [];
	// older characters only have avatar_url
	return assets.find((a) => a.key === 'avatar')?.value ?? (media.avatar_url as string | undefined) ?? null;
}
