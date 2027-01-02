// Writes December copies of the Snowy Peaks art with every snowy fir tree
// dressed: a gold star on the tip (the white snow cap made the tip vanish
// against the snow) and a few baubles. Also dresses the Christmas Kiln
// background in place. Run: node scripts/decorate-christmas-trees.mjs
import { readFileSync, writeFileSync } from 'node:fs';

const MARK = '<!-- trees dressed for December -->';
// A tree's top tier, then the three snow caps drawn over its tiers.
const TREE = /<polygon points="([\d.]+),([\d.]+) ([\d.]+),([\d.]+) ([\d.]+),([\d.]+)" fill="#35896a"[^>]*\/>(?:<polygon [^>]*fill="#ffffff"[^>]*\/>){3}/g;
const BAUBLES = [
  ['#c8283c', '#8e1a2a'],
  ['#d6ac52', '#9c7a2e'],
  ['#56B4E9', '#3a86b4'],
];
const f = (n) => Number(n.toFixed(2));

function star(cx, cy, r) {
  const pts = [];
  for (let i = 0; i < 10; i++) {
    const a = ((-90 + i * 36) * Math.PI) / 180;
    const rr = i % 2 === 0 ? r : r * 0.45;
    pts.push(`${f(cx + Math.cos(a) * rr)},${f(cy + Math.sin(a) * rr)}`);
  }
  return `<polygon points="${pts.join(' ')}" fill="#e8bd5a" stroke="#9c7a2e" stroke-width="${f(r * 0.16)}" stroke-linejoin="round"/>`;
}

function bauble(x, y, r, [face, dark]) {
  return (
    `<circle cx="${f(x)}" cy="${f(y + r * 0.45)}" r="${f(r)}" fill="${dark}"/>` +
    `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="${face}"/>` +
    `<circle cx="${f(x - r * 0.35)}" cy="${f(y - r * 0.35)}" r="${f(r * 0.3)}" fill="#ffffff" opacity="0.8"/>`
  );
}

function dress(svg) {
  if (svg.includes(MARK)) return svg;
  let n = 0;
  const out = svg.replace(TREE, (tree, lx, ly, ax, ay, rx) => {
    const apexX = Number(ax);
    const apexY = Number(ay);
    const s = (Number(rx) - Number(lx)) / 2 / 5; // 1 for the usual small tree
    const r = 1.15 * s;
    const pick = (i) => BAUBLES[(n + i) % BAUBLES.length];
    const extras =
      bauble(apexX - 2.4 * s, apexY + 9.6 * s, r, pick(0)) +
      bauble(apexX + 2.8 * s, apexY + 13.2 * s, r, pick(1)) +
      bauble(apexX - 3.4 * s, apexY + 18.6 * s, r, pick(2)) +
      bauble(apexX + 3.8 * s, apexY + 20.4 * s, r, pick(0)) +
      star(apexX, apexY - 0.6 * s, 2.6 * s);
    n++;
    return tree + extras;
  });
  return out.replace('</svg>', `${MARK}</svg>`);
}

const jobs = [
  ['public/maps/chapter-8-map.svg', 'public/maps/chapter-8-map-christmas.svg'],
  ['public/maps/chapter-8-background.svg', 'public/maps/chapter-8-background-christmas.svg'],
  ['public/maps/christmas-background.svg', 'public/maps/christmas-background.svg'],
];
for (const [from, to] of jobs) {
  const svg = readFileSync(from, 'utf8');
  const dressed = dress(svg);
  writeFileSync(to, dressed);
  console.log(`${to}: ${(dressed.match(/fill="#e8bd5a"/g) ?? []).length} trees dressed`);
}
