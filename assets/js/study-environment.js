import * as THREE from "../third-party/three-r160/three.module.min.js";

const TAU = Math.PI * 2;
const V = (x, y, z) => new THREE.Vector3(x, y, z);

function seeded(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function paintedTexture(width, height, paint, repeat = false) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  paint(canvas.getContext("2d"), width, height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  if (repeat) texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

function surfaceTexture(type) {
  const rand = seeded(9832);
  return paintedTexture(
    384,
    192,
    (ctx, w, h) => {
      const pixels = ctx.createImageData(w, h);
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const drift = 2.3 * Math.sin(x / 89 + Math.cos(y / 38)) + Math.sin(x / 36 + y / 41);
          const grain =
            type === "wood"
              ? 8 * Math.sin((y + drift) * 0.82) + 5 * Math.sin(y * 0.17 + drift) + 4 * Math.cos(y * 2.8 + drift)
              : 7 * Math.sin((x * Math.PI) / 2) + 6 * Math.cos((y * Math.PI) / 2) + 4 * Math.cos((x + y) * Math.PI);
          const val = Math.round(228 + grain + 15 * rand());
          const i = 4 * (y * w + x);
          pixels.data[i] = pixels.data[i + 1] = pixels.data[i + 2] = val;
          pixels.data[i + 3] = 255;
        }
      }
      ctx.putImageData(pixels, 0, 0);
      if (type === "wood") {
        for (let n = 0; n < 23; n++) {
          const start = rand() * w;
          const row = rand() * h;
          const extent = 4 + rand() * 78;
          ctx.strokeStyle = "rgba(110,82,56,.14)";
          ctx.beginPath();
          ctx.moveTo(start, row);
          ctx.quadraticCurveTo(start + extent * 0.45, row + 1, start + extent, row - 0.3);
          ctx.stroke();
        }
      }
    },
    true
  );
}

function plasterTexture() {
  const rand = seeded(7162);
  return paintedTexture(384, 256, (ctx, w, h) => {
    const data = ctx.createImageData(w, h);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const u = x / w,
          v = y / h;
        const wash = 2.6 * Math.sin(u * 8 + v * 4) + 1.3 * Math.sin(v * 12 - u * 2) + 1.8 * Math.cos(u * 11 - v * 7);
        const corner = 7 * Math.exp(-u * 11) + 5 * Math.exp(-(1 - u) * 10) + 14 * Math.exp(-(1 - v) * 12);
        const value = 247 + wash - corner + (rand() - 0.5) * 5;
        const k = 4 * (y * w + x);
        data.data[k] = value;
        data.data[k + 1] = value;
        data.data[k + 2] = value - 0.4;
        data.data[k + 3] = 255;
      }
    ctx.putImageData(data, 0, 0);
  });
}

function roofGeometry() {
  // Unit triangular prism, with its ridge running back from the gabled façade.
  const p = [
    [-0.5, -0.5, 0.5],
    [0.5, -0.5, 0.5],
    [0, 0.5, 0.5],
    [-0.5, -0.5, -0.5],
    [0.5, -0.5, -0.5],
    [0, 0.5, -0.5],
  ];
  const tris = [0, 1, 2, 4, 3, 5, 0, 2, 5, 0, 5, 3, 2, 1, 4, 2, 4, 5, 3, 4, 1, 3, 1, 0];
  const g = new THREE.BufferGeometry();
  g.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(
      tris.flatMap((i) => p[i]),
      3
    )
  );
  g.computeVertexNormals();
  return g;
}

function createPrint() {
  return paintedTexture(384, 540, (ctx, w, h) => {
    ctx.fillStyle = "#e8dfc9";
    ctx.fillRect(0, 0, w, h);
    ctx.save();
    ctx.beginPath();
    ctx.rect(34, 38, 316, 413);
    ctx.clip();
    ctx.fillStyle = "#263e36";
    ctx.fillRect(34, 38, 316, 413);
    ctx.fillStyle = "#c87847";
    ctx.beginPath();
    ctx.arc(239, 160, 72, 0, TAU);
    ctx.fill();
    for (let i = 0; i < 10; i++) {
      ctx.beginPath();
      ctx.ellipse(44, 452, 45 + i * 29, 48 + i * 19, -0.14, Math.PI, TAU);
      ctx.strokeStyle = "#e2cc96";
      ctx.lineWidth = 5;
      ctx.stroke();
    }
    ctx.restore();
    ctx.fillStyle = "#354139";
    ctx.font = "600 18px Georgia";
    ctx.fillText("Keizersgracht", 34, 486);
    ctx.font = "10px sans-serif";
    ctx.fillText("AMSTERDAM  /  52° 22′ N", 35, 510);
    const rand = seeded(72);
    for (let n = 0; n < 8000; n++) {
      ctx.fillStyle = n % 2 ? "rgba(255,250,225,.10)" : "rgba(43,32,18,.08)";
      ctx.fillRect(rand() * w, rand() * h, 1, 1);
    }
  });
}

function roundedBox() {
  const g = new THREE.BoxGeometry(1, 1, 1, 8, 8, 8);
  const points = g.attributes.position;
  const normals = g.attributes.normal;
  const p = V(0, 0, 0),
    core = V(0, 0, 0),
    normal = V(0, 0, 0);
  for (let i = 0; i < points.count; i++) {
    p.fromBufferAttribute(points, i);
    core.copy(p).clampScalar(-0.34, 0.34);
    normal.subVectors(p, core).normalize();
    p.copy(core).addScaledVector(normal, 0.16);
    points.setXYZ(i, p.x, p.y, p.z);
    normals.setXYZ(i, normal.x, normal.y, normal.z);
  }
  return g;
}

function leafGeometry() {
  // Split lobes keep open slices of daylight between the outer edges. Each blade
  // twists forward on one side of the raised central rib.
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.bezierCurveTo(-0.09, -0.16, -0.28, -0.07, -0.34, 0.08);
  shape.bezierCurveTo(-0.37, 0.14, -0.39, 0.22, -0.38, 0.27);
  shape.lineTo(-0.12, 0.16);
  shape.quadraticCurveTo(-0.25, 0.31, -0.4, 0.35);
  shape.quadraticCurveTo(-0.42, 0.44, -0.37, 0.5);
  shape.lineTo(-0.095, 0.33);
  shape.quadraticCurveTo(-0.21, 0.5, -0.34, 0.56);
  shape.quadraticCurveTo(-0.33, 0.67, -0.27, 0.7);
  shape.lineTo(-0.064, 0.51);
  shape.quadraticCurveTo(-0.18, 0.7, -0.22, 0.75);
  shape.quadraticCurveTo(-0.11, 0.88, 0, 1);
  shape.quadraticCurveTo(0.13, 0.84, 0.22, 0.76);
  shape.lineTo(0.08, 0.56);
  shape.quadraticCurveTo(0.2, 0.67, 0.27, 0.7);
  shape.quadraticCurveTo(0.35, 0.6, 0.35, 0.53);
  shape.lineTo(0.11, 0.35);
  shape.quadraticCurveTo(0.28, 0.47, 0.39, 0.46);
  shape.quadraticCurveTo(0.42, 0.38, 0.39, 0.3);
  shape.lineTo(0.13, 0.17);
  shape.quadraticCurveTo(0.28, 0.25, 0.37, 0.23);
  shape.bezierCurveTo(0.35, 0.01, 0.14, -0.18, 0, 0);
  for (const [x, y, wx, hy, rot] of [
    [-0.146, 0.1, 0.019, 0.041, -0.8],
    [0.2, 0.29, 0.018, 0.056, 0.84],
    [-0.18, 0.4, 0.013, 0.047, -0.7],
  ]) {
    const hole = new THREE.Path();
    hole.absellipse(x, y, wx, hy, 0, TAU, true, rot);
    shape.holes.push(hole);
  }
  const geometry = new THREE.ShapeGeometry(shape, 9);
  const pos = geometry.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      y = pos.getY(i);
    pos.setZ(i, 0.16 * Math.sin(y * Math.PI) - 0.34 * x * x - 0.15 * y * y + 0.075 * x * Math.sin(4 * y));
  }
  geometry.computeVertexNormals();
  return geometry;
}

export function createStudy(scene) {
  const rand = seeded(20261120);
  const room = new THREE.Group();
  room.name = "The Keizersgracht study";
  scene.add(room);
  scene.background = new THREE.Color(0xd5e6e8);
  scene.fog = new THREE.Fog(0xe1e5db, 11, 49);

  const geom = {
    box: new THREE.BoxGeometry(),
    soft: roundedBox(),
    cylinder: new THREE.CylinderGeometry(1, 1, 1, 24),
    taper: new THREE.CylinderGeometry(0.7, 1, 1, 12),
    stem: new THREE.CylinderGeometry(1, 1, 1, 7),
    orb: new THREE.SphereGeometry(1, 20, 12),
    tree: new THREE.IcosahedronGeometry(1, 0),
    roof: roofGeometry(),
    torus: new THREE.TorusGeometry(1, 0.12, 8, 28),
    shade: new THREE.CylinderGeometry(0.6, 1, 1, 40, 1, true),
    pot: new THREE.LatheGeometry(
      [
        [0, 0],
        [0.23, 0],
        [0.3, 0.05],
        [0.345, 0.42],
        [0.356, 0.49],
        [0.355, 0.51],
        [0.325, 0.51],
        [0.32, 0.46],
      ].map((p) => new THREE.Vector2(...p)),
      40
    ),
    leaf: leafGeometry(),
  };
  const mat = {
    flat: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.88 }),
    plaster: new THREE.MeshStandardMaterial({ color: 0xffffff, map: plasterTexture(), roughness: 0.97 }),
    wood: new THREE.MeshStandardMaterial({ color: 0xffffff, map: surfaceTexture("wood"), roughness: 0.59 }),
    cloth: new THREE.MeshStandardMaterial({ color: 0xffffff, map: surfaceTexture("cloth"), roughness: 0.94 }),
    metal: new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0.58, roughness: 0.39 }),
    glazed: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.28 }),
    leaf: new THREE.MeshStandardMaterial({ color: 0xffffff, side: THREE.DoubleSide, roughness: 0.43 }),
    shade: new THREE.MeshStandardMaterial({ color: 0xffffff, side: THREE.DoubleSide, roughness: 0.87 }),
    city: new THREE.MeshLambertMaterial({ color: 0xffffff }),
  };
  // Use one draw call per shared geometry and finish, including individually
  // coloured floorboards, hundreds of window sashes, and each plant's stems.
  const batches = new Map(),
    base = new THREE.Matrix4(),
    dummy = new THREE.Object3D();
  const tint = new THREE.Color();
  function part(shape, material, color, pos, scale, rotation = [0, 0, 0], cast = true) {
    dummy.position.set(...pos);
    dummy.scale.set(...scale);
    if (rotation.isQuaternion) dummy.quaternion.copy(rotation);
    else dummy.rotation.set(...rotation);
    dummy.updateMatrix();
    const key = [shape, material, cast].join("/");
    if (!batches.has(key)) batches.set(key, { shape, material, cast, instances: [] });
    batches.get(key).instances.push([new THREE.Matrix4().multiplyMatrices(base, dummy.matrix), color]);
  }
  function box(x, y, z, w, h, d, c, material = "flat", cast = true) {
    part("box", material, c, [x, y, z], [w, h, d], undefined, cast);
  }
  function oval(x, y, z, w, h, d, c, material = "flat", cast = true) {
    part("orb", material, c, [x, y, z], [w, h, d], undefined, cast);
  }
  function cyl(x, y, z, r, h, c, material = "flat", cast = true) {
    part("cylinder", material, c, [x, y, z], [r, h, r], undefined, cast);
  }
  function rod(a, b, r, c, material = "flat", shape = "stem", cast = true) {
    const start = V(...a),
      end = V(...b),
      delta = end.clone().sub(start);
    const q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), delta.clone().normalize());
    part(shape, material, c, start.add(end).multiplyScalar(0.5).toArray(), [r, delta.length(), r], q, cast);
  }
  function place(x, y, z, angle, draw) {
    const previous = base.clone();
    base.multiply(new THREE.Matrix4().makeTranslation(x, y, z)).multiply(new THREE.Matrix4().makeRotationY(angle));
    draw();
    base.copy(previous);
  }
  function solo(geometry, material, x, y, z) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    room.add(mesh);
    return mesh;
  }

  // Staggered European oak boards. The narrow subfloor exposed by each joint
  // gives the planks depth even in renderers with shadow maps disabled.
  box(0, -0.115, 0.52, 11.26, 0.19, 8.8, 0x735038, "wood", false);
  const floorTones = [0xc79c70, 0xc49a6b, 0xc09a70, 0xd0a779, 0xc7a079, 0xb9916a, 0xd0a67d];
  for (let row = 0; row < 34; row++) {
    const z = -3.81 + row * 0.26;
    let edge = -5.62;
    let span = 0.52 + ((row * 73) % 183) / 100;
    while (edge < 5.61) {
      const end = Math.min(5.62, edge + span);
      box(
        (edge + end) / 2,
        -0.027,
        z,
        end - edge - 0.009,
        0.054,
        0.255,
        floorTones[Math.floor(rand() * floorTones.length)],
        "wood",
        false
      );
      edge = end;
      span = 1.85 + rand() * 1.9;
    }
  }

  // Limewash, a walnut batten panel and a corner of dark-bronze glazing.
  const plaster = 0xf0eade,
    walnut = 0x79503a,
    darkWood = 0x533829,
    bronze = 0x44463b;
  box(-2.55, 1.96, -3.85, 6.12, 3.92, 0.2, plaster, "plaster");
  box(-5.58, 1.96, -1.54, 0.16, 3.92, 4.82, 0xe4ded2, "plaster");
  box(-2.54, 0.105, -3.69, 6.1, 0.21, 0.1, 0xcabca4);
  box(-5.46, 0.105, -1.54, 0.1, 0.21, 4.82, 0xcabca4);
  box(0, 3.94, -3.06, 11.24, 0.13, 1.76, 0xe5dcca);
  box(-3.75, 1.97, -3.72, 3.56, 3.85, 0.09, 0x563c30, "wood");
  for (let i = 0; i < 49; i++) {
    const wood = [0x956c50, 0xa57756, 0x8e654d, 0x946b51][i % 4];
    box(-5.48 + i * 0.073, 1.97, -3.626, 0.048, 3.84, 0.1, wood, "wood");
  }
  const paneStart = 0.51,
    paneEnd = 5.56,
    span = paneEnd - paneStart;
  box((paneEnd + paneStart) / 2, 0.12, -3.75, span, 0.24, 0.2, plaster);
  box((paneEnd + paneStart) / 2, 0.27, -3.68, span + 0.13, 0.065, 0.36, 0xc9b79a);
  for (let i = 0; i <= 4; i++)
    box(paneStart + (span * i) / 4, 2.07, -3.73, i === 0 || i === 4 ? 0.085 : 0.041, 3.66, 0.095, bronze, "metal");
  for (const y of [0.32, 2.91, 3.86]) box(3.04, y, -3.73, span, 0.052, 0.095, bronze, "metal");
  box(3.04, 3.91, -3.73, span + 0.1, 0.12, 0.18, plaster);
  for (const z of [-3.73, -2.49, -1.25]) box(5.54, 2.07, z, 0.085, 3.66, 0.056, bronze, "metal");
  for (const y of [0.32, 2.91, 3.86]) box(5.54, y, -2.49, 0.085, 0.052, 2.53, bronze, "metal");
  box(5.54, 0.14, -2.49, 0.2, 0.28, 2.53, plaster);
  box(5.49, 0.29, -2.49, 0.31, 0.06, 2.58, 0xc9b79a);

  // Framed edition with a matte and an actual printed face.
  const artX = -0.74,
    artY = 2.18,
    artW = 1.13,
    artH = 1.55;
  box(artX, artY, -3.67, artW + 0.13, artH + 0.13, 0.092, 0x6d4c33, "wood");
  box(artX, artY, -3.61, artW + 0.072, artH + 0.072, 0.035, 0xb58c59, "wood");
  box(artX, artY, -3.58, artW + 0.015, artH + 0.015, 0.016, 0x483b30);
  solo(
    new THREE.PlaneGeometry(artW, artH),
    new THREE.MeshStandardMaterial({ map: createPrint(), roughness: 0.94 }),
    artX,
    artY,
    -3.569
  );

  // Outside, a stretch of canal, bridges, bicycles' railings, and Dutch gable
  // houses seen through the tall windows. Exterior geometry lives at full depth.
  box(0, -1.15, -18, 105, 0.1, 39, 0x87aeb5, "city", false);
  box(0, -0.63, -19.06, 95, 1.15, 0.5, 0x888773, "city", false);
  box(0, -0.01, -20.15, 95, 0.19, 2.5, 0xbcb69f, "city", false);
  box(0, -0.17, -19.0, 95, 0.09, 0.5, 0xd0c9ad, "city", false);
  const cityBrick = [0xb9886c, 0xa7a085, 0xb4a086, 0xa97d67, 0xbfa585, 0x8f9382, 0xbb9680, 0xa38372];
  const skylineSlate = [0x747971, 0x7c7b70, 0x756f69, 0x7d837b];
  let streetX = -39;
  const windowColors = [0x697d81, 0x889b98, 0x718889];
  for (let i = 0; streetX < 40; i++) {
    const w = 2.0 + rand() * 1.05,
      h = 2.8 + rand() * 2.5,
      z = -22.2 - rand() * 0.6;
    const x = streetX + w / 2,
      brick = cityBrick[i % cityBrick.length],
      slate = skylineSlate[i % skylineSlate.length];
    box(x, h / 2 + 0.08, z, w - 0.08, h, 2.24, brick, "city", false);
    const front = z + 1.13;
    box(x, h + 0.07, front, w * 0.98, 0.13, 0.12, 0xc5b49d, "city", false);
    const steps = [2, 5, 4, 3, 3, 4, 5][i % 7];
    part("roof", "city", slate, [x, h + 0.38, z], [w * 0.98, 0.85, 2.23], undefined, false);
    for (let s = 0; s < steps; s++) {
      const sw = w * (0.85 - (0.63 * s) / (steps - 1)),
        sy = h + 0.19 + s * 0.22;
      box(x, sy, front - 0.18, sw, 0.25, 0.6, i % 4 === 0 ? slate : brick, "city", false);
      box(x, sy + 0.135, front + 0.035, sw + 0.07, 0.055, 0.14, 0xb4aa95, "city", false);
    }
    box(x, h + 0.26 + (steps - 1) * 0.22, front - 0.14, 0.25, 0.29, 0.45, brick, "city", false);
    box(x + w * 0.31, h + 0.51, z - 0.13, 0.2, 0.76, 0.26, brick, "city", false);
    box(x + w * 0.31, h + 0.91, z - 0.13, 0.25, 0.07, 0.3, slate, "city", false);
    box(x, h + 0.33, front + 0.144, 0.2, 0.25, 0.035, windowColors[(i + 1) % 3], "city", false);
    box(x, 0.18, front + 0.04, w * 0.97, 0.14, 0.084, 0xb1a797, "city", false);
    const cols = w > 2.6 ? 3 : 2,
      stories = h > 4.1 ? 4 : 3;
    for (let f = 0; f < stories; f++)
      for (let c = 0; c < cols; c++) {
        const wx = x + w * ((c + 0.5) / cols - 0.5) * 0.87,
          wy = 0.64 + (f * (h - 0.75)) / stories;
        const ww = 0.37,
          wh = 0.6;
        box(wx, wy, front + 0.015, ww + 0.095, wh + 0.085, 0.05, 0xcbbda4, "city", false);
        box(wx, wy, front + 0.052, ww, wh, 0.045, windowColors[(f + c + i) % 3], "city", false);
        box(wx, wy + 0.06, front + 0.085, ww, 0.033, 0.037, 0xd1c8ac, "city", false);
        box(wx, wy, front + 0.083, 0.017, wh, 0.039, 0xb8b9a7, "city", false);
        box(wx, wy - wh * 0.5 - 0.042, front + 0.07, ww + 0.13, 0.04, 0.14, 0xc7b69b, "city", false);
      }
    streetX += w;
  }
  // A canal-side clock tower and the round crowns behind the brick embankment.
  const tx = 2.4,
    tz = -28;
  box(tx, 3.5, tz, 1.45, 7, 1.42, 0xa78e74, "city", false);
  box(tx, 7.1, tz, 1.72, 0.19, 1.65, 0xdaccb1, "city", false);
  part("taper", "city", 0x848f82, [tx, 7.87, tz], [0.65, 1.45, 0.65], undefined, false);
  cyl(tx, 8.62, tz, 0.54, 0.2, 0xb5b49d, "city", false);
  oval(tx, 9.02, tz, 0.44, 0.45, 0.44, 0x7c9185, "city", false);
  rod([tx, 9.18, tz], [tx, 10.09, tz], 0.045, 0x727a70, "city", "stem", false);
  const foliageColors = [0x7f996f, 0x9cae80, 0x879f77, 0x728b66, 0xacb68a, 0x879b73, 0x798d66];
  for (let i = -5; i <= 5; i++) {
    const x = i * 5.87 + 1.5 * Math.cos(i * 3.2),
      z = -19.72 + 0.22 * Math.cos(i * 2.8);
    const scale = 0.72 + rand() * 0.33,
      crownX = x + 0.16 * (rand() - 0.5),
      h = 2.15 * scale;
    rod([x, 0.08, z], [crownX, h + 0.28, z - 0.1], 0.089 * scale, 0x736f59, "city", "stem", false);
    for (let limb = 0; limb < 9; limb++) {
      const t = limb * 2.4 + rand() * 0.4,
        upper = limb / 9;
      const spread = (0.9 - upper * 0.55) * scale * (0.78 + rand() * 0.44);
      const tip = [crownX + spread * Math.cos(t), h + (0.15 + upper * 1.33) * scale, z + spread * Math.sin(t) * 0.77];
      rod([crownX, h * (0.51 + upper * 0.3), z], tip, 0.026 * scale, 0x74765f, "city", "stem", false);
      for (let k = 0; k < 6; k++) {
        const a = k * 2.4 + rand() * 0.5,
          drift = (0.21 + rand() * 0.15) * scale;
        const px = tip[0] + Math.cos(a) * drift,
          pz = tip[2] + Math.sin(a) * drift;
        const py = tip[1] + (rand() - 0.24) * 0.57 * scale;
        const shade = py > h + 0.92 * scale ? [1, 4, 0] : px > crownX ? [0, 2, 5] : [3, 5, 6];
        const c = foliageColors[shade[Math.floor(rand() * shade.length)]];
        part(
          "tree",
          "city",
          c,
          [px, py, pz],
          [(0.27 + rand() * 0.17) * scale, (0.26 + rand() * 0.19) * scale, (0.21 + rand() * 0.18) * scale],
          [rand(), rand(), rand()],
          false
        );
      }
    }
  }
  for (let i = -60; i < 61; i++) {
    const x = i * 0.61;
    if (i % 3 === 0) box(x, 0.38, -19.03, 0.047, 0.71, 0.047, 0x747d70, "city", false);
  }
  box(0, 0.65, -19.03, 77, 0.037, 0.045, 0x818678, "city", false);
  for (let i = 0; i < 230; i++) {
    const x = (rand() - 0.5) * 76,
      z = -3.7 - rand() * 15;
    box(
      x,
      -1.085,
      z,
      0.09 + rand() * 0.62,
      0.008,
      0.013 + rand() * 0.04,
      [0x9eb9ad, 0x8db1ac, 0xa9c1b2][i % 3],
      "city",
      false
    );
  }

  // A wool flatweave, with narrow borders woven into the pile.
  const rugTexture = paintedTexture(768, 480, (ctx, w, h) => {
    ctx.fillStyle = "#cfbc96";
    ctx.fillRect(0, 0, w, h);
    for (let n = 0; n < h; n++) {
      ctx.fillStyle = n % 3 === 0 ? "rgba(116,90,63,.13)" : "rgba(253,241,212,.10)";
      ctx.fillRect(0, n, w, 1);
    }
    for (let n = 0; n < w; n += 3) {
      ctx.fillStyle = n % 2 ? "rgba(98,77,53,.06)" : "rgba(255,245,212,.13)";
      ctx.fillRect(n, 0, 1, h);
    }
    for (const offset of [18, w - 42]) {
      ctx.fillStyle = "#967b5b";
      ctx.fillRect(offset, 0, 2, h);
      ctx.fillStyle = "#aa8d65";
      ctx.fillRect(offset + 6, 0, 8, h);
      ctx.fillStyle = "#e0cfad";
      ctx.fillRect(offset + 16, 0, 3, h);
      ctx.fillStyle = "#766d55";
      ctx.fillRect(offset + 21, 0, 2, h);
    }
  });
  const carpet = new THREE.Mesh(
    new THREE.BoxGeometry(5.35, 0.026, 3.59),
    new THREE.MeshStandardMaterial({ map: rugTexture, roughness: 1 })
  );
  carpet.name = "Wool flatweave";
  carpet.position.set(-0.45, 0.015, 1.12);
  carpet.receiveShadow = true;
  room.add(carpet);
  for (let i = 0; i < 90; i++) {
    const z = -0.66 + i * 0.04;
    const length = 0.035 + (i % 4) * 0.006;
    for (const x of [-3.14, 2.24]) box(x, 0.012, z, length, 0.008, 0.015, 0xd9c7a3, "cloth", false);
  }

  const paper = 0xe2d4b6;
  const covers = [0x884e37, 0x586756, 0xc39762, 0x6d7773, 0x9d8460, 0x643f32];
  function flatBook(x, y, z, w, h, d, angle, cover) {
    place(x, y, z, angle, () => {
      box(0, h / 2, 0, w - 0.014, h - 0.016, d - 0.015, paper);
      box(0, 0.006, 0, w, 0.012, d, cover, "cloth");
      box(0, h - 0.006, 0, w, 0.012, d, cover, "cloth");
      box(-w / 2 + 0.006, h / 2, 0, 0.014, h, d, cover, "cloth");
    });
  }
  function uprightBooks(x, y, z, count) {
    let cursor = x;
    for (let i = 0; i < count; i++) {
      const w = 0.043 + rand() * 0.058,
        h = 0.19 + rand() * 0.14,
        d = 0.16 + rand() * 0.035;
      box(cursor + w / 2, y + h / 2, z, w, h, d, covers[i % covers.length], "cloth");
      box(cursor + w / 2, y + h / 2, z - d * 0.49, w * 0.78, h * 0.97, 0.014, paper);
      box(cursor + w / 2, y + h - 0.044, z + d / 2 + 0.003, w * 0.74, 0.009, 0.004, 0xc6ad8b);
      cursor += w + 0.006;
    }
  }
  // Low floating sideboard with bevelled rails, repeated pulls and splayed legs.
  place(-3.6, 0, -3.07, 0, () => {
    for (const x of [-1.32, 1.32])
      for (const z of [-0.2, 0.21]) rod([x * 1.04, 0.015, z * 1.15], [x, 0.3, z], 0.048, darkWood, "wood", "taper");
    box(0, 0.55, 0, 3.05, 0.6, 0.61, walnut, "wood");
    box(0, 0.87, 0, 3.12, 0.065, 0.66, 0x996d4c, "wood");
    box(0, 0.275, 0.01, 3.09, 0.039, 0.63, darkWood, "wood");
    for (let i = 0; i < 4; i++) {
      const x = -1.135 + i * 0.757;
      box(x, 0.56, 0.319, 0.739, 0.52, 0.037, i % 2 ? 0x957050 : 0x876044, "wood");
      for (let j = 0; j < 11; j++) box(x - 0.316 + j * 0.063, 0.56, 0.342, 0.014, 0.49, 0.014, 0x79543e, "wood");
      box(x + 0.252, 0.71, 0.378, 0.091, 0.019, 0.055, 0x9e8352, "metal");
    }
    uprightBooks(-1.21, 0.905, -0.01, 8);
    flatBook(0.35, 0.905, 0.03, 0.44, 0.059, 0.31, -0.08, 0x484e40);
    flatBook(0.38, 0.964, 0.03, 0.4, 0.05, 0.27, 0.023, 0xbd855a);
    const clay = 0xb59471;
    oval(0.99, 1.08, 0.04, 0.139, 0.175, 0.139, clay, "glazed");
    cyl(0.99, 1.255, 0.04, 0.061, 0.13, clay, "glazed");
    cyl(0.99, 1.323, 0.04, 0.064, 0.01, 0x655544);
    for (const [endX, endY, endZ] of [
      [0.85, 1.72, -0.02],
      [1.08, 1.86, 0.01],
      [1.2, 1.67, 0.06],
      [0.99, 1.77, 0.12],
    ]) {
      rod([0.99, 1.31, 0.04], [endX, endY, endZ], 0.006, 0x70674f);
      for (let j = 0; j < 4; j++) {
        const t = 0.48 + j * 0.14;
        const xx = 0.99 + (endX - 0.99) * t,
          yy = 1.31 + (endY - 1.31) * t,
          zz = 0.04 + (endZ - 0.04) * t;
        part(
          "orb",
          "flat",
          0x8f8960,
          [xx + (j % 2 ? 0.031 : -0.031), yy + 0.015, zz],
          [0.04, 0.014, 0.012],
          [0, 0, j % 2 ? 0.5 : -0.5]
        );
      }
    }
  });

  // Bentwood lounge chair. Separate seat welts, end caps, cross-bars and a
  // curved rail give the silhouette a physical thickness from either side.
  place(-2.57, 0, 0.1, 0.34, () => {
    const frame = 0x815437,
      edge = 0xa37550;
    for (const side of [-1, 1]) {
      rod([side * 0.55, 0.022, 0.51], [side * 0.46, 0.52, 0.3], 0.058, frame, "wood", "taper");
      rod([side * 0.57, 0.022, -0.55], [side * 0.46, 0.48, -0.28], 0.06, frame, "wood", "taper");
      rod([side * 0.47, 0.49, -0.27], [side * 0.49, 1.05, -0.49], 0.048, frame, "wood");
      rod([side * 0.49, 0.48, 0.26], [side * 0.52, 0.75, 0.24], 0.038, frame, "wood");
      rod([side * 0.52, 0.75, 0.34], [side * 0.52, 0.81, -0.38], 0.052, edge, "wood");
      part("soft", "wood", edge, [side * 0.51, 0.775, -0.015], [0.12, 0.075, 0.82], [-0.085, 0, 0]);
      rod([side * 0.47, 0.41, 0.38], [side * 0.47, 0.46, -0.43], 0.047, frame, "wood");
    }
    rod([-0.48, 0.45, 0.38], [0.48, 0.45, 0.38], 0.047, frame, "wood");
    rod([-0.49, 0.87, -0.46], [0.49, 0.87, -0.46], 0.052, frame, "wood");
    part("soft", "cloth", 0x797c5c, [0, 0.49, 0.022], [0.98, 0.17, 0.91], [-0.045, 0, 0]);
    part("soft", "cloth", 0xa6a283, [0, 0.545, 0.019], [0.99, 0.18, 0.9], [-0.04, 0, 0]);
    part("soft", "cloth", 0x73795e, [0, 0.853, -0.402], [1.0, 0.74, 0.19], [-0.23, 0, 0]);
    part("soft", "cloth", 0xa3a182, [0, 0.857, -0.347], [0.984, 0.72, 0.17], [-0.23, 0, 0]);
    part("soft", "cloth", 0x956242, [-0.19, 0.77, -0.182], [0.46, 0.36, 0.15], [-0.28, -0.1, -0.08]);
  });

  // Low elliptic table, smoked oak with three turned legs.
  place(-2.11, 0, 1.65, -0.2, () => {
    for (const [x, z] of [
      [-0.48, 0.14],
      [0.37, 0.22],
      [0.11, -0.32],
    ]) {
      rod([x * 1.12, 0.036, z * 1.17], [x, 0.407, z], 0.048, 0x5a412d, "wood", "taper");
    }
    part("cylinder", "wood", 0x66492f, [0, 0.409, 0], [0.77, 0.07, 0.48]);
    part("cylinder", "wood", 0xa0774b, [0, 0.449, 0], [0.78, 0.049, 0.486]);
    flatBook(-0.21, 0.477, -0.045, 0.416, 0.056, 0.275, 0.1, 0x5a665b);
    flatBook(-0.202, 0.533, -0.04, 0.384, 0.045, 0.262, -0.085, 0xba8254);
    box(-0.23, 0.58, -0.051, 0.24, 0.003, 0.12, 0xd0ab80);
    // An espresso cup with its dark interior, rim and glazed handle.
    part("cylinder", "glazed", 0xb5a184, [0.31, 0.486, -0.012], [0.107, 0.018, 0.107]);
    cyl(0.31, 0.545, -0.012, 0.066, 0.095, 0xcac2a3, "glazed");
    cyl(0.31, 0.594, -0.012, 0.059, 0.006, 0x533e2d, "glazed");
    part("torus", "glazed", 0xd7cbb0, [0.31, 0.597, -0.012], [0.061, 0.061, 0.061], [-Math.PI / 2, 0, 0]);
    part("torus", "glazed", 0xc4b79a, [0.377, 0.553, -0.012], [0.029, 0.03, 0.031]);
  });

  // A slender brass standard lamp and pleated parchment shade.
  place(-4.03, 0, -1.49, 0, () => {
    cyl(0, 0.066, 0, 0.238, 0.112, 0x6d6350, "metal");
    cyl(0, 0.135, 0, 0.105, 0.038, 0xb49966, "metal");
    cyl(0, 0.85, 0, 0.021, 1.43, 0x947d52, "metal");
    oval(0, 1.52, 0, 0.059, 0.085, 0.059, 0xaf9360, "metal");
    part("shade", "shade", 0xe0c49a, [0, 1.7, 0], [0.35, 0.42, 0.35]);
    for (let i = 0; i < 48; i++) {
      const t = (i * TAU) / 48;
      rod(
        [0.35 * Math.cos(t), 1.49, 0.35 * Math.sin(t)],
        [0.21 * Math.cos(t), 1.91, 0.21 * Math.sin(t)],
        0.004,
        0xccb18b
      );
    }
    for (const [y, r] of [
      [1.49, 0.35],
      [1.91, 0.21],
    ])
      part("torus", "flat", 0xc4a47e, [0, y, 0], [r, r * 0.99, r * 0.18], [-Math.PI / 2, 0, 0]);
  });

  // Slender desk against the window, sectioned apron, writing implements,
  // open notebook and a small articulated green enamel task lamp.
  place(2.35, 0, -2.6, 0, () => {
    const desk = 0x9a704e;
    for (const x of [-1.11, 1.11])
      for (const z of [-0.3, 0.3]) {
        rod([x * 1.04, 0.018, z * 1.1], [x, 0.77, z], 0.044, 0x755138, "wood", "taper");
      }
    box(0, 0.79, 0, 2.58, 0.09, 0.88, desk, "wood");
    box(0, 0.692, -0.24, 2.35, 0.14, 0.09, 0x7d573e, "wood");
    box(-0.65, 0.684, 0.01, 0.8, 0.13, 0.5, 0x956a4a, "wood");
    box(-0.65, 0.687, 0.279, 0.16, 0.017, 0.026, 0xb59c6d, "metal");
    uprightBooks(-1.03, 0.84, -0.25, 4);
    place(0.08, 0.84, 0.09, -0.13, () => {
      box(-0.132, 0.011, 0, 0.258, 0.022, 0.3, 0xe1d6ba);
      box(0.131, 0.011, 0, 0.258, 0.022, 0.3, 0xe8dcc1);
      for (let n = 0; n < 7; n++) box(0.134, 0.023, -0.1 + n * 0.022, 0.156 - (n % 3) * 0.022, 0.001, 0.0015, 0xaaa294);
      rod([0.18, 0.028, 0.112], [0.32, 0.028, -0.096], 0.006, 0x826542, "wood");
    });
    place(0.85, 0.842, -0.11, 0, () => {
      cyl(0, 0.015, 0, 0.125, 0.03, 0x5c6855, "glazed");
      rod([0, 0.026, 0], [0.035, 0.37, -0.025], 0.015, 0x8f805d, "metal");
      rod([0.035, 0.37, -0.025], [-0.161, 0.49, -0.045], 0.012, 0x8f805d, "metal");
      part("shade", "shade", 0x687664, [-0.182, 0.433, -0.042], [0.113, 0.14, 0.113], [0, 0, -0.35]);
      oval(0.035, 0.369, -0.025, 0.027, 0.027, 0.027, 0xb49b69, "metal");
    });
  });

  // Each monstera blade is a perforated surface with a raised midrib. Stems
  // arise from the soil, turn upward, and meet the heart of individual leaves.
  place(2.43, 0, -0.42, -0.2, () => {
    for (const x of [-0.21, 0.21])
      for (const z of [-0.16, 0.16]) {
        rod([x * 1.28, 0.018, z * 1.24], [x, 0.32, z], 0.025, 0x745339, "wood");
      }
    cyl(0, 0.27, 0, 0.282, 0.055, 0x886347, "wood");
    part("pot", "glazed", 0xb68463, [0, 0.275, 0], [1, 1, 1]);
    cyl(0, 0.764, 0, 0.322, 0.015, 0x554637);
    part("torus", "glazed", 0xc49a76, [0, 0.786, 0], [0.343, 0.343, 0.13], [-Math.PI / 2, 0, 0]);
    const leaves = [
      [-0.56, 1.21, 0.22, 0.57, -1.18, 1.0, -0.21],
      [-0.61, 1.47, -0.05, 0.66, -1.3, 0.81, -0.25],
      [-0.37, 1.73, -0.15, 0.62, -0.94, 0.61, 0.16],
      [-0.1, 1.86, -0.18, 0.57, -0.18, 0.44, 0.05],
      [0.25, 1.73, -0.24, 0.64, 0.34, 0.48, -0.11],
      [0.48, 1.56, -0.03, 0.65, 0.94, 0.77, 0.2],
      [0.54, 1.33, 0.2, 0.63, 1.3, 0.96, 0.23],
      [0.2, 1.31, 0.39, 0.58, 0.71, 1.1, 0.07],
      [-0.19, 1.4, 0.35, 0.62, -0.34, 0.95, -0.03],
      [-0.3, 1.05, 0.29, 0.45, -0.88, 1.12, -0.04],
      [0.01, 1.55, 0.09, 0.47, 0.02, 0.62, -0.26],
      [-0.29, 1.55, -0.36, 0.48, -2.3, 0.66, -0.23],
      [0.3, 1.28, -0.35, 0.55, 2.36, 0.94, -0.17],
      [0.14, 1.1, 0.29, 0.43, 0.49, 1.13, 0.16],
    ];
    const greens = [0x4c6946, 0x526e4c, 0x66835d, 0x738e62, 0x56794e, 0x597649, 0x64865a];
    leaves.forEach(([x, y, z, size, heading, droop, roll], i) => {
      const start = [x * 0.16, 0.765, z * 0.16],
        elbow = [x * 0.4, 0.8 + (y - 0.8) * 0.63, z * 0.37];
      rod(start, elbow, 0.014, 0x788353);
      rod(elbow, [x, y, z], 0.011, 0x84915c);
      // The local Y axis describes the blade length. Tilting past horizontal
      // produces the natural downward drape of mature leaves.
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(droop + 0.48, heading, roll, "YXZ"));
      part("leaf", "leaf", greens[i % greens.length], [x, y, z], [size, size, size], q);
      const point = (t) =>
        V(0, t, 0.16 * Math.sin(t * Math.PI) - 0.15 * t * t + 0.004)
          .multiplyScalar(size)
          .applyQuaternion(q)
          .add(V(x, y, z))
          .toArray();
      for (let j = 0; j < 3; j++) rod(point(j * 0.26), point((j + 1) * 0.26), 0.0035, 0x8e9d67, "flat", "stem", false);
    });
  });

  // A wooden launch moored near the opposite quay gives the view outside a
  // human scale. The hull and cockpit are independently coloured ellipsoids.
  place(4.9, 0, -16.5, -0.17, () => {
    oval(0, -0.91, 0, 1.68, 0.3, 0.49, 0x615e50, "city", false);
    oval(0, -0.8, 0, 1.61, 0.2, 0.46, 0xbea37b, "city", false);
    oval(0, -0.69, 0, 1.12, 0.14, 0.36, 0x777e70, "city", false);
    box(-0.57, -0.46, -0.02, 0.7, 0.4, 0.58, 0xc5c4ac, "city", false);
    box(-0.58, -0.45, 0.28, 0.58, 0.25, 0.025, 0x8dada6, "city", false);
    box(-0.57, -0.24, -0.02, 0.83, 0.07, 0.66, 0xb8ae92, "city", false);
  });

  // Soft local grounding complements the directional daylight and remains
  // visible on low-power devices without shadow filtering.
  const shadowMap = paintedTexture(96, 96, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    g.addColorStop(0, "rgba(53,39,22,.56)");
    g.addColorStop(0.53, "rgba(53,39,22,.29)");
    g.addColorStop(1, "rgba(53,39,22,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  });
  const contactMat = new THREE.MeshBasicMaterial({
    map: shadowMap,
    transparent: true,
    depthWrite: false,
    opacity: 0.75,
    toneMapped: false,
  });
  for (const [x, z, w, d, y] of [
    [-2.57, 0.12, 1.69, 1.87, 0.032],
    [-2.11, 1.65, 1.68, 1.1, 0.032],
    [2.43, -0.42, 1.24, 1.14, 0.034],
    [-3.6, -3.07, 3.72, 1.06, 0.006],
    [2.35, -2.6, 3.12, 1.21, 0.006],
    [-4.03, -1.49, 0.83, 0.89, 0.007],
  ]) {
    const shadow = solo(new THREE.PlaneGeometry(w, d), contactMat, x, y, z);
    shadow.rotation.x = -Math.PI / 2;
    shadow.renderOrder = 1;
  }
  for (const { shape, material, cast, instances } of batches.values()) {
    const instanced = new THREE.InstancedMesh(geom[shape], mat[material], instances.length);
    instances.forEach(([matrix, color], i) => {
      instanced.setMatrixAt(i, matrix);
      instanced.setColorAt(i, tint.setHex(color));
    });
    instanced.name = material + " " + shape;
    instanced.castShadow = cast;
    instanced.receiveShadow = material !== "city";
    instanced.computeBoundingSphere();
    room.add(instanced);
  }

  const sky = new THREE.HemisphereLight(0xf3f7ff, 0xc8b8a2, 1.96);
  room.add(sky);
  const daylight = new THREE.DirectionalLight(0xffe5bb, 3.15);
  daylight.name = "Sun through the canal window";
  daylight.position.set(6.8, 7.5, -12.5);
  daylight.target.position.set(-0.5, 0, 0.9);
  room.add(daylight, daylight.target);
  daylight.castShadow = true;
  daylight.shadow.mapSize.set(1024, 1024);
  Object.assign(daylight.shadow.camera, { left: -7, right: 7, bottom: -6, top: 6, near: 0.5, far: 33 });
  daylight.shadow.camera.updateProjectionMatrix();
  daylight.shadow.normalBias = 0.012;
  daylight.shadow.bias = -0.00032;
  // Broad reflected window light lifts the figure and cools the wall in shade.
  const fill = new THREE.DirectionalLight(0xf0f4ff, 1.28);
  fill.position.set(4.0, 3.8, 5.2);
  room.add(fill);
  const bounce = new THREE.DirectionalLight(0xffdfb9, 0.32);
  bounce.position.set(-4, 2, 1);
  room.add(bounce);

  return {
    canWalk(x, z) {
      if (!Number.isFinite(x) || !Number.isFinite(z) || x < -5.09 || x > 5.07 || z < -3.38 || z > 4.46) return false;
      const blocked = (cx, cz, rx, rz) => Math.abs(x - cx) < rx && Math.abs(z - cz) < rz;
      return !(
        blocked(-3.6, -3.07, 1.79, 0.59) ||
        blocked(2.35, -2.6, 1.52, 0.69) ||
        blocked(-2.57, 0.1, 0.88, 0.93) ||
        blocked(-2.11, 1.65, 0.96, 0.71) ||
        Math.hypot(x - 2.43, z + 0.42) < 0.67 ||
        Math.hypot(x + 4.03, z + 1.49) < 0.46
      );
    },
  };
}
