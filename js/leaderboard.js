// Online league table (Firebase Firestore + anonymous auth), loaded lazily from the CDN.
// The config below is public by design; security comes from firestore.rules.
// Shares the "fidgetrope-chess" Firebase project; scores live in leaderboards/{game}/scores.
(() => {
  const CFG = {
    apiKey: 'AIzaSyC7UTYzLsgQifk5fJBs7goVApMfOr7aJ2U',
    authDomain: 'fidgetrope-chess.firebaseapp.com',
    projectId: 'fidgetrope-chess',
    storageBucket: 'fidgetrope-chess.firebasestorage.app',
    messagingSenderId: '158550562873',
    appId: '1:158550562873:web:2980a39d3f6889dddf95e8'
  };
  const V = '10.12.2', CDN = `https://www.gstatic.com/firebasejs/${V}/`;
  let fb = null, authReady = null;

  async function load() {
    if (fb) return fb;
    const imp = async u => { try { return await import(u); } catch (e) { return await import(u); } }; // retry once (flaky mobile)
    const [app, auth, fs] = await Promise.all([imp(CDN + 'firebase-app.js'), imp(CDN + 'firebase-auth.js'), imp(CDN + 'firebase-firestore.js')]);
    const a = app.initializeApp(CFG);
    fb = { auth: auth.getAuth(a), db: fs.getFirestore(a), authMod: auth, fs };
    return fb;
  }
  function signedIn() {
    if (!authReady) {
      authReady = load().then(f => new Promise((res, rej) => {
        const off = f.authMod.onAuthStateChanged(f.auth, u => {
          off();
          if (u) return res(u);
          f.authMod.signInAnonymously(f.auth).then(c => res(c.user)).catch(rej);
        }, rej);
      })).catch(e => { authReady = null; throw e; }); // never cache a failed attempt
    }
    return authReady;
  }

  async function top(game, n = 10) {
    const f = await load();
    const q = f.fs.query(f.fs.collection(f.db, 'leaderboards', game, 'scores'), f.fs.orderBy('score', 'desc'), f.fs.limit(n));
    const snap = await f.fs.getDocs(q);
    return snap.docs.map(d => ({ name: d.data().name, score: d.data().score }));
  }
  async function submit(game, name, score) {
    const f = await load(), u = await signedIn();
    await f.fs.addDoc(f.fs.collection(f.db, 'leaderboards', game, 'scores'), {
      name: (name || '').trim().slice(0, 12).toUpperCase() || 'PLAYER',
      score: Math.floor(score), uid: u.uid, createdAt: f.fs.serverTimestamp()
    });
  }

  // ---- overlay UI ----
  const ov = document.getElementById('lb');
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;' }[c]));
  async function renderTable(box, game, me) {
    box.textContent = 'LOADING...';
    try {
      const rows = await top(game, 10);
      if (!rows.length) { box.textContent = 'NO SCORES YET - BE FIRST!'; return; }
      let mine = false;
      box.innerHTML = rows.map((r, i) => {
        const hl = !mine && me && r.name === me.name && r.score === me.score; if (hl) mine = true;
        return `<div class="row${hl ? ' me' : ''}"><span>${i + 1}.</span><span>${esc(r.name)}</span><span>${r.score}</span></div>`;
      }).join('');
    } catch (e) { box.textContent = 'LEAGUE OFFLINE - TRY LATER'; }
  }

  // show(gameId, title, score?) - with a score, asks for a name first
  function show(game, title, score, done) {
    A_clear();
    const saved = localStorage.getItem('arcade.name') || '';
    ov.innerHTML = `<div class="box"><h2>${esc(title)}</h2>
      ${score ? `<p>YOUR SCORE: ${score}</p>
      <div class="entry"><input id="lbname" maxlength="12" placeholder="YOUR NAME" value="${esc(saved)}" autocomplete="off" autocapitalize="characters" spellcheck="false">
      <button id="lbsave" type="button">SAVE</button></div>` : ''}
      <div id="lbtable" class="table"></div>
      <button id="lbclose" type="button">${score ? 'SKIP' : 'CLOSE'}</button></div>`;
    ov.classList.remove('hidden');
    const table = ov.querySelector('#lbtable'), closeBtn = ov.querySelector('#lbclose');
    const close = () => { ov.classList.add('hidden'); ov.innerHTML = ''; A_clear(); done && done(); };
    closeBtn.onclick = close;
    renderTable(table, game);
    if (score) {
      const inp = ov.querySelector('#lbname'), save = ov.querySelector('#lbsave');
      save.onclick = async () => {
        const name = inp.value.trim().slice(0, 12).toUpperCase() || 'PLAYER';
        localStorage.setItem('arcade.name', name);
        save.disabled = true; save.textContent = '...';
        try { await submit(game, name, score); ov.querySelector('.entry').remove(); closeBtn.textContent = 'CLOSE'; await renderTable(table, game, { name, score }); }
        catch (e) { save.disabled = false; save.textContent = 'RETRY'; table.textContent = 'COULD NOT SAVE - CHECK CONNECTION'; }
      };
    }
  }
  const A_clear = () => window.Arcade && Arcade.clearInput();

  window.League = { top, submit, show };
})();
