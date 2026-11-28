import * as THREE from "../third-party/three-r160/three.module.min.js";

const COLS = 8, ROWS = 9, WIDTH = 496, HEIGHT = 340, BORDER = 4;
const CELL_WIDTH = WIDTH + 2 * BORDER, CELL_HEIGHT = HEIGHT + 2 * BORDER;
const LAST_RECLINE = 63, LIDS = 67;
const VIEWS = [0, 68, 69, 70, 70];
// The last tile holds eight registered mouth drawings in a strip with a four-pixel gutter.
const SMILE_TILE = 71, SMILE_KEYS = 8, SMILE_STRIDE = 60;
const SMILE_X = 208, SMILE_Y = 88, SMILE_WIDTH = 54, SMILE_HEIGHT = 38;

// The greeting frames are registered to the same shoulder, ground and camera as the portrait.
// Store only the rectangle that changes; each frame paints the sleeve, elbow, wrist and hand together.
const WAVE_COLS = 8, WAVE_ROWS = 10, WAVE_WIDTH = 200, WAVE_HEIGHT = 266;
const LIFT_END = 48, SWEEP = 31;
const waveRect = new THREE.Vector4((24 + 231) / WIDTH, 1 - 319 / HEIGHT, WAVE_WIDTH / WIDTH, WAVE_HEIGHT / HEIGHT);
const waveTile = new THREE.Vector4(
  BORDER / (WAVE_WIDTH + 2 * BORDER), BORDER / (WAVE_HEIGHT + 2 * BORDER),
  WAVE_WIDTH / (WAVE_WIDTH + 2 * BORDER), WAVE_HEIGHT / (WAVE_HEIGHT + 2 * BORDER),
);

// Sample the same ink and transparency in the illustration and its shadow.
function paintFrames(material, uniforms) {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace("#include <uv_pars_vertex>", `#include <uv_pars_vertex>
        varying vec2 vPortraitUv;`)
      .replace("#include <uv_vertex>", `#include <uv_vertex>
        vPortraitUv = uv;`);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <map_pars_fragment>", `#include <map_pars_fragment>
        uniform vec2 nextTile;
        uniform float tileMix;
        uniform sampler2D waveMap;
        uniform vec4 waveTile;
        uniform vec4 waveRect;
        uniform float waveFrame;
        uniform float smile;
        uniform bool blinking;
        varying vec2 vPortraitUv;

        vec4 waveInk(float cel, vec2 uv) {
          vec2 tile = vec2(mod(cel, ${WAVE_COLS}.0), ${WAVE_ROWS - 1}.0 - floor(cel / ${WAVE_COLS}.0));
          return texture2D(waveMap, (tile + waveTile.xy + uv * waveTile.zw) / vec2(${WAVE_COLS}.0, ${WAVE_ROWS}.0));
        }
        vec4 smileInk(float key, vec2 pixel) {
          vec2 p = vec2(${(SMILE_TILE % COLS) * CELL_WIDTH + 2 * BORDER}.0 + key * ${SMILE_STRIDE}.0, ${Math.floor(SMILE_TILE / COLS) * CELL_HEIGHT + 2 * BORDER}.0) + pixel;
          return texture2D(map, vec2(p.x / ${COLS * CELL_WIDTH}.0, 1.0 - p.y / ${ROWS * CELL_HEIGHT}.0));
        }
        vec4 mixInk(vec4 a, vec4 b, float t) {
          float coverage = mix(a.a, b.a, t);
          return vec4(mix(a.rgb * a.a, b.rgb * b.a, t) / max(coverage, 0.00001), coverage);
        }`)
      .replace("#include <map_fragment>", `
        vec4 ink = texture2D(map, vMapUv);
        vec2 vWaveUv = (vPortraitUv - waveRect.xy) / waveRect.zw;
        if (waveFrame >= 0.0 && all(greaterThanEqual(vWaveUv, vec2(0.0))) && all(lessThanEqual(vWaveUv, vec2(1.0)))) {
          vec2 pixel = vWaveUv * vec2(${WAVE_WIDTH}.0, ${WAVE_HEIGHT}.0);
          vec2 edge = min(pixel, vec2(${WAVE_WIDTH}.0, ${WAVE_HEIGHT}.0) - pixel);
          float cover = smoothstep(0.0, 3.0, min(edge.x, edge.y));
          vec4 arm = mixInk(waveInk(floor(waveFrame), vWaveUv), waveInk(ceil(waveFrame), vWaveUv), fract(waveFrame));
          ink = mixInk(ink, arm, cover);
        } else if (tileMix > 0.0) {
          ink = mixInk(ink, texture2D(map, vMapUv + nextTile), tileMix);
        }
        if (smile > 0.0) {
          vec2 mouth = vec2(vPortraitUv.x * ${WIDTH}.0 - ${SMILE_X}.0, (1.0 - vPortraitUv.y) * ${HEIGHT}.0 - ${SMILE_Y}.0);
          if (all(greaterThanEqual(mouth, vec2(0.0))) && all(lessThan(mouth, vec2(${SMILE_WIDTH}.0, ${SMILE_HEIGHT}.0)))) {
            float key = smile * ${SMILE_KEYS - 1}.0;
            vec4 lips = mixInk(smileInk(floor(key), mouth), smileInk(ceil(key), mouth), fract(key));
            ink.rgb = mix(ink.rgb, lips.rgb, lips.a);
          }
        }
        if (blinking) {
          vec4 lids = texture2D(map, vMapUv + vec2(${(LIDS % COLS) / COLS}, ${-Math.floor(LIDS / COLS) / ROWS}));
          ink.rgb = mix(ink.rgb, lids.rgb, lids.a);
        }
        diffuseColor *= ink;`);
  };
}

export function createPortrait(texture, greetingArt, makeGeometry, readInk, pickInk) {
  const portraitInk = readInk(texture, COLS, ROWS, BORDER);
  const greetingInk = greetingArt && readInk(greetingArt, WAVE_COLS, WAVE_ROWS, BORDER);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.repeat.set(WIDTH / (COLS * CELL_WIDTH), HEIGHT / (ROWS * CELL_HEIGHT));
  if (greetingArt) greetingArt.colorSpace = THREE.SRGBColorSpace;
  const group = new THREE.Group();
  const material = new THREE.MeshBasicMaterial({
    map: texture, transparent: true, alphaTest: 0.04, side: THREE.DoubleSide, toneMapped: false,
  });
  const body = new THREE.Mesh(makeGeometry(HEIGHT, WIDTH), material);
  const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: texture, alphaTest: material.alphaTest });
  const uniforms = {
    nextTile: { value: new THREE.Vector2() }, tileMix: { value: 0 },
    waveMap: { value: greetingArt || texture }, waveFrame: { value: -1 },
    waveRect: { value: waveRect }, waveTile: { value: waveTile }, blinking: { value: false }, smile: { value: 0 },
  };
  paintFrames(material, uniforms);
  paintFrames(depth, uniforms);
  body.customDepthMaterial = depth;
  body.castShadow = true;
  group.add(body);
  let frame = 0;
  pickInk(body, (u, v) => {
    if (uniforms.waveFrame.value >= 0) {
      const x = (u - waveRect.x) / waveRect.z, y = (v - waveRect.y) / waveRect.w;
      if (x >= 0 && x <= 1 && y >= 0 && y <= 1) return greetingInk.sample(x, y, uniforms.waveFrame.value);
    }
    return portraitInk.sample(u, v, frame);
  }, () => group.visible);

  function pose(yaw, recline, greeting, wrist, breath, blink) {
    const view = Math.round(Math.abs(yaw) / (Math.PI / 4));
    const frontal = view === 0 && recline === 0;
    frame = recline > 0 ? THREE.MathUtils.clamp(recline, 0, 1) * LAST_RECLINE : VIEWS[view];
    const first = Math.floor(frame), next = Math.ceil(frame);
    texture.offset.set(
      (first % COLS + BORDER / CELL_WIDTH) / COLS,
      1 - (Math.floor(first / COLS) + 1 - BORDER / CELL_HEIGHT) / ROWS,
    );
    uniforms.nextTile.value.set((next % COLS - first % COLS) / COLS, (Math.floor(first / COLS) - Math.floor(next / COLS)) / ROWS);
    uniforms.tileMix.value = frame - first;
    uniforms.blinking.value = frontal && blink;
    const lift = greeting * (1 - THREE.MathUtils.smoothstep(Math.abs(yaw), 0.13, Math.PI / 8));
    uniforms.smile.value = frontal ? THREE.MathUtils.smoothstep(lift, 0.05, 0.98) : 0;
    const rock = wrist * THREE.MathUtils.smoothstep(lift, 0.65, 1);
    uniforms.waveFrame.value = frontal && greetingArt && lift > 0 ? lift * LIFT_END + rock * SWEEP : -1;
    body.morphTargetInfluences[0] = 0.34 * breath * (1 - THREE.MathUtils.smoothstep(recline, 0, 0.075));
    body.scale.x = !recline && yaw < 0 && view > 0 && view < 4 ? -1 : 1;
  }
  return { group, pose };
}
