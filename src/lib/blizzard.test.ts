// Run: node --experimental-strip-types src/lib/blizzard.test.ts
import assert from 'node:assert';
import { characterUrl } from './blizzard.ts';

const href = 'https://eu.api.blizzard.com/profile/wow/character/living-flame/thrall?namespace=profile-classic1x-eu';
assert.equal(characterUrl({ character: { href }, name: 'Thrall' }), href, 'Blizzard link wins');
assert.equal(characterUrl({ name: 'Jaina', realm: { slug: 'dun-modr' } }), 'https://eu.api.blizzard.com/profile/wow/character/dun-modr/jaina?namespace=profile-forever-eu');
assert.equal(characterUrl({ name: 'NoRealm' }), null, 'no realm and no link: skipped, not a crash');
const u = new URL(href);
u.pathname += '/character-media';
assert.equal(u.toString(), 'https://eu.api.blizzard.com/profile/wow/character/living-flame/thrall/character-media?namespace=profile-classic1x-eu');
console.log('blizzard ok');
