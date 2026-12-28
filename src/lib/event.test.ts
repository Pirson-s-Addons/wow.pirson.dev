// node --experimental-strip-types --test src/lib/event.test.ts
import assert from 'node:assert/strict';
import test from 'node:test';
import { clean, isPath } from './event.ts';

test('only known fields of the right type pass', () => {
	assert.deepEqual(clean('leave', { ms: 'abc', x: 1 }), {}); // would break every (data->>'ms')::float
	assert.deepEqual(clean('leave', { ms: 1200.4 }), { ms: 1200 });
	assert.deepEqual(clean('click', { x: 0.5, y: 10.6, w: 1920, el: 'a', text: 'x'.repeat(99), rx: 2, extra: {} }), { x: 0.5, y: 11, w: 1920, el: 'a', text: 'x'.repeat(60) });
	assert.deepEqual(clean('pageview', null), {});
	assert.deepEqual(clean('nope', { a: 1 }), {});
});

test('paths of this site only', () => {
	assert.ok(isPath('/es/addons/'));
	for (const bad of ['//evil.com/', 'javascript:alert(1)', '/a b', '/\\evil.com', 5, null, '/' + 'x'.repeat(300)]) assert.ok(!isPath(bad), String(bad));
});
