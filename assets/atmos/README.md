# assets/atmos: light, shadow and weather art
Edit any PNG in Paint.NET and rebuild. `tools/make-atmos-art.js` never overwrites a file that exists.
A sheet whose width is an exact multiple of its height is read as an animation, so keep the sizes below.

| File | Size | Layout |
|---|---|---|
| shadow_soft | 24x9 | blob shadow under people, monsters and small props (stretched at dawn and dusk) |
| shadow_wide | 64x11 | shadow at the foot of buildings and wide props (stretched to their width) |
| pool_s, pool_m, pool_l | 44x34, 92x70, 148x112 | light on the ground; paint in white, the game tints it |
| cloud_shadow, fog_bank | 256x256 | must tile on all four sides |
| god_ray | 110x170 | white shaft falling to the lower left; mirrored at dusk |
| rain_far, rain_near, rain_storm | 2x7, 4x13, 9x16 | one raindrop streak each |
| rain_splash | 32x8 | 4 frames of 8x8 |
| puddle_ring | 60x12 | 5 frames of 12x12 |
| puddle_a, puddle_b | 26x11, 18x8 | puddles that fill up while it rains |
| snow_big, ash_big, ember_big | 3x3, 3x2, 3x2 | the nearer weather flakes (the far ones are in assets/fx) |

The shape of every light hole in the outdoor and dungeon darkness still comes from `assets/fx/light_mask.png`; the game dithers it.
