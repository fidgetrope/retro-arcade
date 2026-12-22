# Frostmarch design notes

A turn-based strategy game in the spirit of the 1980s classics, with its own world, map and art.
All the code is in `js/frostmarch.js`.

## Where it stands

1. **The landscape** (built): walk the land, look in eight directions, see the map.
2. **The quest** (not started): days and nights, travel time by terrain, finding and recruiting lords, the Pale Queen's chill.
3. **The war** (not started): armies, enemy movement, battles.

## The look

- Fine blue line on white. No solid shading blocks, only a few gentle lines.
- Clean open ground, with no tufts, speckles or fields, so armies will read clearly.
- Buildings are mirror-symmetrical and simple.
- A low viewpoint. Tall woods that hide the view are intended.
- Broadleaf trees, thatched English hamlets, rounded hills and craggy fells.
- Rare windswept hawthorn clumps, all bowed by the same west wind, and lone yews.

## The two views

- Classic: 224 by 256, for a phone held upright.
- Wide (the WIDE button, phone on its side): the same drawings three times as fine, a broader outlook and small see-through keys.
- Anything drawn should work at both sizes: `drawView` takes the width and the fineness.

## The map

- 64 by 64 leagues. The ice barrier runs across the north with three hidden ways through.
- Mostly open ground. Long, narrow ranges with broad corridors between them.
- A few big solid woods and large meres.
- A few tangled corners where it is easy to lose your way.
- Names draw on English trees and moorland plants.

## Changing it

- `PLACES`, `REGIONS` and `buildMap()` hold the land; `ART` holds the drawings.
- After a map change, check that every place can be reached and that each breach leads to the citadel.
- Raise the `?v=` number in `index.html` so phones pick up the new files.
- Earlier versions are in the git history. The last map before the roomier layout is commit `d5a3e31`.
