// Run: node --experimental-strip-types src/lib/blizzard.test.ts
import assert from 'node:assert';
import { characterUrl, toPc } from './blizzard.ts';

const href = 'https://eu.api.blizzard.com/profile/wow/character/living-flame/thrall?namespace=profile-classic1x-eu';
assert.equal(characterUrl({ character: { href }, name: 'Thrall' }), href, 'Blizzard link wins');
assert.equal(characterUrl({ name: 'Jaina', realm: { slug: 'dun-modr' } }), 'https://eu.api.blizzard.com/profile/wow/character/dun-modr/jaina?namespace=profile-forever-eu');
assert.equal(characterUrl({ name: 'NoRealm' }), null, 'no realm and no link: skipped, not a crash');
const u = new URL(href);
u.pathname += '/character-media';
assert.equal(u.toString(), 'https://eu.api.blizzard.com/profile/wow/character/living-flame/thrall/character-media?namespace=profile-classic1x-eu');
assert.deepEqual(
	toPc({ name: 'Ann-Smith', level: 23, playable_class: { id: 2 }, playable_race: { id: 1 }, gender: { type: 'FEMALE' }, faction: { type: 'ALLIANCE' } }, { last_login_timestamp: 1_700_000_000_000, experience: 400, equipped_item_level: 21 }),
	{ name: 'Ann', level: 23, seen: 1_700_000_000, game: 'forever', surname: 'Smith', class: 'PALADIN', race: 'Human', faction: 'Alliance', female: true, xp: 400, ilvl: 21 },
);
assert.deepEqual(toPc({ name: 'Bob', level: 10, playable_race: { id: 99 } }), { name: 'Bob', level: 10, seen: 0, game: 'forever' }, 'what is not known is left out');
assert.equal(toPc({ name: 'Eve' }), null);
console.log('blizzard ok');
