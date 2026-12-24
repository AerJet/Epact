# Epact v2

A calm, energy-aware productivity suite. Built around your battery, not a ticking clock.

Local-first (IndexedDB) with optional Supabase sync, full-page markdown notes with wikilinks,
paper calendar with ink stamps, offline lo-fi soundscape, and a zero-decay XP garden.

## Stack

React 18, TypeScript, Vite, Tailwind CSS, Framer Motion, Dexie, @supabase/supabase-js.

## Deploy (GitHub Pages)

The repo deploys automatically to GitHub Pages on push to `main` via
`.github/workflows/deploy.yml`. The site is served from `https://<user>.github.io/Epact/`
(`base: '/Epact/'` in `vite.config.ts`, `404.html` generated at build time, hash-based routing).

In Settings → Pages, set Source to "GitHub Actions".

## Environment

Optional cloud sync reads `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` at build time.
Without them, Epact runs fully as guest mode on local storage.
