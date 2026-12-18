import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { applyMove, isSolved, maxSlide } from '../src/engine/board.ts';
import { solve } from '../src/engine/solver.ts';
import { Session } from '../src/game/session.ts';
import { Rng } from '../src/engine/rng.ts';
import { obstaclesFor } from '../src/engine/generator.ts';
import { blockCells, cloneLevel, type Block, type Gate, type Level } from '../src/engine/types.ts';

const one = [{ x: 0, y: 0 }];
const domino = [
  { x: 0, y: 0 },
  { x: 1, y: 0 },
];

function block(id: number, color: number, x: number, y: number, extra: Partial<Block> = {}): Block {
  return { id, color, kind: 'block', shape: one, pos: { x, y }, exited: false, ...extra };
}

function crate(id: number, x: number, y: number): Block {
  return { id, color: -1, kind: 'crate', shape: one, pos: { x, y }, exited: false };
}

function board(width: number, height: number, blocks: Block[], gates: Gate[], extra: Partial<Level> = {}): Level {
  return { id: 1, seed: 1, width, height, blocks, gates: gates.map((g) => ({ ...g })), minMoves: 0, ...extra };
}

const find = (l: Level, id: number): Block => l.blocks.find((b) => b.id === id)!;
const cells = (b: Block): string =>
  blockCells(b)
    .map((c) => `${c.x},${c.y}`)
    .sort()
    .join(' ');

function replays(l: Level): number {
  const r = solve(l);
  assert.ok(r.solved, 'solvable');
  const replay = cloneLevel(l);
  for (const m of r.solution) assert.ok(applyMove(replay, m).ok, `move ${JSON.stringify(m)} is legal on the board`);
  assert.ok(isSolved(replay), 'the solver line wins on the board');
  return r.minMoves;
}

describe('paired blocks', () => {
  const rows: Gate[] = [
    { side: 'right', start: 0, length: 1, color: 0 },
    { side: 'right', start: 1, length: 1, color: 1 },
  ];

  it('moving one slides its partner the same way and the same distance', () => {
    const l = board(5, 2, [block(0, 0, 0, 0, { pair: 1 }), block(1, 1, 0, 1, { pair: 0 })], rows);
    assert.ok(applyMove(l, { blockId: 0, dir: 'right', distance: 2 }).ok);
    assert.deepEqual(find(l, 1).pos, { x: 2, y: 1 });
    assert.equal(solve(l).minMoves, 1, 'both leave together');
  });

  it('the pair goes only as far as the shorter slide', () => {
    const l = board(5, 2, [block(0, 0, 0, 0, { pair: 1 }), block(1, 1, 0, 1, { pair: 0 }), crate(2, 3, 1)], rows);
    assert.deepEqual(maxSlide(l, find(l, 0), 'right'), { distance: 2, exits: false });
    assert.equal(applyMove(l, { blockId: 0, dir: 'right', distance: 3 }).ok, false);
  });

  it('when one leaves, the other stays behind and moves alone from then on', () => {
    const gates: Gate[] = [rows[0], { side: 'left', start: 1, length: 1, color: 1 }];
    const l = board(5, 2, [block(0, 0, 2, 0, { pair: 1 }), block(1, 1, 0, 1, { pair: 0 })], gates);
    assert.deepEqual(maxSlide(l, find(l, 0), 'right'), { distance: 3, exits: true });
    applyMove(l, { blockId: 0, dir: 'right', distance: 3 });
    assert.equal(find(l, 0).exited, true);
    assert.deepEqual(find(l, 1).pos, { x: 3, y: 1 });
    assert.deepEqual(maxSlide(l, find(l, 1), 'left'), { distance: 4, exits: true });
  });

  it('a partner right in front does not block the pair', () => {
    const l = board(6, 1, [block(0, 0, 0, 0, { pair: 1 }), block(1, 0, 1, 0, { pair: 0 })], [rows[0]]);
    assert.deepEqual(maxSlide(l, find(l, 0), 'right'), { distance: 5, exits: false });
    applyMove(l, { blockId: 0, dir: 'right', distance: 5 });
    assert.equal(find(l, 1).exited, true);
    assert.deepEqual(find(l, 0).pos, { x: 5, y: 0 });
    assert.equal(replays(board(6, 1, [block(0, 0, 0, 0, { pair: 1 }), block(1, 0, 1, 0, { pair: 0 })], [rows[0]])), 2);
  });

  it('undo puts both back', () => {
    const s = new Session(board(5, 2, [block(0, 0, 0, 0, { pair: 1 }), block(1, 1, 0, 1, { pair: 0 }), crate(2, 3, 1)], rows));
    s.beginGesture();
    s.step(0, 'right', 1);
    s.endGesture();
    assert.deepEqual(find(s.level, 1).pos, { x: 1, y: 1 });
    s.undo();
    assert.deepEqual(find(s.level, 0).pos, { x: 0, y: 0 });
    assert.deepEqual(find(s.level, 1).pos, { x: 0, y: 1 });
  });
});

describe('turntables', () => {
  const bottom: Gate[] = [{ side: 'bottom', start: 3, length: 1, color: 0 }];
  const start = (): Level =>
    board(5, 3, [block(0, 0, 0, 1, { shape: domino })], bottom, { turntables: [{ x: 3, y: 1 }] });

  it('a block that ends a move on a turntable turns a quarter turn clockwise about it', () => {
    const l = start();
    applyMove(l, { blockId: 0, dir: 'right', distance: 2 });
    assert.equal(cells(find(l, 0)), '3,0 3,1');
    assert.deepEqual(maxSlide(l, find(l, 0), 'down'), { distance: 2, exits: true });
  });

  it('the solver uses the turn, and without the turntable the level cannot be won', () => {
    assert.equal(replays(start()), 2);
    assert.equal(solve({ ...start(), turntables: undefined }).solved, false);
  });

  it('a turn into a blocked cell does not happen', () => {
    const l = start();
    l.blocks.push(crate(5, 3, 0));
    applyMove(l, { blockId: 0, dir: 'right', distance: 2 });
    assert.equal(cells(find(l, 0)), '2,1 3,1');
  });

  it('a single cell is left as it is', () => {
    const l = board(5, 3, [block(0, 0, 0, 1)], bottom, { turntables: [{ x: 3, y: 1 }] });
    applyMove(l, { blockId: 0, dir: 'right', distance: 3 });
    assert.deepEqual(find(l, 0).pos, { x: 3, y: 1 });
  });

  it('a drag turns the block once, when the gesture ends, and undo turns it back', () => {
    const s = new Session(start());
    s.beginGesture();
    s.step(0, 'right', 1);
    s.step(0, 'right', 1);
    assert.equal(cells(find(s.level, 0)), '2,1 3,1', 'no turn mid-drag');
    s.endGesture();
    assert.equal(cells(find(s.level, 0)), '3,0 3,1');
    s.undo();
    assert.equal(cells(find(s.level, 0)), '0,1 1,1');
  });
});

describe('shared gates', () => {
  const shared: Gate[] = [{ side: 'right', start: 0, length: 3, color: 0, alt: 1 }];
  const start = (): Level => board(4, 3, [block(0, 0, 0, 0), block(1, 0, 0, 1), block(2, 1, 0, 2)], shared);

  it('each block that leaves swaps the gate to its other colour', () => {
    const l = start();
    assert.equal(maxSlide(l, find(l, 2), 'right').exits, false, 'it starts taking colour 0');
    applyMove(l, { blockId: 0, dir: 'right', distance: 4 });
    assert.equal(maxSlide(l, find(l, 1), 'right').exits, false, 'now it takes colour 1');
    assert.equal(maxSlide(l, find(l, 2), 'right').exits, true);
  });

  it('the solver alternates the colours', () => {
    assert.equal(replays(start()), 3);
    const stuck = board(4, 2, [block(0, 0, 0, 0), block(1, 0, 0, 1)], shared);
    assert.equal(solve(stuck).solved, false);
  });

  it('undo swaps the gate back', () => {
    const s = new Session(start());
    s.beginGesture();
    s.step(0, 'right', 4);
    s.endGesture();
    assert.equal(s.level.gates[0].flipped, true);
    s.undo();
    assert.equal(s.level.gates[0].flipped, undefined);
  });
});

describe('board and solver agree on random boards with every new rule', () => {
  it('every solver line replays on the board', () => {
    const rng = new Rng(4242);
    let solved = 0;
    for (let n = 0; n < 150; n++) {
      const w = 5;
      const h = 5;
      const taken = new Set<string>();
      const blocks: Block[] = [];
      for (let id = 0; id < 4; id++) {
        const shape = rng.next() < 0.5 ? one : rng.next() < 0.5 ? domino : [{ x: 0, y: 0 }, { x: 0, y: 1 }];
        const x = rng.range(0, w - 2);
        const y = rng.range(0, h - 2);
        const at = shape.map((c) => `${x + c.x},${y + c.y}`);
        if (at.some((k) => taken.has(k))) continue;
        at.forEach((k) => taken.add(k));
        blocks.push(block(blocks.length, rng.range(0, 1), x, y, { shape }));
      }
      if (blocks.length >= 2 && rng.next() < 0.6) {
        blocks[0].pair = blocks[1].id;
        blocks[1].pair = blocks[0].id;
      }
      const gates: Gate[] = [
        { side: 'right', start: rng.range(0, 3), length: 2, color: 0, ...(rng.next() < 0.5 ? { alt: 1 } : {}) },
        { side: 'bottom', start: rng.range(0, 3), length: 2, color: 1 },
        { side: 'left', start: rng.range(0, 3), length: 1, color: rng.range(0, 1) },
      ];
      const tables = rng.next() < 0.6 ? [{ x: rng.range(1, 3), y: rng.range(1, 3) }] : undefined;
      const l = board(w, h, blocks, gates, { turntables: tables });
      const r = solve(l, { maxStates: 20_000 });
      if (!r.solved) continue;
      solved++;
      const replay = cloneLevel(l);
      for (const m of r.solution) assert.ok(applyMove(replay, m).ok, `board ${n}: ${JSON.stringify(m)}`);
      assert.ok(isSolved(replay), `board ${n} ends solved`);
    }
    assert.ok(solved > 20, `enough boards were solvable (${solved})`);
  });
});

describe('chapters 17 to 20 schedule', () => {
  it('each chapter opens with its own obstacle alone', () => {
    const only = (id: number) => Object.entries(obstaclesFor(id, 'warm')).filter(([, n]) => n > 0);
    assert.deepEqual(only(321), [['pairs', 1]]);
    assert.deepEqual(only(341), [['tables', 1]]);
    assert.deepEqual(only(361), [['shared', 1]]);
  });

  it('the finale has two different obstacles on every level', () => {
    for (let id = 381; id <= 400; id++) {
      const kinds = Object.entries(obstaclesFor(id, 'warm')).filter(([, n]) => n > 0);
      assert.equal(kinds.length, 2, `level ${id}`);
    }
  });
});
