# Music (optional)

No music is synthesized: each region has a generated ambient drone instead. To add music, drop a looping `.ogg` (or `.mp3`/`.wav`)
here **named after the region id**, then rebuild (`build.bat`). It fades in when the player enters that region and loops.

- `hollowmere.ogg`, `ashen_wood.ogg`, `bone_fields.ogg`, `frostfang.ogg`, `weeping_fen.ogg`
- `<dungeon id>.ogg` for one dungeon, or `dungeon.ogg` for every dungeon without its own track.

While music plays, the region drone is turned down but its wind and crackle stay. The Music slider in Settings controls the volume.
Keep files compressed (`.ogg` at ~96 kbps): they are embedded into the single HTML file.
