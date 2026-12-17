// Lore unlock tracking for the quest book (STORY-B).
// RR.LORE[id].unlock may be either form:
//   {event: 'legendary:taken', match: {id: 'brisingr'}}  -> handled here: unlocks when that bus event fires with a matching payload
//   {quest | boss | legendary | secret | always}          -> handled by RR.Lore (src/systems/quests.js)
// Event unlocks go through RR.Lore.unlock when it exists (one store, one toast); otherwise they are kept in
// RR.ns('lore', {unlocked: {}}) and toast "New lore: <title>".
//   RR.QuestBookLore.isUnlocked(id) -> bool (either store)
(() => {
  const own = () => RR.ns('lore', { unlocked: {} });

  // Every key of `match` must equal the payload's value (dotted paths allowed: 'enemy.type'); arrays mean "any of".
  const get = (o, p) => String(p).split('.').reduce((v, k) => (v == null ? v : v[k]), o);
  const matches = (match, payload) => !match || Object.entries(match).every(([k, want]) => {
    const v = get(payload, k);
    return Array.isArray(want) ? want.includes(v) : v === want;
  });

  const L = {
    isUnlocked(id) { return !!(RR.Lore?.unlocked?.(id) || own().unlocked[id]); },
    unlock(id) {
      const l = RR.LORE?.[id];
      if (!l || this.isUnlocked(id)) return false;
      if (RR.Lore?.unlock) return RR.Lore.unlock(id);
      own().unlocked[id] = true;
      RR.bus.emit('toast', { text: `New lore: ${l.title || id}`, color: RR.UIKit?.colors?.goldHi, icon: 'questbook/quill' });
      RR.bus.emit('lore:unlocked', { id });
      return true;
    },
    // (Re)subscribes one listener per distinct event named by RR.LORE. Safe to call again after data changes.
    wire() {
      (this.subs || []).forEach(([ev, fn]) => RR.bus.off(ev, fn));
      this.subs = [];
      const byEvent = {};
      Object.entries(RR.LORE || {}).forEach(([id, l]) => {
        const ev = l?.unlock?.event;
        if (ev) (byEvent[ev] = byEvent[ev] || []).push(id);
      });
      Object.entries(byEvent).forEach(([ev, ids]) => {
        const fn = (payload = {}) => ids.forEach((id) => { if (matches(RR.LORE[id]?.unlock?.match, payload)) this.unlock(id); });
        RR.bus.on(ev, fn);
        this.subs.push([ev, fn]);
      });
    },
  };
  RR.QuestBookLore = L;
  L.wire();
  // Data files may still be filling RR.LORE in late (or a test may swap it): rewire when a game starts.
  ['game:new', 'game:loaded'].forEach((ev) => RR.bus.on(ev, () => L.wire()));
})();
