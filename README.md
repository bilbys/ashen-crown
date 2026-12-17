# Ashen Crown

A pixel-art dark fantasy open-world action RPG that runs from **one HTML file**, with no install and no internet.

## Play
Open `dist/AshenCrown.html` in Chrome or Edge (double-click it). To play on another computer, copy only that file.

- **Move:** WASD or the arrow keys. **Attack:** left mouse button for light attacks; hold the right button for a heavy attack. **Roll:** Space.
- **E** interacts: talk, enter buildings, rest, search. **I** opens the inventory and **1–4** use the hotbar.
- **Q / R** cast your relic spells. **M** opens the Atlas, **J** opens the quest book, and **Esc** opens the pause menu.
- `?editor` opens the map editor: `AshenCrown.html?editor` (see below)
- `?drafts` plays the world with your unsaved editor changes
- `?debug` shows FPS and collision boxes: `AshenCrown.html?debug`
- `?canvas` forces the non-WebGL renderer, for very old or locked-down laptops.

## Edit
- **Art:** PNGs in `assets/` (see `assets/README.md`). Edit them in Paint.NET.
- **Map:** the ASCII maps in `src/world/regions/`. Each region is 48×32 characters, each character is one tile, and the legend is in `src/world/tiles.js`. `src/world/world.js` sets which region sits where. Keep the gates open: columns 22–25 on the north and south edges, rows 14–17 on the west and east edges.
- **Map editor:** open `dist/AshenCrown.html?editor`.
  - Controls: left-drag paints, right-click picks a tile, F flood-fills, Ctrl+Z undoes, WASD pans, and the mouse wheel zooms.
  - Edits are saved as drafts in your browser. "Play with drafts" lets you test them.
  - **Export** downloads `region.js`. Put it into `src/world/regions/` (replacing the old file) and run `build.bat`.
- **Code:** `src/`. The load order is listed in `src/files.txt`. New files must be added there.

After any change, **double-click `build.bat`** to regenerate `dist/AshenCrown.html`.

## Folders
- `assets/`: editable art
- `src/`: game code (Phaser 3)
- `vendor/`: the Phaser library (inlined at build)
- `tools/`: `make-art.js` (placeholder art), `screenshot.js` (dev testing)
- `dist/`: the built game
