# Bolo 3D

A three.js learning app for a 4 to 5 year old: a 3D pet that levels up, with habits, maths (to 1000), English, Chinese and tracing. It ships as ONE self-contained `index.html` (no server, works offline), played mostly on a phone in landscape.

## Commands
- Install: `npm ci` (set `PUPPETEER_SKIP_DOWNLOAD=1` if a system Chrome is used)
- Build: `npm run build` (esbuild bundles `src/main.js` and inlines it into `src/template.html` at `/*BUNDLE*/`, writing `index.html` and `dist/index.html`)
- Content checks: `npm test` (fast, no browser)
- Browser checks: `npm run test:browser` (puppeteer; set `CHROME_PATH` to use a local Chrome). The "every activity starts" test takes several minutes.
- Everything: `npm run check`. CI runs the same in `.github/workflows/ci.yml`; changing `version` in package.json on main (or a `v*` tag) runs `release.yml`, which attaches the built page to a GitHub release.

## Rules (most important first)
1. **Always verify on a phone.** Test landscape 742x295 and 844x390 as well as 1280x720. Tap targets at least 38px, no pinch or double-tap zoom, nothing in the bottom-right 64px corner (an app button sits there), nothing cut off the bottom. The phone tests in `tests/browser.test.mjs` enforce this; extend them for new screens.
2. **Original characters and art only.** No characters, names, art or music from existing games, shows or franchises.
3. Keep it one offline file: no CDNs, fonts or assets fetched at runtime. Bundle must stay under 2 MB (CI checks).
4. Words are for a 4 year old: short, kind, spoken aloud by speech synthesis. Never shame a wrong answer.
5. Don't hand-edit `index.html` or `dist/`; edit `src/` and rebuild. Don't commit `node_modules`, `dist`, `index.html` or `test-results`.
6. Saved progress lives in `localStorage` key `bolo3d.v1`. Don't rename the key or remove fields without a migration.

## Repository map
- `src/main.js` app shell, save state, resize/phone scaling (`--u` CSS unit, `body.short` when height < 430), `go(where, arg)` router
- `src/game.js` base class for activities; `src/games*.js` the activities; `src/games.js` maps game names to classes
- `src/curriculum.js` subjects, topics, levels (easy/medium/hard units like `ma1e`) and `levelOpen()`; pure, no imports, tested in node
- `src/map.js` the stepping-stone path per unit; `src/learn.js` subject/topic/level pages
- `src/pin.js` (pure) and `src/parents.js` grown-ups PIN gate; unlocks live in `S.unlock = { all, lv: { unitId: true } }`
- `src/letters.js`, `src/hanzi.js`, `src/games_zh.js` tracing stroke data; `src/challenge.js` level challenges
- `src/games_street.js` the street hub (`go('street')`), star bank and shops; `src/money.js` (pure) shop prices and coins on the counter; save keys `S.coins`, `S.toys`, `S.gift`
- `src/chart.js` star chart logic (jobs, wishes, streaks, badges; shares `S.stars`), `src/chartui.js` its page; `src/stories.js` shelf books, `src/bookui.js` the reader; `src/videos.js` video shop logic (5 stars a video, YouTube links only), `src/videoui.js` the shop and TV pages
- `olares/bolo/` Olares app chart (nginx serves the built `index.html` from a ConfigMap); `npm run olares` packages it to `dist/bolo-<version>.tgz`. Bump `Chart.yaml` version and `OlaresManifest.yaml` metadata.version together.
- `src/bolo.js` the pet; `src/chars/` Chinese character stroke data; `src/world.js` the room; `src/gfx.js` models and outfits; `src/audio.js` synthesised sounds
- `window.__app` exposes `go`, `app.S` etc. for tests

## Adding content
- New activity: add it to a topic in `curriculum.js` (ids are `unit.N` by position, challenge is `unit.c`), use an existing game name and icon or add them; `npm test` checks every activity points at a real game, icon and stroke data.
- New tracing shape: add strokes and one hint per stroke; tests check the counts match.

## PRs
All changes go through a pull request into `main`; nobody pushes to `main` directly. CI must pass and Factory Droid reviews every PR automatically (`.github/workflows/droid-review.yml`); comment `@droid review` to ask again. Fix or answer each review comment before merge. Small, focused changes. Run `npm run build && npm test` and the phone browser tests before asking for review, and include a 742x295 screenshot for UI changes.
