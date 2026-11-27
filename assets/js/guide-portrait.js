// Carve the original drawing into horizontal slices. Along a ray from the
// front camera the source pixel stays fixed, so a curl or a spectacle rim
// keeps its drawn shape across adjacent slices.
const portrait = new Image();
portrait.src = new URL("../img/notebook/dheeraj-sprite.webp", import.meta.url).href;
await portrait.decode();
const source = document.createElement("canvas");
source.width = portrait.naturalWidth;
source.height = portrait.naturalHeight;
const sourceCtx = source.getContext("2d");
sourceCtx.drawImage(portrait, 0, 0);
const pixels = sourceCtx.getImageData(0, 0, source.width, source.height).data;

export const headBase = 41;
const top = 78;
const heads = new Map();
const inks = new Uint32Array(pixels.buffer);
const at = (x, y) => (y * source.width + x) * 4;
const bump = (v) => Math.max(0, 1 - v * v);

// The lapels, shirt buttons and stitching use the same drawing as the face.
export function jacketInk(x, z) {
  const px = Math.round(34 + x * 1.48);
  const py = Math.round(62 + (42 - z) * 1.98);
  const i = at(px, py);
  if (pixels[i + 3] < 160 || (pixels[i] > 104 && pixels[i] > pixels[i + 1] * 1.15)) return 0;
  return inks[i / 4];
}

export function portraitSlices(width, depth, blinking) {
  if (heads.has(blinking)) return heads.get(blinking);
  const layers = [];
  for (let z = headBase; z < top; z += 0.5) {
    const layer = document.createElement("canvas");
    layer.width = width * 2;
    layer.height = depth * 2;
    const ctx = layer.getContext("2d");
    const image = ctx.createImageData(layer.width, layer.height);
    for (let row = 0; row < layer.height; row++) {
      const y = (row + 0.5) / 2 - depth / 2;
      const py = Math.round(58 + ((45 - z) * 0.91 + (y - 6) * 0.5) * 1.93);
      if (py < 1 || py > 58) continue;
      for (let col = 0; col < layer.width; col++) {
        const x = (col + 0.5) / 2 - width / 2;
        const px = Math.round(33 + x * 1.93);
        if (px < 0 || px > 65 || (py >= 49 && px >= 52) || (py >= 56 && (px < 26 || px > 40))) continue;
        let ink = at(px, py);
        const dest = (row * layer.width + col) * 4;
        // The ear sits behind the fringe and catches the light in profile.
        const earX = (Math.abs(x) - 13.1) / 3.3, earY = (y - 1.2) / 2.35, earZ = (z - 55) / 3.45;
        if (earX > 0 && earX * earX + earY * earY + earZ * earZ < 1) {
          const ear = Math.abs(earY) < 0.53 && Math.abs(earZ) < 0.54 ? at(34, 45) : at(26, 54);
          image.data.set(pixels.subarray(ear, ear + 4), dest);
          continue;
        }
        if (pixels[ink + 3] < 160) continue;
        const u = (px - 33) / 32;
        const v = (py - 27) / 32;
        const bulge = 10.8 * Math.sqrt(Math.max(0.045, 1 - u * u - v * v));
        const nose = 3.15 * bump((px - 33) / 4.5) * bump((py - 41) / 5);
        // The camera looks down onto the crown. Shift the depth of each
        // row back at the crown and forward at the chin to keep the skull
        // upright when the visitor turns to a side view.
        const center = -1.8 + (py - 26) * 0.17;
        const hairDepth = py < 24 || (Math.abs(u) > 0.69 && py < 43)
          ? Math.min(1.3, pixels[ink] / 64) : 0;
        const front = center + bulge + nose + hairDepth;
        const back = center - bulge * 1.34 - hairDepth;
        if (y > front || y < back) continue;

        const eye = px < 33 ? 26 : 40;
        const dx = px - eye;
        // Close the eyelids inside the glasses, leaving the rims untouched.
        if (blinking && Math.abs(dx) <= 3 && py >= 35 && py <= 39) {
          const lid = py === (Math.abs(dx) >= 3 ? 37 : 38);
          ink = lid ? at(26, 36) : at(px, 40);
        }
        const faceFront = (y - center) / bulge;
        let shade = 1;
        if (faceFront < 0.48) {
          // Wrap a strip of the original curls around the nape and temples.
          // Hair covers the rear of the head down to the collar.
          const longitude = Math.atan2(x, y - center);
          const hairX = 18 + ((Math.round(longitude * 10) + 70) % 30);
          const hairY = 9 + ((py + Math.round(2 * Math.cos(longitude * 3))) % 14);
          const nape = 49 + Math.round(3 * Math.cos(longitude * 2));
          if (py < nape || faceFront < -0.12) {
            ink = at(hairX, hairY);
            shade = 0.72 + 0.17 * (1 - u) + 0.12 * (1 - py / 58);
          } else {
            ink = at(32, 46);
            shade = 0.84;
          }
        }
        // Part the side curls over the ear. The cheek and glasses arm
        // continue around the side even where the front drawing shows hair.
        const cheek = y > 0.7 && faceFront < 0.62 && y < front - 2 && Math.abs(x) > 8 && z < 60 + Math.min(2.5, y * 0.55);
        if (cheek) {
          if (Math.abs(x) > 12.1 && z < 59.5) continue;
          const glassesArm = Math.abs(z - (57.8 + y * 0.32)) < 0.55 && y < 7;
          ink = glassesArm ? at(17, 35) : at(30, 46);
          shade = 0.8 + Math.min(0.17, y * 0.025);
        }
        image.data[dest] = pixels[ink] * shade;
        image.data[dest + 1] = pixels[ink + 1] * shade;
        image.data[dest + 2] = pixels[ink + 2] * shade;
        image.data[dest + 3] = 255;
      }
    }
    ctx.putImageData(image, 0, 0);
    layers.push(layer);
  }
  heads.set(blinking, layers);
  return layers;
}
