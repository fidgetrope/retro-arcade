// Breakout: bounce the ball off the paddle and smash every brick. Registers itself with Arcade.games.
// Controls: LEFT/RIGHT move the paddle, FIRE launches the ball.
(() => {
  const A = Arcade, P = A.PAL, W = A.W, H = A.H;
  const COLS = 14, ROWS = 8, BW = 16, BH = 7, BY = 38, TOP = 18, PY = 234;
  const ROW_COL = [P.mag, P.mag, P.yel, P.yel, P.green, P.green, P.cyan, P.cyan];
  const ROW_PTS = [7, 7, 5, 5, 3, 3, 1, 1];

  function make() {
    const hiKey = 'breakout';
    let g;

    function reset() {
      g = { state: 'title', t: 0, score: 0, lives: 3, level: 0, hi: A.hiGet(hiKey), px: W / 2 - 14, pw: 28, bricks: [], left: 0,
        ball: null, hits: 0, parts: [], wide: true, clearT: 0 };
    }
    function fillBricks() {
      g.bricks = []; g.left = 0;
      for (let r = 0; r < ROWS; r++) { g.bricks.push(new Array(COLS).fill(1)); g.left += COLS; }
    }
    function serve() { g.ball = { x: g.px + g.pw / 2, y: PY - 3, vx: 0, vy: 0, stuck: true }; g.hits = 0; g.pw = 28; g.topHit = false; g.fast = false; g.speed = baseSpeed(); }
    const baseSpeed = () => 118 + Math.min(g.level - 1, 6) * 12;
    function start() { const hi = g.hi; reset(); g.hi = hi; g.state = 'play'; g.level = 1; fillBricks(); serve(); }
    function endGame() {
      g.state = 'over'; g.t = 0;
      A.hiSet(hiKey, Math.max(A.hiGet(hiKey), g.score));
      if (g.score > 0 && window.League) setTimeout(() => League.show('breakout', 'BREAKOUT LEAGUE', g.score), 900);
    }
    function bump(n) { g.speed = Math.min(250, g.speed + n); const b = g.ball, s = Math.hypot(b.vx, b.vy) || 1; b.vx *= g.speed / s; b.vy *= g.speed / s; }
    function brickAt(x, y) {
      const c = Math.floor(x / BW), r = Math.floor((y - BY) / BH);
      return (r >= 0 && r < ROWS && c >= 0 && c < COLS && g.bricks[r][c]) ? [r, c] : null;
    }
    function smash(r, c) {
      g.bricks[r][c] = 0; g.left--; g.score += ROW_PTS[r] * 10 / 10; g.hits++;
      for (let i = 0; i < 4; i++) g.parts.push({ x: c * BW + BW / 2, y: BY + r * BH + 3, vx: (Math.random() - .5) * 70, vy: (Math.random() - .3) * 50, l: 0.35, color: ROW_COL[r] });
      A.beep(300 + (ROWS - r) * 70, .05, 'square', .05);
      if (g.hits === 4 || g.hits === 12) bump(22);
      if (r < 4 && !g.fast) { g.fast = true; bump(20); }
    }

    function step(dt) {
      const b = g.ball;
      b.x += b.vx * dt;
      if (b.x < 2) { b.x = 2; b.vx = Math.abs(b.vx); A.beep(180, .03, 'square', .04); }
      if (b.x > W - 2) { b.x = W - 2; b.vx = -Math.abs(b.vx); A.beep(180, .03, 'square', .04); }
      let hit = brickAt(b.x + Math.sign(b.vx) * 2, b.y);
      if (hit) { smash(hit[0], hit[1]); b.vx = -b.vx; }
      b.y += b.vy * dt;
      if (b.y < TOP + 2) {
        b.y = TOP + 2; b.vy = Math.abs(b.vy); A.beep(180, .03, 'square', .04);
        if (!g.topHit) { g.topHit = true; g.pw = 18; }
      }
      hit = brickAt(b.x, b.y + Math.sign(b.vy) * 2);
      if (hit) { smash(hit[0], hit[1]); b.vy = -b.vy; }
      // paddle
      if (b.vy > 0 && b.y + 2 >= PY && b.y <= PY + 4 && b.x >= g.px - 2 && b.x <= g.px + g.pw + 2) {
        const rel = Math.max(-1, Math.min(1, (b.x - (g.px + g.pw / 2)) / (g.pw / 2 + 2))), an = rel * 1.05;
        b.vx = Math.sin(an) * g.speed; b.vy = -Math.cos(an) * g.speed; b.y = PY - 2; A.beep(240, .05, 'square', .06);
      }
    }

    function update(dt) {
      dt = Math.min(dt, 0.05); g.t += dt;
      const inp = A.input, pr = inp.pressed;
      for (let i = g.parts.length - 1; i >= 0; i--) { const p = g.parts[i]; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 160 * dt; p.l -= dt; if (p.l <= 0) g.parts.splice(i, 1); }
      if (g.state !== 'play') {
        if (g.state === 'over' && g.t < 1) { pr.fire = false; return; }
        if (pr.fire) { pr.fire = false; start(); }
        return;
      }
      g.px = Math.max(0, Math.min(W - g.pw, g.px + ((inp.right ? 1 : 0) - (inp.left ? 1 : 0)) * 200 * dt));
      const b = g.ball;
      if (b) {
        if (b.stuck) {
          b.x = g.px + g.pw / 2; b.y = PY - 3;
          if (pr.fire) { const an = (Math.random() - .5) * 0.7; b.vx = Math.sin(an) * g.speed; b.vy = -Math.cos(an) * g.speed; b.stuck = false; A.beep(500, .06, 'square', .05); }
        } else {
          const n = 3; for (let i = 0; i < n && g.ball; i++) step(dt / n);
          if (g.ball && g.ball.y > H + 4) {
            g.lives--; A.noise(.5, .1); A.beep(160, .5, 'sawtooth', .07, -110); g.ball = null; g.wait = 1;
          }
        }
      }
      pr.fire = false;
      if (!g.ball && g.state === 'play') {
        g.wait -= dt;
        if (g.wait <= 0) { if (g.lives <= 0) endGame(); else serve(); }
      }
      if (g.left === 0 && g.ball && g.state === 'play') {
        g.clearT += dt;
        if (g.clearT > 0.8) { g.clearT = 0; g.level++; fillBricks(); serve(); A.beep(880, .15, 'square', .06); }
      }
    }

    function draw(ctx) {
      ctx.fillStyle = P.bg; ctx.fillRect(0, 0, W, H);
      A.text(ctx, String(g.score).padStart(4, '0'), 6, 3, P.cyan);
      A.text(ctx, 'HI ' + String(Math.max(g.hi, g.score)).padStart(4, '0'), W / 2, 3, P.yel, 1, 'center');
      A.text(ctx, 'BALLS ' + Math.max(g.lives, 0), W - 6, 3, P.white, 1, 'right');
      ctx.fillStyle = P.dim; ctx.fillRect(0, TOP - 1, W, 1);
      for (let r = 0; r < g.bricks.length; r++) for (let c = 0; c < COLS; c++) if (g.bricks[r][c]) {
        ctx.fillStyle = ROW_COL[r]; ctx.fillRect(c * BW, BY + r * BH, BW - 1, BH - 1);
      }
      if (g.state === 'play') { ctx.fillStyle = P.cyan; ctx.fillRect(Math.round(g.px), PY, g.pw, 4); }
      if (g.ball) { ctx.fillStyle = P.white; ctx.fillRect(Math.round(g.ball.x) - 2, Math.round(g.ball.y) - 2, 4, 4); }
      for (const p of g.parts) { ctx.fillStyle = p.color; ctx.fillRect(p.x | 0, p.y | 0, 2, 2); }
      if (g.state === 'play' && g.ball && g.ball.stuck && ((g.t * 2) | 0) % 2 === 0) A.text(ctx, 'FIRE TO LAUNCH', W / 2, 190, P.cyan, 1, 'center');

      if (g.state === 'title') {
        A.text(ctx, 'BREAKOUT', W / 2, 90, P.yel, 4, 'center');
        A.text(ctx, 'LEFT RIGHT: MOVE', W / 2, 140, P.green, 1, 'center');
        A.text(ctx, 'FIRE: LAUNCH BALL', W / 2, 152, P.green, 1, 'center');
        if (((g.t * 2) | 0) % 2 === 0) A.text(ctx, 'TAP OR PRESS FIRE', W / 2, 200, P.cyan, 1, 'center');
      }
      if (g.state === 'over') {
        A.text(ctx, 'GAME OVER', W / 2, 130, P.mag, 3, 'center');
        A.text(ctx, 'SCORE ' + g.score, W / 2, 160, P.white, 1, 'center');
        if (g.score >= g.hi && g.score > 0) A.text(ctx, 'NEW HI-SCORE!', W / 2, 172, P.yel, 1, 'center');
        if (g.t > 1 && ((g.t * 2) | 0) % 2 === 0) A.text(ctx, 'TAP OR FIRE TO RETRY', W / 2, 196, P.cyan, 1, 'center');
      }
    }

    reset(); fillBricks();
    A.debug = A.debug || {}; A.debug.breakout = { state: () => g };
    return { update, draw };
  }

  A.games.push({ id: 'breakout', lb: 'breakout', name: 'BREAKOUT', tag: 'CLASSIC', make });
})();
