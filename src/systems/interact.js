// Interaction system: anything the player can use with E (bonfire, NPC, chest, shrine, door...).
//
//   RR.Interact.add(scene, target, { label: 'Rest', range: 22, onUse: (scene) => {...}, enabled: () => true })
//   RR.Interact.remove(target)
//
// The nearest enabled target in range is "focused". The UI listens to:
//   RR.bus 'interact:focus'  (payload: { label, target })   -> show "[E] Rest" above target.x/target.y
//   RR.bus 'interact:blur'                                 -> hide it
RR.Interact = {
  list: [],
  focused: null,
  locked: false, // set true while a dialogue/menu is open

  add(scene, target, opts) {
    const entry = { scene, target, range: 22, enabled: () => true, ...opts };
    this.list.push(entry);
    if (target.once) target.once('destroy', () => this.remove(target));
    return entry;
  },

  remove(target) {
    this.list = this.list.filter((e) => e.target !== target);
    if (this.focused && this.focused.target === target) this.setFocus(null);
  },

  labelOf(entry) { return typeof entry.label === 'function' ? entry.label() : entry.label; },

  setFocus(entry) {
    const label = entry ? this.labelOf(entry) : null;
    // Re-emit when the same target's label changes (e.g. "Sealed" -> "Take").
    if (entry === this.focused && label === this.focusedLabel) return;
    this.focused = entry;
    this.focusedLabel = label;
    if (entry) RR.bus.emit('interact:focus', { label, target: entry.target });
    else RR.bus.emit('interact:blur');
  },

  update(scene, player) {
    let best = null, bestD = Infinity;
    if (!this.locked && player && player.active && player.state !== 'dead') {
      for (const e of this.list) {
        if (e.scene !== scene || !e.target.active) continue;
        const dx = e.target.x - player.x, dy = e.target.y - player.y; // far ones are out before anything is asked of them
        if (dx > e.range || dx < -e.range || dy > e.range || dy < -e.range) continue;
        const d = Math.sqrt(dx * dx + dy * dy);
        if (d < e.range && d < bestD && e.enabled()) { best = e; bestD = d; }
      }
    }
    this.setFocus(best);
  },

  use(scene) {
    if (this.locked || !this.focused || scene.player?.state === 'dead') return;
    const e = this.focused;
    const label = this.focusedLabel;
    this.setFocus(null); // hides the prompt; re-evaluated next frame (label may change)
    e.onUse(scene, e.target);
    RR.bus.emit('interact:use', { label, target: e.target });
  },

  clearScene(scene) {
    this.list = this.list.filter((e) => e.scene !== scene);
    this.setFocus(null);
  },
};

// World plugin: E key uses the focused target.
RR.addWorldPlugin({
  name: 'interact',
  create(scene) {
    RR.Keys.on(scene, 'interact', () => RR.Interact.use(scene));
    scene.events.once('shutdown', () => RR.Interact.clearScene(scene));
  },
  update(scene) { RR.Interact.update(scene, scene.player); },
});
