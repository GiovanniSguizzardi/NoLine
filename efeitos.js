// Efeitos de pista: marca de borracha, fumaça de pneu e faíscas. Só desenho: lê o estado do carro e não muda nada nele.
import * as THREE from 'three';
import { BODY, skid } from './sim.js';

const QUADS = 12000, STEP = 0.7, HALF = 0.1; // pedaços de marca guardados (os mais velhos somem), comprimento e meia largura de cada um, em metros
const PARTS = 600;

export function createEffects(scene, renderer) {
  // ---------- Marcas de pneu: uma malha só, reescrita em círculo ----------
  const geo = new THREE.BufferGeometry(), index = new Uint32Array(QUADS * 6);
  for (let i = 0; i < QUADS; i++) index.set([0, 1, 2, 2, 1, 3].map(k => i * 4 + k), i * 6);
  const pos = new THREE.BufferAttribute(new Float32Array(QUADS * 12), 3), ink = new THREE.BufferAttribute(new Uint8Array(QUADS * 16), 4, true);
  geo.setAttribute('position', pos); geo.setAttribute('color', ink); geo.setIndex(new THREE.BufferAttribute(index, 1));
  const marks = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  geo.setDrawRange(0, 0); marks.frustumCulled = false; marks.renderOrder = 4.2; scene.add(marks); // por cima do traçado ideal: dá para comparar onde freou
  let quad = 0, used = 0;
  const trails = new WeakMap(); // carro → último ponto de cada roda
  function lay(a, i, x, z, k, y) {
    const t = trails.get(a) ?? trails.set(a, []).get(a), from = t[i], end = k < 0.03;
    if (!from) { if (!end) t[i] = { x, z, k: 0 }; return; }
    const dx = x - from.x, dz = z - from.z, d = Math.hypot(dx, dz);
    if (d > 8 || end && d < 0.05) { t[i] = null; return; } // mudou de lugar (reposicionado) ou parou
    if (!end && d < STEP) return;
    const nx = dz / d * HALF, nz = -dx / d * HALF, l = from.l ?? [from.x + nx, from.z + nz], r = from.r ?? [from.x - nx, from.z - nz], to = { x, z, k: end ? 0 : k, l: [x + nx, z + nz], r: [x - nx, z - nz] };
    [l, r, to.l, to.r].forEach(([px, pz], v) => { pos.setXYZ(quad * 4 + v, px, y + 0.03, pz); ink.setXYZW(quad * 4 + v, 0, 0, 0, (v < 2 ? from.k : to.k) * 0.62); });
    pos.addUpdateRange(quad * 12, 12); ink.addUpdateRange(quad * 16, 16); pos.needsUpdate = ink.needsUpdate = true;
    quad = (quad + 1) % QUADS; used = Math.min(QUADS, used + 1); geo.setDrawRange(0, used * 6);
    t[i] = end ? null : to;
  }

  // ---------- Partículas: fumaça e faísca no mesmo desenho. Fumaça cobre o fundo, faísca soma luz ----------
  const pgeo = new THREE.BufferGeometry(), at = new THREE.BufferAttribute(new Float32Array(PARTS * 3), 3), look = new THREE.BufferAttribute(new Float32Array(PARTS * 4), 4), form = new THREE.BufferAttribute(new Float32Array(PARTS * 2), 2), tail = new THREE.BufferAttribute(new Float32Array(PARTS * 3), 3);
  pgeo.setAttribute('position', at); pgeo.setAttribute('look', look); pgeo.setAttribute('form', form); pgeo.setAttribute('tail', tail); // look = cor e força; form = tamanho em metros e quanto cobre; tail = risco que a faísca deixa, em metros
  const mat = new THREE.ShaderMaterial({
    uniforms: { uView: { value: new THREE.Vector2(1, 1) } }, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: `attribute vec4 look; attribute vec2 form; attribute vec3 tail; uniform vec2 uView; varying vec4 vLook; varying float vCover, vThick; varying vec2 vLine;
      void main() { vLook = look; vCover = form.y; vec4 p = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * p;
        float size = max(1.5, form.x * projectionMatrix[1][1] * uView.y * 0.5 / max(0.1, -p.z)); vec4 q = projectionMatrix * modelViewMatrix * vec4(position - tail, 1.0);
        vec2 line = q.w > 0.1 && p.z < -0.1 ? (gl_Position.xy / gl_Position.w - q.xy / q.w) * uView * 0.5 : vec2(0.0);
        gl_PointSize = min(size + length(line), 512.0); vThick = size / gl_PointSize; vLine = vec2(line.x, -line.y) * 0.5 / gl_PointSize; }`,
    fragmentShader: `varying vec4 vLook; varying float vCover, vThick; varying vec2 vLine;
      void main() { vec2 c = gl_PointCoord - 0.5; float d = length(c - vLine * clamp(dot(c, vLine) / max(dot(vLine, vLine), 1e-6), -1.0, 1.0)) * 2.0 / vThick; float a = vLook.a * (1.0 - smoothstep(0.0, 1.0, d)); if (a < 0.002) discard; gl_FragColor = vec4(vLook.rgb * a, a * vCover); }`,
  });
  const dots = new THREE.Points(pgeo, mat); dots.frustumCulled = false; dots.renderOrder = 6.5; scene.add(dots);
  const bits = []; // vivas agora
  const spread = s => (Math.random() - 0.5) * s;
  function puff(x, z, w, k, h) {
    if (bits.length < PARTS) bits.push({ smoke: true, x: x + spread(0.2), y: h + 0.15, z: z + spread(0.2), vx: (w.vx * Math.sin(w.h)) * 0.12 + spread(1), vy: 0.5 + Math.random() * 0.5, vz: (w.vx * Math.cos(w.h)) * 0.12 + spread(1), age: 0, life: 0.7 + Math.random() * 0.6, k });
  }
  // [nx, nz] aponta do carro para o que ele encostou; into = força da batida em m/s
  function sparks(w, [nx, nz, into], dt) {
    const s = Math.sin(w.h), c = Math.cos(w.h), v = Math.hypot(w.vx, w.vy);
    const n = into > 0.8 ? Math.min(45, 8 + into * 5) : v > 6 && Math.random() < dt * 60 * Math.min(1, v / 25) ? 2 : 0; if (!n) return; // batida solta um punhado; raspar solta um fio
    const reach = BODY.map(([a, b]) => ({ x: a * c + b * s, z: -a * s + b * c })), far = Math.max(...reach.map(p => p.x * nx + p.z * nz)), hit = reach.filter(p => p.x * nx + p.z * nz > far - 0.12);
    const X = w.vx * s + w.vy * c, Z = w.vx * c - w.vy * s;
    for (let i = 0; i < n && bits.length < PARTS; i++) {
      const p = hit[Math.floor(Math.random() * hit.length)], out = 1 + Math.random() * (2 + into * 0.5), keep = 0.35 + Math.random() * 0.5;
      bits.push({ x: w.x + p.x, y: w.y + 0.2 + Math.random() * 0.4, floor: w.y, z: w.z + p.z, vx: X * keep - nx * out + spread(4), vy: 0.5 + Math.random() * 3.5, vz: Z * keep - nz * out + spread(4), age: 0, life: 0.25 + Math.random() * 0.45 });
    }
  }
  // Fogo de artifício da vitória
  function burst(x, y, z, tint) {
    for (let i = 0; i < 90 && bits.length < PARTS; i++) { const a = Math.random() * 6.283, u = Math.random() * 2 - 1, r = Math.sqrt(1 - u * u), v = 13 + Math.random() * 6; bits.push({ tint, x, y, z, floor: -99, vx: Math.cos(a) * r * v, vy: u * v + 1, vz: Math.sin(a) * r * v, age: 0, life: 0.55 + Math.random() * 0.4 }); }
  }
  // Pista molhada: cada roda de trás levanta uma nuvem baixa de água
  function spray(x, z, w, k, h) {
    if (bits.length < PARTS) bits.push({ smoke: true, water: true, x: x + spread(0.3), y: h + 0.1, z: z + spread(0.3), vx: w.vx * Math.sin(w.h) * 0.35 + spread(1.2), vy: 0.9 + Math.random() * 0.9, vz: w.vx * Math.cos(w.h) * 0.35 + spread(1.2), age: 0, life: 0.35 + Math.random() * 0.4, k });
  }
  // Pista seca e suja: a poeira que o carro levanta atrás dele em velocidade
  function dust(x, z, w, k, h) {
    if (bits.length < PARTS) bits.push({ smoke: true, dust: true, x: x + spread(0.4), y: h + 0.05, z: z + spread(0.4), vx: w.vx * Math.sin(w.h) * 0.22 + spread(1.4), vy: 0.35 + Math.random() * 0.5, vz: w.vx * Math.cos(w.h) * 0.22 + spread(1.4), age: 0, life: 0.8 + Math.random() * 0.8, k });
  }
  function update(dt, live, racers, wet = 0, dirt = 0) { // depois de posicionar os carros
    for (const a of live) {
      if (a.w.touch) { sparks(a.w, a.w.touch, dt); a.w.touch = null; }
      if (!racers.includes(a) || !a.pair[0]) continue;
      const grip = skid(a.w, a.input), { x, y, z } = a.root.position, s = Math.sin(a.root.rotation.y), c = Math.cos(a.root.rotation.y);
      a.pair[0].wheels.forEach((q, i) => {
        const k = grip[q.front ? 0 : 1], p = q.pivot.position, wx = x + p.x * c + p.z * s, wz = z - p.x * s + p.z * c, wy = y - p.z * Math.sin(a.root.rotation.x);
        lay(a, i, wx, wz, k, wy);
        if (k > 0.5 && Math.random() < dt * 26 * k) puff(wx, wz, a.w, k, wy);
        if (!q.front && wet > 0.1 && a.w.vx > 9 && Math.random() < dt * 60 * wet) spray(wx, wz, a.w, wet * Math.min(1, a.w.vx / 45), wy);
        if (!q.front && dirt > 0.1 && a.w.vx > 14 && Math.random() < dt * 20 * dirt) dust(wx, wz, a.w, dirt * Math.min(1, a.w.vx / 40), wy);
      });
    }
    let n = 0;
    for (const b of bits) {
      b.age += dt; if (b.age >= b.life) continue;
      const f = b.age / b.life;
      b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
      if (b.smoke) { b.vx *= 1 - 1.5 * dt; b.vz *= 1 - 1.5 * dt; const size = 0.5 + f * 2; b.water ? look.setXYZW(n, 0.24, 0.26, 0.33, 0.3 * b.k * (1 - f) * Math.min(1, f * 8)) : b.dust ? look.setXYZW(n, 0.2, 0.155, 0.11, 0.34 * b.k * (1 - f) * Math.min(1, f * 6)) : look.setXYZW(n, 0.2, 0.2, 0.23, 0.3 * b.k * (1 - f) * Math.min(1, f * 8)); form.setXY(n, size, 1); tail.setXYZ(n, 0, 0, 0); at.setXYZ(n, b.x, b.y + size * 0.3, b.z); }
      else if (b.tint) { const drag = 1 - 1.1 * dt; b.vx *= drag; b.vz *= drag; b.vy = b.vy * drag - 3.5 * dt; look.setXYZW(n, ...b.tint, (1 - f) ** 1.5); form.setXY(n, 0.09, 0); tail.setXYZ(n, b.vx * 0.07, b.vy * 0.07, b.vz * 0.07); at.setXYZ(n, b.x, b.y, b.z); }
      else { b.vy -= 9.8 * dt; if (b.y < b.floor + 0.03) { b.y = b.floor + 0.03; b.vy *= -0.4; } look.setXYZW(n, 6, 2.6 * (1 - f * 0.6), 0.6 * (1 - f), 1 - f * f); form.setXY(n, 0.035, 0); tail.setXYZ(n, b.vx * 0.03, b.vy * 0.03, b.vz * 0.03); at.setXYZ(n, b.x, b.y, b.z); }
      bits[n++] = b;
    }
    bits.length = n; dots.visible = n > 0; pgeo.setDrawRange(0, n); at.needsUpdate = look.needsUpdate = form.needsUpdate = tail.needsUpdate = n > 0;
    mat.uniforms.uView.value.set(renderer.domElement.width, renderer.domElement.height);
  }
  return { update, puff, burst, get marks() { return used; }, get bits() { return bits; } };
}
