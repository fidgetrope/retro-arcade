// COOKIE - original code and artwork; the rules follow the 1983 ZX Spectrum game's published instructions
// and publicly documented behaviour. Charlie the Chef must stop the escaped ingredients going into the
// dustbins and knock them into the mixing bowl with flour bombs.
(() => {
  const A = Arcade, P = A.PAL, W = A.W, H = A.H;
  const GREY = '#8899cc';

  // ingredient types (index) -> sprite/colour/points. Level order: custard, sugar, chocolate, cheese, peel.
  const TYPES = [
    { name:'PEEL',    col:P.yel,   pts:95, s:['..XXXX..','.XXXXXX.','XX.XX.XX','XXXXXXXX','X.XXXX.X','.XX..XX.','..XXXX..'] },
    { name:'CHOC',    col:P.mag,   pts:75, s:['XXXXXXXX','XXXXXXXX','XX.XX.XX','XXXXXXXX','XX....XX','XXXXXXXX','XXXXXXXX'] },
    { name:'CHEESE',  col:P.white, pts:85, s:['......XX','....XXXX','..XX.XXX','.XXXXXXX','XX.XXXXX','XXXXXXXX','XXXXXXXX'] },
    { name:'SUGAR',   col:P.cyan,  pts:65, s:['XXXXXXXX','X.X.X.XX','XX.X.X.X','XX.XX.XX','X.X.X.XX','XX.X.X.X','XXXXXXXX'] },
    { name:'CUSTARD', col:P.green, pts:55, s:['..XXXX..','.XXXXXX.','XX.XX.XX','XXXXXXXX','XXXXXXXX','XXXXXXXX','.XXXXXX.'] }
  ];
  const LEVEL_TYPE = [4, 3, 1, 2, 0];

  // nasties: 0 tin can, 1 pike, 2 bolt, 3 tack, 4 washer (0/1 are thrown by the bin monster; 2-4 chase Charlie)
  const NASTIES = [
    ['.XXXXXX.','XXXXXXXX','X.XXXX.X','XXXXXXXX','X.XXXX.X','.XXXXXX.'],
    ['X.......','XXX..XXX','XXXXXXXX','XXX..XXX','X.......'],
    ['XXXXXXXX','.X.XX.X.','..XXXX..','..XXXX..','.X.XX.X.','XXXXXXXX'],
    ['...XX...','...XX...','..XXXX..','.XXXXXX.','XXXXXXXX','...XX...'],
    ['.XXXXXX.','XX....XX','X.XXXX.X','X.XXXX.X','XX....XX','.XXXXXX.']
  ];
  const HAT  = ['..XXXX..', '.XXXXXX.', 'XXXXXXXX', '.XXXXXX.', '..XXXX..'];
  const FACE = ['.XXXXXX.', '.X.XX.X.', '..XXXX..'];
  const BODY = ['XXXXXXXX', 'XXXXXXXX', '.XXXXXX.', '.XX..XX.', '.XX..XX.'];
  const POOF = ['X.X.X.X', '.X.X.X.', 'X.XXX.X', '.X.X.X.', 'X.X.X.X'];
  const SLICE = ['....X....', '...XXX...', '..XXXXX..', '.XXXXXXX.', 'XXXXXXXXX', 'X.X.X.X.X', 'XXXXXXXXX'];

  const FLOOR = 232, TOP = 28, BIN_TOP = 212, ITEM_FLOOR = 200;
  const BOWL_X0 = 96, BOWL_X1 = 128, BOWL_Y = 222;
  const BINS = [[0, 20], [20, 40], [184, 204], [204, 224]];
  const PANTRY_X = 200, WALL_R = 198;
  const shelfY = i => 38 + i * 30;
  const CH_W = 8, CH_H = 13;

  function make() {
    let g;
    const rnd = (a, b) => a + Math.random() * (b - a);
    const startCount = lvl => Math.min(99, 10 + 10 * Math.floor((lvl - 1) / 5));

    function motionInit(it) {
      const sp = 1 + g.level * .03;
      if (it.nasty) { it.vx = 0; it.vy = 0; return; }
      switch (it.t) {
        case 4: it.vx = (Math.random() < .5 ? -1 : 1) * 36 * sp; it.vy = (Math.random() < .5 ? -1 : 1) * 28 * sp; break; // custard: diagonal
        case 2: it.vx = rnd(-8, 8); it.vy = (Math.random() < .5 ? -1 : 1) * 52 * sp; break;                                // cheese: vertical bounce
        case 3: it.vx = -32 * sp; it.vy = 0; it.by = it.y; break;                                                          // sugar: wave
        case 1: it.vx = (Math.random() < .5 ? -1 : 1) * 46 * sp; it.vy = (Math.random() < .5 ? -1 : 1) * 16 * sp; break;   // chocolate
        default: it.vx = rnd(-40, 40) * sp; it.vy = rnd(-30, 30) * sp; it.nt = rnd(.25, .6); break;                        // peel: wanders
      }
    }
    function enter(it) {                       // come out of the pantry from a shelf
      it.shelf = Math.floor(Math.random() * 5);
      it.x = WALL_R - 6; it.y = shelfY(it.shelf); it.hit = 0; it.age = 0; it.wait = 0;
      if (it.nasty) it.mode = 'chase'; else motionInit(it);
    }
    function buildItems() {
      const items = [], type = LEVEL_TYPE[(g.level - 1) % 5];
      const n = 3 + (g.level > 5 ? 1 : 0) + (g.level > 10 ? 1 : 0);
      for (let i = 0; i < n; i++) items.push({ t:type, wait:i * 1.6 + .3, x:-50, y:-50, hit:0, age:0 });
      const chasers = Math.min(g.level - 1, 3);
      for (let k = 0; k < chasers; k++) items.push({ nasty:true, n:2 + (k % 3), wait:6 + k * 4, x:-50, y:-50, hit:0, age:0, mode:'chase' });
      return items;
    }
    function newLevel(level) {
      g.level = level; g.counter = startCount(level); g.items = buildItems();
      g.sacks = []; g.parts = []; g.mon = null; g.monT = 4;
      g.cx = 100; g.cy = 120; g.hitT = 0; g.inv = 2; g.face = [1, 0]; g.mv = [0, 0]; g.fireT = 0;
    }
    function fresh(state) {
      const hi = g ? g.hi : A.hiGet('cookie');
      g = { state, score:0, hi, lives:4, cakes:0, t:0, banner:0, bannerTxt:'' };
      newLevel(1);
    }
    function start() { fresh('play'); g.state = 'play'; A.beep(660, .12, 'square', .07, 300); }

    function poof(x, y, col, txt) { g.parts.push({ x, y, col, txt, t:.45 }); }
    function loseLife() {
      g.lives--; g.hitT = 1.3; poof(g.cx, g.cy, P.yel); A.noise(.5, .12); A.beep(150, .5, 'sawtooth', .07, -100);
    }
    function add(n) { g.score += n; if (g.score > g.hi) g.hi = g.score; }
    function retire(it, delay) { if (it.temp) it.dead = true; else { it.wait = delay; it.hit = 0; it.x = -50; it.y = -50; } }

    function levelDone() {
      g.cakes++;
      let txt = 'CAKE BAKED!';
      if (g.level % 5 === 0) { add(2500); g.lives++; txt = 'SET DONE +2500 +LIFE'; A.beep(440, .5, 'square', .08, 800); }
      else A.beep(520, .4, 'square', .08, 600);
      g.banner = 2.4; g.bannerTxt = txt;
      newLevel(g.level + 1);
    }

    function sink(it) {                 // landed in the mixing bowl
      if (it.nasty) { g.counter = Math.min(99, g.counter + 5); poof(it.x, BOWL_Y - 10, GREY, '+5'); A.beep(110, .25, 'sawtooth', .06, -40); retire(it, 3); return; }
      const pts = TYPES[it.t].pts; add(pts); g.counter = Math.max(0, g.counter - 1);
      poof(it.x, BOWL_Y - 10, TYPES[it.t].col, String(pts)); A.beep(700 + (g.counter % 4) * 80, .09, 'square', .06);
      retire(it, rnd(1.2, 2.2));
      if (g.counter <= 0) levelDone();
    }
    function eaten(it) {                // landed in a dustbin - the bin monster eats it
      if (it.nasty) { add(150); poof(it.x, BIN_TOP - 10, GREY, '150'); A.noise(.15, .06); } else { poof(it.x, BIN_TOP - 10, P.dim, 'GONE'); A.beep(130, .2, 'square', .05, -60); }
      retire(it, it.nasty ? 3 : rnd(1.5, 2.5));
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
      const lvl = g.level;

      // ---- Charlie ----
      if (g.hitT > 0) {
        g.hitT -= dt;
        if (g.hitT <= 0) {
          if (g.lives <= 0) { end(); return; }
          g.cx = 100; g.cy = 120; g.inv = 2.2; g.sacks = [];
          g.items = g.items.filter(i => !i.temp);
        }
      } else {
        let dx = 0, dy = 0;
        if (inp.left) dx--; if (inp.right) dx++; if (inp.up) dy--; if (inp.down) dy++;
        g.mv = [dx, dy];
        if (dx || dy) g.face = [dx, dy];
        const k = dx && dy ? .7071 : 1;
        g.cx = Math.max(44, Math.min(WALL_R - 26, g.cx + dx * k * 62 * dt));
        g.cy = Math.max(TOP, Math.min(FLOOR - CH_H - 2, g.cy + dy * k * 62 * dt));
        g.fireT -= dt;
        if ((inp.pressed.fire || inp.fire) && g.sacks.length < 2 && g.fireT <= 0) {
          const [fx, fy] = g.face, f = fx && fy ? .7071 : 1;
          g.sacks.push({ x:g.cx + 4 + fx * 5, y:g.cy + 7 + fy * 6, dx:fx * f, dy:fy * f, d:0 });
          g.fireT = .16; A.beep(850, .07, 'square', .05, -400);
        }
      }
      inp.pressed.fire = false;

      // ---- flour bombs (3x Charlie's speed) ----
      for (const s of g.sacks) {
        s.x += s.dx * 186 * dt; s.y += s.dy * 186 * dt;
        if (s.x < 0 || s.x > WALL_R || s.y < TOP - 6 || s.y > FLOOR) { s.dead = true; continue; }
        for (const i of g.items) {
          if (i.wait > 0 || i.hit > 0 || i.dead) continue;
          if (s.x >= i.x - 2 && s.x <= i.x + 10 && s.y >= i.y - 2 && s.y <= i.y + 10) {
            i.hit = 1.3; i.vx = (i.vx || 0) * .4 + s.dx * 70; i.vy = -14 + s.dy * 70;
            s.dead = true; A.beep(300, .06, 'square', .05, 100); break;
          }
        }
        if (s.dead) continue;
        if (g.mon && !g.mon.hit) {
          const m = g.mon, h = m.h, bx = BINS[m.bin][0] + 5;
          if (h > 3 && s.x >= bx - 1 && s.x <= bx + 11 && s.y >= BIN_TOP - 3 - h && s.y <= BIN_TOP) {
            m.hit = true; add(125); poof(bx, BIN_TOP - 18, P.white, '125'); A.noise(.15, .07); s.dead = true;
          }
        }
      }
      g.sacks = g.sacks.filter(s => !s.dead);

      // ---- items ----
      for (const it of g.items) {
        if (it.dead) continue;
        if (it.wait > 0) { it.wait -= dt; if (it.wait <= 0) enter(it); continue; }
        it.age += dt;
        const cxm = it.x + 4, sp = 1 + lvl * .03;
        if (it.hit > 0) {                                   // knocked about: falls, can land in bowl or bins
          it.hit -= dt; it.vy += 150 * dt; it.vx *= 1 - .3 * dt;
          it.x += it.vx * dt; it.y += it.vy * dt;
          if (it.x < 0) { it.x = 0; it.vx = Math.abs(it.vx); }
          if (it.x > WALL_R - 8) { it.x = WALL_R - 8; it.vx = -Math.abs(it.vx); }
          if (it.y < TOP) { it.y = TOP; it.vy = Math.abs(it.vy); }
          if (it.y + 8 >= BOWL_Y && cxm > BOWL_X0 + 3 && cxm < BOWL_X1 - 3) { sink(it); continue; }
          if (it.y + 8 >= BIN_TOP && BINS.some(b => cxm > b[0] + 1 && cxm < b[1] - 1)) { eaten(it); continue; }
          if (it.y + 8 >= FLOOR) {
            if (it.temp) { it.dead = true; continue; }
            it.y = FLOOR - 8; it.vy = -Math.abs(it.vy) * .35; it.vx *= .7;
          }
          if (it.hit <= 0) {
            if (it.temp) it.hit = .1;
            else { if (it.y > ITEM_FLOOR) it.y = ITEM_FLOOR; if (it.nasty) it.mode = 'chase'; else motionInit(it); }
          }
        } else if (it.mode === 'arc') {                      // thrown by the bin monster
          it.vy += 150 * dt; it.x += it.vx * dt; it.y += it.vy * dt;
          if (it.x < 0) { it.x = 0; it.vx = Math.abs(it.vx); }
          if (it.x > WALL_R - 8) { it.x = WALL_R - 8; it.vx = -Math.abs(it.vx); }
          if (it.y < TOP) { it.y = TOP; it.vy = Math.abs(it.vy); }
          if (it.y + 8 >= BOWL_Y && cxm > BOWL_X0 + 3 && cxm < BOWL_X1 - 3) { sink(it); continue; }
          if (it.y + 8 >= FLOOR - 2) { it.dead = true; continue; }
        } else if (it.mode === 'chase') {                    // tack / washer / bolt hunt Charlie
          const dx = g.cx - it.x, dy = g.cy + 4 - it.y, d = Math.hypot(dx, dy) || 1, v = Math.min(48, 20 + lvl * 3);
          it.x += dx / d * v * dt; it.y += dy / d * v * dt;
          it.x = Math.max(0, Math.min(WALL_R - 8, it.x)); it.y = Math.max(TOP, Math.min(ITEM_FLOOR, it.y));
        } else {                                              // ingredient flight patterns
          if (it.t === 0) { it.nt -= dt; if (it.nt <= 0) { it.vx = rnd(-42, 42) * sp; it.vy = rnd(-34, 34) * sp; it.nt = rnd(.25, .6); } }
          if (it.t === 3) { it.x += it.vx * dt; it.y = it.by + Math.sin(it.age * 2.4) * 30; it.by = Math.max(TOP + 34, Math.min(ITEM_FLOOR - 34, it.by)); }
          else { it.x += it.vx * dt; it.y += it.vy * dt; }
          if (it.x < 0) { it.x = 0; it.vx = Math.abs(it.vx); }
          if (it.x > WALL_R - 8) { it.x = WALL_R - 8; it.vx = -Math.abs(it.vx); }
          if (it.y < TOP) { it.y = TOP; it.vy = Math.abs(it.vy); }
          if (it.y > ITEM_FLOOR) { it.y = ITEM_FLOOR; it.vy = -Math.abs(it.vy); }
        }
        // touching an un-hit actor costs a life
        if (it.hit <= 0 && g.hitT <= 0 && g.inv <= 0 && it.x + 7 > g.cx + 1 && it.x < g.cx + CH_W - 1 && it.y + 7 > g.cy + 2 && it.y < g.cy + CH_H - 2) {
          if (it.mode === 'arc' || it.temp) it.dead = true; else { it.hit = 1; it.vx = (it.x < g.cx ? -1 : 1) * 50; it.vy = -40; }
          loseLife(); break;
        }
      }
      g.items = g.items.filter(i => !i.dead);

      // ---- bin monster ----
      g.monT -= dt;
      if (!g.mon && g.monT <= 0) g.mon = { bin:Math.floor(Math.random() * 4), t:0, h:0, hit:false, threw:false };
      if (g.mon) {
        const m = g.mon; m.t += dt;
        m.h = Math.round(10 * Math.max(0, Math.min(1, m.t * 4, (1.5 - m.t) * 4)));
        if (m.t > .95 && !m.threw && !m.hit) {
          m.threw = true;
          const bx = (BINS[m.bin][0] + BINS[m.bin][1]) / 2, kind = Math.random() < .5 ? 0 : 1;
          g.items.push({ nasty:true, n:kind, temp:true, mode:'arc', x:bx - 4, y:BIN_TOP - 14, vx:Math.max(-85, Math.min(85, (g.cx - bx) / 1.3 + rnd(-15, 15))), vy:-rnd(95, 135), hit:0, wait:0, age:0 });
          A.beep(200, .12, 'sawtooth', .05, 150);
        }
        if (m.t > 1.5) { g.mon = null; g.monT = Math.max(1.6, 5 - lvl * .3) * rnd(.7, 1.3); }
      }
    }

    function end() {
      g.state = 'over'; g.t = 0;
      A.hiSet('cookie', Math.max(A.hiGet('cookie'), g.score));
      if (g.score > 0 && window.League) setTimeout(() => League.show('cookie', 'COOKIE LEAGUE', g.score), 900);
    }

    function drawScene(ctx) {
      // pantry (right) with five shelves; the shelf for this level's ingredient glows
      ctx.fillStyle = P.dim; ctx.fillRect(PANTRY_X, TOP - 4, W - PANTRY_X, 178);
      ctx.fillStyle = P.bg; ctx.fillRect(PANTRY_X + 2, TOP - 2, W - PANTRY_X - 4, 174);
      const cur = (g.level - 1) % 5;
      for (let i = 0; i < 5; i++) {
        const y = shelfY(i), col = TYPES[LEVEL_TYPE[i]].col;
        ctx.fillStyle = i === cur ? col : P.dim; ctx.fillRect(PANTRY_X + 3, y + 12, W - PANTRY_X - 6, 3);
        ctx.fillStyle = i === cur ? col : '#2a3a75'; ctx.fillRect(PANTRY_X + 6, y + 2, 12, 9);
        ctx.fillStyle = P.bg; ctx.fillRect(PANTRY_X + 8, y + 4, 8, 5);
      }
      // dustbins (four) with lids
      for (const [x0, x1] of BINS) {
        ctx.fillStyle = P.cyan; ctx.fillRect(x0 + 1, BIN_TOP, x1 - x0 - 2, FLOOR - BIN_TOP);
        ctx.fillStyle = P.bg; for (let k = 0; k < 3; k++) ctx.fillRect(x0 + 4 + k * 5, BIN_TOP + 4, 2, FLOOR - BIN_TOP - 7);
        ctx.fillStyle = P.cyan; ctx.fillRect(x0, BIN_TOP - 2, x1 - x0, 2);
      }
      // bin monster
      if (g.mon) {
        const m = g.mon, bx = BINS[m.bin][0] + 5, h = m.h;
        ctx.fillStyle = m.hit ? P.white : P.green; ctx.fillRect(bx, BIN_TOP - 2 - h, 10, h);
        if (h > 5) { ctx.fillStyle = P.bg; ctx.fillRect(bx + 2, BIN_TOP - h, 2, 2); ctx.fillRect(bx + 6, BIN_TOP - h, 2, 2); ctx.fillRect(bx + 3, BIN_TOP - h + 5, 4, 1); }
      }
      // mixing bowl with the ingredients-needed counter
      ctx.fillStyle = P.mag; ctx.fillRect(BOWL_X0, BOWL_Y, BOWL_X1 - BOWL_X0, 2); ctx.fillRect(BOWL_X0 + 2, BOWL_Y + 2, BOWL_X1 - BOWL_X0 - 4, 3);
      ctx.fillRect(BOWL_X0 + 5, BOWL_Y + 5, BOWL_X1 - BOWL_X0 - 10, 3); ctx.fillRect(BOWL_X0 + 9, BOWL_Y + 8, BOWL_X1 - BOWL_X0 - 18, 2);
      A.text(ctx, String(g.counter).padStart(2, '0'), (BOWL_X0 + BOWL_X1) / 2, BOWL_Y + 3, P.bg, 1, 'center');
      ctx.fillStyle = P.yel; ctx.fillRect(0, FLOOR, W, 1);
    }

    function draw(ctx) {
      ctx.fillStyle = P.bg; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = P.dim;
      for (let i = 0; i < 20; i++) ctx.fillRect((i * 71 + 9) % 190, (i * 47 + 40) % 170 + 30, 1, 1);

      // HUD
      A.text(ctx, 'SCORE', 6, 3, P.white); A.text(ctx, String(g.score).padStart(6, '0'), 6, 10, P.cyan);
      A.text(ctx, 'HI-SCORE', W / 2, 3, P.white, 1, 'center'); A.text(ctx, String(g.hi).padStart(6, '0'), W / 2, 10, P.yel, 1, 'center');
      A.text(ctx, 'LEV', W - 6, 3, P.white, 1, 'right'); A.text(ctx, String(g.level).padStart(2, '0'), W - 6, 10, P.green, 1, 'right');
      A.text(ctx, 'CHEFS', 6, 19, P.white);
      for (let i = 0; i < Math.max(g.lives, 0); i++) A.sprite(ctx, ['.XXX.', 'XXXXX', '.XXX.'], 36 + i * 7, 19, P.white);
      A.text(ctx, 'NEED ' + String(g.counter).padStart(2, '0'), W - 6, 19, P.mag, 1, 'right');

      drawScene(ctx);

      for (const it of g.items) {
        if (it.wait > 0 || it.dead) continue;
        if (it.hit > 0 && ((g.t * 10) | 0) % 2) continue;       // knocked ones flicker
        if (it.nasty) A.sprite(ctx, NASTIES[it.n], Math.round(it.x), Math.round(it.y), GREY);
        else A.sprite(ctx, TYPES[it.t].s, Math.round(it.x), Math.round(it.y), TYPES[it.t].col);
      }
      ctx.fillStyle = P.white;
      for (const s of g.sacks) ctx.fillRect(Math.round(s.x) - 1, Math.round(s.y) - 1, 3, 3);

      if (g.state !== 'title') {
        if (g.hitT > 0) { if (((g.t * 14) | 0) % 2) A.sprite(ctx, POOF, g.cx, g.cy + 4, P.yel); }
        else if (g.state === 'play' && (g.inv <= 0 || ((g.t * 12) | 0) % 2)) {
          const x = Math.round(g.cx), y = Math.round(g.cy);
          A.sprite(ctx, HAT, x, y, P.white); A.sprite(ctx, FACE, x, y + 5, P.yel); A.sprite(ctx, BODY, x, y + 8, P.cyan);
        }
      }
      for (const p of g.parts) { if (p.txt) A.text(ctx, p.txt, p.x, p.y, p.col); else A.sprite(ctx, POOF, p.x, p.y, p.col); }

      if (g.banner > 0) {
        A.text(ctx, g.bannerTxt, W / 2, 96, P.yel, 1, 'center');
        for (let i = 0; i < 5; i++) A.sprite(ctx, SLICE, 56 + i * 22, 110 - Math.min(14, (2.4 - g.banner) * 14), P.mag);
      }

      if (g.state === 'title') {
        ctx.fillStyle = 'rgba(0,0,16,.84)'; ctx.fillRect(0, 36, W, 180);
        A.text(ctx, 'COOKIE', W / 2, 42, P.yel, 5, 'center');
        A.text(ctx, 'CHARLIE THE CHEF', W / 2, 76, P.mag, 1, 'center');
        A.text(ctx, 'THE INGREDIENTS ESCAPED THE PANTRY', W / 2, 90, P.white, 1, 'center');
        A.text(ctx, 'DAZE THEM WITH FLOUR BOMBS AND', W / 2, 106, P.cyan, 1, 'center');
        A.text(ctx, 'KNOCK THEM INTO THE MIXING BOWL.', W / 2, 116, P.cyan, 1, 'center');
        A.text(ctx, 'DUSTBINS EAT THEM! NASTIES IN', W / 2, 130, P.green, 1, 'center');
        A.text(ctx, 'THE BOWL ADD 5 TO THE COUNT.', W / 2, 140, P.green, 1, 'center');
        A.text(ctx, 'SHOOT THE BIN MONSTER: 125', W / 2, 154, P.yel, 1, 'center');
        for (let t = 0; t < 5; t++) A.sprite(ctx, TYPES[LEVEL_TYPE[t]].s, 54 + t * 26, 172, TYPES[LEVEL_TYPE[t]].col);
        if (((g.t * 2) | 0) % 2 === 0) A.text(ctx, 'TAP OR PRESS FIRE', W / 2, 198, P.cyan, 1, 'center');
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

  A.games.push({ id:'cookie', lb:'cookie', name:'COOKIE', tag:'NEW', dpad4:true, joy:true, make });
})();
