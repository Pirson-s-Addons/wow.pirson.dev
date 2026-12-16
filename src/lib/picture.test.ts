// Run: node --experimental-strip-types src/lib/picture.test.ts
import assert from 'node:assert';
import { chosen, pictureUrl } from './picture.ts';

assert.equal(chosen(null), 'none');
assert.equal(chosen('https://lh3.googleusercontent.com/a/x=s96-c'), 'external');
assert.equal(chosen('/api/avatar/u1?v=123'), 'custom', 'pictures from before kinds were custom uploads');
assert.equal(chosen(pictureUrl('u1', 'battlenet', 5)), 'battlenet');
assert.equal(chosen('/api/avatar/u1?k=evil&v=1'), 'custom');
import { allowedImageHost } from './picture.ts';
assert.ok(allowedImageHost('render.worldofwarcraft.com'), 'character renders');
assert.ok(allowedImageHost('lh3.googleusercontent.com'));
assert.ok(!allowedImageHost('worldofwarcraft.com.evil.net'), 'suffix tricks fail');
assert.ok(!allowedImageHost('evilbattle.net'));
console.log('picture ok');
