/**
 * Movement rules.
 *
 * Every rule here is total and deterministic: a move either happens or it
 * does not, and a level is won exactly when every non-crate block has left
 * the board. There is no separate "did the player win" heuristic that can
 * disagree with the board state.
 */

import {
  ALL_DIRS,
  type Block,
  type Cell,
  type Dir,
  DIR_VECTORS,
  type Level,
  type Move,
  type Side,
  blockCells,
  type Chute,
  entryAllowed,
  innerIdFor,
  type Track,
} from './types.ts';

export interface SlideResult {
  /** How many cells the block can travel before something stops it. */
  distance: number;
  /** True when travelling the full distance takes the block off the board. */
  exits: boolean;
}

export function sideForDir(dir: Dir): Side {
  switch (dir) {
    case 'up':
      return 'top';
    case 'down':
      return 'bottom';
    case 'left':
      return 'left';
    case 'right':
      return 'right';
  }
}

/** Which coordinate of a cell indexes along a given wall. */
export function laneOf(cell: Cell, side: Side): number {
  return side === 'top' || side === 'bottom' ? cell.x : cell.y;
}

/** A kiln door is open once a block of its key colour has left the board. */
export function gateIsOpen(level: Level, gate: { key?: number }): boolean {
  return gate.key === undefined || level.blocks.some((b) => b.exited && b.color === gate.key);
}

export function gateCoversLane(level: Level, side: Side, lane: number, color: number): boolean {
  return level.gates.some(
    (g) =>
      g.side === side && g.color === color && lane >= g.start && lane < g.start + g.length && gateIsOpen(level, g),
  );
}

function cellSet(level: Level, cells: Cell[] | undefined): Set<number> {
  return new Set((cells ?? []).map((c) => c.y * level.width + c.x));
}

/** Chutes and rail tracks by cell index: floor cells that limit how a block may enter. */
function entryRules(level: Level): Map<number, Chute | Track> {
  const rules = new Map<number, Chute | Track>();
  for (const c of [...(level.chutes ?? []), ...(level.tracks ?? [])]) rules.set(c.y * level.width + c.x, c);
  return rules;
}

/**
 * A block may only start leaving the board if *every* lane it occupies on
 * that wall is covered by a gate of its colour. This is what stops a block
 * ever ending up wedged half-outside the board.
 */
export function blockFitsGate(level: Level, block: Block, side: Side, color: number = block.color): boolean {
  if (block.kind === 'crate' || block.raw) return false;
  const lanes = new Set(blockCells(block).map((c) => laneOf(c, side)));
  for (const lane of lanes) {
    if (!gateCoversLane(level, side, lane, color)) return false;
  }
  return true;
}

/**
 * The colour a block has after sliding `steps` cells along `vec`: each glaze
 * pool it slides over or onto re-glazes it, and the last one crossed wins.
 * Within one step the pool under the leading cell counts last. The solver
 * mirrors this exactly.
 */
export function glazeAfter(level: Level, block: Block, vec: Cell, steps: number): number {
  if (!level.pools?.length) return block.color;
  const pools = new Map(level.pools.map((p) => [p.y * level.width + p.x, p.color]));
  let color = block.color;
  for (let step = 1; step <= steps; step++) {
    let best = -Infinity;
    let hit: number | undefined;
    for (const c of block.shape) {
      const x = block.pos.x + c.x + vec.x * step;
      const y = block.pos.y + c.y + vec.y * step;
      if (x < 0 || y < 0 || x >= level.width || y >= level.height) continue;
      const pool = pools.get(y * level.width + x);
      if (pool === undefined) continue;
      const proj = x * vec.x + y * vec.y;
      if (proj > best) {
        best = proj;
        hit = pool;
      }
    }
    if (hit !== undefined) color = hit;
  }
  return color;
}

/** The cell just inside the gate a block leaves by, in the first lane it used. */
export function doorwayCell(level: Level, block: Block, dir: Dir): Cell {
  const side = sideForDir(dir);
  const lane = Math.min(...blockCells(block).map((c) => laneOf(c, side)));
  if (side === 'right') return { x: level.width - 1, y: lane };
  if (side === 'left') return { x: 0, y: lane };
  if (side === 'top') return { x: lane, y: 0 };
  return { x: lane, y: level.height - 1 };
}

/** Grid of block ids, or -1 for empty. Exited blocks occupy nothing. */
export function buildOccupancy(level: Level): Int32Array {
  const grid = new Int32Array(level.width * level.height).fill(-1);
  for (const b of level.blocks) {
    if (b.exited) continue;
    for (const c of blockCells(b)) {
      grid[c.y * level.width + c.x] = b.id;
    }
  }
  return grid;
}

function inBounds(level: Level, c: Cell): boolean {
  return c.x >= 0 && c.y >= 0 && c.x < level.width && c.y < level.height;
}

/**
 * How far a block can slide in one direction, and whether that slide takes
 * it off the board.
 */
export function maxSlide(level: Level, block: Block, dir: Dir): SlideResult {
  if (block.exited || block.kind === 'crate') return { distance: 0, exits: false };

  const occupancy = buildOccupancy(level);
  const vec = DIR_VECTORS[dir];
  const side = sideForDir(dir);
  const cells = blockCells(block);
  const limit = level.width + level.height;
  const wet = cellSet(level, level.wet);
  const rules = entryRules(level);
  const caved = new Set((level.cracks ?? []).filter((c) => c.broken).map((c) => c.y * level.width + c.x));
  // Heavy stone shifts one cell per move, however clear the way.
  const reachLimit = block.heavy ? 1 : limit;

  for (let step = 1; step <= limit; step++) {
    let anyOutside = false;
    let blocked = false;

    for (const c of cells) {
      const next = { x: c.x + vec.x * step, y: c.y + vec.y * step };
      if (!inBounds(level, next)) {
        anyOutside = true;
        continue;
      }
      const occupant = occupancy[next.y * level.width + next.x];
      if ((occupant !== -1 && occupant !== block.id) || caved.has(next.y * level.width + next.x)) {
        blocked = true;
        break;
      }
      // A chute only lets a block on along its arrow, a rail track only along
      // the rails. A cell the block already covered is not an entry, so it
      // may always back off one.
      const rule = rules.get(next.y * level.width + next.x);
      if (rule !== undefined && !entryAllowed(rule, dir)) {
        const wasHere = cells.some((o) => o.x + vec.x * (step - 1) === next.x && o.y + vec.y * (step - 1) === next.y);
        if (!wasHere) {
          blocked = true;
          break;
        }
      }
    }

    if (blocked) return { distance: step - 1, exits: false };

    if (anyOutside) {
      // The board edge is only passable through a matching gate wide enough
      // for the whole block, in the colour it has by then.
      if (blockFitsGate(level, block, side, glazeAfter(level, block, vec, step))) return { distance: step, exits: true };
      return { distance: step - 1, exits: false };
    }

    // Wet clay grabs a block: entering a wet cell ends the slide there.
    if (wet.size > 0) {
      for (const c of cells) {
        const x = c.x + vec.x * step;
        const y = c.y + vec.y * step;
        const i = y * level.width + x;
        if (!wet.has(i)) continue;
        const wasHere = cells.some((o) => o.x + vec.x * (step - 1) === x && o.y + vec.y * (step - 1) === y);
        if (!wasHere) return { distance: step, exits: false };
      }
    }
    if (step === reachLimit) return { distance: step, exits: false };
  }

  return { distance: limit, exits: false };
}

export function findBlock(level: Level, blockId: number): Block | undefined {
  return level.blocks.find((b) => b.id === blockId);
}

export interface AppliedMove {
  ok: boolean;
  exited: boolean;
}

/**
 * Applies a move in place. Returns ok=false and changes nothing when the
 * move is not legal, so an illegal drag can never corrupt the board.
 */
export function applyMove(level: Level, move: Move): AppliedMove {
  const block = findBlock(level, move.blockId);
  if (!block || block.exited || move.distance <= 0) return { ok: false, exited: false };

  const reach = maxSlide(level, block, move.dir);
  if (move.distance > reach.distance) return { ok: false, exited: false };

  const exits = reach.exits && move.distance === reach.distance;
  const vec = DIR_VECTORS[move.dir];
  breakCracks(level, block, vec, move.distance, exits);
  const glazed = glazeAfter(level, block, vec, move.distance);
  if (exits) {
    block.color = glazed;
    block.exited = true;
    if (block.inner !== undefined) {
      // The small pot inside stays behind in the doorway the big one used.
      level.blocks.push({
        id: innerIdFor(level, block.id),
        color: block.inner,
        kind: 'block',
        shape: [{ x: 0, y: 0 }],
        pos: doorwayCell(level, block, move.dir),
        exited: false,
        fromId: block.id,
      });
    }
    return { ok: true, exited: true };
  }

  if (block.raw && level.kilns?.length) {
    // Raw clay fires on any kiln tile it passes over or stops on.
    const kilns = cellSet(level, level.kilns);
    for (let step = 1; step <= move.distance && block.raw; step++) {
      for (const c of block.shape) {
        const x = block.pos.x + c.x + vec.x * step;
        const y = block.pos.y + c.y + vec.y * step;
        if (kilns.has(y * level.width + x)) {
          block.raw = false;
          break;
        }
      }
    }
  }
  block.color = glazed;
  block.pos = { x: block.pos.x + vec.x * move.distance, y: block.pos.y + vec.y * move.distance };
  return { ok: true, exited: false };
}

/**
 * Cracked tiles cave in under a block that moves off them: every intact
 * crack the block covered before or during the move, and does not cover
 * at the end of it (a block leaving the board covers nothing).
 */
function breakCracks(level: Level, block: Block, vec: Cell, distance: number, exits: boolean): void {
  if (!level.cracks?.some((c) => !c.broken)) return;
  const at = (step: number): Set<number> => {
    const cells = new Set<number>();
    for (const c of block.shape) {
      const x = block.pos.x + c.x + vec.x * step;
      const y = block.pos.y + c.y + vec.y * step;
      if (x >= 0 && y >= 0 && x < level.width && y < level.height) cells.add(y * level.width + x);
    }
    return cells;
  };
  const covered = new Set<number>();
  for (let step = 0; step <= distance; step++) for (const i of at(step)) covered.add(i);
  const end = exits ? new Set<number>() : at(distance);
  for (const c of level.cracks) {
    const i = c.y * level.width + c.x;
    if (!c.broken && covered.has(i) && !end.has(i)) c.broken = true;
  }
}

/** Every legal move from the current position, for the solver. */
export function legalMoves(level: Level): Move[] {
  const moves: Move[] = [];
  for (const block of level.blocks) {
    if (block.exited || block.kind === 'crate') continue;
    for (const dir of ALL_DIRS) {
      const reach = maxSlide(level, block, dir);
      for (let d = 1; d <= reach.distance; d++) {
        moves.push({ blockId: block.id, dir, distance: d });
      }
    }
  }
  return moves;
}

export function isSolved(level: Level): boolean {
  return level.blocks.every((b) => b.kind === 'crate' || b.exited);
}

export function remainingBlocks(level: Level): number {
  return level.blocks.filter((b) => b.kind !== 'crate' && !b.exited).length;
}

/** Compact key for visited-set lookups in the solver. */
export function encodeState(level: Level): string {
  let key = '';
  for (const b of level.blocks) {
    if (b.kind === 'crate') continue;
    key += b.exited ? `x${b.color}|` : `${b.pos.x},${b.pos.y}${b.raw ? 'r' : ''}c${b.color}|`;
  }
  for (const c of level.cracks ?? []) key += c.broken ? '#' : '.';
  return key;
}
