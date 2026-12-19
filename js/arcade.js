// Shared engine bits: palette, pixel font, sprite drawing, input, sound, hi-scores.
(() => {
  const PAL = { bg:'#000010', green:'#33ff66', cyan:'#33ddff', mag:'#ff44cc', yel:'#ffee33', white:'#ffffff', dim:'#1a2a55' };

  // 3x5 pixel font
  const F = {
    A:'.#./#.#/###/#.#/#.#',B:'##./#.#/##./#.#/##.',C:'.##/#../#../#../.##',D:'##./#.#/#.#/#.#/##.',
    E:'###/#../##./#../###',F:'###/#../##./#../#..',G:'.##/#../#.#/#.#/.##',H:'#.#/#.#/###/#.#/#.#',
    I:'###/.#./.#./.#./###',J:'..#/..#/..#/#.#/.#.',K:'#.#/#.#/##./#.#/#.#',L:'#../#../#../#../###',
    M:'#.#/###/###/#.#/#.#',N:'##./#.#/#.#/#.#/#.#',O:'.#./#.#/#.#/#.#/.#.',P:'##./#.#/##./#../#..',
    Q:'.#./#.#/#.#/##./.##',R:'##./#.#/##./#.#/#.#',S:'.##/#../.#./..#/##.',T:'###/.#./.#./.#./.#.',
    U:'#.#/#.#/#.#/#.#/###',V:'#.#/#.#/#.#/#.#/.#.',W:'#.#/#.#/###/###/#.#',X:'#.#/#.#/.#./#.#/#.#',
    Y:'#.#/#.#/.#./.#./.#.',Z:'###/..#/.#./#../###',
    0:'###/#.#/#.#/#.#/###',1:'.#./##./.#./.#./###',2:'##./..#/.#./#../###',3:'##./..#/.#./..#/##.',
    4:'#.#/#.#/###/..#/..#',5:'###/#../##./..#/##.',6:'.##/#../###/#.#/###',7:'###/..#/.#./.#./.#.',
    8:'###/#.#/###/#.#/###',9:'###/#.#/###/..#/##.',
    '-':'.../.../###/.../...',':':'.../.#./.../.#./...','!':'.#./.#./.#./.../.#.','.':'.../.../.../.../.#.',
    '<':'..#/.#./#../.#./..#','>':'#../.#./..#/.#./#..','=':'.../###/.../###/...','?':'##./..#/.#./.../.#.',
    ' ':'.../.../.../.../...'
  };
  const FONT = {};
  for (const k in F) FONT[k] = F[k].split('/');

  function text(ctx, str, x, y, color, scale = 1, align = 'left') {
    str = String(str).toUpperCase();
    const w = str.length * 4 * scale - scale;
    if (align === 'center') x = Math.round(x - w / 2);
    else if (align === 'right') x = x - w;
    ctx.fillStyle = color;
    for (let i = 0; i < str.length; i++) {
      const g = FONT[str[i]] || FONT['?'];
      for (let r = 0; r < 5; r++) for (let c = 0; c < 3; c++)
        if (g[r][c] === '#') ctx.fillRect(x + (i * 4 + c) * scale, y + r * scale, scale, scale);
    }
  }

  // sprite = array of strings ('X' = pixel)
  function sprite(ctx, rows, x, y, color) {
    ctx.fillStyle = color;
    for (let r = 0; r < rows.length; r++) {
      const row = rows[r];
      for (let c = 0; c < row.length; c++) if (row[c] === 'X') ctx.fillRect(x + c, y + r, 1, 1);
    }
  }

  // Input: held flags + one-shot "pressed" flags
  const input = { left:false, right:false, up:false, down:false, fire:false, pressed:{ fire:false, up:false, down:false, left:false, right:false } };
  const KEYS = { ArrowLeft:'left', a:'left', A:'left', ArrowRight:'right', d:'right', D:'right',
    ArrowUp:'up', w:'up', W:'up', ArrowDown:'down', s:'down', S:'down',
    ' ':'fire', Enter:'fire', z:'fire', Z:'fire', x:'fire', X:'fire' };
  function set(name, v) {
    if (v && !input[name]) input.pressed[name] = true;
    input[name] = v;
  }
  const typing = e => e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA');
  addEventListener('keydown', e => { if (typing(e)) return; const n = KEYS[e.key]; if (n) { set(n, true); e.preventDefault(); } });
  addEventListener('keyup', e => { if (typing(e)) return; const n = KEYS[e.key]; if (n) { set(n, false); e.preventDefault(); } });
  function bindButton(id, name) {
    const el = document.getElementById(id);
    const on = e => { e.preventDefault(); el.setPointerCapture && el.setPointerCapture(e.pointerId); el.classList.add('down'); set(name, true); };
    const off = e => { e.preventDefault(); el.classList.remove('down'); set(name, false); };
    el.addEventListener('pointerdown', on);
    el.addEventListener('pointerup', off);
    el.addEventListener('pointercancel', off);
    el.addEventListener('lostpointercapture', off);
    el.addEventListener('contextmenu', e => e.preventDefault());
  }
  bindButton('bl', 'left'); bindButton('br', 'right'); bindButton('bf', 'fire'); bindButton('bu', 'up'); bindButton('bd', 'down');
  // On-screen joystick: sets the same left/right/up/down flags as the arrow buttons
  const joy = { down:.35 };            // how far the stick must be pushed down (Asteroids uses a bigger throw)
  (() => {
    const st = document.getElementById('stick'), kn = document.getElementById('knob');
    let pid = null;
    function move(e) {
      const r = st.getBoundingClientRect(), R = r.width / 2;
      let dx = e.clientX - (r.left + R), dy = e.clientY - (r.top + R);
      const d = Math.hypot(dx, dy), m = R - 6;
      if (d > m) { dx *= m / d; dy *= m / d; }
      kn.style.transform = `translate(${dx}px,${dy}px)`;
      const t = 0.3 * R;
      set('left', dx < -t); set('right', dx > t); set('up', dy < -t); set('down', dy > joy.down * R);
    }
    function end() { pid = null; kn.style.transform = ''; set('left', false); set('right', false); set('up', false); set('down', false); }
    st.addEventListener('pointerdown', e => { e.preventDefault(); pid = e.pointerId; try { st.setPointerCapture(pid); } catch (_) {} move(e); });
    st.addEventListener('pointermove', e => { if (e.pointerId === pid) { e.preventDefault(); move(e); } });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(n => st.addEventListener(n, e => { if (e.pointerId === pid) end(); }));
    st.addEventListener('contextmenu', e => e.preventDefault());
  })();
  // tapping the screen = fire (title / game over)
  document.getElementById('cv').addEventListener('pointerdown', e => { e.preventDefault(); input.pressed.fire = true; });
  function clearInput() { input.left = input.right = input.up = input.down = input.fire = false; for (const k in input.pressed) input.pressed[k] = false; }

  // Sound (tiny square-wave beeps)
  let actx = null, muted = localStorage.getItem('arcade.mute') === '1';
  function unlock() {
    if (!actx) { const AC = window.AudioContext || window.webkitAudioContext; if (AC) actx = new AC(); }
    if (actx && actx.state === 'suspended') actx.resume();
  }
  addEventListener('pointerdown', unlock); addEventListener('keydown', unlock);
  function beep(freq, dur = 0.08, type = 'square', vol = 0.08, slide = 0) {
    if (muted || !actx) return;
    const t = actx.currentTime, o = actx.createOscillator(), g = actx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.linearRampToValueAtTime(Math.max(30, freq + slide), t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(actx.destination); o.start(t); o.stop(t + dur + 0.02);
  }
  function noise(dur = 0.25, vol = 0.1) {
    if (muted || !actx) return;
    const n = Math.floor(actx.sampleRate * dur), buf = actx.createBuffer(1, n, actx.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const s = actx.createBufferSource(), g = actx.createGain();
    s.buffer = buf; g.gain.value = vol; s.connect(g); g.connect(actx.destination); s.start();
  }
  const muteBtn = document.getElementById('mute');
  const showMute = () => { muteBtn.textContent = muted ? 'SND OFF' : 'SND ON'; };
  muteBtn.addEventListener('click', () => { muted = !muted; localStorage.setItem('arcade.mute', muted ? '1' : '0'); showMute(); });
  showMute();

  // Hi-scores
  const hiGet = id => +localStorage.getItem('arcade.hi.' + id) || 0;
  const hiSet = (id, v) => localStorage.setItem('arcade.hi.' + id, String(v));

  window.Arcade = { PAL, W:224, H:256, text, sprite, input, joy, clearInput, beep, noise, hiGet, hiSet, games:[] };
})();
