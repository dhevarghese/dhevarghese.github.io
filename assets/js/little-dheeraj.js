import * as THREE from "../third-party/three-r160/three.module.min.js";

// Four columns of seated views, gestures, getting up, walking and using the props.
const WIDTH = 448, HEIGHT = 504, ROWS = 5;
const SIT = 0, THREE_QUARTER = 1, PROFILE = 2, REAR = 3;
const HALF_WAVE = 4, WAVE = 5, READ = 6, PUSH_UP = 7, CROUCH = 8, RISING = 9;
const WALK = 10, CUP_LOW = 14, CUP_LIFT = 15, SIP = 16, GAME = 17;
const UNIT = 2.59 / 480;
const smooth = THREE.MathUtils.smoothstep;

function celCanvas(image, cel) {
  const canvas = document.createElement("canvas");
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const ctx = canvas.getContext("2d");
  ctx.drawImage(image, (cel % 4) * WIDTH, Math.floor(cel / 4) * HEIGHT, WIDTH, HEIGHT, 0, 0, WIDTH, HEIGHT);
  return canvas;
}

function prepareBlink(image, cel) {
  const canvas = celCanvas(image, cel);
  const ctx = canvas.getContext("2d");
  // Close just the eyes, retaining the inked rims, brow and nose bridge.
  for (const [x, y] of [
    [197, 250],
    [221, 248],
  ]) {
    const [r, g, b] = ctx.getImageData(x, y + 5, 1, 1).data;
    ctx.fillStyle = `rgb(${r},${g},${b})`;
    ctx.beginPath();
    ctx.ellipse(x, y, 7.4, 4.5, -0.03, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#5f4230";
    ctx.lineWidth = 1.35;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(x - 6, y);
    ctx.quadraticCurveTo(x, y + 3.8, x + 6, y - 0.5);
    ctx.stroke();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

// Cut the inked palm from the raised-hand cel along the gap beside the curls
// and the edge of the sleeve. Its only contact with the forearm is at the wrist.
function prepareWave(image, closedEyes) {
  const base = celCanvas(image, WAVE);
  const hand = document.createElement("canvas");
  hand.width = 62;
  hand.height = 60;
  const left = 243, top = 252, wristX = 281, wristY = 307;
  const outline = new Path2D("M260 253 H302 V310 H273 L269 305 L263 300 L258 295 L255 291 L246 288 V279 L252 275 L255 263 Z");
  const handCtx = hand.getContext("2d");
  handCtx.translate(-left, -top);
  handCtx.clip(outline);
  handCtx.drawImage(base, 0, 0);

  const baseCtx = base.getContext("2d");
  baseCtx.save();
  baseCtx.clip(outline);
  // Leave a short overlap at the wrist so the paper cutout stays attached.
  baseCtx.clearRect(left, top, hand.width, wristY - top);
  baseCtx.restore();

  const frame = document.createElement("canvas");
  frame.width = WIDTH;
  frame.height = HEIGHT;
  const ctx = frame.getContext("2d");
  const texture = new THREE.CanvasTexture(frame);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.generateMipmaps = false;
  texture.minFilter = THREE.LinearFilter;
  return (angle, blink) => {
    ctx.clearRect(0, 0, WIDTH, HEIGHT);
    ctx.drawImage(base, 0, 0);
    if (blink) ctx.drawImage(closedEyes, 183, 239, 54, 21, 183, 239, 54, 21);
    ctx.save();
    ctx.translate(wristX, wristY);
    ctx.rotate(angle);
    ctx.drawImage(hand, left - wristX, top - wristY);
    ctx.restore();
    texture.needsUpdate = true;
    return texture;
  };
}

function characterGeometry() {
  const geometry = new THREE.PlaneGeometry(WIDTH * UNIT, HEIGHT * UNIT, 64, 100);
  // All cels share a foot pivot six pixels above the bottom of the cell.
  geometry.translate(0, (HEIGHT / 2 - 6) * UNIT, 0);
  const uv = geometry.attributes.uv;
  const inhale = new Float32Array(uv.count * 3);
  const smile = new Float32Array(uv.count * 3);
  for (let i = 0; i < uv.count; i++) {
    const x = uv.getX(i) * WIDTH,
      y = (1 - uv.getY(i)) * HEIGHT;
    // Lift the head as one piece. The jacket opens at the ribs and settles at the belt.
    const upperBody = 1 - smooth(y, 315, 415);
    const chest = smooth(y, 280, 307) * (1 - smooth(y, 325, 385));
    const side = THREE.MathUtils.clamp((x - WIDTH / 2) / 48, -1, 1);
    inhale[i * 3] = side * 4.3 * chest * UNIT;
    inhale[i * 3 + 1] = (5.4 * upperBody + 4.5 * chest) * UNIT;

    // The three frontal drawings share a closed mouth. Lift its corners
    // through the greeting while keeping the nose, eyes and chin registered.
    const lipX = x - 209;
    const corner = Math.exp(-(((Math.abs(lipX) - 10.5) / 6) ** 2 + ((y - 271) / 7) ** 2));
    smile[i * 3] = Math.sign(lipX) * 1.5 * corner * UNIT;
    smile[i * 3 + 1] = 3.2 * corner * UNIT;
  }
  geometry.morphAttributes.position = [inhale, smile].map((offsets) => new THREE.BufferAttribute(offsets, 3));
  geometry.morphTargetsRelative = true;
  return geometry;
}

export async function createLittleDheeraj(camera) {
  const atlas = await new THREE.TextureLoader().loadAsync(
    new URL("../img/notebook/dheeraj-meadow-poses.webp", import.meta.url).href,
  );
  atlas.colorSpace = THREE.SRGBColorSpace;
  atlas.repeat.set(1 / 4, 1 / ROWS);
  const image = atlas.image;
  const closed = new Map([WAVE, HALF_WAVE, SIT].map((cel) => [cel, prepareBlink(image, cel)]));
  const wave = prepareWave(image, closed.get(WAVE).image);
  const mask = document.createElement("canvas");
  mask.width = image.width;
  mask.height = image.height;
  const ctx = mask.getContext("2d");
  ctx.drawImage(image, 0, 0);
  const rgba = ctx.getImageData(0, 0, mask.width, mask.height).data;
  const alpha = new Uint8Array(mask.width * mask.height);
  for (let i = 0; i < alpha.length; i++) alpha[i] = rgba[i * 4 + 3];

  const material = new THREE.MeshBasicMaterial({
    map: atlas,
    transparent: true,
    alphaTest: 0.04,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
  const sheet = new THREE.Mesh(characterGeometry(), material);
  sheet.castShadow = true;
  const root = new THREE.Group();
  root.add(sheet);
  const cameraYaw = Math.atan2(camera.position.x, camera.position.z);
  let cel = SIT;
  // The gap under the waving arm and the margins around the walking feet
  // belong to the meadow. Let rays through them reach the objects behind.
  const candidates = [];
  sheet.raycast = function (ray, hits) {
    candidates.length = 0;
    THREE.Mesh.prototype.raycast.call(this, ray, candidates);
    for (const hit of candidates) {
      const x = (cel % 4) * WIDTH + Math.min(WIDTH - 1, Math.floor(hit.uv.x * WIDTH));
      const y = Math.floor(cel / 4) * HEIGHT + Math.min(HEIGHT - 1, Math.floor((1 - hit.uv.y) * HEIGHT));
      if (alpha[y * image.width + x] > 30) hits.push(hit);
    }
  };
  function pose(time, stride, walking, greeting, reduced, activity, standing, activityTime) {
    const yaw = root.rotation.y - cameraYaw;
    const angle = Math.atan2(Math.sin(yaw), Math.cos(yaw));
    const turn = Math.round(Math.abs(angle) / (Math.PI / 4));
    const mirrored = angle < 0;
    let flip = false;
    if (walking) {
      cel = WALK + Math.floor(stride * 4 / (Math.PI * 2)) % 4;
      flip = mirrored;
    } else if (standing > 0.05) {
      cel = standing < 0.34 ? PUSH_UP : standing < 0.68 ? CROUCH : RISING;
    } else if (activity === "library") {
      cel = READ;
    } else if (activity === "coffee") {
      const t = activityTime % 5.6;
      cel = reduced || (t >= 1.20 && t < 2.60) ? SIP : (t >= 0.80 && t < 3.00) ? CUP_LIFT : CUP_LOW;
    } else if (activity === "game") {
      const beat = Math.floor(activityTime * 3.2) % 4;
      cel = GAME + (reduced ? 0 : [0, 1, 0, 2][beat]);
    } else if (turn === 0 && greeting > 0.12) {
      cel = greeting > 0.58 ? WAVE : HALF_WAVE;
    } else {
      cel = [SIT, THREE_QUARTER, PROFILE, REAR, REAR][turn];
      flip = mirrored && turn > 0 && turn < 4;
    }
    atlas.offset.set((cel % 4) / 4, (ROWS - 1 - Math.floor(cel / 4)) / ROWS);
    const frontal = closed.has(cel);
    const blink = !reduced && time % 4.9 > 4.75 && frontal;
    if (cel === WAVE && !reduced) {
      const angle = (0.05 + 0.105 * Math.sin(time * 8)) * greeting;
      material.map = wave(angle, blink);
    } else {
      material.map = blink ? closed.get(cel) : atlas;
    }
    sheet.rotation.y = -yaw;
    sheet.scale.x = flip ? -1 : 1;
    // A shorter inhale, a longer exhale, then a moment at rest.
    const phase = (time + 0.15 * Math.sin(time * 0.57)) % 4.35;
    const breath = smooth(phase, 0, 1.6) * (1 - smooth(phase, 1.6, 4.05));
    sheet.morphTargetInfluences[0] = reduced || walking || standing > 0.05 ? 0 : breath;
    sheet.morphTargetInfluences[1] = frontal ? greeting : 0;
  }
  pose(0, 0, false, 0, true, null, 0, 0);
  return { root, pose };
}
