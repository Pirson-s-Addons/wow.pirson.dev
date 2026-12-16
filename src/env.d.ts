declare namespace App {
	interface Locals {
		session: import('./lib/auth').Session | null;
		ip: string | null;
	}
}
