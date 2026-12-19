// THE LITTLE BURGLAR - an original tap-to-play text adventure in the spirit of 80s quest games.
// Own story, characters and text. Registers a DOM-based game with the arcade menu.
(() => {
  const A = Arcade;

  function mount(el) {
    const S = { loc:'burrow', inv:[], f:{}, score:0, moves:0, over:false, log:[], riddle:false };
    const has = i => S.inv.includes(i);
    const give = i => { if (!has(i)) S.inv.push(i); };
    const take = i => { S.inv = S.inv.filter(x => x !== i); };
    const say = t => S.log.push(t);
    const pts = (n, msg) => { S.score += n; say(msg + '  (+' + n + ')'); };

    const ROOMS = {
      burrow: {
        name:'THE ROUND BURROW',
        desc: () => 'Your round green door opens onto a snug hole in the hillside: a crackling fire, a singing kettle, shelves of jam. It is the nicest place in the world. So why does it feel a little too small today?',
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
        desc: () => S.f.riddle ? 'The stone face grins and its mouth swings wide, showing the way east.' : 'A gate carved like a grumpy face. "Answer my riddle, small thief, or turn back."',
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

    function go(to) { S.loc = to; S.moves++; S.log = []; say(ROOMS[to].desc()); render(); }
    function act(fn) { S.moves++; fn(); render(); }

    function btn(label, fn, cls) {
      const b = document.createElement('button'); b.type = 'button'; b.textContent = label; if (cls) b.className = cls;
      b.onclick = fn; return b;
    }

    function render() {
      const r = ROOMS[S.loc];
      el.innerHTML = `<div class="advtop"><b>${S.over ? 'THE END' : r.name}</b><span>SCORE ${S.score} &nbsp; MOVES ${S.moves}</span></div>
        <div id="advtext"></div>
        <div class="advinv">CARRYING: ${S.inv.length ? S.inv.join(', ').toUpperCase() : 'NOTHING'}</div>
        <div id="advbtns"></div>`;
      const t = el.querySelector('#advtext'), bx = el.querySelector('#advbtns');
      t.innerHTML = S.log.map(x => `<p>${x.replace(/</g, '&lt;')}</p>`).join('');
      t.scrollTop = t.scrollHeight;
      if (S.over) {
        if (window.League && S.score > 0) bx.appendChild(btn('SAVE TO LEAGUE', () => League.show('little-burglar', 'LITTLE BURGLAR LEAGUE', S.score), 'hi'));
        bx.appendChild(btn('PLAY AGAIN', () => { el.innerHTML = ''; mount(el); }));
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
      for (const [dir, to, guard] of r.exits()) {
        bx.appendChild(btn('GO ' + dir, () => {
          const ok = guard ? guard() : true;
          if (ok === true || (ok && typeof ok !== 'string')) go(to); else { S.log = [r.desc(), ok]; render(); }
        }));
      }
      for (const a of r.acts()) if (a) bx.appendChild(btn(a[0], () => act(a[1]), 'act'));
      bx.appendChild(btn('LOOK', () => { S.log = [r.desc()]; render(); }, 'look'));
    }

    say(ROOMS.burrow.desc());
    say('Quest: help Old Wendle by taking back the dragon\'s stolen treasure. Tap buttons to play.');
    render();
  }

  A.games.push({ id:'burglar', lb:'little-burglar', name:'THE LITTLE BURGLAR', tag:'TEXT QUEST', group:'ADVENTURE', dom:true, mount });
})();
