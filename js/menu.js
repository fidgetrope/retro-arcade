// Menu + game runner (canvas games and DOM games).
(() => {
  const A = Arcade;
  const menu = document.getElementById('menu'), gameEl = document.getElementById('game'), adv = document.getElementById('adv');
  const advBox = document.getElementById('advbox'), list = document.getElementById('games');
  const cv = document.getElementById('cv'), ctx = cv.getContext('2d');
  const stage = document.getElementById('stage'), pad = document.getElementById('pad');

  // Coming-soon placeholders (add a real game by pushing to Arcade.games from a new js file)
  const SOON = [];

  function btn(cls, html, onclick, disabled) {
    const b = document.createElement('button');
    b.className = cls; b.type = 'button'; b.innerHTML = html;
    if (disabled) b.disabled = true; else b.addEventListener('click', onclick);
    return b;
  }
  const heading = t => { const h = document.createElement('p'); h.className = 'grp'; h.textContent = t; return h; };

  function buildMenu() {
    list.innerHTML = '';
    // 1) league table at the top
    list.appendChild(btn('gbtn league', '<span>&#9733; LEAGUE TABLE</span><small>ONLINE</small>', showLeagueMenu));
    // 2) games, grouped
    const groups = {};
    for (const g of A.games) (groups[g.group || 'ARCADE'] = groups[g.group || 'ARCADE'] || []).push(g);
    for (const name of Object.keys(groups)) {
      list.appendChild(heading('- ' + name + ' -'));
      for (const g of groups[name]) {
        const hi = A.hiGet(g.id);
        list.appendChild(btn('gbtn', `<span>${g.name}</span><small>${hi ? 'HI ' + hi : g.tag}</small>`, () => run(g)));
      }
    }
    if (SOON.length) list.appendChild(heading('- COMING SOON -'));
    for (const n of SOON) list.appendChild(btn('gbtn soon', `<span>${n}</span><small>SOON</small>`, null, true));
    // 3) share, kept separate at the bottom
    list.appendChild(heading('- SHARE -'));
    list.appendChild(btn('gbtn share', '<span>SHARE / QR CODE</span><small>SCAN</small>', showShare));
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

  // control style for games that offer a joystick (remembered): PAD = arrow buttons, STICK = round thumb stick
  const ctl = document.getElementById('ctl');
  let cur = null;
  const useStick = () => !!(cur && cur.joy) && localStorage.getItem('arcade.ctl') === 'stick';
  function applyCtl() { pad.classList.toggle('joy', useStick()); ctl.textContent = useStick() ? 'STICK' : 'PAD'; A.clearInput(); fit(); }
  ctl.addEventListener('click', () => { localStorage.setItem('arcade.ctl', useStick() ? 'pad' : 'stick'); applyCtl(); });

  // games that offer a wide view (remembered): used when switched on and the screen is wider than it is tall
  const wideBtn = document.getElementById('wide');
  const wantWide = () => localStorage.getItem('arcade.wide') === '1';
  const showWide = () => { wideBtn.textContent = wantWide() ? 'WIDE ON' : 'WIDE OFF'; };
  let hintT = 0;
  wideBtn.addEventListener('click', () => {
    localStorage.setItem('arcade.wide', wantWide() ? '0' : '1'); showWide(); A.clearInput(); fit();
    clearTimeout(hintT);
    if (wantWide() && innerWidth <= innerHeight) { wideBtn.textContent = 'TURN PHONE SIDEWAYS'; hintT = setTimeout(showWide, 2500); }
  });

  let raf = 0, inst = null, last = 0, domGame = null;
  function loop(t) {
    raf = requestAnimationFrame(loop);
    const dt = Math.min(0.05, (t - last) / 1000 || 0); last = t;
    inst.update(dt); inst.draw(ctx);
  }
  function run(g) {
    A.clearInput();
    menu.classList.add('hidden');
    if (g.dom) {                       // text adventure etc.
      domGame = g; advBox.innerHTML = ''; adv.classList.remove('hidden'); g.mount(advBox);
      return;
    }
    inst = g.make();
    pad.classList.toggle('four', !!g.dpad4); pad.classList.toggle('three', !!g.dpad3); document.getElementById('bf').textContent = g.fireLabel || 'FIRE';
    cur = g; wideBtn.classList.toggle('hidden', !g.wide); showWide(); gameEl.classList.remove('wide'); cv.width = A.W; cv.height = A.H; A.joy.down = g.joyDown || .35; ctl.classList.toggle('hidden', !g.joy); applyCtl();
    gameEl.classList.remove('hidden');
    fit(); last = performance.now(); raf = requestAnimationFrame(loop);
  }
  function quit() {
    cancelAnimationFrame(raf); inst = null; A.clearInput();
    if (domGame) { domGame.unmount && domGame.unmount(); domGame = null; }
    gameEl.classList.add('hidden'); adv.classList.add('hidden'); advBox.innerHTML = '';
    menu.classList.remove('hidden'); buildMenu();
  }
  document.getElementById('quit').addEventListener('click', quit);
  document.getElementById('advquit').addEventListener('click', quit);
  addEventListener('keydown', e => { if (e.key === 'Escape' && (inst || domGame)) quit(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) A.clearInput(); });

  // scale canvas to fit, integer scale when possible for crisp pixels
  function fit() {
    const wide = !!(inst && inst.setView) && wantWide() && innerWidth > innerHeight;
    gameEl.classList.toggle('wide', wide);              // first, as it changes how much room the picture has
    let cw = A.W, ch = A.H;
    if (inst && inst.setView) [cw, ch] = inst.setView(wide ? stage.clientWidth : 0, stage.clientHeight);
    if (cv.width !== cw || cv.height !== ch) { cv.width = cw; cv.height = ch; }
    const fine = !!(inst && inst.setView);                // finely drawn games are scaled smoothly to any size
    gameEl.classList.toggle('fine', fine);
    const edge = wide ? 0 : 8, w = stage.clientWidth - edge, h = stage.clientHeight - edge;
    let s = Math.min(w / cw, h / ch);
    if (!fine && s >= 2) s = Math.floor(s);
    cv.style.width = Math.floor(cw * s) + 'px'; cv.style.height = Math.floor(ch * s) + 'px';
  }
  addEventListener('resize', fit); addEventListener('orientationchange', () => setTimeout(fit, 150));

  // stop pinch/double-tap zoom, and page scrolling except in the areas that need it
  document.addEventListener('gesturestart', e => e.preventDefault());
  document.addEventListener('touchmove', e => { if (!e.target.closest('#menu, #advtext, #lb')) e.preventDefault(); }, { passive:false });

  buildMenu();
})();
