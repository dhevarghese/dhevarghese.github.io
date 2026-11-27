import * as THREE from "../third-party/three-r160/three.module.min.js";

const frame = document.querySelector("[data-world]");
const canvas = frame.querySelector("canvas");
const still = frame.querySelector(".variation-still");
const controls = document.getElementById("world-controls");
const status = document.querySelector(".world-status");
const tools = frame.querySelector(".world-tools");
const reduced = matchMedia("(prefers-reduced-motion: reduce)");

function showStill() {
  frame.removeAttribute("data-ready");
  canvas.hidden = true;
  still.hidden = false;
  tools.hidden = true;
  controls.hidden = true;
  status.hidden = false;
}

// Route from the clicked point around furniture or roots. Straight segments
// use the same collision surface as walking with the keyboard.
function makeNavigator(canWalk) {
  const step = 0.25,
    cols = 49,
    rows = 41;
  let cells;
  const point = (i) => ({ x: (i % cols) * step - 6, z: Math.floor(i / cols) * step - 5 });
  function clear(from, to) {
    const n = Math.ceil(Math.hypot(to.x - from.x, to.z - from.z) / 0.1);
    for (let k = 1; k <= n; k++) {
      if (!canWalk(from.x + ((to.x - from.x) * k) / n, from.z + ((to.z - from.z) * k) / n)) return false;
    }
    return true;
  }
  function nearest(p) {
    let choice = -1,
      distance = 0.75;
    for (let i = 0; i < cells.length; i++) {
      if (!cells[i]) continue;
      const q = point(i);
      const d = Math.hypot(p.x - q.x, p.z - q.z);
      if (d < distance) {
        distance = d;
        choice = i;
      }
    }
    return choice;
  }
  return function route(from, to) {
    if (clear(from, to)) return [to];
    cells ??= Uint8Array.from({ length: rows * cols }, (_, i) => {
      const p = point(i);
      return canWalk(p.x, p.z);
    });
    const start = nearest(from),
      goal = nearest(to);
    if (start < 0 || goal < 0) return [];
    const previous = new Int16Array(cells.length).fill(-1);
    const queue = [start];
    previous[start] = start;
    for (let read = 0; read < queue.length && previous[goal] === -1; read++) {
      const i = queue[read];
      for (const next of [i - 1, i + 1, i - cols, i + cols]) {
        if (!cells[next] || previous[next] !== -1 || Math.abs((i % cols) - (next % cols)) > 1) continue;
        if (!clear(point(i), point(next))) continue;
        previous[next] = i;
        queue.push(next);
      }
    }
    if (previous[goal] < 0) return [];
    const path = [];
    for (let i = goal; i !== start; i = previous[i]) path.push(point(i));
    path.push(point(start));
    path.reverse();
    if (canWalk(to.x, to.z) && clear(path[path.length - 1], to)) path.push(to);
    const corners = [];
    let origin = from;
    for (let i = 0; i < path.length; ) {
      let end = i;
      while (end + 1 < path.length && clear(origin, path[end + 1])) end++;
      origin = path[end];
      corners.push(origin);
      i = end + 1;
    }
    return corners;
  };
}

function makeLantern(socket) {
  const lantern = new THREE.Group();
  const brass = new THREE.MeshStandardMaterial({ color: 0x74532c, metalness: 0.45, roughness: 0.4 });
  const glass = new THREE.MeshStandardMaterial({ color: 0xffdb91, emissive: 0xffa840, emissiveIntensity: 1.5 });
  function piece(geometry, material, y) {
    const part = new THREE.Mesh(geometry, material);
    part.position.y = y;
    lantern.add(part);
    return part;
  }
  piece(new THREE.TorusGeometry(0.052, 0.009, 5, 12), brass, -0.045);
  piece(new THREE.ConeGeometry(0.108, 0.075, 6), brass, -0.12);
  piece(new THREE.CylinderGeometry(0.075, 0.069, 0.125, 6), glass, -0.207);
  piece(new THREE.CylinderGeometry(0.096, 0.08, 0.035, 6), brass, -0.284);
  const light = new THREE.PointLight(0xffae61, 5.5, 5);
  light.position.set(0, -0.19, 0.035);
  light.castShadow = true;
  light.shadow.mapSize.set(256, 256);
  light.shadow.camera.near = 0.16;
  light.shadow.camera.far = 5;
  light.shadow.normalBias = 0.025;
  light.shadow.bias = -0.001;
  lantern.add(light);
  socket.add(lantern);
  return (enabled) => {
    light.visible = enabled;
    glass.emissiveIntensity = enabled ? 1.5 : 0;
    glass.color.setHex(enabled ? 0xffdb91 : 0x887762);
  };
}

async function start() {
  const grove = frame.dataset.world === "grove";
  const [{ createStudyGuide }, environment] = await Promise.all([
    import("./study-guide.js"),
    grove ? import("./forest-environment.js") : import("./study-environment.js"),
  ]);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !grove, powerPreference: "high-performance" });
  renderer.shadowMap.enabled = true;
  // A camera turn or a firefly flicker does not change what casts a shadow.
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const scene = new THREE.Scene();
  const world = grove ? environment.createForest(scene) : environment.createStudy(scene);
  const guide = createStudyGuide();
  const actor = guide.object;
  scene.add(actor);
  const camera = grove ? new THREE.OrthographicCamera() : new THREE.PerspectiveCamera(41, 1, 0.08, 90);
  camera.near = 0.08;
  camera.far = 90;
  const route = makeNavigator(world.canWalk);
  const keys = new Set();
  const focus = new THREE.Vector3();
  const ray = new THREE.Raycaster();
  const ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const tap = new THREE.Vector3();
  const projection = new THREE.Vector2();
  let initYaw = grove ? 0.47 : 0.34;
  const initPitch = grove ? 0.52 : 0.205;
  const clamp = THREE.MathUtils.clamp;
  let yaw, pitch, phase, stride, path, dragging;
  let elapsed = 0,
    previous = 0,
    animation = 0,
    visible = true;
  let width = 0,
    height = 0;
  const destination = new THREE.Vector3();
  const marker = new THREE.Mesh(
    new THREE.RingGeometry(0.11, 0.14, grove ? 10 : 32),
    new THREE.MeshBasicMaterial({
      color: grove ? 0xffd892 : 0x256857,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    })
  );
  marker.rotation.x = -Math.PI / 2;
  marker.visible = false;
  scene.add(marker);

  function positionCamera(dt, reset = false) {
    // A little follow leaves the architecture in frame as the visitor moves.
    destination.set(
      actor.position.x * (grove ? 0.72 : 0.68),
      grove ? 0.66 : 1.0,
      grove ? actor.position.z * 0.64 - 0.82 : actor.position.z * 0.58 - 0.36
    );
    if (reset || reduced.matches) focus.copy(destination);
    else focus.lerp(destination, 1 - Math.exp(-dt * 7));
    const radius = grove ? 10 : width < height ? 5.48 : 6.22;
    camera.position.set(
      focus.x + Math.sin(yaw) * Math.cos(pitch) * radius,
      focus.y + Math.sin(pitch) * radius,
      focus.z + Math.cos(yaw) * Math.cos(pitch) * radius
    );
    camera.lookAt(focus);
    camera.updateMatrixWorld();
  }
  function resetWalk() {
    keys.clear();
    path = [];
    marker.visible = false;
    yaw = initYaw;
    pitch = initPitch;
    phase = stride = 0;
    renderer.shadowMap.needsUpdate = true;
    actor.position.set(0, 0, 1.3);
    actor.rotation.y = grove ? 0.43 : 0.23;
    guide.pose(0, 0);
    positionCamera(0, true);
  }
  function resize() {
    width = frame.clientWidth;
    height = frame.clientHeight;
    if (!width || !height) return;
    const aspect = width / height;
    const preferredYaw = grove ? 0.47 : aspect < 0.85 ? -0.23 : 0.34;
    yaw += preferredYaw - initYaw;
    initYaw = preferredYaw;
    if (grove) {
      // Whole art pixels, including point lighting and shadows.
      const scale = Math.max(2, Math.ceil(Math.max(width / 680, height / 380)));
      renderer.setPixelRatio(1 / scale);
      const half = (aspect < 0.85 ? 7.65 : 7.05) / 2;
      camera.left = -half * aspect;
      camera.right = half * aspect;
      camera.top = half;
      camera.bottom = -half;
    } else {
      renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5, 1440 / width, 900 / height));
      camera.aspect = aspect;
      camera.fov = aspect < 0.85 ? 47 : 41;
    }
    renderer.setSize(width, height, false);
    camera.updateProjectionMatrix();
    positionCamera(0, true);
    renderOnce();
  }
  function advance(dt) {
    const side = Number(keys.has("d") || keys.has("arrowright")) - Number(keys.has("a") || keys.has("arrowleft"));
    const forward = Number(keys.has("w") || keys.has("arrowup")) - Number(keys.has("s") || keys.has("arrowdown"));
    const look = Number(keys.has("e")) - Number(keys.has("q"));
    yaw = clamp(yaw + look * dt * 1.3, initYaw - 0.76, initYaw + 0.76);
    let dx = 0,
      dz = 0;
    if (side || forward) {
      path = [];
      const scale = (dt * 1.85) / Math.hypot(side, forward);
      dx = (Math.cos(yaw) * side - Math.sin(yaw) * forward) * scale;
      dz = (-Math.sin(yaw) * side - Math.cos(yaw) * forward) * scale;
    } else if (path.length) {
      const target = path[0];
      const x = target.x - actor.position.x,
        z = target.z - actor.position.z;
      const distance = Math.hypot(x, z);
      const step = Math.min(dt * 1.85, distance);
      if (distance > 0.0001) {
        dx = (x * step) / distance;
        dz = (z * step) / distance;
      }
      if (step >= distance - 0.0001) path.shift();
    }
    const startX = actor.position.x,
      startZ = actor.position.z;
    if (dx || dz) {
      if (world.canWalk(startX + dx, startZ + dz)) {
        actor.position.x += dx;
        actor.position.z += dz;
      } else if (world.canWalk(startX + dx, startZ)) actor.position.x += dx;
      else if (world.canWalk(startX, startZ + dz)) actor.position.z += dz;
      else path = [];
    }
    marker.visible = path.length > 0;
    const travelled = Math.hypot(actor.position.x - startX, actor.position.z - startZ);
    if (travelled > 0.0001) {
      const bearing = Math.atan2(actor.position.x - startX, actor.position.z - startZ);
      const diff = bearing - actor.rotation.y;
      actor.rotation.y += Math.atan2(Math.sin(diff), Math.cos(diff)) * Math.min(1, dt * 16);
      phase += travelled * 7.7;
    }
    if (travelled > 0.0001 || stride > 0) renderer.shadowMap.needsUpdate = true;
    stride = THREE.MathUtils.damp(stride, travelled > 0.0001 ? 1 : 0, 13, dt);
    if (travelled <= 0.0001 && stride < 0.01) stride = 0;
    guide.pose(phase, stride);
    positionCamera(dt);
  }
  function renderOnce() {
    world.update?.(elapsed, reduced.matches);
    renderer.render(scene, camera);
  }
  function animate(now) {
    animation = 0;
    if (!visible || document.hidden || renderer.getContext().isContextLost()) return;
    const moving = keys.size || path.length || stride > 0 || focus.distanceToSquared(destination) > 0.000003;
    const animateWorld = !reduced.matches && !!world.update;
    if (!moving && !animateWorld) {
      previous = 0;
      return;
    }
    if (!previous || now - previous >= 30) {
      const dt = previous ? Math.min(0.1, (now - previous) / 1000) : 0;
      previous = now;
      elapsed += dt;
      advance(dt);
      renderOnce();
    }
    wake();
  }
  function wake() {
    if (!animation && visible && !document.hidden) animation = requestAnimationFrame(animate);
  }

  canvas.addEventListener("pointerdown", (event) => {
    if (!event.isPrimary || event.button !== 0) return;
    canvas.focus({ preventScroll: true });
    dragging = { id: event.pointerId, x: event.clientX, y: event.clientY, yaw, pitch, moved: false };
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener("pointermove", (event) => {
    if (!dragging || dragging.id !== event.pointerId) return;
    const dx = event.clientX - dragging.x,
      dy = event.clientY - dragging.y;
    if (Math.hypot(dx, dy) > 5) dragging.moved = true;
    if (!dragging.moved) return;
    yaw = clamp(dragging.yaw - dx * 0.006, initYaw - 0.76, initYaw + 0.76);
    pitch = clamp(dragging.pitch + dy * 0.003, initPitch - 0.12, initPitch + 0.22);
    positionCamera(0, true);
    renderOnce();
  });
  canvas.addEventListener("pointerup", (event) => {
    if (!dragging || dragging.id !== event.pointerId) return;
    const click = !dragging.moved;
    dragging = null;
    if (!click) return;
    const rect = canvas.getBoundingClientRect();
    projection.set(
      (2 * (event.clientX - rect.left)) / rect.width - 1,
      1 - (2 * (event.clientY - rect.top)) / rect.height
    );
    ray.setFromCamera(projection, camera);
    if (ray.ray.intersectPlane(ground, tap)) {
      path = route(actor.position, { x: tap.x, z: tap.z });
      const last = path[path.length - 1];
      marker.visible = !!last;
      if (last) marker.position.set(last.x, 0.036, last.z);
      renderOnce();
      wake();
    }
  });
  canvas.addEventListener("lostpointercapture", () => {
    dragging = null;
  });
  const movementKeys = new Set(["w", "a", "s", "d", "q", "e", "arrowup", "arrowdown", "arrowleft", "arrowright"]);
  canvas.addEventListener("keydown", (event) => {
    const key = event.key.toLowerCase();
    if (!movementKeys.has(key) || event.ctrlKey || event.metaKey || event.altKey) return;
    event.preventDefault();
    keys.add(key);
    wake();
  });
  canvas.addEventListener("keyup", (event) => keys.delete(event.key.toLowerCase()));
  canvas.addEventListener("blur", () => keys.clear());
  frame.querySelector("[data-reset]").addEventListener("click", () => {
    resetWalk();
    renderOnce();
    canvas.focus({ preventScroll: true });
  });
  if (grove) {
    const illuminate = makeLantern(guide.lanternMount);
    const button = frame.querySelector("[data-lantern]");
    button.addEventListener("click", () => {
      const enabled = button.getAttribute("aria-pressed") !== "true";
      button.setAttribute("aria-pressed", String(enabled));
      illuminate(enabled);
      renderer.shadowMap.needsUpdate = true;
      renderOnce();
    });
  }
  canvas.addEventListener("webglcontextlost", (event) => {
    event.preventDefault();
    cancelAnimationFrame(animation);
    animation = 0;
    showStill();
  });
  canvas.addEventListener("webglcontextrestored", () => {
    renderer.shadowMap.needsUpdate = true;
    renderOnce();
    reveal();
    wake();
  });
  function reveal() {
    canvas.hidden = false;
    still.hidden = true;
    tools.hidden = false;
    status.hidden = true;
    controls.hidden = false;
    frame.setAttribute("data-ready", "true");
  }
  resetWalk();
  resize();
  reveal();
  new ResizeObserver(resize).observe(frame);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    previous = 0;
    if (visible) wake();
  }).observe(frame);
  document.addEventListener("visibilitychange", () => {
    previous = 0;
    keys.clear();
    if (!document.hidden) wake();
  });
  reduced.addEventListener("change", () => {
    renderOnce();
    wake();
  });
  wake();
}

start().catch((error) => {
  console.warn("Could not start the 3D walk", error);
  showStill();
});
