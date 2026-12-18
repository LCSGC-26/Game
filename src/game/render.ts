/**
 * Canvas renderer.
 *
 * The board is drawn as a physical object: a moulded tray with grooves
 * channelled between its pads, tiles that sit *inside* it with real
 * thickness, and exits cut clean through the frame. Depth comes from
 * geometry - extruded sides, inner shadows, lit and shaded chamfers - never
 * from a gradient standing in for a shape.
 *
 * Surfaces stay smooth and colours stay solid. No speckle, no sparkle: the
 * satisfaction is meant to come from weight and shadow, not from decoration.
 *
 * Two rules the styling must not break: tile colours are fixed because they
 * carry the rules, and every animation stops when "reduce motion" is on.
 */

import { gateIsOpen } from '../engine/board.ts';
import { blockCells, gateColour, type Block, type Chute, type Crack, type Gate, type Level, type Pool, type Track } from '../engine/types.ts';
import type { GlazeId, RimId } from './cosmetics.ts';
import type { Particles } from './particles.ts';
import { drawRimLive, drawRimStatic, drawWinEffect, type WinFx } from './rim.ts';
import { blockColour, blockGlyph, shade, tint, withAlpha, type GlyphShape, type Theme } from './theme.ts';

export interface Viewport {
  cell: number;
  originX: number;
  originY: number;
  wall: number;
}

export interface DragVisual {
  blockId: number;
  offsetX: number;
  offsetY: number;
}

export interface RenderOptions {
  theme: Theme;
  glyphs: boolean;
  /** Seconds since start; frozen when motion is reduced. */
  time: number;
  reduceMotion: boolean;
  drag?: DragVisual | null;
  highlight?: number[];
  particles?: Particles;
  /** Tile finish. Defaults to 'gloss', which is the original look. */
  glaze?: GlazeId;
  /** Tray rim; '' or missing is the theme's own. */
  rim?: RimId;
  /** A win effect in progress, drawn over the tray. */
  winFx?: WinFx | null;
}

/**
 * Backing-store pixels per CSS pixel. Capped at 2: a 3.5x phone would push
 * about three times the pixels of the cap for no difference anyone can see.
 */
export function canvasScale(): number {
  return Math.min(2, window.devicePixelRatio || 1);
}

const WALL_RATIO = 0.36;
const MAX_CELL = 88;
/** Tile thickness, as a fraction of a cell. */
const DEPTH_RATIO = 0.13;

export function computeViewport(level: Level, widthPx: number, heightPx: number): Viewport {
  const margin = 14;
  const usableW = Math.max(40, widthPx - margin * 2);
  const usableH = Math.max(40, heightPx - margin * 2);
  const cell = Math.min(
    MAX_CELL,
    Math.floor(
      Math.min(usableW / (level.width + WALL_RATIO * 2), usableH / (level.height + WALL_RATIO * 2)),
    ),
  );
  const wall = Math.max(12, Math.round(cell * WALL_RATIO));
  return {
    cell,
    wall,
    originX: Math.round((widthPx - level.width * cell) / 2),
    originY: Math.round((heightPx - level.height * cell) / 2),
  };
}

/* ------------------------------------------------------------------ paths */

interface Corners {
  tl: number;
  tr: number;
  br: number;
  bl: number;
}

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  c: Corners,
): void {
  const cap = Math.min(w, h) / 2;
  const tl = Math.max(0, Math.min(c.tl, cap));
  const tr = Math.max(0, Math.min(c.tr, cap));
  const br = Math.max(0, Math.min(c.br, cap));
  const bl = Math.max(0, Math.min(c.bl, cap));

  ctx.moveTo(x + tl, y);
  ctx.lineTo(x + w - tr, y);
  ctx.arcTo(x + w, y, x + w, y + tr, tr);
  ctx.lineTo(x + w, y + h - br);
  ctx.arcTo(x + w, y + h, x + w - br, y + h, br);
  ctx.lineTo(x + bl, y + h);
  ctx.arcTo(x, y + h, x, y + h - bl, bl);
  ctx.lineTo(x, y + tl);
  ctx.arcTo(x, y, x + tl, y, tl);
}

function box(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath();
  roundRectPath(ctx, x, y, w, h, { tl: r, tr: r, br: r, bl: r });
}

/**
 * Casts a shadow *inwards* from the edge of a shape: fill everything outside
 * the shape while clipped to the inside, so only the blur bleeds in. This is
 * what makes the tiles read as sitting down inside the tray.
 */
function innerShadow(
  ctx: CanvasRenderingContext2D,
  append: () => void,
  blur: number,
  offsetY: number,
  colour: string,
): void {
  ctx.save();
  ctx.beginPath();
  append();
  ctx.clip();

  // Fill everything *outside* the shape while clipped to the inside, so only
  // the blur bleeds in. `append` must add a subpath without resetting the
  // path, or the outer rectangle is lost and this fills solid.
  ctx.beginPath();
  ctx.rect(-2000, -2000, 6000, 6000);
  append();
  ctx.shadowColor = colour;
  ctx.shadowBlur = blur;
  ctx.shadowOffsetY = offsetY;
  ctx.fillStyle = 'rgba(0,0,0,1)';
  ctx.fill('evenodd');
  ctx.restore();
}

/* ------------------------------------------------------------------ board */

function drawTray(ctx: CanvasRenderingContext2D, level: Level, vp: Viewport, theme: Theme): void {
  const { cell, wall, originX, originY } = vp;
  const boardW = level.width * cell;
  const boardH = level.height * cell;
  const outer = Math.round(wall * 0.72);
  const slab = Math.max(5, Math.round(wall * 0.38));

  // The tray is a moulded part with thickness: a dark under-slab, then the
  // satin face on top of it.
  ctx.fillStyle = theme.trayEdge;
  box(ctx, originX - wall, originY - wall + slab, boardW + wall * 2, boardH + wall * 2, outer);
  ctx.fill();

  ctx.fillStyle = theme.tray;
  box(ctx, originX - wall, originY - wall, boardW + wall * 2, boardH + wall * 2, outer);
  ctx.fill();

  // Lit chamfer around the outside of the frame.
  ctx.save();
  box(ctx, originX - wall, originY - wall, boardW + wall * 2, boardH + wall * 2, outer);
  ctx.clip();
  ctx.strokeStyle = theme.trayLip;
  ctx.lineWidth = Math.max(2, wall * 0.14);
  ctx.beginPath();
  roundRectPath(ctx, originX - wall + 1, originY - wall + 1, boardW + wall * 2 - 2, boardH + wall * 2 - 2, {
    tl: outer,
    tr: outer,
    br: outer,
    bl: outer,
  });
  ctx.stroke();
  ctx.restore();
}

function drawFloor(ctx: CanvasRenderingContext2D, level: Level, vp: Viewport, theme: Theme): void {
  const { cell, wall, originX, originY } = vp;
  const boardW = level.width * cell;
  const boardH = level.height * cell;
  const radius = Math.round(cell * 0.14);
  const plate = (): void =>
    roundRectPath(ctx, originX, originY, boardW, boardH, {
      tl: radius,
      tr: radius,
      br: radius,
      bl: radius,
    });

  ctx.fillStyle = theme.floor;
  ctx.beginPath();
  plate();
  ctx.fill();

  // Rounded channels moulded between the pads, in place of ruled grid lines.
  // Both tones come off the floor colour, so a groove always reads as a
  // shallow recess in *this* surface rather than a line drawn on top of it.
  const grooveInk = shade(theme.floor, 0.36);
  const grooveLip = tint(theme.floor, 0.18);
  const groove = Math.max(3, Math.round(cell * 0.075));
  const half = groove / 2;
  ctx.save();
  ctx.beginPath();
  plate();
  ctx.clip();

  for (let x = 1; x < level.width; x++) {
    const gx = originX + x * cell - half;
    ctx.fillStyle = grooveInk;
    box(ctx, gx, originY, groove, boardH, half);
    ctx.fill();
    // Light catches the far wall of the channel.
    ctx.fillStyle = withAlpha(grooveLip, 0.6);
    box(ctx, gx + groove - 1.2, originY, 1.2, boardH, 0.6);
    ctx.fill();
  }

  for (let y = 1; y < level.height; y++) {
    const gy = originY + y * cell - half;
    ctx.fillStyle = grooveInk;
    box(ctx, originX, gy, boardW, groove, half);
    ctx.fill();
    ctx.fillStyle = withAlpha(grooveLip, 0.6);
    box(ctx, originX, gy + groove - 1.2, boardW, 1.2, 0.6);
    ctx.fill();
  }

  ctx.restore();

  // The frame casts down into the tray, so the pieces read as sitting inside.
  innerShadow(ctx, plate, wall * 0.8, wall * 0.2, 'rgba(0,0,0,0.55)');

  // Crisp lip where the floor meets the frame.
  ctx.save();
  ctx.beginPath();
  plate();
  ctx.clip();
  ctx.strokeStyle = withAlpha(theme.trayEdge, 0.9);
  ctx.lineWidth = 2;
  ctx.beginPath();
  plate();
  ctx.stroke();
  ctx.restore();
}

/* ----------------------------------------------------------------- glyphs */

/** Fills one colour-blind shape, `size` across, centred on (cx, cy). */
function drawGlyph(
  ctx: CanvasRenderingContext2D,
  shape: GlyphShape,
  cx: number,
  cy: number,
  size: number,
  fill: string,
  outline?: string,
): void {
  const r = size / 2;
  ctx.fillStyle = fill;
  ctx.beginPath();
  switch (shape) {
    case 'circle':
      ctx.arc(cx, cy, r * 0.82, 0, Math.PI * 2);
      break;
    case 'triangle':
      ctx.moveTo(cx, cy - r * 0.92);
      ctx.lineTo(cx + r, cy + r * 0.78);
      ctx.lineTo(cx - r, cy + r * 0.78);
      break;
    case 'square':
      ctx.rect(cx - r * 0.74, cy - r * 0.74, r * 1.48, r * 1.48);
      break;
    case 'diamond':
      ctx.moveTo(cx, cy - r);
      ctx.lineTo(cx + r * 0.8, cy);
      ctx.lineTo(cx, cy + r);
      ctx.lineTo(cx - r * 0.8, cy);
      break;
    case 'star':
      for (let i = 0; i < 10; i++) {
        const radius = i % 2 === 0 ? r : r * 0.45;
        const angle = -Math.PI / 2 + (i * Math.PI) / 5;
        const x = cx + Math.cos(angle) * radius;
        const y = cy + Math.sin(angle) * radius + r * 0.08;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      break;
    case 'cross': {
      const arm = r * 0.34;
      ctx.rect(cx - arm, cy - r * 0.9, arm * 2, r * 1.8);
      ctx.rect(cx - r * 0.9, cy - arm, r * 1.8, arm * 2);
      break;
    }
  }
  ctx.closePath();
  ctx.fill('nonzero');
  if (outline) {
    ctx.strokeStyle = outline;
    ctx.lineWidth = Math.max(1.4, size * 0.12);
    ctx.lineJoin = 'round';
    ctx.stroke();
  }
}

/* ------------------------------------------------------------------ gates */

/** A solid, moulded arrow with a lit top facet and a shaded underside. */
function mouldedArrow(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  side: 'top' | 'bottom' | 'left' | 'right',
  face: string,
  lip: string,
  ink: string,
): void {
  const w = size;
  const h = size * 0.78;

  const trace = (dx: number, dy: number): void => {
    ctx.beginPath();
    if (side === 'top') {
      ctx.moveTo(cx + dx, cy - h * 0.62 + dy);
      ctx.lineTo(cx + w * 0.62 + dx, cy + h * 0.3 + dy);
      ctx.lineTo(cx + w * 0.24 + dx, cy + h * 0.3 + dy);
      ctx.lineTo(cx + w * 0.24 + dx, cy + h * 0.62 + dy);
      ctx.lineTo(cx - w * 0.24 + dx, cy + h * 0.62 + dy);
      ctx.lineTo(cx - w * 0.24 + dx, cy + h * 0.3 + dy);
      ctx.lineTo(cx - w * 0.62 + dx, cy + h * 0.3 + dy);
    } else if (side === 'bottom') {
      ctx.moveTo(cx + dx, cy + h * 0.62 + dy);
      ctx.lineTo(cx + w * 0.62 + dx, cy - h * 0.3 + dy);
      ctx.lineTo(cx + w * 0.24 + dx, cy - h * 0.3 + dy);
      ctx.lineTo(cx + w * 0.24 + dx, cy - h * 0.62 + dy);
      ctx.lineTo(cx - w * 0.24 + dx, cy - h * 0.62 + dy);
      ctx.lineTo(cx - w * 0.24 + dx, cy - h * 0.3 + dy);
      ctx.lineTo(cx - w * 0.62 + dx, cy - h * 0.3 + dy);
    } else if (side === 'left') {
      ctx.moveTo(cx - h * 0.62 + dx, cy + dy);
      ctx.lineTo(cx + h * 0.3 + dx, cy + w * 0.62 + dy);
      ctx.lineTo(cx + h * 0.3 + dx, cy + w * 0.24 + dy);
      ctx.lineTo(cx + h * 0.62 + dx, cy + w * 0.24 + dy);
      ctx.lineTo(cx + h * 0.62 + dx, cy - w * 0.24 + dy);
      ctx.lineTo(cx + h * 0.3 + dx, cy - w * 0.24 + dy);
      ctx.lineTo(cx + h * 0.3 + dx, cy - w * 0.62 + dy);
    } else {
      ctx.moveTo(cx + h * 0.62 + dx, cy + dy);
      ctx.lineTo(cx - h * 0.3 + dx, cy + w * 0.62 + dy);
      ctx.lineTo(cx - h * 0.3 + dx, cy + w * 0.24 + dy);
      ctx.lineTo(cx - h * 0.62 + dx, cy + w * 0.24 + dy);
      ctx.lineTo(cx - h * 0.62 + dx, cy - w * 0.24 + dy);
      ctx.lineTo(cx - h * 0.3 + dx, cy - w * 0.24 + dy);
      ctx.lineTo(cx - h * 0.3 + dx, cy - w * 0.62 + dy);
    }
    ctx.closePath();
  };

  const rise = Math.max(1.5, size * 0.1);

  // Light catching the lower wall of the impression, then the arrow itself
  // pressed into the lip above it.
  ctx.fillStyle = lip;
  trace(0, rise);
  ctx.fill();

  ctx.fillStyle = face;
  trace(0, 0);
  ctx.fill();

  // A darker core keeps the shape crisp at small sizes.
  ctx.save();
  trace(0, 0);
  ctx.clip();
  ctx.strokeStyle = ink;
  ctx.lineWidth = Math.max(1, size * 0.08);
  trace(0, 0);
  ctx.stroke();
  ctx.restore();
}

interface GateGeometry {
  horizontal: boolean;
  /** The cutout through the frame. */
  sx: number;
  sy: number;
  sw: number;
  sh: number;
  slotRadius: number;
  /** The painted lip seated inside the cutout. */
  bx: number;
  by: number;
  bw: number;
  bh: number;
  barRadius: number;
}

function gateGeometry(level: Level, vp: Viewport, gate: Gate): GateGeometry {
  const { cell, wall, originX, originY } = vp;
  const boardW = level.width * cell;
  const boardH = level.height * cell;
  const horizontal = gate.side === 'top' || gate.side === 'bottom';
  const span = gate.length * cell;
  const inset = Math.max(2, cell * 0.05);

  let sx = 0;
  let sy = 0;
  let sw = 0;
  let sh = 0;
  if (gate.side === 'top') {
    sx = originX + gate.start * cell + inset;
    sy = originY - wall;
    sw = span - inset * 2;
    sh = wall + 1;
  } else if (gate.side === 'bottom') {
    sx = originX + gate.start * cell + inset;
    sy = originY + boardH - 1;
    sw = span - inset * 2;
    sh = wall + 1;
  } else if (gate.side === 'left') {
    sx = originX - wall;
    sy = originY + gate.start * cell + inset;
    sw = wall + 1;
    sh = span - inset * 2;
  } else {
    sx = originX + boardW - 1;
    sy = originY + gate.start * cell + inset;
    sw = wall + 1;
    sh = span - inset * 2;
  }

  const slotRadius = Math.max(3, wall * 0.24);
  const pad = Math.max(2, wall * 0.2);
  return {
    horizontal,
    sx,
    sy,
    sw,
    sh,
    slotRadius,
    bx: sx + (horizontal ? 0 : pad),
    by: sy + (horizontal ? pad : 0),
    bw: sw - (horizontal ? 0 : pad * 2),
    bh: sh - (horizontal ? pad * 2 : 0),
    barRadius: Math.max(2, slotRadius * 0.65),
  };
}

function drawGates(
  ctx: CanvasRenderingContext2D,
  level: Level,
  vp: Viewport,
  options: RenderOptions,
): void {
  const { wall } = vp;
  const theme = options.theme;

  for (const gate of level.gates) {
    const colour = blockColour(gateColour(gate));
    const { horizontal, sx, sy, sw, sh, slotRadius } = gateGeometry(level, vp, gate);
    const slot = (): void =>
      roundRectPath(ctx, sx, sy, sw, sh, {
        tl: slotRadius,
        tr: slotRadius,
        br: slotRadius,
        bl: slotRadius,
      });

    // An open cutout through the frame: dark inside, with the wall's own
    // shadow falling into it.
    ctx.fillStyle = theme.channel;
    ctx.beginPath();
    slot();
    ctx.fill();
    innerShadow(ctx, slot, wall * 0.45, wall * 0.12, 'rgba(0,0,0,0.7)');

    // The painted lip of the slot, seated below the frame's top face.
    const geo = gateGeometry(level, vp, gate);
    let { bx, by, bw, bh } = geo;
    const { barRadius } = geo;

    if (gate.alt !== undefined) {
      // A shared gate: a tab of the colour it swaps to next sits at the far
      // end of the lip, cut off from it by a groove.
      const next = blockColour(gate.flipped ? gate.color : gate.alt);
      const tab = Math.max(bw, bh) * 0.26;
      const groove = Math.max(1.5, wall * 0.12);
      const tx = horizontal ? bx + bw - tab : bx;
      const ty = horizontal ? by : by + bh - tab;
      const tw = horizontal ? tab : bw;
      const th = horizontal ? bh : tab;
      ctx.fillStyle = shade(next, 0.3);
      box(ctx, tx, ty, tw, th, barRadius);
      ctx.fill();
      ctx.fillStyle = next;
      box(ctx, tx, ty, tw - (horizontal ? 0 : 1.5), th - (horizontal ? 1.5 : 0), barRadius);
      ctx.fill();
      if (horizontal) bw -= tab + groove;
      else bh -= tab + groove;
    }

    ctx.fillStyle = shade(colour, 0.3);
    box(ctx, bx, by, bw, bh, barRadius);
    ctx.fill();
    ctx.fillStyle = colour;
    box(ctx, bx, by, bw - (horizontal ? 0 : 1.5), bh - (horizontal ? 1.5 : 0), barRadius);
    ctx.fill();

    // A moulded arrow set into the lip, pointing out of the tray. With
    // shapes on, the arrow moves along the lip to make room for the gate's
    // shape beside it, the same shape its blocks carry.
    const thickness = Math.min(bw, bh);
    const length = Math.max(bw, bh);
    const spread = options.glyphs ? Math.min(length * 0.2, thickness * 0.95) : 0;
    const ax = bx + bw / 2 - (horizontal ? spread : 0);
    const ay = by + bh / 2 - (horizontal ? 0 : spread);
    mouldedArrow(
      ctx,
      ax,
      ay,
      thickness * 0.8,
      gate.side,
      shade(colour, 0.42),
      tint(colour, 0.5),
      shade(colour, 0.6),
    );

    if (options.glyphs) {
      const gx = bx + bw / 2 + (horizontal ? spread : 0);
      const gy = by + bh / 2 + (horizontal ? 0 : spread);
      drawGlyph(ctx, blockGlyph(gateColour(gate)), gx, gy, thickness * 0.72, shade(colour, 0.6));
    }
  }
}

/* ------------------------------------------------------------------ tiles */

/**
 * Traces a whole block as one silhouette. Each cell contributes a rectangle
 * whose corners are rounded only where no neighbour adjoins, so a 2x2 reads
 * as a single moulded slab rather than four loose tiles.
 */
function blockPath(
  ctx: CanvasRenderingContext2D,
  block: Block,
  vp: Viewport,
  dx: number,
  dy: number,
  inset: number,
): void {
  const { cell, originX, originY } = vp;
  const cells = blockCells(block);
  const has = (x: number, y: number): boolean => cells.some((c) => c.x === x && c.y === y);
  const radius = cell * 0.2;

  ctx.beginPath();
  for (const c of cells) {
    const left = has(c.x - 1, c.y);
    const right = has(c.x + 1, c.y);
    const up = has(c.x, c.y - 1);
    const down = has(c.x, c.y + 1);

    const x = originX + c.x * cell + (left ? -1 : inset) + dx;
    const y = originY + c.y * cell + (up ? -1 : inset) + dy;
    const w = cell - (left ? -1 : inset) - (right ? -1 : inset);
    const h = cell - (up ? -1 : inset) - (down ? -1 : inset);

    roundRectPath(ctx, x, y, w, h, {
      tl: !left && !up ? radius : 0,
      tr: !right && !up ? radius : 0,
      br: !right && !down ? radius : 0,
      bl: !left && !down ? radius : 0,
    });
  }
}

function blockBounds(block: Block, vp: Viewport, dx: number, dy: number) {
  const cells = blockCells(block);
  const minX = Math.min(...cells.map((c) => c.x));
  const minY = Math.min(...cells.map((c) => c.y));
  const maxX = Math.max(...cells.map((c) => c.x));
  const maxY = Math.max(...cells.map((c) => c.y));
  return {
    x: vp.originX + minX * vp.cell + dx,
    y: vp.originY + minY * vp.cell + dy,
    w: (maxX - minX + 1) * vp.cell,
    h: (maxY - minY + 1) * vp.cell,
    cx: vp.originX + ((minX + maxX) / 2 + 0.5) * vp.cell + dx,
    cy: vp.originY + ((minY + maxY) / 2 + 0.5) * vp.cell + dy,
  };
}

/* ----------------------------------------------------------- glaze finishes */

type Bounds = ReturnType<typeof blockBounds>;

/** mulberry32: a tiny seeded generator, so patterns never use Math.random. */
function seededRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface Fleck {
  x: number;
  y: number;
  r: number;
  light: boolean;
}

const FLECKS_PER_CELL = 15;
const speckleCache = new Map<string, Fleck[]>();

/** Fleck positions in unit coordinates, per block id and cell count. Built once. */
function flecksFor(block: Block, cellCount: number): Fleck[] {
  const key = block.id + ':' + cellCount;
  let list = speckleCache.get(key);
  if (!list) {
    const r = seededRng(block.id * 7919 + 13);
    list = [];
    for (let c = 0; c < cellCount; c++) {
      for (let i = 0; i < FLECKS_PER_CELL; i++) {
        list.push({ x: 0.15 + r() * 0.7, y: 0.17 + r() * 0.66, r: 0.016 + r() * 0.02, light: i >= 10 });
      }
    }
    speckleCache.set(key, list);
  }
  return list;
}

/** One fixed crack template in unit coordinates; blocks pick a variant of it. */
const CRACKLE: number[][][] = [
  [[0.06, 0.34], [0.3, 0.42], [0.46, 0.3], [0.72, 0.38], [0.94, 0.27]],
  [[0.46, 0.3], [0.53, 0.08]],
  [[0.3, 0.42], [0.26, 0.7], [0.52, 0.78], [0.62, 0.96]],
  [[0.72, 0.38], [0.66, 0.62], [0.9, 0.76]],
  [[0.26, 0.7], [0.06, 0.82]],
  [[0.52, 0.78], [0.78, 0.88]],
];

/** The eight variants (4 rotations, optional mirror) as ready-made point lists. */
const CRACKLE_VARIANTS: number[][][][] = [];
for (let v = 0; v < 8; v++) {
  CRACKLE_VARIANTS.push(
    CRACKLE.map((line) =>
      line.map(([px, py]) => {
        let x = px;
        let y = py;
        if (v >> 2) x = 1 - x;
        for (let i = 0; i < (v & 3); i++) {
          const t = x;
          x = 1 - y;
          y = t;
        }
        return [x, y];
      }),
    ),
  );
}

function fillPill(
  ctx: CanvasRenderingContext2D,
  b: Bounds,
  fx: number,
  fy: number,
  fw: number,
  fh: number,
  fill: string,
): void {
  const w = fw * b.w;
  const h = fh * b.h;
  ctx.fillStyle = fill;
  roundRectPath(ctx, b.x + fx * b.w, b.y + fy * b.h, w, h, { tl: h / 2, tr: h / 2, br: h / 2, bl: h / 2 });
  ctx.fill();
}

/**
 * Draws one non-gloss finish over the flat base colour, clipped to the face.
 * Everything is a flat fill or hairline stroke in a fixed tint or shade of
 * the tile's own colour, so the colour (and the glyph drawn after) is never
 * disturbed. Patterns are seeded from the block id, so they hold still.
 */
function drawGlazeLayer(
  ctx: CanvasRenderingContext2D,
  glaze: GlazeId,
  block: Block,
  vp: Viewport,
  b: Bounds,
  base: string,
  dx: number,
  dy: number,
  face: () => void,
  inset: number,
): void {
  const { cell } = vp;
  const cells = blockCells(block);
  ctx.save();
  face();
  ctx.clip();

  if (glaze === 'speckled') {
    fillPill(ctx, b, 0.13, 0.11, 0.3, 0.1, 'rgba(255,255,255,0.32)');
    const flecks = flecksFor(block, cells.length);
    for (const light of [false, true]) {
      ctx.fillStyle = light ? withAlpha(tint(base, 0.55), 0.75) : withAlpha(shade(base, 0.32), 0.6);
      ctx.beginPath();
      for (let ci = 0; ci < cells.length; ci++) {
        const cx = vp.originX + cells[ci].x * cell + dx;
        const cy = vp.originY + cells[ci].y * cell + dy;
        for (let i = 0; i < FLECKS_PER_CELL; i++) {
          const f = flecks[ci * FLECKS_PER_CELL + i];
          if (f.light !== light) continue;
          const px = cx + f.x * cell;
          const py = cy + f.y * cell;
          const rr = Math.max(0.9, f.r * cell);
          ctx.moveTo(px + rr, py);
          ctx.arc(px, py, rr, 0, Math.PI * 2);
        }
      }
      ctx.fill();
    }
  } else if (glaze === 'crackle') {
    fillPill(ctx, b, 0.13, 0.11, 0.34, 0.11, 'rgba(255,255,255,0.4)');
    const lines = CRACKLE_VARIANTS[block.id % 8];
    ctx.strokeStyle = withAlpha(shade(base, 0.38), 0.55);
    ctx.lineWidth = Math.max(0.8, cell * 0.016);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    for (const c of cells) {
      const cx = vp.originX + c.x * cell + dx;
      const cy = vp.originY + c.y * cell + dy;
      for (const line of lines) {
        for (let i = 0; i < line.length; i++) {
          const px = cx + line[i][0] * cell;
          const py = cy + line[i][1] * cell;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
      }
    }
    ctx.stroke();
  } else if (glaze === 'frosted') {
    // A soft satin face, then a band of frost along every top edge, in a pale
    // tint of the tile's own colour, with a few rounded drips hanging off it.
    fillPill(ctx, b, 0.13, 0.3, 0.26, 0.09, 'rgba(255,255,255,0.22)');
    const frost = tint(base, 0.78);
    const edge = withAlpha(shade(base, 0.2), 0.35);
    const band = inset + cell * 0.17;
    const drip = cell * 0.075;
    for (const c of cells) {
      if (cells.some((o) => o.x === c.x && o.y === c.y - 1)) continue;
      const x0 = vp.originX + c.x * cell + dx;
      const y0 = vp.originY + c.y * cell + dy;
      // Drip positions are fixed per cell, so the frost holds still.
      const offsets = (c.x + c.y + block.id) % 2 === 0 ? [0.3, 0.68] : [0.42];
      for (const pass of [edge, frost]) {
        const lift = pass === edge ? cell * 0.018 : 0;
        ctx.fillStyle = pass;
        ctx.beginPath();
        ctx.rect(x0, y0, cell, band + lift);
        for (const f of offsets) {
          const px = x0 + f * cell;
          ctx.moveTo(px + drip, y0 + band + lift);
          ctx.arc(px, y0 + band + lift, drip, 0, Math.PI * 2);
        }
        ctx.fill();
      }
    }
  } else if (glaze === 'matte') {
    // No shine: a pressed-in inset, dark on the top-left, light on the bottom-right.
    const sh = Math.max(1.4, cell * 0.04);
    ctx.lineWidth = sh * 2;
    ctx.strokeStyle = withAlpha(shade(base, 0.3), 0.38);
    blockPath(ctx, block, vp, dx + sh, dy + sh, inset);
    ctx.stroke();
    ctx.strokeStyle = withAlpha(tint(base, 0.35), 0.3);
    blockPath(ctx, block, vp, dx - sh, dy - sh, inset);
    ctx.stroke();
  }
  ctx.restore();
}

function drawBlock(
  ctx: CanvasRenderingContext2D,
  block: Block,
  vp: Viewport,
  options: RenderOptions,
  dx: number,
  dy: number,
  glow = 0,
): void {
  const { cell } = vp;
  if (block.kind === 'crate') {
    drawPots(ctx, block, vp, dx, dy);
    return;
  }
  const raw = block.raw === true;
  const tileColour = blockColour(block.color);
  // Raw clay is dull and unglazed; only a band at its edge carries the colour.
  const base = raw ? RAW_CLAY : tileColour;
  const inset = Math.max(2, Math.round(cell * 0.06));
  const depth = Math.max(3, Math.round(cell * DEPTH_RATIO));
  const bounds = blockBounds(block, vp, dx, dy);
  const highlighted = options.highlight?.includes(block.id) ?? false;
  const face = (): void => blockPath(ctx, block, vp, dx, dy, inset);

  // Contact shadow in the groove beneath the tile.
  ctx.save();
  ctx.globalAlpha = 0.34;
  ctx.fillStyle = '#000000';
  blockPath(ctx, block, vp, dx + depth * 0.3, dy + depth * 1.25, inset);
  ctx.fill();
  ctx.restore();

  // The moulded side wall: a solid darker slab, giving the tile thickness.
  ctx.fillStyle = shade(base, 0.44);
  blockPath(ctx, block, vp, dx, dy + depth, inset);
  ctx.fill();

  // Top face: one solid, smooth colour.
  ctx.fillStyle = base;
  face();
  ctx.fill();

  // The finish layer. Crates and the default gloss keep the original satin
  // sheen; the other glazes draw flat shapes only (no gradients).
  const glaze: GlazeId = raw ? 'matte' : (options.glaze ?? 'gloss');
  if (glaze === 'gloss') {
    ctx.save();
    face();
    ctx.clip();
    const sheen = ctx.createLinearGradient(bounds.x, bounds.y, bounds.x, bounds.y + bounds.h * 0.62);
    sheen.addColorStop(0, 'rgba(255,255,255,0.24)');
    sheen.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = sheen;
    ctx.fillRect(bounds.x, bounds.y, bounds.w, bounds.h * 0.62);
    ctx.restore();
  } else {
    drawGlazeLayer(ctx, glaze, block, vp, bounds, base, dx, dy, face, inset);
  }

  // Raw clay: a band of the real tile colour round the edge says which gate
  // the piece belongs to, while the face stays unglazed.
  if (raw) {
    const band = Math.max(3, cell * 0.075);
    ctx.save();
    face();
    ctx.clip();
    ctx.strokeStyle = tileColour;
    ctx.lineWidth = band * 2;
    face();
    ctx.stroke();
    ctx.strokeStyle = withAlpha(shade(tileColour, 0.5), 0.8);
    ctx.lineWidth = 1.2;
    blockPath(ctx, block, vp, dx + band, dy + band, inset + band);
    ctx.stroke();
    ctx.restore();
  }

  // Seams between the cells of one piece: still one object, but you can read
  // how many squares it covers.
  const cells = blockCells(block);
  ctx.save();
  face();
  ctx.clip();
  ctx.strokeStyle = withAlpha(shade(base, 0.32), 0.5);
  ctx.lineWidth = Math.max(1, cell * 0.02);
  ctx.beginPath();
  for (const c of cells) {
    if (cells.some((o) => o.x === c.x + 1 && o.y === c.y)) {
      const sx = vp.originX + (c.x + 1) * cell + dx;
      ctx.moveTo(sx, vp.originY + c.y * cell + dy + inset);
      ctx.lineTo(sx, vp.originY + (c.y + 1) * cell + dy - inset);
    }
    if (cells.some((o) => o.x === c.x && o.y === c.y + 1)) {
      const sy = vp.originY + (c.y + 1) * cell + dy;
      ctx.moveTo(vp.originX + c.x * cell + dx + inset, sy);
      ctx.lineTo(vp.originX + (c.x + 1) * cell + dx - inset, sy);
    }
  }
  ctx.stroke();
  ctx.restore();

  // The crisp inset line just inside the edge - the moulded tile's own rim.
  // Matte skips it: it has its own pressed-in inset instead.
  if (glaze !== 'matte') {
    ctx.save();
    face();
    ctx.clip();
    ctx.strokeStyle = withAlpha(tint(base, 0.5), 0.85);
    ctx.lineWidth = 1;
    blockPath(ctx, block, vp, dx + 1.5, dy + 1.5, inset + 1.5);
    ctx.stroke();
    ctx.restore();
  }

  // Hard outline, so every tile stays legible against its neighbours.
  face();
  ctx.strokeStyle = withAlpha(shade(base, 0.58), 0.9);
  ctx.lineWidth = Math.max(1.2, cell * 0.025);
  ctx.stroke();

  if (block.heavy) drawHeavyStraps(ctx, block, vp, dx, dy, base, face);
  if (block.inner !== undefined) drawInnerPot(ctx, block, vp, dx, dy, base, options.glyphs);
  if (block.pair !== undefined) drawPairLink(ctx, block, vp, dx, dy, base, pairMarks.get(block.id) ?? 1);

  if (highlighted) {
    const pulse = options.reduceMotion ? 1 : 0.55 + Math.sin(options.time * 5.5) * 0.45;
    face();
    ctx.strokeStyle = `rgba(255,255,255,${0.45 + pulse * 0.5})`;
    ctx.lineWidth = Math.max(2.5, cell * 0.07);
    ctx.stroke();
  }

  if (glow > 0) {
    // Fresh from the kiln: a warm wash that fades into the glazed look.
    ctx.save();
    face();
    ctx.clip();
    ctx.fillStyle = `rgba(255,170,70,${0.55 * glow})`;
    ctx.fillRect(bounds.x - 2, bounds.y - 2, bounds.w + 4, bounds.h + 4);
    ctx.restore();
    ctx.save();
    blockPath(ctx, block, vp, dx, dy, inset - cell * 0.03);
    ctx.strokeStyle = `rgba(255,140,40,${0.6 * glow})`;
    ctx.lineWidth = Math.max(3, cell * 0.12 * (2 - glow));
    ctx.stroke();
    ctx.restore();
  }

  if (options.glyphs) {
    // On a nested pot the small pot sits on the first cell, so the big
    // pot's own shape moves to its last cell.
    const at = block.inner !== undefined ? cellCentre(block, block.shape.length - 1, vp, dx, dy) : { x: bounds.cx, y: bounds.cy };
    if (raw) {
      drawGlyph(ctx, blockGlyph(block.color), at.x, at.y, cell * 0.34, shade(RAW_CLAY, 0.45), tileColour);
    } else {
      drawGlyph(ctx, blockGlyph(block.color), at.x, at.y, cell * 0.34, withAlpha(shade(base, 0.5), 0.75));
    }
  }
}

/* -------------------------------------------------------------- obstacles */

/** Unglazed, unfired clay: dull and grey-brown, nothing like a tile colour. */
const RAW_CLAY = '#8b7a69';
/** Biscuit-fired pots: pale, matte and warm. */
const POT_CLAY = '#d9c4a0';
const BRICK = '#7b4a3c';

/** One pot: a flared body, a lit rim ring and a dark mouth, drawn from solid shapes. */
function drawPot(
  ctx: CanvasRenderingContext2D,
  cx: number,
  baseY: number,
  w: number,
  h: number,
  cell: number,
): void {
  const rimH = h * 0.2;
  const topW = w;
  const botW = w * 0.68;
  const bodyTop = baseY - h + rimH * 0.5;
  const ink = withAlpha(shade(POT_CLAY, 0.6), 0.95);

  // Flared body.
  ctx.beginPath();
  ctx.moveTo(cx - topW * 0.46, bodyTop);
  ctx.lineTo(cx + topW * 0.46, bodyTop);
  ctx.lineTo(cx + botW / 2, baseY - h * 0.08);
  ctx.quadraticCurveTo(cx + botW / 2, baseY, cx + botW * 0.36, baseY);
  ctx.lineTo(cx - botW * 0.36, baseY);
  ctx.quadraticCurveTo(cx - botW / 2, baseY, cx - botW / 2, baseY - h * 0.08);
  ctx.closePath();
  ctx.fillStyle = POT_CLAY;
  ctx.fill();

  // The shaded side: a flat facet down the right, not a gradient.
  ctx.save();
  ctx.clip();
  ctx.fillStyle = shade(POT_CLAY, 0.22);
  ctx.fillRect(cx + topW * 0.16, bodyTop, topW, h);
  ctx.restore();
  ctx.strokeStyle = ink;
  ctx.lineWidth = Math.max(1.1, cell * 0.022);
  ctx.stroke();

  // Rim ring and the dark mouth inside it.
  ctx.beginPath();
  ctx.ellipse(cx, bodyTop, topW * 0.5, rimH * 0.8, 0, 0, Math.PI * 2);
  ctx.fillStyle = tint(POT_CLAY, 0.28);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(cx, bodyTop + rimH * 0.1, topW * 0.36, rimH * 0.5, 0, 0, Math.PI * 2);
  ctx.fillStyle = shade(POT_CLAY, 0.62);
  ctx.fill();
}

/**
 * Crates are stacks of unfired pots: one cell, never moves. Two or three pots
 * per cell, varied by block id so a pair of crates is not a stamp.
 */
function drawPots(ctx: CanvasRenderingContext2D, block: Block, vp: Viewport, dx: number, dy: number): void {
  const { cell, originX, originY } = vp;
  const cells = blockCells(block);
  for (let i = 0; i < cells.length; i++) {
    const x0 = originX + cells[i].x * cell + dx;
    const y0 = originY + cells[i].y * cell + dy;
    const three = (block.id + i) % 2 === 1;
    const cx = x0 + cell / 2;
    const floor = y0 + cell * 0.9;

    // Contact shadow on the tray floor.
    ctx.save();
    ctx.globalAlpha = 0.34;
    ctx.fillStyle = '#000000';
    box(ctx, x0 + cell * 0.14, floor - cell * 0.07, cell * 0.74, cell * 0.14, cell * 0.07);
    ctx.fill();
    ctx.restore();

    if (three) {
      drawPot(ctx, cx - cell * 0.2, floor, cell * 0.44, cell * 0.4, cell);
      drawPot(ctx, cx + cell * 0.2, floor, cell * 0.44, cell * 0.4, cell);
      drawPot(ctx, cx, floor - cell * 0.27, cell * 0.4, cell * 0.38, cell);
    } else {
      drawPot(ctx, cx, floor, cell * 0.62, cell * 0.48, cell);
      drawPot(ctx, cx, floor - cell * 0.3, cell * 0.44, cell * 0.36, cell);
    }
  }
}

/** A kiln tile: a firebox set into the tray floor with a bed of coals. */
function drawKilnCell(ctx: CanvasRenderingContext2D, x0: number, y0: number, cell: number): void {
  const m = cell * 0.09;
  const x = x0 + m;
  const y = y0 + m;
  const w = cell - m * 2;
  const lip = Math.max(3, cell * 0.09);
  const r = cell * 0.12;

  // Heat spilling onto the floor round the lip.
  ctx.save();
  ctx.shadowColor = 'rgba(255,110,30,0.55)';
  ctx.shadowBlur = cell * 0.22;
  ctx.fillStyle = BRICK;
  box(ctx, x, y, w, w, r);
  ctx.fill();
  ctx.restore();

  // Brick lip, lit along its top edge, with mortar ticks.
  ctx.fillStyle = shade(BRICK, 0.35);
  box(ctx, x, y + 1.5, w, w, r);
  ctx.fill();
  ctx.fillStyle = BRICK;
  box(ctx, x, y, w, w, r);
  ctx.fill();
  ctx.fillStyle = withAlpha(tint(BRICK, 0.4), 0.7);
  box(ctx, x + r * 0.5, y + 1, w - r, Math.max(1.2, cell * 0.02), 0.6);
  ctx.fill();
  ctx.strokeStyle = withAlpha(shade(BRICK, 0.5), 0.8);
  ctx.lineWidth = Math.max(1, cell * 0.016);
  ctx.beginPath();
  const t = lip * 0.5;
  for (let i = 1; i < 4; i++) {
    const f = i / 4;
    ctx.moveTo(x + w * f, y + 1);
    ctx.lineTo(x + w * f, y + t);
    ctx.moveTo(x + w * f, y + w - t);
    ctx.lineTo(x + w * f, y + w - 1);
    ctx.moveTo(x + 1, y + w * f);
    ctx.lineTo(x + t, y + w * f);
    ctx.moveTo(x + w - t, y + w * f);
    ctx.lineTo(x + w - 1, y + w * f);
  }
  ctx.stroke();

  // The recess: dark, with the lip casting down into it.
  const ix = x + lip;
  const iy = y + lip;
  const iw = w - lip * 2;
  const ir = r * 0.6;
  ctx.fillStyle = '#1b0f0b';
  box(ctx, ix, iy, iw, iw, ir);
  ctx.fill();

  // Ember bed: deep red base, orange coals, a few hot centres.
  ctx.save();
  box(ctx, ix, iy, iw, iw, ir);
  ctx.clip();
  ctx.fillStyle = '#8a1c10';
  box(ctx, ix + 1, iy + 1, iw - 2, iw - 2, ir);
  ctx.fill();
  const coals: Array<[number, number, number, string]> = [
    [0.28, 0.3, 0.2, '#d4481a'],
    [0.7, 0.26, 0.17, '#e0601c'],
    [0.5, 0.52, 0.22, '#e8751f'],
    [0.24, 0.72, 0.17, '#d9531a'],
    [0.74, 0.7, 0.2, '#e56a1d'],
    [0.5, 0.52, 0.11, '#ffa835'],
    [0.28, 0.3, 0.07, '#f59a2c'],
    [0.74, 0.7, 0.08, '#ffb040'],
  ];
  for (const [fx, fy, fr, colour] of coals) {
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.arc(ix + fx * iw, iy + fy * iw, fr * iw, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  innerShadow(
    ctx,
    () => roundRectPath(ctx, ix, iy, iw, iw, { tl: ir, tr: ir, br: ir, bl: ir }),
    lip * 0.9,
    lip * 0.35,
    'rgba(0,0,0,0.75)',
  );
}

/**
 * A rail track cell: wooden sleepers set into the floor across the track and
 * two steel rails along it, running on into the next track cell.
 */
function drawTrackCell(ctx: CanvasRenderingContext2D, level: Level, t: Track, x0: number, y0: number, cell: number): void {
  const h = t.axis === 'h';
  const linked = (dx: number, dy: number): boolean =>
    (level.tracks ?? []).some((o) => o.axis === t.axis && o.x === t.x + dx && o.y === t.y + dy);
  const before = h ? linked(-1, 0) : linked(0, -1);
  const after = h ? linked(1, 0) : linked(0, 1);
  const end = cell * 0.12;
  // Along-track coordinate a, across-track b, both 0..1 of the cell.
  const pt = (a: number, b: number): [number, number] => (h ? [x0 + a * cell, y0 + b * cell] : [x0 + b * cell, y0 + a * cell]);
  const rect = (a: number, b: number, la: number, lb: number): void => {
    const [x, y] = pt(a, b);
    box(ctx, x, y, h ? la * cell : lb * cell, h ? lb * cell : la * cell, cell * 0.03);
  };
  // Sleepers: sunk into the floor, a dark gap then the wood.
  for (const a of [0.2, 0.62]) {
    ctx.fillStyle = 'rgba(0,0,0,0.32)';
    rect(a, 0.14, 0.18, 0.74);
    ctx.fill();
    ctx.fillStyle = '#7a5a3e';
    rect(a + 0.015, 0.16, 0.15, 0.68);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,235,200,0.22)';
    rect(a + 0.015, 0.16, 0.15, 0.06);
    ctx.fill();
  }
  // Rails: a shadow line, the steel, then a bright top edge.
  const from = before ? 0 : end / cell;
  const to = after ? 1 : 1 - end / cell;
  for (const b of [0.3, 0.7]) {
    for (const [colour, width, shift] of [
      ['rgba(0,0,0,0.45)', 0.075, 0.03],
      ['#9aa3ad', 0.06, 0],
      ['rgba(255,255,255,0.65)', 0.022, -0.015],
    ] as const) {
      ctx.strokeStyle = colour;
      ctx.lineWidth = Math.max(1, cell * width);
      ctx.lineCap = 'round';
      ctx.beginPath();
      const [ax, ay] = pt(from, b + shift);
      const [bx, by] = pt(to, b + shift);
      ctx.moveTo(ax, ay);
      ctx.lineTo(bx, by);
      ctx.stroke();
    }
  }
}

/**
 * A one-way chute: a sunken floor panel with two chevrons cut into it,
 * pointing the only way a block may slide onto it.
 */
function drawChuteCell(ctx: CanvasRenderingContext2D, x0: number, y0: number, cell: number, dir: Chute['dir']): void {
  const m = cell * 0.1;
  const w = cell - m * 2;
  const r = cell * 0.12;
  const lip = Math.max(1.5, cell * 0.035);
  // The recess: a dark rim on the top edge (in shadow) and a lit bottom lip.
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  box(ctx, x0 + m, y0 + m + lip, w, w, r);
  ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.30)';
  box(ctx, x0 + m, y0 + m, w, w, r);
  ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.12)';
  box(ctx, x0 + m, y0 + m + lip, w, w - lip, r);
  ctx.fill();

  // Chevrons, drawn pointing right and turned to the chute's direction.
  const angle = { right: 0, down: Math.PI / 2, left: Math.PI, up: -Math.PI / 2 }[dir];
  ctx.save();
  ctx.translate(x0 + cell / 2, y0 + cell / 2);
  ctx.rotate(angle);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const arm = cell * 0.15;
  for (const pass of [0, 1]) {
    ctx.strokeStyle = pass === 0 ? 'rgba(255,255,255,0.22)' : 'rgba(0,0,0,0.42)';
    ctx.lineWidth = Math.max(2, cell * 0.075);
    ctx.save();
    // The lit edge sits just below the cut, in screen space.
    if (pass === 0) {
      ctx.rotate(-angle);
      ctx.translate(0, lip);
      ctx.rotate(angle);
    }
    ctx.beginPath();
    for (const cx of [-cell * 0.1, cell * 0.12]) {
      ctx.moveTo(cx - arm * 0.7, -arm);
      ctx.lineTo(cx + arm * 0.3, 0);
      ctx.lineTo(cx - arm * 0.7, arm);
    }
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

/**
 * A cracked tile: a raised floor slab with cut fracture lines. Once it caves
 * in it becomes a pit, with its far walls lit and its floor in shadow.
 */
function drawCrackCell(ctx: CanvasRenderingContext2D, c: Crack, x0: number, y0: number, cell: number): void {
  const m = cell * 0.08;
  const w = cell - m * 2;
  const r = cell * 0.1;
  if (c.broken) {
    // The pit: dark floor, a lit lower wall (facing the light) and a lip.
    ctx.fillStyle = 'rgba(0,0,0,0.62)';
    box(ctx, x0 + m, y0 + m, w, w, r);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.10)';
    box(ctx, x0 + m, y0 + m + w * 0.62, w, w * 0.38, r);
    ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    box(ctx, x0 + m, y0 + m, w, w * 0.22, r);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.18)';
    ctx.lineWidth = Math.max(1, cell * 0.025);
    box(ctx, x0 + m, y0 + m, w, w, r);
    ctx.stroke();
    return;
  }
  // The slab, sitting slightly proud of the floor.
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  box(ctx, x0 + m, y0 + m + 2, w, w, r);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.10)';
  box(ctx, x0 + m, y0 + m, w, w, r);
  ctx.fill();
  // Fracture lines: a dark cut with a lit edge just below it.
  const px = (f: number): number => x0 + f * cell;
  const py = (f: number): number => y0 + f * cell;
  const lines: Array<Array<[number, number]>> = [
    [[0.18, 0.3], [0.38, 0.42], [0.47, 0.33], [0.62, 0.5], [0.82, 0.46]],
    [[0.47, 0.33], [0.5, 0.14]],
    [[0.62, 0.5], [0.55, 0.7], [0.66, 0.86]],
  ];
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const [colour, shift, width] of [
    ['rgba(255,255,255,0.22)', Math.max(1, cell * 0.022), 0.03],
    ['rgba(0,0,0,0.55)', 0, 0.035],
  ] as const) {
    ctx.strokeStyle = colour;
    ctx.lineWidth = Math.max(1.2, cell * width);
    ctx.beginPath();
    for (const line of lines) {
      line.forEach(([fx, fy], i) => (i === 0 ? ctx.moveTo(px(fx), py(fy) + shift) : ctx.lineTo(px(fx), py(fy) + shift)));
    }
    ctx.stroke();
  }
}

/**
 * Heavy stone: two iron straps across the tile, riveted at each end. The
 * face keeps its colour, which carries the rules.
 */
function drawHeavyStraps(
  ctx: CanvasRenderingContext2D,
  block: Block,
  vp: Viewport,
  dx: number,
  dy: number,
  base: string,
  face: () => void,
): void {
  const { cell } = vp;
  const bounds = blockBounds(block, vp, dx, dy);
  const horizontal = bounds.w >= bounds.h;
  const strap = Math.max(3, cell * 0.11);
  ctx.save();
  face();
  ctx.clip();
  for (const f of [0.28, 0.72]) {
    const along = horizontal ? bounds.x + bounds.w * f - strap / 2 : bounds.y + bounds.h * f - strap / 2;
    const rect = (shift: number, colour: string, grow = 0): void => {
      ctx.fillStyle = colour;
      if (horizontal) ctx.fillRect(along - grow, bounds.y + shift, strap + grow * 2, bounds.h);
      else ctx.fillRect(bounds.x + shift, along - grow, bounds.w, strap + grow * 2);
    };
    rect(2, withAlpha(shade(base, 0.6), 0.6), 0.5);
    rect(0, '#5d646d');
    // Lit top edge of the strap.
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    if (horizontal) ctx.fillRect(along, bounds.y, strap * 0.3, bounds.h);
    else ctx.fillRect(bounds.x, along, bounds.w, strap * 0.3);
    // Rivets near each end.
    for (const e of [0.18, 0.82]) {
      const rx = horizontal ? along + strap / 2 : bounds.x + bounds.w * e;
      const ry = horizontal ? bounds.y + bounds.h * e : along + strap / 2;
      ctx.fillStyle = '#3c424a';
      ctx.beginPath();
      ctx.arc(rx, ry + 0.8, strap * 0.26, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#aab2bb';
      ctx.beginPath();
      ctx.arc(rx, ry, strap * 0.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function cellCentre(block: Block, i: number, vp: Viewport, dx: number, dy: number): { x: number; y: number } {
  const c = block.shape[i];
  return {
    x: vp.originX + (block.pos.x + c.x + 0.5) * vp.cell + dx,
    y: vp.originY + (block.pos.y + c.y + 0.5) * vp.cell + dy,
  };
}

/**
 * A nested pot: a well cut into the top face of its first cell, holding a
 * small tile in the inner colour. Depth comes from the cut: a shadowed upper
 * wall and a lit lower lip, not a gradient.
 */
function drawInnerPot(
  ctx: CanvasRenderingContext2D,
  block: Block,
  vp: Viewport,
  dx: number,
  dy: number,
  base: string,
  glyphs: boolean,
): void {
  const { cell } = vp;
  const { x, y } = cellCentre(block, 0, vp, dx, dy);
  const well = cell * 0.56;
  const r = cell * 0.12;
  // The cut: a dark recess, its upper wall in shadow, a lit lower lip.
  ctx.fillStyle = withAlpha(shade(base, 0.42), 0.95);
  box(ctx, x - well / 2, y - well / 2, well, well, r);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.28)';
  box(ctx, x - well / 2, y + well / 2 - cell * 0.05, well, cell * 0.05, r * 0.5);
  ctx.fill();
  // The small pot: its own extruded side, then its face.
  const pot = well * 0.74;
  const colour = blockColour(block.inner!);
  const lift = Math.max(1.5, cell * 0.045);
  ctx.fillStyle = shade(colour, 0.32);
  box(ctx, x - pot / 2, y - pot / 2 + lift, pot, pot, r * 0.8);
  ctx.fill();
  ctx.fillStyle = colour;
  box(ctx, x - pot / 2, y - pot / 2, pot, pot, r * 0.8);
  ctx.fill();
  ctx.strokeStyle = withAlpha(shade(colour, 0.55), 0.9);
  ctx.lineWidth = Math.max(1, cell * 0.02);
  ctx.stroke();
  // A lit rim along its top edge.
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  box(ctx, x - pot / 2 + pot * 0.14, y - pot / 2 + pot * 0.1, pot * 0.72, Math.max(1.2, pot * 0.1), pot * 0.05);
  ctx.fill();
  if (glyphs) drawGlyph(ctx, blockGlyph(block.inner!), x, y, pot * 0.5, withAlpha(shade(colour, 0.5), 0.8));
}

/**
 * A glaze pool: a round basin set into the tray floor and filled with glaze
 * of one tile colour. Depth comes from a raised stone lip and a dark basin
 * wall showing above the glaze, with one sheen line on the surface.
 */
function drawPoolCell(ctx: CanvasRenderingContext2D, p: Pool, x0: number, y0: number, cell: number, glyphs: boolean): void {
  // Round, so it never reads as a tile: tiles are all square-cornered slabs.
  const cx = x0 + cell / 2;
  const cy = y0 + cell / 2;
  const colour = blockColour(p.color);
  const ring = (r: number, dy: number, fill: string): void => {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.arc(cx, cy + dy, r, 0, Math.PI * 2);
    ctx.fill();
  };
  // A raised stone lip, its shadow on the floor, then the dark basin wall.
  ring(cell * 0.43, cell * 0.03, 'rgba(0,0,0,0.3)');
  ring(cell * 0.43, 0, 'rgba(255,255,255,0.16)');
  ring(cell * 0.36, 0, 'rgba(0,0,0,0.55)');
  // The glaze sits below the lip, so the upper wall shows as a dark crescent.
  ring(cell * 0.32, cell * 0.035, shade(colour, 0.1));
  // One curved sheen across the glaze surface.
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = Math.max(1.5, cell * 0.045);
  ctx.beginPath();
  ctx.arc(cx, cy + cell * 0.035, cell * 0.22, Math.PI * 1.1, Math.PI * 1.45);
  ctx.stroke();
  if (glyphs) drawGlyph(ctx, blockGlyph(p.color), cx, cy + cell * 0.05, cell * 0.26, withAlpha(shade(colour, 0.5), 0.8));
}

/** Which pair each paired block belongs to on the board being drawn: 1 or 2. */
let pairMarks = new Map<number, number>();

function markPairs(level: Level): void {
  const marks = new Map<number, number>();
  let next = 1;
  for (const b of level.blocks) {
    if (b.pair === undefined || marks.has(b.id)) continue;
    marks.set(b.id, next);
    marks.set(b.pair, next);
    next++;
  }
  pairMarks = marks;
}

/**
 * A paired block: two interlocked rings pressed into the top-left corner of
 * its first cell, a carved groove with a lit lower edge. The second pair on
 * a board carries a small stud beside its rings, so pairs never get mixed up.
 */
function drawPairLink(
  ctx: CanvasRenderingContext2D,
  block: Block,
  vp: Viewport,
  dx: number,
  dy: number,
  base: string,
  mark: number,
): void {
  const { cell } = vp;
  const c = block.shape[0];
  const x0 = vp.originX + (block.pos.x + c.x) * cell + dx;
  const y0 = vp.originY + (block.pos.y + c.y) * cell + dy;
  const r = cell * 0.11;
  const cy = y0 + cell * 0.27;
  const ax = x0 + cell * 0.27;
  const bx = ax + r * 1.25;
  const rings = (ox: number, oy: number, colour: string): void => {
    ctx.strokeStyle = colour;
    ctx.beginPath();
    ctx.arc(ax + ox, cy + oy, r, 0, Math.PI * 2);
    ctx.moveTo(bx + ox + r, cy + oy);
    ctx.arc(bx + ox, cy + oy, r, 0, Math.PI * 2);
    ctx.stroke();
  };
  ctx.lineWidth = Math.max(2, cell * 0.05);
  // Pressed in: the light catches the lower edge of the groove.
  rings(0, cell * 0.018, withAlpha(tint(base, 0.55), 0.8));
  rings(0, 0, withAlpha(shade(base, 0.5), 0.95));
  if (mark > 1) {
    ctx.fillStyle = withAlpha(shade(base, 0.5), 0.95);
    ctx.beginPath();
    ctx.arc(bx + r * 2.2, cy, r * 0.42, 0, Math.PI * 2);
    ctx.fill();
  }
}

/**
 * A turntable: a stone disc set into the floor in a round groove, with a
 * clockwise arrow moulded into its face (a dark cut, lit along its lower edge).
 */
function drawTurntableCell(ctx: CanvasRenderingContext2D, x0: number, y0: number, cell: number): void {
  const cx = x0 + cell / 2;
  const cy = y0 + cell / 2;
  const ring = (r: number, dy: number, fill: string): void => {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.arc(cx, cy + dy, r, 0, Math.PI * 2);
    ctx.fill();
  };
  // The groove round the disc, then the disc itself, standing proud of it.
  ring(cell * 0.44, 0, 'rgba(0,0,0,0.5)');
  ring(cell * 0.39, cell * 0.025, 'rgba(0,0,0,0.35)');
  ring(cell * 0.38, 0, 'rgba(255,255,255,0.3)');
  ring(cell * 0.34, cell * 0.012, 'rgba(255,255,255,0.12)');
  // Centre pin.
  ring(cell * 0.06, 0, 'rgba(0,0,0,0.45)');
  ring(cell * 0.035, -cell * 0.008, 'rgba(255,255,255,0.45)');
  // The arrow: three quarters of a circle, clockwise, with a head.
  const r = cell * 0.22;
  const from = Math.PI * 0.85;
  const to = Math.PI * 2.35;
  const arrow = (oy: number, colour: string): void => {
    ctx.strokeStyle = colour;
    ctx.fillStyle = colour;
    ctx.lineCap = 'round';
    ctx.lineWidth = Math.max(2.5, cell * 0.075);
    ctx.beginPath();
    ctx.arc(cx, cy + oy, r, from, to);
    ctx.stroke();
    const hx = cx + Math.cos(to) * r;
    const hy = cy + oy + Math.sin(to) * r;
    const tangent = to + Math.PI / 2;
    const size = cell * 0.13;
    ctx.beginPath();
    ctx.moveTo(hx + Math.cos(tangent) * size, hy + Math.sin(tangent) * size);
    ctx.lineTo(hx + Math.cos(tangent + 2.4) * size, hy + Math.sin(tangent + 2.4) * size);
    ctx.lineTo(hx + Math.cos(tangent - 2.4) * size, hy + Math.sin(tangent - 2.4) * size);
    ctx.closePath();
    ctx.fill();
  };
  arrow(cell * 0.022, 'rgba(255,255,255,0.45)');
  arrow(0, 'rgba(0,0,0,0.7)');
}

/** Wet clay: a darker, glossy patch of slip on the floor. */
function drawWetCell(ctx: CanvasRenderingContext2D, x0: number, y0: number, cell: number, variant: number): void {
  const mirror = variant % 2 === 1;
  const px = (f: number): number => x0 + (mirror ? 1 - f : f) * cell;
  const py = (f: number): number => y0 + f * cell;
  const tracePuddle = (grow: number): void => {
    ctx.beginPath();
    ctx.moveTo(px(0.2 - grow), py(0.46));
    ctx.bezierCurveTo(px(0.16 - grow), py(0.2 - grow), px(0.42), py(0.1 - grow), px(0.6), py(0.17 - grow));
    ctx.bezierCurveTo(px(0.84 + grow), py(0.2 - grow), px(0.92 + grow), py(0.46), px(0.84 + grow), py(0.68));
    ctx.bezierCurveTo(px(0.78 + grow), py(0.88 + grow), px(0.5), py(0.92 + grow), px(0.3), py(0.84 + grow));
    ctx.bezierCurveTo(px(0.1 - grow), py(0.76), px(0.22 - grow), py(0.6), px(0.2 - grow), py(0.46));
    ctx.closePath();
  };

  // A raised lip of slip round the edge, then the dark wet surface.
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  tracePuddle(0.025);
  ctx.fill();
  ctx.fillStyle = 'rgba(78,54,38,0.62)';
  tracePuddle(0);
  ctx.fill();

  // Wet sheen: a bright line and a small dot, as light on a slick surface.
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = Math.max(2, cell * 0.05);
  ctx.beginPath();
  ctx.moveTo(px(0.3), py(0.4));
  ctx.quadraticCurveTo(px(0.36), py(0.28), px(0.52), py(0.26));
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.beginPath();
  ctx.arc(px(0.62), py(0.3), Math.max(1.4, cell * 0.03), 0, Math.PI * 2);
  ctx.fill();
}

function drawFloorObstacles(ctx: CanvasRenderingContext2D, level: Level, vp: Viewport, glyphs: boolean): void {
  const { cell, originX, originY } = vp;
  for (const p of level.pools ?? []) {
    drawPoolCell(ctx, p, originX + p.x * cell, originY + p.y * cell, cell, glyphs);
  }
  for (const c of level.wet ?? []) {
    drawWetCell(ctx, originX + c.x * cell, originY + c.y * cell, cell, c.x * 3 + c.y);
  }
  for (const c of level.kilns ?? []) {
    drawKilnCell(ctx, originX + c.x * cell, originY + c.y * cell, cell);
  }
  for (const c of level.chutes ?? []) {
    drawChuteCell(ctx, originX + c.x * cell, originY + c.y * cell, cell, c.dir);
  }
  for (const t of level.tracks ?? []) {
    drawTrackCell(ctx, level, t, originX + t.x * cell, originY + t.y * cell, cell);
  }
  for (const c of level.cracks ?? []) {
    drawCrackCell(ctx, c, originX + c.x * cell, originY + c.y * cell, cell);
  }
  for (const t of level.turntables ?? []) {
    drawTurntableCell(ctx, originX + t.x * cell, originY + t.y * cell, cell);
  }
}

/**
 * An iron kiln door laid over a gate, with a badge in the colour of the block
 * that unlocks it. `open` runs 0 (shut) to 1 (gone): the plate slides back
 * toward the start of the lip.
 */
function drawDoorPlate(
  ctx: CanvasRenderingContext2D,
  g: Pick<GateGeometry, 'horizontal' | 'bx' | 'by' | 'bw' | 'bh'>,
  gate: Gate,
  open: number,
  glyphs: boolean,
): void {
  const { horizontal, bx, by, bw, bh } = g;
  const thickness = Math.min(bw, bh);
  const length = Math.max(bw, bh);
  const m = Math.max(1, thickness * 0.08);
  const full = length - m * 2;
  const ease = open * open * (3 - 2 * open);
  const len = Math.max(0, full * (1 - ease));
  if (len < 2) return;

  const px = bx + m;
  const py = by + m;
  const pw = horizontal ? len : bw - m * 2;
  const ph = horizontal ? bh - m * 2 : len;
  const IRON = '#454b56';
  const r = Math.max(1.5, thickness * 0.14);
  const lift = Math.max(1.2, thickness * 0.1);

  ctx.fillStyle = shade(IRON, 0.55);
  box(ctx, px, py + lift, pw, ph, r);
  ctx.fill();
  ctx.fillStyle = IRON;
  box(ctx, px, py, pw, ph, r);
  ctx.fill();
  ctx.fillStyle = withAlpha(tint(IRON, 0.45), 0.8);
  box(ctx, px + r * 0.5, py + 0.8, Math.max(0, pw - r), Math.max(1, thickness * 0.07), 0.6);
  ctx.fill();

  // Rivets at both ends of the plate.
  const rr = Math.max(1, thickness * 0.07);
  if (len > thickness * 1.2) {
    const rivets: Array<[number, number]> = horizontal
      ? [[px + thickness * 0.2, py + ph / 2], [px + pw - thickness * 0.2, py + ph / 2]]
      : [[px + pw / 2, py + thickness * 0.2], [px + pw / 2, py + ph - thickness * 0.2]];
    ctx.fillStyle = tint(IRON, 0.35);
    for (const [rx, ry] of rivets) {
      ctx.beginPath();
      ctx.arc(rx, ry, rr, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // The key badge, with the gate's own shape beside it when shapes are on.
  if (open > 0.6) return;
  const spread = glyphs ? Math.min(length * 0.2, thickness * 0.95) : 0;
  const bcx = px + pw / 2 + (horizontal ? spread : 0);
  const bcy = py + ph / 2 + (horizontal ? 0 : spread);
  const rad = Math.max(3.5, thickness * 0.34);
  const keyColour = blockColour(gate.key ?? 0);
  ctx.fillStyle = shade(keyColour, 0.5);
  ctx.beginPath();
  ctx.arc(bcx, bcy + 1, rad, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = keyColour;
  ctx.beginPath();
  ctx.arc(bcx, bcy, rad, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = tint(IRON, 0.5);
  ctx.lineWidth = Math.max(1, rad * 0.22);
  ctx.stroke();
  if (glyphs && rad >= 5) {
    drawGlyph(ctx, blockGlyph(gate.key ?? 0), bcx, bcy, rad * 1.25, shade(keyColour, 0.62));
  }
  if (glyphs) {
    const gcx = px + pw / 2 - (horizontal ? spread : 0);
    const gcy = py + ph / 2 - (horizontal ? 0 : spread);
    const gc = blockColour(gate.color);
    drawGlyph(ctx, blockGlyph(gate.color), gcx, gcy, thickness * 0.6, tint(gc, 0.2), shade(gc, 0.55));
  }
}

const RAW_FIRE_MS = 300;
const DOOR_OPEN_MS = 250;

/** What the last frame saw, so a change can start a short animation. */
interface ObstacleWatch {
  level: Level | null;
  wasRaw: Map<number, boolean>;
  firedAt: Map<number, number>;
  doorOpen: boolean[];
  doorAt: number[];
}

const watch: ObstacleWatch = { level: null, wasRaw: new Map(), firedAt: new Map(), doorOpen: [], doorAt: [] };

/** Notes this frame's raw and door states, starting a glow or a door swing on a change. */
function updateWatch(level: Level, reduceMotion: boolean, now: number): void {
  if (watch.level !== level) {
    watch.level = level;
    watch.wasRaw.clear();
    watch.firedAt.clear();
    watch.doorOpen = level.gates.map((g) => g.key !== undefined && gateIsOpen(level, g));
    watch.doorAt = level.gates.map(() => -1);
    for (const b of level.blocks) watch.wasRaw.set(b.id, b.raw === true);
    return;
  }
  for (const b of level.blocks) {
    const isRaw = b.raw === true;
    if (watch.wasRaw.get(b.id) === true && !isRaw && !reduceMotion) watch.firedAt.set(b.id, now);
    if (isRaw) watch.firedAt.delete(b.id);
    watch.wasRaw.set(b.id, isRaw);
  }
  level.gates.forEach((g, i) => {
    if (g.key === undefined) return;
    const open = gateIsOpen(level, g);
    if (open && !watch.doorOpen[i]) watch.doorAt[i] = reduceMotion ? -1 : now;
    if (!open) watch.doorAt[i] = -1;
    watch.doorOpen[i] = open;
  });
}

/** Draws the doors over their gates; returns true while one is still swinging. */
function drawDoors(
  ctx: CanvasRenderingContext2D,
  level: Level,
  vp: Viewport,
  options: RenderOptions,
  now: number,
): boolean {
  let busy = false;
  level.gates.forEach((gate, i) => {
    if (gate.key === undefined) return;
    let open = 0;
    if (watch.doorOpen[i]) {
      const t = watch.doorAt[i] < 0 ? 1 : (now - watch.doorAt[i]) / DOOR_OPEN_MS;
      if (t < 1) busy = true;
      open = Math.max(0, Math.min(1, t));
    }
    if (open >= 1) return;
    drawDoorPlate(ctx, gateGeometry(level, vp, gate), gate, open, options.glyphs);
  });
  return busy;
}

export type ObstacleIcon =
  | 'pots'
  | 'raw'
  | 'wet'
  | 'door'
  | 'chute'
  | 'rail'
  | 'crack'
  | 'heavy'
  | 'pool'
  | 'nested'
  | 'pair'
  | 'table'
  | 'shared';

/**
 * Paints a small picture of an obstacle into a canvas, with the same draw
 * functions the board uses, for the first-sighting tip cards.
 */
export function drawObstacleIcon(canvas: HTMLCanvasElement, kind: ObstacleIcon, theme: Theme, glyphs: boolean): void {
  const dpr = canvasScale();
  const cell = 52;
  const cols = ['raw', 'rail', 'crack', 'pool', 'nested', 'pair'].includes(kind) ? 2 : 1;
  canvas.width = Math.round(cell * cols * dpr);
  canvas.height = Math.round(cell * dpr);
  canvas.style.width = `${cell * cols}px`;
  canvas.style.height = `${cell}px`;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = theme.floor;
  box(ctx, 0, 0, cell * cols, cell, cell * 0.14);
  ctx.fill();

  const vp: Viewport = { cell, wall: 0, originX: 0, originY: 0 };
  const options: RenderOptions = { theme, glyphs, time: 0, reduceMotion: true };
  const piece = (extra: Partial<Block>): Block => ({
    id: 1,
    color: 0,
    kind: 'block',
    shape: [{ x: 0, y: 0 }],
    pos: { x: 0, y: 0 },
    exited: false,
    ...extra,
  });

  if (kind === 'pots') {
    drawPots(ctx, piece({ kind: 'crate', color: -1 }), vp, 0, 0);
  } else if (kind === 'wet') {
    drawWetCell(ctx, 0, 0, cell, 0);
  } else if (kind === 'crack') {
    drawCrackCell(ctx, { x: 0, y: 0 }, 0, 0, cell);
    drawCrackCell(ctx, { x: 1, y: 0, broken: true }, cell, 0, cell);
  } else if (kind === 'pool') {
    drawPoolCell(ctx, { x: 1, y: 0, color: 0 }, cell, 0, cell, glyphs);
    drawBlock(ctx, piece({ color: 2 }), vp, options, 0, 0);
  } else if (kind === 'nested') {
    drawBlock(ctx, piece({ color: 4, inner: 1, shape: [{ x: 0, y: 0 }, { x: 1, y: 0 }] }), vp, options, 0, 0);
  } else if (kind === 'pair') {
    drawBlock(ctx, piece({ color: 0, pair: 2 }), vp, options, 0, 0);
    drawBlock(ctx, piece({ id: 2, color: 5, pair: 1, pos: { x: 1, y: 0 } }), vp, options, 0, 0);
  } else if (kind === 'table') {
    drawTurntableCell(ctx, 0, 0, cell);
  } else if (kind === 'shared') {
    ctx.fillStyle = theme.tray;
    ctx.fillRect(0, 0, cell, cell);
    ctx.fillStyle = theme.channel;
    box(ctx, 0, cell * 0.3, cell, cell * 0.4, 4);
    ctx.fill();
    ctx.fillStyle = blockColour(0);
    box(ctx, 3, cell * 0.34, cell * 0.6, cell * 0.32, 3);
    ctx.fill();
    ctx.fillStyle = blockColour(5);
    box(ctx, cell * 0.68, cell * 0.34, cell * 0.32 - 3, cell * 0.32, 3);
    ctx.fill();
  } else if (kind === 'heavy') {
    drawBlock(ctx, piece({ heavy: true, color: 3 }), vp, options, 0, 0);
  } else if (kind === 'chute') {
    drawChuteCell(ctx, 0, 0, cell, 'right');
  } else if (kind === 'rail') {
    const demo = { tracks: [{ x: 0, y: 0, axis: 'h' }, { x: 1, y: 0, axis: 'h' }] } as Level;
    drawTrackCell(ctx, demo, demo.tracks![0], 0, 0, cell);
    drawTrackCell(ctx, demo, demo.tracks![1], cell, 0, cell);
  } else if (kind === 'raw') {
    drawKilnCell(ctx, cell, 0, cell);
    drawBlock(ctx, piece({ raw: true, color: 1 }), vp, options, 0, 0);
  } else {
    ctx.fillStyle = theme.tray;
    ctx.fillRect(0, 0, cell, cell);
    const g = { horizontal: true, bx: 3, by: cell * 0.34, bw: cell - 6, bh: cell * 0.32 };
    ctx.fillStyle = theme.channel;
    box(ctx, 0, cell * 0.3, cell, cell * 0.4, 4);
    ctx.fill();
    ctx.fillStyle = blockColour(2);
    box(ctx, g.bx, g.by, g.bw, g.bh, 3);
    ctx.fill();
    drawDoorPlate(ctx, g, { side: 'top', start: 0, length: 1, color: 2, key: 0 }, 0, glyphs);
  }
}

/* ----------------------------------------------------------- static layer */

/**
 * The tray, floor and gates never change during a level, and they carry
 * every `shadowBlur` on the board - the costliest thing to paint on a weak
 * GPU. They are painted once into an offscreen layer and copied in on each
 * frame; only the tiles and the effects are drawn live.
 */
interface StaticLayer {
  key: string;
  level: Level;
  canvas: HTMLCanvasElement;
  bitmap: ImageBitmap | null;
}

let staticLayer: StaticLayer | null = null;

/** Forces the next frame to repaint the static layer, e.g. after the app resumes. */
export function invalidateStaticLayer(): void {
  staticLayer?.bitmap?.close();
  staticLayer = null;
}

function staticLayerFor(
  ctx: CanvasRenderingContext2D,
  level: Level,
  vp: Viewport,
  options: RenderOptions,
  dpr: number,
): CanvasImageSource {
  const { width, height } = ctx.canvas;
  const key = [width, height, dpr, vp.cell, vp.wall, vp.originX, vp.originY, options.theme.id, options.glyphs, options.rim ?? '', (level.cracks ?? []).map((c) => (c.broken ? 1 : 0)).join(''), level.gates.map((g) => (g.flipped ? 1 : 0)).join('')].join('|');
  if (staticLayer && staticLayer.level === level && staticLayer.key === key) {
    return staticLayer.bitmap ?? staticLayer.canvas;
  }

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const layer = canvas.getContext('2d');
  if (!layer) throw new Error('canvas 2d context unavailable');
  layer.setTransform(dpr, 0, 0, dpr, 0, 0);
  drawTray(layer, level, vp, options.theme);
  drawRimStatic(layer, level, vp, options.theme, options.rim ?? '');
  drawFloor(layer, level, vp, options.theme);
  drawFloorObstacles(layer, level, vp, options.glyphs);
  drawGates(layer, level, vp, options);

  invalidateStaticLayer();
  const entry: StaticLayer = { key, level, canvas, bitmap: null };
  staticLayer = entry;

  // A canvas used as an image source may be uploaded to the GPU again on
  // every draw; an ImageBitmap stays put. The canvas stands in until it is ready.
  if (typeof createImageBitmap === 'function') {
    createImageBitmap(canvas)
      .then((bitmap) => {
        if (staticLayer === entry) entry.bitmap = bitmap;
        else bitmap.close();
      })
      .catch(() => {});
  }
  return canvas;
}

/* ------------------------------------------------------------------ frame */

/**
 * Paints one frame. Returns true while a short animation (a fired block's
 * glow, a kiln door opening) still needs more frames.
 */
export function render(
  ctx: CanvasRenderingContext2D,
  level: Level,
  vp: Viewport,
  options: RenderOptions,
): boolean {
  const now = performance.now();
  updateWatch(level, options.reduceMotion, now);
  markPairs(level);
  let busy = false;
  const dpr = canvasScale();
  const cssWidth = ctx.canvas.width / dpr;
  const cssHeight = ctx.canvas.height / dpr;
  ctx.clearRect(0, 0, cssWidth, cssHeight);
  ctx.drawImage(staticLayerFor(ctx, level, vp, options, dpr), 0, 0, cssWidth, cssHeight);
  drawRimLive(ctx, level, vp, options.rim ?? '', options.time, options.reduceMotion);

  // Tiles nearer the bottom draw later, so their thickness overlaps correctly.
  const ordered = level.blocks
    .filter((b) => !b.exited)
    .sort((a, b) => a.pos.y - b.pos.y || a.pos.x - b.pos.x);

  const dragged = options.drag?.blockId;
  const glowOf = (block: Block): number => {
    const at = watch.firedAt.get(block.id);
    if (at === undefined) return 0;
    const t = (now - at) / RAW_FIRE_MS;
    if (t >= 1) {
      watch.firedAt.delete(block.id);
      return 0;
    }
    busy = true;
    return 1 - t;
  };

  if (drawDoors(ctx, level, vp, options, now)) busy = true;

  // A paired block's partner rides along with the drag.
  const draggedBlock = dragged === undefined ? undefined : level.blocks.find((b) => b.id === dragged);
  const rider = draggedBlock?.pair !== undefined ? level.blocks.find((b) => b.id === draggedBlock.pair && !b.exited) : undefined;
  for (const block of ordered) {
    if (block.id === dragged || block === rider) continue;
    drawBlock(ctx, block, vp, options, 0, 0, glowOf(block));
  }
  if (draggedBlock && !draggedBlock.exited) {
    for (const block of [rider, draggedBlock]) {
      if (block) drawBlock(ctx, block, vp, options, options.drag!.offsetX, options.drag!.offsetY, glowOf(block));
    }
  }

  options.particles?.draw(ctx);
  if (options.winFx) drawWinEffect(ctx, level, vp, options.winFx);
  return busy;
}

/** Screen position of a block's centre, for spawning effects. */
export function blockCentre(block: Block, vp: Viewport): { x: number; y: number } {
  const bounds = blockBounds(block, vp, 0, 0);
  return { x: bounds.cx, y: bounds.cy };
}
