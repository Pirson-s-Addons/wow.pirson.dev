// @ts-check
import sitemap from '@astrojs/sitemap';
import { defineConfig } from 'astro/config';
import starlight from '@astrojs/starlight';
import starlightBlog from 'starlight-blog';
import react from '@astrojs/react';
import node from '@astrojs/node';
import addons from './src/data/addons.json' with { type: 'json' };

// /gr route and /pirson came with Gather Radar 1.11: until the daily sync brings that version, the site says it is on its way.
const radar = addons.find((a) => a.id === 'gr')?.version ?? '';
const GR_SOON = radar.localeCompare('1.11', 'en', { numeric: true }) < 0;

export default defineConfig({
	site: 'https://wow.pirson.dev',
	// Static pages; accounts, the admin panel and /api/* run on the server.
	adapter: node({ mode: 'standalone' }),
	// Behind Cloudflare + Traefik: trust X-Forwarded-Host/Proto for this domain, so Astro.url is the public URL.
	// Agent worktrees in .claude/ hold whole built sites: watching them exhausts the system's file watchers.
	vite: { server: { watch: { ignored: ['**/.claude/**'] } }, define: { __GR_SOON__: GR_SOON } },
	security: { allowedDomains: [{ hostname: 'wow.pirson.dev', protocol: 'https' }] },
	integrations: [
		// ours, so Starlight leaves its own out: that one looks for each page's translations among all the others, minutes with
		// 69,000 pages, and every page already names them (hreflang)
		sitemap(),
		starlight({
			title: "Pirson's Addons",
			description: 'Guides for WoW addons by Pirson: WoW Forever, MoP Classic and more.',
			logo: { src: './src/assets/logo.webp', replacesTitle: false },
			favicon: '/favicon.png',
			head: [
				{ tag: 'meta', attrs: { property: 'og:image', content: 'https://wow.pirson.dev/og.png' } },
				{ tag: 'meta', attrs: { name: 'twitter:card', content: 'summary_large_image' } },
			],
			defaultLocale: 'root',
			locales: {
				root: { label: 'English', lang: 'en' },
				es: { label: 'Español', lang: 'es' },
			},
			// Starlight has no CurseForge icon; CurseForge links live in the page content instead.
			social: [{ icon: 'github', label: 'GitHub', href: 'https://github.com/Pirson-s-Addons' }],
			// no editLink: database pages carry their own editUrl to /admin/content/ (content.config.ts)
			lastUpdated: true,
			customCss: ['./src/styles/custom.css'],
			// The index of guides and blog posts is made by "npm run build" once Astro has ended, and only from their folders (a new
			// one goes in its --glob): Starlight's opens the 69,000 atlas pages too, and the server runs out of memory.
			pagefind: false,
			routeMiddleware: './src/routeData.ts',
			components: {
				Hero: './src/components/Hero.astro',
				PageTitle: './src/components/PageTitle.astro',
				Footer: './src/components/Footer.astro',
				Header: './src/components/Header.astro',
				ThemeProvider: './src/components/ThemeProvider.astro',
				SocialIcons: './src/components/SocialIcons.astro',
			},
			sidebar: [
				{
					label: 'Start here',
					translations: { es: 'Empieza aquí' },
					items: [{ slug: 'install' }],
				},
				{
					label: 'Addons',
					items: [{ autogenerate: { directory: 'addons' } }],
				},
			],
			plugins: [
				starlightBlog({
					title: { en: 'Blog', es: 'Blog' },
					navigation: 'none', // the link lives in our Header and SideNav
					authors: {
						pirson: { name: 'Pirson', url: 'https://github.com/Pirson-s-Addons' },
					},
				}),
			],
		}),
		react(),
	],
});
