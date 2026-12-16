import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { applyMove, isSolved, maxSlide } from '../src/engine/board.ts';
import { solve } from '../src/engine/solver.ts';
import { Session } from '../src/game/session.ts';
import { generateLevel, obstaclesFor } from '../src/engine/generator.ts';
import { blockCells, cloneLevel, type Block, type Level } from '../src/engine/types.ts';

const one = [{ x: 0, y: 0 }];
const domino = [
  { x: 0, y: 0 },
  { x: 1, y: 0 },
];

function block(id: number, color: number, x: number, y: number, extra: Partial<Block> = {}): Block {
  return { id, color, kind: 'block', shape: one, pos: { x, y }, exited: false, ...extra };
}

function board(blocks: Block[], extra: Partial<Level> = {}): Level {
  return {
    id: 1,
    seed: 1,
    width: 5,
    height: 1,
    blocks,
    gates: [{ side: 'right', start: 0, length: 1, color: 0 }],
    minMoves: 0,
    ...extra,
  };
}

const find = (l: Level, id: number): Block => l.blocks.find((b) => b.id === id)!;

function replays(l: Level): void {
  const r = solve(l);
  assert.ok(r.solved, 'solvable');
  const replay = cloneLevel(l);
  for (const m of r.solution) assert.ok(applyMove(replay, m).ok, `move ${JSON.stringify(m)} is legal on the board`);
  assert.ok(isSolved(replay));
}

describe('glaze pools', () => {
  it('a block that crosses a pool takes its colour and can leave through that gate', () => {
    const l = board([block(0, 1, 0, 0)], { pools: [{ x: 2, y: 0, color: 0 }] });
    assert.deepEqual(maxSlide(l, find(l, 0), 'right'), { distance: 5, exits: true });
    assert.equal(solve(l).minMoves, 1);
    assert.equal(applyMove(l, { blockId: 0, dir: 'right', distance: 5 }).exited, true);
    assert.equal(find(l, 0).color, 0);
  });

  it('without the pool the same block cannot leave', () => {
    const l = board([block(0, 1, 0, 0)]);
    assert.equal(maxSlide(l, find(l, 0), 'right').exits, false);
    assert.equal(solve(l).solved, false);
  });

  it('the last pool crossed wins', () => {
    const wins = board([block(0, 1, 0, 0)], {
      pools: [
        { x: 1, y: 0, color: 2 },
        { x: 3, y: 0, color: 0 },
      ],
    });
    assert.equal(maxSlide(wins, find(wins, 0), 'right').exits, true);
    const loses = board([block(0, 1, 0, 0)], {
      pools: [
        { x: 1, y: 0, color: 0 },
        { x: 3, y: 0, color: 2 },
      ],
    });
    assert.deepEqual(maxSlide(loses, find(loses, 0), 'right'), { distance: 4, exits: false });
    applyMove(loses, { blockId: 0, dir: 'right', distance: 4 });
    assert.equal(find(loses, 0).color, 2);
  });

  it('stopping short of a pool keeps the colour', () => {
    const l = board([block(0, 1, 0, 0)], { pools: [{ x: 3, y: 0, color: 0 }] });
    applyMove(l, { blockId: 0, dir: 'right', distance: 2 });
    assert.equal(find(l, 0).color, 1);
  });

  it('re-glazing a block to open a kiln door is found, not cut off by an early exit', () => {
    // A can leave left at once as colour 0, but then nothing opens B's door.
    // The only win: A right through the pool, out as colour 2, then B.
    const l = board([block(0, 0, 1, 0), block(1, 1, 4, 1)], {
      height: 2,
      pools: [{ x: 3, y: 0, color: 2 }],
      gates: [
        { side: 'left', start: 0, length: 1, color: 0 },
        { side: 'right', start: 0, length: 1, color: 2 },
        { side: 'right', start: 1, length: 1, color: 1, key: 2 },
      ],
    });
    const r = solve(l);
    assert.ok(r.solved);
    assert.equal(r.minMoves, 2);
    replays(l);
  });

  it('undo restores the colour', () => {
    const l = board([block(0, 1, 0, 0)], { pools: [{ x: 3, y: 0, color: 2 }] });
    const s = new Session(l);
    s.beginGesture();
    assert.ok(s.step(0, 'right', 3));
    s.endGesture();
    assert.equal(find(s.level, 0).color, 2);
    s.undo();
    assert.equal(find(s.level, 0).color, 1);
  });
});

describe('nested pots', () => {
  const nested = (): Level =>
    board([block(0, 0, 0, 0, { shape: domino, inner: 1 })], {
      gates: [
        { side: 'right', start: 0, length: 1, color: 0 },
        { side: 'left', start: 0, length: 1, color: 1 },
      ],
    });

  it('leaving the board leaves the small pot in the doorway', () => {
    const l = nested();
    assert.equal(applyMove(l, { blockId: 0, dir: 'right', distance: 4 }).exited, true);
    const pot = find(l, 1);
    assert.deepEqual({ color: pot.color, pos: pot.pos, fromId: pot.fromId, exited: pot.exited }, {
      color: 1,
      pos: { x: 4, y: 0 },
      fromId: 0,
      exited: false,
    });
    assert.equal(isSolved(l), false);
    assert.equal(applyMove(l, { blockId: 1, dir: 'left', distance: 5 }).exited, true);
    assert.ok(isSolved(l));
  });

  it('the solver counts the small pot and its ids match the board', () => {
    const l = nested();
    const r = solve(l);
    assert.equal(r.minMoves, 2);
    assert.deepEqual(r.solution.map((m) => m.blockId), [0, 1]);
    replays(l);
  });

  it('a level is not won while the small pot is still on the board', () => {
    const l = board([block(0, 0, 0, 0, { shape: domino, inner: 1 })]);
    assert.equal(solve(l).solved, false);
  });

  it('undo puts the small pot back inside', () => {
    const s = new Session(nested());
    s.beginGesture();
    assert.ok(s.step(0, 'right', 4));
    s.endGesture();
    assert.equal(s.level.blocks.length, 2);
    s.undo();
    assert.equal(s.level.blocks.length, 1);
    assert.equal(find(s.level, 0).exited, false);
  });
});

describe('obstacles from level 281', () => {
  it('chapter 15 opens with one pool alone, chapter 16 with one nested pot alone', () => {
    for (const id of [281, 282, 283]) assert.deepEqual(Object.entries(obstaclesFor(id, 'warm')).filter(([, n]) => n > 0), [['pools', 1]]);
    for (const id of [301, 302, 303]) assert.deepEqual(Object.entries(obstaclesFor(id, 'warm')).filter(([, n]) => n > 0), [['nested', 1]]);
    assert.equal(obstaclesFor(291, 'warm').pools, 2);
    assert.equal(obstaclesFor(311, 'warm').nested, 2);
  });

  it('the previous chapter comes back on odd levels after the first three', () => {
    assert.equal(obstaclesFor(285, 'warm').heavy, 1);
    assert.equal(obstaclesFor(305, 'warm').pools, 1);
  });

  it('chapters 13 and 14 are unchanged by the new returning obstacles', () => {
    for (let id = 241; id <= 280; id++) {
      const o = obstaclesFor(id, 'warm');
      assert.equal(o.pools + o.nested, 0, `level ${id}`);
    }
  });

  it('level 281 has a pool no block starts on, and a winning solution', () => {
    const l = generateLevel(281, { maxStatesPerSolve: 60_000 });
    assert.equal(l.pools?.length, 1);
    const covered = new Set(l.blocks.flatMap((b) => blockCells(b).map((c) => `${c.x},${c.y}`)));
    assert.ok(!covered.has(`${l.pools![0].x},${l.pools![0].y}`));
    assert.ok(l.gates.some((g) => g.color === l.pools![0].color));
    const replay = cloneLevel(l);
    for (const m of l.solution!) assert.ok(applyMove(replay, m).ok);
    assert.ok(isSolved(replay));
  });

  it('level 301 has one nested pot and a winning solution', () => {
    const l = generateLevel(301, { maxStatesPerSolve: 60_000 });
    const pots = l.blocks.filter((b) => b.inner !== undefined);
    assert.equal(pots.length, 1);
    assert.notEqual(pots[0].inner, pots[0].color);
    assert.ok(pots[0].shape.length >= 2);
    const replay = cloneLevel(l);
    for (const m of l.solution!) assert.ok(applyMove(replay, m).ok);
    assert.ok(isSolved(replay));
  });
});
