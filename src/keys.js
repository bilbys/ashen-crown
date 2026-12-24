// RR.Keys: the rebindable game keys (Settings > Controls). Stored in localStorage 'rr-keys'.
//   RR.Keys.is(action, e)        -> does this keydown event belong to the action
//   RR.Keys.on(scene, action, fn) listens on that scene's keyboard, removed when the scene shuts down
//   RR.Keys.down(action, extras)  -> is the action's key held (movement); extras=false ignores the fixed extra keys
//   RR.Keys.label(action)         -> what to print ("E", "Space", "1")
//   RR.Keys.bind(action, code) / reset(); event 'keys:changed'
RR.Keys = {
  STORE: 'rr-keys',
  // action: [label, default key, fixed extra keys that always work too]
  ACTIONS: {
    up: ['Up', 'KeyW', ['ArrowUp']], left: ['Left', 'KeyA', ['ArrowLeft']], down: ['Down', 'KeyS', ['ArrowDown']], right: ['Right', 'KeyD', ['ArrowRight']],
    roll: ['Roll', 'Space', ['ShiftLeft', 'ShiftRight']], interact: ['Interact', 'KeyE', []], inventory: ['Inventory', 'KeyI', ['Tab']],
    hot1: ['Hotbar 1', 'Digit1', []], hot2: ['Hotbar 2', 'Digit2', []], hot3: ['Hotbar 3', 'Digit3', []], hot4: ['Hotbar 4', 'Digit4', []],
    spell1: ['Spell 1', 'KeyQ', []], spell2: ['Spell 2', 'KeyR', []], atlas: ['Atlas', 'KeyM', []], quests: ['Quest book', 'KeyJ', ['KeyL']],
    skills: ['Skills', 'KeyK', []], companion: ['Companion', 'KeyG', []], art: ['Weapon art', 'KeyF', []], tracker: ['Quest tracker', 'KeyT', []],
  },
  RESERVED: ['Escape', 'F8', 'Backquote', 'Enter', 'NumpadEnter'], // pause, the admin menu, confirm
  map: null,
  load() {
    if (this.map) return this.map;
    let s = {};
    try { s = JSON.parse(localStorage.getItem(this.STORE)) || {}; } catch (e) { s = {}; }
    this.map = {};
    for (const a in this.ACTIONS) this.map[a] = typeof s[a] === 'string' ? s[a] : this.ACTIONS[a][1];
    if (Object.keys(s).length && typeof s.art !== 'string') { // keys saved before the weapon art (v1.4): F is its key now, the companion moves to G
      const used = (c, not) => Object.keys(this.map).some((a) => a !== not && this.map[a] === c);
      if (this.map.companion === 'KeyF' && !used('KeyG', 'companion')) this.map.companion = 'KeyG';
      if (used('KeyF', 'art')) this.map.art = ['KeyV', 'KeyC', 'KeyZ', 'KeyX', 'KeyB', 'KeyN'].find((c) => !used(c, 'art')) || '';
    }
    return this.map;
  },
  code(action) { return this.load()[action]; },
  _codes: {}, // cache: 'action|extras' -> codes (movement asks every frame)
  codes(action, extras = true) {
    const k = action + (extras ? '|1' : '|0');
    if (this._codes[k]) return this._codes[k];
    const own = this.code(action), more = extras ? this.ACTIONS[action][2].filter((c) => !this.owner(c, action)) : [];
    return (this._codes[k] = own ? [own, ...more] : more);
  },
  owner(code, not) { const m = this.load(); return Object.keys(m).find((a) => a !== not && m[a] === code) || null; },
  is(action, e) { return !!e && this.codes(action).includes(e.code); },
  on(scene, action, fn) {
    const kb = scene.input.keyboard, h = (e) => { if (this.is(action, e)) fn(e); };
    kb.on('keydown', h);
    scene.events.once('shutdown', () => kb.off('keydown', h));
    return h;
  },
  held: new Set(),
  down(action, extras = true) {
    if (!this.held.size) return false;
    const c = this.codes(action, extras);
    for (let i = 0; i < c.length; i++) if (this.held.has(c[i])) return true;
    return false;
  },
  bind(action, code) {
    if (!this.ACTIONS[action] || this.RESERVED.includes(code)) return false;
    const m = this.load(), was = m[action], other = this.owner(code, action);
    if (other) m[other] = was; // the two swap keys
    m[action] = code;
    this.save();
    return true;
  },
  reset() { this.map = null; this._codes = {}; try { localStorage.removeItem(this.STORE); } catch (e) { /* memory only */ } this.load(); RR.bus.emit('keys:changed', this.map); },
  save() { this._codes = {}; try { localStorage.setItem(this.STORE, JSON.stringify(this.map)); } catch (e) { /* memory only */ } RR.bus.emit('keys:changed', this.map); },
  name(code) {
    if (!code) return '-';
    const fixed = { Space: 'Space', ShiftLeft: 'Shift', ShiftRight: 'Shift', ControlLeft: 'Ctrl', ControlRight: 'Ctrl', AltLeft: 'Alt', AltRight: 'Alt', Tab: 'Tab',
      ArrowUp: 'Up', ArrowDown: 'Down', ArrowLeft: 'Left', ArrowRight: 'Right', Backspace: 'Bksp', CapsLock: 'Caps', Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']',
      Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/', Backslash: '\\' };
    return fixed[code] || code.replace(/^Key|^Digit/, '').replace(/^Numpad/, 'Num ');
  },
  label(action) { return this.name(this.code(action)); },
};
window.addEventListener('keydown', (e) => RR.Keys.held.add(e.code), true);
window.addEventListener('keyup', (e) => RR.Keys.held.delete(e.code), true);
window.addEventListener('blur', () => RR.Keys.held.clear());
