// The training dummy: a fight drawn like the game's (you, your effects, the enemy and its effects) and your action bar.
// Explore: the visitor sets the fight and the next spell lights up, as the addon does. Test: a random fight, and the
// visitor presses. The answers come from the addon's own engine (src/lib/rotations/engine.ts).
import { useEffect, useRef, useState } from 'react';
import type { Rule } from '../../lib/rotations/code';
import type { ClassData } from '../../lib/rotations/data';
import { auraKey, bars, CALM, cast, explain, fails, next, question, RACIAL, usable, type Known, type Situation } from '../../lib/rotations/engine';
import { spellIcon, spellName } from './builds';
import { fmt, type Text } from './rotations.text';

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '-', '='];
const BOSS = '/atlas/portraits/8570.webp';
const FOE = '/atlas/portraits/1269.webp';

interface Props {
	data: ClassData;
	t: Text;
	rules: Rule[];
	known: Known;
	form?: number;
	id: string; // one record a rotation
	fight: Situation;
	setFight: (s: Situation) => void;
	restart: () => void;
	quiz: boolean;
	setQuiz: (on: boolean) => void;
}
export default function Trainer({ data, t, rules, known, form, id, fight, setFight, restart, quiz, setQuiz }: Props) {
	const name = (spell: number) => spellName(data, spell);
	const [asked, setAsked] = useState<{ s: Situation; at: number } | null>(null);
	const [pressed, setPressed] = useState<number | null>(null);
	const [streak, setStreak] = useState(0);
	const [best, setBest] = useState(0);
	const recent = useRef<number[]>([]);
	const bar = useRef<HTMLDivElement>(null);
	const nextButton = useRef<HTMLButtonElement>(null);

	const mine = rules.filter((r) => !r.ooc && (r.form === undefined || r.form === form));
	// the bar has what is pressed in a fight; buffs of before the fight only while out of it
	const shown = fight.combat || quiz ? mine : rules.filter((r) => r.ooc && (r.form === undefined || r.form === form));
	const buttons = bars(shown.filter((r) => usable(r, quiz ? CALM : fight, known)), [], known, form).flat();
	const s = quiz && asked ? asked.s : fight;
	const at = quiz ? (asked?.at ?? -1) : next(rules, fight, known);
	const answer = at < 0 ? null : rules[at].spell;

	const ask = () => {
		const q = question(rules, known, form ?? 0, recent.current);
		if (q) recent.current = [...recent.current, rules[q.at].spell].slice(-6);
		setAsked(q);
		setPressed(null);
	};
	// another rotation: another set of questions
	useEffect(() => {
		recent.current = [];
		setStreak(0);
		setBest(Number(localStorage.getItem(`pa-best:${id}`)) || 0);
		if (quiz) ask();
	}, [id, quiz, form, rules]);

	const press = (spell: number) => {
		if (!quiz) return setFight({ ...fight, busy: fight.busy.includes(spell) ? fight.busy.filter((x) => x !== spell) : [...fight.busy, spell] });
		if (pressed !== null || answer === null) return;
		setPressed(spell);
		const n = spell === answer ? streak + 1 : 0;
		setStreak(n);
		if (n > best) {
			setBest(n);
			localStorage.setItem(`pa-best:${id}`, String(n));
		}
	};
	useEffect(() => {
		if (pressed !== null) nextButton.current?.focus({ preventScroll: true });
	}, [pressed]);

	// why the pressed one was not it: the best placed of its lines
	const verdict = () => {
		if (pressed === null || answer === null) return '';
		const reason = explain(rules[at], data.why, name);
		if (pressed === answer) return `${t.right} ${name(answer)}: ${reason}`;
		const lines = mine.filter((r) => r.spell === pressed && usable(r, CALM, known));
		const bad = lines.map((r) => ({ r, why: fails(r, s, known) }));
		const line = bad.find((x) => !x.why) ?? bad[0];
		const arg = line && ({ aoe: line.r.aoe, cp: line.r.cp, has: line.r.has && name(line.r.has as number), ifUnknown: line.r.ifUnknown && name(line.r.ifUnknown as number) } as Record<string, string | number>)[line.why ?? ''];
		const said = !line ? '' : fmt(t.wrongOne, name(pressed), line.why ? fmt(t.why[line.why], arg ?? '') : fmt(t.later, name(answer)));
		return `${fmt(t.wrong, name(answer))} ${reason} ${said}`;
	};

	const onKeyDown = (e: React.KeyboardEvent) => {
		const k = KEYS.indexOf(e.key);
		if (k < 0 || !buttons[k] || e.ctrlKey || e.metaKey || e.altKey) return;
		e.preventDefault();
		press(buttons[k]);
	};

	const auras = (unit: string) => Object.entries(s.auras).filter(([k]) => k.startsWith(`${unit}:`)).map(([k, n]) => [Number(k.split(':')[1]), n] as const);
	const stance = mine.find((r) => r.notForm !== undefined);
	const effects = (unit: string, more: { key: string; label: string; img?: string }[] = []) => (
		<ul className="rg-auras" aria-label={t.effects}>
			{auras(unit).map(([spell, n]) => (
				<li key={spell} title={name(spell)}>
					<img src={spellIcon(data, spell)} alt={name(spell)} width="30" height="30" />
					{n > 1 && <b>{n}</b>}
					<span>{name(spell)}</span>
				</li>
			))}
			{more.map((m) => (
				<li key={m.key}>
					{m.img && <img src={m.img} alt="" width="30" height="30" />}
					<span>{m.label}</span>
				</li>
			))}
		</ul>
	);
	const state = [
		...(stance && s.form === stance.notForm ? [{ key: 'form', label: name(stance.spell), img: spellIcon(data, stance.spell) }] : []),
		...(uses(mine, 'cp') ? [{ key: 'cp', label: `${t.cp}: ${s.cp}` }] : []),
		...(s.stealth ? [{ key: 'stealth', label: t.stealth }] : []),
		...(s.lowMana && uses(mine, 'lowMana') ? [{ key: 'mana', label: t.lowMana }] : []),
		...(s.group && uses(mine, 'group') ? [{ key: 'group', label: t.group }] : []),
	];

	return (
		<section className="rg-dummy" aria-labelledby="rg-train">
			<header>
				<h2 id="rg-train">{t.train}</h2>
				<div className="rg-switch" role="group" aria-label={t.train}>
					<button type="button" aria-pressed={!quiz} onClick={() => setQuiz(false)}>{t.explore}</button>
					<button type="button" aria-pressed={quiz} onClick={() => { setQuiz(true); bar.current?.scrollIntoView({ block: 'center' }); bar.current?.focus({ preventScroll: true }); }}>{t.quiz}</button>
				</div>
				{quiz && (
					<p className="rg-score">
						<b key={streak}>{fmt(t.streak, streak)}</b> {fmt(t.best, best)}
					</p>
				)}
			</header>
			<div className="rg-scene" data-far={!s.melee || undefined} data-boss={s.elite || undefined}>
				<div className="rg-unit">
					<img className="rg-face" src={data.icon} alt="" width="72" height="72" />
					<div>
						<strong>{t.you}</strong>
						{effects('player', state)}
					</div>
				</div>
				<p className="rg-gap">{s.combat ? (s.melee ? t.near : t.far) : t.before}</p>
				{s.combat && (
					<div className="rg-unit rg-foe">
						<span className="rg-faces">
							{Array.from({ length: Math.min(s.enemies, 3) }, (_, k) => (
								<img key={k} className="rg-face" src={k ? FOE : s.elite ? BOSS : FOE} alt="" width="72" height="72" />
							)).reverse()}
						</span>
						<div>
							<strong>
								{s.elite ? t.boss : t.foe}
								{s.enemies > 1 && ` ${fmt(t.and, s.enemies - 1)}`}
							</strong>
							{effects('target')}
						</div>
					</div>
				)}
			</div>

			{/* the keys work while the focus is in here, so they never get in the way of the page */}
			<div className="rg-actionbar" ref={bar} role="group" aria-label={t.quiz} tabIndex={-1} onKeyDown={onKeyDown}>
				{buttons.map((spell, k) => {
					const busy = s.busy.includes(spell);
					const mark = quiz ? pressed !== null && (spell === answer ? 'yes' : spell === pressed ? 'no' : undefined) : spell === answer ? 'next' : undefined;
					return (
						<button
							key={spell}
							type="button"
							data-busy={busy || undefined}
							data-mark={mark || undefined}
							aria-pressed={quiz ? undefined : busy}
							aria-label={`${name(spell)}${busy ? `, ${t.why.busy}` : ''}`}
							title={name(spell)}
							onClick={() => press(spell)}
						>
							<img src={spellIcon(data, spell)} alt="" width="56" height="56" />
							{KEYS[k] && <kbd aria-hidden="true">{KEYS[k]}</kbd>}
							<span aria-hidden="true">{name(spell)}</span>
						</button>
					);
				})}
			</div>

			<div className="rg-say">
				<p role="status" data-good={(quiz && pressed !== null && pressed === answer) || undefined} data-bad={(quiz && pressed !== null && pressed !== answer) || undefined}>
					{quiz ? (asked ? verdict() || t.quizHelp : t.noQuiz) : answer === null ? t.nothing : <><strong>{fmt(t.now, name(answer))}</strong> {explain(rules[at], data.why, name)}</>}
				</p>
				{quiz
					? pressed !== null && <button type="button" className="rg-gold" ref={nextButton} onClick={() => { ask(); bar.current?.focus({ preventScroll: true }); }}>{t.nextOne}</button>
					: (
						<>
							{answer !== null && <button type="button" className="rg-gold" onClick={() => setFight(cast(rules, at, fight))}>{t.cast}</button>}
							<button type="button" onClick={restart}>{t.restart}</button>
						</>
					)}
			</div>
			{!quiz && (
				<>
					<Controls data={data} t={t} rules={rules} mine={mine} known={known} fight={fight} setFight={setFight} />
					<p className="rg-help">{t.exploreHelp}</p>
				</>
			)}
		</section>
	);
}

const uses = (rules: Rule[], key: string) => rules.some((r) => r[key] !== undefined);

// Only the switches this rotation looks at
function Controls({ data, t, rules, mine, known, fight, setFight }: { data: ClassData; t: Text; rules: Rule[]; mine: Rule[]; known: Known; fight: Situation; setFight: (s: Situation) => void }) {
	const name = (spell: number) => spellName(data, spell);
	const list = mine.filter((r) => usable(r, { ...fight, racial: true }, known));
	const set = (change: Partial<Situation>) => setFight({ ...fight, ...change });
	const aura = (key: string, n: number) => {
		const auras = { ...fight.auras };
		if (n) auras[key] = n;
		else delete auras[key];
		set({ auras });
	};
	const toggle = (label: string, on: boolean, change: () => void, img?: number) => (
		<button key={label + img} type="button" className="rg-toggle" aria-pressed={on} onClick={change}>
			{img && <img src={spellIcon(data, img)} alt="" width="22" height="22" />}
			{label}
		</button>
	);
	const step = (label: string, value: number, from: number, to: number, change: (n: number) => void) => (
		<span key={label} className="rg-count" role="group" aria-label={label}>
			{label}
			<button type="button" aria-label={`${label}: ${value - 1}`} disabled={value <= from} onClick={() => change(value - 1)}>−</button>
			<output>{value}</output>
			<button type="button" aria-label={`${label}: ${value + 1}`} disabled={value >= to} onClick={() => change(value + 1)}>+</button>
		</span>
	);
	const procs = [...new Map(list.filter((r) => r.has).map((r) => [r.has as number, (r.hasStacks as number) ?? 1]))];
	const stance = list.find((r) => r.notForm !== undefined);
	return (
		<div className="rg-controls">
			{rules.some((r) => r.ooc) && toggle(t.combat, fight.combat, () => set({ combat: !fight.combat, busy: [] }))}
			{fight.combat && (
				<>
					{(uses(list, 'aoe') || uses(list, 'single')) && step(t.enemies, fight.enemies, 1, 8, (enemies) => set({ enemies }))}
					{uses(list, 'elite') && toggle(t.elite, fight.elite, () => set({ elite: !fight.elite }))}
					{uses(list, 'melee') && toggle(t.melee, fight.melee, () => set({ melee: !fight.melee }))}
					{uses(list, 'cp') && step(t.cp, fight.cp, 0, 5, (cp) => set({ cp }))}
					{uses(list, 'stealth') && toggle(t.stealth, fight.stealth, () => set({ stealth: !fight.stealth }))}
					{uses(list, 'lowMana') && toggle(t.lowMana, fight.lowMana, () => set({ lowMana: !fight.lowMana }))}
				</>
			)}
			{uses(rules, 'group') && toggle(t.group, fight.group, () => set({ group: !fight.group }))}
			{uses(rules, 'noPet') && toggle(t.pet, fight.pet, () => set({ pet: !fight.pet }))}
			{!fight.combat && uses(rules, 'noImbue') && toggle(t.imbued, fight.imbued, () => set({ imbued: !fight.imbued }))}
			{fight.combat && list.some((r) => RACIAL.has(r.spell)) && toggle(t.racialOn, fight.racial, () => set({ racial: !fight.racial }))}
			{stance && toggle(fmt(t.stance, name(stance.spell)), fight.form === stance.notForm, () => set({ form: fight.form === stance.notForm ? 0 : (stance.notForm as number) }), stance.spell)}
			{fight.combat && procs.map(([proc, n]) => (n > 1 ? step(name(proc), fight.auras[`player:${proc}`] ?? 0, 0, n, (v) => aura(`player:${proc}`, v)) : toggle(name(proc), !!fight.auras[`player:${proc}`], () => aura(`player:${proc}`, fight.auras[`player:${proc}`] ? 0 : 1), proc)))}
			{/* what a cast leaves can also be taken off by hand */}
			{list.filter((r, i) => (r.missing === true || r.stacksBelow) && !procs.some(([p]) => p === r.aura) && list.findIndex((x) => auraKey(x) === auraKey(r)) === i && fight.combat).map((r) =>
				r.stacksBelow
					? step(name((r.aura as number) ?? r.spell), fight.auras[auraKey(r)] ?? 0, 0, r.stacksBelow as number, (n) => aura(auraKey(r), n))
					: toggle(name(r.spell), !!fight.auras[auraKey(r)], () => aura(auraKey(r), fight.auras[auraKey(r)] ? 0 : 1), r.spell),
			)}
		</div>
	);
}
