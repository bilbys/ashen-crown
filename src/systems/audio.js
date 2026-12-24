// AUDIO: one WebAudio graph for SFX, ambience and music. Every sound is synthesized from a recipe below
// unless a file overrides it: assets/sfx/<name>.wav|ogg|mp3 (or <name>_1, <name>_2... for random variants).
// assets/music/<region id>.ogg loops while the player is in that region (music/dungeon for any dungeon).
// API: RR.Audio.play(name, {pitch, vol, pan, x, y, delay, bus}), RR.Audio.setMuted(bool), RR.Audio.recipes,
//      RR.Audio.setAmbience(regionId), RR.Audio.renderOffline(name) (tests). Debug page: ?sfx
// Ambience moods are keyed by region id, interior id (region:enter from the Interior scene) or 'dungeon'.
(() => {
  const AC = window.AudioContext || window.webkitAudioContext;
  let SR = 44100; // set to the live context's rate so buffers never need resampling
  const A = RR.Audio = {
    ctx: null, muted: false, unlocked: false, scene: null, recipes: {},
    voices: {}, last: {}, decoded: {}, decoding: {},
    room: 0.18,            // reverb wet level (dungeons raise it)
    combat: 0, lastCombat: -1e9, boss: false,
    hp: 1, dead: false, nextBeat: 0, nextPulse: 0, pulseN: 0,
    dlg: null, phase: 'day', region: null, layer: null, music: null,
  };
  RR.AUDIO = RR.AUDIO || {};

  // ---------- Shared buffers (rendered once, usable by any context) ----------
  const mkBuf = (sec, ch, fill) => {
    const b = new AudioBuffer({ length: Math.floor(SR * sec), numberOfChannels: ch, sampleRate: SR });
    for (let c = 0; c < ch; c++) fill(b.getChannelData(c), c);
    return b;
  };
  let BUF = null;
  function buffers(rate) {
    if (BUF && (!rate || rate === SR)) return BUF;
    if (rate) SR = rate;
    BUF = {
      white: mkBuf(2, 1, (d) => { for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }),
      pink: mkBuf(2, 1, (d) => {
        let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
        for (let i = 0; i < d.length; i++) {
          const w = Math.random() * 2 - 1;
          b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759; b2 = 0.969 * b2 + w * 0.153852;
          b3 = 0.8665 * b3 + w * 0.3104856; b4 = 0.55 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.016898;
          d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11; b6 = w * 0.115926;
        }
      }),
      brown: mkBuf(2, 1, (d) => {
        let l = 0;
        for (let i = 0; i < d.length; i++) { l = (l + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = l * 3.5; }
      }),
      // Fire: sparse pops of different sizes over a faint low hiss.
      crackle: mkBuf(3, 1, (d) => {
        let pop = 0, len = 1, amp = 0, l = 0;
        for (let i = 0; i < d.length; i++) {
          if (pop <= 0 && Math.random() < 0.0009) { len = 40 + Math.random() * 260; pop = len; amp = Math.pow(Math.random(), 2.5) * 0.9 + 0.05; }
          let s = 0;
          if (pop > 0) { s = (Math.random() * 2 - 1) * amp * (pop / len) ** 2; pop--; }
          l = (l + 0.02 * (Math.random() * 2 - 1)) / 1.02;
          d[i] = s + l * 0.25;
        }
      }),
      // Reverb impulse: stereo decaying noise with a darker tail.
      ir: mkBuf(2.8, 2, (d) => {
        let lp = 0;
        for (let i = 0; i < d.length; i++) {
          const t = i / SR, k = 0.35 + 0.6 * Math.min(1, t / 1.5);
          lp += ((Math.random() * 2 - 1) - lp) * (1 - k);
          d[i] = lp * Math.exp(-t * 2.4) * (t < 0.008 ? t / 0.008 : 1);
        }
      }),
    };
    return BUF;
  }
  const curves = {};
  const distCurve = (k) => curves[k] || (curves[k] = (() => {
    const c = new Float32Array(1024);
    for (let i = 0; i < 1024; i++) { const x = i / 512 - 1; c[i] = ((1 + k) * x) / (1 + k * Math.abs(x)); }
    return c;
  })());

  // ---------- Voice builder used by recipes ----------
  class V {
    constructor(ctx, out, t, p, o) { this.ctx = ctx; this.out = out; this.t = t; this.p = p; this.o = o || {}; this.srcs = []; this.wet = 0.15; }
    gain(v = 1) { const g = this.ctx.createGain(); g.gain.value = v; return g; }
    filt(type, f, Q = 1) { const b = this.ctx.createBiquadFilter(); b.type = type; b.frequency.value = Math.min(f, 20000); b.Q.value = Q; return b; }
    osc(type, f, st = 0, sp) { const o = this.ctx.createOscillator(); o.type = type; o.frequency.value = f; this.srcs.push([o, st, sp]); return o; }
    noise(kind = 'white', st = 0, sp, rate = 1) {
      const s = this.ctx.createBufferSource(); s.buffer = buffers()[kind]; s.loop = true; s.playbackRate.value = rate;
      this.srcs.push([s, st, sp, Math.random() * 1.5]); return s;
    }
    dist(k) { const w = this.ctx.createWaveShaper(); w.curve = distCurve(k); return w; }
    c(...n) { for (let i = 0; i < n.length - 1; i++) n[i].connect(n[i + 1]); return n[n.length - 1]; }
    // Gain envelope: linear attack to peak, hold, exponential decay.
    env(peak, a, d, st = 0, h = 0) {
      const g = this.gain(0), P = g.gain, T = this.t + st;
      P.setValueAtTime(0.0001, T); P.linearRampToValueAtTime(peak, T + a);
      if (h) P.setValueAtTime(peak, T + a + h);
      P.exponentialRampToValueAtTime(0.0001, T + a + h + d); P.setValueAtTime(0, T + a + h + d + 0.005);
      return g;
    }
    sweep(param, from, to, st, dur, lin) {
      const T = this.t + st; param.setValueAtTime(from, T);
      if (lin) param.linearRampToValueAtTime(to, T + dur); else param.exponentialRampToValueAtTime(Math.max(to, 0.001), T + dur);
    }
    lfo(param, rate, depth, type = 'sine') { const o = this.osc(type, rate), g = this.gain(depth); o.connect(g); g.connect(param); return o; }
    // A decaying sine partial (bells, chimes, pings).
    ping(f, peak, d, st = 0, type = 'sine', dest = this.out) { const o = this.osc(type, f, st, st + d + 0.05); this.c(o, this.env(peak, 0.003, d, st), dest); return o; }
    // A dark bell: low, uneven partials and a soft strike. f is the note you hear.
    toll(f, peak, d, st = 0) {
      [[0.5, 0.35], [1, 1], [1.19, 0.5], [1.5, 0.45], [2.02, 0.4], [2.52, 0.2]].forEach(([r, a], i) => this.ping(f * r, peak * a, d / (1 + i * 0.35), st));
      this.burst('lowpass', 420, 0.8, peak * 0.8, 0.004, 0.09, st, 'brown');
    }
    // Breath: a slow swell of filtered air.
    breath(f, peak, a, d, st = 0) { const b = this.burst('bandpass', f, 2.5, peak, a, d, st, 'pink'); this.sweep(b.frequency, f * 0.7, f * 1.3, st, a + d); return b; }
    // A pitch-dropping sine thump (kicks, impacts, heartbeats).
    thump(f0, f1, peak, d, st = 0, dest = this.out) {
      const o = this.osc('sine', f0, st, st + d + 0.05); this.sweep(o.frequency, f0, f1, st, d);
      this.c(o, this.env(peak, 0.004, d, st), dest); return o;
    }
    // A filtered noise burst.
    burst(type, f, Q, peak, a, d, st = 0, kind = 'white', dest = this.out) {
      const n = this.noise(kind, st, st + a + d + 0.05), b = this.filt(type, f, Q);
      this.c(n, b, this.env(peak, a, d, st), dest); return b;
    }
    start(dur) {
      this.srcs.forEach(([n, st, sp, off]) => { n.start(this.t + st, off || 0); n.stop(this.t + (sp ?? dur) + 0.02); });
      return this.t + dur;
    }
  }

  // ---------- Synth recipes: (v, pitch, opts) => duration in seconds ----------
  // House style: dark and heavy. Use low tolls, dull iron, leather, stone and breath. No bright chimes: keep clear tones under about 900 Hz.
  const R = A.recipes;
  R.swing = (v, p) => {
    const b = v.burst('bandpass', 2000 * p, 1.6, 0.9, 0.025, 0.12);
    v.sweep(b.frequency, 2200 * p, 550 * p, 0, 0.13);
    v.burst('highpass', 5500 * p, 0.7, 0.12, 0.02, 0.07);
    return 0.17;
  };
  R.swing_heavy = (v, p) => {
    const b = v.burst('bandpass', 1200 * p, 1.3, 1, 0.06, 0.2, 0, 'pink');
    v.sweep(b.frequency, 1300 * p, 280 * p, 0, 0.24);
    v.thump(75 * p, 38, 0.6, 0.2, 0.07);
    v.burst('highpass', 3500 * p, 0.7, 0.08, 0.05, 0.1);
    return 0.32;
  };
  R.hit_flesh = (v, p) => {
    v.burst('lowpass', 900 * p, 0.8, 1, 0.002, 0.08);
    v.thump(95 * p, 42, 0.9, 0.12);
    v.burst('bandpass', 1700 * p, 2.5, 0.35, 0.001, 0.035);
    v.burst('lowpass', 500 * p, 4, 0.3, 0.01, 0.1, 0.02, 'brown'); // wet squish tail
    return 0.16;
  };
  R.hit_bone = (v, p) => {
    v.ping(640 * p, 0.16, 0.03, 0, 'triangle');
    v.ping(880 * p, 0.1, 0.03, 0.012, 'triangle');
    v.burst('bandpass', 1500 * p, 1.2, 0.6, 0.001, 0.045);
    const o = v.ping(230 * p, 0.45, 0.07, 0, 'triangle'); v.sweep(o.frequency, 230 * p, 120 * p, 0, 0.07);
    v.burst('lowpass', 500 * p, 1, 0.35, 0.002, 0.08, 0.01, 'brown');
    return 0.14;
  };
  R.hit_metal = (v, p) => { // a blade on old plate: more clank than ring
    [1, 1.47, 2.09, 2.71].forEach((r, i) => v.ping(255 * p * r, 0.2 / (i + 1), 0.24 / (1 + i * 0.4), 0, 'triangle'));
    v.burst('bandpass', 1500 * p, 0.9, 0.6, 0.001, 0.045);
    v.thump(120 * p, 55, 0.65, 0.1);
    v.wet = 0.3;
    return 0.35;
  };
  R.crit = (v, p) => { // a deep crunch and a sub drop
    [1, 1.47, 2.2].forEach((r, i) => v.ping(260 * p * r, 0.3 / (i + 1), 0.4 / (1 + i * 0.5), 0.01, 'triangle'));
    v.burst('lowpass', 2200 * p, 0.7, 0.9, 0.001, 0.1);
    v.thump(130 * p, 30, 1, 0.38);
    for (let i = 0; i < 3; i++) v.burst('bandpass', (500 + Math.random() * 700) * p, 2.5, 0.45, 0.001, 0.04, 0.02 + i * 0.025);
    v.wet = 0.4;
    return 0.6;
  };
  R.roll = (v, p) => {
    const n = v.noise('brown', 0, 0.26), lp = v.filt('lowpass', 400 * p, 1.2), e = v.env(0.9, 0.08, 0.15);
    lp.frequency.setValueAtTime(350 * p, v.t); lp.frequency.linearRampToValueAtTime(1300 * p, v.t + 0.09); lp.frequency.exponentialRampToValueAtTime(280 * p, v.t + 0.24);
    v.c(n, lp, e, v.out);
    v.burst('bandpass', 3000 * p, 1, 0.07, 0.05, 0.12, 0, 'pink');
    v.thump(90 * p, 50, 0.2, 0.1, 0.16);
    return 0.28;
  };
  R.hurt = (v, p) => {
    const o = v.osc('sawtooth', 180 * p, 0, 0.2); v.sweep(o.frequency, 190 * p, 85 * p, 0, 0.16);
    const fm = v.filt('bandpass', 750 * p, 3), lp = v.filt('lowpass', 1600 * p, 0.7);
    v.c(o, v.dist(12), fm, lp, v.env(0.55, 0.01, 0.16), v.out);
    v.thump(85 * p, 40, 0.8, 0.12);
    v.burst('lowpass', 1200 * p, 0.8, 0.5, 0.002, 0.06);
    return 0.22;
  };
  R.player_death = (v, p) => {
    const lp = v.filt('lowpass', 2000, 1.5); v.sweep(lp.frequency, 1800 * p, 160, 0, 2.2);
    const e = v.env(0.45, 0.3, 2.2, 0, 0.2); v.c(lp, e, v.out);
    [110, 110.9, 164.8, 130.8].forEach((f) => { const o = v.osc('sawtooth', f * p, 0, 3); v.sweep(o.frequency, f * p, f * p * 0.38, 0, 2.5); o.connect(lp); });
    v.thump(60, 25, 1, 1.4);
    v.burst('bandpass', 600, 2, 0.25, 0.25, 1.4, 0.1, 'pink');
    [1, 2.4, 3.9, 5.3].forEach((r, i) => v.ping(98 * r, 0.18 / (i + 1), 2.4, 0.5)); // funeral bell
    v.wet = 0.55;
    return 3.2;
  };
  R.enemy_windup = (v, p) => {
    const b = v.burst('bandpass', 4800 * p, 0.9, 0.35, 0.28, 0.12);
    v.sweep(b.frequency, 3000 * p, 6000 * p, 0, 0.35);
    const o = v.osc('sawtooth', 68 * p, 0, 0.45), lp = v.filt('lowpass', 320 * p, 2), am = v.gain(0.5), e = v.env(0.6, 0.25, 0.15);
    v.lfo(am.gain, 24, 0.5);
    v.c(o, v.dist(6), lp, am, e, v.out);
    return 0.45;
  };
  R.death_enemy = (v, p) => {
    v.thump(85 * p, 38, 0.8, 0.2);
    v.burst('lowpass', 600 * p, 1, 0.4, 0.005, 0.15, 0, 'brown');
    for (let i = 0; i < 6; i++) {
      const st = 0.04 + Math.random() * 0.32, f = (1300 + Math.random() * 2200) * p;
      v.burst('bandpass', f, 5, 0.6, 0.001, 0.03, st);
      v.ping(f * 0.37, 0.12, 0.04, st, 'triangle');
    }
    return 0.45;
  };
  R.bonfire_kindle = (v, p) => {
    const n = v.noise('pink', 0, 2), lp = v.filt('lowpass', 300, 1);
    lp.frequency.setValueAtTime(250 * p, v.t); lp.frequency.exponentialRampToValueAtTime(3500 * p, v.t + 0.7); lp.frequency.exponentialRampToValueAtTime(700 * p, v.t + 1.8);
    v.c(n, lp, v.env(0.6, 0.65, 1.1), v.out);
    const s = v.osc('sine', 55 * p, 0, 2); v.sweep(s.frequency, 50 * p, 82 * p, 0, 0.8);
    v.c(s, v.env(0.5, 0.6, 1.2), v.out);
    const c = v.noise('crackle', 0.3, 2), hp = v.filt('highpass', 1200, 0.7); v.c(c, hp, v.env(0.9, 0.3, 1.3, 0.3), v.out);
    [146.8, 220, 293.7].forEach((f, i) => { const o = v.osc('triangle', f * p, 0.5, 2.1); v.c(o, v.env(0.05, 0.5, 1.1, 0.5 + i * 0.08), v.out); });
    v.wet = 0.35;
    return 2.1;
  };
  R.pickup = (v, p) => { // into the satchel: leather and a soft knock
    v.burst('bandpass', 800 * p, 1.2, 1.1, 0.015, 0.1, 0, 'pink');
    v.thump(150 * p, 70, 0.5, 0.09, 0.05);
    v.ping(293.7 * p, 0.16, 0.14, 0.05, 'triangle');
    v.burst('lowpass', 420 * p, 1, 0.35, 0.004, 0.08, 0.05, 'brown');
    return 0.28;
  };
  R.pickup_gold = (v, p) => { // worn coins dropped in a purse
    for (let i = 0; i < 3; i++) {
      const st = i * 0.05 + Math.random() * 0.03, f = (520 + Math.random() * 240) * p;
      v.ping(f, 0.16, 0.05, st, 'triangle'); v.ping(f * 1.48, 0.07, 0.04, st);
      v.burst('bandpass', 1500 * p, 1.6, 0.28, 0.001, 0.02, st);
    }
    v.burst('lowpass', 500 * p, 1, 0.45, 0.005, 0.09, 0.06, 'brown');
    v.thump(120 * p, 65, 0.25, 0.07, 0.1);
    return 0.3;
  };
  R.pickup_rare = (v, p) => { // a distant toll and a cold breath
    v.toll(146.8 * p, 0.24, 1.3);
    [146.8, 174.6, 220].forEach((f, i) => v.c(v.osc('triangle', f * p, 0.05, 1.5), v.env(0.08, 0.35, 0.8, 0.05 + i * 0.05), v.out));
    v.breath(520 * p, 0.45, 0.3, 0.7, 0.05);
    v.wet = 0.6;
    return 1.5;
  };
  R.legendary_sting = (v, p) => {
    const lp = v.filt('lowpass', 400, 2); lp.frequency.setValueAtTime(350, v.t); lp.frequency.exponentialRampToValueAtTime(2600, v.t + 0.35); lp.frequency.exponentialRampToValueAtTime(700, v.t + 2.2);
    v.c(lp, v.env(0.32, 0.25, 2.1, 0, 0.15), v.out);
    [110, 220, 261.6, 329.6, 440].forEach((f) => [-7, 7].forEach((d) => { const o = v.osc('sawtooth', f * p, 0, 2.6); o.detune.value = d; o.connect(lp); }));
    v.toll(110 * p, 0.3, 2.3, 0.02);
    v.thump(70, 30, 0.9, 0.9);
    v.burst('lowpass', 1500, 0.7, 0.3, 0.002, 0.5, 0, 'pink');
    v.wet = 0.6;
    return 2.6;
  };
  R.chest_open = (v, p) => {
    const o = v.osc('sawtooth', 110 * p, 0, 0.42); v.lfo(o.frequency, 17, 30); v.sweep(o.frequency, 95 * p, 150 * p, 0, 0.4, true);
    v.c(o, v.filt('bandpass', 950 * p, 7), v.env(0.6, 0.06, 0.3, 0, 0.05), v.out);
    v.thump(90 * p, 45, 0.7, 0.15, 0.42);
    v.burst('lowpass', 700 * p, 1, 0.45, 0.002, 0.1, 0.42);
    v.breath(380 * p, 0.35, 0.12, 0.35, 0.42); // stale air
    v.wet = 0.25;
    return 0.95;
  };
  R.potion_drink = (v, p) => {
    for (let i = 0; i < 3; i++) {
      const st = i * 0.17;
      v.thump(320 * p, 150 * p, 0.35, 0.09, st);
      const b = v.burst('bandpass', 500 * p, 9, 0.6, 0.01, 0.08, st + 0.02);
      v.sweep(b.frequency, 450 * p, 1400 * p, st + 0.02, 0.08);
    }
    v.breath(600 * p, 0.5, 0.12, 0.35, 0.58); // a ragged breath out
    v.ping(146.8 * p, 0.12, 0.5, 0.6, 'triangle');
    v.wet = 0.3;
    return 1.2;
  };
  R.equip = (v, p) => { // straps and a dull buckle
    v.burst('bandpass', 950 * p, 1, 1.2, 0.012, 0.09, 0, 'pink');
    v.ping(430 * p, 0.12, 0.09, 0.05, 'triangle'); v.ping(640 * p, 0.06, 0.07, 0.05, 'triangle');
    v.thump(140 * p, 60, 0.6, 0.1, 0.04);
    v.burst('lowpass', 700, 1, 0.35, 0.01, 0.1, 0.07, 'brown');
    return 0.27;
  };
  R.ui_hover = (v, p) => { v.burst('bandpass', 650 * p, 1.4, 0.7, 0.004, 0.025, 0, 'pink'); v.thump(130 * p, 95, 0.1, 0.03); return 0.05; };
  R.ui_click = (v, p) => { // a knuckle on old wood
    v.thump(190 * p, 80, 0.5, 0.06);
    v.ping(300 * p, 0.14, 0.04, 0, 'triangle');
    v.burst('bandpass', 1100 * p, 1.5, 0.3, 0.001, 0.02);
    v.burst('lowpass', 500, 1, 0.25, 0.002, 0.05, 0.005, 'brown');
    return 0.1;
  };
  R.ui_open = (v, p) => {
    const b = v.burst('bandpass', 800 * p, 1.2, 0.5, 0.08, 0.14, 0, 'pink'); v.sweep(b.frequency, 700 * p, 2600 * p, 0, 0.2);
    v.thump(115 * p, 60, 0.45, 0.12, 0.02);
    return 0.26;
  };
  R.ui_close = (v, p) => {
    const b = v.burst('bandpass', 2500 * p, 1.2, 0.45, 0.04, 0.12, 0, 'pink'); v.sweep(b.frequency, 2600 * p, 650 * p, 0, 0.16);
    v.thump(100 * p, 55, 0.45, 0.1, 0.08);
    return 0.22;
  };
  R.page_turn = (v, p) => {
    for (let i = 0; i < 5; i++) v.burst('bandpass', (1500 + i * 500) * p, 1.4, 0.3 + i * 0.05, 0.02, 0.05, i * 0.045, 'pink');
    v.burst('highpass', 3500 * p, 0.7, 0.12, 0.08, 0.1, 0.08);
    return 0.35;
  };
  R.quest_start = (v, p) => {
    const lp = v.filt('lowpass', 900 * p, 1.5); v.c(lp, v.env(0.3, 0.12, 0.9, 0, 0.35), v.out);
    [110, 164.8, 220].forEach((f) => [-6, 6].forEach((d) => { const o = v.osc('sawtooth', f * p, 0, 1.5); o.detune.value = d; o.connect(lp); }));
    v.thump(80, 40, 0.8, 0.3);
    v.burst('lowpass', 900, 0.8, 0.3, 0.002, 0.25, 0, 'brown');
    v.wet = 0.45;
    return 1.5;
  };
  R.quest_complete = (v, p) => { // two low tolls over a mournful D minor swell
    v.toll(146.8 * p, 0.3, 1.8); v.toll(110 * p, 0.26, 1.6, 0.42);
    const lp = v.filt('lowpass', 620, 1); v.c(lp, v.env(0.16, 0.5, 1.2, 0.2, 0.2), v.out);
    [73.4, 110, 146.8, 174.6].forEach((f) => [-5, 5].forEach((d) => { const o = v.osc('sawtooth', f * p, 0.2, 2.2); o.detune.value = d; o.connect(lp); }));
    v.wet = 0.6;
    return 2.2;
  };
  R.level_up = (v, p) => { // quiet: embers drawn in, then one deep toll
    v.breath(300 * p, 0.5, 0.5, 0.6);
    v.toll(146.8 * p, 0.3, 2, 0.35);
    [146.8, 174.6, 220].forEach((f) => v.c(v.osc('triangle', f * p, 0.2, 2.3), v.env(0.06, 0.5, 1.2, 0.2), v.out));
    v.c(v.noise('crackle', 0.2, 1.6), v.filt('lowpass', 1800), v.env(0.3, 0.3, 0.9, 0.2), v.out);
    v.wet = 0.65;
    return 2.4;
  };
  R.dialogue_tick = (v, p) => {
    const o = v.osc('square', (260 + Math.random() * 60) * p, 0, 0.05);
    v.c(o, v.filt('lowpass', 1100, 1), v.env(0.14, 0.003, 0.03), v.out);
    return 0.05;
  };
  R.boss_roar = (v, p) => {
    const f1 = v.filt('bandpass', 420 * p, 4), f2 = v.filt('bandpass', 1100 * p, 5), mix = v.gain(1);
    v.sweep(f1.frequency, 380 * p, 620 * p, 0, 0.5); f1.frequency.exponentialRampToValueAtTime(300 * p, v.t + 2);
    f1.connect(mix); f2.connect(mix); v.c(mix, v.dist(20), v.filt('lowpass', 3000, 0.7), v.env(0.7, 0.18, 0.9, 0, 0.8), v.out);
    [62, 63.3, 92.5].forEach((f) => { const o = v.osc('sawtooth', f * p, 0, 2.1); v.sweep(o.frequency, f * p * 1.15, f * p * 0.8, 0, 2); v.lfo(o.frequency, 7, 3); o.connect(f1); o.connect(f2); });
    const n = v.noise('pink', 0, 2.1), am = v.gain(0.5); v.lfo(am.gain, 31, 0.5); v.c(n, v.filt('bandpass', 320, 1.5), am, f1);
    v.thump(48, 28, 0.9, 1.6, 0.05);
    v.wet = 0.5;
    return 2.2;
  };
  R.brisingr_ignite = (v, p) => {
    const n = v.noise('pink', 0, 1.6), lp = v.filt('lowpass', 200, 1.2);
    lp.frequency.setValueAtTime(180 * p, v.t); lp.frequency.exponentialRampToValueAtTime(4500 * p, v.t + 0.35); lp.frequency.exponentialRampToValueAtTime(900 * p, v.t + 1.4);
    v.c(n, lp, v.env(0.8, 0.3, 1.1), v.out);
    v.c(v.noise('crackle', 0.15, 1.6), v.filt('highpass', 1000), v.env(0.8, 0.2, 1.1, 0.15), v.out);
    v.thump(62, 32, 0.8, 0.45);
    [220, 261.6, 329.6, 440].forEach((f, i) => { const o = v.osc('sine', f * p, 0.2, 1.6); v.lfo(o.frequency, 4 + i, 3); v.c(o, v.env(0.05, 0.3, 0.9, 0.2 + i * 0.05), v.out); });
    v.wet = 0.4;
    return 1.6;
  };
  R.blue_fire_loop = (v, p) => {
    const n = v.noise('pink', 0, 1.2), am = v.gain(0.6); v.lfo(am.gain, 9, 0.35);
    v.c(n, v.filt('lowpass', 1500 * p, 0.8), am, v.env(0.6, 0.25, 0.7, 0, 0.2), v.out);
    v.c(v.noise('crackle', 0, 1.2), v.filt('highpass', 1400), v.env(0.6, 0.2, 0.8), v.out);
    return 1.2;
  };
  R.freeze = (v, p) => { // ice taking hold: creaks, cracks and a cold hum
    const b = v.burst('bandpass', 900 * p, 1.2, 0.5, 0.3, 0.35, 0, 'pink'); v.sweep(b.frequency, 500 * p, 1900 * p, 0, 0.6);
    for (let i = 0; i < 7; i++) v.burst('bandpass', (700 + Math.random() * 1100) * p, 6, 0.7, 0.001, 0.03, i * 0.055 + Math.random() * 0.02);
    [207.7, 246.9, 311.1].forEach((f, i) => v.ping(f * p, 0.1, 0.6, i * 0.08));
    v.burst('lowpass', 1300 * p, 1, 0.6, 0.001, 0.06, 0.38);
    v.thump(160 * p, 55, 0.5, 0.16, 0.38);
    v.wet = 0.45;
    return 0.9;
  };
  R.shatter = (v, p) => { // thick ice or stone giving way, not glass
    for (let i = 0; i < 9; i++) v.burst('bandpass', (600 + Math.random() * 1500) * p, 4, 0.5, 0.001, 0.03 + Math.random() * 0.05, Math.random() * 0.25);
    for (let i = 0; i < 4; i++) v.ping((380 + Math.random() * 420) * p, 0.1, 0.08, Math.random() * 0.2, 'triangle');
    v.burst('lowpass', 1800 * p, 0.7, 0.8, 0.001, 0.2);
    v.thump(140 * p, 40, 0.8, 0.2);
    v.wet = 0.35;
    return 0.55;
  };
  R.lightning = (v, p) => {
    v.c(v.noise('white', 0, 0.15), v.dist(30), v.env(0.7, 0.001, 0.09), v.out);
    const z = v.osc('sawtooth', 3000 * p, 0, 0.08); v.sweep(z.frequency, 3500 * p, 150 * p, 0, 0.07); v.c(z, v.env(0.25, 0.001, 0.07), v.out);
    const n = v.noise('brown', 0.02, 1.5), am = v.gain(0.6); v.lfo(am.gain, 9, 0.4, 'square');
    v.c(n, v.filt('lowpass', 260, 0.7), am, v.env(1, 0.05, 1.3, 0.02), v.out);
    v.thump(55, 28, 0.8, 0.9, 0.03);
    v.wet = 0.5;
    return 1.5;
  };
  R.soul_whoosh = (v, p) => {
    const b = v.burst('bandpass', 400 * p, 7, 1, 0.25, 0.45, 0, 'pink');
    b.frequency.setValueAtTime(300 * p, v.t); b.frequency.exponentialRampToValueAtTime(1900 * p, v.t + 0.3); b.frequency.exponentialRampToValueAtTime(450 * p, v.t + 0.7);
    const o = v.osc('sine', 440 * p, 0.05, 0.8); v.sweep(o.frequency, 420 * p, 880 * p, 0.05, 0.5); v.lfo(o.frequency, 6, 14);
    v.c(o, v.env(0.08, 0.2, 0.45, 0.05), v.out);
    v.wet = 0.6;
    return 0.8;
  };
  R.shadow_bolt = (v, p) => {
    const o = v.osc('sawtooth', 420 * p, 0, 0.45); v.sweep(o.frequency, 460 * p, 70 * p, 0, 0.35);
    v.c(o, v.dist(10), v.filt('lowpass', 1300 * p, 2), v.env(0.4, 0.02, 0.35), v.out);
    const b = v.burst('bandpass', 900 * p, 2, 0.6, 0.05, 0.3, 0, 'pink'); v.sweep(b.frequency, 1600 * p, 300 * p, 0, 0.35);
    v.thump(70, 35, 0.6, 0.3, 0.05);
    v.wet = 0.35;
    return 0.45;
  };
  R.ghoul_screech = (v, p) => {
    const o = v.osc('sawtooth', 600 * p, 0, 0.7); o.frequency.setValueAtTime(560 * p, v.t); o.frequency.linearRampToValueAtTime(920 * p, v.t + 0.18); o.frequency.exponentialRampToValueAtTime(430 * p, v.t + 0.62);
    v.lfo(o.frequency, 13, 35);
    const f1 = v.filt('bandpass', 1250 * p, 5), f2 = v.filt('bandpass', 2600 * p, 6), mix = v.gain(1);
    o.connect(f1); o.connect(f2); f1.connect(mix); f2.connect(mix);
    v.c(mix, v.dist(14), v.env(0.45, 0.05, 0.5, 0, 0.08), v.out);
    v.burst('bandpass', 3000 * p, 1, 0.25, 0.05, 0.45, 0, 'white');
    v.wet = 0.3;
    return 0.7;
  };
  R.wolf_howl = (v, p) => {
    const o = v.osc('triangle', 300 * p, 0, 1.9);
    o.frequency.setValueAtTime(290 * p, v.t); o.frequency.exponentialRampToValueAtTime(530 * p, v.t + 0.45);
    o.frequency.linearRampToValueAtTime(500 * p, v.t + 1.1); o.frequency.exponentialRampToValueAtTime(300 * p, v.t + 1.75);
    v.lfo(o.frequency, 5, 6);
    const o2 = v.osc('sine', 600 * p, 0, 1.9); v.lfo(o2.frequency, 5, 12);
    o2.frequency.setValueAtTime(580 * p, v.t); o2.frequency.exponentialRampToValueAtTime(1060 * p, v.t + 0.45); o2.frequency.exponentialRampToValueAtTime(600 * p, v.t + 1.75);
    const e = v.env(0.5, 0.3, 0.75, 0, 0.7), bp = v.filt('bandpass', 900 * p, 1.2), g2 = v.gain(0.25);
    o.connect(bp); o2.connect(g2); g2.connect(bp); v.c(bp, e, v.out);
    v.burst('bandpass', 1200 * p, 1, 0.06, 0.3, 1.2, 0, 'pink');
    v.wet = 0.65;
    return 1.9;
  };
  R.slime_squelch = (v, p) => {
    v.burst('lowpass', 500 * p, 2, 0.8, 0.005, 0.15, 0, 'brown');
    const o = v.thump(220 * p, 55, 0.55, 0.2); v.lfo(o.frequency, 28, 40);
    const b = v.burst('bandpass', 300 * p, 10, 0.7, 0.01, 0.18, 0.03); v.sweep(b.frequency, 280 * p, 1300 * p, 0.03, 0.17);
    return 0.3;
  };
  R.bat_screech = (v, p) => {
    for (let i = 0; i < 3; i++) {
      const st = i * 0.065, o = v.osc('sine', 1500 * p, st, st + 0.06); v.sweep(o.frequency, 1500 * p, 2300 * p, st, 0.05);
      const sq = v.osc('square', 760 * p, st, st + 0.06); v.sweep(sq.frequency, 760 * p, 1150 * p, st, 0.05);
      const e = v.env(0.3, 0.005, 0.05, st); o.connect(e); v.c(sq, v.gain(0.12), e); e.connect(v.out);
    }
    return 0.25;
  };
  R.footstep = (v, p, o) => {
    const s = o.surface || 'dirt';
    if (s === 'snow') for (let i = 0; i < 4; i++) v.burst('bandpass', (2200 + Math.random() * 1500) * p, 1.5, 0.35, 0.002, 0.02, i * 0.018 + Math.random() * 0.01);
    else if (s === 'stone') { v.burst('highpass', 1500 * p, 1, 0.35, 0.001, 0.03); v.thump(160 * p, 90, 0.35, 0.05); }
    else if (s === 'mud') { v.burst('lowpass', 450 * p, 3, 0.7, 0.01, 0.09, 0, 'brown'); const b = v.burst('bandpass', 400 * p, 8, 0.35, 0.01, 0.06, 0.04); v.sweep(b.frequency, 350 * p, 900 * p, 0.04, 0.06); }
    else if (s === 'grass') { v.burst('bandpass', 2600 * p, 0.8, 0.25, 0.01, 0.05, 0, 'pink'); v.thump(110 * p, 60, 0.3, 0.05); }
    else { v.burst('lowpass', 800 * p, 1, 0.6, 0.003, 0.06, 0, 'pink'); v.thump(120 * p, 60, 0.35, 0.05); }
    return 0.13;
  };
  R.heartbeat = (v, p) => {
    v.thump(72 * p, 42, 1, 0.16); v.burst('lowpass', 180, 1, 0.4, 0.005, 0.08, 0, 'brown');
    v.thump(64 * p, 38, 0.75, 0.18, 0.27); v.burst('lowpass', 160, 1, 0.3, 0.005, 0.08, 0.27, 'brown');
    return 0.5;
  };
  // Ambient one-shots and the combat pulse.
  R.bell = (v, p) => {
    [0.5, 1, 1.19, 1.5, 2, 2.52, 3.01].forEach((r, i) => v.ping(220 * p * r, [0.18, 0.25, 0.12, 0.1, 0.08, 0.05, 0.04][i], 3.5 / (1 + i * 0.3), 0, 'sine'));
    v.wet = 0.7;
    return 3.6;
  };
  R.drip = (v, p) => { const o = v.ping(420 * p, 0.35, 0.07); v.sweep(o.frequency, 380 * p, 820 * p, 0, 0.06); v.wet = 0.8; return 0.15; };
  R.bubble = (v, p) => { const o = v.ping(300 * p, 0.35, 0.08); v.sweep(o.frequency, 220 * p, 700 * p, 0, 0.07); v.burst('lowpass', 400, 2, 0.2, 0.005, 0.05, 0, 'brown'); return 0.15; };
  R.ember_pop = (v, p) => { v.burst('bandpass', 2500 * p, 2, 0.6, 0.001, 0.02); v.burst('highpass', 5000, 1, 0.2, 0.001, 0.04, 0.01); return 0.08; };
  R.creak = (v, p) => {
    const o = v.osc('sawtooth', 80 * p, 0, 0.6); v.lfo(o.frequency, 11, 15); v.sweep(o.frequency, 70 * p, 120 * p, 0, 0.55, true);
    v.c(o, v.filt('bandpass', 700 * p, 8), v.env(0.4, 0.15, 0.35, 0, 0.1), v.out);
    return 0.65;
  };
  R.pulse = (v, p, o) => {
    v.thump((o.accent ? 62 : 55) * p, 34, 1, 0.3);
    v.burst('lowpass', 300, 1, o.accent ? 0.5 : 0.3, 0.002, 0.15, 0, 'brown');
    if (o.accent) v.burst('bandpass', 1800, 2, 0.12, 0.002, 0.08);
    v.wet = 0.3;
    return 0.35;
  };

  // ---------- v0.4: combat ----------
  R.perfect_dodge = (v, p) => { // the blow passes: air torn open, then a low hum
    const b = v.burst('bandpass', 900 * p, 1.3, 0.8, 0.03, 0.24, 0, 'pink'); v.sweep(b.frequency, 1700 * p, 260 * p, 0, 0.28);
    v.thump(110 * p, 40, 0.35, 0.3, 0.04);
    [1, 1.5, 2.02].forEach((r, i) => v.ping(220 * p * r, 0.18 / (i + 1), 0.6 / (1 + i * 0.4), 0.04));
    v.wet = 0.5;
    return 0.8;
  };
  R.charge_ready = (v, p) => {
    const o = v.osc('sawtooth', 110 * p, 0, 0.4); v.sweep(o.frequency, 70 * p, 180 * p, 0, 0.3);
    v.c(o, v.filt('lowpass', 900 * p, 3), v.env(0.3, 0.25, 0.1), v.out);
    v.thump(90 * p, 40, 0.9, 0.25, 0.28);
    v.burst('lowpass', 1200, 0.8, 0.4, 0.002, 0.12, 0.28, 'brown');
    [1, 1.5, 2.02].forEach((r, i) => v.ping(130.8 * p * r, 0.14 / (i + 1), 0.5, 0.28));
    v.wet = 0.35;
    return 0.85;
  };
  R.stagger = (v, p) => {
    for (let i = 0; i < 5; i++) v.burst('bandpass', (900 + Math.random() * 1400) * p, 3, 0.55, 0.001, 0.035, i * 0.018 + Math.random() * 0.01);
    v.thump(110 * p, 45, 0.9, 0.16);
    v.burst('lowpass', 700 * p, 1, 0.5, 0.002, 0.1, 0, 'brown');
    return 0.25;
  };
  R.shield_block = (v, p) => {
    [1, 1.47, 2.09, 2.83, 3.9].forEach((r, i) => v.ping(215 * p * r, 0.22 / (i + 1), 0.3 / (1 + i * 0.3), 0, i ? 'sine' : 'triangle'));
    v.burst('bandpass', 1400 * p, 0.9, 0.7, 0.001, 0.05);
    v.thump(140 * p, 55, 0.8, 0.13);
    v.wet = 0.3;
    return 0.45;
  };
  R.grapple_chain = (v, p) => {
    const b = v.burst('bandpass', 2000 * p, 2, 0.4, 0.02, 0.18); v.sweep(b.frequency, 3000 * p, 1200 * p, 0, 0.2);
    for (let i = 0; i < 9; i++) { const st = 0.02 + i * 0.03 + Math.random() * 0.012, f = (420 + Math.random() * 380) * p; v.ping(f, 0.1, 0.035, st, 'triangle'); v.burst('bandpass', f * 3, 3, 0.35, 0.001, 0.02, st); }
    [1, 2.4, 3.7].forEach((r, i) => v.ping(230 * p * r, 0.2 / (i + 1), 0.2, 0.32)); // the hook bites
    v.thump(140 * p, 60, 0.55, 0.1, 0.32);
    v.burst('bandpass', 1500, 0.8, 0.4, 0.001, 0.04, 0.32);
    v.wet = 0.25;
    return 0.65;
  };
  // Corrupted Isildur: lower, longer and dirtier than boss_roar.
  R.isildur_roar = (v, p) => {
    const f1 = v.filt('bandpass', 300 * p, 3), f2 = v.filt('bandpass', 800 * p, 4), f3 = v.filt('bandpass', 1900 * p, 6), mix = v.gain(1), am = v.gain(0.6);
    f1.frequency.setValueAtTime(240 * p, v.t); f1.frequency.exponentialRampToValueAtTime(480 * p, v.t + 0.6); f1.frequency.exponentialRampToValueAtTime(200 * p, v.t + 2.6);
    v.lfo(am.gain, 23, 0.4);
    [f1, f2, f3].forEach((f) => f.connect(mix));
    v.c(mix, am, v.dist(40), v.filt('lowpass', 2400, 0.7), v.env(0.6, 0.3, 1.2, 0, 1.1), v.out);
    [41, 41.8, 61.5, 82.4].forEach((f) => { const o = v.osc('sawtooth', f * p, 0, 2.8); v.sweep(o.frequency, f * p * 1.2, f * p * 0.75, 0, 2.6); v.lfo(o.frequency, 5.5, 2.5); o.connect(f1); o.connect(f2); o.connect(f3); });
    v.c(v.noise('pink', 0, 2.8), v.filt('bandpass', 260, 1.2), f1);
    v.thump(42, 22, 1, 2, 0.05);
    v.burst('lowpass', 200, 0.8, 0.6, 0.3, 1.8, 0, 'brown');
    v.wet = 0.6;
    return 2.9;
  };
  R.boss_intro = (v, p) => {
    const lp = v.filt('lowpass', 200, 2); lp.frequency.setValueAtTime(150, v.t); lp.frequency.exponentialRampToValueAtTime(1400, v.t + 1.2); lp.frequency.exponentialRampToValueAtTime(300, v.t + 2.8);
    v.c(lp, v.env(0.35, 1, 1.6, 0, 0.3), v.out);
    [36.7, 55, 73.4, 77.8].forEach((f) => [-8, 8].forEach((d) => { const o = v.osc('sawtooth', f * p, 0, 3); o.detune.value = d; o.connect(lp); }));
    [0.5, 1, 1.19, 1.5, 2, 2.52].forEach((r, i) => v.ping(110 * p * r, [0.2, 0.25, 0.12, 0.1, 0.07, 0.05][i], 2.8 / (1 + i * 0.3), 0.05)); // funeral toll
    v.thump(50, 25, 0.9, 1.2, 0.05);
    v.wet = 0.7;
    return 3;
  };
  R.boss_phase = (v, p) => {
    const b = v.burst('bandpass', 400 * p, 1.5, 0.6, 0.7, 0.05, 0, 'pink'); v.sweep(b.frequency, 200 * p, 3000 * p, 0, 0.75); // reversed swell...
    const lp = v.filt('lowpass', 1800, 1); v.c(lp, v.env(0.25, 0.01, 1.4, 0.75), v.out); // ...into a dissonant hit
    [55, 58.3, 82.4, 116.5].forEach((f) => { const o = v.osc('sawtooth', f * p, 0.75, 2.3); v.sweep(o.frequency, f * p, f * p * 0.7, 0.75, 1.4); o.connect(lp); });
    v.thump(70, 24, 1, 0.9, 0.75);
    v.burst('lowpass', 900, 0.7, 0.6, 0.002, 0.6, 0.75, 'brown');
    v.wet = 0.6;
    return 2.3;
  };
  R.shockwave = (v, p) => {
    v.thump(65 * p, 22, 1, 1);
    v.burst('lowpass', 1800 * p, 0.7, 0.9, 0.002, 0.25);
    const lp = v.filt('lowpass', 400, 0.8); v.sweep(lp.frequency, 600, 90, 0, 1.4);
    v.c(v.noise('brown', 0, 1.6), lp, v.env(1, 0.01, 1.4), v.out);
    v.c(v.noise('white', 0, 0.1), v.dist(20), v.filt('lowpass', 3000), v.env(0.3, 0.001, 0.06), v.out);
    v.wet = 0.5;
    return 1.6;
  };
  R.crown_shatter = (v, p) => {
    for (let i = 0; i < 14; i++) v.burst('bandpass', (600 + Math.random() * 1600) * p, 4, 0.5, 0.001, 0.04 + Math.random() * 0.08, Math.random() * 0.4);
    v.burst('lowpass', 2400 * p, 0.7, 0.9, 0.001, 0.4);
    v.toll(98 * p, 0.4, 3, 0.02);
    v.thump(90 * p, 30, 1, 0.6);
    v.burst('lowpass', 600, 0.8, 0.5, 0.002, 0.6, 0, 'brown');
    const s = v.burst('bandpass', 1200 * p, 3, 0.3, 0.6, 1.2, 0.3, 'pink'); v.sweep(s.frequency, 400 * p, 1500 * p, 0.3, 1.6); // the soul escaping
    v.wet = 0.7;
    return 3.2;
  };
  // Andúril: a heavy blade sweep with a low steel hum. o.kind: mark (short), flame_of_the_west (with fire), light_wave (long shimmer).
  R.anduril_sweep = (v, p, o) => {
    const k = o.kind || 'mark', len = k === 'light_wave' ? 1.6 : k === 'flame_of_the_west' ? 1.2 : 0.7;
    const b = v.burst('bandpass', 1500 * p, 2, 0.7, 0.04, len * 0.4, 0, 'pink'); v.sweep(b.frequency, 400 * p, 1900 * p, 0, len * 0.45);
    [1, 2.01, 3, 4.2].forEach((r, i) => { const q = v.ping(220 * p * r, 0.15 / (i + 1), len / (1 + i * 0.4), 0.03); v.lfo(q.frequency, 5, 1.2 * r); });
    if (k === 'flame_of_the_west') { v.c(v.noise('crackle', 0, len), v.filt('highpass', 1200), v.env(0.6, 0.1, len * 0.7), v.out); v.thump(80 * p, 40, 0.6, 0.3); }
    if (k === 'light_wave') { [220, 329.6, 440].forEach((f, i) => v.ping(f * p, 0.09, 1.2, 0.15 + i * 0.08, 'triangle')); v.thump(60, 30, 0.6, 0.5); }
    v.wet = 0.55;
    return len + 0.2;
  };

  // ---------- v0.4: magic (cast sounds per school, then per-school impacts) ----------
  R.spell_fire = (v, p) => {
    const lp = v.filt('lowpass', 600 * p, 1.5); lp.frequency.setValueAtTime(400 * p, v.t); lp.frequency.exponentialRampToValueAtTime(3500 * p, v.t + 0.1); lp.frequency.exponentialRampToValueAtTime(600 * p, v.t + 0.45);
    v.c(v.noise('pink', 0, 0.5), lp, v.env(0.8, 0.05, 0.35), v.out);
    v.c(v.noise('crackle', 0, 0.5), v.filt('highpass', 1500), v.env(0.6, 0.02, 0.4), v.out);
    v.thump(110 * p, 55, 0.3, 0.12);
    v.wet = 0.25;
    return 0.5;
  };
  R.spell_fire_nova = (v, p) => {
    const lp = v.filt('lowpass', 150, 1.2); lp.frequency.setValueAtTime(150 * p, v.t); lp.frequency.exponentialRampToValueAtTime(1400 * p, v.t + 0.12); lp.frequency.exponentialRampToValueAtTime(200 * p, v.t + 1);
    v.c(v.noise('brown', 0, 1.1), lp, v.env(1, 0.08, 0.9), v.out);
    v.thump(70 * p, 28, 1, 0.6);
    v.c(v.noise('crackle', 0.05, 1.1), v.filt('highpass', 1200), v.env(0.7, 0.1, 0.8, 0.05), v.out);
    const b = v.burst('bandpass', 300 * p, 1.2, 0.4, 0.06, 0.5, 0, 'pink'); v.sweep(b.frequency, 300 * p, 2000 * p, 0, 0.3);
    v.wet = 0.4;
    return 1.1;
  };
  R.spell_frost = (v, p) => { // a freezing gust with ice cracking inside it
    const b = v.burst('bandpass', 700 * p, 1.4, 0.7, 0.08, 0.45, 0, 'pink'); v.sweep(b.frequency, 1500 * p, 420 * p, 0, 0.5);
    for (let i = 0; i < 5; i++) v.burst('bandpass', (800 + Math.random() * 1000) * p, 6, 0.6, 0.001, 0.025, 0.03 + i * 0.04 + Math.random() * 0.02);
    [196, 233.1, 293.7].forEach((f, i) => v.ping(f * p, 0.12, 0.55, i * 0.04, 'triangle'));
    v.wet = 0.5;
    return 0.8;
  };
  R.spell_storm = (v, p) => {
    v.c(v.noise('white', 0, 0.08), v.dist(30), v.env(0.6, 0.001, 0.05), v.out);
    const z = v.osc('sawtooth', 2400 * p, 0, 0.1); v.sweep(z.frequency, 2400 * p, 200 * p, 0, 0.08); v.c(z, v.env(0.3, 0.001, 0.08), v.out);
    const s = v.osc('square', 120 * p, 0, 0.25); v.lfo(s.frequency, 37, 60, 'square');
    v.c(s, v.filt('bandpass', 1800, 1), v.env(0.2, 0.005, 0.2), v.out);
    v.thump(90 * p, 40, 0.4, 0.1);
    v.wet = 0.3;
    return 0.3;
  };
  R.spell_blink = (v, p) => { // "vwip"
    const o = v.osc('sine', 300 * p, 0, 0.18); v.sweep(o.frequency, 520 * p, 90 * p, 0, 0.14); v.c(o, v.env(0.35, 0.01, 0.14), v.out);
    const b = v.burst('bandpass', 600 * p, 2, 0.5, 0.02, 0.1, 0, 'pink'); v.sweep(b.frequency, 400 * p, 1900 * p, 0, 0.12);
    v.c(v.noise('white', 0.1, 0.15), v.dist(20), v.filt('lowpass', 1800), v.env(0.2, 0.001, 0.03, 0.1), v.out);
    v.wet = 0.3;
    return 0.2;
  };
  R.spell_shadow = (v, p) => {
    const mix = v.gain(1), am = v.gain(0.6); v.lfo(am.gain, 7, 0.4);
    const n = v.noise('pink', 0, 0.85), a = v.filt('bandpass', 1800 * p, 6), b = v.filt('bandpass', 2800 * p, 8);
    v.sweep(a.frequency, 1500 * p, 2200 * p, 0, 0.6, true);
    n.connect(a); n.connect(b); a.connect(mix); b.connect(mix);
    v.c(mix, am, v.env(1.6, 0.15, 0.5), v.out); // whisper
    const lp = v.filt('lowpass', 300, 1.5); v.c(lp, v.env(0.25, 0.2, 0.5), v.out); // drone
    [55, 58].forEach((f) => { const o = v.osc('sawtooth', f * p, 0, 0.8); o.connect(lp); });
    v.wet = 0.55;
    return 0.85;
  };
  R.spell_holy = (v, p) => { // a low choir of monks
    const f1 = v.filt('bandpass', 800, 5), f2 = v.filt('bandpass', 1150, 6), mix = v.gain(1);
    f1.connect(mix); f2.connect(mix); v.c(mix, v.env(0.5, 0.35, 0.7, 0, 0.2), v.out);
    [110, 146.8, 174.6, 220].forEach((f) => [-5, 5].forEach((d) => { const o = v.osc('sawtooth', f * p, 0, 1.3); o.detune.value = d; v.lfo(o.detune, 5.2, 8); o.connect(f1); o.connect(f2); }));
    v.toll(146.8 * p, 0.12, 0.9, 0.25);
    v.wet = 0.65;
    return 1.3;
  };
  R.spell_nature = (v, p) => { // seed thunk
    v.thump(180 * p, 80, 0.7, 0.09);
    v.ping(420 * p, 0.3, 0.06, 0, 'triangle');
    v.burst('bandpass', 1200 * p, 4, 0.4, 0.001, 0.04);
    v.burst('bandpass', 3500 * p, 1, 0.15, 0.02, 0.12, 0.03, 'pink');
    return 0.25;
  };
  R.spell_dragonfire = (v, p) => { // dragon roar over a fire gust
    const f1 = v.filt('bandpass', 600 * p, 4), f2 = v.filt('bandpass', 1500 * p, 5), mix = v.gain(1);
    v.sweep(f1.frequency, 500 * p, 900 * p, 0, 0.4); f1.frequency.exponentialRampToValueAtTime(450 * p, v.t + 1.4);
    f1.connect(mix); f2.connect(mix); v.c(mix, v.dist(25), v.filt('lowpass', 3500, 0.7), v.env(0.6, 0.12, 0.8, 0, 0.5), v.out);
    [92, 94, 138].forEach((f) => { const o = v.osc('sawtooth', f * p, 0, 1.5); v.sweep(o.frequency, f * p * 0.9, f * p * 1.25, 0, 0.4); v.lfo(o.frequency, 9, 4); o.connect(f1); o.connect(f2); });
    const lp = v.filt('lowpass', 300, 1); lp.frequency.setValueAtTime(300, v.t); lp.frequency.exponentialRampToValueAtTime(4000, v.t + 0.3); lp.frequency.exponentialRampToValueAtTime(600, v.t + 1.4);
    v.c(v.noise('pink', 0, 1.5), lp, v.env(0.7, 0.15, 1.1), v.out);
    v.c(v.noise('crackle', 0.1, 1.5), v.filt('highpass', 1200), v.env(0.7, 0.2, 1, 0.1), v.out);
    v.thump(60, 30, 0.7, 0.6);
    v.wet = 0.45;
    return 1.5;
  };
  R.spell_oathsworn = (v, p) => { // grave rumble: stone grinding open, a low toll, souls rising
    const am = v.gain(0.6); v.lfo(am.gain, 11, 0.4);
    v.c(v.noise('brown', 0, 2.2), v.filt('lowpass', 180, 1), am, v.env(1, 0.4, 1.4, 0, 0.3), v.out);
    const g = v.filt('bandpass', 400 * p, 2); v.lfo(g.frequency, 3, 120);
    v.c(v.noise('pink', 0, 1.2), g, v.env(0.5, 0.2, 0.8), v.out);
    v.thump(45, 22, 0.9, 1.2);
    [1, 2.4, 3.9].forEach((r, i) => v.ping(73.4 * p * r, 0.2 / (i + 1), 1.8, 0.2));
    const s = v.burst('bandpass', 400 * p, 6, 0.5, 0.4, 0.6, 0.8, 'pink'); v.sweep(s.frequency, 300 * p, 1600 * p, 0.8, 0.8);
    v.wet = 0.65;
    return 2.2;
  };
  R.spell_fail = (v, p) => { // dull fizzle
    const lp = v.filt('lowpass', 900, 1); v.sweep(lp.frequency, 900, 200, 0, 0.25);
    v.c(v.noise('pink', 0, 0.3), lp, v.env(0.5, 0.01, 0.25), v.out);
    const o = v.osc('square', 140 * p, 0, 0.2); v.sweep(o.frequency, 140 * p, 70 * p, 0, 0.15);
    v.c(o, v.filt('lowpass', 500, 1), v.env(0.2, 0.005, 0.15), v.out);
    return 0.3;
  };
  R.impact_fire = (v, p) => {
    v.burst('lowpass', 2000 * p, 0.8, 0.7, 0.002, 0.15, 0, 'pink');
    v.c(v.noise('crackle', 0, 0.3), v.filt('highpass', 1500), v.env(0.7, 0.005, 0.25), v.out);
    v.thump(100 * p, 45, 0.6, 0.12);
    return 0.3;
  };
  R.impact_frost = (v, p) => {
    for (let i = 0; i < 4; i++) v.burst('bandpass', (700 + Math.random() * 1100) * p, 5, 0.6, 0.001, 0.04, Math.random() * 0.07);
    v.burst('lowpass', 1700 * p, 0.7, 0.5, 0.001, 0.1);
    v.thump(160 * p, 70, 0.4, 0.08);
    v.wet = 0.35;
    return 0.3;
  };
  R.impact_storm = (v, p) => {
    v.c(v.noise('white', 0, 0.06), v.dist(30), v.filt('highpass', 1200), v.env(0.5, 0.001, 0.04), v.out);
    const z = v.osc('sawtooth', 1800 * p, 0, 0.08); v.sweep(z.frequency, 1800 * p, 150 * p, 0, 0.06); v.c(z, v.env(0.25, 0.001, 0.06), v.out);
    v.thump(80 * p, 40, 0.35, 0.08);
    return 0.2;
  };
  R.impact_shadow = (v, p) => {
    v.thump(70 * p, 32, 0.8, 0.2);
    const b = v.burst('bandpass', 1400 * p, 3, 0.6, 0.01, 0.2, 0, 'pink'); v.sweep(b.frequency, 1400 * p, 250 * p, 0, 0.2);
    v.wet = 0.4;
    return 0.3;
  };
  R.impact_holy = (v, p) => {
    [146.8, 220, 293.7].forEach((f, i) => v.ping(f * p, 0.2 / (i + 1), 0.4));
    v.burst('bandpass', 1300 * p, 0.8, 0.45, 0.001, 0.08);
    v.thump(120 * p, 60, 0.4, 0.08);
    v.wet = 0.5;
    return 0.4;
  };
  R.impact_nature = (v, p) => {
    v.thump(150 * p, 70, 0.6, 0.08);
    v.burst('bandpass', 2200 * p, 1.5, 0.4, 0.005, 0.1, 0, 'pink');
    v.ping(320 * p, 0.2, 0.05, 0, 'triangle');
    return 0.2;
  };

  // ---------- v0.4: items ----------
  R.set_chime = (v, p, o) => { // old iron waking up; o.full: the 4-piece bonus, deeper and longer
    v.thump(110 * p, 45, 0.5, 0.2);
    [146.8, 220].concat(o.full ? [261.6, 110] : []).forEach((f, i) => v.toll(f * p, 0.2, o.full ? 1.6 : 1, i * 0.14));
    v.breath(420 * p, 0.35, 0.25, 0.5);
    v.wet = 0.5;
    return o.full ? 2.1 : 1.3;
  };
  R.zap = (v, p) => {
    v.c(v.noise('white', 0, 0.06), v.dist(30), v.filt('highpass', 1500), v.env(0.5, 0.001, 0.05), v.out);
    const z = v.osc('sawtooth', 3200 * p, 0, 0.1); v.sweep(z.frequency, 3200 * p, 400 * p, 0, 0.08); v.c(z, v.env(0.22, 0.001, 0.08), v.out);
    for (let i = 0; i < 3; i++) v.burst('bandpass', (3000 + Math.random() * 3000) * p, 3, 0.35, 0.001, 0.015, 0.03 + i * 0.03 + Math.random() * 0.015);
    v.wet = 0.25;
    return 0.18;
  };
  R.trail_crackle = (v, p) => { // quiet: the speedster trail can tick many times a second
    for (let i = 0; i < 3; i++) v.burst('bandpass', (2500 + Math.random() * 4000) * p, 4, 0.35, 0.001, 0.012, i * 0.025 + Math.random() * 0.01);
    v.burst('highpass', 4000, 0.7, 0.08, 0.002, 0.05);
    return 0.12;
  };
  R.anvil = (v, p) => { // a heavy hammer on cold iron
    [1, 1.51, 2.53, 3.1].forEach((r, i) => v.ping(262 * p * r, 0.26 / (i + 1), 0.55 / (1 + i * 0.4), 0, i ? 'sine' : 'triangle'));
    v.burst('bandpass', 1500 * p, 0.9, 0.6, 0.001, 0.04);
    v.thump(150 * p, 50, 0.9, 0.14);
    v.wet = 0.35;
    return 0.7;
  };

  // ---------- v0.4: world ----------
  R.secret_chime = (v, p) => { // something old stirs: an uneasy hum, stone and a whisper
    [220, 261.6, 311.1].forEach((f, i) => { const o = v.osc('triangle', f * p, i * 0.14, 1.7); v.lfo(o.frequency, 4, 1.5); v.c(o, v.env(0.14, 0.2, 0.9, i * 0.14), v.out); });
    v.toll(110 * p, 0.14, 1.4);
    v.breath(760 * p, 0.3, 0.4, 0.6, 0.2);
    v.wet = 0.65;
    return 1.7;
  };
  R.stone_crumble = (v, p) => {
    v.thump(80 * p, 35, 0.9, 0.3);
    for (let i = 0; i < 10; i++) {
      const st = Math.random() * 0.55, f = (400 + Math.random() * 2200) * p;
      v.burst('bandpass', f, 2, 0.35 + Math.random() * 0.3, 0.001, 0.03 + Math.random() * 0.06, st, i % 2 ? 'pink' : 'brown');
    }
    v.burst('lowpass', 500, 0.8, 0.6, 0.01, 0.5, 0, 'brown');
    v.wet = 0.4;
    return 0.9;
  };
  R.dig_rustle = (v, p) => {
    for (let i = 0; i < 4; i++) {
      const st = i * 0.11 + Math.random() * 0.03;
      v.burst('bandpass', (900 + Math.random() * 1600) * p, 1.2, 0.45, 0.01, 0.07, st, 'pink');
      v.burst('lowpass', 300 * p, 1, 0.3, 0.003, 0.05, st, 'brown');
    }
    return 0.6;
  };
  R.gate_thud = (v, p) => {
    v.thump(55 * p, 24, 1, 0.9);
    v.burst('lowpass', 400, 0.8, 0.8, 0.003, 0.6, 0, 'brown');
    [1, 2.9, 4.4].forEach((r, i) => v.ping(170 * p * r, 0.12 / (i + 1), 0.9, 0.01));
    for (let i = 0; i < 4; i++) v.ping((380 + Math.random() * 340) * p, 0.07, 0.05, 0.05 + i * 0.04, 'triangle'); // chain settling
    v.wet = 0.6;
    return 1.4;
  };
  R.door_creak = (v, p) => {
    const o = v.osc('sawtooth', 95 * p, 0, 0.6); v.lfo(o.frequency, 13, 18); v.sweep(o.frequency, 90 * p, 145 * p, 0, 0.5, true);
    v.c(o, v.filt('bandpass', 900 * p, 9), v.env(0.45, 0.1, 0.35, 0, 0.1), v.out);
    v.thump(110 * p, 55, 0.45, 0.12, 0.5);
    v.burst('lowpass', 600, 1, 0.25, 0.003, 0.08, 0.5, 'brown');
    v.wet = 0.25;
    return 0.75;
  };
  R.shop_bell = (v, p) => { // a cracked bell over the door
    for (let k = 0; k < 2; k++) [1, 1.48, 2.1].forEach((r, i) => v.ping(392 * p * r * (k ? 0.97 : 1), 0.16 / (i + 1) / (1 + k * 0.5), 0.35 / (1 + i * 0.5), k * 0.13, 'triangle'));
    v.burst('bandpass', 900 * p, 1.5, 0.25, 0.001, 0.03);
    v.wet = 0.25;
    return 0.6;
  };
  R.mug_clink = (v, p) => { // wooden mugs
    [0, 0.08].forEach((st, i) => { v.ping((430 + i * 60) * p, 0.16, 0.05, st, 'triangle'); v.burst('bandpass', 950 * p, 2, 0.35, 0.001, 0.03, st); v.thump(170 * p, 90, 0.3, 0.05, st); });
    return 0.2;
  };
  R.gull = (v, p) => {
    for (let k = 0; k < 2; k++) {
      const st = k * 0.3, o = v.osc('triangle', 1400 * p, st, st + 0.28);
      o.frequency.setValueAtTime(1300 * p, v.t + st); o.frequency.linearRampToValueAtTime(2100 * p, v.t + st + 0.06); o.frequency.exponentialRampToValueAtTime(1050 * p, v.t + st + 0.24);
      v.c(o, v.dist(4), v.filt('bandpass', 1800, 1.5), v.env(0.35, 0.02, 0.2, st), v.out);
    }
    v.wet = 0.5;
    return 0.65;
  };
  R.wave_crash = (v, p) => {
    const lp = v.filt('lowpass', 300, 0.7); lp.frequency.setValueAtTime(300 * p, v.t); lp.frequency.exponentialRampToValueAtTime(2500 * p, v.t + 0.7); lp.frequency.exponentialRampToValueAtTime(400 * p, v.t + 2.1);
    v.c(v.noise('pink', 0, 2.2), lp, v.env(0.6, 0.6, 1.4), v.out);
    v.burst('highpass', 3500, 0.7, 0.12, 0.5, 1, 0.3);
    v.wet = 0.4;
    return 2.2;
  };
  R.thunder_far = (v, p) => {
    const am = v.gain(0.6); v.lfo(am.gain, 5, 0.4, 'triangle');
    const lp = v.filt('lowpass', 250 * p, 0.8); v.sweep(lp.frequency, 400 * p, 120 * p, 0, 2.8);
    v.c(v.noise('brown', 0, 3), lp, am, v.env(1, 0.25, 2.4, 0, 0.2), v.out);
    v.thump(45, 25, 0.5, 1.4, 0.1);
    v.wet = 0.7;
    return 3;
  };
  R.crow = (v, p) => {
    for (let k = 0; k < 3; k++) {
      const st = k * 0.27, o = v.osc('sawtooth', 620 * p, st, st + 0.2); v.sweep(o.frequency, 640 * p, 470 * p, st, 0.16);
      v.c(o, v.filt('bandpass', 1300 * p, 4), v.dist(8), v.env(0.35, 0.015, 0.15, st), v.out);
    }
    v.wet = 0.6;
    return 0.9;
  };

  // ---------- v0.4: UI ----------
  R.paper_unfurl = (v, p) => {
    for (let i = 0; i < 6; i++) v.burst('bandpass', (700 + i * 450) * p, 1.6, 0.25 + i * 0.04, 0.015, 0.05, i * 0.04 + Math.random() * 0.015, 'pink');
    v.burst('highpass', 3000 * p, 0.8, 0.3, 0.002, 0.04, 0.27); // the snap flat
    v.thump(120 * p, 60, 0.3, 0.06, 0.27);
    return 0.4;
  };
  R.paper_rustle = (v, p) => {
    for (let i = 0; i < 4; i++) v.burst('bandpass', (2600 - i * 450) * p, 1.4, 0.3, 0.015, 0.05, i * 0.04 + Math.random() * 0.015, 'pink');
    v.thump(100 * p, 55, 0.25, 0.06, 0.16);
    return 0.28;
  };
  R.discover_chime = (v, p) => { // a far-off toll on the wind
    v.toll(164.8 * p, 0.24, 1.6, 0.1);
    v.breath(520 * p, 0.9, 0.4, 0.9);
    v.wet = 0.7;
    return 1.8;
  };
  R.book_open = (v, p) => {
    const o = v.osc('sawtooth', 70 * p, 0, 0.3); v.lfo(o.frequency, 9, 12); v.sweep(o.frequency, 65 * p, 95 * p, 0, 0.25, true);
    v.c(o, v.filt('bandpass', 600 * p, 6), v.env(0.35, 0.06, 0.18), v.out); // leather creak
    v.thump(95 * p, 45, 0.8, 0.14, 0.22);
    v.burst('lowpass', 800, 1, 0.35, 0.003, 0.08, 0.22, 'brown');
    for (let i = 0; i < 3; i++) v.burst('bandpass', (1800 + i * 600) * p, 1.4, 0.2, 0.02, 0.04, 0.3 + i * 0.04, 'pink');
    return 0.5;
  };
  R.book_close = (v, p) => {
    for (let i = 0; i < 3; i++) v.burst('bandpass', (2600 - i * 500) * p, 1.4, 0.25, 0.015, 0.04, i * 0.035, 'pink');
    v.thump(90 * p, 42, 0.75, 0.12, 0.12);
    v.burst('lowpass', 700, 1, 0.35, 0.003, 0.07, 0.12, 'brown');
    return 0.35;
  };
  R.quest_note = (v, p) => { // a new quest: a page turned and two soft notes, A then D (v0.27; the horn was too much)
    for (let i = 0; i < 3; i++) v.burst('bandpass', (2400 - i * 500) * p, 1.4, 0.12, 0.012, 0.05, i * 0.035, 'pink');
    v.ping(440 * p, 0.13, 0.9, 0.06, 'triangle'); v.ping(587.3 * p, 0.11, 1.3, 0.24, 'triangle');
    v.ping(880 * p, 0.025, 0.6, 0.24, 'sine');
    v.wet = 0.35;
    return 1.4;
  };
  R.quest_horn = (v, p) => { // a soft, distant horn call: D3, then up to A3
    [[146.8, 0, 0.35], [220, 0.38, 0.9]].forEach(([f, st, h]) => {
      const lp = v.filt('lowpass', 700 * p, 1); v.c(lp, v.env(0.22, 0.12, 0.5, st, h), v.out);
      [-5, 5].forEach((d) => { const o = v.osc('sawtooth', f * p, st, st + h + 0.7); o.detune.value = d; v.lfo(o.detune, 4.5, 6); o.connect(lp); });
    });
    v.wet = 0.6;
    return 1.9;
  };
  R.main_flourish = (v, p) => { // low brass + timpani for main-story quests
    [110, 146.8, 174.6, 220].forEach((f, i) => {
      const st = i * 0.09, h = i === 3 ? 0.6 : 0.05;
      const lp = v.filt('lowpass', 900 * p, 1.2); v.c(lp, v.env(0.18, 0.03, i === 3 ? 1 : 0.2, st, h), v.out);
      [-6, 6].forEach((d) => { const o = v.osc('sawtooth', f * p, st, st + h + 1.1); o.detune.value = d; o.connect(lp); });
    });
    v.thump(90, 45, 0.8, 0.4, 0.27); v.thump(70, 38, 0.9, 0.6, 0.45);
    v.wet = 0.55;
    return 1.9;
  };
  R.dawn_sting = (v, p) => { // warm major swell: the dawn returns
    const lp = v.filt('lowpass', 300, 1.2); lp.frequency.setValueAtTime(300, v.t); lp.frequency.exponentialRampToValueAtTime(3000, v.t + 2); lp.frequency.exponentialRampToValueAtTime(900, v.t + 3.6);
    v.c(lp, v.env(0.22, 1.6, 1.8, 0, 0.3), v.out);
    [73.4, 110, 146.8, 185, 220, 329.6].forEach((f) => [-6, 6].forEach((d) => { const o = v.osc('sawtooth', f * p, 0, 3.8); o.detune.value = d; o.connect(lp); }));
    [220, 293.7, 370, 440].forEach((f, i) => v.ping(f * p, 0.08, 1.6, 1.2 + i * 0.15, 'triangle'));
    v.wet = 0.7;
    return 3.8;
  };

  // Loudness trims, measured with renderOffline so every sound peaks in a sensible range.
  const LEVEL = { crit: 0.65, player_death: 0.75, legendary_sting: 0.5, shatter: 0.65, boss_roar: 0.75, heartbeat: 0.85, pulse: 0.8,
    creak: 3.5, soul_whoosh: 3, page_turn: 1.5, quest_complete: 0.9, wolf_howl: 1.5, pickup_rare: 1.1, potion_drink: 1.3,
    // v0.4
    isildur_roar: 0.75, boss_intro: 0.6, boss_phase: 0.6, shockwave: 0.6, crown_shatter: 0.42, anvil: 0.7, gate_thud: 0.65,
    spell_holy: 0.55, dawn_sting: 0.7, main_flourish: 0.75, charge_ready: 0.75, spell_fire_nova: 0.8, spell_dragonfire: 0.75,
    zap: 0.6, spell_storm: 0.75, spell_nature: 0.7, anduril_sweep: 1.4, spell_fire: 2, spell_frost: 1.8, spell_blink: 1.6,
    spell_shadow: 1.8, spell_fail: 1.6, set_chime: 0.75, secret_chime: 1, discover_chime: 1.2, shop_bell: 2, mug_clink: 1.5,
    dig_rustle: 3, paper_rustle: 2, perfect_dodge: 1.2, door_creak: 1.5, quest_horn: 1.5, quest_note: 0.7, stone_crumble: 0.75,
    impact_frost: 0.8, impact_storm: 0.8 };

  // ---------- Context and buses ----------
  const S = () => {
    const s = (RR.Settings && RR.Settings.get && RR.Settings.get()) || {};
    const n = (v, d) => { v = typeof v === 'number' ? v : d; return v > 1 ? v / 100 : Math.max(0, v); };
    return { master: n(s.masterVol, 0.8), sfx: n(s.sfxVol, 0.9), amb: n(s.ambVol, 0.7), music: n(s.musicVol, 0.6) };
  };
  function ensure() {
    if (A.ctx || !AC) return A.ctx;
    const ctx = A.ctx = new AC();
    buffers(ctx.sampleRate);
    const g = (v = 1) => { const n = ctx.createGain(); n.gain.value = v; return n; };
    A.master = g(); A.limiter = ctx.createDynamicsCompressor();
    A.limiter.threshold.value = -8; A.limiter.ratio.value = 12; A.limiter.attack.value = 0.003; A.limiter.release.value = 0.2;
    A.master.connect(A.limiter); A.limiter.connect(ctx.destination);
    A.verb = ctx.createConvolver(); A.verb.buffer = BUF.ir; A.verbOut = g(A.room);
    A.verb.connect(A.verbOut); A.verbOut.connect(A.master);
    A.bus = {}; A.send = {};
    ['sfx', 'amb', 'music'].forEach((k) => { A.bus[k] = g(); A.send[k] = g(); A.send[k].connect(A.verb); });
    A.bus.sfx.connect(A.master); A.bus.music.connect(A.master);
    A.ambLP = ctx.createBiquadFilter(); A.ambLP.type = 'lowpass'; A.ambLP.frequency.value = 18000;
    A.bus.amb.connect(A.ambLP); A.ambLP.connect(A.master);
    applyVolumes();
    initPoint();
    setInterval(tick, 50);
    if (A.region) setAmbience(A.region, true);
    return ctx;
  }
  function applyVolumes() {
    if (!A.ctx) return;
    const v = S(), t = A.ctx.currentTime;
    A.master.gain.setTargetAtTime(A.muted ? 0 : v.master, t, 0.05);
    ['sfx', 'amb', 'music'].forEach((k) => { A.bus[k].gain.setTargetAtTime(v[k], t, 0.05); A.send[k].gain.setTargetAtTime(v[k], t, 0.05); });
  }
  A.setMuted = (b) => { A.muted = !!b; applyVolumes(); };
  const running = () => A.ctx && A.ctx.state === 'running';

  function unlock() {
    if (!ensure()) return;
    A.unlocked = true;
    if (A.ctx.state !== 'running') A.ctx.resume().catch(() => {});
  }
  ['pointerdown', 'keydown', 'touchstart'].forEach((e) => window.addEventListener(e, unlock, { capture: true, passive: true }));
  document.addEventListener('visibilitychange', () => {
    if (!A.ctx) return;
    if (document.hidden) A.ctx.suspend().catch(() => {}); else if (A.unlocked) A.ctx.resume().catch(() => {});
  });

  // ---------- File overrides (decoded once, cached) ----------
  function decode(key) {
    if (A.decoded[key] || A.decoding[key] || !A.ctx) return A.decoded[key];
    const uri = RR.AUDIO[key];
    A.decoding[key] = true;
    try {
      const bin = atob(uri.slice(uri.indexOf(',') + 1)), bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      A.ctx.decodeAudioData(bytes.buffer).then((b) => { A.decoded[key] = b; }, (e) => console.warn('[audio] cannot decode', key, e));
    } catch (e) { console.warn('[audio] bad data for', key); }
    return null;
  }
  const variants = {};
  function fileFor(name) {
    if (!(name in variants)) variants[name] = Object.keys(RR.AUDIO).filter((k) => k === 'sfx/' + name || new RegExp('^sfx/' + name + '_\\d+$').test(k));
    const list = variants[name];
    if (!list.length) return null;
    list.forEach(decode);
    const ready = list.filter((k) => A.decoded[k]);
    return ready.length ? A.decoded[ready[(Math.random() * ready.length) | 0]] : null;
  }

  // ---------- Playback ----------
  // Position relative to the player: pan and distance attenuation. Returns null when too far to hear.
  function spatial(o) {
    const pl = A.scene && A.scene.player;
    if (o.x == null || !pl || !pl.active) return { pan: o.pan || 0, att: 1 };
    const dx = o.x - pl.x, dy = o.y - pl.y, d = Math.hypot(dx, dy);
    if (d > 520) return null;
    return { pan: Math.max(-0.85, Math.min(0.85, dx / 260)), att: d < 60 ? 1 : Math.max(0.12, 1 - (d - 60) / 420) };
  }
  A.play = (name, o = {}) => {
    if (!running()) return null;
    const recipe = R[name], buf = fileFor(name);
    if (!recipe && !buf) return null;
    const ctx = A.ctx, now = ctx.currentTime;
    if (o.throttle && A.last[name] && now - A.last[name] < o.throttle) return null;
    A.last[name] = now;
    const sp = spatial(o);
    if (!sp) return null;
    // Polyphony: at most 4 voices per sound, steal the oldest.
    const list = (A.voices[name] = (A.voices[name] || []).filter((x) => x.end > now));
    while (list.length >= 4) { const old = list.shift(); old.out.gain.setTargetAtTime(0, now, 0.01); old.stop(now + 0.06); }
    const pitch = (o.pitch || 1) * (1 + (Math.random() - 0.5) * 0.1);
    const vol = (o.vol ?? 1) * (1 + (Math.random() - 0.5) * 0.2) * sp.att * (LEVEL[name] || 1);
    const out = ctx.createGain(); out.gain.value = vol;
    let node = out;
    if (sp.pan && ctx.createStereoPanner) { const pn = ctx.createStereoPanner(); pn.pan.value = sp.pan; out.connect(pn); node = pn; }
    const bus = o.bus || 'sfx', t = now + 0.005 + (o.delay || 0);
    node.connect(A.bus[bus]);
    let end, stop, wet;
    if (buf) {
      const s = ctx.createBufferSource(); s.buffer = buf; s.playbackRate.value = pitch; s.connect(out); s.start(t);
      end = t + buf.duration / pitch; stop = (w) => { try { s.stop(w); } catch (e) {} }; wet = 0.15;
    } else {
      const v = new V(ctx, out, t, pitch, o);
      end = v.start(recipe(v, pitch, o)); wet = v.wet;
      stop = (w) => v.srcs.forEach(([n]) => { try { n.stop(w); } catch (e) {} });
    }
    const send = ctx.createGain(); send.gain.value = wet * (o.wet ?? 1); node.connect(send); send.connect(A.send[bus]);
    const voice = { out, end, stop };
    list.push(voice);
    setTimeout(() => { node.disconnect(); send.disconnect(); }, (end - now + 0.5) * 1000);
    return voice;
  };

  // Renders one recipe without the live graph (tests). Resolves {peak, rms, dur}.
  A.renderOffline = (name, o = {}) => {
    buffers();
    const ctx = new OfflineAudioContext(1, SR * 4, SR);
    const out = ctx.createGain(); out.gain.value = LEVEL[name] || 1; out.connect(ctx.destination);
    const v = new V(ctx, out, 0, o.pitch || 1, o);
    const dur = v.start(R[name](v, o.pitch || 1, o));
    return ctx.startRendering().then((b) => {
      const d = b.getChannelData(0); let peak = 0, sum = 0;
      for (let i = 0; i < d.length; i++) { const a = Math.abs(d[i]); if (a > peak) peak = a; sum += d[i] * d[i]; }
      return { name, peak: +peak.toFixed(3), rms: +Math.sqrt(sum / (SR * dur)).toFixed(4), dur };
    });
  };

  // ---------- Ambience: per-region drone + wind + crackle, crossfaded; music files on top ----------
  const MOODS = {
    hollowmere: { notes: [73.42, 110, 146.83, 174.61], wave: 'sawtooth', cut: 480, drone: 0.05, wind: [500, 0.7, 0.05], crackle: 0.05, room: 0.18,
      events: [['bell', 0.012, { vol: 0.25, pitch: 0.8 }], ['ember_pop', 0.08, { vol: 0.2 }]] },
    ashen_wood: { notes: [65.41, 98, 155.56], wave: 'triangle', cut: 380, drone: 0.08, wind: [260, 0.8, 0.12], crackle: 0.1, room: 0.15,
      events: [['ember_pop', 0.5, { vol: 0.3 }], ['creak', 0.03, { vol: 0.3 }], ['wolf_howl', 0.006, { vol: 0.25, night: true }]] },
    bone_fields: { notes: [55, 82.41, 116.54], wave: 'triangle', cut: 420, drone: 0.08, wind: [420, 4, 0.16], crackle: 0, room: 0.25,
      events: [['bell', 0.03, { vol: 0.22, pitch: 0.6 }], ['death_enemy', 0.015, { vol: 0.12, pitch: 0.8 }]] },
    frostfang: { notes: [82.41, 123.47, 164.81], wave: 'sine', cut: 700, drone: 0.05, wind: [1000, 1.4, 0.12], crackle: 0, room: 0.3,
      events: [['wolf_howl', 0.015, { vol: 0.3 }], ['freeze', 0.01, { vol: 0.12, pitch: 0.5 }]] },
    weeping_fen: { notes: [87.31, 130.81, 207.65], wave: 'triangle', cut: 400, drone: 0.07, wind: [350, 0.7, 0.06], crackle: 0, room: 0.22,
      events: [['bubble', 0.6, { vol: 0.35 }], ['drip', 0.3, { vol: 0.3 }], ['creak', 0.01, { vol: 0.15, pitch: 0.7 }]] },
    dungeon: { notes: [36.71, 55, 77.78], wave: 'sawtooth', cut: 200, drone: 0.12, wind: [200, 0.7, 0.06], crackle: 0, room: 0.5,
      events: [['drip', 0.4, { vol: 0.35 }], ['death_enemy', 0.02, { vol: 0.1, pitch: 0.7 }], ['creak', 0.02, { vol: 0.2, pitch: 0.6 }]] },
  };
  // v0.4 regions. surf: [gain, swell rate Hz]; murmur: crowd gain; choir: formant-filtered drone with vibrato.
  Object.assign(MOODS, {
    sunken_coast: { notes: [65.41, 98, 130.81], wave: 'sine', cut: 350, drone: 0.04, wind: [800, 0.8, 0.07], crackle: 0, room: 0.3, surf: [0.35, 0.08],
      events: [['gull', 0.05, { vol: 0.3 }], ['wave_crash', 0.04, { vol: 0.25 }], ['bell', 0.006, { vol: 0.12, pitch: 0.6 }]] },
    blackspire: { notes: [36.71, 55, 82.41], wave: 'sawtooth', cut: 260, drone: 0.08, wind: [240, 0.8, 0.14], crackle: 0.03, room: 0.35,
      events: [['thunder_far', 0.03, { vol: 0.5 }], ['ember_pop', 0.1, { vol: 0.2 }]] },
    elder_downs: { notes: [73.42, 110, 164.81], wave: 'triangle', cut: 600, drone: 0.04, wind: [1400, 0.5, 0.1], crackle: 0, room: 0.2,
      events: [['crow', 0.025, { vol: 0.2 }], ['wolf_howl', 0.004, { vol: 0.2, night: true }]] },
  });
  // Interiors (Interior emits region:enter with the interior id). Quiet room tone plus the room's own life.
  Object.assign(MOODS, {
    interior: { notes: [98, 146.83], wave: 'sine', cut: 300, drone: 0.012, wind: [400, 0.7, 0.012], crackle: 0.08, room: 0.14, events: [['creak', 0.02, { vol: 0.15 }]] },
    last_lantern: { notes: [110, 164.81], wave: 'sine', cut: 300, drone: 0.01, wind: [400, 0.7, 0.01], crackle: 0.12, murmur: 0.07, room: 0.14,
      events: [['mug_clink', 0.25, { vol: 0.3 }], ['creak', 0.03, { vol: 0.15 }]] },
    smithy: { notes: [55, 82.41], wave: 'triangle', cut: 250, drone: 0.04, wind: [260, 0.6, 0.2], crackle: 0.15, room: 0.16,
      events: [['anvil', 0.2, { vol: 0.25 }], ['ember_pop', 0.4, { vol: 0.25 }]] },
    chapel: { notes: [73.42, 110, 146.83, 174.61], wave: 'sawtooth', cut: 900, drone: 0.03, choir: true, wind: [700, 1, 0.01], crackle: 0, room: 0.55,
      events: [['bell', 0.008, { vol: 0.12 }]] },
    general_store: { notes: [98, 146.83], wave: 'sine', cut: 300, drone: 0.01, wind: [400, 0.7, 0.01], crackle: 0.03, room: 0.14, events: [['creak', 0.02, { vol: 0.15 }]] },
    apothecary: { notes: [87.31, 130.81], wave: 'sine', cut: 350, drone: 0.02, wind: [400, 0.7, 0.01], crackle: 0.06, room: 0.18,
      events: [['bubble', 1.5, { vol: 0.3, pitch: 0.7 }], ['drip', 0.1, { vol: 0.2 }]] },
    town_hall: { notes: [98, 146.83], wave: 'sine', cut: 300, drone: 0.012, wind: [400, 0.7, 0.015], crackle: 0.1, room: 0.22, events: [['creak', 0.02, { vol: 0.15 }]] },
    hunters_lodge: { notes: [82.41, 123.47], wave: 'sine', cut: 300, drone: 0.012, wind: [600, 1.2, 0.07], crackle: 0.1, room: 0.14,
      events: [['creak', 0.03, { vol: 0.2 }], ['wolf_howl', 0.004, { vol: 0.15, night: true }]] },
    lighthouse: { notes: [65.41, 98], wave: 'sine', cut: 300, drone: 0.015, wind: [900, 1, 0.06], crackle: 0, room: 0.25, surf: [0.25, 0.1],
      events: [['gull', 0.05, { vol: 0.2 }], ['creak', 0.12, { vol: 0.25, pitch: 0.8 }]] },
    grave_hut: { notes: [41.2, 61.74, 82.41], wave: 'sine', cut: 200, drone: 0.08, wind: [300, 0.7, 0.02], crackle: 0, room: 0.2,
      events: [['drip', 0.05, { vol: 0.2 }], ['creak', 0.01, { vol: 0.12, pitch: 0.7 }]] },
  });
  const AMBIENT_TAG = { snow: 'frostfang', ash: 'ashen_wood', swamp: 'weeping_fen', fen: 'weeping_fen', mud: 'weeping_fen', bones: 'bone_fields', town: 'hollowmere' };
  const PHASE = { dawn: [0.85, 1, 1], day: [1, 1, 1], dusk: [0.75, 1.15, 1.1], night: [0.6, 1.4, 1.2] }; // cutoff, wind, drone
  A.MOODS = MOODS;
  function moodFor(id) {
    if (MOODS[id]) return MOODS[id];
    if (RR.interiors && RR.interiors[id]) return MOODS.interior;
    if (RR.dungeons[id] || (A.scene && A.scene.scene && A.scene.scene.key === 'Dungeon')) return MOODS.dungeon;
    const amb = [].concat((RR.regions[id] || {}).ambient)[0];
    return MOODS[AMBIENT_TAG[amb]] || MOODS.hollowmere;
  }
  function buildLayer(m) {
    const ctx = A.ctx, t = ctx.currentTime, srcs = [];
    const g = (v) => { const n = ctx.createGain(); n.gain.value = v; return n; };
    const osc = (type, f) => { const o = ctx.createOscillator(); o.type = type; o.frequency.value = f; srcs.push(o); return o; };
    const lfo = (param, rate, depth) => { const o = osc('sine', rate), d = g(depth); o.connect(d); d.connect(param); };
    const L = { m, out: g(0), srcs };
    L.lp = ctx.createBiquadFilter(); L.lp.type = 'lowpass'; L.lp.frequency.value = m.cut; L.lp.Q.value = 1.2;
    lfo(L.lp.frequency, 0.06 + Math.random() * 0.03, m.cut * 0.35);
    L.drone = g(m.drone); L.lp.connect(L.drone); L.drone.connect(L.out);
    // Choir: the drone goes through two vowel formants ("aah") with a slow vibrato.
    let dIn = L.lp;
    if (m.choir) {
      dIn = g(1);
      [[480, 4, 1], [820, 5, 0.6]].forEach(([f, q, v]) => { const b = ctx.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; dIn.connect(b); b.connect(g(v * 3)).connect(L.lp); });
    }
    m.notes.forEach((f, i) => {
      const o = osc(m.wave, f); o.detune.value = (Math.random() - 0.5) * 12; o.connect(dIn);
      if (m.choir) lfo(o.detune, 4.6 + Math.random(), 7);
      if (i < 2) { const o2 = osc(m.wave, f); o2.detune.value = 9 + Math.random() * 4; o2.connect(dIn); }
    });
    // Surf: low noise that swells and draws back like waves on a shore.
    if (m.surf) {
      const [sg, rate] = m.surf;
      const s = ctx.createBufferSource(); s.buffer = BUF.brown; s.loop = true; srcs.push(s);
      const slp = ctx.createBiquadFilter(); slp.type = 'lowpass'; slp.frequency.value = 700;
      lfo(slp.frequency, rate, 450);
      const sgn = g(sg * 0.6); lfo(sgn.gain, rate, sg * 0.5);
      s.connect(slp); slp.connect(sgn); sgn.connect(L.out);
      const h = ctx.createBufferSource(); h.buffer = BUF.pink; h.loop = true; srcs.push(h);
      const hhp = ctx.createBiquadFilter(); hhp.type = 'highpass'; hhp.frequency.value = 2500;
      const hg = g(sg * 0.08); lfo(hg.gain, rate, sg * 0.07);
      h.connect(hhp); hhp.connect(hg); hg.connect(L.out);
    }
    // Murmur: crowd chatter, band-limited noise with a syllable-rate flutter.
    if (m.murmur) {
      const s = ctx.createBufferSource(); s.buffer = BUF.pink; s.loop = true; srcs.push(s);
      const b = ctx.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = 650; b.Q.value = 1.1;
      lfo(b.frequency, 0.7, 200);
      const am = g(m.murmur * 0.6); lfo(am.gain, 4.3, m.murmur * 0.3); lfo(am.gain, 2.7, m.murmur * 0.25);
      s.connect(b); b.connect(am); am.connect(L.out);
    }
    const [wf, wq, wg] = m.wind;
    const wind = ctx.createBufferSource(); wind.buffer = BUF.pink; wind.loop = true; srcs.push(wind);
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = wf; bp.Q.value = wq;
    lfo(bp.frequency, 0.09 + Math.random() * 0.05, wf * 0.45);
    L.wind = g(wg); L.windBase = wg; lfo(L.wind.gain, 0.05 + Math.random() * 0.04, wg * 0.6);
    wind.connect(bp); bp.connect(L.wind); L.wind.connect(L.out);
    if (m.crackle) {
      const c = ctx.createBufferSource(); c.buffer = BUF.crackle; c.loop = true; srcs.push(c);
      const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 900;
      c.connect(hp); hp.connect(g(m.crackle)).connect(L.out);
    }
    L.out.connect(A.bus.amb);
    L.sendG = g(0.25); L.out.connect(L.sendG); L.sendG.connect(A.send.amb);
    srcs.forEach((s) => s.start(t, s.buffer ? Math.random() * 1.5 : 0));
    return L;
  }
  function applyPhase(L) {
    if (!L || !A.ctx) return;
    const [c, w, d] = PHASE[A.phase] || PHASE.day, t = A.ctx.currentTime, k = A.music ? 0.35 : 1;
    L.lp.frequency.setTargetAtTime(L.m.cut * c, t, 2);
    L.drone.gain.setTargetAtTime(L.m.drone * d * k, t, 2);
    L.wind.gain.setTargetAtTime(L.windBase * w, t, 2);
  }
  function fadeOut(node, srcs, sec) {
    const t = A.ctx.currentTime;
    node.gain.cancelScheduledValues(t); node.gain.setValueAtTime(node.gain.value, t); node.gain.linearRampToValueAtTime(0, t + sec);
    srcs.forEach((s) => { try { s.stop(t + sec + 0.1); } catch (e) {} });
    setTimeout(() => node.disconnect(), (sec + 0.5) * 1000);
  }
  function playMusic(id, dungeon) {
    const key = RR.AUDIO['music/' + id] ? 'music/' + id : dungeon && RR.AUDIO['music/dungeon'] ? 'music/dungeon' : null;
    if (A.music && A.music.key === key) return;
    if (A.music) { fadeOut(A.music.g, [A.music.src], 3); A.music = null; }
    if (!key) return;
    decode(key);
    const ctx = A.ctx, start = () => {
      if (A.region !== id || A.music) return;
      const b = A.decoded[key];
      if (!b) { setTimeout(start, 250); return; }
      const src = ctx.createBufferSource(); src.buffer = b; src.loop = true;
      const g = ctx.createGain(); g.gain.value = 0; g.gain.linearRampToValueAtTime(1, ctx.currentTime + 3);
      src.connect(g); g.connect(A.bus.music); src.start();
      A.music = { key, src, g };
      applyPhase(A.layer);
    };
    start();
  }
  function setAmbience(id, force) {
    A.region = id;
    if (!A.ctx) return;
    const m = moodFor(id), t = A.ctx.currentTime;
    A.room = m.room;
    A.verbOut.gain.setTargetAtTime(m.room, t, 1);
    if (!A.layer || A.layer.m !== m || force) {
      if (A.layer) fadeOut(A.layer.out, A.layer.srcs, 3);
      A.layer = buildLayer(m);
      A.layer.out.gain.linearRampToValueAtTime(1, t + 3);
    }
    playMusic(id, m === MOODS.dungeon);
    applyPhase(A.layer);
  }
  A.setAmbience = (id) => { ensure(); setAmbience(id, false); };
  A.stopAmbience = () => { if (A.layer) fadeOut(A.layer.out, A.layer.srcs, 1.5); A.layer = null; if (A.music) fadeOut(A.music.g, [A.music.src], 1.5); A.music = null; A.region = null; };

  // ---------- Point sounds: bonfire crackle by distance, Brisingr's held flame ----------
  function initPoint() {
    const ctx = A.ctx, mk = (gain) => {
      const s = ctx.createBufferSource(); s.buffer = BUF.crackle; s.loop = true;
      const lp = ctx.createBiquadFilter(); lp.type = 'highpass'; lp.frequency.value = 700;
      const g = ctx.createGain(); g.gain.value = 0;
      const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : ctx.createGain();
      const body = ctx.createBufferSource(); body.buffer = BUF.brown; body.loop = true;
      const blp = ctx.createBiquadFilter(); blp.type = 'lowpass'; blp.frequency.value = 500;
      const bg = ctx.createGain(); bg.gain.value = gain;
      s.connect(lp); lp.connect(g); body.connect(blp); blp.connect(bg); bg.connect(g); g.connect(pan); pan.connect(A.bus.amb);
      s.start(0, Math.random() * 2); body.start(0, Math.random());
      return { g, pan };
    };
    A.fire = mk(0.5);
    A.held = mk(0.8);
  }
  const SURFACE = { snow: 'snow', ice: 'stone', mud: 'mud', reeds: 'mud', bog: 'mud', cobble: 'stone', floor: 'stone', path: 'dirt', grass: 'grass', grass2: 'grass' };
  RR.addWorldPlugin({
    name: 'audio',
    create(scene) {
      A.scene = scene; A.stepT = 0; A.scanT = 0;
      A.fires = ((scene.world && scene.world.spawns) || []).filter((s) => s.type === 'bonfire');
      if (scene.scene.key === 'Dungeon') setAmbience(scene.currentRegion || (scene.sceneData && scene.sceneData.id) || 'dungeon', false);
      updateHeld();
    },
    update(scene, time, delta) {
      if (!running() || !A.fire || A.scene !== scene) return;
      const pl = scene.player;
      if (!pl || !pl.active) return;
      const t = A.ctx.currentTime;
      // Nearest bonfire crackle.
      let best = null, bd = 1e9;
      for (const f of A.fires) { const d = Math.hypot(f.x - pl.x, f.y - pl.y); if (d < bd) { bd = d; best = f; } }
      const fv = best && bd < 220 ? (1 - bd / 220) ** 2 * 0.55 : 0;
      A.fire.g.gain.setTargetAtTime(fv, t, 0.15);
      if (best && A.fire.pan.pan) A.fire.pan.pan.setTargetAtTime(Math.max(-0.8, Math.min(0.8, (best.x - pl.x) / 200)), t, 0.15);
      // Footsteps on the tile underfoot.
      const v = pl.body && pl.body.velocity, sp = v ? Math.hypot(v.x, v.y) : 0;
      A.stepT += delta;
      if (sp > 25 && !A.dead && pl.state !== 'roll' && A.stepT > 330) {
        A.stepT = 0;
        const row = scene.world && scene.world.rows && scene.world.rows[Math.floor(pl.y / RR.TILE)];
        const tile = row && RR.LEGEND[row[Math.floor(pl.x / RR.TILE)]];
        A.play('footstep', { surface: SURFACE[tile && tile.tile] || (A.layer && A.layer.m === MOODS.dungeon ? 'stone' : 'dirt'), vol: 0.35 });
      }
      // Hostile enemies close by keep the combat layer alive.
      A.scanT += delta;
      if (A.scanT > 500 && scene.enemies) {
        A.scanT = 0;
        if (scene.enemies.getChildren().some((e) => e.active && !e.ally && e.hp > 0 && Math.abs(e.x - pl.x) < 110 && Math.abs(e.y - pl.y) < 90)) A.lastCombat = performance.now();
      }
    },
    shutdown(scene) {
      if (A.scene === scene) A.scene = null;
      if (A.fire) A.fire.g.gain.setTargetAtTime(0, A.ctx.currentTime, 0.1);
    },
  });
  function updateHeld() {
    if (!A.held) return;
    const st = RR.Stats && RR.Stats.get && RR.Stats.get();
    const on = st && st.legendary === 'brisingr';
    A.held.g.gain.setTargetAtTime(on ? 0.06 : 0, A.ctx.currentTime, 0.4);
  }

  // ---------- Scheduler: heartbeat, combat pulse, ambient events, dialogue ticks ----------
  let lastTick = 0;
  function tick() {
    if (!running()) return;
    const t = A.ctx.currentTime, ahead = t + 0.12, dt = lastTick ? Math.min(0.2, t - lastTick) : 0.05;
    lastTick = t;
    // Low HP heartbeat (faster as HP drops) and a muffled world.
    const low = !A.dead && A.hp > 0 && A.hp < 0.25;
    A.ambLP.frequency.setTargetAtTime(low ? 900 : 18000, t, 0.4);
    if (low && A.nextBeat < ahead) {
      A.nextBeat = Math.max(A.nextBeat, t + 0.02);
      A.play('heartbeat', { delay: A.nextBeat - t, vol: 0.8 });
      A.nextBeat += 0.55 + 0.6 * (A.hp / 0.25);
    }
    // Combat pulse: fades in while fighting, out 4 s after the last activity.
    const target = A.boss || performance.now() - A.lastCombat < 4000 ? 1 : 0;
    A.combat += (target - A.combat) * Math.min(1, dt * (target ? 2 : 0.6));
    if (A.combat > 0.04 && !A.dead && A.nextPulse < ahead) {
      A.nextPulse = Math.max(A.nextPulse, t + 0.02);
      const accent = A.pulseN++ % 4 === 0;
      A.play('pulse', { delay: A.nextPulse - t, vol: A.combat * (A.boss ? 0.7 : 0.5), accent, bus: 'music' });
      A.nextPulse += A.boss ? 0.5 : 0.62;
    }
    // Random ambient events for the current mood.
    if (A.layer && !A.dead) {
      A.layer.m.events.forEach(([name, rate, o]) => {
        if (o.night && A.phase !== 'night' && A.phase !== 'dusk') return;
        if (Math.random() < rate * dt) A.play(name, { vol: o.vol, pitch: o.pitch, pan: (Math.random() - 0.5) * 1.4, bus: 'amb' });
      });
    }
    // Dialogue typewriter ticks.
    const d = A.dlg;
    if (d && d.left > 0 && d.next < ahead) { A.play('dialogue_tick', { delay: Math.max(0, d.next - t), vol: 0.7 }); d.left--; d.next = Math.max(d.next, t) + 0.065; }
  }

  // ---------- Event wiring ----------
  const on = (e, fn) => RR.bus.on(e, (d) => { try { fn(d || {}); } catch (err) { console.warn('[audio]', e, err); } });
  const at = (o, extra) => Object.assign(o && o.x != null ? { x: o.x, y: o.y } : {}, extra);
  const typeOf = (e) => String((e && (e.type || e.kind)) || '');
  const combat = () => { A.lastCombat = performance.now(); };
  const PROC = [
    [/freez|frost|ice|rime|chill/, 'freeze'], [/shatter/, 'shatter'], [/lightning|storm|shock|chain|thunder|bolt_storm/, 'lightning'],
    [/soul|drain|leech|heal|thirst/, 'soul_whoosh'], [/shadow|dusk|dark|void/, 'shadow_bolt'],
    [/summon|ally|raise|grave|oath/, 'soul_whoosh'], [/fire|flame|burn|ignite|blue|nova|blast/, 'brisingr_ignite'],
  ];
  const isIsildur = (e) => !!e && /isildur/i.test(typeOf(e) + ' ' + ((e.def && (e.def.name || e.def.id)) || ''));
  const IMPACT = { fire: 'impact_fire', bluefire: 'impact_fire', frost: 'impact_frost', storm: 'impact_storm', shadow: 'impact_shadow', soul: 'impact_shadow', holy: 'impact_holy', nature: 'impact_nature' };
  const SCHOOL_SFX = { fire: 'spell_fire', bluefire: 'spell_fire', frost: 'spell_frost', storm: 'spell_storm', shadow: 'spell_shadow', soul: 'spell_shadow', holy: 'spell_holy', nature: 'spell_nature' };
  const SPELL_SFX = { fire_nova: 'spell_fire_nova', storm_step: 'spell_blink', dragonfire: 'spell_dragonfire', westflame: 'anduril_sweep', flame_of_the_west: 'anduril_sweep', raise_oathsworn: 'spell_oathsworn' };
  const PROC_ID = { brisingr: 'brisingr_ignite', rimeheart: 'freeze', stormbrand: 'lightning', soulthirst: 'soul_whoosh', duskreaver: 'shadow_bolt', grave_oath: 'soul_whoosh' };

  on('player:swing', (d) => A.play(d.heavy ? 'swing_heavy' : 'swing', { vol: 0.8 }));
  on('player:roll', () => A.play('roll', { vol: 0.7 }));
  on('combat:hit', (d) => {
    const tg = d.target;
    combat();
    if (!tg || (A.scene && tg === A.scene.player) || tg.isPlayer) return; // player:hurt covers the player
    // Speedster lightning trail: a quiet, heavily throttled crackle instead of a body hit.
    if (d.kind === 'lightning') { A.play('trail_crackle', at(tg, { throttle: 0.12, vol: 0.4 })); return; }
    if (d.spell || IMPACT[d.school]) {
      A.play(IMPACT[d.school] || 'impact_shadow', at(tg, { throttle: 0.05, vol: 0.7 }));
      if (d.crit) A.play('crit', at(tg, { vol: 0.6 }));
      return;
    }
    const ty = typeOf(tg), o = at(tg, { pitch: d.heavy ? 0.85 : 1, vol: d.heavy ? 1 : 0.85 });
    if (/slime|ooze/.test(ty)) { A.play('slime_squelch', o); A.play('hit_flesh', Object.assign({}, o, { vol: 0.4 })); }
    else if (/knight|armor|golem|colossus/.test(ty)) { A.play('hit_metal', Object.assign({}, o, { vol: 0.6 })); A.play('hit_bone', o); }
    else A.play(/skel|bone|lich|wraith|revenant/.test(ty) ? 'hit_bone' : 'hit_flesh', o);
    if (d.crit) A.play('crit', at(tg, { vol: 0.8 }));
  });
  on('enemy:windup', (d) => {
    combat();
    const ty = typeOf(d.enemy), o = at(d.enemy, { vol: 0.7 });
    A.play(/ghoul|ghast/.test(ty) ? 'ghoul_screech' : /bat/.test(ty) ? 'bat_screech' : /slime/.test(ty) ? 'slime_squelch' : 'enemy_windup', o);
  });
  on('enemy:killed', (d) => {
    const ty = String(d.type || typeOf(d.enemy)), o = at(d, { vol: 0.85 });
    if (/ghoul|ghast/.test(ty)) A.play('ghoul_screech', Object.assign(o, { pitch: 0.7 }));
    else if (/slime/.test(ty)) A.play('slime_squelch', Object.assign(o, { pitch: 0.7 }));
    else if (/bat/.test(ty)) A.play('bat_screech', Object.assign(o, { pitch: 0.75 }));
    else if (/wolf/.test(ty)) { A.play('wolf_howl', Object.assign({}, o, { pitch: 1.4, vol: 0.4 })); A.play('death_enemy', Object.assign(o, { pitch: 0.7 })); }
    else A.play('death_enemy', o);
    if (d.elite) A.play('soul_whoosh', at(d, { vol: 0.7 }));
  });
  on('player:hurt', () => { combat(); A.play('hurt'); });
  on('player:hp', (d) => { if (d.maxHp) A.hp = d.hp / d.maxHp; if (d.hp > 0) A.dead = false; });
  on('player:died', () => { A.dead = true; A.play('player_death'); });
  on('player:respawned', () => { A.dead = false; A.hp = 1; A.lastCombat = -1e9; A.play('bonfire_kindle', { vol: 0.6 }); });
  on('bonfire:rest', (d) => { A.lastCombat = -1e9; A.play('bonfire_kindle'); });
  on('loot:pickup', (d) => {
    const r = d.rarity || 'common';
    A.play(r === 'common' || r === 'uncommon' ? 'pickup' : 'pickup_rare', { pitch: r === 'legendary' ? 0.75 : r === 'epic' ? 0.9 : 1 });
  });
  on('loot:drop', (d) => { if (d.rarity === 'epic' || d.rarity === 'legendary') A.play('pickup_rare', at(d, { vol: 0.4, pitch: 0.5 })); });
  on('gold:changed', (d) => { if (d.delta > 0) A.play('pickup_gold', { throttle: 0.05 }); });
  on('chest:open', (d) => A.play('chest_open', at(d)));
  on('item:used', (d) => {
    const it = d.item || (RR.ITEMS && RR.ITEMS[d.id]) || {}, id = String(d.id || it.id || '');
    A.play(/scroll|book|tome|map|note/.test(id) ? 'page_turn' : it.type === 'consumable' || (it.use && (it.use.heal || it.use.stamina)) || /potion|flask|elixir|draught/.test(id) ? 'potion_drink' : 'ui_click');
  });
  on('equip:changed', (d) => {
    if (d.item) A.play('equip');
    const id = d.item && (d.item.effect || d.item.id);
    if (id === 'brisingr') A.play('brisingr_ignite', { delay: 0.12, throttle: 0.5 });
    if (A.ctx) setTimeout(updateHeld, 50);
  });
  on('legendary:taken', () => A.play('legendary_sting'));
  on('legendary:proc', (d) => {
    if (d.id === 'anduril') { A.play('anduril_sweep', at(d, { kind: d.kind, throttle: 0.08, vol: d.kind === 'mark' ? 0.6 : 0.85 })); return; }
    const k = String(d.kind || ''), m = PROC.find(([re]) => re.test(k));
    const name = (m && m[1]) || PROC_ID[d.id] || 'soul_whoosh';
    A.play(name, at(d, { throttle: 0.08, pitch: d.id === 'grave_oath' ? 0.7 : 1, vol: 0.85 }));
  });
  // Isildur has his own intro (boss:intro, then boss:roar), so boss:start stays quiet for him.
  on('boss:start', (d) => { A.boss = true; combat(); if (!isIsildur(d.enemy)) A.play('boss_roar', at(d.enemy)); });
  on('boss:end', (d) => { A.boss = false; if (d.killed) { A.play('soul_whoosh', { pitch: 0.6 }); A.play('bell', { delay: 0.6, vol: 0.5, pitch: 0.7 }); } });
  on('quest:started', () => A.play('quest_note', { vol: 0.7, throttle: 0.5 }));
  on('quest:progress', () => A.play('page_turn', { vol: 0.5 }));
  on('quest:completed', (d) => {
    A.play('quest_complete', { throttle: 0.3 });
    const def = (RR.QUEST_DEFS && RR.QUEST_DEFS[d.id]) || {};
    if ((d.quest && d.quest.main) || def.main) A.play('main_flourish', { delay: 0.45, throttle: 0.5 });
  });
  on('dialogue:open', () => A.play('page_turn', { vol: 0.6 }));
  on('dialogue:line', (d) => { A.dlg = { left: Math.min(40, Math.ceil(String(d.text || '').length / 3)), next: 0 }; });
  on('dialogue:close', () => { A.dlg = null; A.play('ui_close', { vol: 0.7 }); });
  on('shop:open', () => A.play('pickup_gold', { vol: 0.5, pitch: 0.8 }));
  on('ui:hover', () => A.play('ui_hover', { throttle: 0.035, vol: 0.7 }));
  on('ui:click', () => A.play('ui_click', { throttle: 0.03 }));
  // The quest book has its own events (questbook:*); the Atlas unrolls like a paper map.
  on('ui:open', (d) => {
    const n = d.name || '';
    if (n === 'QuestBook') return;
    A.play((n === 'Atlas' || n === 'PlaceMap') ? 'paper_unfurl' : /inventory|map|journal|quest/i.test(n) ? 'page_turn' : 'ui_open', { throttle: 0.05 });
  });
  on('ui:close', (d) => {
    if (d.name === 'QuestBook') return;
    A.play((d.name === 'Atlas' || d.name === 'PlaceMap') ? 'paper_rustle' : 'ui_close', { throttle: 0.05 });
  });
  on('ui:toast', () => A.play('pickup', { vol: 0.4, pitch: 0.8, throttle: 0.2 }));
  on('toast', (d) => d.log || A.play('pickup', { vol: 0.4, pitch: 0.8, throttle: 0.2 }));
  on('region:enter', (d) => { if (d.id) setAmbience(d.id, false); });
  on('dungeon:enter', (d) => setAmbience(d.id || 'dungeon', false));
  on('time:phase', (d) => {
    A.phase = d.phase || 'day';
    applyPhase(A.layer);
    if (A.phase === 'dusk') A.play('bell', { vol: 0.35, pitch: 0.75, bus: 'amb' });
  });
  on('world:ready', () => { if (A.ctx) updateHeld(); });

  // ---------- v0.4 wiring ----------
  // Combat
  on('level:up', () => A.play('level_up', { throttle: 1, vol: 0.6 }));
  on('player:perfect_dodge', () => A.play('perfect_dodge', { throttle: 0.15 }));
  on('player:charged', () => A.play('charge_ready', { throttle: 0.3, vol: 0.8 }));
  on('enemy:stagger', (d) => { combat(); A.play('stagger', at(d.enemy, { throttle: 0.06, pitch: d.big ? 0.75 : 1 })); });
  on('enemy:block', (d) => { combat(); A.play('shield_block', at(d.enemy, { throttle: 0.06 })); });
  on('enemy:grapple', (d) => { combat(); A.play('grapple_chain', at(d.enemy, { throttle: 0.2 })); });
  on('boss:intro', () => { A.boss = true; combat(); A.play('boss_intro', { throttle: 2 }); });
  on('boss:roar', (d) => A.play(isIsildur(d.enemy) ? 'isildur_roar' : 'boss_roar', { throttle: 1 }));
  on('boss:phase', () => { combat(); A.play('boss_phase', { throttle: 1 }); });
  on('boss:shockwave', () => A.play('shockwave', { throttle: 0.25 }));
  on('isildur:crown_shatter', () => A.play('crown_shatter', { throttle: 1 }));
  // Magic
  on('spell:cast', (d) => A.play(SPELL_SFX[d.id] || SCHOOL_SFX[d.school] || 'spell_shadow', { kind: 'flame_of_the_west', throttle: 0.05, vol: 0.85 }));
  on('spell:fail', () => A.play('spell_fail', { throttle: 0.3, vol: 0.7 }));
  // Items
  const setCount = {};
  let setQuietUntil = 0; // equipment restored by a load re-fires set:changed: no chime for that
  ['game:loaded', 'game:new'].forEach((e) => on(e, () => { setQuietUntil = performance.now() + 1500; Object.keys(setCount).forEach((k) => delete setCount[k]); }));
  on('set:changed', (d) => {
    const n = d.count || 0, was = setCount[d.id] || 0;
    setCount[d.id] = n;
    if (n > was && (n === 2 || n === 4) && performance.now() > setQuietUntil) A.play('set_chime', { full: n >= 4, throttle: 0.2 });
  });
  on('set:proc', (d) => A.play('zap', at(d, { throttle: 0.35, vol: 0.5 })));
  on('bag:grown', () => A.play('pickup_gold', { vol: 0.5, pitch: 0.7 }));
  on('shop:reforge', () => A.play('anvil', { throttle: 0.15 }));
  on('item:upgraded', () => A.play('anvil', { throttle: 0.15 }));
  // World
  on('secret:found', () => A.play('secret_chime', { throttle: 0.5 }));
  on('secret:wall_broken', (d) => A.play('stone_crumble', at(d, { throttle: 0.2 })));
  on('secret:looted', (d) => A.play('dig_rustle', at(d, { throttle: 0.2 })));
  on('dungeon:sealed', () => A.play('gate_thud', { throttle: 0.5 }));
  on('interior:enter', (d) => {
    A.play('door_creak', { throttle: 0.3, vol: 0.8 });
    if (d.id === 'general_store') A.play('shop_bell', { delay: 0.3, vol: 0.7 });
  });
  on('interior:exit', () => A.play('door_creak', { throttle: 0.3, vol: 0.8, pitch: 0.85 }));
  // UI and story
  on('place:discovered', () => A.play('discover_chime', { throttle: 0.5, vol: 0.6 }));
  on('questbook:open', () => A.play('book_open', { throttle: 0.1 }));
  on('questbook:close', () => A.play('book_close', { throttle: 0.1 }));
  on('questbook:page', () => A.play('page_turn', { throttle: 0.08, vol: 0.8 }));
  on('story:epilogue', () => A.play('dawn_sting', { throttle: 2 }));
  // v1.4: the guided world
  on('ambush:start', (d) => { combat(); A.play('gate_thud', at(d, { throttle: 0.5 })); A.play('enemy_windup', { vol: 0.6, pitch: 0.6 }); });
  on('ambush:wave', (d) => { if (d.n > 1) { combat(); A.play('bell', { vol: 0.35, pitch: 1.3 }); } });
  on('ambush:done', (d) => { if (d.won) { A.play('stone_crumble', at(d)); A.play('discover_chime', { vol: 0.5, delay: 0.2 }); } });
  on('hero:slain', () => { A.play('soul_whoosh', { pitch: 0.8 }); A.play('bell', { delay: 0.4, vol: 0.45, pitch: 0.9 }); });
  on('stronghold:won', () => A.play('quest_complete', { throttle: 1, vol: 0.7 }));
  on('beacon:lit', () => A.play('bonfire_kindle', { throttle: 0.5, pitch: 0.8 }));
  on('shard:broken', (d) => { A.play('shatter', { throttle: 0.3 }); if (!d.left) A.play('dawn_sting', { delay: 0.5, vol: 0.5 }); });
  on('floor:fall', (d) => A.play('stone_crumble', at(d, { throttle: 0.2 })));
  on('enchant:changed', (d) => { A.play('anvil', { throttle: 0.15, vol: 0.8 }); if (d.what !== 'scrape') A.play('soul_whoosh', { vol: 0.4, pitch: 1.5, delay: 0.1 }); });
  on('nemesis:come', () => { combat(); A.play('bell', { vol: 0.6, pitch: 0.5 }); });
  on('nemesis:flee', () => A.play('soul_whoosh', { pitch: 0.7 }));
  on('wildlife:flush', (d) => A.play('roll', at(d, { vol: 0.25, pitch: 1.6, throttle: 0.4 })));
  on('settings:changed', () => applyVolumes());

  // ---------- ?sfx: a DOM page of buttons to audition every sound ----------
  if (RR.params && RR.params.has('sfx')) {
    const build = () => {
      const box = document.createElement('div');
      box.style.cssText = 'position:fixed;left:0;top:0;bottom:0;width:300px;overflow:auto;z-index:99999;background:#0d0b10ee;color:#d8cdb4;font:12px monospace;padding:8px;border-right:1px solid #c8a040';
      const h = (txt) => { const e = document.createElement('div'); e.textContent = txt; e.style.cssText = 'color:#c8a040;margin:8px 0 4px'; box.appendChild(e); };
      const btn = (label, fn, hint) => {
        const b = document.createElement('button'); b.textContent = label; b.title = hint || '';
        b.style.cssText = 'margin:2px;padding:3px 6px;background:#2a2630;color:#d8cdb4;border:1px solid #5b5864;font:11px monospace;cursor:pointer';
        b.onclick = (e) => { e.stopPropagation(); unlock(); fn(); }; box.appendChild(b);
      };
      h('RR.Audio: click to audition (* = file override)');
      Object.keys(R).forEach((n) => btn(n + (Object.keys(RR.AUDIO).some((k) => k === 'sfx/' + n || k.startsWith('sfx/' + n + '_')) ? ' *' : ''), () => A.play(n)));
      h('footstep surfaces');
      ['dirt', 'grass', 'snow', 'mud', 'stone'].forEach((s) => btn(s, () => A.play('footstep', { surface: s })));
      h('ambience');
      Object.keys(MOODS).forEach((m) => btn(m, () => A.setAmbience(m)));
      btn('stop', () => A.stopAmbience());
      ['dawn', 'day', 'dusk', 'night'].forEach((p) => btn(p, () => RR.bus.emit('time:phase', { phase: p })));
      h('layers');
      btn('low hp on/off', () => { A.hp = A.hp < 0.25 ? 1 : 0.15; });
      btn('combat 4s', () => combat());
      btn('mute on/off', () => A.setMuted(!A.muted));
      btn('hide', () => box.remove());
      document.body.appendChild(box);
    };
    if (document.body) build(); else window.addEventListener('DOMContentLoaded', build);
  }
})();
