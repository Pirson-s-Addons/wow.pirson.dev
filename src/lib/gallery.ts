// The screenshots of an addon's guide. Pictures in a row in its Markdown become a gallery, already in the page's HTML
// (src/content.config.ts): nothing jumps when it loads, and it can be swiped without JavaScript. AddonHero.astro gives it its
// buttons and the full-screen view; the looks are in custom.css (.ah-gallery).
const WORDS = {
	en: { name: 'Screenshots', kind: 'carousel', slide: 'slide', of: 'of', prev: 'Previous screenshot', next: 'Next screenshot', full: 'Full screen', pick: 'Choose a screenshot' },
	es: { name: 'Capturas', kind: 'carrusel', slide: 'captura', of: 'de', prev: 'Captura anterior', next: 'Captura siguiente', full: 'Pantalla completa', pick: 'Elige una captura' },
};
const icon = (d: string) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
const read = (img: string, name: string) => img.match(new RegExp(` ${name}="([^"]*)"`))?.[1] ?? '';

/** A gallery of these `<img>` tags, as HTML. What it takes from them is already escaped. */
export function gallery(imgs: string[], es: boolean) {
	const w = WORDS[es ? 'es' : 'en'], n = imgs.length;
	const pic = (img: string, alt: string, lazy: boolean) => `<img src="${read(img, 'src')}" alt="${alt}" decoding="async" draggable="false"${lazy ? ' loading="lazy"' : ''}>`;
	const slides = imgs.map((img, i) => `<div class="ah-slide" role="group" aria-roledescription="${w.slide}" aria-label="${i + 1} ${w.of} ${n}"${i ? '' : ' data-on'} style="--shot:url('${read(img, 'src').replace(/['()\\]/g, (c) => `%${c.charCodeAt(0).toString(16)}`)}')">${pic(img, read(img, 'alt'), i > 1)}</div>`);
	const thumbs = imgs.map((img, i) => `<button type="button" aria-label="${i + 1}. ${read(img, 'alt')}"${i ? '' : ' aria-current="true"'}>${pic(img, '', true)}</button>`);
	return `<section class="ah-gallery not-content" aria-roledescription="${w.kind}" aria-label="${w.name}" style="--n:${n}"${n > 1 ? '' : ' data-one'}>`
		+ `<div class="ah-bar"><p class="ah-cap" role="status"><b>${read(imgs[0], 'alt')}</b><span>1 / ${n}</span></p>`
		+ `<div class="ah-nav"><button type="button" data-step="-1" aria-label="${w.prev}">${icon('m15 5-7 7 7 7')}</button><button type="button" data-step="1" aria-label="${w.next}">${icon('m9 5 7 7-7 7')}</button>`
		+ `<button type="button" data-full aria-label="${w.full}">${icon('M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5')}<span>${w.full}</span></button></div></div>`
		+ `<div class="ah-track" tabindex="0" role="group" aria-label="${w.name}">${slides.join('')}</div>`
		+ `<nav class="ah-thumbs" aria-label="${w.pick}">${thumbs.join('')}</nav></section>`;
}

/** The HTML of a guide with its runs of pictures turned into galleries. A picture on its own is one only among the screenshots. */
export function withGalleries(html: string, es: boolean) {
	const turn = (part: string, least: number) => part.replace(new RegExp(`(?:<p>\\s*<img [^>]*>\\s*</p>\\s*){${least},}`, 'g'), (run) => gallery(run.match(/<img [^>]*>/g)!, es));
	return turn(html.replace(/<h2 id="(?:capturas|screenshots)"[\s\S]*?(?=<h2|$)/, (part) => turn(part, 1)), 2);
}
