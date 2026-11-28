import * as THREE from "../third-party/three-r160/three.module.min.js";
import { createLittleDheeraj } from "./little-dheeraj.js";
import { createMeadow, stations } from "./little-meadow.js";

const HAND_RISE = 0.38, WRIST_BEAT = 0.30, HAND_RETURN = 0.44;
const WAVE_DURATION = 2 * WRIST_BEAT;

const exhibit = document.querySelector("[data-little-scene]");
if (exhibit) mount(exhibit);

async function mount(exhibit) {
  const canvas = exhibit.querySelector("canvas");
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      alpha: true,
      antialias: true,
      powerPreference: "low-power",
    });
  } catch {
    return; // The poster and its linked objects remain usable.
  }
  renderer.setClearColor(0x000000, 0);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-3.2, 3.2, 2.2, -2.2, 0.1, 40);
  camera.position.set(2.35, 3.05, 8.8);
  camera.lookAt(0, 0.79, 0);
  const sky = new THREE.HemisphereLight(0xfff4df, 0xc9b99f, 1.75);
  const key = new THREE.DirectionalLight(0xfff1d7, 2.15);
  key.position.set(-3.4, 6.7, 4.1);
  key.castShadow = true;
  Object.assign(key.shadow.camera, { left: -3.9, right: 3.9, top: 3.8, bottom: -3.8, near: 0.5, far: 16 });
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.normalBias = 0.009;
  key.shadow.bias = -0.0003;
  const rim = new THREE.DirectionalLight(0xf6f7ea, 0.85);
  rim.position.set(3, 3, -3);
  scene.add(sky, key, rim);
  const shade = new THREE.Mesh(
    new THREE.PlaneGeometry(18, 18),
    new THREE.ShadowMaterial({ opacity: 0.15, depthWrite: false }),
  );
  shade.rotation.x = -Math.PI / 2;
  shade.position.y = -0.003;
  shade.receiveShadow = true;
  scene.add(shade);
  const clay = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.85,
    metalness: 0,
    side: THREE.DoubleSide,
  });
  let figure;
  try {
    figure = await createLittleDheeraj(camera);
  } catch {
    renderer.dispose();
    return;
  }
  const { objects, wash, footShadow } = createMeadow(scene, clay);
  scene.add(figure.root);

  const host = exhibit.closest(".little-intro");
  const field = canvas.parentElement;
  const poster = exhibit.querySelector(".little-poster");
  const hint = exhibit.querySelector(".little-instruction");
  const note = exhibit.querySelector(".little-note");
  const portraitHint = note.querySelector("#little-portrait-instruction");
  const noteLink = note.querySelector("[data-note-link]");
  const kofiLink = note.querySelector("[data-kofi-link]");
  const close = note.querySelector("[data-note-close]");
  const aboutURL = noteLink.href;
  const stationLinks = new Map([...field.querySelectorAll("[data-object]")].map((a) => [a.dataset.object, a]));
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  let reducedMotion = motion.matches;
  const home = new THREE.Vector3(-0.02, 0, -1.03),
    goal = home.clone(),
    place = home.clone();
  const wideCamera = camera.position.clone();
  const viewUp = new THREE.Vector3(0, 1, 0).applyQuaternion(camera.quaternion);
  let portrait = false,
    zoomMix = 0,
    turn = 0,
    drag = null,
    turned = false;
  const cameraYaw = Math.atan2(camera.position.x, camera.position.z);
  figure.root.rotation.y = cameraYaw - 0.08;
  let station = null,
    elapsed = 0,
    stride = 0,
    wristTime = 0,
    greeting = 0,
    standing = 0,
    cameraStand = 0,
    activityTime = 0;
  let targetsDirty = true, lastZoom = 0;
  let restStart = 0, restEnd = 1, recline = 0;
  let previous = 0,
    raf = 0,
    inView = false,
    ready = false,
    failed = false,
    noteOpener = null;
  const ray = new THREE.Raycaster(),
    pointer = new THREE.Vector2();
  const projection = new THREE.Vector3();
  const roots = [figure.root, ...objects.values()];
  const ids = new Map([[figure.root, "me"], ...[...objects].map(([id, group]) => [group, id])]);

  function showNote(id, opener) {
    noteOpener = opener;
    close.textContent = id === "me" ? "Zoom out" : "Close";
    portraitHint.hidden = id !== "me";
    canvas.setAttribute("aria-describedby", id === "me" ? portraitHint.id : hint.id);
    noteLink.textContent = id === "me" ? "More about me" : stations[id].link;
    noteLink.href = id === "me" ? aboutURL : stationLinks.get(id).href;
    if (kofiLink) kofiLink.hidden = id !== "coffee";
    note.hidden = false;
    hint.hidden = true;
    if (opener && opener !== canvas) noteLink.focus({ preventScroll: true });
  }
  function clearNote(restoreFocus = false) {
    if (note.hidden) return;
    portrait = false;
    turn = 0;
    drag = null;
    canvas.setAttribute("aria-pressed", "false");
    canvas.setAttribute("aria-describedby", hint.id);
    note.hidden = true;
    station = null;
    goal.copy(home);
    if (reducedMotion) place.copy(home);
    schedule();
    hint.hidden = false;
    if (restoreFocus) noteOpener?.focus({ preventScroll: true });
  }
  function aim(id) {
    station = id;
    activityTime = 0;
    const coords = stations[id].visit;
    goal.set(coords[0], 0, coords[1]);
    if (reducedMotion) place.copy(goal);
    schedule();
  }
  function select(id, opener) {
    if (portrait && id === "me") {
      clearNote();
      return;
    }
    portrait = id === "me";
    canvas.setAttribute("aria-pressed", String(portrait));
    if (portrait) {
      station = null;
      goal.copy(place);
      if (greeting === 0 || wristTime === WAVE_DURATION) wristTime = 0;
    } else aim(id);
    showNote(id, opener);
    schedule();
  }
  for (const [id, link] of stationLinks) {
    link.addEventListener("click", (e) => {
      if (!ready || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey || e.button !== 0) return;
      e.preventDefault();
      select(id, link);
    });
  }
  close.addEventListener("click", () => clearNote(true));
  host.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !note.hidden) {
      e.preventDefault();
      clearNote(true);
    }
  });
  function hit(event) {
    const rect = canvas.getBoundingClientRect();
    pointer.set(
      ((event.clientX - rect.left) / rect.width) * 2 - 1,
      1 - ((event.clientY - rect.top) / rect.height) * 2,
    );
    ray.setFromCamera(pointer, camera);
    const hit = ray.intersectObjects(roots.filter((object) => object.visible), true)[0];
    if (hit) {
      let object = hit.object;
      while (object && !ids.has(object)) object = object.parent;
      if (object) return ids.get(object);
    }
    // Keep the small cup and the handheld usable on a narrow touch screen.
    for (const [id, object] of objects) {
      if (!object.visible) continue;
      projection.copy(object.position);
      projection.y = id === "coffee" ? 0.16 : 0.3;
      projection.project(camera);
      if (
        Math.hypot(
          ((projection.x - pointer.x) * rect.width) / 2,
          ((projection.y - pointer.y) * rect.height) / 2,
        ) < 22
      )
        return id;
    }
    return null;
  }
  canvas.addEventListener("pointerdown", (e) => {
    turned = false;
    if (portrait && e.button === 0) drag = { x: e.clientX, y: e.clientY, turn, id: e.pointerId };
  });
  canvas.addEventListener("pointerup", () => {
    drag = null;
  });
  canvas.addEventListener("pointercancel", () => {
    drag = null;
    turned = false;
  });
  canvas.addEventListener("pointermove", (e) => {
    if (drag && e.pointerId === drag.id) {
      const dx = e.clientX - drag.x;
      if (!turned && Math.abs(dx) > 5 && Math.abs(dx) > Math.abs(e.clientY - drag.y)) {
        canvas.setPointerCapture(e.pointerId);
        turned = true;
      }
      if (turned) {
        turn = drag.turn + dx * 0.018;
        schedule();
        return;
      }
    }
    if (e.pointerType === "touch") return;
    const id = hit(e);
    canvas.style.cursor = portrait ? "grab" : id ? "pointer" : "default";
  });
  canvas.addEventListener("click", (e) => {
    if (turned) {
      turned = false;
      return;
    }
    const id = hit(e);
    if (id) select(id, canvas);
    else if (portrait) clearNote();
  });
  canvas.addEventListener("keydown", (e) => {
    if (portrait && (e.key === "ArrowLeft" || e.key === "ArrowRight")) {
      e.preventDefault();
      turn += ((e.key === "ArrowLeft" ? -1 : 1) * Math.PI) / 6;
      schedule();
      return;
    }
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      select("me", canvas);
    }
  });
  function schedule() {
    if (inView && !document.hidden && !failed && !raf) raf = requestAnimationFrame(frame);
  }
  function frame(now) {
    raf = 0;
    if (!inView || document.hidden || failed) return;
    const distance = place.distanceTo(goal);
    const travelling = distance > 0.014;
    const canRest = !reducedMotion && !portrait && !station && !travelling && standing === 0 && greeting === 0;
    const targetRest = canRest ? THREE.MathUtils.smoothstep(window.scrollY, restStart, restEnd) : 0;
    // Follow scrolling at the display refresh rate; the idle meadow can run at 30 fps.
    const settling = Math.abs(targetRest - recline) > 0.0002;
    if (!settling && !travelling && !standing && !cameraStand && !portrait && !zoomMix && !greeting && !reducedMotion && previous && now - previous < 31) {
      schedule();
      return;
    }
    const dt = previous ? Math.min(0.15, (now - previous) / 1000) : 0;
    previous = now;
    if (!reducedMotion) elapsed += dt;
    if (reducedMotion || !settling) recline = targetRest;
    else {
      const change = (targetRest - recline) * (1 - Math.exp(-dt * (canRest ? 9 : 18)));
      const limit = dt * (canRest ? 1.25 : 3);
      recline += THREE.MathUtils.clamp(change, -limit, limit);
    }
    standing = reducedMotion ? 0 : THREE.MathUtils.clamp(standing + (travelling && recline < 0.02 && greeting === 0 ? dt / 0.56 : -dt / 0.55), 0, 1);
    const moving = travelling && standing === 1 && !reducedMotion;
    const active = !travelling && standing === 0 ? station : null;
    if (active && !reducedMotion) activityTime += dt;
    let yaw = cameraYaw - 0.08 + (portrait ? turn : 0);
    if (moving) {
      const dx = goal.x - place.x,
        dz = goal.z - place.z;
      const pace = Math.min(distance, dt * 0.91);
      place.x += (dx / distance) * pace;
      place.z += (dz / distance) * pace;
      yaw = Math.atan2(dx, dz);
      stride += pace * 11;
    }
    if (active) {
      const prop = stations[station];
      const bearing = Math.atan2(prop.x - place.x, prop.z - place.z);
      yaw += THREE.MathUtils.clamp(Math.atan2(Math.sin(bearing - yaw), Math.cos(bearing - yaw)), -0.91, 0.91);
    }
    figure.root.rotation.y +=
      Math.atan2(Math.sin(yaw - figure.root.rotation.y), Math.cos(yaw - figure.root.rotation.y)) *
      (reducedMotion ? 1 : 1 - Math.exp(-dt * 8));
    let wrist = 0;
    if (reducedMotion) greeting = Number(portrait);
    else {
      // Start the two little wrist turns when the palm arrives beside his face.
      const welcoming = portrait && recline === 0 && standing === 0 && wristTime < WAVE_DURATION;
      if (welcoming) {
        const riseLeft = (1 - greeting) * HAND_RISE;
        greeting = Math.min(1, greeting + dt / HAND_RISE);
        wristTime = Math.min(WAVE_DURATION, wristTime + Math.max(0, dt - riseLeft));
      } else greeting = Math.max(0, greeting - dt / HAND_RETURN);
      const beat = wristTime / WRIST_BEAT;
      wrist = Math.sin(Math.PI * beat) ** 2 * (0.75 - 0.16 * beat);
    }
    figure.pose(
      elapsed,
      stride,
      moving,
      THREE.MathUtils.smoothstep(greeting, 0, 1),
      reducedMotion,
      active,
      standing,
      activityTime,
      recline,
      wrist,
    );
    figure.root.position.copy(place);
    objects.get("game").visible = active !== "game";
    objects.get("coffee").visible = active !== "coffee";
    const shadowShift = 0.24 * recline;
    footShadow.scale.x = 1.6 - standing * 0.6 + recline * 1.5;
    footShadow.position.x = place.x - shadowShift * Math.cos(cameraYaw);
    footShadow.position.z = place.z + shadowShift * Math.sin(cameraYaw);
    const targetMix = portrait && standing === 0 ? 1 : 0;
    if (zoomMix !== targetMix) {
      zoomMix += (targetMix - zoomMix) * (reducedMotion ? 1 : 1 - Math.exp(-dt * 6));
      if (Math.abs(targetMix - zoomMix) < 0.002) zoomMix = targetMix;
      camera.position.copy(wideCamera);
      camera.position.x += place.x * zoomMix;
      camera.position.z += place.z * zoomMix;
    }
    let zoom = 1 + 0.62 * zoomMix;
    let framedY = wideCamera.y + 0.08 * zoomMix;
    // Give him headroom immediately on the rise, then let the wide shot settle behind him.
    cameraStand = reducedMotion ? 0 : Math.max(standing, THREE.MathUtils.damp(cameraStand, standing, 5.5, dt));
    if (cameraStand < 0.001) cameraStand = 0;
    if (cameraStand > 0) {
      const height = figure.standingHeight(cameraStand);
      // As he rises, widen the view to keep both the curls and the meadow foreground in frame.
      const half = 0.86 * camera.top;
      const ground = place.dot(viewUp), crown = ground + height * viewUp.y;
      const meadowFloor = wideCamera.dot(viewUp) - 0.90 * camera.top;
      const floor = THREE.MathUtils.lerp(ground, Math.min(ground, meadowFloor), THREE.MathUtils.smoothstep(cameraStand, 0, 1));
      const fit = Math.min(zoom, 2 * half / (crown - floor));
      const weight = THREE.MathUtils.smoothstep(cameraStand, 0, 0.45);
      const offset = camera.position.x * viewUp.x + camera.position.z * viewUp.z;
      const minY = (crown - half / fit - offset) / viewUp.y;
      const maxY = (floor + half / fit - offset) / viewUp.y;
      const center = THREE.MathUtils.clamp(framedY + 0.27 * cameraStand, minY, maxY);
      zoom = THREE.MathUtils.lerp(zoom, fit, weight);
      framedY = THREE.MathUtils.lerp(framedY, center, weight);
    }
    if (camera.zoom !== zoom) {
      camera.zoom = zoom;
      camera.updateProjectionMatrix();
    }
    if (camera.position.y !== framedY) {
      camera.position.y = framedY;
      targetsDirty = true;
    }
    renderer.render(scene, camera);
    if (targetsDirty || lastZoom !== camera.zoom) {
      for (const [id, anchor] of stationLinks) {
        projection.copy(objects.get(id).position);
        projection.y = id === "coffee" ? 0.16 : 0.3;
        projection.project(camera);
        anchor.style.left = ((1 + projection.x) * 50) + "%";
        anchor.style.top = ((1 - projection.y) * 50) + "%";
      }
      targetsDirty = false;
      lastZoom = camera.zoom;
    }
    if (!ready) {
      ready = true;
      poster.hidden = true;
      hint.hidden = false;
      exhibit.dataset.ready = "true";
    }
    if (!reducedMotion) schedule();
  }
  function resize() {
    targetsDirty = true;
    const w = field.clientWidth,
      h = field.clientHeight;
    if (!w || !h) return;
    // Finish the movement while the resting figure is still visible, on both
    // the two-column desktop hero and the taller, stacked mobile layout.
    const top = field.getBoundingClientRect().top + window.scrollY;
    restStart = Math.max(0, top + 0.85 * h - window.innerHeight);
    restEnd = Math.max(restStart + 70, top + h * 0.37);
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.8));
    renderer.setSize(w, h, false);
    const halfHeight = Math.max(1.42, (2.63 * h) / w);
    camera.top = halfHeight;
    camera.bottom = -halfHeight;
    camera.left = (-halfHeight * w) / h;
    camera.right = -camera.left;
    camera.updateProjectionMatrix();
    schedule();
  }
  function theme() {
    const colors = getComputedStyle(document.documentElement);
    sky.color.set(colors.getPropertyValue("--meadow-sky").trim() || "#fff4df");
    sky.groundColor.set(colors.getPropertyValue("--meadow-ground").trim() || "#c9b99f");
    wash.material.color.set(colors.getPropertyValue("--meadow-wash").trim() || "#bab895");
    schedule();
  }
  function suspend() {
    cancelAnimationFrame(raf);
    raf = 0;
    previous = 0;
  }
  new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting;
    if (inView) schedule();
    else suspend();
  }).observe(field);
  new ResizeObserver(resize).observe(host);
  window.addEventListener("resize", resize);
  document.fonts.ready.then(resize);
  new MutationObserver(theme).observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-theme", "data-palette"],
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) suspend();
    else schedule();
  });
  motion.addEventListener("change", (event) => {
    reducedMotion = event.matches;
    if (reducedMotion) place.copy(goal);
    schedule();
  });
  canvas.addEventListener("webglcontextlost", (e) => {
    e.preventDefault();
    failed = true;
    ready = false;
    suspend();
    clearNote();
    canvas.hidden = true;
    for (const anchor of stationLinks.values()) {
      anchor.style.removeProperty("left");
      anchor.style.removeProperty("top");
    }
    poster.hidden = false;
    hint.hidden = true;
    delete exhibit.dataset.ready;
  });
  canvas.addEventListener("webglcontextrestored", () => {
    failed = false;
    canvas.hidden = false;
    resize();
    schedule();
  });
  canvas.hidden = false;
  theme();
  resize();
}
