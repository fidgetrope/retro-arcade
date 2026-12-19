// COOKIE - an original take on the 1983 ZX Spectrum idea: Charlie the Chef must bake a cake from five
// escaped, living ingredients by shoving them into the bowl, avoiding the dustbins. Flour sacks push things.
(() => {
  const A = Arcade, P = A.PAL, W = A.W, H = A.H;
  const GREY = '#8899cc';

  const TYPES = [
    { name:'PEEL',      col:P.yel,   s:['..XXXX..','.XXXXXX.','XX.XX.XX','XXXXXXXX','X.XXXX.X','.XX..XX.','..XXXX..'] },
    { name:'CHOC',      col:P.mag,   s:['XXXXXXXX','XXXXXXXX','XX.XX.XX','XXXXXXXX','XX....XX','XXXXXXXX','XXXXXXXX'] },
    { name:'CHEESE',    col:P.white, s:['......XX','....XXXX','..XX.XXX','.XXXXXXX','XX.XXXXX','XXXXXXXX','XXXXXXXX'] },
    { name:'SUGAR',     col:P.cyan,  s:['XXXXXXXX','X.X.X.XX','XX.X.X.X','XX.XX.XX','X.X.X.XX','XX.X.X.X','XXXXXXXX'] },
    { name:'CUSTARD',   col:P.green, s:['..XXXX..','.XXXXXX.','XX.XX.XX','XXXXXXXX','XXXXXXXX','XXXXXXXX','.XXXXXX.'] }
  ];
  const CHEF = ['..XXXX..','.XXXXXX.','..XXXX..','..X..X..','..XXXX..','.XXXXXX.','X.XXXX.X','..XXXX..','..X..X..','.XX..XX.'];
  const CAN  = ['.XXXXX.','XXXXXXX','X.XXX.X','XXXXXXX','X.XXX.X','.XXXXX.'];
  // the five nasties from the original instructions: Tin Tin Can, Mike the Pike, Bernie Bolt, Terry Tack, Wally Washer
  const NASTIES = [
    ['.XXXXXX.','XXXXXXXX','X.XXXX.X','XXXXXXXX','X.XXXX.X','.XXXXXX.'],
    ['X.......','XXX..XXX','XXXXXXXX','XXX..XXX','X.......'],
    ['XXXXXXXX','.X.XX.X.','..XXXX..','..XXXX..','.X.XX.X.','XXXXXXXX'],
    ['...XX...','...XX...','..XXXX..','.XXXXXX.','XXXXXXXX','...XX...'],
    ['.XXXXXX.','XX....XX','X.XXXX.X','X.XXXX.X','XX....XX','.XXXXXX.']
  ];
  const CAKE = ['....X....','...XXX...','..XXXXX..','.XXXXXXX.','XXXXXXXXX','X.X.X.X.X','XXXXXXXXX'];
  const POOF = ['X.X.X.X','.X.X.X.','X.XXX.X','.X.X.X.','X.X.X.X'];

  const FLOOR = 232, BOWL_X0 = 96, BOWL_X1 = 128, BIN_W = 22, BIN_TOP = 212, TOP = 28;

  function make() {
    let g;
    const rnd = (a, b) => a + Math.random() * (b - a);

    function recipe(level) {
      const k = Math.min(1 + level, 5), need = [0, 0, 0, 0, 0];
      for (let i = 0; i < k; i++) need[i] = 1;
      if (level >= 4) need[0] = 2;
      if (level >= 6) need[1] = 2;
      return need;
    }
    function newLevel(level) {
      g.level = level; g.need = recipe(level); g.have = [0, 0, 0, 0, 0]; g.spoil = 0;
      g.ings = TYPES.map((t, i) => ({ t:i, x:rnd(30, 190), y:rnd(TOP, 60), vx:rnd(-30, 30), vy:rnd(0, 10), wait:i * 1.2 }));
      for (let n = 0; n < Math.min(level - 1, 4); n++)
        g.ings.push({ nasty:true, n, x:rnd(30, 190), y:rnd(TOP, 60), vx:rnd(-30, 30), vy:rnd(0, 10), wait:(5 + n) * 1.5 });
      g.sacks = []; g.trash = []; g.trashT = 4; g.mon = null; g.parts = [];
      g.cx = 108; g.cy = 120; g.hitT = 0; g.inv = 1.5; g.face = [1, 0];
    }
    function fresh(state) {
      const hi = g ? g.hi : A.hiGet('cookie');
      g = { state, score:0, hi, lives:3, cakes:0, t:0, banner:0 };
      newLevel(1);
    }
    function start() { fresh('play'); g.state = 'play'; A.beep(660, .12, 'square', .07, 300); }

    function poof(x, y, col, txt) { g.parts.push({ x, y, col, txt, t:.4 }); }
    function loseLife() {
      g.lives--; g.hitT = 1.2; poof(g.cx, g.cy, P.yel); A.noise(.5, .12); A.beep(150, .5, 'sawtooth', .07, -100);
    }
    function respawn(i) { i.x = rnd(40, 180); i.y = TOP; i.vx = rnd(-40, 40); i.vy = 10; i.wait = 0; }

    function enterBowl(i) {
      if (i.nasty) { g.spoil++; poof(i.x, 222, GREY, 'YUCK'); A.beep(110, .25, 'sawtooth', .06, -40); respawnLater(i); return false; }
      const t = i.t;
      if (g.have[t] < g.need[t]) { g.have[t]++; g.score += 50; poof(i.x, 222, TYPES[t].col, '50'); A.beep(700, .1, 'square', .06, 300); }
      else if (g.need[t] > 0 && g.spoil > 0) { g.spoil--; g.score += 10; poof(i.x, 222, TYPES[t].col, '10'); A.beep(500, .1, 'square', .05, 200); }
      else { g.spoil++; poof(i.x, 222, GREY, 'YUCK'); A.beep(110, .25, 'sawtooth', .06, -40); }
      respawnLater(i);
      if (g.spoil === 0 && g.have.every((h, k) => h >= g.need[k])) { bake(); return true; }
      return false;
    }
    function respawnLater(i) { respawn(i); i.wait = 1.8; i.y = -20; }
    function bake() {
      g.cakes++; g.score += 500 + g.level * 100; g.banner = 2; A.beep(520, .4, 'square', .08, 600);
      const lvl = g.level + 1; const lives = g.lives, score = g.score;
      newLevel(lvl); g.lives = lives; g.score = score; g.inv = 2;
    }

    function update(dt) {
      g.t += dt;
      const inp = A.input;
      if (g.state !== 'play') {
        if (g.state === 'over' && g.t < 1) { inp.pressed.fire = false; return; }
        if (inp.pressed.fire) { inp.pressed.fire = false; start(); }
        return;
      }
      for (const p of g.parts) p.t -= dt;
      g.parts = g.parts.filter(p => p.t > 0);
      if (g.banner > 0) g.banner -= dt;
      if (g.inv > 0) g.inv -= dt;

      const lvl = g.level, grav = 16 + lvl * 2, vmax = 52 + lvl * 5;

      // ---- chef ----
      if (g.hitT > 0) {
        g.hitT -= dt;
        if (g.hitT <= 0) {
          if (g.lives <= 0) { end(); return; }
          g.cx = 108; g.cy = 120; g.inv = 2.2; g.sacks = []; g.trash = [];
        }
      } else {
        let dx = 0, dy = 0;
        if (inp.left) dx -= 1; if (inp.right) dx += 1; if (inp.up) dy -= 1; if (inp.down) dy += 1;
        g.mv = [dx, dy];
        if (dx || dy) g.face = [dx, dy];                       // full 8-way movement and aim
        const k = dx && dy ? .7071 : 1;
        g.cx = Math.max(24, Math.min(W - 32, g.cx + dx * k * 62 * dt));
        g.cy = Math.max(TOP, Math.min(FLOOR - 12, g.cy + dy * k * 62 * dt));
        g.fireT = (g.fireT || 0) - dt;
        if ((inp.pressed.fire || inp.fire) && g.sacks.length < 3 && g.fireT <= 0) {   // hold fire = continuous fire
          const [fx, fy] = g.face, f = fx && fy ? .7071 : 1;
          g.sacks.push({ x:g.cx + 4 + fx * 5, y:g.cy + 5 + fy * 6, dx:fx * f, dy:fy * f, d:0 });
          g.fireT = .22; A.beep(850, .07, 'square', .05, -400);
        }
      }
      inp.pressed.fire = false;

      // ---- sacks ----
      for (const s of g.sacks) {
        s.x += s.dx * 150 * dt; s.y += s.dy * 150 * dt; s.d += 150 * dt;
        if (s.d > 80 || s.x < 0 || s.x > W || s.y < TOP - 6 || s.y > FLOOR) { s.dead = true; continue; }
        for (const i of g.ings) {
          if (i.wait > 0) continue;
          if (s.x >= i.x - 2 && s.x <= i.x + 10 && s.y >= i.y - 2 && s.y <= i.y + 10) {
            i.vx += s.dx * 70; i.vy += s.dy * 70; i.daze = 3; s.dead = true;   // flour bomb dazes it A.beep(300, .06, 'square', .05, 100); break;
          }
        }
        if (s.dead) continue;
        for (const t of g.trash) {
          if (Math.abs(s.x - t.x) < 6 && Math.abs(s.y - t.y) < 6) { t.dead = true; s.dead = true; g.score += 25; poof(t.x, t.y, P.white, '25'); A.noise(.1, .06); break; }
        }
      }
      g.sacks = g.sacks.filter(s => !s.dead);

      // ---- ingredients ----
      for (const i of g.ings) {
        if (i.wait > 0) { i.wait -= dt; if (i.wait <= 0) { i.y = TOP; } continue; }
        i.vy += grav * dt;
        if (i.daze > 0) { i.daze -= dt; i.vx *= 1 - 0.8 * dt; }
        const vm = i.daze > 0 ? vmax * .75 : vmax;
        const sp = Math.hypot(i.vx, i.vy); if (sp > vm) { i.vx *= vm / sp; i.vy *= vm / sp; }
        i.x += i.vx * dt; i.y += i.vy * dt;
        if (i.x < 0) { i.x = 0; i.vx = Math.abs(i.vx); }
        if (i.x > W - 8) { i.x = W - 8; i.vx = -Math.abs(i.vx); }
        if (i.y < TOP) { i.y = TOP; i.vy = Math.abs(i.vy); }
        const cxm = i.x + 4;
        if (i.y + 8 >= BIN_TOP && (cxm < BIN_W || cxm > W - BIN_W)) { poof(i.x, BIN_TOP - 8, GREY, 'LOST'); A.beep(130, .2, 'square', .05, -60); respawnLater(i); continue; }
        if (i.y + 8 >= 226 && cxm > BOWL_X0 + 2 && cxm < BOWL_X1 - 2) { if (enterBowl(i)) break; continue; }
        if (i.y + 8 >= FLOOR) { i.y = FLOOR - 8; i.vy = -Math.abs(i.vy) * .85; if (Math.abs(i.vy) < 12) i.vy = -12; }
        // touch chef
        if (g.hitT <= 0 && i.x + 7 > g.cx + 1 && i.x < g.cx + 7 && i.y + 7 > g.cy + 1 && i.y < g.cy + 9) {
          if (i.daze > 0) {                       // dazed: harmless, and Charlie can shove it along
            const [mx, my] = g.mv || [0, 0];
            if (mx || my) { i.vx = mx * 85; i.vy = my * 85 - (my === 0 ? 8 : 0); }
          } else if (g.inv <= 0) { i.vx = (i.x < g.cx ? -1 : 1) * 60; i.vy = -40; loseLife(); break; }
        }
      }

      // ---- dustbin monster + trash ----
      g.trashT -= dt;
      if (g.trashT <= 0 && !g.mon) { g.mon = { side:Math.random() < .5 ? -1 : 1, t:0 }; }
      if (g.mon) {
        g.mon.t += dt;
        if (g.mon.t > .8 && !g.mon.threw) {
          g.mon.threw = true;
          const bx = g.mon.side < 0 ? 11 : W - 11, tx = rnd(50, 174);
          g.trash.push({ x:bx, y:BIN_TOP - 4, vx:(tx - bx) / 1.3, vy:-rnd(90, 130) });
          A.beep(200, .12, 'sawtooth', .05, 150);
        }
        if (g.mon.t > 1.3) { g.mon = null; g.trashT = Math.max(1.8, 5 - lvl * .4) * rnd(.7, 1.3); }
      }
      for (const t of g.trash) {
        t.vy += 150 * dt; t.x += t.vx * dt; t.y += t.vy * dt;
        if (t.y >= 226 && t.x > BOWL_X0 && t.x < BOWL_X1) { t.dead = true; g.spoil++; poof(t.x, 222, GREY, 'YUCK'); A.beep(110, .25, 'sawtooth', .06, -40); continue; }
        if (t.y >= FLOOR) { t.dead = true; continue; }
        if (g.hitT <= 0 && g.inv <= 0 && Math.abs(t.x - g.cx - 4) < 6 && Math.abs(t.y - g.cy - 5) < 8) { t.dead = true; loseLife(); }
      }
      g.trash = g.trash.filter(t => !t.dead);
      if (g.score > g.hi) g.hi = g.score;
    }

    function end() {
      g.state = 'over'; g.t = 0;
      A.hiSet('cookie', Math.max(A.hiGet('cookie'), g.score));
      if (g.score > 0 && window.League) setTimeout(() => League.show('cookie', 'COOKIE LEAGUE', g.score), 900);
    }

    function draw(ctx) {
      ctx.fillStyle = P.bg; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = P.dim;
      for (let i = 0; i < 22; i++) ctx.fillRect((i * 71 + 9) % W, (i * 47 + 40) % 180 + 30, 1, 1);

      // HUD
      A.text(ctx, 'SCORE', 6, 3, P.white); A.text(ctx, String(g.score).padStart(5, '0'), 6, 10, P.cyan);
      A.text(ctx, 'HI-SCORE', W / 2, 3, P.white, 1, 'center'); A.text(ctx, String(g.hi).padStart(5, '0'), W / 2, 10, P.yel, 1, 'center');
      A.text(ctx, 'LEVEL ' + g.level, W - 6, 3, P.white, 1, 'right');
      A.text(ctx, 'RECIPE', 6, 18, P.white);
      let rx = 34;
      for (let t = 0; t < 5; t++) for (let k = 0; k < g.need[t]; k++) {
        const got = k < g.have[t];
        if (got) { ctx.fillStyle = TYPES[t].col; ctx.fillRect(rx, 17, 7, 7); }
        else { ctx.fillStyle = TYPES[t].col; ctx.fillRect(rx, 17, 7, 1); ctx.fillRect(rx, 23, 7, 1); ctx.fillRect(rx, 17, 1, 7); ctx.fillRect(rx + 6, 17, 1, 7); }
        rx += 10;
      }
      if (g.spoil > 0) A.text(ctx, 'SPOILED X' + g.spoil, W - 6, 18, P.mag, 1, 'right');

      // floor, bins, bowl
      ctx.fillStyle = P.yel; ctx.fillRect(0, FLOOR, W, 1);
      for (const bx of [0, W - BIN_W]) {
        ctx.fillStyle = P.cyan; ctx.fillRect(bx, BIN_TOP, BIN_W, FLOOR - BIN_TOP);
        ctx.fillStyle = P.bg; for (let k = 0; k < 4; k++) ctx.fillRect(bx + 4 + k * 5, BIN_TOP + 4, 2, FLOOR - BIN_TOP - 7);
        ctx.fillStyle = P.cyan; ctx.fillRect(bx - 1, BIN_TOP - 3, BIN_W + 2, 3);
      }
      ctx.fillStyle = P.mag; ctx.fillRect(BOWL_X0, 226, BOWL_X1 - BOWL_X0, 2);
      ctx.fillRect(BOWL_X0 + 2, 228, BOWL_X1 - BOWL_X0 - 4, 2); ctx.fillRect(BOWL_X0 + 5, 230, BOWL_X1 - BOWL_X0 - 10, 2);
      // dustbin monster
      if (g.mon) {
        const bx = g.mon.side < 0 ? 5 : W - 17, up = Math.min(1, g.mon.t * 4, (1.3 - g.mon.t) * 4);
        const h = Math.max(0, Math.round(9 * up));
        ctx.fillStyle = P.green; ctx.fillRect(bx, BIN_TOP - 3 - h, 12, h);
        if (h > 5) { ctx.fillStyle = P.bg; ctx.fillRect(bx + 2, BIN_TOP - 3 - h + 2, 2, 2); ctx.fillRect(bx + 8, BIN_TOP - 3 - h + 2, 2, 2); }
      }

      for (const i of g.ings) {
        if (i.wait > 0) continue;
        if (i.daze > 0 && ((g.t * 10) | 0) % 2) continue;                 // dazed ones flicker
        if (i.nasty) A.sprite(ctx, NASTIES[i.n % 5], Math.round(i.x), Math.round(i.y), GREY);
        else A.sprite(ctx, TYPES[i.t].s, Math.round(i.x), Math.round(i.y), TYPES[i.t].col);
      }
      for (const t of g.trash) A.sprite(ctx, CAN, Math.round(t.x - 3), Math.round(t.y - 3), GREY);
      ctx.fillStyle = P.white;
      for (const s of g.sacks) ctx.fillRect(Math.round(s.x) - 1, Math.round(s.y) - 1, 3, 3);

      if (g.state !== 'title') {
        if (g.hitT > 0) { if (((g.t * 14) | 0) % 2) A.sprite(ctx, POOF, g.cx, g.cy + 2, P.yel); }
        else if (g.state === 'play' && (g.inv <= 0 || ((g.t * 12) | 0) % 2)) A.sprite(ctx, CHEF, Math.round(g.cx), Math.round(g.cy), P.white);
      }
      for (const p of g.parts) { if (p.txt) A.text(ctx, p.txt, p.x, p.y, p.col); else A.sprite(ctx, POOF, p.x, p.y, p.col); }

      // lives
      A.text(ctx, 'LIVES', 26, H - 10, P.white);
      for (let i = 0; i < Math.max(g.lives, 0); i++) A.sprite(ctx, ['XXXX','XXXX','.XX.'], 52 + i * 6, H - 10, P.white);
      A.text(ctx, 'CAKES ' + g.cakes, W - 26, H - 10, P.yel, 1, 'right');

      if (g.banner > 0) { A.text(ctx, 'CAKE BAKED!', W / 2, 100, P.yel, 2, 'center'); A.sprite(ctx, CAKE, W / 2 - 4, 120, P.mag); }

      if (g.state === 'title') {
        ctx.fillStyle = 'rgba(0,0,16,.82)'; ctx.fillRect(0, 36, W, 190);
        A.text(ctx, 'COOKIE', W / 2, 44, P.yel, 5, 'center');
        A.text(ctx, 'CHARLIE THE CHEF', W / 2, 78, P.mag, 1, 'center');
        A.text(ctx, 'THE INGREDIENTS HAVE ESCAPED!', W / 2, 92, P.white, 1, 'center');
        A.text(ctx, 'DAZE THEM WITH FLOUR BOMBS', W / 2, 108, P.cyan, 1, 'center');
        A.text(ctx, 'THEN KNOCK THEM IN THE BOWL.', W / 2, 118, P.cyan, 1, 'center');
        A.text(ctx, 'BIN MONSTER EATS THE REST!', W / 2, 128, P.cyan, 1, 'center');
        A.text(ctx, 'NASTIES AND RUBBISH IN THE', W / 2, 144, P.green, 1, 'center');
        A.text(ctx, 'MIX = MORE NEEDED. HOLD FIRE.', W / 2, 154, P.green, 1, 'center');
        for (let t = 0; t < 5; t++) A.sprite(ctx, TYPES[t].s, 52 + t * 28, 172, TYPES[t].col);
        if (((g.t * 2) | 0) % 2 === 0) A.text(ctx, 'TAP OR PRESS FIRE', W / 2, 204, P.cyan, 1, 'center');
      }
      if (g.state === 'over') {
        A.text(ctx, 'GAME OVER', W / 2, 90, P.mag, 3, 'center');
        A.text(ctx, 'CAKES BAKED ' + g.cakes, W / 2, 124, P.yel, 1, 'center');
        A.text(ctx, 'SCORE ' + g.score, W / 2, 136, P.white, 1, 'center');
        if (g.t > 1 && ((g.t * 2) | 0) % 2 === 0) A.text(ctx, 'TAP OR FIRE TO RETRY', W / 2, 168, P.cyan, 1, 'center');
      }
    }

    fresh('title');
    A.debug = A.debug || {};
    A.debug.cookie = { state:() => g, level:n => newLevel(n) };   // for testing only
    return { update, draw };
  }

  A.games.push({ id:'cookie', lb:'cookie', name:'COOKIE', tag:'NEW', dpad4:true, make });
})();
