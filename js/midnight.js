// Midnight Manor: wander a haunted house of connected rooms, collect every gem, then reach the bedroom door.
// Uses the same physics as Deep Dig (shared via Arcade.platform). Original game, art and rooms.
// Controls: LEFT/RIGHT walk (walk up and down stairs), JUMP leaps - the direction is fixed at take-off.
(() => {
  const A = Arcade, P = A.PAL, W = A.W, H = A.H;
  const PL = A.platform;
  if (!PL) return;                                       // needs deepdig.js loaded first
  const { stepPlayer, spikeHit, T, COLS, ROWS, OY, PW, PH, STEP } = PL;
  const MW = 3, MH = 2, RH = ROWS * T;                   // map is 3 rooms wide, 2 high

  const ZL = [[19, 8, 27], [15, 1, 20], [11, 7, 27], [7, 1, 20], [3, 7, 27]];     // climbing patterns that work with the jump
  const ZR = [[19, 1, 19], [15, 8, 26], [11, 1, 19], [7, 8, 26], [3, 1, 19]];

  // Rooms are listed in map order: top row left to right, then bottom row.
  // floors [row,c0,c1,char?]; put [char,row,c0,c1]; items [col,row]; chars: # brick, c crumbling, > < conveyor, ^ spikes
  const ROOMS = [
    { name: 'THE LOFT', col: '#a03a1a',
      floors: ZL.slice(0, 3), put: [['c', 11, 10, 20]],
      items: [[24, 18], [3, 14], [24, 10], [12, 10]],
      nasties: [{ k: 'h', r: 18, c0: 21, c1: 26, sp: 24 }, { k: 'h', r: 10, c0: 21, c1: 26, sp: 28 }] },
    { name: 'THE BELFRY', col: '#2a6ab0', hole: [22, 25],
      floors: ZR.slice(0, 3),
      items: [[10, 18], [22, 14], [6, 10], [3, 22]],
      nasties: [{ k: 'v', c: 12, r0: 20, r1: 22, sp: 30 }, { k: 'v', c: 14, r0: 16, r1: 18, sp: 34 }] },
    { name: 'THE LIBRARY', col: '#7a3aa0',
      floors: ZL.slice(0, 4), put: [['<', 19, 12, 26], ['>', 15, 4, 16]],
      items: [[24, 18], [3, 14], [24, 10], [3, 6]],
      nasties: [{ k: 'h', r: 18, c0: 22, c1: 26, sp: 30 }, { k: 'h', r: 10, c0: 22, c1: 26, sp: 34 }] },
    { name: 'THE KITCHEN', col: '#1a7a4a',
      floors: [[19, 4, 19], [15, 10, 26], [11, 1, 17]],
      put: [['#', 22, 18, 25], ['#', 21, 18, 23], ['#', 20, 18, 21], ['#', 19, 18, 19], ['^', 18, 6, 7]],
      items: [[24, 21], [4, 18], [24, 14], [5, 10]],
      nasties: [{ k: 'h', r: 14, c0: 18, c1: 25, sp: 26 }] },
    { name: 'THE GREAT HALL', col: '#a07a1a',
      floors: ZL, exit: [10, 1],
      items: [[24, 18], [24, 10], [24, 2], [4, 22]],
      nasties: [{ k: 'h', r: 18, c0: 21, c1: 26, sp: 24 }, { k: 'h', r: 10, c0: 21, c1: 26, sp: 28 }] },
    { name: 'THE CELLAR', col: '#b02a5a',
      floors: [[19, 9, 16], [15, 17, 27], [11, 4, 20], [7, 14, 27]],
      put: [['#', 22, 3, 10], ['#', 21, 5, 10], ['#', 20, 7, 10], ['#', 19, 9, 10], ['c', 15, 20, 26], ['^', 22, 19, 21]],
      items: [[13, 18], [24, 14], [8, 10], [24, 6]],
      nasties: [{ k: 'h', r: 10, c0: 5, c1: 12, sp: 24 }, { k: 'v', c: 22, r0: 8, r1: 13, sp: 30 }] }
  ];
  const nbr = (ri, dc, dr) => { const c = (ri % MW) + dc, r = Math.floor(ri / MW) + dr; return (c < 0 || c >= MW || r < 0 || r >= MH) ? -1 : r * MW + c; };

  function buildGrid(ri) {
    const s = ROOMS[ri], gr = [];
    for (let r = 0; r < ROWS; r++) gr.push(new Array(COLS).fill(' '));
    for (let c = 0; c < COLS; c++) if (!(s.hole && c >= s.hole[0] && c <= s.hole[1])) gr[23][c] = '#';
    const L = nbr(ri, -1, 0) >= 0, R = nbr(ri, 1, 0) >= 0;                       // doors at floor level where a neighbour exists
    for (let r = 0; r < 23; r++) { if (!(L && r >= 20)) gr[r][0] = '#'; if (!(R && r >= 20)) gr[r][COLS - 1] = '#'; }
    for (const [r, a, b, ch] of s.floors) for (let c = a; c <= b; c++) gr[r][c] = ch || '#';
    for (const [ch, r, a, b] of (s.put || [])) for (let c = a; c <= b; c++) gr[r][c] = ch;
    return gr;
  }
  // tile lookup that sees into neighbouring rooms, so you can walk, fall and leap between rooms
  function tileAt(grids, ri, c, r) {
    if (r < 0) { ri = nbr(ri, 0, -1); if (ri < 0) return '#'; r += ROWS; }
    else if (r >= ROWS) { ri = nbr(ri, 0, 1); if (ri < 0) return '#'; r -= ROWS; }
    if (c < 0) { ri = nbr(ri, -1, 0); if (ri < 0) return '#'; c += COLS; }
    else if (c >= COLS) { ri = nbr(ri, 1, 0); if (ri < 0) return '#'; c -= COLS; }
    return grids[ri][r][c];
  }
  // switch room when the player's middle crosses an edge
  function transit(s) {
    const p = s.p, cx = p.x + PW / 2, cy = p.y + PH / 2; let n;
    if (cx < 0 && (n = nbr(s.ri, -1, 0)) >= 0) { s.ri = n; p.x += W; return true; }
    if (cx > W && (n = nbr(s.ri, 1, 0)) >= 0) { s.ri = n; p.x -= W; return true; }
    if (cy < 0 && (n = nbr(s.ri, 0, -1)) >= 0) { s.ri = n; p.y += RH; p.apex += RH; return true; }
    if (cy > RH && (n = nbr(s.ri, 0, 1)) >= 0) { s.ri = n; p.y -= RH; p.apex -= RH; return true; }
    return false;
  }
  const TOTAL = ROOMS.reduce((n, r) => n + r.items.length, 0), START = { ri: 4, x: 3 * T + 1, y: 21 * T };
  const newBody = (x, y) => ({ x, y, vy: 0, on: true, dl: 0, face: 1, apex: y, st: true });

  function make() {
    const hiKey = 'midnight';
    let g, grids, p, nas, cr, acc = 0, stand = 0;
    const SK = ['.XXXXX.', 'XXXXXXX', 'X..X..X', 'XXXXXXX', '.XXXXX.', '.X.X.X.'];
    const tile = (c, r) => tileAt(grids, g.room, c, r);

    function reset() {
      g = { state: 'title', t: 0, clock: 0, score: 0, hi: A.hiGet(hiKey), lives: 5, round: 0, room: START.ri, got: ROOMS.map(r => r.items.map(() => false)),
        visited: new Set([START.ri]), jb: 0, deadT: 0, clearT: 0, bonus: 0, inv: 0, safe: { ...START }, count: 0 };
      grids = ROOMS.map((_, i) => buildGrid(i)); cr = {};
      spawnAt(START);
    }
    function loadNasties() {
      const sp = 1 + g.round * 0.18;
      nas = ROOMS[g.room].nasties.map(n => n.k === 'h'
        ? { k: 'h', x: n.c0 * T, y: n.r * T, a: n.c0 * T, b: n.c1 * T, dir: 1, sp: n.sp * sp }
        : { k: 'v', x: n.c * T, y: n.r0 * T, a: n.r0 * T, b: n.r1 * T, dir: 1, sp: n.sp * sp });
    }
    function spawnAt(s) { g.room = s.ri; p = newBody(s.x, s.y); loadNasties(); g.visited.add(g.room); g.jb = 0; acc = 0; stand = 0; }
    function clearIn() { const pr = A.input.pressed; pr.up = pr.down = pr.left = pr.right = pr.fire = false; }
    function start() { const hi = g.hi; reset(); g.hi = hi; g.state = 'play'; clearIn(); }
    function add(n) { const b = g.score; g.score += n; if (Math.floor(b / 10000) < Math.floor(g.score / 10000)) { g.lives++; A.beep(900, .2, 'square', .06); } }
    function endGame() {
      g.state = 'over'; g.t = 0;
      A.hiSet(hiKey, Math.max(A.hiGet(hiKey), g.score));
      if (g.score > 0 && window.League) setTimeout(() => League.show('midnight-manor', 'MIDNIGHT MANOR LEAGUE', g.score), 900);
    }
    function die() {
      if (g.state !== 'play') return;
      g.state = 'dead'; g.deadT = 1.2; A.noise(.3, .1); A.beep(300, .4, 'sawtooth', .06, -240);
    }
    const gemsGot = () => g.got.reduce((n, a) => n + a.filter(Boolean).length, 0);
    const exitRect = () => { const e = ROOMS[g.room].exit; return e ? { x: e[0] * T, y: e[1] * T, w: 16, h: 16 } : null; };

    function tick() {
      const inp = A.input, jump = g.jb > 0;
      if (jump && p.on) g.jb = 0;
      const ev = stepPlayer(p, { l: inp.left, r: inp.right, j: jump }, tile);
      if (g.jb > 0) g.jb -= STEP;
      const s = { ri: g.room, p };
      if (transit(s)) { g.room = s.ri; g.visited.add(g.room); loadNasties(); }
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
        else { n.y += n.dir * n.sp * STEP; if (n.y >= n.b) { n.y = n.b; n.dir = -1; } else if (n.y <= n.a) { n.y = n.a; n.dir = 1; } }
        if (Math.abs(p.x - n.x) < 22 && Math.abs(p.y + 8 - n.y) < 24) near = true;
        if (g.inv <= 0 && p.x + PW - 1 > n.x + 1 && p.x + 1 < n.x + T - 1 && p.y + PH > n.y + 1 && p.y + 2 < n.y + T - 1) return die();
      }
      if (g.inv <= 0 && spikeHit(p, tile)) return die();
      // remember the last safe spot to come back to
      const under = p.on ? tile(Math.floor((p.x + PW / 2) / T), Math.round((p.y + PH) / T)) : '';
      if (under === '#' && !near) { if (++stand > 20) g.safe = { ri: g.room, x: p.x, y: p.y }; } else stand = 0;
      // gems
      ROOMS[g.room].items.forEach(([c, r], i) => {
        if (!g.got[g.room][i] && p.x < c * T + T && p.x + PW > c * T && p.y < r * T + T && p.y + PH > r * T) {
          g.got[g.room][i] = true; add(100); A.beep(1000, .08, 'square', .06); setTimeout(() => A.beep(1400, .1, 'square', .06), 80);
        }
      });
      // bedroom door
      const e = exitRect();
      if (e && gemsGot() === TOTAL && p.x + PW / 2 > e.x && p.x + PW / 2 < e.x + e.w && p.y + PH / 2 > e.y && p.y + PH / 2 < e.y + e.h + 2) {
        g.bonus = 2000 + g.lives * 100; add(g.bonus); g.state = 'clear'; g.clearT = 2.4;
        A.beep(660, .12, 'square', .06); setTimeout(() => A.beep(880, .12, 'square', .06), 120); setTimeout(() => A.beep(1320, .2, 'square', .06), 240);
      }
    }

    function update(dt) {
      dt = Math.min(dt, 0.05); g.t += dt; g.clock += dt;
      const pr = A.input.pressed;
      if (g.state === 'title' || g.state === 'over') {
        if (g.state === 'over' && g.t < 1) { pr.fire = false; return; }
        if (pr.fire) { pr.fire = false; start(); }
        pr.up = pr.down = pr.left = pr.right = false;
        return;
      }
      if (g.state === 'dead') {
        g.deadT -= dt;
        if (g.deadT <= 0) { g.lives--; if (g.lives <= 0) endGame(); else { g.state = 'play'; spawnAt(g.safe); g.inv = 1.5; clearIn(); } }
        return;
      }
      if (g.state === 'clear') {
        g.clearT -= dt;
        if (g.clearT <= 0) {
          g.round++; g.got = ROOMS.map(r => r.items.map(() => false)); grids = ROOMS.map((_, i) => buildGrid(i)); cr = {}; g.safe = { ...START };
          g.state = 'play'; spawnAt(START); g.inv = 1.5; clearIn();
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
      const solid = q => q === '#' || q === 'c' || q === '>' || q === '<';
      if (ch === '#') {
        ctx.fillStyle = col; ctx.fillRect(x, y, T, T);
        ctx.fillStyle = 'rgba(0,0,0,.45)'; ctx.fillRect(x, y + 3, T, 1); ctx.fillRect(x, y + 7, T, 1); ctx.fillRect(x + ((r & 1) ? 2 : 6), y, 1, 3); ctx.fillRect(x + ((r & 1) ? 6 : 2), y + 4, 1, 3);
        if (!solid(grids[g.room][r - 1] ? grids[g.room][r - 1][c] : '#')) { ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fillRect(x, y, T, 1); }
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
      ctx.fillStyle = '#000'; ctx.fillRect(face > 0 ? x + 5 : x + 2, y + 4, 1, 1); ctx.fillRect(face > 0 ? x + 3 : x + 3, y + 5, 3, 1);
      ctx.fillStyle = P.yel; ctx.fillRect(x + 1, y + 6, 6, 5);
      ctx.fillStyle = P.white; ctx.fillRect(face > 0 ? x + 6 : x, y + 7 + (frame & 1), 2, 2);
      ctx.fillStyle = P.cyan;
      if (!air) { if (frame & 1) { ctx.fillRect(x + 1, y + 11, 2, 5); ctx.fillRect(x + 5, y + 11, 2, 4); } else { ctx.fillRect(x + 2, y + 11, 2, 4); ctx.fillRect(x + 4, y + 11, 2, 5); } }
      else { ctx.fillRect(x, y + 11, 3, 3); ctx.fillRect(x + 5, y + 11, 3, 3); }
    }
    function nasty(ctx, n, x, y) {
      const f = Math.floor(g.clock * 6) & 1;
      if (n.k === 'h') {                                                   // ghost
        ctx.fillStyle = P.white; ctx.fillRect(x + 1, y + 1, 6, 6); ctx.fillRect(x + 2, y, 4, 1);
        ctx.fillRect(x + 1, y + 7, 2, 1); ctx.fillRect(x + 5, y + 7, 2, 1); if (f) ctx.fillRect(x + 3, y + 7, 2, 1);
        ctx.fillStyle = '#000'; ctx.fillRect(x + 2, y + 2, 1, 2); ctx.fillRect(x + 5, y + 2, 1, 2);
      } else {                                                             // bat
        ctx.fillStyle = P.mag; ctx.fillRect(x + 3, y + 2, 2, 4);
        if (f) { ctx.fillRect(x, y + 1, 3, 2); ctx.fillRect(x + 5, y + 1, 3, 2); } else { ctx.fillRect(x, y + 4, 3, 2); ctx.fillRect(x + 5, y + 4, 3, 2); }
        ctx.fillStyle = P.yel; ctx.fillRect(x + 3, y + 3, 1, 1); ctx.fillRect(x + 4, y + 3, 1, 1);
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
      s.items.forEach(([c, r], i) => { if (!g.got[g.room][i]) gem(ctx, c * T, r * T); });
      const e = exitRect();
      if (e) { const on = gemsGot() === TOTAL, fl = on && ((g.clock * 6) | 0) % 2;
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
      A.text(ctx, 'GEMS ' + gemsGot() + '/' + TOTAL, 4, 224, P.cyan);
      A.text(ctx, 'NIGHT ' + (g.round + 1), 4, 238, P.white);
      if (gemsGot() === TOTAL && ((g.clock * 2) | 0) % 2 === 0) A.text(ctx, 'FIND THE BEDROOM DOOR', W / 2, 224, P.mag, 1, 'center');
      // little map
      for (let i = 0; i < MW * MH; i++) {
        const mx = W - 40 + (i % MW) * 12, my = 224 + Math.floor(i / MW) * 8;
        ctx.fillStyle = i === g.room ? P.yel : g.visited.has(i) ? P.dim : '#0a0a22'; ctx.fillRect(mx, my, 10, 6);
      }
      if (g.state === 'clear') { ctx.fillStyle = 'rgba(0,0,16,.8)'; ctx.fillRect(24, 96, W - 48, 52); A.text(ctx, 'SWEET DREAMS!', W / 2, 104, P.yel, 2, 'center'); A.text(ctx, 'BONUS ' + g.bonus, W / 2, 124, P.white, 1, 'center'); A.text(ctx, 'NIGHT ' + (g.round + 2) + ' BEGINS', W / 2, 134, P.cyan, 1, 'center'); }

      if (g.state === 'title') {
        ctx.fillStyle = 'rgba(0,0,16,.88)'; ctx.fillRect(10, 36, W - 20, 168);
        A.text(ctx, 'MIDNIGHT', W / 2, 46, P.yel, 3, 'center');
        A.text(ctx, 'MANOR', W / 2, 72, P.mag, 3, 'center');
        A.text(ctx, 'COLLECT EVERY GEM IN', W / 2, 104, P.cyan, 1, 'center');
        A.text(ctx, 'THE HAUNTED HOUSE', W / 2, 116, P.cyan, 1, 'center');
        A.text(ctx, 'THEN FIND THE BEDROOM DOOR', W / 2, 128, P.cyan, 1, 'center');
        A.text(ctx, 'LEFT RIGHT: WALK + STAIRS', W / 2, 148, P.green, 1, 'center');
        A.text(ctx, 'JUMP: LEAP - PICK YOUR', W / 2, 160, P.green, 1, 'center');
        A.text(ctx, 'DIRECTION BEFORE YOU GO', W / 2, 172, P.green, 1, 'center');
        if (((g.t * 2) | 0) % 2 === 0) A.text(ctx, 'TAP OR PRESS FIRE', W / 2, 190, P.yel, 1, 'center');
      }
      if (g.state === 'over') {
        ctx.fillStyle = 'rgba(0,0,16,.85)'; ctx.fillRect(14, 96, W - 28, 100);
        A.text(ctx, 'GAME OVER', W / 2, 108, P.mag, 3, 'center');
        A.text(ctx, 'SCORE ' + g.score, W / 2, 140, P.white, 1, 'center');
        if (g.score >= g.hi && g.score > 0) A.text(ctx, 'NEW HI-SCORE!', W / 2, 152, P.yel, 1, 'center');
        if (g.t > 1 && ((g.t * 2) | 0) % 2 === 0) A.text(ctx, 'TAP OR FIRE TO RETRY', W / 2, 172, P.cyan, 1, 'center');
      }
    }

    // ---------- bot check: walk and leap through the whole manor, can every gem and the bedroom door be reached? ----------
    function verify() {
      const gs = ROOMS.map((_, i) => buildGrid(i));
      const tl = ri => (c, r) => tileAt(gs, ri, c, r);
      const got = new Set(); let exitOk = false;
      const touch = st => {
        const q = st.p;
        ROOMS[st.ri].items.forEach(([c, r], i) => { if (q.x < c * T + T && q.x + PW > c * T && q.y < r * T + T && q.y + PH > r * T) got.add(st.ri + ':' + i); });
        const ex = ROOMS[st.ri].exit; if (ex && Math.abs(q.x + PW / 2 - (ex[0] * T + 8)) < 8 && Math.abs(q.y + PH / 2 - (ex[1] * T + 8)) < 10) exitOk = true;
      };
      const seen = new Set(), queue = [];
      const key = (ri, x, y) => ri + ':' + Math.round(x) + ':' + Math.round(y);
      const push = st => { const k = key(st.ri, st.p.x, st.p.y); if (!seen.has(k)) { seen.add(k); queue.push([st.ri, Math.round(st.p.x), Math.round(st.p.y)]); } };
      const adv = (st, inp) => { const ev = stepPlayer(st.p, inp, tl(st.ri)); transit(st); return ev; };
      const fly = st => {
        for (let f = 0; f < 500; f++) {
          const ev = adv(st, { l: false, r: false, j: false });
          if (spikeHit(st.p, tl(st.ri))) return; touch(st);
          if (ev === 'dead') return;
          if (st.p.on) { push(st); return; }
        }
      };
      push({ ri: START.ri, p: newBody(START.x, START.y) });
      let steps = 0;
      while (queue.length && steps++ < 80000) {
        const [ri, x, y] = queue.shift(), base = { ri, p: newBody(x, y) };
        touch(base);
        for (const d of [-1, 1]) {
          const st = { ri, p: newBody(x, y) };
          for (let f = 0; f < 4; f++) { adv(st, { l: d < 0, r: d > 0, j: false }); if (!st.p.on || st.ri !== ri || st.p.y !== y || Math.abs(st.p.x - x) >= 1) break; }
          if (Math.abs(st.p.x - x) < 1 && st.p.y === y && st.ri === ri && st.p.on) continue;       // blocked
          if (spikeHit(st.p, tl(st.ri))) continue; touch(st);
          if (st.p.on) push(st); else fly(st);
        }
        for (const d of [-1, 0, 1]) {
          const st = { ri, p: newBody(x, y) };
          if (adv(st, { l: d < 0, r: d > 0, j: true }) === 'dead') continue;
          if (spikeHit(st.p, tl(st.ri))) continue; touch(st); fly(st);
        }
      }
      const byRoom = ROOMS.map((r, i) => r.name + ' ' + r.items.filter((_, k) => got.has(i + ':' + k)).length + '/' + r.items.length);
      const rooms = new Set(); seen.forEach(k => rooms.add(+k.split(':')[0]));
      const missing = []; ROOMS.forEach((r, i) => r.items.forEach((it, k) => { if (!got.has(i + ':' + k)) missing.push(r.name + ' ' + it.join(',')); }));
      const floors = {}; seen.forEach(k => { const [ri, x, y] = k.split(':').map(Number); if (ri === 3) (floors[y] = floors[y] || []).push(x); });
      const kitchen = Object.keys(floors).map(y => y + ':' + Math.min(...floors[y]) + '-' + Math.max(...floors[y]));
      return { gems: got.size + '/' + TOTAL, exitReached: exitOk, roomsVisited: [...rooms].sort().join(','), byRoom, missing, kitchen, states: seen.size };
    }

    reset();
    A.debug = A.debug || {};
    A.debug.midnight = { state: () => g, player: () => p, verify, total: TOTAL, go: ri => { g.room = ri; loadNasties(); g.visited.add(ri); }, grids: () => grids, rooms: ROOMS };
    return { update, draw };
  }

  A.games.push({ id: 'midnight', lb: 'midnight-manor', name: 'MIDNIGHT MANOR', tag: 'EXPLORE', fireLabel: 'JUMP', make });
})();
