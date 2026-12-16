// Profile picture sources and URLs, with no server dependencies (shared by avatar.ts and its test).
export const KINDS = ['battlenet', 'google', 'custom'] as const;
export type Kind = (typeof KINDS)[number];

export const pictureUrl = (userId: string, kind: Kind, v: number | Date) => `/api/avatar/${userId}?k=${kind}&v=${new Date(v).getTime()}`;

// Hosts provider pictures may come from: Google, Battle.net and WoW's character renders.
export const allowedImageHost = (host: string) => /(^|\.)(googleusercontent\.com|blizzard\.com|battle\.net|worldofwarcraft\.com)$/.test(host);

// Which picture the user shows: one of ours, none, or an outside URL (Google's, set at sign-up before ours existed).
export function chosen(image: string | null | undefined): Kind | 'none' | 'external' {
	if (!image) return 'none';
	if (!image.startsWith('/api/avatar/')) return 'external';
	const k = new URL(image, 'http://x').searchParams.get('k');
	return (KINDS as readonly string[]).includes(k ?? '') ? (k as Kind) : 'custom';
}
