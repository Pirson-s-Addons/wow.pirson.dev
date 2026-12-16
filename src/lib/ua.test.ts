// node --experimental-strip-types src/lib/ua.test.ts
import assert from 'node:assert/strict';
import { isBot, parseUA } from './ua.ts';

const chromeWin = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';
const edge = chromeWin + ' Edg/131.0';
const iphone = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
const firefoxLinux = 'Mozilla/5.0 (X11; Linux x86_64; rv:133.0) Gecko/20100101 Firefox/133.0';
const android = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36';

assert.deepEqual(parseUA(chromeWin), { browser: 'Chrome', os: 'Windows', device: 'Desktop' });
assert.deepEqual(parseUA(edge), { browser: 'Edge', os: 'Windows', device: 'Desktop' });
assert.deepEqual(parseUA(iphone), { browser: 'Safari', os: 'iOS', device: 'Mobile' });
assert.deepEqual(parseUA(firefoxLinux), { browser: 'Firefox', os: 'Linux', device: 'Desktop' });
assert.deepEqual(parseUA(android), { browser: 'Chrome', os: 'Android', device: 'Mobile' });
assert.ok(isBot('Googlebot/2.1 (+http://www.google.com/bot.html)'));
assert.ok(!isBot(chromeWin));
console.log('ua ok');
