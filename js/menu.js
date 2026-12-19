// Menu + game loop runner.
(() => {
  const A = Arcade;
  const menu = document.getElementById('menu'), gameEl = document.getElementById('game');
  const list = document.getElementById('games');
  const cv = document.getElementById('cv'), ctx = cv.getContext('2d');
  const stage = document.getElementById('stage'), pad = document.getElementById('pad');

  // Coming-soon placeholders (add a real game by pushing to Arcade.games from a new js file)
  const SOON = ['ASTRO WARS', 'ASTEROIDS', 'BREAKOUT'];

  function buildMenu() {
    list.innerHTML = '';
    for (const g of A.games) {
      const b = document.createElement('button');
      b.className = 'gbtn'; b.type = 'button';
      const hi = A.hiGet(g.id);
      b.innerHTML = `<span>${g.name}</span><small>${hi ? 'HI ' + hi : g.tag}</small>`;
      b.addEventListener('click', () => run(g));
      list.appendChild(b);
    }
    const lg = document.createElement('button');
    lg.className = 'gbtn league'; lg.type = 'button';
    lg.innerHTML = '<span>LEAGUE TABLE</span><small>ONLINE</small>';
    lg.addEventListener('click', showLeagueMenu);
    list.appendChild(lg);
    const sh = document.createElement('button');
    sh.className = 'gbtn share'; sh.type = 'button';
    sh.innerHTML = '<span>SHARE / QR CODE</span><small>SCAN</small>';
    sh.addEventListener('click', showShare);
    list.appendChild(sh);
    for (const n of SOON) {
      const b = document.createElement('button');
      b.className = 'gbtn soon'; b.type = 'button'; b.disabled = true;
      b.innerHTML = `<span>${n}</span><small>SOON</small>`;
      list.appendChild(b);
    }
  }

  function showLeagueMenu() {
    const ov = document.getElementById('lb');
    const gs = A.games.filter(x => x.lb);
    if (gs.length === 1) return League.show(gs[0].lb, gs[0].name + ' LEAGUE');
    ov.innerHTML = '<div class="box"><h2>LEAGUE TABLE</h2><p>PICK A GAME</p><div id="lbpick"></div><button id="lbclose" type="button">CLOSE</button></div>';
    ov.classList.remove('hidden');
    for (const g of gs) {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'pick'; b.textContent = g.name;
      b.onclick = () => League.show(g.lb, g.name + ' LEAGUE', 0, showLeagueMenu);
      ov.querySelector('#lbpick').appendChild(b);
    }
    ov.querySelector('#lbclose').onclick = () => { ov.classList.add('hidden'); ov.innerHTML = ''; };
  }

  function showShare() {
    const ov = document.getElementById('lb');
    const url = 'https://fidgetrope.github.io/retro-arcade/';
    ov.innerHTML = `<div class="box"><h2>SCAN TO PLAY</h2>
      <img class="qr" src="qr.svg" alt="QR code for ${url}">
      <p>${url.replace('https://', '')}</p>
      <button id="lbclose" type="button">CLOSE</button></div>`;
    ov.classList.remove('hidden');
    ov.querySelector('#lbclose').onclick = () => { ov.classList.add('hidden'); ov.innerHTML = ''; };
  }

  let raf = 0, inst = null, last = 0;
  function loop(t) {
    raf = requestAnimationFrame(loop);
    const dt = Math.min(0.05, (t - last) / 1000 || 0); last = t;
    inst.update(dt); inst.draw(ctx);
  }
  function run(g) {
    A.clearInput();
    inst = g.make();
    pad.classList.toggle('four', !!g.dpad4);
    menu.classList.add('hidden'); gameEl.classList.remove('hidden');
    fit(); last = performance.now(); raf = requestAnimationFrame(loop);
  }
  function quit() {
    cancelAnimationFrame(raf); inst = null; A.clearInput();
    gameEl.classList.add('hidden'); menu.classList.remove('hidden'); buildMenu();
  }
  document.getElementById('quit').addEventListener('click', quit);
  addEventListener('keydown', e => { if (e.key === 'Escape' && inst) quit(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) A.clearInput(); });

  // scale canvas to fit, integer scale when possible for crisp pixels
  function fit() {
    const w = stage.clientWidth - 8, h = stage.clientHeight - 8;
    let s = Math.min(w / A.W, h / A.H);
    if (s >= 2) s = Math.floor(s);
    cv.style.width = Math.floor(A.W * s) + 'px'; cv.style.height = Math.floor(A.H * s) + 'px';
  }
  addEventListener('resize', fit); addEventListener('orientationchange', () => setTimeout(fit, 150));

  // stop pinch/double-tap zoom & scrolling gestures
  document.addEventListener('gesturestart', e => e.preventDefault());
  document.addEventListener('touchmove', e => e.preventDefault(), { passive:false });

  buildMenu();
})();
