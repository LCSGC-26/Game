/** Core data model for the sliding-block puzzle. */

export type Dir = 'up' | 'down' | 'left' | 'right';
export type Side = 'top' | 'bottom' | 'left' | 'right';

export const DIR_VECTORS: Record<Dir, Cell> = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

export const ALL_DIRS: Dir[] = ['up', 'down', 'left', 'right'];

export interface Cell {
  x: number;
  y: number;
}

/** A crate is scenery: it never moves and never exits. */
export type BlockKind = 'block' | 'crate';

export const CRATE_COLOR = -1;

export interface Block {
  id: number;
  /** Palette index, or CRATE_COLOR for crates. */
  color: number;
  kind: BlockKind;
  /** Normalised cell offsets; the top-left of the bounding box is (0,0). */
  shape: Cell[];
  /** Grid position of the shape's origin. */
  pos: Cell;
  /** True once the block has left the board through a matching gate. */
  exited: boolean;
  /**
   * Raw (unfired) clay. A raw block cannot leave through any gate until it
   * has slid over or onto a kiln tile, which fires it for good.
   */
  raw?: boolean;
  /** Heavy stone: slides at most one cell per move. */
  heavy?: boolean;
  /**
   * A nested pot: the colour of the small pot inside. When this block leaves
   * the board, the small pot is left on the cell just inside the gate.
   */
  inner?: number;
  /** Set on a small pot that came out of a nested pot: that pot's id. */
  fromId?: number;
  /**
   * A paired block: its partner's id. Moving either slides both the same
   * way and the same distance, until one of them has left the board.
   */
  pair?: number;
}

/** A glaze pool: a block sliding over or onto it takes its colour. */
export interface Pool {
  x: number;
  y: number;
  color: number;
}

/**
 * A cracked floor tile. It takes one crossing: once a block that was on it
 * moves off, it caves in for good and acts as a wall.
 */
export interface Crack {
  x: number;
  y: number;
  broken?: boolean;
}

/** A one-way chute: a block may only slide onto this cell moving in `dir`. */
export interface Chute {
  x: number;
  y: number;
  dir: Dir;
}

/** A rail track cell: blocks slide along it (h = left/right, v = up/down), never across. */
export interface Track {
  x: number;
  y: number;
  axis: 'h' | 'v';
}

/** Whether a block may slide onto a cell with this rule while moving in `dir`. */
export function entryAllowed(rule: Chute | Track, dir: Dir): boolean {
  if ('dir' in rule) return rule.dir === dir;
  return rule.axis === 'h' ? dir === 'left' || dir === 'right' : dir === 'up' || dir === 'down';
}

/**
 * An opening in a wall. `start` is the index along that wall (x for
 * top/bottom, y for left/right) and `length` is how many lanes it spans.
 */
export interface Gate {
  side: Side;
  start: number;
  length: number;
  color: number;
  /**
   * A kiln door: the gate stays shut until at least one block of this
   * colour has left the board.
   */
  key?: number;
  /**
   * A shared gate: its second colour. It starts taking `color`, and each
   * block that leaves through it swaps it to the other colour.
   */
  alt?: number;
  /** A shared gate currently taking `alt`. */
  flipped?: boolean;
}

export interface Level {
  id: number;
  seed: number;
  width: number;
  height: number;
  blocks: Block[];
  gates: Gate[];
  /** Kiln tiles: floor cells that fire raw clay sliding over or onto them. */
  kilns?: Cell[];
  /** Wet clay: floor cells that stop a sliding block as it enters them. */
  wet?: Cell[];
  /** One-way chutes: floor cells a block may only enter along their arrow. */
  chutes?: Chute[];
  /** Rail tracks: floor cells a block may only enter along the rails. */
  tracks?: Track[];
  /** Cracked tiles, and whether each has caved in yet. */
  cracks?: Crack[];
  /** Glaze pools: floor cells that re-glaze a block passing over them. */
  pools?: Pool[];
  /** Turntables: a block that ends a move on one turns a quarter turn clockwise. */
  turntables?: Cell[];
  /** Length of the shortest solution, proven by the solver at build time. */
  minMoves: number;
  /**
   * A winning line, verified at build time. Shipping it means a hint is
   * instant while the player is on the intended path, and gives the app a
   * proof of solvability that does not depend on a live search.
   */
  solution?: Move[];
}

/** One player action: slide `blockId` `distance` cells in `dir`. */
export interface Move {
  blockId: number;
  dir: Dir;
  distance: number;
}

export function cloneBlock(b: Block): Block {
  return { ...b, pos: { ...b.pos }, shape: b.shape.map((c) => ({ ...c })) };
}

export function cloneLevel(level: Level): Level {
  return {
    ...level,
    blocks: level.blocks.map(cloneBlock),
    gates: level.gates.map((g) => ({ ...g })),
    kilns: level.kilns?.map((c) => ({ ...c })),
    wet: level.wet?.map((c) => ({ ...c })),
    chutes: level.chutes?.map((c) => ({ ...c })),
    tracks: level.tracks?.map((c) => ({ ...c })),
    cracks: level.cracks?.map((c) => ({ ...c })),
    pools: level.pools?.map((c) => ({ ...c })),
    turntables: level.turntables?.map((c) => ({ ...c })),
    solution: level.solution?.map((m) => ({ ...m })),
  };
}

/**
 * The id the small pot inside nested pot `parentId` gets when it appears:
 * after every id the level started with, in the order the nested pots are
 * listed. The solver and the board both use this, so their ids agree.
 */
export function innerIdFor(level: Level, parentId: number): number {
  const base = level.blocks.filter((b) => b.fromId === undefined);
  const parents = base.filter((b) => b.inner !== undefined);
  return Math.max(...base.map((b) => b.id)) + 1 + parents.findIndex((b) => b.id === parentId);
}

/** The colour a gate takes right now (a shared gate swaps after each exit). */
export function gateColour(gate: Gate): number {
  return gate.flipped && gate.alt !== undefined ? gate.alt : gate.color;
}

/**
 * A shape turned a quarter turn clockwise about `pivot` (absolute cells in,
 * absolute cells out), in the same cell order. Board and solver share it.
 */
export function turnCells(cells: Cell[], pivot: Cell): Cell[] {
  return cells.map((c) => ({ x: pivot.x - (c.y - pivot.y), y: pivot.y + (c.x - pivot.x) }));
}

/** Splits absolute cells into a normalised shape and its origin. */
export function normalise(cells: Cell[]): { shape: Cell[]; pos: Cell } {
  const x = Math.min(...cells.map((c) => c.x));
  const y = Math.min(...cells.map((c) => c.y));
  return { pos: { x, y }, shape: cells.map((c) => ({ x: c.x - x, y: c.y - y })) };
}

/** Absolute grid cells currently occupied by a block. */
export function blockCells(b: Block): Cell[] {
  return b.shape.map((c) => ({ x: b.pos.x + c.x, y: b.pos.y + c.y }));
}

export function shapeWidth(shape: Cell[]): number {
  return Math.max(...shape.map((c) => c.x)) + 1;
}

export function shapeHeight(shape: Cell[]): number {
  return Math.max(...shape.map((c) => c.y)) + 1;
}
