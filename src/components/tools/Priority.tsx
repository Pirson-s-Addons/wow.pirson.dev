// A rotation as a list: what goes first, why, and what these talents leave out.
import type { Rule } from '../../lib/rotations/code';
import type { ClassData } from '../../lib/rotations/data';
import { explain, fails, RACIAL, type Known, type Situation } from '../../lib/rotations/engine';
import { spellIcon, spellName } from './builds';
import { fmt, type Text } from './rotations.text';

interface Props {
	data: ClassData;
	t: Text;
	rules: Rule[];
	known: Known;
	form?: number;
	fight?: Situation; // lights the next one and dims the ones that cannot be used
	next?: number; // index in `rules`
}
export default function Priority({ data, t, rules, known, form, fight, next }: Props) {
	const name = (id: number) => spellName(data, id);
	const seen = new Set<string>();
	const rows = rules.flatMap((r, at) => {
		if (form !== undefined && r.form !== undefined && r.form !== form) return [];
		if (r.ifUnknown && known(r.ifUnknown as number)) return [];
		const why = explain(r, data.why, name).replace(data.why.UNTIL.replace('%s', r.ifUnknown ? name(r.ifUnknown as number) : ''), '').trim() || data.why.ALWAYS;
		if (seen.has(r.spell + why)) return [];
		seen.add(r.spell + why);
		const needs = [r.spell, r.has as number].find((id) => id && !known(id));
		return [{ r, at, why, needs }];
	});
	const locked = rows.filter((x) => x.needs);
	const part = (title: string, list: typeof rows, ordered: boolean) =>
		list.length > 0 && (
			<>
				<h3>{title}</h3>
				<ol className="rg-steps" data-ordered={ordered || undefined}>
					{list.map(({ r, at, why }) => (
						<li key={at} data-next={at === next || undefined} data-off={(fight && !!fails(r, fight, known)) || undefined} aria-current={at === next ? 'step' : undefined}>
							<img src={spellIcon(data, r.spell)} alt="" width="40" height="40" loading="lazy" />
							<div>
								<strong>{name(r.spell)}</strong>
								{data.talentOf[r.spell] && <span className="rg-tag">{t.talent}</span>}
								{RACIAL.has(r.spell) && <span className="rg-tag" data-plain>{t.racial}</span>}
								<p>{why}</p>
							</div>
						</li>
					))}
				</ol>
			</>
		);
	return (
		<>
			{part(t.before, rows.filter((x) => !x.needs && x.r.ooc), false)}
			{part(t.fight, rows.filter((x) => !x.needs && !x.r.ooc), true)}
			{locked.length > 0 && (
				<>
					<h3>{t.without}</h3>
					<ul className="rg-locked">
						{locked.map(({ r, at, needs }) => {
							const [tree, i] = data.talentOf[needs!];
							return (
								<li key={at}>
									<img src={spellIcon(data, r.spell)} alt="" width="28" height="28" loading="lazy" />
									<span>
										{name(r.spell)} <small>{fmt(t.needs, fmt(t.needsRank, data.trees[tree][i].name, data.specs[tree].name))}</small>
									</span>
								</li>
							);
						})}
					</ul>
				</>
			)}
		</>
	);
}
