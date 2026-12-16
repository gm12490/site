# AGENTS.md — ELIXIR-IT Training Platform

This repository is the **official website of the ELIXIR-IT Training Platform** (`https://elixir-iib-training.github.io/site/`).
Treat it with care: **never push directly to `ELIXIR-IIB-training/site` `main`**, never delete historical event URLs without adding a redirect, and never expose internal pages.

## Stack & Constraints
- **100% GitHub + Google Forms only.** Do not introduce Cloudflare, Netlify, Formspree, tracking cookies, or external CDN scripts/fonts.
- **Astro 5 (static output)** with `base: '/site'` and `build.format: 'file'` (so GitHub Pages serves `/site/<slug>` cleanly without trailing-slash redirects).
- **Plain modern CSS** with Material Design 3 tokens in `src/styles/tokens.css` (Light + Dark mode via `[data-theme]`). Do not add Tailwind, Bootstrap, jQuery, React, or hardcoded hex colours outside `tokens.css`.
- **Self-hosted variable fonts** (`@fontsource-variable/plus-jakarta-sans`, `@fontsource-variable/inter`) and inline SVG icons (`src/components/Icon.astro`).
- **Search:** `pagefind` (static, built after `astro build`, lazy-loaded on demand).

## Repository Map
- `src/content.config.ts` — Zod schemas for `courses` and `meetings` (single source of truth).
- `src/content/courses/YYYY/*.md` — Training courses.
- `src/content/meetings/YYYY/*.md` — Meetings and workshops.
- `_data/events.yml` — **DO NOT DELETE OR RENUMBER!** Read directly from GitHub by the main `elixir-italy.org` website; every new unique `eventID` (`YYYYNNN`) triggers syndication to the main ELIXIR-IT portal, and it drives the homepage *"Open & Upcoming Training"* section (`endDate >= today` in `Europe/Rome`). On pushes/merges to `ELIXIR-IIB-training/site` `main`, `.github/workflows/deploy.yml` runs `npm run sync-events` (`scripts/sync-events-yml.mjs`) to append any missing active course/meeting with the next unused `YYYYNNN` ID (also checking `git log` so deleted IDs are never reused) and commits it back with `[skip sync]` before building. Existing entries are never altered or deleted; set `syndicate: false` in front matter to opt out.
- `src/data/site.ts` — Site metadata, navigation, years list, feature flags (`showTrainers`, `showCollaborators`, `showNews`), Google Forms URL.
- `src/data/team.json` — ELIXIR-IT Training Team shown on `/people`.
- `src/data/trainers.json`, `collaborators.json`, `news.json` — Hidden/future directories.
- `src/lib/env.ts` — `IS_PRODUCTION` / `IS_STAGING`, `withBase()`, automatic `LAST_UPDATED_ISO`.
- `src/lib/events.ts` — Automatic status derivation (`open`, `ongoing`, `upcoming`, `closed`, `cancelled`) in `Europe/Rome`.
- `src/lib/bioschemas.ts` — Dual-compliant Google + Bioschemas `1.0-RELEASE` JSON-LD (**emitted ONLY when `SITE_ENV=production`**).
- `src/components/` — Reusable UI components (`Header`, `Footer`, `SearchModal`, `EventCard`, `EventListing`, `Icon`).
- `src/layouts/` — `BaseLayout.astro`, `EventLayout.astro`.
- `src/pages/` — Static routes.
- `public/` — Static assets (images deduplicated & compressed to WebP), favicons, `.nojekyll`.
- `scripts/` — Never published (`validate-site.mjs`, `sync-events-yml.mjs`, `optimize-images.mjs`, `run-prod-check.mjs`, `url_inventory.csv`).

## Visibility Rules (Do Not Violate)
- **`/events`** is an **internal table**: keep it `noIndex`, `pagefindIgnore`, excluded from `sitemap`, and **do not** link it in the header, homepage, or footer.
- **`/trainers`**, **`/collaborators`**, **`/news`** are **hidden for future launch** until their corresponding flag in `src/data/site.ts` is explicitly set to `true` and real content is present.

## Common Recipes
- **Add a course:** copy `templates/course.md` into `src/content/courses/YYYY/YYYY-MM-DD-Short_Name.md`. Set `urlSlug` to the exact filename stem. If adding a new year, append it to `SITE.courseYears` (and update `SITE.currentYear` when switching season).
- **Add a meeting/workshop:** same using `templates/meeting.md` under `src/content/meetings/YYYY/`.
- **Add a new section/page:** reuse `src/styles/tokens.css`, `src/styles/global.css` classes (`.section`, `.container`, `.card`, `.btn`, `.chip`, `.badge`), and `BaseLayout.astro`. Keep top navigation to ≤ 5 items.
- **Add images:** place in `public/images/YYYY/` and run `npm run optimize-images` to compress large files to WebP.

## Mandatory Verification Before Opening a PR
```bash
npm run check          # astro check + tsc --noEmit
npm run sync-events -- --dry-run  # preview any _data/events.yml additions
npm run build          # astro build + pagefind
npm run verify         # URL parity, internal links, robots.txt, no leftovers/Liquid leaks
npm run build:prod-check  # verifies SITE_ENV=production (robots.txt + Bioschemas JSON-LD)
```
