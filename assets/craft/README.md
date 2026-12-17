# assets/craft

Crafting art, editable in Paint.NET. Keep each file's size. `node tools/make-craft-art.js` only writes files that are missing.

- `materials/`, `gear/`, `brews/`: 16x16 item icons. The icon of a weapon in `gear/` is also what the player holds.
- `nodes/`: gathering nodes, 32x16: left 16x16 = ready to gather, right 16x16 = gathered.
- `station_forge.png`, `station_alchemy.png`: 32x32, standing on the bottom edge.
- `recipe_scroll.png` 16x16, `glint.png` 7x7 (the sparkle on a ready node).
