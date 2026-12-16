// Shared bits of the admin pages.
export const RANGES = [1, 7, 30, 90] as const;
export const days = (url: URL) => {
	const d = Number(url.searchParams.get('days'));
	return (RANGES as readonly number[]).includes(d) ? d : 30;
};
export const since = (d: number) => `now() - interval '${d} days'`; // d is one of RANGES, never user text
export const dur = (ms: number | null | undefined) => {
	if (ms == null || Number.isNaN(ms)) return '—';
	const s = Math.round(ms / 1000);
	return s < 60 ? `${s} s` : `${Math.floor(s / 60)} min ${s % 60} s`;
};
export const when = (d: Date | string) => new Date(d).toLocaleString('es-ES', { timeZone: 'Europe/Madrid', dateStyle: 'short', timeStyle: 'short' });
