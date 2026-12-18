// RR.UIKit: the shared "gothic reliquary" UI toolkit (pixel fonts, 9-slice frames, widgets, screens, cursor).
// Art lives in assets/ui/ (see assets/ui/README.md). Everything here works in WebGL and Canvas:
// colours are baked into cached textures instead of using tint, and 9-slices are composited onto canvases.
(() => {
  const C = {
    ink: 0x0d0a10, ironDark: 0x16121a, iron: 0x2a2630, ironMid: 0x3d3944, ironHi: 0x5b5864,
    gold: 0xc8a040, goldHi: 0xf0d080, goldDark: 0x7a5a20, bone: 0xd8cdb4, boneDim: 0xb8ab90, muted: 0x7a7268,
    lore: 0x9a8c74, danger: 0xa3201c, blood: 0x8a1a1a, ember: 0xff6a1f, hp: 0xa3201c, hpGhost: 0xe8b090,
    stamina: 0xb4b264, mana: 0x3c6ad0, up: 0x7ab04a, down: 0xc84030, parchmentInk: 0x2a1c10, brisingr: 0x5aa0e8,
  };
  const css = (n) => '#' + (n >>> 0).toString(16).padStart(6, '0');
  const num = (c) => (typeof c === 'number' ? c : parseInt(String(c).replace('#', ''), 16));
  C.css = Object.fromEntries(Object.entries(C).map(([k, v]) => [k, css(v)]));

  const RARITY_FALLBACK = {
    common: { color: 0xa8a294, name: 'Common' }, uncommon: { color: 0x6aa84a, name: 'Uncommon' }, rare: { color: 0x4a86d8, name: 'Rare' },
    epic: { color: 0xa860d8, name: 'Epic' }, legendary: { color: 0xe8a830, name: 'Legendary' },
  };
  const rarity = (r) => {
    const d = RR.RARITY?.[r] || RARITY_FALLBACK[r] || RARITY_FALLBACK.common;
    return { color: num(d.color ?? d.css), css: d.css || css(num(d.color)), name: d.name || r || 'Common' };
  };

  // ---------------------------------------------------------------- fonts
  // Each font PNG is a 16x7 grid: rows 0-5 = ASCII 32..127, row 6 = EXTRA. Glyphs are trimmed, so text is proportional.
  const EXTRA = '▲▼•◆→←↑↓✦♥';
  const FONTS = {
    body: { key: 'ui/font', cw: 6, ch: 9, space: 3, line: 11, fx: 'shadow', color: C.bone },
    small: { key: 'ui/font_small', cw: 4, ch: 6, space: 2, line: 8, fx: 'shadow', color: C.bone },
    title: { key: 'ui/font_title', cw: 10, ch: 14, space: 4, line: 15, fx: 'outline', color: C.bone, grad: true },
    // slanted inked hands for the atlas (assets/ui/atlas/)
    script: { key: 'ui/atlas/font_script', cw: 9, ch: 9, space: 3, line: 11, fx: 'none', color: C.parchmentInk },
    scriptTitle: { key: 'ui/atlas/font_script_title', cw: 13, ch: 14, space: 5, line: 15, fx: 'none', color: C.parchmentInk },
  };
  const glyphCache = {};
  function glyphs(scene, font) {
    if (glyphCache[font]) return glyphCache[font];
    const F = FONTS[font];
    const img = scene.textures.get(F.key).getSourceImage();
    const cv = document.createElement('canvas'); cv.width = img.width; cv.height = img.height;
    const ctx = cv.getContext('2d', { willReadFrequently: true }); ctx.drawImage(img, 0, 0);
    const px = ctx.getImageData(0, 0, img.width, img.height).data;
    const map = {};
    for (let i = 0; i < 112; i++) {
      const code = i < 96 ? 32 + i : EXTRA.charCodeAt(i - 96);
      if (!code) continue;
      const cx = (i % 16) * F.cw, cy = Math.floor(i / 16) * F.ch;
      let x0 = F.cw, x1 = -1;
      for (let y = 0; y < F.ch; y++) for (let x = 0; x < F.cw; x++) if (px[((cy + y) * img.width + cx + x) * 4 + 3] > 0) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); }
      if (x1 >= 0) map[code] = { sx: cx + x0, sy: cy, w: x1 - x0 + 1 };
    }
    // lowercase falls back to the capitals when its cell is empty (the title font only draws capitals)
    for (let c = 97; c <= 122; c++) if (!map[c] && map[c - 32]) map[c] = map[c - 32];
    // 'ú' (Andúril): the letter u with an accent drawn over it in fontKey
    if (map[117] && !map[250]) map[250] = { ...map[117], accent: true };
    glyphCache[font] = { map, px, width: img.width };
    return glyphCache[font];
  }

  const shade = (rgb, f) => rgb.map((v) => Math.max(0, Math.min(255, Math.round(f > 0 ? v + (255 - v) * f : v * (1 + f)))));
  // Builds (once) a recoloured copy of a font with its effect baked in; returns the bitmap font key.
  function fontKey(scene, font = 'body', color, fx, grad) {
    const F = FONTS[font] || FONTS.body;
    const col = num(color ?? F.color);
    fx = fx || F.fx; grad = grad ?? F.grad;
    const key = `rrfont_${font}_${col.toString(16)}_${fx}${grad ? '_g' : ''}`;
    if (scene.cache.bitmapFont.exists(key)) return key;
    if (!scene.textures.exists(F.key)) return fontKey(scene, 'body', color, fx, grad); // missing PNG: fall back to the body font
    const G = glyphs(scene, font);
    const CW = F.cw + 2, CH = F.ch + 2;
    const tex = scene.textures.createCanvas(key, 16 * CW, 7 * CH);
    const ctx = tex.getContext();
    const out = ctx.createImageData(16 * CW, 7 * CH);
    const base = [(col >> 16) & 255, (col >> 8) & 255, col & 255];
    const ink = [13, 10, 16];
    const put = (x, y, rgb, a = 255) => { const o = (y * 16 * CW + x) * 4; out.data[o] = rgb[0]; out.data[o + 1] = rgb[1]; out.data[o + 2] = rgb[2]; out.data[o + 3] = a; };
    const has = (x, y) => out.data[(y * 16 * CW + x) * 4 + 3] > 0;
    const chars = {};
    const W = 16 * CW, H = 7 * CH;
    let n = 0;
    const placed = new Map(); // same source glyph -> same cell
    Object.entries(G.map).forEach(([code, g]) => {
      const id = `${g.sx},${g.sy}${g.accent ? 'a' : ''}`;
      let cell = placed.get(id);
      if (!cell) {
        cell = { x: (n % 16) * CW, y: Math.floor(n / 16) * CH }; n++;
        placed.set(id, cell);
        const pts = [];
        for (let y = 0; y < F.ch; y++) for (let x = 0; x < g.w; x++) {
          const o = ((g.sy + y) * G.width + g.sx + x) * 4;
          if (G.px[o + 3] === 0) continue;
          const b = Math.max(G.px[o], G.px[o + 1], G.px[o + 2]) / 255;
          let rgb = base.map((v) => v * b);
          if (grad) rgb = shade(rgb, 0.45 - (y / (F.ch - 3)) * 0.8);
          pts.push([cell.x + 1 + x, cell.y + 1 + y, rgb]);
        }
        const top = g.accent && pts.length ? Math.min(...pts.map((q) => q[1])) : 0, mid = cell.x + 1 + (g.w >> 1);
        if (top - 2 >= cell.y) pts.push([mid, top - 2, base], [mid - 1, top - 1, base]);
        pts.forEach(([x, y, rgb]) => put(x, y, rgb));
        if (fx === 'shadow') pts.forEach(([x, y]) => { if (!has(x, y + 1)) put(x, y + 1, ink, 230); });
        if (fx === 'outline' || fx === 'halo') { // halo: a soft parchment rim, for ink lettering over a busy map
          const ring = [];
          pts.forEach(([x, y]) => { for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (!has(x + i, y + j)) ring.push([x + i, y + j]); });
          ring.forEach(([x, y]) => (fx === 'halo' ? put(x, y, [236, 222, 186], 190) : put(x, y, ink, 255)));
        }
      }
      const w = g.w + 2;
      chars[code] = {
        x: cell.x, y: cell.y, width: w, height: CH, centerX: w / 2, centerY: CH / 2, xOffset: -1, yOffset: -1, xAdvance: g.w + 1,
        data: {}, kerning: {}, u0: cell.x / W, v0: cell.y / H, u1: (cell.x + w) / W, v1: (cell.y + CH) / H,
      };
    });
    chars[32] = { x: 0, y: 0, width: 0, height: 0, centerX: 0, centerY: 0, xOffset: 0, yOffset: 0, xAdvance: F.space + 1, data: {}, kerning: {}, u0: 0, v0: 0, u1: 0, v1: 0 };
    ctx.putImageData(out, 0, 0);
    tex.refresh();
    scene.cache.bitmapFont.add(key, { data: { retroFont: true, font: key, size: CH, lineHeight: F.line, chars }, texture: key, frame: null });
    return key;
  }

  function textWidth(scene, str, font = 'body', letterSpacing = 0) {
    const G = glyphs(scene, font), F = FONTS[font];
    let w = 0, best = 0;
    for (const ch of String(str)) {
      if (ch === '\n') { best = Math.max(best, w); w = 0; continue; }
      const g = G.map[ch.charCodeAt(0)];
      w += (ch === ' ' ? F.space + 1 : g ? g.w + 1 : 0) + letterSpacing;
    }
    return Math.max(best, w) - 1 - letterSpacing;
  }

  // ---------------------------------------------------------------- 9-slice (composited to a cached canvas texture)
  function nineKey(scene, src, w, h) {
    w = Math.max(1, Math.round(w)); h = Math.max(1, Math.round(h));
    const key = `rr9_${src}_${w}x${h}`;
    if (scene.textures.exists(key)) return key;
    const img = scene.textures.get(src).getSourceImage();
    const sw = Math.floor(img.width / 3), sh = Math.floor(img.height / 3);
    const mw = img.width - 2 * sw, mh = img.height - 2 * sh;
    const cw = Math.min(sw, Math.floor(w / 2)), ch = Math.min(sh, Math.floor(h / 2));
    const tex = scene.textures.createCanvas(key, w, h);
    const ctx = tex.getContext();
    ctx.imageSmoothingEnabled = false;
    const tile = (sx, sy, sW, sH, dx, dy, dW, dH) => {
      for (let y = 0; y < dH; y += sH) for (let x = 0; x < dW; x += sW) {
        const pw = Math.min(sW, dW - x), ph = Math.min(sH, dH - y);
        ctx.drawImage(img, sx, sy, pw, ph, dx + x, dy + y, pw, ph);
      }
    };
    const iw = w - 2 * cw, ih = h - 2 * ch;
    tile(sw, sh, mw, mh, cw, ch, iw, ih);                            // centre
    tile(sw, 0, mw, sh, cw, 0, iw, ch); tile(sw, img.height - sh, mw, sh, cw, h - ch, iw, ch); // top, bottom
    tile(0, sh, sw, mh, 0, ch, cw, ih); tile(img.width - sw, sh, sw, mh, w - cw, ch, cw, ih);  // left, right
    ctx.drawImage(img, 0, 0, cw, ch, 0, 0, cw, ch);
    ctx.drawImage(img, img.width - cw, 0, cw, ch, w - cw, 0, cw, ch);
    ctx.drawImage(img, 0, img.height - ch, cw, ch, 0, h - ch, cw, ch);
    ctx.drawImage(img, img.width - cw, img.height - ch, cw, ch, w - cw, h - ch, cw, ch);
    tex.refresh();
    return key;
  }

  const PANEL_PAD = { iron: 9, gold: 9, parchment: 8, pill: 3 };
  // Where the fill goes inside each bar frame PNG (l, r, t, b), see assets/ui/README.md.
  const BAR_INSETS = { 'ui/bar_frame': [3, 7, 4, 4], 'ui/bar_frame_small': [3, 5, 3, 3], 'ui/boss_frame': [12, 12, 5, 5] };

  const emit = (e, p = {}) => RR.bus.emit(e, p);

  const UIKit = {
    colors: C, EXTRA, FONTS, BAR_INSETS, PANEL_PAD,
    rarity, css, num, textWidth, fontKey,

    // Call once per scene that uses the kit (sets the cursor; fonts are built lazily).
    init(scene) {
      if (!UIKit._inited) {
        UIKit._inited = true;
        scene.scale.on('resize', () => UIKit.setCursor(UIKit._cursor || 'default'));
        window.addEventListener('resize', () => UIKit.setCursor(UIKit._cursor || 'default'));
      }
      UIKit.setCursor('default');
    },

    // text(scene, x, y, str, {font:'body'|'small'|'title', color, align:'left'|'center'|'right', maxWidth, fx:'shadow'|'outline'|'none', grad, letterSpacing})
    text(scene, x, y, str, o = {}) {
      const font = FONTS[o.font] ? o.font : 'body';
      const t = scene.add.bitmapText(Math.round(x), Math.round(y), fontKey(scene, font, o.color, o.fx, o.grad), String(str ?? ''));
      const ox = o.align === 'center' ? 0.5 : o.align === 'right' ? 1 : 0;
      t.setOrigin(ox, 0);
      // Centre on a whole pixel: an odd width at origin 0.5 lands glyphs on half pixels (garbled in Canvas).
      const snap = () => { const w = t.width; if (w && ox === 0.5) t.setOrigin(Math.floor(w / 2) / w, 0); };
      if (ox === 0.5) {
        const setText = t.setText.bind(t);
        t.setText = (v) => { setText(v); snap(); return t; };
      }
      if (o.align === 'center') t.setCenterAlign(); else if (o.align === 'right') t.setRightAlign();
      if (o.maxWidth) t.setMaxWidth(o.maxWidth);
      if (o.letterSpacing) t.setLetterSpacing(o.letterSpacing);
      snap(); // after wrapping and spacing, which change the width (v1.2)
      t.rrStyle = { font, color: o.color, fx: o.fx, grad: o.grad };
      // recolour without creating a new object
      t.setTextColor = (c) => { t.rrStyle.color = c; t.setFont(fontKey(scene, font, c, t.rrStyle.fx, t.rrStyle.grad)); return t; };
      return t;
    },

    nine(scene, x, y, w, h, key) { return scene.add.image(Math.round(x), Math.round(y), nineKey(scene, key, w, h)).setOrigin(0); },

    // panel(scene, x, y, w, h, {style:'iron'|'parchment'|'gold'|'pill'}) -> Image with .inner {x,y,w,h}
    panel(scene, x, y, w, h, o = {}) {
      const style = PANEL_PAD[o.style] !== undefined ? o.style : 'iron';
      const p = UIKit.nine(scene, x, y, w, h, `ui/panel_${style}`);
      const pad = PANEL_PAD[style];
      p.inner = { x: Math.round(x) + pad, y: Math.round(y) + pad, w: w - 2 * pad, h: h - 2 * pad };
      return p;
    },

    // button(scene, x, y, label, onClick, {w, h, font}) -> Container (x,y = top-left)
    //   .setEnabled(bool) .setLabel(str) .setFocus(bool) .press()
    button(scene, x, y, label, onClick, o = {}) {
      const h = o.h || 18;
      const w = o.w || Math.max(48, textWidth(scene, label, o.font || 'body') + 18);
      const c = scene.add.container(Math.round(x), Math.round(y));
      const keys = { up: nineKey(scene, 'ui/button', w, h), hover: nineKey(scene, 'ui/button_hover', w, h), down: nineKey(scene, 'ui/button_down', w, h) };
      const bg = scene.add.image(0, 0, keys.up).setOrigin(0);
      const ty = Math.floor((h - 8) / 2);
      const t = UIKit.text(scene, Math.floor(w / 2), ty, label, { font: o.font, align: 'center' });
      c.add([bg, t]); c.setSize(w, h); c.w = w; c.h = h; c.bg = bg; c.label = t;
      let state = 'up', enabled = true, focus = false, hover = false;
      const paint = () => {
        const s = !enabled ? 'up' : state === 'down' ? 'down' : hover || focus ? 'hover' : 'up';
        bg.setTexture(keys[s]);
        t.y = ty + (s === 'down' ? 1 : 0);
        t.setTextColor(!enabled ? C.muted : s === 'up' ? C.bone : C.goldHi);
      };
      bg.setInteractive();
      bg.on('pointerover', () => { if (!enabled) return; hover = true; paint(); emit('ui:hover'); UIKit.setCursor('hand'); });
      bg.on('pointerout', () => { hover = false; state = 'up'; paint(); UIKit.setCursor('default'); });
      bg.on('pointerdown', () => { if (!enabled) return; state = 'down'; paint(); });
      bg.on('pointerup', () => { if (!enabled || state !== 'down') return; state = 'up'; paint(); c.press(); });
      c.press = () => { if (!enabled) return; emit('ui:click'); UIKit.setCursor('default'); onClick && onClick(); };
      c.setEnabled = (v) => { enabled = !!v; paint(); return c; };
      c.setFocus = (v) => { focus = !!v; paint(); return c; };
      c.setLabel = (s) => { t.setText(s); return c; };
      c.once('destroy', () => { if (hover) UIKit.setCursor('default'); });
      paint();
      return c;
    },

    // bar(scene, x, y, w, h, {color, ghost:true, ghostColor, frame:'ui/bar_frame'|null, bg}) -> {container, set(value, max, instant), setColor(c), setPulse(bool)}
    // With a frame, w/h are the frame's size and the fill sits inside its insets. Without one, a 1px ink border is drawn.
    bar(scene, x, y, w, h, o = {}) {
      const c = scene.add.container(Math.round(x), Math.round(y));
      const g = scene.add.graphics();
      c.add(g);
      const [l, r, t, b] = o.frame ? BAR_INSETS[o.frame] || [3, 3, 3, 3] : [1, 1, 1, 1];
      if (o.frame) c.add(UIKit.nine(scene, 0, 0, w, h, o.frame));
      const iw = w - l - r, ih = h - t - b;
      const st = { v: 1, max: 1, fill: 1, ghost: 1, hold: 0, color: num(o.color ?? C.hp), ghostColor: num(o.ghostColor ?? C.hpGhost), pulse: false };
      const draw = (time = 0) => {
        g.clear();
        if (!o.frame) { g.fillStyle(C.ink, 1).fillRect(0, 0, w, h); }
        g.fillStyle(o.bg ?? 0x0a080c, 1).fillRect(l, t, iw, ih);
        const fw = Math.round(iw * st.fill), gw = Math.round(iw * st.ghost);
        if (o.ghost !== false && gw > fw) g.fillStyle(st.ghostColor, 0.9).fillRect(l + fw, t, gw - fw, ih);
        if (fw > 0) {
          let col = st.color;
          if (st.pulse) { const k = 0.5 + 0.5 * Math.sin(time / 160); col = Phaser.Display.Color.Interpolate.ColorWithColor(Phaser.Display.Color.ValueToColor(col), Phaser.Display.Color.ValueToColor(0xff6050), 1, k * 0.6); col = Phaser.Display.Color.GetColor(col.r, col.g, col.b); }
          const rgb = [(col >> 16) & 255, (col >> 8) & 255, col & 255];
          const hi = Phaser.Display.Color.GetColor(...shade(rgb, 0.35)), lo = Phaser.Display.Color.GetColor(...shade(rgb, -0.4));
          g.fillStyle(col, 1).fillRect(l, t, fw, ih);
          g.fillStyle(hi, 1).fillRect(l, t, fw, 1);
          if (ih > 2) g.fillStyle(lo, 1).fillRect(l, t + ih - 1, fw, 1);
          if (fw < iw) g.fillStyle(hi, 1).fillRect(l + fw - 1, t, 1, ih); // bright leading edge
        }
      };
      const update = (time, delta) => {
        const target = st.max > 0 ? Math.max(0, Math.min(1, st.v / st.max)) : 0;
        if (st.fill < target) st.fill = Math.min(target, st.fill + delta / 350);
        else st.fill = target;
        if (st.ghost < st.fill) st.ghost = st.fill;
        if (st.hold > 0) st.hold -= delta; else if (st.ghost > st.fill) st.ghost = Math.max(st.fill, st.ghost - delta / 900);
        draw(time);
      };
      scene.events.on('update', update);
      c.once('destroy', () => scene.events.off('update', update));
      draw();
      return {
        container: c, iw, ih,
        set(v, max = st.max, instant = false) {
          const old = st.max > 0 ? st.v / st.max : 0, now = max > 0 ? v / max : 0;
          if (now < old - 1e-6) st.hold = 400;
          st.v = v; st.max = max;
          if (instant) { st.fill = st.ghost = Math.max(0, Math.min(1, now)); draw(); }
          return this;
        },
        setColor(col) { st.color = num(col); return this; },
        setPulse(on) { st.pulse = !!on; return this; },
        setVisible(v) { c.setVisible(v); return this; },
        destroy() { c.destroy(); },
      };
    },

    // Item lookup that accepts a slot object {id, qty}, an item def, or an id string.
    itemOf(x) {
      if (!x) return null;
      if (typeof x === 'string') return RR.ITEMS?.[x] || null;
      if (x.name && x.rarity !== undefined) return x;
      return RR.Inventory?.itemOf?.(x) || RR.ITEMS?.[x.id] || null;
    },

    // slot(scene, x, y, {size:20, onClick, onHover(over), interactive}) -> Container
    //   .setItem(slotObj|id|null) .setRarity(r) .setHighlight(bool) .setCount(n) .setKey(str) .setIcon(textureKey)
    slot(scene, x, y, o = {}) {
      const S = o.size || 20;
      const c = scene.add.container(Math.round(x), Math.round(y));
      const bgKey = S === 20 ? 'ui/slot' : nineKey(scene, 'ui/slot', S, S), hiKey = S === 20 ? 'ui/slot_hover' : nineKey(scene, 'ui/slot_hover', S, S);
      const bg = scene.add.image(0, 0, bgKey).setOrigin(0);
      const icon = scene.add.image(S / 2, S / 2, '__DEFAULT').setVisible(false);
      const border = scene.add.graphics();
      const shimmer = scene.add.graphics();
      const count = UIKit.text(scene, S - 2, S - 8, '', { font: 'small', align: 'right', fx: 'outline' });
      const keyT = UIKit.text(scene, 2, 1, '', { font: 'small', color: C.gold, fx: 'outline' });
      c.add([bg, icon, border, shimmer, count, keyT]);
      c.setSize(S, S); c.bg = bg; c.size = S;
      let hl = false, hover = false, rar = null, item = null;
      const paint = () => {
        bg.setTexture(hl || hover ? hiKey : bgKey);
        border.clear();
        if (rar && rar !== 'common') {
          const col = rarity(rar).color;
          border.lineStyle(1, col, 0.9).strokeRect(1.5, 1.5, S - 3, S - 3);
          if (rar === 'legendary' || rar === 'epic') border.fillStyle(col, 1).fillRect(1, 1, 2, 1).fillRect(1, 1, 1, 2).fillRect(S - 3, S - 2, 2, 1).fillRect(S - 2, S - 3, 1, 2);
        }
      };
      const sweep = (time) => {
        shimmer.clear();
        if (rar !== 'legendary' || !c.visible || RR.Settings?.get().lowFx) return;
        const p = ((time / 2800) % 1.5) * S * 2.4 - S * 0.4;
        shimmer.fillStyle(0xfff4c8, 0.45);
        for (let yy = 2; yy < S - 2; yy++) for (let d = 0; d < 2; d++) { const xx = Math.round(p - yy + d); if (xx >= 2 && xx < S - 2) shimmer.fillRect(xx, yy, 1, 1); }
      };
      scene.events.on('update', sweep);
      c.once('destroy', () => scene.events.off('update', sweep));
      c.setIcon = (key) => {
        if (key && scene.textures.exists(key)) icon.setTexture(key, scene.textures.get(key).has(0) ? 0 : undefined).setVisible(true);
        else icon.setVisible(false);
        return c;
      };
      c.setCount = (n) => { count.setText(n > 1 ? String(n) : ''); return c; };
      c.setKey = (s) => { keyT.setText(s ?? ''); return c; };
      c.setRarity = (r) => { rar = r || null; paint(); return c; };
      c.setHighlight = (v) => { hl = !!v; paint(); return c; };
      c.setItem = (s) => {
        item = UIKit.itemOf(s);
        c.slotObj = s; c.item = item;
        c.setIcon(item?.icon); c.setCount(s && typeof s === 'object' ? s.qty : 0); c.setRarity(item?.rarity);
        c.setMark(s && item ? (s.lock ? 'lock' : s.junk ? 'junk' : s.fresh ? 'fresh' : null) : null);
        return c;
      };
      // Corner mark: a gold padlock (locked), a grey cross (junk) or a bright dot (new).
      let marks = null, mark = null;
      c.setMark = (m) => {
        if (m === mark) return c;
        mark = m;
        if (!marks) c.add(marks = scene.add.graphics());
        marks.clear();
        const art = { lock: [C.goldHi, ['.###.', '.#.#.', '#####', '#####', '#####']], junk: [0xb0a8a0, ['#...#', '.#.#.', '..#..', '.#.#.', '#...#']], fresh: [0xfff0c0, ['.#.', '###', '.#.']] }[m];
        if (!art) return c;
        marks.fillStyle(C.ink, 1);
        const px = (f) => art[1].forEach((r, yy) => [...r].forEach((ch, xx) => { if (ch === '#') f(3 + xx, 3 + yy); }));
        px((x, y) => marks.fillRect(x - 1, y - 1, 3, 3));
        marks.fillStyle(art[0], 1);
        px((x, y) => marks.fillRect(x, y, 1, 1));
        return c;
      };
      if (o.interactive || o.onClick || o.onHover) {
        bg.setInteractive();
        bg.on('pointerover', () => { hover = true; paint(); emit('ui:hover'); o.onHover && o.onHover(true, c); });
        bg.on('pointerout', () => { hover = false; paint(); o.onHover && o.onHover(false, c); });
        bg.on('pointerup', (p) => { if (o.onClick) { emit('ui:click'); o.onClick(c, p); } });
      }
      paint();
      return c;
    },

    icon(scene, x, y, key, o = {}) {
      const k = scene.textures.exists(key) ? key : 'ui/icon_quest';
      const img = scene.add.image(Math.round(x), Math.round(y), k, scene.textures.get(k).has(0) ? 0 : undefined);
      if (o.anim && scene.anims.exists(k)) { const s = scene.add.sprite(img.x, img.y, k).play(k); img.destroy(); return s; }
      return img;
    },

    // tooltip(scene) -> {show(itemOrSlot, x, y, compare), hide(), container}
    //   compare: true (asks RR.Inventory.compare) or a {stat: delta} object.
    tooltip(scene) {
      const c = scene.add.container(0, 0).setDepth(5000).setVisible(false);
      const LABEL = { damage: 'Damage', speed: 'Speed', reach: 'Reach', armor: 'Armor', maxHp: 'Max HP', maxStamina: 'Stamina', crit: 'Crit chance', critMult: 'Crit damage', moveSpeed: 'Move speed' };
      const fmt = (k, v) => {
        if (k === 'crit') return (v <= 1 ? Math.round(v * 100) : v) + '%';
        if (k === 'critMult') return 'x' + (+v).toFixed(1).replace(/\.0$/, '');
        return Number.isInteger(v) ? String(v) : (+v).toFixed(2).replace(/0+$/, '').replace(/\.$/, '');
      };
      const signed = (k, d) => (d > 0 ? '▲' : '▼') + fmt(k, Math.abs(d));
      return {
        container: c,
        show(src, x, y, compare) {
          const item = UIKit.itemOf(src);
          c.removeAll(true);
          if (!item) { c.setVisible(false); return; }
          const W = 136, pad = 9, iw = W - pad * 2;
          const R = rarity(item.rarity);
          const legendary = item.rarity === 'legendary' || item.legendary;
          const parts = [];
          let yy = pad - 1;
          parts.push(UIKit.text(scene, pad, yy, item.name, { color: R.color, maxWidth: iw })); yy += parts[0].height + 2;
          const typeLine = `${R.name} ${item.type || ''}`.toUpperCase();
          parts.push(UIKit.text(scene, pad, yy, typeLine, { font: 'small', color: C.muted })); yy += 9;
          parts.push(UIKit.nine(scene, pad - 2, yy, iw + 4, 5, 'ui/rule')); yy += 8;
          let cmp = compare === true ? RR.Inventory?.compare?.(src) : compare;
          if (typeof cmp !== 'object' || !cmp) cmp = null;
          const stats = item.stats || {};
          Object.keys(stats).forEach((k) => {
            if (!stats[k]) return;
            parts.push(UIKit.text(scene, pad, yy, LABEL[k] || k, { color: C.boneDim }));
            const d = cmp && cmp[k];
            let right = W - pad;
            if (d) {
              const dt = UIKit.text(scene, right, yy, signed(k, d), { color: d > 0 ? C.up : C.down, align: 'right' });
              parts.push(dt); right -= dt.width + 4;
            }
            parts.push(UIKit.text(scene, right, yy, fmt(k, stats[k]), { color: C.bone, align: 'right' }));
            yy += 11;
          });
          const use = item.use || {};
          const uses = [use.heal && `Restores ${use.heal} HP`, use.stamina && `Restores ${use.stamina} stamina`, use.desc].filter(Boolean);
          uses.forEach((u) => { const t = UIKit.text(scene, pad, yy, u, { color: C.goldHi, maxWidth: iw }); parts.push(t); yy += t.height + 1; });
          if (item.lore) {
            yy += 3;
            const t = UIKit.text(scene, pad, yy, `"${item.lore}"`, { color: C.lore, maxWidth: iw });
            parts.push(t); yy += t.height + 1;
          }
          if (item.price) {
            yy += 2;
            const pt = UIKit.text(scene, W - pad, yy, String(item.price), { font: 'small', color: C.gold, align: 'right' });
            parts.push(pt, scene.add.image(W - pad - pt.width - 5, yy + 2, 'ui/icon_coin'));
            yy += 8;
          }
          const H = Math.max(32, yy + pad - 2);
          const bg = UIKit.panel(scene, 0, 0, W, H, { style: legendary ? 'gold' : 'iron' });
          c.add([bg, ...parts]);
          const vx = Math.min(Math.max(2, Math.round(x)), RR.VIEW_W - W - 2), vy = Math.min(Math.max(2, Math.round(y)), RR.VIEW_H - H - 2);
          c.setPosition(vx, vy).setVisible(true);
        },
        hide() { c.setVisible(false); },
      };
    },

    // Vertical text menu with keyboard (W/S/arrows, Enter/Space/E) and mouse. items: [{label, onSelect, disabled}]
    // -> {container, select(i), destroy(), setActive(bool)}
    menu(scene, x, y, items, o = {}) {
      const c = scene.add.container(Math.round(x), Math.round(y));
      const step = o.spacing || 14;
      let sel = items.findIndex((it) => !it.disabled), active = true;
      const rows = items.map((it, i) => {
        const t = UIKit.text(scene, 0, i * step, it.label, { font: o.font || 'body', align: 'center', color: it.disabled ? C.muted : C.boneDim, fx: o.fx });
        if (!it.disabled) {
          t.setInteractive(new Phaser.Geom.Rectangle(-12, -3, t.width + 24, t.height + 6), Phaser.Geom.Rectangle.Contains);
          t.on('pointerover', () => { if (active && sel !== i) { sel = i; paint(); emit('ui:hover'); } UIKit.setCursor('hand'); });
          t.on('pointerout', () => UIKit.setCursor('default'));
          t.on('pointerup', () => { if (active) choose(i); });
        }
        c.add(t);
        return t;
      });
      const la = scene.add.image(0, 0, 'ui/arrow').setOrigin(1, 0), ra = scene.add.image(0, 0, 'ui/arrow').setOrigin(1, 0).setFlipX(true);
      c.add([la, ra]);
      const paint = () => {
        rows.forEach((t, i) => t.setTextColor(items[i].disabled ? C.muted : i === sel ? C.goldHi : C.boneDim));
        const t = rows[sel];
        la.setVisible(!!t); ra.setVisible(!!t);
        if (t) { const hw = Math.ceil(t.width / 2); la.setPosition(-hw - 4, t.y); ra.setPosition(hw + 4 + 6, t.y); }
      };
      const choose = (i) => { const it = items[i]; if (!it || it.disabled) return; emit('ui:click'); UIKit.setCursor('default'); it.onSelect && it.onSelect(); };
      const move = (d) => {
        if (sel < 0) return;
        let n = sel;
        do { n = (n + d + items.length) % items.length; } while (items[n].disabled && n !== sel);
        if (n !== sel) { sel = n; paint(); emit('ui:hover'); }
      };
      const onKey = (e) => {
        if (!active || !c.visible) return;
        const k = e.code;
        if (k === 'ArrowUp' || k === 'KeyW') move(-1);
        else if (k === 'ArrowDown' || k === 'KeyS') move(1);
        else if (k === 'Enter' || k === 'Space' || k === 'KeyE' || k === 'NumpadEnter') choose(sel);
      };
      scene.input.keyboard.on('keydown', onKey);
      c.once('destroy', () => scene.input.keyboard.off('keydown', onKey));
      paint();
      return { container: c, rows, select(i) { sel = i; paint(); }, setActive(v) { active = !!v; }, destroy() { c.destroy(); } };
    },

    // slider(scene, x, y, w, value 0..1, onChange(v)) -> Container  (.setValue(v))
    slider(scene, x, y, w, value, onChange) {
      const c = scene.add.container(Math.round(x), Math.round(y));
      const g = scene.add.graphics();
      const knob = scene.add.image(0, 0, 'ui/slider_knob').setOrigin(0.5, 0);
      const zone = scene.add.zone(-3, -1, w + 6, 11).setOrigin(0).setInteractive();
      c.add([g, knob, zone]);
      let v = Math.max(0, Math.min(1, value)), drag = false;
      const draw = () => {
        const fw = Math.round((w - 2) * v);
        g.clear();
        g.fillStyle(C.ink, 1).fillRect(0, 3, w, 5);
        g.fillStyle(0x16121a, 1).fillRect(1, 4, w - 2, 3);
        g.fillStyle(C.goldDark, 1).fillRect(1, 4, fw, 3);
        g.fillStyle(C.gold, 1).fillRect(1, 4, fw, 1);
        knob.setPosition(1 + fw, 1);
      };
      const setFrom = (p) => {
        const local = p.x - c.x - (c.parentContainer ? c.parentContainer.x : 0);
        const nv = Math.max(0, Math.min(1, Math.round((local - 1) / (w - 2) * 20) / 20));
        if (nv !== v) { v = nv; draw(); onChange && onChange(v); emit('ui:hover'); }
      };
      zone.on('pointerdown', (p) => { drag = true; setFrom(p); });
      zone.on('pointerover', () => UIKit.setCursor('hand'));
      zone.on('pointerout', () => { if (!drag) UIKit.setCursor('default'); });
      const mv = (p) => { if (drag) { if (!p.isDown) drag = false; else setFrom(p); } };
      const up = () => { if (drag) emit('ui:click'); drag = false; };
      scene.input.on('pointermove', mv); scene.input.on('pointerup', up);
      c.once('destroy', () => { scene.input.off('pointermove', mv); scene.input.off('pointerup', up); });
      c.setValue = (nv) => { v = nv; draw(); return c; };
      draw();
      return c;
    },

    // toggle(scene, x, y, label, value, onChange(v)) -> Container (.setValue(v))
    toggle(scene, x, y, label, value, onChange) {
      const c = scene.add.container(Math.round(x), Math.round(y));
      const box = scene.add.image(0, 0, value ? 'ui/toggle_on' : 'ui/toggle_off').setOrigin(0);
      const t = UIKit.text(scene, 13, 1, label, { color: C.boneDim });
      const zone = scene.add.zone(-2, -2, t.width + 17, 13).setOrigin(0).setInteractive();
      c.add([box, t, zone]);
      let v = !!value;
      zone.on('pointerover', () => { t.setTextColor(C.goldHi); emit('ui:hover'); UIKit.setCursor('hand'); });
      zone.on('pointerout', () => { t.setTextColor(C.boneDim); UIKit.setCursor('default'); });
      zone.on('pointerup', () => { v = !v; box.setTexture(v ? 'ui/toggle_on' : 'ui/toggle_off'); emit('ui:click'); onChange && onChange(v); });
      c.setValue = (nv) => { v = !!nv; box.setTexture(v ? 'ui/toggle_on' : 'ui/toggle_off'); return c; };
      return c;
    },

    // keycap(scene, x, y, label) -> Container: a little key with a letter on it ("E", "Esc", "Tab"...)
    keycap(scene, x, y, label) {
      const w = Math.max(12, textWidth(scene, label, 'body') + 6);
      const c = scene.add.container(Math.round(x), Math.round(y));
      c.add([UIKit.nine(scene, 0, 0, w, 12, 'ui/keycap'), UIKit.text(scene, Math.floor(w / 2), 2, label, { align: 'center', color: C.bone, fx: 'none' })]);
      c.setSize(w, 12); c.w = w;
      return c;
    },

    // Header: title-font caption + ornament, centred at x. Returns [title, ornament].
    header(scene, x, y, str, o = {}) {
      const t = UIKit.text(scene, x, y, str, { font: 'title', align: 'center', color: o.color ?? C.bone });
      const orn = scene.add.image(Math.round(x), y + 16, 'ui/ornament').setOrigin(0.5, 0);
      return [t, orn];
    },

    // Small confirm dialog. -> Container (destroys itself after a choice)
    confirm(scene, text, onYes, onNo, o = {}) {
      const W = 200, H = 76;
      const c = scene.add.container(RR.VIEW_W / 2, RR.VIEW_H / 2).setDepth(o.depth ?? 9000);
      const shade = scene.add.rectangle(-RR.VIEW_W / 2, -RR.VIEW_H / 2, RR.VIEW_W, RR.VIEW_H, 0x000000, 0.5).setOrigin(0).setInteractive();
      const p = UIKit.panel(scene, -W / 2, -H / 2, W, H);
      const t = UIKit.text(scene, 0, -H / 2 + 14, text, { align: 'center', maxWidth: W - 24 });
      const done = (fn) => { c.destroy(); fn && fn(); };
      const yes = UIKit.button(scene, -W / 2 + 22, H / 2 - 28, o.yes || 'Yes', () => done(onYes), { w: 70 });
      const no = UIKit.button(scene, W / 2 - 92, H / 2 - 28, o.no || 'No', () => done(onNo), { w: 70 });
      c.add([shade, p, t, yes, no]);
      UIKit.popIn(scene, c);
      c.cancel = () => done(onNo);
      return c;
    },

    // Full-screen dithered edge vignette texture (cached). rgb = [r,g,b], reach = px from the edge. -> texture key
    vignetteKey(scene, rgb = [0, 0, 0], reach = 64, maxA = 200) {
      const key = `rr_vig_${rgb.join('_')}_${reach}_${maxA}`;
      if (scene.textures.exists(key)) return key;
      const W = RR.VIEW_W, H = RR.VIEW_H;
      const tex = scene.textures.createCanvas(key, W, H);
      const ctx = tex.getContext();
      const img = ctx.createImageData(W, H);
      const B = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]];
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const t = Math.max(0, 1 - Math.min(x, W - 1 - x, y * 1.6, (H - 1 - y) * 1.6) / reach);
        const a = Math.floor((t * t * t + (B[y & 3][x & 3] / 16) * 0.3) * 4) / 4;
        if (a <= 0) continue;
        const o = (y * W + x) * 4;
        img.data[o] = rgb[0]; img.data[o + 1] = rgb[1]; img.data[o + 2] = rgb[2]; img.data[o + 3] = Math.min(255, a * maxA);
      }
      ctx.putImageData(img, 0, 0); tex.refresh();
      return key;
    },

    // The motion rule for opening anything: 120 ms, scale 0.96 -> 1 plus a fade. No bounce.
    popIn(scene, target, ms = 120) {
      target.setAlpha(0).setScale(0.96);
      scene.tweens.add({ targets: target, alpha: 1, scale: 1, duration: ms, ease: 'Quad.easeOut' });
      return target;
    },

    // ------------------------------------------------------------ cursor (CSS, scaled to the game's pixel size)
    _cursorCache: {},
    setCursor(kind = 'default') {
      UIKit._cursor = kind;
      const canvas = RR.game?.canvas;
      const tex = RR.game?.textures;
      if (!canvas || !tex) return;
      const key = kind === 'hand' ? 'ui/cursor_hand' : 'ui/cursor';
      if (!tex.exists(key)) return;
      const s = Math.max(1, Math.min(3, Math.floor(canvas.getBoundingClientRect().width / RR.VIEW_W) || 1));
      const ck = key + s;
      if (!UIKit._cursorCache[ck]) {
        const img = tex.get(key).getSourceImage();
        const cv = document.createElement('canvas'); cv.width = img.width * s; cv.height = img.height * s;
        const ctx = cv.getContext('2d', { willReadFrequently: true }); ctx.imageSmoothingEnabled = false; ctx.drawImage(img, 0, 0, cv.width, cv.height);
        UIKit._cursorCache[ck] = cv.toDataURL();
      }
      const [hx, hy] = kind === 'hand' ? [2 * s, 1 * s] : [1 * s, 1 * s];
      canvas.style.cursor = `url(${UIKit._cursorCache[ck]}) ${hx} ${hy}, ${kind === 'hand' ? 'pointer' : 'default'}`;
    },

    // ------------------------------------------------------------ settings panel (used by the title screen and Pause)
    // -> Container centred at (cx, cy); onBack() when "Back" is pressed.
    settingsPanel(scene, cx, cy, onBack) {
      const W = 300, H = 212, L = -W / 2, T = -H / 2;
      const c = scene.add.container(Math.round(cx), Math.round(cy));
      const S = RR.Settings.get();
      c.add(UIKit.panel(scene, L, T, W, H));
      c.add(UIKit.header(scene, 0, T + 10, 'SETTINGS'));
      let y = T + 38;
      const x0 = L + 16;
      c.add(UIKit.text(scene, x0, y, 'SOUND', { font: 'small', color: C.gold })); y += 10;
      [['masterVol', 'Master'], ['sfxVol', 'Effects'], ['ambVol', 'Ambience'], ['musicVol', 'Music']].forEach(([k, label]) => {
        c.add(UIKit.text(scene, x0, y, label, { color: C.boneDim }));
        const pct = UIKit.text(scene, x0 + 136, y + 1, Math.round(S[k] * 100) + '%', { font: 'small', color: C.muted, align: 'right' });
        c.add(UIKit.slider(scene, x0 + 52, y - 1, 64, S[k], (v) => { RR.Settings.set(k, v); pct.setText(Math.round(v * 100) + '%'); }));
        c.add(pct);
        y += 13;
      });
      y += 4;
      c.add(UIKit.text(scene, x0, y, 'DISPLAY', { font: 'small', color: C.gold })); y += 10;
      [['lowFx', 'Low effects'], ['shake', 'Screen shake'], ['damageNumbers', 'Damage numbers']].forEach(([k, label]) => {
        c.add(UIKit.toggle(scene, x0, y, label, S[k], (v) => RR.Settings.set(k, v)));
        y += 13;
      });
      // controls column
      const x1 = 14;
      const g = scene.add.graphics(); g.fillStyle(C.goldDark, 1).fillRect(x1 - 8, T + 40, 1, H - 76);
      c.add(g);
      let ky = T + 38;
      c.add(UIKit.text(scene, x1, ky, 'CONTROLS', { font: 'small', color: C.gold })); ky += 10;
      c.add(UIKit.text(scene, W / 2 - 16, ky + 14 * 9 + 1, 'Click a key to change it', { font: 'small', color: C.muted, align: 'right' }));
      // Each row: a name, then keys (RR.Keys actions) or fixed text. Clicking a key waits for the next key press (Esc cancels).
      const rows = [['Move', ['up', 'left', 'down', 'right']], ['Attack', 'Left mouse'], ['Heavy', 'Hold right mouse'], ['Roll', ['roll']], ['Interact', ['interact']],
        ['Inventory', ['inventory']], ['Hotbar', ['hot1', 'hot2', 'hot3', 'hot4']], ['Spells', ['spell1', 'spell2']], ['Atlas', ['atlas']], ['Quest book', ['quests']],
        ['Quest tracker', ['tracker']], ['Skills', ['skills']], ['Companion', ['companion']], ['Pause', 'Esc']];
      const keyRow = c.keyRow = scene.add.container(0, 0); c.add(keyRow);
      let waiting = null;
      const draw = () => {
        keyRow.removeAll(true);
        let y = ky;
        rows.forEach(([name, k]) => {
          keyRow.add(UIKit.text(scene, x1, y, name, { color: C.muted }));
          if (typeof k === 'string') keyRow.add(UIKit.text(scene, W / 2 - 16, y, k, { color: C.bone, align: 'right' }));
          else {
            let x = W / 2 - 16;
            [...k].reverse().forEach((act) => {
              const label = waiting === act ? '...' : RR.Keys.label(act), tw = textWidth(scene, label, 'body');
              x -= tw;
              const t = UIKit.text(scene, x, y, label, { color: waiting === act ? C.goldHi : C.bone });
              t.setInteractive({ useHandCursor: false }).on('pointerover', () => { if (waiting !== act) t.setTextColor?.(C.goldHi); UIKit.setCursor('hand'); })
                .on('pointerout', () => { if (waiting !== act) t.setTextColor?.(C.bone); UIKit.setCursor('default'); })
                .on('pointerdown', () => { RR.bus.emit('ui:click', {}); waiting = act; draw(); });
              keyRow.add(t);
              x -= 6;
            });
          }
          y += 9;
        });
      };
      // Capture phase on window, so the key never reaches the game or the screen behind (Esc must not close the panel).
      const grab = (e) => {
        if (!waiting || !c.active) return;
        e.preventDefault(); e.stopImmediatePropagation();
        if (e.code !== 'Escape') { if (RR.Keys.bind(waiting, e.code)) RR.bus.emit('ui:click', {}); else RR.bus.emit('ui:error', {}); }
        waiting = null; draw();
      };
      window.addEventListener('keydown', grab, true);
      c.once('destroy', () => window.removeEventListener('keydown', grab, true));
      draw();
      c.add(UIKit.button(scene, RR.KeyGuide && UIKit.gameScene() ? -118 : -78, H / 2 - 27, 'Back', () => onBack && onBack(), { w: 72 }));
      c.add(UIKit.button(scene, RR.KeyGuide && UIKit.gameScene() ? -38 : 6, H / 2 - 27, 'Reset keys', () => { RR.Keys.reset(); waiting = null; draw(); }, { w: 72 }));
      if (RR.KeyGuide && UIKit.gameScene()) c.add(UIKit.button(scene, 42, H / 2 - 27, 'Key guide', () => { onBack && onBack(); setTimeout(() => RR.KeyGuide.show(), 50); }, { w: 72 })); // v1.3
      UIKit.popIn(scene, c);
      return c;
    },

    // ------------------------------------------------------------ screens
    stack: [],
    // Pause the game scene once even if several screens ask in the same frame (Phaser queues pauses).
    pauseGame(gs) {
      if (!gs || gs.sys.isPaused() || gs._rrPausing) return;
      gs._rrPausing = true;
      gs.events.once('pause', () => { gs._rrPausing = false; });
      gs.events.once('shutdown', () => { gs._rrPausing = false; });
      gs.scene.pause();
    },
    gameScene() {
      const sm = RR.game?.scene; if (!sm) return null;
      return ['Interior', 'Dungeon', 'World'].map((k) => sm.getScene(k)).find((s) => s && (s.sys.isActive() || s.sys.isPaused())) || null;
    },
    // Esc: lets the top screen handle it first (scene.handleEsc() returning true), otherwise closes it. -> true if handled
    handleEsc() {
      const top = UIKit.stack[UIKit.stack.length - 1];
      if (!top) return false;
      const s = RR.game.scene.getScene(top);
      if (s && typeof s.handleEsc === 'function' && s.handleEsc()) return true;
      RR.closeScreen(top);
      return true;
    },
  };

  // RR.openScreen(name, data): pause World/Dungeon, launch the overlay scene on top, lock interaction.
  RR.openScreen = (name, data = {}) => {
    const sm = RR.game?.scene;
    if (!sm || !sm.getScene(name)) { console.warn(`[UI] screen '${name}' does not exist yet`); return false; }
    if (UIKit.stack.includes(name)) { sm.bringToTop(name); return true; }
    const gs = UIKit.gameScene();
    // Pause whenever not already paused (chained screens: a deferred resume could leave it running).
    if (gs && !gs.sys.isPaused()) {
      // A screen opened while the scene is still starting (the tavern intro): pause it once it runs.
      if (gs.sys.settings.status === Phaser.Scenes.RUNNING) UIKit.pauseGame(gs);
      else gs.events.once('update', () => { if (UIKit.stack.length) UIKit.pauseGame(gs); });
    }
    UIKit.stack.push(name);
    if (RR.Interact) RR.Interact.locked = true;
    sm.start(name, data);
    sm.bringToTop(name);
    UIKit.setCursor('default');
    emit('ui:open', { name });
    return true;
  };
  // RR.closeScreen(name): stop the overlay; resume the game when no screen is left open.
  RR.closeScreen = (name) => {
    const sm = RR.game?.scene;
    name = name || UIKit.stack[UIKit.stack.length - 1];
    if (!sm || !UIKit.stack.includes(name)) return false;
    UIKit.stack = UIKit.stack.filter((n) => n !== name);
    if (sm.getScene(name)) sm.stop(name);
    if (!UIKit.stack.length) {
      // Deferred: a screen that opens another on close (Dialogue -> Shop) keeps the world paused throughout.
      setTimeout(() => {
        if (UIKit.stack.length) return;
        const gs = UIKit.gameScene();
        // Also when it is not paused yet: a screen closed in the frame it opened has its pause still queued, and that would freeze the game.
        if (gs) gs.scene.resume();
        if (RR.Interact) RR.Interact.locked = false;
      }, 0);
    }
    UIKit.setCursor('default');
    emit('ui:close', { name });
    return true;
  };
  RR.closeAllScreens = () => { [...UIKit.stack].reverse().forEach((n) => RR.closeScreen(n)); };

  RR.UIKit = UIKit;

  // ---------------------------------------------------------------- settings (localStorage 'rr-settings')
  RR.Settings = {
    KEY: 'rr-settings',
    defaults: { masterVol: 0.8, sfxVol: 0.8, ambVol: 0.6, musicVol: 0.6, lowFx: false, shake: true, damageNumbers: true, tracker: true },
    _s: null,
    get() {
      if (!this._s) {
        let stored = {};
        try { stored = JSON.parse(localStorage.getItem(this.KEY)) || {}; } catch (e) { stored = {}; }
        this._s = { ...this.defaults, ...stored };
      }
      return this._s;
    },
    set(k, v) {
      this.get()[k] = v;
      try { localStorage.setItem(this.KEY, JSON.stringify(this._s)); } catch (e) { /* private mode: keep in memory */ }
      RR.bus.emit('settings:changed', this._s);
      return this._s;
    },
  };
})();
