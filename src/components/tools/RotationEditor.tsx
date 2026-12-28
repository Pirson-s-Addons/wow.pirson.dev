// The editor of a rotation: order, conditions, and the share code the addon imports (src/lib/rotations/code.ts).
import { useState } from 'react';
import { TYPES, encode, decode, type Rule, type Value } from '../../lib/rotations/code';
import type { ClassData, Lang } from '../../lib/rotations/data';
import { explain } from '../../lib/rotations/engine';
import { copy, spellIcon, spellName, toolUrl } from './builds';
import { fmt, T, type Text } from './rotations.text';

export type Draft = { name: string; rules: Rule[] };
const GROUPS: Record<keyof Text['groups'], (keyof Text['fields'])[]> = {
	effect: ['missing', 'dur', 'on', 'stacksBelow', 'max'],
	enemy: ['aoe', 'single', 'elite', 'melee'],
	me: ['ooc', 'cp', 'lowMana', 'group', 'noPet', 'stealth', 'noImbue'],
	other: ['has', 'hasStacks', 'aura', 'ifUnknown', 'form', 'notForm'],
};
const plain = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

interface Props {
	lang: Lang;
	data: ClassData;
	spec: number;
	draft: Draft;
	keep: (d: Draft | undefined, where?: string) => void;
	played: (Draft & { who: string })[]; // this tree's, brought from the game
	openSpec: (spec: number) => void;
}
export default function RotationEditor({ lang, data, spec, draft, keep, played, openSpec }: Props) {
	const t = T[lang];
	const [sel, setSel] = useState<number | null>(null);
	const [asking, setAsking] = useState(false);
	const [paste, setPaste] = useState('');
	const [msg, setMsg] = useState<{ text: string; bad?: boolean; link?: string } | null>(null);
	const [copied, setCopied] = useState(false);
	const [drag, setDrag] = useState<number | null>(null);
	const [find, setFind] = useState('');
	const [addId, setAddId] = useState('');

	const { rules } = draft;
	const name = (id: number) => spellName(data, id);
	const code = encode(data.cls, spec + 1, draft.name, rules);
	const check = rules.length ? decode(code) : { error: 'empty' as const };
	const setRules = (r: Rule[]) => keep({ ...draft, rules: r });
	const rule = sel !== null ? rules[sel] : undefined;
	const spells = [...new Set([...data.specs.flatMap((s) => s.rules), ...data.heals].map((r) => r.spell))]
		.filter((id) => plain(name(id)).includes(plain(find)))
		.sort((a, b) => name(a).localeCompare(name(b), lang));

	const move = (from: number, to: number) => {
		if (to < 0 || to >= rules.length || from === to) return;
		setRules(rules.toSpliced(from, 1).toSpliced(to, 0, rules[from]));
		setSel(to);
		setMsg({ text: fmt(t.moved, name(rules[from].spell), to + 1, rules.length) });
	};
	const setField = (key: string, v: Value | undefined) => {
		const { [key]: _, ...rest } = rule!;
		setRules(rules.with(sel!, (v === undefined ? rest : { ...rest, [key]: v }) as Rule));
	};
	const add = (id: number) => {
		if (!(id > 0 && id < 1e8)) return;
		setRules([...rules, { spell: id }]);
		setSel(rules.length);
	};
	const open = () => {
		const d = decode(paste);
		if ('error' in d) return setMsg({ text: fmt(t.err[d.error], d.rule ?? 0), bad: true });
		const where = `${d.class}:${d.spec}`;
		if (!/^(WARRIOR|PALADIN|HUNTER|ROGUE|PRIEST|SHAMAN|MAGE|WARLOCK|DRUID)$/.test(d.class)) return setMsg({ text: t.err.format, bad: true });
		keep({ name: d.name, rules: d.rules }, where);
		setPaste('');
		setSel(null);
		if (d.class === data.cls && d.spec !== spec + 1) openSpec(d.spec - 1);
		setMsg({ text: fmt(t.openedCode, d.name, d.rules.length), link: d.class === data.cls ? undefined : toolUrl(lang, 'rotations', d.class.toLowerCase(), `?s=${d.spec}#edit`) });
	};

	return (
		<div className="rg-editor">
			<p className="rg-help">{t.editHelp}</p>
			<div className="rg-pick">
				<label>
					{t.profile}
					<input value={draft.name} maxLength={64} onChange={(e) => keep({ ...draft, name: e.target.value.replace(/[|:;\r\n]/g, '') })} />
				</label>
				{/* asked on the page: the draft is lost */}
				{asking ? (
					<span className="rg-ask" role="group" aria-label={t.resetAsk}>
						{t.resetAsk}
						<button type="button" autoFocus onClick={() => (keep(undefined), setSel(null), setAsking(false))}>{t.yes}</button>
						<button type="button" onClick={() => setAsking(false)}>{t.no}</button>
					</span>
				) : (
					<button type="button" onClick={() => setAsking(true)}>{t.resetRot}</button>
				)}
			</div>
			{played.length > 0 && (
				<div className="rg-pick" role="group" aria-label={t.played}>
					<b>{t.played}</b>
					{played.map((r, i) => (
						<button key={i} type="button" onClick={() => (keep({ name: r.name, rules: r.rules }), setSel(null), setMsg({ text: fmt(t.openedCode, r.name, r.rules.length) }))}>
							{r.name} <small>{r.who}</small>
						</button>
					))}
				</div>
			)}
			<details className="rg-fold">
				<summary>{t.import}</summary>
				<p className="rg-help"><a href={`${lang === 'es' ? '/es' : ''}/tools/import/`}>{t.files}</a></p>
				<textarea value={paste} placeholder={`RG1:${data.cls}:${spec + 1}:…`} rows={3} onChange={(e) => setPaste(e.target.value)} aria-label={t.import} />
				<button type="button" onClick={open}>{t.load}</button>
			</details>
			<p className="rg-msg" role="status" data-bad={msg?.bad || undefined}>{msg?.text} {msg?.link && <a href={msg.link}>{t.goClass}</a>}</p>

			<div className="rg-cols">
				<section aria-labelledby="rg-rules">
					<h2 id="rg-rules">{t.priority}</h2>
					{rules.length === 0 && <p className="rg-help">{t.noSpells}</p>}
					<ol className="rg-rules">
						{rules.map((r, i) => (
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
								<button type="button" className="rg-rule" onClick={() => setSel(sel === i ? null : i)} aria-expanded={sel === i}>
									<img src={spellIcon(data, r.spell)} alt="" width="36" height="36" loading="lazy" />
									<span>
										<strong>{name(r.spell)}</strong>
										<small>{explain(r, data.why, name)}</small>
									</span>
								</button>
								<span className="rg-tools">
									<button type="button" onClick={() => move(i, i - 1)} disabled={i === 0} aria-label={`${t.up}: ${name(r.spell)}`}>▲</button>
									<button type="button" onClick={() => move(i, i + 1)} disabled={i === rules.length - 1} aria-label={`${t.down}: ${name(r.spell)}`}>▼</button>
									<button type="button" onClick={() => (setRules(rules.toSpliced(i, 1)), setSel(null))} aria-label={`${t.removeSpell}: ${name(r.spell)}`}>✕</button>
								</span>
								{sel === i && (
									<div className="rg-when">
										<h3>{t.when}</h3>
										{(Object.keys(GROUPS) as (keyof typeof GROUPS)[]).map((g) => (
											<details key={g} open={g !== 'other' || GROUPS.other.some((k) => r[k] !== undefined)}>
												<summary>{t.groups[g]}</summary>
												<div className="rg-fields">
													{GROUPS[g].map((k) => <Field key={`${i}-${k}`} k={k} v={r[k]} t={t} set={(v) => setField(k, v)} />)}
												</div>
											</details>
										))}
									</div>
								)}
							</li>
						))}
					</ol>
				</section>
				<aside>
					<section aria-labelledby="rg-add">
						<h2 id="rg-add">{t.addSpell}</h2>
						<input type="search" value={find} placeholder={t.find} aria-label={t.find} onChange={(e) => setFind(e.target.value)} />
						<ul className="rg-spells">
							{spells.map((id) => (
								<li key={id}><button type="button" onClick={() => add(id)}><img src={spellIcon(data, id)} alt="" width="28" height="28" loading="lazy" />{name(id)}</button></li>
							))}
						</ul>
						{spells.length === 0 && <p className="rg-help">{t.noMatch}</p>}
						<div className="rg-pick">
							<label>
								{t.addId}
								<input inputMode="numeric" value={addId} onChange={(e) => setAddId(e.target.value.replace(/\D/g, ''))} />
							</label>
							<button type="button" onClick={() => (add(+addId), setAddId(''))} disabled={!addId}>{t.addBtn}</button>
						</div>
					</section>
					<section aria-labelledby="rg-code">
						<h2 id="rg-code">{t.code}</h2>
						{'error' in check ? (
							<p className="rg-msg" data-bad>{fmt(t.invalid, fmt(t.err[check.error], check.rule ?? 0))}</p>
						) : (
							<>
								<textarea readOnly value={code} rows={4} onFocus={(e) => e.target.select()} aria-label={t.code} />
								<button type="button" className="rg-gold" onClick={async () => { if (await copy(code)) { setCopied(true); setTimeout(() => setCopied(false), 1500); } else setMsg({ text: t.copyFail, bad: true }); }}>
									{copied ? t.copied : t.copyCode}
								</button>
							</>
						)}
						<p className="rg-help">{t.codeHelp} {t.draft}</p>
					</section>
				</aside>
			</div>
		</div>
	);
}

// one condition by its type: number, yes/no/any, enemy/you, or its own effect / a list of ids
function Field({ k, v, t, set }: { k: keyof Text['fields']; v: Value | undefined; t: Text; set: (v: Value | undefined) => void }) {
	const kind = TYPES[k];
	const label = t.fields[k];
	const select = (value: string, options: [string, string][], change: (v: string) => void) => (
		<select value={value} onChange={(e) => change(e.target.value)}>
			{options.map(([o, text]) => <option key={o} value={o}>{text}</option>)}
		</select>
	);
	return (
		<label data-on={v !== undefined || undefined}>
			{label}
			{kind === 'n' && (
				<input
					type="number"
					min={0}
					step="any"
					value={v === undefined ? '' : String(v)}
					onChange={(e) => {
						const n = e.target.value === '' ? undefined : Number(e.target.value);
						set(n !== undefined && n >= 0 && n < 1e8 ? n : undefined);
					}}
				/>
			)}
			{kind === 'b' && select(v === undefined ? '' : v ? 'y' : 'n', [['', t.any], ['y', t.yes], ['n', t.no]], (x) => set(x === '' ? undefined : x === 'y'))}
			{kind === 's' && select((v as string) ?? '', [['', t.target], ['player', t.player]], (x) => set(x || undefined))}
			{kind === 'l' && select(v === true ? 'y' : Array.isArray(v) ? 'l' : '', [['', t.always], ['y', t.missingYes], ['l', t.missingList]], (x) => set(x === 'y' ? true : x === 'l' ? [] : undefined))}
			{Array.isArray(v) && (
				<input
					aria-label={t.missingList}
					defaultValue={v.join('/')}
					placeholder="168/7302"
					onChange={(e) => set(e.target.value.split('/').map((x) => x.trim()).filter((x) => /^\d+$/.test(x)).map(Number))}
				/>
			)}
		</label>
	);
}
