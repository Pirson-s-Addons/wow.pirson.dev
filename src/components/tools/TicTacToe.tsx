// Azeroth Tic-Tac-Toe in the browser: the addon's rules (3 pieces each, then move one to a free square next
// to it) against the addon's own rival (src/lib/tictactoe/ai.ts), plus the game history and its import.
import { useEffect, useRef, useState } from 'react';
import { ADJACENT, aiMove, apply, moves, PIECES, winner, type Board, type Cell } from '../../lib/tictactoe/ai';
import './TicTacToe.css';
import { load, merge, parse, save, type Game, type Result } from '../../lib/tictactoe/history';
import { signedIn } from '../../lib/mine';

const AI = 'Azeroth AI';
const AI_DELAY = 800; // ms the rival "thinks", like AI_DELAY in the addon

const TEXT = {
	en: {
		pick: 'Choose your side', horde: 'Horde', alliance: 'Alliance', start: 'New game', surrender: 'Surrender',
		you: 'Your turn', place: 'place a piece', move: 'pick a piece, then a free square next to it', thinking: 'Azeroth AI is thinking…',
		won: 'VICTORY! Time is money, and you have both!', lost: "DEFEAT! That goblin plucked you clean!", toss: (me: boolean) => (me ? 'Coin toss: you start.' : 'Coin toss: Azeroth AI starts.'),
		cell: (i: number, c: string) => `Square ${i + 1}: ${c || 'empty'}`,
		history: 'History', wins: 'Wins', losses: 'Losses', draws: 'Draws', web: 'web', game: 'in game', none: 'No games yet.',
		rival: 'Rival', result: 'Result', date: 'Date', where: 'Where', R: { W: 'Win', L: 'Loss', D: 'Draw' },
		import: 'Import your in-game games', importHelp: 'In the game type /ttt export, copy the code and paste it here.', importBtn: 'Import',
		imported: (n: number) => (n ? `${n} games imported.` : 'Nothing new to import.'),
		errors: { empty: 'Paste the code first.', long: 'That code is too long.', format: 'That is not an Azeroth Tic-Tac-Toe code (it starts with ATT1:).', record: 'The code is damaged: copy it again from the game.' },
		local: 'Saved in this browser.', account: 'Saved in your account.', files: 'Or bring all of them at once, from the addon’s file',
		cta: 'Play it in game', ctaText: 'Challenge other players for gold, or type /ttt ai to face Azeroth AI.', download: 'Download the addon',
	},
	es: {
		pick: 'Elige bando', horde: 'Horda', alliance: 'Alianza', start: 'Nueva partida', surrender: 'Rendirse',
		you: 'Tu turno', place: 'coloca una ficha', move: 'elige una ficha y luego una casilla libre de al lado', thinking: 'Azeroth AI está pensando…',
		won: '¡VICTORIA! ¡El tiempo es oro y tú tienes ambos!', lost: '¡DERROTA! ¡Ese goblin te ha desplumado!', toss: (me: boolean) => (me ? 'A cara o cruz: empiezas tú.' : 'A cara o cruz: empieza Azeroth AI.'),
		cell: (i: number, c: string) => `Casilla ${i + 1}: ${c || 'vacía'}`,
		history: 'Historial', wins: 'Victorias', losses: 'Derrotas', draws: 'Tablas', web: 'web', game: 'en el juego', none: 'Aún no hay partidas.',
		rival: 'Rival', result: 'Resultado', date: 'Fecha', where: 'Dónde', R: { W: 'Victoria', L: 'Derrota', D: 'Tablas' },
		import: 'Importa tus partidas del juego', importHelp: 'En el juego escribe /ttt export, copia el código y pégalo aquí.', importBtn: 'Importar',
		imported: (n: number) => (n ? `${n} partidas importadas.` : 'No hay nada nuevo que importar.'),
		errors: { empty: 'Pega primero el código.', long: 'El código es demasiado largo.', format: 'Eso no es un código de Azeroth Tic-Tac-Toe (empieza por ATT1:).', record: 'El código está dañado: vuelve a copiarlo en el juego.' },
		local: 'Guardado en este navegador.', account: 'Guardado en tu cuenta.', files: 'O trae todas de una vez, desde el archivo del addon',
		cta: 'Juégalo en el juego', ctaText: 'Reta a otros jugadores apostando oro, o escribe /ttt ai para enfrentarte a Azeroth AI.', download: 'Descargar el addon',
	},
};

const ICON: Record<string, string> = { Horde: '/atlas/ui/crest-horde.webp', Alliance: '/atlas/ui/crest-alliance.webp' };
const now = () => new Date().toLocaleString('sv').slice(0, 16); // "YYYY-MM-DD HH:MM", the addon's date format

export default function TicTacToe({ lang = 'en' }: { lang?: 'en' | 'es' }) {
	const t = TEXT[lang];
	const [me, setMe] = useState<Cell>('Horde');
	const rival: Cell = me === 'Horde' ? 'Alliance' : 'Horde';
	const [board, setBoard] = useState<Board>(Array(9).fill(''));
	const [turn, setTurn] = useState<Cell | null>(null); // null: no game running
	const [selected, setSelected] = useState<number | null>(null);
	const [status, setStatus] = useState('');
	const [history, setHistory] = useState<Game[]>([]);
	const [code, setCode] = useState('');
	const [note, setNote] = useState('');
	const timer = useRef<number>(undefined);

	useEffect(() => {
		const read = () => setHistory(load());
		read();
		addEventListener('pa-mine', read); // the account's come after the page
		return () => removeEventListener('pa-mine', read);
	}, []);
	useEffect(() => () => clearTimeout(timer.current), []);

	const record = (result: Result) => {
		const next = [...load(), { date: now(), rival: AI, result, gold: 0, source: 'web' as const }];
		save(next);
		setHistory(next);
		setTurn(null);
		setSelected(null);
		setStatus(result === 'W' ? t.won : t.lost);
	};

	// After a move by `who`: end the game or hand the turn over (the AI plays after a pause)
	const after = (b: Board, who: Cell) => {
		setBoard(b);
		if (winner(b)) return record(who === me ? 'W' : 'L');
		const next = who === me ? rival : me;
		setTurn(next);
		if (next === rival) {
			timer.current = window.setTimeout(() => {
				const m = aiMove(b, rival, me);
				if (!m) return; // never happens: with 3+3 pieces there is always a move
				const nb = [...b];
				apply(nb, rival, m);
				after(nb, rival);
			}, AI_DELAY);
		}
	};

	const start = () => {
		clearTimeout(timer.current);
		const b: Board = Array(9).fill('');
		const iStart = Math.random() < 0.5;
		setBoard(b);
		setSelected(null);
		setStatus(t.toss(iStart));
		after(b, iStart ? rival : me); // "after the other side's move" = my turn when I start
	};

	const click = (i: number) => {
		if (turn !== me) return;
		const placing = board.filter((c) => c === me).length < PIECES;
		if (!placing && board[i] === me) return setSelected(selected === i ? null : i);
		const m = moves(board, me).find((x) => x.to === i && (placing || x.from === selected));
		if (!m) return;
		const b = [...board];
		apply(b, me, m);
		setSelected(null);
		after(b, me);
	};

	const doImport = () => {
		try {
			const { games } = parse(code);
			const { history: next, added } = merge(load(), games);
			save(next);
			setHistory(next);
			setNote(t.imported(added));
			setCode('');
		} catch (e) {
			setNote(t.errors[(e as Error).message as keyof typeof t.errors] ?? t.errors.format);
		}
	};

	const placing = board.filter((c) => c === me).length < PIECES;
	const count = (r: Result) => history.filter((g) => g.result === r).length;
	const faction = (c: string) => (c === 'Horde' ? t.horde : c === 'Alliance' ? t.alliance : '');

	return (
		<div className="ttt not-content">
			<div className="ttt-play">
				<div className="ttt-bar">
					<fieldset className="ttt-side" disabled={turn !== null}>
						<legend>{t.pick}</legend>
						{(['Horde', 'Alliance'] as const).map((f) => (
							<label key={f}>
								<input type="radio" name="ttt-side" checked={me === f} onChange={() => setMe(f)} />
								<img src={ICON[f]} alt="" width="28" height="28" />
								{faction(f)}
							</label>
						))}
					</fieldset>
					{turn === null ? (
						<button type="button" className="btn btn-gold" onClick={start}>{t.start}</button>
					) : (
						<button type="button" className="btn btn-glass" onClick={() => { clearTimeout(timer.current); record('L'); }}>{t.surrender}</button>
					)}
				</div>

				<div className="ttt-board" role="grid">
					{board.map((c, i) => {
						const target = turn === me && c === '' && (placing || (selected !== null && ADJACENT[selected].includes(i)));
						return (
							<button
								key={i}
								type="button"
								className={`ttt-cell${selected === i ? ' is-sel' : ''}${target ? ' is-target' : ''}`}
								aria-label={t.cell(i, faction(c))}
								aria-pressed={selected === i}
								disabled={turn !== me}
								onClick={() => click(i)}
							>
								{c && <img src={ICON[c]} alt="" />}
							</button>
						);
					})}
				</div>
				<p className="ttt-status" aria-live="polite">
					{turn === me ? `${t.you}: ${placing ? t.place : t.move}` : turn === rival ? t.thinking : ''}
					{status && <span>{status}</span>}
				</p>
			</div>

			<aside className="ttt-cta">
				<h3>{t.cta}</h3>
				<p>{t.ctaText}</p>
				<a className="btn btn-gold" href={`${lang === 'es' ? '/es' : ''}/addons/azeroth-tic-tac-toe/`}>{t.download}</a>
			</aside>

			<section className="ttt-history">
				<h2>{t.history}</h2>
				<p className="ttt-totals">
					<b className="w">{count('W')}</b> {t.wins}, <b className="l">{count('L')}</b> {t.losses}, <b>{count('D')}</b> {t.draws}
				</p>
				{history.length ? (
					<table>
						<thead><tr><th>{t.date}</th><th>{t.rival}</th><th>{t.result}</th><th>{t.where}</th></tr></thead>
						<tbody>
							{history.slice(-50).reverse().map((g, i) => (
								<tr key={i}>
									<td>{g.date}</td><td>{g.rival}</td><td className={g.result}>{t.R[g.result]}</td>
									<td>{g.source === 'web' ? t.web : `${t.game}${g.character ? ` (${g.character})` : ''}`}</td>
								</tr>
							))}
						</tbody>
					</table>
				) : <p>{t.none}</p>}
				<p className="ttt-small">{history.length > 0 && signedIn() ? t.account : t.local}</p>

				<h3>{t.import}</h3>
				<p className="ttt-small">{t.importHelp}</p>
				<textarea value={code} onChange={(e) => setCode(e.target.value)} rows={3} spellCheck={false} aria-label={t.import} placeholder="ATT1:…" />
				<button type="button" className="btn btn-gold" onClick={doImport}>{t.importBtn}</button>
				<p className="ttt-small"><a href={`${lang === 'es' ? '/es' : ''}/tools/import/`}>{t.files}</a></p>
				{note && <p className="ttt-small" role="status">{note}</p>}
			</section>
		</div>
	);
}
