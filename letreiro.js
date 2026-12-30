// O letreiro CARTER CITY no pico da Serra, de frente para a cidade. Apagou na noite em que Felix sumiu: metal velho e lâmpada morta, até os chefes começarem a cair.
// Traçado próprio, em chapas retas de cantos cortados. Uma letra acende por chefe vencido e a última pela final
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Quantas letras acesas (a parte quebrada é o brilho da que está acendendo). A que acabou de ser ganha pisca como lâmpada velha antes de firmar; as que já estavam acesas quando o jogo abriu não piscam
export const lettersOf = (chiefs, final) => Math.min(9, chiefs) + (chiefs >= 9 && final ? 1 : 0);
export function warm(now, want, dt) { return now === null || want < now ? want : Math.min(want, now + dt / 2.6); }
export const flicker = v => { const n = Math.floor(v), f = v - n; return !f ? v : n + (f > 0.8 ? 1 : f > 0.55 ? (Math.sin(f * 190) > -0.4 ? 0.9 : 0.15) : Math.sin(f * 120) > 0.55 ? 0.6 : 0); };

export const WORDS = 'CARTER CITY', PEAK = [300, 880]; // PEAK = [x, z] do pico
const TALL = 32, WIDE = 19.5, THICK = 5.4, DEEP = 2, STEP = 28, GAP = 14, Z = 838, WHITE = [0.86, 0.84, 0.78], RUST = [0.34, 0.21, 0.14], DEAD = [0.09, 0.09, 0.1];
// Cada letra em traços, de 0 a 1 na largura e na altura
const GLYPHS = {
  C: [[[1, 0.8], [0.75, 1], [0.25, 1], [0, 0.8], [0, 0.2], [0.25, 0], [0.75, 0], [1, 0.2]]], A: [[[0, 0], [0.38, 1], [0.62, 1], [1, 0]], [[0.15, 0.34], [0.85, 0.34]]],
  R: [[[0, 0], [0, 1], [0.76, 1], [1, 0.83], [1, 0.63], [0.76, 0.46], [0, 0.46]], [[0.5, 0.46], [1, 0]]], T: [[[0, 1], [1, 1]], [[0.5, 1], [0.5, 0]]],
  E: [[[1, 1], [0, 1], [0, 0], [1, 0]], [[0, 0.5], [0.8, 0.5]]], I: [[[0.5, 0], [0.5, 1]]], Y: [[[0, 1], [0.5, 0.46], [1, 1]], [[0.5, 0.46], [0.5, 0]]],
};
// Quanto o morro sobe a mais ali. t = metros até a rua mais perto: até 45 m nada muda, e a pista, os muros e a mata da beira ficam como eram
export const raise = (x, z, t) => { const f = Math.min(1, Math.max(0, (t - 45) / 130)); return 95 * f * f * (3 - 2 * f) * Math.exp(-(((x - PEAK[0]) / 270) ** 4) - ((z - PEAK[1]) / 150) ** 4); };

// Onde fica cada letra: [letra, x, z, altura da base]. Quem olha para o norte tem o +x à esquerda, por isso a palavra corre para o -x
export function layout(hill) {
  const list = []; let u = 0; for (const c of WORDS) { if (c === ' ') { u += GAP; continue; } const w = c === 'I' ? 0.45 : 1; list.push([c, u + STEP * w / 2]); u += STEP * w; }
  const at = list.map(([c, q]) => [c, PEAK[0] + u / 2 - q, Z]), mean = at.reduce((s, [, x, z]) => s + hill(x, z), 0) / at.length;
  return at.map(([c, x, z], i) => [c, x, z, Math.max(hill(x, z), hill(x, z) * 0.45 + mean * 0.55) + 4 + [0, 0.5, -0.3, 0.2, 0.6, -0.4, 0.1, 0.7, -0.2, 0.3][i]]); // quase em linha, com o desnível do morro
}

// A neblina da rua engole tudo a 560 m. O letreiro e o pico (o que passa de low metros de altura) aparecem de mais longe: ela os cobre aos poucos, e eles ainda somem no nevoeiro fechado
export function keen(mat, low = -99) {
  const before = mat.onBeforeCompile;
  mat.onBeforeCompile = (s, r) => {
    before.call(mat, s, r);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vKeen;').replace('#include <begin_vertex>', `#include <begin_vertex>\nvKeen = smoothstep(${low.toFixed(1)}, ${(low + 25).toFixed(1)}, position.y);`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vKeen;').replace('#include <fog_fragment>', '#ifdef USE_FOG\n gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, mix(smoothstep(fogNear, fogFar, vFogDepth), 0.9 * smoothstep(fogNear, fogFar * 2.6, vFogDepth), vKeen));\n#endif');
  };
  mat.customProgramCacheKey = () => 'pico' + low; return mat;
}

export function createSign({ add, hill, canvasTex }) {
  const LIT = { value: 0 }, parts = [], box = (w, h, d, color, place) => { const g = new THREE.BoxGeometry(w, h, d); place(g); const n = g.attributes.position.count, c = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.set(color, i * 3); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setAttribute('glow', new THREE.BufferAttribute(new Float32Array(n * 2).fill(color === DEAD ? 1 : color === WHITE ? 0.42 : 0.04), 2)); return g; }; // glow = [quanto aquela parte acende, de qual letra ela é]
  for (const [i, [c, X, Y, base]] of layout(hill).entries()) {
    const own = [], px = p => [(p[0] - 0.5) * (WIDE - THICK), p[1] * (TALL - THICK) + THICK / 2];
    for (const line of GLYPHS[c]) for (let k = 1; k < line.length; k++) {
      const a = px(line[k - 1]), b = px(line[k]), t = Math.atan2(b[1] - a[1], b[0] - a[0]), len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const joint = q => { if (!q) return 0; const r = px(q[0]), s = px(q[1]); let d = Math.abs(Math.atan2(s[1] - r[1], s[0] - r[0]) - t); if (d > Math.PI) d = 2 * Math.PI - d; return Math.tan(d / 2) * THICK / 2; }; // a emenda fecha o canto de fora
      const p = joint(line[k - 2] && [line[k - 2], line[k - 1]]), n = joint(line[k + 1] && [line[k], line[k + 1]]), mid = (len + n - p) / 2, put = (u, v, w) => g => g.translate(u, v, w).rotateZ(t).translate(a[0], a[1], 0);
      own.push(box(len + p + n, THICK, DEEP, WHITE, put(mid, 0, 0)));
      for (let u = 1; u < len - 0.5; u += 2.6) own.push(box(0.9, 0.9, 0.4, DEAD, put(u, 0, DEEP / 2 + 0.15))); // lâmpadas apagadas
    }
    // Estrutura atrás: dois postes até o chão, travessas e um X
    const foot = base - hill(X, Y) + 3, w = c === 'I' ? 3 : WIDE * 0.42, bar = (u0, v0, u1, v1, z, k = 0.5) => own.push(box(Math.hypot(u1 - u0, v1 - v0), k, k, RUST, g => g.rotateZ(Math.atan2(v1 - v0, u1 - u0)).translate((u0 + u1) / 2, (v0 + v1) / 2, z)));
    for (const s of [-1, 1]) { bar(s * w, -foot, s * w, TALL - 2, -1.8, 0.8); bar(s * w, -foot, s * w, TALL * 0.4, -5, 0.6); }
    for (const v of [1.5, TALL * 0.5, TALL - 4]) bar(-w - 1, v, w + 1, v, -1.8); bar(-w, 1.5, w, TALL * 0.5, -1.8, 0.35); bar(-w, TALL * 0.5, w, 1.5, -1.8, 0.35);
    const g = mergeGeometries(own); for (let k = 0; k < g.attributes.glow.count; k++) g.attributes.glow.setY(k, i); g.rotateZ([0, 0, 0.012, 0, 0, -0.035, 0, 0.02, 0, 0][i]).rotateY(Math.PI).translate(X, base, Y); parts.push(g); // o segundo R pende um pouco
  }
  const worn = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); for (let i = 0; i < 260; i++) { const x = Math.random() * w, y = Math.random() * h, l = 10 + 90 * Math.random() ** 2; const q = g.createLinearGradient(0, y, 0, y + l); q.addColorStop(0, `rgba(96,56,34,${0.15 + 0.4 * Math.random()})`); q.addColorStop(1, 'rgba(96,56,34,0)'); g.fillStyle = q; g.fillRect(x, y, 1 + 5 * Math.random(), l); } });
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, map: worn });
  mat.onBeforeCompile = s => {
    s.uniforms.uLit = LIT; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 glow; uniform float uLit; varying float vGlow;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow = glow.x * clamp(uLit - glow.y, 0.0, 1.0);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vGlow;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vec3(1.0, 0.74, 0.4) * vGlow * 2.2;');
  };
  keen(mat); let lit = null;
  const sign = add(mergeGeometries(parts), mat); sign.onBeforeRender = () => {}; // com isto, o corte por distância das qualidades menores não o esconde
  return { light(want, dt) { lit = warm(lit, want, dt); LIT.value = flicker(lit); }, get lit() { return lit; } };
}
