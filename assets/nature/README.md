# Nature art: how to repaint it in Paint.NET

Keep every sheet at its current size, save it as a PNG under the same name, then run `build.bat`.
`node tools/make-nature-art.js` only creates missing files, so your edits are safe. To get an original back, delete the PNG and run that command.

## water/
| File | Size | Layout |
|---|---|---|
| `sea` `surf` `lake` `fen` `cinder` `blight` `ice` | 384x64 | 6 animation frames of 64x64, side by side. Each frame must tile seamlessly on all four sides. No transparency. |
| `depth.png` | 48x28 | Tint by distance from the shore. Column 0 is the waterline, column 47 is 47 pixels out. Seven bands, each 4 px tall: sea, surf, lake, fen, cinder, blight, ice. Transparent means no tint. |
| `foam.png` | 32x42 | Foam by distance from the shore. Column 0 is the waterline. Each kind has 6 rows (one per animation frame), in the same order as `depth.png`. A pixel in column 3 becomes a foam line 3 px from the coast. |

Where each is used: `sea` and `surf` on the Sunken Coast, `lake` in Hollowmere and the Elder Downs, `fen` in the Weeping Fen, `cinder` in the Ashen Wood, `blight` in Blackspire, `ice` in Frostfang.

## trees/
Each type has 3 shapes: `dead`, `burnt`, `pine` (with snow), `willow` (Weeping Fen) and `blight` (Blackspire).
- `<type>_trunk.png`, 96x32: 3 frames of 32x32. The foot of the trunk is at the bottom centre of the frame.
- `<type>_canopy.png`, 144x48: 3 frames of 48x48. The bottom edge sits 12 px above the foot, so branches should run off the bottom centre to meet the trunk.

The canopy is drawn over the player and fades when someone walks under it. Trees are also mirrored at random.

## plants/
5 square frames, side by side: bent far left, bent left, upright, bent right, bent far right.
The roots stay at the bottom centre. Each sheet is 80x16 (16x16 frames), except `reed`, which is 120x24 (24x24 frames).

## scatter/
One strip per kind of ground, with 16x16 frames. Each frame is one detail, picked at random. To add details, make the strip wider in steps of 16.

## Single files
- `ring.png`, 120x24: 5 frames of the ripple around feet in shallow water.
- `light_streak.png`, 12x24: the white reflection under lights. The game colours it.
