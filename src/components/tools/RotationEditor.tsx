// Rotation editor for the Rotation Guide addon: builds the same share code the addon imports in game
// (src/lib/rotations/code.ts). The draft lives in localStorage (docs/REDISENO.md: importing and accounts come next).
import { useEffect, useMemo, useState } from 'react';
import data from '../../data/rotations/addon.json';
import spellData from '../../data/rotations/spells.json';
import { TYPES, encode, decode, type Rule, type Value } from '../../lib/rotations/code';
import './RotationEditor.css';

type Lang = 'en' | 'es';
const rotations = data.rotations as Record<string, { name: string; rules: Rule[] }[]>;
const spells = spellData as Record<string, { en: string; es?: string; i: number }>;

const CLASSES: Record<string, [en: string, es: string, color: string]> = {
	WARRIOR: ['Warrior', 'Guerrero', '#c69b6d'], PALADIN: ['Paladin', 'Paladín', '#f48cba'],
	HUNTER: ['Hunter', 'Cazador', '#aad372'], ROGUE: ['Rogue', 'Pícaro', '#fff468'],
	PRIEST: ['Priest', 'Sacerdote', '#ffffff'], SHAMAN: ['Shaman', 'Chamán', '#0070dd'],
	MAGE: ['Mage', 'Mago', '#3fc7eb'], WARLOCK: ['Warlock', 'Brujo', '#8788ee'], DRUID: ['Druid', 'Druida', '#ff7c0a'],
};
const SPEC_ES: Record<string, string> = {
	Arms: 'Armas', Fury: 'Furia', Protection: 'Protección', Holy: 'Sagrado', Retribution: 'Reprensión',
	'Beast Mastery': 'Dominio de bestias', Marksmanship: 'Puntería', Survival: 'Supervivencia',
	Assassination: 'Asesinato', Combat: 'Combate', Subtlety: 'Sutileza', Discipline: 'Disciplina', Shadow: 'Sombra',
	Elemental: 'Elemental', Enhancement: 'Mejora', Restoration: 'Restauración', Arcane: 'Arcano', Fire: 'Fuego',
	Frost: 'Escarcha', Affliction: 'Aflicción', Demonology: 'Demonología', Destruction: 'Destrucción', Balance: 'Equilibrio', Feral: 'Feral',
};

// field labels; the in-game editor's texts (Locales/*.lua) where it has them
const FIELDS: Record<string, [en: string, es: string]> = {
	ooc: ['Out of combat (buffs, pet)', 'Fuera de combate (buffs, mascota)'],
	missing: ['Only if its effect is missing', 'Solo si falta su efecto'],
	dur: ['Effect lasts (s)', 'El efecto dura (s)'],
	on: ['Effect lives on', 'El efecto está en'],
	aura: ['Aura it leaves (spell ID)', 'Aura que deja (ID de hechizo)'],
	max: ['Maximum stacks', 'Acumulaciones máximas'],
	stacksBelow: ['Only below these stacks', 'Solo por debajo de estas acumulaciones'],
	has: ['Only with this proc on you (aura ID)', 'Solo con este proc activo (ID de aura)'],
	hasStacks: ['…with at least these stacks', '…con al menos estas acumulaciones'],
	aoe: ['Minimum enemies', 'Enemigos mínimos'],
	single: ['Single target only (fewer than 2)', 'Solo un objetivo (menos de 2)'],
	melee: ['Target in melee range', 'Objetivo a melé'],
	cp: ['Minimum combo points', 'Puntos de combo mínimos'],
	elite: ['Only against elites and bosses', 'Solo contra élites y jefes'],
	lowMana: ['Only when low on mana', 'Solo con poco maná'],
	group: ['In a group', 'En grupo'],
	noPet: ['Only without a pet', 'Solo sin mascota'],
	stealth: ['Only in stealth', 'Solo en sigilo'],
	form: ['Required form / stance (0 = none)', 'Forma / actitud exigida (0 = ninguna)'],
	notForm: ['Not in this form / stance', 'No en esta forma / actitud'],
	ifUnknown: ['Only if this spell is not known (ID)', 'Solo si no conoces este hechizo (ID)'],
	noImbue: ['Only if the weapon has no temporary enchant', 'Solo si el arma no tiene encantamiento temporal'],
};

const T = {
	en: {
		cls: 'Class', spec: 'Talent tree', name: 'Profile name', reset: 'Load the recommended rotation',
		resetAsk: 'Replace your draft with the addon’s recommended rotation?',
		paste: 'Import a code from the game', pastePh: 'RG1:MAGE:3:…', load: 'Open code',
		rules: 'Priority', rulesHelp: 'From top to bottom: the first spell that is ready and meets its conditions is the one to press.',
		add: 'Add spell', addId: 'or a spell ID', addBtn: 'Add', empty: 'No spells yet: add one.',
		up: 'Move up', down: 'Move down', remove: 'Remove', conditions: 'Conditions', pick: 'Pick a spell to edit its conditions.',
		any: 'Either', yes: 'Yes', no: 'No', always: 'always', target: 'Target (default)', player: 'Player',
		missingYes: 'Its own effect', missingList: 'None of these auras (IDs, /)',
		code: 'Code for the game', copy: 'Copy code', copied: 'Copied!', draft: 'Your draft is saved in this browser.',
		how: 'In game: open the editor with /rg editor (or Options → AddOns → Rotation Guide), choose the talent tree, press Import and paste the code (Ctrl+V). It is saved as a new profile; it must be a rotation of your class.',
		err: {
			empty: 'Paste a code first.', long: 'That code is too long.', format: 'That is not a Rotation Guide code.',
			many: 'Too many spells in that code.', rule: 'The code is damaged at spell %d.',
		},
		opened: 'Opened “%s” (%d spells).', invalid: 'This rotation cannot be exported yet: %s',
	},
	es: {
		cls: 'Clase', spec: 'Rama de talentos', name: 'Nombre del perfil', reset: 'Cargar la rotación recomendada',
		resetAsk: '¿Cambiar tu borrador por la rotación recomendada del addon?',
		paste: 'Importar un código del juego', pastePh: 'RG1:MAGE:3:…', load: 'Abrir código',
		rules: 'Prioridad', rulesHelp: 'De arriba abajo: el primer hechizo listo que cumple sus condiciones es el que toca pulsar.',
		add: 'Añadir hechizo', addId: 'o un ID de hechizo', addBtn: 'Añadir', empty: 'Aún no hay hechizos: añade uno.',
		up: 'Subir', down: 'Bajar', remove: 'Quitar', conditions: 'Condiciones', pick: 'Elige un hechizo para editar sus condiciones.',
		any: 'Da igual', yes: 'Sí', no: 'No', always: 'siempre', target: 'Objetivo (por defecto)', player: 'Jugador',
		missingYes: 'Su propio efecto', missingList: 'Ninguna de estas auras (IDs, /)',
		code: 'Código para el juego', copy: 'Copiar código', copied: '¡Copiado!', draft: 'Tu borrador se guarda en este navegador.',
		how: 'En el juego: abre el editor con /rg editor (u Opciones → AddOns → Rotation Guide), elige la rama, pulsa Importar y pega el código (Ctrl+V). Se guarda como un perfil nuevo; tiene que ser una rotación de tu clase.',
		err: {
			empty: 'Pega un código primero.', long: 'Ese código es demasiado largo.', format: 'Eso no es un código de Rotation Guide.',
			many: 'Ese código tiene demasiados hechizos.', rule: 'El código está dañado en el hechizo %d.',
		},
		opened: 'Abierto «%s» (%d hechizos).', invalid: 'Esta rotación aún no se puede exportar: %s',
	},
};

const fmt = (s: string, ...a: (string | number)[]) => a.reduce<string>((t, v) => t.replace(/%[sd]/, String(v)), s);
const icon = (id: number) => `/icons/${spells[id]?.i ?? 134400}.webp`;
const KEY = 'rg-draft';
type Draft = { cls: string; spec: number; name: string; rules: Rule[] };
const recommended = (cls: string, spec: number): Draft => {
	const s = rotations[cls][spec - 1];
	return { cls, spec, name: s.name, rules: structuredClone(s.rules) };
};

export default function RotationEditor({ lang }: { lang: Lang }) {
	const t = T[lang];
	const [asking, setAsking] = useState(false);
	const [draft, setDraft] = useState<Draft>(() => recommended('WARRIOR', 1));
	const [sel, setSel] = useState<number | null>(null);
	const [paste, setPaste] = useState('');
	const [msg, setMsg] = useState<{ text: string; bad?: boolean } | null>(null);
	const [copied, setCopied] = useState(false);
	const [drag, setDrag] = useState<number | null>(null);
	const [addId, setAddId] = useState('');

	// the draft is read after hydration, so the static HTML matches the first render
	useEffect(() => {
		try {
			const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null');
			if (saved && rotations[saved.cls] && Array.isArray(saved.rules)) setDraft(saved);
		} catch {}
	}, []);
	useEffect(() => localStorage.setItem(KEY, JSON.stringify(draft)), [draft]);

	const name = (id: number) => spells[id]?.[lang] ?? spells[id]?.en ?? `#${id}`;
	const specName = (n: string) => (lang === 'es' ? SPEC_ES[n] ?? n : n);
	const code = encode(draft.cls, draft.spec, draft.name, draft.rules);
	const check = draft.rules.length ? decode(code) : { error: 'empty' as const };
	const classSpells = useMemo(() => {
		const ids = new Set<number>();
		for (const s of rotations[draft.cls]) for (const r of s.rules) ids.add(r.spell);
		for (const r of (data.heals as Record<string, Rule[]>)[draft.cls] ?? []) ids.add(r.spell);
		return [...ids].sort((a, b) => name(a).localeCompare(name(b)));
	}, [draft.cls, lang]);

	const setRules = (fn: (r: Rule[]) => Rule[]) => setDraft((d) => ({ ...d, rules: fn(d.rules.slice()) }));
	const move = (from: number, to: number) => {
		if (to < 0 || to >= draft.rules.length || from === to) return;
		setRules((r) => {
			const [x] = r.splice(from, 1);
			r.splice(to, 0, x);
			return r;
		});
		setSel(to);
	};
	const setField = (i: number, key: string, v: Value | undefined) =>
		setRules((r) => {
			const rule = { ...r[i] };
			if (v === undefined) delete rule[key];
			else rule[key] = v;
			r[i] = rule;
			return r;
		});
	const add = (id: number) => {
		if (!(id > 0 && id < 1e8)) return;
		setRules((r) => [...r, { spell: id }]);
		setSel(draft.rules.length);
	};
	const open = () => {
		const d = decode(paste);
		if ('error' in d) return setMsg({ text: fmt(t.err[d.error], d.rule ?? 0), bad: true });
		if (!rotations[d.class]) return setMsg({ text: t.err.format, bad: true });
		setDraft({ cls: d.class, spec: d.spec, name: d.name, rules: d.rules });
		setSel(null);
		setPaste('');
		setMsg({ text: fmt(t.opened, d.name, d.rules.length) });
	};
	const copy = async () => {
		await navigator.clipboard.writeText(code);
		setCopied(true);
		setTimeout(() => setCopied(false), 1500);
	};

	const rule = sel !== null ? draft.rules[sel] : undefined;
	const color = CLASSES[draft.cls][2];

	return (
		<div className="rge" style={{ '--cls': color } as React.CSSProperties}>
			<div className="rge-bar">
				<label>
					{t.cls}
					<select
						value={draft.cls}
						onChange={(e) => {
							setDraft(recommended(e.target.value, draft.spec));
							setSel(null);
						}}
					>
						{Object.keys(rotations).map((c) => (
							<option key={c} value={c}>{CLASSES[c][lang === 'es' ? 1 : 0]}</option>
						))}
					</select>
				</label>
				<label>
					{t.spec}
					<select value={draft.spec} onChange={(e) => setDraft((d) => ({ ...d, spec: +e.target.value }))}>
						{rotations[draft.cls].map((s, i) => (
							<option key={i} value={i + 1}>{specName(s.name)}</option>
						))}
					</select>
				</label>
				<label className="rge-grow">
					{t.name}
					<input value={draft.name} maxLength={64} onChange={(e) => setDraft((d) => ({ ...d, name: e.target.value.replace(/[|:;\r\n]/g, '') }))} />
				</label>
				{/* asked on the page: the draft is lost */}
				{asking ? (
					<span className="rge-ask" role="group" aria-label={t.resetAsk}>
						{t.resetAsk}
						<button type="button" autoFocus onClick={() => (setDraft(recommended(draft.cls, draft.spec)), setSel(null), setAsking(false))}>{t.yes}</button>
						<button type="button" onClick={() => setAsking(false)}>{t.no}</button>
					</span>
				) : (
					<button type="button" onClick={() => setAsking(true)}>{t.reset}</button>
				)}
			</div>

			<details className="rge-import">
				<summary>{t.paste}</summary>
				<textarea value={paste} placeholder={t.pastePh} rows={3} onChange={(e) => setPaste(e.target.value)} aria-label={t.paste} />
				<button type="button" onClick={open}>{t.load}</button>
			</details>
			<p className="rge-msg" role="status" data-bad={msg?.bad || undefined}>{msg?.text}</p>

			<div className="rge-cols">
				<section aria-labelledby="rge-rules">
					<h2 id="rge-rules">{t.rules}</h2>
					<p className="rge-help">{t.rulesHelp}</p>
					{draft.rules.length === 0 && <p className="rge-help">{t.empty}</p>}
					<ol className="rge-list">
						{draft.rules.map((r, i) => (
							<li
								key={i}
								draggable
								data-sel={sel === i || undefined}
								data-drag={drag === i || undefined}
								onDragStart={() => setDrag(i)}
								onDragOver={(e) => e.preventDefault()}
								onDrop={() => drag !== null && (move(drag, i), setDrag(null))}
								onDragEnd={() => setDrag(null)}
							>
								<button type="button" className="rge-rule" onClick={() => setSel(i)} aria-pressed={sel === i}>
									<span className="rge-n">{i + 1}</span>
									<img src={icon(r.spell)} alt="" width="28" height="28" loading="lazy" />
									<span className="rge-name">{name(r.spell)}</span>
									<span className="rge-tags">{tags(r, lang, t)}</span>
								</button>
								<span className="rge-tools">
									<button type="button" onClick={() => move(i, i - 1)} disabled={i === 0} aria-label={`${t.up}: ${name(r.spell)}`}>▲</button>
									<button type="button" onClick={() => move(i, i + 1)} disabled={i === draft.rules.length - 1} aria-label={`${t.down}: ${name(r.spell)}`}>▼</button>
									<button
										type="button"
										onClick={() => (setRules((x) => (x.splice(i, 1), x)), setSel(null))}
										aria-label={`${t.remove}: ${name(r.spell)}`}
									>✕</button>
								</span>
							</li>
						))}
					</ol>
					<div className="rge-add">
						<label>
							{t.add}
							<select value="" onChange={(e) => add(+e.target.value)}>
								<option value="">—</option>
								{classSpells.map((id) => (
									<option key={id} value={id}>{name(id)}</option>
								))}
							</select>
						</label>
						<label>
							{t.addId}
							<input inputMode="numeric" value={addId} onChange={(e) => setAddId(e.target.value.replace(/\D/g, ''))} />
						</label>
						<button type="button" onClick={() => (add(+addId), setAddId(''))} disabled={!addId}>{t.addBtn}</button>
					</div>
				</section>

				<section aria-labelledby="rge-cond" className="rge-cond">
					<h2 id="rge-cond">{t.conditions}{rule && `: ${name(rule.spell)}`}</h2>
					{rule && sel !== null ? (
						<div className="rge-fields">
							{Object.keys(FIELDS).map((key) => (
								<Field key={`${sel}-${key}`} k={key} v={rule[key]} label={FIELDS[key][lang === 'es' ? 1 : 0]} t={t} set={(v) => setField(sel, key, v)} />
							))}
						</div>
					) : (
						<p className="rge-help">{t.pick}</p>
					)}
				</section>
			</div>

			<section className="rge-out" aria-labelledby="rge-code">
				<h2 id="rge-code">{t.code}</h2>
				{'error' in check ? (
					<p className="rge-msg" data-bad>{fmt(t.invalid, fmt(t.err[check.error], check.rule ?? 0))}</p>
				) : (
					<>
						<textarea readOnly value={code} rows={3} onFocus={(e) => e.target.select()} aria-label={t.code} />
						<button type="button" className="rge-copy" onClick={copy}>{copied ? t.copied : t.copy}</button>
					</>
				)}
				<p className="rge-help">{t.how}</p>
				<p className="rge-help">{t.draft}</p>
			</section>
		</div>
	);
}

// one condition input by its type: number, yes/no/either, target/player, or yes / a list of ids
function Field({ k, v, label, t, set }: { k: string; v: Value | undefined; label: string; t: (typeof T)['en']; set: (v: Value | undefined) => void }) {
	const kind = TYPES[k];
	const id = `rge-f-${k}`;
	if (kind === 'n')
		return (
			<label htmlFor={id}>
				{label}
				<input
					id={id}
					type="number"
					min={0}
					step="any"
					value={v === undefined ? '' : String(v)}
					onChange={(e) => {
						const n = e.target.value === '' ? undefined : Number(e.target.value);
						set(n !== undefined && n >= 0 && n < 1e8 ? n : undefined);
					}}
				/>
			</label>
		);
	if (kind === 'b')
		return (
			<label htmlFor={id}>
				{label}
				<select id={id} value={v === undefined ? '' : v ? 'y' : 'n'} onChange={(e) => set(e.target.value === '' ? undefined : e.target.value === 'y')}>
					<option value="">{t.any}</option>
					<option value="y">{t.yes}</option>
					<option value="n">{t.no}</option>
				</select>
			</label>
		);
	if (kind === 's')
		return (
			<label htmlFor={id}>
				{label}
				<select id={id} value={(v as string) ?? ''} onChange={(e) => set(e.target.value || undefined)}>
					<option value="">{t.target}</option>
					<option value="player">{t.player}</option>
				</select>
			</label>
		);
	const list = Array.isArray(v) ? v.join('/') : '';
	return (
		<fieldset className="rge-missing">
			<legend>{label}</legend>
			<select aria-label={label} value={v === true ? 'y' : Array.isArray(v) ? 'l' : ''} onChange={(e) => set(e.target.value === 'y' ? true : e.target.value === 'l' ? [] : undefined)}>
				<option value="">{t.always}</option>
				<option value="y">{t.missingYes}</option>
				<option value="l">{t.missingList}</option>
			</select>
			{Array.isArray(v) && (
				<input
					aria-label={t.missingList}
					defaultValue={list}
					placeholder="168/7302"
					onChange={(e) => set(e.target.value.split('/').map((x) => x.trim()).filter((x) => /^\d+$/.test(x)).map(Number))}
				/>
			)}
		</fieldset>
	);
}

// short tags under each spell, like the in-game list
function tags(r: Rule, lang: Lang, t: (typeof T)['en']) {
	const es = lang === 'es';
	const out: string[] = [];
	if (r.ooc) out.push(es ? 'fuera de combate' : 'out of combat');
	if (r.missing) out.push(es ? `si falta${r.dur ? ` (${r.dur} s)` : ''}` : `if missing${r.dur ? ` (${r.dur}s)` : ''}`);
	if (r.aoe) out.push(es ? `${r.aoe}+ enemigos` : `${r.aoe}+ enemies`);
	if (r.single) out.push(es ? 'un objetivo' : 'single target');
	if (r.melee !== undefined) out.push(r.melee ? (es ? 'melé' : 'melee') : es ? 'a distancia' : 'ranged');
	if (r.cp) out.push(es ? `${r.cp}+ combo` : `${r.cp}+ combo`);
	if (r.elite) out.push(es ? 'élite' : 'elite');
	if (r.lowMana) out.push(es ? 'poco maná' : 'low mana');
	if (r.group !== undefined) out.push(r.group ? (es ? 'grupo' : 'group') : es ? 'solo' : 'solo');
	if (r.noPet) out.push(es ? 'sin mascota' : 'no pet');
	if (r.stealth) out.push(es ? 'sigilo' : 'stealth');
	if (r.form !== undefined) out.push(es ? `forma ${r.form}` : `form ${r.form}`);
	const shown = ['spell', 'ooc', 'missing', 'dur', 'aoe', 'single', 'melee', 'cp', 'elite', 'lowMana', 'group', 'noPet', 'stealth', 'form', 'on'];
	const extra = Object.keys(r).filter((k) => !shown.includes(k)).length;
	if (extra) out.push(es ? `+${extra} avanzadas` : `+${extra} advanced`);
	return out.length ? out.join(' · ') : t.always;
}
