// BLOCK DROP - original falling-blocks puzzle for the arcade. Own code, own presentation.
// Controls: left/right move (hold to repeat), FIRE rotates, DOWN soft-drops, UP hard-drops.
(() => {
  const A = Arcade, P = A.PAL, W = A.W;
  const COLS = 10, ROWS = 20, C = 11, BX = 10, BY = 26;       // board size, cell size, board origin on the canvas
  const COL = [P.cyan, P.yel, P.mag, P.green, P.white, '#4477ff', '#ff8833'];
  const SHAPES = [
    [[0,0,0,0],[1,1,1,1],[0,0,0,0],[0,0,0,0]],   // I
    [[1,1],[1,1]],                                // O
    [[0,1,0],[1,1,1],[0,0,0]],                    // T
    [[0,1,1],[1,1,0],[0,0,0]],                    // S
    [[1,1,0],[0,1,1],[0,0,0]],                    // Z
    [[1,0,0],[1,1,1],[0,0,0]],                    // J
    [[0,0,1],[1,1,1],[0,0,0]]                     // L
  ];
  const rot = m => m.map((_, r) => m.map((__, c) => m[m.length - 1 - c][r]));   // clockwise
  const LINE_PTS = [0, 40, 100, 300, 1200];

  function make() {
    let g, bag = [];

    function nextType() {
      if (!bag.length) { bag = [0, 1, 2, 3, 4, 5, 6]; for (let i = 6; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [bag[i], bag[j]] = [bag[j], bag[i]]; } }
      return bag.pop();
    }
    function piece(t) { const m = SHAPES[t]; return { t, m, x: ((COLS - m.length) / 2) | 0, y: t === 0 ? -1 : 0 }; }
    function fits(p, m = p.m, x = p.x, y = p.y) {
      for (let r = 0; r < m.length; r++) for (let c = 0; c < m.length; c++) {
        if (!m[r][c]) continue;
        const cx = x + c, cy = y + r;
        if (cx < 0 || cx >= COLS || cy >= ROWS) return false;
        if (cy >= 0 && g.board[cy][cx]) return false;
      }
      return true;
    }
    function fresh(state) {
      const hi = g ? g.hi : A.hiGet('blockdrop');
      bag = [];
      g = { state, t: 0, hi, board: Array.from({ length: ROWS }, () => Array(COLS).fill(0)), score: 0, lines: 0, level: 1,
            cur: null, next: nextType(), fallT: 0, downT: 0.18, fireH: 0, fireAcc: 0, lockT: 0, lockResets: 0, dasT: 0, dasDir: 0, clearing: null, flash: 0 };
    }
    function spawn() {
      g.cur = piece(g.next); g.next = nextType(); g.fallT = 0; g.lockT = 0; g.lockResets = 0;
      if (!fits(g.cur)) die();
    }
    function die() {
      g.state = 'over'; g.t = 0; g.cur = null;
      A.noise(0.5, 0.12); A.beep(110, 0.5, 'square', 0.08, -60);
      A.hiSet('blockdrop', Math.max(A.hiGet('blockdrop'), g.score)); g.hi = Math.max(g.hi, g.score);
      if (g.score > 0 && window.League) setTimeout(() => League.show('block-drop', 'BLOCK DROP LEAGUE', g.score), 900);
    }
    function start() { fresh('play'); spawn(); }

    const interval = () => Math.max(0.06, 0.82 - (g.level - 1) * 0.07);
    function nudge() { if (g.lockT > 0 && g.lockResets < 12) { g.lockT = 0; g.lockResets++; } }
    function move(dx) { const p = g.cur; if (fits(p, p.m, p.x + dx, p.y)) { p.x += dx; nudge(); A.beep(300, 0.02, 'square', 0.03); return true; } return false; }
    function rotate() {
      const p = g.cur; if (p.t === 1) return;
      const m = rot(p.m);
      for (const [dx, dy] of [[0, 0], [-1, 0], [1, 0], [-2, 0], [2, 0], [0, -1], [-1, -1], [1, -1]]) {
        if (fits(p, m, p.x + dx, p.y + dy)) { p.m = m; p.x += dx; p.y += dy; nudge(); A.beep(520, 0.03, 'square', 0.04); return; }
      }
    }
    function lock() {
      const p = g.cur;
      for (let r = 0; r < p.m.length; r++) for (let c = 0; c < p.m.length; c++)
        if (p.m[r][c]) { const y = p.y + r; if (y >= 0) g.board[y][p.x + c] = p.t + 1; }
      g.cur = null;
      A.beep(140, 0.06, 'square', 0.06);
      const rows = [];
      for (let y = 0; y < ROWS; y++) if (g.board[y].every(v => v)) rows.push(y);
      if (rows.length) { g.clearing = { rows, t: 0.34 }; A.beep(rows.length === 4 ? 880 : 660, 0.18, 'square', 0.07, 200); }
      else spawn();
    }
    function finishClear() {
      const n = g.clearing.rows.length;
      g.board = g.board.filter((_, y) => !g.clearing.rows.includes(y));
      while (g.board.length < ROWS) g.board.unshift(Array(COLS).fill(0));
      g.score += LINE_PTS[n] * g.level; g.lines += n;
      const lvl = 1 + ((g.lines / 10) | 0);
      if (lvl > g.level) { g.level = lvl; A.beep(1000, 0.2, 'square', 0.07, 300); }
      g.clearing = null; spawn();
    }
    // one step down by the player's hand; a grounded piece locks at once
    function stepDown() {
      const p = g.cur;
      if (fits(p, p.m, p.x, p.y + 1)) { p.y++; g.score += 1; g.fallT = 0; A.beep(200, 0.015, 'square', 0.02); return true; }
      lock(); return false;
    }

    function update(dt) {
      dt = Math.min(dt, 0.05);
      const inp = A.input, pr = inp.pressed; g.t += dt;
      if (g.state !== 'play') {
        if (g.state === 'over' && g.t < 1) { pr.fire = pr.up = false; return; }
        if (pr.fire || pr.up) { pr.fire = pr.up = pr.down = false; start(); }
        return;
      }
      if (g.clearing) { g.clearing.t -= dt; if (g.clearing.t <= 0) finishClear(); pr.fire = pr.up = pr.down = false; return; }
      if (!g.cur) return;

      // LEFT / RIGHT move (hold to repeat)
      const dir = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
      if (dir === 0) { g.dasDir = 0; g.dasT = 0; }
      else if (dir !== g.dasDir) { g.dasDir = dir; g.dasT = 0.17; move(dir); }
      else { g.dasT -= dt; while (g.dasT <= 0) { move(dir); g.dasT += 0.055; } }
      pr.left = pr.right = false;

      // UP rotates
      if (pr.up) { pr.up = false; rotate(); }

      // DOWN nudges one step (hold to keep nudging); FIRE drops: a tap is one step, holding speeds up the longer you press
      let steps = 0;
      if (pr.down) { pr.down = false; steps++; g.downT = 0.18; }
      else if (inp.down) { g.downT -= dt; while (g.downT <= 0) { steps++; g.downT += 0.08; } }
      else g.downT = 0.18;
      if (pr.fire) { pr.fire = false; steps++; g.fireH = 0; g.fireAcc = 0; }
      else if (inp.fire) { g.fireH += dt; g.fireAcc += Math.min(34, 7 + g.fireH * 26) * dt; while (g.fireAcc >= 1) { steps++; g.fireAcc -= 1; } }
      else { g.fireH = 0; g.fireAcc = 0; }
      for (let i = 0; i < steps && g.cur; i++) if (!stepDown()) break;
      if (!g.cur || g.clearing) return;

      // gravity / lock delay
      const p = g.cur, grounded = !fits(p, p.m, p.x, p.y + 1);
      if (grounded) {
        g.lockT += dt;
        if (g.lockT >= 0.4 || ((inp.down || inp.fire) && g.lockT >= 0.12)) lock();
      } else {
        g.fallT += dt;
        while (g.fallT >= interval()) { g.fallT -= interval(); if (fits(p, p.m, p.x, p.y + 1)) p.y++; else break; }
      }
    }

    function cell(ctx, x, y, col, a) {
      ctx.globalAlpha = a || 1;
      ctx.fillStyle = col; ctx.fillRect(x, y, C - 1, C - 1);
      ctx.fillStyle = 'rgba(255,255,255,.45)'; ctx.fillRect(x, y, C - 1, 1); ctx.fillRect(x, y, 1, C - 1);
      ctx.fillStyle = 'rgba(0,0,16,.35)'; ctx.fillRect(x + C - 2, y + 1, 1, C - 2); ctx.fillRect(x + 1, y + C - 2, C - 2, 1);
      ctx.globalAlpha = 1;
    }

    function draw(ctx) {
      ctx.fillStyle = P.bg; ctx.fillRect(0, 0, W, A.H);
      A.text(ctx, 'BLOCK DROP', W / 2, 8, P.yel, 2, 'center');
      // well
      ctx.fillStyle = P.dim; ctx.fillRect(BX - 3, BY - 3, COLS * C + 5, ROWS * C + 5);
      ctx.fillStyle = '#02020f'; ctx.fillRect(BX, BY, COLS * C - 1, ROWS * C - 1);
      ctx.fillStyle = 'rgba(26,42,85,.55)';
      for (let x = 1; x < COLS; x++) ctx.fillRect(BX + x * C - 1, BY, 1, ROWS * C - 1);
      for (let y = 1; y < ROWS; y++) ctx.fillRect(BX, BY + y * C - 1, COLS * C - 1, 1);
      // locked cells
      const flashOn = g.clearing && ((g.clearing.t * 20) | 0) % 2 === 0;
      for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
        const v = g.board[y][x]; if (!v) continue;
        const clr = g.clearing && g.clearing.rows.includes(y);
        cell(ctx, BX + x * C, BY + y * C, clr && flashOn ? P.white : COL[v - 1]);
      }
      // ghost + active piece
      const p = g.cur;
      if (p && g.state === 'play') {
        let gy = p.y; while (fits(p, p.m, p.x, gy + 1)) gy++;
        for (let r = 0; r < p.m.length; r++) for (let c = 0; c < p.m.length; c++) if (p.m[r][c]) {
          if (gy + r >= 0) { ctx.strokeStyle = COL[p.t]; ctx.globalAlpha = 0.45; ctx.strokeRect(BX + (p.x + c) * C + 0.5, BY + (gy + r) * C + 0.5, C - 2, C - 2); ctx.globalAlpha = 1; }
          if (p.y + r >= 0) cell(ctx, BX + (p.x + c) * C, BY + (p.y + r) * C, COL[p.t]);
        }
      }
      // side panel
      const px = 128;
      A.text(ctx, 'NEXT', px, 28, P.cyan);
      ctx.fillStyle = P.dim; ctx.fillRect(px, 38, 56, 44); ctx.fillStyle = '#02020f'; ctx.fillRect(px + 1, 39, 54, 42);
      const nm = SHAPES[g.next], off = nm.length === 4 ? 6 : nm.length === 2 ? 17 : 11;
      for (let r = 0; r < nm.length; r++) for (let c = 0; c < nm.length; c++) if (nm[r][c]) cell(ctx, px + off + c * C, 44 + r * C - (nm.length === 4 ? 6 : 0) + (nm.length === 2 ? 4 : 0), COL[g.next]);
      A.text(ctx, 'SCORE', px, 96, P.cyan); A.text(ctx, g.score, px, 106, P.white, 1);
      A.text(ctx, 'LEVEL', px, 122, P.cyan); A.text(ctx, g.level, px, 132, P.white, 1);
      A.text(ctx, 'LINES', px, 148, P.cyan); A.text(ctx, g.lines, px, 158, P.white, 1);
      A.text(ctx, 'HI', px, 174, P.mag); A.text(ctx, Math.max(g.hi, g.score), px, 184, P.yel, 1);
      A.text(ctx, 'UP: ROTATE', px, 198, P.green); A.text(ctx, 'DOWN: NUDGE', px, 208, P.green); A.text(ctx, 'FIRE: DROP', px, 218, P.green); A.text(ctx, 'HOLD FIRE: FASTER', px, 228, P.green);

      if (g.state === 'title') {
        ctx.fillStyle = 'rgba(0,0,16,.86)'; ctx.fillRect(BX, BY + 70, COLS * C - 1, 76);
        A.text(ctx, 'STACK THE', BX + 55, BY + 80, P.white, 1, 'center');
        A.text(ctx, 'FALLING BLOCKS', BX + 55, BY + 90, P.white, 1, 'center');
        A.text(ctx, 'CLEAR LINES!', BX + 55, BY + 100, P.cyan, 1, 'center');
        if (((g.t * 2) | 0) % 2 === 0) A.text(ctx, 'TAP OR FIRE', BX + 55, BY + 124, P.yel, 1, 'center');
      }
      if (g.state === 'over') {
        ctx.fillStyle = 'rgba(0,0,16,.86)'; ctx.fillRect(BX, BY + 70, COLS * C - 1, 76);
        A.text(ctx, 'GAME OVER', BX + 55, BY + 82, P.mag, 2, 'center');
        A.text(ctx, 'SCORE ' + g.score, BX + 55, BY + 104, P.white, 1, 'center');
        if (g.t > 1 && ((g.t * 2) | 0) % 2 === 0) A.text(ctx, 'TAP TO RETRY', BX + 55, BY + 124, P.cyan, 1, 'center');
      }
    }

    fresh('title');
    A.debug = A.debug || {};
    A.debug.blockdrop = { state: () => g, piece };          // for testing only
    return { update, draw };
  }

  A.games.push({ id:'blockdrop', lb:'block-drop', name:'BLOCK DROP', tag:'PUZZLE', dpad4:true, make });
})();
