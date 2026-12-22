// Frostmarch: first build of a turn-based strategy epic. For now, walk the frozen land and look around.
// Original world, map and art. Nothing is drawn from pictures: every feature is a shape, scaled by distance.
// Controls: LEFT/RIGHT turn, fire (or up) walks one league, DOWN shows the map.
(() => {
  const A = Arcade, W = A.W, H = A.H;
  const INK = '#1426b8', SNOW = '#f2f5ff', SKY = '#1426b8';
  const N = 32, SAVE = 'arcade.frostmarch.pos';
  const VIEW_Y = 34, VIEW_H = 178, HORIZON = 112, EYE = 74, UNIT = 92, FOCAL = 112, FAR = 9.5;
  const DIRS = [[0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1]];
  const DNAME = ['NORTH', 'NORTHEAST', 'EAST', 'SOUTHEAST', 'SOUTH', 'SOUTHWEST', 'WEST', 'NORTHWEST'];

  // ---------- the land ----------
  // . plains  M mountains  F forest  d downs  L lake  X frozen wastes (the edge of the world)
  // T tower  C citadel  K keep  V village  S standing stones  R ruin
  const PLACES = [
    ['T', 6, 27, 'TOWER OF EMBERS'], ['C', 16, 28, 'CITADEL OF HALLOWMERE'], ['V', 11, 25, 'THE VILLAGE OF ASHFORD'],
    ['S', 4, 21, 'THE NINE SISTERS'], ['K', 23, 24, 'THE KEEP OF BRAMBLE'], ['V', 20, 20, 'THE VILLAGE OF OTTERBY'],
    ['R', 13, 19, 'THE RUINS OF CALDER'], ['T', 27, 18, 'TOWER OF THE OWL'], ['K', 7, 14, 'THE KEEP OF THORNE'],
    ['C', 24, 12, 'CITADEL OF RAVENSCAR'], ['S', 15, 11, 'THE SLEEPING KING STONES'], ['R', 3, 9, 'THE RUINS OF ELDMOOR'],
    ['V', 19, 8, 'THE VILLAGE OF LAST HEARTH'], ['K', 11, 6, 'THE KEEP OF GRIMWALD'], ['T', 28, 5, 'THE WHITE TOWER'],
    ['C', 16, 2, 'CITADEL OF THE PALE QUEEN']
  ];
  const KIND = { '.': 'THE PLAINS', M: 'THE MOUNTAINS', F: 'THE FOREST', d: 'THE DOWNS', L: 'THE FROZEN MERE', X: 'THE WASTES' };
  const hash = (x, y, k = 0) => { let h = (x * 374761393 + y * 668265263 + k * 1442695041) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

  function buildMap() {
    const m = Array.from({ length: N }, (_, y) => Array.from({ length: N }, (_, x) => (x < 1 || y < 1 || x > N - 2 || y > N - 2) ? 'X' : '.'));
    const set = (x, y, ch) => { if (x > 0 && y > 0 && x < N - 1 && y < N - 1) m[y][x] = ch; };
    const blob = (cx, cy, r, ch) => { for (let y = cy - r; y <= cy + r; y++) for (let x = cx - r; x <= cx + r; x++) if (Math.hypot(x - cx, y - cy) <= r + hash(x, y, 7) * 0.8 - 0.4) set(x, y, ch); };
    const range = pts => { for (let i = 1; i < pts.length; i++) { const [ax, ay] = pts[i - 1], [bx, by] = pts[i], n = Math.max(Math.abs(bx - ax), Math.abs(by - ay));
      for (let s = 0; s <= n; s++) { const x = Math.round(ax + (bx - ax) * s / n), y = Math.round(ay + (by - ay) * s / n); set(x, y, 'M'); if (hash(x, y, 3) < 0.45) set(x, y + 1, 'M'); } } };
    for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++) if (hash(x, y, 1) < 0.07) set(x, y, 'd');
    blob(6, 27, 3, 'F'); blob(25, 27, 3, 'F'); blob(10, 17, 2, 'F'); blob(27, 17, 3, 'F'); blob(5, 4, 3, 'F'); blob(21, 15, 2, 'F');
    blob(17, 23, 1, 'd'); blob(9, 22, 1, 'd'); blob(22, 5, 2, 'd'); blob(9, 11, 1, 'L'); blob(19, 26, 1, 'L'); blob(29, 10, 1, 'L');
    range([[1, 15], [6, 17], [8, 20]]); range([[12, 14], [18, 14], [20, 11]]); range([[25, 8], [30, 8]]);
    range([[8, 2], [13, 4]]); range([[19, 3], [24, 2]]); range([[30, 21], [26, 22]]); range([[2, 30], [2, 24]]);
    for (const [ch, x, y] of PLACES) set(x, y, ch);
    return m;
  }

  // ---------- drawing with hard pixel edges ----------
  function poly(ctx, pts, fill) {                        // scanline fill: no soft edges, so it stays crisp
    if (!fill) return;
    let lo = Infinity, hi = -Infinity; for (const p of pts) { lo = Math.min(lo, p[1]); hi = Math.max(hi, p[1]); }
    ctx.fillStyle = fill;
    for (let y = Math.max(0, Math.floor(lo)); y <= Math.min(H, Math.ceil(hi)); y++) {
      const xs = [], yc = y + 0.5;
      for (let i = 0; i < pts.length; i++) { const [ax, ay] = pts[i], [bx, by] = pts[(i + 1) % pts.length];
        if ((ay <= yc && by > yc) || (by <= yc && ay > yc)) xs.push(ax + (yc - ay) / (by - ay) * (bx - ax)); }
      xs.sort((a, b) => a - b);
      for (let i = 0; i + 1 < xs.length; i += 2) { const a = Math.round(xs[i]), b = Math.round(xs[i + 1]); if (b > a) ctx.fillRect(a, y, b - a, 1); }
    }
  }
  function line(ctx, a, b, col) {
    let x = Math.round(a[0]), y = Math.round(a[1]); const x1 = Math.round(b[0]), y1 = Math.round(b[1]);
    const dx = Math.abs(x1 - x), dy = -Math.abs(y1 - y), sx = x < x1 ? 1 : -1, sy = y < y1 ? 1 : -1; let e = dx + dy;
    ctx.fillStyle = col;
    for (let i = 0; i < 700; i++) { ctx.fillRect(x, y, 1, 1); if (x === x1 && y === y1) break; const e2 = 2 * e; if (e2 >= dy) { e += dy; x += sx; } if (e2 <= dx) { e += dx; y += sy; } }
  }
  // a pen places shapes in feature units: x is left-right from the middle, y is height above the ground
  function pen(ctx, cx, base, s, flip) {
    const P = pts => pts.map(([x, y]) => [cx + x * s * flip, base - y * s]);
    return {
      s,
      shape(pts, fill, edge) { const q = P(pts); poly(ctx, q, fill); if (edge) for (let i = 0; i < q.length; i++) line(ctx, q[i], q[(i + 1) % q.length], edge); },
      stroke(pts, col) { const q = P(pts); for (let i = 1; i < q.length; i++) line(ctx, q[i - 1], q[i], col); },
      box(x0, y0, x1, y1, fill, edge) { this.shape([[x0, y0], [x0, y1], [x1, y1], [x1, y0]], fill, edge); }
    };
  }
  const crenels = (p, x0, x1, y, n, h) => { const w = (x1 - x0) / (n * 2 - 1); for (let i = 0; i < n; i++) p.box(x0 + i * 2 * w, y, x0 + i * 2 * w + w, y + h, SNOW, INK); };
  const stones = (p, x0, x1, h) => { if (p.s < 40) return; for (let j = 1, y = 0.07; y < h - 0.03; y += 0.085, j++) for (let x = x0 + 0.05 + (j % 2) * 0.07; x < x1 - 0.06; x += 0.17) p.stroke([[x, y], [x + 0.05, y]], INK); };
  // gentle shading: fine upright lines, never closer than 3 pixels
  const hatch = (p, x0, x1, y0, y1) => { const step = Math.max(3 / p.s, (x1 - x0) / 4); for (let x = x0 + step / 2; x < x1 - 1 / p.s; x += step) p.stroke([[x, y0], [x, y1]], INK); };
  const roofShade = (p, x, w, y, rise) => { for (const k of [0.35, 0.68]) if (p.s * w > 9) p.stroke([[x, y + rise * 0.86], [x + w * k, y + rise * 0.08]], INK); };
  const arch = (x, w, h) => [[x - w, 0], [x - w, h - w], [x - w * 0.7, h - w * 0.35], [x, h], [x + w * 0.7, h - w * 0.35], [x + w, h - w], [x + w, 0]];
  function surround(p, x, w, h) {                          // a ring of dressed stones about an opening
    p.shape(arch(x, w * 1.4, h + w * 0.4), SNOW, INK);
    if (p.s * w > 8) { const outer = arch(x, w * 1.4, h + w * 0.4), inner = arch(x, w, h); for (let i = 1; i < 6; i++) p.stroke([inner[i], outer[i]], INK); for (const y of [0.3, 0.6]) { p.stroke([[x - w * 1.4, h * y], [x - w, h * y]], INK); p.stroke([[x + w, h * y], [x + w * 1.4, h * y]], INK); } }
  }
  function door(p, x, w, h) {                              // an arched plank door with iron hinges, a ring handle and a step
    if (p.s * w < 4) return p.shape(arch(x, w, h), INK);
    surround(p, x, w, h); p.shape(arch(x, w, h), SNOW, INK);
    for (const k of [-0.5, 0, 0.5]) p.stroke([[x + w * k, 0], [x + w * k, h - w * 0.55]], INK);
    for (const y of [0.2, 0.62]) { p.box(x - w, h * y, x + w * 0.45, h * y + 1.5 / p.s, INK); }
    p.box(x + w * 0.5, h * 0.4, x + w * 0.74, h * 0.4 + 2 / p.s, INK);
    p.box(x - w * 1.7, -2.5 / p.s, x + w * 1.7, 0, SNOW, INK);
  }
  function gate(p, x, w, h) {                              // a gateway with its portcullis half raised
    if (p.s * w < 5) return p.shape(arch(x, w, h), INK);
    surround(p, x, w, h); p.shape(arch(x, w, h), INK, INK);
    const lift = h * 0.22, step = Math.max(4 / p.s, w * 0.4);
    for (let bx = x - w + step / 2; bx < x + w - 1 / p.s; bx += step) p.stroke([[bx, lift - 2 / p.s], [bx, h - w * (0.25 + Math.abs(bx - x) / w * 0.6)]], SNOW);
    for (let y = lift + step * 0.4; y < h - w * 0.8; y += step) p.stroke([[x - w + 1 / p.s, y], [x + w - 1 / p.s, y]], SNOW);
    p.box(x - w * 1.6, -2.5 / p.s, x + w * 1.6, 0, SNOW, INK);
  }
  const turret = (p, x, w, h, roof) => {
    p.box(x - w, 0, x + w, h, SNOW, INK); stones(p, x - w, x + w * 0.35, h); hatch(p, x + w * 0.35, x + w, 1 / p.s, h - 1 / p.s);
    if (roof) { p.shape([[x - w * 1.35, h], [x, h + roof], [x + w * 1.35, h]], SNOW, INK); roofShade(p, x, w * 1.35, h, roof); }
    else crenels(p, x - w * 1.15, x + w * 1.15, h, 3, w * 0.55);
    if (p.s > 30) { p.box(x - w * 0.3, h * 0.6, x, h * 0.75, INK); p.box(x - w * 0.3, h * 0.3, x, h * 0.45, INK); }
  };

  // one broadleaf tree: a lumpy crown on a forked trunk. shape 0 = spreading oak, 1 = round lime, 2 = tall birch
  function tree(p, x, y, h, shape) {
    const rx = h * [0.46, 0.36, 0.25][shape], ry = h * [0.33, 0.36, 0.41][shape], cy = y + h - ry, t = h * 0.055;
    p.shape([[x - t, y], [x - t * 0.6, cy], [x + t * 0.6, cy], [x + t, y]], INK, SNOW);
    const crown = [], n = 40;
    for (let i = 0; i < n; i++) { const a = Math.PI * 2 * i / n, k = 0.86 + 0.2 * Math.abs(Math.sin(a * 3.5 + shape)); crown.push([x + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k]); }
    p.shape(crown, INK, SNOW);
    if (p.s * h < 14) return;
    const dab = (dx, dy, w) => p.stroke([[x + (dx - w) * rx, cy + dy * ry], [x + (dx - w / 2) * rx, cy + (dy + 0.1) * ry], [x + (dx + w / 2) * rx, cy + (dy + 0.1) * ry], [x + (dx + w) * rx, cy + dy * ry]], SNOW);
    dab(-0.4, 0.3, 0.2); dab(0.18, 0.52, 0.18); dab(0.42, 0.0, 0.18);
    if (p.s * h > 30) { dab(-0.55, -0.22, 0.16); dab(0, -0.05, 0.16); p.stroke([[x, y], [x, cy - ry * 0.35], [x - rx * 0.35, cy - ry * 0.05]], SNOW); p.stroke([[x, cy - ry * 0.55], [x + rx * 0.3, cy - ry * 0.25]], SNOW); }
  }
  const windowAt = (p, x, y, w, h) => { p.box(x - w, y, x + w, y + h, INK); if (p.s > 50) { p.stroke([[x, y], [x, y + h]], SNOW); p.stroke([[x - w, y + h / 2], [x + w, y + h / 2]], SNOW); } };
  function cottage(p, x, w, wall, roof, beams) {           // low walls, deep thatch, chimney and a little door
    p.box(x + w * 0.45, wall, x + w * 0.68, wall + roof * 1.3, SNOW, INK);
    if (p.s > 36) p.stroke([[x + w * 0.56, wall + roof * 1.36], [x + w * 0.66, wall + roof * 1.6], [x + w * 0.5, wall + roof * 1.85], [x + w * 0.64, wall + roof * 2.1]], SNOW);
    p.box(x - w, 0, x + w, wall, SNOW, INK);
    p.shape([[x - w * 1.18, wall * 0.86], [x - w * 1.05, wall * 1.12], [x - w * 0.66, wall + roof * 0.9], [x - w * 0.45, wall + roof], [x + w * 0.45, wall + roof], [x + w * 0.66, wall + roof * 0.9], [x + w * 1.05, wall * 1.12], [x + w * 1.18, wall * 0.86]], SNOW, INK);
    if (p.s > 30) for (let k = -4; k <= 4; k++) p.stroke([[x + k * w * 0.2, wall * 1.08], [x + k * w * 0.14, wall + roof * 0.55]], INK);    // thatch
    p.stroke([[x - w * 0.45, wall + roof * 0.86], [x + w * 0.45, wall + roof * 0.86]], INK);
    p.box(x - w * 0.11, 0, x + w * 0.11, wall * 0.72, INK); windowAt(p, x - w * 0.56, wall * 0.3, w * 0.17, wall * 0.38); windowAt(p, x + w * 0.56, wall * 0.3, w * 0.17, wall * 0.38);
    if (beams && p.s > 36) for (const bx of [-0.86, -0.3, 0.3, 0.86]) p.stroke([[x + w * bx, 0], [x + w * bx, wall * 0.86]], INK);
  }
  function church(p, x) {                                  // square tower, short spire and a steep-roofed nave
    p.box(x, 0, x + 0.56, 0.32, SNOW, INK); p.shape([[x - 0.02, 0.32], [x + 0.06, 0.56], [x + 0.52, 0.56], [x + 0.62, 0.32]], SNOW, INK);
    if (p.s > 30) for (let k = 1; k < 4; k++) p.stroke([[x + 0.03, 0.32 + k * 0.06], [x + 0.57 - k * 0.02, 0.32 + k * 0.06]], INK);
    for (const wx of [0.12, 0.28, 0.44]) p.shape([[x + wx - 0.035, 0.08], [x + wx - 0.035, 0.19], [x + wx, 0.24], [x + wx + 0.035, 0.19], [x + wx + 0.035, 0.08]], INK);
    p.box(x - 0.28, 0, x, 0.74, SNOW, INK); p.box(x - 0.09, 0, x, 0.74, INK); crenels(p, x - 0.3, x + 0.02, 0.74, 3, 0.07);
    p.shape([[x - 0.23, 0.74], [x - 0.14, 1.12], [x - 0.05, 0.74]], SNOW, INK); p.stroke([[x - 0.14, 1.12], [x - 0.14, 1.24]], SNOW); p.stroke([[x - 0.18, 1.2], [x - 0.1, 1.2]], SNOW);
    windowAt(p, x - 0.18, 0.5, 0.035, 0.12); p.shape([[x - 0.23, 0], [x - 0.23, 0.14], [x - 0.18, 0.2], [x - 0.13, 0.14], [x - 0.13, 0]], INK);
  }

  const ART = {
    M(p, v) {                                              // a jagged peak: snow face on the left, shadow on the right
      const t = 0.95 + v * 0.45, a = (v * 7) % 1 - 0.5;
      const ridge = [[-1.25, 0], [-0.82, t * 0.36], [-0.62, t * 0.3], [-0.28 + a * 0.2, t * 0.8], [-0.12 + a * 0.2, t * 0.72], [0.06 + a * 0.2, t], [0.32, t * 0.68], [0.46, t * 0.74], [0.8, t * 0.34], [1.3, 0]];
      p.shape(ridge, SNOW, INK);
      const top = [0.06 + a * 0.2, t];
      p.shape([top, [0.32, t * 0.68], [0.46, t * 0.74], [0.8, t * 0.34], [1.3, 0], [0.55, 0], [0.62, t * 0.2], [0.24, t * 0.34], [0.34, t * 0.5], [0.04, t * 0.66], [0.14, t * 0.8]], INK);
      p.stroke([top, [-0.08, t * 0.62], [-0.3, t * 0.45], [-0.26, t * 0.3], [-0.55, t * 0.08]], INK);
      if (p.s > 24) { p.stroke([[-0.28 + a * 0.2, t * 0.8], [-0.42, t * 0.52], [-0.62, t * 0.3]], INK); p.stroke([[0.4, t * 0.3], [0.5, t * 0.1]], SNOW); }
    },
    F(p, v) {                                              // a broadleaf wood of oaks, limes and birches, back row first
      const trees = [[-0.66, 0.1, 0.5], [0.04, 0.13, 0.58], [0.7, 0.1, 0.46], [-0.9, 0, 0.4], [-0.34, 0, 0.62], [0.34, 0, 0.52], [0.9, 0, 0.42]];
      trees.forEach(([x, y, h], i) => tree(p, x, y, h * (0.86 + ((v * (i + 3) * 5) % 1) * 0.3), (i + Math.floor(v * 7)) % 3));
    },
    d(p, v) {                                              // low rolling hills
      const hump = (cx, w, h) => { const pts = []; for (let i = 0; i <= 10; i++) { const a = Math.PI * i / 10; pts.push([cx - Math.cos(a) * w, Math.sin(a) * h]); } p.shape(pts, SNOW); p.stroke(pts, INK);
        const side = []; for (let i = 6; i <= 10; i++) side.push(pts[i]); side.push([cx + w * 0.45, 0], [cx + w * 0.6, h * 0.45]); p.shape(side, INK);    // shaded flank
        for (let i = 0; i < 3; i++) p.stroke([[cx - w * (0.55 - i * 0.2), h * 0.05], [cx - w * (0.45 - i * 0.2), h * 0.3]], INK); p.stroke([[cx - w, 0], [cx + w, 0]], INK); };
      hump(-0.4 + v * 0.2, 0.62, 0.26 + v * 0.1); hump(0.42, 0.55, 0.19);
    },
    T(p) { turret(p, 0, 0.17, 1.02, 0.34); door(p, 0, 0.085, 0.27); p.stroke([[0, 1.36], [0, 1.54]], SNOW); p.shape([[0, 1.54], [0.2, 1.5], [0, 1.45]], SNOW, INK); },
    C(p) {
      turret(p, -0.78, 0.15, 0.66, 0.26); turret(p, 0.78, 0.15, 0.66, 0.26); turret(p, 0.2, 0.17, 0.95, 0.3); turret(p, -0.28, 0.13, 0.8, 0.22);
      p.box(-0.78, 0, 0.78, 0.4, SNOW, INK); stones(p, -0.76, 0.76, 0.4); crenels(p, -0.66, 0.66, 0.4, 8, 0.07);
      gate(p, 0, 0.16, 0.31);
      if (p.s > 40) for (const x of [-0.56, -0.38, 0.38, 0.56]) p.box(x - 0.012, 0.16, x + 0.012, 0.29, INK);      // arrow slits
    },
    K(p) { p.box(-0.42, 0, 0.42, 0.52, SNOW, INK); stones(p, -0.42, 0.16, 0.52); hatch(p, 0.16, 0.42, 1 / p.s, 0.52 - 1 / p.s); crenels(p, -0.48, 0.48, 0.52, 5, 0.1); door(p, -0.13, 0.08, 0.23); p.box(-0.28, 0.32, -0.2, 0.42, INK); p.box(0, 0.32, 0.08, 0.42, INK); },
    V(p) {                                                 // an English hamlet: church, thatched cottages, a tree and a dry-stone wall
      tree(p, 0.98, 0.08, 0.66, 0); tree(p, -1.06, 0.1, 0.56, 1);
      church(p, 0.02);
      cottage(p, -0.68, 0.3, 0.2, 0.24, true);
      cottage(p, 0.82, 0.24, 0.17, 0.2);
      cottage(p, -0.18, 0.2, 0.14, 0.17);
      for (const [a, b] of [[-1.1, -0.5], [0.3, 1.12]]) { p.box(a, -0.05, b, 0.035, SNOW, INK); if (p.s > 30) for (let x = a + 0.07; x < b - 0.03; x += 0.11) p.stroke([[x, -0.05], [x + 0.02, 0.035]], INK); }
    },
    S(p) {
      const stone = (x, w, h, lean) => { p.shape([[x - w, 0], [x - w + lean, h], [x + w * 0.6 + lean, h + 0.04], [x + w, 0]], SNOW, INK); p.shape([[x + w * 0.1 + lean, h], [x + w * 0.6 + lean, h + 0.04], [x + w, 0], [x + w * 0.2, 0]], INK); };
      stone(-0.8, 0.12, 0.4, 0.04); stone(-0.34, 0.13, 0.62, 0); stone(0.14, 0.13, 0.64, 0); p.box(-0.52, 0.63, 0.34, 0.76, SNOW, INK); stone(0.62, 0.12, 0.48, -0.03); stone(0.95, 0.08, 0.26, 0.05);
    },
    R(p) {
      p.shape([[-0.8, 0], [-0.8, 0.62], [-0.68, 0.55], [-0.6, 0.72], [-0.48, 0.5], [-0.48, 0]], SNOW, INK);
      p.shape([[-0.48, 0.36], [-0.2, 0.52], [0.08, 0.44], [0.02, 0.34], [-0.2, 0.4], [-0.48, 0.22]], SNOW, INK);
      p.shape([[0.3, 0], [0.3, 0.38], [0.4, 0.46], [0.46, 0.3], [0.58, 0.34], [0.58, 0]], SNOW, INK);
      stones(p, -0.8, -0.48, 0.5); stones(p, 0.3, 0.58, 0.32); p.box(-0.74, 0.04, -0.66, 0.14, SNOW, INK); p.shape([[-0.38, 0], [-0.26, 0.11], [-0.12, 0.07], [-0.04, 0]], INK); p.shape([[0.56, 0], [0.64, 0.09], [0.74, 0]], INK);
      p.box(-0.62, 0.2, -0.56, 0.34, INK); p.box(0.4, 0.12, 0.47, 0.24, INK); p.box(-0.1, 0, 0.12, 0.09, SNOW, INK); p.box(0.72, 0, 0.9, 0.07, SNOW, INK);
    },
    L(p) {                                                 // a frozen mere lies flat on the ground
      const pts = []; for (let i = 0; i < 18; i++) { const a = Math.PI * 2 * i / 18; pts.push([Math.cos(a) * (0.95 + (i % 3) * 0.07), Math.sin(a) * 0.11]); }
      p.shape(pts, INK, INK);
      p.stroke([[-0.5, 0.03], [-0.1, 0.03]], SNOW); p.stroke([[0.15, -0.04], [0.6, -0.04]], SNOW); p.stroke([[-0.3, -0.07], [-0.05, -0.07]], SNOW);
    },
    X(p, v) { p.shape([[-0.8, 0], [-0.5, 0.3 + v * 0.2], [-0.32, 0.12], [-0.05, 0.55 - v * 0.2], [0.2, 0.1], [0.45, 0.36], [0.8, 0]], SNOW, INK); }
  };

  function drawView(ctx, map, x, y, dir) {
    ctx.save(); ctx.beginPath(); ctx.rect(0, VIEW_Y, W, VIEW_H); ctx.clip();
    ctx.fillStyle = SKY; ctx.fillRect(0, VIEW_Y, W, HORIZON - VIEW_Y);
    ctx.fillStyle = SNOW; ctx.fillRect(0, HORIZON, W, VIEW_Y + VIEW_H - HORIZON);
    // snow drifts: short strokes that thin out toward the horizon and shift as you move
    ctx.fillStyle = INK;
    for (let i = 0; i < 70; i++) { const d = hash(i, x * 41 + y, dir), yy = HORIZON + 3 + Math.floor(d * d * 92), len = 1 + Math.floor((yy - HORIZON) / 14); ctx.fillRect(Math.floor(hash(i, y * 37 + x, 2) * W), yy, len, 1); }
    const [vx, vy] = DIRS[dir], L = Math.hypot(vx, vy), fx = vx / L, fy = vy / L, list = [];
    for (let dy = -10; dy <= 10; dy++) for (let dx = -10; dx <= 10; dx++) {
      const mx = x + dx, my = y + dy, ch = (mx < 0 || my < 0 || mx >= N || my >= N) ? 'X' : map[my][mx];
      if (ch === '.') continue;
      const f = dx * fx + dy * fy, s = dy * fx - dx * fy;                  // how far ahead and how far right
      if (f < 0.65 || f > FAR || Math.abs(s) > f * 1.05 + 1.2) continue;
      list.push({ ch, f, s, mx, my });
    }
    list.sort((a, b) => b.f - a.f || Math.abs(b.s) - Math.abs(a.s));
    for (const o of list) {
      const v = hash(o.mx, o.my, 5);
      ART[o.ch](pen(ctx, W / 2 + o.s / o.f * FOCAL, HORIZON + EYE / o.f, UNIT / o.f, hash(o.mx, o.my, 9) < 0.5 ? -1 : 1), v);
    }
    ctx.restore();
  }

  function make() {
    const map = buildMap();
    const names = {}; for (const [, x, y, n] of PLACES) names[x + ',' + y] = n;
    let pos = { x: 6, y: 27, dir: 0 }, mode = 'title', clock = 0, msg = '', msgT = 0;
    try { const s = JSON.parse(localStorage.getItem(SAVE)); if (s && map[s.y] && map[s.y][s.x] && map[s.y][s.x] !== 'X') pos = s; } catch (e) { /* start at the tower */ }
    const save = () => { try { localStorage.setItem(SAVE, JSON.stringify(pos)); } catch (e) { /* carry on */ } };
    const here = (x, y) => names[x + ',' + y] || KIND[map[y][x]];
    const ahead = () => { const [vx, vy] = DIRS[pos.dir]; return [pos.x + vx, pos.y + vy]; };

    function walk() {
      const [nx, ny] = ahead();
      if (map[ny][nx] === 'X') { msg = 'THE WASTES CANNOT BE CROSSED'; msgT = 1.8; A.beep(120, .2, 'square', .05); return; }
      pos.x = nx; pos.y = ny; save(); A.beep(180, .05, 'square', .05); setTimeout(() => A.beep(140, .05, 'square', .04), 90);
    }
    function update(dt) {
      clock += dt; if (msgT > 0) msgT -= dt;
      const pr = A.input.pressed;
      if (mode === 'title') { if (pr.fire || pr.up) mode = 'look'; }
      else if (mode === 'map') { if (pr.fire || pr.down || pr.up) mode = 'look'; }
      else {
        if (pr.left) { pos.dir = (pos.dir + 7) % 8; save(); A.beep(500, .03, 'square', .03); }
        if (pr.right) { pos.dir = (pos.dir + 1) % 8; save(); A.beep(500, .03, 'square', .03); }
        if (pr.down) mode = 'map';
        else if (pr.fire || pr.up) walk();
      }
      pr.fire = pr.up = pr.down = pr.left = pr.right = false;
    }

    function drawMap(ctx) {
      ctx.fillStyle = SNOW; ctx.fillRect(0, 0, W, H);
      A.text(ctx, 'THE FROSTMARCH', W / 2, 6, INK, 2, 'center');
      const C = 6, ox = (W - N * C) / 2, oy = 24;
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        const ch = map[y][x], px = ox + x * C, py = oy + y * C; ctx.fillStyle = INK;
        if (ch === 'M') { ctx.fillRect(px + 2, py + 1, 2, 1); ctx.fillRect(px + 1, py + 2, 4, 2); ctx.fillRect(px, py + 4, 6, 1); }
        else if (ch === 'F') { ctx.fillRect(px + 1, py, 3, 1); ctx.fillRect(px, py + 1, 5, 2); ctx.fillRect(px + 1, py + 3, 3, 1); ctx.fillRect(px + 2, py + 4, 1, 2); }
        else if (ch === 'd') { ctx.fillRect(px + 2, py + 3, 2, 1); ctx.fillRect(px + 1, py + 4, 1, 1); ctx.fillRect(px + 4, py + 4, 1, 1); }
        else if (ch === 'L') ctx.fillRect(px, py + 2, 6, 3);
        else if (ch === 'X') { if ((x + y) % 2) ctx.fillRect(px + 2, py + 2, 2, 2); }
        else if (ch !== '.') { ctx.fillRect(px, py, 6, 6); ctx.fillStyle = SNOW; if (ch === 'T') { ctx.fillRect(px, py, 2, 6); ctx.fillRect(px + 4, py, 2, 6); } else if (ch === 'V') ctx.fillRect(px + 2, py + 2, 2, 2); else if (ch === 'S') { ctx.fillRect(px + 2, py, 2, 6); } else if (ch === 'K') ctx.fillRect(px + 2, py, 2, 2); else if (ch === 'R') { ctx.fillRect(px + 3, py, 3, 3); } }
      }
      if (((clock * 3) | 0) % 2 === 0) { const px = ox + pos.x * C, py = oy + pos.y * C, [vx, vy] = DIRS[pos.dir]; ctx.fillStyle = '#e01050'; ctx.fillRect(px, py, 6, 6); ctx.fillRect(px + 2 + vx * 5, py + 2 + vy * 5, 3, 3); }
      A.text(ctx, here(pos.x, pos.y), W / 2, 224, INK, 1, 'center');
      A.text(ctx, 'DOWN OR FIRE: LOOK AGAIN', W / 2, 242, INK, 1, 'center');
    }

    function draw(ctx) {
      if (mode === 'map') return drawMap(ctx);
      ctx.fillStyle = SNOW; ctx.fillRect(0, 0, W, H);
      drawView(ctx, map, pos.x, pos.y, pos.dir);
      A.text(ctx, (names[pos.x + ',' + pos.y] ? 'AERIN STANDS AT' : 'AERIN STANDS IN'), W / 2, 4, INK, 1, 'center');
      A.text(ctx, here(pos.x, pos.y), W / 2, 12, INK, 2, 'center');
      A.text(ctx, 'LOOKING ' + DNAME[pos.dir], W / 2, 26, INK, 1, 'center');
      ctx.fillStyle = INK; ctx.fillRect(0, VIEW_Y + VIEW_H, W, 1);
      const [nx, ny] = ahead();
      A.text(ctx, msgT > 0 ? msg : 'AHEAD: ' + here(nx, ny), W / 2, 219, msgT > 0 ? '#e01050' : INK, 1, 'center');
      A.text(ctx, 'LEFT RIGHT: TURN', 6, 234, INK); A.text(ctx, 'FIRE: WALK', W - 6, 234, INK, 1, 'right');
      A.text(ctx, 'DOWN: MAP', W / 2, 245, INK, 1, 'center');
      if (mode === 'title') {
        ctx.fillStyle = SNOW; ctx.fillRect(14, 60, W - 28, 126); ctx.fillStyle = INK; ctx.fillRect(16, 62, W - 32, 122);
        A.text(ctx, 'FROSTMARCH', W / 2, 74, SNOW, 4, 'center');
        ['THE PALE QUEEN HOLDS THE NORTH', 'AND WINTER WILL NOT END.', '', 'THIS FIRST PART IS THE LAND ITSELF:', 'WALK IT AND LOOK ABOUT YOU.'].forEach((l, i) => A.text(ctx, l, W / 2, 106 + i * 10, SNOW, 1, 'center'));
        if (((clock * 2) | 0) % 2 === 0) A.text(ctx, 'TAP OR PRESS FIRE', W / 2, 168, SNOW, 1, 'center');
      }
    }

    A.debug = A.debug || {};
    A.debug.frostmarch = { map, pos: () => pos, go: (x, y, dir) => { pos = { x, y, dir }; mode = 'look'; }, draw, places: PLACES };
    return { update, draw };
  }

  A.games.push({ id: 'frostmarch', name: 'FROSTMARCH', tag: 'PREVIEW', group: 'STRATEGY', dpad3: true, fireLabel: 'WALK', make });
})();
