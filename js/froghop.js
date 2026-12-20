// Frog Hop: cross a busy road, then a river of logs and turtles, and fill all five homes.
// A crossing-game homage with original art. Registers itself with Arcade.games.
// Controls: tap LEFT/RIGHT/UP/DOWN (one hop per press - like the old joystick, let go before the next hop).
(() => {
  const A = Arcade, P = A.PAL, W = A.W, H = A.H;
  const C = 16;                                   // cell size
  const R_HOME = 1, R_RIV0 = 2, R_RIV1 = 6, R_MED = 7, R_ROAD0 = 8, R_ROAD1 = 12, R_START = 13;
  const WATER = '#0c2570', WAVE = '#1a3d9a', BANK = '#0a5a22', BANKD = '#073d17', ROAD = '#15151f';
  const LOG = '#9a6a22', LOGD = '#6a4210', SHELL = '#2fbf55', SHELLD = '#1b7a38', CROC = '#1f8f3a';
  const HOMES = [24, 68, 112, 156, 200], HOME_HALF = 14;
  const TIME = 30, HOP = 0.09;

  // dir: +1 moves right, -1 left. len in cells. n objects spaced sp px apart (n*sp must be >= W + len*C).
  const LANES = [
    { row: 2, dir: 1,  speed: 22, len: 4, n: 3, sp: 112, kind: 'log' },
    { row: 3, dir: -1, speed: 28, len: 2, n: 4, sp: 72,  kind: 'turtle' },
    { row: 4, dir: 1,  speed: 36, len: 5, n: 3, sp: 112, kind: 'log' },
    { row: 5, dir: -1, speed: 24, len: 3, n: 3, sp: 100, kind: 'turtle', dive: true },
    { row: 6, dir: 1,  speed: 30, len: 3, n: 3, sp: 96,  kind: 'log' },
    { row: 7, dir: 1,  speed: 34, len: 3, n: 1, sp: 300, kind: 'snake', minLevel: 3 },
    { row: 8, dir: 1,  speed: 24, len: 3, n: 2, sp: 144, kind: 'truck', col: P.cyan },
    { row: 9, dir: -1, speed: 40, len: 1, n: 3, sp: 96,  kind: 'car',   col: P.yel },
    { row: 10, dir: 1, speed: 30, len: 1, n: 3, sp: 96,  kind: 'car',   col: P.mag },
    { row: 11, dir: -1, speed: 54, len: 1, n: 2, sp: 144, kind: 'car',  col: P.white },
    { row: 12, dir: 1, speed: 22, len: 2, n: 3, sp: 90,  kind: 'truck', col: P.green }
  ];

  function make() {
    const hiKey = 'froghop';
    let g;
    const lanes = LANES.map(l => ({ ...l, w: l.len * C, LW: l.n * l.sp, off: l.row * 37 }));
    const laneOf = row => lanes.find(l => l.row === row && (!l.minLevel || g.level >= l.minLevel));
    const mult = () => Math.min(2, 1 + 0.1 * (g.level - 1));
    const objX = (l, i) => ((((i * l.sp + l.off) % l.LW) + l.LW) % l.LW) - l.w;
    const phase = (l, i) => (g.clock + i * 1.9 + l.row) % 7;           // diving turtles: 0..7s cycle
    const sunk = (l, i) => { const p = phase(l, i); return p > 4.8 && p < 5.9; };
    const half = (l, i) => { const p = phase(l, i); return (p > 4.2 && p <= 4.8) || (p >= 5.9 && p < 6.5); };
    const isCroc = (l, i) => l.row === R_RIV0 && g.level >= 2 && i === 0;
    const rnd = (a, b) => a + Math.random() * (b - a);

    function reset() {
      g = { state: 'title', t: 0, clock: 0, score: 0, hi: A.hiGet(hiKey), lives: 3, level: 1, homes: [0, 0, 0, 0, 0],
        fx: 104, row: R_START, best: R_START, time: TIME, hopT: 0, dir: 0, hopFx: 104, hopRow: R_START, carry: false,
        fly: null, flyCd: 5, hcroc: null, crocCd: 7, lady: null, ladyCd: 6, deadT: 0, clearT: 0 };
    }
    function spawn() {
      g.fx = 104; g.row = R_START; g.best = R_START; g.time = TIME; g.hopT = 0; g.dir = 0; g.hopFx = g.fx; g.hopRow = g.row; g.carry = false;
      const pr = A.input.pressed; pr.up = pr.down = pr.left = pr.right = pr.fire = false;
    }
    function start() { const hi = g.hi; reset(); g.hi = hi; g.state = 'play'; spawn(); }
    function add(n) { const before = g.score; g.score += n; if (before < 20000 && g.score >= 20000) { g.lives++; A.beep(900, .2, 'square', .06); } }
    function endGame() {
      g.state = 'over'; g.t = 0;
      A.hiSet(hiKey, Math.max(A.hiGet(hiKey), g.score));
      if (g.score > 0 && window.League) setTimeout(() => League.show('frog-hop', 'FROG HOP LEAGUE', g.score), 900);
    }
    function die(kind) {
      if (g.state !== 'play') return;
      g.state = 'dead'; g.deadT = 1.1; g.carry = false;
      if (kind === 'splat') { A.noise(.25, .1); A.beep(120, .25, 'sawtooth', .06, -60); }
      else { A.noise(.35, .06); A.beep(500, .3, 'sine', .07, -380); }
    }
    function tryHop(dx, dy) {
      if (dx) {
        const nx = g.fx + dx * C; if (nx < 0 || nx > W - C) return;
        g.hopFx = g.fx; g.hopRow = g.row; g.fx = nx; g.dir = dx > 0 ? 1 : 3;
      } else {
        const nr = g.row + dy; if (nr < R_HOME || nr > R_START) return;
        g.hopFx = g.fx; g.hopRow = g.row; g.row = nr; g.dir = dy < 0 ? 0 : 2;
        if (nr < g.best) { g.best = nr; add(10); }
      }
      g.hopT = HOP; A.beep(dy < 0 ? 420 : 340, .04, 'square', .04);
    }
    function resolveHome() {
      const cx = g.fx + 8; let h = -1;
      for (let i = 0; i < 5; i++) if (Math.abs(cx - HOMES[i]) <= HOME_HALF) h = i;
      if (h < 0 || g.homes[h]) return die('splash');                   // hedge, or a home that's already taken
      if (g.hcroc && g.hcroc.home === h) return die('splat');
      g.homes[h] = 1;
      let pts = 50 + Math.floor(g.time * 2) * 10;
      if (g.fly && g.fly.home === h) { pts += 200; g.fly = null; }
      if (g.carry) { pts += 200; g.carry = false; }
      add(pts); A.beep(660, .1, 'square', .06); setTimeout(() => A.beep(880, .15, 'square', .06), 110);
      if (g.homes.every(v => v)) { add(1000); g.state = 'clear'; g.clearT = 2; g.fly = null; g.hcroc = null; }
      else spawn();
    }

    function update(dt) {
      dt = Math.min(dt, 0.05); g.t += dt; g.clock += dt;
      const m = mult();
      for (const l of lanes) l.off += l.dir * l.speed * m * dt;
      const pr = A.input.pressed;

      if (g.state === 'title' || g.state === 'over') {
        if (g.state === 'over' && g.t < 1) { pr.fire = false; return; }
        if (pr.fire) { pr.fire = false; start(); }
        pr.up = pr.down = pr.left = pr.right = false;
        return;
      }
      if (g.state === 'dead') {
        g.deadT -= dt;
        if (g.deadT <= 0) { g.lives--; if (g.lives <= 0) endGame(); else { g.state = 'play'; spawn(); } }
        return;
      }
      if (g.state === 'clear') {
        g.clearT -= dt;
        if (g.clearT <= 0) { g.homes = [0, 0, 0, 0, 0]; g.level++; g.state = 'play'; spawn(); A.beep(880, .15, 'square', .06); }
        return;
      }

      // ---- play ----
      g.time -= dt; if (g.time <= 0) return die('splat');
      // flies, home crocs and the lady frog come and go
      if (g.fly) { g.fly.t -= dt; if (g.fly.t <= 0) g.fly = null; }
      else if ((g.flyCd -= dt) <= 0) { const e = g.homes.map((v, i) => v ? -1 : i).filter(i => i >= 0); if (e.length) g.fly = { home: e[(Math.random() * e.length) | 0], t: 4.5 }; g.flyCd = rnd(6, 10); }
      if (g.level >= 3) {
        if (g.hcroc) { g.hcroc.t -= dt; if (g.hcroc.t <= 0) g.hcroc = null; }
        else if ((g.crocCd -= dt) <= 0) { const e = g.homes.map((v, i) => v ? -1 : i).filter(i => i >= 0); if (e.length > 1) g.hcroc = { home: e[(Math.random() * e.length) | 0], t: 4 }; g.crocCd = rnd(8, 12); }
      }
      if (g.lady) { g.lady.t -= dt; if (g.lady.t <= 0) g.lady = null; }
      else if ((g.ladyCd -= dt) <= 0) {
        const l = laneOf(4), ok = []; for (let i = 0; i < l.n; i++) { const x = objX(l, i); if (x > 4 && x + l.w < W - 4) ok.push(i); }
        if (ok.length) g.lady = { i: ok[(Math.random() * ok.length) | 0], off: 28, t: 12 };
        g.ladyCd = rnd(9, 14);
      }

      // hop input (one hop per fresh press; a press during a hop is remembered)
      if (g.hopT > 0) g.hopT -= dt;
      if (g.hopT <= 0) {
        let dx = 0, dy = 0;
        if (pr.up) dy = -1; else if (pr.down) dy = 1; else if (pr.left) dx = -1; else if (pr.right) dx = 1;
        pr.up = pr.down = pr.left = pr.right = false;
        if (dx || dy) tryHop(dx, dy);
      }
      pr.fire = false;

      const row = g.row, cx = g.fx + 8, fl = g.fx + 3, fr = g.fx + 13;
      if (row >= R_ROAD0 && row <= R_ROAD1) {
        const l = laneOf(row);
        for (let i = 0; i < l.n; i++) { const x = objX(l, i); if (fr > x + 1 && fl < x + l.w - 1) return die('splat'); }
      } else if (row === R_MED) {
        const l = laneOf(R_MED);
        if (l) { const x = objX(l, 0), head = l.dir > 0 ? [x + l.w - 12, x + l.w] : [x, x + 12]; if (fr > head[0] && fl < head[1]) return die('splat'); }
      } else if (row >= R_RIV0 && row <= R_RIV1 && g.hopT <= 0) {
        const l = laneOf(row); let on = -1;
        for (let i = 0; i < l.n; i++) { const x = objX(l, i); if (cx >= x + 1 && cx <= x + l.w - 1) on = i; }
        if (on < 0) return die('splash');
        const x = objX(l, on);
        if (l.dive && sunk(l, on)) return die('splash');
        if (isCroc(l, on)) { const head = l.dir > 0 ? [x + l.w - C, x + l.w] : [x, x + C]; if (cx >= head[0] && cx <= head[1]) return die('splat'); }
        g.fx += l.dir * l.speed * m * dt;
        if (g.fx + 8 < 0 || g.fx + 8 > W) return die('splash');       // carried off the edge
        if (row === 4 && g.lady && !g.carry && on === g.lady.i) {
          const lx = objX(l, g.lady.i) + g.lady.off; if (Math.abs(g.fx + 8 - (lx + 6)) < 11) { g.carry = true; g.lady = null; A.beep(760, .1, 'square', .05); }
        }
      } else if (row === R_HOME && g.hopT <= 0) resolveHome();
    }

    // ---------------- drawing ----------------
    function frog(ctx, x, y, dir, col, hop, small) {
      ctx.save(); ctx.translate(Math.round(x + 8), Math.round(y + 8)); ctx.rotate(dir * Math.PI / 2);
      if (small) ctx.scale(.55, .55);
      ctx.fillStyle = col;
      const e = hop ? 2 : 0;
      ctx.fillRect(-4, -5, 8, 10);                                     // body
      ctx.fillRect(-7, -6 - e, 3, 3); ctx.fillRect(4, -6 - e, 3, 3);   // front legs
      ctx.fillRect(-7, 2, 3, 4 + e); ctx.fillRect(4, 2, 3, 4 + e);     // back legs
      ctx.fillStyle = P.white; ctx.fillRect(-4, -7, 3, 2); ctx.fillRect(1, -7, 3, 2);
      ctx.fillStyle = '#000'; ctx.fillRect(-3, -7, 1, 1); ctx.fillRect(2, -7, 1, 1);
      ctx.restore();
    }
    function vehicle(ctx, l, x, y) {
      const w = l.w, fwd = l.dir > 0;
      ctx.fillStyle = '#000'; ctx.fillRect(x + 2, y + 2, 3, 2); ctx.fillRect(x + 2, y + 12, 3, 2); ctx.fillRect(x + w - 5, y + 2, 3, 2); ctx.fillRect(x + w - 5, y + 12, 3, 2);
      if (l.kind === 'truck') {
        ctx.fillStyle = l.col; ctx.fillRect(fwd ? x : x + 12, y + 3, w - 12, 10);
        ctx.fillStyle = P.white; ctx.fillRect(fwd ? x + w - 12 : x, y + 4, 12, 8);
        ctx.fillStyle = '#000'; ctx.fillRect(fwd ? x + w - 4 : x + 1, y + 5, 3, 6);
        ctx.fillStyle = P.bg; ctx.fillRect(fwd ? x + 3 : x + 15, y + 6, w - 18, 1);
      } else {
        ctx.fillStyle = l.col; ctx.fillRect(x + 1, y + 4, w - 2, 8);
        ctx.fillStyle = '#000'; ctx.fillRect(fwd ? x + w - 6 : x + 3, y + 5, 3, 6);
        ctx.fillStyle = P.bg; ctx.fillRect(x + 5, y + 6, 5, 4);
      }
    }
    function log(ctx, x, y, w) {
      ctx.fillStyle = LOG; ctx.fillRect(x, y + 2, w, 12);
      ctx.fillStyle = LOGD; ctx.fillRect(x, y + 2, w, 1); ctx.fillRect(x, y + 13, w, 1);
      for (let k = 6; k < w - 4; k += 9) ctx.fillRect(x + k, y + 5 + (k % 3) * 2, 4, 1);
      ctx.fillRect(x, y + 3, 2, 10); ctx.fillRect(x + w - 2, y + 3, 2, 10);
    }
    function turtles(ctx, l, i, x, y) {
      const p = sunk(l, i) ? 2 : half(l, i) ? 1 : 0;
      for (let k = 0; k < l.len; k++) {
        const tx = x + k * C;
        if (p === 2) { ctx.fillStyle = WAVE; ctx.fillRect(tx + 4, y + 7, 8, 1); ctx.fillRect(tx + 6, y + 10, 4, 1); continue; }
        ctx.fillStyle = p ? SHELLD : SHELL; const s = p ? 8 : 12; ctx.fillRect(tx + 8 - s / 2, y + 8 - (s - 2) / 2, s, s - 2);
        ctx.fillStyle = p ? WATER : SHELLD; ctx.fillRect(tx + 7, y + 6, 2, 4);
        ctx.fillStyle = SHELL; if (!p) ctx.fillRect(l.dir < 0 ? tx : tx + 13, y + 7, 3, 3);   // head
      }
    }
    function croc(ctx, l, x, y) {
      ctx.fillStyle = CROC; ctx.fillRect(x, y + 3, l.w, 10);
      ctx.fillStyle = '#145f27'; for (let k = 6; k < l.w - 18; k += 8) ctx.fillRect(x + k, y + 5, 4, 2);
      const hx = l.dir > 0 ? x + l.w - 14 : x;                         // the dangerous end
      ctx.fillStyle = '#145f27'; ctx.fillRect(hx, y + 2, 14, 12);
      ctx.fillStyle = P.white; for (let k = 0; k < 14; k += 3) ctx.fillRect(hx + k, y + 2, 1, 2), ctx.fillRect(hx + k, y + 12, 1, 2);
      ctx.fillStyle = P.yel; ctx.fillRect(l.dir > 0 ? hx + 3 : hx + 9, y + 3, 2, 2);
    }
    function snake(ctx, l, x, y) {
      ctx.fillStyle = P.mag; for (let k = 0; k < l.w; k += 2) ctx.fillRect(x + k, y + 7 + Math.round(Math.sin(k / 3 + g.clock * 6) * 2), 2, 3);
      ctx.fillStyle = P.yel; ctx.fillRect(l.dir > 0 ? x + l.w - 2 : x, y + 6, 2, 2);
    }
    const SKULL = ['.XXXXX.', 'XXXXXXX', 'X..X..X', 'XXXXXXX', '.XXXXX.', '.X.X.X.'];

    function draw(ctx) {
      ctx.fillStyle = P.bg; ctx.fillRect(0, 0, W, H);
      // bank with the five homes
      ctx.fillStyle = BANK; ctx.fillRect(0, 16, W, 16);
      ctx.fillStyle = BANKD; for (let x = 0; x < W; x += 8) ctx.fillRect(x + (x * 7 % 5), 17 + (x * 3 % 9), 3, 2);
      for (let i = 0; i < 5; i++) {
        ctx.fillStyle = WATER; ctx.fillRect(HOMES[i] - HOME_HALF, 18, HOME_HALF * 2, 14);
        if (g.homes[i]) frog(ctx, HOMES[i] - 8, 16, 2, P.green);
        else if (g.fly && g.fly.home === i) { ctx.fillStyle = P.white; ctx.fillRect(HOMES[i] - 4, 22, 2, 1); ctx.fillRect(HOMES[i] + 2, 22, 2, 1); ctx.fillStyle = P.yel; ctx.fillRect(HOMES[i] - 1, 22, 3, 4); }
        else if (g.hcroc && g.hcroc.home === i) { ctx.fillStyle = CROC; ctx.fillRect(HOMES[i] - 11, 21, 22, 9); ctx.fillStyle = P.white; for (let k = 0; k < 22; k += 4) ctx.fillRect(HOMES[i] - 11 + k, 21, 1, 2); ctx.fillStyle = P.yel; ctx.fillRect(HOMES[i] - 6, 23, 2, 2); }
      }
      // river
      ctx.fillStyle = WATER; ctx.fillRect(0, 32, W, 80);
      ctx.fillStyle = WAVE; for (let r = 0; r < 5; r++) for (let x = 0; x < W + 32; x += 32) ctx.fillRect(((x + r * 11 + g.clock * (r % 2 ? -6 : 6)) % (W + 32) + W + 32) % (W + 32) - 16, 32 + r * 16 + 7, 6, 1);
      ctx.fillStyle = BANK; ctx.fillRect(0, 112, W, 16);
      ctx.fillStyle = BANKD; for (let x = 0; x < W; x += 9) ctx.fillRect(x, 114 + (x * 5 % 11), 2, 2);
      // road
      ctx.fillStyle = ROAD; ctx.fillRect(0, 128, W, 80);
      ctx.fillStyle = P.dim; for (let r = 1; r < 5; r++) for (let x = 4; x < W; x += 20) ctx.fillRect(x, 128 + r * 16 - 1, 10, 1);
      ctx.fillStyle = BANK; ctx.fillRect(0, 208, W, 16);
      ctx.fillStyle = BANKD; for (let x = 0; x < W; x += 9) ctx.fillRect(x + 3, 210 + (x * 5 % 11), 2, 2);

      // lanes
      for (const l of lanes) {
        if (l.minLevel && g.level < l.minLevel) continue;
        const y = l.row * C;
        for (let i = 0; i < l.n; i++) {
          const x = Math.round(objX(l, i)); if (x > W || x + l.w < 0) continue;
          if (l.kind === 'log') { if (isCroc(l, i)) croc(ctx, l, x, y); else log(ctx, x, y, l.w); }
          else if (l.kind === 'turtle') turtles(ctx, l, i, x, y);
          else if (l.kind === 'snake') snake(ctx, l, x, y);
          else vehicle(ctx, l, x, y);
        }
      }
      if (g.lady && (g.state === 'play')) {
        const l = laneOf(4), lx = objX(l, g.lady.i) + g.lady.off; frog(ctx, lx - 2, 64 + 1, 0, P.mag, false, true);
      }

      // the frog
      if (g.state === 'play' || g.state === 'dead' || g.state === 'clear') {
        let x = g.fx, y = g.row * C;
        if (g.hopT > 0) { const k = 1 - g.hopT / HOP; x = g.hopFx + (g.fx - g.hopFx) * k; y = (g.hopRow + (g.row - g.hopRow) * k) * C; }
        if (g.state === 'dead') {
          if (g.deadT > .15) A.sprite(ctx, SKULL, Math.round(x + 4), Math.round(y + 5), P.white);
          else frog(ctx, x, y, g.dir, P.mag);
        } else if (g.state === 'play') {
          frog(ctx, x, y, g.dir, P.green, g.hopT > 0);
          if (g.carry) frog(ctx, x + 1, y + 2, g.dir, P.mag, false, true);
        }
      }

      // HUD
      A.text(ctx, String(g.score).padStart(5, '0'), 6, 5, P.cyan);
      A.text(ctx, 'HI ' + String(Math.max(g.hi, g.score)).padStart(5, '0'), W / 2, 5, P.yel, 1, 'center');
      A.text(ctx, 'LEVEL ' + g.level, W - 6, 5, P.white, 1, 'right');
      A.text(ctx, 'TIME', 4, 230, P.yel);
      const frac = Math.max(0, g.time / TIME);
      ctx.fillStyle = frac > .35 ? P.green : frac > .17 ? P.yel : P.mag; ctx.fillRect(28, 228, Math.floor((W - 34) * frac), 7);
      for (let i = 0; i < Math.max(0, g.lives - 1); i++) frog(ctx, 4 + i * 14 - 4, 240, 0, P.green, false, true);
      if (g.state === 'clear') A.text(ctx, 'LEVEL CLEAR! +1000', W / 2, 120, P.yel, 1, 'center');

      if (g.state === 'title') {
        ctx.fillStyle = 'rgba(0,0,16,.82)'; ctx.fillRect(14, 62, W - 28, 146);
        A.text(ctx, 'FROG HOP', W / 2, 76, P.green, 4, 'center');
        A.text(ctx, 'CROSS THE ROAD', W / 2, 116, P.cyan, 1, 'center');
        A.text(ctx, 'RIDE LOGS AND TURTLES', W / 2, 128, P.cyan, 1, 'center');
        A.text(ctx, 'FILL ALL 5 HOMES', W / 2, 140, P.cyan, 1, 'center');
        A.text(ctx, 'TAP ARROWS TO HOP', W / 2, 160, P.green, 1, 'center');
        if (((g.t * 2) | 0) % 2 === 0) A.text(ctx, 'TAP OR PRESS FIRE', W / 2, 186, P.yel, 1, 'center');
      }
      if (g.state === 'over') {
        ctx.fillStyle = 'rgba(0,0,16,.82)'; ctx.fillRect(14, 96, W - 28, 100);
        A.text(ctx, 'GAME OVER', W / 2, 108, P.mag, 3, 'center');
        A.text(ctx, 'SCORE ' + g.score, W / 2, 140, P.white, 1, 'center');
        if (g.score >= g.hi && g.score > 0) A.text(ctx, 'NEW HI-SCORE!', W / 2, 152, P.yel, 1, 'center');
        if (g.t > 1 && ((g.t * 2) | 0) % 2 === 0) A.text(ctx, 'TAP OR FIRE TO RETRY', W / 2, 172, P.cyan, 1, 'center');
      }
    }

    reset();
    A.debug = A.debug || {};
    A.debug.froghop = { state: () => g, lanes, objX, hop: tryHop, sunk };
    return { update, draw };
  }

  A.games.push({ id: 'froghop', lb: 'frog-hop', name: 'FROG HOP', tag: 'CROSSING', dpad4: true, joy: true, make });
})();
