// Fogo do nitro: sai de cada cano de verdade do carro, com estouro ao ligar, jato azul enquanto queima e um estalo laranja ao cortar. Só desenho
import * as THREE from 'three';

// Bocas do escapamento de cada carro, medidas no modelo: [lado (+ = esquerda), altura, fundo], em metros
const two = (x, y, z) => [[x, y, z], [-x, y, z]], four = (a, b, y, z) => [...two(a, y, z), ...two(b, y, z)];
export const PIPES = {
  e34: [[0.62, 0.31, -2.42], [0.54, 0.31, -2.42]], r34: [[0.4, 0.36, -2.15]], dodge: two(0.47, 0.35, -2.33), phoenix: two(0.5, 0.41, -2.5), porsche: two(0.63, 0.19, -1.8), zx: [[-0.43, 0.33, -2.15]], z280: [[0.49, 0.27, -1.95]],
  vette: four(0.175, 0.06, 0.35, -2.04), azura: [[0.41, 0.28, -2]], kiri: two(0.41, 0.34, -2.17), nfr: two(0.55, 0.31, -2.15), thunder: two(0.4, 0.34, -2.2), toyama: [[0.37, 0.32, -2.16]], cheetah84: four(0.5, 0.39, 0.245, -2.06), cheetah: four(0.57, 0.375, 0.305, -1.92),
  suzume: [[0.35, 0.31, -2.17], [0.44, 0.31, -2.17]], kaze7: two(0.41, 0.21, -2.14), ferrao: four(0.2, 0.09, 0.27, -2.12),
  saba: four(0.285, 0.2, 0.445, -2.05), goblin: two(0.25, 0.64, -1.93), brisa: two(0.5, 0.3, -1.85), asti: two(0.6, 0.3, -1.84), rd00: [[0, 0.435, -1.8], [0, 0.36, -1.8]], vortex: four(0.145, 0.083, 0.425, -2.06),
};
// Quanto o fogo está aceso: sobe quase na hora, estoura (kick) e morre em um quinto de segundo com outro estalo
export function ignite(f, on, dt) {
  const start = on && !f.on, stop = !on && f.on; f.on = on; if (start) f.kick = 1; if (stop) f.kick = Math.max(f.kick, 0.75 * f.power);
  f.power += (on - f.power) * (1 - Math.exp(-dt * (on ? 28 : 16))); if (!on && f.power < 0.01) f.power = 0; f.kick *= Math.exp(-dt * 9); if (f.kick < 0.01) f.kick = 0; f.time = (f.time + dt) % 1000;
  return start ? 'start' : stop ? 'stop' : '';
}

const EACH = 34; // pontos por cano: 1 é o clarão da boca, o resto forma o jato
export function createNitro(renderer) {
  const uniforms = { uTime: { value: 0 }, uPower: { value: 0 }, uKick: { value: 0 }, uBend: { value: 0 }, uView: { value: 1 }, uSize: { value: 1 } }, state = { on: false, power: 0, kick: 0, time: 0 };
  const mat = new THREE.ShaderMaterial({ uniforms, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
    vertexShader: `attribute vec3 spot; uniform float uTime, uPower, uKick, uBend, uView, uSize; varying vec3 vHeat; varying float vT, vSeed;
      float hash(float n) { return fract(sin(n * 91.345) * 47453.5453); }
      float wave(float n) { float i = floor(n), f = fract(n); return mix(hash(i), hash(i + 1.0), f * f * (3.0 - 2.0 * f)); }
      void main() { float t = spot.x, pipe = spot.y; vSeed = hash(pipe * 7.0 + spot.z + floor(uTime * 40.0)); vT = t;
        float beat = wave(uTime * 23.0 + pipe * 9.0), len = (0.95 + 0.45 * beat) * uPower + 0.5 * uKick, on = max(uPower, uKick);
        vec3 p = position; float back = max(t, 0.0); p.z -= back * len;
        p.x += (uBend * back * back * 0.35 + (wave(uTime * 31.0 + pipe * 5.0 - back * 3.0) - 0.5) * 0.09 * back) * uSize; p.y += (back * back * 0.05 + (wave(uTime * 27.0 + pipe * 3.0 - back * 4.0) - 0.5) * 0.07 * back) * uSize; // a ponta dança, sobe e fica para trás na curva
        float wide = 0.07 * uSize * (0.8 + 0.75 * sin(min(1.0, back * 1.15 + 0.12) * 3.1416)) * (1.0 + 2.4 * uKick * (0.35 + back)), rings = 1.0 + 0.9 * cos(back * len * 34.0) * exp(-back * 3.0);
        vec3 core = vec3(1.1, 1.9, 3.4), blue = vec3(0.1, 0.42, 2.6), tail = vec3(0.7, 0.2, 1.1), fire = vec3(2.6, 0.62, 0.05);
        vec3 hot = mix(core, blue, smoothstep(0.0, 0.22, back)); hot = mix(hot, tail, smoothstep(0.4, 0.95, back)); hot = mix(hot, fire * 0.55, step(0.8, vSeed) * smoothstep(0.3, 0.7, back)); hot = mix(hot, mix(fire * vec3(1.0, 1.7, 2.0), fire, smoothstep(0.0, 0.35, back)), clamp(uKick * 2.2, 0.0, 1.0)); // amarelo na boca, laranja na ponta
        vHeat = hot * pow(1.0 - back, 1.15) * rings * on * (0.7 + 0.6 * vSeed) * mix(0.19, 0.062, clamp(uKick * 1.6, 0.0, 1.0));
        if (t < 0.0) { wide = (0.34 + 0.5 * uKick) * (0.8 + 0.4 * beat); vHeat = mix(vec3(0.04, 0.13, 0.55), vec3(0.75, 0.2, 0.02), clamp(uKick * 2.2, 0.0, 1.0)) * on * (0.32 + 0.25 * beat); }
        vec4 q = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * q; gl_PointSize = clamp(wide * 2.0 * projectionMatrix[1][1] * uView * 0.5 / max(0.1, -q.z), 1.0, 512.0); }`,
    fragmentShader: `uniform float uTime; varying vec3 vHeat; varying float vT, vSeed;
      void main() { vec2 c = gl_PointCoord * 2.0 - 1.0; float d = length(c); if (d > 1.0) discard; float a = vT < 0.0 ? pow(1.0 - d, 2.4) : pow(1.0 - d, 1.5) * (1.0 + 0.45 * vT * sin(c.x * 7.0 + vSeed * 40.0) * sin(c.y * 6.0 - vSeed * 23.0)); gl_FragColor = vec4(vHeat * a, 0.0); }` });
  const dots = new THREE.Points(new THREE.BufferGeometry(), mat); dots.frustumCulled = false; dots.renderOrder = 6.6; /* por cima da fumaça: o fogo brilha através dela */ dots.visible = false; let pipes = [];
  return {
    dots, state, get pipes() { return pipes; },
    // Prende o fogo na carroceria: body = o modelo que inclina, box = tamanho do carro
    fit(id, body, box) {
      pipes = PIPES[id] ?? two(0.45, box.min.y + 0.16, box.min.z + 0.05); const n = pipes.length * EACH, at = new Float32Array(n * 3), spot = new Float32Array(n * 3); uniforms.uSize.value = pipes.length > 2 ? 0.78 : pipes.length < 2 ? 1.25 : 1; // quatro canos, chamas mais finas; um só, mais grossa
      pipes.forEach((p, k) => { for (let i = 0; i < EACH; i++) { const v = (k * EACH + i) * 3; at.set(p, v); spot.set([i ? (i - 1) / (EACH - 1) : -1, k, i], v); } });
      dots.geometry.dispose(); dots.geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(at, 3)).setAttribute('spot', new THREE.BufferAttribute(spot, 3)); body.add(dots);
    },
    // Devolve 'start' ou 'stop' no quadro em que liga ou corta
    update(dt, on, turn) {
      const now = ignite(state, on, dt), u = uniforms; u.uTime.value = state.time; u.uPower.value = state.power; u.uKick.value = state.kick; u.uBend.value += (THREE.MathUtils.clamp(turn, -1, 1) - u.uBend.value) * Math.min(1, dt * 8); u.uView.value = renderer.domElement.height;
      dots.visible = state.power > 0 || state.kick > 0; return now;
    },
    reset() { Object.assign(state, { on: false, power: 0, kick: 0 }); dots.visible = false; },
  };
}
