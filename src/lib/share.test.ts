// Run: node --experimental-strip-types src/lib/share.test.ts
import assert from 'node:assert';
import { deflateSync } from 'node:zlib';
import { readCode } from './share.ts';

// Made by the addons' own module (handbook/_project/tests/test_share.lua writes it as CODIGO)
const code = 'PA1:eAEBPALD/aNBdgFGYWRkb25zok1HYXRoZXJSYWRhckRCokVub2Rlc6FDb3JloRkFlaEaSZYCeBjJSHNldHRpbmdzo0VhcnJvd/RHbWluaW1hcPVFa2luZHOiQ29yZfREaGVyYvVHT3RoZXJEQqFIc2V0dGluZ3OhRHNpemUBSmNoYXJhY3RlcnOjU0FubiBTbWl0aCAtIEZvcmV2ZXK1RWJ1aWxkGT6BRWNsYXNzR1BBTEFESU5FbGV2ZWwYGEJ4cBkBkEZmZW1hbGX1RnJlc3RlZABGbGV2ZWxzohcaAAF3ABgYGgABiPhEc2VlbhplU/ekRnNraWxsc6EYuoIYSxiWS3BsYXllZExldmVsGGREcmFjZUVIdW1hbkdmYWN0aW9uSEFsbGlhbmNlRG5hbWVDQW5uRHpvbmVUUMOhcmFtb3MgZGUgUG9uaWVudGVGcXVlc3RzA0VyZWFsbUdGb3JldmVyRW1vbmV5GTA5RnJlZ2lvbgNFeHBNYXgZA+hGcGxheWVkGgABiVxHc3VybmFtZUVTbWl0aE1Cb2IgLSBGb3JldmVyp0RzZWVuGDJGbGV2ZWxzohg8GgAMNQAYOxoACq5gRWNsYXNzRVJPR1VFRWxldmVsGDxFcmVhbG1HRm9yZXZlckZwbGF5ZWQaAA27oERuYW1lQ0JvYk1DaWQgLSBGb3JldmVypkRzZWVuGC1FY2xhc3NETUFHRUVsZXZlbAVFcmVhbG1HRm9yZXZlckZsZXZlbHOARG5hbWVDQ2lkpCvToQ==';
const got = (await readCode(` ${code.slice(0, 50)}\n${code.slice(50)} `))!;
const ann = (got.characters as any)['Ann Smith - Forever'];
assert.equal(ann.zone, 'Páramos de Poniente');
assert.equal(ann.played, 100700);
assert.deepEqual({ ...ann.skills[186] }, { 1: 75, 2: 150 }, 'a list is a table with the keys 1, 2…');
assert.equal((got.addons as any).GatherRadarDB.nodes.ore[1429][1234567800], 201);

const make = (...bytes: number[]) => 'PA1:' + deflateSync(Buffer.from(bytes)).toString('base64');
const v1 = [0x61, 0x76, 1]; // "v": 1
const x = async (...bytes: number[]) => ((await readCode(make(0xa2, ...v1, 0x66, ...Buffer.from('addons'), 0xa1, 0x61, 0x78, ...bytes)))?.addons as any)?.x;
assert.equal(await x(0xf9, 0x3e, 0x00), 1.5, 'half');
assert.equal(await x(0xfa, 0x3f, 0xc0, 0, 0), 1.5, 'float');
assert.equal(await x(0x1b, 0, 0, 0, 1, 0, 0, 0, 0), 4294967296, 'eight bytes');
assert.equal(await x(0x38, 99), -100);
assert.equal(await x(0xf5), true);
assert.equal(await x(0xf6), undefined, 'nil is no key');
assert.equal(Object.getPrototypeOf(got.addons), null, '__proto__ is only a key');

for (const bad of ['', 'PA1:', 'PA1:!!!!', 'PA1:AAAA', 'GR1:1429::x:1,1;2,2;3,3', code.slice(0, -20), make(0xa1, 0x61, 0x76, 2), make(0x9b, 0, 0, 0, 1, 0, 0, 0, 0), make(...Array(200).fill(0x81), 1)]) {
	assert.equal(await readCode(bad), null, bad.slice(0, 20));
}
assert.equal(await readCode('PA1:' + deflateSync(Buffer.alloc(40 * 1024 * 1024)).toString('base64')), null, 'one that unpacks to too much');
console.log('share ok');
