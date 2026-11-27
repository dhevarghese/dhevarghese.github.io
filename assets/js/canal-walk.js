import { typesetPrint } from "./ascii-print.js";
import { createCanalSound } from "./canal-sound.js";

const quay = document.querySelector(".quay");
const stage = quay.querySelector(".walk-stage");
const frontage = stage.querySelector(".quay-frontage");
const walker = stage.querySelector(".canal-walker");
const note = stage.querySelector(".walker-note");
const stops = [...quay.querySelectorAll("[data-stop]")];
const rooms = [...document.querySelectorAll("[data-room]")];
const dayToggle = quay.querySelector(".quay-time");
const waterToggle = quay.querySelector(".walk-water-toggle");
const viewControls = quay.querySelector(".canal-modes");
// "live" is the canal composed in type on one grid. "print" is the earlier
// typeset plate of the illustration, and "sketch" the illustration itself.
const requestedView = new URLSearchParams(location.search).get("view");
let view = ["sketch", "print"].includes(requestedView) ? requestedView : "live";
viewControls.querySelector('[value="' + view + '"]').checked = true;
const printCache = new Map();
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
const stopFor = id => stops.find(stop => stop.dataset.stop === id);
const coordinate = stop => Number(stop.dataset.position);

let position = coordinate(stops[0]);
let target = position;
let currentStop;
let arriving;
let keyDirection = 0;
let span = 1;
let center = 0.5;
let lookX = 0;
let lookY = 0;
let raf = 0;
let previous = 0;
let waterTime = 0;
let waterOn = true;
let renderer;
let webglFailed = false;
let type;
let typeFailed = false;
let walkerBottom;
const isLive = () => Boolean(type) && view === "live" && !type.canvas.hidden;
let panoramaVersion = 0;
let visible = true;
let noteTimer;
let sound;
let soundOn = false;
const AudioEngine = window.AudioContext || window.webkitAudioContext;
const soundButtons = [...document.querySelectorAll(".canal-sound")];

function updateSound() {
  for (const button of soundButtons) {
    button.hidden = !AudioEngine;
    button.setAttribute("aria-pressed", String(soundOn));
    button.querySelector("i").className = soundOn ? "ti ti-volume" : "ti ti-volume-off";
  }
  if (!sound) return;
  sound.setOutdoors(!quay.hidden);
  if (soundOn && !document.hidden) {
    sound.resume().catch(() => { soundOn = false; updateSound(); });
  } else {
    sound.suspend().catch(() => {});
  }
}
for (const button of soundButtons) {
  button.addEventListener("click", () => {
    try {
      sound ??= createCanalSound(AudioEngine);
      soundOn = !soundOn;
      updateSound();
    } catch {
      soundButtons.forEach(control => { control.hidden = true; });
    }
  });
}

function clearNote() {
  clearTimeout(noteTimer);
  note.hidden = true;
}

function requestPaint() {
  if (!quay.hidden && visible && !document.hidden && !raf) raf = requestAnimationFrame(paint);
}

function paint(now) {
  raf = 0;
  if (quay.hidden || document.hidden || !visible) return;
  const dt = previous ? clamp((now - previous) / 1000, 0, 0.08) : 0;
  previous = now;
  const live = isLive();
  if (keyDirection) target = clamp(position + keyDirection * 0.075, 0.045, 0.955);
  const distance = target - position;
  // The typeset street is longer, so a stroll eases into a walking pace.
  const pace = live ? clamp(Math.abs(distance) * 1.6, 0.085, 0.42) : 0.42;
  const step = reduced.matches ? Math.abs(distance) : Math.min(Math.abs(distance), dt * pace);
  position += Math.sign(distance) * step;
  const walking = Math.abs(target - position) > 0.0001;
  walker.toggleAttribute("data-walking", walking);
  if (distance) walker.toggleAttribute("data-left", distance < 0);

  center = clamp(position, span / 2, 1 - span / 2);
  const left = center - span / 2;
  stage.style.setProperty("--walker-x", (position - left) / span * 100 + "%");
  frontage.style.width = 100 / span + "%";
  frontage.style.left = -left / span * 100 + "%";
  stage.style.backgroundPositionX = (span < 1 ? left / (1 - span) * 100 : 50) + "%";
  const nearest = stops.reduce((a, b) => Math.abs(coordinate(a) - position) < Math.abs(coordinate(b) - position) ? a : b);
  if (nearest !== currentStop) {
    currentStop?.removeAttribute("aria-current");
    currentStop = nearest;
    currentStop.setAttribute("aria-current", "location");
  }
  if (arriving && !walking) {
    enter(arriving);
    return;
  }
  if (live) {
    if (waterOn && !reduced.matches) waterTime += dt;
    type.draw({center, span, time: waterTime, lookX, lookY, position, walking, left: walker.hasAttribute("data-left"), now});
    const bottom = type.walker(position).bottom;
    if (bottom !== walkerBottom) stage.style.setProperty("--walker-bottom", (walkerBottom = bottom) + "px");
  } else if (renderer && !reduced.matches) {
    if (waterOn) waterTime += dt;
    renderer.draw(center, span, waterTime, lookX, lookY);
  }
  if (walking || keyDirection || ((live || renderer) && waterOn && !reduced.matches)) requestPaint();
}

// In the live view the signs and the walker are glyphs. Their links and button
// stay in the page, laid exactly over the cells that draw them.
function placeOnGrid() {
  const live = isLive();
  for (const sign of frontage.querySelectorAll("[data-door]")) {
    sign.dataset.top ??= sign.style.top;
    const box = live && type.sign(sign.dataset.door);
    sign.style.top = box ? box.top + "px" : sign.dataset.top;
    sign.style.width = box ? box.width + "px" : "";
    sign.style.height = box ? box.height + "px" : "";
  }
  if (!live) return;
  const box = type.walker(position);
  stage.style.setProperty("--walker-h", box.height + "px");
  stage.style.setProperty("--walker-w", box.width + "px");
}

function measure() {
  if (quay.hidden || !stage.clientHeight) return;
  if (type && view === "live" && !type.canvas.hidden) span = type.resize();
  else span = Math.min(1, stage.clientWidth / (3 * stage.clientHeight));
  placeOnGrid();
  renderer?.resize();
  requestPaint();
}

function walkTo(x, door) {
  clearNote();
  arriving = door;
  target = clamp(x, 0.045, 0.955);
  requestPaint();
}

function halt() {
  cancelAnimationFrame(raf);
  raf = 0;
  previous = 0;
  keyDirection = 0;
  walker.removeAttribute("data-walking");
}

// The outdoor hash records the spot to which the browser's Back button returns.
function enter(stop) {
  if (soundOn) sound.bell();
  if (!quay.hidden) history.replaceState(null, "", "#at-" + stop.dataset.stop);
  history.pushState(null, "", "#" + stop.dataset.stop);
  showLocation(true);
}

function showLocation(focus) {
  const id = location.hash.slice(1);
  const room = rooms.find(item => item.dataset.room === id);
  const stop = stopFor(room ? id : id.replace(/^at-/, "")) || stops[0];
  position = target = coordinate(stop);
  arriving = undefined;
  halt();
  clearNote();
  rooms.forEach(item => { item.hidden = item !== room; });
  const wasInside = quay.hidden;
  quay.hidden = Boolean(room);
  updateSound();
  if (room) {
    if (focus) room.querySelector("h2").focus({preventScroll: true});
  } else {
    if (wasInside) setPanorama();
    measure();
    if (focus) stage.focus({preventScroll: true});
  }
  if (focus) window.scrollTo({top: 0, behavior: "instant"});
}

function leaveRoom() {
  const room = rooms.find(item => !item.hidden);
  if (room) location.hash = "at-" + room.dataset.room;
}
window.addEventListener("hashchange", () => showLocation(true));
document.addEventListener("keydown", event => {
  if (event.key === "Escape" && quay.hidden) { event.preventDefault(); leaveRoom(); }
});

function chooseDoor(event, stop) {
  if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button !== 0) return;
  event.preventDefault();
  keyDirection = 0;
  stage.focus({preventScroll: true});
  walkTo(coordinate(stop), stop);
}
stops.forEach(stop => {
  stop.href = "#" + stop.dataset.stop;
  stop.addEventListener("click", event => chooseDoor(event, stop));
});
function point(id) {
  if (!type) return;
  type.setActive(id);
  requestPaint();
}
stops.forEach(stop => {
  stop.addEventListener("pointerenter", () => point(stop.dataset.stop));
  stop.addEventListener("pointerleave", () => point(null));
  stop.addEventListener("focus", () => point(stop.dataset.stop));
  stop.addEventListener("blur", () => point(null));
});
frontage.querySelectorAll("[data-door]").forEach(sign => {
  sign.addEventListener("pointerenter", () => point(sign.dataset.door));
  sign.addEventListener("pointerleave", () => point(null));
  sign.addEventListener("blur", () => point(null));
  sign.addEventListener("click", event => chooseDoor(event, stopFor(sign.dataset.door)));
  sign.addEventListener("focus", () => {
    point(sign.dataset.door);
    if (sign.matches(":focus-visible")) {
      position = target = coordinate(stopFor(sign.dataset.door));
      arriving = undefined;
      requestPaint();
    }
  });
});
stage.addEventListener("click", event => {
  if (event.target.closest("a,button")) return;
  const rect = stage.getBoundingClientRect();
  const x = center + ((event.clientX - rect.left) / rect.width - 0.5) * span;
  const y = 1 - (event.clientY - rect.top) / rect.height;
  if (isLive()) {
    // Touch the water and it rings. Anywhere else is somewhere to walk.
    if (waterOn && !reduced.matches && type.splash(event.clientX, event.clientY, center, waterTime)) requestPaint();
    else walkTo(x);
  } else if (renderer && waterOn && !reduced.matches && y > 0.14 && y < 0.33) {
    renderer.splash(x, y, waterTime);
    requestPaint();
  } else {
    walkTo(x);
  }
  stage.focus({preventScroll: true});
});
walker.addEventListener("click", () => {
  if (type) { type.greet(performance.now()); setTimeout(requestPaint, 1450); }
  walkTo(position);
  note.textContent = (currentStop || stops[0]).dataset.note;
  note.hidden = false;
  noteTimer = setTimeout(clearNote, 6500);
});
stage.addEventListener("keydown", event => {
  if (event.key === "Enter" && event.target === stage) {
    event.preventDefault();
    const stop = currentStop || stops[0];
    walkTo(coordinate(stop), stop);
    return;
  }
  if (!["ArrowLeft", "ArrowRight"].includes(event.key)) return;
  event.preventDefault();
  const direction = event.key === "ArrowLeft" ? -1 : 1;
  if (!reduced.matches) keyDirection = direction;
  walkTo(position + direction * (reduced.matches ? 0.06 : 0.025));
});
function releaseKey() {
  if (!keyDirection) return;
  target = clamp(position + keyDirection * 0.018, 0.045, 0.955);
  keyDirection = 0;
  requestPaint();
}
window.addEventListener("keyup", event => { if (["ArrowLeft", "ArrowRight"].includes(event.key)) releaseKey(); });
stage.addEventListener("focusout", releaseKey);
window.addEventListener("blur", releaseKey);
stage.addEventListener("pointermove", event => {
  const live = isLive();
  if ((!renderer && !live) || reduced.matches || event.pointerType !== "mouse") return;
  const rect = stage.getBoundingClientRect();
  lookX = (event.clientX - rect.left) / rect.width * 2 - 1;
  lookY = 1 - (event.clientY - rect.top) / rect.height * 2;
  if (live && waterOn) type.wake(event.clientX, event.clientY, center, waterTime);
  requestPaint();
});
stage.addEventListener("pointerleave", () => { lookX = lookY = 0; requestPaint(); });

// Cache the four possible plates. The CSS and WebGL paths use the same print.
async function makePlate(src, style, dusk) {
  const image = new Image();
  image.src = src;
  await image.decode();
  if (style === "sketch") return {image, url: src};
  const canvas = document.createElement("canvas");
  canvas.width = 2160;
  canvas.height = 720;
  if (!typesetPrint(image, canvas, {columns: 260, dusk, nightImage: dusk})) throw new Error("Canvas unavailable");
  const blob = await new Promise(resolve => canvas.toBlob(resolve));
  if (!blob) throw new Error("Print unavailable");
  return {image: canvas, url: URL.createObjectURL(blob)};
}

async function setPanorama() {
  const dusk = document.documentElement.dataset.theme === "dark";
  const src = dusk ? stage.dataset.dusk : stage.dataset.day;
  const version = ++panoramaVersion;
  dayToggle.querySelector("span").textContent = dusk ? "Visit by day" : "Visit at dusk";
  dayToggle.querySelector("i").className = dusk ? "ti ti-sun" : "ti ti-moon";
  if (quay.hidden) return;
  if (view === "live" && !typeFailed) {
    try {
      if (type) {
        type.setTheme();
      } else {
        const module = await import("./canal-type.js");
        if (version !== panoramaVersion || quay.hidden) return;
        type = module.createTypeCanal(stage, stops.map(stop => ({id: stop.dataset.stop, name: stop.dataset.name, position: coordinate(stop)})));
        stage.addEventListener("typecanal:ready", measure);
      }
      quay.dataset.view = "live";
      stage.style.backgroundImage = "none";
      if (renderer) renderer.canvas.hidden = true;
      type.canvas.hidden = false;
      waterToggle.hidden = reduced.matches;
      measure();
      return;
    } catch {
      typeFailed = true;
    }
  }
  if (view === "live") {
    view = "sketch";
    viewControls.querySelector('[value="sketch"]').checked = true;
    viewControls.querySelector('[value="live"]').disabled = true;
  }
  delete quay.dataset.view;
  if (type) type.canvas.hidden = true;
  measure();
  const key = view + src;
  if (!printCache.has(key)) printCache.set(key, makePlate(src, view, dusk));
  let plate;
  try {
    plate = await printCache.get(key);
  } catch {
    if (version !== panoramaVersion) return;
    printCache.delete(key);
    if (view === "print") {
      view = "sketch";
      viewControls.querySelector('[value="sketch"]').checked = true;
      viewControls.hidden = true;
      setPanorama();
    }
    return;
  }
  if (version !== panoramaVersion || quay.hidden) return;
  stage.style.backgroundImage = 'url("' + plate.url + '")';
  if (renderer) renderer.canvas.hidden = true;
  waterToggle.hidden = true;
  if (reduced.matches || webglFailed) return;
  try {
    const module = await import("./canal-renderer.js");
    if (version !== panoramaVersion || reduced.matches || quay.hidden) return;
    if (renderer) {
      renderer.setImage(plate.image);
    } else {
      renderer = module.createCanalRenderer(stage, plate.image);
      renderer.canvas.addEventListener("webglcontextlost", () => {
        webglFailed = true;
        renderer.dispose();
        renderer = undefined;
        waterToggle.hidden = true;
        requestPaint();
      }, {once: true});
    }
    measure();
    renderer.canvas.hidden = false;
    waterToggle.hidden = false;
  } catch {
    if (version === panoramaVersion) webglFailed = true;
  }
}
viewControls.hidden = false;
viewControls.addEventListener("change", event => {
  view = event.target.value;
  const url = new URL(location.href);
  url.searchParams.set("view", view);
  history.replaceState(null, "", url);
  setPanorama();
});
dayToggle.addEventListener("click", () => document.getElementById("light-toggle").click());
dayToggle.hidden = !document.getElementById("light-toggle");
waterToggle.addEventListener("click", () => {
  waterOn = !waterOn;
  waterToggle.setAttribute("aria-pressed", String(waterOn));
  requestPaint();
});
new MutationObserver(setPanorama).observe(document.documentElement, {attributes: true, attributeFilter: ["data-theme"]});
new ResizeObserver(measure).observe(stage);
new IntersectionObserver(entries => {
  visible = entries[0].isIntersecting;
  if (visible) requestPaint(); else halt();
}).observe(stage);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) halt(); else requestPaint();
  updateSound();
});
window.addEventListener("pagehide", () => { sound?.suspend().catch(() => {}); });
window.addEventListener("pageshow", updateSound);
reduced.addEventListener("change", () => { lookX = lookY = 0; setPanorama(); requestPaint(); });

frontage.hidden = walker.hidden = quay.querySelector(".walk-help").hidden = false;
showLocation(false);
setPanorama();
