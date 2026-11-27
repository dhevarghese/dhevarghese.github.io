// Four small painted plates share the miniature’s pixel grid. Only their offsets
// change when the visitor turns the camera. Each plate has overscan at both ends.
const DAY = {
  sky: ["#d7e9d8", "#dcead6", "#e2ebd5", "#e7ecd4", "#ebecd2", "#f1ecd1"],
  cloudLight: "#fff7dc",
  cloudBody: "#f5f1d9",
  cloudShade: "#cdddc9",
  sun: "#efbd74",
  sunLight: "#ffdd9b",
  sunHalo: "#eae6bf",
  far: "#bfcebb",
  farDetail: "#c8d3bf",
  mid: "#acbfad",
  walls: ["#9cb5a7", "#a4b9a8", "#a7b7a3", "#9eb3a1"],
  roof: "#91aa9b",
  trim: "#bac7ae",
  window: "#829f94",
  lit: "#e4d5ae",
  leaf: "#a0b79f",
  leafLight: "#aec2a8",
  trunk: "#8fa99a",
  quay: "#9aa997",
  quayLight: "#c1c6a8",
  water: ["#bed3bf", "#b5cfbb", "#accab8", "#a5c6b5", "#9cc1b1", "#95baae"],
  ripple: "#bed5c1",
  rippleDark: "#88b1a5",
  glint: "#d3ddbf",
  reflection: "#a2bdad",
  reed: "#6f9580",
  reedLight: "#91ac84",
};
const DUSK = {
  sky: ["#173335", "#203c3e", "#294646", "#34524f", "#3e5b55", "#47635b"],
  cloudLight: "#567169",
  cloudBody: "#45615b",
  cloudShade: "#3b5752",
  sun: "#edcf93",
  sunLight: "#fae2a0",
  sunHalo: "#364d49",
  far: "#516b60",
  farDetail: "#567064",
  mid: "#466259",
  walls: ["#3c584f", "#415c52", "#425d53", "#3c5852"],
  roof: "#36534d",
  trim: "#556b5b",
  window: "#344f4b",
  lit: "#caa776",
  leaf: "#3b584b",
  leafLight: "#466352",
  trunk: "#365349",
  quay: "#3e574f",
  quayLight: "#657561",
  water: ["#53766a", "#4d7065", "#466a61", "#3f635c", "#395e57", "#325953"],
  ripple: "#51766a",
  rippleDark: "#345b54",
  glint: "#8c9b7e",
  reflection: "#45665a",
  reed: "#315243",
  reedLight: "#58715b",
};

function noise(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function plate(width, height) {
  const element = document.createElement("canvas");
  element.width = width;
  element.height = height;
  const pen = element.getContext("2d");
  return {
    element,
    rect(x, y, w, h, ink) {
      pen.fillStyle = ink;
      pen.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
    },
  };
}

function disc(art, cx, cy, r, ink) {
  for (let y = -r; y <= r; y++) {
    const side = Math.floor(Math.sqrt(r * r - y * y));
    art.rect(cx - side, cy + y, side * 2 + 1, 1, ink);
  }
}

function skyPlate(w, h, line, p, dark, compact) {
  const art = plate(w, h);
  const random = noise(14537);
  const paintBands = (start, end, colours) => {
    colours.forEach((colour, i) => {
      const top = start + Math.round(((end - start) * i) / colours.length);
      const bottom = start + Math.round(((end - start) * (i + 1)) / colours.length);
      art.rect(0, top, w, bottom - top, colour);
      if (!i) return;
      // Break the seam in a few places, like two adjacent tiles in a palette.
      for (let x = -4; x < w; x += 5 + Math.floor(random() * 14)) {
        art.rect(x, top - 1, 2 + Math.floor(random() * 9), 1, colour);
      }
    });
  };
  paintBands(0, line, p.sky);
  paintBands(line, h, p.water);
  const sunX = Math.round(w * (compact ? 0.82 : 0.84));
  const sunY = Math.round(line * (compact ? 0.45 : 0.39));
  const radius = Math.max(6, Math.min(15, Math.round(line * 0.12)));
  if (dark) {
    for (let i = 0; i < Math.floor(w / 12); i++) {
      const x = Math.floor(random() * w),
        y = Math.floor(random() * line * 0.72);
      if (Math.abs(x - sunX) < radius * 1.6 && Math.abs(y - sunY) < radius * 1.6) continue;
      art.rect(x, y, 1, 1, i % 5 ? p.cloudLight : p.sun);
      if (i % 13 === 0) {
        art.rect(x - 1, y, 3, 1, p.cloudLight);
        art.rect(x, y - 1, 1, 3, p.cloudLight);
        art.rect(x, y, 1, 1, p.sunLight);
      }
    }
    // Cut the crescent out before painting, so the sky bands show through.
    for (let y = -radius; y <= radius; y++) {
      const a = Math.floor(Math.sqrt(radius * radius - y * y));
      const offset = y + Math.floor(radius * 0.28);
      const bite = radius * radius - offset * offset;
      const stop = bite < 0 ? a : Math.min(a, Math.ceil(radius * 0.48 - Math.sqrt(bite)) - 1);
      if (stop >= -a) art.rect(sunX - a, sunY + y, stop + a + 1, 1, p.sunLight);
    }
  } else {
    disc(art, sunX, sunY, radius + 3, p.sunHalo);
    disc(art, sunX, sunY, radius, p.sun);
    art.rect(sunX - radius + 2, sunY - 3, radius * 2 - 3, 1, p.sunLight);
    art.rect(sunX - radius - 5, sunY + radius - 2, radius + 2, 1, p.sky[3]);
  }
  // Sunlight catches a few horizontal facets. Elsewhere the water is quiet.
  for (let n = 0; n < Math.floor((w * (h - line)) / 220); n++) {
    const x = Math.round(random() * w),
      y = Math.round(line + random() * (h - line));
    const near = (y - line) / (h - line);
    const lit = Math.abs(x - sunX) < 6 + near * w * 0.07 && random() > 0.35;
    const length = Math.round(1 + random() * (near * 5 + 2));
    art.rect(x, y, length, 1, lit ? p.glint : random() > 0.35 ? p.ripple : p.rippleDark);
    if (n % 11 === 0) art.rect(x + length + 2, y - 1, 2, 1, p.ripple);
  }
  return art.element;
}

// Hand-set rows give the cumulus clouds crisp shelves and small detached wisps.
function cloud(art, x, y, s, p) {
  const row = (dx, dy, w, h, c) => art.rect(x + dx * s, y + dy * s, Math.max(1, w * s), Math.max(1, h * s), c);
  row(-21, 6, 53, 2, p.cloudShade);
  row(-28, 3, 65, 3, p.cloudBody);
  row(-21, 0, 53, 4, p.cloudBody);
  row(-12, -4, 34, 6, p.cloudBody);
  row(-6, -9, 17, 8, p.cloudBody);
  row(-2, -11, 9, 3, p.cloudLight);
  row(-12, -5, 9, 2, p.cloudLight);
  row(11, -7, 7, 5, p.cloudLight);
  row(18, -5, 6, 5, p.cloudBody);
  row(23, -3, 6, 5, p.cloudBody);
  row(-20, -1, 6, 1, p.cloudLight);
  row(34, 5, 10, 1, p.cloudShade);
  row(-35, 5, 7, 1, p.cloudBody);
}

function cloudPlate(w, h, line, p, margin) {
  const art = plate(w + 2 * margin, h);
  cloud(art, margin + w * 0.51, line * 0.22, 0.58, p);
  cloud(art, margin + w * 0.7, line * 0.6, 0.86, p);
  cloud(art, margin + w * 0.98, line * 0.31, 0.52, p);
  // Leave the upper left open for the overlaid name and navigation.
  art.rect(margin + w * 0.12, line * 0.69, 14, 1, p.cloudBody);
  art.rect(margin + w * 0.12 + 11, line * 0.69 - 1, 11, 1, p.cloudBody);
  return art.element;
}

function gable(art, x, base, w, h, style, wall, roof, trim) {
  const y = base - h,
    mid = x + Math.floor(w / 2);
  art.rect(x, y, w, h, wall);
  switch (style) {
    case 0: {
      // Trappengevel, the stepped Dutch gable.
      for (let k = 0; k < 3; k++) art.rect(x + k + 1, y - k * 2 - 2, w - 2 * (k + 1), 2, k === 2 ? roof : wall);
      break;
    }
    case 1: // Narrow-necked gable and hoisting beam.
      art.rect(x + 1, y - 2, w - 2, 2, wall);
      art.rect(mid - 2, y - 5, 5, 3, wall);
      art.rect(mid - 2, y - 6, 6, 1, roof);
      art.rect(mid, y - 7, 2, 1, trim);
      break;
    case 2: {
      const half = Math.floor(w / 2);
      for (let i = 1; i <= half; i++) art.rect(x + i, y - i, w - 2 * i + 1, 1, roof);
      break;
    }
    default:
      art.rect(x - 1, y - 1, w + 2, 2, roof);
      art.rect(x + w - 4, y - 4, 2, 4, roof);
  }
}

function church(art, x, base, p) {
  // Twin lanterns flanking a broad drum. The upper cross is a two-pixel mark.
  const wall = p.mid,
    hi = p.farDetail;
  art.rect(x - 14, base - 8, 29, 8, wall);
  art.rect(x - 9, base - 12, 18, 5, wall);
  art.rect(x - 5, base - 16, 11, 7, wall);
  art.rect(x - 6, base - 17, 13, 2, wall);
  art.rect(x - 5, base - 20, 11, 4, wall);
  art.rect(x - 3, base - 22, 7, 2, wall);
  art.rect(x - 1, base - 25, 3, 4, wall);
  art.rect(x, base - 28, 1, 4, wall);
  art.rect(x - 1, base - 27, 3, 1, wall);
  art.rect(x - 3, base - 15, 1, 3, hi);
  art.rect(x + 2, base - 15, 1, 3, hi);
  for (const side of [-1, 1]) {
    const tower = x + side * 10;
    art.rect(tower - 2, base - 14, 5, 8, wall);
    art.rect(tower - 3, base - 15, 7, 2, wall);
    art.rect(tower - 1, base - 18, 3, 4, wall);
    art.rect(tower, base - 21, 1, 4, wall);
  }
}

function tree(art, x, base, height, p) {
  const r = Math.max(2, Math.floor(height * 0.3));
  art.rect(x, base - height + r, 2, height - r, p.trunk);
  art.rect(x - r + 1, base - height + 2, 2 * r - 1, r + 4, p.leaf);
  art.rect(x - r, base - height + 4, 2 * r + 1, r, p.leaf);
  art.rect(x - r + 2, base - height, 2 * r - 4, 3, p.leafLight);
  art.rect(x - r, base - height + 3, r, 2, p.leafLight);
}

function banksPlate(w, h, line, p, margin, dark) {
  const total = w + 2 * margin;
  const far = plate(total, h),
    near = plate(total, h);
  const random = noise(4128);
  let x = -7;
  while (x < total) {
    const size = 7 + Math.floor(random() * 9);
    const height = 5 + Math.floor(random() * 6);
    gable(far, x, line - 2, size, height, Math.floor(random() * 4), p.far, p.far, p.farDetail);
    x += size + Math.floor(random() * 3);
  }
  church(far, Math.round(margin + w * 0.63), line - 3, p);
  // Another landmark downriver, the slim clock tower above the roofs.
  const tower = Math.round(margin + w * 0.26);
  far.rect(tower - 3, line - 17, 7, 14, p.mid);
  far.rect(tower - 4, line - 18, 9, 2, p.mid);
  far.rect(tower - 2, line - 22, 5, 4, p.mid);
  far.rect(tower - 1, line - 25, 3, 3, p.mid);
  far.rect(tower, line - 29, 1, 4, p.mid);
  far.rect(tower, line - 16, 2, 2, p.farDetail);
  x = -10;
  while (x < total) {
    const houses = 2 + Math.floor(random() * 4);
    for (let i = 0; i < houses; i++) {
      const ww = 9 + Math.floor(random() * 7),
        hh = 6 + Math.floor(random() * 7);
      const wall = p.walls[Math.floor(random() * p.walls.length)];
      gable(near, x, line, ww, hh, Math.floor(random() * 4), wall, p.roof, p.trim);
      for (let wy = line - hh + 2; wy < line - 1; wy += 4) {
        for (let wx = x + 2; wx < x + ww - 2; wx += 4) {
          const choice = random();
          if (choice > 0.18) near.rect(wx, wy, 1 + (ww > 12), 2, dark && choice > 0.68 ? p.lit : p.window);
        }
      }
      if (hh > 8) near.rect(x + 1, line - 2, ww - 2, 1, p.trim);
      x += ww + 1;
    }
    const gap = 12 + Math.floor(random() * 28);
    for (let i = 0; i < gap; i += 5 + Math.floor(random() * 7)) {
      tree(near, x + i, line, 6 + Math.floor(random() * 8), p);
    }
    x += gap;
  }
  near.rect(0, line, total, 1, p.quayLight);
  near.rect(0, line + 1, total, 2, p.quay);
  for (let i = 0; i < Math.floor(total * 0.38); i++) {
    const xx = Math.floor(random() * total),
      yy = line + 3 + Math.floor(random() * 5);
    near.rect(xx, yy, 2 + Math.floor(random() * 6), 1, p.reflection);
  }
  return [far.element, near.element];
}

function reedPlate(w, h, p) {
  const art = plate(w, h);
  const random = noise(372);
  for (const [cx, cy, spread] of [
    [-2, h - 3, 19],
    [w - 3, h - 1, 14],
  ]) {
    for (let n = 0; n < 11; n++) {
      const x = Math.round(cx + (random() - 0.5) * spread * 2);
      const y = cy + Math.floor(random() * 5);
      const tall = 4 + Math.floor(random() * 13),
        lean = Math.floor(random() * 8) - 3;
      for (let j = 0; j < tall; j++) {
        art.rect(
          x + Math.round((lean * j) / tall),
          y - j,
          1 + (j < tall * 0.32),
          1,
          n % 4 === 0 ? p.reedLight : p.reed,
        );
      }
    }
    art.rect(cx + 3, cy - 2, 7, 1, p.rippleDark);
    art.rect(cx - 12, cy - 4, 5, 1, p.ripple);
  }
  return art.element;
}

export function createCanalHorizon() {
  let cache;
  return {
    draw(ctx, { width, height, angle, dark, tour, compact }) {
      if (!width || !height) return;
      // Work in art pixels independently of device or canvas pixel density.
      const unit = Math.max(1, Math.round(Math.min(width / 550, height / 300)));
      const w = Math.ceil(width / unit),
        h = Math.ceil(height / unit);
      const key = [w, h, Boolean(dark), Boolean(tour), Boolean(compact)].join("/");
      if (!cache || cache.key !== key) {
        const p = dark ? DUSK : DAY;
        const line = Math.round(h * (compact ? 0.53 : tour ? 0.52 : 0.54));
        const margin = Math.ceil(w * 0.05) + 4;
        const [far, near] = banksPlate(w, h, line, p, margin, dark);
        cache = {
          key,
          margin,
          base: skyPlate(w, h, line, p, dark, compact),
          clouds: cloudPlate(w, h, line, p, margin),
          far,
          near,
          reeds: reedPlate(w, h, p),
        };
      }
      const drift = Math.sin(angle + 0.44),
        travel = cache.margin - 2;
      ctx.save();
      ctx.setTransform(unit, 0, 0, unit, 0, 0);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(cache.base, 0, 0);
      ctx.drawImage(cache.clouds, -cache.margin + Math.round(travel * drift * 0.22), 0);
      ctx.drawImage(cache.far, -cache.margin + Math.round(travel * drift * 0.53), 0);
      ctx.drawImage(cache.near, -cache.margin + Math.round(travel * drift), 0);
      ctx.drawImage(cache.reeds, 0, 0);
      ctx.restore();
    },
  };
}
