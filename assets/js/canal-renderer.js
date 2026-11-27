// The paper print is a single texture. Depth varies from the far rooftops to
// the near quay; only the horizontal band occupied by water is refracted.
import * as THREE from "../third-party/three-r160/three.module.min.js";

export function createCanalRenderer(stage, image) {
  const renderer = new THREE.WebGLRenderer({ alpha: false, antialias: false, powerPreference: "low-power" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  const texture = new THREE.Texture(image);
  texture.minFilter = THREE.LinearFilter;
  texture.generateMipmaps = false;
  texture.needsUpdate = true;
  const uniforms = {
    print: { value: texture }, center: { value: 0.5 }, span: { value: 1 },
    ripple: { value: new THREE.Vector3(-2, -2, -10) },
    time: { value: 0 }, look: { value: new THREE.Vector2() }
  };
  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: `
      varying vec2 pageUV;
      void main() {
        pageUV = uv;
        gl_Position = vec4(position.xy, 0.0, 1.0);
      }`,
    fragmentShader: `
      uniform sampler2D print;
      uniform float center, span, time;
      uniform vec2 look;
      uniform vec3 ripple;
      varying vec2 pageUV;
      void main() {
        vec2 uv = vec2(center + (pageUV.x - 0.5) * span, pageUV.y);
        float depth = 1.0 - smoothstep(0.0, 0.85, uv.y);
        vec2 edge = 4.0 * pageUV * (1.0 - pageUV);
        uv += look * vec2(0.003, 0.002) * depth * edge;
        float water = smoothstep(0.14, 0.16, uv.y) * (1.0 - smoothstep(0.31, 0.33, uv.y));
        float wave = sin(uv.y * 185.0 + time * 1.6 + sin(uv.x * 28.0));
        uv.x += water * wave * 0.00085;
        uv.y += water * sin(uv.x * 51.0 + uv.y * 140.0 - time) * 0.00055;
        vec2 delta = (uv - ripple.xy) * vec2(3.0, 1.0);
        float age = max(0.0, time - ripple.z);
        float ring = length(delta) - age * 0.13;
        float wake = sin(ring * 290.0) * exp(-abs(ring) * 66.0 - age * 2.0);
        uv.y += water * wake * 0.009;
        gl_FragColor = texture2D(print, clamp(uv, 0.0, 1.0));
      }`
  });
  const geometry = new THREE.PlaneGeometry(2, 2);
  const scene = new THREE.Scene();
  scene.add(new THREE.Mesh(geometry, material));
  const camera = new THREE.Camera();
  const canvas = renderer.domElement;
  canvas.setAttribute("aria-hidden", "true");
  stage.prepend(canvas);
  return {
    setImage(image) { texture.image = image; texture.needsUpdate = true; },
    splash(x, y, time) { uniforms.ripple.value.set(x, y, time); },
    resize() { renderer.setSize(stage.clientWidth, stage.clientHeight, false); },
    draw(center, span, time, lookX, lookY) {
      uniforms.center.value = center;
      uniforms.span.value = span;
      uniforms.time.value = time;
      uniforms.look.value.set(lookX, lookY);
      renderer.render(scene, camera);
    },
    canvas,
    dispose() {
      canvas.remove();
      geometry.dispose();
      material.dispose();
      texture.dispose();
      renderer.dispose();
    }
  };
}
