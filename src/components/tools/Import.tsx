// Brings to the site what the addons save on the player's disk: files or the whole WTF folder, dropped or chosen, read here
// (src/lib/mine-read.ts) and shown before anything is kept. Below, what the site already has, to look at or delete.
import { useEffect, useRef, useState } from 'react';
import { ADDONS, drop, get, kept, put, signedIn, type Addon, type Mine } from '../../lib/mine';
import { COUNT, FILES, join, readFile, unknown } from '../../lib/mine-read';
import './Import.css';

type Lang = 'en' | 'es';
const n = (k: number, one: string, many: string, lang: Lang) => `${k.toLocaleString(lang)} ${k === 1 ? one : many}`;
const ICONS: Record<Addon, string> = { gr: '/icons/134269.webp', rg: '/icons/132147.webp', tt: '/icons/133747.webp', dq: '/icons/134247.webp' };
const NAMES: Record<Addon, string> = { gr: 'Gather Radar', rg: 'Rotation Guide', tt: 'Azeroth Tic-Tac-Toe', dq: 'Dungeon Quest Atlas' };
const PATHS = {
	Windows: 'C:\\Program Files (x86)\\World of Warcraft\\_forever_\\WTF',
	Mac: '/Applications/World of Warcraft/_forever_/WTF',
};
const SAY: Record<Lang, { [A in Addon]: (c: number[]) => string }> = {
	en: {
		gr: ([a, b]) => `${n(a, 'spot', 'spots', 'en')} in ${n(b, 'zone', 'zones', 'en')}`,
		rg: ([a, b, c]) => `${n(a, 'character', 'characters', 'en')}, ${n(b, 'rotation', 'rotations', 'en')} and ${n(c, 'build', 'builds', 'en')}`,
		tt: ([a, b]) => `${n(a, 'game', 'games', 'en')}, ${n(b, 'win', 'wins', 'en')}`,
		dq: ([a, b]) => `${n(a, 'boss', 'bosses', 'en')} beaten and ${n(b, 'dungeon run', 'dungeon runs', 'en')}`,
	},
	es: {
		gr: ([a, b]) => `${n(a, 'sitio', 'sitios', 'es')} en ${n(b, 'zona', 'zonas', 'es')}`,
		rg: ([a, b, c]) => `${n(a, 'personaje', 'personajes', 'es')}, ${n(b, 'rotación', 'rotaciones', 'es')} y ${n(c, 'build', 'builds', 'es')}`,
		tt: ([a, b]) => `${n(a, 'partida', 'partidas', 'es')}, ${n(b, 'victoria', 'victorias', 'es')}`,
		dq: ([a, b]) => `${n(a, 'jefe derrotado', 'jefes derrotados', 'es')} y ${n(b, 'partida de mazmorra', 'partidas de mazmorra', 'es')}`,
	},
};
const TEXT = {
	en: {
		steps: [
			['Leave the game, or type /reload', 'The addons only write their files then.'],
			['Find the WTF folder', 'It is inside the game’s own folder. On most computers:'],
			['Drop it on this page', 'The whole folder, so each character’s file comes along. The addons’ single files work too.'],
		],
		copy: 'Copy', copied: 'Copied',
		drop: 'Drop the WTF folder or the addons’ files here', folder: 'Choose folder', files: 'Choose files',
		private: 'Everything is read in your browser: no file is sent. Your browser may ask whether to “upload” the folder; it only means letting this page read it.',
		reading: 'Reading…', found: 'This is what we found', nothing: 'There is no data from our addons there. Look for GatherRadar.lua, RotationGuide.lua, AzerothTicTacToe.lua or DungeonQuestAtlas.lua, inside SavedVariables.',
		broken: (f: string) => `${f} could not be read: it may be cut short. Leave the game and try again.`, site: 'The site’s map could not be loaded to compare your spots. Check your connection and try again.',
		none: 'Nothing new', fresh: { gr: (k: number) => `${n(k, 'is', 'are', 'en')} not on the site’s map or already yours`, other: 'New or updated' },
		save: 'Save it', cancel: 'Discard', saved: 'Saved.', full: 'Your browser has no room to save it.', pending: 'Saved in this browser, but it could not be sent to your account. It will be tried again.',
		yours: 'What the site has of yours', empty: 'Nothing yet.', account: 'Kept in your account.', local: 'Kept in this browser only.', signIn: 'Sign in to have it on all your devices',
		see: { gr: 'See them on the map', rg: 'See my rotations', tt: 'See my games', dq: 'Go to the dungeons' }, del: 'Delete', sure: 'Delete it?', yes: 'Yes, delete', no: 'No', deleted: 'Deleted.', failed: 'Your account could not be reached: nothing was deleted.',
	},
	es: {
		steps: [
			['Sal del juego o escribe /reload', 'Los addons solo escriben sus archivos en ese momento.'],
			['Busca la carpeta WTF', 'Está dentro de la carpeta del juego. En la mayoría de ordenadores:'],
			['Suéltala en esta página', 'La carpeta entera, para que venga el archivo de cada personaje. También valen los archivos sueltos de los addons.'],
		],
		copy: 'Copiar', copied: 'Copiado',
		drop: 'Suelta aquí la carpeta WTF o los archivos de los addons', folder: 'Elegir carpeta', files: 'Elegir archivos',
		private: 'Todo se lee en tu navegador: no se envía ningún archivo. Puede que el navegador te pregunte si quieres «subir» la carpeta; solo significa dejar que esta página la lea.',
		reading: 'Leyendo…', found: 'Esto es lo que hemos encontrado', nothing: 'Ahí no hay datos de nuestros addons. Busca GatherRadar.lua, RotationGuide.lua, AzerothTicTacToe.lua o DungeonQuestAtlas.lua, dentro de SavedVariables.',
		broken: (f: string) => `No se ha podido leer ${f}: puede estar a medias. Sal del juego y prueba otra vez.`, site: 'No se ha podido cargar el mapa de la web para comparar tus sitios. Revisa la conexión y prueba otra vez.',
		none: 'Nada nuevo', fresh: { gr: (k: number) => `${n(k, 'no está', 'no están', 'es')} en el mapa de la web ni entre los tuyos`, other: 'Nuevo o cambiado' },
		save: 'Guardar', cancel: 'Descartar', saved: 'Guardado.', full: 'Tu navegador no tiene sitio para guardarlo.', pending: 'Guardado en este navegador, pero no se ha podido enviar a tu cuenta. Se volverá a intentar.',
		yours: 'Lo que la web tiene tuyo', empty: 'Todavía nada.', account: 'Guardado en tu cuenta.', local: 'Guardado solo en este navegador.', signIn: 'Inicia sesión para tenerlo en todos tus dispositivos',
		see: { gr: 'Verlos en el mapa', rg: 'Ver mis rotaciones', tt: 'Ver mis partidas', dq: 'Ir a las mazmorras' }, del: 'Borrar', sure: '¿Borrarlo?', yes: 'Sí, borrar', no: 'No', deleted: 'Borrado.', failed: 'No se ha podido llegar a tu cuenta: no se ha borrado nada.',
	},
};

// a dropped folder, read down to the files we know; `entry.file` is the only way to its contents
async function walk(entry: FileSystemEntry, out: [path: string, file: File][]) {
	if (entry.isFile) {
		if (FILES.test(entry.name)) out.push([entry.fullPath, await new Promise<File>((ok, no) => (entry as FileSystemFileEntry).file(ok, no))]);
		return;
	}
	const reader = (entry as FileSystemDirectoryEntry).createReader();
	// it hands them out in batches, until an empty one
	for (let some: FileSystemEntry[]; (some = await new Promise<FileSystemEntry[]>((ok, no) => reader.readEntries(ok, no))).length; ) for (const e of some) await walk(e, out);
}

type Row = { a: Addon; count: number[]; fresh: number }; // fresh: how many new spots; for the rest, 1 if anything is new
type Found = { rows: Row[]; next: Partial<Mine>; broken: string[] };
const total = (c: number[]) => c.reduce((x, y) => x + y, 0);

export default function Import({ lang = 'en' }: { lang?: Lang }) {
	const t = TEXT[lang];
	const p = lang === 'es' ? '/es' : '';
	const [found, setFound] = useState<Found | null>(null);
	const [busy, setBusy] = useState(false);
	const [over, setOver] = useState(false);
	const [note, setNote] = useState<{ text: string; bad?: boolean } | null>(null);
	const [mine, setMine] = useState<{ a: Addon; count: number[] }[]>([]);
	const [inAccount, setInAccount] = useState(false);
	const [asking, setAsking] = useState<Addon | null>(null);
	const [os, setOs] = useState<keyof typeof PATHS>('Windows');
	const [copied, setCopied] = useState(false);
	const result = useRef<HTMLHeadingElement>(null);

	const read = async (files: [string, File][]) => {
		setBusy(true);
		setNote(null);
		setFound(null);
		const all: Partial<Mine> = {};
		const broken: string[] = [];
		for (const [path, file] of files) {
			if (!FILES.test(file.name)) continue;
			try {
				const got = readFile(path, await file.text());
				for (const a of ADDONS) if (got[a]) (all as Record<Addon, unknown>)[a] = join(a, all[a] as never, got[a] as never);
			} catch {
				broken.push(file.name);
			}
		}
		try {
			const rows: Row[] = [];
			const next: Partial<Mine> = {};
			for (const a of ADDONS) {
				const data = all[a];
				if (!data || !total(COUNT[a](data as never))) continue;
				const count = COUNT[a](data as never);
				const old = get(a);
				const now = join(a, old as never, (a === 'gr' ? await unknown(data as Mine['gr']) : data) as never);
				const same = JSON.stringify(now) === JSON.stringify(old) || !total(COUNT[a](now as never)); // nothing left when the site has every spot
				rows.push({ a, count, fresh: same ? 0 : a === 'gr' ? COUNT.gr(now as never)[0] - (old ? COUNT.gr(old as never)[0] : 0) : 1 });
				if (!same) (next as Record<Addon, unknown>)[a] = now;
			}
			setFound({ rows, next, broken });
			if (!rows.length && !broken.length) setNote({ text: t.nothing, bad: true });
		} catch {
			setNote({ text: t.site, bad: true });
		}
		setBusy(false);
	};

	const chosen = (e: React.ChangeEvent<HTMLInputElement>) => {
		const files = [...(e.target.files ?? [])].map((f): [string, File] => [f.webkitRelativePath || f.name, f]);
		e.target.value = ''; // the same folder can be chosen again
		if (files.length) void read(files);
	};

	const save = async () => {
		setBusy(true);
		try {
			for (const a of ADDONS) if (found!.next[a]) await put(a, found!.next[a] as never);
			// the home, the map and the talents start at your level: with one character there is no doubt which
			const levels = Object.values(found!.next.rg?.chars ?? {}).map((c) => c.level).filter((l) => l >= 1 && l <= 60);
			if (levels.length && (levels.length === 1 || !localStorage.getItem('pa-level'))) localStorage.setItem('pa-level', String(Math.max(...levels)));
			setFound(null);
			setNote(signedIn() && !kept() ? { text: t.pending, bad: true } : { text: t.saved });
		} catch {
			setNote({ text: t.full, bad: true });
		}
		setBusy(false);
	};

	useEffect(() => {
		const show = () => {
			setMine(ADDONS.flatMap((a) => {
				const d = get(a);
				const count = d ? COUNT[a](d as never) : [];
				return total(count) ? [{ a, count }] : [];
			}));
			setInAccount(kept());
		};
		show();
		if (/Mac/.test(navigator.platform)) setOs('Mac');
		addEventListener('pa-mine', show); // the account's come after the page
		return () => removeEventListener('pa-mine', show);
	}, []);
	useEffect(() => {
		// it comes below what was pressed: into view, and read out
		result.current?.focus({ preventScroll: true });
		result.current?.scrollIntoView();
	}, [found]);

	// anywhere on the page: a file dropped beside the box would open in the tab
	const latest = useRef(read);
	latest.current = read;
	useEffect(() => {
		const files = (e: DragEvent) => e.dataTransfer?.types.includes('Files');
		const onOver = (e: DragEvent) => files(e) && (e.preventDefault(), setOver(true));
		const onLeave = (e: DragEvent) => !e.relatedTarget && setOver(false);
		const onDrop = async (e: DragEvent) => {
			if (!files(e)) return;
			e.preventDefault();
			setOver(false);
			// taken now: the list is emptied when the event ends
			const entries = [...e.dataTransfer!.items].flatMap((i) => i.webkitGetAsEntry() ?? []);
			const out: [string, File][] = [];
			setBusy(true);
			for (const entry of entries) await walk(entry, out).catch(() => {});
			void latest.current(out);
		};
		addEventListener('dragover', onOver);
		addEventListener('dragleave', onLeave);
		addEventListener('drop', onDrop);
		return () => (removeEventListener('dragover', onOver), removeEventListener('dragleave', onLeave), removeEventListener('drop', onDrop));
	}, []);

	// straight to what is yours: the zone with most of your spots, the class of your rotations
	const where = (a: Addon) => {
		if (a === 'dq') return lang === 'es' ? '/es/partidas-de-mazmorra/' : '/dungeon-runs/';
		if (a === 'tt') return `${p}/tools/tic-tac-toe/`;
		if (a === 'gr') {
			const size = (z: Record<string, number[]>) => Object.values(z).reduce((k, q) => k + q.length, 0);
			return `${p}/tools/map/?zone=${Object.entries(get('gr')?.nodes ?? {}).sort((x, y) => size(y[1]) - size(x[1]))[0]?.[0] ?? ''}`;
		}
		const played = Object.values(get('rg')?.chars ?? {}).find((c) => c.rotations.length);
		return `${p}/tools/rotations/${played ? `${played.cls.toLowerCase()}/?s=${played.rotations[0].spec}#edit` : ''}`;
	};
	const erase = async (a: Addon) => {
		setAsking(null);
		setNote((await drop(a)) ? { text: t.deleted } : { text: t.failed, bad: true });
	};

	return (
		<div className="imp">
			<ol className="imp-steps">
				{t.steps.map(([title, text], i) => (
					<li key={i}>
						<h2>{title}</h2>
						<p>{text}</p>
						{i === 1 && (
							<div className="imp-path">
								<div role="group" aria-label={title}>
									{(Object.keys(PATHS) as (keyof typeof PATHS)[]).map((k) => <button key={k} type="button" aria-pressed={os === k} onClick={() => (setOs(k), setCopied(false))}>{k}</button>)}
								</div>
								<code>{PATHS[os]}</code>
								<button type="button" onClick={() => navigator.clipboard.writeText(PATHS[os]).then(() => setCopied(true), () => {})}>{copied ? t.copied : t.copy}</button>
							</div>
						)}
					</li>
				))}
			</ol>

			<div className="imp-drop" data-over={over || undefined} aria-busy={busy}>
				<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7a2 2 0 0 1 2-2h4l2 2.5h8a2 2 0 0 1 2 2V17a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM12 10v6m-2.5-2.5L12 16l2.5-2.5" /></svg>
				<strong>{busy ? t.reading : t.drop}</strong>
				<div className="imp-btns">
					<label className="btn btn-gold">{t.folder}<input type="file" multiple disabled={busy} onChange={chosen} {...({ webkitdirectory: '' } as object)} /></label>
					<label className="btn btn-glass">{t.files}<input type="file" multiple accept=".lua" disabled={busy} onChange={chosen} /></label>
				</div>
				<p>{t.private}</p>
			</div>

			<p className="imp-note" role="status" data-bad={note?.bad || undefined}>{note?.text}</p>
			{found?.broken.map((f) => <p key={f} className="imp-note" data-bad>{t.broken(f)}</p>)}

			{found && found.rows.length > 0 && (
				<section className="imp-found" aria-labelledby="imp-found">
					<h2 id="imp-found" ref={result} tabIndex={-1}>{t.found}</h2>
					<ul className="imp-list">
						{found.rows.map(({ a, count, fresh }) => (
							<li key={a}>
								<img src={ICONS[a]} alt="" width="44" height="44" />
								<div>
									<h3>{NAMES[a]}</h3>
									<p>{SAY[lang][a](count)}</p>
								</div>
								<span className={fresh ? 'new' : ''}>{!fresh ? t.none : a === 'gr' ? t.fresh.gr(fresh) : t.fresh.other}</span>
							</li>
						))}
					</ul>
					<div className="imp-btns">
						{Object.keys(found.next).length > 0 && <button type="button" className="btn btn-gold" disabled={busy} onClick={save}>{t.save}</button>}
						<button type="button" className="btn btn-glass" disabled={busy} onClick={() => setFound(null)}>{t.cancel}</button>
					</div>
				</section>
			)}

			<section aria-labelledby="imp-mine">
				<h2 id="imp-mine">{t.yours}</h2>
				{mine.length === 0 ? <p>{t.empty}</p> : (
					<>
						<p>{inAccount ? t.account : <>{t.local} {!signedIn() && <a href={`${p}/login/?next=${p}/tools/import/`}>{t.signIn}</a>}</>}</p>
						<ul className="imp-list">
							{mine.map(({ a, count }) => (
								<li key={a}>
									<img src={ICONS[a]} alt="" width="44" height="44" />
									<div>
										<h3>{NAMES[a]}</h3>
										<p>{SAY[lang][a](count)}</p>
									</div>
									{asking === a ? (
										<span className="imp-ask" role="group" aria-label={t.sure}>
											{t.sure}
											<button type="button" autoFocus onClick={() => erase(a)}>{t.yes}</button>
											<button type="button" onClick={() => setAsking(null)}>{t.no}</button>
										</span>
									) : (
										<span className="imp-ask">
											<a href={where(a)}>{t.see[a]}</a>
											<button type="button" onClick={() => setAsking(a)} aria-label={`${t.del}: ${NAMES[a]}`}>{t.del}</button>
										</span>
									)}
								</li>
							))}
						</ul>
					</>
				)}
			</section>
		</div>
	);
}
