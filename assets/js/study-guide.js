import * as THREE from "../third-party/three-r160/three.module.min.js";
import { clayParts } from "./clay-parts.js";

const TAU = Math.PI * 2;
const headRows = [
  [0.026, 0.036, 0.045, 0.036],
  [0.04, 0.065, 0.067, 0.029],
  [0.065, 0.093, 0.09, 0.017],
  [0.1, 0.119, 0.108, 0.01],
  [0.135, 0.143, 0.124, 0.004],
  [0.18, 0.156, 0.138, 0.002],
  [0.225, 0.16, 0.141, 0.001],
  [0.266, 0.159, 0.14, 0.0],
  [0.305, 0.158, 0.14, -0.004],
  [0.343, 0.146, 0.132, -0.009],
  [0.377, 0.112, 0.1, -0.012],
  [0.4, 0.065, 0.062, -0.016],
  [0.407, 0.015, 0.018, -0.015],
];

function interpolate(rows, y) {
  let i = 1;
  while (i < rows.length - 1 && rows[i][0] < y) i++;
  const a = rows[i - 1],
    b = rows[i],
    k = THREE.MathUtils.clamp((y - a[0]) / (b[0] - a[0]), 0, 1);
  return a.slice(1).map((v, j) => v + (b[j + 1] - v) * k);
}

function surface(rows, segments, point) {
  const positions = [],
    uvs = [],
    indices = [];
  for (let j = 0; j < rows.length; j++) {
    for (let i = 0; i <= segments; i++) {
      positions.push(...point(rows[j], i / segments));
      uvs.push(i / segments, (rows[j][0] - rows[0][0]) / (rows[rows.length - 1][0] - rows[0][0]));
      if (i < segments && j < rows.length - 1) {
        const a = j * (segments + 1) + i,
          b = a + segments + 1;
        indices.push(a, a + 1, b, a + 1, b + 1, b);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

function loft(rows, segments = 26) {
  return surface(rows, segments, ([y, rx, rz, cz = 0], u) => {
    const a = (u - 0.5) * TAU;
    return [rx * Math.sin(a), y, rz * Math.cos(a) + cz];
  });
}

function makeTexture(w, h, paint) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  paint(canvas.getContext("2d"));
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function faceTexture() {
  return makeTexture(1024, 512, (c) => {
    c.setTransform(1024 / 400, 0, 0, 512 / 100, 512, 0);
    c.lineCap = "round";
    c.lineJoin = "round";
    const skin = c.createLinearGradient(0, 0, 0, 100);
    skin.addColorStop(0, "#c28861");
    skin.addColorStop(0.43, "#ce956c");
    skin.addColorStop(0.67, "#cc9067");
    skin.addColorStop(1, "#ac7052");
    c.fillStyle = skin;
    c.fillRect(-200, 0, 400, 100);
    function path(fill, draw, stroke, width = 1) {
      c.beginPath();
      draw();
      if (fill) {
        c.fillStyle = fill;
        c.fill();
      }
      if (stroke) {
        c.strokeStyle = stroke;
        c.lineWidth = width;
        c.stroke();
      }
    }
    function oval(x, y, rx, ry, color) {
      c.fillStyle = color;
      c.beginPath();
      c.ellipse(x, y, rx, ry, 0, 0, TAU);
      c.fill();
    }
    function blush(x, y, rx, ry, center) {
      c.save();
      c.translate(x, y);
      c.scale(rx, ry);
      const g = c.createRadialGradient(0, 0, 0, 0, 0, 1);
      g.addColorStop(0, center);
      g.addColorStop(1, "rgba(180,94,70,0)");
      c.fillStyle = g;
      c.fillRect(-1, -1, 2, 2);
      c.restore();
    }
    for (const side of [-1, 1]) {
      c.save();
      c.scale(side, 1);
      blush(51, 59, 22, 12, "rgba(183,86,70,.25)");
      c.save();
      c.translate(0, -4.2);
      path("#42332e", () => {
        c.moveTo(13, 36.5);
        c.bezierCurveTo(21, 30, 33, 30.5, 44, 35.5);
        c.quadraticCurveTo(38, 34.9, 33, 34.1);
        c.bezierCurveTo(23, 33.5, 18, 37, 13, 37.5);
        c.closePath();
      });
      c.restore();
      c.save();
      c.translate(29, 45.4);
      c.scale(0.91, 0.88);
      c.translate(-29, -45.4);
      path("#ffebcd", () => {
        c.moveTo(14.5, 46.9);
        c.bezierCurveTo(23, 40, 35, 39.8, 43, 45.1);
        c.bezierCurveTo(36, 50.2, 23, 51.1, 14.5, 46.9);
        c.closePath();
      });
      c.save();
      c.clip();
      oval(29, 45.4, 6.25, 4.2, "#644633");
      oval(28.7, 45.2, 3.85, 3.05, "#292729");
      oval(27.25, 43.9, 1.35, 0.83, "#fff1d9");
      c.restore();
      path(
        null,
        () => {
          c.moveTo(14.2, 46.8);
          c.bezierCurveTo(23.5, 39.9, 35.7, 40.6, 43.2, 45.1);
        },
        "#48342e",
        1.05,
      );
      path(
        null,
        () => {
          c.moveTo(21, 49.3);
          c.quadraticCurveTo(31, 51.0, 38.5, 47.7);
        },
        "rgba(143,86,63,.47)",
        0.7,
      );
      c.restore();
      path(
        null,
        () => {
          c.moveTo(14.4, 58.7);
          c.quadraticCurveTo(11.8, 61.5, 7.5, 60.6);
        },
        "rgba(132,73,53,.47)",
        0.8,
      );
      path(
        null,
        () => {
          c.moveTo(26.7, 68.1);
          c.quadraticCurveTo(30.7, 66.8, 31, 64.6);
        },
        "rgba(160,88,65,.47)",
        0.85,
      );
      c.restore();
    }
    c.save();
    c.translate(0, 2);
    c.scale(1.1, 1);
    path("#884a40", () => {
      c.moveTo(-25, 66.9);
      c.bezierCurveTo(-16, 69.0, -7, 68.5, 0, 68.8);
      c.bezierCurveTo(9, 68.7, 18, 67.9, 25, 65.8);
      c.bezierCurveTo(11, 78.6, -10, 78.5, -25, 66.9);
      c.closePath();
    });
    path("#ffedce", () => {
      c.moveTo(-21.9, 68.2);
      c.bezierCurveTo(-8, 70, 9, 69.8, 22.0, 67.2);
      c.bezierCurveTo(10, 74.8, -10, 75.0, -21.9, 68.2);
      c.closePath();
    });
    path(
      null,
      () => {
        c.moveTo(-10, 75.1);
        c.quadraticCurveTo(1.1, 77.5, 11.4, 74.4);
      },
      "rgba(214,139,111,.85)",
      1.02,
    );
    c.restore();
  });
}

function nose(x, y) {
  const bump = (cx, cy, rx, ry) => Math.exp(-(((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2));
  return (
    0.015 * bump(0, 0.205, 0.031, 0.055) +
    0.029 * bump(0, 0.176, 0.039, 0.031) +
    0.012 * (bump(-0.028, 0.173, 0.018, 0.015) + bump(0.028, 0.173, 0.018, 0.015)) -
    0.008 * (bump(-0.071, 0.234, 0.048, 0.025) + bump(0.071, 0.234, 0.048, 0.025))
  );
}
function headSkin() {
  const rows = Array.from({ length: 38 }, (_, i) => {
    const y = 0.026 + (0.381 * i) / 37;
    return [y, ...interpolate(headRows, y)];
  });
  return surface(rows, 72, ([y, rx, rz, cz], u) => {
    const a = (u - 0.5) * TAU,
      f = Math.cos(a),
      x = rx * Math.sin(a);
    return [x, y, cz + rz * f + (f > 0 ? nose(x, y) * Math.min(1, f * 3) : 0)];
  });
}

function addHair(parts) {
  const dark = "#2d292a",
    mid = "#3b3232";
  // The asymmetric hairline sweeps up from both ears and opens over the brow.
  const bands = Array.from({ length: 15 }, (_, i) => [i / 14]);
  const scalp = surface(bands, 52, ([t], u) => {
    const a = (u - 0.5) * TAU,
      front = Math.max(0, Math.cos(a));
    const edge =
      0.138 +
      0.049 * (1 + Math.cos(a)) +
      0.095 * front ** 3 +
      0.011 * Math.cos(7 * a + 0.3) +
      0.006 * Math.sin(10 * a - 1);
    const h = edge + (0.469 - edge) * Math.sin((t * Math.PI) / 2);
    const phi = (h - 0.267) / 0.205;
    const radial = Math.sqrt(Math.max(0.001, 1 - phi * phi));
    const ripple = 1 + 0.027 * Math.cos(a * 7 + 0.6) + 0.016 * Math.cos(a * 13 + 1.5 * t);
    return [-0.007 + 0.187 * Math.sin(a) * radial * ripple, h, -0.009 + 0.157 * Math.cos(a) * radial * ripple];
  });
  parts.add(scalp, dark);
  // Each curl tapers at the tips; angled lobes break the silhouette of the cap.
  function lock([x, y, z, rx, ry, rz, tilt, tone]) {
    const g = new THREE.SphereGeometry(1, 14, 12),
      p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const px = p.getX(i),
        py = p.getY(i),
        pz = p.getZ(i),
        a = Math.atan2(px, pz);
      const k = 1 + 0.11 * Math.sin(3 * a + py * 3.4) + 0.035 * Math.cos(5 * a + 0.8);
      p.setXYZ(i, px * k + 0.088 * py * py, py, pz * k);
    }
    g.computeVertexNormals();
    parts.add(g, tone ?? mid, [x, y, z], [rx, ry, rz], [0, 0, tilt]);
  }
  [
    [-0.119, 0.351, 0.093, 0.064, 0.061, 0.055, -0.6],
    [-0.077, 0.389, 0.103, 0.069, 0.049, 0.051, -0.28],
    [-0.025, 0.377, 0.131, 0.052, 0.049, 0.042, -0.83, dark],
    [0.021, 0.395, 0.123, 0.052, 0.046, 0.043, 0.34],
    [0.072, 0.376, 0.119, 0.059, 0.042, 0.044, 0.66],
    [0.121, 0.351, 0.086, 0.045, 0.058, 0.049, 0.52],
    [-0.155, 0.31, 0.053, 0.045, 0.062, 0.054, -0.32],
    [0.152, 0.304, 0.058, 0.045, 0.061, 0.048, 0.3],
    [-0.155, 0.242, 0.039, 0.023, 0.048, 0.038, -0.15, mid],
    [0.153, 0.233, 0.039, 0.023, 0.045, 0.035, 0.12, dark],
    [-0.156, 0.297, -0.025, 0.045, 0.067, 0.059, -0.08, dark],
    [0.162, 0.274, -0.024, 0.038, 0.063, 0.048, 0.12, dark],
    [-0.132, 0.223, -0.069, 0.043, 0.064, 0.05, -0.24, dark],
    [0.133, 0.22, -0.077, 0.039, 0.065, 0.053, 0.3, dark],
    [-0.081, 0.198, -0.119, 0.056, 0.057, 0.04, -0.2],
    [0.051, 0.192, -0.132, 0.065, 0.051, 0.037, 0.26, dark],
    [-0.097, 0.422, 0.018, 0.063, 0.047, 0.077, -0.08],
    [-0.019, 0.436, 0.007, 0.076, 0.046, 0.071, 0.17],
    [0.072, 0.428, 0.015, 0.073, 0.047, 0.07, 0.3],
    [0.113, 0.394, -0.053, 0.062, 0.057, 0.071, -0.38],
    [-0.087, 0.379, -0.102, 0.075, 0.06, 0.055, 0.4],
    [0.01, 0.353, -0.135, 0.091, 0.075, 0.043, 0.1, dark],
  ].forEach(lock);
  // Visible coiled ridges travel over the outer faces of the fringe. Their
  // individual ends taper back into the hair instead of stopping abruptly.
  for (const [x, y, z, rx, ry, rz, tilt, phase] of [
    [-0.119, 0.351, 0.093, 0.064, 0.061, 0.055, -0.6, 0.3],
    [-0.077, 0.389, 0.103, 0.069, 0.049, 0.051, -0.28, 1.3],
    [-0.025, 0.377, 0.131, 0.052, 0.049, 0.042, -0.83, -0.6],
    [0.021, 0.395, 0.123, 0.052, 0.046, 0.043, 0.34, 1.5],
    [0.072, 0.376, 0.119, 0.059, 0.042, 0.044, 0.66, -0.45],
    [0.121, 0.351, 0.086, 0.045, 0.058, 0.049, 0.52, 0.85],
    [-0.155, 0.31, 0.053, 0.045, 0.062, 0.054, -0.32, 1.1],
    [0.152, 0.304, 0.058, 0.045, 0.061, 0.048, 0.3, -1.0],
    [-0.097, 0.422, 0.018, 0.063, 0.047, 0.077, -0.08, 0.2],
    [0.072, 0.428, 0.015, 0.073, 0.047, 0.07, 0.3, 0.6],
  ]) {
    const points = [];
    for (let i = 0; i < 13; i++) {
      const t = i / 12,
        a = phase + 4.85 * t,
        r = 0.69 - 0.34 * t,
        u = Math.cos(a) * r,
        v = Math.sin(a) * r;
      const w = Math.sqrt(1 - u * u - v * v),
        longitude = Math.atan2(u, w);
      const ripple = 1 + 0.11 * Math.sin(3 * longitude + v * 3.4) + 0.035 * Math.cos(5 * longitude + 0.8);
      const px = (u * ripple + 0.088 * v * v) * rx,
        py = v * ry;
      points.push([
        x + px * Math.cos(tilt) - py * Math.sin(tilt),
        y + px * Math.sin(tilt) + py * Math.cos(tilt),
        z + rz * w * ripple + 0.0012,
      ]);
    }
    const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
    const g = new THREE.TubeGeometry(curve, 18, 0.0033, 6, false),
      positions = g.attributes.position,
      v = new THREE.Vector3();
    for (let ring = 0; ring <= 18; ring++) {
      const t = ring / 18,
        center = curve.getPointAt(t),
        radius = 0.12 + 0.88 * Math.sin(t * Math.PI) ** 0.55;
      for (let j = 0; j <= 6; j++) {
        const i = ring * 7 + j;
        v.fromBufferAttribute(positions, i).sub(center).multiplyScalar(radius).add(center);
        positions.setXYZ(i, v.x, v.y, v.z);
      }
    }
    g.computeVertexNormals();
    parts.add(g, "#55443d");
  }
}

function addHead(group, clay) {
  const matte = new THREE.MeshStandardMaterial({ map: faceTexture(), roughness: 0.86 });
  const skin = new THREE.Mesh(headSkin(), matte);
  skin.castShadow = true;
  skin.receiveShadow = true;
  group.add(skin);
  const parts = clayParts(group, clay);
  for (const side of [-1, 1]) {
    parts.ball("#bd805c", [side * 0.153, 0.186, -0.002], [0.029, 0.049, 0.025], [0.05, 0, side * -0.12]);
    parts.ball("#9c674e", [side * 0.169, 0.19, 0.011], [0.014, 0.026, 0.011], [0, 0, side * -0.17]);
  }
  addHair(parts);
  parts.finish();
  const wire = new THREE.MeshStandardMaterial({
    vertexColors: true,
    metalness: 0.32,
    roughness: 0.4,
    side: THREE.DoubleSide,
  });
  const frames = clayParts(group, wire),
    tone = "#8a6c51";
  for (const side of [-1, 1]) {
    const pts = [];
    for (let i = 0; i <= 32; i++) {
      const a = (TAU * i) / 32,
        x = side * (0.071 + 0.06 * Math.cos(a)),
        y = 0.233 + 0.039 * Math.sin(a);
      pts.push([x, y, 0.16 - 0.035 * (Math.abs(x) / 0.14) ** 2]);
    }
    frames.tube(tone, pts, 0.0032, 42);
    frames.tube(
      tone,
      [
        [side * 0.131, 0.236, 0.128],
        [side * 0.151, 0.246, 0.069],
        [side * 0.164, 0.23, 0.02],
        [side * 0.164, 0.202, -0.019],
      ],
      0.00305,
      16,
    );
  }
  frames.tube(
    tone,
    [
      [-0.012, 0.24, 0.16],
      [0, 0.246, 0.165],
      [0.012, 0.24, 0.16],
    ],
    0.0032,
    10,
  );
  frames.finish();
}

function addTorso(body, clay) {
  const fabric = makeTexture(512, 512, (c) => {
    c.fillStyle = "#303434";
    c.fillRect(0, 0, 512, 512);
    for (let j = 0; j < 13; j++)
      for (let i = 0; i < 25; i++) {
        const x = (i + (j % 2) * 0.47) * 21.5,
          y = j * 43 + 9;
        c.strokeStyle = "#79756a";
        c.lineWidth = 1.45;
        c.beginPath();
        c.moveTo(x, y - 2.8);
        c.lineTo(x + 2.1, y);
        c.lineTo(x, y + 3.1);
        c.lineTo(x - 2.1, y);
        c.closePath();
        c.stroke();
      }
    c.fillStyle = "#272c2c";
    c.fillRect(251, 0, 9, 512);
    c.fillStyle = "#797262";
    for (let y = 58; y < 510; y += 72) {
      c.beginPath();
      c.arc(255.8, y, 2.6, 0, TAU);
      c.fill();
    }
  });
  const shirtRows = [
    [0.018, 0.135, 0.092, 0.0],
    [0.075, 0.158, 0.105, 0.004],
    [0.26, 0.17, 0.106, 0],
    [0.396, 0.19, 0.11, -0.002],
    [0.454, 0.181, 0.111, -0.003],
    [0.5, 0.113, 0.082, 0.004],
    [0.528, 0.072, 0.065, 0.003],
  ];
  const shirt = new THREE.Mesh(
    loft(shirtRows, 36),
    new THREE.MeshStandardMaterial({ map: fabric, roughness: 0.93 }),
  );
  shirt.castShadow = true;
  body.add(shirt);
  const parts = clayParts(body, clay);
  parts.add(
    loft([
      [0.484, 0.066, 0.065, 0.002],
      [0.515, 0.079, 0.071, 0.003],
      [0.616, 0.068, 0.063, 0.002],
      [0.636, 0.055, 0.058, 0.001],
    ]),
    "#b9805d",
  );
  const coatRows = [
    [-0.01, 0.161, 0.111, 0.002, 0.33],
    [0.003, 0.174, 0.119, 0.004, 0.35],
    [0.048, 0.177, 0.118, 0.004, 0.35],
    [0.2, 0.177, 0.118, 0.002, 0.35],
    [0.34, 0.187, 0.118, 0, 0.41],
    [0.413, 0.205, 0.126, -0.006, 0.53],
    [0.451, 0.205, 0.122, -0.009, 0.65],
    [0.481, 0.163, 0.11, -0.006, 0.71],
    [0.509, 0.114, 0.087, -0.004, 0.61],
    [0.518, 0.092, 0.074, -0.003, 0.52],
  ];
  const jacket = surface(coatRows, 36, ([y, rx, rz, cz, opening], u) => {
    const a = opening + u * (TAU - 2 * opening);
    return [Math.sin(a) * rx, y, Math.cos(a) * rz + cz];
  });
  parts.add(jacket, "#326557");
  for (const side of [-1, 1]) {
    const edge = coatRows.map(([y, rx, rz, cz, opening]) => [
      side * rx * Math.sin(opening),
      y,
      cz + rz * Math.cos(opening) + 0.002,
    ]);
    parts.tube("#285346", edge, 0.0044, 20);
    parts.patch("#427967", [
      [side * 0.072, 0.496, 0.056],
      [side * 0.091, 0.505, 0.05],
      [side * 0.131, 0.448, 0.091],
      [side * 0.105, 0.428, 0.106],
      [side * 0.12, 0.418, 0.106],
      [side * 0.071, 0.328, 0.112],
      [side * 0.083, 0.423, 0.108],
    ]);
    parts.patch("#393b37", [
      [side * 0.019, 0.514, 0.066],
      [side * 0.065, 0.509, 0.05],
      [side * 0.088, 0.466, 0.088],
      [side * 0.049, 0.45, 0.1],
    ]);
    parts.tube(
      "#50816d",
      [
        [side * 0.114, 0.214, 0.093],
        [side * 0.136, 0.218, 0.075],
        [side * 0.154, 0.227, 0.058],
      ],
      0.0027,
      8,
    );
  }
  parts.tube(
    "#578571",
    [
      [-0.155, 0.35, 0.074],
      [-0.142, 0.347, 0.084],
      [-0.126, 0.347, 0.092],
      [-0.115, 0.349, 0.095],
    ],
    0.0028,
    10,
  );
  parts.add(
    loft([
      [-0.043, 0.125, 0.084, 0],
      [-0.029, 0.15, 0.094, 0],
      [0.024, 0.164, 0.102, 0],
      [0.068, 0.148, 0.097, 0],
    ]),
    "#b5a389",
  );
  parts.finish();
}

function makeArm(body, side, clay) {
  const shoulder = new THREE.Group();
  shoulder.position.set(side * 0.177, 0.431, 0);
  body.add(shoulder);
  const elbow = new THREE.Group();
  elbow.position.set(0, -0.207, 0.001);
  shoulder.add(elbow);
  const sleeve = clayParts(shoulder, clay);
  sleeve.add(
    loft(
      [
        [-0.231, 0.051, 0.055, 0.002],
        [-0.209, 0.057, 0.057, 0.003],
        [-0.141, 0.061, 0.065, 0],
        [-0.068, 0.071, 0.073, -0.003],
        [0.014, 0.076, 0.077, -0.004],
        [0.039, 0.065, 0.066, -0.005],
        [0.06, 0.041, 0.047, -0.007],
        [0.067, 0.02, 0.023, -0.008],
        [0.07, 0.001, 0.001, -0.008],
      ],
      20,
    ),
    "#356b5a",
  );
  sleeve.finish();
  const fore = clayParts(elbow, clay);
  fore.add(
    loft(
      [
        [-0.175, 0.045, 0.043, 0],
        [-0.157, 0.052, 0.051, 0],
        [-0.104, 0.05, 0.054, 0.001],
        [-0.034, 0.057, 0.06, 0.001],
        [0.013, 0.055, 0.058, 0],
        [0.037, 0.047, 0.043, 0],
      ],
      20,
    ),
    "#306351",
  );
  fore.add(
    loft(
      [
        [-0.183, 0.044, 0.043, 0.002],
        [-0.175, 0.05, 0.047, 0.001],
        [-0.148, 0.051, 0.051, 0.001],
      ],
      20,
    ),
    "#3e725f",
  );
  fore.ball("#c78c65", [0, -0.205, 0.002], [0.041, 0.064, 0.033], [0, -side * 0.2, side * 0.03]);
  fore.ball("#d39569", [-side * 0.03, -0.204, 0.021], [0.018, 0.037, 0.02], [-0.4, 0, -side * 0.24]);
  if (side < 0) {
    const center = [0.002, -0.155, 0.055],
      angle = 1.0,
      matrix = new THREE.Matrix4().makeRotationX(angle);
    const notebook = (tint, w, h, d, offset) => {
      const shape = new THREE.Shape(),
        r = 0.009;
      shape.moveTo(-w / 2 + r, -h / 2);
      shape.lineTo(w / 2 - r, -h / 2);
      shape.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r);
      shape.lineTo(w / 2, h / 2 - r);
      shape.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2);
      shape.lineTo(-w / 2 + r, h / 2);
      shape.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r);
      shape.lineTo(-w / 2, -h / 2 + r);
      shape.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2);
      const g = new THREE.ExtrudeGeometry(shape, { depth: d, bevelEnabled: false, curveSegments: 3 });
      g.translate(0, 0, offset);
      g.applyMatrix4(matrix);
      fore.add(g, tint, center);
    };
    notebook("#925e45", 0.147, 0.192, 0.006, -0.013);
    notebook("#ddcca7", 0.141, 0.186, 0.014, -0.007);
    notebook("#ae7959", 0.148, 0.193, 0.006, 0.007);
    const local = (x, y, z) =>
      new THREE.Vector3(x, y, z)
        .applyMatrix4(matrix)
        .add(new THREE.Vector3(...center))
        .toArray();
    fore.tube(
      "#514b43",
      [local(0.048, -0.096, 0.013), local(0.048, 0, 0.014), local(0.048, 0.096, 0.013)],
      0.0028,
      6,
    );
  }
  fore.finish();
  return { shoulder, elbow };
}

function makeLeg(hips, side, clay) {
  const thigh = new THREE.Group();
  thigh.position.set(side * 0.082, 0, 0);
  hips.add(thigh);
  const shin = new THREE.Group();
  shin.position.y = -0.323;
  thigh.add(shin);
  const foot = new THREE.Group();
  foot.position.y = -0.319;
  shin.add(foot);
  const upper = clayParts(thigh, clay);
  upper.add(
    loft(
      [
        [-0.348, 0.059, 0.063, 0.001],
        [-0.313, 0.067, 0.068, 0.004],
        [-0.2, 0.072, 0.084, 0],
        [-0.09, 0.082, 0.091, -0.005],
        [0.012, 0.089, 0.091, -0.002],
        [0.045, 0.077, 0.076, 0],
      ],
      22,
    ),
    "#bdab90",
  );
  upper.finish();
  const lower = clayParts(shin, clay);
  lower.add(
    loft(
      [
        [-0.295, 0.052, 0.05, 0],
        [-0.261, 0.058, 0.055, -0.001],
        [-0.176, 0.064, 0.07, -0.005],
        [-0.106, 0.068, 0.077, -0.013],
        [-0.045, 0.064, 0.071, -0.005],
        [0.021, 0.065, 0.063, 0],
      ],
      22,
    ),
    "#c3b296",
  );
  lower.add(
    loft(
      [
        [-0.301, 0.053, 0.049, 0.001],
        [-0.292, 0.059, 0.055, 0],
        [-0.27, 0.058, 0.055, 0],
      ],
      22,
    ),
    "#b3a085",
  );
  lower.finish();
  const shoe = clayParts(foot, clay);
  shoe.add(
    loft(
      [
        [-0.083, 0.052, 0.1, 0.029],
        [-0.08, 0.058, 0.103, 0.03],
        [-0.062, 0.061, 0.109, 0.035],
        [-0.055, 0.06, 0.109, 0.035],
      ],
      24,
    ),
    "#d3c3a5",
  );
  shoe.add(
    loft(
      [
        [-0.056, 0.06, 0.106, 0.035],
        [-0.031, 0.059, 0.103, 0.038],
        [-0.015, 0.055, 0.091, 0.029],
        [0.0, 0.052, 0.07, 0.008],
        [0.022, 0.048, 0.056, -0.007],
        [0.033, 0.047, 0.051, -0.009],
      ],
      24,
    ),
    "#885e46",
  );
  for (let j = 0; j < 3; j++) {
    const y = 0.004 - j * 0.008,
      z = 0.056 + j * 0.013;
    shoe.tube(
      "#d1bb9b",
      [
        [-0.028, y, z],
        [0, y + 0.004, z + 0.004],
        [0.028, y, z],
      ],
      0.0028,
      6,
    );
  }
  shoe.finish();
  return { thigh, shin, foot };
}

export function createStudyGuide() {
  const object = new THREE.Group();
  object.name = "Dheeraj";
  const clay = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.87, side: THREE.DoubleSide });
  const hips = new THREE.Group();
  object.add(hips);
  const body = new THREE.Group();
  hips.add(body);
  addTorso(body, clay);
  const head = new THREE.Group();
  head.position.set(0, 0.55, 0);
  body.add(head);
  addHead(head, clay);
  const arms = [makeArm(body, -1, clay), makeArm(body, 1, clay)],
    legs = [makeLeg(hips, -1, clay), makeLeg(hips, 1, clay)];
  const lanternMount = new THREE.Group();
  lanternMount.name = "Lantern grip";
  lanternMount.position.set(0.007, -0.238, 0.019);
  arms[1].elbow.add(lanternMount);
  function pose(phase = 0, stride = 0) {
    const step = THREE.MathUtils.clamp(stride, 0, 1),
      wave = Math.sin(phase);
    hips.position.y = 0.701 + 0.01 * step * (1 - Math.cos(phase * 2)) * 0.5;
    body.rotation.set(
      0.012 + 0.017 * step,
      -0.045 * (1 - step) + 0.06 * wave * step,
      0.029 * (1 - step) - 0.013 * wave * step,
    );
    head.rotation.set(
      -0.017 + 0.012 * step * Math.cos(phase * 2),
      0.085 * (1 - step) - 0.038 * wave * step,
      -0.044 + 0.018 * step - 0.006 * wave * step,
    );
    for (let i = 0; i < 2; i++) {
      const side = i === 0 ? -1 : 1,
        p = phase + i * Math.PI,
        s = Math.sin(p),
        lift = Math.max(0, s);
      const z = -Math.cos(p) * 0.143 * step - side * 0.028 * (1 - step),
        y = 0.083 + 0.09 * lift * lift * step;
      const down = hips.position.y - y,
        d = Math.min(0.6419, Math.hypot(down, z));
      const knee = Math.acos(
        THREE.MathUtils.clamp((d * d - 0.323 ** 2 - 0.319 ** 2) / (2 * 0.323 * 0.319), -1, 1),
      );
      const hip = Math.atan2(-z, down) - Math.atan2(0.319 * Math.sin(knee), 0.323 + 0.319 * Math.cos(knee));
      legs[i].thigh.rotation.x = hip;
      legs[i].shin.rotation.x = knee;
      legs[i].foot.rotation.x = -hip - knee + 0.1 * lift * step * Math.cos(p);
      legs[i].foot.rotation.y = side * 0.11 * (1 - step * 0.7);
      legs[i].thigh.rotation.z = side * (i === 0 ? 0.064 : 0.038) * (1 - step * 0.7);
      legs[i].foot.rotation.z = -legs[i].thigh.rotation.z;
      const book = i === 0;
      arms[i].shoulder.rotation.set(
        (book ? -0.23 : 0.055) - Math.cos(p) * (book ? 0.12 : 0.33) * step,
        side * 0.07,
        side * (book ? 0.165 : 0.16),
      );
      arms[i].elbow.rotation.set((book ? -1.05 : -0.32) - 0.075 * lift * step, 0, book ? 0.28 : -0.14);
    }
    lanternMount.quaternion
      .copy(body.quaternion)
      .multiply(arms[1].shoulder.quaternion)
      .multiply(arms[1].elbow.quaternion)
      .invert();
  }
  pose();
  return { object, pose, lanternMount };
}
