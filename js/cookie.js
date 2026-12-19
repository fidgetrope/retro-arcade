// COOKIE - catch the ingredients in your mixing bowl, shoot the nasties. (Original game, inspired by the 80s classic.)
(() => {
  const A = Arcade, P = A.PAL, W = A.W, H = A.H;

  const GOODS = [
    { name:'egg',    col:P.white, pts:10, s:['..XXXX..','.XXXXXX.','XXXXXXXX','XXXXXXXX','XXXXXXXX','.XXXXXX.','..XXXX..'] },
    { name:'cherry', col:P.green,  pts:15, s:['....XX..','...X..X.','..X...X.','.XXX.XXX','XXXXXXXX','XXXXXXXX','.XX..XX.'] },
    { name:'sugar',  col:P.cyan,  pts:10, s:['XXXXXXXX','X.X.X.XX','XX.X.X.X','X.X.X.XX','XX.X.X.X','X.X.X.XX','XXXXXXXX'] },
    { name:'flour',  col:P.yel,   pts:20, s:['..XXXX..','.XXXXXX.','XXXXXXXX','XX.XX.XX','XXXXXXXX','XXXXXXXX','.XXXXXX.'] }
  ];
  const NASTY = [
    ['X..XX..X','.XXXXXX.','XX.XX.XX','XXXXXXXX','.XXXXXX.','X.X..X.X','X......X'],
    ['X..XX..X','.XXXXXX.','XX.XX.XX','XXXXXXXX','.XXXXXX.','.X.XX.X.','..X..X..']
  ];
  const BOWL = ['.XXXXXXXXXXXXXX.','XXXXXXXXXXXXXXXX','XXXXXXXXXXXXXXXX','.XXXXXXXXXXXXXX.','..XXXXXXXXXXXX..','...XXXXXXXXXX...'];
  const COOKIE = ['..XXXX..','.XXXXXX.','XX.XX.XX','XXXXXXXX','XX.XXX.X','.XXXXXX.','..XXXX..'];
  const POOF = ['X.X.X.X','.X.X.X.','X.XXX.X','.X.X.X.','X.X.X.X'];

  function make() {
    let g;
    function fresh(state) {
      const hi = g ? g.hi : A.hiGet('cookie');
      g = { state, score:0, hi, lives:3, level:1, caught:0, waste:0, px:W / 2 - 8, items:[], shot:null,
            spawnT:1, parts:[], t:0, hitT:0, cookies:0, flash:0 };
    }
    function start() { fresh('play'); A.beep(660, .12, 'square', .07, 300); }

    function spawn() {
      const nasty = Math.random() < Math.min(.45, .25 + g.level * .03);
      const it = nasty ? { nasty:true, spr:Math.random() < .5 ? 0 : 1 }
                       : { nasty:false, kind:GOODS[Math.floor(Math.random() * GOODS.length)] };
      it.x0 = 12 + Math.random() * (W - 32); it.x = it.x0; it.y = 14;
      it.vy = 26 + g.level * 5 + Math.random() * 14;
      it.amp = 6 + Math.random() * 14; it.ph = Math.random() * 6.28; it.age = 0;
      g.items.push(it);
    }
    function poof(x, y, col, txt) { g.parts.push({ x, y, col, txt, t:.35 }); }

    function lose() {
      g.lives--; g.hitT = 1.2; g.items = g.items.filter(i => i.y < 120); g.shot = null;
      A.noise(.5, .12); A.beep(150, .5, 'sawtooth', .07, -100);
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
      if (g.flash > 0) g.flash -= dt;

      if (g.hitT > 0) {
        g.hitT -= dt;
        if (g.hitT <= 0 && g.lives <= 0) { end(); }
        return;
      }

      const sp = 95;
      if (inp.left) g.px -= sp * dt;
      if (inp.right) g.px += sp * dt;
      g.px = Math.max(2, Math.min(W - 18, g.px));

      if ((inp.pressed.fire || inp.fire) && !g.shot) {
        g.shot = { x:g.px + 8, y:232 }; A.beep(850, .07, 'square', .05, -400);
      }
      inp.pressed.fire = false;
      if (g.shot) { g.shot.y -= 230 * dt; if (g.shot.y < 12) g.shot = null; }

      g.spawnT -= dt;
      if (g.spawnT <= 0) { spawn(); g.spawnT = Math.max(.32, 1.05 - g.level * .07) * (.7 + Math.random() * .6); }

      for (const it of g.items) {
        it.age += dt; it.y += it.vy * dt;
        it.x = Math.max(2, Math.min(W - 10, it.x0 + Math.sin(it.age * 2 + it.ph) * it.amp));
        // shot hits nasties
        if (g.shot && it.nasty && g.shot.x >= it.x - 1 && g.shot.x <= it.x + 9 && g.shot.y <= it.y + 8 && g.shot.y + 3 >= it.y) {
          it.dead = true; g.shot = null; g.score += 20; poof(it.x, it.y, P.mag, '20'); A.noise(.12, .07); A.beep(300, .1, 'square', .05, -150);
          continue;
        }
        // caught by bowl
        if (it.y + 8 >= 236 && it.y <= 242 && it.x + 8 >= g.px + 1 && it.x <= g.px + 15) {
          it.dead = true;
          if (it.nasty) { poof(g.px, 228, P.mag); lose(); return; }
          g.score += it.kind.pts; g.caught++; poof(it.x, 226, it.kind.col, String(it.kind.pts)); A.beep(720 + g.caught % 4 * 90, .07, 'square', .06);
          if (g.caught % 8 === 0) { g.cookies++; g.level++; g.score += 100; g.flash = 1.2; A.beep(520, .3, 'square', .07, 500); }
          continue;
        }
        // hit the floor
        if (it.y > H - 16) {
          it.dead = true;
          if (!it.nasty) {
            g.waste++; poof(it.x, H - 22, P.dim); A.beep(120, .08, 'square', .04);
            if (g.waste >= 5) { g.waste = 0; lose(); return; }
          }
        }
      }
      g.items = g.items.filter(i => !i.dead);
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
      for (let i = 0; i < 24; i++) ctx.fillRect((i * 71 + 9) % W, (i * 47 + 30) % 200 + 14, 1, 1);

      A.text(ctx, 'SCORE', 6, 3, P.white); A.text(ctx, String(g.score).padStart(5, '0'), 6, 10, P.cyan);
      A.text(ctx, 'HI-SCORE', W / 2, 3, P.white, 1, 'center'); A.text(ctx, String(g.hi).padStart(5, '0'), W / 2, 10, P.yel, 1, 'center');
      A.text(ctx, 'LEVEL ' + g.level, W - 6, 3, P.white, 1, 'right');
      // floor + hud
      ctx.fillStyle = P.yel; ctx.fillRect(0, H - 15, W, 1);
      A.text(ctx, 'LIVES', 6, H - 10, P.white);
      for (let i = 0; i < Math.max(g.lives, 0); i++) A.sprite(ctx, COOKIE, 32 + i * 10, H - 12, P.yel);
      A.text(ctx, 'WASTE', 118, H - 10, P.white);
      for (let i = 0; i < 5; i++) { ctx.fillStyle = i < g.waste ? P.mag : P.dim; ctx.fillRect(148 + i * 6, H - 10, 5, 5); }
      A.text(ctx, 'X' + g.cookies, W - 6, H - 10, P.yel, 1, 'right');

      for (const it of g.items) {
        if (it.nasty) A.sprite(ctx, NASTY[((it.age * 6) | 0) % 2], it.x, it.y, P.mag);
        else A.sprite(ctx, it.kind.s, it.x, it.y, it.kind.col);
      }
      if (g.shot) { ctx.fillStyle = P.white; ctx.fillRect(g.shot.x, g.shot.y, 1, 3); }
      if (g.hitT > 0) { if (((g.t * 14) | 0) % 2) A.sprite(ctx, POOF, g.px + 4, 232, P.yel); }
      else if (g.state === 'play' || g.state === 'title') A.sprite(ctx, BOWL, g.px, 236, P.cyan);
      for (const p of g.parts) { if (p.txt) A.text(ctx, p.txt, p.x, p.y, p.col); else A.sprite(ctx, POOF, p.x, p.y, p.col); }
      if (g.flash > 0) A.text(ctx, 'COOKIE BAKED! +100', W / 2, 60, P.yel, 1, 'center');

      if (g.state === 'title') {
        A.text(ctx, 'COOKIE', W / 2, 52, P.yel, 5, 'center');
        A.text(ctx, 'THE BAKING GAME', W / 2, 88, P.mag, 1, 'center');
        let y = 112;
        for (const k of GOODS) { A.sprite(ctx, k.s, 60, y, k.col); A.text(ctx, '= ' + k.pts + ' CATCH IT', 76, y + 1, P.white); y += 12; }
        A.sprite(ctx, NASTY[0], 60, y, P.mag); A.text(ctx, '= NASTY! SHOOT IT', 76, y + 1, P.mag);
        A.text(ctx, '8 CAUGHT = 1 COOKIE', W / 2, 186, P.cyan, 1, 'center');
        if (((g.t * 2) | 0) % 2 === 0) A.text(ctx, 'TAP OR PRESS FIRE', W / 2, 206, P.cyan, 1, 'center');
      }
      if (g.state === 'over') {
        A.text(ctx, 'GAME OVER', W / 2, 90, P.mag, 3, 'center');
        A.text(ctx, 'COOKIES BAKED ' + g.cookies, W / 2, 124, P.yel, 1, 'center');
        A.text(ctx, 'SCORE ' + g.score, W / 2, 136, P.white, 1, 'center');
        if (g.t > 1 && ((g.t * 2) | 0) % 2 === 0) A.text(ctx, 'TAP OR FIRE TO RETRY', W / 2, 168, P.cyan, 1, 'center');
      }
    }

    fresh('title');
    return { update, draw };
  }

  A.games.push({ id:'cookie', lb:'cookie', name:'COOKIE', tag:'NEW', make });
})();
