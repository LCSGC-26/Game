# Christmas season (1.3.5) design

Agreed with the owner on 7 December 2026 (approved with the snowman added).

## Why

Give Glazeway something festive for December that players notice, that gives
Google Play a real in-game event to promote (Play Console → Promotional
content), and that adds a few coin purchases. It has to ship as 1.3.5 by about
12 December so the Play event can be approved before Christmas.

## Goals

- The game feels like Christmas all December, then quietly goes back to
  normal on 1 January.
- A free festive tray that is the headline of the Play event.
- New December-only shop items: three friends, a glaze, a rim and an effect.
- Anyone who claims or buys a Christmas item keeps it forever and can use it
  all year.

## Non-goals

- No server, remote config or live-ops tooling. The season is driven by the
  phone's local date.
- No change to levels, rules, the ad policy or difficulty.
- No real-money purchases.

## Anti-goals (a failure even if it works)

- Anything that breaks the board rules in CLAUDE.md: no random sparkles,
  stars or messy textures on the board by default; depth from geometry, not
  gradients; tile colours (Okabe-Ito) never change.
- Pressure mechanics: no countdown timers, no "only 3 days left!" nags. The
  shop may say "December only" once, quietly.
- A bought item vanishing from a player's collection after December.
- Red/green trays or chrome that make the red or green tiles harder to read.

## Constraints

- Saves are append-only: new ids are added, never renamed.
- Tests run under Node's TypeScript stripping: no enums, no parameter
  properties in anything tests import.
- Character data is generated: add entries to
  `design/depth/characters/characters.json`, art to
  `design/depth/characters/`, then run `scripts/import-depth-art.mjs`.
  Never hand-edit `src/game/characters.ts`.
- Low-end Android: decorations are static SVGs; no new per-frame work except
  the chosen exit effect.

## Approaches considered

1. **Local date check (chosen).** A tiny `season.ts` decides "is it December"
   from the device clock. Free, works offline, nothing to run. Someone can
   change their clock to shop early; harmless.
2. **Remote flag (Firebase Remote Config or a JSON file on GitHub Pages).**
   Lets the season start or stop without a release, but adds a network call,
   a privacy-policy change and failure modes to an offline game. Rejected.
3. **Ship it as permanent content.** Simplest, but the owner wants December
   exclusivity and an event to advertise. Rejected.

## The design

### Season rule

`src/game/season.ts` (pure, tested):

- `isChristmasSeason(now: Date): boolean` returns true from 1 December to
  31 December inclusive, local time.
- Items carry `season?: 'christmas'`. Helper
  `inShop(item, owned, now)`: an item with a season is listed only in season
  **or** if already owned. An unowned seasonal item outside December is
  hidden entirely, as if it did not exist.
- Owned seasonal items are always usable and always listed as owned.

### Items

| Item | Kind | Price | Look |
| --- | --- | --- | --- |
| Hearth tray | tray theme | free to claim | Deep pine-green slate, warm brass rims, cranberry tray lip. Dark theme. |
| Frosted | glaze | 250 | Icing-sugar finish: matte body, soft white frost along the top edge of each tile. |
| Candy cane | rim | 250 | Static red-and-white diagonal stripes, enamel shine. Not animated. |
| Snow puff | exit effect | 150 | A small puff of white snowflakes at the gate, drifting down and fading in under a second. Respects reduce motion. |
| Ginger the Gingerbread Man | friend | 250 | Iced gingerbread biscuit with gumdrop buttons. Home: Snowy Peaks (chapter 8). |
| Santa | friend | 350 | Round, jolly, sack over shoulder. Home: Snowy Peaks (chapter 8). |
| Frost the Snowman | friend | 300 | Three snowballs, coal buttons, carrot nose, knitted scarf and a twig arm. Home: Snowy Peaks (chapter 8). Added by the owner on 7 December. |

- The Hearth tray shows a "Claim" button at price 0. Claiming adds it to
  `unlockedThemes`. Unclaimed after December, it disappears until next
  December.
- Ids: `hearth`, `frosted`, `candy-cane`, `snow-puff`, `gingerbread`,
  `santa`, `snowman`.

### December decorations (automatic, nothing to buy)

- **Trees on maps:** a few small fir-tree SVGs placed on each chapter map in
  December, positioned per chapter so they never cover a level node or a
  friend. Drawn like the existing friends (flat shapes with an extruded
  side), not glowing.
- **Decorations by friends:** each owned friend standing on a map, and the
  friend beside the board, gets a small decoration next to them (a wrapped
  present, alternating with a little wreath).
- **Christmas Kiln:** in December the Daily Kiln uses a festive snowy
  background (`public/maps/christmas-background.svg`, a winter village with
  fir trees, lit windows and wreaths) instead of the rotating chapter
  scenery, and its title reads "Christmas Kiln".
- On 1 January everything above disappears with no release needed.

### Shop

- Christmas items sit at the top of their shop tab with a small "December
  only" tag while in season.
- Outside December: owned Christmas items appear in their normal place,
  marked owned; unowned ones are hidden.

## Builder's calls (from the review, owner can override)

- **Art:** drawn in-house as SVG, matching the existing friends in
  `design/depth/characters/` (flat shapes, extruded underside, soft ground
  shadow, `-map` and `-side` files), then run through
  `scripts/import-depth-art.mjs`. Same for trees, decorations and the
  Christmas Kiln background.
- **Cut line if 12 December gets tight:** Hearth tray and Christmas Kiln
  ship first (the Play event needs them), then rim and glaze, then Snow puff,
  then the three friends, then map trees and decorations. Anything that misses
  1.3.5 follows in 1.3.6 within December.
- **Hearth claim:** a price-0 theme claimed only through its Claim button;
  claiming is permanent, so a selected Hearth never becomes unavailable.
  `season?` is added to the theme, glaze, rim, effect and character info
  types, and the id unions widen; Candy cane is not in `ANIMATED_RIMS`.
- **Friends:** shop only, never in the day-7 gift order. They stand in
  Snowy Peaks beside Flurry using the existing friend slots.
- **Frosted readability:** the frost is a lightened tint of the tile's own
  colour, not pure white, so pale tiles keep their edge; colour-blind shapes
  still draw on top. Checked on the yellow and sky-blue tiles.
- **Snow puff and reduce motion:** behaves like the other exit effects under
  reduce motion; capped at the same particle count as Petals.
- **Christmas Kiln:** every Daily Kiln session and the Daily screen title use
  the festive look in December, including a day already in progress.
  Streaks, rewards and badges are unchanged.
- **Date check:** read at launch and again whenever the app resumes, so the
  season ends cleanly after midnight on 31 December.
- **Tests:** `season.ts` (date edges, shop listing rule) and save
  reconciliation of the new ids; the existing level replay is untouched.

## After the build

- Release 1.3.5 to production, with release notes naming the festive tray.
- Create a Play Promotional content event ("Christmas at Glazeway", 1 to
  31 December or from approval) with a 1920 x 1080 image made from game art.
- Update `store/LISTING.md` and `docs/STATUS.md`.

## Left to the builder

- Exact colours within the rules above, tree positions per chapter, the
  frost and stripe rendering, and the snowflake drawing.
- Whether decorations by the board-side friend are part of the friend SVG
  layer or a separate overlay.
