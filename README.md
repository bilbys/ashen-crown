# Ashen Crown

A pixel-art dark fantasy open-world action RPG that runs from **one HTML file**, with no install and no internet.

Download it from the [latest release](https://github.com/bilbys/ashen-crown/releases/latest). New to the game? Read the **[full guide](GUIDE.md)**: every feature, step by step.

## What's in it
- One large round land of 12 regions that run into each other, from the town of Hollowmere to the Pale Wood, the Hollow Sea, the Wyrmspine and the Drowned City out in the bay
- 8 dungeons, including the Endless Crypt, plus the Underworld, the Green Pit and the three lands of the Empyrean. Every building, dungeon and realm has its own map (M), charted as you walk it
- A four-act story, side quests built around named foes and small stories (and one occult errand for Old Nettle that ends in another realm), and legendary blades to earn (swords, and three legendary daggers carried by bosses)
- Part two, the Underworld: a portal opens in Hollowmere when the story ends. Below lies one great land of three biomes: the Cinder Shelf with Emberwick, the town of the dead (and a secret questline), the Bone Orchard with Maur the Gaoler, and the Black Sun with Vael
- Part three, the Empyrean: after Vael a column of light climbs to the Hanging Isles, the Storm Citadel and the Sun Throne, with wind, open edges, lightning and the last boss of the game
- A living title screen, and a character creator on two screens: first your look (five races), then your background (six illustrated cards) and one of four difficulties: Pilgrim, Ashen, Hollowed and Crownless
- Your own camp in Hollowmere: Maren's first errand sends you to clear a ruined glade outside the west gate and light a fire; then finish tasks (no gold) to raise a stash, forge, alembic, garden, trophy rack and tents
- A living world: ash storms, blood moons, a wandering merchant, and a bounty board in Reeve's Hall
- Swords, spears, warhammers and daggers, each with its own combo, and an off hand for a shield (block), a lantern (light), a second dagger (dual wielding) or one of three legendary bows (draw and loose)
- Hollowmere, the starting town: Lantern Square hung with lanterns outside the tavern, and Lower Hollowmere past the south gate
- Levels up to 100 and skills (with a Weapon Mastery page), crafting, companions, reputation, fishing, a bestiary and New Game+. Foes are as strong as the land they live in, never as your level. Every boss has its own rhythm (duelist, brute, hunter, tide or frenzy) and quickens as it weakens

## Play
Open the HTML file in Chrome or Edge (double-click it). To play on another computer, copy only that file.

- **Move:** WASD or the arrow keys. **Attack:** left mouse button for light attacks; hold the right button for a heavy attack (or to block, with a shield in the off hand, or to draw and loose an arrow, with a bow). **Roll:** Space. Spent rolls come back one at a time, about a second each; gear with Extra Rolls lets you chain several in a row (the marks beside the stamina bar show how many are ready).
- **E** interacts: talk, enter buildings, rest, search. **I** opens the inventory and **1–4** use the hotbar.
- **Satchel:** items stack to 50. **Q / E** switch category, **Sort** tidies up by type, rarity, value or newest, **F** locks an item (never sold or dropped), **X** marks junk and **S** splits a stack. Drag an item onto the **Trash** slot (or press **Del** over it) and it is gone at once; locked items, quest items and legendaries refuse. Every vendor sells extra slots (30 up to 60) and buys all your junk with one click. In shops, hold **Shift** to buy five or sell a whole stack.
- **Q / R** cast your relic spells (21 of them). With the Stormcaller's Rod, each left click calls lightning down where you click. **M** opens the Atlas (a red dashed line shows the way to your tracked quest), **J** opens the quest book (pick one quest to track), **K** opens skills, **F** tells your companion to follow or hold, and **Esc** opens the pause menu.
- **Keys can be changed:** Esc > Settings, click a key under Controls and press the new one (**Reset keys** puts them back). **T** hides or shows the quest tracker.
- **Atlas pin:** right-click the Atlas to drop a pin; a gold dashed line leads to it, and it goes away when you get there. Right-click the pin to remove it.
- Gold flies to you from a few steps away; items wait to be picked up. The game saves often, and a small "Saved" mark shows it.
- **Admin menu:** the small seal at the bottom left of the title screen asks for a password. Once it is on, **F8** or **`** opens the menu in the game (arrow keys, Enter and Backspace, or the mouse). It stays on after you close and reopen the game, until you turn it off from the seal. Besides cheats, items and travel it has pages for the story and both new lands, quests (start, skip or finish any), events, bounties and world bosses, the camp, and testing aids: hitboxes, an info line (FPS, place, tile), middle-click to move, copy your position, reload the area and an error log.
- **In the Underworld:** your torment rises while you are down there, and at the top the Pit sends hunters. Blue ward fires, the bonfire and kills calm it. Glowing cracks blow fire a second later, and they burn foes too.
- **In the Empyrean:** you can step off the edge of an isle (a fall costs health and puts you back on firm stone); a roll carries you over small gaps. Gusts of wind push you; hold block with a shield to stand firm. In the citadel, lightning strikes the brass rods.
- **Health, stamina and roll marks** sit at the top left. **The dock** at the bottom holds your hotbar and spells, with the XP line along its top; each key is on the tab under its slot.
- If it stutters, turn on **Low effects** in the settings.
- `?editor` opens the map editor: `AshenCrown.html?editor` (see below)
- `?drafts` plays the world with your unsaved editor changes
- `?debug` shows FPS and collision boxes: `AshenCrown.html?debug`
- `?canvas` forces the non-WebGL renderer, for very old or locked-down laptops.

## Edit
- **Art:** PNGs in `assets/` (see `assets/README.md`). Edit them in Paint.NET.
- **Map:** the ASCII maps in `src/world/regions/`. Each region is 48×32 characters, each character is one tile, and the legend is in `src/world/tiles.js`. `src/world/realm.js` places the regions in the round world (`ORIGINS`, spread out by `SPREAD` so every region has more wild land of its own), joins them with roads (`ROADS`) and grows the open land between them. Keep the gates open: columns 22–25 on the north and south edges, rows 14–17 on the west and east edges.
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
- `dist/`: the built game
