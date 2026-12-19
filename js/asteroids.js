// Asteroids-style vector shooter: rotate, thrust, shoot, wrap around the screen. Registers itself with Arcade.games.
// Controls: LEFT/RIGHT rotate, UP thrust, FIRE shoot, DOWN hyperspace (risky).
(() => {
  const A = Arcade, P = A.PAL, W = A.W, H = A.H, TAU = Math.PI * 2;
  const RAD = { 3: 16, 2: 9, 1: 5 }, PTS = { 3: 20, 2: 50, 1: 100 };
  const rot = (x, y, a) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];
  const wrap = (o, m) => { if (o.x < -m) o.x = W + m; else if (o.x > W + m) o.x = -m; if (o.y < -m) o.y = H + m; else if (o.y > H + m) o.y = -m; };

  function make() {
    const hiKey = 'asteroids';
    let g;

    function rock(size, x, y) {
      const n = 10 + ((Math.random() * 3) | 0), pts = [];
      for (let i = 0; i < n; i++) { const a = i / n * TAU, r = RAD[size] * (0.72 + Math.random() * 0.42); pts.push([Math.cos(a) * r, Math.sin(a) * r]); }
      const sp = (16 + Math.random() * 22 + g.wave * 3) * (size === 1 ? 1.7 : size === 2 ? 1.3 : 1), d = Math.random() * TAU;
      return { size, x, y, vx: Math.cos(d) * sp, vy: Math.sin(d) * sp, a: Math.random() * TAU, va: (Math.random() - .5) * 1.6, pts };
    }
    function newShip() { return { x: W / 2, y: H / 2, vx: 0, vy: 0, a: 0, inv: 2.2, alive: true, dead: 0 }; }
    function newWave() {
      g.wave++; g.rocks = []; g.clearT = 0;
      const n = Math.min(3 + g.wave, 10);
      for (let i = 0; i < n; i++) {
        let x, y; do { x = Math.random() * W; y = Math.random() * H; } while (Math.hypot(x - g.ship.x, y - g.ship.y) < 72);
        g.rocks.push(rock(3, x, y));
      }
      g.ufoT = 9 + Math.random() * 8;
    }
    function reset() {
      g = { state: 'title', t: 0, score: 0, lives: 3, wave: 0, nextLife: 10000, hi: A.hiGet(hiKey), ship: newShip(), bullets: [], ubullets: [],
        rocks: [], ufo: null, ufoT: 12, parts: [], fireT: 0, clearT: 0, beatT: 0, beat: 0, thrustT: 0 };
      g.ship.alive = false;
      for (let i = 0; i < 6; i++) g.rocks.push(rock(3, Math.random() * W, Math.random() * H));
    }
    function start() {
      const keepHi = g.hi; reset(); g.hi = keepHi; g.state = 'play'; g.ship = newShip(); g.wave = 0; newWave();
    }

    function debris(x, y, n, color) {
      for (let i = 0; i < n; i++) { const a = Math.random() * TAU, s = 20 + Math.random() * 45; g.parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, l: 0.5 + Math.random() * 0.6, a: Math.random() * TAU, color }); }
    }
    function killShip() {
      const s = g.ship; s.alive = false; s.dead = 2; g.lives--;
      debris(s.x, s.y, 16, P.cyan); A.noise(.6, .12); A.beep(150, .5, 'sawtooth', .07, -110);
    }
    function addScore(n) {
      g.score += n;
      if (g.score >= g.nextLife) { g.nextLife += 10000; g.lives++; A.beep(880, .12, 'square', .07); A.beep(1320, .2, 'square', .07); }
    }
    function endGame() {
      g.state = 'over'; g.t = 0;
      A.hiSet(hiKey, Math.max(A.hiGet(hiKey), g.score));
      if (g.score > 0 && window.League) setTimeout(() => League.show('asteroids', 'ASTEROIDS LEAGUE', g.score), 900);
    }
    function breakRock(r, idx) {
      g.rocks.splice(idx, 1); addScore(PTS[r.size]);
      debris(r.x, r.y, 6 + r.size * 2, P.white);
      A.noise(r.size === 3 ? .35 : r.size === 2 ? .22 : .12, .09);
      if (r.size > 1) { g.rocks.push(rock(r.size - 1, r.x, r.y)); g.rocks.push(rock(r.size - 1, r.x, r.y)); }
    }

    function update(dt) {
      dt = Math.min(dt, 0.05); g.t += dt;
      const inp = A.input, pr = inp.pressed;
      // drifting rocks behind the title / game over screens, and during play
      for (const r of g.rocks) { r.x += r.vx * dt; r.y += r.vy * dt; r.a += r.va * dt; wrap(r, RAD[r.size]); }
      for (let i = g.parts.length - 1; i >= 0; i--) { const p = g.parts[i]; p.x += p.vx * dt; p.y += p.vy * dt; p.l -= dt; if (p.l <= 0) g.parts.splice(i, 1); }
      if (g.state !== 'play') {
        if (g.state === 'over' && g.t < 1) { pr.fire = pr.up = false; return; }
        if (pr.fire || pr.up) { pr.fire = pr.up = false; start(); }
        return;
      }
      const s = g.ship;
      g.fireT -= dt;

      if (s.alive) {
        s.a += ((inp.right ? 1 : 0) - (inp.left ? 1 : 0)) * 4.2 * dt;
        if (inp.up) {
          s.vx += Math.sin(s.a) * 105 * dt; s.vy -= Math.cos(s.a) * 105 * dt;
          g.thrustT -= dt; if (g.thrustT <= 0) { g.thrustT = 0.09; A.noise(.05, .03); }
        }
        const k = Math.pow(0.62, dt); s.vx *= k; s.vy *= k;
        const sp = Math.hypot(s.vx, s.vy); if (sp > 140) { s.vx *= 140 / sp; s.vy *= 140 / sp; }
        s.x += s.vx * dt; s.y += s.vy * dt; wrap(s, 4);
        if (s.inv > 0) s.inv -= dt;

        if ((pr.fire || (inp.fire && g.fireT <= 0)) && g.bullets.length < 4) {
          const [nx, ny] = rot(0, -6, s.a);
          g.bullets.push({ x: s.x + nx, y: s.y + ny, vx: s.vx + Math.sin(s.a) * 190, vy: s.vy - Math.cos(s.a) * 190, l: 1.15 });
          g.fireT = 0.22; A.beep(900, .06, 'square', .05, -500);
        }
        pr.fire = false;
        if (pr.down) {                                         // hyperspace: pop up somewhere else, sometimes disastrously
          pr.down = false; s.x = 8 + Math.random() * (W - 16); s.y = 24 + Math.random() * (H - 40); s.vx = s.vy = 0; s.inv = 0.3;
          A.beep(300, .15, 'sine', .06, 600);
          if (Math.random() < 0.12) killShip();
        }
      } else {
        pr.fire = pr.down = false; s.dead -= dt;
        if (s.dead <= 0) {
          if (g.lives <= 0) { endGame(); return; }
          if (!g.rocks.some(r => Math.hypot(r.x - W / 2, r.y - H / 2) < 46) && !(g.ufo && Math.hypot(g.ufo.x - W / 2, g.ufo.y - H / 2) < 46)) g.ship = newShip();
        }
      }

      // bullets
      for (let i = g.bullets.length - 1; i >= 0; i--) {
        const b = g.bullets[i]; b.x += b.vx * dt; b.y += b.vy * dt; b.l -= dt; wrap(b, 0);
        let gone = b.l <= 0;
        for (let j = g.rocks.length - 1; j >= 0 && !gone; j--) if (Math.hypot(b.x - g.rocks[j].x, b.y - g.rocks[j].y) < RAD[g.rocks[j].size] + 1) { breakRock(g.rocks[j], j); gone = true; }
        if (!gone && g.ufo && Math.hypot(b.x - g.ufo.x, b.y - g.ufo.y) < (g.ufo.small ? 5 : 8)) {
          addScore(g.ufo.small ? 1000 : 200); debris(g.ufo.x, g.ufo.y, 12, P.mag); A.noise(.4, .1); g.ufo = null; g.ufoT = 12 + Math.random() * 10; gone = true;
        }
        if (gone) g.bullets.splice(i, 1);
      }

      // flying saucer
      g.ufoT -= dt;
      if (!g.ufo && g.ufoT <= 0 && g.rocks.length > 0) {
        const dir = Math.random() < .5 ? 1 : -1, small = g.score >= 4000 && Math.random() < 0.5 + Math.min(.4, g.score / 40000);
        g.ufo = { x: dir > 0 ? -10 : W + 10, y: 30 + Math.random() * (H - 80), dir, small, vy: 0, turnT: 0.8, shootT: 1.1 };
      }
      if (g.ufo) {
        const u = g.ufo; u.x += u.dir * (u.small ? 62 : 44) * dt; u.y += u.vy * dt;
        u.turnT -= dt; if (u.turnT <= 0) { u.turnT = 0.6 + Math.random() * 0.8; u.vy = [-34, 0, 34][(Math.random() * 3) | 0]; }
        if (u.y < 20) u.vy = Math.abs(u.vy); if (u.y > H - 10) u.vy = -Math.abs(u.vy);
        if (((g.t * 6) | 0) % 2 === 0) A.beep(u.small ? 760 : 520, .04, 'square', .02);
        u.shootT -= dt;
        if (u.shootT <= 0) {
          u.shootT = u.small ? 0.9 : 1.4;
          let a = Math.random() * TAU;
          if (u.small && s.alive) a = Math.atan2(s.y - u.y, s.x - u.x) + (Math.random() - .5) * Math.max(0.1, 0.9 - g.score / 30000);
          g.ubullets.push({ x: u.x, y: u.y, vx: Math.cos(a) * 85, vy: Math.sin(a) * 85, l: 1.9 });
          A.beep(300, .08, 'sawtooth', .04, 200);
        }
        if (u.x < -14 || u.x > W + 14) { g.ufo = null; g.ufoT = 10 + Math.random() * 10; }
      }
      for (let i = g.ubullets.length - 1; i >= 0; i--) {
        const b = g.ubullets[i]; b.x += b.vx * dt; b.y += b.vy * dt; b.l -= dt; wrap(b, 0);
        let gone = b.l <= 0;
        for (let j = g.rocks.length - 1; j >= 0 && !gone; j--) if (Math.hypot(b.x - g.rocks[j].x, b.y - g.rocks[j].y) < RAD[g.rocks[j].size]) { g.rocks.splice(j, 1); gone = true; }
        if (!gone && s.alive && s.inv <= 0 && Math.hypot(b.x - s.x, b.y - s.y) < 5) { killShip(); gone = true; }
        if (gone) g.ubullets.splice(i, 1);
      }

      // ship against rocks and saucer
      if (s.alive && s.inv <= 0) {
        for (let j = g.rocks.length - 1; j >= 0; j--) if (Math.hypot(s.x - g.rocks[j].x, s.y - g.rocks[j].y) < RAD[g.rocks[j].size] + 3) { breakRock(g.rocks[j], j); killShip(); break; }
        if (s.alive && g.ufo && Math.hypot(s.x - g.ufo.x, s.y - g.ufo.y) < 9) { debris(g.ufo.x, g.ufo.y, 10, P.mag); g.ufo = null; g.ufoT = 12; killShip(); }
      }

      // next wave
      if (g.rocks.length === 0 && !g.ufo) { g.clearT += dt; if (g.clearT > 1.6) { newWave(); if (s.alive) s.inv = Math.max(s.inv, 1); } }

      // the thump-thump heartbeat, faster as the field empties
      g.beatT -= dt;
      if (g.beatT <= 0 && g.rocks.length) { g.beat ^= 1; g.beatT = Math.max(0.28, 0.3 + g.rocks.length * 0.045); A.beep(g.beat ? 110 : 85, .08, 'triangle', .07); }
    }

    function poly(ctx, pts, x, y, a, color, close = true) {
      ctx.strokeStyle = color; ctx.beginPath();
      pts.forEach((p, i) => { const [rx, ry] = rot(p[0], p[1], a); if (i) ctx.lineTo(x + rx, y + ry); else ctx.moveTo(x + rx, y + ry); });
      if (close) ctx.closePath(); ctx.stroke();
    }
    const SHIP = [[0, -6], [-4, 5], [0, 3], [4, 5]];
    const UFO_B = [[-9, 1], [-4, -3], [4, -3], [9, 1], [4, 5], [-4, 5]];

    function draw(ctx) {
      ctx.fillStyle = P.bg; ctx.fillRect(0, 0, W, H);
      ctx.lineWidth = 1; ctx.lineJoin = 'round';
      for (const r of g.rocks) poly(ctx, r.pts, r.x, r.y, r.a, P.white);
      const s = g.ship;
      if (g.state === 'play' && s.alive && (s.inv <= 0 || ((g.t * 12) | 0) % 2 === 0)) {
        poly(ctx, SHIP, s.x, s.y, s.a, P.cyan);
        if (A.input.up && ((g.t * 20) | 0) % 2 === 0) poly(ctx, [[-2, 4], [0, 10], [2, 4]], s.x, s.y, s.a, P.yel, false);
      }
      if (g.ufo) {
        const u = g.ufo, k = u.small ? .65 : 1;
        poly(ctx, UFO_B.map(p => [p[0] * k, p[1] * k]), u.x, u.y, 0, P.mag);
        ctx.beginPath(); ctx.moveTo(u.x - 9 * k, u.y + 1 * k); ctx.lineTo(u.x + 9 * k, u.y + 1 * k); ctx.stroke();
        ctx.strokeRect(u.x - 3 * k, u.y - 6 * k, 6 * k, 3 * k);
      }
      ctx.fillStyle = P.yel; for (const b of g.bullets) ctx.fillRect(Math.round(b.x) - 1, Math.round(b.y) - 1, 2, 2);
      ctx.fillStyle = P.mag; for (const b of g.ubullets) ctx.fillRect(Math.round(b.x) - 1, Math.round(b.y) - 1, 2, 2);
      for (const p of g.parts) { ctx.globalAlpha = Math.min(1, p.l * 2); ctx.strokeStyle = p.color; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x + Math.cos(p.a) * 3, p.y + Math.sin(p.a) * 3); ctx.stroke(); }
      ctx.globalAlpha = 1;

      // HUD
      A.text(ctx, String(g.score).padStart(5, '0'), 6, 5, P.cyan);
      A.text(ctx, 'HI ' + String(Math.max(g.hi, g.score)).padStart(5, '0'), W / 2, 5, P.yel, 1, 'center');
      A.text(ctx, 'WAVE ' + g.wave, W - 6, 5, P.white, 1, 'right');
      for (let i = 0; i < g.lives - (g.state === 'play' && !s.alive ? 0 : 0); i++) poly(ctx, SHIP.map(p => [p[0] * .8, p[1] * .8]), 10 + i * 10, 22, 0, P.cyan);

      if (g.state === 'title') {
        A.text(ctx, 'ASTEROIDS', W / 2, 70, P.white, 4, 'center');
        A.text(ctx, 'LEFT RIGHT: TURN', W / 2, 120, P.green, 1, 'center');
        A.text(ctx, 'UP: THRUST', W / 2, 132, P.green, 1, 'center');
        A.text(ctx, 'FIRE: SHOOT', W / 2, 144, P.green, 1, 'center');
        A.text(ctx, 'DOWN: HYPERSPACE', W / 2, 156, P.green, 1, 'center');
        if (((g.t * 2) | 0) % 2 === 0) A.text(ctx, 'TAP OR PRESS FIRE', W / 2, 200, P.cyan, 1, 'center');
      }
      if (g.state === 'over') {
        A.text(ctx, 'GAME OVER', W / 2, 100, P.mag, 3, 'center');
        A.text(ctx, 'SCORE ' + g.score, W / 2, 130, P.white, 1, 'center');
        if (g.score >= g.hi && g.score > 0) A.text(ctx, 'NEW HI-SCORE!', W / 2, 142, P.yel, 1, 'center');
        if (g.t > 1 && ((g.t * 2) | 0) % 2 === 0) A.text(ctx, 'TAP OR FIRE TO RETRY', W / 2, 170, P.cyan, 1, 'center');
      }
    }

    reset();
    A.debug = A.debug || {}; A.debug.asteroids = { state: () => g, rock };
    return { update, draw };
  }

  A.games.push({ id: 'asteroids', lb: 'asteroids', name: 'ASTEROIDS', tag: 'VECTOR', dpad4: true, joy: true, joyDown: .65, make });
})();
