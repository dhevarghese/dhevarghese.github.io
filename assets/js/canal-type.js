// A canal set in type. Nothing here is a converted picture: the houses, bridge,
// trees, water, signs and walker are each composed glyph by glyph on one grid,
// and the grid is redrawn live so the scene can answer the visitor.
const TAU = Math.PI * 2;
const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
const FACE = '"DM Mono", ui-monospace, "SFMono-Regular", Consolas, "Liberation Mono", monospace';
const WORLD = 420;
const LEVEL = "_.-'";
const INKS = [
  "sky", "far", "haze", "wall", "trim", "shade", "roof", "pane", "lit", "glow", "leaf", "bough",
  "water", "glint", "ember", "sign", "signink", "stone", "star",
  "hair", "skin", "specs", "coat", "cloth", "shoe",
  "fill-far", "fill-a", "fill-b", "fill-c", "fill-roof", "fill-door", "fill-glass", "fill-lit",
  "fill-leaf", "fill-stone", "fill-arch", "fill-water", "fill-figure"
];
const ink = Object.fromEntries(INKS.map((name, i) => [name, i]));
const MIRROR = { "_": "-", "'": ".", ".": "'", ",": "'", "`": ".", "/": "\\", "\\": "/", "^": "v", "v": "^" };
const FLIP = { "/": "\\", "\\": "/", "(": ")", ")": "(", "[": "]", "]": "[", "<": ">", ">": "<", "d": "b", "b": "d", "L": "J", "J": "L", ",": ".", "'": "`", "`": "'" };
const SPECIAL = {
  "reading-room": { w: 20, floors: 2, bays: 4, gable: "pediment", ground: "library", fill: "fill-b" },
  bookshop: { w: 18, floors: 3, bays: 3, gable: "bell", ground: "shop", fill: "fill-a" },
  workshop: { w: 18, floors: 2, bays: 3, gable: "spout", ground: "workshop", fill: "fill-c" },
  cafe: { w: 22, floors: 3, bays: 4, gable: "step", ground: "cafe", fill: "fill-b" }
};
const FIGURE = {
  idle: [String.raw` ,@@@, `, String.raw` @o-o@ `, String.raw` /|#|\ `, String.raw`  | |  `, String.raw`  d b  `],
  wave: [String.raw` ,@@@, `, String.raw` @o-o@/`, String.raw` /|#|' `, String.raw`  | |  `, String.raw`  d b  `],
  walk: [
    [String.raw` ,@@@, `, String.raw` @o-o@ `, String.raw` /|#|, `, String.raw`  / \  `, String.raw` L   L `],
    [String.raw` ,@@@, `, String.raw` @o-o@ `, String.raw`  |#|\ `, String.raw`  | |  `, String.raw`  L L  `],
    [String.raw` ,@@@, `, String.raw` @o-o@ `, String.raw` ,|#|\ `, String.raw`  \ /  `, String.raw`  L L  `],
    [String.raw` ,@@@, `, String.raw` @o-o@ `, String.raw` /|#|  `, String.raw`  | |  `, String.raw`  L L  `]
  ]
};
const FIGURE_W = 7, FIGURE_H = 5;

function mulberry(seed) {
  return () => {
    seed = seed + 0x6D2B79F5 | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
function hash(a, b = 0, c = 0) {
  let h = Math.imul(a | 0, 0x27d4eb2d) ^ Math.imul(b | 0, 0x165667b1) ^ Math.imul(c | 0, 0x9e3779b1);
  h = Math.imul(h ^ h >>> 15, 0x85ebca6b);
  h = Math.imul(h ^ h >>> 13, 0xc2b2ae35);
  return ((h ^ h >>> 16) >>> 0) / 4294967296;
}

function sheet(cols, rows) {
  const n = cols * rows;
  const s = { cols, rows, glyph: new Uint8Array(n), ink: new Uint8Array(n), fill: new Uint8Array(n), bold: new Uint8Array(n) };
  s.put = (x, y, ch, color, bold = 0) => {
    if (x < 0 || y < 0 || x >= cols || y >= rows) return;
    const i = y * cols + x;
    s.glyph[i] = ch.charCodeAt(0); s.ink[i] = color; s.bold[i] = bold;
  };
  s.text = (x, y, str, color, bold = 0) => {
    for (let i = 0; i < str.length; i++) if (str[i] !== " ") s.put(x + i, y, str[i], color, bold);
  };
  s.wash = (x, y, w, h, color) => {
    for (let r = Math.max(0, y); r < Math.min(rows, y + h); r++)
      for (let c = Math.max(0, x); c < Math.min(cols, x + w); c++) s.fill[r * cols + c] = color + 1;
  };
  s.clear = (x, y, w, h) => {
    for (let r = Math.max(0, y); r < Math.min(rows, y + h); r++)
      for (let c = Math.max(0, x); c < Math.min(cols, x + w); c++) s.glyph[r * cols + c] = 0;
  };
  return s;
}

export function createTypeCanal(stage, places) {
  const canvas = document.createElement("canvas");
  canvas.className = "type-canal";
  canvas.setAttribute("aria-hidden", "true");
  const ctx = canvas.getContext("2d", { alpha: false });
  if (!ctx) throw new Error("Canvas unavailable");
  stage.prepend(canvas);

  let cssW = 0, cssH = 0, scale = 1, cw = 8, ch = 16, W = 0, H = 0, R = 0, C = WORLD, yOff = 0;
  let G = 0, waterRows = 8, squash = 2, span = 1, night = false;
  let fontPx = 13, baseline = 12;
  let colors = [], atlases = new Map();
  let main, far, mainStrip, farStrip, ground = new Float32Array(0);
  let signs = {}, chimneys = [], ripples = [], last = {}, active = null, hello = 0, lastWake = -99;
  let sun = { x: 0, y: 0 }, shown = null;

  function readPalette() {
    const css = getComputedStyle(stage);
    colors = INKS.map(name => css.getPropertyValue("--t-" + name).trim() || "#ff00ff");
    night = document.documentElement.dataset.theme === "dark";
    atlases = new Map();
  }

  function setFont() {
    ctx.font = "400 100px " + FACE;
    const advance = ctx.measureText("M").width / 100 || 0.6;
    fontPx = cw / advance;
    ctx.font = "400 " + fontPx + "px " + FACE;
    const m = ctx.measureText("Mg|");
    const up = m.fontBoundingBoxAscent || fontPx * 0.95, down = m.fontBoundingBoxDescent || fontPx * 0.3;
    baseline = Math.round((ch - (up + down)) / 2 + up);
    atlases = new Map();
  }

  function atlas(color, bold) {
    const key = color * 2 + (bold ? 1 : 0);
    let a = atlases.get(key);
    if (!a) {
      a = document.createElement("canvas");
      a.width = cw * 95; a.height = ch;
      const pen = a.getContext("2d");
      pen.font = (bold ? "500 " : "400 ") + fontPx + "px " + FACE;
      pen.textAlign = "center";
      pen.textBaseline = "alphabetic";
      pen.fillStyle = colors[color];
      for (let i = 1; i < 95; i++) {
        pen.save();
        pen.beginPath(); pen.rect(i * cw, 0, cw, ch); pen.clip();
        pen.fillText(String.fromCharCode(32 + i), i * cw + cw / 2, baseline);
        pen.restore();
      }
      atlases.set(key, a);
    }
    return a;
  }
  function stampCode(pen, code, color, bold, x, y) {
    if (code > 32 && code < 127) pen.drawImage(atlas(color, bold), (code - 32) * cw, 0, cw, ch, x, y, cw, ch);
  }
  const stamp = (pen, glyph, color, bold, x, y) => stampCode(pen, glyph.charCodeAt(0), color, bold, x, y);

  // ---- The street, composed once per size and theme ------------------------
  function build() {
    const rng = mulberry(20261118);
    const pick = list => list[Math.floor(rng() * list.length)];
    const L = main = sheet(C, R);
    far = sheet(C, R);
    ground = new Float32Array(C).fill(G);
    signs = {}; chimneys = [];
    const T = ink.trim, Wl = ink.wall, Sh = ink.shade;

    // A curve drawn the way a typist would: four heights within a cell, and
    // slashes where it turns steep. Everything beneath the line is washed.
    function profile(x0, n, base, hf, lineInk, fillInk) {
      for (let i = 0; i < n; i++) {
        const h = hf(i), c = x0 + i;
        if (h < 0) continue;
        const full = Math.floor(h), frac = h - full, slope = hf(i + 0.5) - hf(i - 0.5);
        if (full) { L.wash(c, base - full, 1, full, fillInk); L.clear(c, base - full, 1, full); }
        const glyph = Math.abs(slope) > 0.8 ? (slope > 0 ? "/" : "\\") : LEVEL[Math.min(3, Math.floor(frac * 4))];
        L.put(c, base - 1 - full, glyph, lineInk);
      }
    }

    function pane(x, y, h, key) {
      const lit = night && hash(key, x, 21) < 0.44;
      L.wash(x, y, 2, h, ink[lit ? "fill-lit" : "fill-glass"]);
      for (let r = 0; r < h; r++) { L.put(x, y + r, "[", lit ? ink.lit : ink.pane); L.put(x + 1, y + r, "]", lit ? ink.lit : ink.pane); }
    }
    function door(x, lamp) {
      L.wash(x + 1, G - 2, 2, 3, ink["fill-door"]);
      L.text(x, G - 3, ".--.", T);
      for (let r = G - 2; r <= G; r++) { L.put(x, r, "|", T); L.put(x + 3, r, "|", T); }
      L.put(x + 1, G, "_", T); L.put(x + 2, G, "_", T);
      L.put(x + 2, G - 1, ".", night ? ink.glow : Sh);
      if (lamp && night) L.put(x + 4, G - 3, "*", ink.glow, 1);
    }

    function gable(kind, x, w, e, fill) {
      if (kind === "step") {
        const n = clamp(Math.floor((w - 4) / 4), 1, 3);
        for (let k = 1; k <= n; k++) {
          const y = e - k, a = x + 2 * (k - 1), b = x + w - 1 - 2 * (k - 1);
          L.wash(a + 1, y, b - a - 1, 1, fill);
          L.put(a, y, "_", T); L.put(a + 1, y, "|", T); L.put(b - 1, y, "|", T); L.put(b, y, "_", T);
        }
        const a = x + 2 * (n - 1) + 1, b = x + w - 2 - 2 * (n - 1);
        for (let c = a + 1; c < b; c++) L.put(c, e - n - 1, "_", T);
        if (n > 1) L.text(x + Math.floor(w / 2) - 1, e - 1, "()", ink.pane);
      } else if (kind === "neck") {
        const a = x + Math.floor((w - 6) / 2), b = a + 5;
        L.wash(a, e - 3, 6, 3, fill);
        L.wash(a - 1, e - 1, 8, 1, fill);
        for (let r = e - 3; r < e; r++) { L.put(a, r, "|", T); L.put(b, r, "|", T); }
        L.text(a, e - 4, ".----.", T);
        L.put(a - 1, e - 2, "/", T); L.put(b + 1, e - 2, "\\", T);
        L.put(a - 2, e - 1, "/", T); L.put(b + 2, e - 1, "\\", T);
        for (let c = x; c < a - 2; c++) L.put(c, e - 1, "_", T);
        for (let c = b + 3; c < x + w; c++) L.put(c, e - 1, "_", T);
        L.text(a + 2, e - 2, "()", ink.pane);
      } else if (kind === "cornice") {
        for (let c = x + 1; c < x + w - 1; c++) L.put(c, e, "=", T);
        for (let c = x; c < x + w; c++) L.put(c, e - 1, "_", T);
        const cx = x + 2 + Math.floor(rng() * (w - 6));
        L.wash(cx, e - 1, 2, 1, fill);
        L.text(cx, e - 1, "[]", T);
        chimneys.push([cx + 1, e - 2]);
      } else {
        const hf = kind === "bell" ? i => 3.4 * Math.sin(Math.PI * clamp((i + 0.5) / w, 0, 1)) ** 1.5
          : kind === "pediment" ? i => Math.max(0, Math.min(i + 0.5, w - i - 0.5)) * 6.4 / w
          : i => 0.5 * Math.max(0, Math.min(i + 0.5, w - i - 0.5));
        profile(x, w, e, hf, T, kind === "spout" ? ink["fill-roof"] : fill);
        const mid = x + Math.floor(w / 2) - 1;
        if (kind === "pediment") L.text(mid, e - 2, "()", ink.pane);
        else if (w >= 12) pane(mid, e - 1, 1, e);
      }
    }

    function house(x, w, o) {
      const F = o.floors, e = G - 6 - 3 * F, fill = ink[o.fill], iw = w - 2;
      L.wash(x, e, w, G - e + 1, fill);
      L.clear(x, e, w, G - e + 1);
      for (let y = e; y <= G; y++) { L.put(x, y, "|", Wl); L.put(x + w - 1, y, "|", Wl); }
      for (let i = 1; i < w - 1; i++) L.put(x + i, G, "_", Sh);
      // A little tooth in the brickwork, never enough to crowd the windows.
      for (let y = e + 1; y < G; y++) for (let c = x + 1; c < x + w - 1; c++) {
        const n = hash(c, y, 5);
        if (n < 0.03) L.put(c, y, n < 0.012 ? ":" : n < 0.022 ? "." : "'", Sh);
      }
      const gap = (iw - 2 * o.bays) / (o.bays + 1);
      const bays = Array.from({ length: o.bays }, (_, b) => x + 1 + Math.round(gap * (b + 1) + 2 * b));
      for (let f = 0; f < F; f++) for (const c of bays) {
        pane(c, G - 8 - 3 * f, 2, f * 7 + x);
        if (o.flowers && f < 2 && hash(c, f + x, 3) < 0.55) { L.put(c, G - 6 - 3 * f, "*", ink.ember); L.put(c + 1, G - 6 - 3 * f, '"', ink.leaf); }
      }
      for (let c = x + 1; c < x + w - 1; c++) L.put(c, G - 5, "-", Sh);
      const mid = x + Math.floor(w / 2);
      if (o.ground === "library") {
        for (const c of [mid - 8, mid - 5, mid + 4, mid + 7]) {
          L.put(c, G - 4, "T", T);
          for (let r = G - 3; r < G; r++) L.put(c, r, "I", T);
          L.put(c, G, "A", T);
        }
        door(mid - 2, false);
        if (night) L.wash(mid - 1, G - 2, 2, 2, ink["fill-lit"]);
      } else if (o.ground === "shop") {
        const n = w - 9, lit = night;
        L.wash(x + 2, G - 3, n, 3, ink[lit ? "fill-lit" : "fill-glass"]);
        L.text(x + 2, G - 3, "." + "-".repeat(n - 2) + ".", T);
        L.text(x + 2, G - 1, "'" + "-".repeat(n - 2) + "'", T);
        L.put(x + 2, G - 2, "|", T); L.put(x + n + 1, G - 2, "|", T);
        const spines = "|l/|I|\\l|/I|l";
        for (let i = 0; i < n - 2; i++) L.put(x + 3 + i, G - 2, spines[i % spines.length], lit ? ink.lit : [ink.ember, T, ink.roof, ink.leaf][i % 4], 1);
        door(x + w - 6, true);
        for (let y = e + 1; y < G - 6; y++) for (let c = x + 1; c < x + 3; c++) if (hash(c, y, 8) < 0.62 - (c - x) * 0.2) L.put(c, y, "&%;,"[Math.floor(hash(c, y, 2) * 4)], ink.leaf);
      } else if (o.ground === "workshop") {
        L.wash(x + 4, G - 2, 8, 3, ink["fill-door"]);
        L.text(x + 3, G - 3, ".--------.", T);
        for (let r = G - 2; r <= G; r++) { L.put(x + 3, r, "|", T); L.put(x + 12, r, "|", T); L.put(x + 7, r, "|", Sh); L.put(x + 8, r, "|", Sh); }
        L.put(x + 6, G - 1, "o", T); L.put(x + 9, G - 1, "o", T);
        if (night) L.wash(x + 4, G - 2, 8, 1, ink["fill-lit"]);
        pane(x + 14, G - 3, 2, x);
        L.text(x + 14, G, "[#]", ink.roof);
      } else if (o.ground === "cafe") {
        for (let c = x + 1; c < x + w - 1; c++) { L.put(c, G - 4, (c - x) % 2 ? "\\" : "/", ink.ember, 1); }
        L.wash(x + 1, G - 4, w - 2, 1, ink["fill-roof"]);
        for (const c of [x + 3, x + w - 5]) pane(c, G - 3, 2, c);
        door(mid - 2, false);
        if (night) L.wash(mid - 1, G - 2, 2, 2, ink["fill-lit"]);
        for (const c of [x + 2, x + w - 6]) { L.text(c, G, "hTh", T, 1); L.put(c + 1, G - 1, "u", night ? ink.glow : ink.ember); }
      } else {
        const d = o.door === "c" ? Math.floor(o.bays / 2) : o.door === "l" ? 0 : o.bays - 1;
        bays.forEach((c, b) => { if (b === d) door(c - 1, hash(x, 4) < 0.5); else pane(c, G - 3, 2, x + b); });
      }
      gable(o.gable, x, w, e, fill);
      return e;
    }

    function tree(cx, rx, ry) {
      const cy = G - 6 - ry;
      const lobes = [[-0.42, 0.24, 0.66], [0.42, 0.2, 0.66], [0, -0.3, 0.72]];
      for (let y = -ry - 1; y <= ry + 1; y++) for (let x = -rx - 1; x <= rx + 1; x++) {
        let d = 9;
        for (const [lx, ly, lr] of lobes) d = Math.min(d, Math.hypot(x / rx - lx, y / ry - ly) / lr);
        d += (hash(cx + x, cy + y, 3) - 0.5) * 0.3;
        if (d > 1.08) continue;
        const n = hash(cx + x, cy + y, 9), sunny = -0.5 * x / rx - 0.7 * y / ry + n * 0.5 > 0.3;
        if (d < 0.86) {
          L.wash(cx + x, cy + y, 1, 1, ink["fill-leaf"]);
          L.clear(cx + x, cy + y, 1, 1);
          if (n < 0.84) L.put(cx + x, cy + y, "&%@&#*%"[Math.floor(hash(cx + x, cy + y, 4) * 7)], sunny ? ink.bough : ink.leaf);
        } else if (n < 0.6) L.put(cx + x, cy + y, ",.'`"[Math.floor(n * 6.6)], ink.leaf);
      }
      for (let y = cy + ry; y <= G; y++) L.put(cx, y, y === cy + ry ? "Y" : "|", ink.roof, 1);
    }
    function lamp(c) {
      L.text(c - 1, G - 5, ",-.", T);
      L.put(c - 1, G - 4, "(", T); L.put(c + 1, G - 4, ")", T);
      L.put(c, G - 4, "o", night ? ink.glow : T, 1);
      if (night) L.wash(c - 1, G - 4, 3, 1, ink["fill-lit"]);
      for (let r = G - 3; r < G; r++) L.put(c, r, "|", T);
      L.text(c - 1, G, "_|_", T);
    }
    function bike(c) {
      L.text(c, G - 1, " .-^=,", T);
      L.text(c, G, "(o)-(o)", T);
    }
    function board(id, name, cx, row) {
      const label = " " + name.toUpperCase().normalize("NFD").replace(/[^ -~]/g, "") + " ";
      const x = cx - Math.floor(label.length / 2);
      L.wash(x, row, label.length, 1, ink.sign);
      L.clear(x, row, label.length, 1);
      L.text(x, row, label, ink.signink, 1);
      signs[id] = { x, row, w: label.length, label };
    }

    // Quay wall and paving run the whole length; the bridge and houses build on them.
    for (let c = 0; c < C; c++) {
      L.put(c, G, "_", Sh);
      L.wash(c, G + 1, 1, 1, ink["fill-stone"]);
      const n = hash(c, 0, 11);
      L.put(c, G + 1, c % 6 === 0 ? "|" : n < 0.1 ? "." : "_", ink.stone);
    }

    const stopCol = Object.fromEntries(places.map(p => [p.id, Math.round(p.position * C)]));
    const reserved = [];

    // The bridge carries the street over a side canal. The walker climbs it.
    const bridgePlace = places.find(p => p.id === "bridge");
    if (bridgePlace) {
      const cx = stopCol.bridge, half = 30, x0 = cx - half, x1 = cx + half;
      const deck = c => 3.6 * Math.cos(clamp((c - cx) / half, -1, 1) * Math.PI / 2) ** 1.25;
      for (let c = x0; c <= x1; c++) {
        const d = deck(c), top = G - Math.floor(d);
        ground[c] = G - d;
        L.wash(c, top, 1, G + 2 - top, ink["fill-stone"]);
        L.clear(c, top - 1, 1, G + 3 - top);
        for (let y = top + 1; y <= G + 1; y++) {
          const n = hash(c, y, 7);
          if (n < 0.1) L.put(c, y, n < 0.04 ? ":" : ".", ink.stone);
        }
        if (d > 0.25) L.put(c, top - 1, (c - x0) % 4 === 0 ? "+" : "-", ink.stone);
      }
      profile(x0, half * 2 + 1, G + 1, i => deck(x0 + i), T, ink["fill-stone"]);
      for (const [ac, aw, ah] of [[cx - 18, 6, 1.9], [cx, 8, 2.6], [cx + 18, 6, 1.9]]) {
        profile(ac - aw, aw * 2 + 1, G + 2, i => ah * Math.sqrt(Math.max(0, 1 - ((i - aw) / (aw + 0.4)) ** 2)), T, ink["fill-arch"]);
      }
      for (const c of [x0 + 2, x1 - 2]) {
        const top = Math.round(ground[c]);
        L.text(c - 1, top - 5, ",-.", T); L.put(c - 1, top - 4, "(", T); L.put(c + 1, top - 4, ")", T);
        L.put(c, top - 4, "o", night ? ink.glow : T, 1);
        if (night) L.wash(c - 1, top - 4, 3, 1, ink["fill-lit"]);
        for (let r = top - 3; r < top; r++) L.put(c, r, "|", T);
      }
      const top = Math.round(ground[cx]);
      for (let r = top - 6; r < top; r++) L.put(cx, r, "|", T);
      board("bridge", bridgePlace.name, cx, top - 7);
      reserved.push([x0, x1 + 1]);
    }

    const fills = ["fill-a", "fill-b", "fill-c"];
    let lastFill = "";
    for (const p of places) {
      const spec = SPECIAL[p.id];
      if (!spec) continue;
      const x = stopCol[p.id] - Math.floor(spec.w / 2);
      house(x, spec.w, { ...spec, flowers: p.id !== "workshop" });
      board(p.id, p.name, stopCol[p.id], G - 5);
      reserved.push([x, x + spec.w]);
    }
    reserved.sort((a, b) => a[0] - b[0]);

    const alleys = [];
    function plain(x, w) {
      const bays = w === 9 ? 2 : w === 12 ? pick([2, 3]) : w === 15 ? pick([2, 4]) : w === 16 ? 3 : 4;
      const kinds = w === 9 ? ["step", "spout", "cornice"] : w === 20 ? ["cornice", "step", "bell"] : ["step", "neck", "bell", "spout", "cornice", "neck"];
      const tall = Math.floor((G - 15) / 3);
      const fill = pick(fills.filter(f => f !== lastFill));
      lastFill = fill;
      house(x, w, { floors: clamp(pick([2, 3, 3, 4]), 2, Math.max(2, Math.min(4, tall))), bays, gable: pick(kinds), fill, door: pick(["l", "c", "r"]), flowers: rng() < 0.4 });
    }
    function fillGap(a, b) {
      let x = a, run = 0, limit = 2 + Math.floor(rng() * 3);
      while (b - x >= 9) {
        const room = b - x;
        if (run >= limit && room > 26) { alleys.push([x, 7]); x += 7; run = 0; limit = 2 + Math.floor(rng() * 3); continue; }
        let w = pick([9, 12, 12, 15, 16, 16, 20]);
        if (w > room) w = [20, 16, 15, 12, 9].find(v => v <= room);
        if (room - w > 0 && room - w < 9 && [9, 12, 15, 16, 20].includes(room)) w = room;
        plain(x, w); x += w; run++;
      }
      if (b - x >= 5) alleys.push([x, b - x]);
    }
    let cursor = 0;
    for (const [a, b] of reserved) { if (a > cursor) fillGap(cursor, a); cursor = Math.max(cursor, b); }
    fillGap(cursor, C);

    for (const [x, w] of alleys) {
      tree(x + Math.floor(w / 2), Math.min(7, w), 3);
      if (w >= 7 && hash(x, 1) < 0.6) bike(x);
    }
    const free = c => !reserved.some(([a, b]) => c > a - 3 && c < b + 2) && !alleys.some(([a, w]) => c >= a - 1 && c <= a + w);
    for (let c = 14; c < C - 6; c += 31) if (free(c)) lamp(c);
    for (let c = 30; c < C - 12; c += 67) if (free(c) && free(c + 6)) tree(c + 3, 6, 3);

    // Far bank: only glimpsed through alleys and across the bridge.
    const F = far, fr = mulberry(77);
    for (let c = 0; c < C; c++) F.put(c, G - 2, "_", ink.far);
    for (let x = 0; x < C - 8;) {
      const w = 5 + Math.floor(fr() * 4), h = 5 + Math.floor(fr() * 5), top = G - 2 - h;
      if (fr() < 0.2) { x += 4; continue; }
      F.wash(x, top, w, h + 1, ink["fill-far"]);
      for (let y = top; y <= G - 2; y++) { F.put(x, y, "|", ink.far); F.put(x + w - 1, y, "|", ink.far); }
      for (let c = x + 1; c < x + w - 1; c++) F.put(c, top - 1, "_", ink.far);
      F.put(x + Math.floor(w / 2), top - 2, "^", ink.far);
      for (let y = top + 1; y < G - 2; y += 2) for (let c = x + 1; c < x + w - 1; c += 2) {
        if (fr() < 0.6) F.put(c, y, ".", night && fr() < 0.35 ? ink.glow : ink.far);
      }
      x += w;
    }
    const tower = Math.round((stopCol.bridge || 60) + 12), base = G - 3;
    F.wash(tower - 2, base - 13, 5, 14, ink["fill-far"]);
    F.clear(tower - 4, base - 20, 9, 21);
    for (let y = base - 13; y <= base; y++) { F.put(tower - 2, y, "|", ink.far); F.put(tower + 2, y, "|", ink.far); }
    F.text(tower - 2, base - 14, "_|=|_", ink.far);
    F.text(tower - 1, base - 15, "|o|", ink.far);
    F.text(tower - 1, base - 16, "/_\\", ink.far);
    F.text(tower - 1, base - 17, "(@)", night ? ink.glow : ink.far);
    F.put(tower, base - 18, "|", ink.far); F.put(tower, base - 19, "+", ink.far);
    for (let y = base - 11; y < base; y += 3) F.text(tower - 1, y, ":.:", ink.far);
  }

  function render(layer) {
    const strip = document.createElement("canvas");
    strip.width = layer.cols * cw; strip.height = layer.rows * ch;
    const pen = strip.getContext("2d");
    for (let r = 0, i = 0; r < layer.rows; r++) for (let c = 0; c < layer.cols; c++, i++) {
      if (layer.fill[i]) { pen.fillStyle = colors[layer.fill[i] - 1]; pen.fillRect(c * cw, r * ch, cw, ch); }
      if (layer.glyph[i] > 32) stampCode(pen, layer.glyph[i], layer.ink[i], layer.bold[i], c * cw, r * ch);
    }
    return strip;
  }

  function compose() {
    waterRows = clamp(Math.round(R * 0.24), 6, 12);
    G = R - waterRows - 2;
    squash = clamp(21 / waterRows, 1.4, 2.6);
    build();
    mainStrip = render(main);
    farStrip = render(far);
    last = {};
  }

  function resize() {
    const w = stage.clientWidth, h = stage.clientHeight;
    if (!w || !h) return span;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    const cell = clamp(Math.round(w / 175), 6, 9);
    const size = Math.max(4, Math.round(cell * ratio));
    if (w === cssW && h === cssH && size === cw) return span;
    cssW = w; cssH = h; cw = size; ch = size * 2; scale = ratio;
    canvas.width = W = Math.ceil(w * ratio);
    canvas.height = H = Math.ceil(h * ratio);
    canvas.style.width = W / ratio + "px";
    canvas.style.height = H / ratio + "px";
    R = Math.ceil(H / ch); yOff = H - R * ch;
    C = Math.max(WORLD, Math.ceil(W / cw) + 40);
    span = Math.min(1, W / cw / C);
    if (!colors.length) readPalette();
    setFont();
    compose();
    ctx.fillStyle = colors[ink.sky];
    ctx.fillRect(0, 0, W, H);
    if (shown) draw({ ...shown, span, center: clamp(shown.center, span / 2, 1 - span / 2) });
    return span;
  }

  // ---- Everything that moves, redrawn each frame ----------------------------
  function sky(camX, s, tick) {
    const t = s.time, lookX = s.lookX * cw;
    const cols = Math.ceil(W / cw), skyRows = Math.max(3, G - 11);
    const drift = Math.round(camX * 0.08 + lookX * 0.6);
    // The sun keeps its place while the street slides by, clear of the title set over the sky.
    const sc = Math.round(cols * (cols < 100 ? 0.9 : 0.57) - s.lookX * 0.6), sr = Math.min(5, Math.max(3, Math.floor(skyRows * 0.45)));
    sun = { x: sc * cw, y: sr };
    if (night) {
      for (let r = 0; r < G - 6; r++) for (let c = 0; c < cols; c++) {
        const wc = c + Math.floor(drift / cw), n = hash(wc, r, 31);
        if (n < 0.014 && hash(wc, r, tick >> 2) > 0.16) stamp(ctx, n < 0.003 ? "*" : n < 0.007 ? "+" : ".", ink.star, 0, c * cw, r * ch + yOff);
      }
    }
    for (let y = -3; y <= 3; y++) for (let x = -6; x <= 6; x++) {
      const d = Math.hypot(x / 5.4, y / 2.7);
      if (d > 1) continue;
      const n = hash(x, y, 13);
      stamp(ctx, d < 0.5 ? "@" : d < 0.78 ? (n < 0.5 ? "#" : "%") : n < 0.5 ? "*" : "+", night ? ink.glow : ink.ember, d < 0.78 ? 1 : 0, (sc + x) * cw, (sr + y) * ch + yOff);
    }
    if (!night) {
      for (let k = 0; k < 5; k++) {
        const len = 16 + Math.floor(hash(k, 1, 41) * 22), row = 1 + Math.floor(hash(k, 2, 41) * Math.max(2, skyRows - 2));
        const x0 = Math.floor(((hash(k, 3, 41) * (cols + 60) - t * (0.25 + k * 0.05) - drift / cw) % (cols + 60) + cols + 60) % (cols + 60)) - 30;
        for (let j = 0; j < 3; j++) for (let i = 0; i < len; i++) {
          const body = Math.sin(Math.PI * (i + 0.5) / len) * (j === 1 ? 1 : 0.55);
          const n = hash(i, j, k + 50);
          if (n < body * 0.62) stamp(ctx, n < 0.12 ? "~" : n < 0.26 ? "-" : ".", ink.haze, 0, (x0 + i + j * 2) * cw, (row + j) * ch + yOff);
        }
      }
    }
    for (let b = 0; b < 3; b++) {
      const x = ((hash(b, 5, 43) * (cols + 30) + t * (2.1 + b * 0.5)) % (cols + 30)) - 10;
      const y = 2 + b * 1.4 + Math.sin(t * 0.7 + b * 2) * 1.2;
      const up = Math.floor(t * 3 + b * 1.7) % 2;
      const bx = Math.round(x - drift / cw) * cw, by = Math.round(y) * ch + yOff;
      stamp(ctx, up ? "\\" : "-", ink.wall, 0, bx - cw, by);
      stamp(ctx, "v", ink.wall, 1, bx, by);
      stamp(ctx, up ? "/" : "-", ink.wall, 0, bx + cw, by);
    }
  }

  function figure(s) {
    if (hello && s.now < hello) return FIGURE.wave;
    if (!s.walking) return FIGURE.idle;
    return FIGURE.walk[Math.floor(s.now / 130) % 4];
  }
  function figureInk(row, glyph) {
    if (row === 0) return ink.hair;
    if (row === 1) return glyph === "@" ? ink.hair : glyph === "/" ? ink.skin : ink.specs;
    if (row === 2) return glyph === "#" ? ink.ember : glyph === "'" || glyph === "," ? ink.skin : ink.coat;
    if (row === 3) return ink.cloth;
    return ink.shoe;
  }

  function draw(s) {
    if (!W || !mainStrip) return;
    shown = s;
    const camX = Math.round((s.center - s.span / 2) * C * cw);
    const tick = Math.floor(s.time * 10);
    const frame = figure(s);
    const wc = s.position * C;
    const feet = ground[clamp(Math.round(wc), 0, C - 1)];
    const fx = Math.round(wc * cw - camX - FIGURE_W * cw / 2), fy = Math.round((feet - FIGURE_H + 1) * ch + yOff);
    const look = Math.round(s.lookX * 4);
    const sig = camX + ":" + tick + ":" + fx + ":" + fy + ":" + frame[3] + frame[1] + ":" + s.left + ":" + active + ":" + look + ":" + ripples.length;
    if (sig === last.sig) return;
    last.sig = sig;
    const t = tick / 10;

    ctx.globalAlpha = 1;
    ctx.fillStyle = colors[ink.sky];
    ctx.fillRect(0, 0, W, H);
    sky(camX, s, tick);

    const farX = clamp(Math.round(camX * 0.5 + s.lookX * cw * 1.5), 0, Math.max(0, farStrip.width - W));
    const fw = Math.min(W, farStrip.width - farX);
    ctx.drawImage(farStrip, farX, 0, fw, farStrip.height, 0, yOff, fw, farStrip.height);
    const mw = Math.min(W, mainStrip.width - camX);
    ctx.drawImage(mainStrip, camX, 0, mw, mainStrip.height, 0, yOff, mw, mainStrip.height);

    // Chimney smoke.
    for (const [c, row] of chimneys) {
      const x = c * cw - camX;
      if (x < -8 * cw || x > W + cw) continue;
      for (let j = 0; j < 4; j++) {
        const p = (t * 0.22 + j / 4 + hash(c, 1, 61)) % 1;
        ctx.globalAlpha = 0.9 * (1 - p);
        stamp(ctx, p < 0.3 ? "." : p < 0.6 ? "o" : p < 0.85 ? "O" : "'", ink.haze, 0, x + Math.round(p * p * 5 + Math.sin(p * 6 + c) * 0.8) * cw, (row - Math.round(p * 5)) * ch + yOff);
      }
    }
    ctx.globalAlpha = 1;

    // The sign in reach answers with arrows.
    const lit = signs[active];
    if (lit) {
      const x = lit.x * cw - camX, y = lit.row * ch + yOff;
      ctx.fillStyle = colors[ink.ember];
      ctx.fillRect(x - cw, y, (lit.w + 2) * cw, ch);
      for (let i = 0; i < lit.w; i++) stamp(ctx, lit.label[i], ink.signink, 1, x + i * cw, y);
      const beat = Math.floor(s.now / 320) % 2;
      stamp(ctx, ">", ink.signink, 1, x - cw + (beat ? 0 : 0), y);
      stamp(ctx, "<", ink.signink, 1, x + lit.w * cw, y);
    }

    water(camX, t, tick, s, frame, fx, feet);

    // The walker: a cut-out of the page with its own inks.
    for (let r = 0; r < FIGURE_H; r++) {
      const line = frame[r], a = line.search(/\S/), b = line.trimEnd().length;
      if (a < 0) continue;
      const from = s.left ? FIGURE_W - b : a;
      ctx.fillStyle = colors[ink["fill-figure"]];
      ctx.fillRect(fx + from * cw, fy + r * ch, (b - a) * cw, ch);
      for (let i = a; i < b; i++) {
        const glyph = line[i];
        if (glyph === " ") continue;
        const col = s.left ? FIGURE_W - 1 - i : i;
        stamp(ctx, s.left ? FLIP[glyph] || glyph : glyph, figureInk(r, glyph), 1, fx + col * cw, fy + r * ch);
      }
    }
  }

  function water(camX, t, tick, s, frame, fx, feet) {
    const top = (G + 2) * ch + yOff;
    ctx.globalAlpha = 1;
    ctx.fillStyle = colors[ink["fill-water"]];
    ctx.fillRect(0, top, W, H - top);
    const c0 = Math.floor(camX / cw), c1 = Math.min(C - 1, c0 + Math.ceil(W / cw) + 1), shift = camX - c0 * cw;
    const sunCol = c0 + Math.round((sun.x + shift) / cw);
    for (let k = 0; k < waterRows; k++) {
      const y = top + k * ch, src = Math.max(0, G + 1 - Math.round(k * squash)), fade = 1 - k / (waterRows + 2);
      const sway = 0.3 + k * 0.2;
      for (let c = Math.max(0, c0); c <= c1; c++) {
        const x = c * cw - camX;
        const wob = Math.round(Math.sin(t * 1.5 + k * 1.3 + c * 0.13) * sway + Math.sin(t * 0.7 - c * 0.31 + k) * sway * 0.5);
        const i = src * C + clamp(c + wob, 0, C - 1);
        const fill = main.fill[i], code = main.glyph[i], n = hash(c, k, tick >> 2);
        if (fill && n > 0.1 + k * 0.03) {
          const warm = fill - 1 === ink["fill-lit"];
          ctx.globalAlpha = (warm ? 0.85 : 0.6) * fade;
          ctx.fillStyle = colors[fill - 1];
          ctx.fillRect(x, y, cw, ch);
        }
        if (code > 32 && n > 0.26 + k * 0.035) {
          const glyph = n > 0.86 ? "~" : MIRROR[String.fromCharCode(code)] || String.fromCharCode(code);
          ctx.globalAlpha = 0.82 * fade;
          stamp(ctx, glyph, main.ink[i], 0, x, y);
        } else if (!fill) {
          const flow = Math.sin(c / 9 + k * 1.9 + t * 0.55) + Math.cos(c / 23 - k * 0.8 + t * 0.3);
          const path = Math.abs(c - sunCol) < 2 + k * 0.9 && hash(c, k, tick >> 1) < 0.42;
          ctx.globalAlpha = 1;
          if (path) stamp(ctx, hash(c, k, 3) < 0.5 ? "~" : "=", night ? ink.glow : ink.ember, 0, x, y);
          else if (flow > 1.45 && hash(c, k, 9) < 0.62) stamp(ctx, hash(c, k, 6) < 0.6 ? "~" : "-", ink.water, 0, x, y);
          else if (flow < -1.7 && hash(c, k, 9) < 0.5) stamp(ctx, hash(c, k, 4) < 0.5 ? "_" : ".", ink.water, 0, x, y);
        }
      }
    }

    // The walker is in the water too, upside down and broken by the current.
    ctx.globalAlpha = 0.5;
    for (let r = FIGURE_H - 1; r >= 0; r--) {
      const k = Math.round((FIGURE_H - 1 - r + (G - feet) + 1) / squash);
      if (k >= waterRows) continue;
      const wob = Math.round(Math.sin(t * 1.5 + k * 1.3) * (0.3 + k * 0.2));
      for (let i = 0; i < FIGURE_W; i++) {
        const glyph = frame[r][i];
        if (glyph === " " || hash(i, r, tick >> 2) < 0.2) continue;
        const col = s.left ? FIGURE_W - 1 - i : i;
        stamp(ctx, MIRROR[glyph] || glyph, figureInk(r, glyph), 0, fx + (col + wob) * cw, top + k * ch);
      }
    }

    // A sloep works its way along the canal.
    const lap = C + 60, bx = Math.round(((t * 1.6 + 120) % lap) - 30), brow = Math.min(waterRows - 2, 2);
    const boat = [String.raw`    _o__n__   `, String.raw` \___________/`];
    const px = bx * cw - camX, py = top + brow * ch;
    if (px > -20 * cw && px < W + cw) {
      ctx.globalAlpha = 1;
      ctx.fillStyle = colors[ink["fill-stone"]];
      ctx.fillRect(px + 2 * cw, py + ch, 11 * cw, ch);
      ctx.fillRect(px + 4 * cw, py, 7 * cw, ch);
      for (let r = 0; r < 2; r++) for (let i = 0; i < boat[r].length; i++) if (boat[r][i] !== " ") stamp(ctx, boat[r][i], ink.trim, 1, px + i * cw, py + r * ch);
      for (let i = 1; i < 9; i++) if (hash(i, tick >> 1, 71) < 0.6 - i * 0.05) stamp(ctx, i % 2 ? "~" : "-", ink.glint, 0, px - i * cw, py + ch);
    }

    // Rings where the water has been touched.
    ripples = ripples.filter(r => s.time - r.t < r.life);
    for (const ring of ripples) {
      const age = s.time - ring.t, rad = ring.start + age * ring.speed, n = Math.max(8, Math.round(rad * 2.6));
      ctx.globalAlpha = clamp(1 - age / ring.life, 0, 1) * ring.gain;
      for (let i = 0; i < n; i++) {
        const a = i / n * TAU, col = Math.round(ring.c + Math.cos(a) * rad), row = Math.round(ring.k + Math.sin(a) * rad * 0.3);
        if (row < 0 || row >= waterRows) continue;
        const x = col * cw - camX, y = top + row * ch, side = Math.abs(Math.cos(a));
        ctx.fillStyle = colors[ink["fill-water"]];
        ctx.fillRect(x, y, cw, ch);
        stamp(ctx, side > 0.8 ? (Math.cos(a) > 0 ? ")" : "(") : Math.sin(a) > 0 ? "_" : "~", ink.glint, 1, x, y);
      }
      if (ring.drop && age < 0.3) stamp(ctx, age < 0.15 ? "*" : "o", ink.glint, 1, Math.round(ring.c) * cw - camX, top + Math.round(ring.k) * ch);
    }
    ctx.globalAlpha = 1;
  }

  // ---- What the page needs to know about the grid ---------------------------
  function locate(clientX, clientY, center) {
    const box = stage.getBoundingClientRect();
    const camX = Math.round((center - span / 2) * C * cw);
    const col = ((clientX - box.left) * scale + camX) / cw;
    const row = ((clientY - box.top) * scale - yOff) / ch;
    return { col, row, k: row - (G + 2) };
  }

  readPalette();
  if (document.fonts && document.fonts.load) {
    Promise.all([document.fonts.load('400 16px "DM Mono"'), document.fonts.load('500 16px "DM Mono"')])
      .then(() => { if (W) { setFont(); compose(); if (shown) draw(shown); stage.dispatchEvent(new CustomEvent("typecanal:ready")); } })
      .catch(() => {});
  }

  return {
    canvas,
    resize,
    draw,
    get span() { return span; },
    setTheme() { readPalette(); if (W) { compose(); if (shown) draw(shown); } },
    setActive(id) { active = id || null; },
    greet(now) { hello = now + 1400; },
    isWater(clientX, clientY, center) { const p = locate(clientX, clientY, center); return p.k >= 0; },
    splash(clientX, clientY, center, time) {
      const p = locate(clientX, clientY, center);
      if (p.k < 0) return false;
      ripples = [...ripples.slice(-6), { c: p.col, k: Math.floor(p.k), t: time, life: 2.8, speed: 7.5, start: 1.2, gain: 1, drop: true }];
      return true;
    },
    wake(clientX, clientY, center, time) {
      const p = locate(clientX, clientY, center);
      if (p.k < 0 || time - lastWake < 0.2) return;
      lastWake = time;
      ripples = [...ripples.slice(-6), { c: p.col, k: Math.floor(p.k), t: time, life: 0.9, speed: 3.4, start: 0.8, gain: 0.75, drop: false }];
    },
    // Boxes in CSS pixels, measured from the stage's top edge.
    sign(id) {
      const s = signs[id];
      return s && { top: ((s.row - 1) * ch + yOff) / scale, width: (s.w + 2) * cw / scale, height: 3 * ch / scale };
    },
    walker(position) {
      const feet = ground[clamp(Math.round(position * C), 0, C - 1)] || G;
      return { bottom: (H - ((feet + 1) * ch + yOff)) / scale, height: FIGURE_H * ch / scale, width: FIGURE_W * cw / scale };
    },
    dispose() { canvas.remove(); }
  };
}
