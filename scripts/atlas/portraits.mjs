// The face of every model we have (public/atlas/portraits/<display id>.webp, 128 px, no background), drawn by Chrome from our
// own .glb with the portrait camera the game keeps in each one (cameras.json, from models.py).
// Usage: npm run atlas:portraits            (only what is missing), then open the address it prints in Chrome
//        npm run atlas:portraits -- 7125    (these display ids, redrawn)
import { createServer } from 'node:http';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';

const at = (p) => new URL(`../../${p}`, import.meta.url);
const json = (n) => JSON.parse(readFileSync(at(`src/data/atlas/${n}.json`), 'utf8'));
const cameras = json('cameras');
const frames = json('frames');
mkdirSync(at('public/atlas/portraits/'), { recursive: true });
const asked = process.argv.slice(2);
const have = readdirSync(at('public/atlas/models/')).map((f) => f.match(/^npc-(\d+)\.glb$/)?.[1]).filter(Boolean);
const todo = asked.length ? have.filter((d) => asked.includes(d)) : have.filter((d) => !existsSync(at(`public/atlas/portraits/${d}.webp`)));
if (!todo.length) (console.log('every model has its portrait'), process.exit());

// the viewer cuts what is too near the camera: the same picture from four times as far, through a lens as many times narrower
const FAR = 4;
const LENS = (2 * Math.atan(Math.tan((21 * Math.PI) / 180) / FAR) * 180) / Math.PI;
// where the camera stands and what it looks at; a model without one is seen from the front, whole
const views = todo.map((d) => {
	const [cx, cy, cz, w, h, depth] = frames[d];
	const [x, y, z, a, b, c] = cameras[d] ?? [cx, cy, cz + depth + Math.max(w, h) * 2.8, cx, cy, cz];
	const [dx, dy, dz] = [x - a, y - b, z - c];
	const r = Math.hypot(dx, dy, dz) * FAR;
	return { d, r, t: [a, b, c], target: `${a}m ${b}m ${c}m`, orbit: `${Math.atan2(dx, dz)}rad ${Math.acos((dy * FAR) / r)}rad ${r}m` };
});
const page = `<!doctype html><meta charset="utf-8"><title>Portraits</title><style>body{background:#222;color:#eee;font:14px system-ui}model-viewer{width:128px;height:128px;--poster-color:transparent}#done img{width:96px;background:#3a2c1a;margin:2px}</style>
<script type="module" src="https://cdn.jsdelivr.net/npm/@google/model-viewer@4.0.0/dist/model-viewer.min.js"></script><h1>0</h1><div id="stage"></div><div id="done"></div><script type="module">
const views = ${JSON.stringify(views)};
await customElements.whenDefined('model-viewer');
let n = 0;
const draw = async (v) => {
	const m = document.createElement('model-viewer');
	// the farthest the camera may go also sets its near plane: a large one cuts the small models away
	const set = { src: '/' + v.d + '.glb', 'camera-target': v.target, 'camera-orbit': v.orbit, 'field-of-view': '${LENS}deg', 'min-field-of-view': '2deg', 'min-camera-orbit': '-Infinity 0rad 0.01m', 'max-camera-orbit': 'Infinity 3.14rad ' + v.r * 1.05 + 'm', 'interpolation-decay': '50', loading: 'eager', reveal: 'auto', autoplay: '', exposure: '1.15' };
	for (const k in set) m.setAttribute(k, set[k]);
	const loaded = new Promise((ok, no) => (m.addEventListener('load', ok), m.addEventListener('error', () => no(new Error('load')))));
	document.querySelector('#stage').append(m);
	await Promise.race([loaded, new Promise((_, no) => setTimeout(no, 15000, new Error('timeout')))]);
	m.pause(); m.currentTime = 0;
	// the limits above count from the next update on: ask for the camera again until it is there
	const there = () => { const o = m.getCameraOrbit(), t = m.getCameraTarget(); return Math.abs(o.radius - v.r) < 0.01 * v.r && Math.abs(t.x - v.t[0]) + Math.abs(t.y - v.t[1]) + Math.abs(t.z - v.t[2]) < 0.02 * v.r; };
	for (let i = 0; i < 60 && (i < 3 || !there()); i++) { m.cameraTarget = v.target; m.cameraOrbit = v.orbit; await m.updateComplete; m.jumpCameraToGoal(); await new Promise((r) => requestAnimationFrame(r)); }
	if (!there()) throw new Error('camera ' + m.getCameraOrbit() + ' not ' + v.orbit);
	await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
	const full = await createImageBitmap(await m.toBlob({ mimeType: 'image/png' }));
	const c = Object.assign(document.createElement('canvas'), { width: 128, height: 128 });
	c.getContext('2d').drawImage(full, 0, 0, 128, 128);
	const blob = await new Promise((r) => c.toBlob(r, 'image/webp', 0.86));
	await fetch('/save/' + v.d, { method: 'POST', body: blob });
	document.querySelector('#done').append(Object.assign(new Image(), { src: URL.createObjectURL(blob), title: v.d }));
	m.remove();
};
for (const v of views) { try { await draw(v); } catch (e) { console.error(v.d, e.message); document.querySelector('#stage').replaceChildren(); } document.querySelector('h1').textContent = ++n + ' / ' + views.length; }
await fetch('/end', { method: 'POST' });
document.title = 'Done';
</script>`;
let saved = 0;
createServer(async (req, res) => {
	if (req.headers.host !== '127.0.0.1:4398' || (req.headers.origin && req.headers.origin !== 'http://127.0.0.1:4398')) return res.writeHead(403).end();
	const [, id, kind] = req.url.match(/^\/(?:save\/)?(\d+)(\.glb)?$/) ?? [];
	if (kind && todo.includes(id)) return res.writeHead(200, { 'Content-Type': 'model/gltf-binary' }).end(readFileSync(at(`public/atlas/models/npc-${id}.glb`)));
	if (req.method === 'POST' && todo.includes(id)) {
		const parts = [];
		for await (const p of req) parts.push(p);
		writeFileSync(at(`public/atlas/portraits/${id}.webp`), Buffer.concat(parts));
		return saved++, res.end('ok');
	}
	if (req.url === '/end') return res.end(), console.log(`${saved} of ${todo.length} portraits written`), process.exit();
	res.writeHead(req.url === '/' ? 200 : 404, { 'Content-Type': 'text/html' }).end(req.url === '/' ? page : '');
}).listen(4398, '127.0.0.1', () => console.log(`open http://127.0.0.1:4398 in Chrome: ${todo.length} portraits`));
