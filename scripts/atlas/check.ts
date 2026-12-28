// Self-check of the Atlas URL slugs, text formats, and what a dungeon is and gives at a level. Usage: npm run atlas:check
import { slug, fmt, wow } from '../../src/lib/atlas/i18n.ts';
import { fit, gain, group, isFor, pack, unpack, type Gain } from '../../src/lib/atlas/me.ts';
import { gear, SLOTS, STATS } from '../../src/lib/atlas/gear.ts';
import assert from 'node:assert/strict';
assert.equal(slug("Prisión de Alcaz"), 'prision-de-alcaz');
assert.equal(slug("Krol'dok Stronghold"), 'kroldok-stronghold');
assert.equal(slug("Schwarzmaulfeste: Groß"), 'schwarzmaulfeste-gross');
assert.equal(slug("Тюрьма Алказ"), 'тюрьма-алказ');
assert.equal(slug("Крепость Йорк"), 'крепость-йорк');
assert.equal(slug("알카즈 감옥"), '알카즈-감옥');
assert.equal(slug("奥卡兹监狱"), '奥卡兹监狱');
assert.equal(fmt('%1 of %2', 'a', 3), 'a of 3');
assert.equal(wow('|cff00ff00Level|r %d (%s) 50%%', 5, 'x'), 'Level 5 (x) 50%');
assert.equal(wow('Требуется: %2$s со стороны |3-7(%1$s)', 'Братство', 'Почтение'), 'Требуется: Почтение со стороны Братство');
// UI/Plan.lua
assert.deepEqual([[13, 20, 20], [21, 29, 20], [9, 18, 20]].map(([min, max, at]) => group(min, max, at)), ['now', 'later', 'past']);
assert.deepEqual([[13, 20, 20], [17, 26, 20], [20, 30, 20], [21, 29, 20], [55, 60, 60]].map(([min, max, at]) => fit(min, max, at)), ['FIT_EASY', 'FIT_YOURS', 'FIT_HARD', 'FIT_FROM', 'FIT_YOURS']);
assert.deepEqual([isFor(undefined, 'Horde'), isFor('Both', 'Horde'), isFor('Alliance', 'Horde'), isFor('Alliance', 'Both')], [true, true, false, true]);
// Core/QuestStatus.lua PredictXP
const quests: Gain[] = [[15, 1000, 'B'], [15, 500, 'A']];
assert.deepEqual(unpack(pack(quests)), quests);
assert.deepEqual(unpack(''), []);
assert.deepEqual(gain(quests, 20, 'Horde'), { xp: 1000, level: 20 });
assert.deepEqual(gain(quests, 21, 'Horde'), { xp: 800, level: 21 }); // six levels over the quest: 80 %
assert.deepEqual(gain(quests, 1, 'Both'), { xp: 1500, level: 3 }); // the side that gets the most: 400 + 900 of 1500
assert.equal(gain([[60, 1e7, 'B']], 59, 'Both').level, 60);
// a tooltip as the loot page reads it
const robe = gear('<table><tr><td><b class="q3">X</b><table width="100%"><tr><td>Chest</td><th><span class="q1">Cloth</span></th></tr></table><span>50 Armor</span><br><span>+12 Intellect</span></td></tr></table><table><tr><td><span class="q2">Equip: Restores 5 mana per 5 sec.</span></td></tr></table>');
const has = (bits: number, list: [string, ...unknown[]][]) => list.filter((_, i) => (bits >> i) & 1).map(([k]) => k);
assert.deepEqual([has(robe.slot, SLOTS), has(robe.stats, STATS), robe.armor], [['CHESTSLOT'], ['ITEM_MOD_INTELLECT_SHORT', 'STAT_MP5'], 1]);
assert.deepEqual(gear('<td>Quest Item</td>'), { slot: 0, armor: 0, use: 511, stats: 0 });
console.log('ok');
