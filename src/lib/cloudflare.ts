// IP bans at Cloudflare's edge, so a banned IP is blocked on static pages too. Optional: needs CF_API_TOKEN (Zone → Firewall Services: Edit) and CF_ZONE_ID.
const api = (path: string, init?: RequestInit) =>
	fetch(`https://api.cloudflare.com/client/v4/zones/${process.env.CF_ZONE_ID}/firewall/access_rules/rules${path}`, {
		...init,
		headers: { authorization: `Bearer ${process.env.CF_API_TOKEN}`, 'content-type': 'application/json' },
	});
const enabled = () => !!(process.env.CF_API_TOKEN && process.env.CF_ZONE_ID);

export async function edgeBan(ip: string, note: string) {
	if (!enabled()) return false;
	const target = ip.includes(':') ? 'ip6' : 'ip';
	const res = await api('', { method: 'POST', body: JSON.stringify({ mode: 'block', configuration: { target, value: ip }, notes: `wow.pirson.dev: ${note}` }) });
	return res.ok;
}

export async function edgeUnban(ip: string) {
	if (!enabled()) return false;
	const found = await (await api(`?configuration.value=${encodeURIComponent(ip)}`)).json();
	for (const rule of found.result ?? []) await api(`/${rule.id}`, { method: 'DELETE' });
	return true;
}
