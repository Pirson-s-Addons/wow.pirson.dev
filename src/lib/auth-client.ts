// Browser side of the account pages: Better Auth's JSON endpoints, with errors in the reader's language.
const MESSAGES: Record<string, [string, string]> = {
	INVALID_EMAIL_OR_PASSWORD: ['Wrong email or password.', 'Correo o contraseña incorrectos.'],
	EMAIL_NOT_VERIFIED: ['Confirm your email first: we sent you a link.', 'Confirma antes tu correo: te enviamos un enlace.'],
	USER_ALREADY_EXISTS: ['That email already has an account. Sign in instead.', 'Ese correo ya tiene cuenta. Inicia sesión.'],
	USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: ['That email already has an account.', 'Ese correo ya tiene cuenta.'],
	PASSWORD_TOO_SHORT: ['The password needs at least 10 characters.', 'La contraseña necesita al menos 10 caracteres.'],
	INVALID_PASSWORD: ['Wrong password.', 'Contraseña incorrecta.'],
	INVALID_TOKEN: ['This link has expired. Ask for a new one.', 'El enlace ha caducado. Pide uno nuevo.'],
	BANNED_USER: ['This account is banned.', 'Esta cuenta está baneada.'],
	SESSION_EXPIRED: ['Sign in again to do this.', 'Vuelve a iniciar sesión para hacer esto.'],
	INVALID_CODE: ['Wrong code. Check that your phone has the right time.', 'Código incorrecto. Comprueba que tu móvil tiene bien la hora.'],
	INVALID_BACKUP_CODE: ['That backup code is wrong or was already used.', 'Ese código de respaldo no es correcto o ya se usó.'],
	INVALID_TWO_FACTOR_COOKIE: ['Too much time went by. Sign in again.', 'Ha pasado demasiado tiempo. Vuelve a iniciar sesión.'],
	TOO_MANY_ATTEMPTS_REQUEST_NEW_CODE: ['Too many wrong codes. Sign in again.', 'Demasiados códigos incorrectos. Vuelve a iniciar sesión.'],
	ACCOUNT_TEMPORARILY_LOCKED: ['Too many wrong codes. Wait 15 minutes.', 'Demasiados códigos incorrectos. Espera 15 minutos.'],
	TWO_FACTOR_REQUIRED: ['Enter your verification code first.', 'Escribe antes tu código de verificación.'],
	MISSING_RESPONSE: ['Wait for the security check to finish.', 'Espera a que termine la comprobación de seguridad.'],
	VERIFICATION_FAILED: ['The security check failed. Try again.', 'La comprobación de seguridad ha fallado. Inténtalo de nuevo.'],
	FAILED_TO_UNLINK_LAST_ACCOUNT: ['You need at least one way to sign in.', 'Necesitas al menos una forma de entrar.'],
};
export const es = () => document.documentElement.lang === 'es';
export const say = (en: string, sp: string) => (es() ? sp : en);

export async function post(url: string, body: unknown = {}, headers: Record<string, string> = {}) {
	const res = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body) });
	const data = await res.json().catch(() => ({}));
	if (res.ok) return { ok: true as const, data };
	const known = MESSAGES[data?.code] ?? (res.status === 429 ? ['Too many attempts. Wait a few seconds.', 'Demasiados intentos. Espera unos segundos.'] : undefined);
	const error = known ? known[es() ? 1 : 0] : data?.message || say('Something went wrong. Try again.', 'Algo ha fallado. Inténtalo de nuevo.');
	return { ok: false as const, error };
}

// Turnstile's widget (Captcha.astro) adds its token to the form; Better Auth reads it from this header.
export const captcha = (f: FormData): Record<string, string> => {
	const t = f.get('cf-turnstile-response');
	return t ? { 'x-captcha-response': String(t) } : {};
};

// Google, Battle.net: Better Auth answers with the provider's URL and the browser goes there.
export async function social(provider: string, callbackURL: string, link = false) {
	const r = await post(link ? '/api/auth/link-social' : '/api/auth/sign-in/social', { provider, callbackURL, errorCallbackURL: callbackURL + (callbackURL.includes('?') ? '&' : '?') + 'error=1' });
	if (r.ok && r.data.url) location.href = r.data.url;
	return r;
}

// Every form[data-form]: disable while sending, show the error or the success message.
export function form(name: string, send: (f: FormData) => Promise<{ ok: boolean; error?: string }>, done?: () => void) {
	const el = document.querySelector<HTMLFormElement>(`form[data-form="${name}"]`);
	if (!el) return;
	const out = el.querySelector<HTMLElement>('[data-out]');
	el.addEventListener('submit', async (e) => {
		e.preventDefault();
		const button = el.querySelector<HTMLButtonElement>('button[type=submit]');
		if (button) button.disabled = true;
		const r = await send(new FormData(el));
		(window as { turnstile?: { reset(): void } }).turnstile?.reset(); // a token works once
		if (button) button.disabled = false;
		if (out) {
			out.hidden = false;
			out.dataset.state = r.ok ? 'ok' : 'error';
			out.textContent = r.ok ? (out.dataset.ok ?? '') : (r.error ?? '');
		}
		if (r.ok) done?.();
	});
}

export function socialButtons(callbackURL: string, link = false) {
	for (const b of document.querySelectorAll<HTMLButtonElement>('[data-social]')) {
		b.addEventListener('click', async () => {
			b.disabled = true;
			const r = await social(b.dataset.social!, callbackURL, link);
			if (!r.ok) (b.disabled = false), alertBox(r.error);
		});
	}
}

export function alertBox(text: string) {
	const box = document.querySelector<HTMLElement>('[data-alert]');
	if (box) (box.hidden = false), (box.textContent = text);
}
