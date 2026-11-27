import * as THREE from "../third-party/three-r160/three.module.min.js";

// Batch the rigid colored pieces on each moving limb into a single draw call.
export function clayParts(group, material) {
  const positions = [],
    normals = [],
    colors = [];
  const rotation = new THREE.Euler(),
    quaternion = new THREE.Quaternion(),
    matrix = new THREE.Matrix4();
  const v = new THREE.Vector3(),
    color = new THREE.Color();
  function add(geometry, tint, at = [0, 0, 0], size = [1, 1, 1], rotate = [0, 0, 0]) {
    const g = geometry.index ? geometry.toNonIndexed() : geometry;
    quaternion.setFromEuler(rotation.set(...rotate));
    matrix.compose(new THREE.Vector3(...at), quaternion, new THREE.Vector3(...size));
    g.applyMatrix4(matrix);
    color.set(tint);
    const p = g.getAttribute("position"),
      n = g.getAttribute("normal");
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      positions.push(v.x, v.y, v.z);
      v.fromBufferAttribute(n, i);
      normals.push(v.x, v.y, v.z);
      colors.push(color.r, color.g, color.b);
    }
    g.dispose();
    if (g !== geometry) geometry.dispose();
  }
  function ball(tint, at, size, rotate) {
    add(new THREE.SphereGeometry(1, 16, 12), tint, at, size, rotate);
  }
  function tube(tint, points, r, segments = 14) {
    const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
    add(new THREE.TubeGeometry(curve, segments, r, 6, false), tint);
  }
  function patch(tint, points) {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(points.flat(), 3));
    const idx = [];
    for (let i = 1; i < points.length - 1; i++) idx.push(0, i, i + 1);
    g.setIndex(idx);
    g.computeVertexNormals();
    add(g, tint);
  }
  function finish() {
    if (!positions.length) return;
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    const mesh = new THREE.Mesh(g, material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  return { add, ball, tube, patch, finish };
}
