// node src/lib/rotations/talents.test.ts
import assert from 'node:assert/strict';
import { add, fromSteps, fromWowhead, lock, parse, ranksOf, remove, settle, shareText, toSteps, toWowhead, type Point, type Talent } from './talents.ts';

const x = (id: number, max: number, row: number, need = -1): Talent => ({ id, max, row, col: 0, icon: 0, name: '', text: '', need });
const trees = [[x(1, 5, 0), x(2, 2, 0), x(3, 3, 1), x(4, 1, 2, 2)], [x(5, 5, 0)], [x(6, 5, 0)]];
const n = (k: number, p: Point) => Array.from({ length: k }, (): Point => p);
const five = n(5, [0, 0]);

const at = (p: Point[], t: number, i: number) => lock(trees, ranksOf(trees, p), t, i);
assert.deepEqual(at(n(4, [0, 0]), 0, 2), { why: 'row', left: 1 });
assert.equal(at(five, 0, 2), null);
assert.deepEqual(at(five, 0, 0), { why: 'max' });
assert.deepEqual(at([...five, ...n(2, [0, 1]), ...n(2, [0, 2])], 0, 3), { why: 'row', left: 1 }); // 9 above, needs 10
assert.deepEqual(at(n(5, [1, 0]), 0, 2), { why: 'row', left: 5 }); // points of another tree do not count
const full: Point[] = [...five, ...n(2, [0, 1]), ...n(3, [0, 2]), [0, 3]];
assert.ok(settle(trees, full));
assert.equal(remove(trees, full, 0, 2), null); // the last one needs it full
assert.equal(remove(trees, full, 0, 1), null); // and ten points above
assert.equal(remove(trees, full, 0, 3)?.length, 10);
assert.equal(remove(trees, full, 1, 0), null);
// a point taken from the start: what no longer fits there moves later
const moved = remove(trees, [...five, [0, 2], [0, 1]], 0, 0);
assert.deepEqual(moved && toSteps(trees, moved), [[1, 1, 4], [1, 2, 1], [1, 3, 1]]);
// a point in the middle of the way
assert.equal(add(trees, five, 0, 2, 4), null);
assert.deepEqual(add(trees, five, 1, 0, 2)?.[2], [1, 0]);

for (const p of [full, moved!, [...n(2, [0, 0]), [1, 0], ...n(3, [0, 0])] as Point[]]) {
	assert.deepEqual(fromWowhead(trees, toWowhead(trees, p)), p);
	assert.deepEqual(fromSteps(trees, toSteps(trees, p)), p);
}
for (const bad of ['', 'x', 'vgakgd', 'vgakgd9', 'vgakgd55555', 'vgakgd5_t0/0a', 'vgakgd5_t0/A', 'vgakgd1-1-1-1', 'vgakgd5_t0/0A?']) assert.equal(fromWowhead(trees, bad), null, bad);
assert.deepEqual(fromWowhead(trees, 'vgakgd2-5'), [...n(5, [1, 0]), ...n(2, [0, 0])]); // no order: the fullest tree first

const chat = shareText('MAGE', 2, 'ñ'.repeat(40) + '|', 'vgakgd' + '1'.repeat(150));
assert.ok(new TextEncoder().encode(chat).length <= 255);
assert.deepEqual(parse(shareText('MAGE', 2, 'Mi [build]', 'vgakgd5')), { cls: 'MAGE', spec: 2, name: 'Mi build', body: 'vgakgd5' });
assert.deepEqual(parse('https://www.wowhead.com/forever/talent-calc/mage/vgakgd5_t0/0A'), { cls: 'MAGE', name: undefined, body: 'vgakgd5_t0/0A' });
assert.equal(parse('hola'), null);
console.log('ok');
