// Frostmarch: first build of a turn-based strategy epic. For now, walk the frozen land and look around.
// Original world, map and art. Nothing is drawn from pictures: every feature is a shape, scaled by distance.
// Controls: LEFT/RIGHT turn, fire (or up) walks one league, DOWN shows the map.
// Two views, both drawn three times as fine as the other games: upright, and wide for a phone on its side.
(() => {
  const A = Arcade, W = A.W, H = A.H;
  const INK = '#1426b8', SNOW = '#f2f5ff', SKY = '#1426b8';
  const N = 90, WEST = 13, SAVE = 'arcade.frostmarch.pos3';   // WEST: how far the first map sits in from the new edge
  const VIEW_Y = 34, VIEW_H = 178, HORIZON = 142, EYE = 34, UNIT = 92, FOCAL = 112, FAR = 12.5;
  const DIRS = [[0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1]];
  const DNAME = ['NORTH', 'NORTHEAST', 'EAST', 'SOUTHEAST', 'SOUTH', 'SOUTHWEST', 'WEST', 'NORTHWEST'];

  // ---------- the land ----------
  // . plains  M mountains  H great hill  d downs  F forest  L mere  X wastes (the edge of the world)
  // B the ice barrier  P ice pinnacles  T tower  C citadel  K keep  V village  S great stones  O small stone circle  G great ring  A stone causeway  R ruin  W hawthorns  Y lone yew
  const FIRST = [                                   // the first 64-league map, in its own coordinates
    // the south
    ['T', 11, 55, 'TOWER OF EMBERS'], ['C', 31, 57, 'CITADEL OF HALLOWMERE'], ['V', 19, 52, 'THE VILLAGE OF ASHFORD'],
    ['V', 27, 50, 'THE VILLAGE OF ELMSTEAD'], ['V', 36, 52, 'THE VILLAGE OF WILLOWFORD'], ['K', 45, 55, 'THE KEEP OF BRAMBLE'],
    ['O', 6, 47, 'THE NINE SISTERS'], ['R', 53, 59, 'THE DROWNED CHAPEL'], ['T', 57, 50, 'TOWER OF THE HERON'], ['V', 5, 59, 'THE VILLAGE OF HAWTHORN'],
    ['K', 23, 60, 'THE KEEP OF SLOE GATE'], ['V', 42, 47, 'THE VILLAGE OF HAZELDINE'],
    // the middle lands
    ['R', 29, 39, 'THE RUINS OF ROWANGARTH'], ['T', 55, 35, 'TOWER OF THE OWL'], ['K', 10, 36, 'THE KEEP OF THORNE'],
    ['C', 46, 33, 'CITADEL OF RAVENSCAR'], ['G', 33, 30, 'THE SLEEPING KING STONES'], ['R', 4, 28, 'THE RUINS OF ELDERMOOR'],
    ['V', 20, 31, 'THE VILLAGE OF FOXGLOVE'], ['V', 39, 41, 'THE VILLAGE OF BIRCHWELL'], ['K', 60, 28, 'THE KEEP OF LINDEN'],
    ['O', 52, 43, 'THE HEATHER STONES'], ['C', 16, 43, 'CITADEL OF OAKENGARTH'],
    // the high country
    ['V', 27, 22, 'THE VILLAGE OF LAST HEARTH'], ['K', 15, 24, 'THE KEEP OF WYCHELM'], ['T', 43, 25, 'TOWER OF THE RAVEN'],
    ['R', 9, 14, 'THE ABBEY OF YEWS'], ['K', 33, 17, 'THE KEEP OF THE NARROWS'], ['S', 57, 16, 'THE FROST CIRCLE'], ['T', 51, 20, 'TOWER OF STARS'],
    // beyond the barrier
    ['C', 33, 2, 'CITADEL OF THE PALE QUEEN'], ['T', 6, 4, 'THE WHITE TOWER'], ['R', 19, 5, 'THE FROZEN CITY'], ['S', 47, 4, 'THE CROWN OF ICE STONES'], ['K', 59, 6, 'THE KEEP OF RIME']
  ];
  const PLACES = FIRST.map(([ch, x, y, n]) => [ch, x + WEST, y, n]).concat([     // and the newer country round it
    // the far west
    ['G', 7, 25, 'THE RING OF ORRA'], ['V', 6, 41, 'THE VILLAGE OF ASPENLEY'], ['T', 5, 57, 'TOWER OF THE CURLEW'], ['K', 9, 70, 'THE KEEP OF SEDGEMOOR'],
    // the far east
    ['V', 82, 27, 'THE VILLAGE OF LARCHFIELD'], ['K', 84, 45, 'THE KEEP OF HOLLY'], ['O', 80, 59, 'THE GREY DANCERS'], ['R', 85, 70, 'THE SUNKEN ABBEY'],
    // the south
    ['V', 22, 75, 'THE VILLAGE OF TEASEL'], ['C', 62, 74, 'CITADEL OF THRIFT'], ['G', 41, 77, 'THE RING OF THE MOTHERS'], ['V', 53, 83, 'THE VILLAGE OF SAMPHIRE'],
    ['T', 14, 84, 'TOWER OF THE TERN'], ['S', 75, 82, 'THE GIANTS TABLE']
  ]);
  // stone causeways: [from, to], a pair of stones to every league, walked down the middle
  const WAYS = [[[46, 37], [46, 31]], [[41, 70], [41, 75]], [[13, 25], [9, 25]]];
  // hallowed ground: where stones, an old yew, hawthorns and a mere lie near together
  const SACRED = [[19, 47], [46, 30], [65, 43], [7, 25], [41, 77]];
  const hallowed = (x, y) => SACRED.some(([sx, sy]) => Math.hypot(x - sx, y - sy) <= 4.5);
  const BREACHES = [[5 + WEST, 'THE BEAR STAIR'], [30 + WEST, 'THE QUEENS ROAD'], [54 + WEST, 'THE BLUE CLEFT']];    // hidden ways through the barrier
  const barrierRow = x => 10 + Math.round(Math.sin((x - WEST) / 5.5) * 1.6 + Math.sin((x - WEST) / 2.3) * 0.7);
  // names for stretches of country: [name, centre x, centre y, half width, half height]; the first that fits wins
  const REGIONS = [
    ['THE ROWAN FELLS', 13, 19, 14, 5], ['THE BLACKTHORN FELLS', 49, 19, 15, 6], ['THE VALE OF YEW', 32, 18, 5, 6], ['THE JUNIPER CRAGS', 4, 41, 5, 9],
    ['THE OAKWOOD', 12, 30, 11, 6], ['THE PLAIN OF HOLLIN', 33, 33, 11, 7], ['THE BRACKEN WOLDS', 53, 39, 11, 8], ['THE VALE OF ALDER', 20, 40, 9, 5],
    ['THE SHIRE OF ASH', 30, 49, 15, 6], ['THE GORSE TUMPS', 46, 44, 9, 5], ['THE BEECHWOOD', 11, 55, 9, 6], ['THE WILLOW MERES', 52, 57, 12, 6],
    ['THE HEATHER DOWNS', 22, 60, 12, 4], ['THE BROOM HILLS', 58, 47, 6, 5]
  ].map(([n, cx, cy, w, h]) => [n, cx + WEST, cy, w, h]).concat([
    ['THE ASPEN WOLDS', 7, 30, 7, 18], ['THE SEDGE FENS', 10, 66, 11, 12], ['THE LARCH WOODS', 82, 30, 9, 13], ['THE HOLLY HILLS', 82, 52, 9, 10],
    ['THE THRIFT COUNTRY', 66, 76, 22, 11], ['THE TEASEL LEAS', 30, 76, 22, 11]
  ]);
  const region = (x, y) => y < barrierRow(x) ? 'THE ICE REALM' : hallowed(x, y) ? 'HALLOWED GROUND' : (REGIONS.find(([, cx, cy, w, h]) => Math.abs(x - cx) <= w && Math.abs(y - cy) <= h) || ['THE OPEN MARCH'])[0];
  const KIND = { '.': 'THE PLAINS', M: 'THE MOUNTAINS', H: 'A HIGH HILL', F: 'THE FOREST', d: 'THE DOWNS', L: 'THE FROZEN MERE', X: 'THE WASTES', B: 'THE ICE BARRIER', P: 'THE ICE PINNACLES', W: 'THE HAWTHORNS', Y: 'A LONE YEW', A: 'THE STONE CAUSEWAY' };
  const BLOCKED = 'XB';
  const hash = (x, y, k = 0) => { let h = (x * 374761393 + y * 668265263 + k * 1442695041) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

  function buildMap() {
    const m = Array.from({ length: N }, (_, y) => Array.from({ length: N }, (_, x) => (x < 1 || y < 1 || x > N - 2 || y > N - 2) ? 'X' : '.'));
    let shift = WEST;
    const set = (x, y, ch) => { x += shift; if (x > 0 && y > 0 && x < N - 1 && y < N - 1) m[y][x] = ch; };
    const patch = (cx, cy, rx, ry, ch, density = 1) => { for (let y = cy - ry - 1; y <= cy + ry + 1; y++) for (let x = cx - rx - 1; x <= cx + rx + 1; x++)
      if (Math.hypot((x - cx) / rx, (y - cy) / ry) <= 0.85 + hash(x, y, 7) * 0.35 && hash(x, y, 11) < density) set(x, y, ch); };
    const along = (pts, fn) => { for (let i = 1; i < pts.length; i++) { const [ax, ay] = pts[i - 1], [bx, by] = pts[i], n = Math.max(Math.abs(bx - ax), Math.abs(by - ay));
      for (let s = 0; s <= n; s++) fn(Math.round(ax + (bx - ax) * s / n), Math.round(ay + (by - ay) * s / n)); } };
    const range = (pts, thick = 2) => along(pts, (x, y) => { for (let k = 0; k < thick; k++) set(x, y + k, 'M'); });
    const chain = pts => along(pts, (x, y) => { set(x, y, 'H'); set(x + 1, y, 'H'); });             // a ridge of high hills
    const road = (pts, wide = 3) => along(pts, (x, y) => { for (let dy = -1; dy <= 1; dy++) for (let dx = 0; dx < wide; dx++) set(x + dx - 1, y + dy, '.'); });

    // woods: a few big solid ones
    patch(12, 30, 9, 4, 'F'); patch(9, 56, 6, 4, 'F'); patch(52, 30, 5, 2, 'F'); patch(40, 59, 4, 2, 'F'); patch(57, 55, 3, 3, 'F'); patch(36, 37, 2, 2, 'F'); patch(23, 26, 3, 1, 'F');
    // hill country, in clumps with open ground between
    patch(55, 39, 6, 4, 'd', 0.6); patch(58, 47, 3, 3, 'H', 0.7); patch(21, 61, 7, 1, 'd', 0.7); patch(6, 37, 2, 3, 'H', 0.6);
    chain([[25, 35], [27, 40], [25, 44]]); chain([[13, 46], [20, 47]]); chain([[34, 45], [39, 44]]); chain([[14, 36], [19, 35]]);
    // tangled corners, where it is easy to lose your way
    patch(47, 45, 4, 3, 'H', 0.5); patch(47, 45, 4, 3, 'd', 0.3); patch(4, 45, 3, 3, 'M', 0.4); patch(42, 52, 3, 2, 'F', 0.45);
    // the great ranges: long and narrow, with broad corridors running between them
    range([[1, 22], [7, 19], [13, 21], [19, 18], [27, 19]]); range([[2, 13], [8, 12], [14, 14], [20, 13], [26, 14]], 1);
    range([[37, 19], [42, 16], [48, 18], [55, 14], [62, 17]]); range([[39, 25], [46, 24], [53, 26], [62, 23]], 1);
    range([[27, 21], [28, 27]], 1); range([[37, 20], [38, 27]], 1); range([[36, 13], [41, 12]], 1);
    range([[2, 33], [5, 39], [2, 49]], 1); range([[41, 29], [42, 35], [47, 39], [55, 35], [62, 34]], 1); range([[62, 44], [56, 51]], 1); range([[33, 62], [40, 62]], 1);
    // passes and roads kept clear
    road([[11, 24], [11, 18], [10, 12]], 2); road([[22, 24], [22, 17], [21, 12]], 2); road([[50, 28], [50, 21], [51, 17], [53, 12]], 2); road([[47, 41], [49, 36]], 2);
    road([[31, 55], [31, 47], [33, 39], [33, 29], [32, 20], [31, 12]]);
    // meres
    patch(51, 57, 5, 2, 'L', 0.9); patch(46, 60, 3, 1, 'L'); patch(59, 61, 3, 1, 'L'); patch(27, 55, 2, 1, 'L'); patch(8, 44, 2, 1, 'L'); patch(35, 26, 2, 1, 'L'); patch(20, 16, 2, 1, 'L'); patch(54, 21, 3, 1, 'L');
    // the ice realm, with a few tongues of ice creeping south
    shift = 0;
    for (let x = 1; x < N - 1; x++) for (let y = 1; y < barrierRow(x); y++) { m[y][x] = hash(x, y, 23) < 0.035 ? 'P' : '.'; }
    shift = WEST;
    range([[12, 2], [16, 7]], 1); range([[25, 3], [27, 7]], 1); range([[40, 2], [39, 8]], 1); range([[52, 2], [56, 4]], 1); patch(12, 6, 3, 2, 'L'); patch(43, 7, 2, 1, 'L');
    patch(2, 24, 2, 2, 'P', 0.7); patch(17, 11, 1, 1, 'P', 0.8); patch(45, 29, 1, 1, 'P'); patch(61, 40, 1, 3, 'P', 0.8); patch(1, 56, 1, 2, 'P');
    // the barrier: two leagues thick, so nothing slips through cornerwise
    shift = 0;
    for (let x = 1; x < N - 1; x++) { const b = barrierRow(x); set(x, b, 'B'); set(x, b + 1, 'B'); }
    for (const [bx] of BREACHES) { let x = bx; for (let y = barrierRow(bx) - 2; y <= barrierRow(bx) + 3; y++) { set(x, y, '.'); set(x + 1, y, '.'); } 
      set(bx - 1, barrierRow(bx) + 2, 'P'); set(bx + 2, barrierRow(bx) + 2, 'P'); }
    // the newer country: the same pattern of open ground, long ranges and a few solid woods
    patch(6, 33, 4, 5, 'F'); patch(82, 33, 6, 5, 'F'); patch(9, 63, 5, 3, 'F'); patch(30, 80, 7, 4, 'F'); patch(72, 68, 5, 3, 'F'); patch(84, 17, 3, 2, 'F'); patch(57, 68, 3, 2, 'F', 0.5);
    patch(82, 52, 5, 6, 'd', 0.6); patch(78, 49, 3, 3, 'H', 0.6); patch(20, 68, 6, 2, 'd', 0.7); patch(68, 83, 7, 3, 'H', 0.45); patch(5, 49, 3, 4, 'H', 0.5); patch(51, 72, 3, 3, 'd', 0.6);
    chain([[30, 68], [36, 70]]); chain([[47, 79], [55, 77]]); chain([[79, 38], [85, 40]]);
    range([[1, 17], [5, 20], [11, 18]]); range([[77, 20], [82, 23], [88, 21]]); range([[1, 78], [8, 76], [15, 79]], 1); range([[47, 66], [58, 64], [67, 67]], 1);
    range([[76, 64], [80, 74], [88, 76]], 1); range([[25, 84], [34, 87]], 1);
    patch(16, 72, 4, 2, 'L', 0.9); patch(67, 78, 3, 2, 'L'); patch(84, 62, 2, 2, 'L'); patch(8, 82, 3, 1, 'L'); patch(36, 66, 2, 1, 'L');
    // a few hawthorn outcrops and lone yews, only on open ground
    for (const [ch, spots] of [['W', [[13, 49], [24, 58], [33, 42], [18, 34], [50, 41], [57, 23], [6, 17], [38, 50]]], ['Y', [[9, 49], [35, 21], [22, 39], [49, 51], [59, 38]]]])
      for (const [x, y] of spots) if (m[y][x + WEST] === '.') m[y][x + WEST] = ch;
    for (const [ch, x, y] of [['W', 4, 21], ['W', 79, 56], ['W', 26, 71], ['W', 60, 86], ['W', 86, 36], ['Y', 11, 52], ['Y', 71, 72], ['Y', 18, 80]]) if (m[y][x] === '.') m[y][x] = ch;
    // hallowed ground: clear it, then set a yew and two hawthorn clumps about the stones
    for (const [sx, sy] of SACRED) {
      for (let y = sy - 3; y <= sy + 3; y++) for (let x = sx - 3; x <= sx + 3; x++) if ('MHdFLPWY'.includes(m[y][x]) && Math.hypot(x - sx, y - sy) <= 3.6) m[y][x] = '.';
      set(sx + 3, sy - 2, 'Y'); set(sx - 3, sy - 1, 'W'); set(sx + 2, sy + 3, 'W');
      for (const [x, y] of [[-3, 2], [-3, 3], [-2, 3]]) if ('.MHdFP'.includes(m[sy + y][sx + x])) m[sy + y][sx + x] = 'L';    // and a still water
    }
    for (const [[ax, ay], [bx, by]] of WAYS) along([[ax, ay], [bx, by]], (x, y) => set(x, y, 'A'));
    for (const [ch, x, y] of PLACES) { set(x, y, ch); }          // shift is 0 by now
    return m;
  }

  // ---------- drawing with hard pixel edges ----------
  let brush = 1;                                          // the width of the pen: 2 when drawing finely
  function poly(ctx, pts, fill) {                        // scanline fill: no soft edges, so it stays crisp
    if (!fill) return;
    let lo = Infinity, hi = -Infinity; for (const p of pts) { lo = Math.min(lo, p[1]); hi = Math.max(hi, p[1]); }
    ctx.fillStyle = fill;
    for (let y = Math.max(0, Math.floor(lo)); y <= Math.min(ctx.canvas.height, Math.ceil(hi)); y++) {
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
    for (let i = 0; i < 3000; i++) { ctx.fillRect(x, y, brush, brush); if (x === x1 && y === y1) break; const e2 = 2 * e; if (e2 >= dy) { e += dy; x += sx; } if (e2 <= dx) { e += dx; y += sy; } }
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
  function door(p, x, w, h, base = 0) {                   // an arched plank door with iron hinges, a ring handle and a step
    const q = base ? { s: p.s, shape: (pts, f, e) => p.shape(pts.map(([a, b]) => [a, b + base]), f, e), stroke: (pts, c) => p.stroke(pts.map(([a, b]) => [a, b + base]), c),
      box: (a, b, c, d, f, e) => p.box(a, b + base, c, d + base, f, e) } : p;
    if (q.s * w < 4) return q.shape(arch(x, w, h), INK);
    surround(q, x, w, h); q.shape(arch(x, w, h), SNOW, INK);
    for (const k of [-0.5, 0, 0.5]) q.stroke([[x + w * k, 0], [x + w * k, h - w * 0.55]], INK);
    for (const y of [0.2, 0.62]) q.box(x - w, h * y, x + w * 0.45, h * y + 1.5 / q.s, INK);
    q.box(x + w * 0.5, h * 0.4, x + w * 0.74, h * 0.4 + 2 / q.s, INK);
    q.box(x - w * 1.7, -2.5 / q.s, x + w * 1.7, 0, SNOW, INK);
  }
  function gate(p, x, w, h) {                              // a gateway with its portcullis half raised
    if (p.s * w < 5) return p.shape(arch(x, w, h), INK);
    surround(p, x, w, h); p.shape(arch(x, w, h), INK, INK);
    const lift = h * 0.22, step = Math.max(4 / p.s, w * 0.4);
    for (let bx = x - w + step / 2; bx < x + w - 1 / p.s; bx += step) p.stroke([[bx, lift - 2 / p.s], [bx, h - w * (0.25 + Math.abs(bx - x) / w * 0.6)]], SNOW);
    for (let y = lift + step * 0.4; y < h - w * 0.8; y += step) p.stroke([[x - w + 1 / p.s, y], [x + w - 1 / p.s, y]], SNOW);
    p.box(x - w * 1.6, -2.5 / p.s, x + w * 1.6, 0, SNOW, INK);
  }
  const slit = (p, x, y, h) => p.box(x - 0.022, y, x + 0.022, y + h, INK);
  const shade = (p, x0, x1, y0, y1) => { if (p.s < 26) return; for (const x of [x0, x1]) p.stroke([[x, y0], [x, y1]], INK); };   // two light lines, no more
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
  // a windswept hawthorn: a crooked trunk and bare twisting limbs, all bowed the same way by the wind.
  // Each branch has a pale edge and a dark heart, so it shows against both sky and snow.
  function thorn(p, x, h, k) {
    const limbs = [], deep = p.s * h > 55 ? 5 : p.s * h > 26 ? 4 : 3;
    let n = 0; const r = () => hash(++n, k, 31);
    function grow(ax, ay, ang, len, d) {                    // ang is measured from upright, positive is downwind
      const low = h * 0.3, clamp = a => Math.max(-1.25, Math.min(1.28, a));      // limbs never trail on the ground
      const bend = clamp(ang + (r() - 0.5) * 0.9), mx = ax + Math.sin(bend) * len * 0.55, my = Math.max(low, ay + Math.cos(bend) * len * 0.55);
      const turn = clamp(ang + 0.22 + (r() - 0.5) * 0.5), reach = turn > 0.4 ? 0.68 : 0.46;   // the wind draws them out downwind
      const bx = mx + Math.sin(turn) * len * reach, by = Math.max(low, my + Math.cos(turn) * len * 0.5);
      limbs.push([[ax, ay], [mx, my], [bx, by], d]);
      if (d >= deep) return;
      grow(bx, by, turn - 0.75 + r() * 0.3, len * 0.76, d + 1);
      grow(bx, by, turn + 0.55 + r() * 0.3, len * 0.8, d + 1);
      if (d < 3) grow(mx, my, turn + (r() < 0.5 ? -1.2 : 1.15), len * 0.56, d + 2);
    }
    const tx = x + h * 0.14, ty = h * 0.32;
    for (const [a, l] of [[-0.85, 0.24], [0.05, 0.27], [0.75, 0.3], [1.3, 0.24]]) grow(tx, ty, a, h * l, 1);
    const dot = brush / p.s;
    for (const [a, b, c] of limbs) for (const [dx, dy] of [[-dot, 0], [dot, 0], [0, -dot], [0, dot]]) p.stroke([a, b, c].map(([u, w]) => [u + dx, w + dy]), SNOW);
    const t = h * 0.06;
    p.shape([[x - t * 1.5, 0], [x - t * 0.6, h * 0.14], [tx - t * 0.7, ty], [tx + t * 0.7, ty], [x + t * 0.8, h * 0.12], [x + t * 1.6, 0]], INK, SNOW);
    for (const [a, b, c, d] of limbs) { p.stroke([a, b, c], INK); if (d < 3 && p.s * h > 30) p.stroke([a, b, c].map(([u, w]) => [u + dot, w]), INK); }
  }
  // an old yew: a short, fluted trunk under a broad, dense, dark crown that hangs low
  function yew(p, h, k) {
    const t = h * 0.13;
    p.shape([[-t * 1.7, 0], [-t * 0.9, h * 0.12], [-t, h * 0.4], [t, h * 0.4], [t * 0.9, h * 0.12], [t * 1.7, 0]], INK, SNOW);
    for (const u of [-0.45, 0.1, 0.55]) p.stroke([[t * u * 1.5, 0.01], [t * u, h * 0.16], [t * u * 1.1, h * 0.34]], SNOW);
    const crown = [], n = 46;
    for (let i = 0; i < n; i++) { const a = Math.PI * 2 * i / n, j = (i % 2 ? 0.93 : 1.03) + (hash(i, k, 41) - 0.5) * 0.12, c = Math.cos(a), q = Math.sin(a);
      crown.push([c * h * 0.66 * j, h * 0.6 + q * h * (q > 0 ? 0.46 : 0.3) * j]); }
    p.shape(crown, INK, SNOW);
    if (p.s * h < 14) return;
    let m = 0; const sprig = (u, v) => { const du = (hash(++m, k, 43) - 0.5) * 0.14, dv = (hash(m, k, 44) - 0.5) * 0.1, w = 0.05 + hash(m, k, 45) * 0.06;
      p.stroke([[(u + du - w) * h, (v + dv - 0.04) * h], [(u + du) * h, (v + dv) * h], [(u + du + w) * h, (v + dv - 0.025) * h]], SNOW); };
    sprig(0, 0.92); sprig(-0.24, 0.8); sprig(0.22, 0.78); sprig(-0.4, 0.62); sprig(0.02, 0.66); sprig(0.42, 0.6);
    if (p.s * h > 30) { sprig(-0.2, 0.52); sprig(0.22, 0.48); sprig(-0.46, 0.44); sprig(0.5, 0.42); sprig(0, 0.4); }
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

  const land = (p, top) => { p.shape(top, SNOW); p.stroke(top, INK); };   // the skyline only: no hard edge along the ground
  // a snowy peak in fine line: skyline, a ridge running down from the summit and a few strokes on the far flank
  function peak(p, cx, w, h, k) {
    const at = (x, y) => [cx + x * w, y * h];
    land(p, [at(-1, 0), at(-0.74, 0.3), at(-0.6, 0.28), at(-0.3, 0.7 + k * 0.1), at(-0.18, 0.66), at(0, 1), at(0.2, 0.72), at(0.31, 0.76 - k * 0.1), at(0.62, 0.36), at(0.74, 0.38), at(1, 0)]);
    if (p.s * w < 5) return;
    p.stroke([at(0, 1), at(-0.06, 0.8), at(0.08, 0.62), at(-0.04, 0.44), at(0.1, 0.22 + k * 0.1)], INK);
    if (p.s * w < 9) return;
    p.stroke([at(0.2, 0.72), at(0.26, 0.54), at(0.4, 0.4)], INK); p.stroke([at(0.62, 0.36), at(0.6, 0.2), at(0.68, 0.08)], INK);
    p.stroke([at(-0.3, 0.7 + k * 0.1), at(-0.36, 0.5), at(-0.28, 0.34)], INK);
    if (p.s * w > 22) { p.stroke([at(0.04, 0.82), at(0.16, 0.58)], INK); p.stroke([at(0.08, 0.62), at(0.24, 0.34), at(0.22, 0.2)], INK); p.stroke([at(-0.6, 0.28), at(-0.62, 0.14)], INK); p.stroke([at(0.74, 0.38), at(0.82, 0.22)], INK); }
  }
  // one smooth rolling hill, leaning a little, with a few lines that follow its slope
  function rise(p, cx, w, h, lean) {
    const n = 22, y = t => h * Math.pow(Math.sin(Math.PI * t), 1.5), x = t => cx - w + 2 * w * t + Math.sin(Math.PI * t) * lean * w;
    const top = []; for (let i = 0; i <= n; i++) top.push([x(i / n), y(i / n)]);
    land(p, top);
    if (p.s * w < 16) return;
    const contour = (drop, a, b) => { const c = []; for (let i = 0; i <= 8; i++) { const t = a + (b - a) * i / 8; c.push([x(t), y(t) - h * drop]); } p.stroke(c.filter(q => q[1] > 0.01), INK); };
    contour(0.17, 0.56, 0.8); contour(0.34, 0.62, 0.84); if (p.s * w > 30) { contour(0.5, 0.66, 0.84); contour(0.14, 0.24, 0.38); }
  }

  // a rugged fell: stepped shoulders, a broken top and bands of bare rock, but no sharp peaks
  function fell(p, cx, w, h, k) {
    const j = i => (hash(i, Math.floor(k * 9973), 8) - 0.5) * 0.1;                 // each one breaks differently
    const shape = [[-1, 0], [-0.82, 0.24], [-0.68, 0.3], [-0.54, 0.58], [-0.4, 0.6], [-0.24, 0.86], [-0.1, 0.83], [0.04, 0.98], [0.26, 0.95], [0.36, 0.78], [0.54, 0.72], [0.66, 0.46], [0.82, 0.4], [1, 0]];
    const flip = k < 0.5 ? -1 : 1, at = (x, y) => [cx + x * w * flip, Math.max(0, y) * h];
    land(p, shape.map(([x, y], i) => at(x, y && y + j(i))));
    if (p.s * w < 14) return;
    const band = (pts, drop) => {                                                  // a rock edge with the face falling below it
      p.stroke(pts.map(([x, y]) => at(x, y)), INK);
      if (p.s * w > 24) for (let i = 1; i < pts.length; i++) { const [ax, ay] = pts[i - 1], [bx, by] = pts[i];
        for (const t of [0.25, 0.7]) { const x = ax + (bx - ax) * t, y = ay + (by - ay) * t; p.stroke([at(x, y), at(x + 0.02, y - drop * (0.6 + t * 0.5))], INK); } }
    };
    band([[-0.2, 0.72], [-0.02, 0.68], [0.1, 0.76], [0.3, 0.7]], 0.14);
    band([[-0.56, 0.4], [-0.38, 0.43], [-0.26, 0.36], [-0.1, 0.4]], 0.11);
    band([[0.36, 0.5], [0.52, 0.44], [0.64, 0.28]], 0.09);
    if (p.s * w > 36) { p.stroke([at(0.04, 0.98), at(0.1, 0.86), at(0.06, 0.78)], INK); p.stroke([at(0.14, 0.52), at(0.3, 0.34), at(0.34, 0.16)], INK); p.stroke([at(-0.7, 0.16), at(-0.54, 0.14), at(-0.46, 0.06)], INK); }
  }

  const ART = {
    M(p, v) {                                              // a knot of snowy peaks, one behind another
      const t = 0.9 + v * 0.4;
      peak(p, -0.5 + v * 0.2, 0.74, t * 0.72, (v * 5) % 1);
      peak(p, 0.56 - v * 0.15, 0.76, t * 0.66, (v * 9) % 1);
      peak(p, 0.02 + (((v * 7) % 1) - 0.5) * 0.3, 0.98, t, (v * 3) % 1);
      peak(p, -0.82, 0.48, t * 0.34, v); peak(p, 0.8, 0.5, t * 0.3, 1 - v);
    },
    F(p, v) {                                              // a broadleaf wood of oaks, limes and birches, back row first
      const trees = [[-0.66, 0.1, 0.5], [0.04, 0.13, 0.58], [0.7, 0.1, 0.46], [-0.9, 0, 0.4], [-0.34, 0, 0.62], [0.34, 0, 0.52], [0.9, 0, 0.42]];
      trees.forEach(([x, y, h], i) => tree(p, x, y * 0.4, h * 1.45 * (0.86 + ((v * (i + 3) * 5) % 1) * 0.3), (i + Math.floor(v * 7)) % 3));
    },
    d(p, v) {                                              // low downs rolling one behind another
      if ((v * 17) % 1 < 0.25) fell(p, -0.25 + v * 0.3, 0.8, 0.36 + v * 0.08, (v * 11) % 1); else rise(p, -0.3 + v * 0.3, 0.86, 0.3 + v * 0.08, 0.18);
      rise(p, 0.52 - v * 0.2, 0.74, 0.22, -0.14);
      rise(p, -0.45, 0.72, 0.15 + v * 0.05, -0.1);
      rise(p, 0.3, 0.6, 0.09, 0.12);
    },
    H(p, v) {                                              // high rolling hills, three deep
      const h = 0.56 + v * 0.2;
      if ((v * 13) % 1 < 0.5) {                            // about half are rough fells, with a smooth shoulder in front
        fell(p, 0.3 - v * 0.4, 0.98, h * 1.12, (v * 3) % 1); fell(p, -0.55 + v * 0.2, 0.82, h * 0.72, (v * 7) % 1);
        rise(p, 0.5, 0.8, h * 0.34, 0.1); rise(p, -0.2, 0.9, h * 0.2, -0.16); return;
      }
      rise(p, 0.34 - v * 0.5, 0.95, h, 0.14);
      rise(p, -0.52 + v * 0.2, 0.86, h * 0.68, -0.12);
      rise(p, 0.55, 0.78, h * 0.48, 0.1);
      rise(p, -0.1 + v * 0.2, 0.9, h * 0.24, -0.16);
      if (v < 0.25) { const top = 0.34 - v * 0.5 + 0.14 * 0.95; p.shape([[top - 0.09, h - 0.03], [top - 0.04, h + 0.08], [top + 0.03, h + 0.09], [top + 0.09, h - 0.03]], SNOW, INK); }    // a cairn
    },
    B(p, v) {                                              // the ice barrier: a towering cliff of ice, neighbouring stretches running together
      const h = 1.0 + v * 0.3;
      const top = [[-1.25, h * 0.88], [-1.0, h * 1.06], [-0.86, h * 0.86], [-0.6, h * 0.93], [-0.42, h * 1.16], [-0.3, h * 0.92], [-0.02, h * 0.98], [0.16, h * 0.82], [0.4, h * 1.1], [0.6, h * 0.9], [0.86, h * 1.02], [1.25, h * 0.9]];
      p.shape([[-1.25, 0], ...top, [1.25, 0]], SNOW); p.stroke(top, INK);
      // deep crevasses, solid and tapering
      for (const [x, y1, y0, w] of [[-0.86, 0.86, 0.12, 0.09], [-0.3, 0.92, 0.42, 0.07], [0.16, 0.82, 0, 0.12], [0.6, 0.9, 0.3, 0.08]])
        p.shape([[x, h * y1], [x + w * 0.9, h * (y0 + y1) * 0.55], [x + w * 0.35, h * y0], [x + w * 0.2, h * (y0 + y1) * 0.45]], INK);
      // the fluted face
      if (p.s > 12) for (const [x, y1, y0] of [[-1.08, 0.8, 0.3], [-0.62, 0.78, 0.04], [-0.5, 0.95, 0.5], [-0.08, 0.7, 0.2], [0.4, 0.96, 0.22], [0.48, 0.6, 0.04], [0.94, 0.82, 0.36], [1.06, 0.62, 0.1]]) p.stroke([[x, h * y1], [x + 0.03, h * (y0 + y1) / 2], [x, h * y0]], INK);
      for (const [a, b] of [[-1.25, -0.7], [-0.36, 0.06], [0.72, 1.25]]) p.stroke([[a, 0.02], [(a + b) / 2, 0.1], [b, 0.02]], INK);      // fallen ice at the foot
    },
    P(p, v) {                                              // blocks and blades of ice heaved up out of the snow
      for (const [x, w, h, lean] of [[-0.5, 0.3, 0.46, -0.12], [0.08, 0.36, 0.7, 0.1], [0.58, 0.26, 0.36, 0.14]]) {
        const hh = h * (0.8 + ((v * (x + 2) * 7) % 1) * 0.4);
        land(p, [[x - w, 0], [x - w * 0.7 + lean, hh * 0.66], [x - w * 0.15 + lean, hh * 0.58], [x + w * 0.2 + lean, hh], [x + w * 0.75 + lean * 0.5, hh * 0.5], [x + w, 0]]);
        p.shape([[x + w * 0.2 + lean, hh], [x + w * 0.75 + lean * 0.5, hh * 0.5], [x + w, 0], [x + w * 0.55, 0], [x + w * 0.3 + lean * 0.5, hh * 0.45]], null, INK);
        if (p.s > 20) for (const k of [0.5, 0.68]) p.stroke([[x + w * k + lean * 0.4, hh * 0.4], [x + w * (k + 0.12), hh * 0.08]], INK);
        p.stroke([[x - w * 0.7 + lean, hh * 0.66], [x - w * 0.25, hh * 0.3], [x - w * 0.4, 0]], INK);
      }
    },
    T(p) {                                                 // a slim watch tower on its mound, mirrored about the middle
      land(p, [[-0.56, 0], [-0.36, 0.07], [-0.18, 0.12], [0.18, 0.12], [0.36, 0.07], [0.56, 0]]);
      p.shape([[-0.17, 0.12], [-0.13, 0.98], [0.13, 0.98], [0.17, 0.12]], SNOW, INK); shade(p, 0.06, 0.11, 0.16, 0.94);
      p.box(-0.2, 0.98, 0.2, 1.08, SNOW, INK); crenels(p, -0.2, 0.2, 1.08, 4, 0.07);
      p.shape([[-0.15, 1.15], [0, 1.46], [0.15, 1.15]], SNOW, INK); p.box(-1.5 / p.s, 1.45, 0, 1.52, SNOW);
      slit(p, 0, 0.74, 0.14); slit(p, 0, 0.48, 0.12);
      door(p, 0, 0.075, 0.25, 0.12);
    },
    C(p) {                                                 // a citadel: two flanking towers, a high central keep and one great gate
      for (const x of [-0.8, 0.8]) { p.box(x - 0.15, 0, x + 0.15, 0.62, SNOW, INK); p.shape([[x - 0.2, 0.62], [x, 0.94], [x + 0.2, 0.62]], SNOW, INK); slit(p, x, 0.3, 0.16); shade(p, x + 0.05, x + 0.12, 0.04, 0.58); }
      p.box(-0.3, 0.4, 0.3, 0.9, SNOW, INK); crenels(p, -0.3, 0.3, 0.9, 5, 0.09); slit(p, -0.13, 0.62, 0.15); slit(p, 0.13, 0.62, 0.15);
      p.shape([[-0.68, 0], [-0.6, 0.46], [0.6, 0.46], [0.68, 0]], SNOW, INK); crenels(p, -0.6, 0.6, 0.46, 9, 0.08);
      gate(p, 0, 0.14, 0.3); slit(p, -0.42, 0.16, 0.14); slit(p, 0.42, 0.16, 0.14);
    },
    K(p) {                                                 // a squat keep with a turret at each corner
      for (const x of [-0.4, 0.4]) { p.box(x - 0.11, 0, x + 0.11, 0.66, SNOW, INK); crenels(p, x - 0.13, x + 0.13, 0.66, 3, 0.08); slit(p, x, 0.34, 0.14); }
      p.box(-0.29, 0, 0.29, 0.52, SNOW, INK); crenels(p, -0.29, 0.29, 0.52, 5, 0.08);
      slit(p, -0.14, 0.32, 0.1); slit(p, 0.14, 0.32, 0.1);
      door(p, 0, 0.08, 0.23);
    },
    V(p) {                                                 // an English hamlet: church, thatched cottages, a tree and a dry-stone wall
      tree(p, 0.98, 0.03, 0.88, 0); tree(p, -1.06, 0.04, 0.76, 1);
      church(p, 0.02);
      cottage(p, -0.68, 0.3, 0.2, 0.24, true);
      cottage(p, 0.82, 0.24, 0.17, 0.2);
      cottage(p, -0.18, 0.2, 0.14, 0.17);
      for (const [a, b] of [[-1.1, -0.5], [0.3, 1.12]]) { p.box(a, -0.05, b, 0.035, SNOW, INK); if (p.s > 30) for (let x = a + 0.07; x < b - 0.03; x += 0.11) p.stroke([[x, -0.05], [x + 0.02, 0.035]], INK); }
    },
    W(p, v) {                                              // a little outcrop of hawthorns
      const k = Math.floor(v * 9973);
      thorn(p, -0.72, 0.62 + v * 0.12, k + 1); thorn(p, 0.68, 0.5 + ((v * 7) % 1) * 0.16, k + 2); thorn(p, -0.02, 0.88 + ((v * 3) % 1) * 0.16, k + 3);
    },
    Y(p, v) { yew(p, 0.98 + v * 0.2, Math.floor(v * 9973)); },
    S(p) {
      const stone = (x, w, h, lean) => { p.shape([[x - w, 0], [x - w + lean, h], [x + w * 0.6 + lean, h + 0.04], [x + w, 0]], SNOW, INK); p.shape([[x + w * 0.1 + lean, h], [x + w * 0.6 + lean, h + 0.04], [x + w, 0], [x + w * 0.2, 0]], INK); };
      stone(-0.8, 0.12, 0.4, 0.04); stone(-0.34, 0.13, 0.62, 0); stone(0.14, 0.13, 0.64, 0); p.box(-0.52, 0.63, 0.34, 0.76, SNOW, INK); stone(0.62, 0.12, 0.48, -0.03); stone(0.95, 0.08, 0.26, 0.05);
    },
    R(p) {                                                 // a ruined abbey: a broken gable with its great window, a pier at each side
      const half = [[-0.36, 0], [-0.36, 0.6], [-0.28, 0.55], [-0.2, 0.74], [-0.11, 0.69], [0, 0.88]], both = pts => pts.concat(pts.slice(0, -1).reverse().map(([x, y]) => [-x, y]));
      p.shape(both(half), SNOW, INK);
      p.shape(both([[-0.14, 0.14], [-0.14, 0.42], [-0.09, 0.54], [0, 0.63]]), INK);
      p.box(-1.5 / p.s, 0.14, 0, 0.6, SNOW); if (p.s > 24) p.box(-0.14, 0.36, 0, 0.36 + 1.5 / p.s, SNOW);
      for (const x of [-0.66, 0.66]) { p.shape([[x - 0.09, 0], [x - 0.09, 0.46], [x - 0.03, 0.42], [x + 0.02, 0.54], [x + 0.09, 0.47], [x + 0.09, 0]], SNOW, INK); slit(p, x, 0.18, 0.15); }
      p.stroke([[-0.57, 0.3], [-0.52, 0.42], [-0.43, 0.48]], INK); p.stroke([[0.57, 0.3], [0.52, 0.42], [0.43, 0.48]], INK);
      p.box(-0.55, 0, -0.45, 0.07, SNOW, INK); p.box(0.45, 0, 0.55, 0.07, SNOW, INK);
    },
    L(p) {                                                 // a frozen mere lies flat on the ground
      const pts = []; for (let i = 0; i < 18; i++) { const a = Math.PI * 2 * i / 18; pts.push([Math.cos(a) * (0.95 + (i % 3) * 0.07), Math.sin(a) * 0.11]); }
      p.shape(pts, INK, INK);
      p.stroke([[-0.5, 0.03], [-0.1, 0.03]], SNOW); p.stroke([[0.15, -0.04], [0.6, -0.04]], SNOW); p.stroke([[-0.3, -0.07], [-0.05, -0.07]], SNOW);
    },
    X(p, v) {                                              // the wastes: a broken, jagged skyline, never twice the same
      const k = Math.floor(v * 9973), top = [[-1.2, 0]];
      let x = -1.0;
      for (let i = 0; x < 1.0; i++) { top.push([x, i % 2 ? 0.04 + hash(i, k, 1) * 0.16 : 0.14 + Math.pow(hash(i, k, 2), 2) * 0.62]); x += 0.14 + hash(i, k, 3) * 0.3; }
      top.push([1.2, 0]); land(p, top);
      if (p.s > 30) for (let i = 1; i < top.length - 1; i++) if (top[i][1] > 0.34 && hash(i, k, 4) < 0.5) p.stroke([top[i], [top[i][0] + (hash(i, k, 5) - 0.5) * 0.14, top[i][1] * 0.6], [top[i][0] + (hash(i, k, 6) - 0.5) * 0.2, top[i][1] * 0.25]], INK);
    }
  };

  // one standing stone. 'slab' is a tall thin flag with a slanting top, 'boulder' a squat rounded one, 'post' a rough pillar
  function monolith(p, kind, h, k) {
    const r = i => hash(i, Math.floor(k * 9973), 57), lean = (r(1) - 0.5) * h * 0.14;
    const w = h * { slab: 0.2, boulder: 0.46, post: 0.17 }[kind] * (0.8 + r(2) * 0.45);
    const top = kind === 'slab' ? [[-w * 0.85, h * (0.68 + r(3) * 0.2)], [w * 0.15, h * (0.95 + r(4) * 0.05)], [w * 0.9, h * (0.8 + r(5) * 0.2)]]
      : kind === 'boulder' ? [[-w * 0.95, h * 0.55], [-w * 0.45, h * 0.94], [w * 0.3, h], [w * 0.9, h * 0.62]]
      : [[-w * 0.8, h * 0.82], [-w * 0.2, h], [w * 0.55, h * 0.93], [w * 0.8, h * 0.7]];
    if (kind === 'boulder') {                                                        // weathered stones, no two alike
      // [left, right] outlines from the foot up and over: a leaning flag, a broad shouldered block, a thin uneven pillar
      const form = Math.floor(r(9) * 3), tip = (r(3) - 0.5) * 0.3;
      const out = [
        [[-0.6, 0], [-0.74, 0.46], [-0.5, 0.9], [-0.2, 1.04], [0.62, 0.76], [0.8, 0.4], [0.66, 0]],
        [[-0.84, 0], [-0.96, 0.34], [-0.7, 0.7], [-0.04, 0.78], [0.34, 0.92], [0.78, 0.8], [0.94, 0.3], [0.8, 0]],
        [[-0.42, 0], [-0.52, 0.5], [-0.34, 0.82], [0.12, 1.14], [0.42, 0.98], [0.36, 0.56], [0.52, 0]]
      ][form].map(([x, y], i) => [(x + (hash(i, Math.floor(k * 9973), 58) - 0.5) * 0.18 + y * tip) * w, y * h]);
      p.shape(out, SNOW, INK);
      const n = out.length, side = out[n - 2], foot = out[n - 1], crown = out[n - 3];
      p.shape([crown, side, foot, [foot[0] * 0.5, 0], [side[0] * 0.55, side[1] * 0.9]], INK);   // the shaded side
      if (p.s * h > 20) p.stroke([[-w * 0.36, h * 0.3], [-w * 0.14, h * 0.5], [-w * 0.2, h * 0.64]], INK);
      return;
    }
    const lift = ([x, y]) => [x + lean * y / h, y], face = [[-w, 0], ...top.map(lift), [w, 0]];
    p.shape(face, SNOW, INK);
    const edge = lift(top[top.length - 1]);
    p.shape([[w * 0.35, 0], lift([w * 0.25, h * 0.6]), edge, [w, 0]], INK);          // the shaded side
    if (p.s * h > 34) { p.stroke([lift([-w * 0.45, h * 0.3]), lift([-w * 0.1, h * 0.52])], INK); p.stroke([lift([-w * 0.5, h * 0.62]), lift([-w * 0.3, h * 0.66])], INK); }
  }
  // where the stones of each monument stand, in leagues from the middle of its own square: [east, south, height, kind]
  const ring = (n, radius, kind, h, vary) => Array.from({ length: n }, (_, i) => { const a = Math.PI * 2 * (i + 0.5) / n;
    return [Math.cos(a) * radius, Math.sin(a) * radius, h + hash(i, n, 61) * vary, kind]; });
  const RINGS = { O: ring(9, 0.75, 'boulder', 0.2, 0.12).concat([[0, 0, 0.34, 'post']]), G: ring(14, 1.35, 'slab', 0.6, 0.38) };

  const half = document.createElement('canvas');
  function mirrored(ctx, art, v, cx, base, size, MID) {   // draw the left half and reflect it, so buildings stand true
    const H = ctx.canvas.height; if (half.width !== MID * 2 || half.height !== H) { half.width = MID * 2; half.height = H; }
    const b = half.getContext('2d'); b.clearRect(0, 0, MID * 2, H);
    art(pen(b, MID, base, size, 1), v);
    ctx.drawImage(half, 0, 0, MID, H, cx - MID, 0, MID, H);
    ctx.save(); ctx.translate(cx + MID, 0); ctx.scale(-1, 1); ctx.drawImage(half, 0, 0, MID, H, 0, 0, MID, H); ctx.restore();
  }
  function despeckle(ctx, W, k) {                         // any speck of ink of a few pixels, alone on the snow, is removed
    const y0 = HORIZON * k, h = (VIEW_Y + VIEW_H) * k - y0, img = ctx.getImageData(0, y0, W, h), d = img.data, seen = new Uint8Array(W * h);
    const ink = i => d[i * 4] < 128;
    for (let start = 0; start < W * h; start++) {
      if (seen[start] || !ink(start)) continue;
      const bit = [start]; seen[start] = 1; let atTop = false;
      for (let n = 0; n < bit.length; n++) {
        const x = bit[n] % W, y = (bit[n] / W) | 0; if (y === 0) atTop = true;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const nx = x + dx, ny = y + dy, k = ny * W + nx;
          if (nx >= 0 && nx < W && ny >= 0 && ny < h && !seen[k] && ink(k)) { seen[k] = 1; bit.push(k); } }
      }
      if (bit.length <= 5 * k * brush && !atTop) for (const i of bit) { d[i * 4] = 242; d[i * 4 + 1] = 245; d[i * 4 + 2] = 255; }
    }
    ctx.putImageData(img, 0, y0);
  }
  // w is the width of the picture in classic pixels, k how many times finer it is drawn
  function drawView(ctx, map, x, y, dir, w = W, k = 1) {
    brush = k > 1 ? 2 : 1;
    const wide = w * k, hor = HORIZON * k, top = VIEW_Y * k, tall = VIEW_H * k, reach = w / 2 / FOCAL;
    ctx.save(); ctx.beginPath(); ctx.rect(0, top, wide, tall); ctx.clip();
    ctx.fillStyle = SKY; ctx.fillRect(0, top, wide, hor - top);
    ctx.fillStyle = SNOW; ctx.fillRect(0, hor, wide, top + tall - hor);
    // clean snow everywhere, with a few cracks in the ice realm
    if (y < barrierRow(x)) for (let i = 0; i < 4; i++) {
      const d = 0.15 + hash(i, x * 41 + y, dir) * 0.85, yy = HORIZON + 4 + Math.floor(d * d * 62), xx = 8 + Math.floor(hash(i, y * 37 + x, 2) * (w - 16)), n = 1 + Math.floor((yy - HORIZON) / 22);
      line(ctx, [(xx - n * 3) * k, yy * k], [(xx + n * 3) * k, (yy + (i % 2 ? n : -n)) * k], INK);
    }
    const [vx, vy] = DIRS[dir], L = Math.hypot(vx, vy), fx = vx / L, fy = vy / L, list = [];
    const span = Math.ceil(FAR * Math.max(1, reach)) + 2;
    for (let dy = -span; dy <= span; dy++) for (let dx = -span; dx <= span; dx++) {
      const mx = x + dx, my = y + dy, ch = (mx < 0 || my < 0 || mx >= N || my >= N) ? 'X' : map[my][mx];
      if (ch === '.') continue;
      const see = (ex, ey, stone) => {                                     // add one thing, if it is in sight
        const f = ex * fx + ey * fy, s = ey * fx - ex * fy;                // how far ahead and how far right
        if (f >= 0.65 && f <= FAR && Math.abs(s) <= f * (reach + 0.05) + 1.2) list.push({ ch, f, s, mx, my, stone });
      };
      if (RINGS[ch]) RINGS[ch].forEach((st, i) => see(dx + st[0], dy + st[1], [st[3], st[2], i]));
      else if (ch === 'A') {                                               // a stone to either side of the path
        const way = WAYS.find(([[ax, ay], [bx, by]]) => mx >= Math.min(ax, bx) && mx <= Math.max(ax, bx) && my >= Math.min(ay, by) && my <= Math.max(ay, by));
        const ns = way && way[0][0] === way[1][0];
        for (const side of [-1, 1]) see(dx + (ns ? side * 0.48 : 0), dy + (ns ? 0 : side * 0.48), ['post', 0.36 + hash(mx, my, side + 63) * 0.18, side]);
      } else see(dx, dy);
    }
    list.sort((a, b) => b.f - a.f || Math.abs(b.s) - Math.abs(a.s));
    for (const o of list) {
      const v = hash(o.mx, o.my, 5);
      const cx = wide / 2 + o.s / o.f * FOCAL * k, base = hor + EYE * k / o.f, size = UNIT * k / o.f;
      if (o.stone) monolith(pen(ctx, cx, base, size, 1), o.stone[0], o.stone[1], hash(o.mx, o.my, o.stone[2] + 70));
      else if ('TCKR'.includes(o.ch)) mirrored(ctx, ART[o.ch], v, Math.round(cx), base, size, 160 * k);
      else ART[o.ch](pen(ctx, cx, base, size, o.ch === 'W' ? (fy > 0 ? -1 : 1) : hash(o.mx, o.my, 9) < 0.5 ? -1 : 1), v);
    }
    despeckle(ctx, wide, k);
    ctx.restore();
    brush = 1;
  }

  function make() {
    const map = buildMap();
    const names = {}; for (const [, x, y, n] of PLACES) names[x + ',' + y] = n;
    let pos = { x: 11 + WEST, y: 55, dir: 0 }, mode = 'title', clock = 0, msg = '', msgT = 0;
    try { const s = JSON.parse(localStorage.getItem(SAVE)); if (s && map[s.y] && map[s.y][s.x] && !BLOCKED.includes(map[s.y][s.x])) pos = s; } catch (e) { /* start at the tower */ }
    const save = () => { try { localStorage.setItem(SAVE, JSON.stringify(pos)); } catch (e) { /* carry on */ } };
    for (const [bx, n] of BREACHES) for (let y = barrierRow(bx) - 1; y <= barrierRow(bx) + 2; y++) { names[bx + ',' + y] = n; names[(bx + 1) + ',' + y] = n; }
    const here = (x, y) => names[x + ',' + y] || KIND[map[y][x]];
    const ahead = () => { const [vx, vy] = DIRS[pos.dir]; return [pos.x + vx, pos.y + vy]; };

    function walk() {
      const [nx, ny] = ahead();
      if (BLOCKED.includes(map[ny][nx])) { msg = map[ny][nx] === 'B' ? 'THE ICE BARRIER BARS THE WAY' : 'THE WASTES CANNOT BE CROSSED'; msgT = 1.8; A.beep(120, .2, 'square', .05); return; }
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

    // the size of the picture: classic unless the page asks for the wide one, shaped to fit the screen it has
    const upright = { w: W, h: H, k: 3 }; let view = upright;
    function setView(width, height) {
      view = width ? { w: Math.round(Math.max(300, Math.min(500, 224 * width / height))), h: 224, k: 3 } : upright;
      return [view.w * view.k, view.h * view.k];
    }

    function drawMap(ctx) {                                // always laid out for the classic size; the caller fits it in
      ctx.fillStyle = SNOW; ctx.fillRect(0, 0, W, H);
      A.text(ctx, 'THE FROSTMARCH', W / 2, 6, INK, 2, 'center');
      const C = 3, ox = 0, oy = 0;
      ctx.save(); ctx.translate(16, 22); ctx.scale(192 / (N * C), 192 / (N * C));      // the whole land shrunk to fit
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        const ch = map[y][x], px = ox + x * C, py = oy + y * C; ctx.fillStyle = INK;
        if (ch === 'M') { ctx.fillRect(px + 1, py, 1, 1); ctx.fillRect(px, py + 1, 3, 2); }
        else if (ch === 'H') { ctx.fillRect(px + 1, py + 1, 1, 1); ctx.fillRect(px, py + 2, 1, 1); ctx.fillRect(px + 2, py + 2, 1, 1); }
        else if (ch === 'F') { ctx.fillRect(px, py, 2, 2); ctx.fillRect(px + 2, py + 2, 1, 1); }
        else if (ch === 'W') { ctx.fillRect(px, py, 1, 1); ctx.fillRect(px + 2, py, 1, 1); ctx.fillRect(px + 1, py + 1, 1, 2); }
        else if (ch === 'Y') { ctx.fillRect(px + 1, py, 1, 3); ctx.fillRect(px, py + 1, 3, 1); }
        else if (ch === 'd') ctx.fillRect(px + 1, py + 1, 1, 1);
        else if (ch === 'L') { ctx.fillRect(px, py, 3, 1); ctx.fillRect(px, py + 2, 3, 1); }
        else if (ch === 'B') ctx.fillRect(px, py, 3, 3);
        else if (ch === 'P') ctx.fillRect(px + 1, py, 1, 3);
        else if (ch === 'X') { if ((x + y) % 2) ctx.fillRect(px + 1, py + 1, 1, 1); }
        else if (ch === 'A') ctx.fillRect(px + 1, py + 1, 1, 1);
        else if (ch !== '.') { ctx.fillStyle = '#e01050'; ctx.fillRect(px, py, 3, 3); }
      }
      if (((clock * 3) | 0) % 2 === 0) { const px = ox + pos.x * C, py = oy + pos.y * C, [vx, vy] = DIRS[pos.dir]; ctx.fillStyle = '#e01050'; ctx.fillRect(px - 1, py - 1, 5, 5); ctx.fillRect(px + vx * 5, py + vy * 5, 3, 3); }
      ctx.strokeStyle = '#e01050'; ctx.lineWidth = 1.5;                                    // rings about the hallowed ground
      for (const [x, y] of SACRED) { ctx.beginPath(); ctx.arc(ox + x * C + 1.5, oy + y * C + 1.5, C * 4.5, 0, Math.PI * 2); ctx.stroke(); }
      ctx.restore();
      A.text(ctx, here(pos.x, pos.y) + ' - ' + region(pos.x, pos.y), W / 2, 224, INK, 1, 'center');
      A.text(ctx, 'DOWN OR FIRE: LOOK AGAIN', W / 2, 242, INK, 1, 'center');
    }

    const scene = document.createElement('canvas'), pencil = scene.getContext('2d', { willReadFrequently: true }); let drawn = '';
    function draw(ctx) {
      const { w, h, k } = view, wide = view !== upright, mid = w / 2;
      ctx.save();
      if (mode === 'map') {
        const z = h * k / H;
        ctx.fillStyle = SNOW; ctx.fillRect(0, 0, w * k, h * k);
        ctx.translate(Math.round((w * k - W * z) / 2), 0); ctx.scale(z, z); drawMap(ctx); ctx.restore(); return;
      }
      ctx.fillStyle = SNOW; ctx.fillRect(0, 0, w * k, h * k);
      const seen = pos.x + ',' + pos.y + ',' + pos.dir + ',' + w + ',' + k;
      if (seen !== drawn) {
        if (scene.width !== w * k || scene.height !== h * k) { scene.width = w * k; scene.height = h * k; }
        drawView(pencil, map, pos.x, pos.y, pos.dir, w, k); drawn = seen;
      }
      ctx.drawImage(scene, 0, VIEW_Y * k, w * k, VIEW_H * k, 0, VIEW_Y * k, w * k, VIEW_H * k);
      ctx.scale(k, k);                                     // the words and panels are placed in classic pixels
      A.text(ctx, (names[pos.x + ',' + pos.y] ? 'AERIN STANDS AT' : 'AERIN STANDS IN'), mid, 4, INK, 1, 'center');
      A.text(ctx, here(pos.x, pos.y), mid, 12, INK, 2, 'center');
      A.text(ctx, region(pos.x, pos.y) + ' - LOOKING ' + DNAME[pos.dir], mid, 26, INK, 1, 'center');
      ctx.fillStyle = INK; ctx.fillRect(0, VIEW_Y + VIEW_H, w, 1);
      const [nx, ny] = ahead();
      A.text(ctx, msgT > 0 ? msg : 'AHEAD: ' + here(nx, ny), mid, 216 + (wide ? 0 : 3), msgT > 0 ? '#e01050' : INK, 1, 'center');
      if (!wide) {
        A.text(ctx, 'LEFT RIGHT: TURN', 6, 234, INK); A.text(ctx, 'FIRE: WALK', W - 6, 234, INK, 1, 'right');
        A.text(ctx, 'DOWN: MAP', mid, 245, INK, 1, 'center');
      }
      if (mode === 'title') {
        const x = mid - 98;
        ctx.fillStyle = SNOW; ctx.fillRect(x, 60, 196, 126); ctx.fillStyle = INK; ctx.fillRect(x + 2, 62, 192, 122);
        A.text(ctx, 'FROSTMARCH', mid, 74, SNOW, 4, 'center');
        ['THE PALE QUEEN HOLDS THE NORTH', 'AND WINTER WILL NOT END.', '', 'THIS FIRST PART IS THE LAND ITSELF:', 'WALK IT AND LOOK ABOUT YOU.'].forEach((l, i) => A.text(ctx, l, mid, 106 + i * 10, SNOW, 1, 'center'));
        if (((clock * 2) | 0) % 2 === 0) A.text(ctx, 'TAP OR PRESS FIRE', mid, 168, SNOW, 1, 'center');
      }
      ctx.restore();
    }

    A.debug = A.debug || {};
    A.debug.frostmarch = { map, region, blocked: BLOCKED, breaches: BREACHES, barrierRow, sacred: SACRED, pos: () => pos, go: (x, y, dir) => { pos = { x, y, dir }; mode = 'look'; }, draw, places: PLACES };
    return { update, draw, setView };
  }

  A.games.push({ id: 'frostmarch', name: 'FROSTMARCH', tag: 'PREVIEW', group: 'STRATEGY', dpad3: true, wide: true, fireLabel: 'WALK', make });
})();
