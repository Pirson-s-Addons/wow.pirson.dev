// Which forum posts look like the one being written: words shared with the title, the same addon counting extra.
const STOP = new Set(['the', 'and', 'with', 'not', 'for', 'when', 'que', 'con', 'los', 'las', 'del', 'por', 'para', 'una', 'addon', 'new', 'nuevo']);

export const words = (s: string) =>
	new Set(
		s
			.toLowerCase()
			.normalize('NFKD')
			.replace(/[\u0300-\u036f]/g, '')
			.split(/[^\p{L}\p{N}]+/u)
			.filter((w) => w.length > 2 && !STOP.has(w)),
	);

// Best five posts sharing at least one title word that is not part of the addon's name.
export function rank<T extends { name: string }>(posts: T[], title: string, addon: string) {
	const q = words(title);
	const a = words(addon);
	return posts
		.map((p) => {
			const name = words(p.name);
			const shared = [...q].filter((w) => name.has(w) && !a.has(w)).length;
			return { p, shared, score: shared * 2 + ([...a].some((w) => name.has(w)) ? 1 : 0) };
		})
		.filter((r) => r.shared > 0)
		.sort((x, y) => y.score - x.score)
		.slice(0, 5)
		.map((r) => r.p);
}
