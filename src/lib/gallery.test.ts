// node --experimental-strip-types src/lib/gallery.test.ts
import assert from 'node:assert/strict';
import { withGalleries } from './gallery.ts';

const p = (n: string, alt = n) => `<p><img src="/i/${n}.webp" alt="${alt}"></p>\n`;
const out = withGalleries(`<h2>Capturas</h2>\n${p('a')}${p('b', 'Dos &quot;x&quot;')}${p('c')}<h2>Uso</h2>${p('sola')}<p>texto</p><p><a href="/v"><img src="/i/v.webp" alt="v"></a></p>`, true);
assert.equal(out.match(/class="ah-gallery/g)!.length, 1);
assert.equal(out.match(/class="ah-slide"/g)!.length, 3);
assert.ok(out.includes('1 / 3') && out.includes('aria-label="2 de 3"') && out.includes('aria-label="2. Dos &quot;x&quot;"'));
assert.ok(out.includes(p('sola').trim()) && out.includes('<a href="/v"><img'), 'a picture on its own, or a link, is left alone');
assert.ok(out.startsWith('<h2>Capturas</h2>\n<section') && out.includes('</section><h2>Uso</h2>'));
assert.equal(withGalleries(p('a'), false), p('a'));
assert.ok(withGalleries(p("a'b") + p('c'), false).includes("url('/i/a%27b.webp')"), 'a quote cannot leave the style');
const alone = withGalleries(`<h2 id="screenshots">Screenshots</h2>${p('a')}<h2 id="use">Use</h2>${p('b')}`, false);
assert.ok(alone.match(/class="ah-gallery/g)!.length === 1 && alone.includes('data-one') && alone.endsWith(p('b')), 'one screenshot is framed too, a picture in the text is not');
console.log('gallery ok');
