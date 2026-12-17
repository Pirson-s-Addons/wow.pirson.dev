// Run: node --experimental-strip-types src/lib/mail.test.ts
import assert from 'node:assert';
import { langOf, render } from './mail.ts';

assert.equal(langOf('https://wow.pirson.dev/api/auth/verify-email?token=x&callbackURL=%2Fes%2Faccount%2F%3Fverified%3D1'), 'es');
assert.equal(langOf('https://wow.pirson.dev/api/auth/verify-email?token=x&callbackURL=%2Faccount%2F'), 'en');
assert.equal(langOf('https://wow.pirson.dev/api/auth/reset-password/abc?callbackURL=https%3A%2F%2Fwow.pirson.dev%2Fes%2Freset-password%2F'), 'es');
const m = render('verify', 'es', '<b>Eve</b>', 'https://x/?a=1&b=2');
assert.ok(m.html.includes('&#60;b&#62;Eve') && !m.html.includes('<b>Eve'), 'name is escaped');
assert.ok(m.html.includes('a=1&#38;b=2'), 'link is escaped');
assert.equal(m.subject, 'Confirma tu correo');
console.log('mail ok');
assert.equal(langOf(null, 'https://wow.pirson.dev/es/account/'), 'es', 'referer page decides');
assert.equal(langOf(undefined, 'https://wow.pirson.dev/account/'), 'en');
assert.equal(render('password', 'es', 'Eve', 'https://wow.pirson.dev/es/forgot-password/').subject, 'Tu contraseña se ha cambiado');
assert.equal(render('welcome', 'en', 'Eve', 'https://wow.pirson.dev/account/').subject, 'Welcome to Pirson’s Addons');
console.log('mail ok (notices)');
const r = render('status', 'es', 'Eve', 'https://discord.com/channels/1/2', { title: '[Atlas] <mapa>', status: 'Released', quote: 'Arreglado en 1.2 <ok>' });
assert.equal(r.subject, 'Released: [Atlas] <mapa>');
assert.ok(r.html.includes('&#60;mapa&#62;') && r.html.includes('Arreglado en 1.2 &#60;ok&#62;'), 'vars and quote are escaped');
assert.ok(r.text.includes('> Arreglado en 1.2 <ok>'));
assert.ok(!render('report', 'en', 'Eve', 'https://x').html.includes('{title}'), 'missing vars leave no placeholder');
console.log('mail ok (reports)');
