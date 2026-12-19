# RETRO ARCADE

Tiny 80s-style arcade in plain HTML/JS. No build step, no dependencies. Works on phones (touch buttons) and desktop (arrows/A-D + space, Esc = menu).

## Games
- **Space Invaders** - shields, UFO, waves, hi-score saved on the device
- Astro Wars, Asteroids, Breakout - coming soon

## Adding a game
1. Create `js/yourgame.js` and push `{ id, name, tag, make }` onto `Arcade.games`. `make()` returns `{ update(dt), draw(ctx) }` on a 224x256 canvas.
2. Add a `<script>` tag for it in `index.html` (before `menu.js`).
3. Remove its name from the `SOON` list in `js/menu.js`.

Shared helpers (palette, pixel font, sprites, input, sound, hi-scores) live in `js/arcade.js`.
