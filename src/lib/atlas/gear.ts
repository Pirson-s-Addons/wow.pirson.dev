// What the loot page filters by, read from an item's tooltip in English: the slot of the character window it goes in, its kind
// of armour or weapon, who can use it and what it gives (UI/LootPage.lua, UI/LootSearch.lua, UI/BossPanel.lua).
import { CLASS_KEYS } from './i18n.ts';

// the window's slots: its word in gamenames.json, its picture and what the tooltip calls what goes in it
export const SLOTS: [word: string, icon: string, ...worn: string[]][] = [
	['HEADSLOT', 'inv_helmet_08', 'Head'],
	['HANDSSLOT', 'inv_gauntlets_04', 'Hands'],
	['NECKSLOT', 'inv_jewelry_necklace_01', 'Neck'],
	['WAISTSLOT', 'inv_belt_03', 'Waist'],
	['SHOULDERSLOT', 'inv_shoulder_02', 'Shoulder'],
	['LEGSSLOT', 'inv_pants_04', 'Legs'],
	['BACKSLOT', 'inv_misc_cape_02', 'Back'],
	['FEETSLOT', 'inv_boots_05', 'Feet'],
	['CHESTSLOT', 'inv_chest_plate16', 'Chest'],
	['FINGER0SLOT', 'inv_jewelry_ring_03', 'Finger'],
	['WRISTSLOT', 'inv_bracer_07', 'Wrist'],
	['TRINKET0SLOT', 'inv_jewelry_talisman_07', 'Trinket'],
	['MAINHANDSLOT', 'inv_sword_04', 'One-Hand', 'Two-Hand', 'Main Hand'],
	['SECONDARYHANDSLOT', 'inv_shield_04', 'Off Hand', 'Held In Off-hand', 'One-Hand'],
	['RANGEDSLOT', 'inv_weapon_bow_07', 'Ranged', 'Thrown', 'Relic'],
];
const WORN = [...new Set(SLOTS.flatMap(([, , ...worn]) => worn))];
export const ARMOR = ['Cloth', 'Leather', 'Mail', 'Plate'];

// a class's own letter in the lists below
const LETTER: Record<string, string> = { WARRIOR: 'w', PALADIN: 'p', HUNTER: 'h', ROGUE: 'r', PRIEST: 'i', SHAMAN: 's', MAGE: 'm', WARLOCK: 'l', DRUID: 'd' };
const USE: Record<string, string> = {
	Cloth: 'iml', Leather: 'rdhs', Mail: 'hswp', Plate: 'wp', Shield: 'wps', Libram: 'p', Idol: 'd', Totem: 's', Bow: 'whr', Gun: 'whr', Crossbow: 'whr', Thrown: 'whr', Polearm: 'wphd',
	Staff: 'whsdiml', 'Fist Weapon': 'whrsd', Dagger: 'whrsdiml', Wand: 'iml', 'Held In Off-hand': 'imldsp', 'One-Hand Axe': 'wphs', 'Two-Hand Axe': 'wphs', 'One-Hand Mace': 'wprsid', 'Two-Hand Mace': 'wpsd', Sword: 'wphrml', 'Two-Hand Sword': 'wph',
};
// what it gives: its word, and how the tooltip says it
export const STATS: [word: string, test: RegExp][] = [
	['ITEM_MOD_STAMINA_SHORT', /^\+\d+ Stamina/m], ['ITEM_MOD_STRENGTH_SHORT', /^\+\d+ Strength/m], ['ITEM_MOD_AGILITY_SHORT', /^\+\d+ Agility/m], ['ITEM_MOD_INTELLECT_SHORT', /^\+\d+ Intellect/m],
	['ITEM_MOD_SPIRIT_SHORT', /^\+\d+ Spirit/m], ['STAT_MP5', /mana (?:per|every) 5 sec/i], ['ITEM_MOD_ATTACK_POWER_SHORT', /\+\d+ (?:Ranged )?Attack Power\.?(?!.*against)/i],
	['ITEM_MOD_SPELL_POWER_SHORT', /(?:damage|healing) done (?:and healing done )?by|damage and healing done/i], ['ITEM_MOD_CRIT_RATING_SHORT', /critical strike/i], ['ITEM_MOD_HIT_RATING_SHORT', /chance to hit(?! with spells)/i],
	['STAT_SPELL_HIT', /chance to hit with spells/i], ['ITEM_MOD_DEFENSE_SKILL_RATING_SHORT', /Increased Defense/i], ['ITEM_MOD_DODGE_RATING_SHORT', /chance to dodge/i], ['ITEM_MOD_PARRY_RATING_SHORT', /chance to parry/i],
	['ITEM_MOD_BLOCK_RATING_SHORT', /chance to block|Block Value/i], ['RESISTANCE2_NAME', /Fire Resistance/], ['RESISTANCE3_NAME', /Nature Resistance/], ['RESISTANCE4_NAME', /Frost Resistance/], ['RESISTANCE5_NAME', /Shadow Resistance/],
	['RESISTANCE6_NAME', /Arcane Resistance/],
];

/** Its slots and stats as bits, its kind of armour (0: none) and the classes that use it as bits. */
export function gear(tooltip: string) {
	const lines = tooltip.replace(/<\/?(?:br|td|th|tr|table|div)[^>]*>/g, '\n').replace(/<[^>]+>/g, '');
	const own = lines.split('\n').map((l) => l.trim()).filter(Boolean);
	const at = own.findIndex((l) => WORN.includes(l));
	const [worn, kind = ''] = at < 0 ? [''] : [own[at], own[at + 1]];
	const bits = (list: boolean[]) => list.reduce((n, on, i) => (on ? n | (1 << i) : n), 0);
	const only = own.find((l) => l.startsWith('Classes: '));
	const use = USE[`${worn} ${kind}`] ?? USE[worn] ?? (USE[`One-Hand ${kind}`] && worn !== 'Two-Hand' ? USE[`One-Hand ${kind}`] : USE[kind]);
	const all = CLASS_KEYS.map((c) => (only ? only.toUpperCase().includes(c) : !use || worn === 'Back' || use.includes(LETTER[c])));
	return { slot: bits(SLOTS.map(([, , ...w]) => w.includes(worn))), armor: worn === 'Back' ? 0 : ARMOR.indexOf(kind) + 1, use: bits(all), stats: worn ? bits(STATS.map(([, test]) => test.test(lines))) : 0 };
}
