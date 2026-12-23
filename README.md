# wow.pirson.dev

Free tools for WoW Forever and the guides of every addon of [Pirson's Addons](https://github.com/Pirson-s-Addons), in English and Spanish. Built with [Astro](https://astro.build) + [Starlight](https://starlight.astro.build), a blog ([starlight-blog](https://github.com/HiDeoo/starlight-blog)) Accounts (email, Google, Battle.net) and an admin panel at `/admin`: analytics, users and roles, the content editor, blog comments and the bug / idea reports sent to Discord. Self-hosted with Coolify; dark theme only.

## Develop

```sh
npm install
npm run dev        # http://127.0.0.1:4321
npm run build
```

The variables below go in a `.env` file (gitignored). Addon guides and blog posts live in the database, so without `DATABASE_URL` the site has only the home and the install page (and a production build fails on purpose). Locally, reach the server's database through the SSH tunnel in the server docs (`DATABASE_URL` at `127.0.0.1:55432`).

## Content

| What | Where |
| --- | --- |
| Addon guides, blog posts | Table `page` in the database, edited at `/admin/content/` (id `addons/<slug>`, `es/addons/<slug>`, `blog/<slug>`, `es/blog/<slug>`); loaded at build time by `src/content.config.ts` |
| Home, addons page, tools, install page | `src/content/docs/index.mdx`, `addons/index.mdx`, `tools/*.mdx`, `install.mdx` (+ `es/`), built from components |
| List of tools (home, `/tools/`, side menu, footer) | `src/lib/tools.ts` |
| World map, resources, rotations, talents | `src/data/{world,gather}.json`, `src/data/{rotations,talents}/`, `public/{world,icons}/`; commands in [docs/REDISENO.md](docs/REDISENO.md) |
| Addon data (downloads, clients, texts, quality colour) | `src/data/addons.json`, refreshed with `npm run sync` from the org profile |
| Images | Uploaded from the editor: table `media`, served at `/media/<id>.webp`. Older ones: `public/images/<addons|blog>/<page slug>/` |

- The editor autosaves a draft; **Publish** copies it live (and into `page_revision`, the history to undo an edit by hand) and asks Coolify for a deploy, so the change shows in about 3 minutes. New blog posts start with **Draft** ticked: published but hidden until it is unticked.
- "Edit page" on a guide opens its editor; it is shown only to admins.
- An addon's **cover** (catalog cards, page header) is its `cover` frontmatter field, else the first image of its English guide (`src/lib/covers.ts`).
- `npm run seed` creates the guide of a new addon from its README (sibling repo folder) as a draft in the database; it never overwrites an existing page.

## How the pages are built

| Piece | File |
| --- | --- |
| Route tweaks: no Starlight sidebar anywhere; addon guides become full-width pages with a hero | `src/routeData.ts` |
| Hero dispatcher: home, addons page, addon store-page header, or `PageHero.astro` (tools and other pages) | `src/components/Hero.astro` |
| Home: what you can do (`ToolList.astro`) and the map of Azeroth lit by level | `Home.astro` |
| Addons page header: in-game zone clips cross-fading, with every addon on an action bar | `AddonsHero.astro` |
| Addons page: catalog as item tooltips with search and version filter, install steps, videos (silent preview on hover, YouTube on click) + screenshot marquee, principles and closing band over footage; zone music switch | `AddonsSections.astro` |
| Addons page media: zone clips (`bg/`, 1600 px H.264, no audio), video previews, zone music (`music/`, AAC 96k, off until the visitor turns it on), WoW icons, expansion logos for the game version filter (`eras/`) | `public/media/` |
| Addon guide header, sticky section nav, screenshot galleries + viewer | `AddonHero.astro` |
| Install page (method tabs, steps, folder finder, troubleshooting) | `InstallGuide.astro` |
| Site navigation rail / drawer | `SideNav.astro` |
| Footer: more-addons rail, site footer, XP reading bar, tilt / count-up / reveal effects | `Footer.astro` |
| Dark only | `ThemeProvider.astro` |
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

## Admin panel

| Role | Sees |
| --- | --- |
| `admin` | Everything; changes roles at `/admin/users/` |
| `moderator` | Users (ban), IP bans, comments (hide), reports; no analytics, no content |

Who may open what is `allowed()` in `src/lib/admin.ts`.

**Reports.** Each addon guide ends with *Report a bug* and *Suggest an idea* (`Feedback.astro`), for signed-in users with a confirmed email. While the title is typed, similar posts already in the Discord forum are listed. Sending creates the forum post with the game, Lua error and category tags matched by name, and emails the sender; when a status tag (Planned, Released, Declined…) is added in Discord, the sender gets an email within ten minutes quoting the server owner's latest message in the post (`src/lib/reports.ts`).

## Deploy

A push to `main`, or Publish in the editor, deploys: Coolify (on the home Proxmox server) builds the `Dockerfile` (the build reads the database) and swaps the container once the new one passes its health check (`/health`), behind Cloudflare Tunnel and Traefik. Accounts and analytics live in PostgreSQL: `src/lib/db.ts` creates its own tables on start; Better Auth's (`user`, `session`, `account`, `verification`) come from `npx @better-auth/cli migrate`.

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
| `COOLIFY_API_TOKEN` | Coolify API token with the deploy permission: Publish rebuilds the site with it (`COOLIFY_RESOURCE_UUID` is set by Coolify) |
| `DISCORD_BOT_TOKEN`, `DISCORD_BUGS_CHANNEL`, `DISCORD_IDEAS_CHANNEL` | Bug / idea forms: the bot (Message Content intent; View Channel, Send Messages, Create Posts, Read Message History on both forums) and the two forum channel ids. Without them the forms answer that sending is off |

Analytics store the visitor's country and city from Cloudflare's `cf-ipcountry` and `cf-ipcity` headers (the zone's "Add visitor location headers" managed transform must stay on).

Phones: the header hides the language picker and the social menu up to 72rem, so the "Menu" button opens the navigation drawer (`SideNav.astro`), which carries them. Turnstile's flexible widget is at least 300px wide; below 350px the compact one is used.

The first admin is set by hand in the database (`update "user" set role = 'admin' where email = ...`).

## Roadmap

Redesign in progress, what is done and what comes next: [docs/REDISENO.md](docs/REDISENO.md). Accounts and player tools: [docs/ROADMAP.md](docs/ROADMAP.md).
