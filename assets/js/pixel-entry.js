if (document.documentElement.classList.contains("legacy-canal")) {
  await import("./canal-walk.js");
} else {
  const { pixelCanal, canalStart } = await import("./pixel-canal.js");
  const host = document.querySelector("[data-pixel-stage]");
  const tour = document.querySelector(".pixel-tour");
  const header = document.querySelector("body > header");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const stops = [...document.querySelectorAll(".tour-stop")];
  const rooms = [...document.querySelectorAll("[data-room]")];
  const jumps = [...document.querySelectorAll("[data-jump]")];
  const tourURL = document.querySelector(".walk-primary")?.href;
  const stopFor = (id) => stops.find((stop) => stop.dataset.place === id);
  const scene = pixelCanal(host, {
    tour: Boolean(tour),
    onPlace(id) {
      if (tour) visitStop(id);
      else if (tourURL) location.assign(tourURL + "#at-" + id);
    },
  });
  let pending = false;
  let landmarks = [];

  function measure() {
    if (!tour || tour.hidden) return;
    const grid = tour.querySelector(".tour-grid");
    const headerHeight = header.getBoundingClientRect().height;
    tour.style.setProperty("--tour-header-height", headerHeight + "px");
    const start = scrollY + grid.getBoundingClientRect().top - headerHeight;
    const distance = tour.querySelector(".tour-track").offsetHeight;
    const end = Math.max(0, document.documentElement.scrollHeight - innerHeight);
    landmarks = stops.map((_, index) => Math.min(end, Math.max(0, start + distance * index / (stops.length - 1))));
  }

  function updateWalk(immediate = false) {
    pending = false;
    if (!tour) {
      scene?.move(canalStart + Math.min(0.70, (scrollY / Math.max(innerHeight, 1)) * 0.64), immediate);
      return;
    }
    if (tour.hidden || !landmarks.length) return;
    let i = 0;
    while (i < stops.length - 2 && scrollY >= landmarks[i + 1]) i++;
    const a = Number(stops[i].dataset.position),
      b = Number(stops[i + 1].dataset.position);
    const blend = Math.max(
      0,
      Math.min(1, (scrollY - landmarks[i]) / Math.max(1, landmarks[i + 1] - landmarks[i])),
    );
    const current = stops[blend < 0.5 ? i : i + 1];
    scene?.move(a + (b - a) * blend, immediate);
    for (const stop of stops) stop.hidden = stop !== current;
    jumps.forEach((link) => {
      if (link.dataset.jump === current.dataset.place) link.setAttribute("aria-current", "location");
      else link.removeAttribute("aria-current");
    });
  }
  function scrollUpdate() {
    if (!pending) {
      pending = true;
      requestAnimationFrame(() => updateWalk());
    }
  }
  function scrollToStop(id, smooth) {
    const i = stops.findIndex((stop) => stop.dataset.place === id);
    if (i < 0) return;
    measure();
    window.scrollTo({ top: landmarks[i], behavior: smooth && !reduced.matches ? "smooth" : "instant" });
    if (!smooth || reduced.matches) updateWalk(true);
  }
  function visitStop(id) {
    if (!stopFor(id)) return;
    history.replaceState(null, "", "#at-" + id);
    scrollToStop(id, true);
  }
  function readRoute(focus = false) {
    if (!tour) return;
    const hash = location.hash.slice(1);
    const room = rooms.find((item) => item.dataset.room === hash);
    const wasInside = tour.hidden;
    tour.hidden = Boolean(room);
    rooms.forEach((item) => {
      item.hidden = item !== room;
    });
    if (room) {
      window.scrollTo({ top: 0, behavior: "instant" });
      if (focus) room.querySelector("h2").focus({ preventScroll: true });
    } else {
      measure();
      if (hash.startsWith("at-")) {
        const id = hash.slice(3);
        scrollToStop(id, false);
        if (wasInside && focus) stopFor(id)?.querySelector("a").focus({ preventScroll: true });
      } else updateWalk(true);
    }
  }
  function follow(event, action) {
    if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    action();
  }
  if (tour) {
    tour.setAttribute("data-guided", "true");
    const controls = [
      ...tour.querySelectorAll(".canal-sound"),
      ...rooms.map((room) => room.querySelector(".canal-sound")),
    ];
    if (window.AudioContext || window.webkitAudioContext) {
      const { createCanalSound } = await import("./canal-sound.js");
      let sound,
        enabled = false;
      function syncSound() {
        for (const button of controls) {
          button.hidden = false;
          button.setAttribute("aria-pressed", String(enabled));
          button.querySelector("i").className = enabled ? "ti ti-volume" : "ti ti-volume-off";
        }
        if (!sound) return;
        sound.setOutdoors(!tour.hidden);
        if (enabled && !document.hidden)
          sound.resume().catch(() => {
            enabled = false;
            syncSound();
          });
        else sound.suspend().catch(() => {});
      }
      for (const button of controls)
        button.addEventListener("click", () => {
          try {
            sound ??= createCanalSound(window.AudioContext || window.webkitAudioContext);
            enabled = !enabled;
            syncSound();
          } catch {
            controls.forEach((button) => {
              button.hidden = true;
            });
          }
        });
      new MutationObserver(() => {
        if (enabled && tour.hidden) sound.bell();
        syncSound();
      }).observe(tour, { attributes: true, attributeFilter: ["hidden"] });
      document.addEventListener("visibilitychange", syncSound);
      window.addEventListener("pagehide", () => sound?.suspend().catch(() => {}));
      window.addEventListener("pageshow", syncSound);
      syncSound();
    }
    jumps.forEach((link) =>
      link.addEventListener("click", (event) => follow(event, () => visitStop(link.dataset.jump))),
    );
    document.querySelectorAll("[data-open]").forEach((link) =>
      link.addEventListener("click", (event) =>
        follow(event, () => {
          const id = link.dataset.open;
          history.replaceState(null, "", "#at-" + id);
          history.pushState(null, "", "#" + id);
          readRoute(true);
        }),
      ),
    );
    window.addEventListener("hashchange", () => readRoute(true));
    document.addEventListener("keydown", (event) => {
      const room = rooms.find((item) => !item.hidden);
      if (event.key === "Escape" && room) {
        event.preventDefault();
        location.hash = "at-" + room.dataset.room;
      }
    });
    const layout = new ResizeObserver(() => {
      measure();
      scrollUpdate();
    });
    layout.observe(tour.querySelector(".tour-grid"));
    layout.observe(header);
    readRoute(false);
  }
  window.addEventListener("scroll", scrollUpdate, { passive: true });
  window.addEventListener("resize", () => {
    measure();
    scrollUpdate();
  });
  window.addEventListener("pageshow", () => {
    measure();
    updateWalk(true);
  });
  updateWalk(true);
}
