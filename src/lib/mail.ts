// Transactional mail from no-reply@pirson.dev through Resend's HTTP API (no SDK needed).
const FROM = process.env.MAIL_FROM ?? "Pirson's Addons <no-reply@pirson.dev>";
const SITE = 'https://wow.pirson.dev';

export type Lang = 'en' | 'es';
type Kind = 'verify' | 'reset';

// The link's callback says which language the reader used: /es/... is Spanish.
export const langOf = (url: string): Lang => {
	const cb = new URL(url).searchParams.get('callbackURL') ?? '';
	return new URL(cb, SITE).pathname.startsWith('/es/') ? 'es' : 'en';
};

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
};

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

// Table layout and inline styles: what Gmail, Outlook and Apple Mail all render the same.
export function render(kind: Kind, lang: Lang, name: string, link: string) {
	const c = COPY[kind][lang];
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
<table role="presentation" cellpadding="0" cellspacing="0"><tr><td style="border-radius:999px;background:#f2c467;background:linear-gradient(135deg,#ffe3a1,#f2c467 50%,#d99a2b)">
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
	const text = `${c.heading}\n\n${hi}\n\n${c.body}\n\n${c.button}: ${link}\n\n${c.note}\n\n— Pirson’s Addons · ${SITE}`;
	return { subject: c.subject, html, text };
}

export async function sendMail(kind: Kind, to: string, name: string, link: string) {
	const { subject, html, text } = render(kind, langOf(link), name, link);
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
