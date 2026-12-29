# Status — 22 October 2026 — RESUMED, Play route

Where the project stands, and what a cold start needs to know. Sessions run in
an ephemeral container, so this file is the handover.

## 1.4.1 (29 December 2026): shelf and board guide fixes, sent for production review at 100%

versionCode 15. 1.4.0 went live on 18 December. Neither fix was checked on a
phone, only in the browser at phone size.

Found by the owner on the phone. (1) The pottery shelf showed broken images for
chapters 11 to 20: their pots were never drawn. All ten now exist, and
`test/chapters.test.ts` fails if a chapter has no pot art. (2) The board guide
grew past the screen with no scrolling, so "Got it" was unreachable; the list
now scrolls and the button stays in view. Both live
listings said 39 Potter's Ledger goals; corrected to 69 in the same review.

## 1.4.0 (18 December 2026): chapters 11 to 20, sent for production review at 100%

versionCode 14. Sent with both listings (en-AU and en-US) updated to "400
levels" and the new full-description paragraph. Not checked on a phone: the
phone was not reachable over wireless debugging; level 400 was checked in the
browser preview. Watch Android vitals and reviews for the new obstacles.

Ten new chapters, levels 201 to 400, built two at a time and released
together as 1.4.0. Design: `docs/superpowers/specs/2026-12-15-chapters-11-20-design.md`.
Nothing here is on Play yet, so any level above 200 may still change.

| Ch | Levels | Setting | New obstacle | State |
|---|---|---|---|---|
| 11 | 201-220 | Potters' Harbour | One-way chutes | Built 15 Dec |
| 12 | 221-240 | Rice Terraces | Rail tracks | Built 15 Dec |
| 13 | 241-260 | Fern Gully | Cracked tiles | Built 16 Dec |
| 14 | 261-280 | Old Mill | Heavy blocks | Built 16 Dec |
| 15 | 281-300 | Coral Reef | Glaze pools | Built 17 Dec |
| 16 | 301-320 | Red Centre | Nested pots | Built 17 Dec |
| 17 | 321-340 | Clocktower | Paired blocks | Built 18 Dec |
| 18 | 341-360 | Aurora Fjord | Turntables | Built 18 Dec |
| 19 | 361-380 | Starlit Observatory | Shared gates | Built 18 Dec |
| 20 | 381-400 | The Lantern Kiln | All mixed | Built 18 Dec |

How to add a pair: engine rule in `board.ts` and the solver, schedule in
`laterObstacles()` in `generator.ts`, art and tip card, a config in
`design/maps/build-chapters.mjs` and `scripts/import-chapter-maps.mjs`, then
`node scripts/build-levels.ts <last> --only warm:<from>-<last>,hot:...,white:...`.
At release: the "200 levels" wording in the store listing and copy, the
version bump, and a phone check of every new obstacle.

From chapter 13 on, `laterObstacles()` follows one pattern: the chapter's own
obstacle on every level (`CHAPTER_OBSTACLE`, a lower count on the first ten
levels), the previous chapter's on odd levels after the first three, and any
earlier one (`RETURNING`) on even levels. The generator rejects a level where
lifting the chapter's own obstacle does not shorten the par
(`headlineBites`). Each new pair of chapters adds one setup move to the band
in `profileForLevel()` (levels 241 and up: warm [5,15], hot [5,16], white
[6,17]; levels 281 and up: warm [5,16], hot [5,17], white [6,18]).

Chapters 15 and 16 (17 Dec): a glaze pool re-glazes any block that slides
over it (the last pool crossed wins, and the exit checks the new colour). A
nested pot leaves a 1x1 small pot of its inner colour at the doorway when it
leaves. The solver keeps each block's colour in its state, so these levels
search more states; a full 281-320 build took about 50 minutes. From 15 on,
`returningFor()` also brings back cracks, heavy blocks and pools. The
generator places as many nested pots as fit (at least one), because small
boards often have only one long block to spare. Outliers worth a look before
release: warm 295 (par 22) and warm 284 (par 5).

Chapters 17 to 20 (18 Dec): paired blocks move together (the same direction
and distance, limited by the shorter slide; the link breaks once one exits).
A block that stops covering a turntable turns a quarter turn clockwise about
that cell if the turned cells are free; 1x1 blocks never turn, and during a
drag the turn happens when the finger lifts. A shared gate (`Gate.alt`) swaps
between its two colours after each exit through it. Chapter 20 puts two
different obstacles on every level. Bands: levels 321 and up warm [5,17],
hot [5,18], white [6,19]; 361 and up warm [5,18], hot [5,19], white [6,20].
Turntable levels allow forced exits in the solver, so their par may rarely be
one above optimal. The 321-400 build took 3.5 hours on 11 workers; it now
caches each 5-level job in `scripts/.level-cache/`, keyed on the engine
source, so an interrupted build resumes. New pars run 9 to 23.

## 1.3.6 (16 December 2026): new ad placements, sent for production review at 100%

versionCode 13, built from branch `release/1.3.6` (1.3.5 plus the ad commit
only; chapters 11+ were held back for 1.4.0, which must use versionCode 14+).
AdMob showed 0 requests from Glazeway: the only interstitial check ran on
returning to the menu, and Next skipped it. Now: first ad leaving level 4,
then every 3 levels, plus one per chapter finish; rewarded coin offers
(coin counters, doubled gift and Daily Kiln coins). Design:
docs/superpowers/specs/2026-12-16-ad-placements-design.md. Store listing
"About ads" (en-AU and en-US) and the hosted privacy policy updated the same
day. Not yet checked on a phone with live ads.

## 1.3.5 (10 December 2026): Christmas season, sent for production review at 100%

versionCode 12. Everything in docs/superpowers/specs/2026-12-07-christmas-season-design.md:
the free Hearth tray, Frosted glaze, Candy cane rim, Snow puff exit effect,
and three shop friends in Snowy Peaks (Ginger 250, Frost 300, Santa 350).
src/game/season.ts sells them 1 to 31 December on the device clock; owned
items stay usable all year. In December the maps get decorated trees and a
present or wreath beside owned friends, the companion gets a present, and
the Daily Kiln becomes the Christmas Kiln with its own background.
Checked in the browser preview (screenshots in marketing/christmas/), not
yet on a phone. 1.3.4 went live on 7 December; 1.3.5 was uploaded and sent
for review on 10 December (full roll-out, en-AU and en-US notes). Snowy
Peaks trees get a gold star and baubles in December (December copies of the
chapter 8 art, from scripts/decorate-christmas-trees.mjs). 1.3.5 went live
on 10 December.

Promotional event "Christmas at Glazeway 2026" (Play id 4829376793242873801)
was submitted on 10 December: Time-limited events (Special), all 177
countries, 12 December 00:00 UTC to 31 December 12:00 UTC, previewed on Play
1 day before. Tagline "Claim a free Hearth tray and meet Ginger, Frost and
Santa this December". The 1920x1080 image (marketing/christmas/
play-event-1920x1080.png, built by marketing/christmas/promo-scene.js over
level 34 in the dev page) has no text, as Play requires, and is labelled as
created with AI at the owner's choice. A submitted event can't be edited.
Nothing needs undoing in January: the season rule takes the items out of the
shop on its own.

## Production (4 December 2026): 1.3.2 sent for review

- 30 November: 1.3.2 (versionCode 9, Fourteen SDK removed) published on the
  closed track; second production access application submitted (answers in
  `store/PRODUCTION-APPLICATION.md`). Approved by 4 December.
- 4 December: first production release created from the library bundle 9
  (1.3.2), full rollout, 177 countries plus rest of world, notes "Welcome to
  Glazeway! ...". Sent for Google review. Data safety unchanged.
- Live in production by 4 December (178 countries). Owner's phone is an
  AdMob test device.
- AdMob showed "Limited ad serving": the app is now linked to its Play
  listing, and the listing's Website is set to https://lcsgc-26.github.io
  (app-ads.txt is live there and correct). Verification fails only because
  Google had not crawled the site yet. **6 December: AdMob shows Glazeway
  as Verified and Ready**, so ads now serve without the limit.
- 6 December: no ads at all in 1.3.2. Logcat showed the UMP consent check
  failing ("Publisher misconfiguration: no form(s) configured"), and
  `initialiseAds()` then skipped `AdMob.initialize`, so the SDK never
  started (the daily gift's rewarded button granted the reward without an
  ad). Fixed both ways: a European regulations message "Glazeway consent"
  is published in AdMob Privacy & messaging (with a Do not consent button,
  privacy URL set), and 1.3.3 (versionCode 10) starts the SDK even when the
  consent check fails. 1.3.3 sent for production review at 100%.

## 1.3.0 (18 November 2026): obstacles and cosmetics, built, not yet on a phone

- Obstacles, ruled in `board.ts` and mirrored in the solver: stacked pots
  (restyled crates), raw clay that must cross a kiln tile before it can
  leave, wet clay that stops a slide, and kiln doors keyed to another
  colour. Warm starts them at 30 / 60 / 100, Hot at 20 / 40 / 70, White-hot
  at 10 / 25 / 50. A tip card introduces each one.
- Shop: tray rims (Neon kiln, Lava, Raku, Celadon), Ember / Sage / Midnight
  kiln trays, sparks / steam / spinning-pot exits, kiln-flash and gold-drip
  wins.
- Pack version 3. `pack-history.ts` keeps every earlier pack's pars, so a
  save migrates its stars on every heat. Planning depth: Warm 3.95, Hot 4.74,
  White-hot 5.21.
- Signed bundle is versionCode 7. Still to check on the phone: obstacles and
  tip cards, rims at gates, win effects in a real win, reduce motion.

## 1.2.0 (18 November 2026): harder levels and Kiln heat

From closed-test feedback ("too easy, no way to make it harder").

- Levels 4 to 200 rebuilt for planning depth (the longest run of setup
  moves before a block can leave): average 3.46, was about 1.4. Levels 1 to
  3 are unchanged. Measured by `node scripts/_stats.ts`.
- Kiln heat in Settings and on the level map: Warm, Hot (depth 4.05),
  White-hot (4.28), each a pre-built pack (`src/game/levels*.json`).
  Rebuild with `npm run levels -- 200` (about 80 minutes on 11 processes;
  `--only heat:from-to` rebuilds a range).
- Old saves keep their stars (`src/game/migrate.ts`).
- versionCode 5, signed bundle built 18 November. Not uploaded yet.
- Next update (owner's order): stacked pots at level 10, raw clay and
  kiln tiles at 30, wet clay at 60, kiln doors at 100; then tray rims
  (neon, lava, raku, celadon), tray colours, exit and win effects.

## Why it was paused, and why it is back

It was paused on 21 September over Play's closed-test rule for personal
accounts: **12 testers for 14 continuous days**, genuine use checked. The
developer account was already paid for, so the Play route is back on, with
testers to be recruited on Reddit. The rule itself is unchanged since it
dropped from 20 to 12 in December 2024.

## Audit against the mobile-game playbook (22 October)

`.claude/skills/mobile-game-dev/` now carries an MIT-licensed playbook from
someone who shipped seven Canvas-in-Capacitor games, including a Block Jam, on
a low-end Android phone. Checking this codebase against it found:

| # | Finding | Severity |
| --- | --- | --- |
| 1 | **Haptics never fire on Android.** `navigator.vibrate` needs the `VIBRATE` permission, which the manifest does not declare, so the setting defaults on and does nothing. `@capacitor/haptics` declares it and gives proper impact styles. | Bug |
| 2 | **The board redraws every frame, forever**, including `shadowBlur` inner shadows on the tray and every gate slot. On a weak GPU that is the jank, heat and battery drain the playbook measured. Static layers belong in a cached offscreen canvas, with redraws only while something moves. | Performance |
| 3 | **`devicePixelRatio` is uncapped.** A 3.5x phone pushes about 3x the pixels of a 2x cap for no visible gain. | Performance |
| 4 | **`getBoundingClientRect()` runs on every pointer event** in `input.ts`. Cache it per gesture. | Minor |
| 5 | **The name collides.** "Color Jam" (`com.mobsmile.colorjam`) and "Color Jam Block Puzzle" — the same mechanic — are already on Play. The display name can change later; the package id `com.tilekiln.colourjam` cannot once uploaded. | Decision |
| 6 | **Edge-to-edge is unverified.** `targetSdk 36` enforces it, and the playbook found Capacitor 8 reporting a 0 px bottom inset on Android 10, putting buttons under the navigation bar. Needs a real-device check. | Risk |
| 7 | **System text size untested.** WebView scales CSS text with the phone's font setting; the menu has not been checked at 1.15x or 1.3x. | Risk |

### Follow-up on the laptop (22 October)

- **1 fixed.** `@capacitor/haptics` replaces `navigator.vibrate`: a light
  impact when a block exits, a success notification on a win.
- **2 fixed.** Tray, floor and gates paint once per level into a cached
  layer; frames are requested only on change and keep running only while
  sparks, confetti or the hint pulse move. Measured at phone size: zero
  frames while idle, and the cached board is pixel-identical to before.
- **3 fixed.** `canvasScale()` in `render.ts` caps the ratio at 2.
- **4 was a misreading, no change.** `getBoundingClientRect()` runs only in
  `toCell()`, which only `onPointerDown` calls; moves work from pointer
  deltas. That is already once per gesture, as the playbook asks.
- **5 settled: the game is now Glazeway**, package id
  `com.tilekiln.glazeway`, store title "Glazeway: Colour Block Puzzle". A Play
  search on 22 October found no app by that name. Menu, manifest, Android
  strings, listing, privacy policy and feature graphic are renamed; the
  internal save key keeps the old name so saves survive.

### On the owner's phone (22 October)

Galaxy S26 Ultra (SM-S948B), Android 17, gesture navigation, debug build over
USB. Samsung's Auto Blocker blocks USB debugging and has to be switched off
first.

- **Drag feel: good.** The owner played levels 1–9: blocks follow the thumb
  smoothly and go where intended, and the exit and win haptics both fire.
- **6 passed.** Read over DevTools, the WebView gets real insets (40 px top,
  15 px bottom), so Capacitor 8's 0 px bug does not occur here; the controls
  clear the gesture bar. Android 10 itself is still untested. The 2x
  resolution cap holds on the 2.81x screen.
- **7 found a bug, fixed.** At the largest system text (font scale 2.0) the
  one-word "Glazeway" title ran off the screen. `fitTitle()` in `main.ts`
  shrinks it in em to fit; re-measured on the phone at 2.0 it fits exactly,
  and the menu's last line ends above the gesture bar. The game, Settings
  and Promises screens were already fine at 2.0 (the long ones scroll).

## Where things are

Branch `claude/game-research-replication-s2an9t`, open as draft **PR #1**
(no CI configured). It holds everything so far: market research, the game,
three presentation passes, the Android project, store assets and the AdMob
ids. `main` has none of it yet.

The game is **playable and verified**. Levels 1–3 have been solved end to end
through real drag gestures in a headless browser at phone size, 20 tests pass,
and the build is about 31 kB gzipped plus a 33 kB font, with all 200 levels
included and no runtime dependencies.

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # engine rules, solver, and every shipped level
npm run build      # typecheck + production bundle
```

## What is done

- **Engine** — movement and exit rules, a compact breadth-first solver, and a
  generator that builds boards *backwards* from a solved position so an
  unsolvable level cannot exist. 200 levels generated, solved, and
  replay-verified at build time.
- **Game layer** — continuous drag, free unlimited undo/hints/restart, a
  written ad policy enforced by one gate, defensive persistence, synthesised
  audio, four themes.
- **Presentation** — the board as a moulded tray with grooved channels and
  extruded tiles; the menu as juicy capsules with a dominant Play button; the
  header and controls as raised badges, a recessed readout, and caps that
  physically travel.

The reasoning behind each design rule, and the player complaint it answers,
is in [DESIGN.md](./DESIGN.md). The research that picked this game is in
[MARKET-RESEARCH.md](./MARKET-RESEARCH.md).

## Decisions now settled

- **Name:** Glazeway (was Colour Jam).
- **App id:** `com.tilekiln.glazeway`. Permanent once anything is uploaded to
  Play. Future games share the `com.tilekiln.` prefix.
- **Target audience:** 13+. Deliberately *not* child-directed, which keeps the
  app out of Families policy and keeps ad revenue per impression intact.
- **Account type:** personal — so the 12-tester, 14-day closed test applies.
  Testers are being recruited on Reddit.
- **Project licence:** still not chosen. (The bundled font is settled: Baloo 2
  under SIL OFL 1.1, licence text shipped at `public/fonts/OFL.txt`.)

## Android and store: done

- `android/` holds the Capacitor 8 project, targeting **API 36** — mandatory
  for new apps since 31 August 2026 — with the game's own launcher icons at
  every density, an adaptive foreground, and the screen locked to portrait.
- AdMob is wired through `src/game/ads-native.ts`, including the EEA/UK
  consent flow. The real app id and both unit ids are configured; development
  builds still serve Google's test units, enforced by `useTestAds()` rather
  than by remembering to.
- The **rewarded** unit exists but no placement calls `showRewarded()`, so it
  will report zero impressions. That is expected, not a broken integration.
- Release signing reads from `android/keystore.properties`, which is
  git-ignored along with the keystore itself.
- `store/` holds the listing copy, the privacy policy, the 512px icon, the
  1024x500 feature graphic and eight 9:16 phone screenshots (1.1.0, captured
  from a phone with `scripts/phone-screenshots.mjs`) — all regenerable.

## How far the laptop toolchain got

The repo is cloned on the owner's Windows laptop at
`C:\Users\TEST\Documents\LuanOS\Projects\colourjam`, on this branch. Checked
22 October: Node 25, npm 11, Git 2.49, and the Android SDK at
`%LOCALAPPDATA%\Android\Sdk` (platform 37 only; Gradle fetches 36 itself).
**Capacitor 8 needs JDK 21.** The JDK on `PATH` is 17 (too old) and Android
Studio's bundled one is 25 (too new for Gradle 8.14), so Temurin 21 is needed
and `JAVA_HOME` must point at it for builds. The signing key had not been
generated when work stopped. [PUBLISHING.md](./PUBLISHING.md) carries both bash and PowerShell
forms of every command from that point on.

**First builds done 22 October.** `assembleDebug` and `bundleRelease` both
pass on the laptop with `JAVA_HOME` set to JDK 21 (Gradle fetched platform 36
and build-tools 35 itself). The upload key is `android/glazeway-upload.jks`,
alias `glazeway`; the signed `app-release.aab` is about 6.6 MB, and
`jarsigner -verify` confirms the signature. The merged manifest has the
`VIBRATE` permission.

## Play Console (23 October)

Done by the owner in Play Console, step by step:

- **App created**: "Glazeway: Colour Block Puzzle", `com.tilekiln.glazeway`,
  English (Australia), Game, Free, Play App Signing accepted (Google holds the
  app signing key; `glazeway-upload.jks` is the upload key).
- **Privacy policy** live at https://lcsgc-26.github.io/glazeway-privacy/ (repo
  `LCSGC-26/glazeway-privacy`, a copy of `store/PRIVACY.md`; keep them in step).
  Contact email: luanchild15@gmail.com.
- **App content**: no restricted access; contains ads; content rating
  questionnaire all No; target audience 13–15, 16–17, 18+ only; Data safety as
  in PUBLISHING.md (four AdMob data types); advertising ID used for
  advertising, analytics and fraud prevention; government, financial, health
  and news all No.
- **Store settings**: Puzzle; tags Block puzzle, Sliding puzzle, Logic puzzle,
  Brain teaser, Casual; external marketing on.
- **Main store listing**: text from `store/LISTING.md`, icon, feature graphic
  and six screenshots. No AI translations (the game is English only). Icon and
  feature graphic were labelled AI-generated; screenshots are real captures.
- **Closed testing**: all countries; testers are the Google Groups
  `glazeway-testers@googlegroups.com` (anyone can join, members private) and
  `testers-community@googlegroups.com` (r/TestersCommunity's shared group);
  feedback to luanchild15@gmail.com. Release `1 (1.0)` created from the 23
  October bundle, waiting on Google's review.
- **Not yet asked:** EU trader status. When Play Console asks, check what it
  will display before answering; leaving EU countries out is the fallback if
  it wants the home address shown.

Recruitment posts are drafted in `marketing/reddit-post-v1.0-closed-test.md`,
to go up once the release is approved.

## 1.0.1 (11 November)

The 14-day closed test is done. Engagement was low (about 2.4 minutes per
active user on day one, then under a minute a day), typical of reciprocal
testers. Three testers' comments drove 1.0.1, versionCode 2:

- **Flick to exit**: a fast release whose lane runs clear to a matching gate
  slides out by itself; anything else stays where it was dragged, so no
  level can become unsolvable. The drag axis follows the finger until the
  block moves a cell. Thresholds come from 58 gestures logged on the owner's
  phone: drags released at 0.24 px/ms or less, flicks at 0.57 to 2.13; a
  flick needs 0.45 px/ms and 20 px of travel.
- **Colour-blind shapes** drawn as paths, now on gates as well (they were
  invisibly small there), and on by default. The setting was renamed
  `colourBlindShapes` so old saves pick up the new default.
- **Chapters** of 20 in the level select, headings only (replaced by maps after 1.0.1).
- **Win card** waits 1.1 s (was 620 ms).
- **Five new themes** (Citrus, Meadow, Bubblegum, Seaside, Lantern; design
  and contrast figures in `design/themes/`), and Warm Clay down to 150 coins.

Next: upload 1.0.1 to the closed track, then apply for production with the
answers that say what changed.

## Chapter maps (12 November, shipped in 1.1.0)

The level select is now one illustrated map per chapter instead of a grid,
and each chapter's scenery sits behind its levels on the game screen. The
art was designed in `design/maps/` (see its `NOTES.md`).

- `node scripts/import-chapter-maps.mjs` copies the art into `public/maps/`
  and writes `src/game/chapters.ts` from the node files. Re-run it after
  the design changes; don't edit `chapters.ts` by hand.
- `src/game/map-view.ts` draws the level tiles, stars and the bobbing pin
  from the save, with the design's tile code. The map opens on the chapter
  holding the next level; arrows step between chapters. Nothing is locked
  behind a chapter.
- On the game screen the tool labels sit on plates (theme text can't be
  trusted on a picture) and the "free and unlimited" footer is hidden there.
- Still open from the design notes: weak theme/ground pairings (Citrus on
  the green chapters, Seaside and Porcelain on Snowy Peaks, Warm Clay on the
  clay chapters) and Lantern Gardens being the only dark chapter. Check them
  on the phone before deciding on an outline under the board.
- Shipped in 1.1.0 (versionCode 3), below.

## 1.1.0 (13 November, submitted to the closed track)

The chapter maps plus the depth update (`docs/DEPTH-UPDATE.md`): Daily Kiln,
daily gift, Potter's Ledger, pottery shelf, the four-tab shop with friends,
glazes and effects, a friend standing on the tray, a Levels button on the win
card, a real tune instead of the drone, and the reworked economy.

- 1.0.1 is live on the closed track; the production application is in
  review. 1.1.0 went to the closed track the same day, so when production is
  approved, promote 1.1.0 rather than uploading again.
- Store listing updated with it: new full description, eight screenshots
  captured from the phone (`scripts/phone-screenshots.mjs`), and the short
  description and feature graphic reworded without "free", which Play flags
  as a price word.

## Next steps

1. ~~Fix findings 1–4 above.~~ Done 22 October, see the follow-up.
2. ~~Settle the name (finding 5).~~ Glazeway, 22 October.
3. ~~Build on the laptop and check findings 6–7 on a real phone.~~ Done 22
   October; signed `app-release.aab` built (rebuild it after any code change).
4. Start the 14-day closed test as early as possible; it is the long pole.
   Set up 23 October; once Google approves release 1, post the Reddit drafts
   and keep 12+ testers opted in for 14 days, then apply for production.
5. ~~Register the owner's phone as an AdMob test device.~~ Done 23 October.
   Debug APKs also serve test ads now (`Capacitor.DEBUG`, confirmed true on
   the phone). Still optional: rename the AdMob app and units from Colour Jam
   to Glazeway.

## Worth knowing before changing things

- `npm run levels -- 200` regenerates the pack. It takes roughly five minutes
  and refuses to write if any level fails verification. Level data is
  deterministic from the level number, so regenerating without changing the
  generator produces identical boards.
- The difficulty curve **plateaus at level 91** on purpose. That is the
  anti-"becomes unbeatable" measure, not an oversight.
- Tile colours are fixed across every theme because they carry the rules. A
  theme restyles the tray, the light and the chrome only.
