# assets/growth: skill tree, level and feat art

Made by `node tools/make-growth-art.js`, which only writes files that are missing. Edit any PNG in Paint.NET, then rebuild.

| File | Size | Use |
|---|---|---|
| `sky.png` | 480x270 | Background of the skill tree (K) |
| `perks/<perk id>.png` | 12x12 | One glyph per perk (ids in `src/data/skills.js`) |
| `star_<branch>.png` | 60x20 | Perk socket, 3 frames: out of reach, can be learned, learned |
| `capstone_<branch>.png` | 84x28 | The same 3 frames for the last star of a branch |
| `level_badge.png` | 17x11 | Plate behind the level number on the HUD |
| `feat_medal.png`, `feat_locked.png` | 16x16 | Earned and unearned feat |
