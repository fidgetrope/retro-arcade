// THE BOBBIT - an original tap-to-play text adventure in the spirit of 80s quest games.
// Own story, characters and text. Registers a DOM-based game with the arcade menu.
(() => {
  const A = Arcade;

  function mount(el) {
    const KEY = 'arcade.bobbit.save';
    let S = { loc:'burrow', inv:[], f:{}, score:0, moves:0, over:false, log:[], riddle:false };
    let resumed = false;
    try { const sv = JSON.parse(localStorage.getItem(KEY) || 'null'); if (sv && sv.loc && !sv.over) { S = sv; resumed = true; } } catch (e) {}
    const persist = () => { try { if (S.over) localStorage.removeItem(KEY); else localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} };
    const has = i => S.inv.includes(i);
    const MODE = 'arcade.bobbit.mode';
    let typed = true;                                   // classic: type your own commands. EASY MODE shows buttons.
    try { typed = localStorage.getItem(MODE) !== 'easy'; } catch (e) {}
    const give = i => { if (!has(i)) S.inv.push(i); S.f['got_' + i] = 1; };
    const take = i => { S.inv = S.inv.filter(x => x !== i); };
    const say = t => S.log.push(t);
    const pts = (n, msg) => { S.score += n; say(msg + '  (+' + n + ')'); };

    const ROOMS = {
      burrow: {
        name:'THE ROUND BURROW',
        desc: () => {
          const left = [];
          if (!has('bread') && !S.f.got_bread) left.push('a crusty loaf of bread on the table');
          if (!has('lantern') && !S.f.got_lantern) left.push('a brass lantern hanging by the door');
          if (!has('flask') && !S.f.got_flask) left.push('a small tin flask on the shelf');
          return 'Your round green door opens onto a snug hole in the hillside: a crackling fire, a singing kettle, shelves of jam. It is the nicest place in the world. So why does it feel a little too small today?' + (left.length ? ' You can see ' + left.join(', ') + '.' : '');
        },
        exits: () => [['OUT', 'lane']],
        acts: () => [
          !has('bread') && ['TAKE BREAD', () => { give('bread'); say('You pocket a crusty loaf.'); }],
          !has('lantern') && ['TAKE LANTERN', () => { give('lantern'); say('A brass lantern, lit and ready.'); }],
          !has('flask') && ['TAKE FLASK', () => { give('flask'); say('A small tin flask, empty.'); }]
        ]
      },
      lane: {
        name:'THE MUDDY LANE',
        desc: () => 'Hedgerows, puddles, and a tall old traveller in a patched grey cloak leaning on your gate. That is Old Wendle. The village road runs east.',
        exits: () => [['IN', 'burrow'], ['EAST', 'cross']],
        acts: () => [['TALK TO WENDLE', () => {
          if (!S.f.talked) { S.f.talked = 1; say('"Pip Burrowby!" says Wendle. "Cinderwyrm the dragon sleeps under Ashen Mountain on a heap of stolen gold, and I need a small, quiet, clever someone to take it back."'); say('"Remember: wolves love bread, a rope makes a bridge, the old gate asks a riddle, and dragons hate COLD water. There is a spring in the hills past the river."'); }
          else say('"Bread, rope, riddle, cold water," Wendle repeats, tapping his nose. "Off you go."');
        }]]
      },
      cross: {
        name:'THE CROSSROADS',
        desc: () => 'A wonky signpost points three ways: NORTH to the Whispering Wood, EAST to the Slow River, WEST to your lane.',
        exits: () => [['WEST', 'lane'], ['NORTH', 'wood'], ['EAST', 'river']],
        acts: () => []
      },
      wood: {
        name:'THE WHISPERING WOOD',
        desc: () => S.f.fed ? 'The wolves doze in the leaves, bellies full. A hollow oak stands nearby.' : 'Trees crowd close and whisper. Thin grey wolves pace the path, yellow eyes fixed on you. Beyond them stands a hollow oak.',
        exits: () => [['SOUTH', 'cross']],
        acts: () => [
          has('bread') && !S.f.fed && ['FEED BREAD TO WOLVES', () => { take('bread'); S.f.fed = 1; pts(10, 'The wolves wolf down the loaf and flop down happily.'); }],
          !S.f.fed && ['SEARCH HOLLOW OAK', () => say('The wolves growl. Not with them awake!')],
          S.f.fed && !S.f.rope && ['SEARCH HOLLOW OAK', () => { S.f.rope = 1; give('rope'); say('Inside the oak: a long coil of strong rope.'); }]
        ]
      },
      river: {
        name:'THE SLOW RIVER',
        desc: () => S.f.bridge ? 'Your rope bridge sways between the two stone posts. Not pretty, but it holds.' : 'A wide brown river. The old bridge has fallen, leaving one tall stone post on each bank. The far side lies east.',
        exits: () => [['WEST', 'cross'], ['EAST', 'hills', () => S.f.bridge || 'The river is far too wide to cross without a bridge.']],
        acts: () => [has('rope') && !S.f.bridge && ['TIE ROPE ACROSS', () => { take('rope'); S.f.bridge = 1; pts(10, 'You throw, loop, haul and knot. A rope bridge!'); }]]
      },
      hills: {
        name:'THE WINDY HILLS',
        desc: () => 'Open moorland. Three huge boulders snore in the heather; boulder-giants, fast asleep. Paths lead north to a misty hollow and east to a dark cave mouth.',
        exits: () => [['WEST', 'river'], ['NORTH', 'spring'], ['EAST', 'cave', () => has('lantern') || 'It is pitch black in there. You need a light.']],
        acts: () => []
      },
      spring: {
        name:'THE MISTY SPRING',
        desc: () => 'A spring bubbles from a rock, the water so cold that mist rolls off it.' + (has('flask') ? '' : ' If only you had something to carry water in.'),
        exits: () => [['SOUTH', 'hills']],
        acts: () => [has('flask') && !S.f.water && ['FILL FLASK', () => { S.f.water = 1; pts(10, 'You fill the flask. It is freezing and your fingers ache.'); }]]
      },
      cave: {
        name:'THE ECHOING CAVE',
        desc: () => 'Your lantern throws wobbling shadows over scratched walls. Far to the east, a stone gate glows faintly.',
        exits: () => [['WEST', 'hills'], ['EAST', 'gate']],
        acts: () => []
      },
      gate: {
        name:'THE TALKING GATE',
        desc: () => S.f.riddle ? 'The stone face grins and its mouth swings wide, showing the way east.' : 'A gate carved like a grumpy face. "Answer my riddle, small thief, or turn back."' + (typed ? ' It asks: "I have hands but cannot clap. I have a face but cannot smile. What am I?" You could SAY your answer.' : ''),
        exits: () => [['WEST', 'cave'], ['EAST', 'hall', () => S.f.riddle || 'The gate stays shut.']],
        acts: () => [!S.f.riddle && ['ANSWER THE GATE', () => { S.riddle = true; say('"I have hands but cannot clap. I have a face but cannot smile. What am I?"'); }]]
      },
      hall: {
        name:'THE HALL OF GOLD',
        desc: () => S.f.fled ? 'The hall is empty, the dragon gone. Gold glitters everywhere.' : 'A vast hall carpeted in gold. Cinderwyrm the dragon sleeps on a mountain of coins, smoke curling from each nostril.',
        exits: () => [['WEST', 'gate']],
        acts: () => [
          has('flask') && S.f.water && !S.f.fled && ['POUR WATER ON DRAGON', () => { S.f.fled = 1; pts(30, 'SPLASH! Steam hisses, the dragon shrieks, and Cinderwyrm bursts out through the roof, never to return.'); }],
          !S.f.fled && ['TAKE THE TREASURE', () => finish(false)],
          S.f.fled && ['TAKE THE HOARD', () => finish(true)]
        ]
      }
    };

    // ---- location pictures: original pixel art, 192x96, drawn from rectangles in the arcade palette ----
    const PW = 192, PH = 96, P = A.PAL;
    function paint(cv) {
      const c = cv.getContext('2d'); c.imageSmoothingEnabled = false;
      let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      const R = (col, x, y, w, h) => { c.fillStyle = col; c.fillRect(x | 0, y | 0, w | 0, h | 0); };
      const disc = (col, cx, cy, r) => { for (let dy = -r; dy <= r; dy++) { const w = Math.floor(Math.sqrt(r * r - dy * dy)); R(col, cx - w, cy + dy, 2 * w + 1, 1); } };
      const mound = (col, cx, base, r, sq) => { for (let dy = 0; dy <= r; dy++) { const w = Math.floor(Math.sqrt(r * r - dy * dy) * (sq || 1.6)); R(col, cx - w, base - dy, 2 * w + 1, 1); } };
      const tri = (col, cx, top, h, hw) => { for (let i = 0; i < h; i++) { const w = Math.round(hw * (i + 1) / h); R(col, cx - w, top + i, 2 * w + 1, 1); } };
      const itri = (col, cx, top, h, hw) => { for (let i = 0; i < h; i++) { const w = Math.round(hw * (h - i) / h); R(col, cx - w, top + i, 2 * w + 1, 1); } };
      const stars = n => { for (let i = 0; i < n; i++) R(rnd() < 0.3 ? P.yel : P.white, rnd() * PW, rnd() * 40, 1, 1); };
      const zed = (x, y) => { R(P.cyan, x, y, 4, 1); R(P.cyan, x + 3, y + 1, 1, 1); R(P.cyan, x + 2, y + 2, 1, 1); R(P.cyan, x + 1, y + 3, 1, 1); R(P.cyan, x, y + 4, 4, 1); };
      const glow = (x, y, r, col) => { c.globalAlpha = 0.16; for (let i = r; i > 2; i -= 5) disc(col, x, y, i); c.globalAlpha = 1; };
      R(P.bg, 0, 0, PW, PH);
      const L = S.loc;

      if (L === 'burrow') {
        R(P.dim, 0, 76, PW, 20); R(P.bg, 0, 76, PW, 1);
        for (let x = 0; x < PW; x += 16) R(P.dim, x, 0, 1, 76);
        R(P.dim, 12, 34, 40, 42); R(P.bg, 18, 42, 28, 34); R(P.dim, 10, 30, 44, 5);       // hearth
        tri(P.mag, 32, 52, 24, 9); tri(P.yel, 32, 62, 14, 5); R(P.dim, 22, 74, 20, 3);    // fire
        glow(32, 62, 30, P.yel);
        R(P.dim, 66, 36, 62, 3); R(P.dim, 66, 56, 62, 3);                                 // shelves
        [P.mag, P.yel, P.green, P.cyan, P.mag, P.yel].forEach((k, i) => { R(k, 69 + i * 10, 28, 7, 8); R(P.white, 70 + i * 10, 26, 5, 2); });
        [P.yel, P.mag, P.cyan, P.green, P.yel, P.mag].forEach((k, i) => { R(k, 69 + i * 10, 48, 7, 8); R(P.white, 70 + i * 10, 46, 5, 2); });
        disc(P.white, 90, 70, 6); R(P.white, 96, 66, 6, 2); R(P.dim, 87, 63, 6, 2);       // kettle
        disc(P.dim, 160, 60, 24); disc(P.green, 160, 60, 21); R(P.bg, 160, 40, 1, 40);   // round door
        R(P.dim, 140, 60, 40, 1); disc(P.yel, 171, 60, 2);
      }

      if (L === 'lane') {
        R(P.dim, 0, 30, PW, 20); stars(8); disc(P.yel, 162, 18, 9); R(P.white, 28, 14, 22, 3); R(P.white, 34, 11, 12, 3);
        mound(P.dim, 40, 56, 22); mound(P.dim, 150, 56, 28);
        R(P.green, 0, 50, PW, 46);
        for (let y = 54; y < PH; y++) { const w = 8 + Math.round((y - 54) * 1.7); R(P.dim, 104 - w, y, 2 * w, 1); }   // road
        for (let x = 0; x < 100; x += 18) mound(P.green, x, 56, 8, 1.2);                 // hedge
        for (let x = 150; x < 200; x += 18) mound(P.green, x, 56, 8, 1.2);
        R(P.cyan, 84, 80, 18, 2); R(P.cyan, 112, 72, 12, 2);                              // puddles
        R(P.white, 10, 56, 4, 24); R(P.white, 40, 56, 4, 24); R(P.white, 8, 62, 38, 3); R(P.white, 8, 72, 38, 3); // gate
        tri(P.cyan, 128, 40, 40, 14); disc(P.white, 128, 36, 5); tri(P.cyan, 128, 18, 17, 7); R(P.cyan, 120, 32, 16, 2);
        R(P.white, 124, 41, 8, 4); R(P.yel, 144, 30, 2, 52);                              // Wendle, beard, staff
      }

      if (L === 'cross') {
        R(P.dim, 0, 30, PW, 22); stars(10);
        R(P.green, 0, 50, PW, 46);
        for (let y = 52; y < PH; y++) { const t = (y - 52) / 44; R(P.dim, 96 - 4 - t * 90, y, 8 + t * 20, 1); R(P.dim, 96 - 4 + t * 90, y, 8 + t * 20, 1); R(P.dim, 96 - 6 - t * 10, y, 12 + t * 20, 1); }
        for (let y = 50; y < 70; y++) R(P.dim, 94 + (y - 50) * 0.2, y - 20, 6, 1);
        R(P.dim, 94, 18, 6, 62); R(P.white, 94, 18, 1, 62);
        R(P.yel, 56, 30, 38, 9); R(P.yel, 52, 32, 4, 5); R(P.yel, 49, 34, 3, 1);
        R(P.yel, 100, 42, 40, 9); R(P.yel, 140, 42, 4, 9); R(P.bg, 108, 45, 24, 1);
        R(P.yel, 66, 52, 28, 8); R(P.bg, 70, 55, 18, 1);
        R(P.yel, 100, 20, 30, 8); R(P.bg, 105, 23, 20, 1);
      }

      if (L === 'wood') {
        R(P.dim, 0, 0, PW, 18); stars(14); disc(P.yel, 20, 12, 6);
        R(P.dim, 0, 78, PW, 18);
        for (const x of [6, 40, 160, 182]) { R(P.dim, x, 28, 7, 52); disc(P.green, x + 3, 24, 15); R(P.bg, x + 3, 22, 1, 1); }
        R(P.dim, 118, 32, 26, 48); disc(P.green, 131, 26, 26); disc(P.bg, 131, 52, 7); R(P.bg, 124, 52, 14, 24);      // hollow oak
        R(P.green, 0, 78, PW, 18); for (let i = 0; i < 24; i++) R(P.dim, rnd() * PW, 80 + rnd() * 14, 2, 1);
        const wolf = (x, y, fed) => {
          if (!fed) { R(P.white, x, y, 14, 6); R(P.white, x + 1, y + 6, 2, 5); R(P.white, x + 11, y + 6, 2, 5); R(P.white, x + 12, y - 4, 7, 6); R(P.white, x + 13, y - 7, 2, 3); R(P.white, x + 17, y - 7, 2, 3); R(P.yel, x + 16, y - 2, 2, 2); R(P.white, x - 4, y + 1, 4, 2); }
          else { R(P.white, x, y + 4, 16, 6); R(P.white, x + 14, y + 6, 6, 5); R(P.white, x - 4, y + 6, 4, 2); zed(x + 6, y - 6); }
        };
        wolf(28, 66, S.f.fed); wolf(58, 70, S.f.fed); wolf(88, 64, S.f.fed);
      }

      if (L === 'river') {
        R(P.dim, 0, 20, PW, 26); stars(10); mound(P.dim, 150, 52, 20); mound(P.dim, 40, 52, 16);
        R(P.green, 0, 46, 54, 50); R(P.green, 138, 46, 54, 50);
        R(P.dim, 54, 50, 84, 46); for (let y = 54; y < PH; y += 6) for (let x = (y % 12 ? 0 : 6) + 54; x < 138; x += 12) R(P.cyan, x, y, 6, 1);
        R(P.dim, 42, 30, 10, 36); R(P.white, 42, 30, 10, 2); R(P.dim, 140, 30, 10, 36); R(P.white, 140, 30, 10, 2);
        if (S.f.bridge) { for (let x = 52; x <= 140; x++) { const sag = Math.round(10 * Math.sin((x - 52) / 88 * Math.PI)); R(P.yel, x, 36 + sag, 1, 2); if (x % 6 === 0) R(P.yel, x, 38 + sag, 2, 3); } }
        else { R(P.white, 42, 62, 6, 3); R(P.white, 144, 62, 6, 3); R(P.cyan, 90, 70, 4, 2); }
      }

      if (L === 'hills') {
        R(P.dim, 0, 10, PW, 40); stars(16); disc(P.yel, 30, 22, 7);
        mound(P.dim, 140, 56, 26, 2); mound(P.green, 30, 70, 26, 2.2); mound(P.green, 120, 80, 30, 2.4);
        R(P.green, 0, 72, PW, 24);
        mound(P.dim, 150, 76, 18, 1.4); R(P.bg, 142, 62, 16, 14); R(P.bg, 144, 58, 12, 4);            // cave mouth
        [[28, 68], [62, 72], [96, 66]].forEach(([x, y]) => { mound(P.dim, x, y, 13, 1.3); R(P.white, x - 6, y - 12, 5, 1); zed(x + 10, y - 22); });
        for (let i = 0; i < 40; i++) R(P.mag, rnd() * PW, 76 + rnd() * 18, 1, 2);
      }

      if (L === 'spring') {
        R(P.dim, 0, 0, PW, 40); mound(P.dim, 40, 46, 24, 2); mound(P.dim, 160, 46, 28, 2);
        R(P.green, 0, 70, PW, 26);
        mound(P.dim, 96, 76, 36, 1.2); R(P.white, 76, 50, 12, 2);
        R(P.cyan, 94, 56, 6, 18); disc(P.cyan, 97, 80, 10); R(P.cyan, 86, 76, 24, 6);               // spring and pool
        R(P.white, 92, 78, 6, 1);
        for (let i = 0; i < 46; i++) R(P.white, 50 + rnd() * 90, 40 + rnd() * 44, 1, 1);               // mist
        glow(97, 60, 40, P.cyan);
      }

      if (L === 'cave') {
        for (let x = 0; x < PW; x += 14) itri(P.dim, x + 7, 0, 10 + (x * 7 % 16), 6);               // stalactites
        for (let x = 4; x < PW; x += 19) tri(P.dim, x + 7, 80 - (x * 5 % 12), 14 + (x * 5 % 12), 7);
        R(P.dim, 0, 90, PW, 6);
        R(P.dim, 160, 40, 24, 50); R(P.bg, 164, 44, 16, 46); R(P.cyan, 168, 50, 8, 40);               // far gate glow
        glow(172, 66, 22, P.cyan);
        glow(54, 62, 52, P.yel);
        R(P.white, 52, 58, 5, 8); R(P.yel, 53, 60, 3, 4); R(P.dim, 50, 54, 9, 4);                    // lantern
        R(P.green, 40, 68, 8, 10); R(P.green, 43, 63, 3, 5);                                          // you (Pip)
      }

      if (L === 'gate') {
        R(P.dim, 26, 0, 140, PH);
        for (let y = 0; y < PH; y += 12) R(P.bg, 26, y, 140, 1);
        for (let x = 26; x < 166; x += 28) R(P.bg, x, 0, 1, PH);
        const open = !!S.f.riddle;
        if (open) { R(P.bg, 74, 40, 44, 56); R(P.yel, 78, 46, 36, 50); glow(96, 70, 40, P.yel); }
        R(P.white, 66, 12, 20, 14); R(P.white, 106, 12, 20, 14); R(P.bg, 74, 16, 6, 7); R(P.bg, 114, 16, 6, 7);   // eyes
        R(P.bg, 62, 8, 28, 3); R(P.bg, 102, 8, 28, 3); R(P.dim, 92, 22, 8, 16);                                       // brows, nose
        if (!open) { R(P.bg, 66, 52, 60, 14); for (let x = 68; x < 124; x += 8) { R(P.white, x, 52, 5, 4); R(P.white, x + 3, 62, 5, 4); } }
        else { R(P.bg, 66, 40, 60, 3); R(P.white, 66, 38, 60, 2); }
        R(P.yel, 12, 30, 5, 8); tri(P.mag, 14, 20, 10, 3); R(P.yel, 175, 30, 5, 8); tri(P.mag, 177, 20, 10, 3);  // torches
        glow(14, 28, 18, P.yel); glow(177, 28, 18, P.yel);
      }

      if (L === 'hall') {
        const fled = !!S.f.fled, dead = S.over && !S.win;
        R(P.dim, 0, 0, PW, 22); for (let x = 0; x < PW; x += 12) itri(P.dim, x + 6, 22, 8 + (x * 3 % 8), 6);
        if (fled) { disc(P.cyan, 150, 8, 14); stars(6); }
        mound(P.yel, 96, 96, 56, 1.9);
        for (let i = 0; i < 60; i++) { const x = 30 + rnd() * 132, y = 60 + rnd() * 34; R(rnd() < 0.5 ? P.white : P.dim, x, y, 2, 1); }
        for (let i = 0; i < 8; i++) R(P.yel, 20 + rnd() * 150, 80 + rnd() * 14, 5, 3);
        if (!fled) {
          for (const wx of [104, 134]) { tri(P.dim, wx, 22, 34, 16); tri(P.mag, wx, 28, 26, 11); R(P.bg, wx - 1, 30, 1, 22); } // wings
          mound(P.mag, 112, 84, 24, 1.5);                                                         // body
          for (let i = 0; i < 6; i++) R(P.mag, 142 + i * 5, 74 + i * 2, 12 - i * 2, 7 - (i > 3 ? 2 : 0));  // tail
          for (let i = 0; i < 7; i++) tri(P.white, 92 + i * 8, 54 + Math.abs(3 - i) * 2, 5, 2);          // back spikes
          for (let x = 80; x < 140; x += 5) R(P.bg, x, 72, 1, 10);                                // belly plates
          R(P.mag, 82, 52, 8, 22); R(P.mag, 56, 50, 28, 14); R(P.mag, 46, 56, 14, 9);             // neck, head, snout
          tri(P.white, 74, 44, 8, 2); tri(P.white, 66, 44, 8, 2);                                  // horns
          R(P.yel, 66, 53, 5, 4); R(P.bg, 68, 54, 1, 2);                                          // eye
          if (dead) { R(P.bg, 46, 60, 14, 4); for (let x = 44; x > 2; x--) { const h = 4 + Math.round((44 - x) * 0.55); R(x % 6 < 3 ? P.yel : P.white, x, 62 - h / 2, 1, h); R(P.mag, x, 62 - h / 2, 1, 2); R(P.mag, x, 62 + h / 2 - 2, 1, 2); } }
          else { R(P.bg, 47, 62, 12, 1); for (let i = 0; i < 5; i++) R(P.white, 44 - i * 2, 54 - i * 4, 3, 3); }
        } else { for (let i = 0; i < 10; i++) R(P.white, 40 + rnd() * 110, 30 + rnd() * 40, 1, 1); }
      }
    }

    function finish(win) {
      S.over = true; S.log = [];
      if (win) {
        S.score += 20; const bonus = Math.max(0, 80 - S.moves); S.score += bonus;
        say('You fill your pack with gold and stroll home. Old Wendle waves from the gate.');
        say('THE END. Treasure +20, speed bonus +' + bonus + '. FINAL SCORE: ' + S.score);
        A.hiSet('burglar', Math.max(A.hiGet('burglar'), S.score));
        S.win = true;
      } else {
        say('The dragon opens one yellow eye. FWOOOSH. You are toast.');
        say('THE END. FINAL SCORE: ' + S.score);
        A.hiSet('burglar', Math.max(A.hiGet('burglar'), S.score));
      }
    }

    function describe(r) { say(r.desc()); if (typed) say('EXITS: ' + r.exits().map(e => e[0]).join(', ')); }
    function go(to) { S.loc = to; S.moves++; S.log = []; describe(ROOMS[to]); render(); }
    function act(fn) { S.moves++; fn(); render(); }
    function tryExit(r, [dir, to, guard]) {
      const ok = guard ? guard() : true;
      if (ok === true || (ok && typeof ok !== 'string')) go(to); else { S.log = []; describe(r); say(ok); render(); }
    }

    // ---- typed commands (classic mode) ----
    const FILLER = new Set(['THE', 'A', 'AN', 'TO', 'AT', 'ON', 'WITH', 'INTO', 'OVER', 'MY', 'IT', 'SOME', 'OFF', 'ACROSS', 'AROUND', 'FROM', 'OF', 'AND', 'PLEASE', 'ALL']);
    const DIRS = { N:'NORTH', NORTH:'NORTH', S:'SOUTH', SOUTH:'SOUTH', E:'EAST', EAST:'EAST', W:'WEST', WEST:'WEST', IN:'IN', INSIDE:'IN', ENTER:'IN', OUT:'OUT', OUTSIDE:'OUT', LEAVE:'OUT' };
    const VERBS = {
      TAKE:'TAKE GET GRAB PICK STEAL PINCH COLLECT PACK', FEED:'FEED GIVE THROW OFFER TOSS USE',
      SEARCH:'SEARCH CHECK EXPLORE EXAMINE LOOK', TIE:'TIE BIND FASTEN ATTACH LASH THROW USE BUILD CROSS',
      FILL:'FILL SCOOP DIP COLLECT USE', POUR:'POUR THROW SPLASH TIP EMPTY USE DOUSE SOAK',
      TALK:'TALK SPEAK ASK GREET CHAT HELLO', ANSWER:'ANSWER SAY REPLY SPEAK TELL SHOUT'
    };
    const NOUNS = {
      BREAD:'LOAF', WOLVES:'WOLF DOGS PACK', OAK:'TREE HOLLOW LOG', ROPE:'BRIDGE COIL', FLASK:'WATER BOTTLE TIN',
      WATER:'FLASK COLD SPRING', DRAGON:'WYRM CINDERWYRM BEAST', TREASURE:'GOLD COINS HOARD LOOT', HOARD:'GOLD COINS TREASURE LOOT',
      WENDLE:'OLD MAN TRAVELLER TRAVELER', LANTERN:'LAMP LIGHT'
    };
    function sameVerb(word, canon) { return word === canon || (VERBS[canon] || '').split(' ').includes(word); }
    function nounMatch(words, noun) { return words.includes(noun) || (NOUNS[noun] || '').split(' ').some(n => words.includes(n)); }

    function typedCommand(raw) {
      const words = raw.toUpperCase().replace(/[^A-Z ]/g, ' ').split(/\s+/).filter(Boolean);
      if (!words.length) return;
      const r = ROOMS[S.loc], w0 = words[0];
      S.log = ['> ' + raw.toUpperCase()];
      // movement
      let dir = null;
      if (words.length === 1 && DIRS[w0]) dir = DIRS[w0];
      else if (['GO', 'WALK', 'RUN', 'MOVE', 'HEAD', 'TRAVEL', 'CLIMB'].includes(w0) && DIRS[words[1]]) dir = DIRS[words[1]];
      if (dir) {
        const ex = r.exits().find(e => e[0] === dir);
        if (!ex) { say('You cannot go that way.'); return render(); }
        return tryExit(r, ex);
      }
      if (['LOOK', 'L'].includes(w0) && words.length === 1) { describe(r); return render(); }
      if (['I', 'INV', 'INVENTORY', 'CARRYING'].includes(w0)) { say('You are carrying: ' + (S.inv.length ? S.inv.join(', ').toUpperCase() : 'nothing') + '.'); return render(); }
      if (w0 === 'HELP' || w0 === '?') { say('Type short commands: GO EAST (or just E), TAKE BREAD, USE ROPE, FEED WOLVES, SAY something, TALK TO someone, LOOK, INVENTORY. Read the description closely: the clues are in it.'); return render(); }
      const nouns = words.slice(1).filter(w => !FILLER.has(w));
      // the talking gate: answer by speaking
      if (S.loc === 'gate' && !S.f.riddle && VERBS.ANSWER.split(' ').includes(w0)) {
        S.moves++;
        if (!nouns.length) say('"Well? What am I?" asks the gate.');
        else if (nouns.includes('CLOCK')) { S.f.riddle = 1; pts(15, '"CORRECT," grumbles the gate, and creaks open.'); }
        else say('"WRONG," booms the gate. "Try again."');
        return render();
      }
      // object actions
      const cands = r.acts().filter(Boolean).filter(a => sameVerb(w0, a[0].split(' ')[0]));
      const keys = a => a[0].split(' ').slice(1).filter(w => !FILLER.has(w));
      const pick = nouns.length ? cands.find(a => keys(a).some(n => nounMatch(nouns, n))) : (cands.length === 1 ? cands[0] : null);
      if (pick) return act(pick[1]);
      if (cands.length && !nouns.length) { say(w0.charAt(0) + w0.slice(1).toLowerCase() + ' what?'); return render(); }
      if (['LOOK', 'L', 'EXAMINE', 'X'].includes(w0)) { describe(r); return render(); }
      if (w0 === 'USE' && nouns.length) { say(has(nouns[0].toLowerCase()) ? 'That does nothing useful here.' : 'You are not carrying that.'); return render(); }
      if (Object.keys(VERBS).some(k => sameVerb(w0, k))) { say('You cannot do that here, or not yet.'); return render(); }
      say('I do not understand that. Type HELP if you are stuck.');
      render();
    }

    function btn(label, fn, cls) {
      const b = document.createElement('button'); b.type = 'button'; b.textContent = label; if (cls) b.className = cls;
      b.onclick = fn; return b;
    }

    function render() {
      const r = ROOMS[S.loc];
      el.innerHTML = `<div class="advtop"><b>${S.over ? 'THE END' : r.name}</b><span>SCORE ${S.score} &nbsp; MOVES ${S.moves}</span></div>
        <canvas id="advpic" width="192" height="96"></canvas>
        <div id="advtext"></div>
        <div class="advinv">CARRYING: ${S.inv.length ? S.inv.join(', ').toUpperCase() : 'NOTHING'}</div>
        <div id="advbtns"></div>`;
      persist();
      paint(el.querySelector('#advpic'));
      const t = el.querySelector('#advtext'), bx = el.querySelector('#advbtns');
      t.innerHTML = S.log.map(x => `<p>${x.replace(/</g, '&lt;')}</p>`).join('');
      t.scrollTop = t.scrollHeight;
      if (S.over) {
        if (window.League && S.score > 0) bx.appendChild(btn('SAVE TO LEAGUE', () => League.show('little-burglar', 'THE BOBBIT LEAGUE', S.score), 'hi'));
        bx.appendChild(btn('PLAY AGAIN', () => { el.innerHTML = ''; mount(el); }));
        return;
      }
      let sure = false;
      const newGame = () => {
        const nb = btn('NEW GAME', () => {
          if (!sure) { sure = true; nb.textContent = 'SURE? TAP AGAIN'; return; }
          try { localStorage.removeItem(KEY); } catch (e) {}
          el.innerHTML = ''; mount(el);
        }, 'look');
        return nb;
      };
      if (typed) {
        const form = document.createElement('form'); form.className = 'advform'; form.autocomplete = 'off';
        form.innerHTML = '<input id="advin" type="text" enterkeyhint="go" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="TYPE A COMMAND..."><button type="submit">GO</button>';
        form.onsubmit = e => { e.preventDefault(); const v = form.querySelector('input').value; if (v.trim()) { typedCommand(v); const n = el.querySelector('#advin'); if (n) n.focus(); } };
        bx.appendChild(form);
        bx.appendChild(btn('EASY MODE (BUTTONS)', () => { typed = false; try { localStorage.setItem(MODE, 'easy'); } catch (e) {} S.log = []; describe(r); render(); }, 'look'));
        bx.appendChild(newGame());
        return;
      }
      if (S.riddle) {
        [['A CLOCK', true], ['A RIVER', false], ['A MOUNTAIN', false]].forEach(([l, ok]) => bx.appendChild(btn(l, () => {
          S.moves++;
          if (ok) { S.riddle = false; S.f.riddle = 1; pts(15, '"CORRECT," grumbles the gate, and creaks open.'); } else say('"WRONG," booms the gate. "Try again."');
          render();
        })));
        return;
      }
      for (const ex of r.exits()) bx.appendChild(btn('GO ' + ex[0], () => tryExit(r, ex)));
      for (const a of r.acts()) if (a) bx.appendChild(btn(a[0], () => act(a[1]), 'act'));
      bx.appendChild(btn('LOOK', () => { S.log = []; describe(r); render(); }, 'look'));
      bx.appendChild(btn('TYPE MODE (CLASSIC)', () => { typed = true; try { localStorage.setItem(MODE, 'type'); } catch (e) {} S.log = []; describe(r); render(); }, 'look'));
      bx.appendChild(newGame());
    }

    if (resumed) { S.log = ['Welcome back! Your adventure was saved.']; describe(ROOMS[S.loc]); }
    else {
      describe(ROOMS.burrow);
      say('Quest: help Old Wendle by taking back the dragon\'s stolen treasure. Type commands like GO EAST, TAKE BREAD or USE ROPE (HELP lists them). Progress saves automatically.');
    }
    render();
  }

  A.games.push({ id:'burglar', lb:'little-burglar', name:'THE BOBBIT', tag:'TEXT QUEST', group:'ADVENTURE', dom:true, mount });
})();
