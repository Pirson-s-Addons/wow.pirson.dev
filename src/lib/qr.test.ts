// node --experimental-strip-types --test src/lib/qr.test.ts
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import test from 'node:test';
import { qr } from './qr.ts';

// Compared module by module with the generator npm brings (qrcode-terminal) for every length up to 858; this keeps one of them.
test('a two-step setup link', () => {
	const m = qr("otpauth://totp/Pirson's%20Addons:player%40example.com?secret=JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP&issuer=Pirson's+Addons&digits=6&period=30");
	assert.equal(m.length, 45);
	assert.equal(createHash('sha256').update(m.map((r) => r.map(Number).join('')).join('\n')).digest('hex').slice(0, 16), '48aaea802c763b93');
	assert.throws(() => qr('x'.repeat(859)));
});
