// Run: node --experimental-strip-types src/lib/live.test.ts
import assert from 'node:assert';
import { online, touch } from './live.ts';

const h = { path: '/a/', country: 'ES', city: null, browser: 'Chrome', os: 'Linux', device: 'desktop', user: null };
touch('v1', 'pageview', { ...h, title: 'A' }, 1000);
touch('v1', 'ping', h, 31000);
assert.deepEqual(online(31000).map((x) => [x.title, x.since]), [['A', 1000]], 'ping keeps title and start');
touch('v1', 'pageview', { ...h, path: '/b/', title: 'B' }, 40000);
assert.equal(online(40000)[0].since, 40000, 'new page restarts the timer');
assert.equal(online(40000 + 76000).length, 0, 'stale visits drop');
touch('v2', 'ping', h, 1);
touch('v2', 'leave', h, 2);
assert.equal(online(3).length, 0, 'leave removes');
console.log('live ok');
