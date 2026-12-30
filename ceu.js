// Céu da noite: degradê, estrelas, nuvens iluminadas pela cidade e, no horizonte, prédios ao longe, montanhas ao norte e mar ao sul.
import * as THREE from 'three';
import { LightProbeGenerator } from 'three/addons/lights/LightProbeGenerator.js';
import { SUNS } from './tempo.js';

export const HAZE = 0x1d1b3a; // cor da neblina: o céu encosta nela no horizonte, então nada "some" de repente

const CLOUD = 256;
function clouds() { // ruído que se repete sem emenda
  const data = new Uint8Array(CLOUD * CLOUD * 4), grid = [4, 8, 16, 32, 64].map(n => Float32Array.from({ length: n * n }, Math.random)), ease = t => t * t * (3 - 2 * t);
  const noise = (g, n, x, y) => { const X = x * n, Y = y * n, i = Math.floor(X), j = Math.floor(Y), u = ease(X - i), v = ease(Y - j), at = (a, b) => g[(b % n) * n + a % n]; return (at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - v) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * v; };
  for (let y = 0; y < CLOUD; y++) for (let x = 0; x < CLOUD; x++) {
    let s = 0, a = 0.5; for (const g of grid) { s += a * noise(g, Math.sqrt(g.length), x / CLOUD, y / CLOUD); a /= 2; }
    data.fill(255 * s, (y * CLOUD + x) * 4, (y * CLOUD + x) * 4 + 4);
  }
  const t = new THREE.DataTexture(data, CLOUD, CLOUD); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}
// Volta inteira do horizonte. x = 0 é o norte (Serra), metade é o sul (mar). Vermelho = forma, verde = janela acesa
function horizon() {
  const c = document.createElement('canvas'), w = c.width = 4096, h = c.height = 256, g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
  const south = x => Math.abs(x / w - 0.5), hills = x => Math.min(x, w - x) / w; // 0 = bem ao sul; 0 = bem ao norte
  for (const [base, wave, tone] of [[92, 46, 90], [60, 30, 170]]) { g.fillStyle = `rgb(${tone},0,0)`; g.beginPath(); g.moveTo(0, h);
    for (let x = 0; x <= w; x += 4) { const a = x / w * 6.2832, fall = Math.max(0, 1 - hills(x) / 0.21) ** 0.7; g.lineTo(x, h - fall * (base + wave * (Math.sin(a * 11 + tone) * 0.6 + Math.sin(a * 23) * 0.35 + Math.sin(a * 61 + 2) * 0.13))); } g.lineTo(w, h); g.fill(); }
  for (const [x, W, H, tone] of [[2330, 210, 62, 120], [2215, 74, 150, 190], [2130, 95, 66, 190], [1560, 170, 44, 120]]) { g.fillStyle = `rgb(${tone},0,0)`; g.beginPath(); g.moveTo(x - W, h); g.bezierCurveTo(x - W * 0.75, h - H * 0.9, x - W * 0.6, h - H, x, h - H); g.bezierCurveTo(x + W * 0.5, h - H, x + W * 0.85, h - H * 0.6, x + W, h); g.fill(); } // morros na boca da baía
  g.fillStyle = 'rgb(190,200,0)'; for (let k = 0; k <= 6; k++) g.fillRect(2130 + k * 14, h - 66 - k * 14 + 9 * Math.sin(k / 6 * 3.14), 2, 2); for (let k = 0; k < 60; k++) g.fillRect(1950 + 520 * Math.random(), h - 3 - 6 * Math.random(), 2, 2); // bondinho e luzes na beira d'água
  for (const [n, low, high, tone] of [[420, 20, 90, 110], [330, 14, 62, 200]]) for (let i = 0; i < n; i++) {
    const x = Math.random() * w, side = Math.min(1, Math.max(0, (south(x) - 0.13) / 0.06)) * Math.min(1, Math.max(0, (hills(x) - 0.1) / 0.06)); if (Math.random() > side) continue;
    const W = 10 + 26 * Math.random(), H = low + (high - low) * Math.random() ** 2.2; g.fillStyle = `rgb(${tone},0,0)`; g.fillRect(x, h - H, W, H); if (Math.random() < 0.2) g.fillRect(x + W / 2 - 1, h - H - 14, 2, 14);
    for (let k = 0; k < W * H / 60; k++) { g.fillStyle = `rgb(${tone},${60 + Math.floor(170 * Math.random())},0)`; g.fillRect(x + 2 + Math.floor(Math.random() * (W - 4) / 3) * 3, h - 3 - Math.floor(Math.random() * (H - 6) / 4) * 4, 1.6, 2); }
  }
  const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; t.colorSpace = THREE.NoColorSpace; t.anisotropy = 4; return t;
}
export function createSky(scene) {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthTest: false, depthWrite: false, fog: false,
    uniforms: { haze: { value: new THREE.Color(HAZE) }, noise: { value: clouds() }, far: { value: horizon() }, time: { value: 0 }, cover: { value: 0 }, mist: { value: 0 }, flash: { value: 0 }, bolt: { value: 0 }, dusk: { value: 0 }, dawn: { value: 0 }, late: { value: 0 }, bare: { value: 0 } },
    vertexShader: 'varying vec3 d; void main() { d = position; gl_Position = projectionMatrix * vec4(mat3(modelViewMatrix) * position, 1.0); }',
    fragmentShader: `
      varying vec3 d; uniform vec3 haze; uniform sampler2D noise, far; uniform float time, cover, mist, flash, bolt, dusk, dawn, late, bare;
      const vec2 WEST = vec2(${SUNS.dusk}), EAST = vec2(${SUNS.dawn});
      // brilho em volta do sol, baixo e largo, e o disco que desce conforme k cai
      vec3 glow(vec3 v, float e, vec2 way, vec3 low, vec3 high) { float g = 0.5 + 0.5 * dot(v.xz, way); g *= g * g; return g * (low * exp(-e * 9.0) + high * exp(-e * 3.2)); }
      float disc(vec3 v, vec2 way, float k) { float up = mix(-0.09, 0.085, k); return smoothstep(0.99925, 0.9995, dot(v, normalize(vec3(way.x, up, way.y)))) * step(0.0, v.y); }
      float hash(vec3 p) { p = fract(p * 0.3183 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      void main() {
        vec3 v = normalize(d); if (bare > 0.5 && v.y < 0.0) { gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0); return; } float e = max(v.y, 0.0), a = atan(v.x, v.z) / 6.2831853;
        float city = smoothstep(0.98, -0.2, abs(a) * 2.0) * smoothstep(0.02, 0.2, abs(a)) + 0.25; // clarão da cidade: menos sobre o mar e a serra
        float day = min(1.0, dusk + dawn), clear = 1.0 - 0.8 * cover;
        vec3 col = mix(vec3(0.0022, 0.0032, 0.0105) + dusk * vec3(0.026, 0.036, 0.115) + dawn * vec3(0.04, 0.07, 0.18), haze, exp(-e * mix(mix(5.5, 3.4, day), 1.5, mist)));
        col += clear * (1.0 - 0.6 * mist) * (dusk * glow(v, e, WEST, vec3(0.85, 0.24, 0.04), vec3(0.3, 0.075, 0.12)) + dawn * glow(v, e, EAST, vec3(0.75, 0.34, 0.17), vec3(0.24, 0.12, 0.2)));
        col += vec3(0.30, 0.10, 0.115) * city * e * exp(-e * 11.0);
        vec3 cell = floor(v * 210.0), f = fract(v * 210.0) - 0.5; float s = hash(cell);
        float star = step(0.9972, s) * smoothstep(0.34, 0.05, length(f)) * smoothstep(0.06, 0.4, e);
        vec2 q = v.xz / (v.y + 0.12); float n = texture2D(noise, q * 0.085 + time * vec2(0.0011, 0.0004)).r * 0.65 + texture2D(noise, q * 0.21 - time * 0.0009).r * 0.35;
        float c = max(smoothstep(0.47, 0.72, n), cover * (0.8 + 0.2 * n)) * smoothstep(0.015, 0.16, e);
        col += star * (0.25 + 1.3 * fract(s * 7919.0)) * vec3(0.8, 0.88, 1.0) * (1.0 - c) * (1.0 - cover) * (1.0 - min(1.0, day * 1.5));
        col += (1.0 - 0.85 * c) * (1.0 - cover) * (1.0 - 0.7 * mist) * (dusk * disc(v, WEST, dusk) * vec3(5.0, 1.9, 0.5) + dawn * disc(v, EAST, dawn) * vec3(4.5, 2.3, 1.3));
        col = mix(col, mix(vec3(0.075, 0.04, 0.085), vec3(0.014, 0.016, 0.036), smoothstep(0.0, 0.5, e)) * (0.45 + 1.1 * n) * (0.6 + 0.7 * city) + (0.3 + n) * (day * vec3(0.055, 0.04, 0.075) + clear * (dusk * glow(v, e, WEST, vec3(0.5, 0.13, 0.05), vec3(0.55, 0.15, 0.13)) + dawn * glow(v, e, EAST, vec3(0.4, 0.2, 0.14), vec3(0.45, 0.24, 0.24)))), c * mix(0.8, 1.0, cover) * (1.0 - 0.75 * mist));
        if (flash > 0.0) { // o clarão acende as nuvens por dentro; o raio é um risco torto que desce até o horizonte
          float side = (fract(a - bolt + 0.5) - 0.5) * 6.2831853, bend = (texture2D(noise, vec2(e * 0.9, bolt)).r - 0.5) * 0.5 + (texture2D(noise, vec2(e * 4.0, bolt + 0.3)).r - 0.5) * 0.1;
          col += flash * vec3(0.17, 0.18, 0.32) * (0.25 + 1.3 * n * c) * (0.35 + exp(-side * side * 1.5));
          col += flash * flash * vec3(1.6, 1.7, 2.4) * exp(-abs(side - bend) * 260.0) * (1.0 - smoothstep(0.3, 0.42, e)) * (1.0 - 0.7 * mist);
        }
        vec2 far1 = texture2D(far, vec2(a, e / 0.2)).rg * step(e, 0.2) * vec2(smoothstep(-0.16, -0.03, v.y), step(0.0, v.y)); // de cima da Serra se vê abaixo do horizonte: a silhueta desce até a neblina em vez de flutuar
        col = mix(col, mix(haze, vec3(0.004, 0.005, 0.014), 0.45 + 0.5 * far1.r), smoothstep(0.1, 0.3, far1.r) * 0.92 * (1.0 - 0.95 * mist));
        col += far1.g * vec3(0.30, 0.20, 0.11) * (1.0 - 0.9 * mist) * (1.0 - 0.5 * late);
        if (bare > 0.5) col = min(col, vec3(1.2)); // na foto que ilumina, o disco do sol e o raio não entram: a luz direta já é deles
        col += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) * 0.0016; // sem faixas no degradê
        gl_FragColor = vec4(max(col, 0.0), 1.0);
      }`,
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(500, 48, 24), mat); dome.frustumCulled = false; dome.renderOrder = -10; dome.onBeforeRender = () => { mat.uniforms.time.value = performance.now() / 1000 % 4000; };
  scene.add(dome); mat.uniforms.dome = dome; return mat.uniforms;
}
// O céu ilumina a cidade: uma foto pequena dele, em luz de verdade (HDR), vira a cor que chega de cada lado. A parede virada para o pôr do sol fica quente, e a de costas pega o azul.
// A força total continua a de clima.js: aqui só muda de onde ela vem. SHARE = quanto vem da foto; o resto é a luz geral de antes
const SHARE = 0.9;
export function createSkyLight(renderer, scene, { sky, hemi }) {
  const cube = new THREE.WebGLCubeRenderTarget(16, { type: THREE.HalfFloatType }), eye = new THREE.CubeCamera(0.1, 1000, cube), room = new THREE.Scene(), probe = new THREE.LightProbe(), fix = new THREE.Vector3(), sh = new THREE.SphericalHarmonics3(), to = new THREE.SphericalHarmonics3(), up = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3();
  const dome = new THREE.Mesh(sky.dome.geometry, sky.dome.material), lum = c => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b, signs = ['dusk', 'dawn', 'cover', 'mist', 'late']; dome.frustumCulled = false; room.add(dome); scene.add(probe);
  let seen = null, busy = false, wait = 0;
  async function shoot() {
    busy = true; const before = renderer.getRenderTarget(); sky.bare.value = 1; eye.update(renderer, room); sky.bare.value = 0; renderer.setRenderTarget(before);
    try { to.copy((await LightProbeGenerator.fromCubeRenderTarget(renderer, cube)).sh); } catch (e) { console.error('luz do céu', e); } busy = false;
  }
  return { probe,
    step(dt) { // depois de clima.js acertar a luz do momento
      const now = signs.map(k => sky[k].value); if (!busy && (wait -= dt) <= 0 && !(seen && now.every((x, i) => Math.abs(x - seen[i]) < 0.015))) { const first = !seen; seen = now; wait = 0.8; shoot().then(() => { if (first) sh.copy(to); }); }
      sh.lerp(to, 1 - Math.exp(-dt * 2.5)); sh.getIrradianceAt(up, v); const got = 0.2126 * v.x + 0.7152 * v.y + 0.0722 * v.z; if (!(got > 1e-5)) { probe.intensity = 0; return; }
      // o chão, que olha para cima, segue quase no tom de antes: asfalto com cara de asfalto. A cor do céu aparece no que está de lado
      const { r, g, b } = hemi.color, all = lum(hemi.color) / got, k = (want, have) => all + 0.6 * (want / Math.max(have, got * 0.1) - all); fix.set(k(r, v.x), k(g, v.y), k(b, v.z)); sh.coefficients.forEach((c, i) => probe.sh.coefficients[i].copy(c).multiply(fix));
      probe.intensity = SHARE * hemi.intensity; hemi.color.multiplyScalar(1 - SHARE);
    },
  };
}
