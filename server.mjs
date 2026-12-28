// What runs in production: Astro's own server with the security headers on every answer, static pages included
// (the middleware only sees the pages rendered per request).
import { createServer } from 'node:http';

process.env.ASTRO_NODE_AUTOSTART = 'disabled';
const { handler } = await import('./dist/server/entry.mjs');

const HEADERS = {
	'strict-transport-security': 'max-age=31536000',
	'x-content-type-options': 'nosniff',
	'referrer-policy': 'strict-origin-when-cross-origin',
	'permissions-policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
	// only our own pages may frame ours: the click map does (/admin/clicks/)
	'x-frame-options': 'SAMEORIGIN',
	// shortcut: 'unsafe-inline' stays because Astro and Starlight write inline scripts in 69,000 static pages; hashes or nonces if one
	// day visitors can publish HTML. What it does stop: scripts from other sites, plug-ins, a forged <base>, forms sent elsewhere, frames.
	'content-security-policy': [
		"script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' blob: https://challenges.cloudflare.com https://static.cloudflareinsights.com https://cdn.jsdelivr.net/npm/@google/model-viewer@4.0.0/",
		"object-src 'none'",
		"base-uri 'self'",
		"form-action 'self'",
		"frame-ancestors 'self'",
	].join('; '),
};

createServer((req, res) => {
	for (const [name, value] of Object.entries(HEADERS)) res.setHeader(name, value);
	// Cloudflare lets browsers keep an answer for four hours unless told otherwise: a picture published later stayed missing
	const { writeHead } = res;
	res.writeHead = (status, ...rest) => {
		if (status === 404) res.setHeader('cache-control', 'no-store');
		return writeHead.call(res, status, ...rest);
	};
	handler(req, res);
}).listen(Number(process.env.PORT ?? 4321), process.env.HOST ?? '0.0.0.0', () => console.log('listening'));
