// The talent calculator: three trees with Rotation Guide's builds above each, the tree at any level, what to take at
// each one, the rotation those points give, and the ways to take the build into the game.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { ClassData, Lang } from '../../lib/rotations/data';
import { forms } from '../../lib/rotations/engine';
import { add, FIRST_LEVEL, fromSteps, fromWowhead, lock, mainTree, parse, pieces, POINTS, ranksOf, remove, settle, shareText, sum, toSteps, toWowhead, type Point } from '../../lib/rotations/talents';
import { copy, icon, knownWith, same, spellName, split, toolUrl, useBuilds } from './builds';
import Priority from './Priority';
import { fmt, T } from './rotations.text';

type Spot = { t: number; i: number };

export default function Talents({ lang, data }: { lang: Lang; data: ClassData }) {
	const t = T[lang];
	const { trees, specs } = data;
	const { spec, build, points, own, save, official, choose, set, query } = useBuilds(data);
	const [at, setAt] = useState<number | null>(null); // points spent at the level being looked at; null: all of them
	const [past, setPast] = useState<Point[][]>([]);
	const [base, setBase] = useState<{ spec: number; build: number }>({ spec: 0, build: 0 });
	const [tip, setTip] = useState<(Spot & { touch: boolean }) | null>(null);
	const [tab, setTab] = useState(0); // the tree a phone shows
	const [playing, setPlaying] = useState(false);
	const [news, setNews] = useState('');
	const [myLevel, setMyLevel] = useState(0);

	const spent = Math.min(at ?? points.length, points.length);
	const ranks = useMemo(() => ranksOf(trees, points.slice(0, spent)), [trees, points, spent]);
	const total = useMemo(() => ranksOf(trees, points), [trees, points]);
	const steps = useMemo(() => toSteps(trees, points), [trees, points]);
	const level = FIRST_LEVEL - 1 + spent;
	const upcoming = points[spent];

	useEffect(() => setMyLevel(Number(localStorage.getItem('pa-level')) || 0), []);
	useEffect(() => {
		if (build !== null) setBase({ spec, build });
	}, [spec, build]);
	useEffect(() => setTab(spec), [spec]);
	useEffect(() => {
		if (!playing) return;
		if (spent >= points.length) return (setPlaying(false), setAt(null));
		const timer = setTimeout(() => setAt(spent + 1), 110);
		return () => clearTimeout(timer);
	}, [playing, spent, points.length]);

	const known = useMemo(() => knownWith(data, ranks), [data, ranks]);
	const main = build === null && points.length ? mainTree(trees, points) : spec;
	const rotation = specs[main];

	const change = (to: Point[], where: number | null = null) => {
		const before = knownWith(data, total);
		const after = knownWith(data, ranksOf(trees, to));
		const spells = [...new Set(specs[main].rules.map((r) => r.spell))];
		const names = (list: number[]) => new Intl.ListFormat(lang).format(list.map((id) => spellName(data, id)));
		const won = spells.filter((id) => after(id) && !before(id));
		const lost = spells.filter((id) => !after(id) && before(id));
		setNews(won.length ? fmt(t.gained, names(won)) : lost.length ? fmt(t.lost, names(lost)) : '');
		setPast((p) => [...p.slice(-99), points]);
		setPlaying(false);
		set(to);
		setAt(where);
	};
	const put = ({ t: tree, i }: Spot) => {
		const to = add(trees, points, tree, i, spent);
		if (to) change(to, spent < points.length ? spent + 1 : null);
	};
	const take = ({ t: tree, i }: Spot) => {
		const to = remove(trees, points, tree, i);
		if (to) change(to, at === null ? null : Math.min(spent, to.length));
		else if (total[tree][i]) setNews(t.held);
	};
	const pick = (s: number, b: number) => {
		choose(s, b);
		setAt(null);
		setPast([]);
		setNews('');
	};
	const from = official[base.spec][base.build];
	const moved = useMemo(() => {
		const a = ranksOf(trees, from);
		const more = total.flatMap((r, k) => r.map((n, i) => n - a[k][i]));
		return Math.max(sum(more.filter((n) => n > 0)), -sum(more.filter((n) => n < 0)));
	}, [trees, from, total]);

	const reason = ({ t: tree, i }: Spot) => {
		const why = lock(trees, ranks, tree, i);
		if (!why) return null;
		if (why.why === 'row') return fmt(t.lockRow, specs[tree].name, why.left);
		if (why.why === 'need') return fmt(t.lockNeed, trees[tree][why.talent].name);
		return why.why === 'max' ? t.lockMax : t.lockPoints;
	};
	const info = tip && <Info key={`${tip.t}-${tip.i}`} t={t} data={data} spot={tip} rank={ranks[tip.t][tip.i]} reason={reason(tip)} />;

	return (
		<>
			<div className="rg-tabs" role="group" aria-label={t.trees}>
				{specs.map((s, k) => (
					<button key={k} type="button" aria-pressed={k === tab} onClick={() => setTab(k)}>
						<img src={icon(s.icon)} alt="" width="32" height="32" />
						<span>{s.name}</span>
						<b>{sum(ranks[k])}</b>
					</button>
				))}
			</div>

			<div className="rg-calc">
				<div className="rg-trees">
					{specs.map((s, k) => (
						<section key={k} className="rg-tree" data-tab={k === tab || undefined} aria-labelledby={`rg-tree-${k}`} style={{ '--art': `url(${icon(s.icon)})` } as React.CSSProperties}>
							<header>
								<img src={icon(s.icon)} alt="" width="40" height="40" />
								<h2 id={`rg-tree-${k}`}>{s.name}</h2>
								<b aria-label={fmt(t.points, sum(ranks[k]))}>{sum(ranks[k])}</b>
							</header>
							<ul className="rg-builds" aria-label={`${t.builds}: ${s.name}`}>
								{s.builds.map((b, i) => (
									<li key={i}>
										<button type="button" aria-pressed={build === i && spec === k} onClick={() => pick(k, i)}>
											{b.name}
											<small>{split(ranksOf(trees, official[k][i]))}</small>
										</button>
									</li>
								))}
								{own.map((b, i) => b.spec === k + 1 && (
									<OwnBuild
										key={b.name}
										t={t}
										name={b.name}
										on={build === null && same(points, fromSteps(trees, b.order))}
										split={split(ranksOf(trees, fromSteps(trees, b.order)))}
										open={() => { change(fromSteps(trees, b.order)); set(fromSteps(trees, b.order), k); }}
										remove={() => (save(own.toSpliced(i, 1)), setNews(t.deleted))}
									/>
								))}
							</ul>
							<Tree data={data} t={t} k={k} ranks={ranks} upcoming={spent < points.length ? upcoming : undefined} put={put} take={take} tip={tip} setTip={setTip} />
						</section>
					))}
				</div>

				<div className="rg-ruler">
					<p className="rg-level">
						<strong>{spent ? fmt(t.level, level) : fmt(t.level, FIRST_LEVEL)}</strong>
						<span>{split(ranks)}, {fmt(t.free, POINTS - spent)}</span>
					</p>
					<div className="rg-slide">
						<label htmlFor="rg-level">{t.levelHelp}</label>
						<input
							id="rg-level"
							type="range"
							min={0}
							max={Math.max(points.length, 1)}
							value={spent}
							disabled={!points.length}
							aria-valuetext={fmt(t.levelText, level, spent)}
							style={{ '--slider-progress': `${(spent / Math.max(points.length, 1)) * 100}%` } as React.CSSProperties}
							onChange={(e) => (setPlaying(false), setAt(+e.target.value >= points.length ? null : +e.target.value))}
						/>
					</div>
					<div className="rg-buttons">
						<button type="button" className="rg-gold" disabled={!points.length} onClick={() => { if (!playing && spent >= points.length) setAt(0); setPlaying(!playing); }}>{playing ? t.pause : t.play}</button>
						{myLevel >= FIRST_LEVEL && <button type="button" disabled={myLevel - FIRST_LEVEL + 1 >= points.length} onClick={() => (setPlaying(false), setAt(myLevel - FIRST_LEVEL + 1))}>{fmt(t.myLevel, myLevel)}</button>}
						<button type="button" disabled={at === null} onClick={() => (setPlaying(false), setAt(null))}>{t.end}</button>
						<button type="button" disabled={!past.length} onClick={() => { set(past.at(-1)!); setPast(past.slice(0, -1)); setAt(null); setNews(''); }}>{t.undo}</button>
						<button type="button" disabled={!points.length} onClick={() => change([])}>{t.reset}</button>
					</div>
				</div>
			</div>
			<p className="rg-msg" role="status">{news}</p>
			{build === null && moved > 0 && points.length > 0 && (
				<p className="rg-help">
					{fmt(t.changed, specs[base.spec].builds[base.build].name, moved)} <button type="button" className="rg-text" onClick={() => pick(base.spec, base.build)}>{t.restore}</button>
				</p>
			)}
			{build !== null && points.length < POINTS && <p className="rg-help">{fmt(t.unfinished, POINTS - points.length)}</p>}
			<p className="rg-help rg-hints"><span>{t.hintMouse}</span> <span>{t.hintKeys}</span></p>

			<section className="rg-path" aria-labelledby="rg-path">
				<h2 id="rg-path">{t.path}</h2>
				<p className="rg-help">{steps.length ? t.pathHelp : t.empty}</p>
				<ol>
					{steps.map(([tree, id, rank], k) => {
						const x = trees[tree - 1].find((y) => y.id === id)!;
						const before = steps.slice(0, k).filter((s) => s[1] === id).at(-1)?.[2] ?? 0;
						const n = rank - before;
						const start = sum(steps.slice(0, k).map((s, j) => s[2] - (steps.slice(0, j).filter((y) => y[1] === s[1]).at(-1)?.[2] ?? 0)));
						const lv = [FIRST_LEVEL + start, FIRST_LEVEL + start + n - 1];
						return (
							<li key={k} data-done={start + n <= spent || undefined} data-tree={tree}>
								<button type="button" aria-current={start < spent && spent <= start + n ? 'step' : undefined} onClick={() => (setPlaying(false), setAt(start + n >= points.length ? null : start + n))}>
									<img src={icon(x.icon)} alt="" width="36" height="36" loading="lazy" />
									<span>
										<strong>{x.name}</strong>
										<small>{n > 1 ? fmt(t.levels, ...lv) : fmt(t.level, lv[0])}, {rank}/{x.max}</small>
									</span>
								</button>
							</li>
						);
					})}
				</ol>
			</section>

			<div className="rg-cols">
				<section aria-labelledby="rg-with">
					<h2 id="rg-with">{t.yourRotation}</h2>
					<p className="rg-help">{fmt(t.rotationOf, rotation.name)}</p>
					<a className="rg-gold" href={toolUrl(lang, 'rotations', data.slug, query.replace(/s=\d/, `s=${main + 1}`))}>{t.learnIt}</a>
					<Priority data={data} t={t} rules={rotation.rules} known={known} form={forms(rotation.rules)[0]} />
				</section>
				<Share lang={lang} data={data} points={points} name={build !== null ? specs[spec].builds[build].name : (own.find((b) => same(points, fromSteps(trees, b.order)))?.name ?? '')} main={main} own={own} save={save} open={(p, s) => (change(p), set(p, s))} />
			</div>
			{tip && <Floating spot={tip} close={() => setTip(null)}>{info}{tip.touch && (
				<div className="rg-buttons">
					<button type="button" disabled={!total[tip.t][tip.i]} onClick={() => take(tip)} aria-label={t.remove}>−</button>
					<button type="button" className="rg-gold" disabled={!!lock(trees, ranks, tip.t, tip.i)} onClick={() => put(tip)} aria-label={t.add}>+</button>
					<button type="button" onClick={() => setTip(null)}>{t.close}</button>
				</div>
			)}</Floating>}
		</>
	);
}

type Words = (typeof T)['en'];

// One tree: four columns by seven rows, a line to the talent each one needs. One stop for the Tab key; the arrows move.
function Tree({ data, t, k, ranks, upcoming, put, take, tip, setTip }: { data: ClassData; t: Words; k: number; ranks: number[][]; upcoming?: Point; put: (s: Spot) => void; take: (s: Spot) => void; tip: (Spot & { touch: boolean }) | null; setTip: (s: (Spot & { touch: boolean }) | null) => void }) {
	const tree = data.trees[k];
	const [here, setHere] = useState(0);
	const grid = useRef<HTMLDivElement>(null);
	const touch = useRef(false);
	const rows = Array.from({ length: 7 }, (_, row) => tree.map((x, i) => ({ x, i })).filter(({ x }) => x.row === row));

	const onKeyDown = (e: React.KeyboardEvent, i: number) => {
		if (e.ctrlKey || e.metaKey || e.altKey) return;
		if (['-', 'Backspace', 'Delete'].includes(e.key)) return e.preventDefault(), take({ t: k, i });
		if (e.key === '+') return e.preventDefault(), put({ t: k, i });
		if (e.key === 'Escape') return setTip(null);
		const [dx, dy] = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] } as Record<string, number[]>)[e.key] ?? [];
		if (dx === undefined) return;
		const a = tree[i];
		// the nearest that way: first in line with this one, then the least off to a side
		const to = tree
			.map((b, n) => ({ n, ahead: dx ? (b.col - a.col) * dx : (b.row - a.row) * dy, aside: Math.abs(dx ? b.row - a.row : b.col - a.col) }))
			.filter((c) => c.ahead > 0 && (dy || !c.aside))
			.sort((p, q) => Number(!!p.aside) - Number(!!q.aside) || p.ahead + 2 * p.aside - (q.ahead + 2 * q.aside))[0];
		if (!to) return; // the page scrolls
		e.preventDefault();
		setHere(to.n);
		const button = grid.current!.querySelector<HTMLElement>(`[data-i="${to.n}"]`)!;
		button.focus();
		button.scrollIntoView({ block: 'nearest', inline: 'nearest' });
	};
	const R = 0.33; // half an icon, in cells
	return (
		<div className="rg-grid" role="grid" aria-labelledby={`rg-tree-${k}`} ref={grid}>
			<svg viewBox="0 0 4 7" aria-hidden="true">
				{tree.map((x, i) => {
					if (x.need < 0) return null;
					const a = tree[x.need];
					const met = ranks[k][x.need] >= a.max;
					const [ax, ay, bx, by] = [a.col + 0.5, a.row + 0.5, x.col + 0.5, x.row + 0.5];
					const side = Math.sign(bx - ax);
					const line = ay === by ? `M${ax + side * R} ${ay}H${bx - side * (R + 0.08)}` : ax === bx ? `M${ax} ${ay + R}V${by - R - 0.08}` : `M${ax + side * R} ${ay}H${bx}V${by - R - 0.08}`;
					const head = ay === by ? `M${bx - side * R} ${by}l${-side * 0.12} -0.08v0.16z` : `M${bx} ${by - R}l-0.08 -0.12h0.16z`;
					return <g key={i} data-met={met || undefined}><path d={line} /><path d={head} className="head" /></g>;
				})}
			</svg>
			{rows.map((row, r) => (
				<div key={r} role="row">
					{row.map(({ x, i }) => {
						const rank = ranks[k][i];
						const why = lock(data.trees, ranks, k, i);
						const state = rank >= x.max ? 'max' : rank ? 'some' : why ? 'locked' : 'open';
						const spot = { t: k, i };
						const open = tip?.t === k && tip.i === i;
						return (
							<div key={i} role="gridcell" style={{ gridColumn: x.col + 1 }}>
								<button
									type="button"
									data-i={i}
									data-state={state}
									data-next={(upcoming?.[0] === k && upcoming[1] === i) || undefined}
									tabIndex={i === here ? 0 : -1}
									aria-label={`${x.name}. ${fmt(t.rank, rank, x.max)}`}
									aria-describedby={open ? 'rg-tip' : undefined}
									onPointerDown={(e) => { touch.current = e.pointerType !== 'mouse'; }}
									onClick={(e) => {
										setHere(i);
										// a finger has no hover: the first touch tells what it is, the next ones add
										if (touch.current && e.detail && !open) return setTip({ ...spot, touch: true });
										put(spot);
									}}
									onContextMenu={(e) => {
										e.preventDefault();
										if (!touch.current) take(spot);
									}}
									onPointerEnter={(e) => e.pointerType === 'mouse' && setTip({ ...spot, touch: false })}
									onPointerLeave={(e) => e.pointerType === 'mouse' && setTip(null)}
									onFocus={(e) => e.currentTarget.matches(':focus-visible') && setTip({ ...spot, touch: false })}
									onBlur={() => !touch.current && setTip(null)}
									onKeyDown={(e) => onKeyDown(e, i)}
								>
									<img src={icon(x.icon)} alt="" width="56" height="56" loading="lazy" draggable={false} />
									<b key={rank} aria-hidden="true">{rank}/{x.max}</b>
								</button>
							</div>
						);
					})}
				</div>
			))}
		</div>
	);
}

// What a talent does, with the value of each rank: the current one stands out
function Info({ t, data, spot, rank, reason }: { t: Words; data: ClassData; spot: Spot; rank: number; reason: string | null }) {
	const x = data.trees[spot.t][spot.i];
	return (
		<>
			<strong>{x.name}</strong>
			<small>{fmt(t.rank, rank, x.max)}</small>
			<p>
				{x.text
					? pieces(x.text).map((p, n) => (typeof p === 'string' ? p : <span key={n} className="rg-values">{p.map((v, r) => <span key={r} data-now={r === rank - 1 || undefined}>{v}</span>)}</span>))
					: t.noText}
			</p>
			{reason && <em data-max={rank >= x.max || undefined}>{reason}</em>}
		</>
	);
}

// The talent's tooltip: beside it with a mouse or the keyboard, at the bottom of the screen with a finger
function Floating({ spot, close, children }: { spot: Spot & { touch: boolean }; close: () => void; children: React.ReactNode }) {
	const box = useRef<HTMLDivElement>(null);
	useLayoutEffect(() => {
		const el = box.current!;
		if (spot.touch) return void el.removeAttribute('style');
		const a = document.querySelectorAll('.rg-tree')[spot.t].querySelector(`[data-i="${spot.i}"]`)!.getBoundingClientRect();
		const { offsetWidth: w, offsetHeight: h } = el;
		const x = a.right + 10 + w < document.documentElement.clientWidth ? a.right + 10 : a.left - 10 - w;
		el.style.left = `${Math.max(8, x)}px`;
		el.style.top = `${Math.max(8, Math.min(a.top - 8, innerHeight - h - 8))}px`;
	});
	useEffect(() => {
		const onScroll = () => !spot.touch && close();
		const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close();
		addEventListener('scroll', onScroll, { passive: true });
		addEventListener('keydown', onKey);
		return () => (removeEventListener('scroll', onScroll), removeEventListener('keydown', onKey));
	}, [spot]);
	return <div ref={box} id="rg-tip" className="rg-tip" data-touch={spot.touch || undefined} role={spot.touch ? 'group' : 'tooltip'}>{children}</div>;
}

function OwnBuild({ t, name, split, on, open, remove }: { t: Words; name: string; split: string; on: boolean; open: () => void; remove: () => void }) {
	const [asking, setAsking] = useState(false);
	if (asking)
		return (
			<li className="rg-ask" role="group" aria-label={fmt(t.delAsk, name)}>
				{fmt(t.delAsk, name)}
				<button type="button" autoFocus onClick={remove}>{t.yes}</button>
				<button type="button" onClick={() => setAsking(false)}>{t.no}</button>
			</li>
		);
	return (
		<li className="rg-own">
			<button type="button" aria-pressed={on} onClick={open}>
				{name}
				<small>{split}</small>
			</button>
			<button type="button" aria-label={fmt(t.del, name)} onClick={() => setAsking(true)}>✕</button>
		</li>
	);
}

function Share({ lang, data, points, name, main, own, save, open }: { lang: Lang; data: ClassData; points: Point[]; name: string; main: number; own: ReturnType<typeof useBuilds>['own']; save: ReturnType<typeof useBuilds>['save']; open: (p: Point[], spec: number) => void }) {
	const t = T[lang];
	const [title, setTitle] = useState('');
	const [msg, setMsg] = useState<{ text: string; bad?: boolean; link?: string } | null>(null);
	const [text, setText] = useState('');
	useEffect(() => setTitle(name), [name]);
	const label = title.trim() || t.yours;
	const body = points.length ? toWowhead(data.trees, points) : '';
	const give = async (what: string) => setMsg((await copy(what)) ? { text: t.copied } : { text: t.copyFail, bad: true });

	const load = (e: React.FormEvent) => {
		e.preventDefault();
		const read = parse(text);
		if (read && read.cls !== data.cls && /^(WARRIOR|PALADIN|HUNTER|ROGUE|PRIEST|SHAMAN|MAGE|WARLOCK|DRUID)$/.test(read.cls)) {
			const cls = document.querySelector(`.icon-bar a[href*="/${read.cls.toLowerCase()}/"]`)?.textContent?.trim() ?? read.cls;
			return setMsg({ text: fmt(t.otherClass, cls), link: toolUrl(lang, 'talents', read.cls.toLowerCase(), `?${read.spec ? `s=${read.spec}&` : ''}t=${encodeURIComponent(read.body)}`) });
		}
		const raw = read && fromWowhead(data.trees, read.body);
		const got = raw && settle(data.trees, raw);
		if (!got) return setMsg({ text: t.badBuild, bad: true });
		open(got, (read!.spec ?? mainTree(data.trees, got) + 1) - 1);
		setText('');
		setMsg({ text: read!.name ? fmt(t.opened, read!.name) : t.openedPlain });
	};
	return (
		<aside className="rg-share" aria-labelledby="rg-share">
			<h2 id="rg-share">{t.share}</h2>
			<label>
				{t.name}
				<input value={title} maxLength={40} placeholder={t.yours} onChange={(e) => setTitle(e.target.value.replace(/[|[\]\n]/g, ''))} />
			</label>
			<div className="rg-buttons">
				<button type="button" className="rg-gold" disabled={!body} onClick={() => give(shareText(data.cls, main + 1, label, body))}>{t.copyChat}</button>
				<button type="button" disabled={!body} onClick={() => give(`https://www.wowhead.com/forever/talent-calc/${data.slug}/${body}`)}>{t.copyWowhead}</button>
				<button type="button" disabled={!body} onClick={() => give(location.href)}>{t.copyLink}</button>
				<button
					type="button"
					disabled={!body}
					onClick={() => {
						save([...own.filter((b) => b.name !== label || b.spec !== main + 1), { name: label, spec: main + 1, order: toSteps(data.trees, points) }]);
						setMsg({ text: t.saved });
					}}
				>
					{t.save}
				</button>
			</div>
			<p className="rg-msg" role="status" data-bad={msg?.bad || undefined}>{msg?.text} {msg?.link && <a href={msg.link}>{t.goClass}</a>}</p>
			<p className="rg-help">{t.shareHelp}</p>
			<form onSubmit={load}>
				<label>
					{t.paste}
					<input value={text} placeholder={t.pastePh} onChange={(e) => setText(e.target.value)} />
				</label>
				<button type="submit" disabled={!text.trim()}>{t.open}</button>
			</form>
		</aside>
	);
}
