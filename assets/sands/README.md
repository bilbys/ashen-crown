# Hollow Sea and Endless Crypt art: how to repaint it in Paint.NET

Keep each image at its size, save it under the same name, then run build.bat. `node tools/make-sands-art.js` only creates missing files.

| Files | Size | Layout |
|---|---|---|
| `sand_husk_*` `dune_burrower_*` `ash_djinn_*` | 96x24 | 4 frames of 24x24, facing right. `_idle`, `_walk`, `_attack` (frames 1-2 wind up, 3-4 strike) |
| `crypt_warden_*` | 128x32 | the same, 32x32 frames |
| `<name>_idle` of the camp's people | 32x16 | 2 frames of 16x16 |
| `portrait_*` | 32x32 | picture in the talk window |
| `tent_*` | 96x88, 80x76, 80x74 | a whole tent; its door must stay at the bottom, where it is now |
| `cookfire`, `pack_beast` | 64x16, 64x32 | 4 frames of 16x16; 2 frames of 32x32 |
| `crypt_walls`, `crypt_floor`, `crypt_pillar` | see assets/dungeon/README.md | same layout as a dungeon's walls.png, floor.png and pillar.png |
| `dunestalker_*`, `grave_seal`, `caravan_ledger`, `water_skin`, `spiced_water` | 16x16 | item icons |
| `urn`, `reliquary`, `reliquary_open`, `cairn`, `crypt_down`, `crypt_leave` | one image each | things in the crypt and the desert |

Ground tiles: `assets/tiles/hollow_sea/`. Scenery: `assets/decor/hollow_sea/`. Cliffs: `assets/cliffs/rock_hollow_sea.png` and `wall_hollow_sea.png`.
