// node --test src/lib/shots.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';
import sharp from 'sharp';
import { SHOTS } from './picture.ts';
import { readShots } from './shots.ts';

const blank = (width: number, height: number) => sharp({ create: { width, height, channels: 3, background: '#123456' } });
const file = (data: BlobPart, name = 'a.png', type = 'image/png') => new File([data], name, { type });
const png = file(new Uint8Array(await blank(80, 40).png().toBuffer()));

test('pictures come back as WebP, inside 2560 and without camera data', async () => {
	const photo = await blank(4000, 2000).withExif({ IFD0: { Copyright: 'someone' } }).jpeg().toBuffer();
	const avif = await blank(64, 64).avif().toBuffer();
	const out = await readShots([png, file(new Uint8Array(photo)), file(new Uint8Array(avif))]);
	const meta = await Promise.all(out!.map((b) => sharp(b).metadata()));
	assert.deepEqual(meta.map((m) => [m.format, m.width, m.height, m.exif]), [['webp', 80, 40, undefined], ['webp', 2560, 1280, undefined], ['webp', 64, 64, undefined]]);
});

test('nothing sent is fine, an empty file input too', async () => {
	assert.deepEqual(await readShots([]), []);
	assert.deepEqual(await readShots([file('', '')]), []);
	assert.deepEqual(await readShots(['text']), []);
});

test('what is not a picture we take is refused, whatever it says it is', async () => {
	assert.equal(await readShots([file('<svg xmlns="http://www.w3.org/2000/svg" width="9" height="9"/>')]), null);
	assert.equal(await readShots([file('MZ not a picture')]), null);
	assert.equal(await readShots([png, file(new Uint8Array(await blank(9, 9).gif().toBuffer()))]), null);
	assert.equal(await readShots([file(new Uint8Array(SHOTS.bytes + 1))]), null);
	assert.equal(await readShots(Array(SHOTS.max + 1).fill(png)), null);
});
