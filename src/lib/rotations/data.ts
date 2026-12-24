// What the talent and rotation pages of one class need, in the reader's language, from Rotation Guide's data and the
// client's talents. Only for .astro files: it reads every class's JSON; the islands get theirs as a prop.
import addon from '../../data/rotations/addon.json';
import spellData from '../../data/rotations/spells.json';
import { CLASS_COLOR, CLASS_KEYS, className } from '../atlas/i18n';
import { classIcon, icon as gameIcon } from '../atlas/view';
import type { Rule } from './code';
import type { Step, Talent } from './talents';

export type Lang = 'en' | 'es';
type Raw = [id: number, max: number, row: number, col: number, icon: number, en: string, es: string, textEn: string, textEs: string, need: number];
const raw = import.meta.glob<Raw[][]>('../../data/talents/*.json', { eager: true, import: 'default' });
const spells = spellData as Record<string, { en: string; es?: string; i: number }>;

const SPEC_ES: Record<string, string> = {
	Arms: 'Armas', Fury: 'Furia', Protection: 'Protección', Holy: 'Sagrado', Retribution: 'Reprensión',
	'Beast Mastery': 'Bestias', Marksmanship: 'Puntería', Survival: 'Supervivencia',
	Assassination: 'Asesinato', Combat: 'Combate', Subtlety: 'Sutileza', Discipline: 'Disciplina', Shadow: 'Sombra',
	Elemental: 'Elemental', Enhancement: 'Mejora', Restoration: 'Restauración', Arcane: 'Arcano', Fire: 'Fuego',
	Frost: 'Escarcha', Affliction: 'Aflicción', Demonology: 'Demonología', Destruction: 'Destrucción', Balance: 'Equilibrio', Feral: 'Feral',
};
// Effects that come from a talent with another name: Clearcasting (mage, shaman), Shadow Trance and Fire Vulnerability
const FROM_TALENT: Record<number, number> = { 12536: 11213, 16246: 16164, 17941: 18094, 22959: 11095 };
// Holy Strike and Curse of the Elements: their icons are not on the PC that ran world:talents (134400 is the question mark)
const NOT_INSTALLED: Record<number, string> = { 679: 'classicon_paladin', 440892: 'warlock_curse_shadow' };
const iconOf = (id: number) => (spells[id].i === 134400 && NOT_INSTALLED[id] ? gameIcon(NOT_INSTALLED[id], 'large') : spells[id].i);

export interface Build {
	name: string;
	steps: Step[];
}
export interface Spec {
	name: string;
	icon: number;
	rules: Rule[];
	builds: Build[];
	guide: string; // {spell id} where a spell goes
	solo?: string; // tanks: the tree whose rotation the addon uses when alone
}
export interface ClassData {
	cls: string;
	slug: string;
	name: string;
	color: string;
	icon: string;
	trees: Talent[][];
	specs: Spec[];
	heals: Rule[];
	spells: Record<number, [name: string, icon: number | string]>; // icon: ours, or an address
	talentOf: Record<number, [tree: number, talent: number]>; // the spells and effects you only have with a talent
	why: Record<string, string>;
}

export const slugOf = (cls: string) => cls.toLowerCase();
export const specName = (lang: Lang, name: string) => (lang === 'es' ? SPEC_ES[name] : name);
export const classes = (lang: Lang) =>
	CLASS_KEYS.map((cls) => ({
		cls, slug: slugOf(cls), name: className(lang, cls), color: CLASS_COLOR[cls], icon: classIcon(cls),
		specs: rotationsOf(cls).map((s, i) => ({ name: specName(lang, s.name), icon: raw[`../../data/talents/${cls}.json`][i].at(-1)![4] })),
	}));
const rotationsOf = (cls: string) => addon.rotations[cls as keyof typeof addon.rotations] as { name: string; solo?: number; rules: Rule[] }[];

export function classData(cls: string, lang: Lang): ClassData {
	const l = lang === 'es' ? 1 : 0;
	const key = cls as keyof typeof addon.rotations;
	const source = raw[`../../data/talents/${cls}.json`];
	const list = rotationsOf(cls);
	const heals = addon.heals[key] as Rule[];
	const guide = addon.guide[key].map((g) => g[lang]);
	const used = new Set<number>([...guide.join().matchAll(/\{(\d+)\}/g)].map((m) => +m[1]));
	for (const r of [...list.flatMap((s) => s.rules), ...heals])
		for (const id of [r.spell, r.aura, r.has, r.ifUnknown, ...(Array.isArray(r.missing) ? r.missing : [])]) if (typeof id === 'number') used.add(id);
	const talentOf: ClassData['talentOf'] = {};
	// by name, as the addon does: a rotation may carry any rank of the spell
	source.forEach((tree, t) => tree.forEach((x, i) => {
		for (const id of used) if (x[0] === id || FROM_TALENT[id] === x[0] || spells[id]?.en === x[5]) talentOf[id] = [t, i];
	}));
	return {
		cls, slug: slugOf(cls), name: className(lang, cls), color: CLASS_COLOR[cls], icon: classIcon(cls),
		trees: source.map((t) => t.map(([id, max, row, col, icon, en, es, textEn, textEs, need]) => ({ id, max, row, col, icon, name: l ? es : en, text: l ? textEs : textEn, need }))),
		specs: list.map((s, i) => ({
			name: specName(lang, s.name),
			icon: source[i].at(-1)![4],
			rules: s.rules,
			builds: addon.builds[key][i].map((b) => ({ name: b.name[l], steps: b.order as Step[] })),
			guide: guide[i],
			solo: s.solo ? specName(lang, list[s.solo - 1].name) : undefined,
		})),
		heals,
		spells: Object.fromEntries([...used].filter((id) => spells[id]).map((id) => [id, [(l && spells[id].es) || spells[id].en, iconOf(id)]])),
		talentOf,
		why: Object.fromEntries(Object.entries(addon.why).map(([k, w]) => [k, w[l]])),
	};
}
