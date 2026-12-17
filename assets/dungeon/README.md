# Dungeon and interior art

Everything here can be repainted in Paint.NET. Keep the image size, then run `build.bat`. `tools/make-dungeon-art.js` never overwrites a PNG that exists: delete one to get the original back.

All sheets are grids of 16x16 px cells. `_TEMPLATE.png` shows the grid: `walls.png` is the top 6 rows and `floor.png` is the bottom 6. The white tally in each cell is its column number (1 to 8).

## `<dungeon id>/walls.png` (8 x 6 cells)
| Row | Columns 1-4 | Columns 5-8 |
|---|---|---|
| 1 | wall top, plain | wall top with moss, ash or embers (1 in 6) |
| 2 | lit rims: north (spare), east, south, west | inner corners: NE (spare), SE, SW, NW (spare) |
| 3 | front face, upper half, 4 variants | overlays: outer edge left, right; inner shadow left, right |
| 4 | front face, lower half, 4 variants (matches the column above) | the same overlays for the lower half |
| 5 | raised top edge, bottom 8 px only | end left, end right (bottom 8 px); broken gap left, right |
| 6 | cracks on a face, cracks on a top, broken gap top, bottom | spare |

## `<dungeon id>/floor.png` (8 x 6 cells)
| Row | Columns 1-4 | Columns 5-8 |
|---|---|---|
| 1 | plain floor | cracked x3, missing slab |
| 2 | worn path (overlay) | grate, drain, stain, rubble |
| 3 | carpet x2, stained, torn | carpet border: left, right, top, bottom |
| 4 | shallow water | stone lip: left, right, top, bottom |
| 5 | deep water (the animated water covers it) | shadows: under a wall, right of a wall, left of a wall; spare |
| 6 | channel edge: arms north, east, south, west | channel water: the same arms |

## Other files
- `<dungeon id>/pillar.png`: two pillars, 16x40 each. `pew.png`: left end, middle, right end, single, 16x24 each (bunks in the keep).
- `props/`: things on the walls (16x32), boss room pieces, and flat floor seals.
- `light/`: the light a window throws on the floor. `window.png` is white; the game colours it by the time of day.
- `interior/trim.png` (8 x 4 cells):
  - Rows 1 (timber) and 2 (stone): skirting, post left, post right, beam, rims south, west, east, raised top of the near wall.
  - Row 3: plank wear x3, stone crack, stone patch, shadows under, right of and left of a wall.
  - Row 4: rug border left, right, top, bottom, worn rug, 3 spare.
- `interior/mote.png`: one speck of dust.

A new dungeon gets this look once `assets/dungeon/<its id>/walls.png` and `floor.png` exist. These sheets cover the tiles in `assets/tiles/` for dungeon floors and walls. What hangs on the walls is listed per dungeon at the top of `src/world/dungeon_dressing.js`.
