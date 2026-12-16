// Blizzard's profile API with the signed-in user's Battle.net token.
const REGION = process.env.BNET_REGION ?? 'eu';
const NAMESPACE = process.env.BNET_NAMESPACE ?? `profile-forever-${REGION}`;
const API = `https://${REGION}.api.blizzard.com`;

type Char = { name: string; level: number; realm: { slug: string } };

const get = async (path: string, token: string) => {
	const res = await fetch(`${API}${path}${path.includes('?') ? '&' : '?'}namespace=${NAMESPACE}`, { headers: { authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(10_000) });
	if (!res.ok) throw new Error(`Blizzard ${res.status} ${path}`);
	return res.json();
};

// Avatar of the account's highest-level character (characters appear from level 10, after logging out once).
export async function characterAvatar(token: string) {
	const profile = await get('/profile/user/wow', token);
	const chars: Char[] = (profile.wow_accounts ?? []).flatMap((a: { characters?: Char[] }) => a.characters ?? []);
	const best = chars.sort((a, b) => b.level - a.level)[0];
	if (!best) return null;
	const media = await get(`/profile/wow/character/${best.realm.slug}/${encodeURIComponent(best.name.toLowerCase())}/character-media`, token);
	return (media.assets as { key: string; value: string }[] | undefined)?.find((a) => a.key === 'avatar')?.value ?? null;
}
