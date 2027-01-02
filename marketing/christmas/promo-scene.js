// Builds the 1920x1080 "Christmas at Glazeway" Play event image over a live
// board. Run in the dev page (localhost) with a level open, at a 1920x1080
// viewport, then screenshot. No text anywhere: Play rejects event images
// with text, logos or app names.
async () => {
  const canvas = document.querySelector('#screen-game canvas');
  // The canvas spans the screen; crop it to the tray (its non-transparent pixels).
  const ratio = canvas.width / canvas.getBoundingClientRect().width;
  const px = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data;
  let x0 = canvas.width, y0 = canvas.height, x1 = 0, y1 = 0;
  for (let y = 0; y < canvas.height; y += 2) {
    for (let x = 0; x < canvas.width; x += 2) {
      if (px[(y * canvas.width + x) * 4 + 3] > 8) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
    }
  }
  const crop = document.createElement('canvas');
  crop.width = x1 - x0 + 4;
  crop.height = y1 - y0 + 4;
  crop.getContext('2d').drawImage(canvas, x0 - 2, y0 - 2, crop.width, crop.height, 0, 0, crop.width, crop.height);
  const rect = { x: x0 / ratio, y: y0 / ratio, width: crop.width / ratio, height: crop.height / ratio };
  const board = crop.toDataURL('image/png');
  const W = 1920;
  const H = 1080;

  // Mountains, as in the Snowy Peaks art: a lit face, a shaded face, a snow cap.
  const mountain = (cx, top, half, base) => {
    const capY = top + (base - top) * 0.3;
    const capHalf = half * 0.3;
    return (
      `<polygon points="${cx - half},${base} ${cx},${top} ${cx + half},${base}" fill="#c3d3ea"/>` +
      `<polygon points="${cx},${top} ${cx + half},${base} ${cx + half * 0.2},${base}" fill="#b3c6e2"/>` +
      `<polygon points="${cx - capHalf},${capY} ${cx},${top} ${cx + capHalf},${capY} ${cx + capHalf * 0.4},${capY - 6} ${cx},${capY + 4} ${cx - capHalf * 0.45},${capY - 5}" fill="#ffffff"/>`
    );
  };
  const bauble = (x, y, r, face, dark) =>
    `<rect x="${x - r * 0.3}" y="${y - r - r * 0.45}" width="${r * 0.6}" height="${r * 0.5}" rx="${r * 0.12}" fill="#d6ac52"/>` +
    `<circle cx="${x}" cy="${y + r * 0.2}" r="${r}" fill="${dark}"/><circle cx="${x}" cy="${y}" r="${r}" fill="${face}"/>` +
    `<ellipse cx="${x - r * 0.35}" cy="${y - r * 0.35}" rx="${r * 0.3}" ry="${r * 0.2}" fill="#ffffff" opacity="0.8"/>`;
  const colours = [
    ['#c8283c', '#8e1a2a'],
    ['#d6ac52', '#9c7a2e'],
    ['#56B4E9', '#3a86b4'],
  ];

  let garland = '';
  const swag = 240;
  for (let i = 0; i <= W / swag; i++) {
    const x0 = i * swag - 40;
    const d = `M${x0} 34 Q${x0 + swag / 2} 104 ${x0 + swag} 34`;
    garland += `<path d="${d}" fill="none" stroke="#1d4f3a" stroke-width="20" stroke-linecap="round" transform="translate(0 4)"/>`;
    garland += `<path d="${d}" fill="none" stroke="#2f7d5a" stroke-width="18" stroke-linecap="round"/>`;
    const [face, dark] = colours[i % 3];
    garland += `<line x1="${x0 + swag / 2}" y1="70" x2="${x0 + swag / 2}" y2="92" stroke="#9c7a2e" stroke-width="2"/>`;
    garland += bauble(x0 + swag / 2, 110, 15, face, dark);
  }
  for (let i = 0; i <= W / swag + 1; i++) {
    const x = i * swag - 40;
    garland += `<ellipse cx="${x - 11}" cy="34" rx="13" ry="8.5" fill="#c8283c"/><ellipse cx="${x + 11}" cy="34" rx="13" ry="8.5" fill="#c8283c"/><circle cx="${x}" cy="35" r="6.5" fill="#a81f32"/>`;
  }

  const scene = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">
    <rect width="${W}" height="${H}" fill="#cfe6f7"/>
    <circle cx="1640" cy="250" r="70" fill="#e6f1fa"/><circle cx="1640" cy="250" r="50" fill="#fff6d6"/>
    ${mountain(150, 300, 260, 640)}${mountain(470, 250, 280, 640)}${mountain(1450, 270, 280, 640)}${mountain(1790, 330, 240, 640)}
    <path d="M0 ${H} L0 600 Q480 560 960 590 Q1440 620 ${W} 570 L${W} ${H} Z" fill="#dbe7f5"/>
    <path d="M0 ${H} L0 690 Q520 640 980 680 Q1460 720 ${W} 660 L${W} ${H} Z" fill="#eef4fb"/>
    <path d="M0 ${H} L0 800 Q600 760 1000 790 Q1450 820 ${W} 780 L${W} ${H} Z" fill="#ffffff"/>
    ${garland}
  </svg>`;

  const layer = document.createElement('div');
  layer.id = 'promo';
  layer.style.cssText = `position:fixed;left:0;top:0;width:${W}px;height:${H}px;z-index:99999;overflow:hidden;background:#cfe6f7`;
  const img = (src, x, y, h, extra = '') =>
    `<img src="${src}" style="position:absolute;left:${x}px;top:${y - h}px;height:${h}px;${extra}">`;
  const shadow = (cx, cy, rx, ry) =>
    `<div style="position:absolute;left:${cx - rx}px;top:${cy - ry}px;width:${rx * 2}px;height:${ry * 2}px;border-radius:50%;background:#2f5d2a;opacity:0.16"></div>`;

  // The board: kept at its rendered size, centred, standing on the snow.
  const bw = rect.width;
  const bh = rect.height;
  const scale = 1.12;
  const bx = W / 2 - (bw * scale) / 2;
  const by = 560 - (bh * scale) / 2;

  layer.innerHTML =
    scene.replace('<svg', '<svg style="position:absolute;left:0;top:0"') +
    // Trees on the far snow, then the near ones.
    img('/depth/xmas-tree.svg', 40, 690, 220) +
    img('/depth/xmas-tree.svg', 250, 640, 150) +
    img('/depth/xmas-tree.svg', 1620, 640, 160) +
    img('/depth/xmas-tree.svg', 1760, 720, 260) +
    shadow(W / 2, by + bh * scale * 0.83, 400, 40) +
    `<img src="${board}" style="position:absolute;left:${bx}px;top:${by}px;width:${bw * scale}px;height:${bh * scale}px">` +
    // Friends: Ginger on the left, Frost and Santa on the right.
    shadow(445, 935, 110, 18) +
    img('/depth/char-gingerbread-side.svg', 340, 950, 330) +
    img('/depth/xmas-present.svg', 560, 955, 120) +
    shadow(1350, 905, 100, 16) +
    img('/depth/char-snowman-side.svg', 1250, 920, 330) +
    shadow(1555, 975, 110, 18) +
    img('/depth/char-santa-side.svg', 1445, 990, 330) +
    img('/depth/xmas-present.svg', 1680, 1000, 110);

  document.body.append(layer);
  await Promise.all([...layer.querySelectorAll('img')].map((i) => i.decode().catch(() => {})));
  return { board: [rect.x, rect.y, bw, bh], placed: [bx, by] };
};
