// @ts-check
import { defineConfig } from 'astro/config';
import starlight from '@astrojs/starlight';
import starlightBlog from 'starlight-blog';
import react from '@astrojs/react';
import node from '@astrojs/node';

export default defineConfig({
	site: 'https://wow.pirson.dev',
	// Static pages; accounts, the admin panel and /api/* run on the server.
	adapter: node({ mode: 'standalone' }),
	// Behind Cloudflare + Traefik: trust X-Forwarded-Host/Proto for this domain, so Astro.url is the public URL.
	// Agent worktrees in .claude/ hold whole built sites: watching them exhausts the system's file watchers.
	vite: { server: { watch: { ignored: ['**/.claude/**'] } } },
	security: { allowedDomains: [{ hostname: 'wow.pirson.dev', protocol: 'https' }] },
	integrations: [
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
			routeMiddleware: './src/routeData.ts',
			components: {
				Hero: './src/components/Hero.astro',
				Footer: './src/components/Footer.astro',
				Header: './src/components/Header.astro',
				ThemeProvider: './src/components/ThemeProvider.astro',
				ThemeSelect: './src/components/ThemeSelect.astro',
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
					navigation: 'none', // the link lives in our ThemeSelect override
					authors: {
						pirson: { name: 'Pirson', url: 'https://github.com/Pirson-s-Addons' },
					},
				}),
			],
		}),
		react(),
	],
});
