// O relevo da Serra: quantos metros o chão sobe em cada ponto. O radar e as batidas continuam num mapa plano; o que se vê (chão, árvores, carros, câmera) sobe junto, e o carro sente a rampa (land, em sim.js), tudo pela mesma conta.
// A estrada manda na altura: sobe um morro, desce até a saída para a Via Expressa, sobe até o passo e desce em ziguezague para a cidade. O terreno em volta se ajeita entre ela e o que é plano
import { trackBy, HIGHWAYS, SLOPES, RAMPS } from './cidade.js';
import { land } from './sim.js';

const serra = trackBy('serra'), via = trackBy('via');
// [ponto por onde a estrada passa, altura]: entre um e outro ela sobe ou desce sem quina
const PROFILE = [[[760, 700], 0], [[880, 893], 12], [[930, 985], 19], [[850, 1100], 24], [[1010, 1170], 20], [[965, 1335], 6.5], [[880, 1342], 6.5], [[670, 1262], 24], [[566, 1118], 37], [[420, 1262], 50], [[275, 1108], 62], [[130, 1270], 56], [[-80, 1220], 41], [[-175, 1060], 26.5], [[-200, 860], 11], [[-200, 700], 0]];
export const X0 = -640, Z0 = 670, STEP = 12, NX = 170, NZ = 72; // malha de alturas
const LOW = 700; // daqui para o sul é a cidade, plana
const spotOn = (t, [x, z]) => t.pts.reduce((b, p, i) => Math.hypot(p[0] - x, p[1] - z) < Math.hypot(t.pts[b][0] - x, t.pts[b][1] - z) ? i : b, 0);
const profile = () => { // altura de cada ponto do circuito
  const N = serra.N, y = new Float64Array(N), k = PROFILE.map(([p, h]) => [spotOn(serra, p), h]), n = k.length, s = k.map(([i], q) => q ? (i - k[0][0] + N) % N : 0);
  const d = k.map((_, q) => q && q < n - 1 ? (k[q + 1][1] - k[q - 1][1]) / (s[q + 1] - s[q - 1]) : 0); for (let q = 1; q < n - 1; q++) if ((k[q + 1][1] - k[q][1]) * (k[q][1] - k[q - 1][1]) <= 0) d[q] = 0; // no alto e no baixo ela fica plana
  for (let q = 1; q < n; q++) for (let j = 0, l = s[q] - s[q - 1]; j < l; j++) { const f = j / l, g = 1 - f, a = k[q - 1][1], b = k[q][1]; y[(k[q - 1][0] + j) % N] = a * (1 + 2 * f) * g * g + d[q - 1] * l * f * g * g + b * f * f * (3 - 2 * f) - d[q] * l * f * f * g; }
  return y;
};
const field = new Float32Array((NX + 1) * (NZ + 1));
{
  const y = profile(), known = []; serra.pts.forEach((p, i) => { if (i % 3 === 0 && p[1] > 660) known.push([...p, y[i]]); });
  via.pts.forEach((p, i) => { if (i % 6 === 0 && p[1] > 600) known.push([...p, 0]); }); for (let x = X0; x <= X0 + NX * STEP; x += 36) known.push([x, 680, 0]); // o que fica plano
  for (let z = 1335; z < 1480; z += 12) known.push([945, z, z < 1450 ? 6.5 * (1450 - z) / 115 : 0]); // a ligação com a Via Expressa desce sozinha
  for (const r of RAMPS) r.forEach((p, i) => { if (i % 2 === 0 && p[1] > 1400) known.push([p[0], p[1], 0]); });
  const flat = via.pts.filter((_, i) => i % 4 === 0), smooth = f => (f = Math.min(1, Math.max(0, f))) * f * (3 - 2 * f);
  for (let j = 0; j <= NZ; j++) for (let i = 0; i <= NX; i++) {
    const x = X0 + i * STEP, z = Z0 + j * STEP; if (z < LOW - STEP) continue; let a = 0, b = 0, d = Infinity;
    for (const [px, pz, h] of known) { const q = (px - x) ** 2 + (pz - z) ** 2 + 30, w = 1 / (q * q); a += w * h; b += w; }
    for (const [px, pz] of flat) d = Math.min(d, (px - x) ** 2 + (pz - z) ** 2);
    field[j * (NX + 1) + i] = a / b * smooth((Math.sqrt(d) - 38) / 60) * smooth((x - X0 - 30) / 120) * smooth((X0 + NX * STEP - x - 30) / 80);
  }
}
const at = (i, j) => i < 0 || j < 0 || i > NX || j > NZ ? 0 : field[j * (NX + 1) + i];
const curve = f => [(1 - f) ** 3 / 6, (3 * f ** 3 - 6 * f * f + 4) / 6, (-3 * f ** 3 + 3 * f * f + 3 * f + 1) / 6, f ** 3 / 6];
export const inside = (x, z) => x > X0 - 2 * STEP && z > Z0 && x < X0 + (NX + 2) * STEP && z < Z0 + (NZ + 2) * STEP;
// Altura do chão. Emenda macia entre os pontos da malha: nem o carro nem a luz sentem degrau
export function ground(x, z) {
  if (!inside(x, z)) return 0; const u = (x - X0) / STEP, v = (z - Z0) / STEP, i = Math.floor(u), j = Math.floor(v), a = curve(u - i), b = curve(v - j); let h = 0;
  for (let q = 0; q < 4; q++) for (let p = 0; p < 4; p++) h += a[p] * b[q] * at(i + p - 1, j + q - 1); return h;
}
// Quanto sobe por metro para +x e para +z
export const slant = (x, z) => inside(x, z) ? [(ground(x + 1, z) - ground(x - 1, z)) / 2, (ground(x, z + 1) - ground(x, z - 1)) / 2] : [0, 0];
land.slant = slant;

// Sobe uma malha pronta junto com o chão. Triângulo grande é partido antes, senão ficaria reto por cima da curva do morro. attrs = { nome: [lista, números por ponto] }; devolve null se nada muda
export function drape(attrs, index, LONG = 8) {
  const [P] = attrs.position, n = index ? index.length : P.length / 3; let touched = false, long = false;
  for (let i = 0; i < P.length && !touched; i += 3) touched = inside(P[i], P[i + 2]); if (!touched) return null;
  const id = i => index ? index[i] : i, hits = t => { const x = t.map(i => P[3 * i]), z = t.map(i => P[3 * i + 2]); return Math.max(...x) > X0 - 2 * STEP && Math.min(...x) < X0 + (NX + 2) * STEP && Math.max(...z) > Z0; };
  const far = (A, a, b) => Math.hypot(A[3 * a] - A[3 * b], A[3 * a + 2] - A[3 * b + 2]) > LONG;
  for (let i = 0; i < n && !long; i += 3) { const t = [id(i), id(i + 1), id(i + 2)]; long = (far(P, t[0], t[1]) || far(P, t[1], t[2]) || far(P, t[2], t[0])) && hits(t); }
  const out = {}; let count = P.length / 3, list = null;
  if (long) {
    for (const k in attrs) out[k] = [Array.from(attrs[k][0]), attrs[k][1]]; list = []; const A = out.position[0], mids = new Map();
    const mid = (a, b) => { const k = a < b ? a * 67108864 + b : b * 67108864 + a; if (!mids.has(k)) { for (const q in out) { const [v, s] = out[q]; for (let j = 0; j < s; j++) v.push((v[a * s + j] + v[b * s + j]) / 2); } mids.set(k, count++); } return mids.get(k); };
    const todo = []; for (let i = 0; i < n; i += 3) { const t = [id(i), id(i + 1), id(i + 2)]; hits(t) ? todo.push(t) : list.push(...t); }
    while (todo.length) { // parte só os lados compridos: o vizinho parte o mesmo lado no mesmo lugar, e não abre fresta
      const [a, b, c] = todo.pop(), x = far(A, a, b), y = far(A, b, c), z = far(A, c, a), k = x + y + z;
      if (!k) { list.push(a, b, c); continue; } if (k === 3) { const p = mid(a, b), q = mid(b, c), r = mid(c, a); todo.push([a, p, r], [p, b, q], [r, q, c], [p, q, r]); continue; }
      const [u, v, w, two] = x && y ? [a, b, c, 1] : y && z ? [b, c, a, 1] : z && x ? [c, a, b, 1] : x ? [a, b, c, 0] : y ? [b, c, a, 0] : [c, a, b, 0]; // u-v (e v-w, se dois) são os compridos
      const p = mid(u, v); if (!two) todo.push([u, p, w], [p, v, w]); else { const q = mid(v, w); todo.push([p, v, q], [u, p, q], [u, q, w]); }
    }
  } else for (const k in attrs) out[k] = [Float32Array.from(attrs[k][0]), attrs[k][1]];
  const [A] = out.position, N = out.normal?.[0];
  for (let i = 0; i < A.length; i += 3) { const x = A[i], z = A[i + 2]; if (!inside(x, z)) continue; A[i + 1] += ground(x, z); if (N) { const [gx, gz] = slant(x, z), a = N[i] - gx * N[i + 1], b = N[i + 2] - gz * N[i + 1], l = Math.hypot(a, N[i + 1], b) || 1; N[i] = a / l; N[i + 1] /= l; N[i + 2] = b / l; } }
  return { attrs: out, index: list ?? index ?? null };
}
export const climbs = profile; // alturas pedidas em cada ponto do circuito: só para conferir
export const flatRoads = [...via.pts, ...Object.values(HIGHWAYS).flatMap(h => h.track.pts), ...SLOPES.flatMap(s => s.pts)]; // tudo isto tem de continuar no chão plano
