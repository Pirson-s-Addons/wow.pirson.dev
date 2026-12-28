// node --experimental-strip-types --test src/lib/clicks.test.ts   (find() needs a page: it is checked in Chrome)
import assert from 'node:assert/strict';
import test from 'node:test';
import { isDead, kind, targets, type Click } from './clicks.ts';

const click = (o: Partial<Click>): Click => ({ q: null, el: 'a', text: null, href: null, rx: null, ry: null, x: null, y: null, w: 1920, ...o });

test('clicks on the same thing are one target, old and new together', () => {
	const t = targets([
		click({ text: 'Mapa', href: '/es/tools/map/', x: 0.4, y: 40 }),
		click({ text: 'Blog', href: '/es/blog/', q: '#b>a', rx: 0.5, ry: 0.5 }),
		click({ text: 'Mapa', href: '/es/tools/map/', q: '#m>a', rx: 0.2, ry: 0.9, x: 0.1, y: 900 }),
	]);
	assert.equal(t.length, 2);
	assert.deepEqual(t[0], { q: '#m>a', el: 'a', text: 'Mapa', href: '/es/tools/map/', n: 2, points: [[0.2, 0.9]], old: [0.4, 40] });
});

test('things without a name are told apart by where they are', () => {
	assert.equal(targets([click({ el: 'div', q: 'body>div' }), click({ el: 'div', q: 'body>main' }), click({ el: 'div', q: 'body>div' })]).length, 2);
});

test('names of the kinds', () => {
	assert.equal(kind('button#play'), 'Botón');
	assert.equal(kind('div'), 'Zona sin enlace');
	assert.ok(isDead('span') && isDead('img') && !isDead('a'));
});
