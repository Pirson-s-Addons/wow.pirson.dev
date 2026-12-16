// Transactional mail from no-reply@pirson.dev through Resend's HTTP API (no SDK needed).
const FROM = process.env.MAIL_FROM ?? "Pirson's Addons <no-reply@pirson.dev>";

export async function sendMail(to: string, subject: string, text: string, link: string) {
	const key = process.env.RESEND_API_KEY;
	if (!key) {
		// shortcut: without RESEND_API_KEY mails only go to the log (fine locally), set it in Coolify before opening sign-up
		console.warn(`[mail] RESEND_API_KEY missing; not sent to ${to}: ${subject} ${link}`);
		return;
	}
	const html = `<p>${text}</p><p><a href="${link}">${link}</a></p><p style="color:#888">Pirson's Addons · wow.pirson.dev</p>`;
	const res = await fetch('https://api.resend.com/emails', {
		method: 'POST',
		headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' },
		body: JSON.stringify({ from: FROM, to, subject, text: `${text}\n\n${link}`, html }),
	});
	if (!res.ok) throw new Error(`Resend ${res.status}: ${await res.text()}`);
}
