import * as THREE from "../third-party/three-r160/three.module.min.js";
import { createPortrait } from "./little-portrait.js";

// Four columns of seated views, gestures, getting up, walking and using the props.
const WIDTH = 448, HEIGHT = 504, ROWS = 6;
const SIT = 0, THREE_QUARTER = 1, PROFILE = 2, REAR = 3;
const HALF_WAVE = 4, WAVE = 5, READ = 6, PUSH_UP = 7, CROUCH = 8, RISING = 9;
const WALK = 10, CUP_LOW = 14, SIP = 19, GAME = 20;
const UNIT = 2.59 / 480;
const smooth = THREE.MathUtils.smoothstep;

function characterGeometry(height = HEIGHT, width = WIDTH) {
  const geometry = new THREE.PlaneGeometry(width * UNIT, height * UNIT, 64, 100);
  // All cels share a foot pivot six pixels above the bottom of the cell.
  geometry.translate(0, (height / 2 - 6) * UNIT, 0);
  const uv = geometry.attributes.uv;
  const inhale = new Float32Array(uv.count * 3);
  for (let i = 0; i < uv.count; i++) {
    const x = uv.getX(i) * width - (width - WIDTH) / 2,
      y = (1 - uv.getY(i)) * height + HEIGHT - height;
    // Lift the head as one piece. The jacket opens at the ribs and settles at the belt.
    const upperBody = 1 - smooth(y, 315, 415);
    const chest = smooth(y, 280, 307) * (1 - smooth(y, 325, 385));
    const side = THREE.MathUtils.clamp((x - WIDTH / 2) / 48, -1, 1);
    inhale[i * 3] = side * 4.3 * chest * UNIT;
    inhale[i * 3 + 1] = (5.4 * upperBody + 4.5 * chest) * UNIT;
  }
  geometry.morphAttributes.position = [new THREE.BufferAttribute(inhale, 3)];
  geometry.morphTargetsRelative = true;
  return geometry;
}

// Normalize the three transition drawings to the head size in the seated and walking poses.
function addRiseMorphs(geometry) {
  const uv = geometry.attributes.uv;
  for (const [neckX, neckY, shrink] of [[237, 283, 0.105], [217, 241, 0.095], [220, 187, 0.08]]) {
    const delta = new Float32Array(uv.count * 3);
    for (let i = 0; i < uv.count; i++) {
      const dx = uv.getX(i) * WIDTH - neckX;
      const dy = (1 - uv.getY(i)) * HEIGHT - neckY;
      const weight = (1 - smooth(dy, -2, 27)) * (1 - smooth(Math.abs(dx), 57, 85));
      delta[3 * i] = -dx * UNIT * shrink * weight;
      delta[3 * i + 1] = dy * UNIT * shrink * weight;
    }
    geometry.morphAttributes.position.push(new THREE.BufferAttribute(delta, 3));
  }
}

// Color rendering, hit testing and camera framing all use the same painted silhouette.
function readInk(texture, columns, rows, border = 0) {
  const mask = document.createElement("canvas");
  mask.width = Math.ceil(texture.image.width / 2);
  mask.height = Math.ceil(texture.image.height / 2);
  const ctx = mask.getContext("2d");
  ctx.drawImage(texture.image, 0, 0, mask.width, mask.height);
  const rgba = ctx.getImageData(0, 0, mask.width, mask.height).data;
  const alpha = new Uint8Array(mask.width * mask.height);
  for (let i = 0; i < alpha.length; i++) alpha[i] = rgba[i * 4 + 3];
  const width = mask.width, w = width / columns, h = mask.height / rows, pad = border / 2;
  function start(cel) {
    return (Math.floor(cel / columns) * h + pad) * width + (cel % columns) * w + pad;
  }
  function sample(u, v, frame) {
    const x = Math.min(w - 2 * pad - 1, Math.floor(u * (w - 2 * pad)));
    const y = Math.min(h - 2 * pad - 1, Math.floor((1 - v) * (h - 2 * pad)));
    const pixel = y * width + x, first = Math.floor(frame), next = Math.ceil(frame);
    return THREE.MathUtils.lerp(alpha[start(first) + pixel], alpha[start(next) + pixel], frame - first);
  }
  function top(cel) {
    const first = start(cel);
    for (let y = 0; y < h - 2 * pad; y++) {
      for (let x = 0; x < w - 2 * pad; x++) {
        if (alpha[first + y * width + x] > 8) return 2 * y;
      }
    }
    return 0;
  }
  return { sample, top };
}

function pickInk(mesh, opacity, shown = () => true) {
  const candidates = [];
  mesh.raycast = function (ray, hits) {
    if (!this.visible || !shown()) return;
    candidates.length = 0;
    THREE.Mesh.prototype.raycast.call(this, ray, candidates);
    for (const hit of candidates) {
      if (opacity(hit.uv.x, hit.uv.y) > 30) hits.push(hit);
    }
  };
}

export async function createLittleDheeraj(camera) {
  const loader = new THREE.TextureLoader();
  const [atlas, portraitArt, greetingArt] = await Promise.all([
    loader.loadAsync(new URL("../img/notebook/dheeraj-meadow-poses.webp", import.meta.url).href),
    loader.loadAsync(new URL("../img/notebook/dheeraj-portrait.webp", import.meta.url).href).catch(() => null),
    loader.loadAsync(new URL("../img/notebook/dheeraj-greeting.webp", import.meta.url).href).catch(() => null),
  ]);
  atlas.colorSpace = THREE.SRGBColorSpace;
  atlas.repeat.set(1 / 4, 1 / ROWS);
  const material = new THREE.MeshBasicMaterial({
    map: atlas,
    transparent: true,
    alphaTest: 0.04,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
  const actionGeometry = characterGeometry();
  addRiseMorphs(actionGeometry);
  const sheet = new THREE.Mesh(actionGeometry, material);
  sheet.castShadow = true;
  const root = new THREE.Group();
  root.add(sheet);
  const cameraYaw = Math.atan2(camera.position.x, camera.position.z);
  let cel = SIT;
  const actionInk = readInk(atlas, 4, ROWS);
  pickInk(sheet, (u, v) => actionInk.sample(u, v, cel));
  const heightOf = (i) => (HEIGHT - 6 - actionInk.top(i)) * UNIT;
  const crowns = [PUSH_UP, CROUCH, RISING].map(heightOf);
  crowns.push(Math.max(...[WALK, WALK + 1, WALK + 2, WALK + 3].map(heightOf)));
  function standingHeight(amount) {
    // Begin making room for each taller drawing before its weight shift finishes.
    const step = amount < 0.34 ? 0 : amount < 0.68 ? 1 : 2;
    const t = (amount - step * 0.34) / (step === 2 ? 0.32 : 0.34);
    return THREE.MathUtils.lerp(crowns[step], crowns[step + 1], t);
  }
  const portrait = portraitArt && createPortrait(portraitArt, greetingArt, characterGeometry, readInk, pickInk);
  if (portrait) root.add(portrait.group);
  function pose(time, stride, walking, greeting, reduced, activity, standing, activityTime, recline = 0, wrist = 0) {
    const yaw = root.rotation.y - cameraYaw;
    // A shorter inhale, a longer exhale, then a moment at rest.
    const phase = (time + 0.15 * Math.sin(time * 0.57)) % 4.35;
    const breath = reduced ? 0 : smooth(phase, 0, 1.6) * (1 - smooth(phase, 1.6, 4.05));
    const angle = Math.atan2(Math.sin(yaw), Math.cos(yaw));
    const turn = Math.round(Math.abs(angle) / (Math.PI / 4));
    const resting = !walking && !activity && standing === 0;
    if (portrait) portrait.group.visible = resting && (greetingArt !== null || !greeting || turn > 0);
    sheet.visible = !portrait?.group.visible;
    if (portrait?.group.visible) {
      portrait.group.rotation.y = -yaw;
      const blink = !reduced && time % 4.9 > 4.75;
      portrait.pose(angle, recline, greeting, wrist, breath, blink);
      return;
    }
    const mirrored = angle < 0;
    let flip = false;
    if (walking) {
      cel = WALK + Math.floor(stride * 4 / (Math.PI * 2)) % 4;
      flip = mirrored;
    } else if (standing > 0) {
      cel = standing < 0.34 ? PUSH_UP : standing < 0.68 ? CROUCH : RISING;
    } else if (activity === "library") {
      cel = READ;
    } else if (activity === "coffee") {
      const t = activityTime % 6;
      const lift = smooth(t, 0.65, 1.65) * (1 - smooth(t, 2.9, 4.0));
      cel = reduced ? SIP : CUP_LOW + Math.round(lift * (SIP - CUP_LOW));
    } else if (activity === "game") {
      cel = GAME + (reduced ? 0 : Math.floor(activityTime * 2.2) % 2);
    } else if (turn === 0 && greeting > 0.12) {
      cel = greeting > 0.58 ? WAVE : HALF_WAVE;
    } else {
      cel = [SIT, THREE_QUARTER, PROFILE, REAR, REAR][turn];
      flip = mirrored && turn > 0 && turn < 4;
    }
    atlas.offset.set((cel % 4) / 4, (ROWS - 1 - Math.floor(cel / 4)) / ROWS);
    for (let i = 0; i < 3; i++) sheet.morphTargetInfluences[i + 1] = Number(cel === PUSH_UP + i);
    sheet.rotation.y = -yaw;
    sheet.scale.x = flip ? -1 : 1;
    // Keep the breath small while his hands steady a book, cup or console.
    sheet.morphTargetInfluences[0] = walking || standing > 0 ? 0 : breath * (activity ? 0.28 : 1);
  }
  pose(0, 0, false, 0, true, null, 0, 0);
  return { root, pose, standingHeight };
}
