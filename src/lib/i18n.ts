import addons from '../data/addons.json';
import { LANG, T3, type Lang } from './atlas/i18n';
import { WORDS } from './words';

// UI words of the custom components (Starlight translates its own UI).
const words = {
	downloads: ['downloads', 'descargas'],
	guide: ['Read the guide', 'Ver la guía'],
	total: ['downloads across all addons', 'descargas entre todos los addons'],
} as const;

export const t = (lang: string | undefined, key: keyof typeof words) => words[key][lang === 'es' ? 1 : 0];

export const PAGE_TITLE_ID = '_top'; // Starlight's page title id (not exported): where its skip link goes

// Link to a page in the reader's language: English lives at the root, Spanish under /es/.
export const href = (lang: string | undefined, path: string) => (lang === 'es' ? `/es/${path}/` : `/${path}/`);

// The site's main places, in the same order in the header, the side menu and the footer. `at` is the start of
// the ids of its pages; the atlas lives outside Starlight.
export const DISCORD = 'https://discord.gg/BM3hXNZXTh';
// where the addons are, besides this site (/download/<slug>/)
export const CURSEFORGE = 'https://www.curseforge.com/members/pirson/projects';
export const WAGO = 'https://addons.wago.io/user/Pirson';
export type Place = { label: string; url: string };
export const siteNav = (lang: Lang) => [
	{ at: 'atlas', label: WORDS[lang].dungeons, url: `${lang === 'en' ? '' : `/${lang}`}/${LANG[lang].sections.dungeons}/` },
	{ at: 'tools/map', label: WORDS[lang].map, url: href(lang, 'tools/map') },
	{ at: 'tools', label: T3[lang].tools, url: href(lang, 'tools') },
	{ at: 'addons', label: 'Addons', url: href(lang, 'addons') },
	{ at: 'blog', label: 'Blog', url: href(lang, 'blog') },
];

// The place of that list a page belongs to: the longest one, so the map is not also "Tools"
export const placeOf = (path: string, lang: Lang) =>
	siteNav(lang).filter((k) => path.startsWith(k.url)).sort((a, b) => b.url.length - a.url.length)[0]?.at;

// A page in each language it has. Outside the atlas that is English and Spanish, under the same path.
export type Translation = { lang: Lang; name: string; html: string; url: string };
export const translation = (lang: Lang, url: string): Translation => ({ lang, name: LANG[lang].name, html: LANG[lang].html, url });
export const otherLang = (path: string, lang: Lang) => {
	const en = lang === 'es' ? path.replace(/^\/es(?=\/|$)/, '') || '/' : path;
	return [translation('en', en), translation('es', `/es${en}`)];
};

// The atlas's sections, for the pages outside it
const ATLAS = [
	['dungeons', 'Dungeons', 'Mazmorras'], ['raids', 'Raids', 'Bandas'], ['classes', 'Classes', 'Clases'], ['tiers', 'Item sets', 'Conjuntos'], ['collection', 'Collection', 'Colección'],
	['reputations', 'Reputations', 'Reputaciones'], ['pvp', 'PvP', 'JcJ'], ['events', 'Events', 'Eventos'], ['tutorials', 'Tutorials', 'Tutoriales'],
] as const;
export const atlasPlaces = (lang: string | undefined): Place[] => {
	const es = lang === 'es';
	return ATLAS.map(([key, en, spanish]) => ({ label: es ? spanish : en, url: es ? `/es/${LANG.es.sections[key]}/` : `/${LANG.en.sections[key]}/` }));
};
// and the rest of the site's odds and ends
export const elsewhere = (lang: Lang): Place[] => [
	{ label: T3[lang].home, url: lang === 'es' ? '/es/' : '/' },
	{ label: 'Addons', url: href(lang, 'addons') },
	{ label: WORDS[lang].install, url: href(lang, 'install') },
	{ label: 'Blog', url: href(lang, 'blog') },
	{ label: WORDS[lang].profile, url: href(lang, 'account') },
	{ label: 'Discord', url: DISCORD },
];

// Total downloads at build time; pages mark it data-dl="total" and the live figure replaces it.
export const totalDownloads = addons.reduce((s, a) => s + a.downloads, 0);
