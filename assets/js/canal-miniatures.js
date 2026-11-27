// Each coloured volume is baked into horizontal, one-pixel-thick sprite slices.
const colours = [
  "",
  "#ece2bf",
  "#bfaa88",
  "#50615a",
  "#374745",
  "#426d60",
  "#84a68c",
  "#c19468",
  "#9b6550",
  "#d98351",
  "#813f33",
  "#504941",
  "#315255",
  "#6c9a9a",
  "#f4c675",
  "#d6d6bc",
  "#715e43",
  "#719066",
  "#a6ae71",
  "#3d6957",
  "#f1ae61",
  "#5d5052",
  "#7f8984",
  "#305852",
  "#c0bba6",
  "#e9cc92",
  "#cb7050",
  "#315255",
  "#6c9a9a",
];
const palette = colours.map((hex) =>
  hex
    ? [1.07, 0.92, 0.75, 0.84].map((light) => {
        return [1, 3, 5].map((i) => Math.min(255, Math.round(parseInt(hex.slice(i, i + 2), 16) * light)));
      })
    : null,
);
const nightPalette = palette.map(
  (tones, id) =>
    tones &&
    tones.map(([r, g, b], face) => {
      if (id === 27 || id === 28 || id === 14) {
        const strength = [1, 0.92, 0.78, 0.84][face];
        return [255, id === 28 ? 209 : 175, id === 28 ? 138 : 88].map((value) => Math.round(value * strength));
      }
      return [Math.round(r * 0.58 + 5), Math.round(g * 0.66 + 7), Math.round(b * 0.76 + 10)];
    }),
);
let modelPalette = palette;
function volume(width, depth, height) {
  const cells = new Uint8Array(width * depth * height);
  function box(x, y, z, w, d, h, color) {
    const x0 = Math.max(0, Math.floor(x)),
      x1 = Math.min(width, Math.ceil(x + w));
    if (x1 <= x0) return;
    for (let k = Math.max(0, Math.floor(z)); k < Math.min(height, z + h); k++)
      for (let j = Math.max(0, Math.floor(y)); j < Math.min(depth, y + d); j++) {
        const row = (k * depth + j) * width;
        cells.fill(color, row + x0, row + x1);
      }
  }
  function ellipsoid(x, y, z, rx, ry, rz, color) {
    for (let k = Math.max(0, Math.floor(z - rz)); k < Math.min(height, z + rz + 1); k++)
      for (let j = Math.max(0, Math.floor(y - ry)); j < Math.min(depth, y + ry + 1); j++) {
        const span = 1 - ((k - z) / rz) ** 2 - ((j - y) / ry) ** 2;
        if (span < 0) continue;
        const radius = rx * Math.sqrt(span);
        box(Math.round(x - radius), j, k, Math.floor(2 * radius + 1), 1, 1, color);
      }
  }
  function finish() {
    const slices = [];
    for (let z = 0; z < height; z++) {
      const layer = document.createElement("canvas");
      layer.width = width;
      layer.height = depth;
      const ctx = layer.getContext("2d");
      const pixels = ctx.createImageData(width, depth);
      for (let y = 0; y < depth; y++)
        for (let x = 0; x < width; x++) {
          const i = (z * depth + y) * width + x,
            id = cells[i];
          if (!id) continue;
          const top = !cells[i + width * depth];
          const side = x === width - 1 || !cells[i + 1];
          const front = y === depth - 1 || !cells[i + width];
          const rgb = modelPalette[id][top ? 0 : side ? 2 : front ? 1 : 3];
          const offset = (y * width + x) * 4;
          pixels.data.set(rgb, offset);
          pixels.data[offset + 3] = 255;
        }
      ctx.putImageData(pixels, 0, 0);
      slices.push(layer);
    }
    return { width, depth, slices };
  }
  return { box, ellipsoid, finish };
}

function canalHouse(style) {
  const configs = {
    reading: { w: 33, d: 28, h: 42, wall: 8, roof: 10, trim: 1 },
    books: { w: 34, d: 28, h: 35, wall: 5, roof: 4, trim: 1 },
    workshop: { w: 34, d: 27, h: 25, wall: 7, roof: 12, trim: 15 },
    cafe: { w: 31, d: 29, h: 33, wall: 26, roof: 10, trim: 1 },
  };
  const { w, d, h, wall, roof, trim } = configs[style];
  const model = volume(w + 8, d + 12, h + 23);
  const { box } = model;
  const x = 4,
    y = 3,
    front = y + d,
    middle = x + Math.floor(w / 2);
  box(x - 1, y - 1, 0, w + 2, d + 2, 2, 3);
  box(x, y, 2, w, d, h - 2, wall);
  // Flemish bond, limestone courses and a different shopfront on every house.
  for (let z = 4; z < h - 2; z += 3)
    for (let i = 0; i < w - 3; i += 5) {
      if ((z * 3 + i) % 7 < 3) box(x + i + (z % 2), front - 1, z, 3, 1, 1, wall === 5 ? 23 : wall === 26 ? 8 : 7);
    }
  for (let z = 6; z < h - 2; z += 11) {
    box(x, front - 1, z, w, 2, 1, trim);
    for (let i = 4; i < w - 3; i += 9) {
      if (z < 13) continue;
      box(x + i - 1, front - 1, z + 1, 7, 2, 8, trim);
      box(x + i, front, z + 2, 5, 1, 6, 27);
      box(x + i + 1, front, z + 3, 1, 1, 4, 28);
      box(x + i + 3, front, z + 2, 1, 1, 6, trim);
      box(x + i, front, z + 5, 5, 1, 1, trim);
      box(x + i - 1, front, z + 1, 7, 2, 1, 2);
    }
  }
  for (let j = 5; j < d - 3; j += 8)
    for (let z = 6; z < h - 4; z += 12) {
      box(x + w - 1, y + j, z, 1, 5, 7, 27);
      box(x + w - 1, y + j + 2, z, 1, 1, 7, 2);
      box(x + w - 1, y + j, z + 4, 1, 5, 1, 2);
      box(x, y + j, z, 1, 4, 7, 27);
    }
  for (let i = 3; i < w - 4; i += 9)
    for (let z = 7; z < h - 4; z += 12) {
      box(x + i, y - 1, z, 6, 2, 7, trim);
      box(x + i + 1, y - 1, z + 1, 4, 1, 5, 27);
      box(x + i + 1, y - 1, z + 3, 4, 1, 1, 2);
    }
  // Sloping tile roof behind the ornamented, street-facing gable.
  for (let z = 0; z < Math.ceil(w / 2); z++) {
    box(x + z - 1, y - 1, h + z, w + 2 - 2 * z, d + 2, 1, z % 4 === 0 ? 11 : roof);
    if (style === "workshop") continue;
    const step = Math.floor(z / 4) * 4;
    box(x + step, front - 2, h + z, w - 2 * step, 3, 1, wall);
    if (z % 4 === 3 || z === Math.ceil(w / 2) - 1)
      box(x + step - 1, front - 3, h + z, w - 2 * step + 2, 5, 1, trim);
  }
  box(x + 4, y + 5, h + 2, 4, 4, 12, wall);
  box(x + 3, y + 4, h + 13, 6, 6, 2, 3);
  if (style !== "workshop") {
    box(middle - 2, front, h + 3, 5, 1, 6, trim);
    box(middle - 1, front, h + 4, 3, 1, 4, 27);
    box(middle - 2, front, h + 12, 4, 1, 2, trim);
  }
  box(x + 3, front - 1, 2, 8, 2, 13, trim);
  box(x + 4, front, 2, 6, 1, 12, style === "reading" ? 4 : 5);
  box(x + 5, front, 7, 4, 1, 5, 28);
  box(x + 8, front, 5, 1, 1, 1, 14);
  for (let i = 13; i < w - 4; i += 6) {
    box(x + i, front - 1, 4, 6, 2, 10, trim);
    box(x + i + 1, front, 5, 4, 1, 8, 27);
    box(x + i + 1, front, 5, 2, 1, 6, style === "workshop" ? 28 : 14);
  }
  box(x + 2, front + 1, 0, 11, 4, 2, 24);
  if (style === "cafe" || style === "books") {
    for (let i = 0; i < w - 2; i += 3) {
      const ink = Math.floor(i / 3) % 2 === 0 ? 1 : style === "cafe" ? 26 : 5;
      for (let j = 0; j < 7; j++) box(x + 1 + i, front + j, 15 - Math.floor(j / 2), 3, 1, 2, ink);
    }
  } else {
    box(x + 2, front, 15, w - 4, 2, 3, style === "reading" ? 5 : 11);
  }
  if (style === "books") {
    for (let i = 0; i < 7; i++) box(x + 14 + i * 2, front + 2, 2, 2, 2, 3 + (i % 3), [7, 5, 26, 14][i % 4]);
  }
  return model.finish();
}

function tree(seed) {
  const m = volume(30, 27, 41);
  m.box(13, 12, 0, 4, 4, 22, 16);
  for (let z = 12; z < 23; z++) {
    m.box(14 - (z - 12) * 0.52, 13, z, 3, 3, 1, 16);
    m.box(14 + (z - 12) * 0.42, 12, z, 2, 2, 1, 16);
  }
  m.ellipsoid(14, 13, 25, 12, 10, 11, 19);
  for (let i = 0; i < 18; i++) {
    const a = i * 2.39 + seed,
      tier = i % 3;
    const r = 7 - tier;
    m.ellipsoid(
      14 + Math.cos(a) * r,
      13 + Math.sin(a) * r,
      24 + tier * 4 + Math.sin(i) * 2,
      6,
      5,
      5,
      Math.cos(a) * 0.6 - Math.sin(a) * 0.5 > 0.24 ? 17 : 19,
    );
  }
  for (let i = 0; i < 27; i++) {
    const a = i * 2.39 + seed,
      height = 22 + (i % 5) * 2.8;
    const rim = 10 - Math.max(0, height - 29) * 0.62;
    const px = 14 + Math.cos(a) * rim,
      py = 13 + Math.sin(a) * rim;
    m.ellipsoid(
      px,
      py,
      height,
      3 + (i % 3),
      3,
      2 + (i % 2),
      Math.cos(a) - Math.sin(a) > 0.5 ? 18 : i % 3 ? 17 : 19,
    );
  }
  m.ellipsoid(11, 10, 35, 6, 5, 4, 17);
  m.ellipsoid(9, 9, 36, 4, 3, 2, 18);
  return m.finish();
}

function bridge() {
  const m = volume(53, 17, 20);
  for (let x = 0; x < 53; x++) {
    const top = 6 + Math.round(5 * Math.sin((Math.PI * x) / 52));
    const arch = Math.round(7 * Math.sqrt(Math.max(0, 1 - ((x - 26) / 21) ** 2)));
    m.box(x, 1, arch, 1, 15, top - arch, 24);
    m.box(x, 0, top, 1, 17, 1, 1);
    for (const y of [1, 15]) {
      if (x % 6 === 2) m.box(x, y, top + 1, 1, 1, 6, 4);
      m.box(x, y, top + 6, 1, 1, 1, 3);
      m.box(x, y, top + 4, 1, 1, 1, 3);
    }
  }
  return m.finish();
}
function lamp() {
  const m = volume(7, 7, 21);
  m.box(2, 2, 0, 3, 3, 2, 4);
  m.box(2, 2, 2, 2, 2, 13, 4);
  m.box(2, 2, 13, 3, 3, 2, 4);
  m.box(1, 1, 15, 5, 5, 1, 4);
  m.box(2, 2, 16, 3, 3, 3, 14);
  m.box(1, 1, 19, 5, 5, 1, 4);
  m.box(3, 3, 20, 1, 1, 1, 4);
  return m.finish();
}
function bench() {
  const m = volume(16, 7, 9);
  for (const x of [2, 12]) {
    m.box(x, 1, 0, 2, 5, 4, 4);
    m.box(x, 1, 4, 1, 1, 5, 4);
  }
  for (const y of [2, 4]) m.box(0, y, 4, 16, 2, 1, 7);
  m.box(0, 1, 6, 16, 1, 1, 16);
  m.box(0, 1, 8, 16, 1, 1, 7);
  return m.finish();
}
function parasol() {
  const m = volume(22, 22, 19);
  m.box(10, 10, 0, 2, 2, 15, 16);
  m.ellipsoid(10, 10, 5, 6, 6, 1, 7);
  for (let z = 13; z < 19; z++) {
    const r = 10 - (z - 13) * 1.55;
    for (let y = 0; y < 22; y++)
      for (let x = 0; x < 22; x++)
        if (Math.hypot(x - 10, y - 10) <= r)
          m.box(x, y, z, 1, 1, 1, Math.floor(((Math.atan2(y - 10, x - 10) + Math.PI) * 4) / Math.PI) % 2 ? 1 : 26);
  }
  return m.finish();
}
function launch() {
  const m = volume(12, 29, 8);
  for (let y = 0; y < 29; y++) {
    const half = Math.max(1, Math.min(5, Math.round(6 * Math.sin((Math.PI * (y + 1)) / 32))));
    m.box(6 - half, y, 0, half * 2, 1, 3, 4);
    m.box(6 - half, y, 3, half * 2, 1, 1, 1);
    m.box(7 - half, y, 3, Math.max(1, half * 2 - 2), 1, 1, 7);
    if (y > 8 && y < 19) m.box(7 - half, y, 4, half * 2 - 2, 1, 4, 5);
  }
  m.box(3, 10, 7, 6, 8, 1, 1);
  m.box(4, 6, 4, 4, 2, 1, 2);
  return m.finish();
}
function bicycle(cargo = false) {
  const m = volume(25, 8, 13);
  for (const cx of [5, 19]) {
    for (let i = 0; i < 36; i++) {
      const a = (i * Math.PI) / 18;
      m.box(Math.round(cx + 4 * Math.cos(a)), 3, Math.round(4 + 4 * Math.sin(a)), 1, 2, 1, 4);
    }
    m.box(cx, 3, 3, 1, 2, 2, 22);
  }
  function bar(x0, z0, x1, z1, col) {
    const steps = Math.max(Math.abs(x1 - x0), Math.abs(z1 - z0));
    for (let i = 0; i <= steps; i++)
      m.box(Math.round(x0 + ((x1 - x0) * i) / steps), 4, Math.round(z0 + ((z1 - z0) * i) / steps), 2, 1, 1, col);
  }
  bar(5, 4, 10, 8, 9);
  bar(10, 8, 12, 3, 9);
  bar(12, 3, 5, 4, 9);
  bar(12, 3, 17, 8, 9);
  bar(17, 8, 19, 4, 9);
  bar(17, 8, 16, 11, 4);
  m.box(15, 2, 11, 3, 5, 1, 4);
  m.box(8, 3, 9, 5, 3, 1, 11);
  if (cargo) {
    m.box(16, 1, 8, 8, 7, 4, 7);
    m.box(17, 2, 11, 6, 5, 1, 16);
  }
  return m.finish();
}
function planter() {
  const m = volume(10, 8, 12);
  m.box(1, 1, 0, 8, 6, 4, 8);
  m.box(0, 0, 3, 10, 8, 2, 7);
  for (const [x, y, z] of [
    [2, 2, 8],
    [7, 3, 9],
    [4, 6, 7],
    [5, 3, 10],
  ]) {
    m.ellipsoid(x, y, z - 2, 2, 1.5, 3, 19);
    m.box(x, y, z, 2, 2, 2, 26);
    m.box(x, y, z + 1, 1, 1, 1, 14);
  }
  return m.finish();
}
function buoy() {
  const m = volume(11, 7, 16);
  m.box(4, 3, 0, 2, 2, 14, 16);
  m.box(2, 2, 13, 7, 3, 1, 16);
  for (let i = 0; i < 32; i++) {
    const a = (i * Math.PI) / 16;
    m.box(Math.round(5 + 3.5 * Math.cos(a)), 2, Math.round(9 + 3.5 * Math.sin(a)), 2, 3, 2, i % 8 < 4 ? 26 : 1);
  }
  return m.finish();
}
function cafeChair() {
  const m = volume(7, 8, 10);
  for (const x of [1, 5]) for (const y of [1, 5]) m.box(x, y, 0, 1, 1, 5, 16);
  m.box(0, 0, 4, 7, 7, 1, 7);
  m.box(0, 0, 5, 7, 2, 4, 7);
  m.box(0, 0, 9, 7, 2, 1, 2);
  return m.finish();
}
export function makeMiniatures(dark = false) {
  modelPalette = dark ? nightPalette : palette;
  return {
    reading: canalHouse("reading"),
    books: canalHouse("books"),
    workshop: canalHouse("workshop"),
    cafe: canalHouse("cafe"),
    tree: tree(0.45),
    smallTree: tree(2.4),
    bridge: bridge(),
    lamp: lamp(),
    bench: bench(),
    parasol: parasol(),
    boat: launch(),
    bike: bicycle(),
    cargoBike: bicycle(true),
    planter: planter(),
    buoy: buoy(),
    chair: cafeChair(),
  };
}
