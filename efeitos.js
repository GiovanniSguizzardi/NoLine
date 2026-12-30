// Efeitos de pista: marca de borracha, fumaça de pneu e faíscas. Só desenho: lê o estado do carro e não muda nada nele.
import { ground } from './morro.js';
import * as THREE from 'three';
import { BODY, skid } from './sim.js';

const QUADS = 12000, STEP = 0.7, HALF = 0.1; // pedaços de marca guardados (os mais velhos somem), comprimento e meia largura de cada um, em metros
const PARTS = 900;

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
    if (!end && d < (a.w.burn > 0.1 ? 0.22 : STEP)) return; // curva fechada pede pedaços curtos, senão a marca sai quadrada
    const nx = dz / d * HALF, nz = -dx / d * HALF, l = from.l ?? [from.x + nx, from.z + nz], r = from.r ?? [from.x - nx, from.z - nz], to = { x, z, k: end ? 0 : k, l: [x + nx, z + nz], r: [x - nx, z - nz] };
    [l, r, to.l, to.r].forEach(([px, pz], v) => { pos.setXYZ(quad * 4 + v, px, y + 0.03, pz); ink.setXYZW(quad * 4 + v, 0, 0, 0, (v < 2 ? from.k : to.k) * 0.62); });
    pos.addUpdateRange(quad * 12, 12); ink.addUpdateRange(quad * 16, 16); pos.needsUpdate = ink.needsUpdate = true;
    quad = (quad + 1) % QUADS; used = Math.min(QUADS, used + 1); geo.setDrawRange(0, used * 6);
    t[i] = end ? null : to;
  }

  // ---------- Partículas: fumaça e faísca no mesmo desenho. Fumaça cobre o fundo, faísca soma luz ----------
  const pgeo = new THREE.BufferGeometry(), at = new THREE.BufferAttribute(new Float32Array(PARTS * 3), 3), look = new THREE.BufferAttribute(new Float32Array(PARTS * 4), 4), form = new THREE.BufferAttribute(new Float32Array(PARTS * 4), 4), tail = new THREE.BufferAttribute(new Float32Array(PARTS * 3), 3);
  pgeo.setAttribute('position', at); pgeo.setAttribute('look', look); pgeo.setAttribute('form', form); pgeo.setAttribute('tail', tail); // look = cor e força; form = tamanho em metros, quanto cobre, idade da fumaça de pneu (0 a 1; -1 = outra coisa) e sorteio dela; tail = risco que a faísca deixa, em metros
  // Rolos da fumaça: ruído em camadas que emenda nas bordas, feito uma vez
  const SIDE = 128, cloud = new Uint8Array(SIDE * SIDE); {
    const sum = new Float32Array(SIDE * SIDE); let weight = 0;
    for (const [cells, k] of [[4, 1], [8, 0.55], [16, 0.3], [32, 0.16]]) { weight += k; const g = Array.from({ length: cells * cells }, Math.random), get = (x, y) => g[(y % cells) * cells + x % cells], ease = f => f * f * (3 - 2 * f);
      for (let i = 0; i < SIDE * SIDE; i++) { const x = (i % SIDE) / SIDE * cells, y = Math.floor(i / SIDE) / SIDE * cells, X = Math.floor(x), Y = Math.floor(y), u = ease(x - X), v = ease(y - Y); sum[i] += k * ((get(X, Y) * (1 - u) + get(X + 1, Y) * u) * (1 - v) + (get(X, Y + 1) * (1 - u) + get(X + 1, Y + 1) * u) * v); } }
    for (let i = 0; i < sum.length; i++) cloud[i] = Math.min(255, Math.max(0, (sum[i] / weight - 0.5) * 1.7 + 0.5) * 255);
  }
  const rolls = new THREE.DataTexture(cloud, SIDE, SIDE, THREE.RedFormat); rolls.wrapS = rolls.wrapT = THREE.RepeatWrapping; rolls.magFilter = THREE.LinearFilter; rolls.minFilter = THREE.LinearMipmapLinearFilter; rolls.generateMipmaps = true; rolls.unpackAlignment = 1; rolls.needsUpdate = true;
  const mat = new THREE.ShaderMaterial({
    uniforms: { uView: { value: new THREE.Vector2(1, 1) }, uRolls: { value: rolls } }, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: `attribute vec4 look; attribute vec4 form; attribute vec3 tail; uniform vec2 uView; varying vec2 vSmoke; varying vec4 vLook; varying float vCover, vThick; varying vec2 vLine;
      void main() { vLook = look; vCover = form.y; vSmoke = form.zw; vec4 p = modelViewMatrix * vec4(position, 1.0); if (form.z >= 0.0) vLook.a *= smoothstep(0.6, 3.2, -p.z); /* perto da lente a fumaça abre, em vez de tapar a tela */ gl_Position = projectionMatrix * p;
        float size = max(1.5, form.x * projectionMatrix[1][1] * uView.y * 0.5 / max(0.1, -p.z)); vec4 q = projectionMatrix * modelViewMatrix * vec4(position - tail, 1.0);
        vec2 line = q.w > 0.1 && p.z < -0.1 ? (gl_Position.xy / gl_Position.w - q.xy / q.w) * uView * 0.5 : vec2(0.0);
        gl_PointSize = min(size + length(line), 1024.0); vThick = size / gl_PointSize; vLine = vec2(line.x, -line.y) * 0.5 / gl_PointSize; }`,
    fragmentShader: `uniform sampler2D uRolls; varying vec2 vSmoke; varying vec4 vLook; varying float vCover, vThick; varying vec2 vLine;
      void main() { vec2 c = gl_PointCoord - 0.5;
        if (vSmoke.x >= 0.0) { // fumaça de pneu: rolos que giram devagar, esgarçam com a idade e pegam luz por cima
          float t = vSmoke.x, turn = vSmoke.y * 6.2832 + (vSmoke.y - 0.5) * 2.4 * t, s = sin(turn), k = cos(turn); mat2 m = mat2(k, s, -s, k); vec2 seed = vec2(vSmoke.y * 7.3, vSmoke.y * 3.1), u = m * c, up = m * vec2(0.0, -0.07);
          float big = texture2D(uRolls, u * 0.55 + seed).r, small = texture2D(uRolls, u * 1.5 - seed + t * 0.12).r, lit = texture2D(uRolls, (u + up) * 0.55 + seed).r;
          float body = 1.0 - smoothstep(0.25, 1.0, length(c) * 2.0 + (0.5 - big) * 0.75), wisp = smoothstep(t * 0.55, t * 0.55 + 0.6, big * 0.6 + small * 0.4 + 0.3 * (1.0 - t)), a = vLook.a * body * wisp; if (a < 0.003) discard;
          gl_FragColor = vec4(vLook.rgb * clamp(0.86 + (big - lit) * 2.2 + (small - 0.5) * 0.5 - c.y * 0.35, 0.35, 1.7) * a, a); return; }
        float d = length(c - vLine * clamp(dot(c, vLine) / max(dot(vLine, vLine), 1e-6), -1.0, 1.0)) * 2.0 / vThick; float a = vLook.a * (1.0 - smoothstep(0.0, 1.0, d)); if (a < 0.002) discard; gl_FragColor = vec4(vLook.rgb * a, a * vCover); }`,
  });
  const dots = new THREE.Points(pgeo, mat); dots.frustumCulled = false; dots.renderOrder = 6.5; scene.add(dots);
  const bits = []; // vivas agora
  const spread = s => (Math.random() - 0.5) * s;
  function puff(x, z, w, k, h) {
    const burn = Math.max(w.burn ?? 0, 0.45 * (w.slide ?? 0)), s = Math.sin(w.h), c = Math.cos(w.h), back = -2.6 * burn * Math.random(); // no cavalinho a roda gira em falso e joga a fumaça para trás
    if (bits.length < PARTS) bits.push({ smoke: true, tyre: true, w, seed: Math.random(), x: x + spread(0.25), y: h + 0.1, z: z + spread(0.25), vx: (w.vx * 0.12 + back) * s + spread(1.1), vy: 0.25 + Math.random() * 0.4, vz: (w.vx * 0.12 + back) * c + spread(1.1), age: 0, life: 0.9 + Math.random() * 0.7 + burn * (1.6 + Math.random() * 1.4), grow: 1.7 + burn * (1.5 + Math.random()), k: k * (0.8 + 0.2 * burn) });
  }
  // A luz que bate na fumaça: a da rua, o vermelho das lanternas e o branco dos faróis do carro que a soltou
  function smoke(b, n, f, dt) {
    b.vy += (0.55 - b.vy) * Math.min(1, dt); b.vx += (0.35 + Math.sin(b.age * 1.7 + b.seed * 40) * 0.5) * dt; b.vz += Math.cos(b.age * 1.3 + b.seed * 25) * 0.5 * dt; // sobe devagar, levada pela brisa
    const size = 0.4 + b.grow * (1 - (1 - f) ** 2), { w } = b, dx = b.x - w.x, dz = b.z - w.z, s = Math.sin(w.h), c = Math.cos(w.h), along = dx * s + dz * c, side = dx * c - dz * s;
    const red = along < -1.5 ? 0.22 * Math.exp(-((along + 2.4) ** 2 + side * side) / 3) : 0, white = along > 1.8 && Math.abs(side) < 1 + along * 0.35 ? 0.5 * Math.exp(-(along - 1.8) / 4) * Math.exp(-Math.max(0, b.y - w.y - ground(w.x, w.z) - 0.6)) : 0;
    const cold = b.cold ?? 0; look.setXYZW(n, 0.23 + red + white + cold * 0.8, 0.23 + red * 0.1 + white + cold, 0.255 + red * 0.08 + white * 1.08 + cold * 1.5, (0.34 + 0.4 * Math.exp(-b.age * 2.2)) * b.k * (1 - f) ** 1.2 * Math.min(1, b.age * 18)) /* densa ao sair do pneu */; form.setXYZW(n, size, 1, f, b.seed); tail.setXYZ(n, 0, 0, 0); at.setXYZ(n, b.x, b.y + size * 0.34, b.z);
  }
  // Nitro: a nuvem branca de gás ao abrir a válvula, um rastro fino de vapor enquanto queima e fagulhas no estouro. pipes = bocas do escapamento, no carro
  function vapor(dt, a, pipes, power, kick) {
    const { w } = a, { x, y, z } = a.root.position, s = Math.sin(a.root.rotation.y), c = Math.cos(a.root.rotation.y), open = api.purge > 0; api.purge -= dt;
    for (const [px, py, pz] of pipes) {
      const X = x + px * c + pz * s, Z = z - px * s + pz * c;
      for (let m = Math.min(6, dt * (open ? 150 : 34 * power) * api.rich / Math.sqrt(pipes.length)); Math.random() < m && bits.length < PARTS; m--) { const back = 0.45 + Math.random() * 0.3, slip = Math.random() * dt * w.vx; // solta ao longo do caminho andado, sem buracos em alta
        bits.push({ smoke: true, tyre: true, cold: open ? 0.16 : 0.06, w, seed: Math.random(), x: X - (0.5 + slip) * s + spread(0.12), y: y + py + spread(0.08), z: Z - (0.5 + slip) * c + spread(0.12), vx: w.vx * s * back - 3 * s + spread(open ? 2.4 : 0.8), vy: 0.1 + Math.random() * (open ? 0.9 : 0.4), vz: w.vx * c * back - 3 * c + spread(open ? 2.4 : 0.8), age: 0, life: open ? 0.5 + Math.random() * 0.5 : 0.35 + Math.random() * 0.35, grow: open ? 1.7 : 0.9, k: open ? 0.75 : 0.3 }); }
      for (let m = Math.min(3, dt * 60 * kick); Math.random() < m && bits.length < PARTS; m--) bits.push({ x: X, y: y + py, floor: y, z: Z, vx: w.vx * s * 0.7 - 5 * s + spread(3), vy: Math.random() * 1.6, vz: w.vx * c * 0.7 - 5 * c + spread(3), age: 0, life: 0.15 + Math.random() * 0.3 });
    }
  }
  // [nx, nz] aponta do carro para o que ele encostou; into = força da batida em m/s
  function sparks(w, [nx, nz, into], dt) {
    const s = Math.sin(w.h), c = Math.cos(w.h), v = Math.hypot(w.vx, w.vy);
    const n = into > 0.8 ? Math.min(45, 8 + into * 5) : v > 6 && Math.random() < dt * 60 * Math.min(1, v / 25) ? 2 : 0; if (!n) return; // batida solta um punhado; raspar solta um fio
    const reach = BODY.map(([a, b]) => ({ x: a * c + b * s, z: -a * s + b * c })), far = Math.max(...reach.map(p => p.x * nx + p.z * nz)), hit = reach.filter(p => p.x * nx + p.z * nz > far - 0.12);
    const X = w.vx * s + w.vy * c, Z = w.vx * c - w.vy * s, low = w.y + ground(w.x, w.z);
    for (let i = 0; i < n && bits.length < PARTS; i++) {
      const p = hit[Math.floor(Math.random() * hit.length)], out = 1 + Math.random() * (2 + into * 0.5), keep = 0.35 + Math.random() * 0.5;
      bits.push({ x: w.x + p.x, y: low + 0.2 + Math.random() * 0.4, floor: low, z: w.z + p.z, vx: X * keep - nx * out + spread(4), vy: 0.5 + Math.random() * 3.5, vz: Z * keep - nz * out + spread(4), age: 0, life: 0.25 + Math.random() * 0.45 });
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
        const k = grip[q.front ? 0 : 1], p = q.pivot.position, wx = x + p.x * c + p.z * s, wz = z - p.x * s + p.z * c, wy = y - p.z * Math.sin(a.root.rotation.x) + p.x * Math.sin(a.root.rotation.z);
        lay(a, i, wx, wz, k, wy);
        const burn = q.front ? 0 : Math.max(a.w.burn ?? 0, 0.7 * (a.w.slide ?? 0)), earth = a.w.loose; if (k > 0.5 && !earth) for (let m = Math.min(5, dt * (26 + 44 * burn * api.rich) * k * (1 - 0.7 * wet)); Math.random() < m; m--) puff(wx, wz, a.w, k, wy); // molhado quase não solta fumaça
        if (!q.front && wet > 0.1 && a.w.vx > 9 && Math.random() < dt * 60 * wet) spray(wx, wz, a.w, wet * Math.min(1, a.w.vx / 45), wy);
        if (!q.front && (dirt > 0.1 || earth) && a.w.vx > (earth ? 4 : 14) && Math.random() < dt * (earth ? 30 + 45 * k : 20 * dirt)) dust(wx, wz, a.w, earth ? 0.7 + 0.5 * k : dirt * Math.min(1, a.w.vx / 40), wy);
      });
    }
    let n = 0;
    for (const b of bits) {
      b.age += dt; if (b.age >= b.life) continue;
      const f = b.age / b.life;
      b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
      if (b.tyre) { b.vx *= 1 - 1.5 * dt; b.vz *= 1 - 1.5 * dt; smoke(b, n, f, dt); }
      else if (b.smoke) { b.vx *= 1 - 1.5 * dt; b.vz *= 1 - 1.5 * dt; const size = 0.5 + f * 2; b.water ? look.setXYZW(n, 0.24, 0.26, 0.33, 0.3 * b.k * (1 - f) * Math.min(1, f * 8)) : b.dust ? look.setXYZW(n, 0.2, 0.155, 0.11, 0.34 * b.k * (1 - f) * Math.min(1, f * 6)) : look.setXYZW(n, 0.2, 0.2, 0.23, 0.3 * b.k * (1 - f) * Math.min(1, f * 8)); form.setXYZW(n, size, 1, -1, 0); tail.setXYZ(n, 0, 0, 0); at.setXYZ(n, b.x, b.y + size * 0.3, b.z); }
      else if (b.tint) { const drag = 1 - 1.1 * dt; b.vx *= drag; b.vz *= drag; b.vy = b.vy * drag - 3.5 * dt; look.setXYZW(n, ...b.tint, (1 - f) ** 1.5); form.setXYZW(n, 0.09, 0, -1, 0); tail.setXYZ(n, b.vx * 0.07, b.vy * 0.07, b.vz * 0.07); at.setXYZ(n, b.x, b.y, b.z); }
      else { b.vy -= 9.8 * dt; if (b.y < b.floor + 0.03) { b.y = b.floor + 0.03; b.vy *= -0.4; } look.setXYZW(n, 6, 2.6 * (1 - f * 0.6), 0.6 * (1 - f), 1 - f * f); form.setXYZW(n, 0.035, 0, -1, 0); tail.setXYZ(n, b.vx * 0.03, b.vy * 0.03, b.vz * 0.03); at.setXYZ(n, b.x, b.y, b.z); }
      bits[n++] = b;
    }
    bits.length = n; dots.visible = n > 0; pgeo.setDrawRange(0, n); at.needsUpdate = look.needsUpdate = form.needsUpdate = tail.needsUpdate = n > 0;
    mat.uniforms.uView.value.set(renderer.domElement.width, renderer.domElement.height);
  }
  const api = { purge: 0, /* segundos que a válvula ainda solta gás */ vapor, rich: 1, /* 0 a 1: quanta fumaça a máquina aguenta */ update, puff, burst, get marks() { return used; }, get bits() { return bits; } };
  return api;
}
