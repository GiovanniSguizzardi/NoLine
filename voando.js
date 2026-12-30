// O que voa pela cidade: poeira acesa pelos postes e faróis, folhas que caem das árvores de verdade e gaivotas na orla e no porto. Só desenho.
// Poeira e folhas usam o molde da chuva (clima.js): a placa de vídeo calcula tudo, e só existe o que está perto da câmera
import { ground as rise } from './morro.js';
import * as THREE from 'three';
import { nearest, trackBy } from './cidade.js';
import { HIDE, RAIN_LAYER } from './clima.js';

const MOTES = 900, TREES = 16, EACH = 30, REACH = 60; // árvores soltando folha ao mesmo tempo, folhas de cada uma e até que distância
// Quais espécies soltam folha e de que cor
export const SHED = { freixo: 0x7f8f3a, ameixa: 0x7a2f45, bordo: 0xc4521e, carvalho: 0x8a7430, carvalho2: 0xa8702a, betula: 0xb9a83c, betula2: 0xa79a3a, betulaouro: 0xdca42a, platano: 0xb0742c, muda: 0x86953c };
const FLOCK = 6;

// As mais próximas ficam com as vagas; quem já está numa vaga continua nela, senão as folhas do ar pulariam para outra árvore
export function pickTrees(list, slots, x, z) {
  const near = list.map(t => [Math.hypot(t[0] - x, t[2] - z), t]).filter(([d]) => d < REACH).sort((a, b) => a[0] - b[0]).slice(0, TREES).map(([, t]) => t), fresh = near.filter(t => { const i = slots.indexOf(t); return i < 0 || i >= near.length; });
  return Array.from({ length: near.length }, (_, i) => near.includes(slots[i]) ? slots[i] : fresh.shift());
}
// Bandos: a cada trecho da praia, do lado do mar, e um alto sobre o porto
export function flocks() {
  const t = trackBy('orla'), out = [], sea = t.pts.map((p, i) => i).filter(i => t.pts[i][1] < -520);
  for (let k = 0; k < 5; k++) { const i = sea[Math.floor((k + 0.5) / 5 * sea.length)], [x, z] = t.pts[i]; out.push([x, 13, z - 46]); }
  const p = trackBy('c122').pts.filter(p => p[1] < -200), [x, z] = p[p.length >> 1]; out.push([x, 36, z]); return out; // por cima dos guindastes
}

export function createAirborne(scene, { cloud, u }, trees) {
  // ---------- Poeira ----------
  const dust = { uDust: { value: 0 } };
  const motes = cloud(MOTES, [-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], `
    attribute vec3 seed; uniform float uTime, uPx, uDust;
    void main() {
      vec3 p = wrap(seed * uBox + vec3(0.35, 0.05, 0.2) * uTime + vec3(sin(uTime * 0.5 + seed.y * 40.0), 0.6 * sin(uTime * 0.37 + seed.x * 40.0), cos(uTime * 0.43 + seed.z * 40.0)) * 0.7); vAt = position.xy;
      vec4 q = viewMatrix * vec4(p, 1.0); if (q.z > -1.2 || p.y < 0.1) { ${HIDE} } float w = max(0.012, 1.1 * uPx * -q.z); q.xy += position.xy * w;
      vGlow = max(lit(p) - 0.3, 0.0); vA = uDust * clamp(0.02 / w, 0.25, 1.0) * (0.4 + 0.6 * seed.z) * smoothstep(1.2, 4.0, -q.z) * (1.0 - smoothstep(0.6, 1.0, length(p.xz - uAt.xz) / (uBox.x * 0.5))); gl_Position = projectionMatrix * q;
    }`, 'void main() { gl_FragColor = vec4(vGlow * vA * (1.0 - smoothstep(0.2, 1.0, length(vAt))), 1.0); }', { uniforms: dust });

  // ---------- Folhas ----------
  const fall = { uTree: { value: Array.from({ length: TREES }, () => new THREE.Vector4()) }, uRoad: { value: Array.from({ length: TREES }, () => new THREE.Vector3()) }, uHue: { value: Array.from({ length: TREES }, () => new THREE.Vector3()) }, uTrees: { value: 0 }, uGust: { value: 0 }, uDay: { value: new THREE.Vector3() } }; let slots = [];
  const leaves = cloud(TREES * EACH, [-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], `
    attribute vec3 seed; uniform float uTime, uPx, uGust; uniform vec4 uTree[${TREES}]; uniform vec3 uRoad[${TREES}]; uniform vec3 uHue[${TREES}], uDay; uniform int uTrees; varying vec3 vHue;
    float dice(float n) { return fract(sin(n * 91.7 + seed.x * 317.0) * 4375.5); }
    void main() {
      vAt = position.xy; int k = gl_InstanceID % ${TREES}; if (k >= uTrees) { ${HIDE} } vec4 T = uTree[k];
      float life = 9.0 + 8.0 * seed.x, t = uTime / life + seed.y * 9.0, n = floor(t), f = fract(t), g = min(1.0, f / 0.72), a = 6.2832 * dice(n), top = T.w * (0.35 + 0.35 * dice(n + 0.3)); // cai em 72% da vida e descansa no chão no resto
      vec3 p = T.xyz + vec3(cos(a), 0.0, sin(a)) * T.w * 0.2 * sqrt(dice(n + 0.6)); float still = 1.0 - smoothstep(0.94, 1.0, g), w = uTime * (1.3 + seed.z) + seed.x * 60.0;
      float b = 6.2832 * dice(n + 2.3); vec3 end = uRoad[k].z > -1.0 && dice(n + 1.1) < 0.65 ? vec3(uRoad[k].x, uRoad[k].z, uRoad[k].y) + vec3(cos(b), 0.0, sin(b)) * 7.0 * sqrt(dice(n + 2.9)) : p + vec3(0.8, 0.0, 0.35) * top * 0.4; // a maioria vai parar no asfalto da frente
      p.xz = mix(p.xz, end.xz, g * (0.4 + 0.6 * g)); p.y = mix(p.y + top, end.y + 0.05, g); p += vec3(sin(w), 0.0, cos(w * 0.8)) * 0.45 * still;
      vec2 r = p.xz - uCar.xz, way = vec2(sin(uCar.w), cos(uCar.w)); float push = uGust * exp(-dot(r, r) / 14.0) * step(abs(p.y - uCar.y), 4.0); // o carro passa e levanta as do chão
      p += vec3(way.x, 0.0, way.y) * push * 1.4 + vec3(r.x, 0.0, r.y) * push * 0.3; p.y += push * (0.5 + 0.9 * dice(n + 0.9)); still = max(still, push);
      vec4 q = viewMatrix * vec4(p, 1.0); if (q.z > -1.0) { ${HIDE} } float s = max(0.085 + 0.06 * seed.z, 1.3 * uPx * -q.z), turn = w * 1.7, tip = mix(1.35, turn * 1.3, still);
      vec3 side = vec3(cos(turn), 0.0, sin(turn)), up = vec3(-sin(turn) * sin(tip), cos(tip), cos(turn) * sin(tip)); p += (side * position.x * 0.62 + up * position.y) * s;
      vHue = uHue[k] * (0.65 + 0.6 * dice(n + 1.7)); vGlow = lit(p) * 0.55 + uDay; vA = smoothstep(0.0, 0.05, f) * (1.0 - smoothstep(0.93, 1.0, f)); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
    }`, 'varying vec3 vHue; void main() { float e = abs(vAt.x) - (1.0 - vAt.y * vAt.y) * (0.95 - 0.25 * vAt.y); if (e > 0.0) discard; gl_FragColor = vec4(vHue * vGlow * (0.72 + 0.28 * smoothstep(0.02, 0.14, abs(vAt.x))), vA); }', { uniforms: fall, blending: THREE.NormalBlending });

  // ---------- Gaivotas ----------
  const pos = [], tint = [], tri = (c, ...v) => { for (const p of v) { pos.push(...p); tint.push(...c); } }, WHITE = [0.95, 0.95, 0.93], GREY = [0.55, 0.58, 0.63], BLACK = [0.06, 0.06, 0.07];
  for (const s of [1, -1]) { // corpo em losango, asa em dois pedaços e a ponta preta. z = para a frente
    const nose = [0, 0, 0.3], tail = [0, 0.02, -0.3], back = [0, 0.07, 0.02], belly = [0, -0.07, 0.04], hip = [s * 0.065, 0, 0.03]; tri(WHITE, nose, back, hip); tri(WHITE, nose, hip, belly); tri(WHITE, back, tail, hip); tri(WHITE, belly, hip, tail); tri(WHITE, [0, 0.02, -0.22], [s * 0.09, 0.02, -0.38], [0, 0.02, -0.36]);
    const a = [s * 0.04, 0.03, 0.13], b = [s * 0.04, 0.03, -0.08], c = [s * 0.36, 0.03, 0.18], d = [s * 0.36, 0.03, -0.02], e = [s * 0.6, 0.03, 0.08], f = [s * 0.6, 0.03, -0.02], g = [s * 0.72, 0.03, -0.06]; tri(GREY, a, c, b); tri(GREY, b, c, d); tri(GREY, c, e, d); tri(GREY, d, e, f); tri(BLACK, e, g, f);
  }
  const bird = new THREE.BufferGeometry(); bird.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); bird.setAttribute('color', new THREE.Float32BufferAttribute(tint, 3)); bird.computeVertexNormals();
  const feather = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, emissive: 0x23262e }), homes = flocks(), birds = homes.flatMap((at, k) => Array.from({ length: FLOCK }, () => ({ at, r: (k === 5 ? 14 : 9) + 11 * Math.random(), dir: Math.random() < 0.5 ? 1 : -1, a: 6.283 * Math.random(), up: 7 * Math.random() - 3, v: 6 + 3 * Math.random(), beat: 6.283 * Math.random() })));
  const flap = new THREE.InstancedBufferAttribute(new Float32Array(birds.length), 1); bird.setAttribute('flap', flap);
  feather.onBeforeCompile = s => { s.vertexShader = 'attribute float flap;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat reach = abs(position.x), bend = flap * min(reach, 0.36) + flap * 1.7 * max(0.0, reach - 0.36) - 0.25 * max(0.0, reach - 0.36); transformed.y += bend; transformed.x *= 1.0 - 0.25 * flap * flap;'); }; // a ponta da asa dobra mais que a raiz
  const gulls = new THREE.InstancedMesh(bird, feather, birds.length), o = new THREE.Object3D(); gulls.frustumCulled = false; gulls.layers.set(RAIN_LAYER); o.rotation.order = 'YXZ'; scene.add(gulls);

  let px = Infinity, pz = 0, seen = -1, time = 0; const at = new THREE.Vector3(), look = new THREE.Vector3();
  return {
    motes, leaves, gulls, get slots() { return slots; },
    // f = tempo.js; dusty = quanta poeira a região tem; speed = do carro, em m/s; sky = luz geral (air.hemi)
    step(dt, f, camera, { dusty, speed, sky, detail, under }) {
      time += dt; const { x, z } = camera.position, dry = Math.max(0, 1 - f.rain * 3);
      dust.uDust.value = 0.5 * dusty * dry * (1 - 0.7 * f.wet); motes.visible = detail > 0.5 && dust.uDust.value > 0.005;
      camera.getWorldDirection(look); const { x: ax, z: az } = at.copy(camera.position).addScaledVector(look, 22); // as árvores logo à frente
      if (Math.hypot(ax - px, az - pz) > 5 || seen !== trees.length) { px = ax; pz = az; seen = trees.length; slots = pickTrees(trees, slots, ax, az); slots.forEach((t, i) => { fall.uTree.value[i].set(t[0], t[1], t[2], t[3]); fall.uHue.value[i].setFromColor(t[4]); const q = t[5] ??= nearest(t[0], t[2], false, 'baixo'); fall.uRoad.value[i].set(q.px ?? 0, q.pz ?? 0, q.r < 22 ? rise(q.px, q.pz) : -9); }); fall.uTrees.value = slots.length; }
      leaves.visible = detail > 0.4 && slots.length > 0; leaves.geometry.instanceCount = TREES * (detail > 0.75 ? EACH : 14);
      fall.uGust.value += (Math.min(1, speed / 28) * (1 - f.wet) - fall.uGust.value) * (1 - Math.exp(-dt * 3)); fall.uDay.value.set(sky.color.r, sky.color.g, sky.color.b).multiplyScalar(sky.intensity * 0.9);
      gulls.visible = f.rain < 0.5 && under < 0.5 && homes.some(h => Math.hypot(h[0] - x, h[2] - z) < 420); if (!gulls.visible) return; // na chuva elas sobem e somem
      birds.forEach((b, i) => {
        const w = b.v / b.r * b.dir; b.a += w * dt; const beat = Math.min(1, Math.max(0, Math.sin(time * 0.55 + b.beat) * 1.6 + 0.3)); // bate as asas um pouco, plana outro tanto
        o.position.set(b.at[0] + Math.sin(b.a) * b.r, b.at[1] + b.up + 1.6 * Math.sin(time * 0.4 + b.beat) + f.rain * 60, b.at[2] + Math.cos(b.a) * b.r); o.rotation.set(0, b.a + b.dir * Math.PI / 2, -b.dir * 0.38); o.scale.setScalar(1.15); o.updateMatrix(); gulls.setMatrixAt(i, o.matrix);
        flap.array[i] = 0.16 + beat * 0.6 * Math.sin(time * 11 + b.beat * 3);
      }); gulls.instanceMatrix.needsUpdate = flap.needsUpdate = true;
    },
  };
}
