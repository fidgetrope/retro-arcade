// Deep Dig: a single-screen cave platformer. Collect every key, then reach the exit before the air runs out.
// Original game, art and caves. Registers itself with Arcade.games.
// Controls: LEFT/RIGHT walk, JUMP (fire or up) leaps. The jump direction is fixed at take-off - choose before you leap!
(() => {
  const A = Arcade, P = A.PAL, W = A.W, H = A.H;
  const COLS = 28, ROWS = 24, T = 8, OY = 16;
  const PW = 6, PH = 16, STEP = 1 / 60;
  const SPEED = 56, G = 661, V0 = 218, CONV = 28, FALL_LETHAL = 84;

  // ---------- caves ----------
  // floors: [row, firstCol, lastCol, char?]; put: [char, row, firstCol, lastCol]; keys/start/exit: [col,row]
  // chars: # brick, c crumbling, > < conveyors, ^ spikes. nasties: h = walks left-right, v = flies up-down.
  const CAVES = [
    { name: 'THE ENTRANCE', air: 60, col: '#a03a1a',
      floors: [[23, 0, 27], [19, 8, 27], [15, 1, 20], [11, 7, 27], [7, 1, 20], [3, 7, 27]],
      keys: [[24, 18], [3, 14], [24, 10], [3, 6], [24, 2]], start: [2, 21], exit: [9, 1],
      nasties: [{ k: 'h', r: 18, c0: 21, c1: 26, sp: 24 }, { k: 'h', r: 10, c0: 21, c1: 26, sp: 28 }] },
    { name: 'SHAKY GROUND', air: 55, col: '#1a7a4a',
      floors: [[23, 0, 27], [19, 1, 19], [15, 8, 26], [11, 1, 19], [7, 8, 26], [3, 1, 19]],
      put: [['c', 19, 10, 15], ['c', 15, 12, 18], ['c', 11, 8, 13], ['c', 7, 14, 19], ['c', 3, 6, 10]],
      keys: [[12, 18], [15, 14], [10, 10], [16, 6], [8, 2]], start: [24, 21], exit: [3, 1],
      nasties: [{ k: 'h', r: 14, c0: 20, c1: 25, sp: 26 }, { k: 'h', r: 6, c0: 20, c1: 25, sp: 30 }] },
    { name: 'BELT UP', air: 55, col: '#7a3aa0',
      floors: [[23, 0, 27], [19, 6, 27], [15, 1, 21], [11, 6, 27], [7, 1, 21], [3, 6, 27]],
      put: [['<', 19, 12, 26], ['>', 15, 4, 16], ['<', 11, 8, 22], ['>', 7, 3, 18], ['<', 3, 14, 26]],
      keys: [[24, 18], [2, 14], [25, 10], [3, 6], [24, 2]], start: [2, 21], exit: [8, 1],
      nasties: [{ k: 'h', r: 18, c0: 22, c1: 26, sp: 30 }, { k: 'h', r: 10, c0: 22, c1: 26, sp: 34 }] },
    { name: 'BAT CAVE', air: 60, col: '#2a6ab0',
      floors: [[23, 0, 27], [19, 10, 27], [15, 1, 17], [11, 10, 27], [7, 1, 17], [3, 10, 27]],
      keys: [[22, 18], [4, 14], [23, 10], [3, 6], [24, 2]], start: [2, 21], exit: [12, 1],
      // bats hang in the open ends of each floor and swoop high enough to run under
      nasties: [{ k: 'v', c: 6, r0: 17, r1: 22, sp: 24 }, { k: 'v', c: 21, r0: 13, r1: 18, sp: 28 }, { k: 'v', c: 6, r0: 9, r1: 14, sp: 26 },
                { k: 'v', c: 21, r0: 5, r1: 10, sp: 30 }, { k: 'v', c: 6, r0: 1, r1: 6, sp: 28 }] },
    // open caverns: lots of headroom, so spikes and gaps can be jumped
    { name: 'SPIKE PIT', air: 60, col: '#a07a1a',
      floors: [[23, 0, 27], [19, 23, 26], [15, 16, 21], [11, 9, 14], [7, 2, 7]],
      put: [['^', 22, 8, 10], ['^', 22, 14, 16]],
      keys: [[12, 22], [20, 22], [25, 18], [19, 14], [11, 10], [5, 6]], start: [2, 21], exit: [3, 5],
      nasties: [{ k: 'v', c: 5, r0: 15, r1: 21, sp: 36 }] },
    { name: 'NO LOOKING BACK', air: 50, col: '#b02a5a',
      floors: [[23, 0, 27], [19, 22, 26], [15, 14, 19, 'c'], [11, 6, 11, '>'], [7, 14, 19, '<'], [3, 21, 26]],
      put: [['>', 23, 6, 14], ['^', 22, 17, 19], ['^', 22, 3, 4]],
      keys: [[10, 22], [24, 18], [16, 14], [8, 10], [16, 6], [25, 2]], start: [9, 21], exit: [22, 1],
      nasties: [{ k: 'v', c: 3, r0: 8, r1: 16, sp: 40 }, { k: 'v', c: 24, r0: 5, r1: 12, sp: 44 }] }
  ];

  function buildGrid(s) {
    const gr = [];
    for (let r = 0; r < ROWS; r++) gr.push(new Array(COLS).fill(' '));
    for (const [r, a, b, ch] of s.floors) for (let c = a; c <= b; c++) gr[r][c] = ch || '#';
    for (const [ch, r, a, b] of (s.put || [])) for (let c = a; c <= b; c++) gr[r][c] = ch;
    return gr;
  }
  const solid = ch => ch === '#' || ch === 'c' || ch === '>' || ch === '<';

  // ---------- physics (pure: works on any tile(c,r) function, so caves can be checked by a bot) ----------
  function moveX(p, dx, tile) {
    if (!dx) return;
    p.x += dx;
    const top = Math.floor(p.y / T), bot = Math.floor((p.y + PH - 0.001) / T);
    if (dx > 0) {
      const c = Math.floor((p.x + PW - 0.001) / T);
      for (let r = top; r <= bot; r++) if (solid(tile(c, r))) { p.x = c * T - PW; return; }
    } else {
      const c = Math.floor(p.x / T);
      for (let r = top; r <= bot; r++) if (solid(tile(c, r))) { p.x = (c + 1) * T; return; }
    }
  }
  function supported(p, tile) {
    if (Math.abs(p.y + PH - Math.round((p.y + PH) / T) * T) > 0.01) return false;
    const rf = Math.round((p.y + PH) / T), c0 = Math.floor(p.x / T), c1 = Math.floor((p.x + PW - 0.001) / T);
    for (let c = c0; c <= c1; c++) if (solid(tile(c, rf))) return true;
    return false;
  }
  function overlapsSolid(x, y, tile) {
    const c0 = Math.floor(x / T), c1 = Math.floor((x + PW - 0.001) / T), r0 = Math.floor(y / T), r1 = Math.floor((y + PH - 0.001) / T);
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) if (solid(tile(c, r))) return true;
    return false;
  }
  // returns 'dead' when a fall is too long, otherwise null
  function stepPlayer(p, inp, tile) {
    const dir = (inp.r ? 1 : 0) - (inp.l ? 1 : 0);
    if (p.on && inp.j) { p.on = false; p.vy = -V0; p.dl = dir; p.apex = p.y; if (dir) p.face = dir; }
    if (p.on) {
      let vx = dir * SPEED; if (dir) p.face = dir;
      const under = tile(Math.floor((p.x + PW / 2) / T), Math.round((p.y + PH) / T));
      if (under === '>') vx += CONV; else if (under === '<') vx -= CONV;
      const tx = p.x + vx * STEP;
      moveX(p, vx * STEP, tile);
      // stairs (only for games that set p.st): walk up or down a one-tile step without jumping
      if (p.st && vx && Math.abs(p.x - tx) > 1e-6 && !overlapsSolid(tx, p.y - T, tile)) { p.x = tx; p.y -= T; }
      if (!supported(p, tile)) {
        if (p.st && vx && !overlapsSolid(p.x, p.y + T, tile) && supported({ x: p.x, y: p.y + T }, tile)) p.y += T;
        else { p.on = false; p.vy = 0; p.dl = 0; p.apex = p.y; }
      }
      return null;
    }
    p.vy = Math.min(300, p.vy + G * STEP);
    moveX(p, p.dl * SPEED * STEP, tile);
    const dy = p.vy * STEP, prevTop = p.y, prevFeet = p.y + PH;
    p.y += dy;
    const c0 = Math.floor(p.x / T), c1 = Math.floor((p.x + PW - 0.001) / T);
    if (dy > 0) {
      const rf = Math.floor((p.y + PH) / T);
      for (let c = c0; c <= c1; c++) if (solid(tile(c, rf)) && prevFeet <= rf * T + 0.001) {
        p.y = rf * T - PH; p.on = true; p.vy = 0;
        return (p.y - p.apex > FALL_LETHAL) ? 'dead' : null;
      }
    } else if (dy < 0) {
      const rh = Math.floor(p.y / T), hitL = solid(tile(c0, rh)), hitR = solid(tile(c1, rh));
      if ((hitL || hitR) && prevTop >= (rh + 1) * T - 0.001) {
        // corner nudge: clipping a ledge by 3px or less slides you clear instead of bumping your head
        if (hitR && !hitL && p.x + PW - c1 * T <= 3) p.x = c1 * T - PW;
        else if (hitL && !hitR && (c0 + 1) * T - p.x <= 3) p.x = (c0 + 1) * T;
        else { p.y = (rh + 1) * T; p.vy = 0; }
      }
    }
    if (p.y < p.apex) p.apex = p.y;
    return null;
  }
  function spikeHit(p, tile) {
    const c0 = Math.floor(p.x / T), c1 = Math.floor((p.x + PW - 0.001) / T), r0 = Math.floor((p.y + 2) / T), r1 = Math.floor((p.y + PH - 0.001) / T);
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) if (tile(c, r) === '^' && p.y + PH > r * T + 3) return true;
    return false;
  }

  // share the physics with other platform games (Midnight Manor)
  A.platform = { stepPlayer, moveX, supported, spikeHit, solid, overlapsSolid, T, COLS, ROWS, OY, PW, PH, STEP, SPEED, V0, G, CONV };

  function make() {
    const hiKey = 'deepdig';
    let g, grid, tile, cr, keys, nas, p, acc = 0;
    const SK = ['.XXXXX.', 'XXXXXXX', 'X..X..X', 'XXXXXXX', '.XXXXX.', '.X.X.X.'];

    function reset() { g = { state: 'title', t: 0, clock: 0, score: 0, hi: A.hiGet(hiKey), lives: 3, cave: 0, round: 0, air: 60, jb: 0, deadT: 0, clearT: 0, bonus: 0, lowBeep: 0 }; load(0); }
    function load(i) {
      const s = CAVES[i % CAVES.length];
      grid = buildGrid(s); cr = {};
      tile = (c, r) => (c < 0 || c >= COLS || r < 0 || r >= ROWS) ? '#' : grid[r][c];
      keys = s.keys.map(([c, r]) => ({ c, r, got: false }));
      const sp = 1 + g.round * 0.18;
      nas = s.nasties.map(n => n.k === 'h'
        ? { k: 'h', x: n.c0 * T, y: n.r * T, a: n.c0 * T, b: n.c1 * T, dir: 1, sp: n.sp * sp }
        : { k: 'v', x: n.c * T, y: n.r0 * T, a: n.r0 * T, b: n.r1 * T, dir: 1, sp: n.sp * sp });
      p = { x: s.start[0] * T + 1, y: s.start[1] * T, vy: 0, on: true, dl: 0, face: 1, apex: s.start[1] * T };
      g.air = s.air; g.jb = 0; acc = 0;
    }
    function start() { const hi = g.hi; reset(); g.hi = hi; g.state = 'play'; load(0); clearIn(); }
    function clearIn() { const pr = A.input.pressed; pr.up = pr.down = pr.left = pr.right = pr.fire = false; }
    function add(n) { const b = g.score; g.score += n; if (Math.floor(b / 10000) < Math.floor(g.score / 10000)) { g.lives++; A.beep(900, .2, 'square', .06); } }
    function endGame() {
      g.state = 'over'; g.t = 0;
      A.hiSet(hiKey, Math.max(A.hiGet(hiKey), g.score));
      if (g.score > 0 && window.League) setTimeout(() => League.show('deep-dig', 'DEEP DIG LEAGUE', g.score), 900);
    }
    function die() {
      if (g.state !== 'play') return;
      g.state = 'dead'; g.deadT = 1.2; A.noise(.3, .1); A.beep(300, .4, 'sawtooth', .06, -240);
    }
    const allKeys = () => keys.every(k => k.got);
    function exitRect() { const e = CAVES[g.cave % CAVES.length].exit; return { x: e[0] * T, y: e[1] * T, w: 16, h: 16 }; }

    function tick() {                                                    // one fixed 1/60 s step
      const inp = A.input;
      const jump = g.jb > 0;
      if (jump && p.on) g.jb = 0;
      const ev = stepPlayer(p, { l: inp.left, r: inp.right, j: jump }, tile);
      if (jump && !p.on && p.vy === -V0 + G * STEP) A.beep(300, .08, 'square', .04, 150);
      if (g.jb > 0) g.jb -= STEP;
      if (ev === 'dead') return die();
      // crumbling floors start to go once stood on
      if (p.on) {
        const rf = Math.round((p.y + PH) / T);
        for (let c = Math.floor(p.x / T); c <= Math.floor((p.x + PW - 0.001) / T); c++) if (tile(c, rf) === 'c' && cr[c + ',' + rf] === undefined) cr[c + ',' + rf] = 0;
      }
      for (const k in cr) { cr[k] += STEP; if (cr[k] > 0.7) { const [c, r] = k.split(',').map(Number); if (grid[r][c] === 'c') grid[r][c] = ' '; delete cr[k]; } }
      // nasties
      for (const n of nas) {
        if (n.k === 'h') { n.x += n.dir * n.sp * STEP; if (n.x >= n.b) { n.x = n.b; n.dir = -1; } else if (n.x <= n.a) { n.x = n.a; n.dir = 1; } }
        else { n.y += n.dir * n.sp * STEP; if (n.y >= n.b) { n.y = n.b; n.dir = -1; } else if (n.y <= n.a) { n.y = n.a; n.dir = 1; } }
        if (p.x + PW - 1 > n.x + 1 && p.x + 1 < n.x + T - 1 && p.y + PH > n.y + 1 && p.y + 2 < n.y + T - 1) return die();
      }
      if (spikeHit(p, tile)) return die();
      // keys
      for (const k of keys) if (!k.got && p.x < k.c * T + T && p.x + PW > k.c * T && p.y < k.r * T + T && p.y + PH > k.r * T) {
        k.got = true; add(100); A.beep(1000, .08, 'square', .06); setTimeout(() => A.beep(1400, .1, 'square', .06), 80);
      }
      // exit
      if (allKeys()) {
        const e = exitRect();
        if (p.x + PW / 2 > e.x && p.x + PW / 2 < e.x + e.w && p.y + PH / 2 > e.y && p.y + PH / 2 < e.y + e.h + 2) {
          g.bonus = Math.floor(g.air) * 10 + 500; add(g.bonus); g.state = 'clear'; g.clearT = 2.2;
          A.beep(660, .12, 'square', .06); setTimeout(() => A.beep(880, .12, 'square', .06), 120); setTimeout(() => A.beep(1320, .2, 'square', .06), 240);
        }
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
        if (g.deadT <= 0) { g.lives--; if (g.lives <= 0) endGame(); else { g.state = 'play'; load(g.cave); clearIn(); } }
        return;
      }
      if (g.state === 'clear') {
        g.clearT -= dt;
        if (g.clearT <= 0) { g.cave++; if (g.cave % CAVES.length === 0) g.round++; g.state = 'play'; load(g.cave); clearIn(); }
        return;
      }
      if (pr.fire || pr.up) g.jb = 0.12;
      pr.fire = pr.up = pr.down = pr.left = pr.right = false;
      g.air -= dt;
      if (g.air < 10 && g.air > 0 && Math.floor(g.air * 2) !== g.lowBeep) { g.lowBeep = Math.floor(g.air * 2); if (g.lowBeep % 2 === 0) A.beep(220, .05, 'square', .04); }
      if (g.air <= 0) { g.air = 0; return die(); }
      acc += dt;
      while (acc >= STEP && g.state === 'play') { acc -= STEP; tick(); }
    }

    // ---------- drawing ----------
    function drawTile(ctx, ch, x, y, col, c, r) {
      if (ch === '#') {
        ctx.fillStyle = col; ctx.fillRect(x, y, T, T);
        ctx.fillStyle = 'rgba(0,0,0,.45)'; ctx.fillRect(x, y + 3, T, 1); ctx.fillRect(x, y + 7, T, 1); ctx.fillRect(x + ((r & 1) ? 2 : 6), y, 1, 3); ctx.fillRect(x + ((r & 1) ? 6 : 2), y + 4, 1, 3);
        if (!solid(tile(c, r - 1))) { ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fillRect(x, y, T, 1); }
      } else if (ch === 'c') {
        const t = cr[c + ',' + r], k = t === undefined ? 0 : t > 0.45 ? 2 : t > 0.2 ? 1 : 0, h = [8, 6, 3][k];
        ctx.fillStyle = '#c8a050'; ctx.fillRect(x, y, T, h);
        ctx.fillStyle = 'rgba(0,0,0,.5)'; ctx.fillRect(x + 1, y + 2, 2, 1); ctx.fillRect(x + 5, y + 1, 1, 2); if (k) ctx.fillRect(x + 3, y, 1, h);
        ctx.fillStyle = 'rgba(255,255,255,.4)'; if (k < 2) ctx.fillRect(x, y, T, 1);
      } else if (ch === '>' || ch === '<') {
        ctx.fillStyle = '#4a5a7a'; ctx.fillRect(x, y, T, T);
        ctx.fillStyle = P.cyan; const o = Math.floor(g.clock * 8 * (ch === '>' ? 1 : -1)) & 7;
        for (let i = 0; i < 2; i++) { const px = ((i * 4 + o) % 8 + 8) % 8; ctx.fillRect(x + px, y + 2, 1, 1); ctx.fillRect(x + px + (ch === '>' ? 1 : -1), y + 3, 1, 1); ctx.fillRect(x + px, y + 4, 1, 1); }
        ctx.fillStyle = 'rgba(0,0,0,.4)'; ctx.fillRect(x, y + 6, T, 2);
      } else if (ch === '^') {
        ctx.fillStyle = P.white; for (let i = 0; i < 2; i++) { const bx = x + i * 4; ctx.fillRect(bx + 1, y + 6, 2, 2); ctx.fillRect(bx, y + 7, 4, 1); ctx.fillRect(bx + 1, y + 4, 2, 2); ctx.fillRect(bx + 1, y + 3, 1, 1); }
      }
    }
    function miner(ctx, x, y, face, frame, air) {
      ctx.fillStyle = P.yel; ctx.fillRect(x + 1, y, 6, 3); ctx.fillRect(x, y + 2, 8, 1);
      ctx.fillStyle = P.white; ctx.fillRect(x + 2, y + 3, 4, 3);
      ctx.fillStyle = '#000'; ctx.fillRect(face > 0 ? x + 5 : x + 2, y + 4, 1, 1);
      ctx.fillStyle = P.cyan; ctx.fillRect(x + 1, y + 6, 6, 5);
      ctx.fillStyle = P.white; ctx.fillRect(face > 0 ? x + 6 : x, y + 7 + (frame & 1), 2, 2);
      ctx.fillStyle = P.mag;
      if (!air) { if (frame & 1) { ctx.fillRect(x + 1, y + 11, 2, 5); ctx.fillRect(x + 5, y + 11, 2, 4); } else { ctx.fillRect(x + 2, y + 11, 2, 4); ctx.fillRect(x + 4, y + 11, 2, 5); } }
      else { ctx.fillRect(x, y + 11, 3, 3); ctx.fillRect(x + 5, y + 11, 3, 3); }
    }
    function nasty(ctx, n, x, y) {
      const f = Math.floor(g.clock * 6) & 1;
      if (n.k === 'h') {
        ctx.fillStyle = P.green; ctx.fillRect(x + 1, y + 2, 6, 5); ctx.fillRect(x + 2, y + 1, 4, 1);
        ctx.fillStyle = '#000'; ctx.fillRect(x + 2, y + 3, 1, 1); ctx.fillRect(x + 5, y + 3, 1, 1);
        ctx.fillStyle = P.green; ctx.fillRect(x + (f ? 0 : 1), y + 7, 2, 1); ctx.fillRect(x + (f ? 6 : 5), y + 7, 2, 1);
      } else {
        ctx.fillStyle = P.mag; ctx.fillRect(x + 3, y + 2, 2, 4);
        if (f) { ctx.fillRect(x, y + 1, 3, 2); ctx.fillRect(x + 5, y + 1, 3, 2); } else { ctx.fillRect(x, y + 4, 3, 2); ctx.fillRect(x + 5, y + 4, 3, 2); }
        ctx.fillStyle = P.yel; ctx.fillRect(x + 3, y + 3, 1, 1); ctx.fillRect(x + 4, y + 3, 1, 1);
      }
    }
    function drawKey(ctx, x, y) {
      if (((g.clock * 5) | 0) % 2) ctx.fillStyle = P.yel; else ctx.fillStyle = P.white;
      ctx.fillRect(x + 2, y + 1, 4, 1); ctx.fillRect(x + 1, y + 2, 1, 2); ctx.fillRect(x + 6, y + 2, 1, 2); ctx.fillRect(x + 2, y + 4, 4, 1);
      ctx.fillRect(x + 3, y + 5, 2, 3); ctx.fillRect(x + 5, y + 6, 1, 1);
    }

    function draw(ctx) {
      const s = CAVES[g.cave % CAVES.length];
      ctx.fillStyle = P.bg; ctx.fillRect(0, 0, W, H);
      ctx.save(); ctx.translate(0, OY);
      ctx.fillStyle = '#05051a'; ctx.fillRect(0, 0, W, ROWS * T);
      for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) { const ch = grid[r][c]; if (ch !== ' ') drawTile(ctx, ch, c * T, r * T, s.col, c, r); }
      for (const k of keys) if (!k.got) drawKey(ctx, k.c * T, k.r * T);
      // exit portal
      { const e = exitRect(), on = allKeys(), fl = on && ((g.clock * 6) | 0) % 2;
        ctx.fillStyle = on ? (fl ? P.white : P.cyan) : P.dim; ctx.fillRect(e.x, e.y, 16, 2); ctx.fillRect(e.x, e.y, 2, 16); ctx.fillRect(e.x + 14, e.y, 2, 16);
        if (on) { ctx.fillStyle = fl ? P.cyan : P.mag; ctx.fillRect(e.x + 3, e.y + 3, 10, 13); } }
      for (const n of nas) nasty(ctx, n, Math.round(n.x), Math.round(n.y));
      if (g.state === 'play' || g.state === 'clear') {
        miner(ctx, Math.round(p.x) - 1, Math.round(p.y), p.face, p.on ? Math.floor(((p.x * 0.25) | 0)) : 0, !p.on);
      } else if (g.state === 'dead') {
        if (g.deadT > .2) A.sprite(ctx, SK, Math.round(p.x), Math.round(p.y + 5), P.white);
      }
      ctx.restore();

      // HUD
      A.text(ctx, String(g.score).padStart(5, '0'), 6, 5, P.cyan);
      A.text(ctx, 'HI ' + String(Math.max(g.hi, g.score)).padStart(5, '0'), W / 2, 5, P.yel, 1, 'center');
      A.text(ctx, 'LIVES ' + Math.max(0, g.lives), W - 6, 5, P.white, 1, 'right');
      ctx.fillStyle = s.col; ctx.fillRect(0, 209, W, 9);
      A.text(ctx, s.name, W / 2, 211, P.yel, 1, 'center');
      A.text(ctx, 'AIR', 4, 224, P.cyan);
      const frac = Math.max(0, g.air / s.air);
      ctx.fillStyle = frac > .35 ? P.green : frac > .17 ? P.yel : P.mag; ctx.fillRect(24, 222, Math.floor((W - 30) * frac), 8);
      A.text(ctx, 'CAVE ' + (g.cave + 1), 4, 238, P.white);
      A.text(ctx, 'KEYS ' + keys.filter(k => k.got).length + '/' + keys.length, W - 6, 238, P.yel, 1, 'right');
      if (g.state === 'clear') { ctx.fillStyle = 'rgba(0,0,16,.8)'; ctx.fillRect(30, 100, W - 60, 44); A.text(ctx, 'CAVE CLEARED!', W / 2, 108, P.yel, 2, 'center'); A.text(ctx, 'BONUS ' + g.bonus, W / 2, 128, P.white, 1, 'center'); }

      if (g.state === 'title') {
        ctx.fillStyle = 'rgba(0,0,16,.85)'; ctx.fillRect(14, 50, W - 28, 150);
        A.text(ctx, 'DEEP DIG', W / 2, 64, P.yel, 4, 'center');
        A.text(ctx, 'COLLECT EVERY KEY', W / 2, 106, P.cyan, 1, 'center');
        A.text(ctx, 'THEN FIND THE EXIT', W / 2, 118, P.cyan, 1, 'center');
        A.text(ctx, 'BEFORE THE AIR RUNS OUT', W / 2, 130, P.cyan, 1, 'center');
        A.text(ctx, 'LEFT RIGHT: WALK', W / 2, 150, P.green, 1, 'center');
        A.text(ctx, 'JUMP: LEAP - PICK YOUR', W / 2, 162, P.green, 1, 'center');
        A.text(ctx, 'DIRECTION BEFORE YOU GO', W / 2, 174, P.green, 1, 'center');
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

    // ---------- bot check: can every key and the exit be reached by walking and jumping? ----------
    function verify(ci) {
      const s = CAVES[ci], gr = buildGrid(s);
      const tl = (c, r) => (c < 0 || c >= COLS || r < 0 || r >= ROWS) ? '#' : gr[r][c];
      const got = new Set(); let exitOk = false;
      const touch = q => {
        s.keys.forEach(([c, r], i) => { if (q.x < c * T + T && q.x + PW > c * T && q.y < r * T + T && q.y + PH > r * T) got.add(i); });
        if (Math.abs(q.x + PW / 2 - (s.exit[0] * T + 8)) < 8 && Math.abs(q.y + PH / 2 - (s.exit[1] * T + 8)) < 10) exitOk = true;
      };
      const sx = s.start[0] * T + 1, sy = s.start[1] * T, seen = new Set([sx + ',' + sy]), queue = [[sx, sy]];
      const push = q => { const x = Math.round(q.x), k = x + ',' + Math.round(q.y); if (!seen.has(k)) { seen.add(k); queue.push([x, Math.round(q.y)]); } };
      const fly = q => {                                                                // fall/jump until landing
        for (let f = 0; f < 400; f++) {
          const ev = stepPlayer(q, { l: false, r: false, j: false }, tl);
          if (spikeHit(q, tl)) return; touch(q);
          if (ev === 'dead') return;
          if (q.on) { push(q); return; }
        }
      };
      let steps = 0;
      while (queue.length && steps++ < 20000) {
        const [x, y] = queue.shift(), base = { x, y, vy: 0, on: true, dl: 0, face: 1, apex: y };
        touch(base);
        for (const d of [-1, 1]) {
          const q = { ...base }; moveX(q, d, tl); if (q.x === x) continue; if (spikeHit(q, tl)) continue; touch(q);
          if (supported(q, tl)) push(q); else { q.on = false; q.vy = 0; q.dl = 0; q.apex = q.y; fly(q); }
        }
        for (const d of [-1, 0, 1]) {
          const q = { ...base };
          if (stepPlayer(q, { l: d < 0, r: d > 0, j: true }, tl) === 'dead') continue;
          if (spikeHit(q, tl)) continue; touch(q); fly(q);
        }
      }
      const ys = {}; seen.forEach(k => { const [x, y] = k.split(',').map(Number); (ys[y] = ys[y] || []).push(x); });
      const floors = Object.keys(ys).map(y => y + ':' + Math.min(...ys[y]) + '-' + Math.max(...ys[y]));
      return { cave: s.name, keysReached: got.size + '/' + s.keys.length, exitReached: exitOk, states: seen.size, floors };
    }

    reset();
    A.debug = A.debug || {};
    A.debug.deepdig = { state: () => g, player: () => p, keys: () => keys, verify, count: CAVES.length, load: i => { g.cave = i; load(i); }, grid: () => grid };
    return { update, draw };
  }

  A.games.push({ id: 'deepdig', lb: 'deep-dig', name: 'DEEP DIG', tag: 'PLATFORM', fireLabel: 'JUMP', make });
})();
