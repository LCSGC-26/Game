// Scenery pieces for chapters 2 to 10. Same rules as kit.mjs: flat shapes only,
// a ground shadow, a darker underside and one highlight. Every piece is drawn
// from its ground point (x, y) upwards, at scale s.
import { TILES, shade, tint, f, shadow, tree, bush, kiln, cottage, star } from './kit.mjs';

const S = (x, y, s) => {
  const X = (v) => f(x + v * s), Y = (v) => f(y + v * s), L = (v) => f(v * s);
  const op = (o) => (o < 1 ? ` opacity="${o}"` : '');
  return {
    X, Y, L,
    r: (dx, dy, w, h, rx, fill, o = 1) => `<rect x="${X(dx)}" y="${Y(dy)}" width="${L(w)}" height="${L(h)}" rx="${L(rx)}" fill="${fill}"${op(o)}/>`,
    rr: (dx, dy, w, h, rx, fill, rot, px, py) => `<rect x="${X(dx)}" y="${Y(dy)}" width="${L(w)}" height="${L(h)}" rx="${L(rx)}" fill="${fill}" transform="rotate(${rot} ${X(px)} ${Y(py)})"/>`,
    c: (dx, dy, r, fill, o = 1) => `<circle cx="${X(dx)}" cy="${Y(dy)}" r="${L(r)}" fill="${fill}"${op(o)}/>`,
    e: (dx, dy, rx, ry, fill, rot = 0) => `<ellipse cx="${X(dx)}" cy="${Y(dy)}" rx="${L(rx)}" ry="${L(ry)}" fill="${fill}"${rot ? ` transform="rotate(${rot} ${X(dx)} ${Y(dy)})"` : ''}/>`,
    p: (pts, fill) => `<polygon points="${pts.map(([a, b]) => X(a) + ',' + Y(b)).join(' ')}" fill="${fill}" stroke="${fill}" stroke-width="${L(2)}" stroke-linejoin="round"/>`,
    l: (x1, y1, x2, y2, w, stroke) => `<line x1="${X(x1)}" y1="${Y(y1)}" x2="${X(x2)}" y2="${Y(y2)}" stroke="${stroke}" stroke-width="${L(w)}" stroke-linecap="round"/>`,
    dome: (dx, dy, rx, ry, fill) => `<path d="M${X(dx - rx)} ${Y(dy)} A${L(rx)} ${L(ry)} 0 0 1 ${X(dx + rx)} ${Y(dy)} Z" fill="${fill}"/>`,
  };
};
const WOOD = '#7a4d31', WOOD2 = '#a56c44', WOOD3 = '#d9a066', CREAM = '#fff1d6', STONE = '#9aa3ad', STONE2 = '#c3cad1', GLASS = '#8fd8f5';

export function signpost(x, y, text) {
  const w = text.length * 8.2 + 24, g = S(x, y, 1);
  return shadow(x, y + 2, 20) + g.r(-3.5, -44, 7, 46, 3, WOOD) + g.r(-w / 2, -58, w, 26, 6, '#8a5a3c') + g.r(-w / 2, -61, w, 26, 6, WOOD3) + g.r(-w / 2 + 5, -57, 26, 3, 1.5, '#ecc08b')
    + `<text x="${f(x)}" y="${f(y - 43)}" text-anchor="middle" font-family="'Baloo 2', sans-serif" font-weight="800" font-size="15" fill="#5a3418">${text}</text>`;
}

/* ---- 2. Clay Creek ---- */
export function waterwheel(x, y, s) {
  const g = S(x, y, s); let o = shadow(x, y + 3, 34 * s) + g.p([[-26, 0], [-4, -34], [4, -34], [-14, 0]], WOOD) + g.p([[26, 0], [4, -34], [-4, -34], [14, 0]], WOOD);
  o += g.c(0, -32, 30, WOOD) + g.c(0, -32, 24, WOOD3) + g.c(0, -32, 19, '#f1d9a7');
  for (let k = 0; k < 4; k++) o += g.rr(-2, -56, 4, 48, 2, WOOD2, k * 45, 0, -32);
  for (let k = 0; k < 8; k++) o += g.rr(-6, -66, 12, 6, 2, '#62c6f0', k * 45 + 22, 0, -32);
  return o + g.c(0, -32, 6, WOOD) + g.c(-1, -33, 2.5, WOOD3);
}
export function wheelbarrow(x, y, s) {
  const g = S(x, y, s);
  return shadow(x, y + 2, 20 * s) + g.l(8, -10, 26, -18, 3, WOOD) + g.c(-14, -6, 7, '#3a3f4a') + g.c(-14, -6, 3, STONE2) + g.e(0, -20, 14, 7, '#c9673f')
    + g.p([[-18, -18], [16, -18], [10, -6], [-10, -6]], shade(TILES[4], 0.3)) + g.p([[-18, -20], [16, -20], [11, -9], [-11, -9]], TILES[4]) + g.r(-13, -19, 10, 2.5, 1.2, tint(TILES[4], 0.5)) + g.r(9, -6, 3, 7, 1.5, WOOD);
}
export function clayPit(x, y, s) {
  const g = S(x, y, s);
  return g.e(0, -2, 30, 12, '#c9764a') + g.e(0, -1, 24, 9, '#a85a35') + g.e(2, 1, 17, 6, '#8f4a2a') + g.l(18, -4, 30, -30, 3, WOOD) + g.p([[14, -2], [22, -2], [22, -12], [14, -12]], STONE);
}
export function clayMound(x, y, s) {
  const g = S(x, y, s);
  return shadow(x, y + 2, 20 * s) + g.dome(-8, 0, 13, 15, '#b4552f') + g.dome(10, 0, 10, 11, '#b4552f') + g.dome(-8, -1, 12, 14, '#d9764a') + g.dome(10, -1, 9, 10, '#d9764a') + g.r(-14, -9, 7, 3, 1.5, '#eb9468');
}
export function reeds(x, y, s) {
  const g = S(x, y, s); let o = '';
  for (const [dx, h] of [[-6, 22], [0, 30], [6, 24]]) o += g.r(dx - 1, -h, 2, h, 1, '#3f9a4a') + g.r(dx - 2, -h - 7, 4, 9, 2, '#8a5a3c');
  return o;
}

/* ---- 3. Sunflower Fields ---- */
export function sunflower(x, y, s) {
  const g = S(x, y, s); let o = g.r(-1.5, -30, 3, 30, 1.5, '#3f9a4a') + g.e(-6, -13, 6, 3, '#4fae52', -30) + g.e(6, -18, 6, 3, '#4fae52', 30);
  for (let k = 0; k < 8; k++) o += g.c(Math.cos((k * Math.PI) / 4) * 8, -36 + Math.sin((k * Math.PI) / 4) * 8, 4.6, '#ffcc33');
  return o + g.c(0, -36, 6, '#7a4a21') + g.c(-1.5, -37.5, 2.4, '#9a6233');
}
export function windmill(x, y, s) {
  const g = S(x, y, s); let o = shadow(x, y + 3, 30 * s) + g.p([[-17, 0], [-10, -62], [10, -62], [17, 0]], '#e9dcc0') + g.p([[5, 0], [4, -62], [10, -62], [17, 0]], '#d4c4a2')
    + g.r(-6, -17, 12, 17, 6, '#8a5a3c') + g.c(0, -40, 4.5, GLASS) + g.p([[-13, -62], [0, -79], [13, -62]], shade(TILES[5], 0.3)) + g.p([[-13, -64], [0, -81], [13, -64]], TILES[5]);
  for (let k = 0; k < 4; k++) o += g.rr(-5, -110, 10, 44, 2, '#ffffff', k * 90 + 24, 0, -66) + g.rr(-1, -110, 2, 44, 1, WOOD2, k * 90 + 24, 0, -66);
  return o + g.c(0, -66, 4.5, WOOD);
}
export function hayBale(x, y, s) {
  const g = S(x, y, s);
  return shadow(x, y + 2, 20 * s) + g.r(-17, -22, 34, 22, 7, '#d9a441') + g.r(-17, -25, 34, 22, 7, '#f2c75a') + g.r(-8, -25, 3, 22, 1.5, '#d9a441') + g.r(6, -25, 3, 22, 1.5, '#d9a441') + g.r(-13, -22, 4, 3, 1.5, '#f9dd8c');
}
export function scarecrow(x, y, s, c = TILES[1]) {
  const g = S(x, y, s);
  return shadow(x, y + 2, 12 * s) + g.r(-2, -44, 4, 44, 2, WOOD) + g.r(-21, -37, 42, 4, 2, WOOD) + g.p([[-12, -38], [12, -38], [9, -17], [-9, -17]], c) + g.c(0, -47, 8, '#f2d9a7')
    + g.p([[-10, -52], [10, -52], [5, -63], [-5, -63]], '#8a5a3c') + g.r(-14, -53, 28, 3, 1.5, '#6f452c') + g.c(-3, -46, 1.2, '#3a2a12') + g.c(3, -46, 1.2, '#3a2a12');
}
export function fence(x, y, s) {
  const g = S(x, y, s); let o = '';
  for (const i of [-1, 0, 1]) o += g.r(i * 17 - 2, -19, 4, 19, 2, WOOD2);
  return o + g.r(-23, -16, 46, 3.5, 1.7, WOOD3) + g.r(-23, -8, 46, 3.5, 1.7, WOOD3);
}
export function barn(x, y, s) {
  const g = S(x, y, s);
  return shadow(x, y + 3, 38 * s) + g.r(-28, -36, 56, 39, 3, '#a8322a') + g.r(-28, -38, 56, 38, 3, '#d9463a') + g.p([[-34, -34], [-20, -57], [20, -57], [34, -34]], '#6f241d') + g.p([[-34, -37], [-20, -60], [20, -60], [34, -37]], '#93352b')
    + g.r(-10, -23, 20, 23, 2, CREAM) + g.l(-8, -21, 8, -2, 2, '#d9463a') + g.l(8, -21, -8, -2, 2, '#d9463a') + g.r(-5, -52, 10, 8, 2, CREAM) + g.r(-24, -34, 12, 3, 1.5, '#ec6a5e');
}

/* ---- 4. Market Town ---- */
export function stall(x, y, s, c = TILES[5]) {
  const g = S(x, y, s); let o = shadow(x, y + 3, 32 * s) + g.r(-25, -46, 4, 46, 2, WOOD) + g.r(21, -46, 4, 46, 2, WOOD) + g.r(-27, -19, 54, 20, 3, WOOD2) + g.r(-29, -23, 58, 6, 3, WOOD3);
  [TILES[0], TILES[5], TILES[2], TILES[3]].forEach((k, i) => { o += g.c(-17 + i * 11, -27, 5, k); });
  o += g.r(-31, -60, 62, 5, 2.5, shade(c, 0.35));
  for (let i = 0; i < 6; i++) { const k = i % 2 ? '#ffffff' : c; o += g.r(-30 + i * 10, -56, 10.4, 13, 0, k) + g.c(-25 + i * 10, -43, 5.2, k); }
  return o;
}
export function fountain(x, y, s) {
  const g = S(x, y, s);
  return shadow(x, y + 5, 38 * s) + g.e(0, -5, 35, 13, '#8d96a0') + g.e(0, -9, 35, 13, STONE2) + g.e(0, -10, 29, 9, '#3fa9dd') + g.e(0, -11, 28, 8, '#62c6f0') + g.r(-4, -36, 8, 27, 3, '#aab2bb')
    + g.e(0, -36, 15, 5.5, STONE) + g.e(0, -38, 15, 5, STONE2) + g.e(0, -39, 11, 3.2, GLASS) + g.r(-1.5, -55, 3, 16, 1.5, '#ffffff', 0.9) + g.c(-10, -30, 2.5, '#ffffff', 0.9) + g.c(10, -30, 2.5, '#ffffff', 0.9) + g.c(-16, -19, 2, '#ffffff', 0.9) + g.c(16, -19, 2, '#ffffff', 0.9);
}
export function clockTower(x, y, s, c = TILES[4]) {
  const g = S(x, y, s);
  return shadow(x, y + 3, 26 * s) + g.r(-15, -84, 30, 87, 3, '#dcc294') + g.r(-15, -86, 30, 86, 3, CREAM) + g.r(7, -86, 8, 86, 3, '#f1dfbd') + g.p([[-19, -84], [0, -110], [19, -84]], shade(c, 0.35)) + g.p([[-19, -87], [0, -113], [19, -87]], c)
    + g.c(0, -66, 11.5, '#8a5a3c') + g.c(0, -66, 9.5, '#ffffff') + g.l(0, -66, 0, -73, 1.8, '#3a2a12') + g.l(0, -66, 5, -64, 1.8, '#3a2a12') + g.r(-6, -19, 12, 19, 6, '#8a5a3c') + g.r(-4, -46, 8, 11, 4, GLASS);
}
export function crates(x, y, s) {
  const g = S(x, y, s), box = (dx, dy, w) => g.r(dx, dy - w + 2, w, w, 2, WOOD2) + g.r(dx, dy - w, w, w - 1, 2, WOOD3) + g.r(dx + 2, dy - w + 4, w - 4, 2, 1, WOOD2) + g.r(dx + 2, dy - 6, w - 4, 2, 1, WOOD2);
  return shadow(x, y + 2, 22 * s) + box(-19, 0, 18) + box(2, 0, 16) + box(-9, -18, 16) + g.c(-1, -38, 5, TILES[2]) + g.c(10, -19, 4.5, TILES[0]);
}
export function bunting(x, y, s) {
  const g = S(x, y, s); let o = g.r(-46, -52, 3, 52, 1.5, WOOD) + g.r(43, -52, 3, 52, 1.5, WOOD)
    + `<path d="M${g.X(-44)} ${g.Y(-50)} Q${g.X(0)} ${g.Y(-26)} ${g.X(44)} ${g.Y(-50)}" fill="none" stroke="${WOOD}" stroke-width="${g.L(1.5)}"/>`;
  TILES.forEach((c, i) => { const t = (i + 0.5) / 6, px = -44 + 88 * t, py = -50 + 24 * 2 * t * (1 - t) * 2; o += g.p([[px - 5, py], [px + 5, py], [px, py + 11]], c); });
  return o;
}
export function lampPost(x, y, s) {
  const g = S(x, y, s);
  return shadow(x, y + 1, 8 * s) + g.r(-1.7, -42, 3.4, 42, 1.7, '#3a3f4a') + g.r(-4, -4, 8, 4, 2, '#3a3f4a') + g.c(0, -45, 6, '#ffe08a') + g.c(-1.5, -46.5, 2, '#fff6d6') + g.r(-6, -53, 12, 3.5, 1.7, '#3a3f4a');
}

/* ---- 5. Seaside Pier ---- */
export function beachHut(x, y, s, c = TILES[1]) {
  const g = S(x, y, s); let o = shadow(x, y + 3, 22 * s);
  for (let i = 0; i < 5; i++) o += g.r(-15 + i * 6, -34, 6.3, 36, 0, i % 2 ? '#ffffff' : c);
  return o + g.p([[-19, -31], [0, -49], [19, -31]], shade(c, 0.45)) + g.p([[-19, -34], [0, -52], [19, -34]], shade(c, 0.22)) + g.r(-5, -19, 10, 21, 2, shade(c, 0.5)) + g.c(2.5, -8, 1.2, '#ffd556') + g.r(-10, 0, 20, 3.5, 1.5, WOOD3);
}
export function lighthouse(x, y, s) {
  const g = S(x, y, s);
  return g.e(0, 2, 30, 10, '#6f7882') + g.e(0, -1, 28, 9, STONE) + g.p([[-12, -3], [-8, -70], [8, -70], [12, -3]], '#ffffff') + g.p([[4, -3], [3, -70], [8, -70], [12, -3]], '#e3e8ee')
    + g.p([[-11.2, -16], [-10.2, -32], [10.2, -32], [11.2, -16]], '#e04a3a') + g.p([[-9.5, -46], [-8.6, -60], [8.6, -60], [9.5, -46]], '#e04a3a') + g.r(-11, -75, 22, 5, 2, '#3a3f4a') + g.r(-7, -87, 14, 12, 2, '#ffe08a')
    + g.r(-1, -87, 2, 12, 0, '#3a3f4a') + g.p([[-9, -87], [0, -98], [9, -87]], '#e04a3a') + g.r(-4, -14, 8, 11, 4, '#3a3f4a');
}
export function sailboat(x, y, s, c = TILES[5]) {
  const g = S(x, y, s);
  return g.r(-24, 1, 16, 2.6, 1.3, '#a8e4fb') + g.r(10, 3, 16, 2.6, 1.3, '#a8e4fb') + g.p([[-18, -8], [18, -8], [12, 0], [-12, 0]], '#8a5a3c') + g.r(-19, -11, 38, 4, 2, WOOD3) + g.r(-1, -46, 2, 37, 1, WOOD)
    + g.p([[2, -44], [2, -13], [19, -13]], '#ffffff') + g.p([[-2, -39], [-2, -13], [-15, -13]], c);
}
export function umbrella(x, y, s, c = TILES[5]) {
  const g = S(x, y, s);
  return shadow(x, y + 2, 20 * s) + g.r(8, -4, 20, 8, 2, tint(c, 0.55)) + g.r(8, -4, 20, 3, 1.5, '#ffffff') + g.r(-1, -34, 2, 34, 1, WOOD) + g.dome(0, -29, 23, 19, shade(c, 0.25)) + g.dome(0, -31, 23, 19, c) + g.dome(0, -31, 9, 19, '#ffffff') + g.c(0, -51, 2, WOOD);
}
export function shell(x, y, s) { const g = S(x, y, s); return g.dome(0, 0, 6, 7, '#ff9db8') + g.dome(0, 0, 4, 5, '#ffd0de') + g.r(-0.6, -6, 1.2, 6, 0.6, '#ff9db8'); }
export function starfish(x, y, s) { return star(x, y - 5 * s, 6.5 * s, '#ff8a5c', '#d9603a'); }
export function palm(x, y, s) {
  const g = S(x, y, s); let o = shadow(x, y + 2, 18 * s);
  for (let i = 0; i < 5; i++) o += g.r(-3.5 + i * 1.6, -13 * (i + 1), 7, 14, 3.5, i % 2 ? '#a9794c' : '#b98a5a');
  const tx = 7, ty = -66;
  for (const a of [200, 160, 235, 305, 340, 270]) o += g.e(tx + Math.cos((a * Math.PI) / 180) * 15, ty + Math.sin((a * Math.PI) / 180) * 12, 18, 6, a % 2 ? '#3fae5a' : '#2f9d63', a);
  return o + g.c(tx - 3, ty + 4, 3.2, WOOD) + g.c(tx + 4, ty + 5, 3.2, WOOD);
}
export function sandcastle(x, y, s) {
  const g = S(x, y, s);
  return shadow(x, y + 2, 18 * s) + g.r(-13, -12, 26, 12, 2, '#e3c285') + g.r(-15, -22, 9, 22, 2, '#f1d9a7') + g.r(6, -22, 9, 22, 2, '#f1d9a7') + g.r(-5, -19, 10, 9, 2, '#f1d9a7') + g.r(-3, -8, 6, 8, 3, '#b98f5a')
    + g.l(0, -19, 0, -31, 1.5, WOOD) + g.p([[1, -31], [9, -28], [1, -25]], TILES[5]);
}
export function buoy(x, y, s) { const g = S(x, y, s); return g.e(0, 1, 10, 3, '#a8e4fb') + g.dome(0, 0, 7, 9, '#e04a3a') + g.r(-7, -4, 14, 3, 0, '#ffffff') + g.r(-1, -16, 2, 8, 1, '#3a3f4a') + g.c(0, -17, 2.2, '#ffd556'); }

/* ---- 6. Bluegum Forest ---- */
export function gumTree(x, y, s, extra = '') {
  const g = S(x, y, s);
  return shadow(x, y + 2, 22 * s) + g.r(-5, -84, 10, 84, 5, '#e6ddd0') + g.r(1, -84, 4, 84, 2, '#d3c7b6') + g.r(-3, -60, 3.5, 10, 1.7, '#cbbda9') + g.r(-2, -32, 3, 8, 1.5, '#cbbda9') + g.l(0, -64, 15, -78, 4, '#e6ddd0') + extra
    + g.e(0, -94, 31, 21, '#2f7a66') + g.e(-19, -82, 18, 13, '#2f7a66') + g.e(21, -80, 17, 12, '#2f7a66') + g.e(0, -99, 30, 20, '#3d8f7a') + g.e(-19, -87, 17, 12, '#3d8f7a') + g.e(21, -85, 16, 11, '#3d8f7a') + g.e(-8, -106, 12, 7, '#6fb89f');
}
export function mushroom(x, y, s, c = '#e04a3a') {
  const g = S(x, y, s);
  return g.r(-3, -10, 6, 11, 3, CREAM) + g.dome(0, -8, 11, 11, shade(c, 0.25)) + g.dome(0, -9, 11, 11, c) + g.c(-4, -14, 2, '#ffffff') + g.c(4, -12, 1.6, '#ffffff') + g.c(0, -17, 1.4, '#ffffff');
}
export function log(x, y, s) {
  const g = S(x, y, s);
  return shadow(x, y + 2, 22 * s) + g.r(-21, -13, 42, 14, 7, '#6f452c') + g.r(-21, -16, 42, 14, 7, WOOD2) + g.c(15, -9, 7, '#e3b279') + g.c(15, -9, 4.2, '#c98d4e') + g.c(15, -9, 1.6, '#8a5a3c') + g.r(-15, -17, 15, 4, 2, '#59b85f');
}
export function treehouse(x, y, s) {
  const g = S(x, y, s);
  const hut = g.r(-24, -50, 48, 5, 2, WOOD2) + g.r(-15, -73, 30, 24, 3, WOOD3) + g.p([[-19, -72], [0, -88], [19, -72]], shade(TILES[5], 0.3)) + g.p([[-19, -74], [0, -90], [19, -74]], TILES[5]) + g.r(-4, -67, 8, 8, 2, GLASS)
    + g.l(-18, -46, -18, 0, 2, WOOD) + g.l(-10, -46, -10, 0, 2, WOOD) + [-8, -18, -28, -38].map((d) => g.l(-18, d, -10, d, 2, WOOD)).join('');
  return gumTree(x, y, s * 1.15) + hut;
}
export function waterfall(x, y, s) {
  const g = S(x, y, s);
  return shadow(x, y + 5, 36 * s) + g.p([[-30, 0], [-26, -70], [-8, -83], [14, -79], [30, -60], [32, 0]], '#6f7882') + g.p([[-25, -3], [-22, -66], [-8, -77], [2, -73], [2, -3]], STONE) + g.r(-11, -76, 17, 76, 6, GLASS) + g.r(-7, -72, 3, 62, 1.5, '#ffffff', 0.85)
    + g.r(1, -66, 2.5, 52, 1.2, '#ffffff', 0.85) + g.e(-2, 3, 28, 9, '#3fa9dd') + g.e(-2, 1, 26, 8, '#62c6f0') + g.c(-11, 0, 5, '#ffffff') + g.c(-2, 2, 6, '#ffffff') + g.c(7, 0, 5, '#ffffff') + g.c(19, -68, 8, '#59b85f') + g.c(24, -60, 5, '#59b85f');
}
export function fern(x, y, s) {
  const g = S(x, y, s); let o = '';
  for (const a of [200, 235, 270, 305, 340]) o += g.e(Math.cos((a * Math.PI) / 180) * 9, -2 + Math.sin((a * Math.PI) / 180) * 9, 10, 3.2, a % 2 ? '#2f8f5a' : '#3fa26a', a);
  return o;
}

/* ---- 7. Lantern Gardens ---- */
export function lanternString(x, y, s) {
  const g = S(x, y, s); let o = g.r(-42, -58, 3, 58, 1.5, '#5a3b2a') + g.r(39, -58, 3, 58, 1.5, '#5a3b2a')
    + `<path d="M${g.X(-40)} ${g.Y(-56)} Q${g.X(0)} ${g.Y(-36)} ${g.X(40)} ${g.Y(-56)}" fill="none" stroke="#5a3b2a" stroke-width="${g.L(1.5)}"/>`;
  ['#ff6b5a', '#ffc94d', '#ff8fb3', '#ffa24d'].forEach((c, i) => { const t = (i + 0.5) / 4, px = -40 + 80 * t, py = -56 + 40 * t * (1 - t) * 2; o += g.r(px - 3, py, 6, 3, 1, '#5a3b2a') + g.r(px - 6, py + 2.5, 12, 15, 6, c) + g.r(px - 3.5, py + 5.5, 2.5, 8, 1.2, tint(c, 0.55)); });
  return o;
}
export function stoneLamp(x, y, s) {
  const g = S(x, y, s);
  return shadow(x, y + 2, 13 * s) + g.r(-9, -5, 18, 6, 2, '#8d96a0') + g.r(-3.5, -25, 7, 21, 2, STONE) + g.r(-9, -38, 18, 14, 3, '#aab2bb') + g.r(-4.5, -35, 9, 8, 2, '#ffe08a') + g.p([[-13, -37], [0, -47], [13, -37]], '#6f7882') + g.c(0, -49, 2.5, '#6f7882');
}
export function pavilion(x, y, s) {
  const g = S(x, y, s);
  return shadow(x, y + 4, 40 * s) + g.r(-30, -5, 60, 8, 2, STONE) + g.r(-17, -32, 34, 28, 2, CREAM) + g.r(-6, -22, 12, 18, 2, '#8a5a3c') + g.r(-24, -34, 5, 30, 2, '#c0392b') + g.r(19, -34, 5, 30, 2, '#c0392b')
    + g.p([[-40, -31], [-27, -45], [27, -45], [40, -31]], '#8f2a22') + g.p([[-40, -34], [-27, -48], [27, -48], [40, -34]], '#d9463a') + g.r(-12, -60, 24, 13, 2, CREAM) + g.p([[-25, -58], [-14, -70], [14, -70], [25, -58]], '#8f2a22')
    + g.p([[-25, -61], [-14, -73], [14, -73], [25, -61]], '#d9463a') + g.c(0, -76, 3.2, '#ffd556') + g.r(-22, -46, 12, 2.5, 1.2, '#ec6a5e');
}
export const blossomTree = (x, y, s, c = '#ff9ec4') => tree(x, y, s, c);

/* ---- 8. Snowy Peaks ---- */
export function pine(x, y, s, snow = true) {
  const g = S(x, y, s);
  return shadow(x, y + 2, 18 * s) + g.r(-3, -12, 6, 13, 2, WOOD) + g.p([[-22, -10], [0, -40], [22, -10]], '#2a6f52') + g.p([[-17, -30], [0, -56], [17, -30]], '#2f7d5a') + g.p([[-12, -48], [0, -70], [12, -48]], '#35896a')
    + (snow ? g.p([[-7, -58], [0, -70], [7, -58], [3, -60], [0, -57], [-3, -60]], '#ffffff') + g.p([[-9, -41], [0, -56], [9, -41], [4, -44], [0, -40], [-4, -44]], '#ffffff') + g.p([[-12, -23], [0, -40], [12, -23], [6, -26], [0, -22], [-6, -26]], '#ffffff') : '');
}
export function snowman(x, y, s, c = TILES[5]) {
  const g = S(x, y, s);
  return shadow(x, y + 2, 15 * s) + g.c(0, -11, 12.5, '#cfdcea') + g.c(-0.5, -12, 11.5, '#ffffff') + g.c(0, -29, 9, '#cfdcea') + g.c(-0.5, -30, 8.2, '#ffffff') + g.r(-9, -25, 18, 4.5, 2, c) + g.r(4, -24, 4, 11, 2, c)
    + g.r(-6, -46, 12, 10, 2, '#3a3f4a') + g.r(-10, -38, 20, 3.2, 1.6, '#3a3f4a') + g.p([[0, -31], [9, -29.5], [0, -28]], '#ff8a3d') + g.c(-3, -33, 1.2, '#3a3f4a') + g.c(3, -33, 1.2, '#3a3f4a') + g.c(0, -16, 1.3, '#3a3f4a') + g.c(0, -10, 1.3, '#3a3f4a');
}
export function cableCar(x, y, s) {
  const g = S(x, y, s);
  return shadow(x, y + 2, 12 * s) + g.r(-3, -80, 6, 80, 2, '#6b7480') + g.r(-22, -82, 44, 4, 2, '#6b7480') + g.l(-44, -72, 44, -90, 1.5, '#3a3f4a') + g.l(16, -85, 16, -68, 1.5, '#3a3f4a') + g.r(5, -66, 23, 19, 4, '#b8322a')
    + g.r(5, -68, 23, 18, 4, '#e04a3a') + g.r(8, -64, 7, 7, 2, GLASS) + g.r(17, -64, 7, 7, 2, GLASS);
}
export function snowCottage(x, y, s, c = TILES[4]) {
  const g = S(x, y, s);
  return cottage(x, y, s, '#f4f8fc') + g.c(17, -74, 5, '#ffffff', 0.9) + g.c(23, -85, 7, '#ffffff', 0.75) + g.c(33, -94, 4.5, '#ffffff', 0.6) + g.r(-25, -32, 50, 4, 2, c);
}
export function snowDrift(x, y, s) { const g = S(x, y, s); return g.dome(0, 2, 16, 9, '#d5e2f2') + g.dome(-1, 0, 15, 8, '#ffffff'); }

/* ---- 9. Glass Desert ---- */
export function cactus(x, y, s) {
  const g = S(x, y, s), c = '#3f9a5a', d = '#2f7d48';
  return shadow(x, y + 2, 15 * s) + g.r(-19, -32, 8, 17, 4, d) + g.r(-19, -23, 15, 8, 4, d) + g.r(11, -38, 8, 19, 4, d) + g.r(4, -27, 15, 8, 4, d) + g.r(-6, -46, 12, 46, 6, d) + g.r(-7, -47, 12, 46, 6, c)
    + g.r(-20, -33, 8, 17, 4, c) + g.r(-20, -24, 15, 8, 4, c) + g.r(10, -39, 8, 19, 4, c) + g.r(3, -28, 15, 8, 4, c) + g.r(-4, -42, 2.5, 30, 1.2, '#63b97a') + g.c(-1, -49, 3.6, '#ff8fb3');
}
export function tent(x, y, s, c = TILES[5]) {
  const g = S(x, y, s);
  return shadow(x, y + 3, 32 * s) + g.p([[-29, 0], [0, -45], [29, 0]], c) + g.p([[-16, 0], [0, -45], [-6, 0]], '#ffffff') + g.p([[16, 0], [0, -45], [6, 0]], '#ffffff') + g.p([[-7, 0], [0, -23], [7, 0]], shade(c, 0.6))
    + g.r(-1, -55, 2, 11, 1, WOOD) + g.p([[1, -55], [11, -51], [1, -47]], TILES[0]);
}
export function bottles(x, y, s) {
  const g = S(x, y, s), b = (dx, h, c) => g.r(dx - 5.5, -h, 11, h, 4, c, 0.9) + g.r(dx - 2, -h - 8, 4, 9, 2, c, 0.9) + g.r(dx - 3.5, -h + 3, 2.2, h - 8, 1.1, '#ffffff', 0.6);
  return shadow(x, y + 2, 20 * s) + b(-13, 20, TILES[1]) + b(0, 27, TILES[2]) + b(13, 17, TILES[3]);
}
export function furnace(x, y, s) { return kiln(x, y, s) + bottles(x + 46 * s, y + 4 * s, s * 0.9); }
export function oasis(x, y, s) {
  const g = S(x, y, s);
  return g.e(0, 0, 42, 15, '#f6e2b0') + g.e(0, 0, 34, 11, '#3fa9dd') + g.e(0, -2, 33, 10, '#62c6f0') + g.r(-12, -4, 13, 2.6, 1.3, '#a8e4fb') + g.r(6, 1, 10, 2.6, 1.3, '#a8e4fb') + palm(x - 34 * s, y - 2 * s, 0.85 * s) + palm(x + 30 * s, y - 5 * s, 0.7 * s);
}
export function rockArch(x, y, s) {
  const g = S(x, y, s);
  return shadow(x, y + 3, 36 * s) + g.p([[-32, 0], [-28, -40], [-10, -57], [14, -55], [30, -36], [32, 0], [18, 0], [16, -26], [4, -36], [-8, -34], [-16, -22], [-16, 0]], '#c9673f') + g.p([[-27, -38], [-10, -54], [6, -53], [-8, -47], [-20, -35]], '#e08a5c');
}

/* ---- 10. The Great Kiln ---- */
export function banner(x, y, s, c = TILES[5]) {
  const g = S(x, y, s);
  return shadow(x, y + 1, 8 * s) + g.r(-1.5, -58, 3, 58, 1.5, WOOD) + g.p([[2, -56], [23, -52], [15, -46], [23, -40], [2, -36]], c) + g.r(4, -54, 8, 2.5, 1.2, tint(c, 0.5)) + g.c(0, -60, 3.2, '#ffd556');
}
export function brazier(x, y, s) {
  const g = S(x, y, s);
  return shadow(x, y + 1, 10 * s) + g.r(-2, -18, 4, 18, 2, '#3a3f4a') + g.r(-7, -3, 14, 4, 2, '#3a3f4a') + g.p([[-6, -26], [-2, -39], [0, -33], [4, -43], [7, -26]], '#ff8a3d') + g.p([[-3, -26], [0, -35], [3, -26]], '#ffe08a') + g.p([[-10, -26], [10, -26], [6, -16], [-6, -16]], '#4a505c');
}
export function greatKiln(x, y, s) {
  const g = S(x, y, s);
  return shadow(x, y + 5, 100 * s, 14 * s) + g.r(-92, -18, 184, 24, 6, '#8f4226') + g.r(-92, -24, 184, 24, 6, '#b4552f') + g.r(-84, -20, 40, 3, 1.5, '#d9764a') + g.r(-72, -42, 144, 24, 6, '#8f4226') + g.r(-72, -48, 144, 24, 6, '#c9673f') + g.r(-64, -44, 34, 3, 1.5, '#eb9468')
    + kiln(x, y - 46 * s, 2.05 * s) + g.c(-42, -104, 8, '#5b2414') + g.c(-42, -104, 5.5, '#ffb347') + g.c(42, -104, 8, '#5b2414') + g.c(42, -104, 5.5, '#ffb347') + g.c(0, -140, 8, '#5b2414') + g.c(0, -140, 5.5, '#ffb347')
    + banner(x - 82 * s, y - 24 * s, s, TILES[1]) + banner(x + 82 * s, y - 24 * s, s, TILES[3]) + banner(x - 62 * s, y - 48 * s, s * 0.9, TILES[0]) + banner(x + 62 * s, y - 48 * s, s * 0.9, TILES[2]);
}

/* ---- 13. Fern Gully and 14. Old Mill ---- */
export function treeFern(x, y, s) {
  // A tree fern: a shaggy trunk topped by a ring of drooping fronds.
  const g = S(x, y, s); let o = shadow(x, y + 2, 22 * s) + g.r(-5, -64, 10, 64, 4, '#5a4632') + g.r(1, -64, 4, 64, 2, '#473623');
  for (const dy of [-12, -26, -40, -54]) o += g.r(-6, dy, 12, 3, 1.5, '#6f573c');
  for (const a of [-170, -140, -110, -70, -40, -10]) {
    const r = (a * Math.PI) / 180;
    o += g.e(Math.cos(r) * 17, -68 + Math.sin(r) * 9 + 8, 19, 4.4, '#1f6a4a', a + (a < -90 ? 14 : -14));
  }
  for (const a of [-155, -125, -90, -55, -25]) {
    const r = (a * Math.PI) / 180;
    o += g.e(Math.cos(r) * 16, -72 + Math.sin(r) * 9 + 8, 17, 3.6, a % 2 ? '#2f8a5f' : '#3fa070', a + (a < -90 ? 14 : -14));
  }
  return o + g.c(0, -70, 4.5, '#6fbf8f');
}
export function mossRock(x, y, s) {
  const g = S(x, y, s);
  return shadow(x, y + 2, 24 * s) + g.p([[-22, 0], [-20, -16], [-6, -26], [12, -24], [22, -10], [22, 0]], '#56626a') + g.p([[-19, -2], [-18, -15], [-6, -23], [8, -22], [8, -2]], '#7f8c94')
    + g.dome(-4, -22, 17, 7, '#3f8f5a') + g.dome(-8, -22, 10, 5, '#5db77a') + g.c(15, -9, 3, '#3f8f5a');
}
export function sack(x, y, s, c = '#e9dcc0') {
  const g = S(x, y, s), d = shade(c, 0.22);
  return shadow(x, y + 2, 14 * s) + g.p([[-11, 0], [-13, -18], [-6, -26], [6, -26], [13, -18], [11, 0]], d) + g.p([[-10, -2], [-12, -19], [-5, -27], [5, -27], [12, -19], [10, -2]], c)
    + g.r(-7, -29, 14, 5, 2.5, d) + g.r(-6, -14, 12, 8, 3, TILES[5], 0.9) + g.r(-8, -22, 4, 3, 1.5, tint(c, 0.5));
}
export function millstone(x, y, s) {
  // A round grinding stone on its edge, with a spoked groove pattern and a hub hole.
  const g = S(x, y, s); let o = shadow(x, y + 2, 22 * s) + g.c(0, -20, 21, '#7f8a94') + g.c(0, -23, 21, STONE) + g.c(0, -23, 17, STONE2) + g.c(0, -23, 4.5, '#6f7882');
  for (let k = 0; k < 6; k++) o += g.rr(-1.2, -37, 2.4, 11, 1, '#9aa3ad', k * 60, 0, -23);
  return o + g.r(-24, -2, 48, 4, 2, '#6f7882');
}
export function watermill(x, y, s) {
  // A timber-and-plaster mill house with a waterwheel turning against its left wall.
  const g = S(x, y, s);
  return waterwheel(x - 32 * s, y, s * 0.78) + shadow(x + 6 * s, y + 3, 38 * s) + g.r(-8, -50, 50, 53, 3, '#dcc294') + g.r(-8, -52, 50, 52, 3, CREAM) + g.r(-8, -52, 5, 52, 2, WOOD2) + g.r(37, -52, 5, 52, 2, WOOD2) + g.r(-8, -30, 50, 4, 1.5, WOOD2)
    + g.p([[-16, -48], [4, -76], [30, -76], [50, -48]], '#6f452c') + g.p([[-16, -52], [4, -80], [30, -80], [50, -52]], '#a56c44') + g.r(2, -64, 26, 3, 1.5, '#c98d4e')
    + g.r(15, -20, 14, 21, 2, '#8a5a3c') + g.c(17, -9, 1.4, '#ffd556') + g.r(1, -44, 11, 11, 2, GLASS) + g.r(21, -44, 11, 11, 2, GLASS) + g.r(14, -74, 8, 8, 2, '#6f452c');
}
export function wheat(x, y, s) {
  // A small patch of wheat: five stalks topped with golden ears.
  const g = S(x, y, s); let o = '';
  [[-10, 20, 0], [-5, 25, -6], [0, 28, 0], [5, 24, 6], [10, 19, 0]].forEach(([dx, h, rot]) => {
    o += g.rr(dx - 0.8, -h, 1.6, h, 0.8, '#b8a043', rot, dx, 0) + g.e(dx, -h - 4, 2.6, 5.5, '#f2c75a', rot) + g.e(dx + 0.6, -h - 5, 1.2, 3.5, '#f9dd8c', rot);
  });
  return o;
}

/* ------------------------------------------------ chapter 15: Coral Reef */
export function coral(x, y, s, c = '#ff7f6e') {
  // Branching coral: a fan of rounded stubby arms on a short base.
  const g = S(x, y, s), d = shade(c, 0.28), l = tint(c, 0.35);
  let o = shadow(x, y + 2, 18 * s);
  for (const [dx, h, rot] of [[-10, 22, -24], [-4, 30, -8], [3, 34, 6], [10, 24, 22]]) {
    o += g.rr(dx - 3.4, -h, 6.8, h, 3.4, d, rot, dx, 0) + g.rr(dx - 2.6, -h, 5.2, h - 1, 2.6, c, rot, dx, 0);
  }
  for (const [dx, dy] of [[-17, -20], [-6, -30], [6, -33], [15, -22]]) o += g.c(dx, dy, 2.2, l);
  return o + g.r(-12, -6, 24, 6, 3, d);
}
export function brainCoral(x, y, s, c = '#f2b35a') {
  const g = S(x, y, s), d = shade(c, 0.3);
  let o = shadow(x, y + 2, 20 * s) + g.dome(0, 0, 20, 17, d) + g.dome(0, -1, 18, 15, c);
  for (const [dy, w] of [[-12, 20], [-8, 28], [-4, 32]]) o += g.r(-w / 2, dy, w, 1.8, 0.9, d, 0.7);
  return o + g.e(-7, -12, 4, 2, tint(c, 0.45));
}
export function kelp(x, y, s) {
  // Two swaying strands of kelp with leaf blades.
  const g = S(x, y, s); let o = '';
  for (const [dx, h, lean] of [[-4, 46, -8], [5, 38, 7]]) {
    o += g.rr(dx - 1.4, -h, 2.8, h, 1.4, '#2f7a4a', lean, dx, 0);
    for (let k = 1; k <= 4; k++) o += g.e(dx + (k % 2 ? -6 : 6) + lean * (k / 6), -h * (k / 5), 6, 2.4, k % 2 ? '#3f9a5a' : '#4fae68', k % 2 ? -30 : 30);
  }
  return o;
}
export function fish(x, y, s, c = '#ffd556') {
  // A small fish, drawn in the air: no ground shadow.
  const g = S(x, y, s), d = shade(c, 0.3);
  return g.p([[8, -10], [16, -16], [16, -4]], d) + g.e(0, -10, 10, 6, c) + g.e(-1, -8, 8, 2.6, d) + g.c(-5, -12, 1.6, '#232a35') + g.c(-5.4, -12.4, 0.5, '#ffffff');
}
export function clam(x, y, s) {
  const g = S(x, y, s);
  let o = shadow(x, y + 2, 14 * s) + g.dome(0, 0, 13, 11, '#c7a3d6') + g.dome(0, -1, 11, 9, '#e3c6ee');
  for (const dx of [-6, -2, 2, 6]) o += g.rr(dx - 0.6, -9, 1.2, 9, 0.6, '#c7a3d6', dx * 4, dx, 0);
  return o + g.c(0, -3, 2.4, '#fffaf0');
}

/* ------------------------------------------------ chapter 16: Red Centre */
export function redMesa(x, y, s) {
  // A flat-topped red rock outcrop with banded sides, built from flat shapes.
  const g = S(x, y, s);
  return shadow(x, y + 2, 40 * s) + g.p([[-40, 0], [-30, -30], [-18, -36], [20, -36], [32, -28], [40, 0]], '#9c3f22') + g.p([[-36, -2], [-28, -30], [-17, -35], [18, -35], [28, -28], [6, -2]], '#c8552f')
    + g.r(-28, -24, 52, 3, 1.5, '#a9472a', 0.8) + g.r(-32, -14, 60, 3, 1.5, '#a9472a', 0.8) + g.r(-16, -34, 30, 3, 1.5, '#e27a52');
}
export function termiteMound(x, y, s) {
  const g = S(x, y, s);
  return shadow(x, y + 2, 12 * s) + g.p([[-10, 0], [-7, -24], [-3, -36], [2, -40], [6, -30], [10, 0]], '#9c5a32') + g.p([[-8, -1], [-6, -24], [-2, -35], [2, -38], [3, -1]], '#c47a45') + g.c(4, -20, 1.6, '#9c5a32');
}
export function spinifex(x, y, s) {
  // A spiky, rounded tussock of desert grass.
  const g = S(x, y, s); let o = shadow(x, y + 2, 14 * s) + g.dome(0, 0, 13, 8, '#a8a04a');
  for (const a of [-60, -35, -12, 12, 35, 60]) o += g.rr(-0.9, -14, 1.8, 14, 0.9, a % 2 ? '#c2b85a' : '#d6cc6e', a, 0, 0);
  return o;
}
export function desertOak(x, y, s) {
  // A tall, narrow desert oak with a wispy grey-green crown.
  const g = S(x, y, s);
  return shadow(x, y + 2, 16 * s) + g.r(-2.5, -46, 5, 46, 2, '#4a3426') + g.r(0, -46, 2, 46, 1, '#5e4532')
    + g.e(0, -56, 11, 16, '#5f7f5a') + g.e(-2, -58, 8, 12, '#7f9f78') + g.e(5, -50, 5, 7, '#5f7f5a');
}
export function windpump(x, y, s) {
  // An outback windpump: a lattice tower, a bladed wheel and a tail vane, beside a round water tank.
  const g = S(x, y, s); let o = shadow(x, y + 2, 28 * s);
  o += g.r(18, -18, 22, 18, 3, '#7f8a94') + g.r(18, -20, 22, 6, 3, STONE2);
  o += g.rr(-9, -62, 2.4, 62, 1, '#6f7882', 8, -8, 0) + g.rr(6.6, -62, 2.4, 62, 1, '#6f7882', -8, 8, 0);
  for (const dy of [-14, -30, -46]) o += g.r(-7 + dy * -0.06, dy, 14 + dy * 0.12, 2, 1, '#6f7882');
  for (let k = 0; k < 12; k++) o += g.rr(-1.2, -82, 2.4, 14, 1, k % 2 ? STONE2 : '#e6ebef', k * 30, 0, -68);
  return o + g.c(0, -68, 3.4, '#5d646d') + g.p([[2, -70], [22, -74], [22, -62]], '#c8552f');
}

/* ---- 17. Clocktower, 18. Aurora Fjord, 19. Starlit Observatory, 20. The Lantern Kiln ---- */
const SLATE = '#5d6b84', SLATE_D = '#46536b', SLATE_L = '#8493ad', BRASS = '#d9a437', BRASS_D = '#a8741a', BRASS_L = '#f2cd6a';
export function oldClockTower(x, y, s) {
  // A tall hill-town clock tower: stone base and shaft, a clock stage with a cornice, and a pointed slate roof.
  const g = S(x, y, s), STN = '#c9b79a', STD = '#9a8666', STL = '#e3d5b8';
  return shadow(x, y + 3, 30 * s) + g.r(-22, -26, 44, 29, 3, STD) + g.r(-22, -28, 44, 28, 3, STN) + g.r(-18, -24, 10, 3, 1.5, STL)
    + g.r(-14, -98, 28, 74, 3, STD) + g.r(-14, -100, 28, 74, 3, STN) + g.r(6, -100, 8, 74, 3, '#b3a283') + g.r(-10, -96, 4, 40, 2, STL)
    + g.r(-5, -78, 10, 20, 5, '#46536b') + g.r(-3, -76, 6, 16, 3, '#2f3a52')
    + g.r(-20, -104, 40, 6, 2, STD) + g.r(-18, -140, 36, 38, 3, STD) + g.r(-18, -142, 36, 38, 3, STN) + g.r(8, -142, 10, 38, 3, '#b3a283')
    + g.c(0, -121, 14, '#8a5a3c') + g.c(0, -121, 12, '#fff6dc')
    + [0, 90, 180, 270].map((a) => g.rr(-1, -131, 2, 4, 1, '#3a2a12', a, 0, -121)).join('')
    + g.l(0, -121, 0, -130, 2, '#3a2a12') + g.l(0, -121, 6, -118, 2, '#3a2a12') + g.c(0, -121, 2, '#3a2a12')
    + g.r(-22, -146, 44, 6, 2, STD) + g.p([[-24, -143], [0, -198], [24, -143]], SLATE_D) + g.p([[-24, -146], [0, -201], [24, -146]], SLATE) + g.p([[-2, -198], [0, -201], [24, -146], [14, -146]], SLATE_D)
    + g.p([[-17, -150], [-1, -190], [-5, -150]], SLATE_L) + g.l(0, -201, 0, -214, 2, BRASS_D) + g.c(0, -215, 3.6, BRASS) + g.c(-1, -216, 1.4, BRASS_L);
}
export function cog(x, y, s) {
  // A big brass gear standing on its edge, with ten teeth, four spokes and a hub.
  const g = S(x, y, s), teeth = (dy, c) => Array.from({ length: 10 }, (_, k) => g.rr(-3.6, -48 + dy, 7.2, 9, 1.6, c, k * 36, 0, -22 + dy)).join('');
  return shadow(x, y + 3, 24 * s) + teeth(2, BRASS_D) + g.c(0, -20, 19.5, BRASS_D) + teeth(0, BRASS) + g.c(0, -22, 19.5, BRASS)
    + g.c(0, -22, 13, BRASS_D) + g.c(0, -22, 11.2, '#8a5a3c') + [0, 45, 90, 135].map((a) => g.rr(-1.6, -33, 3.2, 22, 1.2, BRASS_L, a, 0, -22)).join('')
    + g.c(0, -22, 5, BRASS_D) + g.c(0, -22.5, 3.6, BRASS_L) + g.r(-14, -37, 8, 3, 1.5, BRASS_L, 0.9);
}
export function townhouse(x, y, s, c = '#f0d9a8') {
  // A narrow gabled townhouse with a slate roof, a chimney and a round attic window.
  const g = S(x, y, s), d = shade(c, 0.2);
  return shadow(x, y + 3, 24 * s) + g.r(7, -100, 9, 26, 1.5, '#9a5a3a') + g.r(5, -103, 13, 5, 1.5, '#7a4228')
    + g.r(-17, -58, 34, 61, 3, d) + g.r(-17, -60, 34, 61, 3, c) + g.r(6, -60, 11, 61, 3, d) + g.r(-17, -32, 34, 3, 1.5, d)
    + g.p([[-23, -57], [0, -94], [23, -57]], SLATE_D) + g.p([[-23, -60], [0, -97], [23, -60]], SLATE) + g.p([[0, -97], [23, -60], [12, -60]], SLATE_D)
    + g.c(0, -72, 4.6, '#fff6dc') + g.c(0, -72, 3.2, '#8fd8f5')
    + g.r(-12, -50, 8, 11, 2, '#8fd8f5') + g.r(2, -50, 8, 11, 2, '#8fd8f5') + g.r(-12, -27, 8, 10, 2, '#8fd8f5') + g.r(2, -27, 8, 10, 2, '#8fd8f5')
    + g.r(-13, -52, 10, 2.5, 1, '#fff6dc') + g.r(1, -52, 10, 2.5, 1, '#fff6dc') + g.r(-5, -16, 10, 19, 5, '#8a5a3c') + g.r(-3, -13, 2.5, 14, 1, WOOD2);
}
export function snowPine(x, y, s) {
  // A tall night pine in four tiers, each capped with its own layer of snow.
  const g = S(x, y, s); let o = shadow(x, y + 2, 20 * s) + g.r(-3, -12, 6, 13, 2, '#5a3a28');
  [[24, -8, -36, '#1d5456'], [19, -28, -54, '#236260'], [14, -46, -72, '#2a716b'], [9, -62, -88, '#318078']].forEach(([w, b, t, col]) => {
    const y1 = t + (b - t) * 0.5;
    o += g.p([[-w, b], [0, t], [w, b]], col) + g.p([[0, t], [w, b], [w * 0.4, b]], shade(col, 0.2)) + g.p([[0, t], [w * 0.58, y1], [w * 0.3, y1 - 2.5], [0, y1 + 2.5], [-w * 0.3, y1 - 2.5], [-w * 0.58, y1]], '#ffffff');
  });
  return o;
}
export function redHut(x, y, s) {
  // A red Nordic fishing hut on stilts, with a snow-capped roof and one lit window.
  const g = S(x, y, s);
  return shadow(x, y + 2, 30 * s) + [-18, -8, 5, 15].map((dx) => g.r(dx, -16, 3.4, 18, 1.2, '#4a3426')).join('') + g.r(-4, -9, 3, 3, 1, '#4a3426') + g.r(-27, -19, 54, 6, 2, '#3f2b1e') + g.r(-27, -21, 54, 5, 2, '#7a4d31')
    + g.r(-22, -46, 44, 27, 2, '#8f2a22') + g.r(-22, -48, 44, 27, 2, '#c8402f') + g.r(8, -48, 14, 27, 2, '#a8322a') + g.r(-22, -48, 3.4, 27, 1.2, '#fff6dc') + g.r(18.6, -48, 3.4, 27, 1.2, '#fff6dc')
    + g.r(-14, -40, 10, 11, 2, '#ffe08a') + g.r(-14, -35.5, 10, 1.6, 0.8, '#c8402f') + g.r(4, -40, 10, 19, 3, '#5a3a28')
    + g.p([[-30, -44], [0, -72], [30, -44]], '#262c38') + g.p([[-30, -47], [0, -75], [30, -47]], '#3a4252')
    + g.p([[-27, -48], [0, -75], [27, -48], [21, -49], [12, -45], [0, -50], [-12, -45], [-21, -49]], '#ffffff');
}
export function iceFloe(x, y, s) {
  // A slab of drifting sea ice with a small ridge on top. No ground shadow: it floats.
  const g = S(x, y, s);
  return g.p([[-36, 2], [-28, -6], [-8, -9], [16, -7], [33, -2], [36, 4], [12, 9], [-24, 8]], '#8fb6d2') + g.p([[-34, -1], [-26, -9], [-8, -12], [16, -10], [31, -5], [34, 0], [10, 4], [-22, 4]], '#e6f3fb')
    + g.p([[-6, -11], [3, -30], [14, -10]], '#9fc4dd') + g.p([[-6, -11], [3, -30], [-1, -11]], '#f4fafe') + g.r(-24, -8, 20, 3, 1.5, '#ffffff', 0.9);
}
export function snowRock(x, y, s) {
  const g = S(x, y, s);
  return shadow(x, y + 2, 20 * s) + g.p([[-18, 1], [-15, -16], [-4, -23], [10, -20], [19, -6], [17, 2]], '#56627a') + g.p([[-16, 0], [-13, -15], [-3, -21], [6, -18], [4, 0]], '#7d8ba3')
    + g.p([[-15, -14], [-4, -23], [10, -20], [15, -11], [9, -13], [3, -9], [-3, -14], [-9, -10]], '#ffffff');
}
export function observatoryDome(x, y, s) {
  // A white observatory dome with an open slit, on a round drum with a small door.
  const g = S(x, y, s), W1 = '#f6f4fb', W2 = '#b4aecb';
  return shadow(x, y + 3, 36 * s) + g.r(-30, -33, 60, 36, 4, W2) + g.r(-30, -35, 60, 36, 4, W1) + g.r(12, -35, 18, 36, 4, '#d6d1e6') + g.r(-24, -31, 5, 24, 2.5, '#ffffff') + g.r(-5, -17, 10, 18, 5, '#6a70b8') + g.c(-17, -18, 3.4, '#ffe08a')
    + g.r(-34, -40, 68, 7, 3, W2) + g.r(-34, -42, 68, 7, 3, '#ffffff') + g.dome(0, -40, 29, 32, W2) + g.dome(0, -43, 29, 32, W1) + g.p([[8, -43], [16, -65], [26, -49], [28, -43]], '#d6d1e6')
    + g.r(-4.5, -76, 9, 33, 2.5, '#2f3a6e') + g.r(-2, -74, 4, 28, 1.5, '#4a5a9e') + g.r(-21, -66, 5, 14, 2.5, '#ffffff', 0.9) + g.c(0, -77, 3, W2);
}
export function telescope(x, y, s) {
  // A brass telescope on a wooden tripod, angled at the sky.
  const g = S(x, y, s);
  return shadow(x, y + 2, 16 * s) + g.l(0, -22, -13, 0, 2.6, WOOD) + g.l(0, -22, 13, 0, 2.6, WOOD) + g.l(0, -22, 2, 1, 2.6, '#4a3426') + g.c(0, -22, 3, '#3a3f4a')
    + g.rr(-4.6, -46, 9.2, 34, 3, BRASS_D, 38, 0, -22) + g.rr(-4.6, -48, 9.2, 34, 3, BRASS, 38, 0, -22) + g.rr(-1.6, -45, 3, 22, 1.5, BRASS_L, 38, 0, -22) + g.rr(-6, -52, 12, 6, 2, '#3a3f4a', 38, 0, -22) + g.rr(-2.4, -14, 4.8, 6, 2, '#3a3f4a', 38, 0, -22);
}
export function standingStone(x, y, s) {
  const g = S(x, y, s);
  return shadow(x, y + 2, 15 * s) + g.p([[-10, 1], [-12, -30], [-6, -48], [6, -46], [12, -26], [10, 1]], '#4f5a72') + g.p([[-10, 0], [-11, -30], [-5, -47], [3, -46], [2, 0]], '#7d8ba3')
    + g.r(-4, -34, 5, 2.5, 1.2, '#4f5a72') + g.r(-5, -24, 7, 2.5, 1.2, '#4f5a72') + g.dome(0, 1, 13, 6, '#2f6a58') + g.dome(-2, -1, 10, 4.5, '#3f8a6a');
}
export function nightShrub(x, y, s, c = '#2f7a6a') {
  const g = S(x, y, s);
  return bush(x, y, s, c) + g.c(-9, -14, 1.7, '#ffe08a') + g.c(7, -19, 1.7, '#ffe08a') + g.c(13, -10, 1.7, '#ffe08a');
}
export function paperLantern(x, y, s, c = '#e04a3a') {
  // A paper lantern hung from the arm of a wooden post, glowing from the inside.
  const g = S(x, y, s);
  return shadow(x, y + 1, 9 * s) + g.r(-1.8, -62, 3.6, 62, 1.8, WOOD) + g.r(-5, -4, 10, 4, 2, '#4a3426') + g.r(0, -64, 20, 3.4, 1.7, WOOD) + g.l(17, -61, 17, -56, 1.2, '#3a2a12')
    + g.r(11, -57, 12, 3.4, 1.7, '#3a3f4a') + g.e(17, -44, 11, 13, shade(c, 0.3)) + g.e(16, -45, 10, 12.5, c) + g.e(17, -45, 6.5, 9, '#ffb347') + g.e(17, -45, 3.4, 6, '#ffe08a')
    + g.r(7, -45.5, 20, 2, 1, shade(c, 0.3), 0.8) + g.r(11, -33, 12, 3.4, 1.7, '#3a3f4a') + g.l(17, -30, 17, -22, 1.4, '#ffd556') + g.c(17, -21, 2.4, '#ffd556');
}
export function lanternKiln(x, y, s) {
  // The finale centrepiece: a tall tiered kiln tower. Three brick tiers, each with swept plum eaves,
  // glowing arched lantern windows and paper lanterns, under a domed top with a lit finial.
  const g = S(x, y, s), B = '#b4552f', BD = '#8f4226', BL = '#d9764a', R = '#6b3a5e', RD = '#46223f', RL = '#9a6590', GL = '#ffb347', GL2 = '#ffe08a';
  const win = (dx, top, w = 13, h = 24) => g.r(dx, top, w, h, w / 2, '#5b2414') + g.r(dx + 1.4, top + 1.4, w - 2.8, h - 2.8, (w - 2.8) / 2, GL) + g.r(dx + w * 0.3, top + 4, w * 0.4, h - 9, w * 0.2, GL2);
  const lamp = (dx, dy) => g.l(dx, dy, dx, dy + 5, 1.2, '#3a2a12') + g.e(dx, dy + 10, 4.4, 5.4, '#a8322a') + g.e(dx, dy + 9.4, 3.8, 5, '#e04a3a') + g.e(dx, dy + 9.4, 2, 3, GL2);
  const tier = (hw, top, h, wins) => g.r(-hw, top + 4, hw * 2, h, 4, BD) + g.r(-hw, top, hw * 2, h, 4, B) + g.r(hw - 18, top, 18, h, 4, '#9c4a2a') + g.r(-hw + 5, top + 5, 30, 3, 1.5, BL)
    + wins.map((dx) => win(dx, top + h - 36)).join('')
    + g.p([[-hw - 26, top + 3], [-hw - 6, top - 15], [hw + 6, top - 15], [hw + 26, top + 3]], RD) + g.p([[-hw - 26, top], [-hw - 6, top - 18], [hw + 6, top - 18], [hw + 26, top]], R)
    + g.r(-hw + 4, top - 15, hw * 0.6, 3, 1.5, RL) + g.p([[hw + 6, top - 18], [hw + 26, top], [hw + 12, top]], RD) + lamp(-hw - 21, top + 1) + lamp(hw + 21, top + 1) + lamp(0, top + 1);
  return shadow(x, y + 5, 122 * s, 16 * s) + g.r(-108, -14, 216, 18, 6, BD) + g.r(-108, -20, 216, 18, 6, '#9c4a2a') + g.r(-98, -16, 40, 3, 1.5, BL)
    + tier(80, -78, 58, [-62, -40, 40, 62]) + g.r(-15, -54, 30, 38, 15, '#5b2414') + g.r(-11, -50, 22, 34, 11, GL) + g.r(-6, -44, 12, 28, 6, GL2)
    + tier(62, -140, 50, [-42, -20, 8, 30]) + tier(46, -198, 46, [-26, -6, 13]) + g.r(-30, -232, 60, 20, 4, BD) + g.r(-30, -236, 60, 20, 4, B)
    + g.dome(0, -216, 34, 40, BD) + g.dome(0, -220, 34, 40, B) + g.p([[-26, -226], [-18, -248], [-6, -256], [-14, -240], [-20, -226]], BL) + g.r(-9, -272, 18, 26, 3, BD) + g.r(-12, -276, 24, 8, 3, '#5b2414')
    + g.c(0, -286, 9, '#5b2414') + g.c(0, -286, 6.4, GL) + g.c(-1, -287, 3, GL2)
    + banner(x - 98 * s, y - 20 * s, s, TILES[1]) + banner(x + 98 * s, y - 20 * s, s, TILES[3]);
}
