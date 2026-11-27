import { makeMiniatures } from "./canal-miniatures.js";
import { createCanalHorizon } from "./canal-horizon.js";
import { makeGuideStack, guideFrameCount } from "./guide-stack.js";

const PITCH = 0.5;
const RISE = 0.91;
const TAU = Math.PI * 2;
const INITIAL_ANGLE = -0.44;
const WIDTH = 286,
  DEPTH = 114;
const HALF_W = WIDTH / 2,
  HALF_D = DEPTH / 2;
const route = [
  [0, -117, 36],
  [0.09, -98, 25],
  [0.15, -68, 25],
  [0.25, -43, 25],
  [0.3, -34, 29],
  [0.365, -22, 24],
  [0.46, -1, 29],
  [0.54, 20, 19],
  [0.61, 41, 27],
  [0.68, 66, 20],
  [0.78, 85, 30],
  [0.89, 103, 21],
  [1, 121, 30],
];
const places = [
  { id: "bridge", x: -68, y: 25, z: 10, p: 0.15 },
  { id: "reading-room", x: -24, y: -11, z: 46, p: 0.365 },
  { id: "bookshop", x: 20, y: -12, z: 40, p: 0.54 },
  { id: "workshop", x: 64, y: -13, z: 30, p: 0.68 },
  { id: "cafe", x: 105, y: -12, z: 35, p: 0.89 },
];
export const canalStart = places[0].p;
const clamp = (n, low, high) => Math.max(low, Math.min(high, n));
const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const motion = matchMedia("(prefers-reduced-motion: reduce)");
const libraries = new Map();
function modelsFor(dark) {
  if (!libraries.has(dark)) libraries.set(dark, makeMiniatures(dark));
  return libraries.get(dark);
}

function routePoint(p) {
  let i = 1;
  while (i < route.length - 1 && route[i][0] < p) i++;
  const [a, x0, y0] = route[i - 1],
    [b, x1, y1] = route[i];
  const f = clamp((p - a) / (b - a), 0, 1);
  const x = x0 + (x1 - x0) * f,
    y = y0 + (y1 - y0) * f;
  const arch = clamp((x + 95) / 53, 0, 1);
  return {
    x,
    y,
    z: x > -95 && x < -42 ? 1 + 5 * Math.sin(Math.PI * arch) : 0,
    heading: Math.atan2(-(x1 - x0), y1 - y0),
  };
}

function topTexture(dark) {
  const texture = document.createElement("canvas");
  texture.width = WIDTH;
  texture.height = DEPTH;
  const ctx = texture.getContext("2d");
  let seed = 8741;
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  function fill(x, y, w, h, color) {
    ctx.fillStyle = color;
    ctx.fillRect(x + HALF_W, y + HALF_D, w, h);
  }
  fill(-HALF_W, -HALF_D, WIDTH, DEPTH, dark ? "#6c7465" : "#c8c4a4");
  const stones = dark
    ? ["#788171", "#7d8172", "#808371", "#747c70"]
    : ["#d6cdad", "#d8d0b3", "#cec9ad", "#ded3b5"];
  for (let y = -HALF_D; y < HALF_D; y += 4)
    for (let x = -HALF_W - (y % 8 ? 3 : 0); x < HALF_W; x += 7)
      fill(x, y, 6, 3, stones[Math.floor(random() * stones.length)]);
  // Herringbone paving along the street, pale coping stones along the canal.
  for (let x = -138; x < 142; x += 5)
    for (let y = 14; y < 37; y += 4) {
      fill(x, y + (x % 2), 3, 2, dark ? "#979078" : "#d9c7a6");
      fill(x + 3, y, 1, 2, dark ? "#777e70" : "#c7b99b");
    }
  for (const bank of [-95, -43]) {
    fill(bank, -57, 3, 114, dark ? "#a7a48f" : "#f2e4c2");
    for (let y = -54; y < 57; y += 6) fill(bank, y, 3, 1, dark ? "#707b74" : "#aea997");
  }
  // A small public garden at the far end of the bridge.
  fill(-140, -55, 43, 50, dark ? "#536b54" : "#a3b181");
  for (let i = 0; i < 220; i++)
    fill(-140 + random() * 42, -55 + random() * 48, 2, 1, random() < 0.5 ? "#8b9e71" : "#778c68");
  fill(-92, -57, 49, 114, dark ? "#315e61" : "#65a5a0");
  for (let i = 0; i < 370; i++) {
    const x = -91 + Math.floor(random() * 46),
      y = -57 + Math.floor(random() * 114);
    fill(
      x,
      y,
      Math.min(-43 - x, 1 + random() * 5),
      1,
      dark ? (i % 3 ? "#3b6667" : "#64918a") : i % 3 ? "#72b4aa" : "#a6d1bd",
    );
  }
  return texture;
}

// Project a stack once per viewing angle. The cache holds the current angle for
// static furniture and a small working set of directions for the walking guide.
function bake(stack, angle) {
  const canvas = document.createElement("canvas");
  const radius = Math.ceil(Math.hypot(stack.width, stack.depth) / 2) + 2;
  const resolution = 2;
  canvas.width = radius * 2 * resolution;
  const layerHeight = stack.layerHeight ?? 1;
  const highest = Math.ceil(stack.slices.length * layerHeight * RISE) + 2;
  const foot = highest + Math.ceil(radius * PITCH);
  canvas.height = (foot + Math.ceil(radius * PITCH) + 2) * resolution;
  const ctx = canvas.getContext("2d");
  ctx.imageSmoothingEnabled = false;
  const c = Math.cos(angle),
    s = Math.sin(angle);
  for (let i = 0; i < stack.slices.length; i++) {
    // Give even a one-voxel railing its full thickness between adjacent cuts.
    for (let dz = 0; dz < layerHeight; dz += 0.5) {
      ctx.setTransform(
        c * resolution,
        s * PITCH * resolution,
        -s * resolution,
        c * PITCH * resolution,
        radius * resolution,
        (foot - (i * layerHeight + dz) * RISE) * resolution,
      );
      ctx.drawImage(stack.slices[i], -stack.width / 2, -stack.depth / 2, stack.width, stack.depth);
    }
  }
  // A single ink pixel joins the jacket, hands and shoes to the drawn face.
  if (stack.layerHeight) {
    const ink = document.createElement("canvas");
    ink.width = canvas.width;
    ink.height = canvas.height;
    const pen = ink.getContext("2d");
    pen.drawImage(canvas, 0, 0);
    pen.globalCompositeOperation = "source-in";
    pen.fillStyle = "#173331";
    pen.fillRect(0, 0, ink.width, ink.height);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = "destination-over";
    for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) ctx.drawImage(ink, dx, dy);
    ctx.globalCompositeOperation = "source-over";
  }
  return { canvas, x: radius, y: foot, width: canvas.width / resolution, height: canvas.height / resolution };
}

// The baked canvas includes transparent space for turning. Fit and pick the
// visible character once per pose and angle, before it is scaled onto the quay.
function visibleBounds(sprite) {
  const { canvas } = sprite;
  const pixels = canvas.getContext("2d").getImageData(0, 0, canvas.width, canvas.height).data;
  let left = canvas.width, top = canvas.height, right = 0, bottom = 0;
  for (let y = 0; y < canvas.height; y++) {
    for (let x = 0; x < canvas.width; x++) {
      if (!pixels[(y * canvas.width + x) * 4 + 3]) continue;
      left = Math.min(left, x);
      right = Math.max(right, x + 1);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y + 1);
    }
  }
  const unit = sprite.width / canvas.width;
  return { left: left * unit - sprite.x, right: right * unit - sprite.x,
    top: top * unit - sprite.y, bottom: bottom * unit - sprite.y };
}

// Flatten the same model onto the ground in the direction of the cast light.
function makeShadow(stack, spin) {
  const shadow = document.createElement("canvas");
  const layerHeight = stack.layerHeight ?? 1;
  const size = Math.ceil(Math.hypot(stack.width, stack.depth) + stack.slices.length * layerHeight * 1.35 + 4);
  shadow.width = shadow.height = size;
  const pen = shadow.getContext("2d");
  const cos = Math.cos(spin), sin = Math.sin(spin);
  pen.imageSmoothingEnabled = false;
  stack.slices.forEach((slice, index) => {
    const z = index * layerHeight;
    pen.setTransform(cos, sin, -sin, cos, size / 2 + z * 0.3, size / 2 + z * 0.4);
    pen.drawImage(slice, -stack.width / 2, -stack.depth / 2, stack.width, stack.depth);
  });
  pen.setTransform(1, 0, 0, 1, 0, 0);
  pen.globalCompositeOperation = "source-in";
  pen.fillStyle = "#344940";
  pen.fillRect(0, 0, size, size);
  return shadow;
}

export function pixelCanal(host, { tour = false, onPlace } = {}) {
  const canvas = host.querySelector(".pixel-canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  let library = modelsFor(document.documentElement.dataset.theme === "dark");
  const horizon = createCanalHorizon();
  const objects = [];
  function prop(name, x, y, z = 0, spin = 0, scale = 1) {
    objects.push({ stack: library[name], name, x, y, z, spin, scale });
  }
  prop("reading", -24, -12);
  prop("books", 20, -14);
  prop("workshop", 64, -14);
  prop("cafe", 105, -13);
  prop("tree", -117, -26, 0, 0, 1.13);
  prop("smallTree", -128, -2, 0, 1.2, 0.81);
  prop("tree", 131, -34, 0, 0.5, 0.92);
  prop("smallTree", 47, -39, 0, 1.5, 0.82);
  prop("bridge", -68, 25, -5);
  prop("lamp", -99, 33);
  prop("lamp", -40, 33);
  prop("lamp", 44, 17);
  prop("bench", -122, 14, 0, -0.45);
  prop("bench", 3, 28, 0, Math.PI);
  prop("parasol", 119, 30);
  prop("chair", 112, 32, 0, -1.1);
  prop("chair", 125, 28, 0, 1.1);
  prop("cargoBike", -6, 6, 0, 0.12, 0.8);
  prop("bike", 75, 5, 0, -0.3, 0.84);
  prop("planter", -39, 5);
  prop("planter", 35, 5, 0, 0.2);
  prop("planter", 93, 5);
  prop("buoy", -98, -5);
  prop("boat", -68, -24, -1, 0.17);
  const geometryCache = new Map(),
    guideCache = new Map(),
    shadows = new Map(),
    guideShadows = new Map();
  let angle = INITIAL_ANGLE,
    yawGoal = angle,
    p = canalStart,
    goal = p;
  let arrivedAt = 0,
    greetedAt = -Infinity,
    heading = 0.36,
    phase = 0,
    t = 0,
    visible = false,
    raf = 0,
    last = 0,
    dark = false;
  let width = 1,
    height = 1,
    nextWidth = 1,
    nextHeight = 1,
    zoom = 1,
    cinX = 0,
    cinY = 0,
    originX = 0,
    originY = 0;
  let texture,
    hovered = null,
    splash = null,
    gesture = null,
    releasedLandmark = null,
    suppressClick = false;
  let hitRegions = [],
    trackLine = [],
    guideRegion;
  const tooltip = host.querySelector(".pixel-hotspot");
  const tourWindow = tour ? host.closest(".tour-window") : null;
  const dialogue = tourWindow?.querySelector(".tour-console");
  const mast = tourWindow?.querySelector(".tour-mast");
  let clearTop = 0, clearBottom = 1;
  let hoverPoint = null;
  function project(x, y, z = 0) {
    const dx = x - cinX,
      dy = y - cinY,
      c = Math.cos(angle),
      s = Math.sin(angle);
    return {
      x: originX + (c * dx - s * dy) * zoom,
      y: originY + ((s * dx + c * dy) * PITCH - z * RISE) * zoom,
      depth: s * x + c * y,
    };
  }
  function polygon(points, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    points.forEach(([x, y, z], i) => {
      const q = project(x, y, z);
      if (i) ctx.lineTo(q.x, q.y);
      else ctx.moveTo(q.x, q.y);
    });
    ctx.closePath();
    ctx.fill();
  }
  function stamp(stack, spin, cache) {
    const angleKey = Math.round(((angle + spin) * 64) / TAU);
    let angles = cache.get(stack);
    if (!angles) {
      angles = new Map();
      cache.set(stack, angles);
    }
    if (!angles.has(angleKey)) {
      if (angles.size >= 8) angles.delete(angles.keys().next().value);
      const sprite = bake(stack, (angleKey * TAU) / 64);
      if (cache === guideCache) sprite.bounds = visibleBounds(sprite);
      angles.set(angleKey, sprite);
    }
    return angles.get(angleKey);
  }
  function drawStack(item) {
    const pos = project(item.x, item.y, item.z);
    const sprite = stamp(item.stack, item.spin, item.name === "guide" ? guideCache : geometryCache);
    const factor = zoom * item.scale * (item.stack.worldScale ?? 1);
    // Average fine features inside each destination pixel at distant camera
    // scales. The finished scene is still displayed on the hard pixel grid.
    const shrinkingGuide = item.name === "guide" && sprite.width * factor < sprite.canvas.width;
    if (shrinkingGuide) {
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
    }
    ctx.drawImage(
      sprite.canvas,
      Math.round(pos.x - sprite.x * factor),
      Math.round(pos.y - sprite.y * factor),
      Math.round(sprite.width * factor),
      Math.round(sprite.height * factor),
    );
    if (shrinkingGuide) ctx.imageSmoothingEnabled = false;
  }
  const corners = [
    [-143, -53],
    [-138, -57],
    [137, -57],
    [143, -51],
    [143, 50],
    [136, 57],
    [-136, 57],
    [-143, 50],
  ];
  function island() {
    // Give the quay a reflection where the masonry meets the water.
    const level = (z, dx = 0, dy = 0) => corners.map(([x, y]) => [x + dx, y + dy, z]);
    polygon(level(-7, 5, 7), dark ? "#284a46" : "#83a99b");
    polygon(level(-6, 2, 3), dark ? "#23433f" : "#759c8e");
    for (let i = 0; i < corners.length; i++) {
      const [ax, ay] = corners[i],
        [bx, by] = corners[(i + 1) % corners.length];
      const a = project(ax, ay),
        b = project(bx, by);
      if (b.x >= a.x) continue;
      polygon(
        [
          [ax, ay, -7],
          [bx, by, -7],
          [bx, by, -2],
          [ax, ay, -2],
        ],
        dark ? "#45544b" : "#8a856d",
      );
      polygon(
        [
          [ax, ay, -3],
          [bx, by, -3],
          [bx, by, 0],
          [ax, ay, 0],
        ],
        dark ? "#657367" : "#ada78d",
      );
      if (ay === by && ay === 57)
        polygon(
          [
            [-92, 57, -6],
            [-43, 57, -6],
            [-43, 57, 0],
            [-92, 57, 0],
          ],
          dark ? "#32545b" : "#428481",
        );
    }
    ctx.save();
    const start = project(-HALF_W, -HALF_D);
    const c = Math.cos(angle) * zoom,
      s = Math.sin(angle) * zoom;
    ctx.setTransform(c, s * PITCH, -s, c * PITCH, start.x, start.y);
    ctx.beginPath();
    corners.forEach(([x, y], i) => (i ? ctx.lineTo(x + HALF_W, y + HALF_D) : ctx.moveTo(x + HALF_W, y + HALF_D)));
    ctx.closePath();
    ctx.clip();
    ctx.drawImage(texture, 0, 0);
    // Little rings only where the water was touched.
    if (splash && t - splash.time < 1.6) {
      ctx.strokeStyle = dark ? "#aacabe" : "#e5e8c9";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(splash.x + HALF_W, splash.y + HALF_D, 1 + (t - splash.time) * 7, 0, TAU);
      ctx.stroke();
    }
    const shimmer = Math.floor(t * 2);
    for (let i = 0; i < 10; i++) {
      const x = 51 + ((i * 13) % 44),
        y = (i * 17 + shimmer) % 110;
      ctx.fillStyle = dark ? "#7b9f95" : "#d0e2c7";
      ctx.fillRect(x, y, 2 + (i % 3), 1);
    }
    for (const o of objects) {
      if (o.name === "bridge" || o.name === "boat") continue;
      if (!shadows.has(o)) shadows.set(o, makeShadow(o.stack, o.spin));
      const shadow = shadows.get(o),
        size = shadow.width * o.scale;
      ctx.globalAlpha = 0.28;
      ctx.drawImage(shadow, o.x + HALF_W - size / 2, o.y + HALF_D - size / 2, size, size);
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  }

  function drawGuideShadow(character, onBridge) {
    // A cached silhouette follows the current footfall and facing direction.
    const direction = Math.round(character.spin * 16 / TAU);
    let angles = guideShadows.get(character.stack);
    if (!angles) {
      angles = new Map();
      guideShadows.set(character.stack, angles);
    }
    if (!angles.has(direction)) angles.set(direction, makeShadow(character.stack, direction * TAU / 16));
    const shadow = angles.get(direction);
    const ground = project(character.x, character.y, character.z);
    ctx.save();
    if (onBridge) {
      // The shadow ends at the stone deck, including the arch at each end.
      ctx.beginPath();
      for (const side of [-1, 1]) {
        for (let i = 0; i <= 13; i++) {
          const part = side < 0 ? i / 13 : 1 - i / 13;
          const q = project(-94 + 52 * part, 25 + 6 * side, 1 + 5 * Math.sin(part * Math.PI));
          if (side < 0 && i === 0) ctx.moveTo(q.x, q.y);
          else ctx.lineTo(q.x, q.y);
        }
      }
      ctx.closePath();
      ctx.clip();
    }
    const scale = zoom * character.stack.worldScale * character.scale;
    const cos = Math.cos(angle) * scale, sin = Math.sin(angle) * scale;
    ctx.setTransform(cos, sin * PITCH, -sin, cos * PITCH, ground.x, ground.y);
    ctx.globalAlpha = dark ? 0.4 : 0.32;
    ctx.drawImage(shadow, -shadow.width / 2, -shadow.height / 2);
    ctx.restore();
  }

  function paint(now) {
    raf = 0;
    if (!visible || document.hidden) return;
    if (last && now - last < 33) {
      schedule();
      return;
    }
    // Resizing clears a canvas. Replace its backing store in the same frame
    // as the new drawing so a resize never exposes an empty stage.
    if (nextWidth !== width || nextHeight !== height) {
      width = canvas.width = nextWidth;
      height = canvas.height = nextHeight;
    }
    const dt = last ? Math.min(0.1, (now - last) / 1000) : 0;
    last = now;
    const before = p;
    p = motion.matches ? goal : p + (goal - p) * (1 - Math.exp(-dt * 7));
    if (Math.abs(p - goal) < 0.00015) p = goal;
    angle = motion.matches ? yawGoal : angle + wrapAngle(yawGoal - angle) * (1 - Math.exp(-dt * 11));
    if (!motion.matches) t += dt;
    const actor = routePoint(p),
      step = p - before;
    const moving = Math.abs(step) > 0.00006;
    if (moving) {
      arrivedAt = t;
      greetedAt = -Infinity;
      heading = actor.heading + (step < 0 ? Math.PI : 0);
      phase += Math.abs(step) * 190;
    } else if (!gesture) {
      heading += wrapAngle(0.36 - heading) * (motion.matches ? 1 : 1 - Math.exp(-dt * 3.5));
    }
    const viewWidth = host.clientWidth;
    const compact = viewWidth <= 800;
    const splitLanding = !tour && viewWidth > 550 && innerHeight <= 550;
    const stackedLanding = compact && !splitLanding;
    // Start the guide on the open bridge. Keep some street in the establishing
    // shot, then follow more closely as the visitor walks between buildings.
    cinX = actor.x * (tour ? 0.95 : compact || splitLanding ? 0.78 : 0.28);
    cinY = actor.y * (tour ? 0.76 : stackedLanding ? 0.33 : 0.13);
    const landingCenter = stackedLanding ? (viewWidth > 550 ? 0.65 : 0.5) : splitLanding ? 0.72 : 0.665;
    originX = width * (tour ? 0.5 : landingCenter);
    originY = height * (tour ? (compact ? 0.56 : 0.60) : stackedLanding ? 0.575 : 0.69);
    const fitWidth = tour ? (compact ? 116 : 190) : stackedLanding ? 178 : splitLanding ? 263 : 385;
    const fitHeight = tour ? 113 : stackedLanding ? 144 : 118;
    zoom = Math.max(0.45, Math.min(width / fitWidth, height / fitHeight));
    const idleTime = t - arrivedAt;
    const atBridge = Math.abs(p - canalStart) < 0.035;
    const sinceGreeting = Math.min(t - greetedAt, atBridge ? idleTime % 13 : Infinity);
    let wave = 0;
    if (!moving && motion.matches) {
      wave = atBridge ? 3 : 0;
    } else if (!moving && sinceGreeting < 2.5) {
      if (sinceGreeting < 0.14 || sinceGreeting > 2.28) wave = 1;
      else if (sinceGreeting < 0.32 || sinceGreeting > 2.08) wave = 2;
      else wave = [3, 2, 4, 2][Math.floor((sinceGreeting - 0.32) / 0.15) % 4];
    }
    const blinkClock = t % 8.6;
    const blink = !motion.matches && ((blinkClock > 3 && blinkClock < 3.16) || (blinkClock > 7.28 && blinkClock < 7.44));
    const inhale = !moving && !motion.matches && idleTime % 3.8 > 1.5 && idleTime % 3.8 < 2.8;
    const character = {
      name: "guide",
      stack: makeGuideStack(moving && !motion.matches ? Math.floor(phase) % guideFrameCount : 0, { wave, blink, inhale }),
      x: actor.x,
      y: actor.y,
      z: actor.z,
      spin: heading,
      scale: tour ? 1.29 : 1.46,
    };
    const bounds = stamp(character.stack, heading, guideCache).bounds;
    const modelScale = character.stack.worldScale * character.scale;
    if (dialogue) {
      const top = clearTop * height, bottom = clearBottom * height;
      // Reserve enough room for every stride so the zoom stays steady while walking.
      const strideHeight = (character.stack.height * RISE + character.stack.depth * .28) * modelScale;
      zoom = Math.min(zoom, (bottom - top) / strideHeight);
      const footY = project(actor.x, actor.y, actor.z).y;
      const scale = zoom * modelScale;
      originY += clamp(footY, top - bounds.top * scale, bottom - bounds.bottom * scale) - footY;
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.imageSmoothingEnabled = false;
    horizon.draw(ctx, { width, height, angle, dark, tour, compact });
    island();
    const onBridge = actor.z > 0;
    if (!onBridge) drawGuideShadow(character, false);
    const all = objects
      .map((o) =>
        o.name === "boat" ? { ...o, y: -24 + 2 * Math.sin(t * 0.45), spin: 0.17 + 0.06 * Math.sin(t * 0.35) } : o,
      )
      .concat(character);
    const sorted = all.map((o) => ({ o, d: project(o.x, o.y).depth })).sort((a, b) => a.d - b.d);
    // The guide is on the deck, above the arch even when facing upriver.
    if (onBridge) {
      const guideAt = sorted.findIndex((a) => a.o === character),
        bridgeAt = sorted.findIndex((a) => a.o.name === "bridge");
      if (guideAt < bridgeAt) sorted.splice(bridgeAt, 0, sorted.splice(guideAt, 1)[0]);
    }
    const guideFoot = project(actor.x, actor.y, actor.z);
    const guideScale = zoom * modelScale;
    guideRegion = {
      id: "guide",
      left: guideFoot.x + bounds.left * guideScale,
      right: guideFoot.x + bounds.right * guideScale,
      top: guideFoot.y + bounds.top * guideScale,
      bottom: guideFoot.y + bounds.bottom * guideScale,
    };
    for (const item of sorted) {
      const o = item.o;
      // Fade an intervening building so the guide stays visible on a reverse view.
      const pivot = project(o.x, o.y, o.z);
      const halfWidth = o.stack.width * zoom * o.scale * 0.5;
      const between =
        pivot.depth > guideFoot.depth &&
        pivot.x + halfWidth > guideRegion.left && pivot.x - halfWidth < guideRegion.right &&
        guideRegion.bottom > pivot.y - o.stack.slices.length * RISE * zoom * o.scale &&
        guideRegion.top < pivot.y;
      ctx.globalAlpha = between && o.stack.slices.length > 29 && o !== character ? 0.27 : 1;
      drawStack(o);
      if (o.name === "bridge" && onBridge) drawGuideShadow(character, true);
    }
    ctx.globalAlpha = 1;
    hitRegions = places
      .map((place) => {
        const base = project(place.x, place.y),
          top = project(place.x, place.y, place.z);
        return {
          ...place,
          left: base.x - 16 * zoom,
          right: base.x + 16 * zoom,
          top: top.y,
          bottom: base.y + 6 * zoom,
        };
      })
      .sort((a, b) => b.bottom - a.bottom);
    trackLine = route.map(([at, x, y]) => ({ at, ...project(x, y, routePoint(at).z) }));
    if (hovered && hoverPoint && tooltip) {
      const where = hovered === "guide" ? guideRegion : hitRegions.find((o) => o.id === hovered);
      tooltip.style.left = clamp(((where.left + where.right) / 2 / width) * 100, 12, 88) + "%";
      tooltip.style.top = clamp((where.top / height) * 100 - 2, 8, 86) + "%";
    }
    if (!host.hasAttribute("data-ready")) host.setAttribute("data-ready", "true");
    if (!motion.matches || moving || Math.abs(wrapAngle(angle - yawGoal)) > 0.001) schedule();
  }
  function schedule() {
    if (visible && !document.hidden && !raf) raf = requestAnimationFrame(paint);
  }
  function resize() {
    const w = host.clientWidth,
      h = host.clientHeight;
    if (!w || !h) return;
    if (dialogue && mast) {
      const stage = host.getBoundingClientRect();
      const title = mast.getBoundingClientRect();
      // On a narrow phone the title crosses the centre of the stage. In
      // landscape the guide can stand beside it, above the taller dialogue.
      clearTop = (title.right > stage.left + w * .40 ? title.bottom - stage.top + 6 : 8) / h;
      clearBottom = Math.max(clearTop + .01, Math.min(1, (dialogue.getBoundingClientRect().top - stage.top - 8) / h));
    }
    const pixel = w > 900 ? 1.5 : w > 540 ? 1.35 : 1.1;
    nextWidth = Math.round(w / pixel);
    nextHeight = Math.round(h / pixel);
    schedule();
  }
  function setTheme() {
    dark = document.documentElement.dataset.theme === "dark";
    const nextLibrary = modelsFor(dark);
    if (library !== nextLibrary) {
      library = nextLibrary;
      for (const prop of objects) prop.stack = library[prop.name];
      geometryCache.clear();
    }
    texture = topTexture(dark);
    schedule();
  }
  function local(event) {
    const b = canvas.getBoundingClientRect();
    return { x: ((event.clientX - b.left) * width) / b.width, y: ((event.clientY - b.top) * height) / b.height };
  }
  function hit(e) {
    const q = local(e);
    return [guideRegion, ...hitRegions].find(
      (r) => r && q.x >= r.left && q.x <= r.right && q.y >= r.top && q.y <= r.bottom,
    );
  }
  function hint(region) {
    if (region?.id === "guide" && hovered !== "guide" && t - greetedAt > 4) greetedAt = t;
    hovered = region?.id;
    hoverPoint = region;
    if (!tooltip) return;
    tooltip.hidden = !region;
    if (region)
      tooltip.textContent =
        region.id === "guide"
          ? "Walk with me"
          : host.querySelector('[data-landmark="' + region.id + '"]')?.textContent || region.id;
    schedule();
  }
  function turn(delta) {
    yawGoal += delta;
    schedule();
  }
  canvas.addEventListener("pointerdown", (e) => {
    if (e.button !== 0) return;
    releasedLandmark = null;
    gesture = { x: e.clientX, y: e.clientY, angle: yawGoal, dragging: false };
    suppressClick = false;
  });
  canvas.addEventListener("pointermove", (e) => {
    if (gesture) {
      const dx = e.clientX - gesture.x,
        dy = e.clientY - gesture.y;
      if (!gesture.dragging && Math.abs(dx) > 5 && Math.abs(dx) > Math.abs(dy)) {
        gesture.dragging = true;
        canvas.setPointerCapture(e.pointerId);
        hint(null);
      }
      if (gesture.dragging) {
        yawGoal = gesture.angle + dx * 0.013;
        schedule();
      }
    } else if (e.pointerType === "mouse") hint(hit(e));
  });
  function end() {
    if (gesture) suppressClick = gesture.dragging;
    gesture = null;
  }
  canvas.addEventListener("pointerup", (e) => {
    // A click rounds screen coordinates to integers in some browsers.
    // Use the precise release position that produced the visible hover label.
    if (gesture && !gesture.dragging) releasedLandmark = hit(e);
    end();
  });
  canvas.addEventListener("pointercancel", end);
  canvas.addEventListener("pointerleave", () => {
    hint(null);
    if (!gesture?.dragging) end();
  });
  canvas.addEventListener("click", (e) => {
    if (suppressClick) {
      suppressClick = false;
      return;
    }
    const landmark = (e.detail ? releasedLandmark : null) ?? hit(e);
    releasedLandmark = null;
    if (landmark) {
      const next = places.find((place) => place.p > p + 0.018) || places[0];
      onPlace(landmark.id === "guide" ? (tour ? next.id : "bridge") : landmark.id);
      return;
    }
    const q = local(e),
      rx = (q.x - originX) / zoom,
      ry = (q.y - originY) / (zoom * PITCH);
    const x = cinX + Math.cos(angle) * rx + Math.sin(angle) * ry,
      y = cinY - Math.sin(angle) * rx + Math.cos(angle) * ry;
    if (x > -92 && x < -43 && Math.abs(y) < 56) {
      splash = { x, y, time: t };
      schedule();
      return;
    }
    if (!tour) return;
    const closest = trackLine.reduce((a, b) =>
      Math.hypot(a.x - q.x, a.y - q.y) < Math.hypot(b.x - q.x, b.y - q.y) ? a : b,
    );
    if (Math.hypot(closest.x - q.x, closest.y - q.y) < 18 * zoom)
      onPlace(places.reduce((a, b) => (Math.abs(a.p - closest.at) < Math.abs(b.p - closest.at) ? a : b)).id);
  });
  for (const control of host.querySelectorAll("[data-turn]"))
    control.addEventListener("click", () => turn((Number(control.dataset.turn) * Math.PI) / 6));
  canvas.addEventListener("keydown", (e) => {
    if (["ArrowLeft", "ArrowRight"].includes(e.key)) {
      e.preventDefault();
      turn(((e.key === "ArrowLeft" ? -1 : 1) * Math.PI) / 6);
    }
  });
  const layoutObserver = new ResizeObserver(resize);
  layoutObserver.observe(host);
  if (dialogue) layoutObserver.observe(dialogue);
  if (mast) layoutObserver.observe(mast);
  new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    last = 0;
    if (visible) schedule();
    else {
      cancelAnimationFrame(raf);
      raf = 0;
    }
  }).observe(host);
  new MutationObserver(setTheme).observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-theme"],
  });
  document.addEventListener("visibilitychange", () => {
    last = 0;
    if (!document.hidden) schedule();
  });
  motion.addEventListener("change", schedule);
  setTheme();
  resize();
  return {
    move(value, instant = false) {
      goal = clamp(value, 0, 1);
      if (instant) p = goal;
      schedule();
    },
  };
}
