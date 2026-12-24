// node src/lib/find.test.ts
import assert from 'node:assert/strict';
import { find, unpack } from './find.ts';

const rows = unpack([
	['Prisión de Azkaban', '/1', 'q'], ['Prisión', '/2', 'i'], ['La Prisión', '/3', 'd'], ['Prisiones', '/4', 'z'], ['Onyxia', '/5', 'r'], ['Onyxia', '/6', 'b'],
]);
const urls = (q: string, most = 9) => find(rows, q, most).map((r) => r.url);
assert.deepEqual(urls('prision'), ['/2', '/4', '/1', '/3']); // exact, then the ones that start with it (places first), then inside
assert.deepEqual(urls('azka PRI'), ['/1']); // every word, in any order
assert.deepEqual(urls('onyxia'), ['/5', '/6']);
assert.deepEqual(urls('pris', 1), ['/4']);
assert.deepEqual(urls('   '), []);
