import { typesetPrint } from "./ascii-print.js";

const figure = document.querySelector(".portrait-figure");
if (figure) {
  const controls = figure.querySelector(".portrait-modes");
  const sketch = figure.querySelector(".canal-print");
  const ascii = figure.querySelector("canvas");
  const photo = figure.querySelector("picture");
  const blend = controls.querySelector('[value="blend"]');
  const asciiOption = controls.querySelector('[value="ascii"]');
  let asciiReady = false;
  const walkLink = figure.querySelector(".walk-launch");
  const walkURL = walkLink.getAttribute("href");

  function updateView() {
    const selected = controls.querySelector("input:checked");
    const usesType = selected === asciiOption || selected === blend;
    if (usesType && !asciiReady) {
      if (!sketch.complete) return;
      asciiReady = sketch.naturalWidth > 0 && typesetPrint(sketch, ascii, {columns: 129, dusk: document.documentElement.dataset.theme === "dark"});
      if (!asciiReady) {
        asciiOption.disabled = blend.disabled = true;
        controls.querySelector('[value="sketch"]').checked = true;
        updateView();
        return;
      }
    }
    figure.toggleAttribute("data-blend", selected === blend);
    sketch.hidden = selected.value !== "sketch" && selected !== blend;
    ascii.hidden = !usesType;
    photo.hidden = selected.value !== "photo";
    walkLink.href = walkURL + (selected.value === "ascii" ? "?view=ascii" : "");
  }

  new MutationObserver(() => { asciiReady = false; updateView(); })
    .observe(document.documentElement, {attributes: true, attributeFilter: ["data-theme"]});
  controls.hidden = false;
  controls.addEventListener("change", updateView);
  sketch.addEventListener("load", updateView, { once: true });
  sketch.addEventListener("error", updateView, { once: true });
  updateView();
}

const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const frame = document.querySelector(".portrait-frame");
frame.addEventListener("pointermove", event => {
  if (event.pointerType !== "mouse" || reduced.matches) return;
  const rect = frame.getBoundingClientRect();
  frame.style.setProperty("--type-edge", (24 + (event.clientX - rect.left) / rect.width * 43) + "%");
  frame.style.setProperty("--print-x", (0.5 - (event.clientX - rect.left) / rect.width) * 5 + "px");
  frame.style.setProperty("--print-y", (0.5 - (event.clientY - rect.top) / rect.height) * 4 + "px");
});

frame.addEventListener("pointerleave", () => frame.style.removeProperty("--type-edge"));
