// A class's rotations: pick tree, build and form; a dummy to try them on; the list in order; the action bars; the
// talents behind it, and an editor for the visitor's own.
import { useEffect, useMemo, useState } from 'react';
import type { Rule } from '../../lib/rotations/code';
import type { ClassData, Lang } from '../../lib/rotations/data';
import { bars, CALM, forms, FORM_SPELL, next, RACIAL, type Situation } from '../../lib/rotations/engine';
import { fromSteps, toSteps } from '../../lib/rotations/talents';
import { icon, knownWith, spellIcon, spellName, split, toolUrl, useBuilds } from './builds';
import Priority from './Priority';
import RotationEditor, { type Draft } from './RotationEditor';
import Trainer from './Trainer';
import { fmt, T } from './rotations.text';

const DRAFTS = 'rg-drafts';
// a fight with nothing special: at your distance
const calm = (cls: string, spec: number, form: number | undefined): Situation => ({
	...CALM, form: form ?? 0,
	melee: ['WARRIOR', 'ROGUE', 'PALADIN'].includes(cls) || (cls === 'SHAMAN' && spec === 1) || form === 1 || form === 5,
});

export default function Rotations({ lang, data }: { lang: Lang; data: ClassData }) {
	const t = T[lang];
	const { spec, build, ranks, points, query, own, played, choose, set, official } = useBuilds(data);
	const [editing, setEditing] = useState(false);
	const [drafts, setDrafts] = useState<Record<string, Draft>>({});
	const [form, setForm] = useState<number | undefined>(() => forms(data.specs[0].rules, data.heals)[0]);
	const [fight, setFight] = useState<Situation>(() => calm(data.cls, 0, form));
	const [quiz, setQuiz] = useState(false);

	const at = `${data.cls}:${spec + 1}`;
	const own_ = drafts[at];
	const recommended = data.specs[spec];
	const rules: Rule[] = editing ? (own_?.rules ?? recommended.rules) : recommended.rules;
	const known = useMemo(() => knownWith(data, ranks), [data, ranks]);
	const list = forms(rules, data.heals);
	const here = list.includes(form) ? form : list[0];

	useEffect(() => {
		try {
			setDrafts(JSON.parse(localStorage.getItem(DRAFTS) ?? '{}') ?? {});
		} catch {}
		if (location.hash === '#edit') setEditing(true);
	}, []);
	// another tree starts in its own form, with a calm fight
	useEffect(() => {
		const f = forms(recommended.rules, data.heals)[0];
		setForm(f);
		setFight(calm(data.cls, spec, f));
	}, [spec]);
	const keep = (d: Draft | undefined, where = at) => {
		const all = { ...drafts };
		if (d) all[where] = d;
		else delete all[where];
		setDrafts(all);
		localStorage.setItem(DRAFTS, JSON.stringify(all));
	};
	// a cast that changes form changes the page's too
	const go = (s: Situation) => {
		setFight(s);
		if (list.includes(s.form)) setForm(s.form);
	};
	const pickForm = (f: number | undefined) => {
		setForm(f);
		setFight(calm(data.cls, spec, f));
	};

	const name = (id: number) => spellName(data, id);
	const say = (text: string) =>
		text.split(/\{(\d+)\}/).map((p, k) =>
			k % 2 ? (
				<span key={k} className="rg-spell">
					<img src={spellIcon(data, +p)} alt="" width="20" height="20" />
					{name(+p)}
				</span>
			) : (
				p
			),
		);
	const mine = own.filter((o) => o.spec === spec + 1);
	const same = (o: (typeof own)[number]) => build === null && JSON.stringify(o.order) === JSON.stringify(toSteps(data.trees, points));
	const chosen = build !== null ? String(build) : (() => { const k = mine.findIndex(same); return k < 0 ? 'link' : `m${k}`; })();
	// racials: only if the visitor says theirs has one
	const rows = bars(rules, data.heals, (id) => known(id) && (fight.racial || !RACIAL.has(id)), here);

	return (
		<>
			<div className="rg-specs" role="group" aria-label={t.trees}>
				{data.specs.map((s, i) => (
					<button key={i} type="button" aria-pressed={i === spec} onClick={() => choose(i, 0)}>
						<img src={icon(s.icon)} alt="" width="44" height="44" />
						{s.name}
					</button>
				))}
			</div>

			<div className="rg-pick">
				<label>
					{t.build}
					<select
						value={chosen}
						onChange={(e) => {
							const v = e.target.value;
							if (v[0] === 'm') set(fromSteps(data.trees, mine[+v.slice(1)].order), spec);
							else if (v !== 'link') choose(spec, +v);
						}}
					>
						{chosen === 'link' && <option value="link">{t.yours}</option>}
						<optgroup label={t.builds}>
							{recommended.builds.map((b, i) => <option key={i} value={i}>{b.name}</option>)}
						</optgroup>
						{mine.length > 0 && <optgroup label={t.mine}>{mine.map((b, i) => <option key={i} value={`m${i}`}>{b.name}</option>)}</optgroup>}
					</select>
				</label>
				<a className="rg-link" href={toolUrl(lang, 'talents', data.slug, query)}>
					<b>{split(ranks)}</b> {t.openCalc}
				</a>
				{list.length > 1 && (
					<div className="rg-switch" role="group" aria-label={t.form}>
						{list.map((f) => (
							<button key={f} type="button" aria-pressed={f === here} onClick={() => pickForm(f)}>
								{f ? name(FORM_SPELL[f]) : t.noForm}
							</button>
						))}
					</div>
				)}
				<div className="rg-switch rg-mode" role="group" aria-label={t.priority}>
					<button type="button" aria-pressed={!editing} onClick={() => setEditing(false)}>{t.learn}</button>
					<button type="button" aria-pressed={editing} onClick={() => setEditing(true)}>{t.edit}</button>
				</div>
			</div>

			{!editing && (
				<section className="rg-how" aria-labelledby="rg-how">
					<h2 id="rg-how">{t.how}</h2>
					<p>{say(recommended.guide)}</p>
					{recommended.solo && <p className="rg-help">{fmt(t.solo, recommended.solo)}</p>}
				</section>
			)}

			<Trainer data={data} t={t} rules={rules} known={known} form={here} id={`${at}${here ?? ''}`} fight={fight} setFight={go} restart={() => setFight(calm(data.cls, spec, here))} quiz={quiz} setQuiz={setQuiz} />

			{editing ? (
				<RotationEditor lang={lang} data={data} spec={spec} draft={own_ ?? { name: recommended.name, rules: recommended.rules }} keep={keep} played={played.filter((r) => r.spec === spec + 1)} openSpec={(s) => choose(s, 0)} />
			) : (
				<div className="rg-cols">
					<section aria-labelledby="rg-priority">
						<h2 id="rg-priority">{t.priority}</h2>
						<p className="rg-help">{t.priorityHelp}</p>
						<Priority data={data} t={t} rules={rules} known={known} form={here} fight={quiz ? undefined : fight} next={quiz ? undefined : next(rules, fight, known)} />
					</section>
					<aside>
						<section aria-labelledby="rg-bars">
							<h2 id="rg-bars">{t.bars}</h2>
							{rows.map((bar, i) => (
								<div key={i} className="rg-mini">
									<h3>{i ? fmt(t.barN, i + 1) : t.bar1}</h3>
									<ol>
										{bar.map((id) => (
											<li key={id} title={name(id)}><img src={spellIcon(data, id)} alt={name(id)} width="40" height="40" loading="lazy" /></li>
										))}
									</ol>
								</div>
							))}
						</section>
						<section aria-labelledby="rg-heals">
							<h2 id="rg-heals">{t.heals}</h2>
							<Heals data={data} rules={data.heals.filter((r) => known(r.spell) && (r.form === undefined || r.form === here) && !(r.ifUnknown && known(r.ifUnknown as number)))} />
						</section>
					</aside>
				</div>
			)}
		</>
	);
}

function Heals({ data, rules }: { data: ClassData; rules: Rule[] }) {
	return (
		<ol className="rg-heals">
			{rules.map((r, i) => (
				<li key={i}>
					<img src={spellIcon(data, r.spell)} alt="" width="28" height="28" loading="lazy" />
					{spellName(data, r.spell)}
				</li>
			))}
		</ol>
	);
}
