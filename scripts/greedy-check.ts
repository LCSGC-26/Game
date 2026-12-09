// How many levels fall to "just take out whatever block can leave right now"?
// A level the greedy line solves never asks the player to move a block that
// isn't free first, which is the "same obvious sequence" feedback from Reddit.
// Run: node scripts/greedy-check.ts
import { applyMove, isSolved, maxSlide } from '../src/engine/board.ts';
import { cloneLevel, type Dir, type Level } from '../src/engine/types.ts';
import { readFileSync } from 'node:fs';

const pack = JSON.parse(readFileSync(new URL('../src/game/levels.json', import.meta.url), 'utf8'));
const LEVELS: Level[] = pack.levels ?? pack;

const DIRS: Dir[] = ['up', 'down', 'left', 'right'];

function greedySolves(original: Level): boolean {
  const level = cloneLevel(original);
  for (;;) {
    if (isSolved(level)) return true;
    let exited = false;
    for (const block of level.blocks) {
      if (block.exited || block.kind === 'crate') continue;
      for (const dir of DIRS) {
        const reach = maxSlide(level, block, dir);
        if (reach.exits) {
          applyMove(level, { blockId: block.id, dir, distance: reach.distance });
          exited = true;
          break;
        }
      }
      if (exited) break;
    }
    if (!exited) return false;
  }
}

const bands = new Map<number, { greedy: number; total: number }>();
for (const level of LEVELS) {
  const id = level.id;
  const band = Math.floor((id - 1) / 20) + 1;
  const row = bands.get(band) ?? { greedy: 0, total: 0 };
  row.total++;
  if (greedySolves(level)) row.greedy++;
  bands.set(band, row);
}
for (const [band, row] of bands) {
  console.log(`chapter ${band} (levels ${(band - 1) * 20 + 1}-${band * 20}): ${row.greedy}/${row.total} solved by taking out free blocks only`);
}
