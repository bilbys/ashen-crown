// The player: tight 8-way movement, mouse aim, 3-hit light combo (LMB), charged heavy (hold RMB),
// dodge roll with i-frames (Space/Shift), stamina, HP. Talks to the rest of the game via RR.bus player:* events.
// Perks (the skill tree) hook in through `perks()`: RR.Perks in src/systems/progression.js.
// States: idle | walk | swing | heavyCharge | heavy | block | roll | hurt | dead
// Weapons carry a `class` (RR.WEAPON_CLASSES: spear, hammer; anything else swings like a sword). A shield in the off
// hand turns the right mouse button into a block (state 'block'); a lantern widens the player's light; a bow (v1.2,
// src/legendaries/bows.js) turns it into draw and loose (state 'draw').
RR.PLAYER_TUNING = {
  // cancel: ms after the active frames end when the next light swing (or a roll) may cut the recovery short.
  light: { arc: 110, reach: 22, time: 250, active: 55, activeEnd: 130, cancel: 25, lunge: 70, comboWindow: 420, knock: 120 },
  finisher: { time: 360, active: 95, activeEnd: 180, mult: 1.5, knock: 220 },
  heavy: { arc: 180, reach: 26, time: 420, active: 130, activeEnd: 220, mult: 2.2, stamina: 30, charge: 320, knock: 240, lunge: 110 },
  // cooldown: ms for one spent roll to come back; spent rolls come back one by one (v1.2). Gear with the stat `rolls`
  // adds rolls that can be chained (at most maxRolls in all).
  // perfect: a real attack evaded within this many ms of starting the roll refunds stamina and slows time.
  roll: { time: 220, speedMul: 3, iStart: 30, iEnd: 200, stamina: 25, cooldown: 900, perfect: 160, riposte: 1300, maxRolls: 5 },
  stamina: { regen: 40, delay: 600 },
  hurt: { time: 180, iframes: 400 },
  buffer: 220, // ms an attack/roll press is remembered (presses made during an action wait for it to allow them)
};

// The fourth hit of the combo (perk Fourth Cut): a full spin.
RR.PLAYER_TUNING.spin = { arc: 360, time: 420, active: 110, activeEnd: 230, mult: 1.7, knock: 240 };

// Spear: narrow thrusts with long reach, and the charged thrust is a dash that runs through foes.
// Hammer: slow wide swings that break balance (poise), and the charged blow is a ground slam (quake = radius) that staggers.
RR.WEAPON_CLASSES = {
  spear: { name: 'Spear', thrust: true, poise: 1,
    light: { arc: 40, time: 270, active: 60, activeEnd: 140, lunge: 90, knock: 130 },
    finisher: { arc: 30, time: 380, active: 110, activeEnd: 200, mult: 1.6, knock: 200, lunge: 150 },
    heavy: { arc: 34, time: 470, active: 40, activeEnd: 300, mult: 2.3, knock: 220, lunge: 330, dash: true } },
  hammer: { name: 'Warhammer', poise: 1.6,
    light: { arc: 150, time: 380, active: 120, activeEnd: 200, mult: 1.25, knock: 210, lunge: 45 },
    finisher: { time: 500, active: 190, activeEnd: 270, mult: 1.9, knock: 300 },
    heavy: { arc: 360, time: 600, active: 250, activeEnd: 320, mult: 2.6, stamina: 38, charge: 480, knock: 320, lunge: 0, quake: 44 } },
  // Daggers: quick short cuts. A second dagger in the off hand (any `dual` class may go there) makes the combo alternate
  // hands, each hit with that hand's blade, and turns the charged blow into a twin stab: a short dash and both blades at once.
  dagger: { name: 'Dagger', dual: true, poise: 0.7,
    light: { arc: 90, time: 200, active: 40, activeEnd: 105, lunge: 65, knock: 70, mult: 0.9 },
    finisher: { arc: 100, time: 300, active: 70, activeEnd: 150, mult: 1.35, knock: 150, lunge: 95 },
    heavy: { arc: 70, time: 360, active: 50, activeEnd: 210, mult: 1.7, stamina: 24, charge: 260, knock: 160, lunge: 240, dash: true, twin: true } },
};
RR.weaponClass = (it) => RR.WEAPON_CLASSES[it?.class] || null;
RR.isOffWeapon = (it) => !!(it && it.type === 'weapon' && RR.weaponClass(it)?.dual);
// Shield block: a blow from the front costs stamina (BLOCK.stamina per point of damage) instead of health, and the shield's
// `block` share of it is stopped. With the perk Clean Parry, a blow in the first `parry` ms of raising it is turned aside.
RR.BLOCK = { stamina: 1.1, arc: 100, parry: 220, speed: 0.45 };

// Perks of the Weapon Mastery branch that work outside the player: a lantern's light makes foes take more (Keeper's Light),
// the Soul Lantern hurts the dead more.
RR.Combat.modifiers.push((ctx) => {
  if (!ctx.byPlayer || !ctx.target || ctx.target.isPlayer) return;
  const off = RR.Stats?.get?.().offhand;
  if (!off?.light) return;
  const p = ctx.scene?.player, d = ctx.target.def;
  if (off.undead && d && (d.undead || d.wraith)) ctx.dmg *= 1 + off.undead;
  if (p && RR.Perks?.r('keeper_light') && Phaser.Math.Distance.Between(p.x, p.y, ctx.target.x, ctx.target.y) < p.lanternRadius?.() * 0.8) ctx.dmg *= 1.1;
});

RR.WEAPON_TINT = { brisingr: 0x5aa0e8, duskreaver: 0x8a4ad0, rimeheart: 0xa8dcff, soulthirst: 0x40e0c8, stormbrand: 0xc8d0ff, grave_oath: 0x6ac070, anduril: 0xe8f0ff };

RR.Player = class extends Phaser.Physics.Arcade.Sprite {
  constructor(scene, x, y) {
    super(scene, x, y, 'characters/player_idle', 0);
    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.isPlayer = true;
    // Scenes are reused on restart: reset per-run combat bookkeeping (the player is created before map spawns).
    Object.assign(scene, { _enemySpawns: [], _foePlaces: null, _projectiles: [], _hazards: [], _decals: [], _dmgNums: [], _burstAlive: 0, _hitstop: null, _dying: false });
    RR.FX.endSlowmo(scene);
    this.fitFrame();
    this.setCollideWorldBounds(true);
    this.skin = 'characters/player';
    this.state = 'idle';
    this.stateT = 0; // ms in current state
    this.aimAngle = 0;
    this.facing = 1;
    this.combo = 0;
    this.lastSwingEnd = -9999;
    this.staminaUsedAt = -9999;
    this.iframesUntil = 0;
    this.buffered = null;
    this.rollsUsed = 0;
    this.rollWait = 0; // ms until every roll is ready again
    this.statuses = {};
    this.refreshStats();

    const saved = RR.ns('player', { hp: null, bonfire: null });
    this.maxHp = this.stats.maxHp;
    this.hp = saved.hp > 0 ? Math.min(saved.hp, this.maxHp) : this.maxHp;
    this.maxStamina = this.stats.maxStamina;
    this.stamina = this.maxStamina;

    // Input
    scene.input.keyboard.addCapture('UP,DOWN,LEFT,RIGHT,SPACE'); // keys come from RR.Keys (rebindable)
    scene.input.mouse?.disableContextMenu();
    this.mouseAim = false;
    const onDown = (p) => {
      if (RR.Admin?.open && RR.game.scene.getScene('ModMenu')?.over(p)) return;
      this.mouseAim = true;
      if (p.rightButtonDown()) { this.rmbDownAt = scene.time.now; this.buffer('heavy'); }
      else if (p.leftButtonDown() && !(this.state !== 'dead' && RR.Magic?.click?.(p))) this.buffer('light'); // Stormcall takes the click
    };
    const onUp = (p) => { if (p.button === 2) this.rmbDownAt = null; };
    const onMove = () => { this.mouseAim = true; };
    scene.input.on('pointerdown', onDown);
    scene.input.on('pointerup', onUp);
    scene.input.on('pointermove', onMove);
    RR.Keys.on(scene, 'roll', (e) => { if (!e.repeat) this.buffer('roll'); });
    const onEquip = () => this.refreshStats(true);
    RR.bus.on('equip:changed', onEquip);
    scene.events.once('shutdown', () => {
      scene.input.off('pointerdown', onDown); scene.input.off('pointerup', onUp); scene.input.off('pointermove', onMove);
      RR.bus.off('equip:changed', onEquip);
    });

    // Held weapon + blob shadow
    this.shadow = scene.add.image(x, y, RR.FX.key(scene, 'fx/shadow_blob', 'fx/ash')).setDepth(4).setAlpha(0.8).setDisplaySize(15, 6);
    this.weapon = scene.add.image(x, y, 'items/swords/iron_sword').setOrigin(0.2, 0.8);
    this.weaponKey = null;
    this.updateWeaponSprite();
    this.play(this.skin + '_idle');
    this.emitHp(0);
    this.emitStamina();
  }

  // ---------------------------------------------------------------- stats / skin
  refreshStats(fromEquip) {
    this.stats = RR.Combat.playerStats();
    this.statsAt = this.scene.time.now;
    if (this.maxHp !== undefined) {
      const oldMax = this.maxHp;
      this.maxHp = this.stats.maxHp; this.maxStamina = this.stats.maxStamina;
      if (this.hp > this.maxHp) this.hp = this.maxHp;
      if (this.stamina > this.maxStamina) this.stamina = this.maxStamina;
      if (oldMax !== this.maxHp) this.emitHp(0);
    }
    if (fromEquip) { this.updateWeaponSprite(); this.updateOffhand(); }
  }

  // The off hand: a small shield on the arm (raised while blocking) or a lantern at the hip, and the lantern's light.
  updateOffhand() {
    const off = this.stats.offhand, kind = off?.offhand || (RR.isOffWeapon(off) ? 'dagger' : null), tex = kind === 'dagger' || kind === 'bow' ? off.icon : `characters/held_${kind}`;
    if (kind !== this.offKind || tex !== this.offTex) {
      this.offKind = kind; this.offTex = tex;
      this.offImg?.destroy(); this.offImg = null; this.bowStr?.clear();
      if (kind && this.scene.textures.exists(tex)) this.offImg = this.scene.add.image(this.x, this.y, tex);
    }
    const light = this.scene.playerLight;
    if (light) {
      const l = (off?.light || 0) * (off?.light && this.perks()?.r('keeper_light') ? 1.4 : 1), key = `${l}|${off?.id}`;
      if (key !== this._lightKey) { this._lightKey = key; light.set({ lantern: l, color: off?.undead ? 0x9ae8ff : 0xffa060 }); }
    }
  }

  lanternRadius() { return this.scene.playerLight?.radius || 70; }

  wclass() { return RR.weaponClass(this.stats.weapon); }
  // Two daggers (or any two `dual` blades): the combo alternates hands. offhandHit: this swing is the left hand's.
  dualWield() { return !!(this.wclass()?.dual && RR.isOffWeapon(this.stats.offhand)); }
  heavyCfg() { return { ...RR.PLAYER_TUNING.heavy, ...this.wclass()?.heavy }; }

  updateWeaponSprite() {
    const w = this.stats.weapon;
    let key = w?.icon || 'items/swords/iron_sword';
    if (!this.scene.textures.exists(key)) key = 'items/swords/iron_sword';
    if (w?.held && this.scene.textures.exists(w.held)) key = w.held; // a larger picture for the hand
    if (key !== this.weaponKey) { this.weaponKey = key; this.weapon.setTexture(key).setOrigin(...(key === w?.held ? [0.36, 0.64] : [0.2, 0.8])); }
    this.weaponTint = RR.WEAPON_TINT[w?.id] ?? RR.WEAPON_TINT[w?.effect] ?? 0xe8e4f0;
  }

  // The soles are 4 px below (x, y) and the body is the feet only, so you can walk "behind" things. Works for any frame size.
  fitFrame() {
    const w = this.frame.realWidth, h = this.frame.realHeight;
    this.setOrigin(0.5, (h - 4) / h);
    this.body.setSize(8, 5).setOffset(w / 2 - 4, h - 5);
  }

  setSkin(prefix) {
    if (!this.scene.textures.exists(prefix + '_idle')) { console.warn('setSkin: missing', prefix + '_idle'); return; }
    this.skin = prefix;
    this.anims.stop();
    this.playBody(true);
    this.fitFrame();
  }

  // ---------------------------------------------------------------- events
  emitHp(delta) {
    RR.ns('player').hp = this.hp;
    RR.bus.emit('player:hp', { hp: this.hp, maxHp: this.maxHp, delta });
  }

  emitStamina() {
    const s = Math.round(this.stamina);
    if (s === this._lastStam) return;
    this._lastStam = s;
    RR.bus.emit('player:stamina', { stamina: this.stamina, max: this.maxStamina });
  }

  useStamina(n) {
    this.stamina = Math.max(0, this.stamina - n);
    this.staminaUsedAt = this.scene.time.now;
    this.emitStamina();
  }

  heal(n) {
    if (this.state === 'dead' || n <= 0) return 0;
    const before = this.hp;
    this.hp = Math.min(this.maxHp, this.hp + n);
    const d = this.hp - before;
    if (d > 0) { this.emitHp(d); RR.FX.damageNumber(this.scene, this.x, this.y - 18, '+' + Math.round(d), { color: 0x7ad07a }); }
    return d;
  }

  perks() { return RR.Perks || null; }

  restoreStamina(n) { this.stamina = Math.min(this.maxStamina, this.stamina + n); this.emitStamina(); }

  isInvulnerable() { return this.state === 'dead' || this.scene.time.now < this.iframesUntil || (this.state === 'roll' && this.stateT >= RR.PLAYER_TUNING.roll.iStart && this.stateT <= RR.PLAYER_TUNING.roll.iEnd); }

  // Raw damage (armor is applied by RR.Combat.hit). Returns damage taken (0 when invulnerable).
  hurt(dmg, source, opts = {}) {
    if (this.state === 'dead' || (!opts.dot && this.isInvulnerable())) return 0;
    if (RR.Interact.locked && this.scene.cameras.main.fadeEffect.isRunning) return 0; // on the way to another map
    if (this.state === 'block' && !opts.dot && opts.kind !== 'hazard') {
      const left = this.blockHit(dmg, source, opts);
      if (left === 0) return 0;
      if (left != null) dmg = left;
    }
    const perks = this.perks(), braced = this.state === 'heavyCharge' && perks?.r('iron_stance');
    dmg = Math.max(1, Math.round(perks ? perks.incoming(this, dmg, opts) : dmg));
    if (dmg >= this.hp && perks?.lastStand(this)) dmg = Math.max(0, this.hp - 1); // Last Stand: left with 1 health
    const safeUntil = this.iframesUntil;
    this.hp = Math.max(0, this.hp - dmg);
    const scene = this.scene;
    this.emitHp(-dmg);
    RR.bus.emit('player:hurt', { dmg, hp: this.hp, maxHp: this.maxHp, source: source || null });
    RR.FX.damageNumber(scene, this.x, this.y - 18, dmg, { color: 0xd04040 });
    if (opts.dot) { if (this.hp <= 0) this.die(); return dmg; }
    RR.FX.flash(this, 70);
    RR.FX.vignette(scene);
    RR.FX.shake(scene, 0.006, 150);
    RR.FX.blood(scene, this.x, this.y - 5, opts.angle, { count: 5 });
    if (this.hp <= 0) { this.die(); return dmg; }
    this.iframesUntil = Math.max(safeUntil, scene.time.now + RR.PLAYER_TUNING.hurt.iframes);
    if (braced) return dmg; // Iron Stance: keep charging
    this.cancelAction();
    this.setState('hurt');
    const a = opts.angle ?? (source ? Phaser.Math.Angle.Between(source.x, source.y, this.x, this.y) : 0);
    const k = Math.max(110, opts.knock || 0);
    this.setVelocity(Math.cos(a) * k, Math.sin(a) * k);
    return dmg;
  }

  // A blow while the shield is up. Returns null (not blocked: from behind), 0 (stopped) or the damage that gets through.
  blockHit(dmg, source, opts) {
    const B = RR.BLOCK, scene = this.scene, perks = this.perks(), off = this.stats.offhand;
    const from = opts.angle != null ? opts.angle + Math.PI : source ? Phaser.Math.Angle.Between(this.x, this.y, source.x, source.y) : this.aimAngle;
    if (Math.abs(Phaser.Math.Angle.Wrap(from - this.aimAngle)) > Phaser.Math.DegToRad(B.arc)) return null;
    const sx = this.x + Math.cos(from) * 7, sy = this.y - 5 + Math.sin(from) * 7;
    // Clean Parry: raised just in time, the blow is turned aside and the foe reels.
    if (perks?.r('clean_parry') && this.stateT <= B.parry) {
      RR.FX.sparks(scene, sx, sy, from + Math.PI, { count: 10 });
      RR.FX.ring(scene, sx, sy, { r0: 3, r1: 16, color: 0xffe8a0, ms: 220 });
      RR.FX.callout?.(scene, this.x, this.y - 22, 'PARRY', 0xffe8a0);
      RR.Audio?.play?.('hit_metal', { pitch: 1.3 });
      if (source?.stagger && source.canStagger?.()) source.stagger({ heavy: true });
      this.riposteUntil = scene.time.now + 1000;
      this.blocked(source);
      RR.bus.emit('player:parry', { source: source || null });
      return 0;
    }
    const cost = dmg * B.stamina * (1 - 0.05 * (perks?.r('arms_drill') || 0));
    const share = Math.min(0.95, (off?.block || 0.5) + 0.1 * (perks?.r('shield_wall') || 0));
    RR.Audio?.play?.('hit_metal', { pitch: 0.9 });
    RR.FX.sparks(scene, sx, sy, from + Math.PI, { count: 5 });
    if (this.stamina < cost) {
      // Guard broken: the shield is knocked aside and half the blow gets through.
      this.useStamina(this.stamina);
      RR.FX.callout?.(scene, this.x, this.y - 22, 'GUARD BROKEN', 0xd06050);
      this.setState('idle');
      return Math.max(1, Math.round(dmg * 0.5));
    }
    this.useStamina(cost);
    this.setVelocity(-Math.cos(from) * 60, -Math.sin(from) * 60);
    this.blocked(source);
    const left = Math.round(dmg * (1 - share));
    if (left > 0) RR.FX.damageNumber(scene, this.x, this.y - 18, left, { color: 0x9a9aa8 });
    return left > 0 ? left : 0;
  }

  // After any block: Master at Arms gives back stamina.
  blocked(source) {
    if (this.perks()?.r('master_at_arms')) this.restoreStamina(10);
    RR.bus.emit('player:block', { source: source || null });
  }

  startBlock() {
    this.setState('block');
    RR.FX.dust(this.scene, this.x, this.y + 1, { count: 2, speed: 10 });
  }

  die() {
    if (this.state === 'dead') return;
    this.cancelAction();
    this.setState('dead');
    this.setVelocity(0, 0);
    this.anims.stop();
    this.weapon.setVisible(false);
    RR.Combat.clearAllStatuses(this);
    this.scene.tweens.add({ targets: this, angle: 90 * this.facing, y: this.y + 2, duration: 300, ease: 'Quad.in' });
    RR.FX.blood(this.scene, this.x, this.y - 3, -Math.PI / 2, { count: 12 });
    if (RR.Respawn) RR.Respawn.onPlayerDied(this.scene, this);
    else RR.bus.emit('player:died', {});
  }

  // Called by the respawn system.
  revive(x, y) {
    this.scene.tweens.killTweensOf(this);
    this.setPosition(x, y).setAngle(0).setAlpha(1);
    this.hp = this.maxHp;
    this.stamina = this.maxStamina;
    this.iframesUntil = this.scene.time.now + 1200;
    this.weapon.setVisible(true);
    this.setState('idle');
    this.clearTint();
    this.emitHp(this.maxHp);
    this.emitStamina();
  }

  // Called by RR.Combat.hit when an attack is evaded by i-frames. Early in a roll that is a perfect dodge.
  onEvade(attacker) {
    const T = RR.PLAYER_TUNING.roll, scene = this.scene;
    if (this.state !== 'roll' || this.perfectDone || this.stateT > (this.perks()?.perfectMs(T.perfect) ?? T.perfect)) return;
    this.perfectDone = true;
    this.restoreStamina(T.stamina + 10);
    this.riposteUntil = scene.time.now + T.riposte + (this.perks()?.r('cold_riposte') ? 1000 : 0);
    RR.FX.slowmo(scene, 0.3, 380);
    RR.FX.screenFlash(scene, 0xe8f0ff, 0.16, 160);
    RR.playOnce(scene, 'fx/parry_flash', this.x, this.y - 6, { fps: 22, depth: this.y + 60, blend: Phaser.BlendModes.ADD });
    RR.FX.ring(scene, this.x, this.y, { r0: 4, r1: 30, color: 0xe8f0ff, ms: 320 });
    RR.FX.callout(scene, this.x, this.y - 22, 'PERFECT', 0xe8f0ff);
    RR.bus.emit('player:perfect_dodge', { x: this.x, y: this.y, attacker: attacker || null });
  }

  // ---------------------------------------------------------------- state machine
  setState(s) { this.state = s; this.stateT = 0; this.stateAt = this.scene.time.now; }

  buffer(action) { this.buffered = { action, at: this.scene.time.now, fresh: true, during: this.state }; }

  cancelAction() {
    this.hitSet = null;
    if (this.state === 'heavyCharge') this.chargeFx?.destroy();
    this.chargeFx = null;
    this.chargeRing?.destroy(); this.chargeRing = null;
    if (this._rollInv) { this._rollInv = false; this.rollLook(false); }
  }

  canAct() { return this.state === 'idle' || this.state === 'walk'; }

  moveInput() {
    const K = RR.Keys, ar = !RR.Admin?.open; // the admin menu uses the arrow keys itself
    if (!this.scene.input.keyboard?.enabled) return { dx: 0, dy: 0 };
    const dx = (K.down('right', ar) ? 1 : 0) - (K.down('left', ar) ? 1 : 0);
    const dy = (K.down('down', ar) ? 1 : 0) - (K.down('up', ar) ? 1 : 0);
    return { dx, dy };
  }

  updateAim(dx, dy) {
    const p = this.scene.input.activePointer;
    if (this.mouseAim && p) {
      const cam = this.scene.cameras.main;
      const wp = cam.getWorldPoint(p.x, p.y);
      this.aimAngle = Phaser.Math.Angle.Between(this.x, this.y - 5, wp.x, wp.y);
    } else if (dx || dy) this.aimAngle = Math.atan2(dy, dx);
  }

  update(time, delta) {
    if (!this.active) return;
    const scene = this.scene;
    if (RR.FX.frozen(scene)) { this.syncAttachments(); return; }
    if (this.falling || this.held) { this.setVelocity(0, 0); this.syncAttachments(); return; } // off the edge of a sky isle (src/world/sky.js), or held still by a scene (the ritual, src/world/occult.js)
    const T = RR.PLAYER_TUNING;
    delta *= RR.FX.timeScale(scene);
    this.stateT += delta;
    const perks = this.perks();
    this.refreshStats(true); // RR.Stats is read fresh every frame (never cached across frames)
    const { dx, dy } = this.moveInput();
    if (this.state !== 'dead') this.updateAim(dx, dy);

    // Stamina regen after a short delay.
    if (this.state !== 'dead' && this.stamina < this.maxStamina && time - this.staminaUsedAt > T.stamina.delay && this.state !== 'heavyCharge' && this.state !== 'roll' && this.state !== 'block' && this.state !== 'draw') {
      this.stamina = Math.min(this.maxStamina, this.stamina + (perks?.staminaRegen(T.stamina.regen) ?? T.stamina.regen) * (delta / 1000));
      this.emitStamina();
    }

    if (this.rollWait > 0 && this.state !== 'roll') {
      this.rollWait = Math.max(0, this.rollWait - delta);
      if (!this.rollWait) { this.rollsUsed = Math.max(0, this.rollsUsed - 1); if (this.rollsUsed) this.rollWait = RR.PLAYER_TUNING.roll.cooldown; } // one back, then the next
    }

    // Consume buffered inputs (also lets you chain combos / roll-cancel recovery).
    // A press stays valid for T.buffer ms, and always for at least one update (long frames never eat inputs).
    // A press made during the current swing/roll/hurt is held until that action lets it through.
    const b0 = this.buffered;
    const held = b0 && b0.at >= (this.stateAt ?? 0) && ['swing', 'heavy', 'roll', 'hurt'].includes(this.state);
    const buf = b0 && (b0.fresh || held || time - b0.at < T.buffer) ? b0.action : null;
    if (b0) b0.fresh = false;
    const rmbHeld = this.rmbDownAt != null && scene.input.activePointer.rightButtonDown();
    if (!rmbHeld) this.rmbDownAt = null;
    const swingCancel = this.state === 'swing' && this.stateT >= this.swingActive[1] + T.light.cancel;
    const H = this.heavyCfg(), shield = this.stats.offhand?.offhand === 'shield', bow = this.stats.offhand?.offhand === 'bow' && RR.Bows;
    if (buf === 'roll' && (this.canAct() || swingCancel || (this.state === 'heavy' && this.stateT > this.swingActive[1]) || this.state === 'heavyCharge' || this.state === 'block' || this.state === 'draw') && this.stamina >= 1 && this.rollsLeft > 0) {
      if (this.state === 'draw') this.cancelAction();
      this.buffered = null; this.startRoll(dx, dy);
    } else if (buf === 'light' && (this.canAct() || swingCancel)) {
      this.buffered = null; this.startSwing(false);
    } else if (buf === 'heavy' && this.canAct()) {
      this.buffered = null;
      if (shield) { if (rmbHeld) this.startBlock(); } // a shield takes the right hand's place: no heavy attack
      else if (bow) { if (rmbHeld && this.stamina >= RR.BOW_TUNING.stamina) this.setState('draw'); } // so does a bow
      else if (this.stamina >= H.stamina * 0.5 && rmbHeld) this.startCharge();
    }

    const speed = this.stats.moveSpeed * RR.Combat.slowOf(this) * (perks?.travelSpeed() ?? 1);
    const chargeMs = perks?.chargeMs(H.charge) ?? H.charge;
    let vx = 0, vy = 0;
    const len = Math.hypot(dx, dy) || 1;
    switch (this.state) {
      case 'idle': case 'walk': {
        vx = (dx / len) * speed; vy = (dy / len) * speed;
        this.state = dx || dy ? 'walk' : 'idle';
        this._extState = null;
        this.setVelocity(vx, vy);
        break;
      }
      case 'swing': case 'heavy': this.updateSwing(dx / len, dy / len, speed); break;
      case 'heavyCharge': {
        this.setVelocity((dx / len) * speed * 0.4, (dy / len) * speed * 0.4);
        const charged = this.stateT >= chargeMs;
        this.drawChargeRing(Math.min(1, this.stateT / chargeMs), time);
        if (charged && !this.chargeReady) {
          this.chargeReady = true;
          RR.FX.flash(this, 70);
          RR.FX.flash(this.weapon, 80);
          RR.FX.ring(scene, this.x, this.y + 1, { r0: 6, r1: 20, color: this.weaponTint, ms: 240 });
          RR.FX.burst(scene, this.weapon.x, this.weapon.y, 'fx/spark', { count: 8, speed: 34, life: 260, tint: this.weaponTint, blend: Phaser.BlendModes.ADD });
          RR.bus.emit('player:charged', {});
        }
        if (!rmbHeld) {
          if (charged) this.startSwing(true);
          else {
            // Released too early: a small grey puff so the player learns to hold longer.
            RR.FX.dust(scene, this.weapon.x, this.weapon.y, { count: 2, speed: 10 });
            this.cancelAction();
            this.setState('idle');
          }
        }
        break;
      }
      case 'draw': { // a bow in the off hand: slow steps while drawing, loose on release
        this.setVelocity((dx / len) * speed * 0.55, (dy / len) * speed * 0.55);
        const BT = RR.BOW_TUNING, p = Math.min(1, this.stateT / BT.draw);
        this.drawChargeRing(p, time);
        if (!bow) { this.cancelAction(); this.setState('idle'); break; }
        if (!rmbHeld) {
          const full = p >= 1;
          this.cancelAction();
          if (this.stateT >= BT.min) { this.useStamina(full ? BT.fullStamina : BT.stamina); RR.Bows.loose(this, full); }
          this.setState('idle');
        }
        break;
      }
      case 'block': {
        const k = RR.BLOCK.speed;
        this.setVelocity((dx / len) * speed * k, (dy / len) * speed * k);
        if (!rmbHeld || !shield) this.setState('idle');
        break;
      }
      case 'roll': {
        const r = this.rollDir;
        const t = this.stateT / T.roll.time;
        const sp = this.stats.moveSpeed * T.roll.speedMul * (t < 0.75 ? 1 : 1 - (t - 0.75) * 2.4);
        this.setVelocity(r.x * sp, r.y * sp);
        // i-frames read clearly: pale silhouette + bright trail while invulnerable, dim trail outside.
        const inv = this.stateT >= T.roll.iStart && this.stateT <= T.roll.iEnd;
        if (Math.floor(this.stateT / 45) !== this._lastImg) {
          this._lastImg = Math.floor(this.stateT / 45);
          RR.FX.afterimage(this, inv ? { tint: 0xb8d0ff, alpha: 0.55, life: 220, blend: Phaser.BlendModes.ADD } : { tint: 0x7a4ab0, alpha: 0.35, life: 180 });
        }
        if (inv !== this._rollInv) { this._rollInv = inv; this.rollLook(inv); }
        if (this.stateT >= T.roll.time) { this.rollLook(false); this._rollInv = false; this.setAngle(0); this.setState('idle'); }
        break;
      }
      case 'hurt': {
        this.body.velocity.scale(Math.pow(0.0001, delta / 1000)); // fast friction
        if (this.stateT >= T.hurt.time) this.setState('idle');
        break;
      }
      case 'dead': this.setVelocity(0, 0); break;
      case 'surge': if (!scene._trident?.ride) this.setState('idle'); break; // riding the trident's wave
      default: // states set by other systems (MAGIC's 'cast'): slow down, and never get stuck
        this.body.velocity.scale(0.8);
        if (this._extState !== this.state || this._extAt > time) { this._extState = this.state; this._extAt = time; }
        if (time - this._extAt > 800) { this._extState = null; this.setState('idle'); }
    }

    // Blink while invulnerable after a hit.
    if (this.state !== 'dead' && this.state !== 'roll' && this.state !== 'surge') this.setAlpha(time < this.iframesUntil && Math.floor(time / 60) % 2 ? 0.45 : 1);
    this.playBody(false);
    this.syncAttachments();
  }

  playBody(force) {
    if (this.state === 'dead') return;
    const moving = this.body.velocity.lengthSq() > 25 && this.state !== 'hurt';
    const key = this.skin + (moving ? '_walk' : '_idle');
    if (force || this.anims.currentAnim?.key !== key) this.play(key, true);
    // Face the aim while fighting, else the movement direction.
    const fighting = this.state !== 'idle' && this.state !== 'walk';
    const fx = fighting || this.mouseAim ? Math.cos(this.aimAngle) : this.body.velocity.x;
    if (Math.abs(fx) > 0.01) this.facing = fx < 0 ? -1 : 1;
    this.setFlipX(this.facing < 0);
  }

  rollLook(inv) {
    if (inv) {
      if (this.scene.webgl) this.setTint(0xc8dcff); else this.setAlpha(0.6);
    } else {
      this.clearTint();
      this.setAlpha(1);
    }
  }

  // Heavy charge meter: an arc under the feet that fills, then pulses in the weapon colour when ready.
  drawChargeRing(p, time) {
    if (!this.chargeRing) this.chargeRing = this.scene.add.graphics();
    const g = this.chargeRing, x = Math.round(this.x), y = Math.round(this.y + 2);
    g.clear().setDepth(this.y - 1);
    g.lineStyle(1, 0x2a2430, 0.8);
    g.strokeEllipse(x, y, 20, 10);
    const ready = p >= 1;
    const col = ready ? (Math.floor(time / 90) % 2 ? 0xffffff : this.weaponTint) : 0xb8a890;
    g.lineStyle(ready ? 2 : 1, col, ready ? 1 : 0.9);
    g.beginPath();
    const steps = Math.max(1, Math.round(24 * p));
    for (let i = 0; i <= steps; i++) {
      const a = -Math.PI / 2 + (i / 24) * Math.PI * 2;
      const px = x + Math.cos(a) * 10, py = y + Math.sin(a) * 5;
      if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
    }
    g.strokePath();
  }

  // ---------------------------------------------------------------- attacks
  startSwing(heavy) {
    const T = RR.PLAYER_TUNING, scene = this.scene, perks = this.perks();
    this.comboMax = perks?.comboMax() ?? 3;
    this.chargeFx?.destroy(); this.chargeFx = null; this.chargeReady = false;
    this.chargeRing?.destroy(); this.chargeRing = null;
    if (RR.Trident?.takes(this, heavy)) return; // thrown, or not in the hand (src/legendaries/trident.js)
    const C = this.wclass();
    if (heavy) {
      this.useStamina(this.heavyCfg().stamina);
      this.combo = 0;
    } else {
      const chaining = this.state === 'swing' || scene.time.now - this.lastSwingEnd < T.light.comboWindow;
      this.combo = chaining && this.combo < this.comboMax ? this.combo + 1 : 1;
    }
    const cfg = heavy ? this.heavyCfg() : this.lightCfg();
    this.swingCfg = cfg;
    this.swingClass = C;
    this.dual = this.dualWield();
    this.offhandHit = this.dual && !heavy && this.combo % 2 === 0 && this.combo < 4;
    let handy = C === RR.WEAPON_CLASSES.hammer ? 1 + 0.08 * (perks?.r('heavy_hands') || 0) : 1; // Heavy Hands
    if (this.dual) handy *= 1.1 + 0.06 * (perks?.r('twin_fangs') || 0); // two blades are quicker than one; Twin Fangs
    const spd = Math.max(0.4, this.stats.speed || 1) * (perks?.swingSpeed(scene) ?? 1) * handy;
    this.swingTime = cfg.time / spd;
    this.swingActive = [cfg.active / spd, cfg.activeEnd / spd];
    this.swingHeavy = heavy;
    this.swingAngle = this.aimAngle;
    this.swingDir = heavy ? 1 : this.combo % 2 ? 1 : -1;
    this.hitSet = new Set();
    this.slashDone = false;
    this.setState(heavy ? 'heavy' : 'swing');
    const lunge = heavy ? cfg.lunge : cfg.lunge * (this.combo >= 3 ? 1.5 : 1);
    this.setVelocity(Math.cos(this.swingAngle) * lunge, Math.sin(this.swingAngle) * lunge);
    RR.FX.dust(scene, this.x, this.y + 1, { count: heavy ? 5 : 2 });
    RR.bus.emit('player:swing', { heavy, weapon: this.stats.weapon });
  }

  // Tuning of the current light swing: 3rd hit = finisher, 4th (perk) = spin.
  lightCfg() {
    const T = RR.PLAYER_TUNING;
    const C = this.wclass(), L = { ...T.light, ...C?.light };
    return this.combo >= 4 ? { ...L, ...T.spin } : this.combo === 3 ? { ...L, ...T.finisher, ...C?.finisher } : L;
  }

  updateSwing(mx, my, speed) {
    const T = RR.PLAYER_TUNING;
    const [a0, a1] = this.swingActive;
    const t = this.stateT;
    // Small lunge, then rooted during active frames, then you can drift again.
    const dash = this.swingCfg?.dash;
    if (t < a0) this.body.velocity.scale(dash ? 0.97 : 0.86);
    else if (t <= a1) this.body.velocity.scale(dash ? 0.92 : 0.6);
    else this.setVelocity(mx * speed * 0.35, my * speed * 0.35);

    if (t >= a0 && !this.slashDone) {
      this.slashDone = true;
      const heavy = this.swingHeavy, finisher = !heavy && this.combo >= 3;
      if (!heavy && this.combo >= 4) this.spinFx();
      else if (this.swingCfg?.quake) this.quake(this.swingCfg.quake, 1);
      else if (this.swingClass?.thrust) this.thrustFx(heavy, finisher);
      else RR.FX.slash(this.scene, this.x, this.y - 5, this.swingAngle, {
        tint: this.weaponTint, scale: heavy ? 1.35 : finisher ? 1.15 : 0.9, flip: this.swingDir < 0, offset: heavy ? 10 : 8,
      });
      if (heavy) RR.FX.shake(this.scene, 0.002, 80);
      this.perks()?.onSlash(this, heavy, !heavy && this.combo >= this.comboMax);
    }
    if (t >= a0 && t <= a1) this.swingHits();
    if (t >= this.swingTime) {
      this.lastSwingEnd = this.scene.time.now;
      if (this.swingHeavy || this.combo >= this.comboMax) this.combo = 0;
      this.hitSet = null;
      this.setState('idle');
    }
  }

  swingHits() {
    const heavy = this.swingHeavy, finisher = !heavy && this.combo >= 3, perks = this.perks(), C = this.swingClass;
    const cfg = this.swingCfg || (heavy ? this.heavyCfg() : this.lightCfg());
    if (cfg.quake) return; // the slam hits once, in quake()
    let reachBonus = (this.stats.reach || 22) - 22;
    if (C?.thrust) reachBonus += 3 * (perks?.r('long_haft') || 0) + (heavy && perks?.r('skewer') ? 8 : 0); // Long Haft, Skewer
    const targets = RR.Combat.inArc(RR.Combat.foesOf(this, this.x, this.y - 3, cfg.reach + reachBonus + 16), this.x, this.y - 3,
      this.swingAngle, Phaser.Math.DegToRad(cfg.arc / 2), cfg.reach + reachBonus);
    for (const t of targets) {
      if (this.hitSet.has(t)) continue;
      this.hitSet.add(t);
      let dmg = this.stats.damage * (cfg.mult ?? 1) * (C ? 1 + 0.03 * (perks?.r('arms_drill') || 0) : 1);
      if (this.offhandHit) dmg *= this.offRatio(); // the left hand's blade
      dmg *= Phaser.Math.FloatBetween(0.9, 1.1);
      // Riposte after a perfect dodge: the first hit lands as a boosted crit.
      let crit;
      if (this.scene.time.now < (this.riposteUntil || 0)) { crit = true; dmg *= 1.3; this.riposteUntil = 0; this.riposteSwing = this.perks()?.r('cold_riposte') ? this.hitSet : null; }
      else if (this.riposteSwing && this.riposteSwing === this.hitSet) { crit = true; dmg *= 1.3; } // Cold Riposte: the whole swing
      const last = finisher && this.combo >= this.comboMax;
      const status = heavy && C?.thrust && perks?.r('skewer') ? 'bleed' : last ? perks?.finisherStatus(this) : undefined;
      RR.Combat.hit(this, t, { dmg, crit, knock: cfg.knock, heavy, weapon: this.stats.weapon, finisher, combo: this.combo, status, poiseMul: C?.poise });
      // Twin stab: the off hand's blade lands a beat later (and a third time with Flurry, which also makes them bleed).
      if (heavy && cfg.twin && this.dual) [1, ...(perks?.r('flurry') ? [2] : [])].forEach((k) => this.scene.time.delayedCall(90 * k, () => {
        if (!this.active || !t.active || t.dead) return;
        RR.FX.sparks(this.scene, t.x, t.y - 4, this.swingAngle, { count: 3 });
        RR.Combat.hit(this, t, { dmg: dmg * (k === 1 ? this.offRatio() : 0.6), knock: 40, weapon: this.stats.offhand, combo: this.combo, poiseMul: C.poise, status: perks?.r('flurry') ? 'bleed' : undefined });
      }));
      // Master at Arms: the last hit of a spear, hammer or dagger combo strikes again a moment later.
      if (last && C && perks?.r('master_at_arms')) this.scene.time.delayedCall(140, () => {
        if (!this.active || !t.active || t.dead) return;
        RR.FX.sparks(this.scene, t.x, t.y - 4, this.swingAngle, { count: 4 });
        RR.Combat.hit(this, t, { dmg: dmg * 0.6, knock: 60, weapon: this.stats.weapon, combo: this.combo, poiseMul: C.poise });
      });
    }
  }

  // How hard the off hand hits next to the main hand: its blade's damage over the main blade's (Twin Fangs adds to it).
  offRatio() {
    const m = this.stats.weapon?.stats?.damage || 1, o = this.stats.offhand?.stats?.damage || m;
    return (o / m) * (1 + 0.1 * (this.perks()?.r('twin_fangs') || 0));
  }

  // A spear thrust: a straight streak of light along the aim, longer for the finisher and the charged dash.
  thrustFx(heavy, finisher) {
    const scene = this.scene, a = this.swingAngle, len = (this.stats.reach || 30) + (heavy ? 14 : finisher ? 6 : 0);
    const g = scene.add.graphics().setDepth(this.y + 20).setBlendMode(Phaser.BlendModes.ADD);
    const x0 = this.x + Math.cos(a) * 6, y0 = this.y - 5 + Math.sin(a) * 6, x1 = this.x + Math.cos(a) * len, y1 = this.y - 5 + Math.sin(a) * len;
    const k = { v: 1 };
    const draw = () => g.clear().lineStyle(heavy ? 3 : 2, this.weaponTint, 0.55 * k.v).lineBetween(x0, y0, x1, y1).lineStyle(1, 0xffffff, 0.9 * k.v).lineBetween(x0, y0, x1, y1);
    draw();
    scene.tweens.add({ targets: k, v: 0, duration: heavy ? 260 : 160, onUpdate: draw, onComplete: () => g.destroy() });
    RR.FX.burst(scene, x1, y1, 'fx/spark', { count: heavy ? 6 : 3, speed: 40, life: 200, tint: this.weaponTint, blend: Phaser.BlendModes.ADD });
    if (heavy) RR.FX.afterimage(this, { tint: this.weaponTint, alpha: 0.4, life: 220, blend: Phaser.BlendModes.ADD });
  }

  // A hammer's ground slam: every foe within r is struck and loses its balance. Aftershock repeats it, weaker.
  quake(r, mult, x = this.x, y = this.y + 2) {
    const scene = this.scene, perks = this.perks(), cfg = this.swingCfg || this.heavyCfg();
    RR.FX.ring(scene, x, y, { r0: 6, r1: r, color: 0xe8d8b0, ms: 300, width: 2 });
    RR.FX.ring(scene, x, y, { r0: 3, r1: r * 0.6, color: this.weaponTint, ms: 220 });
    RR.FX.dust(scene, x, y, { count: RR.FX.lowFx() ? 4 : 10, speed: 60 });
    RR.FX.shake(scene, 0.008 * mult, 200);
    RR.Audio?.play?.('hit_metal', { pitch: 0.6, vol: 0.8 });
    RR.Combat.foesOf(this, x, y, r + 8).forEach((t) => {
      if (Phaser.Math.Distance.Between(x, y, t.x, t.y) > r + 6) return;
      const dmg = this.stats.damage * cfg.mult * mult * (1 + 0.03 * (perks?.r('arms_drill') || 0)) * Phaser.Math.FloatBetween(0.9, 1.1);
      RR.Combat.hit(this, t, { dmg, knock: cfg.knock * mult, heavy: true, weapon: this.stats.weapon, poiseMul: 4 });
    });
    if (mult === 1 && perks?.r('aftershock')) scene.time.delayedCall(500, () => this.active && this.state !== 'dead' && this.quake(r * 1.25, 0.5, x, y));
  }

  // The spin of the fourth hit: four arcs around the player and a ring of steel.
  spinFx() {
    const scene = this.scene;
    for (let i = 0; i < 4; i++) scene.time.delayedCall(i * 26, () => this.active && RR.FX.slash(scene, this.x, this.y - 5, this.swingAngle + (i * Math.PI) / 2, { tint: this.weaponTint, scale: 1, offset: 9 }));
    RR.FX.ring(scene, this.x, this.y - 2, { r0: 8, r1: 28, color: this.weaponTint, ms: 240, width: 2 });
    RR.FX.shake(scene, 0.003, 100);
  }

  startCharge() {
    this.setState('heavyCharge');
    this.chargeReady = false;
    if (!RR.FX.lowFx()) {
      this.chargeFx = this.scene.add.particles(0, 0, RR.FX.key(this.scene, 'fx/spark'), {
        follow: this.weapon, speed: { min: 6, max: 18 }, lifespan: 260, frequency: 70, maxAliveParticles: 6,
        tint: this.weaponTint, alpha: { start: 0.9, end: 0 }, blendMode: Phaser.BlendModes.ADD,
      }).setDepth(this.y + 30);
    }
  }

  get rollsMax() { return Math.min(RR.PLAYER_TUNING.roll.maxRolls, 1 + Math.max(0, Math.round(this.stats.rolls || 0))); }
  get rollsLeft() { return Math.max(0, this.rollsMax - this.rollsUsed); }

  startRoll(dx, dy) {
    const T = RR.PLAYER_TUNING;
    this.rollsUsed++;
    if (!this.rollWait) this.rollWait = T.roll.cooldown; // a refill already under way keeps its time
    if (this.state === 'heavyCharge') this.cancelAction();
    const len = Math.hypot(dx, dy);
    this.rollDir = len ? { x: dx / len, y: dy / len } : { x: Math.cos(this.aimAngle), y: Math.sin(this.aimAngle) };
    this.useStamina(this.perks()?.rollCost(T.roll.stamina) ?? T.roll.stamina);
    this.setState('roll');
    this._lastImg = -1;
    this.perfectDone = false;
    this.combo = 0;
    const spin = this.rollDir.x < 0 ? -360 : 360;
    this.scene.tweens.add({ targets: this, angle: spin, duration: T.roll.time, onComplete: () => this.active && this.setAngle(0) });
    RR.FX.dust(this.scene, this.x, this.y + 1, { count: 4, speed: 22 });
    this.perks()?.onRoll(this);
    RR.bus.emit('player:roll', {});
  }

  // Weapon sprite + shadow follow the body every frame.
  syncAttachments() {
    const w = this.weapon;
    this.shadow.setPosition(Math.round(this.x), Math.round(this.y + 3));
    if (!w.visible) return;
    let ang;
    let dist = 5;
    if (this.state === 'swing' || this.state === 'heavy') {
      const arc = Phaser.Math.DegToRad(Math.min(340, this.swingCfg?.arc ?? RR.PLAYER_TUNING.light.arc) / 2 + 10);
      const p = Phaser.Math.Clamp(this.stateT / this.swingActive[1], 0, 1);
      const e = 1 - Math.pow(1 - p, 3);
      ang = this.swingAngle + this.swingDir * (-arc + 2 * arc * e);
      dist = 7;
      if (this.swingClass?.thrust && this.combo < 4) {
        // a spear pokes straight out and back instead of sweeping
        ang = this.swingAngle;
        dist = 3 + Math.sin(Math.PI * Phaser.Math.Clamp(this.stateT / (this.swingActive[1] * 1.2), 0, 1)) * (this.swingHeavy ? 14 : 10);
      }
    } else if (this.state === 'heavyCharge') {
      ang = this.aimAngle + Math.PI * 0.75 * (Math.cos(this.aimAngle) < 0 ? 1 : -1);
      dist = 4 + Math.sin(this.scene.time.now / 40) * 0.5;
    } else if (this.state === 'roll' || this.state === 'hurt') {
      ang = this.facing > 0 ? -Math.PI / 4 : -Math.PI * 0.75;
      dist = 4;
    } else {
      // Idle/walk: blade held low toward the aim, a little bob.
      ang = this.aimAngle + (Math.cos(this.aimAngle) < 0 ? -0.9 : 0.9);
      dist = 6;
    }
    const cx = this.x, cy = this.y - 6;
    let offAng = null, offDist = 5;
    if (this.offhandHit && this.state === 'swing') { // the left hand swings this time; the right blade rests
      offAng = ang; offDist = dist;
      ang = this.aimAngle + (Math.cos(this.aimAngle) < 0 ? -0.9 : 0.9); dist = 6;
    }
    w.setPosition(Math.round(cx + Math.cos(ang) * dist), Math.round(cy + Math.sin(ang) * dist));
    w.setRotation(ang + Math.PI / 4);
    w.setDepth(Math.sin(ang) < -0.2 ? this.y - 1 : this.y + 1);
    w.setAlpha(this.alpha);
    if (this.state === 'swing' || this.state === 'heavy') {
      if (this.stateT <= this.swingActive[1] && Math.floor(this.stateT / 30) !== this._lastBladeImg) {
        this._lastBladeImg = Math.floor(this.stateT / 30);
        RR.FX.afterimage(w, { tint: this.weaponTint, alpha: 0.35, life: 140, blend: Phaser.BlendModes.ADD });
      }
    }
    this.setDepth(this.y);
    this.chargeFx?.setDepth(this.y + 30);
    const o = this.offImg;
    if (o && this.offKind === 'dagger') {
      // the second dagger: held low on the other side, and out in front when its hand strikes (or for the twin stab)
      const twin = this.state === 'heavy' && this.swingCfg?.twin;
      const a = offAng ?? (twin ? this.swingAngle + 0.35 : this.aimAngle + (Math.cos(this.aimAngle) < 0 ? 0.9 : -0.9) + Math.PI * 0.15 * (Math.cos(this.aimAngle) < 0 ? 1 : -1));
      const d = offAng != null ? offDist : twin ? 7 : 5;
      o.setPosition(Math.round(cx + Math.cos(a) * d), Math.round(cy + 1 + Math.sin(a) * d)).setRotation(a + Math.PI / 4);
      o.setDepth(Math.sin(a) < -0.2 ? this.y - 1 : this.y + 1);
      o.setAlpha(this.alpha).setVisible(this.visible && w.visible);
      if (offAng != null && this.stateT <= this.swingActive[1] && Math.floor(this.stateT / 30) !== this._lastOffImg) {
        this._lastOffImg = Math.floor(this.stateT / 30);
        RR.FX.afterimage(o, { tint: this.weaponTint, alpha: 0.35, life: 140, blend: Phaser.BlendModes.ADD });
      }
    } else if (o && this.offKind === 'bow') {
      // the bow: raised toward the aim while drawing, the string pulled back with an arrow on it (v1.3);
      // slung across the back otherwise
      const up = this.state === 'draw', a = this.aimAngle;
      if (up) {
        const bx = Math.round(cx + Math.cos(a) * 7), by = Math.round(cy + 1 + Math.sin(a) * 7);
        o.setPosition(bx, by).setRotation(a + Math.PI).setDepth(Math.sin(a) > -0.2 ? this.y + 2 : this.y - 1);
        const BT = RR.BOW_TUNING, pull = Math.min(1, this.stateT / BT.draw), px = -Math.sin(a), py = Math.cos(a);
        const nx = bx - Math.cos(a) * (1 + pull * 5), ny = by - Math.sin(a) * (1 + pull * 5);
        const g = this.bowStr || (this.bowStr = this.scene.add.graphics());
        g.clear().setDepth(o.depth + 0.5).setVisible(this.visible);
        g.lineStyle(1, 0xe8e0c8, 0.9).beginPath().moveTo(bx + px * 6, by + py * 6).lineTo(nx, ny).lineTo(bx - px * 6, by - py * 6).strokePath();
        g.lineStyle(1, 0xc8b090, 1).lineBetween(nx, ny, nx + Math.cos(a) * 11, ny + Math.sin(a) * 11); // the arrow
        g.fillStyle(pull >= 1 ? 0xfff0b0 : 0xd8d8e0, 1).fillRect(Math.round(nx + Math.cos(a) * 11) - 1, Math.round(ny + Math.sin(a) * 11) - 1, 2, 2);
      } else {
        this.bowStr?.clear();
        const back = this.facing < 0 ? 1 : -1; // across the shoulders, behind the body
        o.setPosition(Math.round(this.x + back * 2), Math.round(this.y - 9)).setRotation(back * 0.55).setDepth(this.y - 1);
      }
      o.setAlpha(this.alpha).setVisible(this.visible);
    } else if (o) {
      // the shield rides on the far arm and comes up in front while blocking; the lantern hangs at the hip
      const up = this.state === 'block', a = up ? this.aimAngle : this.aimAngle + Math.PI * (Math.cos(this.aimAngle) < 0 ? -0.6 : 0.6);
      const d = up ? 7 : 4, ox = this.offKind === 'lantern' ? -this.facing * 5 : Math.cos(a) * d, oy = this.offKind === 'lantern' ? -2 : -5 + Math.sin(a) * d;
      o.setPosition(Math.round(this.x + ox), Math.round(this.y + oy));
      o.setDepth(this.offKind === 'lantern' || up ? this.y + (Math.sin(a) < -0.2 && !up ? -1 : 2) : this.y - 1);
      o.setAlpha(this.alpha).setVisible(this.visible && this.state !== 'roll');
    }
  }

  preDestroy() { this.bowStr?.destroy(); this.offImg?.destroy(); this.weapon?.destroy(); this.shadow?.destroy(); this.chargeFx?.destroy(); this.chargeRing?.destroy(); super.preDestroy?.(); }
};
