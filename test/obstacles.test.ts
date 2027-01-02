import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { applyMove, encodeState, isSolved, legalMoves, maxSlide } from '../src/engine/board.ts';
import { solve } from '../src/engine/solver.ts';
import { generateLevel, obstaclesFor } from '../src/engine/generator.ts';
import { Session } from '../src/game/session.ts';
import { blockCells, cloneLevel, type Block, type Level } from '../src/engine/types.ts';
import { Rng } from '../src/engine/rng.ts';

const one = [{ x: 0, y: 0 }];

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

describe('raw clay and kiln tiles', () => {
  it('a raw block cannot leave through its gate', () => {
    const l = board([block(0, 0, 0, 0, { raw: true })]);
    assert.deepEqual(maxSlide(l, find(l, 0), 'right'), { distance: 4, exits: false });
    assert.equal(solve(l).solved, false);
  });

  it('sliding over a kiln tile fires it, and it can leave on the next move', () => {
    const l = board([block(0, 0, 0, 0, { raw: true })], { kilns: [{ x: 2, y: 0 }] });
    assert.equal(applyMove(l, { blockId: 0, dir: 'right', distance: 4 }).exited, false);
    assert.equal(find(l, 0).raw, false);
    assert.equal(applyMove(l, { blockId: 0, dir: 'right', distance: 1 }).exited, true);
    const fresh = board([block(0, 0, 0, 0, { raw: true })], { kilns: [{ x: 2, y: 0 }] });
    assert.equal(solve(fresh).minMoves, 2);
  });

  it('stopping short of the kiln leaves it raw', () => {
    const l = board([block(0, 0, 0, 0, { raw: true })], { kilns: [{ x: 3, y: 0 }] });
    applyMove(l, { blockId: 0, dir: 'right', distance: 2 });
    assert.equal(find(l, 0).raw, true);
  });
});

describe('wet clay', () => {
  it('stops a slide on the wet cell, and the next move carries on', () => {
    const l = board([block(0, 0, 0, 0)], { wet: [{ x: 2, y: 0 }] });
    assert.deepEqual(maxSlide(l, find(l, 0), 'right'), { distance: 2, exits: false });
    applyMove(l, { blockId: 0, dir: 'right', distance: 2 });
    assert.deepEqual(maxSlide(l, find(l, 0), 'right'), { distance: 3, exits: true });
    const fresh = board([block(0, 0, 0, 0)], { wet: [{ x: 2, y: 0 }] });
    assert.equal(solve(fresh).minMoves, 2);
  });

  it('a long block is caught only by the cell its leading edge enters', () => {
    const bar = { id: 0, color: 0, kind: 'block' as const, shape: [{ x: 0, y: 0 }, { x: 1, y: 0 }], pos: { x: 0, y: 0 }, exited: false };
    const l = board([bar], { width: 6, wet: [{ x: 1, y: 0 }, { x: 3, y: 0 }] });
    // Already on (1,0), so only entering (3,0) stops it: 2 steps.
    assert.deepEqual(maxSlide(l, find(l, 0), 'right'), { distance: 2, exits: false });
  });
});

describe('kiln doors', () => {
  it('stays shut until a block of the key colour has left', () => {
    const l = board([block(0, 0, 0, 0), block(1, 1, 0, 0)], {
      width: 3,
      height: 2,
      gates: [
        { side: 'right', start: 0, length: 1, color: 0, key: 1 },
        { side: 'right', start: 1, length: 1, color: 1 },
      ],
    });
    find(l, 1).pos = { x: 0, y: 1 };
    assert.equal(maxSlide(l, find(l, 0), 'right').exits, false);
    applyMove(l, { blockId: 1, dir: 'right', distance: 3 });
    assert.equal(maxSlide(l, find(l, 0), 'right').exits, true);
  });
});

/** Reference breadth-first search written only with the board rules. */
function referenceMinMoves(level: Level, cap = 200_000): number | null {
  const seen = new Set([encodeState(level)]);
  let frontier = [cloneLevel(level)];
  for (let depth = 0; frontier.length && seen.size < cap; depth++) {
    const next: Level[] = [];
    for (const l of frontier) {
      if (isSolved(l)) return depth;
      for (const m of legalMoves(l)) {
        const c = cloneLevel(l);
        applyMove(c, m);
        const key = encodeState(c);
        if (seen.has(key)) continue;
        seen.add(key);
        next.push(c);
      }
    }
    frontier = next;
  }
  return frontier.length ? null : Infinity;
}

describe('the solver agrees with the board rules', () => {
  it('on random small boards with every obstacle', () => {
    const rng = new Rng(77);
    let solvable = 0;
    for (let n = 0; n < 60; n++) {
      const cells = rng.shuffle(Array.from({ length: 16 }, (_, i) => ({ x: i % 4, y: Math.floor(i / 4) })));
      const blocks = [0, 1, 2].map((i) => block(i, i % 2, cells[i].x, cells[i].y, { raw: i === 0 && rng.int(2) === 0 }));
      const l = board(blocks, {
        width: 4,
        height: 4,
        gates: [
          { side: 'right', start: rng.int(4), length: 1, color: 0, key: rng.int(2) === 0 ? 1 : undefined },
          { side: 'top', start: rng.int(4), length: 1, color: 1 },
        ],
        wet: cells.slice(3, 3 + rng.int(3)),
        kilns: cells.slice(6, 6 + rng.int(2)),
      });
      const fast = solve(l);
      const slow = referenceMinMoves(l);
      assert.ok(slow !== null, 'reference search finished');
      assert.equal(fast.solved, Number.isFinite(slow!), `board ${n} solvability`);
      if (!fast.solved) continue;
      solvable++;
      assert.equal(fast.minMoves, slow, `board ${n} minimum`);
      const replay = cloneLevel(l);
      for (const m of fast.solution) assert.equal(applyMove(replay, m).ok, true);
      assert.equal(isSolved(replay), true);
    }
    assert.ok(solvable >= 20, `only ${solvable} of 60 boards were solvable`);
  });
});

describe('one-way chutes and rail tracks', () => {
  it('a block cannot slide onto a chute against its arrow', () => {
    const l = board([block(0, 0, 0, 0)], { chutes: [{ x: 2, y: 0, dir: 'left' }] });
    assert.deepEqual(maxSlide(l, find(l, 0), 'right'), { distance: 1, exits: false });
    assert.equal(solve(l).solved, false);
  });

  it('a block slides over a chute that points its way', () => {
    const l = board([block(0, 0, 0, 0)], { chutes: [{ x: 2, y: 0, dir: 'right' }] });
    assert.deepEqual(maxSlide(l, find(l, 0), 'right'), { distance: 5, exits: true });
    assert.equal(solve(l).solved, true);
  });

  it('a block on a chute may leave it any way', () => {
    const l = board([block(0, 0, 2, 0)], {
      chutes: [{ x: 2, y: 0, dir: 'right' }],
      gates: [{ side: 'left', start: 0, length: 1, color: 0 }],
    });
    assert.deepEqual(maxSlide(l, find(l, 0), 'left'), { distance: 3, exits: true });
    assert.equal(solve(l).solved, true);
  });

  it('a long block whose tail is on a chute can still back off it', () => {
    const two = [{ x: 0, y: 0 }, { x: 1, y: 0 }];
    const l = board([block(0, 0, 1, 0, { shape: two })], {
      chutes: [{ x: 1, y: 0, dir: 'right' }],
      gates: [{ side: 'left', start: 0, length: 1, color: 0 }],
    });
    assert.deepEqual(maxSlide(l, find(l, 0), 'left'), { distance: 2, exits: true });
  });

  it('a block cannot slide across a rail track', () => {
    const l = board([block(0, 0, 2, 0)], {
      width: 5,
      height: 5,
      tracks: [{ x: 2, y: 2, axis: 'h' }],
      gates: [{ side: 'bottom', start: 2, length: 1, color: 0 }],
    });
    assert.deepEqual(maxSlide(l, find(l, 0), 'down'), { distance: 1, exits: false });
    // It can still win by stopping beside the rail and dropping in from the side.
    assert.equal(solve(l).minMoves, 4);
  });

  it('a block slides along a rail track', () => {
    const l = board([block(0, 0, 0, 2)], {
      width: 5,
      height: 5,
      tracks: [{ x: 1, y: 2, axis: 'h' }, { x: 2, y: 2, axis: 'h' }],
      gates: [{ side: 'right', start: 2, length: 1, color: 0 }],
    });
    assert.deepEqual(maxSlide(l, find(l, 0), 'right'), { distance: 5, exits: true });
    assert.equal(solve(l).solved, true);
  });

  it('a block on a rail track may leave it any way', () => {
    const l = board([block(0, 0, 2, 2)], {
      width: 5,
      height: 5,
      tracks: [{ x: 2, y: 2, axis: 'h' }],
      gates: [{ side: 'bottom', start: 2, length: 1, color: 0 }],
    });
    assert.deepEqual(maxSlide(l, find(l, 0), 'down'), { distance: 3, exits: true });
    assert.equal(solve(l).solved, true);
  });

  it('cloneLevel copies chutes and tracks', () => {
    const l = board([block(0, 0, 0, 0)], { chutes: [{ x: 2, y: 0, dir: 'left' }] });
    const c = cloneLevel({ ...l, tracks: [{ x: 1, y: 0, axis: 'h' }] });
    c.chutes![0].dir = 'right';
    c.tracks![0].axis = 'v';
    assert.equal(l.chutes![0].dir, 'left');
  });
});

describe('obstacles from level 201', () => {
  const HEATS_ALL = ['warm', 'hot', 'white'] as const;
  const older = (o: ReturnType<typeof obstaclesFor>): number => o.raw + o.wet + o.doors;

  it('levels up to 200 get no chutes or rail tracks', () => {
    for (const h of HEATS_ALL) {
      for (let id = 1; id <= 200; id++) {
        const o = obstaclesFor(id, h);
        assert.equal(o.chutes + o.rails, 0, `${h} ${id}`);
      }
    }
  });

  it('chapter 11 opens with chutes alone, in every heat', () => {
    for (const h of HEATS_ALL) {
      assert.deepEqual(obstaclesFor(201, h), { raw: 0, wet: 0, doors: 0, chutes: 2, rails: 0, cracks: 0, heavy: 0, pools: 0, nested: 0, pairs: 0, tables: 0, shared: 0 });
    }
    assert.equal(obstaclesFor(211, 'warm').chutes, 3);
  });

  it('chapter 12 opens with a rail track alone and keeps chutes coming back', () => {
    for (const h of HEATS_ALL) {
      assert.deepEqual(obstaclesFor(221, h), { raw: 0, wet: 0, doors: 0, chutes: 0, rails: 1, cracks: 0, heavy: 0, pools: 0, nested: 0, pairs: 0, tables: 0, shared: 0 });
    }
    assert.equal(obstaclesFor(231, 'warm').rails, 2);
    assert.equal(obstaclesFor(225, 'warm').chutes, 2);
  });

  it('one older obstacle on even levels after the first three of a chapter', () => {
    for (let id = 201; id <= 240; id++) {
      const pos = (id - 201) % 20;
      const expected = pos >= 3 && id % 2 === 0 ? 1 : 0;
      assert.equal(older(obstaclesFor(id, 'warm')), expected, `level ${id}`);
    }
  });

  it('level 201 has two interior chutes and a winning solution', () => {
    const l = generateLevel(201, { maxStatesPerSolve: 60_000 });
    assert.equal(l.chutes?.length, 2);
    for (const c of l.chutes!) {
      assert.ok(c.x > 0 && c.y > 0 && c.x < l.width - 1 && c.y < l.height - 1);
    }
    const replay = cloneLevel(l);
    for (const m of l.solution!) assert.ok(applyMove(replay, m).ok);
    assert.ok(isSolved(replay));
  });

  it('level 221 has one straight rail track inside the walls and a winning solution', () => {
    const l = generateLevel(221, { maxStatesPerSolve: 60_000 });
    const t = l.tracks!;
    assert.ok(t.length >= 2 && t.length <= 3);
    assert.ok(t.every((c) => c.axis === t[0].axis));
    assert.ok(t.every((c) => c.x > 0 && c.y > 0 && c.x < l.width - 1 && c.y < l.height - 1));
    assert.ok(t.every((c) => !(l.chutes ?? []).some((h) => h.x === c.x && h.y === c.y)));
    const replay = cloneLevel(l);
    for (const m of l.solution!) assert.ok(applyMove(replay, m).ok);
    assert.ok(isSolved(replay));
  });
});

describe('cracked tiles and heavy blocks', () => {
  it('a cracked tile caves in once a block slides over it', () => {
    const l = board([block(0, 0, 0, 0), block(1, 0, 4, 0)], {
      cracks: [{ x: 2, y: 0 }],
      gates: [{ side: 'left', start: 0, length: 1, color: 0 }],
    });
    assert.ok(applyMove(l, { blockId: 1, dir: 'left', distance: 3 }).ok);
    assert.equal(l.cracks![0].broken, true);
    // The broken tile is now a wall.
    assert.deepEqual(maxSlide(l, find(l, 1), 'right'), { distance: 0, exits: false });
  });

  it('a block resting on a cracked tile does not break it until it leaves', () => {
    const l = board([block(0, 0, 0, 0)], { cracks: [{ x: 2, y: 0 }] });
    applyMove(l, { blockId: 0, dir: 'right', distance: 2 });
    assert.equal(l.cracks![0].broken, undefined);
    applyMove(l, { blockId: 0, dir: 'right', distance: 1 });
    assert.equal(l.cracks![0].broken, true);
    assert.deepEqual(maxSlide(l, find(l, 0), 'left'), { distance: 0, exits: false });
  });

  it('a block leaving the board over a cracked tile breaks it', () => {
    const l = board([block(0, 0, 0, 0)], { cracks: [{ x: 3, y: 0 }] });
    assert.equal(applyMove(l, { blockId: 0, dir: 'right', distance: 5 }).exited, true);
    assert.equal(l.cracks![0].broken, true);
  });

  it('the solver knows crossing a crack can shut a way out', () => {
    // Both blocks need the same lane past the crack: only one may use it.
    const l: Level = {
      id: 1,
      seed: 1,
      width: 4,
      height: 1,
      blocks: [block(0, 0, 2, 0), block(1, 0, 3, 0)],
      gates: [{ side: 'left', start: 0, length: 1, color: 0 }],
      cracks: [{ x: 1, y: 0 }],
      minMoves: 0,
    };
    assert.equal(solve(l).solved, false);
    l.cracks = undefined;
    assert.equal(solve(l).solved, true);
  });

  it('the solver and the board agree on cracked boards', () => {
    const l = board([block(0, 0, 0, 0), block(1, 1, 3, 0)], {
      cracks: [{ x: 2, y: 0 }],
      gates: [
        { side: 'right', start: 0, length: 1, color: 0 },
        { side: 'left', start: 0, length: 1, color: 1 },
      ],
    });
    const r = solve(l);
    if (r.solved) {
      const replay = cloneLevel(l);
      for (const m of r.solution) assert.ok(applyMove(replay, m).ok);
      assert.ok(isSolved(replay));
    }
  });

  it('cloneLevel and encodeState carry broken cracks', () => {
    const l = board([block(0, 0, 0, 0)], { cracks: [{ x: 2, y: 0 }] });
    const before = encodeState(l);
    const c = cloneLevel(l);
    c.cracks![0].broken = true;
    assert.equal(l.cracks![0].broken, undefined);
    assert.notEqual(encodeState(c), before);
  });

  it('a heavy block moves one cell at a time', () => {
    const l = board([block(0, 0, 0, 0, { heavy: true })]);
    assert.deepEqual(maxSlide(l, find(l, 0), 'right'), { distance: 1, exits: false });
    assert.equal(solve(l).minMoves, 5);
  });

  it('a heavy block next to its gate leaves in one move', () => {
    const l = board([block(0, 0, 4, 0, { heavy: true })]);
    assert.deepEqual(maxSlide(l, find(l, 0), 'right'), { distance: 1, exits: true });
  });
});

describe('cracked tiles and heavy blocks in play', () => {
  it('undo puts a caved-in tile back', () => {
    const s = new Session(board([block(0, 0, 0, 0)], { cracks: [{ x: 1, y: 0 }] }));
    s.beginGesture();
    assert.ok(s.step(0, 'right', 1));
    assert.ok(s.step(0, 'right', 1));
    assert.ok(s.endGesture());
    assert.equal(s.level.cracks![0].broken, true);
    s.undo();
    assert.equal(s.level.cracks![0].broken, undefined);
  });

  it('one drag moves a heavy block one cell at most', () => {
    const s = new Session(board([block(0, 0, 0, 0, { heavy: true })]));
    s.beginGesture();
    assert.ok(s.step(0, 'right', 1));
    assert.equal(s.step(0, 'right', 1), false);
    assert.ok(s.endGesture());
    s.beginGesture();
    assert.ok(s.step(0, 'right', 1));
    s.endGesture();
    assert.equal(s.level.blocks[0].pos.x, 2);
  });
});

describe('obstacles from level 241', () => {
  const total = (o: ReturnType<typeof obstaclesFor>): number => Object.values(o).reduce((a, b) => a + b, 0);

  it('chapter 13 opens with cracked tiles alone, chapter 14 with heavy stone alone', () => {
    for (const h of ['warm', 'hot', 'white'] as const) {
      assert.equal(obstaclesFor(241, h).cracks, 2);
      assert.equal(total(obstaclesFor(241, h)), 2);
      assert.equal(obstaclesFor(261, h).heavy, 1);
      assert.equal(total(obstaclesFor(261, h)), 1);
    }
    assert.equal(obstaclesFor(251, 'warm').cracks, 3);
    assert.equal(obstaclesFor(271, 'warm').heavy, 2);
  });

  it('the previous chapter comes back on odd levels after the first three', () => {
    assert.equal(obstaclesFor(245, 'warm').rails, 1);
    assert.equal(obstaclesFor(265, 'warm').cracks, 2);
    assert.equal(obstaclesFor(243, 'warm').rails, 0);
  });

  it('level 241 has two cracks, all intact and in view, and a winning solution', () => {
    const l = generateLevel(241, { maxStatesPerSolve: 60_000 });
    assert.equal(l.cracks?.length, 2);
    const covered = new Set(l.blocks.flatMap((b) => blockCells(b).map((c) => `${c.x},${c.y}`)));
    for (const c of l.cracks!) {
      assert.equal(c.broken, undefined);
      assert.ok(!covered.has(`${c.x},${c.y}`), 'no block starts on a crack');
    }
    const replay = cloneLevel(l);
    for (const m of l.solution!) assert.ok(applyMove(replay, m).ok);
    assert.ok(isSolved(replay));
  });

  it('level 261 has one heavy block and a winning solution', () => {
    const l = generateLevel(261, { maxStatesPerSolve: 60_000 });
    assert.equal(l.blocks.filter((b) => b.heavy).length, 1);
    const replay = cloneLevel(l);
    for (const m of l.solution!) assert.ok(applyMove(replay, m).ok);
    assert.ok(isSolved(replay));
  });
});
