// Browser, OS and device from a User-Agent: enough for statistics, without a dependency.
const pick = (ua: string, rules: [RegExp, string][], fallback = 'Other') => rules.find(([re]) => re.test(ua))?.[1] ?? fallback;

export const isBot = (ua: string) => /bot|crawl|spider|slurp|preview|headless|lighthouse|curl|wget|python|httpclient/i.test(ua);

export function parseUA(ua: string) {
	return {
		browser: pick(ua, [
			[/Edg\//, 'Edge'],
			[/OPR\/|Opera/, 'Opera'],
			[/SamsungBrowser/, 'Samsung Internet'],
			[/Firefox\//, 'Firefox'],
			[/Chrome\//, 'Chrome'],
			[/Safari\//, 'Safari'],
		]),
		os: pick(ua, [
			[/Windows/, 'Windows'],
			[/Android/, 'Android'],
			[/iPhone|iPad|iPod/, 'iOS'],
			[/Mac OS X/, 'macOS'],
			[/CrOS/, 'ChromeOS'],
			[/Linux/, 'Linux'],
		]),
		device: /iPad|Tablet/.test(ua) ? 'Tablet' : /Mobi|Android/.test(ua) ? 'Mobile' : 'Desktop',
	};
}
