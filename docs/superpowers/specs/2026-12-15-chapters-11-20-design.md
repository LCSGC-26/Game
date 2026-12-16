# Chapters 11 to 20 (levels 201 to 400): design

Approved by the owner on 15 December 2026.

## Why

Players who finish level 200 have nothing left. Ten more chapters give them a
reason to keep playing, without the "levels become unbeatable" walls that the
plateau at level 91 was built to avoid.

## What

- Ten chapters of 20 levels: levels 201 to 400, in all three Kiln heats.
- **A gentle rise:** each pair of chapters asks for a little more planning,
  never a wall. The main freshness comes from obstacles, not raw difficulty.
- **One new obstacle or block type per chapter.** It starts on the chapter's
  first level, alone, with a tip card. After that it keeps turning up in
  later chapters.
- **Built two chapters at a time, published together** as one update (1.4.0)
  when all ten are done. Nothing ships until then, so any new level can still
  change.

| Ch | Levels | Setting | New obstacle |
|---|---|---|---|
| 11 | 201-220 | Potters' Harbour | One-way chutes |
| 12 | 221-240 | Rice Terraces | Rails |
| 13 | 241-260 | Fern Gully | Cracked tiles |
| 14 | 261-280 | Old Mill | Heavy blocks |
| 15 | 281-300 | Coral Reef | Glaze pools |
| 16 | 301-320 | Red Centre | Nested pots |
| 17 | 321-340 | Clocktower | Paired blocks |
| 18 | 341-360 | Aurora Fjord | Turntables |
| 19 | 361-380 | Starlit Observatory | Shared gates |
| 20 | 381-400 | The Lantern Kiln | All of them mixed |

## Goals, non-goals, anti-goals

- Goal: every new level is solver-proven, replayed at build time, and has a
  par, exactly like levels 1 to 200.
- Non-goal: new characters, shop items or chapter-specific cosmetics.
- Non-goal: changing any shipped level 1 to 200. The packs are append-only,
  so `PACK_VERSION` does not change.
- Anti-goal: a level that feels unbeatable. If a band makes the hint search
  slow on a phone or the solver hits its budget, the band comes down.
- Anti-goal: board art that breaks the house style: no gradients for depth,
  no sparkles, no messy texture. Obstacles are cut into the tray as real
  geometry (grooves, inset rims), like wet clay and kiln tiles are now.

## Approach

Three ways were considered:

1. **Obstacles placed on the finished board, then proven by the solver**
   (chosen). This is how raw clay, wet clay and kiln doors already work: the
   generator builds a solvable board backwards, places obstacles, then the
   solver proves the result and sets par. Static obstacles add no solver
   state, so search stays fast.
2. Teach reverse construction about each obstacle. More solvable candidates
   per try, but every obstacle would need its own reverse rule. Not worth it
   for static obstacles.
3. Hand-designed levels for each chapter's opener. Nicer first examples, but
   400 levels across three heats is too many to hand-check, and it breaks the
   one-pipeline rule.

## Rules for chapters 11 and 12

**One-way chutes (chapter 11).** A chute is a floor cell with an arrow.
A block may only *enter* a chute cell while moving in the arrow's direction.
A block already on a chute may leave it in any direction. Entering against or
across the arrow stops the slide just before the chute, like a wall.

- Data: `Level.chutes?: { x, y, dir }[]`.
- Not on the outer ring of cells, so a gate lane is never cut off by
  accident. Not under a block at the start.

**Rails (chapter 12).** A rail track is a straight run of two or three
floor cells. A block may slide *along* the rails but never *across* them: it
cannot enter a track cell moving across the track's axis. A block already on
a track cell may leave it any way.

- Data: `Level.tracks?: { x, y, axis: 'h' | 'v' }[]`.
- Inside the outer ring, never on a chute or under a block at the start.
- The build only keeps a rail-track level where lifting the tracks would
  make the par shorter, so the rails always change the puzzle.
- Changed during the build (15 December): the first version put rails on a
  block ("this block only slides one way"). Lined up with its own gate, such
  a block almost never needed to move any other way, so the rail changed the
  puzzle on 0 of 400 tries. Floor tracks constrain every block that has to
  cross them, and from the player's side the rule is still "slides along the
  rails".

`src/engine/board.ts` stays the one source of truth for movement and
winning; the solver mirrors it, and a test checks that they agree on every
move of every new level.

## Rules for chapters 15 and 16

Chosen by the owner on 17 December 2026, from two options each.

**Glaze pools (chapter 15).** A pool is a floor cell filled with one of the
level's gate colours. A block that slides over or onto a pool takes the
pool's colour for good (until another pool changes it again), and from then
on it can only leave through a gate of that colour. If one slide crosses two
pools, the last one crossed wins. A raw block keeps its rawness; a heavy
block can be re-glazed too.

- Data: `Level.pools?: { x, y, color }[]`.
- Inside the outer ring, never on another obstacle or under a block at the
  start. Each pool's colour is a colour some gate on the board accepts.
- The build only keeps a level where the pools matter (lifting them makes
  the level unsolvable or changes the par).
- Tip card: "Slide a block through it and the block takes the pool's
  colour." Rejected option: a colour filter that only lets blocks of its
  colour cross (too close to the existing walls and doors).

**Nested pots (chapter 16).** A nested pot is a block of two or more cells
with a small pot of a different colour inside it (shown as a 1x1 inset on its
top face). When the big pot goes out through its gate, the small pot is left
behind on the cell just inside that gate, in the first lane the big pot used.
That cell is always free, because the big pot has just slid through it. The
small pot is an ordinary 1x1 block and needs a gate of its own colour.

- Data: `Block.inner?: number` (the small pot's colour). The small pot gets
  the next free block id when it appears.
- Only on blocks of two or more cells, never on raw or heavy blocks, and the
  inner colour always has a gate on the board.
- Undo puts the small pot back inside the big one.
- Tip card: "Send it out and the little pot inside stays behind." Rejected
  option: a pot stack that breaks after two knocks.

## Difficulty

- Warm: levels 201 to 240 keep the 6x7 plateau tray. Setup-move range goes
  from 5-13 to 5-14, and minimum planning depth stays 3. Later pairs of
  chapters add about one more step, decided when they are built.
- Hot and White-hot: the same +1 on the top of their ranges.
- Obstacles from levels 201 on: the chapter's new obstacle on every level,
  plus one older obstacle (raw clay, wet clay or a kiln door, picked by the
  level's seed) on alternate levels. The chapter's first three levels have
  only the new obstacle.
  - Chutes: two on the first levels, three from level 211.
  - Rail tracks: one track, two from level 231; chutes return on alternate
    levels.
- The build prefers any board inside its band over one above it, however
  much planning the higher one needs (a par-23 level 229 slipped through
  before this).

## Chapter maps

Chapter maps and game-screen backgrounds are built by the scripts in
`design/maps/` in the existing style, then copied in by
`scripts/import-chapter-maps.mjs`. Chapter 10's map keeps the Great Kiln at
its top; chapter 11's map starts below the harbour.

## Tip cards

New cards, in the existing style and voice:

- **One-way chute:** "Blocks can only slide onto it the way the arrow points."
- **Rails:** "Blocks slide along the rails, never across them."

## Working in batches

Each day builds two chapters: rules, solver, generator, art, tips, tests,
maps, then levels for all three heats. `docs/STATUS.md` keeps a checklist of
which chapters are done. The last batch also updates every "200 levels"
mention (store listing, copy, privacy text if any) and makes the 1.4.0
release.

## Left to the builder

- Exact chute and rail art, within the house style.
- Exact map scenery for each setting.
- Seeds, retries and solver budgets, as long as the hint stays instant on a
  phone.
