# UI art (`assets/ui/`)

Every PNG here can be edited in Paint.NET. Save it, run `build.bat`, and reload the game.

`node tools/make-ui-art.js` recreates any of these files that are **missing**, so it never overwrites your edits. `--force` regenerates all of them and does overwrite your edits.

## Fonts
| File | Grid cell | Used for |
|---|---|---|
| `font.png` | 6×9 | body text (capitals in rows 0–6 of the cell, descenders in rows 7–8) |
| `font_small.png` | 4×6 | labels, key hints, numbers |
| `font_title.png` | 10×14 | banners, headings, the death screen |

- Each font is a grid of **16 columns × 7 rows**:
  - Rows 1–6 hold ASCII characters 32–127 in order: space `! " # … 0–9 … A–Z … a–z … ~`.
  - Row 7 holds the extra symbols `▲ ▼ • ◆ → ← ↑ ↓ ✦ ♥`.
- Draw glyphs in **white** on a transparent background. The game recolours them and adds the shadow or outline itself. Grey pixels come out as darker shades of the text colour.
- Glyphs can sit anywhere in their cell. The game trims empty columns, so text is proportional.
- If a lowercase cell is empty, that letter falls back to its capital. The title font has capitals only, so it uses this. Draw lowercase letters there if you want them.

## 9-slice frames
The game cuts each of these images into a **3×3 grid of equal parts**:
- the 4 corners are kept as they are,
- the edges and the centre are **tiled** (repeated, never stretched).

So one small PNG can make a panel of any size. If you resize one, keep its width and height divisible by 3.

| File | Size | Use |
|---|---|---|
| `panel_iron.png` | 48×48 | standard panels (iron, rivets, gold corners) |
| `panel_gold.png` | 48×48 | legendary tooltips |
| `panel_parchment.png` | 48×48 | dialogue and notes (use dark ink text) |
| `panel_pill.png` | 12×12 | prompts, toasts, the hotbar plate |
| `button.png`, `button_hover.png`, `button_down.png` | 18×18 | buttons |
| `keycap.png` | 12×12 | key glyphs like `[E]` and `[Esc]` |
| `rule.png` | 24×5 | thin gold divider |

### Bar frames
Bar frames are 9-slices too. The coloured fill is drawn **behind** the frame, inside these insets (left, right, top, bottom, in pixels). If you change where the frame's window is, update `BAR_INSETS` in `src/ui/kit.js` to match.
| File | Size | Fill insets (l, r, t, b) |
|---|---|---|
| `bar_frame.png` | 48×12 | 3, 7, 4, 4 |
| `bar_frame_small.png` | 48×9 | 3, 5, 3, 3 |
| `boss_frame.png` | 60×15 | 12, 12, 5, 5 |

## Fixed-size images
| File | Use |
|---|---|
| `slot.png`, `slot_hover.png` (20×20) | inventory and hotbar slots |
| `medallion.png` (30×30) | the player portrait ring on the HUD (portrait drawn in its centre) |
| `minimap_frame.png` (72×72) | unused since v0.4 (the HUD minimap was replaced by the Atlas) |
| `portrait_frame.png` (36×36) | NPC portrait frame (32×32 window at 2,2) |
| `ornament.png` | the gold flourish under banners and headings |
| `logo.png` | the title-screen logo |
| `glow.png` | ember glow behind the logo and around bonfires (drawn additively) |
| `cursor.png`, `cursor_hand.png` | mouse cursors. The hotspot is the top-left tip (the hand's is the fingertip at 2,1). |
| `icon_*.png`, `arrow.png`, `toggle_*.png`, `slider_knob.png` | small icons |

## Atlas (`assets/ui/atlas/`)
The Atlas (M) draws the world map at runtime from the region tiles, using these pieces. **Ink-art rule:** in `glyphs`, `compass` and `cartouche`, light pixels (brightness above about 170 out of 255) become the parchment underneath, so a glyph hides what is behind it. Every other pixel is drawn in its own colour, so you can ink in any colour.
| File | Use |
|---|---|
| `parchment.png` (96×96, tileable) | the paper. Stains, folds, burnt edges and age are added on top in code. |
| `table.png` (64×64, tileable) | the dark wooden table behind the map |
| `glyphs.png` (8×3 cells of 16×16) | ink glyphs, each standing on its bottom centre. Row 1: 3 big, 3 medium and 2 small mountains. Row 2: 2 round trees, 2 pines, 2 dead trees, reeds, a grass tuft. Row 3: grave, bones, crypt door, altar star, standing stone, wave, house, ruin. |
| `compass.png` | the compass rose (bottom right of the sheet) |
| `cartouche.png` | the title scroll (top left). The title text is written on it in code. |
| `marker_player.png`, `marker_place.png`, `marker_quest.png` | map markers |
| `font_script.png` (9×9 cells), `font_script_title.png` (13×14 cells) | slanted ink lettering for names, in the same 16×7 grid as the other fonts |
