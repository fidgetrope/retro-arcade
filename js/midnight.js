// Midnight Manor: a haunted house of 50 connected rooms. Collect every gem, then reach the master bedroom.
// Whole wings are sealed by gem-locked gates until you have collected enough. Progress is saved on your device.
// Uses the same physics as Deep Dig (shared via Arcade.platform). Original game, art and rooms.
// Controls: LEFT/RIGHT walk (walk up and down stairs), JUMP leaps - the direction is fixed at take-off.
(() => {
  const A = Arcade, P = A.PAL, W = A.W, H = A.H;
  const PL = A.platform;
  if (!PL) return;                                       // needs deepdig.js loaded first
  const { stepPlayer, spikeHit, T, COLS, ROWS, OY, PW, PH, STEP } = PL;
  const MW = 10, MH = 5, RH = ROWS * T, NR = MW * MH;
  const SAVE = 'arcade.midnight.save2';

  const NAMES = [
    'DUSTY ATTIC', 'THE BELFRY', 'CLOCK TOWER', 'THE ORRERY', 'STAR CHAMBER', 'MOONLIT LANDING', 'WEATHERVANE ROOM', 'GARGOYLE WALK', 'CROW ROOST', 'MASTER BEDROOM',
    'THE NURSERY', 'TOY CUPBOARD', 'PORTRAIT GALLERY', 'THE LIBRARY', 'THE STUDY', 'MAP ROOM', 'TROPHY ROOM', 'THE ARMOURY', 'THE CHAPEL', 'BELL RINGERS LOFT',
    'SERVANTS STAIRS', 'LINEN ROOM', 'THE PANTRY', 'THE KITCHEN', 'THE GREAT HALL', 'DINING ROOM', 'CONSERVATORY', 'THE BALLROOM', 'MUSIC ROOM', 'SMOKING ROOM',
    'COAL HOLE', 'BOOT ROOM', 'THE SCULLERY', 'BUTLERS PANTRY', 'WINE CELLAR', 'THE LARDER', 'ICE HOUSE', 'THE LAUNDRY', 'BOILER ROOM', 'POTTING SHED',
    'THE CRYPT', 'BONE VAULT', 'SPIDER TUNNEL', 'THE DUNGEON', 'ECHO CAVERN', 'FLOODED PASSAGE', 'MUSHROOM GROVE', 'SMUGGLERS COVE', 'THE DEEP WELL', 'THE SECRET VAULT'
  ];
  const COLORS = ['#a03a1a', '#2a6ab0', '#7a3aa0', '#1a7a4a', '#a07a1a', '#b02a5a', '#3a8a8a', '#8a5a2a'];
  const LINK = [1, 4, 6, 8];                              // map columns with stairwells (holes) between floors
  const GATE = { 2: 30, 6: 30, 1: 60, 7: 60, 0: 90, 8: 90 };    // boundary after column b needs this many gems
  const bandOf = c => (c >= 3 && c <= 6) ? 0 : (c === 2 || c === 7) ? 1 : (c === 1 || c === 8) ? 2 : 3;
  const GATE_LEVELS = [...new Set(Object.values(GATE))].sort((a, b) => a - b);

  const ZL = [[19, 8, 27], [15, 1, 20], [11, 7, 27], [7, 1, 20], [3, 7, 27]];     // climbing patterns that work with the jump
  const ZR = [[19, 1, 19], [15, 8, 26], [11, 1, 19], [7, 8, 26], [3, 1, 19]];
  const ZL_ITEMS = [[24, 18], [10, 18], [3, 14], [14, 14], [24, 10], [12, 10], [3, 6], [14, 6], [24, 2], [10, 2], [6, 22]];
  const ZR_ITEMS = [[3, 18], [17, 18], [24, 14], [12, 14], [3, 10], [15, 10], [24, 6], [12, 6], [3, 2], [16, 2], [26, 22]];

  const H_ARTS = ['ghost', 'teapot', 'toast', 'barrel', 'jelly', 'teapot', 'toast'];     // things that walk or roll along a floor
  const V_ARTS = ['bat', 'umbrella', 'spider', 'balloon'];                                  // things that bob up and down
  function rngFor(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  const nbr = (ri, dc, dr) => { const c = (ri % MW) + dc, r = Math.floor(ri / MW) + dr; return (c < 0 || c >= MW || r < 0 || r >= MH) ? -1 : r * MW + c; };

  const NONLINK = ['PITS', 'LAKE', 'HURDLES', 'PYR', 'BRIDGE', 'TREAD', 'ISLES', 'DECK', 'HILL', 'FA', 'FD'];
  const nlIndex = ri => { let n = 0; for (let i = 0; i < ri; i++) if (!LINK.includes(i % MW)) n++; return n; };
  const LINKT = ['STAIRS', 'STONES', 'ZL', 'STONES', 'STAIRS'];
  const O_ARTS = ['umbrella', 'balloon', 'teapot', 'jelly'];
  function mirror(s) {                                    // flip a room left-to-right (conveyors swap direction too)
    const m = c => 27 - c;
    s.floors = s.floors.map(([r, a, b, ch]) => [r, m(b), m(a), ch]);
    s.put = s.put.map(([ch, r, a, b]) => [ch === '>' ? '<' : ch === '<' ? '>' : ch, r, m(b), m(a)]);
    s.items = s.items.map(([c, r]) => [m(c), r]);
    if (s.hole) s.hole = [m(s.hole[1]), m(s.hole[0])];
    s.nasties = s.nasties.map(n => n.k === 'h' || n.k === 'b' ? { ...n, c0: m(n.c1), c1: m(n.c0) } : { ...n, c: m(n.c) });
  }
  // ---------- room generation: many different layouts, varied by hazards, items, colours ----------
  function genRoom(ri) {
    const c = ri % MW, r = Math.floor(ri / MW), rng = rngFor(ri * 7919 + 13), band = bandOf(c), spd = (1 + 0.05 * band) * 0.85;
    const inLink = LINK.includes(c), odd = r % 2 === 1;
    const fam = ri === 9 ? 'ZR' : inLink ? LINKT[(ri * 3 + r) % LINKT.length] : NONLINK[(nlIndex(ri) * 7 + 3) % NONLINK.length];
    const down = inLink && r < MH - 1, v = Math.floor(rng() * 3);
    const s = { name: NAMES[ri], col: COLORS[(c * 3 + r * 5) % COLORS.length], fam, floors: [], put: [], items: [], nasties: [] };
    const sp = x => Math.round(x * spd);
    const pick = a => a[Math.floor(rng() * a.length)];
    const h = (rr, c0, c1, k) => s.nasties.push({ k: 'h', r: rr, c0, c1, sp: sp(k), art: pick(H_ARTS) });
    const bb = (c0, c1, r0, r1, k) => s.nasties.push({ k: 'b', c0, c1, r0, r1, sp: sp(k), art: 'bowl' });   // bounces around a box of open air
    const orb = (cc, rr, rx, ry, k) => s.nasties.push({ k: 'o', c: cc, r: rr, rx, ry, sp: sp(k), art: pick(O_ARTS) });   // circles around a point
    let cand, flip = !inLink && rng() < 0.5;
    if (inLink && odd && fam !== 'ZL') flip = true;
    if (fam === 'ZL' || fam === 'ZR') {
      const left = fam === 'ZL' && !(odd);
      if (ri === 9 || odd) { s.floors = ZR; cand = ZR_ITEMS; if (down) s.hole = [22, 24]; if (v === 1) { s.put.push(['c', 19, 9, 18], ['c', 11, 9, 18]); h(18, 1, 6, 24); } else if (v === 2) { s.put.push(['>', 19, 9, 18], ['<', 15, 10, 20], ['>', 11, 9, 18]); h(18, 1, 6, 26); } else { h(18, 1, 6, 24); h(10, 1, 6, 28); } }
      else { s.floors = ZL; cand = ZL_ITEMS; if (down) s.hole = [3, 5]; if (v === 1) { s.put.push(['c', 19, 10, 18], ['c', 11, 9, 19]); h(18, 21, 26, 24); } else if (v === 2) { s.put.push(['<', 19, 10, 20], ['>', 15, 8, 17], ['<', 11, 9, 19]); h(18, 21, 26, 26); } else { h(18, 21, 26, 24); h(10, 21, 26, 28); } }
      void left; flip = false;
    } else if (fam === 'STAIRS') {                                    // a grand staircase with landings, then stepping ledges
      if (down) s.hole = [3, 5];
      s.put = [['#', 22, 7, 7], ['#', 21, 8, 8], ['#', 20, 9, 9], ['#', 19, 10, 10]];
      s.floors = [[19, 11, 13], [15, 14, 21], [11, 22, 26], [7, 15, 21], [3, 22, 26]];
      cand = [[15, 21], [22, 21], [12, 18], [19, 14], [24, 10], [17, 6], [24, 2], [22, 2]];
      if (v === 1) { s.put.push(['^', 22, 19, 21]); h(22, 14, 17, 22); } else if (v === 2) { orb(18, 5, 6, 2, 24); h(22, 14, 24, 20); } else h(22, 14, 24, 22);
    } else if (fam === 'STONES') {                                    // hovering stepping stones up the room
      if (down) s.hole = [3, 5];
      s.floors = [[19, 5, 7], [15, 10, 24], [11, 14, 16], [7, 19, 21], [3, 22, 26]];
      cand = [[6, 18], [11, 14], [15, 10], [20, 6], [24, 2], [9, 21], [18, 21]];
      if (v === 1) { s.floors[1] = [15, 10, 24, 'c']; s.floors[3] = [7, 19, 21, 'c']; h(22, 9, 24, 24); } else if (v === 2) { orb(14, 12, 8, 3, 22); h(22, 10, 24, 22); } else h(22, 9, 24, 24);
    } else if (fam === 'PITS') {                                      // spike pits in the floor: jump them, grab gems in mid-air
      s.put = [['^', 22, 7, 9], ['^', 22, 14, 16], ['^', 22, 21, 23]];
      cand = [[8, 18], [15, 18], [22, 18], [12, 21], [19, 21], [25, 21], [4, 21]];
      pick(H_ARTS); if (v === 1) pick(H_ARTS);                        // keeps each room's gems where they were, so saved games still load
      bb(1, 26, 13, 17, 24);                                          // no patrols between the pits: a ball bouncing at jump height instead
    } else if (fam === 'LAKE') {                                      // a lake of spikes crossed on floating stones
      s.put = [['^', 22, 3, 24]];
      const k = v === 1 ? 'c' : undefined;
      s.floors = [[20, 5, 6], [19, 9, 10], [20, 13, 14, k], [18, 17, 18], [20, 21, 22, k]];
      cand = [[5, 19], [9, 18], [13, 19], [17, 17], [21, 19], [14, 14]];
      if (v === 2) orb(14, 10, 10, 3, 22);
    } else if (fam === 'HURDLES') {                                   // walls to hop, with patrols in the lanes between
      s.put = [['#', 20, 6, 7], ['#', 21, 6, 7], ['#', 22, 6, 7], ['#', 19, 13, 14], ['#', 20, 13, 14], ['#', 21, 13, 14], ['#', 22, 13, 14], ['#', 20, 20, 21], ['#', 21, 20, 21], ['#', 22, 20, 21]];
      cand = [[6, 18], [13, 17], [20, 18], [9, 21], [16, 21], [24, 21]];
      if (v === 1) { s.floors = [[15, 8, 11]]; cand.push([9, 14]); h(22, 8, 11, 24); h(22, 15, 18, 26); } else if (v === 2) { s.put.push(['^', 22, 16, 18]); h(22, 8, 11, 26); } else { h(22, 8, 11, 24); h(22, 15, 18, 26); }
    } else if (fam === 'PYR') {                                       // a stepped pyramid with ledges beside it
      s.put = [['#', 22, 4, 23], ['#', 21, 7, 20], ['#', 20, 10, 17], ['#', 19, 12, 15]];
      s.floors = [[15, 6, 9], [15, 18, 21]];
      cand = [[13, 17], [14, 17], [7, 14], [19, 14], [2, 21], [25, 21]];
      if (v === 1) bb(2, 25, 2, 9, 30); else if (v === 2) orb(14, 9, 9, 3, 20); else { h(14, 6, 9, 22); h(14, 18, 21, 24); }
    } else if (fam === 'BRIDGE') {                                    // crumbling bridge sections over a spike floor
      s.put = [['^', 22, 5, 22]];
      s.floors = [[19, 5, 8, 'c'], [19, 12, 15, 'c'], [19, 19, 22, 'c']];
      cand = [[6, 18], [13, 18], [20, 18], [10, 17], [17, 17]];
      if (v === 1) orb(14, 10, 9, 2, 22);
    } else if (fam === 'TREAD') {                                     // conveyor belts, floor and ledges
      s.put = [['>', 23, 2, 13], ['<', 23, 14, 25], ['<', 19, 2, 11], ['>', 15, 12, 22], ['<', 11, 3, 10]];
      cand = [[7, 18], [18, 14], [8, 10], [13, 22], [22, 22]];
      if (v === 1) { h(18, 4, 10, 24); h(14, 12, 22, 26); } else if (v === 2) { h(14, 12, 22, 26); } else h(18, 4, 10, 22);
    } else if (fam === 'ISLES') {                                     // floating islands over a spiked floor
      s.put = [['^', 22, 12, 14]];
      s.floors = [[20, 2, 5], [17, 8, 10], [14, 13, 17], [11, 20, 23], [8, 24, 26], [18, 19, 25]];
      cand = [[3, 19], [9, 16], [15, 13], [21, 10], [25, 7], [18, 21]];
      if (v === 1) h(13, 13, 16, 20); else if (v === 2) bb(1, 12, 2, 9, 30);
    } else if (fam === 'DECK') {                                      // a staircase up to a long upper deck
      s.put = [['#', 22, 2, 5], ['#', 21, 3, 5], ['#', 20, 4, 5], ['#', 19, 5, 5], ['#', 22, 22, 25], ['#', 21, 22, 24], ['#', 20, 22, 23], ['#', 19, 22, 22]];
      s.floors = [[15, 6, 21]];
      cand = [[10, 14], [18, 14], [14, 14], [10, 21], [17, 21], [13, 21]];
      if (v === 1) { h(22, 8, 20, 22); } else if (v === 2) { s.put.push(['c', 15, 12, 15]); h(22, 8, 20, 22); h(14, 16, 20, 22); } else { h(14, 8, 20, 24); h(22, 8, 20, 22); }
    } else if (fam === 'HILL') {
      s.floors = [[15, 1, 8], [15, 19, 26], [11, 10, 17]];
      s.put = [['#', 22, 3, 24], ['#', 21, 5, 22], ['#', 20, 7, 20], ['#', 19, 9, 18], ['^', 18, 14, 15]];
      cand = [[11, 18], [17, 18], [3, 14], [6, 14], [21, 14], [24, 14], [12, 10], [15, 10]];
      if (v === 1) h(18, 10, 13, 24); else if (v === 2) bb(2, 9, 2, 9, 30); else { s.put.push(['>', 19, 10, 13]); h(18, 16, 17, 20); }
    } else if (fam === 'FA') {
      s.floors = [[19, 3, 7], [15, 9, 20], [11, 15, 19], [7, 21, 26]];
      s.put = [['^', 22, 16, 18], ['^', 22, 22, 24]];
      cand = [[5, 18], [11, 14], [17, 10], [23, 6], [2, 22], [26, 22], [10, 22], [13, 22]];
      if (v === 1) { h(22, 9, 14, 24); bb(1, 12, 2, 6, 32); } else if (v === 2) { s.put.push(['>', 23, 9, 14]); h(22, 9, 14, 22); } else h(22, 9, 14, 26);
    } else {                                                          // FD
      s.floors = [[19, 20, 24], [15, 7, 18], [11, 8, 12], [7, 1, 6]];
      s.put = [['^', 22, 9, 11], ['^', 22, 3, 5]];
      cand = [[22, 18], [16, 14], [10, 10], [4, 6], [26, 22], [1, 22], [17, 22], [13, 22]];
      if (v === 1) { h(22, 13, 18, 24); bb(15, 26, 2, 6, 32); } else if (v === 2) { s.put.push(['<', 23, 13, 18]); h(22, 13, 18, 22); } else h(22, 13, 18, 26);
    }
    // pick 2 or 3 gems from the candidates
    const pool = cand.slice(); const n = 2 + (rng() < 0.5 ? 1 : 0);
    for (let i = 0; i < n && pool.length; i++) s.items.push(pool.splice(Math.floor(rng() * pool.length), 1)[0]);
    if (flip) mirror(s);
    if (ri === 9) s.exit = [24, 21];                                              // master bedroom: the finish
    return s;
  }
  const ROOMS = Array.from({ length: NR }, (_, i) => genRoom(i));
  const START_RI = 2 * MW + 4;                                                     // the Great Hall
  const START = { ri: START_RI, x: 6 * T + 1, y: 21 * T };

  const gateNeed = (ri, side) => GATE[side === 'L' ? (ri % MW) - 1 : (ri % MW)] || 0;
  function buildGrid(ri) {
    const s = ROOMS[ri], gr = [];
    for (let r = 0; r < ROWS; r++) gr.push(new Array(COLS).fill(' '));
    for (let c = 0; c < COLS; c++) if (!(s.hole && c >= s.hole[0] && c <= s.hole[1])) gr[23][c] = '#';
    const L = nbr(ri, -1, 0) >= 0, R = nbr(ri, 1, 0) >= 0;                       // doors at floor level where a neighbour exists
    for (let r = 0; r < 23; r++) {
      if (!(L && r >= 20)) gr[r][0] = '#'; else if (gateNeed(ri, 'L')) gr[r][0] = 'G';
      if (!(R && r >= 20)) gr[r][COLS - 1] = '#'; else if (gateNeed(ri, 'R')) gr[r][COLS - 1] = 'G';
    }
    for (const [r, a, b, ch] of s.floors) for (let c = a; c <= b; c++) gr[r][c] = ch || '#';
    for (const [ch, r, a, b] of s.put) for (let c = a; c <= b; c++) gr[r][c] = ch;
    return gr;
  }
  // tile lookup that sees into neighbouring rooms; locked gates count as solid walls
  // Climbing up through a hole in the ceiling only works with a straight-up jump from right underneath it,
  // so ordinary jumps near the top of a room bump the ceiling instead of whisking you into the room above.
  function tileAt(grids, ri, c, r, gems, p) {
    const q = tileAt0(grids, ri, c, r, gems);
    if (r === -1 && p && q === ' ' && p.vy < 0) {
      const ok = p.dl === 0 && tileAt0(grids, ri, Math.floor(p.x / T), -1, gems) === ' ' && tileAt0(grids, ri, Math.floor((p.x + PW - 0.001) / T), -1, gems) === ' ';
      if (!ok) return '#';
    }
    return q;
  }
  function tileAt0(grids, ri, c, r, gems) {
    if (r < 0) { ri = nbr(ri, 0, -1); if (ri < 0) return '#'; r += ROWS; }
    else if (r >= ROWS) { ri = nbr(ri, 0, 1); if (ri < 0) return '#'; r -= ROWS; }
    if (c < 0) { ri = nbr(ri, -1, 0); if (ri < 0) return '#'; c += COLS; }
    else if (c >= COLS) { ri = nbr(ri, 1, 0); if (ri < 0) return '#'; c -= COLS; }
    const ch = grids[ri][r][c];
    if (ch === 'G') return gems >= gateNeed(ri, c === 0 ? 'L' : 'R') ? ' ' : '#';
    return ch;
  }
  function transit(s) {                                  // switch room when the player's middle crosses an edge
    const p = s.p, cx = p.x + PW / 2, cy = p.y + PH / 2; let n;
    if (cx < 0 && (n = nbr(s.ri, -1, 0)) >= 0) { s.ri = n; p.x += W; return true; }
    if (cx > W && (n = nbr(s.ri, 1, 0)) >= 0) { s.ri = n; p.x -= W; return true; }
    if (cy < 0 && (n = nbr(s.ri, 0, -1)) >= 0) {
      s.ri = n; p.y += RH; p.apex += RH;
      const hl = ROOMS[n].hole;                                                    // popped up through a doorway: step out onto the floor beside it
      if (hl && p.dl === 0) { p.x = hl[0] < 14 ? (hl[1] + 1) * T + 1 : hl[0] * T - PW - 1; p.y = 23 * T - PH; p.vy = 0; p.on = true; p.apex = p.y; }
      return true;
    }
    if (cy > RH && (n = nbr(s.ri, 0, 1)) >= 0) { s.ri = n; p.y -= RH; p.apex -= RH; return true; }
    return false;
  }
  const TOTAL = ROOMS.reduce((n, r) => n + r.items.length, 0);
  const newBody = (x, y) => ({ x, y, vy: 0, on: true, dl: 0, face: 1, apex: y, st: true });

  function make() {
    const hiKey = 'midnight';
    let g, grids, p, nas, cr, acc = 0, stand = 0;
    const SK = ['.XXXXX.', 'XXXXXXX', 'X..X..X', 'XXXXXXX', '.XXXXX.', '.X.X.X.'];
    const gemsGot = () => g.got.reduce((n, a) => n + a.filter(Boolean).length, 0);
    const tile = (c, r) => tileAt(grids, g.room, c, r, g.gems, p);

    function freshState() {
      return { state: 'title', t: 0, clock: 0, score: 0, hi: A.hiGet(hiKey), lives: 9, round: 0, room: START.ri, got: ROOMS.map(r => r.items.map(() => false)), gems: 0,
        visited: new Set([START.ri]), jb: 0, deadT: 0, clearT: 0, bonus: 0, inv: 0, safe: { ...START }, toast: null, menu: 0, save: null };
    }
    function reset() { const hi = g ? g.hi : A.hiGet(hiKey), sv = g ? g.save : null; g = freshState(); g.hi = hi; g.save = readSave(); grids = ROOMS.map((_, i) => buildGrid(i)); cr = {}; spawnAt(START); }
    function loadNasties() {
      const sp = 1 + Math.min(g.round, 4) * 0.05;
      nas = ROOMS[g.room].nasties.map(n => n.k === 'h'
        ? { k: 'h', art: n.art, x: n.c0 * T, y: n.r * T, a: n.c0 * T, b: n.c1 * T, dir: 1, sp: n.sp * sp }
        : n.k === 'o'
          ? { k: 'o', art: n.art, cx: n.c * T, cy: n.r * T, rx: n.rx * T, ry: n.ry * T, ang: 0, w: n.sp * sp / Math.max(n.rx, n.ry, 1) / T, dir: 1, x: n.c * T + n.rx * T, y: n.r * T, sp: 0 }
        : n.k === 'v'
          ? { k: 'v', art: n.art, x: n.c * T, y: n.r0 * T, a: n.r0 * T, b: n.r1 * T, dir: 1, sp: n.sp * sp }
          : { k: 'b', art: n.art, x: n.c0 * T, y: n.r0 * T, a: n.c0 * T, b: n.c1 * T, ay: n.r0 * T, by: n.r1 * T, dir: 1, dy: 1, sp: n.sp * sp });
    }
    function mendFloors() { grids[g.room] = buildGrid(g.room); cr = {}; }     // crumbled floors come back when you re-enter or lose a life
    function spawnAt(s) { g.room = s.ri; p = newBody(s.x, s.y); mendFloors(); loadNasties(); g.visited.add(g.room); g.jb = 0; acc = 0; stand = 0; }
    function clearIn() { const pr = A.input.pressed; pr.up = pr.down = pr.left = pr.right = pr.fire = false; }
    function toast(text) { g.toast = { text, t: 2.2 }; }

    // ----- saved progress -----
    function readSave() {
      try {
        const s = JSON.parse(localStorage.getItem(SAVE) || 'null'); if (!s || s.v !== 2) return null;
        const rows = s.got.split('|'); if (rows.length !== NR || rows.some((r, i) => r.length !== ROOMS[i].items.length)) return null;
        return s;
      } catch (e) { return null; }
    }
    function writeSave() {
      try {
        localStorage.setItem(SAVE, JSON.stringify({ v: 2, got: g.got.map(a => a.map(x => x ? 1 : 0).join('')).join('|'), safe: g.safe, score: g.score, lives: g.lives, round: g.round, visited: [...g.visited] }));
      } catch (e) { /* storage full or blocked: just carry on */ }
    }
    function clearSave() { try { localStorage.removeItem(SAVE); } catch (e) { /* ignore */ } }
    function startNew() { clearSave(); const hi = g.hi; reset(); g.hi = hi; g.save = null; g.state = 'play'; clearIn(); }
    function continueGame() {
      const s = g.save, hi = g.hi; reset(); g.hi = hi; g.save = s;
      g.got = s.got.split('|').map(r => r.split('').map(x => x === '1')); g.gems = gemsGot();
      g.score = s.score; g.lives = Math.max(3, s.lives); g.round = s.round; g.visited = new Set(s.visited); g.safe = s.safe;
      spawnAt(g.safe); g.inv = 1.5; g.state = 'play'; clearIn(); toast('WELCOME BACK');
    }
    function add(n) { const b = g.score; g.score += n; if (Math.floor(b / 10000) < Math.floor(g.score / 10000)) { g.lives++; A.beep(900, .2, 'square', .06); } }
    function endGame() {
      g.state = 'over'; g.t = 0; clearSave(); g.save = null;
      A.hiSet(hiKey, Math.max(A.hiGet(hiKey), g.score));
      if (g.score > 0 && window.League) setTimeout(() => League.show('midnight-manor', 'MIDNIGHT MANOR LEAGUE', g.score), 900);
    }
    function die() {
      if (g.state !== 'play') return;
      g.state = 'dead'; g.deadT = 1.2; A.noise(.3, .1); A.beep(300, .4, 'sawtooth', .06, -240);
    }
    const exitRect = () => { const e = ROOMS[g.room].exit; return e ? { x: e[0] * T, y: e[1] * T, w: 16, h: 16 } : null; };

    function tick() {
      const inp = A.input, jump = g.jb > 0;
      if (jump && p.on) g.jb = 0;
      const ev = stepPlayer(p, { l: inp.left, r: inp.right, j: jump }, tile);
      if (g.jb > 0) g.jb -= STEP;
      const s = { ri: g.room, p };
      if (transit(s)) { g.room = s.ri; g.visited.add(g.room); mendFloors(); loadNasties(); writeSave(); }
      if (ev === 'dead') return die();
      if (g.inv > 0) g.inv -= STEP;
      // crumbling floors
      if (p.on) {
        const rf = Math.round((p.y + PH) / T);
        for (let c = Math.floor(p.x / T); c <= Math.floor((p.x + PW - 0.001) / T); c++) if (tile(c, rf) === 'c') { const k = g.room + ',' + c + ',' + rf; if (cr[k] === undefined) cr[k] = 0; }
      }
      for (const k in cr) { cr[k] += STEP; if (cr[k] > 0.7) { const [ri, c, r] = k.split(',').map(Number); if (grids[ri][r][c] === 'c') grids[ri][r][c] = ' '; delete cr[k]; } }
      // nasties
      let near = false;
      for (const n of nas) {
        if (n.k === 'h') { n.x += n.dir * n.sp * STEP; if (n.x >= n.b) { n.x = n.b; n.dir = -1; } else if (n.x <= n.a) { n.x = n.a; n.dir = 1; } }
        else if (n.k === 'o') { n.ang += n.w * STEP; n.x = n.cx + Math.cos(n.ang) * n.rx; n.y = n.cy + Math.sin(n.ang) * n.ry; n.dir = Math.sin(n.ang) > 0 ? -1 : 1; }
        else if (n.k === 'v') { n.y += n.dir * n.sp * STEP; if (n.y >= n.b) { n.y = n.b; n.dir = -1; } else if (n.y <= n.a) { n.y = n.a; n.dir = 1; } }
        else {                                                            // bouncing ball: diagonal, rebounds off the edges of its box
          n.x += n.dir * n.sp * STEP; n.y += n.dy * n.sp * 0.8 * STEP;
          if (n.x >= n.b) { n.x = n.b; n.dir = -1; } else if (n.x <= n.a) { n.x = n.a; n.dir = 1; }
          if (n.y >= n.by) { n.y = n.by; n.dy = -1; } else if (n.y <= n.ay) { n.y = n.ay; n.dy = 1; }
        }
        if (Math.abs(p.x - n.x) < 22 && Math.abs(p.y + 8 - n.y) < 24) near = true;
        if (g.inv <= 0 && p.x + PW - 1 > n.x + 2 && p.x + 1 < n.x + T - 2 && p.y + PH > n.y + 2 && p.y + 3 < n.y + T - 1) return die();
      }
      if (g.inv <= 0 && spikeHit(p, tile)) return die();
      // remember the last safe spot to come back to
      const under = p.on ? tile(Math.floor((p.x + PW / 2) / T), Math.round((p.y + PH) / T)) : '';
      if (under === '#' && !near) { if (++stand > 20) g.safe = { ri: g.room, x: p.x, y: p.y }; } else stand = 0;
      // gems
      ROOMS[g.room].items.forEach(([c, r], i) => {
        if (!g.got[g.room][i] && p.x < c * T + T && p.x + PW > c * T && p.y < r * T + T && p.y + PH > r * T) {
          g.got[g.room][i] = true; const before = g.gems; g.gems = gemsGot(); add(100);
          A.beep(1000, .08, 'square', .06); setTimeout(() => A.beep(1400, .1, 'square', .06), 80);
          if (GATE_LEVELS.some(n => before < n && g.gems >= n)) { toast('A GATE HAS OPENED!'); setTimeout(() => A.beep(500, .25, 'square', .06, 500), 200); }
          else if (Math.floor(g.gems / 20) > Math.floor(before / 20)) { g.lives++; toast('EXTRA LIFE!'); }
          writeSave();
        }
      });
      // master bedroom door
      const e = exitRect();
      if (e && p.x + PW / 2 > e.x && p.x + PW / 2 < e.x + e.w && p.y + PH / 2 > e.y && p.y + PH / 2 < e.y + e.h + 2) {
        if (g.gems === TOTAL) {
          g.bonus = 5000 + g.lives * 100; add(g.bonus); g.state = 'clear'; g.clearT = 2.6;
          A.beep(660, .12, 'square', .06); setTimeout(() => A.beep(880, .12, 'square', .06), 120); setTimeout(() => A.beep(1320, .2, 'square', .06), 240);
        } else if (!g.toast || g.toast.t < 1.4) toast((TOTAL - g.gems) + ' GEMS STILL TO FIND');
      }
    }

    function update(dt) {
      dt = Math.min(dt, 0.05); g.t += dt; g.clock += dt;
      const pr = A.input.pressed;
      if (g.toast) { g.toast.t -= dt; if (g.toast.t <= 0) g.toast = null; }
      if (g.state === 'title') {
        g.mt = (g.mt || 0) + dt;                                          // title music: a slow moonlit arpeggio on a tinny beeper
        while (g.mt >= 0.15) {
          g.mt -= 0.15; const i = (g.mi = (g.mi || 0) + 1) % 48, bar = Math.floor(i / 12), k = i % 12, n = k % 3;
          const arp = [[207.65, 277.18, 329.63], [207.65, 277.18, 329.63], [220, 277.18, 329.63], [207.65, 261.63, 311.13]][bar];
          A.beep(arp[n], 0.14, 'square', 0.035);
          if (k === 0) { A.beep([138.59, 123.47, 110, 103.83][bar], 0.5, 'triangle', 0.05); A.beep([415.3, 415.3, 440, 415.3][bar], 0.45, 'square', 0.02); }
        }
        if (g.save && (pr.left || pr.right)) { g.menu = 1 - g.menu; A.beep(600, .04, 'square', .04); }
        pr.up = pr.down = pr.left = pr.right = false;
        if (pr.fire) { pr.fire = false; if (g.save && g.menu === 0) continueGame(); else startNew(); }
        return;
      }
      if (g.state === 'over') {
        if (g.t < 1) { pr.fire = false; return; }
        if (pr.fire) { pr.fire = false; startNew(); }
        pr.up = pr.down = pr.left = pr.right = false;
        return;
      }
      if (g.state === 'dead') {
        g.deadT -= dt;
        if (g.deadT <= 0) { g.lives--; if (g.lives <= 0) endGame(); else { g.state = 'play'; spawnAt(g.safe); g.inv = 1.5; clearIn(); writeSave(); } }
        return;
      }
      if (g.state === 'clear') {
        g.clearT -= dt;
        if (g.clearT <= 0) {
          g.round++; g.got = ROOMS.map(r => r.items.map(() => false)); g.gems = 0; grids = ROOMS.map((_, i) => buildGrid(i)); cr = {}; g.safe = { ...START }; g.visited = new Set([START.ri]);
          g.state = 'play'; spawnAt(START); g.inv = 1.5; clearIn(); writeSave(); toast('NIGHT ' + (g.round + 1) + ' BEGINS');
        }
        return;
      }
      if (pr.fire || pr.up) g.jb = 0.12;
      pr.fire = pr.up = pr.down = pr.left = pr.right = false;
      acc += dt;
      while (acc >= STEP && g.state === 'play') { acc -= STEP; tick(); }
    }

    // ---------- drawing ----------
    function drawTile(ctx, ch, x, y, col, c, r) {
      const solid = q => q === '#' || q === 'c' || q === '>' || q === '<' || q === 'G';
      if (ch === '#') {
        ctx.fillStyle = col; ctx.fillRect(x, y, T, T);
        ctx.fillStyle = 'rgba(0,0,0,.45)'; ctx.fillRect(x, y + 3, T, 1); ctx.fillRect(x, y + 7, T, 1); ctx.fillRect(x + ((r & 1) ? 2 : 6), y, 1, 3); ctx.fillRect(x + ((r & 1) ? 6 : 2), y + 4, 1, 3);
        if (!solid(grids[g.room][r - 1] ? grids[g.room][r - 1][c] : '#')) { ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fillRect(x, y, T, 1); }
      } else if (ch === 'G') {
        if (g.gems >= gateNeed(g.room, c === 0 ? 'L' : 'R')) return;
        ctx.fillStyle = '#601010'; ctx.fillRect(x, y, T, T); ctx.fillStyle = P.mag; ctx.fillRect(x + 1, y, 1, T); ctx.fillRect(x + 4, y, 1, T); ctx.fillRect(x + 7, y, 1, T);
        ctx.fillStyle = '#000'; ctx.fillRect(x, y + 3, T, 1);
      } else if (ch === 'c') {
        const t = cr[g.room + ',' + c + ',' + r], k = t === undefined ? 0 : t > 0.45 ? 2 : t > 0.2 ? 1 : 0, h = [8, 6, 3][k];
        ctx.fillStyle = '#c8a050'; ctx.fillRect(x, y, T, h);
        ctx.fillStyle = 'rgba(0,0,0,.5)'; ctx.fillRect(x + 1, y + 2, 2, 1); ctx.fillRect(x + 5, y + 1, 1, 2); if (k) ctx.fillRect(x + 3, y, 1, h);
        if (k < 2) { ctx.fillStyle = 'rgba(255,255,255,.4)'; ctx.fillRect(x, y, T, 1); }
      } else if (ch === '>' || ch === '<') {
        ctx.fillStyle = '#4a5a7a'; ctx.fillRect(x, y, T, T);
        ctx.fillStyle = P.cyan; const o = Math.floor(g.clock * 8 * (ch === '>' ? 1 : -1)) & 7;
        for (let i = 0; i < 2; i++) { const px = ((i * 4 + o) % 8 + 8) % 8; ctx.fillRect(x + px, y + 2, 1, 1); ctx.fillRect(x + px + (ch === '>' ? 1 : -1), y + 3, 1, 1); ctx.fillRect(x + px, y + 4, 1, 1); }
        ctx.fillStyle = 'rgba(0,0,0,.4)'; ctx.fillRect(x, y + 6, T, 2);
      } else if (ch === '^') {
        ctx.fillStyle = P.white; for (let i = 0; i < 2; i++) { const bx = x + i * 4; ctx.fillRect(bx + 1, y + 6, 2, 2); ctx.fillRect(bx, y + 7, 4, 1); ctx.fillRect(bx + 1, y + 4, 2, 2); ctx.fillRect(bx + 1, y + 3, 1, 1); }
      }
    }
    function person(ctx, x, y, face, frame, air) {                        // the night watchman
      ctx.fillStyle = P.mag; ctx.fillRect(x + 1, y, 6, 3); ctx.fillRect(x, y + 2, 8, 1);
      ctx.fillStyle = P.white; ctx.fillRect(x + 2, y + 3, 4, 3);
      ctx.fillStyle = '#000'; ctx.fillRect(face > 0 ? x + 5 : x + 2, y + 4, 1, 1); ctx.fillRect(x + 3, y + 5, 3, 1);
      ctx.fillStyle = P.yel; ctx.fillRect(x + 1, y + 6, 6, 5);
      ctx.fillStyle = P.white; ctx.fillRect(face > 0 ? x + 6 : x, y + 7 + (frame & 1), 2, 2);
      ctx.fillStyle = P.cyan;
      if (!air) { if (frame & 1) { ctx.fillRect(x + 1, y + 11, 2, 5); ctx.fillRect(x + 5, y + 11, 2, 4); } else { ctx.fillRect(x + 2, y + 11, 2, 4); ctx.fillRect(x + 4, y + 11, 2, 5); } }
      else { ctx.fillRect(x, y + 11, 3, 3); ctx.fillRect(x + 5, y + 11, 3, 3); }
    }
    function nasty(ctx, n, x, y) {
      const f = Math.floor(g.clock * 6) & 1, fwd = n.dir > 0, t = g.clock;
      switch (n.art) {
        case 'teapot': {                                                   // a little teapot that hops along
          const hy = y - Math.round(Math.abs(Math.sin(t * 7)) * 2);
          ctx.fillStyle = P.cyan; ctx.fillRect(x + 1, hy + 3, 5, 4); ctx.fillRect(x + 2, hy + 2, 3, 1);
          ctx.fillStyle = P.white; ctx.fillRect(x + 3, hy + 1, 1, 1); ctx.fillRect(fwd ? x + 6 : x, hy + 3, 1, 2); ctx.fillRect(fwd ? x : x + 6, hy + 4, 1, 2);
          ctx.fillStyle = '#000'; ctx.fillRect(x + (fwd ? 4 : 2), hy + 4, 1, 1);
          ctx.fillStyle = P.cyan; ctx.fillRect(x + (f ? 1 : 2), y + 7, 1, 1); ctx.fillRect(x + (f ? 5 : 4), y + 7, 1, 1);
          break;
        }
        case 'toast': {                                                    // marching toast
          ctx.fillStyle = '#8a5a1a'; ctx.fillRect(x + 1, y, 6, 7); ctx.fillRect(x, y + 1, 8, 2);
          ctx.fillStyle = '#e8c070'; ctx.fillRect(x + 2, y + 2, 4, 4);
          ctx.fillStyle = '#000'; ctx.fillRect(x + 2, y + 3, 1, 1); ctx.fillRect(x + 5, y + 3, 1, 1); ctx.fillRect(x + 3, y + 5, 2, 1);
          ctx.fillStyle = P.white; ctx.fillRect(x + (f ? 1 : 2), y + 7, 2, 1); ctx.fillRect(x + (f ? 5 : 4), y + 7, 2, 1);
          break;
        }
        case 'barrel': {                                                   // rolling barrel
          ctx.fillStyle = '#a06a2a'; ctx.fillRect(x + 1, y + 1, 6, 7); ctx.fillRect(x, y + 2, 8, 5);
          ctx.fillStyle = '#4a2a0a'; ctx.fillRect(x, y + 2, 8, 1); ctx.fillRect(x, y + 6, 8, 1);
          ctx.fillStyle = '#c08a4a'; ctx.fillRect(x + ((Math.floor(t * 12) & 3) * 2), y + 3, 1, 3);
          break;
        }
        case 'jelly': {                                                    // wobbling jelly
          const w = f ? 7 : 6;
          ctx.fillStyle = P.green; ctx.fillRect(x + 4 - Math.floor(w / 2), y + 3, w, 5); ctx.fillRect(x + 2, y + 2, 4, 1);
          ctx.fillStyle = '#000'; ctx.fillRect(x + 2, y + 4, 1, 1); ctx.fillRect(x + 5, y + 4, 1, 1);
          ctx.fillStyle = P.white; ctx.fillRect(x + 3, y + 3, 1, 1);
          break;
        }
        case 'umbrella': {                                                 // swooping umbrella that opens and shuts
          ctx.fillStyle = P.yel;
          if (f) { ctx.fillRect(x + 2, y + 1, 4, 1); ctx.fillRect(x + 1, y + 2, 6, 1); ctx.fillRect(x, y + 3, 8, 1); ctx.fillRect(x + 4, y + 4, 1, 3); ctx.fillRect(x + 3, y + 7, 1, 1); }
          else { ctx.fillRect(x + 3, y, 2, 1); ctx.fillRect(x + 3, y + 1, 2, 5); ctx.fillRect(x + 4, y + 6, 1, 1); ctx.fillRect(x + 3, y + 7, 1, 1); }
          break;
        }
        case 'spider': {                                                   // spider dangling on a thread
          ctx.fillStyle = P.dim; ctx.fillRect(x + 4, n.a - 2, 1, Math.max(0, y - n.a + 3));
          ctx.fillStyle = P.mag; ctx.fillRect(x + 2, y + 2, 4, 3);
          ctx.fillStyle = P.white; ctx.fillRect(x + 3, y + 3, 1, 1); ctx.fillRect(x + 5, y + 3, 1, 1);
          ctx.fillStyle = P.mag; ctx.fillRect(x, y + (f ? 1 : 3), 2, 1); ctx.fillRect(x + 6, y + (f ? 1 : 3), 2, 1); ctx.fillRect(x, y + (f ? 5 : 4), 2, 1); ctx.fillRect(x + 6, y + (f ? 5 : 4), 2, 1);
          break;
        }
        case 'balloon': {                                                  // drifting red balloon
          ctx.fillStyle = '#ff3333'; ctx.fillRect(x + 2, y, 4, 1); ctx.fillRect(x + 1, y + 1, 6, 4); ctx.fillRect(x + 2, y + 5, 4, 1);
          ctx.fillStyle = P.white; ctx.fillRect(x + 2, y + 1, 1, 1);
          ctx.fillStyle = P.dim; ctx.fillRect(x + 4, y + 6, 1, 2);
          break;
        }
        case 'bowl': {                                                     // bouncing bowling ball
          ctx.fillStyle = P.white; ctx.fillRect(x + 2, y, 4, 8); ctx.fillRect(x, y + 2, 8, 4); ctx.fillRect(x + 1, y + 1, 6, 6);
          ctx.fillStyle = '#222'; ctx.fillRect(x + 2, y + 1, 4, 6); ctx.fillRect(x + 1, y + 2, 6, 4);
          ctx.fillStyle = P.white; const o = Math.floor(t * 6) & 1; ctx.fillRect(x + 3 + o, y + 2, 1, 1); ctx.fillRect(x + 4 + o, y + 3, 1, 1); ctx.fillRect(x + 3 + o, y + 4, 1, 1);
          break;
        }
        case 'bat': {
          ctx.fillStyle = P.mag; ctx.fillRect(x + 3, y + 2, 2, 4);
          if (f) { ctx.fillRect(x, y + 1, 3, 2); ctx.fillRect(x + 5, y + 1, 3, 2); } else { ctx.fillRect(x, y + 4, 3, 2); ctx.fillRect(x + 5, y + 4, 3, 2); }
          ctx.fillStyle = P.yel; ctx.fillRect(x + 3, y + 3, 1, 1); ctx.fillRect(x + 4, y + 3, 1, 1);
          break;
        }
        default: {                                                         // ghost
          ctx.fillStyle = P.white; ctx.fillRect(x + 1, y + 1, 6, 6); ctx.fillRect(x + 2, y, 4, 1);
          ctx.fillRect(x + 1, y + 7, 2, 1); ctx.fillRect(x + 5, y + 7, 2, 1); if (f) ctx.fillRect(x + 3, y + 7, 2, 1);
          ctx.fillStyle = '#000'; ctx.fillRect(x + 2, y + 2, 1, 2); ctx.fillRect(x + 5, y + 2, 1, 2);
        }
      }
    }
    function gem(ctx, x, y) {
      ctx.fillStyle = ((g.clock * 5) | 0) % 2 ? P.cyan : P.white;
      ctx.fillRect(x + 3, y + 1, 2, 1); ctx.fillRect(x + 2, y + 2, 4, 1); ctx.fillRect(x + 1, y + 3, 6, 2); ctx.fillRect(x + 2, y + 5, 4, 1); ctx.fillRect(x + 3, y + 6, 2, 1);
    }

    function draw(ctx) {
      const s = ROOMS[g.room], gr = grids[g.room];
      ctx.fillStyle = P.bg; ctx.fillRect(0, 0, W, H);
      ctx.save(); ctx.translate(0, OY);
      ctx.fillStyle = '#05051a'; ctx.fillRect(0, 0, W, RH);
      for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) { const ch = gr[r][c]; if (ch !== ' ') drawTile(ctx, ch, c * T, r * T, s.col, c, r); }
      // gate labels: how many gems each locked gate wants
      for (const side of ['L', 'R']) { const need = nbr(g.room, side === 'L' ? -1 : 1, 0) >= 0 ? gateNeed(g.room, side) : 0; if (need && g.gems < need) A.text(ctx, String(need), side === 'L' ? 2 : W - 2 - String(need).length * 4 + 1, 20 * T - 9, P.yel); }
      const up = nbr(g.room, 0, -1);                                       // a blinking arrow marks the doorway up: stand under it and jump straight up
      if (up >= 0 && ROOMS[up].hole && ((g.clock * 3) | 0) % 2 === 0) { const hx = (ROOMS[up].hole[0] + ROOMS[up].hole[1] + 1) / 2 * T; ctx.fillStyle = P.yel; for (let i = 0; i < 3; i++) ctx.fillRect(hx - 3 + i, 8 - i * 2 - 1 + 4, 7 - i * 2, 1); }
      s.items.forEach(([c, r], i) => { if (!g.got[g.room][i]) gem(ctx, c * T, r * T); });
      const e = exitRect();
      if (e) { const on = g.gems === TOTAL, fl = on && ((g.clock * 6) | 0) % 2;
        ctx.fillStyle = on ? (fl ? P.white : P.cyan) : P.dim; ctx.fillRect(e.x, e.y, 16, 2); ctx.fillRect(e.x, e.y, 2, 16); ctx.fillRect(e.x + 14, e.y, 2, 16);
        if (on) { ctx.fillStyle = fl ? P.cyan : P.mag; ctx.fillRect(e.x + 3, e.y + 3, 10, 13); ctx.fillStyle = P.yel; ctx.fillRect(e.x + 11, e.y + 10, 2, 2); } }
      for (const n of nas) nasty(ctx, n, Math.round(n.x), Math.round(n.y));
      if (g.state === 'play' || g.state === 'clear') {
        if (!(g.inv > 0 && ((g.clock * 10) | 0) % 2)) person(ctx, Math.round(p.x) - 1, Math.round(p.y), p.face, p.on ? ((p.x * 0.25) | 0) : 0, !p.on);
      } else if (g.state === 'dead') {
        if (g.deadT > .2) A.sprite(ctx, SK, Math.round(p.x), Math.round(p.y + 5), P.white);
      }
      ctx.restore();

      A.text(ctx, String(g.score).padStart(5, '0'), 6, 5, P.cyan);
      A.text(ctx, 'HI ' + String(Math.max(g.hi, g.score)).padStart(5, '0'), W / 2, 5, P.yel, 1, 'center');
      A.text(ctx, 'LIVES ' + Math.max(0, g.lives), W - 6, 5, P.white, 1, 'right');
      ctx.fillStyle = s.col; ctx.fillRect(0, 209, W, 9);
      A.text(ctx, s.name, W / 2, 211, P.yel, 1, 'center');
      A.text(ctx, 'GEMS ' + g.gems + '/' + TOTAL, 4, 224, P.cyan);
      A.text(ctx, 'NIGHT ' + (g.round + 1), 4, 238, P.white);
      if (g.gems === TOTAL && ((g.clock * 2) | 0) % 2 === 0) A.text(ctx, 'GO TO THE MASTER BEDROOM', W / 2, 231, P.mag, 1, 'center');
      // little map: yellow = you, bright = visited
      for (let i = 0; i < NR; i++) {
        const mx = W - 54 + (i % MW) * 5, my = 222 + Math.floor(i / MW) * 4;
        ctx.fillStyle = i === g.room ? P.yel : i === 9 ? (g.visited.has(i) ? P.mag : '#401030') : g.visited.has(i) ? P.cyan : '#12123a'; ctx.fillRect(mx, my, 4, 3);
      }
      if (g.toast) { ctx.fillStyle = 'rgba(0,0,16,.85)'; ctx.fillRect(20, 92, W - 40, 20); A.text(ctx, g.toast.text, W / 2, 99, P.yel, 1, 'center'); }
      if (g.state === 'clear') { ctx.fillStyle = 'rgba(0,0,16,.85)'; ctx.fillRect(24, 96, W - 48, 52); A.text(ctx, 'SWEET DREAMS GERALD!', W / 2, 104, P.yel, 2, 'center'); A.text(ctx, 'BONUS ' + g.bonus, W / 2, 124, P.white, 1, 'center'); A.text(ctx, 'NIGHT ' + (g.round + 2) + ' BEGINS', W / 2, 134, P.cyan, 1, 'center'); }

      if (g.state === 'title') {
        ctx.fillStyle = 'rgba(0,0,16,.9)'; ctx.fillRect(8, 30, W - 16, 176);
        A.text(ctx, 'MIDNIGHT', W / 2, 38, P.yel, 3, 'center');
        A.text(ctx, 'MANOR', W / 2, 64, P.mag, 3, 'center');
        const story = ['GERALD THE NIGHT WATCHMAN ATE', 'FAR TOO MUCH CHEESE AT SUPPER.', 'NOW HE IS SO SLEEPY HE COULD FALL', 'OVER. BUT HIS BED IS IN THE MASTER', 'BEDROOM AT THE END OF A HAUNTED', 'MANOR. THE BUTLER HAS HIDDEN ' + TOTAL + ' GEMS', 'AND LOCKED THE DOORS. NOBODY KNOWS', 'WHY. DODGE THE TEAPOTS AND TOAST,', 'GRAB THE GEMS THEN GET GERALD TO BED!'];
        story.forEach((l, i) => A.text(ctx, l, W / 2, 90 + i * 9, i < 2 ? P.yel : P.cyan, 1, 'center'));
        if (!g.save) A.text(ctx, 'LEFT RIGHT WALK - JUMP LEAPS', W / 2, 194, P.green, 1, 'center');
        if (g.save) {
          const sel = g.menu; const gm = g.save.got.split('|').join('').split('').filter(x => x === '1').length;
          A.text(ctx, (sel === 0 ? '> ' : '  ') + 'CONTINUE ' + gm + '/' + TOTAL, W / 2, 172, sel === 0 ? P.yel : P.dim, 1, 'center');
          A.text(ctx, (sel === 1 ? '> ' : '  ') + 'NEW GAME', W / 2, 184, sel === 1 ? P.yel : P.dim, 1, 'center');
          A.text(ctx, 'LEFT RIGHT CHOOSE - FIRE GO', W / 2, 196, P.white, 1, 'center');
        } else if (((g.t * 2) | 0) % 2 === 0) A.text(ctx, 'TAP OR PRESS FIRE', W / 2, 178, P.yel, 1, 'center');
      }
      if (g.state === 'over') {
        ctx.fillStyle = 'rgba(0,0,16,.85)'; ctx.fillRect(14, 96, W - 28, 100);
        A.text(ctx, 'GAME OVER', W / 2, 108, P.mag, 3, 'center');
        A.text(ctx, 'SCORE ' + g.score, W / 2, 140, P.white, 1, 'center');
        A.text(ctx, g.gems + ' GEMS - ' + g.visited.size + ' ROOMS', W / 2, 152, P.cyan, 1, 'center');
        if (g.score >= g.hi && g.score > 0) A.text(ctx, 'NEW HI-SCORE!', W / 2, 164, P.yel, 1, 'center');
        if (g.t > 1 && ((g.t * 2) | 0) % 2 === 0) A.text(ctx, 'TAP OR FIRE TO RETRY', W / 2, 180, P.cyan, 1, 'center');
      }
    }

    // ---------- bot check: walk and leap through the whole manor, opening gates as the gem count allows ----------
    function verify() {
      const gs = ROOMS.map((_, i) => buildGrid(i));
      const got = new Set(); let exitOk = false, seen = new Set(); const passes = []; const edges = []; let cur = null;
      let known = 0;
      for (let pass = 0; pass < 12; pass++) {
        const gems = known, tl = (ri, q) => (c, r) => tileAt(gs, ri, c, r, gems, q);
        const touch = st => {
          const q = st.p;
          ROOMS[st.ri].items.forEach(([c, r], i) => { if (q.x < c * T + T && q.x + PW > c * T && q.y < r * T + T && q.y + PH > r * T) got.add(st.ri + ':' + i); });
          const ex = ROOMS[st.ri].exit; if (ex && Math.abs(q.x + PW / 2 - (ex[0] * T + 8)) < 8 && Math.abs(q.y + PH / 2 - (ex[1] * T + 8)) < 10) exitOk = true;
        };
        seen = new Set(); const queue = []; edges.length = 0; cur = null;
        const key = (ri, x, y) => ri + ':' + Math.round(x) + ':' + Math.round(y);
        const push = st => { const k = key(st.ri, st.p.x, st.p.y); if (cur) edges.push([cur, k]); if (!seen.has(k)) { seen.add(k); queue.push([st.ri, Math.round(st.p.x), Math.round(st.p.y)]); } };
        const adv = (st, inp) => { const ev = stepPlayer(st.p, inp, tl(st.ri, st.p)); transit(st); return ev; };
        const fly = st => {
          for (let f = 0; f < 500; f++) {
            const ev = adv(st, { l: false, r: false, j: false });
            if (spikeHit(st.p, tl(st.ri, st.p))) return; touch(st);
            if (ev === 'dead') return;
            if (st.p.on) { push(st); return; }
          }
        };
        push({ ri: START.ri, p: newBody(START.x, START.y) });
        let steps = 0;
        while (queue.length && steps++ < 400000) {
          const [ri, x, y] = queue.shift(), base = { ri, p: newBody(x, y) }; cur = key(ri, x, y);
          touch(base);
          for (const d of [-1, 1]) {
            const st = { ri, p: newBody(x, y) };
            for (let f = 0; f < 4; f++) { adv(st, { l: d < 0, r: d > 0, j: false }); if (!st.p.on || st.ri !== ri || st.p.y !== y || Math.abs(st.p.x - x) >= 1) break; }
            if (Math.abs(st.p.x - x) < 1 && st.p.y === y && st.ri === ri && st.p.on) continue;       // blocked
            if (spikeHit(st.p, tl(st.ri, st.p))) continue; touch(st);
            if (st.p.on) push(st); else fly(st);
          }
          for (const d of [-1, 0, 1]) {
            const st = { ri, p: newBody(x, y) };
            if (adv(st, { l: d < 0, r: d > 0, j: true }) === 'dead') continue;
            if (spikeHit(st.p, tl(st.ri, st.p))) continue; touch(st); fly(st);
          }
        }
        passes.push({ gatesOpenAt: gems, gemsAfter: got.size, states: seen.size });
        if (got.size === known) break; known = got.size;
      }
      const rooms = new Set(); seen.forEach(k => rooms.add(+k.split(':')[0]));
      const missing = []; ROOMS.forEach((r, i) => r.items.forEach((it, k) => { if (!got.has(i + ':' + k)) missing.push(r.name + '[' + i + '] ' + it.join(',')); }));
      const unreached = []; for (let i = 0; i < NR; i++) if (!rooms.has(i)) unreached.push(i + ' ' + ROOMS[i].name);
      const rev = new Map(); edges.forEach(([a, b]) => { if (!rev.has(b)) rev.set(b, []); rev.get(b).push(a); });
      const back = new Set(), stk = [START.ri + ':' + Math.round(START.x) + ':' + Math.round(START.y)]; back.add(stk[0]);
      while (stk.length) { const k = stk.pop(); for (const a of rev.get(k) || []) if (!back.has(a)) { back.add(a); stk.push(a); } }
      const trapped = {}; seen.forEach(k => { if (!back.has(k)) { const a = +k.split(':')[0]; trapped[a] = (trapped[a] || 0) + 1; } });
      const per = {}; seen.forEach(k => { const [a, x, y] = k.split(':').map(Number); (per[a] = per[a] || []).push(x + ',' + y); });
      return { trapped, per, gems: got.size + '/' + TOTAL, exitReached: exitOk, roomsReached: rooms.size + '/' + NR, unreached, missing, passes };
    }

    reset();
    A.debug = A.debug || {};
    A.debug.midnight = { state: () => g, player: () => p, verify, total: TOTAL, rooms: ROOMS, go: ri => { g.room = ri; loadNasties(); g.visited.add(ri); }, grids: () => grids, tileAt };
    return { update, draw };
  }

  A.games.push({ id: 'midnight', lb: 'midnight-manor', name: 'MIDNIGHT MANOR', tag: '50 ROOMS', fireLabel: 'JUMP', make });
})();
