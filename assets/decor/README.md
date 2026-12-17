# Scenery decor and regional tiles

Repaint any PNG here in Paint.NET, keep its name, save it as a 32-bit PNG and run `build.bat`. The generator never overwrites a file that exists.

## Folders
| Folder | What is in it |
|---|---|
| `assets/decor/<region>/` | Props that stand or lie in one region: carts, banners, cairns, wrecks |
| `assets/tiles/<region>/` | 16x16 ground, walls and trees that replace `assets/tiles/<tile>.png` inside that region only |

Regions: `hollowmere`, `ashen_wood`, `elder_downs`, `weeping_fen`, `bone_fields`, `frostfang`, `sunken_coast`, `blackspire`.

## Painting decor
- Any size works. The background is transparent.
- **Standing props** (carts, columns, lamps): the bottom row of the picture is where the prop touches the ground, so leave no empty rows under it. They have a 1 px dark outline, with light from the top left.
- **Flat props** lie on the ground and have no outline. They are centred on their tile: `fallen_leaves`, `puddle`, `ash_drift`, `cinder_crack`, `fallen_beams`, `heather`, `sunken_slabs`, `rotten_planks`, `algae_mat`, `bone_litter`, `fallen_shields`, `snow_drift`, `wolf_tracks`, `seaweed`, `shells`, `tide_pool`, `red_vein`, `fallen_masonry`.
- Decor is never solid: the player walks past or through it.

## Painting tiles
- `<tile>.png` is the main picture and is used most. `<tile>_alt1.png`, `_alt2`... are mixed in at random so large areas do not repeat.
- Every picture must join itself and its variants at the edges. Change the middle freely, and keep the outer 2 pixels the same in all of them.
- To add a variant, save the next number (`_alt4`). To drop one, delete the file. Deleting the main picture and its variants brings back the shared tile.
- The soft borders between two grounds take their colours from these tiles; their shapes are in `assets/terrain/`.

## Moving or adding props
Each region file in `src/world/regions/` has a `decor` list:

    { key: 'decor/elder_downs/cairn', tx: 21, ty: 13 },
    { key: 'decor/elder_downs/heather', tx: 16, ty: 3, flat: true },

`tx` and `ty` count tiles from the top left of that region, starting at 0. A new PNG saved here can be used right away by its path. Keep props off roads, doors, chests and gates.

## Starting over
Delete a PNG and run `node tools/make-region-tiles.js` to get the generated one back.
