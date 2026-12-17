// Content editor: page fields, a Markdown textarea with a formatting toolbar, and a live preview beside it.
// Edits are kept as a draft on the server (autosaved); Publish copies the draft live and rebuilds the site.
import { useEffect, useRef, useState, type ReactNode } from 'react';

type Data = Record<string, unknown> & { title: string };
type Props = { id: string; kind: 'addons' | 'blog'; url: string; published: boolean; hasDraft: boolean; data: Data; body: string; addons: { id: string; name: string }[] };

const call = async (body: object) => {
	const r = await fetch('/api/admin/content', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
	const j = (await r.json().catch(() => ({}))) as { ok?: boolean; error?: string; message?: string };
	return r.ok && j.ok !== false ? { ok: true, message: j.message } : { ok: false, message: j.error ?? j.message ?? `Error ${r.status}` };
};

// 24×24 stroke icons
const I = (d: string) => (
	<svg viewBox="0 0 24 24" aria-hidden="true">
		<path d={d} />
	</svg>
);

// outside the editor, so a re-render does not remount the fields (and lose focus while typing)
const Btn = ({ label, d, on, keys }: { label: string; d: string; on: () => void; keys?: string }) => (
	<button type="button" aria-label={label} title={keys ? `${label} (${keys})` : label} onClick={on}>
		{I(d)}
	</button>
);
const Field = ({ label, children, wide }: { label: string; children: ReactNode; wide?: boolean }) => (
	<label className={wide ? 'ed-f wide' : 'ed-f'}>
		<span>{label}</span>
		{children}
	</label>
);

export default function Editor(p: Props) {
	const [data, setData] = useState<Data>(p.data);
	const [body, setBody] = useState(p.body);
	const [html, setHtml] = useState('');
	const [dirty, setDirty] = useState(false);
	const [status, setStatus] = useState(p.hasDraft ? 'Borrador guardado sin publicar' : '');
	const [busy, setBusy] = useState(false);
	const ta = useRef<HTMLTextAreaElement>(null);
	const bar = useRef<HTMLDivElement>(null);
	const file = useRef<HTMLInputElement>(null);
	const set = (k: string, v: unknown) => (setData((d) => ({ ...d, [k]: v })), setDirty(true));

	// preview, a moment after typing stops
	useEffect(() => {
		const t = setTimeout(async () => {
			const r = await fetch('/api/admin/preview', { method: 'POST', body });
			if (r.ok) setHtml(await r.text());
		}, 300);
		return () => clearTimeout(t);
	}, [body]);

	const save = async () => {
		const r = await call({ action: 'save', id: p.id, data, body });
		if (r.ok) setDirty(false);
		setStatus(r.ok ? `Borrador guardado a las ${new Date().toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })}` : `No se guardó: ${r.message}`);
		return r.ok;
	};
	// autosave two seconds after the last change
	useEffect(() => {
		if (!dirty) return;
		const t = setTimeout(save, 2000);
		return () => clearTimeout(t);
	}, [dirty, data, body]);
	useEffect(() => {
		const warn = (e: BeforeUnloadEvent) => dirty && e.preventDefault();
		addEventListener('beforeunload', warn);
		return () => removeEventListener('beforeunload', warn);
	}, [dirty]);

	// Roving tabindex where the browser has no focusgroup: one tab stop, arrows move between buttons.
	useEffect(() => {
		const el = bar.current!;
		if ('focusGroup' in HTMLElement.prototype) return;
		const items = [...el.querySelectorAll<HTMLElement>('button, select')];
		items.forEach((b, i) => (b.tabIndex = i ? -1 : 0));
		const onFocus = (e: FocusEvent) => items.includes(e.target as HTMLElement) && items.forEach((b) => (b.tabIndex = b === e.target ? 0 : -1));
		const onKey = (e: KeyboardEvent) => {
			const i = items.indexOf(document.activeElement as HTMLElement);
			const to = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: items.length - 1 }[e.key];
			if (to === undefined || i < 0) return;
			e.preventDefault();
			items[(to + items.length) % items.length].focus();
		};
		el.addEventListener('focusin', onFocus);
		el.addEventListener('keydown', onKey);
		return () => (el.removeEventListener('focusin', onFocus), el.removeEventListener('keydown', onKey));
	}, []);

	// Insert through execCommand so Ctrl+Z undoes it like typing; setRangeText where that is unavailable.
	const insert = (text: string, selFrom?: number, selTo?: number) => {
		const t = ta.current!;
		t.focus();
		const start = t.selectionStart;
		if (!document.execCommand('insertText', false, text)) {
			t.setRangeText(text, t.selectionStart, t.selectionEnd, 'end');
			t.dispatchEvent(new Event('input', { bubbles: true }));
		}
		if (selFrom !== undefined) t.setSelectionRange(start + selFrom, start + (selTo ?? selFrom));
	};
	const wrap = (before: string, after: string, placeholder: string) => {
		const t = ta.current!;
		const sel = t.value.slice(t.selectionStart, t.selectionEnd) || placeholder;
		insert(before + sel + after, before.length, before.length + sel.length);
	};
	// prefix every selected line (lists, quotes, headings)
	const lines = (prefix: (i: number) => string) => {
		const t = ta.current!;
		const from = t.value.lastIndexOf('\n', t.selectionStart - 1) + 1;
		const end = t.value.indexOf('\n', t.selectionEnd);
		t.setSelectionRange(from, end < 0 ? t.value.length : end);
		const sel = t.value.slice(t.selectionStart, t.selectionEnd);
		insert(sel.split('\n').map((l, i) => prefix(i) + l.replace(/^(#{1,6} |> |- |\d+\. )/, '')).join('\n'));
	};
	const block = (text: string) => {
		const t = ta.current!;
		const nl = t.selectionStart > 0 && t.value[t.selectionStart - 1] !== '\n' ? '\n\n' : '';
		insert(nl + text);
	};

	const upload = async (files: FileList | File[]) => {
		for (const f of files) {
			if (!f.type.startsWith('image/')) continue;
			setStatus(`Subiendo ${f.name}…`);
			const fd = new FormData();
			fd.append('file', f);
			const r = await fetch('/api/admin/media', { method: 'POST', body: fd });
			const j = (await r.json().catch(() => ({}))) as { url?: string; error?: string };
			if (!j.url) {
				setStatus(`No se subió ${f.name}: ${j.error ?? r.status}`);
				continue;
			}
			const alt = f.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ');
			insert(`![${alt}](${j.url})`, 2, 2 + alt.length); // alt text selected, ready to rewrite
			setStatus('Imagen subida: escribe su texto alternativo');
		}
	};

	const onKey = (e: React.KeyboardEvent) => {
		if (!(e.ctrlKey || e.metaKey)) return;
		const k = e.key.toLowerCase();
		const act = { b: () => wrap('**', '**', 'negrita'), i: () => wrap('_', '_', 'cursiva'), k: () => link(), s: () => save() }[k];
		if (act) (e.preventDefault(), act());
	};
	const link = () => {
		const t = ta.current!;
		const sel = t.value.slice(t.selectionStart, t.selectionEnd) || 'texto';
		insert(`[${sel}](https://)`, sel.length + 3, sel.length + 11);
	};

	const publish = async () => {
		setBusy(true);
		const r = await call({ action: 'publish', id: p.id, data, body });
		setBusy(false);
		if (r.ok) setDirty(false);
		setStatus(r.ok ? (r.message ?? 'Publicado') : `No se publicó: ${r.message}`);
	};
	const discard = async () => {
		if (!confirm('¿Descartar el borrador y volver a lo publicado?')) return;
		await call({ action: 'discard', id: p.id });
		setDirty(false);
		location.reload();
	};
	const remove = async () => {
		if (!confirm('¿Borrar este post? Desaparecerá de la web con la próxima compilación.')) return;
		const r = await call({ action: 'delete', id: p.id });
		if (r.ok) (setDirty(false), (location.href = '/admin/content/'));
		else setStatus(r.message ?? '');
	};

	const str = (k: string) => String(data[k] ?? '');

	return (
		<div className="ed">
			<div className="ed-fields">
				<label className="ed-f wide">
					<span>Título</span>
					<input className="ed-title" value={data.title} maxLength={120} required onChange={(e) => set('title', e.target.value)} />
				</label>
				<label className="ed-f wide">
					<span>Descripción (buscadores y redes, unos 155 caracteres)</span>
					<textarea rows={2} maxLength={300} required value={str('description')} onChange={(e) => set('description', e.target.value)} />
				</label>
				{p.kind === 'addons' ? (
					<>
						<Field label="Addon (cabecera con logo, clientes y descargas)">
							<select value={str('addon')} onChange={(e) => set('addon', e.target.value)}>
								{p.addons.map((a) => (
									<option key={a.id} value={a.id}>
										{a.name}
									</option>
								))}
							</select>
						</Field>
						<Field label="Portada (vacío = primera imagen de la guía)">
							<input value={str('cover')} onChange={(e) => set('cover', e.target.value || undefined)} placeholder="/media/…webp" />
						</Field>
						<Field label="Orden en el menú">
							<input type="number" min={0} max={999} value={Number((data.sidebar as { order?: number } | undefined)?.order ?? 99)} onChange={(e) => set('sidebar', { order: Number(e.target.value) })} />
						</Field>
					</>
				) : (
					<>
						<Field label="Fecha">
							<input type="date" required value={str('date').slice(0, 10)} onChange={(e) => set('date', e.target.value)} />
						</Field>
						<Field label="Etiquetas (separadas por comas)">
							<input
								value={((data.tags as string[] | undefined) ?? []).join(', ')}
								onChange={(e) => set('tags', e.target.value.split(',').map((s) => s.trim()).filter(Boolean))}
							/>
						</Field>
						<label className="ed-check">
							<input type="checkbox" checked={Boolean(data.draft)} onChange={(e) => set('draft', e.target.checked)} />
							Borrador (publicado pero oculto en la web)
						</label>
						<Field label="Extracto (lista del blog)" wide>
							<textarea rows={2} maxLength={400} value={str('excerpt')} onChange={(e) => set('excerpt', e.target.value || undefined)} />
						</Field>
					</>
				)}
			</div>

			<div className="ed-split">
				<div className="ed-src">
					<div ref={bar} role="toolbar" aria-label="Formato" aria-controls="ed-body" {...({ focusgroup: 'toolbar wrap' } as object)} className="ed-bar">
						<div role="group" aria-label="Historial">
							<Btn label="Deshacer" keys="Ctrl+Z" d="M9 14 4 9l5-5M4 9h11a5 5 0 0 1 0 10h-3" on={() => (ta.current!.focus(), document.execCommand('undo'))} />
							<Btn label="Rehacer" keys="Ctrl+Y" d="m15 14 5-5-5-5M20 9H9a5 5 0 0 0 0 10h3" on={() => (ta.current!.focus(), document.execCommand('redo'))} />
						</div>
						<span role="separator" aria-orientation="vertical" />
						<div role="group" aria-label="Bloque">
							<select aria-label="Tipo de bloque" defaultValue="" onChange={(e) => (lines(() => e.target.value), (e.target.value = ''))}>
								<option value="" disabled>
									Párrafo
								</option>
								<option value="## ">Título 2</option>
								<option value="### ">Título 3</option>
								<option value="#### ">Título 4</option>
							</select>
						</div>
						<span role="separator" aria-orientation="vertical" />
						<div role="group" aria-label="Texto">
							<Btn label="Negrita" keys="Ctrl+B" d="M7 5h6a3.5 3.5 0 0 1 0 7H7zM7 12h7a3.5 3.5 0 0 1 0 7H7z" on={() => wrap('**', '**', 'negrita')} />
							<Btn label="Cursiva" keys="Ctrl+I" d="M14 5h-4M14 19h-4M14 5l-4 14" on={() => wrap('_', '_', 'cursiva')} />
							<Btn label="Tachado" d="M4 12h16M16 6.5A4 4 0 0 0 12 5c-2.5 0-4 1.3-4 3M8 17.5A4 4 0 0 0 12 19c2.5 0 4-1.3 4-3" on={() => wrap('~~', '~~', 'tachado')} />
							<Btn label="Código en línea" d="m9 8-4 4 4 4M15 8l4 4-4 4" on={() => wrap('`', '`', 'código')} />
							<Btn label="Enlace" keys="Ctrl+K" d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" on={link} />
						</div>
						<span role="separator" aria-orientation="vertical" />
						<div role="group" aria-label="Listas">
							<Btn label="Lista" d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01" on={() => lines(() => '- ')} />
							<Btn label="Lista numerada" d="M10 6h10M10 12h10M10 18h10M4 4v4M3 16h3l-3 4h3" on={() => lines((i) => `${i + 1}. `)} />
							<Btn label="Cita" d="M7 7h4v4c0 3-2 5-4 6M15 7h4v4c0 3-2 5-4 6" on={() => lines(() => '> ')} />
						</div>
						<span role="separator" aria-orientation="vertical" />
						<div role="group" aria-label="Insertar">
							<Btn label="Imagen" d="M4 5h16v14H4zM4 15l4-4 5 5 3-3 4 4M15 9h.01" on={() => file.current!.click()} />
							<Btn label="Vídeo de YouTube" d="M3 7a3 3 0 0 1 3-3h12a3 3 0 0 1 3 3v10a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3zM10 9l5 3-5 3z" on={() => block('[![Título del vídeo](https://img.youtube.com/vi/ID/hqdefault.jpg)](https://www.youtube.com/watch?v=ID)\n')} />
							<Btn label="Tabla" d="M4 5h16v14H4zM4 10h16M4 15h16M10 5v14" on={() => block('| Columna | Columna |\n| --- | --- |\n| Dato | Dato |\n')} />
							<Btn label="Bloque de código" d="M4 4h16v16H4zM9 9l-2 3 2 3M15 9l2 3-2 3" on={() => wrap('```lua\n', '\n```', 'código')} />
							<Btn label="Línea horizontal" d="M4 12h16" on={() => block('---\n')} />
						</div>
					</div>
					<input ref={file} type="file" accept="image/*" multiple hidden onChange={(e) => (upload(e.target.files!), (e.target.value = ''))} />
					<textarea
						ref={ta}
						id="ed-body"
						aria-label="Contenido en Markdown"
						spellCheck
						value={body}
						onChange={(e) => (setBody(e.target.value), setDirty(true))}
						onKeyDown={onKey}
						onPaste={(e) => e.clipboardData.files.length && (e.preventDefault(), upload(e.clipboardData.files))}
						onDrop={(e) => e.dataTransfer.files.length && (e.preventDefault(), upload(e.dataTransfer.files))}
					/>
				</div>
				<div className="ed-preview" aria-label="Vista previa" role="region" tabIndex={0} dangerouslySetInnerHTML={{ __html: html }} />
			</div>

			<div className="ed-actions">
				<p role="status">{dirty ? 'Cambios sin guardar…' : status}</p>
				{p.published && (
					<a href={p.url} target="_blank" rel="noopener">
						Ver página ↗
					</a>
				)}
				{p.hasDraft && p.published && (
					<button type="button" onClick={discard}>
						Descartar borrador
					</button>
				)}
				{p.kind === 'blog' && (
					<button type="button" className="bad" onClick={remove}>
						Borrar post
					</button>
				)}
				<button type="button" className="primary" onClick={publish} disabled={busy}>
					{busy ? 'Publicando…' : 'Publicar'}
				</button>
			</div>
		</div>
	);
}
