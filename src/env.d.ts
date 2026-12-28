declare namespace App {
	interface Locals {
		session: import('./lib/auth').Session | null; // null too while the two-step code is missing
		codeMissing: boolean;
		ip: string | null;
	}
}

declare const __GR_SOON__: boolean; // astro.config.mjs
