# Cliffs, walls and the keep

These sheets make solid rock and stone walls look raised in the overworld. Open one in Paint.NET, repaint it, save, and run `build.bat`. Keep the size (256 x 88) and the transparent parts.

`_TEMPLATE.png` shows the layout in flat colours: green = top of the high ground, brown = front face, yellow = the open edge, dark = leave empty.

## Files
| File | Used for |
|---|---|
| `rock_<region>.png` | cliffs and mountains in that region |
| `wall_<region>.png` | ruined and built stone walls in that region |
| `keep_wall.png` | Blackspire Keep |
| `rock.png`, `wall.png` | fallback when a region has no sheet of its own |
| `shadow.png` | shadows on the ground (64 x 24): below a cliff, right of a cliff, the diagonal corner, spare |
| `cracks.png` | the cracks on a breakable wall (16 x 16) |

## Adding a region
Add these two PNGs. The name must match the region id in `src/world/regions/` exactly, and no code change is needed. Until a file exists, the region uses `rock.png` or `wall.png`.

| Region id | Rock and cliffs (256 x 88) | Walls (256 x 88) |
|---|---|---|
| `pale_wood` | `rock_pale_wood.png` | `wall_pale_wood.png` |
| `wyrmspine` | `rock_wyrmspine.png` | `wall_wyrmspine.png` |
| `hollow_sea` | `rock_hollow_sea.png` | `wall_hollow_sea.png` |
| `drowned_city` | `rock_drowned_city.png` | `wall_drowned_city.png` |

Start from a copy of `rock.png` or `wall.png`. Or add a line of colours at the end of `ROCK` or `WALL` in `tools/make-cliff-art.js` and run it.

Only map tiles whose art is `rock`, `wall`, `crypt_wall`, `keep_wall` or `roof` are raised.

## Layout of a sheet
**Rows 1-3 (y 0-71):** three variants of the same 16 pieces, picked at random per tile. Each piece is 16 wide and 24 tall: the lower 16 px sit on the map tile, the upper 8 px rise above it.

The column says which sides of the tile are open ground. Add the numbers: north 1, east 2, south 4, west 8.

| Column | Open sides | Shows |
|---|---|---|
| 0 | none | plain high ground (must tile with itself) |
| 1 | north | far rim |
| 2 | east | right edge |
| 3 | north, east | far right corner |
| 4 | south | full front face, 24 px tall |
| 5 | north, south | a wall one tile deep: 11 px top, 13 px face |
| 6 | east, south | front face, right end |
| 7 | north, east, south | right end of a thin wall |
| 8 | west | left edge |
| 9 | north, west | far left corner |
| 10 | east, west | a thin wall running up the screen |
| 11 | north, east, west | its far end |
| 12 | south, west | front face, left end |
| 13 | north, south, west | left end of a thin wall |
| 14 | east, south, west | near end of a wall running up the screen |
| 15 | all | a single rock |

In columns 0, 2, 8 and 10 the upper 8 px are not used.

**Row 4 (y 72-87):** 16 x 16 pieces.

| Cells | Piece |
|---|---|
| 0-5 | rubble at the foot of a cliff |
| 6-8 | low shelf along the foot: left end, middle, right end |
| 9 | spare |
| 10-12 | worn steps across a path: left end, middle, right end |
| 13-15 | small details on the high ground |

`tools/make-cliff-art.js` made these sheets. It skips files that already exist, so your edits are safe unless you run it with `--force`.
