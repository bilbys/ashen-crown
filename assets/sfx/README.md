# Sound effects (optional overrides)

Every sound in the game is synthesized by `src/systems/audio.js`, so this folder can stay empty.
To replace a sound with your own recording, drop a `.wav`, `.ogg` or `.mp3` here **named like the sound**, then rebuild (`build.bat`):

- `swing.wav` replaces the light attack whoosh, `hit_flesh.ogg` the flesh hit, and so on.
- Add variants with a number: `swing_1.wav`, `swing_2.wav`, `swing_3.wav`. One is picked at random each time.
- Keep files short and small (mono, 22–44 kHz). Everything is embedded into the single HTML file.

To hear every built-in sound, open the game with `?sfx` at the end of the address (for example `AshenCrown.html?sfx`) and click the buttons.

Sound names: swing, swing_heavy, hit_flesh, hit_bone, hit_metal, crit, roll, hurt, player_death, enemy_windup, death_enemy,
bonfire_kindle, pickup, pickup_gold, pickup_rare, legendary_sting, chest_open, potion_drink, equip, ui_hover, ui_click,
ui_open, ui_close, page_turn, quest_start, quest_complete, dialogue_tick, boss_roar, brisingr_ignite, blue_fire_loop,
freeze, shatter, lightning, soul_whoosh, shadow_bolt, ghoul_screech, wolf_howl, slime_squelch, bat_screech, footstep,
heartbeat, bell, drip, bubble, ember_pop, creak, pulse (the combat drum).
