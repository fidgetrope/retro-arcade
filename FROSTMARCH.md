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
- Four kinds of stones: the great trilithons, small rings of boulders, great rings of tall slabs (after Brodgar), and causeways of paired pillars.

## Hallowed ground

Five places where stones, an old yew, hawthorns and a mere lie near together. They are meant to matter in the game,
with some magical or sacred quality still to be decided. For now they are only named as hallowed ground and ringed on the map.

## The two views

- Upright: laid out on 224 by 256, drawn three times as fine.
- Wide (the WIDE button, phone on its side): the same fineness, a broader outlook and small see-through keys.
- Anything drawn should work at both sizes: `drawView` takes the width and the fineness.

## The map

- 90 by 90 leagues (experimental): the first 64-league map with newer country west, east and south. The ice barrier runs across the north with three hidden ways through.
- Mostly open ground. Long, narrow ranges with broad corridors between them.
- A few big solid woods and large meres.
- A few tangled corners where it is easy to lose your way.
- Names draw on English trees and moorland plants.

## Ideas to work through next

- A hand-sketched map may replace or extend this one.
- Characters, armies and an opposing side.

## Changing it

- `FIRST`, `PLACES`, `REGIONS`, `WAYS`, `SACRED` and `buildMap()` hold the land; `ART`, `RINGS` and `monolith()` hold the drawings.
- After a map change, check that every place can be reached and that each breach leads to the citadel.
- Raise the `?v=` number in `index.html` so phones pick up the new files.
- Earlier versions are in the git history. The last map before the roomier layout is commit `d5a3e31`.
