import * as THREE from "../third-party/three-r160/three.module.min.js";

const TAU = Math.PI * 2;
const vec = (x, y, z) => new THREE.Vector3(x, y, z);
const pick = (items, random) => items[Math.floor(random() * items.length)];
const spring = { x: 0.74, z: -2.13, w: 2.47, d: 1.54 };
const waterDistance = (x, z) => ((x - spring.x) / spring.w) ** 2 + ((z - spring.z) / spring.d) ** 2;
const trailZ = (x) => 1.5 + 0.54 * Math.sin(x * 0.86 + 0.5) - 0.19 * x;

function randomSource() {
  let seed = 1938461;
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function surface(positions, colors) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  return geometry;
}

// Continuous rings give both the living trees and the pale mineral arches a hand-hewn profile.
function makeStems() {
  const positions = [],
    colors = [];
  const edge = vec(0, 0, 0),
    around = vec(0, 0, 0),
    across = vec(0, 0, 0);
  const tint = new THREE.Color();
  const reference = vec(0, 0, 1);
  return {
    add(points, radii, palette, sides = 7) {
      const rings = points.map((point, i) => {
        edge.subVectors(points[Math.min(i + 1, points.length - 1)], points[Math.max(0, i - 1)]).normalize();
        around.crossVectors(edge, reference);
        if (around.lengthSq() < 0.01) around.crossVectors(edge, vec(0, 1, 0));
        around.normalize();
        across.crossVectors(edge, around).normalize();
        return Array.from({ length: sides }, (_, k) => {
          const angle = ((k + 0.21) / sides) * TAU;
          return point
            .clone()
            .addScaledVector(around, radii[i] * Math.cos(angle))
            .addScaledVector(across, radii[i] * Math.sin(angle));
        });
      });
      for (let j = 1; j < rings.length; j++) {
        for (let k = 0; k < sides; k++) {
          const next = (k + 1) % sides;
          tint.set(palette[k % palette.length]);
          for (const p of [
            rings[j - 1][k],
            rings[j - 1][next],
            rings[j][next],
            rings[j - 1][k],
            rings[j][next],
            rings[j][k],
          ]) {
            positions.push(p.x, p.y, p.z);
            colors.push(tint.r, tint.g, tint.b);
          }
        }
      }
    },
    geometry: () => surface(positions, colors),
  };
}

function leafBlade() {
  // The spine is raised above the folded edges, including at the hooked tip.
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(
      [
        0, 0, 0, -0.12, 0.43, 0.13, 0, 0.49, 0.17, 0, 0, 0, 0, 0.49, 0.17, 0.12, 0.43, 0.13, -0.12, 0.43, 0.13, 0, 0.91,
        0.65, 0, 0.49, 0.17, 0, 0.49, 0.17, 0, 0.91, 0.65, 0.12, 0.43, 0.13,
      ],
      3
    )
  );
  geometry.computeVertexNormals();
  return geometry;
}

function groundPatch(random) {
  const positions = [],
    colors = [],
    rows = [];
  const turf = [0x38564b, 0x354b46, 0x304a40, 0x455644, 0x465749];
  const loam = [0x826554, 0x8c6d57, 0x8f725b, 0x796252, 0x856b58];
  const outer = [0x2c3840, 0x333744, 0x353e44];
  const color = new THREE.Color();
  for (let z = -20; z <= 14; z++) {
    const row = [];
    for (let x = -24; x <= 24; x++) {
      row.push(vec((x + random() * 0.45) * 0.71, -0.045 + random() * 0.016, (z + random() * 0.45) * 0.71));
    }
    rows.push(row);
  }
  function triangle(a, b, c) {
    const x = (a.x + b.x + c.x) / 3,
      z = (a.z + b.z + c.z) / 3;
    const pathDistance = Math.abs(z - trailZ(x));
    const inOpening = Math.hypot(x * 0.85, z + 0.7) < 6.2;
    const pathWeight = 1 - THREE.MathUtils.smoothstep(pathDistance, 0.59, 1.3);
    color
      .set(pick(inOpening ? turf : outer, random))
      .lerp(new THREE.Color(pick(loam, random)), pathWeight * (inOpening ? 1 : 0.45));
    for (const p of [a, b, c]) {
      positions.push(p.x, p.y, p.z);
      colors.push(color.r, color.g, color.b);
    }
  }
  for (let j = 1; j < rows.length; j++)
    for (let i = 1; i < rows[j].length; i++) {
      const a = rows[j - 1][i - 1],
        b = rows[j - 1][i],
        c = rows[j][i - 1],
        d = rows[j][i];
      triangle(a, c, b);
      triangle(b, c, d);
    }
  return surface(positions, colors);
}

function haloTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 64;
  const context = canvas.getContext("2d");
  const gradient = context.createRadialGradient(32, 32, 0, 32, 32, 32);
  for (const [radius, opacity] of [
    [0, 0.82],
    [0.16, 0.48],
    [0.43, 0.15],
    [1, 0],
  ]) {
    gradient.addColorStop(radius, `rgba(255,255,255,${opacity})`);
  }
  context.fillStyle = gradient;
  context.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(canvas);
}

export function createForest(scene) {
  const random = randomSource();
  const range = (lo, hi) => lo + (hi - lo) * random();
  const root = new THREE.Group();
  root.name = "Lantern grove";
  scene.add(root);
  scene.background = new THREE.Color(0x241e3b);
  scene.fog = new THREE.FogExp2(0x30283e, 0.043);

  const matte = new THREE.MeshStandardMaterial({ roughness: 0.94, flatShading: true });
  const vegetation = matte.clone();
  vegetation.side = THREE.DoubleSide;
  const painted = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.96, flatShading: true });
  const glow = new THREE.MeshBasicMaterial();
  const shapes = {
    pebble: new THREE.DodecahedronGeometry(1),
    crown: new THREE.IcosahedronGeometry(1, 0),
    blade: leafBlade(),
    box: new THREE.BoxGeometry(1, 1, 1),
    disk: new THREE.CylinderGeometry(1, 1, 1, 12),
    roof: new THREE.ConeGeometry(1, 1, 4),
    jewel: new THREE.OctahedronGeometry(1),
    lamp: new THREE.CylinderGeometry(0.79, 1, 1, 6),
  };
  const batches = new Map();
  const pose = new THREE.Object3D(),
    shade = new THREE.Color();
  function piece(shape, x, y, z, sx, sy, sz, color, turn = 0, tilt = 0, roll = 0, luminous = false) {
    const key = shape + (luminous ? "Light" : "");
    if (!batches.has(key)) batches.set(key, { shape, luminous, matrices: [], colors: [] });
    pose.position.set(x, y, z);
    pose.rotation.set(tilt, turn, roll, "YXZ");
    pose.scale.set(sx, sy, sz);
    pose.updateMatrix();
    const batch = batches.get(key);
    batch.matrices.push(pose.matrix.clone());
    batch.colors.push(color);
  }
  const ground = new THREE.Mesh(groundPatch(random), painted);
  ground.receiveShadow = true;
  root.add(ground);
  const stems = makeStems();
  const impediments = [];
  const block = (x, z, radius) => impediments.push({ x, z, radius });
  const ivy = [0x5f7957, 0x638864, 0x719467, 0x536c59];
  const bark = [0x5d4143, 0x775545, 0x4a3540, 0x44313e, 0x503b45, 0x695048, 0x614446];
  const farBark = [0x493949, 0x514554, 0x403647, 0x493c51];
  const greens = [0x263f44, 0x264c50, 0x365a52, 0x335451, 0x3e6658];
  const fernColors = [0x42705e, 0x56856b, 0x397873, 0x61916f, 0x577d71];
  const moss = [0x748957, 0x819160, 0x596e52, 0x567862];
  const rock = [0x685c72, 0x696079, 0x575466, 0x817185, 0x525768];

  function tree(x, z, height, width, foreground = false) {
    const bottom = vec(x, -0.07, z);
    const lean = range(-0.5, 0.5),
      back = range(-0.3, 0.3);
    const fork = vec(x + lean, height * 0.58, z + back);
    const top = vec(x + lean * 1.5 - 0.14, height, z + back + 0.28);
    const palette = foreground ? bark : farBark;
    stems.add(
      [bottom, vec(x - 0.1, height * 0.18, z + 0.06), fork, top],
      [width * 1.35, width * 0.84, width * 0.59, width * 0.11],
      palette,
      8
    );
    block(x, z, width + 0.17);
    for (let k = 0; k < 5; k++) {
      const a = (k * TAU) / 5 + random() * 0.5,
        length = width * range(2.4, 3.8);
      stems.add(
        [
          vec(x, width * range(0.8, 1.9), z),
          vec(x + Math.cos(a) * length * 0.56, 0.18, z + Math.sin(a) * length * 0.56),
          vec(x + Math.cos(a + 0.2) * length, -0.035, z + Math.sin(a + 0.2) * length),
        ],
        [0.39 * width, 0.29 * width, 0.012],
        palette,
        5
      );
    }
    if (foreground) {
      // Climbing ivy follows the bark in opposite spirals, exposing the trunk between them.
      for (const start of [0.4, 3.55]) {
        const vine = [];
        for (let j = 0; j < 17; j++) {
          const t = j / 16,
            a = start + t * 3.7,
            r = width * (1.04 - t * 0.3);
          const position = vec(
            x + lean * t * 0.9 + Math.sin(a) * r,
            0.24 + t * height * 0.45,
            z + back * t + Math.cos(a) * r
          );
          vine.push(position);
          if (j % 4 !== 2) {
            const side = j % 2 ? 1 : -1;
            piece(
              "blade",
              position.x,
              position.y,
              position.z,
              0.32,
              0.17,
              0.15,
              ivy[j % 4],
              a + side * 1.0,
              0.92,
              -0.2 * side
            );
          }
        }
        stems.add(
          vine,
          vine.map((_, j) => 0.03 - j * 0.001),
          [0x665c4c, 0x606346, 0x576047],
          4
        );
      }
    }
    for (let k = 0; k < 5; k++) {
      const a = (k * TAU) / 5 + range(-0.23, 0.23),
        spread = height * range(0.2, 0.33);
      const end = vec(fork.x + Math.cos(a) * spread, height * range(0.77, 0.96), fork.z + Math.sin(a) * spread);
      const elbow = vec(
        fork.x + Math.cos(a) * spread * 0.48,
        fork.y + range(0.2, 0.7),
        fork.z + Math.sin(a) * spread * 0.48
      );
      stems.add([fork, elbow, end], [width * 0.42, width * 0.34, 0.075], palette, 6);
      for (let j = 0; j < 3; j++) {
        const l = range(0.75, 1.15) * height * 0.24;
        piece(
          "crown",
          end.x + range(-0.6, 0.6),
          end.y + range(-0.15, 0.35),
          end.z + range(-0.5, 0.5),
          l,
          l * 0.52,
          l * 0.82,
          pick(greens, random),
          range(0, TAU),
          range(-0.2, 0.2)
        );
      }
    }
  }
  // Leave the southern and southeastern sightlines open at the travel camera's eye height.
  for (let i = 0; i < 19; i++)
    tree(
      -13 + (i % 10) * 2.9 + range(-0.5, 0.5),
      -7.1 - Math.floor(i / 10) * 3.9 + range(-1, 1),
      range(5.2, 7.7),
      range(0.3, 0.7)
    );
  for (const [x, z, h, w] of [
    [-4.55, -1.15, 5.9, 0.65],
    [-6.2, -3.8, 5.4, 0.49],
    [3.72, -4.45, 6.0, 0.51],
    [5.84, -2.25, 5.8, 0.59],
    [-7.85, 2.75, 5.8, 0.65],
    [8.3, 0.25, 6.15, 0.74],
  ])
    tree(x, z, h, w, true);

  function stone(x, z, size, coated = true, y = 0, height = 0.61) {
    const twist = range(0, TAU),
      length = range(0.76, 1.12);
    piece(
      "pebble",
      x,
      y + size * 0.18,
      z,
      size,
      size * height,
      size * length,
      pick(rock, random),
      twist,
      range(-0.15, 0.15)
    );
    if (coated)
      piece(
        "pebble",
        x - size * 0.045,
        y + size * (height * 0.78 + 0.14),
        z,
        size * 0.86,
        size * 0.15,
        size * length * 0.82,
        pick(moss, random),
        twist
      );
  }
  function fan(x, z, size, y = 0, colors = fernColors) {
    const turns = Math.floor(range(5, 9));
    for (let i = 0; i < turns; i++) {
      const a = (TAU * i) / turns + range(-0.32, 0.32),
        h = size * range(0.56, 1.06);
      piece("blade", x, y, z, h * range(0.7, 1.24), h, h, pick(colors, random), a, range(-0.14, 0.52));
    }
  }
  function fern(x, z, size) {
    const palette = [0x407765, 0x4e8873, 0x78a780, 0x5d9474];
    for (let k = 0; k < 6; k++) {
      const a = (k * TAU) / 6 + range(-0.3, 0.3),
        h = size * range(0.72, 1.18),
        dx = Math.sin(a),
        dz = Math.cos(a);
      for (let j = 0; j < 5; j++) {
        const t = j / 5,
          d = (0.16 + t * 0.63) * h;
        const y = h * (0.11 + Math.sin(t * 2.3) * 0.37);
        for (const side of [-1, 1]) {
          const l = h * (0.34 - t * 0.23);
          piece("blade", x + dx * d, y, z + dz * d, l * 0.77, l * 0.56, l, palette[(k + j) % 4], a + side * 0.9, 0.52);
        }
      }
    }
  }
  for (let i = 0; i < 180; i++) {
    const x = range(-9, 9),
      z = range(-6.2, 6.2),
      away = Math.abs(z - trailZ(x));
    if (waterDistance(x, z) < 1.28 || away < 1.1 || (z > 3.3 && Math.abs(x) < 3 && random() < 0.55)) continue;
    const s = range(0.15, 0.49);
    if (i % 4 === 0) stone(x, z, s, random() < 0.78);
    else fan(x, z, s * 1.36);
  }
  for (const [x, z, s] of [
    [-2.7, -0.2, 0.88],
    [-3.8, 1.25, 0.78],
    [3.28, -0.39, 0.86],
    [4.18, -2.7, 0.68],
    [-2.7, 3.55, 0.82],
    [4.6, 3.7, 0.98],
    [-3.1, -3.7, 0.9],
    [1.0, -4.22, 0.86],
  ])
    fern(x, z, s);
  for (let i = 0; i < 145; i++) {
    const x = range(-7.9, 7.9),
      z = trailZ(x) + range(-0.93, 0.93),
      s = range(0.016, 0.077);
    piece(
      "pebble",
      x,
      0.006,
      z,
      s * 1.4,
      s * 0.26,
      s,
      pick([0xab957d, 0x776b66, 0x978775, 0x756558], random),
      range(0, TAU)
    );
  }

  // Patches of broad, nearly flush pavers follow the trail as it curls around the water.
  for (let i = 0; i < 29; i++) {
    const x = -6.4 + i * 0.46,
      z = trailZ(x) + 0.25 * Math.cos(i * 1.9);
    if (Math.abs(x) < 0.55 || i % 7 > 4) continue;
    const yaw = range(-0.6, 0.6),
      s = range(0.13, 0.21);
    piece("pebble", x, -0.003, z, s * 1.45, 0.038, s, pick([0x9e8778, 0xa79582, 0xb19b84], random), yaw);
    piece("pebble", x - 0.12, -0.005, z + 0.22, s * 0.74, 0.022, s * 0.67, 0x917f73, yaw - 0.2);
  }

  // Layered facets in the spring shift from blue-green at its rim to jade under the flower.
  const { x: cx, z: cz, w, d } = spring;
  const basinPos = [],
    basinColors = [],
    rings = [];
  const shore = Array.from({ length: 54 }, () => range(0.97, 1.035));
  const ringColors = [0x54d6af, 0x36bdab, 0x218f91, 0x175e70, 0x234958];
  for (let j = 0; j < 5; j++) {
    const r = [0, 0.22, 0.48, 0.78, 1][j];
    rings.push(
      shore.map((dist, i) =>
        vec(
          cx + Math.cos((i * TAU) / shore.length) * w * r * dist,
          0.014,
          cz + Math.sin((i * TAU) / shore.length) * d * r * dist
        )
      )
    );
    if (!j) continue;
    for (let i = 0; i < shore.length; i++) {
      const n = (i + 1) % shore.length,
        previous = rings[j - 1],
        current = rings[j];
      const variance = range(0.92, 1.045);
      for (const [p, c] of [
        [previous[i], j - 1],
        [current[n], j],
        [current[i], j],
        [previous[i], j - 1],
        [previous[n], j - 1],
        [current[n], j],
      ]) {
        shade.set(ringColors[c]).multiplyScalar(variance);
        basinPos.push(p.x, p.y, p.z);
        basinColors.push(shade.r, shade.g, shade.b);
      }
    }
  }
  const basin = new THREE.Mesh(surface(basinPos, basinColors), new THREE.MeshBasicMaterial({ vertexColors: true }));
  root.add(basin);
  for (let k = 0; k < 52; k++) {
    const a = ((k + range(-0.18, 0.18)) / 52) * TAU;
    const radial = range(1.005, 1.095),
      x = cx + Math.cos(a) * w * radial,
      z = cz + Math.sin(a) * d * radial;
    const size = range(0.12, 0.32) * (Math.sin(a) < 0 ? 1.3 : 0.9);
    stone(x, z, size, random() < 0.76, 0.005, range(0.35, 0.77));
    if (k % 3 === 0) fan(x, z, range(0.2, 0.43));
  }

  const ivory = [0xe1caa3, 0xefdbb3, 0xd5c5a5, 0xc3af9f, 0xb5a3a1, 0xc9b8a3, 0xead4ac];
  for (let j = 0; j < 5; j++) {
    const z = cz - 1.15 + j * 0.46,
      depth = j / 4;
    const archW = 1.77 + 0.43 * Math.sin(depth * 2.2),
      archH = 2.4 + depth * 0.61;
    for (const sign of [-1, 1]) {
      const points = [],
        widths = [];
      for (let i = 0; i <= 7; i++) {
        const angle = (i / 7) * (Math.PI * 0.5),
          arc = Math.sin(angle);
        const x = cx + sign * (archW * Math.cos(angle) - 0.047 * arc) + depth * 0.28;
        points.push(vec(x, 0.05 + archH * arc, z - 0.28 * arc + 0.11 * Math.sin(angle * 2)));
        widths.push([0.14, 0.14, 0.133, 0.125, 0.135, 0.146, 0.15, 0.16][i] * (0.78 + depth * 0.34));
      }
      stems.add(points, widths, ivory, 7);
      const foot = points[0];
      stone(foot.x, foot.z, 0.27, true);
      block(foot.x, foot.z, 0.21);
      const shoulder = points[5];
      for (let k = 0; k < 3; k++) {
        const v = range(0.055, 0.13);
        piece(
          "pebble",
          shoulder.x + range(-0.18, 0.18),
          shoulder.y + range(0.01, 0.11),
          shoulder.z + range(-0.05, 0.05),
          v * 1.4,
          v * 0.64,
          v,
          pick(moss, random)
        );
      }
    }
  }
  const spine = [];
  for (let j = 0; j < 5; j++) spine.push(vec(cx + (j / 4) * 0.28, 2.51 + (j / 4) * 0.61, cz - 1.43 + j * 0.46));
  stems.add(spine, [0.18, 0.21, 0.21, 0.22, 0.13], [0x7d7360, 0x919174, 0xafad83, 0x817566, 0x99946b], 6);
  for (let k = 0; k < 16; k++) {
    const t = range(0, 1),
      x = cx + t * 0.28 + range(-0.09, 0.09),
      z = cz - 1.43 + t * 1.84;
    fan(x, z, range(0.15, 0.35), 2.6 + t * 0.61, moss);
  }

  // A garland of amber seedpods grows along the inner shoulder of the front arch.
  const runner = [];
  for (let j = 0; j <= 19; j++) {
    const t = j / 19,
      a = 0.67 + t * 1.53;
    const p = vec(cx + 0.25 - 2.15 * Math.cos(a), 0.066 + 3.02 * Math.sin(a), cz + 0.47 + 0.1 * Math.sin(a * 2));
    runner.push(p);
    if (j % 2 === 0) piece("blade", p.x, p.y, p.z, 0.36, 0.25, 0.28, ivy[j % 4], t * 4, 1.24);
    if ([2, 6, 10, 15].includes(j)) {
      const drop = 0.16 + 0.14 * Math.abs(Math.cos(j));
      const tip = vec(p.x + 0.02, p.y - drop, p.z + 0.018);
      stems.add([p, tip], [0.027, 0.012], ivy, 5);
      piece("jewel", tip.x, tip.y - 0.078, tip.z, 0.07, 0.122, 0.065, 0xf7c378, 0, 0.14, 0, true);
      piece("roof", tip.x, tip.y, tip.z, 0.094, 0.08, 0.089, 0x7a6f4e, 0.72);
    }
  }
  stems.add(
    runner,
    runner.map((_, j) => 0.042 - j * 0.0015),
    ivy,
    5
  );

  // The open water lily sits inside the vault. A small crescent of floating pads catches the light.
  for (const [ox, oz, s] of [
    [-0.51, 0.48, 0.29],
    [0.3, 0.54, 0.22],
    [-0.78, 0.17, 0.18],
    [0.91, -0.11, 0.24],
    [0.76, 0.18, 0.13],
  ]) {
    piece(
      "disk",
      cx + ox,
      0.046,
      cz + oz,
      s,
      0.024,
      s * 0.84,
      pick([0x539b83, 0x75b89a, 0x42917e], random),
      range(0, TAU)
    );
  }
  const flowerZ = cz + 0.29;
  piece("disk", cx, 0.07, flowerZ, 0.4, 0.07, 0.34, 0x428d72, 0.6);
  for (let k = 0; k < 10; k++) {
    const a = (k * TAU) / 10;
    piece(
      "jewel",
      cx + Math.sin(a) * 0.17,
      0.23,
      flowerZ + Math.cos(a) * 0.17,
      0.095,
      0.255,
      0.085,
      k % 3 ? 0xe3a5c5 : 0xffc5c5,
      a,
      0.77,
      0,
      true
    );
  }
  for (let k = 0; k < 7; k++) {
    const a = (k * TAU) / 7;
    piece(
      "jewel",
      cx + Math.sin(a) * 0.09,
      0.285,
      flowerZ + Math.cos(a) * 0.09,
      0.079,
      0.215,
      0.1,
      0xffdfbb,
      a,
      0.44,
      0,
      true
    );
  }
  piece("jewel", cx, 0.32, flowerZ, 0.095, 0.12, 0.095, 0xfff1ac, 0, 0, 0, true);

  const gleams = new THREE.Group();
  for (let k = 0; k < 5; k++) {
    const ring = new THREE.BufferGeometry(),
      lines = [],
      r = 0.42 + k * 0.295;
    for (let j = 0; j < 73; j++) {
      const a = (j / 73) * TAU;
      if (Math.sin(a * 3 + k * 1.7) + Math.cos(a * 6 - k) < 0.4) continue;
      for (const angle of [a, a + TAU / 73]) lines.push(Math.cos(angle) * r * 1.12, 0, Math.sin(angle) * r * 0.67);
    }
    ring.setAttribute("position", new THREE.Float32BufferAttribute(lines, 3));
    const ripple = new THREE.LineSegments(
      ring,
      new THREE.LineBasicMaterial({ color: k % 2 ? 0x72cfbb : 0x99e4c9, transparent: true, opacity: 0.55 })
    );
    gleams.add(ripple);
  }
  gleams.position.set(cx, 0.049, flowerZ);
  root.add(gleams);

  const haloMap = haloTexture();
  const glows = [];
  function halo(x, y, z, color, diameter, opacity) {
    const sprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: haloMap,
        color,
        opacity,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        transparent: true,
      })
    );
    sprite.position.set(x, y, z);
    sprite.scale.setScalar(diameter);
    root.add(sprite);
    glows.push({ sprite, opacity, seed: random() * 6 });
  }
  halo(cx, 0.34, flowerZ, 0xffc7ba, 0.99, 0.44);
  const bronze = [0x785b42, 0x9f7e50, 0x665046, 0x8f714e];
  function lantern(x, z, height, face, lit = false) {
    const s = height > 1.2 ? 1 : 0.8,
      dx = Math.sin(face),
      dz = Math.cos(face),
      reach = s * 0.42;
    const end = vec(x + dx * reach, height + 0.08, z + dz * reach);
    stems.add(
      [
        vec(x, 0, z),
        vec(x + 0.025, height - 0.2, z),
        vec(x + dx * reach * 0.5, height + 0.12, z + dz * reach * 0.5),
        end,
      ],
      [0.061, 0.047, 0.045, 0.026],
      bronze,
      6
    );
    stems.add([end, vec(end.x, height - 0.16, end.z)], [0.018, 0.017], bronze, 5);
    piece("roof", end.x, height - 0.17, end.z, s * 0.235, s * 0.16, s * 0.235, 0x846b5a, 0.46);
    piece("lamp", end.x, height - 0.33, end.z, s * 0.135, s * 0.26, s * 0.135, 0xffcf72, 0.09, 0, 0, true);
    piece("disk", end.x, height - 0.48 * s, end.z, s * 0.137, 0.043, s * 0.137, 0x825b42);
    for (const dir of [0.1, 2.2, 4.3])
      piece(
        "box",
        end.x + Math.sin(dir) * s * 0.113,
        height - 0.32,
        end.z + Math.cos(dir) * s * 0.113,
        0.022,
        s * 0.25,
        0.022,
        0x896647,
        dir
      );
    halo(end.x, height - 0.33, end.z, 0xffab45, s * 1.35, 0.64);
    stone(x, z, 0.2, true);
    block(x, z, 0.17);
    if (lit) {
      const lamp = new THREE.PointLight(0xffac54, 8.8, 6.2, 2);
      lamp.position.set(end.x, height - 0.3, end.z);
      root.add(lamp);
    }
  }
  lantern(-2.77, 0.72, 1.66, 0.96, true);
  lantern(3.44, 0.3, 1.48, -0.78, true);
  lantern(-4.7, 2.58, 1.13, 0.5);
  lantern(4.51, -2.9, 1.1, -1.22);
  // Foxglove bells mark the bank in the same pink as the heart of the spring.
  for (const [x, z, factor] of [
    [-2.6, -0.55, 1.0],
    [-3.2, 0.72, 0.81],
    [3.35, -0.88, 1.12],
    [-3.28, 2.98, 1.04],
    [4, 2.84, 0.96],
    [-3.8, -2.5, 0.9],
    [2.45, -3.99, 1],
  ]) {
    for (let j = 0; j < 6; j++) {
      const sx = x + range(-0.24, 0.24),
        sz = z + range(-0.23, 0.23),
        h = factor * range(0.26, 0.64),
        lean = range(-0.1, 0.1);
      stems.add(
        [vec(sx, 0, sz), vec(sx + lean * 0.5, h * 0.73, sz), vec(sx + lean, h, sz + 0.025)],
        [0.016, 0.012, 0.009],
        fernColors,
        4
      );
      for (let k = 0; k < 3; k++) {
        piece(
          "jewel",
          sx + lean + (k % 2 === 0 ? 0.035 : -0.029),
          h - k * 0.069,
          sz + 0.03,
          0.052,
          0.055,
          0.051,
          pick([0xce95be, 0xb589ba, 0xe7b6c6], random),
          0.3,
          0.25
        );
      }
    }
  }

  for (const [x, z, size] of [
    [-3.8, 0.55, 0.22],
    [3.72, -0.7, 0.24],
    [-2.76, 3.74, 0.28],
    [3.91, 3.12, 0.27],
    [-1.9, -2.45, 0.2],
    [-5.15, -2.18, 0.27],
  ]) {
    for (let j = 0; j < 4; j++) {
      const t = j === 0 ? size : size * range(0.43, 0.77),
        a = j * 2.4;
      const sx = x + Math.sin(a) * j * 0.11,
        sz = z + Math.cos(a) * j * 0.08;
      piece("lamp", sx, t * 0.42, sz, t * 0.16, t * 0.84, t * 0.16, 0xd3c5ab);
      piece("pebble", sx, t * 0.92, sz, t * 0.62, t * 0.36, t * 0.62, j % 2 ? 0xc38f99 : 0xd4a998, a);
      piece("pebble", sx - t * 0.09, t * 1.2, sz + t * 0.045, t * 0.16, t * 0.052, t * 0.17, 0xe9d6b5);
    }
  }

  const wood = new THREE.Mesh(stems.geometry(), painted);
  wood.castShadow = wood.receiveShadow = true;
  root.add(wood);
  for (const batch of batches.values()) {
    const material = batch.luminous ? glow : batch.shape === "blade" ? vegetation : matte;
    const mesh = new THREE.InstancedMesh(shapes[batch.shape], material, batch.matrices.length);
    batch.matrices.forEach((matrix, i) => {
      mesh.setMatrixAt(i, matrix);
      mesh.setColorAt(i, shade.set(batch.colors[i]));
    });
    mesh.castShadow = !batch.luminous;
    mesh.receiveShadow = !batch.luminous;
    mesh.computeBoundingSphere();
    root.add(mesh);
  }

  const dust = [],
    seeds = [],
    dustColor = [];
  for (let i = 0; i < 90; i++) {
    const x = range(-6, 6),
      z = range(-5.8, 3.8),
      y = range(0.2, z > 2 ? 1.3 : 3.2);
    dust.push(x, y, z);
    seeds.push(range(0, TAU));
    shade.set(pick([0xd2cb72, 0xffcf82, 0xa8e5bd, 0xd4d6a9], random));
    dustColor.push(shade.r, shade.g, shade.b);
  }
  const motes = new THREE.BufferGeometry();
  const dustPosition = new THREE.Float32BufferAttribute(dust, 3);
  motes.setAttribute("position", dustPosition);
  motes.setAttribute("color", new THREE.Float32BufferAttribute(dustColor, 3));
  const flies = new THREE.Points(
    motes,
    new THREE.PointsMaterial({ size: 0.045, vertexColors: true, transparent: true, opacity: 0.84, depthWrite: false })
  );
  root.add(flies);

  const sky = new THREE.HemisphereLight(0xd9dfef, 0x8b697c, 1.18);
  const moon = new THREE.DirectionalLight(0xffe2cc, 1.82);
  moon.position.set(-3.8, 7.4, 1.7);
  moon.target.position.set(0.4, 0, -1.2);
  moon.castShadow = true;
  moon.shadow.mapSize.set(1024, 1024);
  Object.assign(moon.shadow.camera, { left: -7.2, right: 7.2, top: 7.2, bottom: -7.2, near: 0.5, far: 22 });
  moon.shadow.camera.updateProjectionMatrix();
  moon.shadow.normalBias = 0.035;
  moon.shadow.bias = -0.0005;
  const springLight = new THREE.PointLight(0x6aedd6, 15, 5.6, 2);
  springLight.position.set(cx, 0.88, flowerZ);
  const rim = new THREE.DirectionalLight(0x91b4ec, 0.88);
  rim.position.set(3, 4, -5);
  root.add(sky, moon, moon.target, springLight, rim);

  function canWalk(x, z) {
    if (x < -5 || x > 5 || z < -3.3 || z > 4.2 || waterDistance(x, z) < 1.2) return false;
    return impediments.every((obstacle) => (x - obstacle.x) ** 2 + (z - obstacle.z) ** 2 > obstacle.radius ** 2);
  }
  function update(elapsed, reducedMotion = false) {
    const time = reducedMotion ? 0 : elapsed;
    glows.forEach(({ sprite, opacity, seed }) => {
      sprite.material.opacity = opacity * (0.95 + 0.05 * Math.sin(time * 1.7 + seed));
    });
    gleams.children.forEach((ring, i) => {
      const phase = time * 0.85 - i * 0.77;
      ring.scale.setScalar(1 + Math.sin(phase) * 0.032);
      ring.material.opacity = 0.45 + 0.21 * Math.sin(phase);
    });
    for (let i = 0; i < seeds.length; i++) {
      dustPosition.setXYZ(
        i,
        dust[i * 3] + Math.cos(time * 0.56 + seeds[i]) * 0.077,
        dust[i * 3 + 1] + Math.sin(time * 0.72 + seeds[i]) * 0.092,
        dust[i * 3 + 2] + Math.sin(time * 0.33 + seeds[i]) * 0.075
      );
    }
    dustPosition.needsUpdate = true;
  }
  return { canWalk, update };
}
