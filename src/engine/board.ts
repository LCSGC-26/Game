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
  gateColour,
  normalise,
  turnCells,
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
      g.side === side && gateColour(g) === color && lane >= g.start && lane < g.start + g.length && gateIsOpen(level, g),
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

/** A paired block's partner, while both are still on the board. */
export function partnerOf(level: Level, block: Block): Block | undefined {
  if (block.pair === undefined || block.exited) return undefined;
  const partner = level.blocks.find((b) => b.id === block.pair);
  return partner && !partner.exited ? partner : undefined;
}

/**
 * How far a block can slide in one direction, and whether that slide takes
 * it off the board. A paired block and its partner travel together, so the
 * pair goes as far as the shorter of their two slides.
 */
export function maxSlide(level: Level, block: Block, dir: Dir): SlideResult {
  const partner = partnerOf(level, block);
  if (!partner) return soloSlide(level, block, dir, -1);
  const own = soloSlide(level, block, dir, partner.id);
  const theirs = soloSlide(level, partner, dir, block.id);
  if (own.distance <= theirs.distance) return own;
  return { distance: theirs.distance, exits: false };
}

/** One block's slide, treating block `ignore` (its moving partner) as empty floor. */
function soloSlide(level: Level, block: Block, dir: Dir, ignore: number): SlideResult {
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
      if ((occupant !== -1 && occupant !== block.id && occupant !== ignore) || caved.has(next.y * level.width + next.x)) {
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

export interface MoveOptions {
  /**
   * Whether a block that ends the move on a turntable turns. A drag walks a
   * block one cell at a time, so the session turns it once, when the
   * gesture ends; the solver and replays turn it at the end of each move.
   */
  turn?: boolean;
}

/**
 * Applies a move in place. Returns ok=false and changes nothing when the
 * move is not legal, so an illegal drag can never corrupt the board. A
 * paired block takes its partner with it.
 */
export function applyMove(level: Level, move: Move, options: MoveOptions = {}): AppliedMove {
  const block = findBlock(level, move.blockId);
  if (!block || block.exited || move.distance <= 0) return { ok: false, exited: false };

  const reach = maxSlide(level, block, move.dir);
  if (move.distance > reach.distance) return { ok: false, exited: false };

  const partner = partnerOf(level, block);
  const movers: Array<{ b: Block; exits: boolean }> = [{ b: block, exits: reach.exits && move.distance === reach.distance }];
  if (partner) {
    const theirs = soloSlide(level, partner, move.dir, block.id);
    movers.push({ b: partner, exits: theirs.exits && move.distance === theirs.distance });
  }
  const vec = DIR_VECTORS[move.dir];
  breakCracks(level, movers, vec, move.distance);
  for (const m of movers) slideOne(level, m.b, move.dir, move.distance, m.exits);
  if (options.turn !== false) for (const m of movers) if (!m.exits) turnOnTable(level, m.b);
  return { ok: true, exited: movers[0].exits };
}

/** Moves one block, which is known to be free to go `distance` cells. */
function slideOne(level: Level, block: Block, dir: Dir, distance: number, exits: boolean): void {
  const vec = DIR_VECTORS[dir];
  const glazed = glazeAfter(level, block, vec, distance);
  if (exits) {
    swapSharedGates(level, block, dir);
    block.color = glazed;
    block.exited = true;
    if (block.inner !== undefined) {
      // The small pot inside stays behind in the doorway the big one used.
      level.blocks.push({
        id: innerIdFor(level, block.id),
        color: block.inner,
        kind: 'block',
        shape: [{ x: 0, y: 0 }],
        pos: doorwayCell(level, block, dir),
        exited: false,
        fromId: block.id,
      });
    }
    return;
  }

  if (block.raw && level.kilns?.length) {
    // Raw clay fires on any kiln tile it passes over or stops on.
    const kilns = cellSet(level, level.kilns);
    for (let step = 1; step <= distance && block.raw; step++) {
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
  block.pos = { x: block.pos.x + vec.x * distance, y: block.pos.y + vec.y * distance };
}

/**
 * Each shared gate a block leaves through swaps to its other colour: every
 * shared gate on that wall covering a lane the block uses.
 */
function swapSharedGates(level: Level, block: Block, dir: Dir): void {
  const side = sideForDir(dir);
  const lanes = new Set(blockCells(block).map((c) => laneOf(c, side)));
  for (const g of level.gates) {
    if (g.alt === undefined || g.side !== side) continue;
    let used = false;
    for (let lane = g.start; lane < g.start + g.length; lane++) if (lanes.has(lane)) used = true;
    if (used) g.flipped = !g.flipped || undefined;
  }
}

/**
 * The turntable a block ends on, if any: the first one in the level's list
 * that it covers.
 */
export function tableUnder(level: Level, block: Block): Cell | undefined {
  if (!level.turntables?.length || block.exited) return undefined;
  const cells = blockCells(block);
  return level.turntables.find((t) => cells.some((c) => c.x === t.x && c.y === t.y));
}

/**
 * A block resting on a turntable turns a quarter turn clockwise about it,
 * when every cell it would turn into is open floor. Otherwise it stays as it
 * is. Returns whether it turned.
 */
export function turnOnTable(level: Level, block: Block): boolean {
  const table = tableUnder(level, block);
  if (!table || block.shape.length < 2) return false;
  const turned = turnCells(blockCells(block), table);
  const occupancy = buildOccupancy(level);
  const caved = new Set((level.cracks ?? []).filter((c) => c.broken).map((c) => c.y * level.width + c.x));
  for (const c of turned) {
    if (!inBounds(level, c)) return false;
    const i = c.y * level.width + c.x;
    if ((occupancy[i] !== -1 && occupancy[i] !== block.id) || caved.has(i)) return false;
  }
  const { shape, pos } = normalise(turned);
  block.shape = shape;
  block.pos = pos;
  return true;
}

/**
 * Cracked tiles cave in under a block that moves off them: every intact
 * crack the block covered before or during the move, and does not cover
 * at the end of it (a block leaving the board covers nothing).
 */
function breakCracks(level: Level, movers: Array<{ b: Block; exits: boolean }>, vec: Cell, distance: number): void {
  if (!level.cracks?.some((c) => !c.broken)) return;
  const at = (block: Block, step: number, into: Set<number>): void => {
    for (const c of block.shape) {
      const x = block.pos.x + c.x + vec.x * step;
      const y = block.pos.y + c.y + vec.y * step;
      if (x >= 0 && y >= 0 && x < level.width && y < level.height) into.add(y * level.width + x);
    }
  };
  // A pair moves as one: a crack one of them leaves but the other ends on
  // still holds.
  const covered = new Set<number>();
  const end = new Set<number>();
  for (const { b, exits } of movers) {
    for (let step = 0; step <= distance; step++) at(b, step, covered);
    if (!exits) at(b, distance, end);
  }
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
    if (level.turntables?.length && !b.exited) key += b.shape.map((c) => `${c.x}${c.y}`).sort().join('') + '|';
  }
  for (const c of level.cracks ?? []) key += c.broken ? '#' : '.';
  for (const g of level.gates) if (g.alt !== undefined) key += g.flipped ? 'f' : 'o';
  return key;
}
