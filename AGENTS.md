# AGENTS.md — Allô Numéro

Guidance for coding agents (Claude Code, Codex, etc.) working in this repo. Read this before making changes.

## What this is

**Allô Numéro** is a small, fun web game that helps you learn to **pronounce your own French phone
number** the way French people actually say it. French numbers are 10 digits (`0X XX XX XX XX`) and
are spoken either **by pairs** (each pair as a two-digit number) or **digit by digit**. The hard part
for learners is the 70–99 pairs (`soixante et onze`, `quatre-vingt-douze`, …).

- **UI language: Russian.** The **target language being taught is French.**
- **Comments in code and config files MUST be in English** (hard rule). Human-facing strings stay in
  their natural language: UI text and CLI/script output in Russian, French content in French.
- **French correctness is non-negotiable** — never teach wrong pronunciation. The number→words logic
  lives in `src/lib/core/frenchNumbers.ts`; verify edge cases (16/17, 21/31 with «et», 70–79, 80/81,
  90–99) against a reliable source.
- **No backend, no accounts, no network at runtime.** Voiceover ships as bundled audio clips; all
  state lives in `localStorage`. Fonts are self-hosted (`@fontsource-variable/*`, no Google Fonts)
  and a service worker (`vite-plugin-pwa`) precaches the shell + all clips → true offline / PWA.

## Stack & runtime

- **bun** is the package manager and runtime (`bun.lock`). Do **not** use npm/yarn/pnpm.
- Svelte **5** (runes: `$state`/`$derived`/`$effect`) · TypeScript **6** (strict) · Vite **8** ·
  Tailwind **v4** (`@tailwindcss/vite`) + DaisyUI **v5** · ESLint **10** (flat) · Prettier **3**.
- **No test suite.** Verification = the gate below + the browser preview.

## Commands

```bash
bun install            # install deps (CI uses --frozen-lockfile)
bun run dev            # Vite dev server → http://localhost:5173
bun run build          # vite build → dist/
bun run preview        # serve the production build
bun run lint           # eslint .
bun run format         # prettier --write
bun run format:check   # prettier --check (CI-safe)
bun run check          # svelte-check (the type-safety authority)
bun run gen:audio      # generate French voiceover clips → public/audio/ (one-off, network)
bun run audio:check    # verify all 110 clips exist and are non-empty
bun run audit          # bun audit — vulnerability check
```

### Definition of done (the gate)

Before considering any change complete, all of these must pass:

```bash
bun run check && bun run lint && bun run format:check && bun run build
```

If you regenerated/touched audio, **also** run `bun run audio:check`. If the change is observable in
the browser, verify it in the dev server (preview tools / manual) — don't ask the user to check.

## Project structure

```
src/
  main.ts                  # mounts App.svelte
  app.css                  # Tailwind + DaisyUI custom themes ("telecarte" / "telecarte-dark") + fonts
  App.svelte               # shell: home screen + switches between the 4 trainer modes (via store)
  lib/
    core/
      frenchNumbers.ts      # 0–99 → French words; digit names. The single source of pronunciation truth.
      phone.ts              # parse/validate/format FR number; split into pairs/digits; mark hard 70–99 pairs; random number
      audio.ts              # AudioEngine (Web Audio API): load clips, play a sequence with gaps, onClipStart highlight, correct/wrong tone
    stores/
      state.svelte.ts       # runes state + localStorage persistence: number, settings, light stats, current mode
    components/             # Setup, Home, NumberDisplay
  modes/                    # Coach, Quiz, Dictation, Sprint (Sprint = number trainer: digits / 0–99 / 70–99)
public/audio/               # bundled clips (committed): p00..p99.mp3 (pairs), d0..d9.mp3 (digits)
scripts/
  generate-audio.ts         # Google TTS → public/audio/*.mp3 (idempotent)
  check-audio.mjs           # integrity check (bun run audio:check)
.github/workflows/deploy.yml# GitHub Pages deploy (build + SPA fallback)
```

## Voiceover architecture (how audio works)

You cannot pre-render an arbitrary user-entered number as one file, so we ship **reusable clips** and
concatenate them at runtime:

- **Pair clips `p00.mp3`…`p99.mp3`** — each pair pronounced as in a phone number: value `< 10` →
  «zéro X» (e.g. `06` → «zéro six»); value `>= 10` → the number word (`71` → «soixante et onze»).
- **Digit clips `d0.mp3`…`d9.mp3`** — «zéro»…«neuf» for the digit-by-digit style.

`audio.ts` decodes clips via Web Audio (`decodeAudioData` → `AudioBufferSourceNode`) and schedules a
sequence with a configurable gap; **pace = gap size**, never time-stretch (pitch must not drift).
`onClipStart(index)` drives the synced group highlight in the UI.

- **Clip URLs MUST use `import.meta.env.BASE_URL`** (e.g. `` `${import.meta.env.BASE_URL}audio/p71.mp3` ``)
  — otherwise audio 404s under GitHub Pages (`/<repo>/`).
- Regenerate clips with `bun run gen:audio` (uses the free Google Translate TTS endpoint, needs a
  `User-Agent` header, throttles requests, skips existing files). The TTS engine is isolated in that
  one script — swap it for a premium/offline engine later without touching the app.

## Conventions & gotchas

- **Svelte 5 runes only** — `$state`, `$derived`, `$effect`; module-level shared state lives in
  `*.svelte.ts` files. Mount via `mount()` from `svelte` (not `new App()`).
- **`svelte-check` is the type authority**, not ESLint. ESLint is intentionally non-type-aware so it
  stays green across `.svelte`/`.svelte.ts`; put type fixes through `bun run check`.
- **Randomness:** vary by passing a seed/index where reproducibility matters; plain `Math.random()`
  is fine in event handlers but avoid it in a way that breaks SSR/tests (we have neither, but keep it
  in handlers/effects, not in top-level module init).
- **Audio needs a user gesture** — create/resume the `AudioContext` on the first click/tap (browser
  autoplay policy), not on load.

## State & persistence

- All shared state is in `src/lib/stores/state.svelte.ts` (runes), auto-saved to `localStorage` via an
  `$effect`. Key is versioned (`allo-numero:v1`); when adding fields, default them cleanly for older
  saves (additive changes) and only bump the version for breaking shape changes.

## Design system

French **tricolore** aesthetic — crisp cool-white paper (blanc), France-blue primary (bleu #0055a4),
red accent (rouge #ef4135), with a thin gold (or) secondary for elegance; dark variant on deep French
indigo. Defined as DaisyUI custom themes in `src/app.css` (`tricolore` / `tricolore-dark`). Distinctive
fonts (NOT Inter): **Bricolage Grotesque** (display),
**Hanken Grotesk** (body), **JetBrains Mono** (the number). **Avoid AI-slop tells**: no generic
purple gradients, no Inter/Roboto, no cookie-cutter card hover-lift. The `frontend-design` skill
(`.claude/skills/frontend-design`) is available for UI work.

## Dependencies & supply-chain

- **Versions are ranges (caret) in `package.json`; exact resolutions are pinned in `bun.lock`** (commit it).
- **Cooldown:** `bunfig.toml` sets `[install] minimumReleaseAge = 432000` (5 days) so newly published
  (potentially compromised) versions are not installed. This applies to `bun add`/`update`/`install`.
  Don't lower or remove it without a reason; use `minimumReleaseAgeExcludes` for narrow exceptions.
- **Updating deps:**

  ```bash
  bun outdated          # what's behind (within ranges)
  bun update            # bump within caret ranges, refresh bun.lock
  bun update --latest   # bump majors (review breaking changes!)
  bun audit             # vulnerability check
  ```

  After any update, run the full DoD gate.

## Deployment

GitHub Actions → GitHub Pages (`.github/workflows/deploy.yml`): Bun build, then
`cp dist/index.html dist/404.html` (SPA fallback). Project sites are served from `/<repo>/`, so the
workflow sets `VITE_BASE=/<repo>/`; `vite.config.ts` reads `process.env.VITE_BASE` (defaults to `/`
locally) and audio/asset URLs use `import.meta.env.BASE_URL`. For a user/org site or custom domain,
set `VITE_BASE=/`.

## Working agreement

- Branch off `main`; **commit or push only when asked.** The user controls repo creation, pushes, and deploys.
- **Commit messages follow [Conventional Commits](https://www.conventionalcommits.org/):**
  `type(scope): summary` (`feat`, `fix`, `docs`, `style`, `refactor`, `perf`, `test`, `build`, `ci`,
  `chore`, `revert`). Imperative, lowercase summary. Example: `feat(modes): add listening dictée quiz`.
- **No AI attribution in commits.** Do not add a `Co-Authored-By` trailer or any "generated by" line.
  The repository owner is the sole author.
- Match existing code style and comment density (English comments). Keep diffs focused.
