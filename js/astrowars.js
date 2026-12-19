// Astro Wars: a Galaxian-style shooter. Aliens sway in formation, then peel off and dive-bomb you.
// Controls: LEFT/RIGHT move, FIRE shoots (one shot on screen at a time). Registers itself with Arcade.games.
(() => {
  const A = Arcade, P = A.PAL, W = A.W, H = A.H;

  const SHIP = ['....X....', '....X....', '...XXX...', 'X.XXXXX.X', 'XXXXXXXXX', 'XX.XXX.XX'];
  const BUG = {
    boss: [['X.XXXXX.X', 'XXXX.XXXX', '.XXXXXXX.', '..XX.XX..', '.XXXXXXX.', 'XX.....XX', 'X.......X'],
           ['..XXXXX..', 'XXXX.XXXX', 'XXXXXXXXX', '.XXX.XXX.', '..XXXXX..', '.X.....X.', 'X.......X']],
    mag:  [['X.......X', 'XX.XXX.XX', 'XXXXXXXXX', '.XX.X.XX.', '..XXXXX..', '.X.....X.', 'X.......X'],
           ['.........', 'XX.XXX.XX', 'XXXXXXXXX', '.XX.X.XX.', '..XXXXX..', '..X...X..', '.X.....X.']],
    cyan: [['..X...X..', '..XXXXX..', '.XX.X.XX.', 'XXXXXXXXX', 'X.XXXXX.X', 'X.X...X.X', '...X.X...'],
           ['..X...X..', 'X.XXXXX.X', 'XXX.X.XXX', 'XXXXXXXXX', '.XXXXXXX.', '.X.....X.', 'X.......X']],
    green:[['.X.....X.', '..X...X..', '.XXXXXXX.', 'XX.XXX.XX', 'XXXXXXXXX', '.X.X.X.X.', '.X.....X.'],
           ['X.......X', '.X.X.X.X.', '.XXXXXXX.', 'XX.XXX.XX', 'XXXXXXXXX', '..X...X..', '.X.....X.']]
  };
  const ROW_T = ['boss', 'mag', 'cyan', 'cyan', 'green'];
  const ROW_COL = [P.yel, P.mag, P.cyan, P.cyan, P.green];
  const ROW_PTS = [80, 60, 40, 40, 20];
  const COLS = 8, ROWS = 5, PY = 226;

  function make() {
    const hiKey = 'astrowars';
    let g;

    function reset() {
      g = { state: 'title', t: 0, ft: 0, score: 0, lives: 3, wave: 0, hi: A.hiGet(hiKey), px: W / 2 - 4, shot: null, bombs: [], aliens: [], parts: [],
        hitT: 0, launchT: 2, clearT: 0, sway: 0, bob: 0, stars: [] };
      for (let i = 0; i < 46; i++) g.stars.push({ x: Math.random() * W, y: Math.random() * H, s: 8 + Math.random() * 40 });
    }
    function newWave() {
      g.wave++; g.aliens = []; g.bombs = []; g.clearT = 0; g.launchT = 1.8;
      for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
        const a = { r, c, s: 'form', x: 0, y: 0, vx: 0, vy: 0, t: 0, dir: 1, shot: false };
        const p = slot(a); a.x = p.x; a.y = p.y - 60 - r * 6; a.s = 'enter'; g.aliens.push(a);
      }
    }
    function start() { const hi = g.hi; reset(); g.hi = hi; g.state = 'play'; newWave(); }
    const slot = a => ({ x: 34 + a.c * 20 + g.sway, y: 34 + a.r * 14 + g.bob });

    function burst(x, y, color, n = 8) { for (let i = 0; i < n; i++) { const an = Math.random() * 6.28, sp = 20 + Math.random() * 40; g.parts.push({ x, y, vx: Math.cos(an) * sp, vy: Math.sin(an) * sp, l: 0.35 + Math.random() * 0.3, color }); } }
    function endGame() {
      g.state = 'over'; g.t = 0;
      A.hiSet(hiKey, Math.max(A.hiGet(hiKey), g.score));
      if (g.score > 0 && window.League) setTimeout(() => League.show('astro-wars', 'ASTRO WARS LEAGUE', g.score), 900);
    }
    function hitPlayer() {
      g.lives--; g.hitT = 1.4; g.shot = null; burst(g.px + 4, PY + 3, P.green, 16); A.noise(.6, .12); A.beep(160, .6, 'sawtooth', .07, -120);
    }

    function update(dt) {
      dt = Math.min(dt, 0.05); g.t += dt; g.ft += dt;
      const inp = A.input, pr = inp.pressed;
      for (const st of g.stars) { st.y += st.s * dt; if (st.y > H) { st.y = 0; st.x = Math.random() * W; } }
      for (let i = g.parts.length - 1; i >= 0; i--) { const p = g.parts[i]; p.x += p.vx * dt; p.y += p.vy * dt; p.l -= dt; if (p.l <= 0) g.parts.splice(i, 1); }
      if (g.state !== 'play') {
        if (g.state === 'over' && g.t < 1) { pr.fire = false; return; }
        if (pr.fire) { pr.fire = false; start(); }
        return;
      }
      g.sway = Math.sin(g.ft * 0.7) * 22; g.bob = Math.sin(g.ft * 1.3) * 2;

      // player
      if (g.hitT > 0) {
        g.hitT -= dt; pr.fire = false;
        if (g.hitT <= 0) { if (g.lives <= 0) { endGame(); return; } g.px = W / 2 - 4; }
      } else {
        g.px = Math.max(2, Math.min(W - 11, g.px + ((inp.right ? 1 : 0) - (inp.left ? 1 : 0)) * 105 * dt));
        if ((pr.fire || inp.fire) && !g.shot) { g.shot = { x: g.px + 4, y: PY - 4 }; A.beep(1000, .06, 'square', .05, -600); }
        pr.fire = false;
      }
      if (g.shot) { g.shot.y -= 270 * dt; if (g.shot.y < -4) g.shot = null; }

      // attack launches
      g.launchT -= dt;
      if (g.launchT <= 0 && g.aliens.every(a => a.s !== 'enter')) {
        const diving = g.aliens.filter(a => a.s === 'dive').length, maxDive = Math.min(2 + (g.wave >> 1), 6);
        const pool = g.aliens.filter(a => a.s === 'form');
        if (diving < maxDive && pool.length) {
          const a = pool[(Math.random() * pool.length) | 0];
          a.s = 'dive'; a.t = 0; a.shot = false; a.vx = 0; a.vy = 0; a.dir = a.x + 4 < W / 2 ? 1 : -1; A.beep(420, .25, 'sawtooth', .04, 380);
        }
        g.launchT = Math.max(0.45, 1.7 - g.wave * 0.12) * (0.6 + Math.random() * 0.8);
      }

      // aliens
      for (const a of g.aliens) {
        if (a.s === 'form') { const p = slot(a); a.x = p.x; a.y = p.y; }
        else if (a.s === 'enter') { const p = slot(a); a.y += 90 * dt; a.x += (p.x - a.x) * Math.min(1, 4 * dt); if (a.y >= p.y) a.s = 'form'; }
        else if (a.s === 'dive') {
          a.t += dt;
          if (a.t < 0.55) { a.vx = -a.dir * 55; a.vy = -30; }                           // wind-up swing away from the player's side
          else {
            a.vy = 80 + g.wave * 5;
            if (a.y < 175) a.vx = Math.max(-68, Math.min(68, a.vx + Math.sign(g.px - a.x) * 120 * dt));
            if (!a.shot && a.y < 150 && g.hitT <= 0 && Math.random() < dt * 1.4) { a.shot = true; g.bombs.push({ x: a.x + 4, y: a.y + 7 }); }
          }
          a.x = Math.max(0, Math.min(W - 9, a.x + a.vx * dt)); a.y += a.vy * dt;
          if (a.y > H + 4) { a.s = 'return'; a.y = -12; }
        } else if (a.s === 'return') {
          const p = slot(a); a.y += 75 * dt; a.x += (p.x - a.x) * Math.min(1, 3 * dt); if (a.y >= p.y) a.s = 'form';
        }
      }
      for (let i = g.bombs.length - 1; i >= 0; i--) { const b = g.bombs[i]; b.y += (95 + g.wave * 4) * dt; if (b.y > H) g.bombs.splice(i, 1); }

      // shot vs aliens
      if (g.shot) for (const a of g.aliens) {
        if (a.s === 'enter') continue;
        if (g.shot.x >= a.x && g.shot.x <= a.x + 9 && g.shot.y >= a.y && g.shot.y <= a.y + 7) {
          const pts = ROW_PTS[a.r] * (a.s === 'dive' ? 2 : 1);
          g.score += pts; a.dead = true; g.shot = null;
          burst(a.x + 4, a.y + 3, ROW_COL[a.r]); g.parts.push({ x: a.x, y: a.y - 6, vx: 0, vy: -14, l: 0.7, color: P.white, txt: String(pts) });
          A.noise(.2, .09); A.beep(260, .12, 'square', .05, -150);
          break;
        }
      }
      g.aliens = g.aliens.filter(a => !a.dead);

      // enemy fire / collisions with the player
      if (g.hitT <= 0) {
        for (let i = g.bombs.length - 1; i >= 0; i--) { const b = g.bombs[i]; if (b.x >= g.px && b.x <= g.px + 9 && b.y >= PY && b.y <= PY + 6) { g.bombs.splice(i, 1); hitPlayer(); break; } }
        if (g.hitT <= 0) for (const a of g.aliens) {
          if (a.s === 'dive' && a.x < g.px + 9 && a.x + 9 > g.px && a.y + 7 > PY && a.y < PY + 6) { a.dead = true; burst(a.x + 4, a.y + 3, ROW_COL[a.r]); hitPlayer(); break; }
        }
        g.aliens = g.aliens.filter(a => !a.dead);
      }

      if (g.aliens.length === 0) { g.clearT += dt; if (g.clearT > 1.4) newWave(); }
    }

    function draw(ctx) {
      ctx.fillStyle = P.bg; ctx.fillRect(0, 0, W, H);
      for (const st of g.stars) { ctx.fillStyle = st.s > 30 ? P.white : P.dim; ctx.fillRect(st.x | 0, st.y | 0, 1, 1); }
      A.text(ctx, 'SCORE', 6, 3, P.white); A.text(ctx, String(g.score).padStart(5, '0'), 6, 10, P.cyan);
      A.text(ctx, 'HI-SCORE', W / 2, 3, P.white, 1, 'center'); A.text(ctx, String(Math.max(g.hi, g.score)).padStart(5, '0'), W / 2, 10, P.yel, 1, 'center');
      A.text(ctx, 'WAVE ' + g.wave, W - 6, 3, P.white, 1, 'right');
      ctx.fillStyle = P.green; ctx.fillRect(0, H - 18, W, 1);
      A.text(ctx, String(Math.max(g.lives, 0)), 6, H - 11, P.white);
      for (let i = 0; i < Math.max(0, g.lives - (g.state === 'play' ? 1 : 0)); i++) A.sprite(ctx, SHIP, 16 + i * 11, H - 12, P.green);

      const f = ((g.t * 3) | 0) % 2, ff = ((g.t * 8) | 0) % 2;
      for (const a of g.aliens) A.sprite(ctx, BUG[ROW_T[a.r]][a.s === 'dive' ? ff : f], Math.round(a.x), Math.round(a.y), ROW_COL[a.r]);
      if (g.state === 'play' && g.hitT <= 0) A.sprite(ctx, SHIP, Math.round(g.px), PY, P.green);
      if (g.shot) { ctx.fillStyle = P.white; ctx.fillRect(Math.round(g.shot.x), Math.round(g.shot.y), 1, 4); }
      ctx.fillStyle = P.yel; for (const b of g.bombs) { ctx.fillRect(Math.round(b.x), Math.round(b.y), 2, 5); }
      for (const p of g.parts) { if (p.txt) A.text(ctx, p.txt, p.x, p.y, p.color); else { ctx.fillStyle = p.color; ctx.fillRect(p.x | 0, p.y | 0, 2, 2); } }

      if (g.state === 'title') {
        A.text(ctx, 'ASTRO', W / 2, 62, P.yel, 4, 'center');
        A.text(ctx, 'WARS', W / 2, 90, P.cyan, 4, 'center');
        A.text(ctx, '= SCORE TABLE =', W / 2, 126, P.white, 1, 'center');
        [0, 1, 2, 4].forEach((r, i) => { A.sprite(ctx, BUG[ROW_T[r]][f], 78, 140 + i * 13, ROW_COL[r]); A.text(ctx, '= ' + ROW_PTS[r] + ' POINTS', 96, 142 + i * 13, P.white); });
        A.text(ctx, 'DIVING ALIENS SCORE DOUBLE', W / 2, 196, P.mag, 1, 'center');
        if (((g.t * 2) | 0) % 2 === 0) A.text(ctx, 'TAP OR PRESS FIRE', W / 2, 218, P.cyan, 1, 'center');
      }
      if (g.state === 'over') {
        A.text(ctx, 'GAME OVER', W / 2, 100, P.mag, 3, 'center');
        A.text(ctx, 'SCORE ' + g.score, W / 2, 130, P.white, 1, 'center');
        if (g.score >= g.hi && g.score > 0) A.text(ctx, 'NEW HI-SCORE!', W / 2, 142, P.yel, 1, 'center');
        if (g.t > 1 && ((g.t * 2) | 0) % 2 === 0) A.text(ctx, 'TAP OR FIRE TO RETRY', W / 2, 170, P.cyan, 1, 'center');
      }
    }

    reset();
    A.debug = A.debug || {}; A.debug.astrowars = { state: () => g };
    return { update, draw };
  }

  A.games.push({ id: 'astrowars', lb: 'astro-wars', name: 'ASTRO WARS', tag: 'SHOOTER', make });
})();
