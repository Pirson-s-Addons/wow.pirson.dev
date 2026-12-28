import { test } from 'node:test';
import assert from 'node:assert/strict';
import { between, check, cleanName, decode, encode, length, type Farm } from './farm.ts';

const square: Farm = { map: 1429, nodes: [201, 401], name: 'Cobre en Elwynn', stops: [1000, 1000, 9000, 1000, 9000, 9000, 1000, 9000] };
test('a route goes to the game and back', () => {
	assert.equal(encode(square), 'GR1:1429:201,401:Cobre en Elwynn:1000,1000;9000,1000;9000,9000;1000,9000');
	assert.deepEqual(decode(`  ${encode(square)}\n`), square);
	assert.deepEqual(decode(encode({ ...square, nodes: [], name: 'a:b;c|cffd' })), { ...square, nodes: [], name: 'a b c cffd' });
});
test('bad codes are not routes', () => {
	for (const bad of ['', 'RG1:x', 'GR1:1429::x:', 'GR1:1429::x:1,1;2,2', 'GR1:1429::x:1,1;2,2;3', 'GR1:1429::x:1,1;2,2;3,10001', 'GR1:1429:1:x:y:1,1;2,2;3,3', `GR1:1429::x:${Array(151).fill('1,1').join(';')}`]) assert.equal(decode(bad), null, bad);
	assert.equal(check({ ...square, stops: [1, 1, 2, 2, 3, 1.5] }), null);
	assert.equal(check({ ...square, map: '1429' }), null);
	assert.equal(check({ ...square, nodes: Array(41).fill(1) }), null);
});
test('names', () => assert.equal(cleanName(`  Hierbas\u0007   de ${'x'.repeat(80)}`).length, 60));
test('length, and where a new stop goes', () => {
	assert.equal(length(square.stops, [1000, 500]), 2400);
	assert.equal(between(square.stops, 5000, 900, [1000, 500]), 1);
	assert.equal(between(square.stops, 900, 5000, [1000, 500]), 4); // after the last one, on the way back
});
