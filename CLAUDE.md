# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
bun dev          # Start Astro dev server (http://localhost:4321)
bun run build    # astro check + astro build → static output in dist/
bun run preview  # Serve the production build locally
bun run lint     # Run astro check (TypeScript + Astro diagnostics)
```

## Architecture

Personal portfolio/blog built with **Astro 6** (static output), **TypeScript** (strict mode via `astro/tsconfigs/strict`), **Tailwind CSS 4** (via `@tailwindcss/vite`), and **MDX** for blog articles.

The site ships zero JavaScript and has no UI framework installed. Every page uses a split layout: a teal side panel (logo and nav in its top row, then the page intro, then social links) beside the content. The panel is pinned only when the window is at least 740px tall (the `tall` variant in `tailwind.css`); in shorter windows it scrolls with the page. Below `lg` the panel becomes a compact top header and the social links move to a footer. The stylesheet is inlined into every page (`build.inlineStylesheets`), so a page is a single request.

**Key directories:**
- `src/pages/` — Astro pages and routes. `articles/[...slug].astro` is the dynamic article route.
- `src/content/articles/` — MDX article source files (managed by Astro Content Collections, schema in `src/content.config.ts`)
- `src/layouts/` — `RootLayout.astro` (head, side panel, nav, footer; pages fill its `panel` slot via `PanelHeader`) and `ArticleLayout.astro` (article wrapper)
- `src/components/` — All `.astro` (static): `PanelHeader`, `PostList`, `WorkCards`, `SectionLabel`, `SocialLinks`, `AuditWidget`, `Prose`, `StructuredData`.
- `src/lib/` — Small utilities (`formatDate.ts`)
- `src/images/` — Static images imported into components
- `src/styles/` — `tailwind.css` (entry) + `prism.css` (syntax highlighting theme)
- `public/og/` — generated share images (git-ignored), written by `scripts/generate-og.mjs` before every build
- `public/_redirects` + `public/_headers` — Cloudflare Pages redirect/header rules

**Path alias:** `@/*` maps to `src/*`

## Content

Articles are MDX files in `src/content/articles/` with YAML frontmatter validated by the Zod schema in `src/content.config.ts`:

```mdx
---
author: Jethro May
date: '2024-01-01'
title: Article Title
description: Short description
# optional: updated, hook, tags
---

Article body here. Standard MDX.
```

The article body is rendered by `src/pages/articles/[...slug].astro` using `getStaticPaths` + `render(entry)`. No need to wrap in a layout manually — `ArticleLayout.astro` is applied automatically by the route.

RSS feed is generated at `src/pages/rss.xml.js` via `@astrojs/rss`; sitemap is the `@astrojs/sitemap` integration (configured in `astro.config.mjs`). Both pull from the same `articles` collection.

## Styling

- Tailwind CSS 4 via the Vite plugin. Config still in `tailwind.config.js` (referenced from `src/styles/tailwind.css` via `@config`).
- Light theme only (no dark mode). Palette and system font stacks are `@theme` tokens in `src/styles/tailwind.css` (`panel`, `paper`, `ink`, `muted`, `amber`, `mark`, `rule`; `font-sans`, `font-serif`, `font-mono`). No webfonts.
- Shared component classes (`.label`, `.panel-link`, `.post-link`, `.ink-link`) live in the `@layer components` block of `tailwind.css`.
- Article typography colours use CSS variables (`--tw-prose-*`) in `tailwind.config.js`, set to the same palette.
- Prism syntax highlighting colours are pinned to sRGB hex inside `pre[class*='language-']` in `prism.css` to keep code blocks visually stable across Tailwind palette updates (oklch vs hex).
- Prettier sorts Tailwind classes (`prettier-plugin-tailwindcss`); Astro files via `prettier-plugin-astro`.
- Code style: single quotes, no semicolons.

## Deployment

Deployed to **Cloudflare Pages** via the GitHub integration. Build command `bun run build`, output `dist/`, Node 20. Required env var: `PUBLIC_SITE_URL`.

`public/_redirects` carries legacy `/posts/*` → `/articles` redirects from the old Next.js site, plus `/rss/feed.{xml,json}` → `/rss.xml`. `public/_headers` carries the security headers (HSTS, X-Frame-Options, Referrer-Policy, X-Content-Type-Options).

## Environment

Requires `PUBLIC_SITE_URL` — see `.env.example`. Note: the `PUBLIC_` prefix is required for client-exposed vars in Astro (replaces the old `NEXT_PUBLIC_` convention).
