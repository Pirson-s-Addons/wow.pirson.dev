# wow.pirson.dev

Portfolio and guides for every addon of [Pirson's Addons](https://github.com/Pirson-s-Addons), in English and Spanish. Built with [Astro](https://astro.build) + [Starlight](https://starlight.astro.build), a blog ([starlight-blog](https://github.com/HiDeoo/starlight-blog)) and an admin panel ([Keystatic](https://keystatic.com)). Accounts (email, Google, Battle.net) and an analytics panel at `/admin`. Self-hosted with Coolify; dark theme only.

## Develop

```sh
npm install
npm run dev        # http://127.0.0.1:4321, admin at /keystatic (edits the files on disk)
npm run build
```

Accounts, `/account` and `/admin` need the variables below in a `.env` file (gitignored) and a PostgreSQL database; the guides work without them.

## Content

| What | Where |
| --- | --- |
| Addon guides | `src/content/docs/addons/*.md` (EN), `src/content/docs/es/addons/*.md` (ES) |
| Blog posts | `src/content/docs/blog/*.md`, `src/content/docs/es/blog/*.md` (same file name in both languages) |
| Home, install page | `src/content/docs/index.mdx`, `install.mdx` (+ `es/`), built from components |
| Addon data (downloads, clients, texts, quality colour) | `src/data/addons.json`, refreshed with `npm run sync` from the org profile |
| Images | `public/images/<addons|blog>/<page slug>/` |

- New blog posts start as `draft: true`; untick **Draft** in Keystatic to publish.
- Images must be local (`npm run images` downloads any external one as WebP): Keystatic's editor turns external images into plain text when it saves, and only treats an image as one under `<publicPath>/<entry slug>/`.
- An addon's **cover** (home cards, page header) is its `cover` frontmatter field, else the first image of its English guide (`src/lib/covers.ts`).
- `npm run seed` creates the guide of a new addon from its README (sibling repo folder); it never overwrites an existing page.

## How the pages are built

| Piece | File |
| --- | --- |
| Route tweaks: no Starlight sidebar anywhere; addon guides become full-width pages with a hero (kept out of frontmatter because Keystatic rewrites it) | `src/routeData.ts` |
| Hero dispatcher: home loading-screen hero, addon store-page header, or compact page header | `src/components/Hero.astro` |
| Home: loading-screen hero (in-game zone clips cross-fading, zone name, embers, gilded title) + numbers bar | `HomeHero.astro` |
| Home chapters: 01 action bar, 02 lineup as item tooltips with version tabs, 03 videos (silent preview on hover, YouTube on click) + screenshot marquee, 04 principles and closing band over footage, 05 install; zone music switch | `HomeSections.astro` |
| Home media: zone clips (`bg/`, 1600 px H.264, no audio), video previews, zone music (`music/`, AAC 96k, off until the visitor turns it on), WoW icons, expansion logos for the game version filter (`eras/`) | `public/media/` |
| Addon guide header, sticky section nav, screenshot galleries + viewer | `AddonHero.astro` |
| Install page (method tabs, steps, folder finder, troubleshooting) | `InstallGuide.astro` |
| Site navigation rail / drawer | `SideNav.astro` |
| Footer: more-addons rail, site footer, XP reading bar, tilt / count-up / reveal effects | `Footer.astro` |
| Dark only; blog link in the theme picker's slot | `ThemeProvider.astro`, `ThemeSelect.astro` |
| Tokens, fonts (Marcellus + Manrope), shared styles | `src/styles/custom.css` |

Full-bleed sections use `margin-inline: calc(50% - 50vw)` plus `var(--rail-half)` in their padding so their content clears the navigation rail.

## Dungeon Quest Atlas (`/dungeons/`, `/es/mazmorras/`…)

A database of the addon's data in 10 languages (en, es, de, fr, it, pt, ru, ko, zh, tw): dungeons, raids, a page per boss, quest, chain and item, events, journeys, tier sets, search and tutorials. One catch-all route (`src/pages/[...atlas].astro`) builds every page from `src/lib/atlas/data.ts` (`pages()`, `url()`); localized slugs in each language's script.

| Step | Command | Output |
| --- | --- | --- |
| Addon data (runs the addon's Lua in wasmoon; `DQA_DIR`, default `../DungeonQuestAtlas`) | `npm run atlas:extract` | `src/data/atlas/addon.json`, `locales.json` |
| Names and tooltips from Wowhead (Forever, Classic as fallback), cached and retried | `npm run atlas:names` | `src/data/atlas/wowhead/<lang>.json` |
| Maps (client tiles stitched) and the addon's art | `npm run atlas:maps` | `public/atlas/maps/`, `public/atlas/art/` |
| Game UI pieces from the client (list: `scripts/atlas/ui-assets.json`) | `npm run atlas:ui` | `public/atlas/ui/` |
| Boss models: M2 + skin + textures + the Stand loop as `.glb`, and each model's framing | `npm run atlas:models` (`-- <display ids>` to rebuild some) | `public/atlas/models/`, `src/data/atlas/frames.json`, `models.json` |
| Self-check of slugs and formats | `npm run atlas:check` | |

- Client files come from wago.tools for the WoW Forever build in `scripts/atlas/wago.py` (`BUILD`); downloads are cached in `.cache/wago/`.
- 3D: creature bosses only (179). Humanoid bosses show their picture until the character pipeline (race model + baked texture + hair + item geosets, `Characters` in `models.py`) also handles `.skel` skeletons, attachments (helms, shoulders, weapons) and drops unused geosets; the tier-set dressing room builds on it.
- Item tooltips are one popover per item and page; the page script moves them out of hidden tabs so every link shows them.
- Fonts: Marcellus (Friz Quadrata look-alike) and Goodmountain (Morpheus), Forum for Cyrillic and digits, Noto Serif KR/SC/TC for Korean and Chinese.

## Admin panel in production

`/keystatic` on the live site commits to `main` through the GitHub App `pirson-s-addons-keystatic` (owned by SrPirson). Its redirect URIs must include `https://wow.pirson.dev/api/keystatic/github/oauth/callback`; the `KEYSTATIC_*` variables live in Coolify. To create a new app, run `PUBLIC_KEYSTATIC_GITHUB=1 npm run dev` and open `/keystatic/setup` (setup only runs in dev).

Saves from the live panel are commits: run `git pull` before editing locally.

## Deploy

A push to `main` deploys: Coolify (on the home Proxmox server) builds the `Dockerfile` and replaces the container without downtime, behind Cloudflare Tunnel and Traefik. Accounts and analytics live in PostgreSQL: `src/lib/db.ts` creates its own tables on start; Better Auth's (`user`, `session`, `account`, `verification`) come from `npx @better-auth/cli migrate`.

The image holds only the built site (`dist/`, about 1.2 GB of static pages), production dependencies and the files the server reads at runtime (`src/data/`, `public/`). Coolify's hourly Docker cleanup deletes old images, so rolling back means redeploying an older commit.

| Variable | Use |
| --- | --- |
| `DATABASE_URL` | PostgreSQL connection |
| `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL` | Sessions; the public URL (`https://wow.pirson.dev`) |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Google sign-in (redirect `/api/auth/callback/google`) |
| `BNET_CLIENT_ID`, `BNET_CLIENT_SECRET` | Battle.net sign-in (redirect `/api/auth/oauth2/callback/battlenet`); `BNET_REGION`, `BNET_NAMESPACE` optional |
| `RESEND_API_KEY` | Account emails (verify, reset, welcome, password changed); without it they are only logged. `MAIL_FROM` optional |
| `TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY` | Cloudflare Turnstile on sign-up and password reset (`src/components/account/Captcha.astro`); without them there is no captcha |
| `CF_API_TOKEN`, `CF_ZONE_ID` | Optional: IP bans from `/admin/bans` also apply at Cloudflare |
| `KEYSTATIC_GITHUB_CLIENT_ID`, `KEYSTATIC_GITHUB_CLIENT_SECRET`, `KEYSTATIC_SECRET` | Keystatic in production |
| `PUBLIC_KEYSTATIC_GITHUB_APP_SLUG` | Keystatic; a build variable, baked into the client |

Analytics store the visitor's country and city from Cloudflare's `cf-ipcountry` and `cf-ipcity` headers (the zone's "Add visitor location headers" managed transform must stay on).

Phones: the header hides the language picker and the social menu below 50rem, so the navigation drawer (`SideNav.astro`) carries them. Turnstile's flexible widget is at least 300px wide; below 350px the compact one is used.

The first admin is set by hand in the database (`update "user" set role = 'admin' where email = ...`).
