// The visitor's own characters: what the addons know of each (Core/Share.lua, brought with tools/import) together with what
// Battle.net says (/api/characters). Only they see them: they are kept like the rest of their data (src/lib/mine.ts).
import { useEffect, useState } from 'react';
import { CLASS_COLOR, className } from '../../lib/atlas/i18n';
import { get, kept, put, signedIn, type Mine, type Pc } from '../../lib/mine';
import { join, pcKey, pcName } from '../../lib/mine-read';
import { SOON } from '../../lib/soon';
import './Characters.css';

type Lang = 'en' | 'es';
type Names = [en: string, es: string];
const RACES: Record<string, Names> = {
	Human: ['Human', 'Humano'], Dwarf: ['Dwarf', 'Enano'], NightElf: ['Night elf', 'Elfo de la noche'], Gnome: ['Gnome', 'Gnomo'], Orc: ['Orc', 'Orco'], Scourge: ['Undead', 'No-muerto'], Tauren: ['Tauren', 'Tauren'], Troll: ['Troll', 'Trol'],
	Skyborne: ['Skyborne', 'Cielonato'], BloodElf: ['Blood elf', 'Elfo de sangre'], Draenei: ['Draenei', 'Draenei'], Worgen: ['Worgen', 'Huargen'], Goblin: ['Goblin', 'Goblin'], Pandaren: ['Pandaren', 'Pandaren'],
};
const CLASSES: Record<string, [...Names, color: string]> = { DEATHKNIGHT: ['Death knight', 'Caballero de la Muerte', '#c41e3a'], MONK: ['Monk', 'Monje', '#00ff98'] }; // Mists; the rest are the atlas's
const SKILLS: Record<string, Names> = {
	171: ['Alchemy', 'Alquimia'], 164: ['Blacksmithing', 'Herrería'], 333: ['Enchanting', 'Encantamiento'], 202: ['Engineering', 'Ingeniería'], 182: ['Herbalism', 'Botánica'], 773: ['Inscription', 'Inscripción'], 755: ['Jewelcrafting', 'Joyería'],
	165: ['Leatherworking', 'Peletería'], 186: ['Mining', 'Minería'], 393: ['Skinning', 'Desuello'], 197: ['Tailoring', 'Sastrería'], 794: ['Archaeology', 'Arqueología'], 185: ['Cooking', 'Cocina'], 129: ['First Aid', 'Primeros auxilios'], 356: ['Fishing', 'Pesca'],
};
const GAMES: Record<Pc['game'], Names> = { forever: ['WoW Forever', 'WoW Forever'], era: ['Classic Era', 'Classic Era'], tbc: ['Burning Crusade Classic', 'Burning Crusade Classic'], mists: ['Mists of Pandaria Classic', 'Mists of Pandaria Classic'], other: ['Another version', 'Otra versión'] };
const TOP: Record<Pc['game'], number> = { forever: 60, era: 60, tbc: 70, mists: 90, other: Infinity }; // no experience bar from here on
type Sort = 'seen' | 'played' | 'level' | 'name';

const T = {
	en: {
		none: 'No characters here yet', noneWhy: 'Bring them in one of these two ways, or both: each knows things the other does not.',
		addon: 'From our addons', addonWhy: 'Hours played, gold, professions, quests and time on each level. In the game, type /pirson and copy your code.' + SOON.en, bring: 'Paste my code',
		bnet: 'From Battle.net', bnetWhy: 'Level, class and item level of your WoW Forever characters from level 10, with nothing to install.', fetch: 'Bring them from Battle.net', fetching: 'Asking Battle.net…',
		signIn: 'Sign in with Battle.net', link: 'Connect Battle.net in your profile', failed: 'Battle.net is not answering. Try again in a while.', nobody: 'Battle.net gave no characters: they appear from level 10, after logging out of the game.', got: (n: number) => (n === 1 ? '1 character from Battle.net.' : `${n} characters from Battle.net.`),
		more: 'Bring more', totals: 'All together', chars: 'Characters', hours: 'Hours played', top: 'Highest level', gold: 'Gold', sort: 'Order', game: 'Game', any: 'All of them', sorts: { seen: 'Last played', played: 'Most played', level: 'Level', name: 'Name' } as Record<Sort, string>,
		level: 'Level', played: 'Played', playedLevel: 'On this level', xp: 'Experience', rested: 'rested', money: 'Gold', ilvl: 'Item level', quests: 'Quests done', skills: 'Professions', seen: (d: string) => `Last seen on ${d}`, at: (z: string) => ` in ${z}`,
		levels: 'Time on each level', levelsWhy: 'Since you have one of our addons.', soFar: 'so far', noHours: 'Battle.net does not give the hours: bring them with an addon.',
		del: 'Delete', sure: 'Delete it from the site?', yes: 'Yes, delete', no: 'No', full: 'Your browser has no room to save them.', pending: 'Saved in this browser, but it could not be sent to your account. It will be tried again.',
		only: 'Only you see this page.', account: 'Your characters are kept in your account.', local: 'Your characters are kept in this browser only.', keep: 'Sign in to have them on all your devices',
	},
	es: {
		none: 'Aún no hay personajes', noneWhy: 'Tráelos de una de estas dos formas, o de las dos: cada una sabe cosas que la otra no.',
		addon: 'Desde nuestros addons', addonWhy: 'Horas jugadas, oro, profesiones, misiones y tiempo en cada nivel. En el juego, escribe /pirson y copia tu código.' + SOON.es, bring: 'Pegar mi código',
		bnet: 'Desde Battle.net', bnetWhy: 'Nivel, clase y nivel de objeto de tus personajes de WoW Forever desde el nivel 10, sin instalar nada.', fetch: 'Traerlos de Battle.net', fetching: 'Preguntando a Battle.net…',
		signIn: 'Entrar con Battle.net', link: 'Conecta Battle.net en tu perfil', failed: 'Battle.net no contesta. Prueba dentro de un rato.', nobody: 'Battle.net no ha dado personajes: aparecen desde el nivel 10, tras salir del juego.', got: (n: number) => (n === 1 ? '1 personaje de Battle.net.' : `${n} personajes de Battle.net.`),
		more: 'Traer más', totals: 'Todos juntos', chars: 'Personajes', hours: 'Horas jugadas', top: 'Nivel más alto', gold: 'Oro', sort: 'Orden', game: 'Juego', any: 'Todos', sorts: { seen: 'Última vez', played: 'Más jugado', level: 'Nivel', name: 'Nombre' } as Record<Sort, string>,
		level: 'Nivel', played: 'Jugado', playedLevel: 'En este nivel', xp: 'Experiencia', rested: 'descansado', money: 'Oro', ilvl: 'Nivel de objeto', quests: 'Misiones hechas', skills: 'Profesiones', seen: (d: string) => `Visto el ${d}`, at: (z: string) => ` en ${z}`,
		levels: 'Tiempo en cada nivel', levelsWhy: 'Desde que tienes uno de nuestros addons.', soFar: 'de momento', noHours: 'Battle.net no da las horas: tráelas con un addon.',
		del: 'Borrar', sure: '¿Borrarlo de la web?', yes: 'Sí, borrar', no: 'No', full: 'Tu navegador no tiene sitio para guardarlos.', pending: 'Guardado en este navegador, pero no se ha podido enviar a tu cuenta. Se volverá a intentar.',
		only: 'Esta página solo la ves tú.', account: 'Tus personajes están guardados en tu cuenta.', local: 'Tus personajes están guardados solo en este navegador.', keep: 'Inicia sesión para tenerlos en todos tus dispositivos',
	},
};

/** How long each level took, of the ones whose beginning and end are known; the last one goes on. */
export function perLevel(c: Pc): [level: number, secs: number, going: boolean][] {
	const at = Object.entries(c.levels ?? {}).map(([lv, s]): [number, number] => [+lv, s]).sort((a, b) => a[0] - b[0]);
	const out = at.flatMap(([lv, s], i): [number, number, boolean][] => (at[i + 1]?.[0] === lv + 1 && at[i + 1][1] >= s ? [[lv, at[i + 1][1] - s, false]] : []));
	if (c.playedLevel !== undefined) out.push([c.level, c.playedLevel, true]);
	return out;
}

export default function Characters({ lang = 'en' }: { lang?: Lang }) {
	const t = T[lang];
	const l = lang === 'es' ? 1 : 0;
	const p = lang === 'es' ? '/es' : '';
	const [mine, setMine] = useState<Mine['ch'] | null>(null); // null until the browser's copy is read
	const [me, setMe] = useState({ signedIn: false, kept: false });
	const [sort, setSort] = useState<Sort>('seen');
	const [game, setGame] = useState<Pc['game'] | ''>('');
	const [asking, setAsking] = useState('');
	const [busy, setBusy] = useState(false);
	const [note, setNote] = useState<{ text: string; bad?: boolean; href?: string } | null>(null);

	useEffect(() => {
		const show = () => (setMine(get('ch') ?? {}), setMe({ signedIn: signedIn(), kept: kept() }));
		show();
		addEventListener('pa-mine', show); // the account's come after the page
		return () => removeEventListener('pa-mine', show);
	}, []);

	const save = async (ch: Mine['ch'], done?: string) => {
		try {
			await put('ch', ch);
			setNote(signedIn() && !kept() ? { text: t.pending, bad: true } : done ? { text: done } : null);
		} catch {
			setNote({ text: t.full, bad: true });
		}
	};
	const ask = async () => {
		setBusy(true);
		setNote(null);
		const r = await fetch('/api/characters').catch(() => null);
		const got = (await r?.json().catch(() => null)) as { characters?: Pc[] } | null;
		if (r?.status === 401) setNote({ text: t.signIn, href: `${p}/login/?next=${p}/tools/characters/` });
		else if (r?.status === 404) setNote({ text: t.link, href: `${p}/profile/` });
		else if (!r?.ok || !got?.characters) setNote({ text: t.failed, bad: true });
		else if (!got.characters.length) setNote({ text: t.nobody });
		else await save(join('ch', get('ch'), Object.fromEntries(got.characters.map((c) => [pcKey(c), c]))), t.got(got.characters.length));
		setBusy(false);
	};

	const num = (n: number, digits = 0) => n.toLocaleString(lang, { maximumFractionDigits: digits });
	const span = (s: number) => (s < 3600 ? `${Math.floor(s / 60)} min` : `${num(s / 3600, s < 36_000 ? 1 : 0)} h`);
	const gold = (copper: number) => num(copper / 10_000, copper < 100_000 ? 2 : 0);
	const day = new Intl.DateTimeFormat(lang, { dateStyle: 'medium' });

	const ways = (
		<div className="pj-ways">
			<section>
				<h3>{t.addon}</h3>
				<p>{t.addonWhy}</p>
				<a className="btn btn-gold" href={`${p}/tools/import/`}>{t.bring}</a>
			</section>
			<section>
				<h3>{t.bnet}</h3>
				<p>{t.bnetWhy}</p>
				<button type="button" className="btn btn-glass" disabled={busy} onClick={ask}>{busy ? t.fetching : t.fetch}</button>
			</section>
		</div>
	);
	const status = <p className="pj-note" role="status" data-bad={note?.bad || undefined}>{note && (note.href ? <a href={note.href}>{note.text}</a> : note.text)}</p>;

	if (!mine) return <div className="pj pj-wait" />;
	const all = Object.entries(mine);
	if (!all.length)
		return (
			<div className="pj">
				<h2>{t.none}</h2>
				<p>{t.noneWhy}</p>
				{status}
				{ways}
			</div>
		);

	const games = [...new Set(all.map(([, c]) => c.game))];
	const only = games.includes(game as Pc['game']) ? game : ''; // the last one of that game may be gone
	const by: Record<Sort, (a: Pc, b: Pc) => number> = {
		seen: (a, b) => b.seen - a.seen, played: (a, b) => (b.played ?? 0) - (a.played ?? 0), level: (a, b) => b.level - a.level || (b.xp ?? 0) - (a.xp ?? 0), name: (a, b) => pcName(a).localeCompare(pcName(b), lang),
	};
	const list = all.filter(([, c]) => !only || c.game === only).sort((a, b) => by[sort](a[1], b[1]));
	const sum = (f: (c: Pc) => number | undefined) => list.reduce((n, [, c]) => n + (f(c) ?? 0), 0);

	return (
		<div className="pj">
			{status}
			<section aria-labelledby="pj-all">
				<h2 id="pj-all">{t.totals}</h2>
				<dl className="pj-sum">
					<div><dt>{t.chars}</dt><dd>{num(list.length)}</dd></div>
					<div><dt>{t.hours}</dt><dd>{num(sum((c) => c.played) / 3600)}</dd></div>
					<div><dt>{t.top}</dt><dd>{Math.max(...list.map(([, c]) => c.level))}</dd></div>
					<div><dt>{t.gold}</dt><dd>{gold(sum((c) => c.money))}</dd></div>
				</dl>
			</section>

			{all.length > 1 && (
				<search className="pj-filter">
					<label>{t.sort}<select value={sort} onChange={(e) => setSort(e.target.value as Sort)}>{(Object.keys(t.sorts) as Sort[]).map((k) => <option key={k} value={k}>{t.sorts[k]}</option>)}</select></label>
					{games.length > 1 && <label>{t.game}<select value={only} onChange={(e) => setGame(e.target.value as Pc['game'])}><option value="">{t.any}</option>{games.map((g) => <option key={g} value={g}>{GAMES[g][l]}</option>)}</select></label>}
				</search>
			)}

			<ul className="pj-list">
				{list.map(([key, c]) => {
					const cls = c.class ? (CLASSES[c.class]?.[l] ?? className(lang, c.class)) : '';
					const levels = perLevel(c);
					const longest = Math.max(...levels.map(([, s]) => s), 1);
					return (
						<li key={key} style={{ '--cls': CLASS_COLOR[c.class ?? ''] ?? CLASSES[c.class ?? '']?.[2] ?? 'var(--gold)' } as React.CSSProperties}>
							<header>
								<img src={`https://wow.zamimg.com/images/wow/icons/large/${c.class ? `classicon_${c.class.toLowerCase()}` : 'inv_misc_questionmark'}.jpg`} alt="" width="56" height="56" loading="lazy" />
								<div>
									<h3>{pcName(c)}</h3>
									<p>{[RACES[c.race ?? '']?.[l], cls].filter(Boolean).join(', ')}</p>
									{(games.length > 1 || c.game !== 'forever') && <p>{[c.game !== 'forever' && c.realm, GAMES[c.game][l]].filter(Boolean).join(', ')}</p>}
								</div>
								<p className="pj-level"><span>{t.level}</span> <strong>{c.level}</strong></p>
							</header>
							{c.xp !== undefined && c.xpMax && c.level < TOP[c.game] ? (
								<div className="pj-xp">
									<progress id={`xp-${key}`} max={c.xpMax} value={c.xp} aria-label={t.xp} />
									<span>{num(c.xp)} / {num(c.xpMax)}{c.rested ? ` (+${num(c.rested)} ${t.rested})` : ''}</span>
								</div>
							) : null}
							<dl>
								{c.played !== undefined && <div><dt>{t.played}</dt><dd>{span(c.played)}</dd></div>}
								{c.playedLevel !== undefined && <div><dt>{t.playedLevel}</dt><dd>{span(c.playedLevel)}</dd></div>}
								{c.money !== undefined && <div><dt>{t.money}</dt><dd>{gold(c.money)}</dd></div>}
								{c.ilvl ? <div><dt>{t.ilvl}</dt><dd>{num(c.ilvl, 1)}</dd></div> : null}
								{c.quests ? <div><dt>{t.quests}</dt><dd>{num(c.quests)}</dd></div> : null}
							</dl>
							{c.played === undefined && <p className="pj-dim">{t.noHours}</p>}
							{c.skills && (
								<section>
									<h4>{t.skills}</h4>
									<dl>{Object.entries(c.skills).filter(([id]) => SKILLS[id]).sort((a, b) => b[1][0] - a[1][0]).map(([id, [now, max]]) => <div key={id}><dt>{SKILLS[id][l]}</dt><dd>{now} / {max}</dd></div>)}</dl>
								</section>
							)}
							{levels.length > 1 && (
								<details>
									<summary>{t.levels}</summary>
									<p className="pj-dim">{t.levelsWhy}</p>
									<ol>
										{levels.map(([lv, s, going]) => (
											<li key={lv} style={{ '--w': s / longest } as React.CSSProperties}>
												<span>{lv}</span><i aria-hidden="true" /><span>{span(s)}{going ? ` ${t.soFar}` : ''}</span>
											</li>
										))}
									</ol>
								</details>
							)}
							<footer>
								<p className="pj-dim">{c.seen > 0 && t.seen(day.format(c.seen * 1000))}{c.seen > 0 && c.zone ? t.at(c.zone) : ''}</p>
								{asking === key ? (
									<span role="group" aria-label={t.sure}>
										{t.sure}
										<button type="button" autoFocus onClick={() => (setAsking(''), void save(Object.fromEntries(Object.entries(mine).filter(([k]) => k !== key))))}>{t.yes}</button>
										<button type="button" onClick={() => setAsking('')}>{t.no}</button>
									</span>
								) : (
									<button type="button" onClick={() => setAsking(key)} aria-label={`${t.del}: ${pcName(c)}`}>{t.del}</button>
								)}
							</footer>
						</li>
					);
				})}
			</ul>

			<section aria-labelledby="pj-more">
				<h2 id="pj-more">{t.more}</h2>
				<p>{t.only} {me.kept ? t.account : t.local} {!me.signedIn && <a href={`${p}/login/?next=${p}/tools/characters/`}>{t.keep}</a>}</p>
				{ways}
			</section>
		</div>
	);
}
