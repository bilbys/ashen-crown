// The player: tight 8-way movement, mouse aim, 3-hit light combo (LMB), charged heavy (hold RMB),
// dodge roll with i-frames (Space/Shift), stamina, HP. Talks to the rest of the game via RR.bus player:* events.
// States: idle | walk | swing | heavyCharge | heavy | roll | hurt | dead
RR.PLAYER_TUNING = {
  light: { arc: 110, reach: 22, time: 280, active: 70, activeEnd: 150, lunge: 70, comboWindow: 380, knock: 120 },
  heavy: { arc: 180, reach: 26, time: 420, active: 130, activeEnd: 220, mult: 2.2, stamina: 30, charge: 300, knock: 240, lunge: 110 },
  roll: { time: 220, speedMul: 3, iStart: 40, iEnd: 200, stamina: 25, cooldown: 120 },
  stamina: { regen: 40, delay: 600 },
  hurt: { time: 180, iframes: 400 },
  buffer: 180, // ms an attack/roll press is remembered
};

RR.WEAPON_TINT = { brisingr: 0x5aa0e8, duskreaver: 0x8a4ad0, rimeheart: 0xa8dcff, soulthirst: 0x40e0c8, stormbrand: 0xc8d0ff, grave_oath: 0x6ac070 };

RR.Player = class extends Phaser.Physics.Arcade.Sprite {
  constructor(scene, x, y) {
    super(scene, x, y, 'characters/player_idle', 0);
    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.isPlayer = true;
    // Scenes are reused on restart: reset per-run combat bookkeeping (the player is created before map spawns).
    Object.assign(scene, { _enemySpawns: [], _projectiles: [], _hazards: [], _decals: [], _dmgNums: [], _burstAlive: 0, _hitstop: null, _dying: false });
    this.setOrigin(0.5, 0.75);
    this.body.setSize(8, 5).setOffset(4, 11); // feet only, so you can walk "behind" things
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
    this.statuses = {};
    this.refreshStats();

    const saved = RR.ns('player', { hp: null, bonfire: null });
    this.maxHp = this.stats.maxHp;
    this.hp = saved.hp > 0 ? Math.min(saved.hp, this.maxHp) : this.maxHp;
    this.maxStamina = this.stats.maxStamina;
    this.stamina = this.maxStamina;

    // Input
    this.keys = scene.input.keyboard.addKeys('W,A,S,D,UP,LEFT,DOWN,RIGHT,SPACE,SHIFT');
    scene.input.mouse?.disableContextMenu();
    this.mouseAim = false;
    const onDown = (p) => {
      this.mouseAim = true;
      if (p.rightButtonDown()) { this.rmbDownAt = scene.time.now; this.buffer('heavy'); }
      else if (p.leftButtonDown()) this.buffer('light');
    };
    const onUp = (p) => { if (p.button === 2) this.rmbDownAt = null; };
    const onMove = () => { this.mouseAim = true; };
    scene.input.on('pointerdown', onDown);
    scene.input.on('pointerup', onUp);
    scene.input.on('pointermove', onMove);
    const onRollKey = () => this.buffer('roll');
    this.keys.SPACE.on('down', onRollKey);
    this.keys.SHIFT.on('down', onRollKey);
    const onEquip = () => this.refreshStats(true);
    RR.bus.on('equip:changed', onEquip);
    scene.events.once('shutdown', () => {
      scene.input.off('pointerdown', onDown); scene.input.off('pointerup', onUp); scene.input.off('pointermove', onMove);
      RR.bus.off('equip:changed', onEquip);
    });

    // Held weapon + blob shadow
    this.shadow = scene.add.image(x, y, RR.FX.key(scene, 'fx/shadow_blob', 'fx/ash')).setDepth(4).setAlpha(0.8);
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
    if (fromEquip) this.updateWeaponSprite();
  }

  updateWeaponSprite() {
    const w = this.stats.weapon;
    let key = w?.icon || 'items/swords/iron_sword';
    if (!this.scene.textures.exists(key)) key = 'items/swords/iron_sword';
    if (key !== this.weaponKey) { this.weaponKey = key; this.weapon.setTexture(key); }
    this.weaponTint = RR.WEAPON_TINT[w?.id] ?? RR.WEAPON_TINT[w?.effect] ?? 0xe8e4f0;
  }

  setSkin(prefix) {
    if (!this.scene.textures.exists(prefix + '_idle')) { console.warn('setSkin: missing', prefix + '_idle'); return; }
    this.skin = prefix;
    this.anims.stop();
    this.playBody(true);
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
    if (d > 0) { this.emitHp(d); RR.FX.damageNumber(this.scene, this.x, this.y - 14, '+' + Math.round(d), { color: 0x7ad07a }); }
    return d;
  }

  restoreStamina(n) { this.stamina = Math.min(this.maxStamina, this.stamina + n); this.emitStamina(); }

  isInvulnerable() { return this.state === 'dead' || this.scene.time.now < this.iframesUntil || (this.state === 'roll' && this.stateT >= RR.PLAYER_TUNING.roll.iStart && this.stateT <= RR.PLAYER_TUNING.roll.iEnd); }

  // Raw damage (armor is applied by RR.Combat.hit). Returns damage taken (0 when invulnerable).
  hurt(dmg, source, opts = {}) {
    if (this.state === 'dead' || (!opts.dot && this.isInvulnerable())) return 0;
    dmg = Math.max(1, Math.round(dmg));
    this.hp = Math.max(0, this.hp - dmg);
    const scene = this.scene;
    this.emitHp(-dmg);
    RR.bus.emit('player:hurt', { dmg, hp: this.hp, maxHp: this.maxHp, source: source || null });
    RR.FX.damageNumber(scene, this.x, this.y - 14, dmg, { color: 0xd04040 });
    if (opts.dot) { if (this.hp <= 0) this.die(); return dmg; }
    RR.FX.flash(this, 70);
    RR.FX.vignette(scene);
    RR.FX.shake(scene, 0.006, 150);
    RR.FX.blood(scene, this.x, this.y - 5, opts.angle, { count: 5 });
    if (this.hp <= 0) { this.die(); return dmg; }
    this.iframesUntil = scene.time.now + RR.PLAYER_TUNING.hurt.iframes;
    this.cancelAction();
    this.setState('hurt');
    const a = opts.angle ?? (source ? Phaser.Math.Angle.Between(source.x, source.y, this.x, this.y) : 0);
    const k = Math.max(110, opts.knock || 0);
    this.setVelocity(Math.cos(a) * k, Math.sin(a) * k);
    return dmg;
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

  // ---------------------------------------------------------------- state machine
  setState(s) { this.state = s; this.stateT = 0; }

  buffer(action) { this.buffered = { action, at: this.scene.time.now, fresh: true }; }

  cancelAction() {
    this.hitSet = null;
    if (this.state === 'heavyCharge') this.chargeFx?.destroy();
    this.chargeFx = null;
  }

  canAct() { return this.state === 'idle' || this.state === 'walk'; }

  moveInput() {
    const k = this.keys;
    const dx = (k.D.isDown || k.RIGHT.isDown ? 1 : 0) - (k.A.isDown || k.LEFT.isDown ? 1 : 0);
    const dy = (k.S.isDown || k.DOWN.isDown ? 1 : 0) - (k.W.isDown || k.UP.isDown ? 1 : 0);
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
    const T = RR.PLAYER_TUNING;
    this.stateT += delta;
    this.refreshStats(true); // RR.Stats is read fresh every frame (never cached across frames)
    const { dx, dy } = this.moveInput();
    if (this.state !== 'dead') this.updateAim(dx, dy);

    // Stamina regen after a short delay.
    if (this.state !== 'dead' && this.stamina < this.maxStamina && time - this.staminaUsedAt > T.stamina.delay && this.state !== 'heavyCharge' && this.state !== 'roll') {
      this.stamina = Math.min(this.maxStamina, this.stamina + T.stamina.regen * (delta / 1000));
      this.emitStamina();
    }

    // Consume buffered inputs (also lets you chain combos / roll-cancel recovery).
    // A press stays valid for T.buffer ms, and always for at least one update (long frames never eat inputs).
    const buf = this.buffered && (this.buffered.fresh || time - this.buffered.at < T.buffer) ? this.buffered.action : null;
    if (this.buffered) this.buffered.fresh = false;
    const rmbHeld = this.rmbDownAt != null && scene.input.activePointer.rightButtonDown();
    if (!rmbHeld) this.rmbDownAt = null;
    if (buf === 'roll' && (this.canAct() || (this.state === 'swing' && this.stateT > T.light.activeEnd) || this.state === 'heavyCharge') && this.stamina >= 1) {
      this.buffered = null; this.startRoll(dx, dy);
    } else if (buf === 'light' && (this.canAct() || (this.state === 'swing' && this.stateT >= this.swingTime - 40))) {
      this.buffered = null; this.startSwing(false);
    } else if (buf === 'heavy' && this.canAct()) {
      this.buffered = null;
      if (this.stamina >= T.heavy.stamina * 0.5 && rmbHeld) this.startCharge();
    }

    const speed = this.stats.moveSpeed * RR.Combat.slowOf(this);
    let vx = 0, vy = 0;
    const len = Math.hypot(dx, dy) || 1;
    switch (this.state) {
      case 'idle': case 'walk': {
        vx = (dx / len) * speed; vy = (dy / len) * speed;
        this.state = dx || dy ? 'walk' : 'idle';
        this.setVelocity(vx, vy);
        break;
      }
      case 'swing': case 'heavy': this.updateSwing(dx / len, dy / len, speed); break;
      case 'heavyCharge': {
        this.setVelocity((dx / len) * speed * 0.4, (dy / len) * speed * 0.4);
        const charged = this.stateT >= T.heavy.charge;
        if (charged && !this.chargeReady) {
          this.chargeReady = true;
          RR.FX.flash(this.weapon, 80);
          RR.FX.burst(scene, this.weapon.x, this.weapon.y, 'fx/spark', { count: 6, speed: 30, life: 250, tint: this.weaponTint, blend: Phaser.BlendModes.ADD });
        }
        if (!rmbHeld) {
          if (charged) this.startSwing(true);
          else this.setState('idle');
        }
        break;
      }
      case 'roll': {
        const r = this.rollDir;
        const t = this.stateT / T.roll.time;
        const sp = this.stats.moveSpeed * T.roll.speedMul * (t < 0.75 ? 1 : 1 - (t - 0.75) * 2.4);
        this.setVelocity(r.x * sp, r.y * sp);
        if (Math.floor(this.stateT / 60) !== this._lastImg) { this._lastImg = Math.floor(this.stateT / 60); RR.FX.afterimage(this, { tint: 0x7a4ab0, alpha: 0.45, life: 240 }); }
        if (this.stateT >= T.roll.time) { this.setAngle(0); this.setState('idle'); }
        break;
      }
      case 'hurt': {
        this.body.velocity.scale(Math.pow(0.0001, delta / 1000)); // fast friction
        if (this.stateT >= T.hurt.time) this.setState('idle');
        break;
      }
      case 'dead': this.setVelocity(0, 0); break;
    }

    // Blink while invulnerable after a hit.
    if (this.state !== 'dead' && this.state !== 'roll') this.setAlpha(time < this.iframesUntil && Math.floor(time / 60) % 2 ? 0.45 : 1);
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

  // ---------------------------------------------------------------- attacks
  startSwing(heavy) {
    const T = RR.PLAYER_TUNING, scene = this.scene;
    const cfg = heavy ? T.heavy : T.light;
    this.chargeFx?.destroy(); this.chargeFx = null; this.chargeReady = false;
    if (heavy) {
      this.useStamina(T.heavy.stamina);
      this.combo = 0;
    } else {
      const chaining = this.state === 'swing' || scene.time.now - this.lastSwingEnd < T.light.comboWindow;
      this.combo = chaining && this.combo < 3 ? this.combo + 1 : 1;
    }
    const spd = Math.max(0.4, this.stats.speed || 1);
    this.swingTime = cfg.time / spd;
    this.swingActive = [cfg.active / spd, cfg.activeEnd / spd];
    this.swingHeavy = heavy;
    this.swingAngle = this.aimAngle;
    this.swingDir = heavy ? 1 : this.combo % 2 ? 1 : -1;
    this.hitSet = new Set();
    this.slashDone = false;
    this.setState(heavy ? 'heavy' : 'swing');
    const lunge = heavy ? cfg.lunge : cfg.lunge * (this.combo === 3 ? 1.5 : 1);
    this.setVelocity(Math.cos(this.swingAngle) * lunge, Math.sin(this.swingAngle) * lunge);
    RR.FX.dust(scene, this.x, this.y + 1, { count: heavy ? 5 : 2 });
    RR.bus.emit('player:swing', { heavy, weapon: this.stats.weapon });
  }

  updateSwing(mx, my, speed) {
    const T = RR.PLAYER_TUNING;
    const [a0, a1] = this.swingActive;
    const t = this.stateT;
    // Small lunge, then rooted during active frames, then you can drift again.
    if (t < a0) this.body.velocity.scale(0.86);
    else if (t <= a1) this.body.velocity.scale(0.6);
    else this.setVelocity(mx * speed * 0.35, my * speed * 0.35);

    if (t >= a0 && !this.slashDone) {
      this.slashDone = true;
      const heavy = this.swingHeavy, finisher = !heavy && this.combo === 3;
      RR.FX.slash(this.scene, this.x, this.y - 5, this.swingAngle, {
        tint: this.weaponTint, scale: heavy ? 1.35 : finisher ? 1.15 : 0.9, flip: this.swingDir < 0, offset: heavy ? 10 : 8,
      });
      if (heavy) RR.FX.shake(this.scene, 0.002, 80);
    }
    if (t >= a0 && t <= a1) this.swingHits();
    if (t >= this.swingTime) {
      this.lastSwingEnd = this.scene.time.now;
      if (this.swingHeavy || this.combo >= 3) this.combo = 0;
      this.hitSet = null;
      this.setState('idle');
    }
  }

  swingHits() {
    const T = RR.PLAYER_TUNING;
    const heavy = this.swingHeavy, cfg = heavy ? T.heavy : T.light;
    const reachBonus = (this.stats.reach || 22) - 22;
    const targets = RR.Combat.inArc(RR.Combat.foesOf(this, this.x, this.y - 3, cfg.reach + reachBonus + 16), this.x, this.y - 3,
      this.swingAngle, Phaser.Math.DegToRad(cfg.arc / 2), cfg.reach + reachBonus);
    const finisher = !heavy && this.combo === 3;
    for (const t of targets) {
      if (this.hitSet.has(t)) continue;
      this.hitSet.add(t);
      let dmg = this.stats.damage * (heavy ? cfg.mult : finisher ? 1.5 : 1);
      dmg *= Phaser.Math.FloatBetween(0.9, 1.1);
      RR.Combat.hit(this, t, { dmg, knock: finisher ? 220 : cfg.knock, heavy, weapon: this.stats.weapon, finisher, combo: this.combo });
    }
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

  startRoll(dx, dy) {
    const T = RR.PLAYER_TUNING;
    if (this.state === 'heavyCharge') this.cancelAction();
    const len = Math.hypot(dx, dy);
    this.rollDir = len ? { x: dx / len, y: dy / len } : { x: Math.cos(this.aimAngle), y: Math.sin(this.aimAngle) };
    this.useStamina(T.roll.stamina);
    this.setState('roll');
    this._lastImg = -1;
    this.combo = 0;
    const spin = this.rollDir.x < 0 ? -360 : 360;
    this.scene.tweens.add({ targets: this, angle: spin, duration: T.roll.time, onComplete: () => this.active && this.setAngle(0) });
    RR.FX.dust(this.scene, this.x, this.y + 1, { count: 4, speed: 22 });
    RR.bus.emit('player:roll', {});
  }

  // Weapon sprite + shadow follow the body every frame.
  syncAttachments() {
    const w = this.weapon;
    this.shadow.setPosition(Math.round(this.x), Math.round(this.y + 3));
    if (!w.visible) return;
    let ang;
    let dist = 4;
    if (this.state === 'swing' || this.state === 'heavy') {
      const arc = Phaser.Math.DegToRad((this.swingHeavy ? RR.PLAYER_TUNING.heavy.arc : RR.PLAYER_TUNING.light.arc) / 2 + 10);
      const p = Phaser.Math.Clamp(this.stateT / this.swingActive[1], 0, 1);
      const e = 1 - Math.pow(1 - p, 3);
      ang = this.swingAngle + this.swingDir * (-arc + 2 * arc * e);
      dist = 6;
    } else if (this.state === 'heavyCharge') {
      ang = this.aimAngle + Math.PI * 0.75 * (Math.cos(this.aimAngle) < 0 ? 1 : -1);
      dist = 3 + Math.sin(this.scene.time.now / 40) * 0.5;
    } else if (this.state === 'roll' || this.state === 'hurt') {
      ang = this.facing > 0 ? -Math.PI / 4 : -Math.PI * 0.75;
      dist = 3;
    } else {
      // Idle/walk: blade held low toward the aim, a little bob.
      ang = this.aimAngle + (Math.cos(this.aimAngle) < 0 ? -0.9 : 0.9);
      dist = 5;
    }
    const cx = this.x, cy = this.y - 5;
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
  }

  preDestroy() { this.weapon?.destroy(); this.shadow?.destroy(); this.chargeFx?.destroy(); super.preDestroy?.(); }
};
