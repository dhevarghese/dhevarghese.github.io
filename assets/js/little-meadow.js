import * as THREE from "../third-party/three-r160/three.module.min.js";
import { clayParts } from "./clay-parts.js";

export const stations = {
  library: {
    x: -1.79,
    z: 0.34,
    visit: [-0.69, 0.16],
    link: "Read about TinyLibrary",
  },
  game: {
    x: 1.92,
    z: -0.15,
    visit: [1.44, 0.29],
    link: "Explore PlaySuite",
  },
  coffee: {
    x: 0.92,
    z: 1.27,
    visit: [0.4, 1.05],
    link: "Visit Soos Talks",
  },
};
function stackOfBooks(p) {
  function book(x, y, z, w, h, d, rot, cover) {
    const cs = Math.cos(rot),
      sn = Math.sin(rot);
    function box(w, h, d, color, dx, dy, dz) {
      p.add(
        new THREE.BoxGeometry(w, h, d),
        color,
        [x + dx * cs + dz * sn, y + dy, z - dx * sn + dz * cs],
        [1, 1, 1],
        [0, rot, 0],
      );
    }
    box(w, h, d, "#e6d6b5", 0, h * 0.5, 0);
    for (const dy of [0, h]) box(w + 0.037, 0.028, d + 0.033, cover, 0, dy, 0);
    box(0.032, h, d + 0.034, cover, -w * 0.51, h * 0.5, 0);
    box(0.072, 0.017, 0.16, "#b9533b", w * 0.17, 0.03, d * 0.49);
  }
  book(0, 0.025, 0, 0.7, 0.122, 0.44, -0.08, "#42716b");
  book(0.015, 0.183, -0.015, 0.61, 0.103, 0.42, 0.19, "#b75d43");
  book(-0.025, 0.321, 0.012, 0.63, 0.086, 0.4, 0.025, "#dab45e");
  for (const side of [-1, 1]) {
    p.add(
      new THREE.BoxGeometry(0.276, 0.041, 0.344),
      "#eedebb",
      [side * 0.134, 0.476, 0],
      [1, 1, 1],
      [0, 0, side * 0.25],
    );
    for (let i = 0; i < 4; i++) {
      const x = side * (0.11 + (i % 2) * 0.014);
      p.add(
        new THREE.BoxGeometry(0.136 - i * 0.008, 0.005, 0.011),
        "#aa9d7a",
        [x, 0.501 + Math.abs(x) * 0.22, -0.102 + i * 0.057],
        [1, 1, 1],
        [0, 0, side * 0.25],
      );
    }
  }
}
function handheld(p) {
  const outline = new THREE.Shape(),
    w = 0.45,
    h = 0.66,
    r = 0.064;
  outline.moveTo(-w / 2 + r, 0);
  outline.lineTo(w / 2 - r, 0);
  outline.quadraticCurveTo(w / 2, 0, w / 2, r);
  outline.lineTo(w / 2, h - r);
  outline.quadraticCurveTo(w / 2, h, w / 2 - r, h);
  outline.lineTo(-w / 2 + r, h);
  outline.quadraticCurveTo(-w / 2, h, -w / 2, h - r);
  outline.lineTo(-w / 2, r);
  outline.quadraticCurveTo(-w / 2, 0, -w / 2 + r, 0);
  p.add(
    new THREE.ExtrudeGeometry(outline, {
      depth: 0.103,
      bevelEnabled: true,
      bevelSize: 0.012,
      bevelThickness: 0.011,
      bevelSegments: 3,
      curveSegments: 8,
    }),
    "#d37b56",
  );
  const rect = (x, y, w, h, z, ink) => p.add(new THREE.BoxGeometry(w, h, 0.014), ink, [x, y, z]);
  rect(0, 0.437, 0.372, 0.284, 0.113, "#3c5452");
  rect(0, 0.448, 0.309, 0.218, 0.125, "#a5c1a0");
  for (const [row, bits] of ["00100", "01110", "11111", "01010"].entries())
    for (let i = 0; i < bits.length; i++)
      if (bits[i] === "1") rect((i - 2) * 0.026, 0.472 - row * 0.021, 0.027, 0.022, 0.137, "#47746b");
  rect(-0.105, 0.189, 0.127, 0.041, 0.122, "#394442");
  rect(-0.104, 0.19, 0.043, 0.127, 0.125, "#394442");
  for (const [x, y] of [
    [0.085, 0.181],
    [0.147, 0.228],
  ])
    p.ball("#993d31", [x, y, 0.128], [0.029, 0.029, 0.017]);
  for (let i = 0; i < 3; i++) rect(0.062 + i * 0.044, 0.066, 0.016, 0.054, 0.118, "#ba6048");
}
function coffee(p) {
  const profile = [
    [0.1, 0.043],
    [0.135, 0.064],
    [0.17, 0.15],
    [0.192, 0.282],
    [0.192, 0.302],
    [0.177, 0.306],
    [0.165, 0.21],
  ];
  p.add(
    new THREE.LatheGeometry(
      profile.map(([x, y]) => new THREE.Vector2(x, y)),
      48,
    ),
    "#e6b06a",
  );
  p.add(new THREE.CylinderGeometry(0.179, 0.178, 0.008, 48), "#684531", [0, 0.28, 0]);
  p.add(new THREE.TorusGeometry(0.099, 0.025, 10, 30), "#cb8f53", [0.189, 0.186, 0], [0.9, 0.92, 1]);
  p.tube(
    "#e9c196",
    [
      [-0.087, 0.286, 0.021],
      [-0.042, 0.286, -0.026],
      [0.027, 0.286, -0.037],
      [0.07, 0.286, 0.009],
      [0.033, 0.286, 0.06],
      [-0.017, 0.286, 0.051],
      [-0.016, 0.286, 0.013],
      [0.024, 0.286, 0.006],
    ],
    0.009,
  );
}
export function createMeadow(scene, material) {
  const objects = new Map();
  for (const [id, sculpt] of Object.entries({ library: stackOfBooks, game: handheld, coffee })) {
    const group = new THREE.Group();
    group.position.set(stations[id].x, 0, stations[id].z);
    scene.add(group);
    const parts = clayParts(group, material);
    sculpt(parts);
    parts.finish();
    group.rotation.y = id === "game" ? 0.18 : id === "coffee" ? -0.46 : -0.22;
    objects.set(id, group);
  }
  // The saucer stays on the ground while the illustrated cup is in his hand.
  const saucer = new THREE.Group();
  saucer.position.copy(objects.get("coffee").position);
  scene.add(saucer);
  const ceramic = clayParts(saucer, material);
  ceramic.add(new THREE.CylinderGeometry(0.292, 0.23, 0.032, 48), "#538781", [0, 0.026, 0]);
  ceramic.finish();
  let seed = 93432;
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  const plot = new THREE.Group();
  scene.add(plot);
  const grass = clayParts(plot, material);
  const greens = ["#859561", "#879b73", "#a5aa75", "#708764"];
  for (let i = 0; i < 168; i++) {
    const a = random() * Math.PI * 2,
      r = Math.sqrt(random()),
      x = Math.cos(a) * r * 2.61,
      z = Math.sin(a) * r * 1.5;
    // Leave worn ground around the figure, the objects and their approach.
    if (
      (Math.abs(x) < 0.6 && z > -0.5 && z < 0.6) ||
      Object.values(stations).some((s) => Math.hypot(x - s.x, z - s.z) < 0.4)
    )
      continue;
    const h = 0.037 + random() * 0.07;
    for (let j = 0; j < 3; j++) {
      const dx = (random() - 0.5) * 0.075,
        dz = (random() - 0.5) * 0.075;
      grass.patch(greens[(i + j) % 4], [
        [x + dx - 0.012, 0.007, z + dz],
        [x + dx + 0.015, 0.007, z + dz + 0.013],
        [x + dx * 2, h * (0.65 + 0.35 * j), z + dz * 1.8],
      ]);
    }
    if (i % 10 === 0) {
      grass.tube(
        greens[3],
        [
          [x, 0.005, z],
          [x + 0.02, 0.1, z],
          [x + 0.025, 0.145, z + 0.008],
        ],
        0.009,
        3,
      );
      const color = i % 3 === 0 ? "#c57551" : "#f0dfb3";
      for (let j = 0; j < 5; j++) {
        const a = (j * Math.PI * 2) / 5;
        grass.ball(
          color,
          [x + 0.026 + 0.029 * Math.cos(a), 0.145, z + 0.009 + 0.029 * Math.sin(a)],
          [0.023, 0.014, 0.021],
        );
      }
      grass.ball("#d5a64c", [x + 0.026, 0.155, z + 0.008], [0.021, 0.013, 0.019]);
    }
    if (i % 5 === 0) grass.ball("#bcb69d", [x, 0.019, z], [0.046, 0.026, 0.035], [0, random() * 3, 0]);
  }
  grass.finish();
  const paper = document.createElement("canvas");
  paper.width = paper.height = 256;
  const ctx = paper.getContext("2d");
  const fade = ctx.createRadialGradient(128, 128, 2, 128, 128, 126);
  fade.addColorStop(0, "rgba(255,255,255,.9)");
  fade.addColorStop(0.67, "rgba(255,255,255,.45)");
  fade.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = fade;
  ctx.fillRect(0, 0, 256, 256);
  const mask = new THREE.CanvasTexture(paper);
  const wash = new THREE.Mesh(
    new THREE.PlaneGeometry(6.3, 3.9),
    new THREE.MeshBasicMaterial({
      map: mask,
      color: 0xbab895,
      transparent: true,
      opacity: 0.25,
      depthWrite: false,
    }),
  );
  wash.rotation.x = -Math.PI / 2;
  wash.position.y = -0.014;
  wash.renderOrder = -2;
  scene.add(wash);
  function contact(w, d, opacity) {
    const shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(w, d),
      new THREE.MeshBasicMaterial({
        map: mask,
        color: 0x50463d,
        opacity,
        transparent: true,
        depthWrite: false,
      }),
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.002;
    shadow.renderOrder = -1;
    scene.add(shadow);
    return shadow;
  }
  for (const [id, group] of objects) {
    const s = contact(id === "library" ? 1.07 : 0.78, id === "library" ? 0.67 : 0.52, 0.3);
    s.position.x = group.position.x;
    s.position.z = group.position.z;
  }
  return { objects, wash, footShadow: contact(1.05, 0.62, 0.34) };
}
