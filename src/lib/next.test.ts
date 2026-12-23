// Run: node --experimental-strip-types src/lib/next.test.ts
import assert from 'node:assert';
import { safeNext } from './next.ts';

for (const ok of ['/', '/account/', '/es/blog/post/#comments-title', '/addons/x/?a=1#report'])
	assert.equal(safeNext(ok, '/f/'), ok);
for (const bad of [null, '', 'account', 'https://evil.com', 'javascript:alert(1)', '//evil.com', '/\\evil.com', '\\/evil.com', '/\t/evil.com', '/\n/evil.com', ' //evil.com'])
	assert.equal(safeNext(bad, '/f/'), '/f/', String(bad));
console.log('next ok');
