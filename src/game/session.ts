/**
 * One attempt at one level.
 *
 * Winning is decided by the board alone - `isSolved` is true exactly when
 * every playable block has left through a gate - so the game can never
 * disagree with what the player can see, in either direction. There is no
 * timer, no life, and no fail state: a level ends when it is solved or when
 * the player chooses to leave.
 */

import { applyMove, encodeState, isSolved, maxSlide, remainingBlocks, turnOnTable } from '../engine/board.ts';
import { solve } from '../engine/solver.ts';
import { cloneLevel, type Cell, type Dir, type Level, type Move, blockCells } from '../engine/types.ts';

interface Snapshot {
  positions: Array<{ id: number; x: number; y: number; exited: boolean; raw: boolean; color: number; shape: Cell[] }>;
  /** Which cracked tiles had caved in. */
  broken: boolean[];
  /** Which shared gates had swapped colour. */
  flipped: boolean[];
  moves: number;
}

export type HintOutcome =
  | { kind: 'move'; move: Move }
  | { kind: 'already-solved' }
  /** The live search ran out of budget; the player is offered a rewind. */
  | { kind: 'unavailable' };

export class Session {
  readonly source: Level;
  level: Level;
  moves = 0;
  private history: Snapshot[] = [];
  /** The block the current gesture is moving. */
  private dragged: number | null = null;

  constructor(source: Level) {
    this.source = cloneLevel(source);
    this.level = cloneLevel(source);
  }

  private snapshot(): Snapshot {
    return {
      moves: this.moves,
      positions: this.level.blocks.map((b) => ({
        id: b.id,
        x: b.pos.x,
        y: b.pos.y,
        exited: b.exited,
        raw: b.raw === true,
        color: b.color,
        shape: b.shape,
      })),
      broken: (this.level.cracks ?? []).map((c) => c.broken === true),
      flipped: this.level.gates.map((g) => g.flipped === true),
    };
  }

  private restore(snapshot: Snapshot): void {
    // A small pot that came out of a nested pot since then goes back inside.
    const ids = new Set(snapshot.positions.map((p) => p.id));
    this.level.blocks = this.level.blocks.filter((b) => ids.has(b.id));
    for (const saved of snapshot.positions) {
      const block = this.level.blocks.find((b) => b.id === saved.id);
      if (!block) continue;
      block.pos = { x: saved.x, y: saved.y };
      block.exited = saved.exited;
      block.raw = saved.raw || undefined;
      block.color = saved.color;
      block.shape = saved.shape;
    }
    this.level.gates.forEach((g, i) => {
      g.flipped = snapshot.flipped[i] || undefined;
    });
    (this.level.cracks ?? []).forEach((c, i) => {
      c.broken = snapshot.broken[i] || undefined;
    });
    this.moves = snapshot.moves;
  }

  /** The playable block under a grid cell, if any. */
  blockAt(cell: Cell): number | null {
    for (const block of this.level.blocks) {
      if (block.exited || block.kind === 'crate') continue;
      if (blockCells(block).some((c) => c.x === cell.x && c.y === cell.y)) return block.id;
    }
    return null;
  }

  reachIn(blockId: number, dir: Dir): { distance: number; exits: boolean } {
    const block = this.level.blocks.find((b) => b.id === blockId);
    if (!block) return { distance: 0, exits: false };
    return maxSlide(this.level, block, dir);
  }

  /** Records the position a drag started from, so one gesture is one move. */
  beginGesture(): void {
    this.history.push(this.snapshot());
    this.dragged = null;
  }

  /**
   * Steps a block during a drag. Returns whether the board actually changed,
   * so the caller can keep the visual offset honest when a block is jammed.
   */
  step(blockId: number, dir: Dir, distance = 1): boolean {
    // A drag walks a block one cell at a time, so heavy stone is held to one
    // cell from where the gesture picked it up: one move, one cell.
    const block = this.level.blocks.find((b) => b.id === blockId);
    const start = this.history[this.history.length - 1]?.positions.find((p) => p.id === blockId);
    if (block?.heavy && start) {
      const v = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[dir];
      const away = Math.abs(block.pos.x + v[0] * distance - start.x) + Math.abs(block.pos.y + v[1] * distance - start.y);
      if (away > 1) return false;
    }
    // A turntable turns a block once, when the whole gesture is over.
    const ok = applyMove(this.level, { blockId, dir, distance }, { turn: false }).ok;
    if (ok) this.dragged = blockId;
    return ok;
  }

  /**
   * Closes a drag. A gesture that moved nothing is discarded rather than
   * counted, so an accidental tap never costs the player a move.
   */
  endGesture(): boolean {
    const previous = this.history[this.history.length - 1];
    if (!previous) return false;

    if (this.dragged !== null) {
      const block = this.level.blocks.find((b) => b.id === this.dragged);
      const partner = block && this.level.blocks.find((b) => b.id === block.pair);
      if (block && !block.exited) turnOnTable(this.level, block);
      if (partner && !partner.exited) turnOnTable(this.level, partner);
      this.dragged = null;
    }

    const unchanged = previous.positions.every((saved) => {
      const block = this.level.blocks.find((b) => b.id === saved.id);
      return block && block.pos.x === saved.x && block.pos.y === saved.y && block.exited === saved.exited;
    }) && (this.level.cracks ?? []).every((c, i) => (c.broken === true) === previous.broken[i]);

    if (unchanged) {
      this.history.pop();
      return false;
    }

    this.moves++;
    return true;
  }

  /** Free and unlimited, by design. */
  undo(): boolean {
    const snapshot = this.history.pop();
    if (!snapshot) return false;
    this.restore(snapshot);
    return true;
  }

  canUndo(): boolean {
    return this.history.length > 0;
  }

  restart(): void {
    this.level = cloneLevel(this.source);
    this.moves = 0;
    this.history = [];
  }

  isComplete(): boolean {
    return isSolved(this.level);
  }

  remaining(): number {
    return remainingBlocks(this.level);
  }

  get par(): number {
    return this.source.minMoves;
  }

  /**
   * Three stars for matching par, two for getting close, one for finishing.
   * Finishing always earns something; the rating never blocks progress.
   */
  stars(): number {
    if (this.moves <= this.par) return 3;
    if (this.moves <= this.par + Math.max(2, Math.ceil(this.par * 0.4))) return 2;
    return 1;
  }

  /**
   * Next move on a shortest path. Tries the solution shipped with the level
   * first - instant while the player is on the intended line - and falls back
   * to a live search when they have gone their own way.
   */
  hint(): HintOutcome {
    if (this.isComplete()) return { kind: 'already-solved' };

    const shipped = this.source.solution;
    if (shipped && shipped.length > 0) {
      const replay = cloneLevel(this.source);
      const current = encodeState(this.level);
      for (let i = 0; i < shipped.length; i++) {
        if (encodeState(replay) === current) return { kind: 'move', move: shipped[i] };
        if (!applyMove(replay, shipped[i]).ok) break;
      }
    }

    const result = solve(this.level, { maxStates: 80_000 });
    if (result.solved && result.solution.length > 0) return { kind: 'move', move: result.solution[0] };
    return { kind: 'unavailable' };
  }
}
