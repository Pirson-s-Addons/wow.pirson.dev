// The atlas in the addon's seven sections (UI/Shell.lua), and what is inside each as bookmarks (its pages' `marks`). A mark
// goes to a page (href), opens a tab of this one (key) or filters what it shows (value).
import { T2, T3, type Lang } from './i18n';
import { href, L } from './data';
import { icon, sectionIcon } from './view';

export type Section = 'start' | 'dungeons' | 'raids' | 'quests' | 'loot' | 'collection' | 'character' | 'tutorials' | 'search';
export type Mark = { label: string; icon: string; count?: number; href?: string; key?: string; value?: string };

export const sections = (lang: Lang): { key: Section; label: string; url: string }[] => [
	{ key: 'start', label: L(lang, 'TAB_START'), url: href(lang, { kind: 'start' }) },
	{ key: 'dungeons', label: L(lang, 'TAB_DUNGEONS'), url: href(lang, { kind: 'dungeons' }) },
	{ key: 'raids', label: L(lang, 'TAB_RAIDS'), url: href(lang, { kind: 'raids' }) },
	{ key: 'quests', label: L(lang, 'TAB_QUESTS'), url: href(lang, { kind: 'quests' }) },
	{ key: 'loot', label: L(lang, 'LOOT'), url: href(lang, { kind: 'loot' }) },
	{ key: 'collection', label: L(lang, 'TAB_COLLECT'), url: href(lang, { kind: 'collection' }) },
	{ key: 'character', label: L(lang, 'TAB_CHARACTER'), url: href(lang, { kind: 'reputations' }) },
	{ key: 'tutorials', label: L(lang, 'NAV_HELP'), url: href(lang, { kind: 'tutorials' }) },
];

export const questMarks = (lang: Lang): Mark[] => [
	{ label: L(lang, 'QUESTS_DUNGEON'), icon: sectionIcon('dungeons'), href: href(lang, { kind: 'quests' }) },
	{ label: T3[lang].classes, icon: icon('inv_misc_book_11', 'large'), href: href(lang, { kind: 'classes' }) },
	{ label: L(lang, 'QUESTS_EVENTS'), icon: icon('inv_misc_ticket_tarot_madness', 'large'), href: href(lang, { kind: 'events' }) },
];
export const lootMarks = (lang: Lang): Mark[] => [
	{ label: L(lang, 'SEARCH_TAB'), icon: icon('inv_misc_spyglass_03', 'large'), href: href(lang, { kind: 'loot' }) },
	{ label: L(lang, 'LOOT_FAVORITES'), icon: icon('inv_misc_gem_variety_01', 'large'), href: `${href(lang, { kind: 'loot' })}#fav` },
	{ label: L(lang, 'LOOT_SETS'), icon: icon('inv_chest_plate16', 'large'), href: href(lang, { kind: 'tiers' }) },
];
export const characterMarks = (lang: Lang): Mark[] => [
	{ label: T2[lang].reputations, icon: icon('achievement_reputation_01', 'large'), href: href(lang, { kind: 'reputations' }) },
	{ label: L(lang, 'TAB_PVP'), icon: icon('inv_bannerpvp_02', 'large'), href: href(lang, { kind: 'pvp' }) },
	{ label: L(lang, 'RUN_HISTORY'), icon: icon('inv_misc_pocketwatch_01', 'large'), href: href(lang, { kind: 'runs' }) },
];
