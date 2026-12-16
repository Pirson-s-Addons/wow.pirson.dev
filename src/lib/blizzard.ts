// Blizzard's profile API with the signed-in user's Battle.net token.
const REGION = process.env.BNET_REGION ?? 'eu';
const NAMESPACE = process.env.BNET_NAMESPACE ?? `profile-forever-${REGION}`;
const API = `https://${REGION}.api.blizzard.com`;

type Char = { name?: string; level?: number; realm?: { slug?: string }; character?: { href?: string } };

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

// Avatar of the account's highest-level character (characters appear from level 10, after logging out once).
export async function characterAvatar(token: string) {
	const profile = await get(`${API}/profile/user/wow?namespace=${NAMESPACE}`, token);
	const chars: Char[] = (profile.wow_accounts ?? []).flatMap((a: { characters?: Char[] }) => a.characters ?? []);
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
