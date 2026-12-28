// Country and city as people read them: "Málaga, España".
const names = { es: new Intl.DisplayNames('es', { type: 'region' }), en: new Intl.DisplayNames('en', { type: 'region' }) };
export type Place = { country: string | null; city: string | null };

export const countryName = (code: string | null, lang: 'es' | 'en' = 'es') =>
	!code || code === 'XX' ? null : code === 'T1' ? (lang === 'es' ? 'Red Tor' : 'Tor network') : /^[A-Z]{2}$/.test(code) ? (names[lang].of(code) ?? code) : code; // XX and T1 are Cloudflare's
export const placeName = (p: Place, lang: 'es' | 'en' = 'es') => [p.city, countryName(p.country, lang)].filter(Boolean).join(', ') || null;
