// Fish live in pond coordinates. Their silhouettes and markings are sampled
// onto the same upright type grid as the surface, even as the fish turn.
const TAU = Math.PI * 2;
const clamp = (n, lo, hi) => Math.max(lo, Math.min(n, hi));
const headings = [0.18, 2.7, -0.55, 3.55, 0.8, 4.9];
const shoal = [
  [0.14, 0.37, 1.10], [0.35, 0.70, 0.85], [0.52, 0.32, 1.02],
  [0.72, 0.65, 1.18], [0.90, 0.37, 0.84], [0.35, 0.49, 0.68]
];

function koiPond(pond) {
  const surface = pond.querySelector(".pond-water");
  const canvas = surface.querySelector("canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const pause = pond.querySelector(".pond-play");
  const status = pond.querySelector(".pond-status");
  const bed = document.createElement("canvas");
  const still = pond.querySelector(".pond-still");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let playing = !reduced.matches;
  let visible = false;
  let frame = 0;
  let last = 0;
  let time = 0;
  let width = 0;
  let height = 0;
  let cell = 6;
  let line = 9;
  let ratio = 1;
  let palette = {};
  let fish = [];
  let crumbs = [];
  let rings = [];
  let seed = 63;
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }

  function type(pen, color, glyph, x, y) {
    pen.fillStyle = palette[color];
    pen.fillText(glyph, x, y);
  }

  function composeBed() {
    const paper = getComputedStyle(pond);
    for (const key of ["pond-deep", "pond-shade", "water-mark", "water-light", "reed", "pad",
                       "scale-light", "scale-shade", "scale-orange", "scale-gold", "scale-dark"]) {
      palette[key] = paper.getPropertyValue("--" + key).trim();
    }
    bed.width = canvas.width;
    bed.height = canvas.height;
    const pen = bed.getContext("2d");
    pen.setTransform(ratio, 0, 0, ratio, 0, 0);
    const water = pen.createLinearGradient(0, 0, width * 0.8, height);
    water.addColorStop(0, palette["pond-shade"]);
    water.addColorStop(0.55, palette["pond-deep"]);
    water.addColorStop(1, palette["pond-shade"]);
    pen.fillStyle = water;
    pen.fillRect(0, 0, width, height);
    pen.font = line + "px monospace";
    pen.textBaseline = "middle";
    // Reflected currents and the veined, notched leaves at the banks.
    const pads = [[0.032, 0.08, 35], [0.071, 0.2, 18], [0.12, -0.025, 27],
                  [0.86, 0.98, 21], [0.93, 0.89, 32], [0.99, 0.98, 27]];
    for (let y = line/2; y < height; y += line) {
      for (let x = cell/2; x < width; x += cell) {
        const flow = Math.sin(x / 46 + y / 11 + 0.7 * Math.sin(x / 68)) + Math.cos(x / 88 - y / 19);
        if (flow > 1.71 || flow < -1.89) {
          type(pen, "water-mark", flow > 1.88 ? "~" : flow < -1.89 ? "'" : ".", x, y);
        }
        for (const [cx, cy, r] of pads) {
          const dx = (x-width*cx)/r, dy = (y-height*cy)/(r*0.77);
          const radius = Math.hypot(dx,dy);
          if (radius >= 1 || (dx > 0 && Math.abs(dy - dx*0.28) < dx*0.3)) continue;
          const vein = Math.sin(Math.atan2(dy,dx)*4);
          type(pen, radius > 0.78 || Math.abs(vein) < 0.28 ? "reed" : "pad",
               radius > 0.78 ? (dy*dx > 0 ? "/" : "\\") : Math.abs(vein) < 0.28 ? "+" : ":", x, y);
        }
      }
    }
  }

  function layout() {
    const w = pond.clientWidth, h = pond.clientHeight;
    if (!w || !h) return;
    const scale = Math.min(devicePixelRatio || 1, 2);
    if (w === width && h === height && scale === ratio) return;
    for (const f of fish) {
      f.x = f.x/width*w; f.y = f.y/height*h;
      f.goalX = f.goalX/width*w; f.goalY = f.goalY/height*h;
    }
    width = w; height = h; ratio = scale;
    cell = width < 480 ? 4.6 : 5.5;
    line = cell * 1.48;
    const size = Math.min(130, width*0.185 + 28, height*0.54);
    const count = width < 450 ? 3 : height > 320 ? 6 : 5;
    fish = shoal.slice(0,count).map(([x,y,m],i) => {
      const f = fish[i] || { x: x*width, y: y*height, angle: headings[i], phase: i*1.89,
        goalX: (1-x)*width, goalY: (1-y)*height, wander: 3+i*1.4, pattern: i };
      f.length = size*m;
      return f;
    });
    crumbs = []; rings = [];
    canvas.width = Math.round(w*ratio); canvas.height = Math.round(h*ratio);
    composeBed();
    draw();
  }

  function drawFish(f) {
    const len = f.length, cos = Math.cos(f.angle), sin = Math.sin(f.angle);
    const phase = f.phase + time*2.9;
    const extentX = len*(Math.abs(cos)*0.89 + Math.abs(sin)*0.34);
    const extentY = len*(Math.abs(sin)*0.89 + Math.abs(cos)*0.34);
    const left = Math.floor((f.x-extentX)/cell)*cell;
    const top = Math.floor((f.y-extentY)/line)*line;
    for (let y = top; y <= f.y+extentY; y+=line) {
      for (let x = left; x <= f.x+extentX; x+=cell) {
        const dx = (x-f.x)/len, dy = (y-f.y)/len;
        const u = dx*cos + dy*sin;
        if (u < -0.85 || u > 0.54) continue;
        const bend = 0.1*Math.pow(Math.max(0,0.48-u),1.7)*Math.sin(phase+u*5.5);
        const v = -dx*sin + dy*cos - bend, side = Math.abs(v);
        let glyph, ink;
        if (u < -0.41) {
          const tail = (-u-0.41)/0.44;
          if (side > 0.045+tail*0.17 || tail > 0.63+side*2.25) continue;
          glyph = side > tail*0.105 ? (v < 0 ? "/" : "\\") : "~";
          ink = f.pattern % 2 ? "scale-gold" : "scale-shade";
        } else {
          const along = (u+0.43)/0.97;
          const body = Math.max(0.04, 0.225*Math.sqrt(Math.max(0,1-(along*2-1)**2))*(0.33+0.88*along));
          if (side > body) {
            const fin = 1 - Math.abs((u-0.035+(side-0.15)*0.8)/0.16);
            if (side > 0.28 || fin < 0.2 || side > body + 0.12*fin) continue;
            glyph = v < 0 ? "/" : "\\"; ink = "scale-gold";
          } else {
            const stripe = Math.sin(u*15+f.pattern*2+v*6) + 0.62*Math.sin(v*17-u*8+f.pattern);
            const colorPatch = stripe > 0.12;
            const edge = side > body*0.82;
            ink = colorPatch ? (f.pattern % 3 === 1 ? "scale-gold" : "scale-orange") : "scale-light";
            glyph = colorPatch ? (stripe > 1 ? "@" : "%") : (edge ? "+" : "o");
            if (stripe < -1 && f.pattern % 3 === 0) { ink="scale-dark"; glyph="#"; }
            if (u > 0.33 && u < 0.46 && side > body*0.5 && side < body*0.87) {
              ink="pond-shade"; glyph="@";
            }
          }
        }
        type(ctx, ink, glyph, x, y+line/2);
      }
    }
  }

  function draw() {
    if (!width || !height) return;
    ctx.setTransform(ratio,0,0,ratio,0,0);
    ctx.drawImage(bed,0,0,width,height);
    ctx.font = "bold " + (line+1) + "px monospace";
    ctx.textBaseline = "middle";
    for (const ring of rings) {
      const radius = 6 + ring.age * 28;
      ctx.globalAlpha = Math.max(0, 1 - ring.age/2);
      for (let i = 0; i < 18; i++) {
        const a = i*TAU/18;
        type(ctx, "scale-shade", i%3 ? "." : "~", ring.x+Math.cos(a)*radius, ring.y+Math.sin(a)*radius*0.62);
      }
    }
    ctx.globalAlpha = 1;
    for (const swimmer of fish) {
      const wave = time * 0.85 + swimmer.phase;
      const drift = wave % 1;
      const tailDistance = swimmer.length * (0.86 + drift * 0.2);
      const wakeX = swimmer.x - Math.cos(swimmer.angle) * tailDistance;
      const wakeY = swimmer.y - Math.sin(swimmer.angle) * tailDistance;
      ctx.globalAlpha = 0.65 * (1 - drift);
      for (const side of [-1, 1]) {
        const offset = swimmer.length * (0.06 + drift * 0.12) * side;
        type(ctx, "water-light", "~", wakeX - Math.sin(swimmer.angle) * offset, wakeY + Math.cos(swimmer.angle) * offset);
      }
      ctx.globalAlpha = 1;
      drawFish(swimmer);
    }
    for (const c of crumbs) type(ctx,"scale-gold","*",c.x,c.y);
  }

  function advance(dt) {
    time += dt;
    rings = rings.filter(r => (r.age += dt) < 2);
    crumbs = crumbs.filter(c => (c.age += dt) < 12);
    for (const f of fish) {
      f.wander -= dt;
      if (f.wander <= 0 || Math.hypot(f.goalX-f.x,f.goalY-f.y) < 22) {
        f.goalX = (0.10+random()*0.80)*width; f.goalY=(0.22+random()*0.56)*height;
        f.wander = 4+random()*6;
      }
      let nearest, distance = Infinity;
      for (const c of crumbs) {
        const d = Math.hypot(c.x-f.x,c.y-f.y);
        if (d < distance) { nearest=c; distance=d; }
      }
      const goalX = nearest ? nearest.x : f.goalX, goalY = nearest ? nearest.y : f.goalY;
      let vx = goalX-f.x, vy = goalY-f.y;
      if (!nearest) {
        for (const other of fish) {
          if (other === f) continue;
          const dx = f.x-other.x, dy = f.y-other.y, d = Math.hypot(dx,dy);
          if (d < f.length*0.55) { vx+=dx*3; vy+=dy*3; }
        }
      }
      const aim = Math.atan2(vy,vx);
      const turn = Math.atan2(Math.sin(aim-f.angle),Math.cos(aim-f.angle));
      f.angle += clamp(turn,-dt*1.6,dt*1.6);
      const speed = f.length*(nearest ? 0.56 : 0.23);
      f.x = clamp(f.x+Math.cos(f.angle)*speed*dt, f.length*0.15, width-f.length*0.15);
      f.y = clamp(f.y+Math.sin(f.angle)*speed*dt, f.length*0.16, height-f.length*0.16);
      if (nearest && Math.hypot(nearest.x-f.x-Math.cos(f.angle)*f.length*0.43,
                                 nearest.y-f.y-Math.sin(f.angle)*f.length*0.43) < 14) {
        crumbs = crumbs.filter(c => c !== nearest);
      }
    }
  }

  function tick(now) {
    frame = 0;
    if (!visible || !playing || document.hidden) { last = 0; return; }
    if (!last || now-last >= 1000/18) {
      if (last) advance(Math.min(0.14,(now-last)/1000));
      last = now; draw();
    }
    frame = requestAnimationFrame(tick);
  }
  function syncPlayback() {
    if (frame) cancelAnimationFrame(frame);
    frame = 0; last = 0;
    const label = playing ? "Pause pond animation" : "Play pond animation";
    pause.setAttribute("aria-label",label); pause.title=label;
    pause.firstElementChild.textContent = playing ? "Ⅱ" : "▷";
    if (playing && visible && !document.hidden) frame=requestAnimationFrame(tick);
  }
  function feed(event) {
    if (!width) return;
    const bounds = surface.getBoundingClientRect();
    const x = event.detail ? clamp(event.clientX-bounds.left,5,width-5) : width/2;
    const y = event.detail ? clamp(event.clientY-bounds.top,5,height-5) : height/2;
    rings = [...rings.slice(-3), {x,y,age:0.16}];
    for (let i=0; i<4; i++) crumbs.push({x:clamp(x+(random()-0.5)*23,4,width-4), y:clamp(y+(random()-0.5)*17,4,height-4), age:0});
    crumbs = crumbs.slice(-24);
    status.textContent = "Food scattered on the water.";
    draw();
  }
  surface.addEventListener("click",feed);
  pause.addEventListener("click",() => { playing=!playing; syncPlayback(); });
  reduced.addEventListener("change",()=>{ playing=!reduced.matches; syncPlayback(); });
  document.addEventListener("visibilitychange",syncPlayback);
  new IntersectionObserver(([entry])=>{ visible=entry.isIntersecting; syncPlayback(); }).observe(pond);
  new ResizeObserver(layout).observe(pond);
  new MutationObserver(()=>{ if(width) { composeBed(); draw(); } })
    .observe(document.documentElement,{attributes:true,attributeFilter:["data-theme"]});
  layout();
  surface.hidden = pause.hidden = false;
  still.hidden = true;
  syncPlayback();
}

document.querySelectorAll(".koi-pond").forEach(koiPond);
