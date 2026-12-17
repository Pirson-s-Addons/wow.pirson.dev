// node --experimental-strip-types src/lib/similar.test.ts
import assert from 'node:assert/strict';
import { rank, words } from './similar.ts';

const posts = [
	{ name: '[Dungeon Quest Atlas] Map pins missing in Deadmines' },
	{ name: '[Gather Radar] Map pins missing' },
	{ name: '[Dungeon Quest Atlas] Lua error on login' },
	{ name: 'Reputation Rewards + Quests' },
];
assert.deepEqual(words('¿Mapa sin pines en Las Minas?'), new Set(['mapa', 'sin', 'pines', 'minas']), 'accents, case and stop words');
const got = rank(posts, 'map pins are missing', 'Dungeon Quest Atlas').map((p) => p.name);
assert.equal(got[0], '[Dungeon Quest Atlas] Map pins missing in Deadmines', 'same addon ranks first');
assert.ok(got.includes('[Gather Radar] Map pins missing'), 'other addons still show');
assert.ok(!got.includes('[Dungeon Quest Atlas] Lua error on login'), 'the addon name alone is not a match');
assert.deepEqual(rank(posts, 'xyz', 'Dungeon Quest Atlas'), []);
console.log('similar ok');
