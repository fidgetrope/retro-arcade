// THE BOBBIT - an original illustrated quest. Own story, characters, text and artwork.
// Flat-colour pictures with black outlines, drawn from polygons by a tiny software rasteriser (no AA, 8 colours),
// a 24-location world, and characters who wander between locations on their own while you play.
// Like the old games, characters stand still while they are on your screen; they appear, vanish and move on.
(() => {
  const A = Arcade;

  // ============================ picture engine ============================
  const W = 256, H = 128;
  const K = { blk:0, blu:1, red:2, mag:3, grn:4, cyn:5, yel:6, wht:7 };
  const { blk, blu, red, mag, grn, cyn, yel, wht } = K;
  const RGB = [[0,0,0],[43,59,214],[214,43,43],[196,43,196],[43,196,43],[43,196,196],[214,214,43],[228,228,228]];
  const LUT = new Uint32Array(8); RGB.forEach((c, i) => { LUT[i] = (255 << 24) | (c[2] << 16) | (c[1] << 8) | c[0]; });

  let B = new Uint8Array(W * H);
  const px = (x, y, c) => { x = Math.round(x); y = Math.round(y); if (x >= 0 && x < W && y >= 0 && y < H) B[y * W + x] = c; };
  const hline = (x0, x1, y, c) => { y = Math.round(y); if (y < 0 || y >= H) return; x0 = Math.max(0, Math.round(x0)); x1 = Math.min(W - 1, Math.round(x1)); for (let x = x0; x <= x1; x++) B[y * W + x] = c; };
  function line(x0, y0, x1, y1, c) {
    x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
    const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1; let e = dx + dy;
    for (let n = 0; n < 2000; n++) { px(x0, y0, c); if (x0 === x1 && y0 === y1) break; const e2 = 2 * e; if (e2 >= dy) { e += dy; x0 += sx; } if (e2 <= dx) { e += dx; y0 += sy; } }
  }
  function fill(p, c) {
    let a = 1e9, b = -1e9; for (const q of p) { if (q[1] < a) a = q[1]; if (q[1] > b) b = q[1]; }
    a = Math.max(0, Math.floor(a)); b = Math.min(H - 1, Math.ceil(b)); const n = p.length;
    for (let y = a; y <= b; y++) {
      const yc = y + 0.5, xs = [];
      for (let i = 0; i < n; i++) { const s = p[i], t = p[(i + 1) % n]; if ((s[1] <= yc && t[1] > yc) || (t[1] <= yc && s[1] > yc)) xs.push(s[0] + (yc - s[1]) / (t[1] - s[1]) * (t[0] - s[0])); }
      xs.sort((m, k) => m - k);
      for (let k = 0; k + 1 < xs.length; k += 2) hline(Math.ceil(xs[k] - 0.5), Math.floor(xs[k + 1] - 0.5), y, c);
    }
  }
  function poly(p, f, o) { if (f != null) fill(p, f); if (o != null) for (let i = 0; i < p.length; i++) { const s = p[i], t = p[(i + 1) % p.length]; line(s[0], s[1], t[0], t[1], o); } }
  function smooth(p, closed, it) {
    for (let k = 0; k < (it || 2); k++) {
      const q = [], n = p.length;
      for (let i = 0; i < (closed ? n : n - 1); i++) { const s = p[i], t = p[(i + 1) % n]; q.push([s[0] * .75 + t[0] * .25, s[1] * .75 + t[1] * .25], [s[0] * .25 + t[0] * .75, s[1] * .25 + t[1] * .75]); }
      if (!closed) { q.unshift(p[0]); q.push(p[n - 1]); }
      p = q;
    }
    return p;
  }
  const rng = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
  function curve(p, c, it) { const q = smooth(p, false, it || 2); for (let i = 0; i < q.length - 1; i++) line(q[i][0], q[i][1], q[i + 1][0], q[i + 1][1], c); }
  const rect = (x, y, w, h, f, o) => poly([[x, y], [x + w, y], [x + w, y + h], [x, y + h]], f, o);
  function lump(cx, cy, rx, ry, n, j, r) { const p = []; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, k = 1 + (r() - .5) * 2 * j; p.push([cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k]); } return p; }
  function ell(cx, cy, rx, ry, f, o) { const p = []; for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2; p.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]); } poly(p, f, o); }
  const bl = (cx, cy, rx, ry, f, o, seed, j) => poly(smooth(lump(cx, cy, rx, ry, 9, j == null ? .18 : j, rng(seed || 1)), true, 2), f, o);
  function thick(x0, y0, x1, y1, w, f, o) { const dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy) || 1, nx = -dy / l * w / 2, ny = dx / l * w / 2; poly([[x0 + nx, y0 + ny], [x1 + nx, y1 + ny], [x1 - nx, y1 - ny], [x0 - nx, y0 - ny]], f, o); }
  // union of organic lumps with one black outline round the whole shape (clouds, foliage, bushes)
  function cluster(list, f, seed) {
    const s = seed || 5;
    list.forEach((q, i) => fill(smooth(lump(q[0], q[1], q[2] + 1.2, q[3] + 1.2, 9, .2, rng(s + i * 13)), true, 2), blk));
    list.forEach((q, i) => fill(smooth(lump(q[0], q[1], q[2], q[3], 9, .2, rng(s + i * 13)), true, 2), f));
  }
  const sky = c => rect(0, 0, W, H, c);
  function ground(y0, c, seed, amp) {
    const r = rng(seed || 9), p = [[-30, H + 5], [-30, y0]];
    for (let x = 0; x <= W + 30; x += 28) p.push([x, y0 + (r() - .5) * (amp == null ? 6 : amp)]);
    p.push([W + 30, H + 5]); poly(smooth(p, true, 1), c, blk);
  }
  function mound(cx, by, rx, ry, f, seed) {
    const r = rng(seed || 3), p = [[cx - rx, by + 8]];
    for (let i = 0; i <= 8; i++) { const a = Math.PI + i / 8 * Math.PI; p.push([cx + Math.cos(a) * rx, by + Math.sin(a) * ry * (1 + (r() - .5) * .3)]); }
    p.push([cx + rx, by + 8]); poly(smooth(p, true, 1), f, blk);
  }
  const cloud = (x, y, s) => cluster([[x, y, 11 * s, 5 * s], [x + 10 * s, y - 3 * s, 9 * s, 6 * s], [x + 20 * s, y, 11 * s, 5 * s]], wht, x);
  function bush(x, y, r, seed, f) { cluster([[x - r * .7, y, r * .8, r * .6], [x + r * .6, y + 1, r * .8, r * .6], [x, y - r * .4, r * .9, r * .7]], f == null ? grn : f, seed); }
  function tree(x, y, h, seed, o) {
    o = o || {}; const r = rng(seed), leaf = o.leaf == null ? grn : o.leaf, bark = o.bark == null ? red : o.bark, w = Math.max(2, h * .09);
    let cx = x; const L = [], R = [];
    for (let i = 0; i <= 5; i++) { const t = i / 5; cx += (r() - .5) * h * .09; const ww = w * (1.5 - t * .7) * (.85 + r() * .3) + (i === 0 ? w * .7 : 0); L.push([cx - ww, y - h * .58 * t]); R.push([cx + ww, y - h * .58 * t]); }
    const tx = cx, ty = y - h * .58;
    for (let k = 0; k < 3; k++) thick(tx, ty + r() * h * .12, tx + (r() - .5) * h * .8, ty - h * (.08 + r() * .25), Math.max(2, w * .8), bark, blk);
    poly(smooth([...L, ...R.reverse()], true, 1), bark, blk);
    const n = o.n || 5, list = [];
    for (let i = 0; i < n; i++) list.push([tx + (r() - .5) * h * .8, ty - h * .16 + (r() - .5) * h * .3, h * (.15 + r() * .1), h * (.12 + r() * .08)]);
    cluster(list, leaf, seed + 3);
    for (let i = 0; i < 6; i++) { const q = list[(r() * n) | 0], lx = q[0] + (r() - .5) * q[2], ly = q[1] + (r() - .5) * q[3]; curve([[lx, ly], [lx + 2, ly + 2], [lx + 4, ly + 1]], blk, 1); }
  }
  function deadTree(x, y, len, ang, w, d, c, seed) {
    const r = rng(seed + d * 7), x2 = x + Math.cos(ang) * len, y2 = y + Math.sin(ang) * len;
    thick(x, y, x2, y2, w, c, blk);
    if (d > 0) { deadTree(x2, y2, len * .72, ang - .5 - r() * .3, w * .7, d - 1, c, seed + 1); deadTree(x2, y2, len * .7, ang + .45 + r() * .3, w * .7, d - 1, c, seed + 2); }
  }
  function house(x, by, w, h, wall, roofC) {
    rect(x, by - h, w, h, wall, blk); poly([[x - 3, by - h], [x + w + 3, by - h], [x + w / 2, by - h - h * .7]], roofC, blk);
    rect(x + w * .42, by - h * .55, w * .16, h * .55, blu, blk); rect(x + w * .12, by - h * .7, w * .2, h * .22, cyn, blk);
    rect(x + w * .68, by - h * .7, w * .2, h * .22, cyn, blk);
  }
  const flame = (x, y, t, s) => {
    const f = Math.sin(t * 13 + x) * 2 * s;
    poly([[x - 5 * s, y], [x - 2 * s, y - 8 * s], [x + f, y - 14 * s - f], [x + 2 * s, y - 8 * s], [x + 5 * s, y]], red, blk);
    poly([[x - 3 * s, y], [x, y - 8 * s - f / 2], [x + 3 * s, y]], yel, null);
  };
  function crescent(x, y, r, skyC) { ell(x, y, r, r, yel, blk); ell(x + r * .55, y - r * .2, r * .85, r * .9, skyC == null ? blk : skyC, null); }
  const spark = (x, y) => { px(x, y, wht); px(x - 1, y, yel); px(x + 1, y, yel); px(x, y - 1, yel); px(x, y + 1, yel); };
  const birdAt = (b, y, t) => { const w = Math.sin(t * 8) * 3; line(b, y + w, b + 3, y + 2, blk); line(b + 3, y + 2, b + 6, y + w, blk); };

  // ============================ scene painters (static) + scenery animation ============================
  const PAINT = {}, ANIM = {};
  const GY = { burrow:118 };                        // ground line for characters
  const tufts = (r, n, y0) => { for (let i = 0; i < n; i++) { const x = r() * W, y = y0 + r() * (H - y0 - 4); line(x, y, x - 1, y - 3, blk); line(x + 2, y, x + 3, y - 3, blk); } };

  PAINT.burrow = d => {
    sky(wht);
    poly([[0, 0], [256, 0], [216, 30], [40, 30]], wht, blk); poly([[0, 0], [40, 30], [40, 86], [0, 128]], wht, blk);
    poly([[256, 0], [216, 30], [216, 86], [256, 128]], wht, blk); rect(40, 30, 176, 56, wht, blk);
    poly([[0, 128], [40, 86], [216, 86], [256, 128]], mag, blk);
    ell(160, 60, 26, 30, wht, blk); ell(160, 60, 21, 25, grn, blk); line(160, 35, 160, 85, blk); line(139, 60, 181, 60, blk); ell(174, 62, 3, 3, yel, blk);
    rect(54, 50, 42, 36, red, blk); for (let y = 56; y < 86; y += 8) line(54, y, 96, y, blk); rect(62, 62, 26, 24, blk, blk); rect(50, 45, 50, 6, yel, blk);
    rect(104, 46, 32, 3, yel, blk); [[106, mag], [114, yel], [122, cyn], [129, red]].forEach(([x, c]) => { rect(x, 38, 6, 8, c, blk); rect(x + 1, 36, 4, 2, wht, blk); });
    ell(150, 112, 40, 9, blu, blk);
    poly([[18, 106], [86, 106], [86, 98], [78, 90], [26, 90], [18, 98]], yel, blk); rect(18, 106, 68, 18, red, blk); rect(48, 102, 8, 9, yel, blk); line(18, 98, 86, 98, blk);
    if (d.won) for (let i = 0; i < 18; i++) { const r = rng(5 + i); ell(26 + r() * 52, 94 + r() * 4, 3, 2, yel, blk); }
  };
  ANIM.burrow = t => { flame(75, 86, t, 1.6); flame(68, 86, t + 1, 1); };

  PAINT.lane = () => {
    sky(cyn); ell(214, 22, 12, 12, yel, blk); cloud(20, 24, 1.2); cloud(110, 14, .9);
    mound(60, 80, 80, 28, grn, 2); mound(220, 82, 70, 24, yel, 4);
    ground(84, grn, 3, 5);
    poly([[118, 84], [138, 84], [196, 128], [56, 128]], red, blk);
    mound(46, 96, 46, 34, grn, 7); ell(54, 94, 10, 12, red, blk); ell(54, 94, 6, 8, yel, null); px(58, 94, blk);
    for (let x = 4; x < 100; x += 20) bush(x, 82, 8, x + 3);
    for (let x = 150; x < 250; x += 22) bush(x, 84, 8, x);
    for (let i = 0; i < 6; i++) rect(196 + i * 10, 96, 4, 22, wht, blk); rect(190, 102, 70, 3, wht, blk); rect(190, 112, 70, 3, wht, blk);
    tree(232, 90, 60, 21); ell(96, 112, 14, 3, blu, blk); ell(150, 120, 10, 2, blu, blk);
    const r = rng(8); for (let i = 0; i < 18; i++) { const x = r() * 256, y = 96 + r() * 28; px(x, y, i % 3 ? yel : mag); px(x + 1, y, i % 3 ? yel : mag); }
  };
  ANIM.lane = t => { cloud(((t * 4) % 330) - 40, 36, .8); birdAt((t * 20) % 300, 50, t); };

  PAINT.green = () => {
    sky(cyn); cloud(150, 16, 1.2); ell(30, 26, 10, 10, yel, blk);
    ground(76, grn, 11, 4);
    house(6, 80, 40, 24, wht, red); house(64, 76, 30, 20, yel, red); house(150, 78, 34, 24, wht, red); house(200, 80, 44, 28, yel, red);
    rect(104, 46, 12, 34, wht, blk); poly([[102, 46], [118, 46], [110, 26]], red, blk);
    poly([[96, 128], [128, 84], [140, 84], [196, 128]], yel, blk);
    ell(124, 100, 20, 8, wht, blk); ell(124, 98, 15, 5, blk, blk); rect(106, 84, 3, 16, red, blk); rect(139, 84, 3, 16, red, blk); poly([[102, 85], [124, 74], [146, 85]], red, blk);
    tree(20, 126, 60, 31); tree(236, 128, 66, 32); bush(60, 118, 10, 4); bush(180, 122, 9, 6);
  };
  ANIM.green = t => { cloud(((t * 3) % 320) - 30, 30, .9); };

  PAINT.inn = () => {
    sky(blu);
    poly([[0, 128], [34, 90], [222, 90], [256, 128]], yel, blk);
    for (let i = 0; i < 9; i++) line(34 + i * 23, 90, i * 32, 128, blk);
    rect(34, 24, 188, 66, blu, blk); line(0, 0, 34, 24, blk); line(256, 0, 222, 24, blk); line(0, 128, 34, 90, blk); line(256, 128, 222, 90, blk);
    for (let x = 34; x < 222; x += 47) rect(x, 24, 4, 66, red, blk); rect(34, 24, 188, 5, red, blk);
    rect(46, 36, 38, 26, cyn, blk); line(65, 36, 65, 62, blk); line(46, 49, 84, 49, blk); crescent(72, 44, 5, cyn);
    rect(154, 48, 52, 42, red, blk); for (let y = 56; y < 90; y += 8) line(154, y, 206, y, blk); rect(164, 62, 32, 28, blk, blk); rect(150, 43, 60, 6, yel, blk); rect(176, 30, 16, 12, wht, blk);
    for (const x of [10, 44]) { rect(x, 70, 28, 36, red, blk); ell(x + 14, 70, 14, 4, red, blk); line(x, 80, x + 28, 80, blk); line(x, 96, x + 28, 96, blk); ell(x + 14, 106, 14, 4, red, blk); }
    rect(94, 88, 70, 5, wht, blk); rect(98, 93, 4, 22, wht, blk); rect(156, 93, 4, 22, wht, blk);
    if (S.item.spoon === 'inn') { rect(124, 84, 12, 2, wht, blk); ell(138, 85, 3, 2, wht, blk); }
    ell(110, 84, 5, 4, mag, blk); rect(112, 76, 2, 5, yel, blk);
  };
  ANIM.inn = t => { flame(185, 90, t, 1.5); flame(176, 90, t + 2, 1); };

  PAINT.orchard = () => {
    sky(cyn); cloud(30, 18, 1.1); ell(220, 20, 10, 10, yel, blk); mound(70, 66, 80, 18, grn, 5); mound(210, 68, 70, 16, grn, 8);
    ground(66, grn, 4, 4);
    for (let row = 0; row < 3; row++) { const y = 84 + row * 20, h = 42 + row * 14; for (let i = 0; i < 4; i++) { const x = 34 + i * 62 + row * 18; tree(x, y, h, 40 + i + row * 9); const r = rng(i + row * 5 + 70); for (let k = 0; k < 6; k++) { const ax = x + (r() - .5) * h * .8, ay = y - h * .65 + (r() - .5) * h * .3; rect(ax, ay, 3, 3, red, blk); } } }
    rect(200, 100, 3, 26, yel, blk); rect(212, 100, 3, 26, yel, blk); for (let y = 104; y < 126; y += 5) line(200, y, 215, y, blk);
    poly([[112, 128], [134, 128], [128, 66], [118, 66]], yel, blk);
  };
  ANIM.orchard = t => { birdAt((t * 15) % 300, 40, t); };

  PAINT.cross = () => {
    sky(blu); crescent(210, 24, 9, blu); const r = rng(3); for (let i = 0; i < 22; i++) px(r() * 256, r() * 48, i % 3 ? wht : yel);
    mound(40, 70, 60, 22, blk, 4); mound(220, 70, 60, 20, blk, 6); ground(70, grn, 12, 5);
    poly([[126, 70], [134, 70], [180, 128], [80, 128]], red, blk); poly([[0, 84], [126, 72], [128, 76], [0, 100]], red, blk); poly([[256, 82], [134, 72], [132, 76], [256, 100]], red, blk);
    rect(122, 40, 7, 82, wht, blk);
    poly([[100, 46], [132, 46], [140, 52], [132, 58], [100, 58]], yel, blk); poly([[150, 64], [122, 64], [114, 70], [122, 76], [150, 76]], yel, blk); poly([[96, 82], [124, 82], [124, 94], [96, 94], [90, 88]], yel, blk);
    for (const [x, y] of [[104, 52], [130, 70], [102, 88]]) line(x, y, x + 12, y, blk);
    tree(24, 108, 56, 51, { leaf: blu, bark: wht }); tree(236, 112, 60, 52, { leaf: blu, bark: wht });
  };
  ANIM.cross = t => { for (let i = 0; i < 4; i++) if (Math.sin(t * 3 + i * 2) > .3) spark(30 + i * 60 + (i * 17) % 20, 14 + i * 9); };

  PAINT.stones = () => {
    sky(blu); crescent(40, 22, 10, blu); const r = rng(14); for (let i = 0; i < 26; i++) px(r() * 256, r() * 50, i % 3 ? wht : cyn);
    mound(128, 78, 150, 26, grn, 9); ground(86, grn, 6, 3);
    const xs = [34, 70, 104, 152, 188, 222], hs = [44, 56, 38, 50, 42, 52];
    xs.forEach((x, i) => { const h = hs[i], rr = rng(60 + i); poly(smooth([[x - 9, 100 + (i % 2) * 6], [x - 7 + (rr() - .5) * 4, 100 - h], [x + 2, 100 - h - 4], [x + 8, 100 - h + 4], [x + 10, 100 + (i % 2) * 6]], true, 1), wht, blk); line(x - 3, 100 - h + 8, x - 2, 100 - h + 18, blk); });
    ell(128, 108, 20, 6, wht, blk); rect(122, 94, 12, 14, wht, blk); ell(128, 94, 15, 5, yel, blk); poly([[128, 94], [140, 94], [134, 86]], blk, blk);
    for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; line(128 + Math.cos(a) * 11, 94 + Math.sin(a) * 3.3, 128 + Math.cos(a) * 14, 94 + Math.sin(a) * 4.2, blk); }
  };
  ANIM.stones = t => { for (let i = 0; i < 12; i++) { const x = (i * 23 + t * 6) % 280 - 10, y = 100 + Math.sin(t + i) * 3 + (i % 3) * 8; px(x, y, wht); px(x + 1, y, wht); px(x + 2, y, wht); } };

  PAINT.marsh = () => {
    sky(cyn); cloud(60, 20, 1.3); cloud(180, 30, 1);
    ground(62, grn, 15, 5);
    [[50, 84, 40, 12], [150, 100, 60, 14], [220, 78, 28, 8], [90, 116, 36, 8]].forEach(([x, y, rx, ry], i) => bl(x, y, rx, ry, blu, blk, 20 + i, .15));
    const r = rng(21); for (let i = 0; i < 22; i++) { const x = r() * 256, y = 70 + r() * 54, hh = 8 + r() * 10; line(x, y, x + (r() - .5) * 3, y - hh, blk); ell(x + 1, y - hh - 1, 1.5, 3, yel, blk); }
    for (const [x, y] of [[62, 82], [150, 98], [190, 110]]) ell(x, y, 4, 2, grn, blk);
    poly([[208, 80], [212, 56], [218, 54], [222, 80]], red, blk); thick(214, 62, 226, 50, 3, red, blk); thick(214, 66, 202, 56, 3, red, blk);
    tree(16, 78, 50, 61, { leaf: grn, bark: wht });
  };
  ANIM.marsh = t => { for (let i = 0; i < 4; i++) { const p = (t * .8 + i * .25) % 1; ell(60 + i * 40, 90 - p * 10 + (i % 2) * 20, 2 - p, 2 - p, null, wht); } };

  PAINT.wood = () => {
    sky(cyn); ground(86, red, 16, 4); poly([[110, 86], [150, 86], [190, 128], [70, 128]], yel, blk);
    for (let i = 0; i < 7; i++) tree(10 + i * 40, 86, 44, 30 + i, { n: 4 });
    tree(34, 110, 80, 71); tree(220, 116, 88, 72); tree(124, 80, 52, 73);
    rect(20, 118, 34, 8, red, blk); ell(20, 122, 4, 4, yel, blk);
    tufts(rng(7), 10, 96);
  };
  ANIM.wood = t => { birdAt((t * 18) % 320, 28, t); };

  PAINT.deep = () => {
    sky(blk); crescent(214, 18, 8, blk); const r = rng(9); for (let i = 0; i < 20; i++) px(r() * 256, r() * 30, wht);
    ground(92, grn, 19, 5);
    for (let i = 0; i < 6; i++) { const x = 8 + i * 48; if (Math.abs(x - 124) > 40) tree(x, 94, 60 + (i % 2) * 14, 80 + i, { leaf: blu, bark: wht, n: 4 }); }
    const tx = 124; poly(smooth([[tx - 34, 124], [tx - 20, 90], [tx - 16, 46], [tx + 14, 46], [tx + 20, 90], [tx + 36, 124]], true, 1), red, blk);
    thick(tx - 14, 50, tx - 46, 26, 9, red, blk); thick(tx + 12, 50, tx + 46, 24, 9, red, blk);
    cluster([[tx - 40, 22, 28, 14], [tx + 40, 20, 30, 14], [tx, 12, 34, 14], [tx - 18, 26, 24, 13], [tx + 20, 24, 24, 13]], blu, 91);
    ell(tx, 82, 9, 15, blk, blk); line(tx - 16, 70, tx - 16, 104, blk); line(tx + 18, 72, tx + 17, 100, blk);
    poly([[40, 128], [60, 128], [56, 110], [48, 110]], mag, blk);
  };
  ANIM.deep = t => { if (Math.sin(t * 4) > .6) { px(124, 80, yel); px(125, 80, yel); px(120, 80, yel); px(121, 80, yel); } };

  PAINT.glade = () => {
    sky(cyn); cloud(150, 18, 1.1); ell(40, 24, 10, 10, yel, blk); ground(80, grn, 22, 5);
    tree(54, 122, 112, 33, { n: 6 }); tree(226, 100, 64, 34); tree(190, 84, 36, 35);
    poly([[88, 36], [102, 36], [95, 62]], yel, blk); for (let y = 42; y < 60; y += 6) line(90 + (y - 42) * .2, y, 100 - (y - 42) * .2, y, blk); line(95, 28, 95, 36, blk);
    const r = rng(23); for (let i = 0; i < 26; i++) { const x = r() * 256, y = 92 + r() * 32; rect(x, y, 2, 2, i % 3 === 0 ? wht : i % 3 === 1 ? yel : mag, null); }
    rect(120, 108, 50, 12, red, blk); ell(120, 114, 4, 6, yel, blk);
  };
  ANIM.glade = t => {
    for (let i = 0; i < (S.f.smoked ? 3 : 8); i++) { const a = t * 3 + i * 1.7; px(95 + Math.cos(a) * (10 + i), 46 + Math.sin(a * 1.3) * (8 + i * .5), blk); px(96 + Math.cos(a) * (10 + i), 46 + Math.sin(a * 1.3) * (8 + i * .5), yel); }
    if (S.f.smoked) for (let i = 0; i < 5; i++) ell(95 + Math.sin(t + i) * 3, 56 - ((t * 8 + i * 6) % 30), 3, 2, null, wht);
  };

  PAINT.camp = () => {
    sky(blk); ground(88, red, 24, 4);
    for (let i = 0; i < 8; i++) tree(10 + i * 36, 92, 54 + (i % 3) * 10, 100 + i, { leaf: grn, bark: wht, n: 4 });
    ell(176, 98, 22, 5, blk, blk);
    thick(160, 112, 170, 92, 3, blk, blk); thick(194, 112, 184, 92, 3, blk, blk); thick(177, 114, 177, 92, 3, blk, blk);
    poly(smooth([[158, 80], [196, 80], [200, 100], [190, 110], [164, 110], [154, 100]], true, 1), blk, wht); ell(177, 80, 19, 4, blk, wht);
    line(164, 88, 172, 84, wht); thick(100, 124, 140, 118, 6, yel, blk); thick(210, 124, 240, 118, 6, red, blk);
    rect(206, 100, 10, 3, wht, blk); ell(222, 104, 3, 3, wht, blk);
  };
  ANIM.camp = t => { flame(172, 112, t, 1.2); flame(184, 112, t + 1.7, 1.2); for (let i = 0; i < 4; i++) ell(177 + Math.sin(t * 2 + i) * 4, 70 - ((t * 9 + i * 7) % 26), 3, 2, null, wht); };

  PAINT.river = d => {
    sky(cyn); cloud(30, 18, 1.1); cloud(170, 26, 1.3); mound(40, 52, 50, 14, grn, 5); mound(220, 52, 50, 14, grn, 7);
    ground(48, grn, 26, 4);
    poly(smooth([[-20, 54], [60, 58], [128, 52], [200, 60], [280, 54], [280, 100], [200, 94], [130, 104], [60, 96], [-20, 100]], true, 1), blu, blk);
    const r = rng(2); for (let i = 0; i < 24; i++) { const x = r() * 256, y = 62 + r() * 32; line(x, y, x + 8, y, wht); }
    ground(100, grn, 27, 4); rect(28, 56, 12, 46, wht, blk); ell(34, 56, 6, 2, wht, blk); rect(216, 56, 12, 46, wht, blk); ell(222, 56, 6, 2, wht, blk);
    const q = rng(4); for (let i = 0; i < 16; i++) { const x = q() * 256, y = 108 + q() * 16; rect(x, y, 2, 2, i % 2 ? yel : wht, null); }
    tree(18, 112, 46, 41, { n: 4 });
    if (d.bridge) { for (let x = 40; x <= 216; x += 3) { const sag = Math.sin((x - 40) / 176 * Math.PI) * 14; px(x, 62 + sag, blk); px(x, 63 + sag, yel); px(x, 64 + sag, blk); if (x % 12 === 0) thick(x, 63 + sag, x, 70 + sag, 3, yel, blk); } thick(36, 60, 36, 68, 2, yel, blk); thick(222, 60, 222, 68, 2, yel, blk); }
    else { rect(28, 78, 18, 10, wht, blk); rect(210, 78, 18, 10, wht, blk); thick(40, 66, 52, 76, 3, red, blk); }
  };
  ANIM.river = t => { for (let i = 0; i < 10; i++) { const x = (i * 29 + t * 18) % 200 + 40, y = 66 + (i * 7) % 28; line(x, y, x + 5, y, cyn); } };

  PAINT.hills = () => {
    sky(blu); ell(40, 22, 10, 10, yel, blk); cloud(130, 18, 1); cloud(200, 30, 1.4);
    mound(60, 70, 100, 30, yel, 1); mound(200, 74, 90, 28, yel, 2); mound(130, 92, 140, 26, grn, 3);
    ground(100, grn, 28, 4); poly([[110, 100], [124, 100], [166, 128], [60, 128]], red, blk);
    mound(224, 126, 44, 34, yel, 6); poly(smooth([[206, 126], [208, 108], [224, 98], [240, 108], [242, 126]], true, 1), blk, blk);
    for (let i = 0; i < 3; i++) deadTree(40 + i * 8, 104, 10, -Math.PI / 2 + (i - 1) * .3, 2, 2, blk, 9);
    const r = rng(31); for (let i = 0; i < 22; i++) { const x = r() * 256, y = 100 + r() * 26; px(x, y, mag); px(x + 1, y, mag); }
  };
  ANIM.hills = t => { birdAt((t * 14) % 300, 40, t); cloud(((t * 2.5) % 330) - 40, 12, .8); };

  PAINT.spring = () => {
    sky(cyn); mound(30, 60, 50, 20, grn, 4); mound(230, 62, 50, 22, grn, 5); ground(70, grn, 32, 4);
    poly(smooth([[78, 128], [70, 80], [86, 40], [120, 28], [160, 40], [176, 80], [166, 128]], true, 1), wht, blk);
    line(90, 60, 98, 76, blk); line(150, 50, 140, 70, blk); line(110, 44, 118, 56, blk);
    poly(smooth([[116, 62], [124, 62], [130, 100], [138, 128], [100, 128], [112, 100]], true, 1), cyn, blk);
    bl(120, 118, 42, 8, blu, blk, 8, .08);
    for (const x of [30, 52, 196, 220]) { thick(x, 120, x - 6, 96, 3, grn, blk); thick(x, 120, x + 4, 94, 3, grn, blk); thick(x, 120, x + 12, 104, 3, grn, blk); }
  };
  ANIM.spring = t => { for (let i = 0; i < 6; i++) px(121 + Math.sin(i) * 3, 66 + ((t * 30 + i * 12) % 56), wht); for (let i = 0; i < 16; i++) px((i * 29 + t * 5) % 256, 40 + (i * 11) % 70 + Math.sin(t + i) * 2, wht); };

  PAINT.giants = () => {
    sky(blu); ell(220, 20, 10, 10, yel, blk); cloud(40, 20, 1.2); ground(70, yel, 34, 5);
    [[52, 98, 40, 34], [132, 92, 48, 40], [208, 100, 36, 30]].forEach(([x, y, rx, ry], i) => {
      bl(x, y, rx, ry, wht, blk, 70 + i, .1); bl(x, y - ry * .8, rx * .7, ry * .35, grn, blk, 75 + i, .15);
      line(x - rx * .4, y - 4, x - rx * .15, y - 2, blk); line(x + rx * .15, y - 2, x + rx * .4, y - 4, blk);
      poly([[x, y - 2], [x - 4, y + 8], [x + 4, y + 8]], null, blk); curve([[x - 10, y + 16], [x, y + 20], [x + 10, y + 16]], blk, 1);
    });
    const r = rng(5); for (let i = 0; i < 18; i++) { const x = r() * 256, y = 112 + r() * 14; line(x, y, x - 1, y - 3, blk); }
    for (let i = 0; i < 3; i++) { const x = [52, 132, 208][i] + 26, y = [58, 44, 62][i]; line(x, y, x + 4, y, wht); line(x + 4, y, x, y + 4, wht); line(x, y + 4, x + 4, y + 4, wht); }
  };
  ANIM.giants = t => { cloud(((t * 2) % 330) - 40, 30, .7); };

  PAINT.track = () => {
    sky(cyn); cloud(30, 18, 1.2);
    poly(smooth([[10, 90], [70, 40], [128, 10], [170, 40], [250, 92]], true, 1), blu, blk); poly([[108, 24], [128, 10], [148, 28], [136, 24], [128, 32], [118, 24]], wht, blk);
    poly(smooth([[130, 88], [190, 56], [226, 30], [256, 60], [256, 96]], true, 1), wht, blk);
    ground(100, grn, 36, 6); poly([[120, 100], [136, 100], [190, 128], [50, 128]], red, blk);
    tree(24, 112, 50, 44, { n: 4 }); thick(200, 110, 206, 84, 3, wht, blk); ell(206, 84, 3, 3, wht, blk);
    for (let i = 0; i < 4; i++) { const x = 200 + i * 12; poly([[x, 126], [x + 4, 112], [x + 8, 126]], grn, blk); }
  };
  ANIM.track = t => { birdAt((t * 12) % 300, 20, t); birdAt((t * 12 + 60) % 300, 28, t + 1); };

  PAINT.postern = d => {
    sky(blu); ell(40, 22, 10, 10, yel, blk);
    poly([[0, 128], [0, 30], [60, 18], [256, 24], [256, 128]], wht, blk);
    for (let y = 34; y < 128; y += 14) { line(0, y, 256, y, blk); for (let x = (y / 14 % 2) * 12; x < 256; x += 24) line(x, y, x, y + 14, blk); }
    ground(116, grn, 37, 3);
    poly(smooth([[88, 118], [88, 62], [104, 42], [152, 42], [168, 62], [168, 118]], true, 1), blk, blk);
    if (d.postern) { poly(smooth([[96, 118], [96, 64], [108, 50], [148, 50], [160, 64], [160, 118]], true, 1), blk, null); for (let i = 0; i < 5; i++) rect(112 + i * 6, 56, 3, 60, yel, null); }
    else { poly(smooth([[94, 116], [94, 64], [108, 48], [148, 48], [162, 64], [162, 116]], true, 1), blu, blk); for (const y of [64, 84, 104]) line(94, y, 162, y, blk); line(128, 48, 128, 116, blk); ell(116, 90, 3, 3, yel, blk); ell(140, 90, 3, 3, yel, blk); rect(124, 78, 8, 12, yel, blk); }
    deadTree(30, 118, 20, -Math.PI / 2, 4, 3, blk, 12); deadTree(226, 118, 18, -Math.PI / 2 - .1, 4, 3, blk, 17);
  };
  ANIM.postern = t => { if (S.f.postern) for (let i = 0; i < 5; i++) if (Math.sin(t * 6 + i * 2) > 0) px(114 + i * 6, 70 + (i * 13) % 40, wht); };

  PAINT.stair = () => {
    sky(blk);
    for (let i = 0; i < 9; i++) ell(128, 66, 118 - i * 12, 62 - i * 6, i % 2 ? blk : red, i % 2 ? red : blk);
    for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; line(128 + Math.cos(a) * 10, 66 + Math.sin(a) * 6, 128 + Math.cos(a) * 118, 66 + Math.sin(a) * 62, blk); }
    ell(128, 66, 8, 5, blk, yel);
    poly([[60, 128], [90, 98], [166, 98], [196, 128]], yel, blk); for (let i = 0; i < 5; i++) line(66 + i * 5, 122 - i * 5, 190 - i * 5, 122 - i * 5, blk);
  };
  ANIM.stair = t => { for (let i = 0; i < 6; i++) if (Math.sin(t * 5 + i * 3) > .3) spark(30 + i * 38, 20 + (i * 17) % 60); };

  PAINT.cave = () => {
    sky(blk);
    for (let i = 0; i < 7; i++) { const x = 10 + i * 40, hh = 22 + (i * 13) % 20; poly([[x - 10, -4], [x + 10, -4], [x, hh]], i % 2 ? wht : red, blk); }
    for (let i = 0; i < 6; i++) { const x = 20 + i * 44, hh = 16 + (i * 11) % 18; poly([[x - 12, 132], [x + 12, 132], [x, 128 - hh]], i % 2 ? red : wht, blk); }
    for (let i = 0; i < 7; i++) ell(190, 68, 56 - i * 8, 44 - i * 6, i % 2 ? blk : grn, blk);
    ell(190, 68, 6, 4, blk, blk);
    poly([[30, 128], [38, 104], [46, 104], [50, 128]], grn, blk); ell(42, 98, 5, 5, wht, blk);     // you, Pip
  };
  ANIM.cave = t => { const f = Math.sin(t * 9) * 1; for (let i = 5; i >= 1; i--) ell(60, 80, i * 9 + f, i * 7 + f, null, i % 2 ? yel : null); ell(60, 82, 4, 6, yel, blk); rect(58, 74, 4, 3, wht, blk); };

  PAINT.den = () => {
    sky(blu); ground(100, red, 38, 3);
    for (let i = 0; i < 5; i++) { const x = 14 + i * 52; poly([[x - 8, -2], [x + 8, -2], [x, 20 + (i * 7) % 12]], wht, blk); }
    mound(184, 112, 54, 40, yel, 5); const r = rng(6); for (let i = 0; i < 30; i++) { const x = 140 + r() * 90, y = 82 + r() * 30; rect(x, y, 3, 2, i % 3 ? wht : mag, blk); }
    thick(24, 112, 60, 106, 5, wht, blk); ell(22, 112, 4, 4, wht, blk); ell(62, 106, 4, 4, wht, blk); ell(90, 116, 6, 5, wht, blk); rect(88, 114, 2, 2, blk, null); rect(92, 114, 2, 2, blk, null);
    poly([[100, 110], [120, 100], [140, 110]], red, blk); rect(106, 110, 28, 6, blk, blk);
  };
  ANIM.den = t => { flame(122, 112, t, 1.1); for (let i = 0; i < 3; i++) if (Math.sin(t * 5 + i * 4) > .4) spark(160 + i * 26, 88 + (i * 9) % 12); };

  PAINT.gate = d => {
    rect(0, 0, 256, 128, wht, blk); for (let y = 16; y < 128; y += 16) line(0, y, 256, y, blk); for (let y = 0; y < 128; y += 16) for (let x = (y / 16 % 2) * 16; x < 256; x += 32) line(x, y, x, y + 16, blk);
    poly(smooth([[60, 128], [50, 40], [80, 10], [176, 10], [206, 40], [196, 128]], true, 1), wht, blk);
    ell(104, 44, 14, 10, wht, blk); ell(152, 44, 14, 10, wht, blk); ell(106, 45, 6, 6, blu, blk); ell(150, 45, 6, 6, blu, blk); px(106, 45, blk); px(150, 45, blk);
    line(88, 28, 116, 34, blk); line(168, 28, 140, 34, blk); poly([[128, 46], [120, 72], [136, 72]], null, blk);
    if (d.gate) { poly(smooth([[100, 128], [100, 86], [112, 76], [144, 76], [156, 86], [156, 128]], true, 1), blk, blk); rect(106, 90, 44, 38, yel, null); for (let i = 0; i < 5; i++) line(108 + i * 9, 90, 108 + i * 9, 128, blk); curve([[92, 80], [128, 70], [164, 80]], blk, 1); }
    else { poly(smooth([[94, 78], [128, 88], [162, 78], [150, 98], [128, 104], [106, 98]], true, 1), blk, blk); for (let x = 104; x < 154; x += 8) { rect(x, 82 + Math.abs(x - 128) * .1, 5, 6, wht, blk); rect(x + 3, 96 - Math.abs(x - 128) * .1, 5, 5, wht, blk); } }
    rect(14, 40, 6, 50, blk, blk); rect(236, 40, 6, 50, blk, blk); rect(8, 32, 18, 8, blu, blk); rect(230, 32, 18, 8, blu, blk);
  };
  ANIM.gate = t => { flame(17, 32, t, 1.1); flame(239, 32, t + 1, 1.1); };

  PAINT.ante = () => {
    rect(0, 0, 256, 100, wht, blk); poly([[0, 128], [0, 100], [256, 100], [256, 128]], red, blk);
    for (let i = 0; i < 3; i++) { const x = 36 + i * 52; poly(smooth([[x - 14, 100], [x - 14, 44], [x, 24], [x + 14, 44], [x + 14, 100]], true, 1), blk, blk); rect(x - 17, 98, 34, 5, wht, blk); }
    poly([[0, 0], [256, 0], [256, 18], [0, 18]], blk, blk); for (let x = 6; x < 256; x += 22) line(x, 0, x + 6, 18, wht);
    mound(226, 118, 44, 34, yel, 3); const r = rng(8); for (let i = 0; i < 14; i++) rect(190 + r() * 66, 96 + r() * 22, 3, 2, i % 2 ? wht : yel, blk);
    poly([[100, 128], [110, 100], [150, 100], [160, 128]], yel, blk);
    ell(190, 52, 12, 12, cyn, blk); line(190, 40, 190, 64, blk); line(178, 52, 202, 52, blk);
  };
  ANIM.ante = t => { for (let i = 0; i < 3; i++) { const a = t * 1.6 + i * 2.2; birdAt(128 + Math.cos(a) * 80 - 3, 40 + Math.sin(a * 1.7) * 12, t + i); } for (let i = 0; i < 3; i++) if (Math.sin(t * 4 + i * 2) > .5) spark(200 + i * 22, 104 + i * 4); };

  PAINT.hall = d => {
    sky(blk);
    if (d.fled) poly(smooth([[130, -4], [190, -4], [180, 18], [140, 18]], true, 1), cyn, blk);
    for (let i = 0; i < 9; i++) { const x = 4 + i * 30; if (d.fled && x > 120 && x < 190) continue; poly([[x - 12, -4], [x + 12, -4], [x, 14 + (i * 9) % 22]], i % 2 ? blu : red, blk); }
    mound(128, 128, 150, 68, yel, 3);
    const r = rng(7); for (let i = 0; i < 70; i++) { const x = 20 + r() * 216, y = 76 + r() * 50; ell(x, y, 3, 1.5, i % 3 ? yel : wht, blk); }
    for (let i = 0; i < 8; i++) { const x = 30 + r() * 190, y = 90 + r() * 30; px(x, y, red); px(x + 1, y, mag); }
    if (!d.fled) {                                          // the dragon, asleep and still
      poly(smooth([[210, 100], [236, 98], [250, 82], [248, 108], [214, 112]], true, 1), red, blk);
      for (const wx of [118, 160]) { poly([[wx, 70], [wx - 16, 22], [wx + 4, 34], [wx + 14, 14], [wx + 24, 36], [wx + 40, 24], [wx + 30, 74]], mag, blk); line(wx + 14, 14, wx + 14, 70, blk); }
      bl(150, 96, 66, 28, red, blk, 4, .05); poly([[104, 108], [196, 108], [188, 118], [112, 118]], yel, blk); for (let x = 112; x < 190; x += 8) line(x, 108, x, 118, blk);
      poly(smooth([[100, 90], [92, 66], [74, 58], [58, 66], [56, 80], [80, 90]], true, 1), red, blk); poly([[56, 70], [38, 78], [40, 86], [60, 86]], red, blk);
      line(66, 66, 74, 66, blk); thick(84, 58, 90, 46, 4, wht, blk); thick(72, 56, 74, 44, 4, wht, blk);
      for (let i = 0; i < 12; i++) poly([[96 + i * 8, 76 - (i % 3)], [100 + i * 8, 66 - (i % 3)], [104 + i * 8, 76 - (i % 3)]], wht, blk);
    }
  };
  ANIM.hall = t => {
    if (S.f.fled) { for (let i = 0; i < 6; i++) if (Math.sin(t * 3 + i * 2) > .2) spark(60 + i * 30, 90 + (i * 13) % 30); return; }
    if (S.over && !S.win) for (let i = 0; i < 44; i++) { const x = 40 - i, h = 3 + i * .5; rect(x, 80 - h / 2, 1, h, i % 6 < 3 ? yel : red, null); if (i % 6 < 3 && Math.sin(t * 20 + i) > 0) px(x, 80 - h / 2, wht); }
    else for (let i = 0; i < 4; i++) ell(40 - i * 3 + Math.sin(t * 2 + i) * 2, 70 - ((t * 10 + i * 8) % 40), 3, 2, null, wht);   // smoke from the nostrils
  };

  // ============================ characters (still while on screen, like the old games) ============================
  const CH = {
    wendle(x, y) {
      thick(x + 12, y - 2, x + 12, y - 46, 3, yel, blk);
      poly([[x - 11, y], [x - 6, y - 28], [x + 6, y - 28], [x + 11, y]], blu, blk); line(x, y - 26, x, y - 4, blk);
      ell(x, y - 33, 6, 6, wht, blk); poly([[x - 5, y - 31], [x + 5, y - 31], [x, y - 16]], wht, blk); px(x - 2, y - 34, blk); px(x + 2, y - 34, blk);
      poly([[x - 10, y - 38], [x + 10, y - 38], [x + 2, y - 60]], blu, blk); rect(x - 11, y - 39, 22, 3, blu, blk); px(x - 1, y - 48, yel);
    },
    grim(x, y) {
      ell(x - 12, y - 24, 11, 12, yel, blk); for (let i = 0; i < 3; i++) ell(x - 20 + i * 8, y - 38, 3, 4, wht, blk); line(x - 12, y - 30, x - 12, y - 16, blk);
      poly([[x - 7, y], [x - 5, y - 26], [x + 7, y - 26], [x + 9, y]], grn, blk); rect(x - 4, y - 8, 4, 8, red, blk); rect(x + 2, y - 8, 4, 8, red, blk);
      ell(x + 1, y - 32, 6, 6, wht, blk); poly([[x - 6, y - 36], [x + 7, y - 36], [x + 9, y - 44], [x - 3, y - 42]], red, blk); px(x + 3, y - 33, blk);
    },
    mudge(x, y) {
      poly([[x - 7, y], [x - 4, y - 14], [x + 4, y - 14], [x + 7, y]], mag, blk); ell(x, y - 18, 6, 5, mag, blk);
      poly([[x - 6, y - 20], [x - 11, y - 28], [x - 3, y - 22]], mag, blk); poly([[x + 6, y - 20], [x + 11, y - 28], [x + 3, y - 22]], mag, blk);
      ell(x - 2, y - 19, 2, 2, yel, blk); ell(x + 3, y - 19, 2, 2, yel, blk);
    },
    snivel(x, y) {
      poly([[x - 6, y], [x - 4, y - 16], [x + 4, y - 16], [x + 7, y]], grn, blk); ell(x, y - 20, 6, 5, grn, blk);
      poly([[x - 1, y - 20], [x + 12, y - 17], [x + 1, y - 17]], grn, blk); ell(x - 2, y - 22, 2, 2, yel, blk);
      poly([[x - 6, y - 23], [x - 12, y - 30], [x - 2, y - 25]], grn, blk);
    },
    host(x, y) {
      ell(x, y - 18, 14, 16, wht, blk); ell(x, y - 40, 7, 7, wht, blk); poly([[x - 7, y - 44], [x + 7, y - 44], [x + 5, y - 52], [x - 5, y - 52]], red, blk);
      rect(x - 10, y - 18, 20, 14, blu, blk); px(x - 2, y - 41, blk); px(x + 2, y - 41, blk); curve([[x - 3, y - 37], [x, y - 35], [x + 3, y - 37]], blk, 1);
      rect(x + 12, y - 24, 8, 9, yel, blk);
    },
    ogre(x, y) {
      const fed = S.f.ogreFed;
      bl(x, y - 26, 24, 26, grn, blk, 3, .06); ell(x, y - 56, 13, 12, grn, blk); poly([[x - 24, y - 12], [x + 24, y - 12], [x + 18, y], [x - 18, y]], red, blk);
      line(x - 7, y - 58, x - 3, y - 56, blk); line(x + 3, y - 56, x + 7, y - 58, blk); curve([[x - 6, y - 49], [x, y - 46], [x + 6, y - 49]], blk, 1);
      poly([[x - 10, y - 66], [x - 8, y - 74], [x - 4, y - 66]], wht, blk); poly([[x + 4, y - 66], [x + 8, y - 74], [x + 10, y - 66]], wht, blk);
      if (!fed) { thick(x - 16, y - 30, x - 14, y - 12, 3, yel, blk); ell(x - 15, y - 10, 4, 3, yel, blk); } else rect(x - 4, y - 44, 8, 3, yel, null);
      for (let i = 0; i < 2; i++) { const zx = x + 18 + i * 8, zy = y - 74 - i * 6; line(zx, zy, zx + 4, zy, wht); line(zx + 4, zy, zx, zy + 4, wht); line(zx, zy + 4, zx + 4, zy + 4, wht); }
    },
    wolf(x, y, asleep, s) {
      if (asleep) { bl(x, y - 6, 14, 7, wht, blk, x, .05); ell(x + 11 * s, y - 5, 5, 4, wht, blk); px(x + 12 * s, y - 6, blk); curve([[x - 10 * s, y - 4], [x - 18 * s, y - 8], [x - 16 * s, y - 2]], blk, 1); line(x + 8, y - 16, x + 12, y - 16, cyn); return; }
      poly([[x - 14, y - 10], [x + 8, y - 12], [x + 12, y - 8], [x + 10, y - 3], [x - 14, y - 3]], wht, blk);
      for (const lx of [-12, -5, 4, 10]) thick(x + lx * s, y - 4, x + lx * s, y + 2, 3, wht, blk);
      poly([[x + 8 * s, y - 14], [x + 18 * s, y - 14], [x + 22 * s, y - 8], [x + 10 * s, y - 7]], wht, blk); poly([[x + 10 * s, y - 14], [x + 12 * s, y - 20], [x + 14 * s, y - 14]], wht, blk);
      px(x + 15 * s, y - 11, yel); px(x + 16 * s, y - 11, yel); curve([[x - 14, y - 9], [x - 20, y - 12], [x - 22, y - 8]], blk, 1);
    },
    wolves(x, y) { const a = S.f.fed; CH.wolf(x - 18, y, a, 1); CH.wolf(x + 14, y + 4, a, -1); CH.wolf(x + 40, y - 2, a, 1); }
  };

  // ============================ the world ============================
  const SHORT = { NORTH:'N', SOUTH:'S', EAST:'E', WEST:'W', IN:'IN', OUT:'OUT', UP:'UP', DOWN:'DN' };

  const ITEMS = {
    bread:{ n:'BREAD', d:'A crusty loaf, still a little warm.', take:'You tuck a crusty loaf under your arm.' },
    lantern:{ n:'LANTERN', d:'A brass lantern with a good flame and a wire handle.', take:'A brass lantern, lit and ready.' },
    flask:{ n:'FLASK', d:() => S.f.flask === 'cold' ? 'A tin flask full of ice-cold spring water.' : S.f.flask === 'warm' ? 'A tin flask of lukewarm well water.' : 'A small tin flask. Empty.', take:'A small tin flask.' },
    apple1:{ n:'APPLE', d:'A rosy apple.', take:'You pick a rosy apple.' }, apple2:{ n:'APPLE', d:'A rosy apple.', take:'You pick a rosy apple.' }, apple3:{ n:'APPLE', d:'A rosy apple.', take:'You pick a rosy apple.' },
    spoon:{ n:'SPOON', d:'A fine silver spoon, polished bright. Something shiny to somebody.', take:'You slip the silver spoon into your pocket. (Barnaby pretends not to notice.)' },
    rope:{ n:'ROPE', d:'A long coil of strong old rope.', take:'You take the rope.' }, rope2:{ n:'ROPE', d:'A long coil of strong rope.', take:'You take the rope.' },
    honey:{ n:'HONEY', d:'A dripping golden honeycomb.', take:'You scoop up the honeycomb. Sticky!' },
    key:{ n:'KEY', d:'A heavy iron key, as long as your hand.', take:'You lift the key from the ground, soft as a mouse.' },
    gold:{ n:'GOLD', d:'A sack of dragon-gold, heavy and warm.', take:'You haul a sackful of gold onto your back.' }
  };
  const baseId = id => id.replace(/\d$/, '');
  const iname = id => ITEMS[id].n;
  let S = null;
  let ui = { menu:null, prompt:'' };
  const has = i => !!S && Object.keys(S.item).some(k => S.item[k] === 'inv' && baseId(k) === i);

  const NPCS = {
    wendle:{ n:'OLD WENDLE', nice:'Old Wendle', here:() => 'Old Wendle leans on his staff, watching you with twinkling eyes.' },
    grim:{ n:'GRIM THE TINKER', nice:'Grim the tinker', here:() => 'Grim the tinker is here, pots and pans clanking on his back.' },
    wolves:{ n:'WOLVES', nice:'The wolves', here:() => S.f.fed ? 'The wolves doze in a heap, bellies full.' : 'A pack of thin grey wolves prowls here, yellow eyes fixed on you!' },
    mudge:{ n:'MUDGE', nice:'Mudge', here:() => 'A scrawny marsh-sprite called Mudge eyes your pockets.' },
    snivel:{ n:'SNIVEL', nice:'Snivel', here:() => 'A grubby goblin called Snivel scuttles here, sniffing at you.' },
    ogre:{ n:'GRUMBOLD', nice:'Grumbold', here:() => S.f.ogreFed ? 'Grumbold the ogre snores like thunder, honey on his chin.' : 'Grumbold the ogre snores by the cauldron. An iron key dangles from his belt.' },
    host:{ n:'BARNABY', nice:'Barnaby', here:() => 'Barnaby the landlord polishes a mug and hums.' },
    dragon:{ n:'DRAGON', nice:'The dragon', here:() => 'CINDERWYRM the dragon sleeps on a mountain of gold, smoke curling from each nostril.' }
  };
  const draws = { wendle:'wendle', grim:'grim', mudge:'mudge', snivel:'snivel', host:'host', ogre:'ogre', wolves:'wolves' };

  const ROOMS = {
    burrow:{ name:'THE ROUND BURROW', exits:{ OUT:'lane' },
      desc:() => 'Your round green door opens onto a snug hole in the hillside: a crackling fire, a singing kettle, shelves of jam. At the foot of the bed sits your big wooden trunk, ' + (S.f.won ? 'brimming with gold.' : 'empty and waiting.'),
      feats:{ trunk:['TRUNK', () => S.f.won ? 'Your trunk glitters with gold.' : 'Your great oak trunk. Strong, roomy, and empty. Anything precious you bring home belongs in here.'], fire:['FIRE', () => 'The fire crackles happily. A tempting place to stay forever.'] } },
    lane:{ name:'THE MUDDY LANE', exits:{ IN:'burrow', EAST:'green' },
      desc:() => 'Hedgerows, puddles and your front gate. Your hill-burrow is on the left, and the lane runs east towards the village green.',
      feats:{ gate:['GATE', () => 'Your white garden gate. You have never once thought of going through it for an adventure.'] } },
    green:{ name:'THE VILLAGE GREEN', exits:{ WEST:'lane', EAST:'cross', NORTH:'orchard', SOUTH:'inn' },
      desc:() => 'The village green, ringed with cottages and a squat church tower. A stone well stands in the middle. The Sleepy Goose inn is to the south, an orchard lies north, and a road leads east.',
      feats:{ well:['WELL', () => 'A deep stone well with a rusty winch. The water at the bottom looks cool, but not cold.'] } },
    inn:{ name:'THE SLEEPY GOOSE', exits:{ NORTH:'green', OUT:'green' },
      desc:() => 'A low, smoky taproom with barrels, a roaring hearth and a notice board by the window.',
      feats:{ board:['NOTICE BOARD', () => 'WANTED: one small, quiet, clever person to fetch back what the dragon took. Apply to Old Wendle. P.S. The ogre in the wood loves honey. P.P.S. Goblins love shiny things.'], barrels:['BARRELS', () => 'Barrels of ale. You are not here for those.'] } },
    orchard:{ name:'THE ORCHARD', exits:{ SOUTH:'green' },
      desc:() => 'Rows of old apple trees, bent with fruit. Wasps drone lazily in the sun.',
      feats:{ trees:['APPLE TREES', () => 'Heavy with rosy apples. Some have fallen on the grass.'] } },
    cross:{ name:'THE CROSSROADS', exits:{ WEST:'green', NORTH:'wood', EAST:'river', SOUTH:'stones' },
      desc:() => 'Four roads meet beneath a wonky signpost. A fat moon hangs in the dusk. Home lies west, the dark wood north, a wide river east, and an old stone circle south.',
      feats:{ signpost:['SIGNPOST', () => 'WEST: Village Green. NORTH: Whispering Wood. EAST: Slow River & Ashen Mountain. SOUTH: The Standing Stones. Someone has scratched "BEWARE THE ZOGGLING" underneath.'] } },
    stones:{ name:'THE STANDING STONES', exits:{ NORTH:'cross', SOUTH:'marsh' },
      desc:() => 'Tall grey stones loom in a ring under the stars. In the centre stands a stone sundial. A boggy path leads south.',
      feats:{ sundial:['SUNDIAL', () => 'Round its rim is carved: "I HAVE HANDS BUT CANNOT CLAP. I HAVE A FACE BUT CANNOT SMILE. I COUNT THE HOURS AND I NEVER SPEAK." Handy to know.'], stones:['STONES', () => 'Old as the hills, and very quiet.'] } },
    marsh:{ name:'THE STINKING MARSH', exits:{ NORTH:'stones' },
      desc:() => 'Black water, yellow reeds and bubbling mud. Something slithers in the reeds. There is no way on but back north.',
      feats:{ reeds:['REEDS', () => 'Tall reeds rustle, though there is no wind.'] } },
    wood:{ name:'THE WHISPERING WOOD', exits:{ SOUTH:'cross', NORTH:'deep', EAST:'glade' },
      desc:() => 'Tall trees crowd close and whisper. A yellow path leads north into the deep wood, and a sunlit track goes east.', feats:{} },
    deep:{ name:'THE DEEP WOOD', exits:{ SOUTH:'wood', EAST:'camp' },
      desc:() => 'Dark, close and silent. A vast hollow oak fills the clearing, and a path leads east towards a smell of smoke.',
      feats:{ oak:['HOLLOW OAK', () => {
        if (S.item.rope === 'oak') { if (S.npc.wolves === 'deep' && !S.f.fed) return 'Wolves are prowling right here. Not a chance with them around!'; S.item.rope = 'deep'; return 'You reach into the hollow and find a long coil of strong rope!'; }
        return 'A vast hollow oak. Nothing more inside.'; }] } },
    glade:{ name:'THE BEE GLADE', exits:{ WEST:'wood' },
      desc:() => 'A sunny glade full of flowers. A fat beehive hangs from a high branch, buzzing angrily.',
      feats:{ hive:['BEEHIVE', () => S.f.smoked ? 'The bees are drowsy with smoke.' : 'A swarm of angry bees. They would sting anyone who came close. Smoke would calm them.'] } },
    camp:{ name:'THE OGRE\'S CAMP', exits:{ WEST:'deep' },
      desc:() => 'A grim camp. A great black cauldron bubbles over a fire, with bones scattered around it.',
      feats:{ cauldron:['CAULDRON', () => 'A stew of something stringy. Its owner, Grumbold the ogre, has a very sweet tooth.'] } },
    river:{ name:'THE SLOW RIVER', exits:{ WEST:'cross', EAST:{ to:'hills', guard:() => S.f.bridge ? true : 'The river is far too wide and deep to swim.' } },
      desc:() => S.f.bridge ? 'Your rope bridge sways across the brown river between the two stone posts. Not pretty, but it holds.' : 'A wide brown river. The old bridge has fallen, leaving one tall stone post on each bank. The far side lies east.',
      feats:{ river:['RIVER', () => 'Wide, brown and slow. Far too wide to jump.'], posts:['STONE POSTS', () => S.f.bridge ? 'The rope is wound round both posts.' : 'Two weathered posts, one on each bank. Something could be tied between them.'] } },
    hills:{ name:'THE WINDY HILLS', exits:{ WEST:'river', NORTH:'spring', EAST:'giants', SOUTH:{ to:'cave', guard:() => has('lantern') ? true : 'It is pitch black inside the cave. You would need a light.' } },
      desc:() => 'Open moorland and a keening wind. A path runs north to a misty hollow, east to some huge boulders, and a black cave mouth gapes to the south.', feats:{} },
    spring:{ name:'THE MISTY SPRING', exits:{ SOUTH:'hills' },
      desc:() => 'A spring bubbles from a white rock, the water so cold that mist rolls off it.',
      feats:{ spring:['SPRING', () => 'Crystal-clear, ice-cold water.'] } },
    giants:{ name:'THE SLEEPING GIANTS', exits:{ WEST:'hills', EAST:'track' },
      desc:() => 'Three boulders the size of cottages... which turn out to have faces. Boulder-giants, fast asleep and snoring. Tiptoe past!',
      feats:{ giants:['GIANTS', () => 'Their snores shake the heather. Best not to wake them.'] } },
    track:{ name:'THE MOUNTAIN TRACK', exits:{ WEST:'giants', NORTH:'postern' },
      desc:() => 'A stony track climbs towards Ashen Mountain, black against the sky. It winds north to the mountain\'s foot.', feats:{} },
    postern:{ name:'THE POSTERN DOOR', exits:{ SOUTH:'track', IN:{ to:'stair', guard:() => S.f.postern ? true : 'The little iron door is locked tight.' } },
      desc:() => S.f.postern ? 'A small iron door in the mountain wall stands open on a dark stair.' : 'At the mountain\'s foot, a small iron door is set into the rock, with a keyhole the size of your finger.',
      feats:{ door:['IRON DOOR', () => S.f.postern ? 'Open.' : 'Locked. It needs a big key.'] } },
    stair:{ name:'THE WINDING STAIR', exits:{ OUT:'postern', UP:{ to:'ante', guard:() => has('lantern') ? true : 'You cannot climb in total darkness.' } },
      desc:() => 'A narrow, winding stair spirals up into the mountain, lit only by your lantern. Warm air breathes down from above.', feats:{} },
    cave:{ name:'THE ECHOING CAVE', exits:{ NORTH:'hills', EAST:'den' },
      desc:() => 'Your lantern throws wobbling shadows over stalactites. Water drips somewhere. A tunnel leads east.', feats:{} },
    den:{ name:'SNIVEL\'S DEN', exits:{ WEST:'cave', EAST:{ to:'gate', guard:() => S.npc.snivel === 'den' ? 'Snivel scuttles across the tunnel, blocking it. "Shinies! Snivel wants shinies!"' : true } },
      desc:() => 'A low den heaped with junk and bones. A tunnel continues east.', feats:{ junk:['JUNK HEAP', () => 'Rubbish, mostly. All of it precious to Snivel.'] } },
    gate:{ name:'THE TALKING GATE', exits:{ WEST:'den', EAST:{ to:'ante', guard:() => S.f.gate ? true : 'The gate stays shut.' } },
      desc:() => S.f.gate ? 'The stone face grins and its mouth swings wide, showing the way east.' : 'A gate carved like a grumpy face fills the tunnel. Its stone eyes follow you.',
      feats:{ gate:['STONE GATE', () => { if (S.f.gate) return 'It is open.'; ui.menu = { v:'riddle' }; ui.prompt = 'WHAT AM I?'; return '"I HAVE HANDS BUT CANNOT CLAP. I HAVE A FACE BUT CANNOT SMILE. I COUNT THE HOURS AND I NEVER SPEAK. What am I?"'; }] } },
    ante:{ name:'THE ANTECHAMBER', exits:{ WEST:{ to:'gate', guard:() => S.f.gate ? true : 'The gate is shut tight from this side.' }, DOWN:'stair', EAST:'hall' },
      desc:() => 'A vast vaulted chamber, its black arches glittering with gold-dust. Bats flit overhead. Gold glints through an archway to the east. Warm, dry air stinks of smoke.', feats:{} },
    hall:{ name:'THE HALL OF GOLD', exits:{ WEST:'ante' },
      desc:() => S.f.fled ? 'The hall is empty, the dragon gone. A gaping hole in the roof lets in the stars. Gold glitters everywhere.' : 'A vast cavern, carpeted knee-deep in gold. On the biggest heap lies Cinderwyrm the dragon, red as a forge, smoke curling from each nostril.',
      feats:{ heap:['GOLD HEAP', () => S.f.fled ? 'More gold than you could ever carry.' : 'A mountain of coins. The dragon sleeps on top of it.'] } }
  };

  // ============================ game ============================
  function mount(el) {
    const KEY = 'arcade.bobbit.save2';
    try { localStorage.removeItem('arcade.bobbit.save'); } catch (e) {}
    const fresh = () => ({
      loc:'burrow', score:0, moves:0, over:false, win:false, log:[], seed:12345, f:{},
      item:{ bread:'burrow', lantern:'burrow', flask:'burrow', apple1:'orchard', apple2:'orchard', apple3:'orchard', spoon:'inn', rope:'oak', rope2:'grim', honey:'hive', key:'ogre', gold:'hall' },
      npc:{ wendle:'lane', grim:'cross', wolves:'wood', mudge:'marsh', snivel:'den', ogre:'camp', host:'inn', dragon:'hall' }
    });
    S = fresh();
    let resumed = false;
    try { const sv = JSON.parse(localStorage.getItem(KEY) || 'null'); if (sv && sv.loc && sv.item && !sv.over) { S = sv; resumed = true; } } catch (e) {}
    ui = { menu:null, prompt:'' };
    const persist = () => { try { if (S.over) localStorage.removeItem(KEY); else localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} };
    const rnd = () => { S.seed = (S.seed * 16807) % 2147483647; return S.seed / 2147483647; };
    const say = t => S.log.push(t);
    const pts = (n, msg) => { S.score += n; say(msg + '  (+' + n + ')'); };
    const inv = () => Object.keys(S.item).filter(k => S.item[k] === 'inv');
    const here = () => Object.keys(S.item).filter(k => S.item[k] === S.loc);
    const npcsHere = () => Object.keys(S.npc).filter(n => S.npc[n] === S.loc);

    function describe() {
      const r = ROOMS[S.loc], out = [r.desc()], vi = here();
      if (vi.length) out.push('You can see: ' + vi.map(iname).join(', ') + '.');
      for (const n of npcsHere()) out.push(NPCS[n].here());
      out.push('EXITS: ' + Object.keys(r.exits).join(', '));
      return out;
    }
    const dirTo = (a, b) => { const e = ROOMS[a].exits; for (const d in e) if ((typeof e[d] === 'string' ? e[d] : e[d].to) === b) return d; return null; };
    const adj = (room, set) => Object.values(ROOMS[room].exits).map(e => typeof e === 'string' ? e : e.to).filter(r => set.includes(r));

    // ---- the world moves on: everyone wanders about while you act ----
    function mover(id, set, chance) {
      if (rnd() >= chance) return;
      const from = S.npc[id], opts = adj(from, set); if (!opts.length) return;
      const to = opts[(rnd() * opts.length) | 0]; S.npc[id] = to;
      const nice = NPCS[id].nice;
      if (to === S.loc) { const d = dirTo(S.loc, from); say(nice + (id === 'wolves' ? ' pad in from the ' : ' arrives from the ') + (d ? d.toLowerCase() : 'path') + '.'); }
      else if (from === S.loc) { const d = dirTo(S.loc, to); say(nice + (id === 'wolves' ? ' slink off ' : ' wanders off ') + (d ? d.toLowerCase() : 'away') + '.'); }
    }
    function tick() {
      S.moves++;
      if (!S.f.fed) mover('wolves', ['wood', 'deep', 'glade'], .3);
      if (S.f.talked) mover('wendle', ['lane', 'green', 'cross', 'inn', 'orchard'], .22);
      mover('grim', ['green', 'cross', 'stones', 'inn'], .2);
      mover('mudge', ['marsh', 'stones', 'cross'], .28);
      if (!S.f.snivelGone) mover('snivel', ['den', 'cave'], .4);
      if (S.npc.wolves === S.loc && !S.f.fed) {                           // wolves are a menace until fed
        S.f.wolfT = (S.f.wolfT || 0) + 1;
        if (S.f.wolfT >= 3) { S.f.wolfT = 0; say('The wolves lunge! You scramble backwards down the path, heart pounding.'); S.loc = 'cross'; }
      } else S.f.wolfT = 0;
      if (S.npc.mudge === S.loc && !S.f.stolen && !S.f.mudgeHas && S.moves > 12) {      // Mudge pinches things
        const c = inv().filter(k => k !== 'gold');
        if (c.length && rnd() < .5) { const k = c[(rnd() * c.length) | 0]; S.item[k] = 'mudge'; S.f.stolen = k; say('Quick as a flash, Mudge snatches your ' + iname(k) + ' and scampers into the reeds! "Swap me for something and I\'ll give it back!"'); S.npc.mudge = ['marsh', 'stones'][(rnd() * 2) | 0]; }
      }
      if (S.loc === 'hall' && !S.f.fled) {                                 // the dragon wakes if you dawdle
        S.f.dt = (S.f.dt || 0) + 1;
        if (S.f.dt === 5) say('Cinderwyrm\'s nostrils flare. One yellow eyelid twitches...');
        if (S.f.dt >= 8) { finish(false, 'Cinderwyrm yawns, opens one great yellow eye, and sees a very small burglar. FWOOOSH. You are toast.'); return; }
      }
      if (rnd() < .1) { const amb = { burrow:'The kettle sings.', lane:'A blackbird sings in the hedge.', green:'Church bells chime somewhere.', cross:'An owl hoots in the dusk.', wood:'Leaves whisper. Something rustles.', deep:'A twig snaps in the dark.', hills:'The wind moans over the heather.', cave:'Drip... drip... drip...', river:'A fish plops in the river.', hall:'The dragon\'s breathing rumbles like distant thunder.' }; if (amb[S.loc]) say(amb[S.loc]); }
    }

    function finish(win, msg) {
      S.over = true; S.win = win; S.log = [];
      if (win) {
        S.score += 30; const bonus = Math.max(0, 200 - S.moves); S.score += bonus;
        say(msg); say('Old Wendle arrives, beaming, and a crowd of neighbours cheer you home as the hero of the village.');
        say('THE END. Deposit +30, speed bonus +' + bonus + '. FINAL SCORE: ' + S.score);
      } else { say(msg); say('THE END. FINAL SCORE: ' + S.score); }
      A.hiSet('burglar', Math.max(A.hiGet('burglar'), S.score));
      ui.menu = null; render();
    }

    // ---- actions ----
    function go(dir) {
      const r = ROOMS[S.loc], e = r.exits[dir], to = typeof e === 'string' ? e : e.to;
      if (e.guard) { const g = e.guard(); if (g !== true) { S.log = [g]; return render(); } }
      S.loc = to; S.log = []; ui.menu = null;
      tick(); if (S.over) return;
      const ev = S.log.slice(); S.log = ev.concat(describe()); render();
    }
    function timed(fn) { S.log = []; ui.menu = null; fn(); if (S.over) return; tick(); if (!S.over) render(); }
    function take(id) {
      if (id === 'gold' && !S.f.fled) return finish(false, 'You grab at the gold. The dragon opens one yellow eye. FWOOOSH. You are toast.');
      if (S.item[id] === 'ogre') { S.loc = 'deep'; say('Grumbold\'s eye snaps open. "WHO TOUCH KEY?" A hand like a ham swats you clean out of the camp! You land, dizzy, back in the deep wood.'); return; }
      S.item[id] = 'inv'; say(ITEMS[id].take);
      if (id === 'gold') pts(20, 'You have the treasure!');
    }
    function drop(id) { S.item[id] = S.loc; say('Dropped.'); }
    function useOn(it, tg) {
      const b = baseId(it);
      if (tg === 'wolves') {
        if (b === 'bread' && !S.f.fed) { S.item[it] = 'gone'; S.f.fed = 1; return pts(10, 'The wolves fall on the loaf and bolt it down, then flop in a happy heap.'); }
        if (b === 'honey' && !S.f.fed) { S.item[it] = 'gone'; S.f.fed = 1; return pts(10, 'The wolves lick the honeycomb clean, then curl up in a sticky, sleepy heap.'); }
        return say(S.f.fed ? 'The wolves are quite content.' : 'The wolves ignore it, still eyeing YOU.');
      }
      if ((tg === 'river' || tg === 'posts') && b === 'rope' && S.loc === 'river') { if (S.f.bridge) return say('The bridge is already built.'); S.item[it] = 'gone'; S.f.bridge = 1; return pts(15, 'You loop the rope round both posts, haul and knot. A swaying rope bridge!'); }
      if (b === 'flask') {
        if (tg === 'spring') { if (S.f.flask === 'cold') return say('It is already full of icy water.'); const first = !S.f.coldOnce; S.f.flask = 'cold'; S.f.coldOnce = 1; return first ? pts(10, 'You fill the flask. The water is freezing and your fingers ache.') : say('You top up the flask with ice-cold water.'); }
        if (tg === 'well') { S.f.flask = 'warm'; return say('You lower the flask and haul up some water. Lukewarm, at best.'); }
        if (tg === 'dragon') {
          if (S.f.flask === 'cold') { S.f.fled = 1; S.f.flask = null; S.npc.dragon = null; return pts(30, 'SPLASH! Steam hisses, the dragon shrieks, and Cinderwyrm bursts up through the roof in a cloud of steam, never to return.'); }
          if (S.f.flask === 'warm') { S.f.flask = null; S.f.dt = (S.f.dt || 0) + 3; return say('You splash the dragon with lukewarm water. It snorts, steams a little, and goes on sleeping, but stirring now. You need COLD water!'); }
          return say('The flask is empty.');
        }
      }
      if (b === 'lantern' && tg === 'hive') { if (S.f.smoked) return say('The bees are already drowsy.'); S.f.smoked = 1; S.item.honey = 'glade'; return pts(10, 'You wave the smoking lantern under the hive. The bees drift into a stupor and a heavy honeycomb thumps to the ground.'); }
      if (tg === 'ogre') {
        if (b === 'honey') { if (S.f.ogreFed) return say('He is already stuffed.'); S.item[it] = 'gone'; S.f.ogreFed = 1; S.item.key = 'camp'; return pts(15, 'Grumbold sniffs, wakes, grabs the honeycomb and slurps it down with a happy grunt. Then his chin hits his chest and he snores like a sawmill. The iron key has slipped from his belt onto the ground.'); }
        if (b === 'bread' || b === 'apple') return say('Grumbold mumbles in his sleep about sweet things, "honey, honey".');
      }
      if (b === 'key' && tg === 'door') { if (S.loc !== 'postern') return say('There is no lock here.'); if (S.f.postern) return say('It is already open.'); S.f.postern = 1; return pts(15, 'The big key turns with a groan. The little iron door swings open on a dark stair.'); }
      if (b === 'apple' && tg === 'grim') {
        S.item[it] = 'gone';
        if (S.item.rope2 === 'grim') { S.item.rope2 = 'inv'; return pts(5, 'Grim crunches the apple happily and hands you a coil of rope. "Fair swap, little friend!"'); }
        return say('Grim crunches the apple. "Thanks, friend."');
      }
      if (b === 'spoon' && tg === 'snivel') { S.item[it] = 'gone'; S.f.snivelGone = 1; S.npc.snivel = null; return pts(10, 'Snivel gasps, snatches the spoon and cackles. "Shiny, shiny!" He scampers off into the dark, and the tunnel east is clear.'); }
      if (tg === 'mudge') {
        if (S.f.stolen && it !== S.f.stolen) { const s = S.f.stolen; S.item[s] = 'inv'; S.item[it] = 'mudge'; S.f.stolen = null; S.f.mudgeHas = it; return say('Mudge grins and snatches the ' + iname(it) + '. "A swap! Fair is fair." He hands you back your ' + iname(s) + ' and scampers off, happy for good.'); }
        return say('Mudge shakes his head. "Not yet, not yet. I only swap things I have pinched."');
      }
      if (b === 'gold' && tg === 'trunk') { if (S.loc !== 'burrow') return say('There is no trunk here.'); S.item[it] = 'gone'; S.f.won = 1; return finish(true, 'You heave the dragon\'s gold into your trunk and slam the lid. Home at last!'); }
      if (NPCS[tg]) return say(NPCS[tg].nice + ' politely declines.');
      say('Nothing happens.');
    }
    function talk(n) {
      if (n === 'wendle') {
        if (!S.f.talked) { S.f.talked = 1; say('"Pip Burrowby!" says Wendle. "Cinderwyrm the dragon sleeps beneath Ashen Mountain on a heap of stolen gold, and I need a small, quiet, clever someone to take it back. Bring it home, put it in your trunk, and the village is saved."'); say('"I cannot give you all the answers, but ask the old stones, the inn, and anyone you meet on the road. Everyone knows a little."'); return; }
        const h = !S.f.bridge ? '"You will need a rope to cross the river. The wolves in the wood guard an old oak, but a tinker might help too."' : !S.f.flask ? '"Cold water, Pip. Dragons hate it. There is a spring in the hills."' : !S.f.fled && !(S.f.gate || S.f.postern) ? '"Two ways into the mountain: the talking gate, or the iron door at its foot. The gate asks a riddle, the door wants a key."' : !S.f.fled ? '"Do not linger near the dragon. Cold water, Pip, cold water!"' : '"Take the gold home and put it in your trunk."';
        return say(h);
      }
      if (n === 'grim') { if (!S.f.grimTalked) { S.f.grimTalked = 1; return say('"Pots! Pans! Rope! I trade rope for apples. Honest! The stones to the south have a riddle on the sundial. Handy for gates, I hear."'); } return say('"A good apple for a good rope. That is my motto."'); }
      if (n === 'host') return say(['"Rumour is the ogre in the deep wood guards an iron key. Sleeps like a log. Loves honey, they say."', '"Mind the marsh. Mudge swaps what he steals, if you give him something."', '"Goblins go mad for shiny things. Silver especially."'][S.moves % 3]);
      if (n === 'wolves') return say(S.f.fed ? 'The wolves yawn.' : 'The wolves snarl. They are hungry.');
      if (n === 'mudge') return say('Mudge giggles. "Nice things in your pockets! If I pinch one, swap me something and I give it back. Fair is fair."');
      if (n === 'snivel') return say('"Shinies! Snivel wants shinies! Silver ones! Nothing else will do!"');
      if (n === 'ogre') return say(S.f.ogreFed ? 'Zzzzz...' : 'Grumbold mumbles in his sleep: "Honey... sweet honey..."');
      if (n === 'dragon') return say('Cinderwyrm only snores. Don\'t wake it!');
    }
    function examine(kind, id) {
      if (kind === 'feat') say(ROOMS[S.loc].feats[id][1]());
      else if (kind === 'item') { const d = ITEMS[id].d; say(typeof d === 'function' ? d() : d); }
      else if (kind === 'npc') { say(NPCS[id].here()); if (id === 'ogre' && !S.f.ogreFed) say('He is deeply asleep, but a light sleeper where his key is concerned.'); }
    }

    // ---- screen ----
    const cache = {};
    let timer = null;
    const sig = () => [S.loc, S.f.bridge, S.f.fled, S.f.postern, S.f.gate, S.f.won, S.item.spoon === 'inn'].join('|');
    function frame() {
      const cv = el.querySelector('#advpic'); if (!cv || !el.isConnected || !el.offsetParent) return;
      const t = performance.now() / 1000, key = sig(); let c = cache[S.loc];
      if (!c || c.key !== key) {                                          // static background, painted once and cached
        B = new Uint8Array(W * H);
        const d = { bridge:S.f.bridge, fled:S.f.fled, postern:S.f.postern, gate:S.f.gate, won:S.f.won };
        if (PAINT[S.loc]) PAINT[S.loc](d); c = { key, buf:B }; cache[S.loc] = c;
      }
      B = c.buf.slice();
      if (ANIM[S.loc]) ANIM[S.loc](t);                                    // scenery life: fire, water, clouds, birds
      const gy = GY[S.loc] || 112, list = npcsHere().filter(n => draws[n]), slots = [60, 130, 196];
      list.forEach((n, i) => {                                            // characters stand still
        let x = slots[i % 3], y = gy;
        if (n === 'ogre') { x = 62; y = 112; } else if (n === 'wolves') { x = 100; } else if (n === 'host') { x = 130; y = 116; } else if (n === 'snivel' && S.loc === 'den') x = 60; else if (n === 'wendle' && list.length === 1) x = 150;
        CH[draws[n]](x, y);
      });
      const ctx = cv.getContext('2d'); if (!cv._img) { cv._img = ctx.createImageData(W, H); cv._u = new Uint32Array(cv._img.data.buffer); }
      const u = cv._u; for (let i = 0; i < W * H; i++) u[i] = LUT[B[i]];
      ctx.putImageData(cv._img, 0, 0);
    }

    function btn(label, fn, cls) { const b = document.createElement('button'); b.type = 'button'; b.textContent = label; if (cls) b.className = cls; b.onclick = fn; return b; }
    function render() {
      persist(); const r = ROOMS[S.loc];
      el.innerHTML = `<div class="advtop"><b>${S.over ? 'THE END' : r.name}</b><span>SCORE ${S.score} &nbsp; MOVES ${S.moves}</span></div>
        <canvas id="advpic" width="${W}" height="${H}"></canvas>
        <div id="advtext"></div>
        <div class="advinv">CARRYING: ${inv().length ? inv().map(iname).join(', ') : 'NOTHING'}</div>
        <div id="advbtns"></div>`;
      const t = el.querySelector('#advtext'), bx = el.querySelector('#advbtns');
      t.innerHTML = S.log.map(x => `<p>${String(x).replace(/</g, '&lt;')}</p>`).join('') + (ui.prompt && ui.menu ? `<p class="pr">${ui.prompt}</p>` : '');
      t.scrollTop = t.scrollHeight;
      frame();
      if (S.over) {
        if (window.League && S.score > 0) bx.appendChild(btn('SAVE TO LEAGUE', () => League.show('little-burglar', 'THE BOBBIT LEAGUE', S.score), 'hi'));
        bx.appendChild(btn('PLAY AGAIN', () => { el.innerHTML = ''; mount(el); }));
        bx.className = 'two'; return;
      }
      const M = ui.menu;
      if (!M) {
        bx.className = '';
        for (const d of Object.keys(r.exits)) bx.appendChild(btn(SHORT[d], () => go(d), 'go'));
        const v = (l, fn) => bx.appendChild(btn(l, fn, 'vb')), pick = (m, p) => { ui.menu = { v:m }; ui.prompt = p; render(); }, msg = m => { S.log = [m]; render(); };
        v('TAKE', () => (here().length || (S.item.key === 'ogre' && S.loc === 'camp')) ? pick('take', 'TAKE WHAT?') : msg('There is nothing here to take.'));
        v('DROP', () => inv().length ? pick('drop', 'DROP WHAT?') : msg('You are carrying nothing.'));
        v('USE', () => inv().length ? pick('use', 'USE WHAT?') : msg('You are carrying nothing.'));
        v('GIVE', () => inv().length ? pick('give', 'GIVE WHAT?') : msg('You are carrying nothing.'));
        v('TALK', () => npcsHere().length ? pick('talk', 'TALK TO WHOM?') : msg('There is nobody here to talk to.'));
        v('EXAMINE', () => pick('exam', 'EXAMINE WHAT?'));
        v('LOOK', () => { S.log = describe(); render(); });
        let sure = false; const nb = btn('NEW GAME', () => { if (!sure) { sure = true; nb.textContent = 'SURE?'; return; } try { localStorage.removeItem(KEY); } catch (e) {} el.innerHTML = ''; mount(el); }, 'vb'); bx.appendChild(nb);
        return;
      }
      bx.className = 'two';
      const choices = [];
      if (M.v === 'take') { here().forEach(i => choices.push([iname(i), () => timed(() => take(i))])); if (S.item.key === 'ogre' && S.loc === 'camp') choices.push(['KEY', () => timed(() => take('key'))]); }
      if (M.v === 'drop') inv().forEach(i => choices.push([iname(i), () => timed(() => drop(i))]));
      if (M.v === 'use' || M.v === 'give') inv().forEach(i => choices.push([iname(i), () => { ui.menu = { v:M.v + '2', item:i }; ui.prompt = (M.v === 'use' ? 'USE ' : 'GIVE ') + iname(i) + (M.v === 'use' ? ' ON WHAT?' : ' TO WHOM?'); render(); }]));
      if (M.v === 'use2' || M.v === 'give2') {
        const it = M.item, add = (n, id) => choices.push([n, () => timed(() => useOn(it, id))]);
        npcsHere().forEach(n => add(NPCS[n].n, n));
        if (M.v === 'use2') { for (const f in r.feats) add(r.feats[f][0], f); inv().filter(k => k !== it).forEach(k => add(iname(k), k)); }
      }
      if (M.v === 'talk') npcsHere().forEach(n => choices.push([NPCS[n].n, () => timed(() => talk(n))]));
      if (M.v === 'exam') {
        for (const f in r.feats) choices.push([r.feats[f][0], () => { S.log = []; ui.menu = null; examine('feat', f); render(); }]);
        here().concat(inv()).forEach(i => choices.push([iname(i), () => { S.log = []; ui.menu = null; examine('item', i); render(); }]));
        npcsHere().forEach(n => choices.push([NPCS[n].n, () => { S.log = []; ui.menu = null; examine('npc', n); render(); }]));
        if (!choices.length) { S.log = ['There is nothing special to examine here.']; ui.menu = null; return render(); }
      }
      if (M.v === 'riddle') ['A CLOCK', 'A CANDLE', 'A RIVER', 'A SHADOW', 'A MOUNTAIN'].forEach(a => choices.push([a, () => { ui.menu = null; S.log = []; S.moves++; if (a === 'A CLOCK') { S.f.gate = 1; pts(15, '"CORRECT," grumbles the gate, and its mouth creaks open.'); } else say('"WRONG," booms the gate. "Think again."'); render(); }]));
      choices.forEach(([l, fn]) => bx.appendChild(btn(l, fn, 'act')));
      bx.appendChild(btn('CANCEL', () => { ui.menu = null; render(); }, 'vb'));
    }

    if (timer) clearInterval(timer);
    timer = setInterval(() => { if (!el.isConnected) { clearInterval(timer); return; } frame(); }, 90);
    const g = A.games.find(x => x.id === 'burglar'); if (g) g.unmount = () => clearInterval(timer);
    A.debug = A.debug || {};
    A.debug.bobbit = { S: () => S, go: r => { S.loc = r; render(); }, render, flags: o => { Object.assign(S.f, o); render(); }, npc: (n, l) => { S.npc[n] = l; render(); } };

    if (resumed) S.log = ['Welcome back! Your adventure was saved.'].concat(describe());
    else S.log = ['Quest: help Old Wendle take back the dragon\'s stolen treasure. Tap a direction to move, or an action and then what to do it to. Progress saves automatically.'].concat(describe());
    render();
  }

  A.games.push({ id:'burglar', lb:'little-burglar', name:'THE BOBBIT', tag:'TEXT QUEST', group:'ADVENTURE', dom:true, mount });
})();
