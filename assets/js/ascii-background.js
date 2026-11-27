/**
 * General Intuition–style ASCII tile background.
 * Procedural Amsterdam canal scene (or optional video) rendered as a monospace grid.
 */
(function () {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  const cfg = window.__ASCII_BG__ || {};
  const cellSize = cfg.cellSize ?? 12;
  const textOpacity = cfg.textOpacity ?? 0.88;
  const tileOpacity = cfg.tileOpacity ?? 0.42;
  const brightness = cfg.brightness ?? 1.05;
  const contrast = cfg.contrast ?? 1.12;
  const flicker = cfg.flicker ?? 0.05;
  const tintMix = cfg.tintMix ?? 0.72;
  const videoSrc = cfg.videoSrc || "";

  const root = document.getElementById("ascii-bg");
  const canvas = root?.querySelector("canvas");
  if (!canvas) return;

  const ctx = canvas.getContext("2d", { alpha: true });
  const glyphs = " .'`^\",:;Il!i><~+_-?][}{1)(|/tfjrxnuzcvUNMQWKBH@";
  const source = document.createElement("canvas");
  source.width = 1280;
  source.height = 720;
  const sourceCtx = source.getContext("2d", { alpha: false });

  let video = null;
  let videoReady = false;
  let videoFailed = false;
  let width = 0;
  let height = 0;
  let cols = 0;
  let rows = 0;
  let running = true;
  let lastFrame = 0;
  let startTime = performance.now();
  let frameData = null;

  function isDarkTheme() {
    return document.documentElement.getAttribute("data-theme") === "dark";
  }

  function themeTint() {
    if (isDarkTheme()) {
      return { r: 126, g: 232, b: 216 };
    }
    return { r: 0, g: 105, b: 92 };
  }

  function clamp(v, min, max) {
    return Math.min(max, Math.max(min, v));
  }

  function luma(r, g, b) {
    return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
  }

  function mix(a, b, t) {
    return a + (b - a) * t;
  }

  function setupVideo() {
    if (!videoSrc) return;

    video = root.querySelector("video[data-ascii-video]") || document.createElement("video");
    if (!video.parentElement) {
      video.dataset.asciiVideo = "true";
      video.muted = true;
      video.loop = true;
      video.playsInline = true;
      video.preload = "auto";
      video.setAttribute("playsinline", "");
      video.style.cssText = "position:absolute;width:0;height:0;opacity:0;pointer-events:none";
      root.appendChild(video);
    }

    video.src = videoSrc;

    video.addEventListener(
      "loadeddata",
      () => {
        if (video.videoWidth > 0 && video.videoHeight > 0) {
          videoReady = true;
          video.play().catch(() => {});
        }
      },
      { once: true }
    );

    video.addEventListener(
      "error",
      () => {
        videoFailed = true;
        videoReady = false;
        console.warn(
          "[ascii-bg] Video failed to load. Use H.264 MP4 for browser support. Falling back to procedural scene.",
          videoSrc
        );
      },
      { once: true }
    );

    video.load();
    video.play().catch(() => {});
  }

  function drawProceduralScene(t) {
    const w = source.width;
    const h = source.height;
    const dark = isDarkTheme();
    const pan = (t * 18) % w;

    const sky = sourceCtx.createLinearGradient(0, 0, 0, h);
    if (dark) {
      sky.addColorStop(0, "#071019");
      sky.addColorStop(0.55, "#0e1b28");
      sky.addColorStop(1, "#03070b");
    } else {
      sky.addColorStop(0, "#e8f3f1");
      sky.addColorStop(0.55, "#d5ebe6");
      sky.addColorStop(1, "#c8e3dc");
    }
    sourceCtx.fillStyle = sky;
    sourceCtx.fillRect(0, 0, w, h);

    for (let i = 0; i < 20; i += 1) {
      const x = ((i / 19) * w + pan * 0.35) % (w + 80) - 40;
      const buildingH = 150 + (Math.sin(i * 4.13) * 0.5 + 0.5) * 190;
      sourceCtx.fillStyle = dark ? "#0f1720" : "#5a7a72";
      sourceCtx.fillRect(x - 34, h * 0.38 - buildingH, 68, buildingH);

      sourceCtx.fillStyle = dark ? "#162430" : "#4d6b64";
      for (let win = 0; win < 4; win += 1) {
        const wx = x - 18 + (win % 2) * 22;
        const wy = h * 0.38 - buildingH + 24 + Math.floor(win / 2) * 28;
        sourceCtx.fillRect(wx, wy, 10, 14);
      }
    }

    sourceCtx.fillStyle = dark ? "#121e2c" : "#6b8f86";
    sourceCtx.fillRect(0, h * 0.4, w, h * 0.22);

    for (let i = 0; i < 72; i += 1) {
      const x = ((i / 71) * w + pan * 0.55 + Math.sin(t * 0.7 + i) * 4) % w;
      const y = h * 0.31 + Math.sin(i * 1.7) * 16;
      const size = 2 + (i % 3);
      const glow = 0.22 + 0.48 * Math.abs(Math.sin(t * 1.8 + i * 0.7));
      sourceCtx.fillStyle = dark
        ? `rgba(255, 220, 150, ${glow})`
        : `rgba(255, 248, 220, ${glow * 0.85})`;
      sourceCtx.fillRect(x, y, size, size);
      const reflectY = h * 0.54 + (h * 0.54 - y) + Math.sin(t * 2.4 + i) * 5;
      sourceCtx.fillRect(x, reflectY, size, size * 2.2);
    }

    const canal = sourceCtx.createLinearGradient(0, h * 0.56, 0, h);
    if (dark) {
      canal.addColorStop(0, "rgba(14, 28, 40, 0.88)");
      canal.addColorStop(1, "rgba(3, 7, 11, 1)");
    } else {
      canal.addColorStop(0, "rgba(90, 130, 120, 0.75)");
      canal.addColorStop(1, "rgba(60, 95, 88, 1)");
    }
    sourceCtx.fillStyle = canal;
    sourceCtx.fillRect(0, h * 0.56, w, h);

    for (let i = 0; i < 12; i += 1) {
      const x = ((i / 11) * w + pan * 0.2) % w;
      sourceCtx.fillStyle = dark ? "#1a2834" : "#7a9a92";
      sourceCtx.beginPath();
      sourceCtx.ellipse(x, h * 0.52, 36, 8, 0, 0, Math.PI * 2);
      sourceCtx.fill();
    }
  }

  function drawSource(t) {
    if (videoReady && video && !videoFailed && video.readyState >= 2) {
      try {
        sourceCtx.drawImage(video, 0, 0, source.width, source.height);
        return;
      } catch (err) {
        videoFailed = true;
        videoReady = false;
        console.warn("[ascii-bg] Could not draw video frame; using procedural fallback.", err);
      }
    }
    drawProceduralScene(t);
  }

  function readSourceFrame() {
    try {
      frameData = sourceCtx.getImageData(0, 0, source.width, source.height);
      return frameData;
    } catch (err) {
      if (videoReady) {
        videoFailed = true;
        videoReady = false;
        console.warn("[ascii-bg] Canvas read blocked; using procedural fallback.", err);
        drawProceduralScene((performance.now() - startTime) / 1000);
        frameData = sourceCtx.getImageData(0, 0, source.width, source.height);
        return frameData;
      }
      return null;
    }
  }

  function resize() {
    width = window.innerWidth;
    height = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    cols = Math.ceil(width / cellSize);
    rows = Math.ceil(height / cellSize);
  }

  function render(now) {
    if (!running) return;
    requestAnimationFrame(render);

    if (now - lastFrame < 1000 / 30) return;
    lastFrame = now;

    const t = (now - startTime) / 1000;
    drawSource(t);

    const frame = readSourceFrame();
    if (!frame) return;

    const tint = themeTint();
    const fontPx = Math.max(8, Math.floor(cellSize * 0.92));

    ctx.clearRect(0, 0, width, height);
    ctx.font = `${fontPx}px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace`;
    ctx.textBaseline = "top";

    for (let row = 0; row < rows; row += 1) {
      for (let col = 0; col < cols; col += 1) {
        const sx = Math.floor(((col + 0.5) / cols) * source.width);
        const sy = Math.floor(((row + 0.5) / rows) * source.height);
        const idx = (sy * source.width + sx) * 4;
        const sr = frame.data[idx];
        const sg = frame.data[idx + 1];
        const sb = frame.data[idx + 2];

        let lum = luma(sr, sg, sb);
        lum = clamp((lum - 0.5) * contrast + 0.5, 0, 1) * brightness;
        lum += (Math.random() - 0.5) * flicker;
        lum = clamp(lum, 0, 1);

        const glyphIdx = Math.floor(lum * (glyphs.length - 1));
        const glyph = glyphs[glyphIdx];
        if (glyph === " ") continue;

        const tr = mix(sr, tint.r, tintMix);
        const tg = mix(sg, tint.g, tintMix);
        const tb = mix(sb, tint.b, tintMix);
        const alpha = tileOpacity * textOpacity * (0.35 + lum * 0.65);

        ctx.fillStyle = `rgba(${tr | 0}, ${tg | 0}, ${tb | 0}, ${alpha})`;
        ctx.fillText(glyph, col * cellSize, row * cellSize);
      }
    }
  }

  setupVideo();
  resize();
  window.addEventListener("resize", resize);
  requestAnimationFrame(render);

  document.addEventListener("visibilitychange", () => {
    running = !document.hidden;
    if (running) {
      if (videoReady && video) video.play().catch(() => {});
      requestAnimationFrame(render);
    }
  });
})();
