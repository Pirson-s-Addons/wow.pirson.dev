// The farming routes the users share: all of them, by zone and resource, or one (?id=) with its comments under it
// (Comments.astro, in the page). They are drawn on the map (WorldMap.tsx) or recorded in the game with Gather Radar.
import { useEffect, useRef, useState } from 'react';
import data from '../../data/gather.json';
import { decode, DRAFT, encode, SPEED, type Shared } from '../../lib/farm';
import { SOON } from '../../lib/soon';
import { tomtom } from '../../lib/waypoint';
import './Routes.css';

type Lang = 'en' | 'es';
type Names = [en: string, es: string];
const zones = data.zones as unknown as Record<string, { name: Names; levels: [number, number] | null; count: Record<string, number> }>;
const nodes = data.nodes as unknown as Record<string, { kind: string; name: Names; icon: number }>;
const KINDS = ['ore', 'herb', 'treasure', 'fish'];

const T = {
	en: {
		make: 'Share yours', draw: 'Draw it on the map', drawWhy: 'Go to a zone, plan a route or tap your own stops, and publish it.',
		paste: 'Recorded in the game? Paste the code from Gather Radar', see: 'See it on the map', bad: 'That is not a Gather Radar route. Copy the whole line: it starts with GR1.',
		zone: 'Zone', anyZone: 'Every zone', node: 'Resource', anyNode: 'Every resource', sort: 'Order', top: 'Most voted', new: 'Newest', mine: 'Only mine', kinds: { ore: 'Ore', herb: 'Herbs', treasure: 'Chests and more', fish: 'Fish' } as Record<string, string>,
		found: (n: number) => (n === 1 ? '1 route' : `${n} routes`), none: 'Nobody has shared a route like this yet.', first: 'Be the first', more: 'Show more', failed: 'The routes could not be loaded.', again: 'Try again', loading: 'Loading…',
		by: 'By', level: 'Level', stops: 'stops', yards: 'yards', loop: (m: number) => `${m} min a round, on a mount`, vote: 'Vote', voted: 'Voted', votes: 'votes', comments: (n: number) => (n === 1 ? '1 comment' : `${n} comments`),
		all: 'All the routes', gone: 'This route is no longer here.', map: 'See it on the map', game: 'Copy for Gather Radar', gameWhy: 'In the game, type /gr route and paste it.' + SOON.en, tomtom: 'Copy for TomTom', copied: 'Copied', copyFailed: 'Copy failed',
		remove: 'Delete my route', sure: 'Delete it? Its votes and comments go with it.', yes: 'Yes, delete', no: 'No', flag: 'Report', why: 'What is wrong with it?', send: 'Send', sent: 'Thank you. The team will look at it.', slow: 'It could not be done. Try again in a while.',
		preview: (n: string, z: string) => `Route “${n}” over the map of ${z}`,
	},
	es: {
		make: 'Comparte la tuya', draw: 'Dibújala en el mapa', drawWhy: 'Ve a una zona, traza una ruta o toca tus propias paradas, y publícala.',
		paste: '¿La has grabado en el juego? Pega el código de Gather Radar', see: 'Verla en el mapa', bad: 'Eso no es una ruta de Gather Radar. Copia la línea entera: empieza por GR1.',
		zone: 'Zona', anyZone: 'Todas las zonas', node: 'Recurso', anyNode: 'Todos los recursos', sort: 'Orden', top: 'Más votadas', new: 'Más nuevas', mine: 'Solo las mías', kinds: { ore: 'Minerales', herb: 'Hierbas', treasure: 'Cofres y más', fish: 'Peces' } as Record<string, string>,
		found: (n: number) => (n === 1 ? '1 ruta' : `${n} rutas`), none: 'Todavía nadie ha compartido una ruta así.', first: 'Sé el primero', more: 'Ver más', failed: 'No se han podido cargar las rutas.', again: 'Probar otra vez', loading: 'Cargando…',
		by: 'De', level: 'Nivel', stops: 'paradas', yards: 'yardas', loop: (m: number) => `${m} min por vuelta, con montura`, vote: 'Votar', voted: 'Votada', votes: 'votos', comments: (n: number) => (n === 1 ? '1 comentario' : `${n} comentarios`),
		all: 'Todas las rutas', gone: 'Esta ruta ya no está.', map: 'Verla en el mapa', game: 'Copiar para Gather Radar', gameWhy: 'En el juego, escribe /gr route y pégala.' + SOON.es, tomtom: 'Copiar para TomTom', copied: 'Copiado', copyFailed: 'No se ha podido copiar',
		remove: 'Borrar mi ruta', sure: '¿Borrarla? Se van con ella sus votos y comentarios.', yes: 'Sí, borrar', no: 'No', flag: 'Denunciar', why: '¿Qué tiene de malo?', send: 'Enviar', sent: 'Gracias. El equipo la revisará.', slow: 'No se ha podido hacer. Prueba dentro de un rato.',
		preview: (n: string, z: string) => `Ruta «${n}» sobre el mapa de ${z}`,
	},
};
interface Filter {
	map: string;
	node: string;
	sort: '' | 'new';
	mine: boolean;
}
type Got = { me: boolean; total: number; routes: Shared[] };

export default function Routes({ lang = 'en' }: { lang?: Lang }) {
	const t = T[lang];
	const l = lang === 'es' ? 1 : 0;
	const p = lang === 'es' ? '/es' : '';
	const [one, setOne] = useState(''); // the id of ?id=
	const [filter, setFilter] = useState<Filter | null>(null); // null until the address is read
	const [got, setGot] = useState<Got | null>(null);
	const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading');
	const [bad, setBad] = useState(false);
	const [said, setSaid] = useState('');
	const [asking, setAsking] = useState<'' | 'remove' | 'flag'>('');
	const turn = useRef(0);
	const saying = useRef(0);

	const sameByName = (a: Names, b: Names) => a[l].localeCompare(b[l], lang);
	const params = (f: Filter) => new URLSearchParams([['map', f.map], ['node', f.node], ['sort', f.sort], ['mine', f.mine ? '1' : '']].filter(([, v]) => v));
	const load = async (query: URLSearchParams, more = false) => {
		const mine = ++turn.current; // a slower answer to an older question is dropped
		if (!more) setState('loading');
		const r = await fetch(`/api/routes?${query}`).catch(() => null);
		const j = r?.ok ? ((await r.json()) as Got) : null;
		if (mine !== turn.current) return;
		setState(j ? 'ready' : 'failed');
		if (j) setGot((old) => (more && old ? { ...j, routes: [...old.routes, ...j.routes] } : j));
	};
	useEffect(() => {
		const q = new URLSearchParams(location.search);
		const id = q.get('id') ?? '';
		setOne(id);
		if (id) void load(new URLSearchParams({ id }));
		else setFilter({ map: zones[q.get('map') ?? ''] ? q.get('map')! : '', node: nodes[q.get('node') ?? ''] ? q.get('node')! : '', sort: q.get('sort') === 'new' ? 'new' : '', mine: q.has('mine') });
	}, []);
	useEffect(() => {
		if (!filter) return;
		const q = params(filter);
		history.replaceState(history.state, '', q.size ? `?${q}` : location.pathname);
		void load(q);
	}, [filter]);

	const say = (text: string) => {
		setSaid(text);
		clearTimeout(saying.current);
		saying.current = window.setTimeout(() => setSaid(''), 4000);
	};
	const copy = (text: string) => Promise.resolve().then(() => navigator.clipboard.writeText(text)).then(() => say(t.copied), () => say(t.copyFailed));
	const signIn = () => location.assign(`${p}/login/?next=${encodeURIComponent(location.pathname + location.search)}`);
	const change = (id: string, to: Partial<Shared>) => setGot((g) => g && { ...g, routes: g.routes.map((r) => (r.id === id ? { ...r, ...to } : r)) });
	const put = (body: object) => fetch('/api/routes', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }).catch(() => null);
	const vote = async (r: Shared) => {
		if (!got!.me) return signIn();
		change(r.id, { voted: !r.voted, votes: r.votes + (r.voted ? -1 : 1) });
		const a = await put({ id: r.id, vote: !r.voted });
		if (a?.ok) return change(r.id, { votes: (await a.json()).votes });
		change(r.id, { voted: r.voted, votes: r.votes });
		say(t.slow);
	};

	const minutes = (r: Shared) => Math.max(1, Math.round(r.yards / SPEED.mount / 60));
	const zoneOf = (r: Shared) => zones[r.map]?.name[l] ?? `#${r.map}`;
	const Picture = ({ r }: { r: Shared }) => {
		const at = r.stops.reduce((s, v, i) => s + (i % 2 ? ',' : ' ') + v, '');
		return (
			<span className="rt-pic">
				<img src={`/world/${r.map}.webp`} alt="" width="1002" height="668" loading="lazy" />
				<svg viewBox="0 0 10000 10000" preserveAspectRatio="none" role="img" aria-label={t.preview(r.name, zoneOf(r))}>
					<polygon points={at} /><polygon points={at} />
				</svg>
				<i style={{ left: `${r.stops[0] / 100}%`, top: `${r.stops[1] / 100}%` }} />
			</span>
		);
	};
	const Vote = ({ r }: { r: Shared }) => (
		<button type="button" className="rt-vote" aria-pressed={r.voted} disabled={r.mine} onClick={() => vote(r)}>
			<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 4 8 9h-5v7H9v-7H4Z" /></svg>
			<b>{r.votes}</b> <span>{r.mine ? t.votes : r.voted ? t.voted : t.vote}</span>
		</button>
	);
	const Things = ({ r, most }: { r: Shared; most: number }) => (
		<span className="rt-things">
			{r.nodes.slice(0, most).map((n) => nodes[n] && <span key={n}><img src={`/icons/${nodes[n].icon}.webp`} alt={most > 8 ? '' : nodes[n].name[l]} width="26" height="26" loading="lazy" title={nodes[n].name[l]} />{most > 8 && nodes[n].name[l]}</span>)}
			{r.nodes.length > most && <b>+{r.nodes.length - most}</b>}
		</span>
	);
	const status = <p className="rt-said" role="status">{said}</p>;

	if (one) {
		const r = got?.routes[0];
		if (!r)
			return (
				<div className="rt">
					<p role="status">{state === 'loading' ? t.loading : state === 'failed' ? t.failed : t.gone}</p>
					<p><a href={`${p}/tools/routes/`}>{t.all}</a></p>
				</div>
			);
		const z = zones[r.map];
		const lines = Array.from({ length: r.stops.length / 2 }, (_, i) => tomtom({ mapID: r.map, x: r.stops[i * 2] / 100, y: r.stops[i * 2 + 1] / 100, label: `${r.name} ${i + 1}` }));
		return (
			<article className="rt rt-one">
				<Picture r={r} />
				<div>
					<h2>{r.name}</h2>
					<p className="rt-by">{t.by} {r.by}, <time dateTime={r.at}>{new Date(r.at).toLocaleDateString(lang, { dateStyle: 'medium' })}</time></p>
					<p><b>{zoneOf(r)}</b>{z?.levels && `, ${t.level.toLowerCase()} ${z.levels.join('–')}`}. {r.stops.length / 2} {t.stops}, {r.yards.toLocaleString(lang)} {t.yards}. {t.loop(minutes(r))}.</p>
					{r.note && <p className="rt-note">{r.note}</p>}
					<Things r={r} most={40} />
					<div className="rt-btns">
						<button type="button" className="btn btn-gold" onClick={() => copy(encode(r))}>{t.game}</button>
						<a className="btn btn-glass" href={`${p}/tools/map/?route=${r.id}`}>{t.map}</a>
						<button type="button" className="btn btn-glass" onClick={() => copy(lines.join('\n'))}>{t.tomtom}</button>
						<Vote r={r} />
					</div>
					<p className="rt-hint">{t.gameWhy}</p>
					{status}
					<p className="rt-more">
						<a href={`${p}/tools/routes/`}>{t.all}</a>
						{r.mine ? <button type="button" onClick={() => setAsking('remove')}>{t.remove}</button> : <button type="button" onClick={() => (got!.me ? setAsking('flag') : signIn())}>{t.flag}</button>}
					</p>
					{asking === 'remove' && (
						<p className="rt-ask">
							{t.sure}
							<button type="button" autoFocus onClick={async () => ((await fetch(`/api/routes?id=${r.id}`, { method: 'DELETE' }).catch(() => null))?.ok ? location.assign(`${p}/tools/routes/`) : say(t.slow))}>{t.yes}</button>
							<button type="button" onClick={() => setAsking('')}>{t.no}</button>
						</p>
					)}
					{asking === 'flag' && (
						<form className="rt-ask" onSubmit={async (e) => {
							e.preventDefault();
							const ok = (await put({ id: r.id, flag: new FormData(e.currentTarget).get('why') }))?.ok;
							if (ok) setAsking('');
							say(ok ? t.sent : t.slow);
						}}>
							<label htmlFor="rt-why">{t.why}</label>
							<input id="rt-why" name="why" required maxLength={300} autoFocus />
							<button type="submit">{t.send}</button>
							<button type="button" onClick={() => setAsking('')}>{t.no}</button>
						</form>
					)}
				</div>
			</article>
		);
	}

	if (!filter) return <div className="rt rt-wait" />; // one route or all of them: the address says, and only the browser has it
	const f = filter;
	const set = (to: Partial<Filter>) => setFilter({ ...f, ...to });
	return (
		<div className="rt">
			<section className="rt-make" aria-labelledby="rt-make">
				<h2 id="rt-make">{t.make}</h2>
				<div>
					<a className="btn btn-gold" href={`${p}/tools/map/${f.map && `?zone=${f.map}`}`}>{t.draw}</a>
					<p>{t.drawWhy}</p>
				</div>
				<form noValidate onSubmit={(e) => {
					e.preventDefault();
					const input = e.currentTarget.elements.namedItem('code') as HTMLInputElement;
					const farm = decode(input.value);
					setBad(!farm);
					if (!farm) return input.focus();
					localStorage.setItem(DRAFT, JSON.stringify(farm));
					location.assign(`${p}/tools/map/?draft=1`);
				}}>
					<label htmlFor="rt-code">{t.paste}</label>
					<input id="rt-code" name="code" autoComplete="off" autoCapitalize="none" spellCheck={false} aria-invalid={bad || undefined} aria-describedby="rt-bad" onChange={() => setBad(false)} />
					<button type="submit" className="btn btn-glass">{t.see}</button>
					<p id="rt-bad" role="alert">{bad && t.bad}</p>
				</form>
			</section>

			<search className="rt-filter">
				<label>{t.zone}
					<select value={f.map} onChange={(e) => set({ map: e.target.value })}>
						<option value="">{t.anyZone}</option>
						{Object.entries(zones).filter(([, z]) => Object.keys(z.count).length).sort(([, a], [, b]) => sameByName(a.name, b.name)).map(([id, z]) => <option key={id} value={id}>{z.name[l]}{z.levels && ` (${z.levels.join('–')})`}</option>)}
					</select>
				</label>
				<label>{t.node}
					<select value={f.node} onChange={(e) => set({ node: e.target.value })}>
						<option value="">{t.anyNode}</option>
						{KINDS.map((k) => (
							<optgroup key={k} label={t.kinds[k]}>
								{Object.entries(nodes).filter(([, n]) => n.kind === k).sort(([, a], [, b]) => sameByName(a.name, b.name)).map(([id, n]) => <option key={id} value={id}>{n.name[l]}</option>)}
							</optgroup>
						))}
					</select>
				</label>
				<label>{t.sort}
					<select value={f.sort} onChange={(e) => set({ sort: e.target.value as Filter['sort'] })}>
						<option value="">{t.top}</option>
						<option value="new">{t.new}</option>
					</select>
				</label>
				{(got?.me || f.mine) && <label className="rt-check"><input type="checkbox" checked={f.mine} onChange={(e) => set({ mine: e.target.checked })} />{t.mine}</label>}
				<p role="status">{state === 'ready' && got ? t.found(got.total) : state === 'loading' ? t.loading : ''}</p>
			</search>

			{state === 'failed' && <p className="rt-empty">{t.failed} <button type="button" onClick={() => load(params(f))}>{t.again}</button></p>}
			{state === 'ready' && !got!.routes.length && <p className="rt-empty">{t.none} <a href={`${p}/tools/map/${f.map && `?zone=${f.map}`}`}>{t.first}</a></p>}
			<ul className="rt-list" aria-busy={state === 'loading'}>
				{got?.routes.map((r) => (
					<li key={r.id}>
						<Picture r={r} />
						<div>
							<h3><a href={`?id=${r.id}`}>{r.name}</a></h3>
							<p>{zoneOf(r)}{zones[r.map]?.levels && `, ${t.level.toLowerCase()} ${zones[r.map].levels!.join('–')}`}</p>
							<p>{t.loop(minutes(r))}</p>
							<Things r={r} most={7} />
							<p className="rt-foot"><span>{t.by} {r.by}</span><span>{t.comments(r.comments)}</span><Vote r={r} /></p>
						</div>
					</li>
				))}
			</ul>
			{got && got.routes.length < got.total && (
				<button type="button" className="btn btn-glass rt-next" onClick={() => {
					const q = params(f);
					q.set('page', String(Math.ceil(got.routes.length / 40)));
					void load(q, true);
				}}>{t.more}</button>
			)}
			{status}
		</div>
	);
}
