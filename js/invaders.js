// Space Invaders-style shooter. Registers itself with Arcade.games.
(() => {
  const A = Arcade, P = A.PAL, W = A.W, H = A.H;

  const ALIEN = {
    squid: [
      ['...XX...','..XXXX..','.XXXXXX.','XX.XX.XX','XXXXXXXX','..X..X..','.X.XX.X.','X.X..X.X'],
      ['...XX...','..XXXX..','.XXXXXX.','XX.XX.XX','XXXXXXXX','.X.XX.X.','X......X','.X....X.']],
    crab: [
      ['..X..X..','X.XXXX.X','XXXXXXXX','XX.XX.XX','XXXXXXXX','.XXXXXX.','..X..X..','.X....X.'],
      ['..X..X..','..XXXX..','.XXXXXX.','XX.XX.XX','XXXXXXXX','X.XXXX.X','X.X..X.X','..X..X..']],
    octo: [
      ['..XXXX..','.XXXXXX.','XX.XX.XX','XXXXXXXX','.XX..XX.','X..XX..X','.X....X.','..X..X..'],
      ['..XXXX..','.XXXXXX.','XX.XX.XX','XXXXXXXX','..X..X..','.X.XX.X.','X.X..X.X','.X....X.']]
  };
  const ROW_TYPE = ['squid', 'crab', 'crab', 'octo', 'octo'];
  const ROW_COL = [P.mag, P.cyan, P.cyan, P.green, P.green];
  const ROW_PTS = [30, 20, 20, 10, 10];
  const SHIP = ['....X....','...XXX...','.XXXXXXX.','XXXXXXXXX','XXXXXXXXX'];
  const UFO = ['...XXXXXX...','.XXXXXXXXXX.','XX.XX.XX.XXX','XXXXXXXXXXXX','..XX....XX..'];
  const BOOM = ['X..X..X.X','.X..X.X..','..X.XX.X.','XX.XXXX.X','..XXXXX..','.X.XXX.XX','X..X.X..X'];

  const COLS = 11, ROWS = 5, GX = 16, GY = 13;

  function make() {
    const hiKey = 'invaders';
    let g; // game state

    function newWave(keepScore) {
      const wave = keepScore ? g.wave + 1 : 1;
      g.wave = wave;
      g.alive = [];
      for (let r = 0; r < ROWS; r++) g.alive.push(new Array(COLS).fill(true));
      g.count = ROWS * COLS;
      g.ox = 20; g.oy = 34 + Math.min(wave - 1, 5) * 8;
      g.dir = 1; g.frame = 0; g.stepT = 0; g.bombs = []; g.shot = null;
      g.bombT = 1; g.ufo = null; g.ufoT = 12; g.pause = 0.8; g.hitT = 0;
      g.shields = [];
      for (let i = 0; i < 4; i++) g.shields.push(makeShield(26 + i * 46, 200));
    }

    function makeShield(x, y) {
      const w = 22, h = 16, m = new Uint8Array(w * h);
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
        let on = 1;
        if (j < 4 && (i < 4 - j || i >= w - 4 + j)) on = 0;       // rounded top
        if (j >= 11 && i >= 7 && i < 15) on = 0;                    // notch
        m[j * w + i] = on;
      }
      return { x, y, w, h, m };
    }

    function erode(s, px, py, r) {
      for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) {
        if (i * i + j * j > r * r + 1) continue;
        const x = px + i, y = py + j;
        if (x >= 0 && y >= 0 && x < s.w && y < s.h && (Math.random() > 0.2 || i * i + j * j <= 2)) s.m[y * s.w + x] = 0;
      }
    }

    // check a bullet rect against shields; erode and return true on hit
    function shieldHit(bx, by, bw, bh, down) {
      for (const s of g.shields) {
        if (bx + bw < s.x || bx > s.x + s.w || by + bh < s.y || by > s.y + s.h) continue;
        // scan from the leading edge
        for (let j = 0; j < bh; j++) {
          const yy = Math.floor(down ? by + bh - 1 - j : by + j) - s.y;
          for (let i = 0; i < bw; i++) {
            const xx = Math.floor(bx + i) - s.x;
            if (xx >= 0 && yy >= 0 && xx < s.w && yy < s.h && s.m[yy * s.w + xx]) {
              erode(s, xx, yy, 2); return true;
            }
          }
        }
      }
      return false;
    }

    function reset() {
      const hi = A.hiGet(hiKey);
      g = { state:'title', score:0, hi, lives:3, wave:0, px:W / 2 - 4, parts:[], t:0 };
      newWave(false); g.wave = 1;
    }

    function start() {
      const hi = g.hi;
      g = { state:'play', score:0, hi, lives:3, wave:0, px:W / 2 - 4, parts:[], t:0 };
      newWave(false);
      A.beep(660, .12, 'square', .07, 300);
    }

    function boom(x, y, color) { g.parts.push({ x, y, color, t:0.25 }); }

    function lowestInCol(c) { for (let r = ROWS - 1; r >= 0; r--) if (g.alive[r][c]) return r; return -1; }

    function update(dt) {
      g.t += dt;
      const inp = A.input;
      if (g.state === 'title' || g.state === 'over') {
        if (g.state === 'over' && g.t < 1) { inp.pressed.fire = false; return; }
        if (inp.pressed.fire) { inp.pressed.fire = false; start(); }
        return;
      }
      for (const p of g.parts) p.t -= dt;
      g.parts = g.parts.filter(p => p.t > 0);

      // player hit pause
      if (g.hitT > 0) {
        g.hitT -= dt;
        if (g.hitT <= 0) {
          if (g.lives <= 0) { endGame(); return; }
          g.px = W / 2 - 4; g.bombs = [];
        }
        return;
      }
      if (g.pause > 0) { g.pause -= dt; }

      // move player
      const sp = 80;
      if (inp.left) g.px -= sp * dt;
      if (inp.right) g.px += sp * dt;
      g.px = Math.max(4, Math.min(W - 13, g.px));

      // fire (one shot at a time)
      if ((inp.pressed.fire || inp.fire) && !g.shot && g.pause <= 0) {
        g.shot = { x: g.px + 4, y: 226 };
        A.beep(900, .09, 'square', .06, -500);
      }
      inp.pressed.fire = false;

      // player shot
      if (g.shot) {
        g.shot.y -= 220 * dt;
        const s = g.shot;
        if (s.y < 14) { boom(s.x - 1, 14, P.yel); g.shot = null; }
        else if (shieldHit(s.x, s.y, 1, 4, false)) g.shot = null;
        else {
          // vs aliens
          let hit = false;
          for (let r = 0; r < ROWS && !hit; r++) for (let c = 0; c < COLS; c++) {
            if (!g.alive[r][c]) continue;
            const ax = g.ox + c * GX, ay = g.oy + r * GY;
            if (s.x >= ax && s.x <= ax + 8 && s.y <= ay + 8 && s.y + 4 >= ay) {
              g.alive[r][c] = false; g.count--; g.score += ROW_PTS[r];
              boom(ax, ay, ROW_COL[r]); A.noise(.15, .07); A.beep(200, .1, 'square', .05, -100);
              g.shot = null; hit = true; break;
            }
          }
          // vs ufo
          if (!hit && g.ufo && s.x >= g.ufo.x && s.x <= g.ufo.x + 12 && s.y <= 28 && s.y >= 16) {
            const pts = [50, 100, 150, 300][Math.floor(Math.random() * 4)];
            g.score += pts; g.parts.push({ x:g.ufo.x, y:18, color:P.mag, t:.8, txt:String(pts) });
            g.ufo = null; g.shot = null; A.noise(.3, .08); A.beep(1200, .3, 'square', .06, -900);
          }
        }
        if (g.score > g.hi) g.hi = g.score;
      }

      // wave cleared
      if (g.count === 0) { newWave(true); A.beep(520, .25, 'square', .07, 400); return; }

      // alien march
      if (g.pause <= 0) {
        g.stepT -= dt;
        if (g.stepT <= 0) {
          const speedUp = Math.pow(0.9, g.wave - 1);
          g.stepT = Math.max(0.025, (0.02 + (g.count / 55) * 0.5) * speedUp);
          let minC = COLS, maxC = -1;
          for (let c = 0; c < COLS; c++) if (lowestInCol(c) >= 0) { minC = Math.min(minC, c); maxC = Math.max(maxC, c); }
          const left = g.ox + minC * GX, right = g.ox + maxC * GX + 8;
          if ((g.dir > 0 && right + 2 > W - 4) || (g.dir < 0 && left - 2 < 4)) { g.dir = -g.dir; g.oy += 8; }
          else g.ox += 2 * g.dir;
          g.frame ^= 1;
          g.note = ((g.note || 0) + 1) % 4;
          A.beep([110, 98, 87, 78][g.note], .05, 'square', .05);
        }
        // aliens eat shields / reach the ground
        for (let r = ROWS - 1; r >= 0; r--) for (let c = 0; c < COLS; c++) {
          if (!g.alive[r][c]) continue;
          const ay = g.oy + r * GY;
          if (ay + 8 >= 200) for (const s of g.shields) { for (let j = 0; j < s.h; j++) for (let i = 0; i < s.w; i++) { const ax = g.ox + c * GX; if (s.x + i >= ax && s.x + i < ax + 8 && s.y + j >= ay && s.y + j < ay + 8) s.m[j * s.w + i] = 0; } }
          if (ay + 8 >= 224) { g.lives = 0; killPlayer(); return; }
        }

        // alien bombs
        g.bombT -= dt;
        if (g.bombT <= 0 && g.bombs.length < 3 + Math.min(g.wave, 3)) {
          g.bombT = Math.max(.25, .5 + Math.random() * .7 - g.wave * .05);
          const cols = []; for (let c = 0; c < COLS; c++) if (lowestInCol(c) >= 0) cols.push(c);
          const c = cols[Math.floor(Math.random() * cols.length)], r = lowestInCol(c);
          g.bombs.push({ x:g.ox + c * GX + 4, y:g.oy + r * GY + 8, f:0 });
        }
      }

      // bombs
      for (const b of g.bombs) {
        b.y += (70 + g.wave * 6) * dt; b.f += dt;
        if (shieldHit(b.x, b.y, 1, 4, true)) { b.dead = true; continue; }
        if (b.y > 224 && b.y < 234 && b.x >= g.px && b.x <= g.px + 9) { b.dead = true; killPlayer(); return; }
        if (b.y > H - 20) { b.dead = true; boom(b.x - 1, H - 22, P.green); }
      }
      g.bombs = g.bombs.filter(b => !b.dead);

      // ufo
      g.ufoT -= dt;
      if (!g.ufo && g.ufoT <= 0 && g.count > 8) { g.ufo = { x: -14, dir: 1 }; g.ufoT = 18 + Math.random() * 10; }
      if (g.ufo) {
        g.ufo.x += 38 * dt;
        if (((g.t * 8) | 0) % 2 === 0) A.beep(520, .04, 'square', .02);
        if (g.ufo.x > W) g.ufo = null;
      }
    }

    function killPlayer() {
      g.lives--; g.hitT = 1.3; boom(g.px, 226, P.green); A.noise(.6, .12); A.beep(160, .6, 'sawtooth', .07, -120);
    }

    function endGame() {
      g.state = 'over'; g.t = 0;
      if (g.score >= g.hi && g.score > 0) A.hiSet(hiKey, g.score);
      A.hiSet(hiKey, Math.max(A.hiGet(hiKey), g.score));
      if (g.score > 0 && window.League) setTimeout(() => League.show('space-invaders', 'SPACE INVADERS LEAGUE', g.score), 900);
    }

    function draw(ctx) {
      ctx.fillStyle = P.bg; ctx.fillRect(0, 0, W, H);
      // starfield (static, sparse)
      ctx.fillStyle = P.dim;
      for (let i = 0; i < 28; i++) ctx.fillRect((i * 97 + 13) % W, (i * 53 + 40) % 190 + 14, 1, 1);

      // HUD
      A.text(ctx, 'SCORE', 6, 3, P.white); A.text(ctx, String(g.score).padStart(5, '0'), 6, 10, P.cyan);
      A.text(ctx, 'HI-SCORE', W / 2, 3, P.white, 1, 'center'); A.text(ctx, String(g.hi).padStart(5, '0'), W / 2, 10, P.yel, 1, 'center');
      A.text(ctx, 'WAVE ' + g.wave, W - 6, 3, P.white, 1, 'right');
      // ground line
      ctx.fillStyle = P.green; ctx.fillRect(0, H - 18, W, 1);
      // lives
      A.text(ctx, String(Math.max(g.lives, 0)), 6, H - 11, P.white);
      for (let i = 0; i < g.lives - (g.state === 'play' ? 1 : 0); i++) A.sprite(ctx, SHIP, 16 + i * 11, H - 12, P.green);

      // shields
      ctx.fillStyle = P.green;
      for (const s of g.shields) for (let j = 0; j < s.h; j++) for (let i = 0; i < s.w; i++) if (s.m[j * s.w + i]) ctx.fillRect(s.x + i, s.y + j, 1, 1);

      // aliens
      for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) if (g.alive[r][c])
        A.sprite(ctx, ALIEN[ROW_TYPE[r]][g.frame], g.ox + c * GX, g.oy + r * GY, ROW_COL[r]);

      if (g.ufo) A.sprite(ctx, UFO, g.ufo.x, 17, P.mag);

      // player
      if (g.hitT > 0) { if (((g.t * 14) | 0) % 2) A.sprite(ctx, BOOM, g.px, 224, P.yel); }
      else if (g.state !== 'over') A.sprite(ctx, SHIP, g.px, 225, P.green);

      if (g.shot) { ctx.fillStyle = P.white; ctx.fillRect(g.shot.x, g.shot.y, 1, 4); }
      for (const b of g.bombs) {
        ctx.fillStyle = P.yel;
        const z = (b.f * 12 | 0) % 2;
        ctx.fillRect(b.x + z, b.y, 1, 1); ctx.fillRect(b.x + 1 - z, b.y + 1, 1, 1);
        ctx.fillRect(b.x + z, b.y + 2, 1, 1); ctx.fillRect(b.x + 1 - z, b.y + 3, 1, 1);
      }
      for (const p of g.parts) {
        if (p.txt) A.text(ctx, p.txt, p.x, p.y, p.color);
        else A.sprite(ctx, BOOM, p.x, p.y, p.color);
      }

      if (g.state === 'title') {
        A.text(ctx, 'SPACE', W / 2, 70, P.yel, 4, 'center');
        A.text(ctx, 'INVADERS', W / 2, 94, P.green, 3, 'center');
        A.text(ctx, '= SCORE ADVANCE TABLE =', W / 2, 130, P.white, 1, 'center');
        A.sprite(ctx, UFO, 78, 142, P.mag); A.text(ctx, '= ? MYSTERY', 100, 143, P.white);
        A.sprite(ctx, ALIEN.squid[0], 82, 154, P.mag); A.text(ctx, '= 30 POINTS', 100, 156, P.white);
        A.sprite(ctx, ALIEN.crab[0], 82, 166, P.cyan); A.text(ctx, '= 20 POINTS', 100, 168, P.white);
        A.sprite(ctx, ALIEN.octo[0], 82, 178, P.green); A.text(ctx, '= 10 POINTS', 100, 180, P.white);
        if (((g.t * 2) | 0) % 2 === 0) A.text(ctx, 'TAP OR PRESS FIRE', W / 2, 214, P.cyan, 1, 'center');
      }
      if (g.state === 'over') {
        A.text(ctx, 'GAME OVER', W / 2, 100, P.mag, 3, 'center');
        A.text(ctx, 'SCORE ' + g.score, W / 2, 130, P.white, 1, 'center');
        if (g.score >= g.hi && g.score > 0) A.text(ctx, 'NEW HI-SCORE!', W / 2, 142, P.yel, 1, 'center');
        if (g.t > 1 && ((g.t * 2) | 0) % 2 === 0) A.text(ctx, 'TAP OR FIRE TO RETRY', W / 2, 170, P.cyan, 1, 'center');
      }
    }

    reset();
    return { update, draw };
  }

  A.games.push({ id:'invaders', lb:'space-invaders', name:'SPACE INVADERS', tag:'CLASSIC', make });
})();
