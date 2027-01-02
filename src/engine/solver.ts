/**
 * Breadth-first solver over a compact board representation.
 *
 * This is the backbone of the "every level is solvable" promise. The
 * generator proves a board is winnable before it ships, and the in-game hint
 * re-runs this search from wherever the player currently is, so a hint stays
 * correct however far they have wandered from the intended line.
 *
 * Pruning: when a block can exit right now, exiting it immediately is always
 * part of some optimal solution. Every block must exit exactly once, an exit
 * costs one move whatever the distance, and removing a block only frees space
 * for the others - so an available exit can be hoisted to the front of any
 * optimal solution without lengthening it. Treating it as forced therefore
 * preserves the true minimum while cutting the branching factor hard.
 */

import {
  ALL_DIRS,
  type Block,
  CRATE_COLOR,
  type Dir,
  DIR_VECTORS,
  entryAllowed,
  innerIdFor,
  type Level,
  type Move,
  type Side,
  normalise,
  turnCells,
} from './types.ts';
import { sideForDir } from './board.ts';

const EXITED = -128;
/** A small pot still inside its nested pot: not on the board yet. */
const PENDING = -127;
const CRATE_MARK = 255;

const SIDE_INDEX: Record<Side, number> = { top: 0, bottom: 1, left: 2, right: 3 };

/** Slots per block in a search state: x, y, flags (raw bit, then colour << 1), turn. */
const SLOTS = 4;
const RAW_FLAG = 1;
const colourOf = (flags: number): number => flags >> 1;

/** Static, position-independent facts about a level, precomputed once. */
class SearchModel {
  readonly width: number;
  readonly height: number;
  readonly count: number;
  readonly blockIds: number[];
  /** Per block, per quarter turn: the shape as flat x, y pairs. */
  readonly turns: Int8Array[][];
  readonly xTurns: Int8Array[][];
  readonly yTurns: Int8Array[][];
  /** Per block: its partner's slot, or -1. */
  readonly partner: Int16Array;
  /** Turntable cells, in the level's order. */
  readonly tables: Int32Array;
  readonly isTable: Uint8Array;
  /** Shared gates: side index, first lane, length; flip flags sit after the cracks. */
  readonly shared: Array<{ side: Side; start: number; length: number }>;
  readonly sharedBase: number;
  /** Per gate lane: shared gate index + 1, and whether the lane's colour is its second one. */
  private readonly laneShared: Int16Array;
  private readonly laneAlt: Uint8Array;
  readonly colors: Int8Array;
  readonly baseGrid: Uint8Array;
  readonly wet: Uint8Array;
  readonly kilns: Uint8Array;
  readonly hasKilns: boolean;
  readonly hasWet: boolean;
  /** Per cell: bit i set when a block may enter moving ALL_DIRS[i]; 0 means no rule. */
  readonly entryMask: Uint8Array;
  readonly hasEntryRules: boolean;
  /** Per block: 1 for heavy stone, which moves one cell per move. */
  readonly heavy: Uint8Array;
  /** Cell index of each cracked tile; its broken flag sits after the blocks in a state. */
  readonly cracks: Int32Array;
  /** Offset of the first crack flag in a state. */
  readonly crackBase: number;
  /** Glaze pool colour + 1 per cell, 0 where there is none. */
  readonly pools: Uint8Array;
  readonly hasPools: boolean;
  /** Per block: the slot of the small pot it still holds, or -1. */
  readonly child: Int16Array;
  /** Whether any gate is a kiln door. */
  readonly hasDoors: boolean;
  private readonly gateLanes: Uint8Array;
  /** Per gate lane: key colour + 1 for a kiln door, 0 for an ordinary gate. */
  private readonly gateKeys: Int8Array;
  private readonly laneStride: number;
  /** Each shared gate's flip flag at the start of the search. */
  private readonly sharedStart: number[] = [];

  constructor(level: Level) {
    this.width = level.width;
    this.height = level.height;

    const playable = playableSlots(level);
    this.count = playable.length;
    this.blockIds = playable.map((b) => b.id);
    this.child = Int16Array.from(playable.map((b) => playable.findIndex((c) => c.pendingFrom === b.id)));
    this.hasDoors = level.gates.some((g) => g.key !== undefined);
    this.pools = new Uint8Array(level.width * level.height);
    for (const p of level.pools ?? []) this.pools[p.y * level.width + p.x] = p.color + 1;
    this.hasPools = (level.pools?.length ?? 0) > 0;
    const hasTables = (level.turntables?.length ?? 0) > 0;
    const shapeTurns = playable.map((b) => {
      const list = [b.shape];
      if (!hasTables || b.shape.length < 2) return list;
      const same = (a: typeof b.shape, c: typeof b.shape): boolean =>
        a.every((p) => c.some((q) => q.x === p.x && q.y === p.y));
      for (;;) {
        const next = normalise(turnCells(list[list.length - 1], { x: 0, y: 0 })).shape;
        if (same(next, b.shape)) return list;
        list.push(next);
      }
    });
    this.turns = shapeTurns.map((list) =>
      list.map((shape) => {
        const flat = new Int8Array(shape.length * 2);
        shape.forEach((c, i) => {
          flat[i * 2] = c.x;
          flat[i * 2 + 1] = c.y;
        });
        return flat;
      }),
    );
    this.xTurns = shapeTurns.map((list) => list.map((shape) => Int8Array.from(new Set(shape.map((c) => c.x)))));
    this.yTurns = shapeTurns.map((list) => list.map((shape) => Int8Array.from(new Set(shape.map((c) => c.y)))));
    this.partner = Int16Array.from(playable.map((b) => (b.pair === undefined ? -1 : playable.findIndex((c) => c.id === b.pair))));
    this.tables = Int32Array.from((level.turntables ?? []).map((c) => c.y * level.width + c.x));
    this.isTable = new Uint8Array(level.width * level.height);
    for (const t of this.tables) this.isTable[t] = 1;
    this.colors = Int8Array.from(playable.map((b) => b.color));
    this.heavy = Uint8Array.from(playable.map((b) => (b.heavy ? 1 : 0)));
    this.cracks = Int32Array.from((level.cracks ?? []).map((c) => c.y * level.width + c.x));
    this.crackBase = this.count * SLOTS;
    this.shared = level.gates.filter((g) => g.alt !== undefined).map((g) => ({ side: g.side, start: g.start, length: g.length }));
    this.sharedBase = this.crackBase + this.cracks.length;

    this.baseGrid = new Uint8Array(level.width * level.height);
    for (const b of level.blocks) {
      if (b.kind !== 'crate') continue;
      for (const c of b.shape) {
        this.baseGrid[(b.pos.y + c.y) * level.width + b.pos.x + c.x] = CRATE_MARK;
      }
    }

    this.wet = new Uint8Array(level.width * level.height);
    for (const c of level.wet ?? []) this.wet[c.y * level.width + c.x] = 1;
    this.kilns = new Uint8Array(level.width * level.height);
    for (const c of level.kilns ?? []) this.kilns[c.y * level.width + c.x] = 1;
    this.hasWet = (level.wet?.length ?? 0) > 0;
    this.entryMask = new Uint8Array(level.width * level.height);
    for (const c of [...(level.chutes ?? []), ...(level.tracks ?? [])]) {
      let mask = 0;
      ALL_DIRS.forEach((d, i) => {
        if (entryAllowed(c, d)) mask |= 1 << i;
      });
      this.entryMask[c.y * level.width + c.x] = mask;
    }
    this.hasEntryRules = (level.chutes?.length ?? 0) + (level.tracks?.length ?? 0) > 0;
    this.hasKilns = (level.kilns?.length ?? 0) > 0;

    const colorCount = Math.max(1, ...level.gates.map((g) => Math.max(g.color, g.alt ?? 0) + 1));
    this.laneStride = Math.max(level.width, level.height);
    this.gateLanes = new Uint8Array(colorCount * 4 * this.laneStride);
    this.gateKeys = new Int8Array(colorCount * 4 * this.laneStride);
    this.laneShared = new Int16Array(colorCount * 4 * this.laneStride);
    this.laneAlt = new Uint8Array(colorCount * 4 * this.laneStride);
    let sharedIndex = 0;
    for (const g of level.gates) {
      const colours = g.alt === undefined ? [g.color] : [g.color, g.alt];
      // A shared gate's lanes count under both its colours; which one is open
      // depends on its flip flag in the state. It starts as given here.
      const startFlipped = g.flipped ? 1 : 0;
      colours.forEach((color, which) => {
        for (let lane = g.start; lane < g.start + g.length; lane++) {
          const idx = (color * 4 + SIDE_INDEX[g.side]) * this.laneStride + lane;
          if (idx >= 0 && idx < this.gateLanes.length) {
            this.gateLanes[idx] = 1;
            this.gateKeys[idx] = g.key === undefined ? 0 : g.key + 1;
            if (g.alt !== undefined) {
              this.laneShared[idx] = sharedIndex + 1;
              this.laneAlt[idx] = which;
            }
          }
        }
      });
      if (g.alt !== undefined) {
        this.sharedStart.push(startFlipped);
        sharedIndex++;
      }
    }
  }

  /** Whether a block of `color` has left the board in this state. */
  private colourGone(state: Int8Array, color: number): boolean {
    for (let i = 0; i < this.count; i++) {
      if (state[i * SLOTS] === EXITED && colourOf(state[i * SLOTS + 2]) === color) return true;
    }
    return false;
  }

  gateOpen(state: Int8Array, color: number, side: Side, lane: number): boolean {
    if (lane < 0 || lane >= this.laneStride) return false;
    const idx = (color * 4 + SIDE_INDEX[side]) * this.laneStride + lane;
    if (idx < 0 || idx >= this.gateLanes.length || this.gateLanes[idx] !== 1) return false;
    const shared = this.laneShared[idx];
    if (shared !== 0 && state[this.sharedBase + shared - 1] !== this.laneAlt[idx]) return false;
    const key = this.gateKeys[idx];
    return key === 0 || this.colourGone(state, key - 1);
  }

  /** State layout: SLOTS Int8 slots per block; x === EXITED means gone. */
  initialState(level: Level): Int8Array {
    const state = new Int8Array(this.count * SLOTS + this.cracks.length + this.shared.length);
    (level.cracks ?? []).forEach((c, i) => {
      state[this.crackBase + i] = c.broken ? 1 : 0;
    });
    this.sharedStart.forEach((f, i) => {
      state[this.sharedBase + i] = f;
    });
    playableSlots(level).forEach((b, i) => {
      if (b.pendingFrom !== undefined) {
        state[i * SLOTS] = PENDING;
        state[i * SLOTS + 2] = b.color << 1;
      } else if (b.exited) {
        state[i * SLOTS] = EXITED;
        state[i * SLOTS + 1] = 0;
        state[i * SLOTS + 2] = b.color << 1;
      } else {
        state[i * SLOTS] = b.pos.x;
        state[i * SLOTS + 1] = b.pos.y;
        state[i * SLOTS + 2] = (b.raw ? RAW_FLAG : 0) | (b.color << 1);
      }
    });
    return state;
  }

  /** Block `index`'s shape as it is turned in this state. */
  shapeOf(state: Int8Array, index: number): Int8Array {
    return this.turns[index][state[index * SLOTS + 3]];
  }

  fillGrid(state: Int8Array, grid: Uint8Array): void {
    grid.set(this.baseGrid);
    for (let i = 0; i < this.cracks.length; i++) {
      if (state[this.crackBase + i]) grid[this.cracks[i]] = CRATE_MARK;
    }
    for (let i = 0; i < this.count; i++) {
      const px = state[i * SLOTS];
      if (px === EXITED || px === PENDING) continue;
      const py = state[i * SLOTS + 1];
      const shape = this.shapeOf(state, i);
      for (let s = 0; s < shape.length; s += 2) {
        grid[(py + shape[s + 1]) * this.width + px + shape[s]] = i + 1;
      }
    }
  }

  /** Whether every lane the block occupies on `side` is an open gate. */
  fitsGate(state: Int8Array, index: number, side: Side, color: number): boolean {
    if (color === CRATE_COLOR) return false;
    if (state[index * SLOTS + 2] & RAW_FLAG) return false;
    const px = state[index * SLOTS];
    const py = state[index * SLOTS + 1];
    const turn = state[index * SLOTS + 3];
    const offsets = side === 'top' || side === 'bottom' ? this.xTurns[index][turn] : this.yTurns[index][turn];
    const base = side === 'top' || side === 'bottom' ? px : py;
    for (let i = 0; i < offsets.length; i++) {
      if (!this.gateOpen(state, color, side, base + offsets[i])) return false;
    }
    return true;
  }

  /** Block `index`'s partner slot while both are on the board, or -1. */
  livePartner(state: Int8Array, index: number): number {
    const p = this.partner[index];
    if (p < 0 || state[index * SLOTS] === EXITED || state[p * SLOTS] === EXITED || state[p * SLOTS] === PENDING) return -1;
    return p;
  }

  /** How far block `index` can go, with its partner if it has one (mirrors maxSlide). */
  reach(state: Int8Array, grid: Uint8Array, index: number, dir: Dir): { distance: number; exits: boolean } {
    const p = this.livePartner(state, index);
    if (p < 0) return this.slide(state, grid, index, dir, -1);
    const own = this.slide(state, grid, index, dir, p);
    const theirs = this.slide(state, grid, p, dir, index);
    if (own.distance <= theirs.distance) return own;
    return { distance: theirs.distance, exits: false };
  }

  /** How far block `index` alone can slide, treating slot `ignore` as floor. */
  slide(state: Int8Array, grid: Uint8Array, index: number, dir: Dir, ignore: number): { distance: number; exits: boolean } {
    const px = state[index * SLOTS];
    if (px === EXITED || px === PENDING) return { distance: 0, exits: false };
    const py = state[index * SLOTS + 1];
    const shape = this.shapeOf(state, index);
    const other = ignore + 1;
    const vec = DIR_VECTORS[dir];
    let color = colourOf(state[index * SLOTS + 2]);
    const dirBit = 1 << ALL_DIRS.indexOf(dir);
    const side = sideForDir(dir);
    const limit = this.width + this.height;
    const self = index + 1;

    for (let step = 1; step <= limit; step++) {
      let anyOutside = false;
      for (let s = 0; s < shape.length; s += 2) {
        const nx = px + shape[s] + vec.x * step;
        const ny = py + shape[s + 1] + vec.y * step;
        if (nx < 0 || ny < 0 || nx >= this.width || ny >= this.height) {
          anyOutside = true;
          continue;
        }
        const occupant = grid[ny * this.width + nx];
        if (occupant !== 0 && occupant !== self && occupant !== other) return { distance: step - 1, exits: false };
        if (this.hasEntryRules) {
          const mask = this.entryMask[ny * this.width + nx];
          if (mask !== 0 && !(mask & dirBit) && !this.held(px, py, shape, vec, step, nx, ny)) {
            return { distance: step - 1, exits: false };
          }
        }
      }
      if (this.hasPools) color = this.glazeStep(px, py, shape, vec, step, color);
      if (anyOutside) {
        if (this.fitsGate(state, index, side, color)) return { distance: step, exits: true };
        return { distance: step - 1, exits: false };
      }
      if (this.hasWet && this.entersWet(px, py, shape, vec, step)) return { distance: step, exits: false };
      if (this.heavy[index]) return { distance: 1, exits: false };
    }
    return { distance: limit, exits: false };
  }

  /**
   * Marks in `next` every intact crack the moving blocks cover before or
   * during a move and none of them covers at its end. Returns whether any broke.
   */
  breakCracks(state: Int8Array, next: Int8Array | null, movers: Array<{ index: number; exits: boolean }>, dir: Dir, distance: number): boolean {
    if (this.cracks.length === 0) return false;
    const vec = DIR_VECTORS[dir];
    let broke = false;
    for (let i = 0; i < this.cracks.length; i++) {
      if (state[this.crackBase + i]) continue;
      const cx = this.cracks[i] % this.width;
      const cy = Math.floor(this.cracks[i] / this.width);
      let covered = false;
      let atEnd = false;
      for (const { index, exits } of movers) {
        const px = state[index * SLOTS];
        const py = state[index * SLOTS + 1];
        const shape = this.shapeOf(state, index);
        for (let step = 0; step <= distance; step++) {
          for (let s = 0; s < shape.length; s += 2) {
            if (px + shape[s] + vec.x * step === cx && py + shape[s + 1] + vec.y * step === cy) {
              covered = true;
              if (step === distance && !exits) atEnd = true;
            }
          }
        }
      }
      if (covered && !atEnd) {
        broke = true;
        if (next) next[this.crackBase + i] = 1;
      }
    }
    return broke;
  }

  /**
   * Whether exiting block `index` now is as free as the pruning assumes: it
   * swaps no shared gate. (Turntables are allowed: an early exit can, very
   * rarely, let a turn happen that a blocked cell would have stopped, so on
   * a turntable level par is the best line the pruned search finds. Every
   * line it returns is still legal and wins, and the build replays it.)
   */
  freeToForce(state: Int8Array, index: number, dir: Dir): boolean {
    if (this.shared.length === 0) return true;
    const px = state[index * SLOTS];
    const py = state[index * SLOTS + 1];
    const shape = this.shapeOf(state, index);
    const side = sideForDir(dir);
    const across = side === 'top' || side === 'bottom';
    for (const g of this.shared) {
      if (g.side !== side) continue;
      for (let s = 0; s < shape.length; s += 2) {
        const lane = across ? px + shape[s] : py + shape[s + 1];
        if (lane >= g.start && lane < g.start + g.length) return false;
      }
    }
    return true;
  }

  /** Swaps in `next` each shared gate on the wall block `index` leaves by that it uses. */
  swapShared(state: Int8Array, next: Int8Array, index: number, dir: Dir): void {
    if (this.shared.length === 0) return;
    const side = sideForDir(dir);
    const turn = state[index * SLOTS + 3];
    const across = side === 'top' || side === 'bottom';
    const offsets = across ? this.xTurns[index][turn] : this.yTurns[index][turn];
    const base = across ? state[index * SLOTS] : state[index * SLOTS + 1];
    this.shared.forEach((g, i) => {
      if (g.side !== side) return;
      for (let o = 0; o < offsets.length; o++) {
        const lane = base + offsets[o];
        if (lane >= g.start && lane < g.start + g.length) {
          next[this.sharedBase + i] ^= 1;
          return;
        }
      }
    });
  }

  /**
   * Turns block `index` in `next` if it rests on a turntable and the cells it
   * would turn into are open in `grid` (filled from `next`). Mirrors turnOnTable.
   */
  turnInPlace(next: Int8Array, grid: Uint8Array, index: number): boolean {
    // A single cell turns onto itself; anything bigger can shift, even a square.
    if (this.tables.length === 0 || this.turns[index][0].length < 4) return false;
    const px = next[index * SLOTS];
    const py = next[index * SLOTS + 1];
    const turn = next[index * SLOTS + 3];
    const shape = this.turns[index][turn];
    let pivot = -1;
    for (let t = 0; t < this.tables.length && pivot < 0; t++) {
      for (let s = 0; s < shape.length; s += 2) {
        if ((py + shape[s + 1]) * this.width + px + shape[s] === this.tables[t]) {
          pivot = this.tables[t];
          break;
        }
      }
    }
    if (pivot < 0) return false;
    const tx = pivot % this.width;
    const ty = Math.floor(pivot / this.width);
    let minX = Infinity;
    let minY = Infinity;
    for (let s = 0; s < shape.length; s += 2) {
      const nx = tx - (py + shape[s + 1] - ty);
      const ny = ty + (px + shape[s] - tx);
      if (nx < 0 || ny < 0 || nx >= this.width || ny >= this.height) return false;
      const occupant = grid[ny * this.width + nx];
      if (occupant !== 0 && occupant !== index + 1) return false;
      if (nx < minX) minX = nx;
      if (ny < minY) minY = ny;
    }
    next[index * SLOTS] = minX;
    next[index * SLOTS + 1] = minY;
    next[index * SLOTS + 3] = (turn + 1) % this.turns[index].length;
    return true;
  }

  /** The block's colour after one more step: the pool under the leading cell, if any. */
  glazeStep(px: number, py: number, shape: Int8Array, vec: { x: number; y: number }, step: number, color: number): number {
    let best = -Infinity;
    let hit = 0;
    for (let s = 0; s < shape.length; s += 2) {
      const x = px + shape[s] + vec.x * step;
      const y = py + shape[s + 1] + vec.y * step;
      if (x < 0 || y < 0 || x >= this.width || y >= this.height) continue;
      const pool = this.pools[y * this.width + x];
      if (pool === 0) continue;
      const proj = x * vec.x + y * vec.y;
      if (proj > best) {
        best = proj;
        hit = pool;
      }
    }
    return hit === 0 ? color : hit - 1;
  }

  /** The colour block `index` has after sliding `distance` cells. */
  glazeAfter(state: Int8Array, index: number, dir: Dir, distance: number): number {
    let color = colourOf(state[index * SLOTS + 2]);
    if (!this.hasPools) return color;
    const vec = DIR_VECTORS[dir];
    for (let step = 1; step <= distance; step++) {
      color = this.glazeStep(state[index * SLOTS], state[index * SLOTS + 1], this.shapeOf(state, index), vec, step, color);
    }
    return color;
  }

  /** The cell just inside the gate block `index` leaves by, in the first lane it used. */
  doorway(state: Int8Array, index: number, dir: Dir): [number, number] {
    const px = state[index * SLOTS];
    const py = state[index * SLOTS + 1];
    const side = sideForDir(dir);
    const turn = state[index * SLOTS + 3];
    if (side === 'top' || side === 'bottom') {
      const lane = px + Math.min(...this.xTurns[index][turn]);
      return [lane, side === 'top' ? 0 : this.height - 1];
    }
    const lane = py + Math.min(...this.yTurns[index][turn]);
    return [side === 'left' ? 0 : this.width - 1, lane];
  }

  /** Whether the block covered (nx, ny) one step earlier in this slide. */
  private held(px: number, py: number, shape: Int8Array, vec: { x: number; y: number }, step: number, nx: number, ny: number): boolean {
    for (let o = 0; o < shape.length; o += 2) {
      if (px + shape[o] + vec.x * (step - 1) === nx && py + shape[o + 1] + vec.y * (step - 1) === ny) return true;
    }
    return false;
  }

  /** True when a cell of the block lands on wet clay it was not already on. */
  private entersWet(px: number, py: number, shape: Int8Array, vec: { x: number; y: number }, step: number): boolean {
    for (let s = 0; s < shape.length; s += 2) {
      const nx = px + shape[s] + vec.x * step;
      const ny = py + shape[s + 1] + vec.y * step;
      if (!this.wet[ny * this.width + nx]) continue;
      let wasHere = false;
      for (let o = 0; o < shape.length; o += 2) {
        if (px + shape[o] + vec.x * (step - 1) === nx && py + shape[o + 1] + vec.y * (step - 1) === ny) {
          wasHere = true;
          break;
        }
      }
      if (!wasHere) return true;
    }
    return false;
  }

  /** Whether a raw block passes over or stops on a kiln tile during a slide. */
  firesOn(state: Int8Array, index: number, dir: Dir, distance: number): boolean {
    if (!this.hasKilns || !(state[index * SLOTS + 2] & RAW_FLAG)) return false;
    const px = state[index * SLOTS];
    const py = state[index * SLOTS + 1];
    const shape = this.shapeOf(state, index);
    const vec = DIR_VECTORS[dir];
    for (let step = 1; step <= distance; step++) {
      for (let s = 0; s < shape.length; s += 2) {
        if (this.kilns[(py + shape[s + 1] + vec.y * step) * this.width + px + shape[s] + vec.x * step]) return true;
      }
    }
    return false;
  }

  solved(state: Int8Array): boolean {
    for (let i = 0; i < this.count; i++) {
      if (state[i * SLOTS] !== EXITED) return false;
    }
    return true;
  }
}

/**
 * The search's blocks: every playable block on the board, then a slot for
 * each small pot still inside a nested pot, with the id it will get.
 */
function playableSlots(level: Level): Array<Block & { pendingFrom?: number }> {
  const playable: Array<Block & { pendingFrom?: number }> = level.blocks.filter((b) => b.kind === 'block');
  for (const b of level.blocks) {
    if (b.inner === undefined || b.exited || b.kind !== 'block') continue;
    playable.push({
      id: innerIdFor(level, b.id),
      color: b.inner,
      kind: 'block',
      shape: [{ x: 0, y: 0 }],
      pos: { x: 0, y: 0 },
      exited: false,
      pendingFrom: b.id,
    });
  }
  return playable;
}

function keyOf(state: Int8Array): string {
  let key = '';
  for (let i = 0; i < state.length; i++) key += String.fromCharCode(state[i] + 128);
  return key;
}

export interface SolveResult {
  solved: boolean;
  /** Shortest move count found, or Infinity when no solution was found. */
  minMoves: number;
  solution: Move[];
  /** True when the search hit its budget before exhausting the state space. */
  exhausted: boolean;
  statesExplored: number;
}

export interface SolveOptions {
  /** Search budget, so a pathological board can never hang the app. */
  maxStates?: number;
}

const DEFAULT_MAX_STATES = 200_000;

export function solve(level: Level, options: SolveOptions = {}): SolveResult {
  const maxStates = options.maxStates ?? DEFAULT_MAX_STATES;
  const model = new SearchModel(level);
  const start = model.initialState(level);

  if (model.solved(start)) {
    return { solved: true, minMoves: 0, solution: [], exhausted: false, statesExplored: 0 };
  }

  const grid = new Uint8Array(model.width * model.height);
  const turnGrid = new Uint8Array(model.width * model.height);
  const states: Int8Array[] = [start];
  const parents: number[] = [-1];
  const viaBlock: number[] = [-1];
  const viaDir: Dir[] = ['up'];
  const viaDistance: number[] = [0];
  const visited = new Set<string>([keyOf(start)]);

  const reconstruct = (node: number): Move[] => {
    const moves: Move[] = [];
    for (let n = node; n > 0; n = parents[n]) {
      moves.push({ blockId: model.blockIds[viaBlock[n]], dir: viaDir[n], distance: viaDistance[n] });
    }
    return moves.reverse();
  };

  for (let head = 0; head < states.length; head++) {
    if (states.length > maxStates) {
      return { solved: false, minMoves: Infinity, solution: [], exhausted: true, statesExplored: head };
    }

    const state = states[head];
    model.fillGrid(state, grid);

    // Forced-exit pruning: one available exit replaces the whole move list.
    // Not sound when a block could be re-glazed to open a kiln door first,
    // nor for a nested pot, whose small pot lands in a doorway, nor for a
    // paired block, which drags its partner, nor for an exit that swaps a
    // shared gate or frees room for a turn (see freeToForce).
    let forced: { index: number; dir: Dir; distance: number } | null = null;
    const canForce = !(model.hasPools && model.hasDoors);
    outer: for (let i = 0; i < model.count && !forced && canForce; i++) {
      if (state[i * SLOTS] === EXITED || model.child[i] >= 0 || model.livePartner(state, i) >= 0) continue;
      for (const dir of ALL_DIRS) {
        const reach = model.slide(state, grid, i, dir, -1);
        // An exit that caves in a crack can close a lane another block
        // needs, so it is not free and must not be forced.
        if (
          reach.exits &&
          model.freeToForce(state, i, dir) &&
          !model.breakCracks(state, null, [{ index: i, exits: true }], dir, reach.distance)
        ) {
          forced = { index: i, dir, distance: reach.distance };
          break outer;
        }
      }
    }

    const expand = (index: number, dir: Dir, distance: number, exits: boolean): number | null => {
      const next = Int8Array.from(state);
      const movers = [{ index, exits }];
      const p = model.livePartner(state, index);
      if (p >= 0) {
        const theirs = model.slide(state, grid, p, dir, index);
        movers.push({ index: p, exits: theirs.exits && distance === theirs.distance });
      }
      model.breakCracks(state, next, movers, dir, distance);
      for (const m of movers) {
        const i = m.index;
        const glazed = model.glazeAfter(state, i, dir, distance) << 1;
        if (m.exits) {
          model.swapShared(state, next, i, dir);
          next[i * SLOTS] = EXITED;
          next[i * SLOTS + 1] = 0;
          next[i * SLOTS + 2] = glazed;
          next[i * SLOTS + 3] = 0;
          const child = model.child[i];
          if (child >= 0) {
            const [dx, dy] = model.doorway(state, i, dir);
            next[child * SLOTS] = dx;
            next[child * SLOTS + 1] = dy;
          }
        } else {
          const vec = DIR_VECTORS[dir];
          next[i * SLOTS + 2] = (state[i * SLOTS + 2] & RAW_FLAG) | glazed;
          if (model.firesOn(state, i, dir, distance)) next[i * SLOTS + 2] &= ~RAW_FLAG;
          next[i * SLOTS] = state[i * SLOTS] + vec.x * distance;
          next[i * SLOTS + 1] = state[i * SLOTS + 1] + vec.y * distance;
        }
      }
      if (model.tables.length > 0) {
        for (const m of movers) {
          if (m.exits) continue;
          model.fillGrid(next, turnGrid);
          model.turnInPlace(next, turnGrid, m.index);
        }
      }
      const key = keyOf(next);
      if (visited.has(key)) return null;
      visited.add(key);
      states.push(next);
      parents.push(head);
      viaBlock.push(index);
      viaDir.push(dir);
      viaDistance.push(distance);
      return states.length - 1;
    };

    if (forced) {
      const node = expand(forced.index, forced.dir, forced.distance, true);
      if (node !== null && model.solved(states[node])) {
        return {
          solved: true,
          minMoves: reconstruct(node).length,
          solution: reconstruct(node),
          exhausted: false,
          statesExplored: states.length,
        };
      }
      continue;
    }

    for (let i = 0; i < model.count; i++) {
      if (state[i * SLOTS] === EXITED) continue;
      for (const dir of ALL_DIRS) {
        const reach = model.reach(state, grid, i, dir);
        for (let d = 1; d <= reach.distance; d++) {
          const exits = reach.exits && d === reach.distance;
          const node = expand(i, dir, d, exits);
          if (node !== null && model.solved(states[node])) {
            const solution = reconstruct(node);
            return {
              solved: true,
              minMoves: solution.length,
              solution,
              exhausted: false,
              statesExplored: states.length,
            };
          }
        }
      }
    }
  }

  return { solved: false, minMoves: Infinity, solution: [], exhausted: false, statesExplored: states.length };
}

/**
 * The next move on a shortest path from the player's current position.
 * Returns null only when the search budget is exhausted, which the caller
 * handles by offering a rewind rather than by pretending there is no hint.
 */
export function hintFrom(level: Level, options: SolveOptions = {}): Move | null {
  const result = solve(level, options);
  return result.solved && result.solution.length > 0 ? result.solution[0] : null;
}

export type { Block };
