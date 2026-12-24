// Game texts nobody has translated yet, in the words of those that are: "+12 Stamina" next to "+12 aguante" teaches
// "+9 Stamina". A phrase seen nowhere else stays as it was.
const NUMBER = /\d+(?:[.,]\d+)*/g;
// text (even places) and tags (odd ones); a number alone in its span belongs to the phrase around it
const split = (html: string) => html.replace(/<span>([\d.,]+)<\/span>/g, '$1').split(/(<[^>]+>)/);
export type Book = Map<string, string>;

export function learn(pairs: [from: string, to: string][]): Book {
	const votes = new Map<string, Map<string, number>>();
	for (const [from, to] of pairs) {
		const [a, b] = [split(from), split(to)];
		if (a.length !== b.length) continue;
		a.forEach((phrase, i) => {
			if (i % 2 || !/[a-z]/i.test(phrase)) return;
			// the place of each number of the translation in the original; one with other numbers teaches nothing
			const numbers = (phrase.match(NUMBER) ?? []).map((n) => n.replace(',', '.'));
			let same = true;
			const says = b[i].replace(NUMBER, (n) => {
				const at = numbers.indexOf(n.replace(',', '.'));
				if (at < 0) same = false;
				else numbers[at] = '';
				return `{${at}}`;
			});
			if (!same) return;
			const key = phrase.replace(NUMBER, '#');
			const seen = votes.get(key) ?? new Map<string, number>();
			votes.set(key, seen.set(says, (seen.get(says) ?? 0) + 1));
		});
	}
	return new Map([...votes].map(([key, seen]) => [key, [...seen].reduce((a, b) => (b[1] > a[1] ? b : a))[0]]));
}

export const say = (book: Book, html: string) =>
	split(html)
		.map((phrase, i) => {
			const says = i % 2 ? undefined : book.get(phrase.replace(NUMBER, '#'));
			const numbers = phrase.match(NUMBER) ?? [];
			return says?.replace(/\{(\d+)\}/g, (_, at) => numbers[at]) ?? phrase;
		})
		.join('');
