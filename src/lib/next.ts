// Where to go after signing in (?next=): a path of this site only. Browsers read //host, /\host and
// "/<tab>/host" as another site, so those (and anything that is not a path) fall back.
export const safeNext = (next: string | null, fallback: string) => (next && /^\/(?!\/)[^\\\s]*$/.test(next) ? next : fallback);
