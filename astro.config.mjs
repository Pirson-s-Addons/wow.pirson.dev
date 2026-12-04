// @ts-check
import { defineConfig } from 'astro/config';
import starlight from '@astrojs/starlight';
import starlightBlog from 'starlight-blog';
import react from '@astrojs/react';
import keystatic from '@keystatic/astro';
import vercel from '@astrojs/vercel';
import node from '@astrojs/node';

// Vercel sets VERCEL=1 at build; anywhere else (Coolify) runs as a standalone Node server.
const onVercel = !!process.env.VERCEL;

export default defineConfig({
	site: 'https://wow.pirson.dev',
	// Static pages; only the Keystatic admin (/keystatic, /api/keystatic) runs on the server.
	adapter: onVercel ? vercel() : node({ mode: 'standalone' }),
	integrations: [
		starlight({
			title: "Pirson's Addons",
			description: 'Guides for WoW addons by Pirson: WoW Forever, MoP Classic and more.',
			logo: { src: './src/assets/logo.webp', replacesTitle: false },
			favicon: '/favicon.png',
			head: [
				{ tag: 'meta', attrs: { property: 'og:image', content: 'https://wow.pirson.dev/og.png' } },
				{ tag: 'meta', attrs: { name: 'twitter:card', content: 'summary_large_image' } },
				// Vercel Web Analytics: cookieless page views, served by Vercel once enabled in the project's Analytics tab
				...(onVercel ? [{ tag: 'script', attrs: { defer: true, src: '/_vercel/insights/script.js' } }] : []),
			],
			defaultLocale: 'root',
			locales: {
				root: { label: 'English', lang: 'en' },
				es: { label: 'Español', lang: 'es' },
			},
			// Starlight has no CurseForge icon; CurseForge links live in the page content instead.
			social: [{ icon: 'github', label: 'GitHub', href: 'https://github.com/Pirson-s-Addons' }],
			editLink: { baseUrl: 'https://github.com/Pirson-s-Addons/wow.pirson.dev/edit/main/' },
			lastUpdated: true,
			customCss: ['./src/styles/custom.css'],
			routeMiddleware: './src/routeData.ts',
			components: {
				Hero: './src/components/Hero.astro',
				Footer: './src/components/Footer.astro',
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
		keystatic(),
	],
});
