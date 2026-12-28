// Transactional mail from no-reply@pirson.dev through Resend's HTTP API (no SDK needed).
const FROM = process.env.MAIL_FROM ?? "Pirson's Addons <no-reply@pirson.dev>";
const SITE = 'https://wow.pirson.dev';

export type Lang = 'en' | 'es';
export type Kind = 'verify' | 'reset' | 'welcome' | 'password' | 'twoStepOff' | 'report' | 'status';

// Which language the reader used: a link's callbackURL, or else the page itself (/es/... is Spanish).
// Takes several candidates (a link, a request URL, its referer); any Spanish one wins.
export const langOf = (...urls: (string | null | undefined)[]): Lang =>
	urls.some((u) => {
		if (!u) return false;
		try {
			const x = new URL(u, SITE);
			return new URL(x.searchParams.get('callbackURL') ?? x.pathname, SITE).pathname.startsWith('/es/');
		} catch {
			return false;
		}
	})
		? 'es'
		: 'en';

const COPY: Record<Kind, Record<Lang, { subject: string; preheader: string; heading: string; body: string; button: string; note: string }>> = {
	verify: {
		en: {
			subject: 'Confirm your email',
			preheader: 'One click and your account is ready.',
			heading: 'Confirm your email',
			body: 'Thanks for joining Pirson’s Addons. Confirm this address so you can sign in and recover your account if you ever lose your password.',
			button: 'Confirm email',
			note: 'If you did not create an account, ignore this email: nothing will happen.',
		},
		es: {
			subject: 'Confirma tu correo',
			preheader: 'Un clic y tu cuenta está lista.',
			heading: 'Confirma tu correo',
			body: 'Gracias por unirte a Pirson’s Addons. Confirma esta dirección para poder entrar y recuperar tu cuenta si algún día olvidas la contraseña.',
			button: 'Confirmar correo',
			note: 'Si no has creado una cuenta, ignora este correo: no pasará nada.',
		},
	},
	reset: {
		en: {
			subject: 'Reset your password',
			preheader: 'The link works for one hour.',
			heading: 'Reset your password',
			body: 'We got a request to reset the password of your account. Choose a new one with the button below. The link works for one hour.',
			button: 'Choose a new password',
			note: 'If you did not ask for this, ignore this email: your password stays the same.',
		},
		es: {
			subject: 'Restablece tu contraseña',
			preheader: 'El enlace funciona durante una hora.',
			heading: 'Restablece tu contraseña',
			body: 'Hemos recibido una solicitud para restablecer la contraseña de tu cuenta. Elige una nueva con el botón de abajo. El enlace funciona durante una hora.',
			button: 'Elegir contraseña nueva',
			note: 'Si no lo has pedido tú, ignora este correo: tu contraseña no cambia.',
		},
	},
	welcome: {
		en: {
			subject: 'Welcome to Pirson’s Addons',
			preheader: 'Your account is ready.',
			heading: 'Your account is ready',
			body: 'Your email is confirmed. From your account you can change your name and picture, link Battle.net or Google, and manage your password.',
			button: 'Go to my account',
			note: 'Thanks for using our addons. See you in Azeroth!',
		},
		es: {
			subject: 'Te damos la bienvenida a Pirson’s Addons',
			preheader: 'Tu cuenta está lista.',
			heading: 'Tu cuenta está lista',
			body: 'Has confirmado tu correo. Desde tu cuenta puedes cambiar tu nombre y tu foto, vincular Battle.net o Google y gestionar tu contraseña.',
			button: 'Ir a mi cuenta',
			note: 'Gracias por usar nuestros addons. ¡Nos vemos en Azeroth!',
		},
	},
	password: {
		en: {
			subject: 'Your password was changed',
			preheader: 'If it was you, there is nothing to do.',
			heading: 'Your password was changed',
			body: 'The password of your account has just been changed. If it was you, there is nothing to do.',
			button: 'It wasn’t me: reset my password',
			note: 'If you think someone else got into your account, also change the password of your email.',
		},
		es: {
			subject: 'Tu contraseña se ha cambiado',
			preheader: 'Si has sido tú, no tienes que hacer nada.',
			heading: 'Tu contraseña se ha cambiado',
			body: 'La contraseña de tu cuenta acaba de cambiarse. Si has sido tú, no tienes que hacer nada.',
			button: 'No he sido yo: restablecer contraseña',
			note: 'Si crees que otra persona ha entrado en tu cuenta, cambia también la contraseña de tu correo.',
		},
	},
	twoStepOff: {
		en: {
			subject: 'Two-step verification was turned off',
			preheader: 'If it was you, there is nothing to do.',
			heading: 'Two-step verification is off',
			body: 'Your account no longer asks for a code when signing in. If it was you, there is nothing to do.',
			button: 'Check my account',
			note: 'If it wasn’t you, sign in, change your password, close the other sessions and turn it on again.',
		},
		es: {
			subject: 'Se ha desactivado la verificación en dos pasos',
			preheader: 'Si has sido tú, no tienes que hacer nada.',
			heading: 'La verificación en dos pasos está desactivada',
			body: 'Tu cuenta ya no pide un código al iniciar sesión. Si has sido tú, no tienes que hacer nada.',
			button: 'Revisar mi cuenta',
			note: 'Si no has sido tú, entra, cambia la contraseña, cierra las demás sesiones y vuelve a activarla.',
		},
	},
	// {title} and {status} are filled in by sendMail's vars
	report: {
		en: {
			subject: 'We got it: {title}',
			preheader: 'Thanks! We will look into it.',
			heading: 'Thanks, we got it',
			body: 'Your post “{title}” is now on our Discord, where we will work on it. You will get another email with the solution, or to tell you if it cannot be done. You can follow it, and add details, on Discord.',
			button: 'Follow it on Discord',
			note: 'Others can vote for it with 👍 there: the most voted go first.',
		},
		es: {
			subject: 'Recibido: {title}',
			preheader: '¡Gracias! Vamos a revisarlo.',
			heading: 'Gracias, lo hemos recibido',
			body: 'Tu publicación «{title}» ya está en nuestro Discord, donde vamos a trabajar en ella. Recibirás otro correo con la solución o para decirte si no se puede hacer. Puedes seguirla, y añadir detalles, en Discord.',
			button: 'Seguirla en Discord',
			note: 'Otros pueden votarla con 👍 allí: las más votadas van primero.',
		},
	},
	status: {
		en: {
			subject: '{status}: {title}',
			preheader: 'Your post has news.',
			heading: 'Your post is now “{status}”',
			body: 'There is news about “{title}”.',
			button: 'See it on Discord',
			note: 'You can answer on Discord if something is still not right.',
		},
		es: {
			subject: '{status}: {title}',
			preheader: 'Tu publicación tiene novedades.',
			heading: 'Tu publicación ahora está «{status}»',
			body: 'Hay novedades sobre «{title}».',
			button: 'Verla en Discord',
			note: 'Puedes responder en Discord si algo sigue sin funcionar.',
		},
	},
};

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

// Table layout and inline styles: what Gmail, Outlook and Apple Mail all render the same.
// vars fill {placeholders} in the copy; vars.quote, when set, is shown as a quoted answer under the body
export function render(kind: Kind, lang: Lang, name: string, link: string, vars: Record<string, string> = {}) {
	const c = Object.fromEntries(Object.entries(COPY[kind][lang]).map(([k, v]) => [k, v.replace(/\{(\w+)\}/g, (_, x) => vars[x] ?? '')])) as (typeof COPY)[Kind][Lang];
	const quote = vars.quote
		? `<p style="margin:-12px 0 28px;padding:14px 18px;border-left:3px solid #c47ff3;background:#f7f4fc;font-size:15px;line-height:1.6;white-space:pre-wrap">${esc(vars.quote)}</p>\n`
		: '';
	const hi = lang === 'es' ? `Hola, ${name}:` : `Hi ${name},`;
	const alt = lang === 'es' ? '¿El botón no funciona? Copia este enlace en tu navegador:' : 'Button not working? Paste this link into your browser:';
	const foot = lang === 'es' ? 'Recibes este correo porque se usó tu dirección en' : 'You get this email because your address was used on';
	const why = lang === 'es' ? 'Addons de World of Warcraft, hechos con cariño.' : 'World of Warcraft addons, made with care.';
	const font = "font-family:'Segoe UI',Roboto,Helvetica,Arial,sans-serif";
	const html = `<!doctype html>
<html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light only"><title>${esc(c.subject)}</title></head>
<body style="margin:0;padding:0;background:#f3f1f8">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(c.preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f3f1f8"><tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px">
<tr><td style="background:#0d0f16;border-radius:14px 14px 0 0;padding:22px 32px">
<table role="presentation" cellpadding="0" cellspacing="0"><tr>
<td style="vertical-align:middle"><img src="${SITE}/favicon.png" width="36" height="36" alt="" style="display:block;border:0"></td>
<td style="vertical-align:middle;padding-left:12px;${font};font-size:18px;font-weight:700;color:#f2c467;letter-spacing:.2px">Pirson’s Addons</td>
</tr></table></td></tr>
<tr><td style="height:3px;background:#c47ff3;background:linear-gradient(90deg,#6d3bb8,#c47ff3,#f2c467);font-size:0;line-height:0">&nbsp;</td></tr>
<tr><td style="background:#ffffff;padding:36px 32px 28px;${font};color:#2b2838">
<h1 style="margin:0 0 18px;font-size:24px;line-height:1.3;color:#14121c">${esc(c.heading)}</h1>
<p style="margin:0 0 12px;font-size:16px;line-height:1.6">${esc(hi)}</p>
<p style="margin:0 0 28px;font-size:16px;line-height:1.6">${esc(c.body)}</p>
${quote}<table role="presentation" cellpadding="0" cellspacing="0"><tr><td style="border-radius:999px;background:#f2c467;background:linear-gradient(135deg,#ffe3a1,#f2c467 50%,#d99a2b)">
<a href="${esc(link)}" style="display:inline-block;padding:14px 30px;${font};font-size:16px;font-weight:700;color:#241600;text-decoration:none;border-radius:999px">${esc(c.button)}</a>
</td></tr></table>
<p style="margin:28px 0 6px;font-size:13px;line-height:1.5;color:#6b6780">${esc(alt)}</p>
<p style="margin:0 0 24px;font-size:13px;line-height:1.5;word-break:break-all"><a href="${esc(link)}" style="color:#6d3bb8">${esc(link)}</a></p>
<p style="margin:0;padding-top:20px;border-top:1px solid #ece9f3;font-size:13px;line-height:1.5;color:#6b6780">${esc(c.note)}</p>
</td></tr>
<tr><td style="background:#faf9fc;border-radius:0 0 14px 14px;padding:20px 32px;${font};font-size:12px;line-height:1.6;color:#8a869b;text-align:center">
${esc(why)}<br>${esc(foot)} <a href="${SITE}" style="color:#6d3bb8;text-decoration:none">wow.pirson.dev</a>
</td></tr>
</table></td></tr></table>
</body></html>`;
	const text = `${c.heading}\n\n${hi}\n\n${c.body}${vars.quote ? `\n\n> ${vars.quote.replace(/\n/g, '\n> ')}` : ''}\n\n${c.button}: ${link}\n\n${c.note}\n\n— Pirson’s Addons · ${SITE}`;
	return { subject: c.subject, html, text };
}

export async function sendMail(kind: Kind, to: string, name: string, link: string, lang: Lang = langOf(link), vars?: Record<string, string>) {
	if (to.endsWith('.invalid')) return; // Battle.net placeholder: nobody to write to, and a bounce hurts the domain
	const { subject, html, text } = render(kind, lang, name, link, vars);
	const key = process.env.RESEND_API_KEY;
	if (!key) {
		// shortcut: without RESEND_API_KEY mails only go to the log (fine locally), set it in Coolify before opening sign-up
		console.warn(`[mail] RESEND_API_KEY missing; not sent to ${to}: ${subject} ${link}`);
		return;
	}
	const res = await fetch('https://api.resend.com/emails', {
		method: 'POST',
		headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' },
		body: JSON.stringify({ from: FROM, to, subject, text, html }),
	});
	if (!res.ok) throw new Error(`Resend ${res.status}: ${await res.text()}`);
}
