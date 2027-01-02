# Christmas Season (1.3.5) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship the approved December-only Christmas content as 1.3.5.

**Architecture:** A pure `src/game/season.ts` decides "is it December" and
whether a seasonal item is listed. Item data gains `season?: 'christmas'`.
Rendering adds one glaze branch, one static rim branch and one exit effect;
decorations are static SVG overlays positioned like the map friends.

**Tech Stack:** TypeScript, Vite, Canvas 2D, Capacitor 8, node:test.

**Spec:** docs/superpowers/specs/2026-12-07-christmas-season-design.md

## Global Constraints

- Ids: `hearth`, `frosted`, `candy-cane`, `snow-puff`, `gingerbread`, `snowman`, `santa`.
- Prices: Hearth 0 (claim), Frosted 250, Candy cane 250, Snow puff 150, Ginger 250, Frost 300, Santa 350.
- Season: 1 to 31 December inclusive, device local time.
- Unowned seasonal items hidden outside December; owned ones always listed and usable.
- No enums or parameter properties in tested code; Australian spelling; no em dashes.
- Board rules: no sparkles, no gradients for depth, tile colours unchanged.
- Never hand-edit `src/game/characters.ts` or `src/game/levels.json`.

## Review Focus

- A player who owns `hearth` in February still sees and can select it (test in Task 1).
- A free price-0 seasonal theme is not treated as owned by default (test in Task 1).
- A save holding an unknown or seasonal setting id loads without crashing (existing reconcile covers ids; checked in Task 1).
- Christmas friends never enter the day-7 gift order (Task 3: `kind: 'shop'`).
- The date is re-read on resume, so a session left open past 31 December hides the items (Task 4).

---

### Task 1: Season rule

**Files:** Create `src/game/season.ts`, `test/season.test.ts`.

**Interfaces:** Produces `type Season = 'christmas'`,
`isChristmasSeason(now: Date): boolean`,
`listedInShop(item: { season?: Season }, owned: boolean, now: Date): boolean`.

- [ ] Tests: 30 Nov 23:59 false; 1 Dec 00:00 true; 31 Dec 23:59 true; 1 Jan false; non-seasonal item always listed; seasonal unowned listed only in December; seasonal owned listed in February.
- [ ] Run `node --test test/season.test.ts`, see it fail; implement; see it pass; commit.

### Task 2: Seasonal cosmetics

**Files:** Modify `src/game/theme.ts` (add `season?` to `Theme`, add `hearth`),
`src/game/cosmetics.ts` (widen `GlazeId`, `EffectId`, `RimId`; add `season?`
to info types; add `frosted`, `snow-puff`, `candy-cane`), `src/game/render.ts`
(Frosted branch in `drawGlazeLayer`), `src/game/rim.ts` (Candy cane in
`drawRimStatic`), `src/game/particles.ts` (`snow-puff` in `EFFECT_MS`, build
with petal positions, draw round snow clumps).

- [ ] Hearth: dark theme, pine-green tray, brass rim, cranberry lip; text contrast like Slate.
- [ ] Frosted: matte-style inset plus a frost band along the top of each tile in `tint(base, 0.7)`.
- [ ] Candy cane: white band with red diagonal stripes, clipped to the band ring; not in `ANIMATED_RIMS`.
- [ ] `npm test`, `npm run typecheck`; commit.

### Task 3: Christmas friends

**Files:** Create SVGs in `design/depth/characters/` (`gingerbread-*`,
`snowman-*`, `santa-*`, map and side), add entries to `characters.json`
(`kind: 'shop'`, `homeChapter: 8`, `season: 'christmas'`), extend
`scripts/import-depth-art.mjs` to carry `season`, run it.

- [ ] Run `node scripts/import-depth-art.mjs`; check `characters.ts` has the three with `season: 'christmas'`; commit.

### Task 4: Shop listing and claim

**Files:** Modify `src/main.ts` `renderShop`, `shopAction`.

- [ ] Filter every tab with `listedInShop(item, owned, new Date())`; seasonal rows first with a "December only" tag while in season.
- [ ] Price-0 seasonal theme: button "Claim free", adds to `unlockedThemes`.
- [ ] Price-0 check in `cosmeticRow` must not treat seasonal items as owned.
- [ ] Re-render the open screen on `visibilitychange` so the season is re-read.
- [ ] typecheck, tests; commit.

### Task 5: Decorations and Christmas Kiln

**Files:** Create `public/depth/xmas-tree.svg`, `xmas-present.svg`,
`xmas-wreath.svg`, `public/maps/christmas-background.svg`; modify `src/main.ts`
(`placeFriends`, `placeCompanion`, `renderChapter`, `startDaily`, daily title), CSS.

- [ ] In season: three trees per chapter map at fixed offsets from nodes 1, 9 and 16 on the open side; a present or wreath beside each map friend and the companion.
- [ ] In season: Daily Kiln sessions use `christmas-background.svg`; Daily screen title "Christmas Kiln".
- [ ] typecheck, tests; commit.

### Task 6: Verify and release build

- [ ] `npm run dev`, force December, screenshot Hearth tray, shop, Christmas Kiln, friends into `marketing/christmas/`.
- [ ] Version 12 / 1.3.5, release notes, build, sync, `bundleRelease`, jarsigner; commit and push.
