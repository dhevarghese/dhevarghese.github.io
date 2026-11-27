import { headBase, jacketInk, portraitSlices } from "./guide-portrait.js";

// Horizontal slices in character space: +Y faces the visitor and Z is height.
// Two art voxels make one street voxel, so the guide can also be framed closely.
const WIDTH = 53;
const DEPTH = 39;
const MID_X = Math.floor(WIDTH / 2);
const MID_Y = Math.floor(DEPTH / 2);
export const guideFrameCount = 8;

const poses = new Map();
const stacks = new Map();
const rgba = (hex) => {
  const rgb = Number.parseInt(hex, 16);
  return new Uint32Array(Uint8Array.of(rgb >> 16, (rgb >> 8) & 255, rgb & 255, 255).buffer)[0];
};
const ramp = (words) => words.split(" ").map(rgba);
const skin = ramp("754031 a35a36 cb7a45 de9257 f0ad73");
const suit = ramp("0c3031 174549 23575a 32676a 457b79");
const khaki = ramp("87735d a18c71 c8ab8a e8c9a5 f4d9b2");
const leather = ramp("462f28 624235 88563e a06d4e b7855e");
const paper = ramp("a49c81 c2b398 d8c8a4 eddfc1 f9edd3");
const TAU = Math.PI * 2;

function sculpt(start, end) {
  const plane = WIDTH * DEPTH;
  const voxels = new Uint32Array((end - start) * plane);
  function set(x, y, z, color) {
    const col = Math.round(x) + MID_X,
      row = Math.round(y) + MID_Y,
      k = Math.round(z) - start;
    if (col >= 0 && col < WIDTH && row >= 0 && row < DEPTH && k >= 0 && k < end - start)
      voxels[(k * DEPTH + row) * WIDTH + col] = color;
  }
  function ellipsoid(cx, cy, cz, rx, ry, rz, inks) {
    for (let z = Math.max(start, Math.ceil(cz - rz)); z <= Math.min(end - 1, cz + rz); z++) {
      const nz = (z - cz) / rz;
      for (let y = Math.ceil(cy - ry); y <= cy + ry; y++) {
        const ny = (y - cy) / ry,
          radial = 1 - ny * ny - nz * nz;
        if (radial < 0) continue;
        const span = rx * Math.sqrt(radial);
        for (let x = Math.ceil(cx - span); x <= cx + span; x++) {
          const nx = (x - cx) / rx;
          const light = -0.51 * nx + 0.39 * ny + 0.75 * nz;
          const shade = light < -0.44 ? 0 : light < -0.08 ? 1 : light < 0.29 ? 2 : light < 0.72 ? 3 : 4;
          set(x, y, z, inks[shade]);
        }
      }
    }
  }
  function limb(from, to, radius, inks) {
    const [rx, ry, rz] = radius;
    const dir = to.map((n, i) => (n - from[i]) / radius[i]);
    const lengthSquared = dir.reduce((sum, n) => sum + n * n, 0);
    const low = from.map((n, i) => Math.ceil(Math.min(n, to[i]) - radius[i]));
    const high = from.map((n, i) => Math.floor(Math.max(n, to[i]) + radius[i]));
    for (let z = low[2]; z <= high[2]; z++)
      for (let y = low[1]; y <= high[1]; y++)
        for (let x = low[0]; x <= high[0]; x++) {
          const px = (x - from[0]) / rx,
            py = (y - from[1]) / ry,
            pz = (z - from[2]) / rz;
          const t = Math.min(1, Math.max(0, (px * dir[0] + py * dir[1] + pz * dir[2]) / lengthSquared));
          const nx = px - t * dir[0],
            ny = py - t * dir[1],
            nz = pz - t * dir[2];
          if (nx * nx + ny * ny + nz * nz > 1) continue;
          const light = -0.51 * nx + 0.39 * ny + 0.75 * nz;
          const shade = light < -0.44 ? 0 : light < -0.08 ? 1 : light < 0.29 ? 2 : light < 0.72 ? 3 : 4;
          set(x, y, z, inks[shade]);
        }
  }
  // Sample the silhouette before adding embroidery, wire rims or facial marks.
  function frontSurface() {
    const outline = new Int16Array((end - start) * WIDTH).fill(-MID_Y - 1);
    for (let z = start; z < end; z++)
      for (let x = 0; x < WIDTH; x++) {
        for (let y = DEPTH - 1; y >= 0; y--) {
          if (voxels[((z - start) * DEPTH + y) * WIDTH + x]) {
            outline[(z - start) * WIDTH + x] = y - MID_Y;
            break;
          }
        }
      }
    return (x, z) => outline[(Math.round(z) - start) * WIDTH + Math.round(x) + MID_X];
  }
  function stripe(x, y, z, color, thickness = 2) {
    for (let depth = 0; depth < thickness; depth++) set(x, y - depth, z, color);
  }
  function slices() {
    return Array.from({ length: end - start }, (_, i) => {
      const layer = document.createElement("canvas");
      layer.width = WIDTH;
      layer.height = DEPTH;
      const bytes = new Uint8ClampedArray(voxels.buffer, i * plane * 4, plane * 4);
      layer.getContext("2d").putImageData(new ImageData(bytes, WIDTH, DEPTH), 0, 0);
      return layer;
    });
  }
  return { set, ellipsoid, limb, frontSurface, stripe, slices };
}

// The free hand moves from the hip to the open palm in the source sprite.
// The last two poses turn at the wrist while the elbow stays planted.
const greetingArm = [
  null,
  { elbow: [14, 1, 33], wrist: [17, 4, 34], lean: 0.8 },
  { elbow: [15.8, 1.2, 34.4], wrist: [19.3, 4.1, 41], lean: 0.65 },
  { elbow: [15.8, 1.2, 34.4], wrist: [17.3, 4.1, 42], lean: -0.15 },
  { elbow: [15.8, 1.2, 34.4], wrist: [20.2, 4.1, 40.8], lean: 1.05 },
];

function sculptPose(frame, wave) {
  const { ellipsoid, limb, frontSurface, stripe, set, slices } = sculpt(0, wave ? 51 : 46);
  const stride = Math.sin((frame * TAU) / guideFrameCount);
  const kneePhase = Math.cos((frame * TAU) / guideFrameCount);
  for (const side of [-1, 1]) {
    const front = side * stride;
    const lift = frame === 0 ? 0 : Math.max(0, side * kneePhase) * (1.45 + Math.abs(stride) * 2.4);
    const x = side * 5.1,
      ankle = [x + side * 0.7, front * 5.25 - side * 0.85, 4.8 + lift],
      knee = [x + 0.35 * side, front * 2.1 + lift * 0.55, 14.9 + lift * 0.55];
    limb([x, 0, 24.3], knee, [4.55, 4.15, 4.5], khaki);
    limb(knee, ankle, [3.65, 3.5, 3.25], khaki);
    ellipsoid(x, ankle[1] + 0.4, ankle[2] + 0.65, 3.85, 4, 1.45, [
      khaki[0],
      khaki[1],
      khaki[2],
      khaki[2],
      khaki[3],
    ]);
    ellipsoid(x, ankle[1] + 1.65, 1.35 + lift, 4.0, 6.15, 1.45, paper);
    ellipsoid(x, ankle[1] + 1.6, 2.9 + lift, 3.85, 5.65, 2.05, leather);
    for (let n = 0; n < 2; n++)
      for (let j = -1; j <= 1; j++) {
        set(x + j, ankle[1] + 3.3 + n * 1.6, 4.2 + lift, paper[2]);
      }
  }
  ellipsoid(0, 0, 24.0, 9.3, 5.1, 4.7, khaki);
  ellipsoid(0, 0.15, 34, 10.85, 6.45, 11.65, suit);
  ellipsoid(0, -0.3, 39.0, 12.3, 5.5, 4.7, suit);
  for (const side of [-1, 1]) limb([side * 7.2, 1.3, 25.1], [side * 7.6, 1.2, 35], [2.75, 3.6, 2.2], suit);
  const coat = frontSurface();
  for (let z = 25; z <= 42; z++) {
    for (let x = -9; x <= 9; x++) {
      const y = coat(x, z);
      if (y < 2) continue;
      const ink = jacketInk(x, z);
      if (ink) stripe(x, y, z, ink);
    }
  }
  for (let x = -9; x <= -6; x++) stripe(x, coat(x, 34) + 0.3, 34, suit[1]);
  for (let z = 26; z <= 31; z++) stripe(9, coat(9, z), z, suit[1]);
  ellipsoid(0, 0, 43.35, 4.4, 4.2, 3.4, skin);

  for (const side of [-1, 1]) {
    const book = side === -1;
    const armSwing = -side * stride;
    const shoulder = [side * 10.8, 0.2, 39.3],
      elbow = !book && wave ? greetingArm[wave].elbow : [side * 12.4, book ? 0.8 : armSwing * 2.3, 32.2];
    const hand = [
      side * (book ? 12.1 : 13.25),
      book ? 6.5 + armSwing : 1.3 + armSwing * 5.2,
      book ? 30.3 : 25.8 + Math.abs(armSwing) * 0.9,
    ];
    limb(shoulder, elbow, [3.55, 3.55, 3.75], suit);
    if (!book && wave) {
      const { wrist, lean } = greetingArm[wave];
      limb(elbow, wrist, [3.15, 3.15, 2.7], suit);
      const [wx, wy, wz] = wrist;
      const palm = [wx + lean, wy + 0.6, wz + 2.4];
      ellipsoid(...palm, 2.65, 1.45, 2.65, skin);
      for (const [offset, length] of [[-1.7, 3.4], [0, 4], [1.7, 3.1]]) {
        const root = [palm[0] + offset, palm[1], palm[2] + 0.7];
        limb(root, [root[0] + lean + offset * 0.35, root[1], root[2] + length], [0.8, 1, 1], skin);
      }
      limb(palm, [palm[0] - 3.2, palm[1] + 0.35, palm[2] + 1.6], [1.1, 1.1, 1.25], skin);
      continue;
    }
    limb(elbow, [hand[0], hand[1] - 1.0, hand[2] + 2.7], [3.1, 3.05, 2.55], suit);
    ellipsoid(hand[0], hand[1] - 0.35, hand[2] + 1.55, 3.1, 3.0, 1.7, [
      suit[0],
      suit[1],
      suit[2],
      suit[2],
      suit[3],
    ]);
    if (book) {
      for (let z = 27; z <= 38; z++) {
        const tilt = Math.round((38 - z) / 5);
        for (let x = -15; x <= -7; x++) {
          const cover = x === -15 || x === -7 || z === 27;
          const color = cover ? suit[0] : z === 38 ? paper[1] : x === -14 ? paper[2] : paper[4];
          stripe(x + tilt, hand[1] + 2.45, z, color, 3);
        }
      }
    }
    ellipsoid(hand[0], hand[1] + (book ? 3.8 : 0), hand[2] - 0.5, 2.8, 2.8, 3.05, skin);
    ellipsoid(hand[0] - side * 1.85, hand[1] + (book ? 4.5 : 1.55), hand[2] + 0.45, 1.25, 1.6, 1.85, skin);
  }
  return slices();
}

// Body voxels are one unit high. The face uses half units for the fine
// linework. Shared slices keep idle expressions and gait frames inexpensive.
export function makeGuideStack(frame = 0, { wave = 0, blink = false, inhale = false } = {}) {
  const index = ((Math.floor(frame) % guideFrameCount) + guideFrameCount) % guideFrameCount;
  const pose = index + wave * guideFrameCount;
  const key = pose * 4 + Number(blink) * 2 + Number(inhale);
  if (stacks.has(key)) return stacks.get(key);
  if (inhale) {
    // Stretch the torso by one half-layer. Feet stay on the ground and
    // the shoulders, notebook and head rise together.
    const rest = makeGuideStack(index, { wave, blink });
    const slices = rest.slices.slice();
    slices.splice(68, 0, slices[68]);
    const stack = { ...rest, slices };
    stacks.set(key, stack);
    return stack;
  }
  if (!poses.has(pose)) poses.set(pose, sculptPose(index, wave));
  const body = poses.get(pose);
  const head = portraitSlices(WIDTH, DEPTH, blink);
  const slices = [];
  for (let i = 0; i < headBase * 2 + head.length; i++) {
    const coat = body[Math.floor(i / 2)];
    const face = head[i - headBase * 2];
    let slice = coat || face;
    if (coat && face) {
      slice = document.createElement("canvas");
      slice.width = face.width;
      slice.height = face.height;
      const ctx = slice.getContext("2d");
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(coat, 0, 0, face.width, face.height);
      ctx.drawImage(face, 0, 0);
    }
    slices.push(slice);
  }
  const stack = { width: WIDTH, depth: DEPTH, height: (slices.length + 1) * 0.5, worldScale: 0.5, layerHeight: 0.5, slices };
  stacks.set(key, stack);
  return stack;
}
